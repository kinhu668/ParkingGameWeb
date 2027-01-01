// 一關的場地，一次組好：基地（鋪面與路緣）、植栽、標示、建築。遊戲場景與測試（tests/levelWorld.ts）用同一份。
import type { Object3D } from 'three';
import { ftToM, mToFt } from '../core/units';
import type { Terrain } from '../level/terrain';
import { drapeMeshes } from '../render/drape';
import type { VehicleDetail } from '../render/quality';
import { uprightGroup } from '../render/terrainView';
import { sectionOf, type FurnitureItem, type PointFt, type SitePlan } from '../sites/sitePlan';
import type { RaisedEdges } from '../vehicle/headlightCurbs';
import { CURB_HEIGHT_FT, roundedCorners, traceCurb, type CurbPoint } from '../sites/curbPath';
import type { PropPlacement } from './lotLayout';
import { lowerBoxes } from './occluders';
import { createSiteBuilding } from './siteBuildings';
import { createSiteGround, MULCH_TOP_FT, type WetPaving } from './siteGround';
import { createSitePlanting } from './sitePlanting';
import { createSiteSigns } from './siteSigns';
import { createStreetFurniture, type FurnitureKind } from './streetFurniture';
import { blockCurb } from '../sites/curbRuns';
import { walkHeight } from '../sites/walkRamps';

/** 趴在柏油上的：跟著路面，不站在人行道上，斜坡上也跟著斜。 */
const ON_THE_ROAD: ReadonlySet<FurnitureKind> = new Set(['roadWork', 'fallenBranch']);

/** 平地上，街上的設備腳下有多高：趴在柏油上的在路面，其餘在人行道上，坡道上跟著降下來。 */
export const furnitureFootFt = ({ ramps }: SitePlan, { kind, x, z }: FurnitureItem): number => (ON_THE_ROAD.has(kind) ? 0 : walkHeight(ramps, x, z));

/**
 * @param environment 停車場的擺設（燈桿從這裡拿來換材質）
 * @param poles 樹與燈桿：底下不種灌木
 * @param lampsOn 建築與招牌的燈亮著
 * @param wet 水泥地是濕的（正在下雨、雨剛停）才給
 * @param terrain 斜坡關：全部照平地擺好，由外面一起搬到坡面上（terrainView.ts）；房子與街上的設備自己站直。
 *   錯層的車庫：鋪面與標線在這裡就折到上下兩層與坡道上；房子的模型本來就照真的高度蓋。不給 = 平地
 */
export function createSite(
  plan: SitePlan,
  detail: VehicleDetail,
  environment: Object3D,
  poles: readonly PropPlacement[],
  lampsOn: boolean,
  wet?: WetPaving,
  terrain?: Terrain,
): Object3D[] {
  const keepClear = poles.map(({ x, z }) => ({ x: mToFt(x), z: mToFt(z) }));
  // 車庫裡面的燈白天也亮著。
  const indoor = plan.light?.indoor;
  const options = { detail, lampsLit: lampsOn || (indoor !== undefined && indoor.streetByDay !== true) };
  const split = terrain?.split;
  const slope = split === undefined ? terrain : undefined;
  const furniture = (onTheRoad: boolean): Object3D[] => {
    const items = plan.furniture.filter(({ kind }) => ON_THE_ROAD.has(kind) === onTheRoad);
    // 趴在路上的跟著地面一起搬到坡面上，其餘的自己站直、站到坡面的高度。
    const groundFt = ({ x, z }: PointFt): number => (onTheRoad && slope !== undefined ? 0 : mToFt(terrain?.heightAt(ftToM(x), ftToM(z)) ?? 0));
    return items.length === 0 ? [] : [createStreetFurniture(items, options, (item) => furnitureFootFt(plan, item) + groundFt(item))];
  };
  const lampPosts = environment.getObjectByName('lampPosts');
  if (plan.light !== undefined && lampsOn && lampPosts !== undefined) {
    // 燈光是算出來的：月亮再把燈桿的影子打在亮著的牆上，看起來像一塊髒污。
    lampPosts.castShadow = false;
  }
  const standing = [
    ...furniture(false),
    ...plan.buildings.map((building) => createSiteBuilding(building, options, slope)),
  ];
  const [ground, signs] = [createSiteGround(plan, detail, environment, wet), createSiteSigns(plan)];
  if (split !== undefined) {
    drapeMeshes([ground, signs], split.ground);
    standing.forEach((object) => lowerBoxes(object, split.overhead.heightAt));
  }
  return [
    ground,
    ...(plan.outdoors === false ? [] : [createSitePlanting(plan, detail, keepClear)]),
    signs,
    ...furniture(true),
    ...(slope === undefined ? standing : [uprightGroup(slope, standing)]),
  ];
}

