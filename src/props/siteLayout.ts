// 基地上的擺設：鄰居停車場與街上的車、樹、燈桿。位置來自基地資料（src/sites/），依畫質取前幾個；
// 路緣、鋪面、標線在 siteGround.ts。輸出是世界座標，公尺；規則：車開得到的地方，看得到的東西都要撞得到（tests/realHits.ts）。
import type { Group } from 'three';
import { degToRad, ftToM } from '../core/units';
import type { ShaftSetup } from '../render/lightShaft';
import type { PropsQualitySettings } from '../render/quality';
import { LOT_PROPS_CONFIG as LOT } from '../render/renderConfig';
import type { Seat } from '../render/terrainView';
import type { PointFt, SitePlan } from '../sites/sitePlan';
import { carModelDimsM } from '../vehicle/carModels';
import type { LotLayout, PropPlacement } from './lotLayout';
import { createLotProps } from './lotProps';

function placed(at: PointFt, size: { readonly x: number; readonly y: number; readonly z: number }, headingDeg: number, variant = 0): PropPlacement {
  return { x: ftToM(at.x), z: ftToM(at.z), y: 0, headingRad: degToRad(headingDeg), sizeX: size.x, sizeY: size.y, sizeZ: size.z, variant };
}

/** 車是不是沿著東西向的路緣停著（離路緣不到 4.6 ft）；車道上的、斜著或橫著停的都不算。座標是英尺。 */
export function besideCurb({ blocks }: SitePlan, x: number, z: number, headingDeg: number): boolean {
  return headingDeg % 180 === 90 && blocks.some(({ curbs }) => curbs.some(({ points }) => points.some((to, index) => {
    const from = points[index - 1];
    return from !== undefined && from.z === to.z && Math.abs(z - to.z) < 4.6 && (x - from.x) * (x - to.x) <= 0;
  })));
}

export function createSiteLayout(plan: SitePlan, props: PropsQualitySettings): LotLayout {
  const lampSize = { x: 2 * LOT.lampPoleRadiusM, y: LOT.lampHeightM, z: 2 * LOT.lampPoleRadiusM };
  const lamps = plan.lamps.slice(0, props.lampHeads).map((lamp) => placed(lamp, lampSize, lamp.headingDeg));
  return {
    parkedCars: plan.cars.filter(({ always }, index) => always === true || index < props.parkedCars).map((car) => {
      const { widthM, heightM, lengthM } = carModelDimsM(car.model);
      return { ...placed(car, { x: widthM, y: heightM, z: lengthM }, car.headingDeg, car.variant), model: car.model, curbside: besideCurb(plan, car.x, car.z, car.headingDeg) };
    }),
    trees: plan.trees.filter(({ pit }, index) => pit === true || index < props.trees).map((tree, index) => ({
      ...placed(tree, { x: ftToM(tree.crown), y: ftToM(tree.height), z: ftToM(tree.crown) }, index * 73, (index * 0.618) % 1),
      limbed: tree.pit === true,
    })),
    treeKind: plan.treeKind,
    japan: plan.japan,
    lamps,
    pillars: [],
    beams: [],
    buildings: [],
    windows: [],
    fencePosts: [],
    fenceRails: [],
    bushes: [],
    stallLines: [],
    wheelStops: [],
    bins: [],
    trafficCones: [],
    signs: [],
    drains: [],
    // 停車場最前面的兩根燈桿上各掛一台監視器；街燈上沒有。
    cameras: lamps
      .slice(0, plan.street === null ? 0 : 2)
      .map((lamp) => ({ ...lamp, sizeX: ftToM(0.7), sizeY: ftToM(1), sizeZ: ftToM(1.8) })),
  };
}

/** 佈局已經是世界座標：座標框在原點、不轉向。 */
const WORLD = { x: 0, z: 0, headingRad: 0 };

/** 把 createSiteLayout 算出來的車、路燈、樹畫出來；參數同 createLotProps。路燈的桿、臂、燈頭連成一體。 */
export function createSiteProps(layout: LotLayout, props: PropsQualitySettings, hdr: boolean, lampsLit = true, shafts?: ShaftSetup, lampLightScale = 1, seat?: Seat): Group {
  return createLotProps(WORLD, layout, props, hdr, lampsLit, 'braced', Infinity, shafts, lampLightScale, seat);
}