export interface RaisedRect {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  /** 頂面：人行道與路緣一樣高，花圃的覆土隆起來再高一點。 */
  readonly topM: number;
}

/** 這裡是鋪面，與路緣一樣高；不是的話就是花圃，覆土隆起來再高一點。 */
function isPaved({ beds, walks, cornerFills, street }: SitePlan, x: number, z: number): boolean {
  if (street === null) {
    // 沒有街的關，只有分隔島上的花圃（都是正的長方形）不是鋪面。
    return !beds.some((bed) => {
      const [xs, zs] = [bed.map((point) => point.x), bed.map((point) => point.z)];
      return x >= Math.min(...xs) && x <= Math.max(...xs) && z >= Math.min(...zs) && z <= Math.max(...zs);
    });
  }
  // 離街邊的路緣多遠：在街邊人行道裡的也是鋪面。
  const back = street.curb - (street.side === 'south' ? z : -x);
  return (
    (back > 0 && back < sectionOf(street).walk) ||
    walks.some(({ rect: [west, north, east, south] }) => x > west && x < east && z > north && z < south) ||
    cornerFills.some((fill) => Math.abs(x - fill.x) < fill.radius && Math.abs(z - fill.z) < fill.radius)
  );
}

const topM = (plan: SitePlan, x: number, z: number): number => ftToM(isPaved(plan, x, z) ? CURB_HEIGHT_FT : MULCH_TOP_FT);

/** 路緣後面高起來的地方（公尺）：地面的影子與車燈的光斑要用。 */
export function raisedRectsM(plan: SitePlan): RaisedRect[] {
  return plan.raised.map(([x0, z0, x1, z1]) => ({
    minX: ftToM(x0),
    maxX: ftToM(x1),
    minZ: ftToM(z0),
    maxZ: ftToM(z1),
    topM: topM(plan, (x0 + x1) / 2, (z0 + z1) / 2),
  }));
}

/** 車燈照在路緣上要的另外兩樣（raised 只給直線段的頂面）：圓角的頂面，與沿著路線的正面，大約每 stepFt 一個點。 */
export function raisedEdgesM(plan: SitePlan, stepFt: number): RaisedEdges {
  const { curbs, blocks, raised, street } = plan;
  const blockCurbs = blocks.flatMap((block) => block.curbs);
  const toM = ({ x, z }: PointFt): PointFt => ({ x: ftToM(x), z: ftToM(z) });
  // 停車場旁邊那條街的路緣不在 curbs 裡：碰到那一條線的矮塊就是。
  const streetCurbs = raised.flatMap(([x0, z0, x1, z1]): (readonly CurbPoint[])[] => {
    if (street?.side === 'south') {
      return z1 === street.curb ? [[{ x: x0, z: z1 }, { x: x1, z: z1 }]] : [];
    }
    return street !== null && x0 === -street.curb ? [[{ x: x0, z: z0 }, { x: x0, z: z1 }]] : [];
  });
  return {
    corners: [...curbs, ...blockCurbs]
      .flatMap(({ points }) => roundedCorners(points))
      .map(({ corner, apex, rim }) => ({ apex: toM(apex), rim: rim.map(toM), heightM: topM(plan, corner.x, corner.z) })),
    faces: [...[...curbs.map(({ points }) => points), ...streetCurbs].map((points) => traceCurb(points)), ...blockCurbs.map((run) => blockCurb(plan, run))].map((line) =>
      line.flatMap((from, index, samples) => {
        const to = samples[index + 1] ?? from;
        const pieces = Math.max(1, Math.ceil((to.along - from.along) / stepFt));
        return Array.from({ length: pieces }, (_, piece) => {
          const mix = (key: 'x' | 'z' | 'inX' | 'inZ' | 'height'): number => from[key] + ((to[key] - from[key]) * piece) / pieces;
          const [x, z, inX, inZ, height] = [mix('x'), mix('z'), mix('inX'), mix('inZ'), mix('height')];
          return {
            ...toM({ x, z }),
            outX: -inX,
            outZ: -inZ,
            // 後面的頂面多高，正面就到多高；往下斜的地方照路緣自己的高度。
            heightM: height < CURB_HEIGHT_FT ? ftToM(height) : topM(plan, x + inX, z + inZ),
          };
        });
      }),
    ),
  };
}
