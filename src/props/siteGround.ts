// 一關的基地：路緣是一整條掃出來的（curbs.ts），人行道、溝緣、花圃、坡道、標線都跟著路緣的線走。位置全部來自
// 基地資料（src/sites/），輪胎撞得到的路緣也是同一條線（level/siteObstacles.ts）。單位是英尺，北是 −Z。
import { BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Vector2, Vector3, type BufferGeometry, type Material, type MeshStandardMaterial, type Object3D } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { degToRad, ftToM, mToFt } from '../core/units';
import { addPavers } from '../materials/pavers';
import { addPetalLitter } from '../materials/petalLitter';
import { addSnowOver } from '../materials/snowCover';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { SurfaceId } from '../materials/surfaces';
import { DRAW_ORDER } from '../render/drawOrder';
import { SKIP_GROUND_REFLECTION } from '../render/groundReflectionFlag';
import type { GroundReflectionUniforms } from '../render/groundReflection';
import type { VehicleDetail } from '../render/quality';
import { sectionOf, type CornerFill, type CurbRun, type PointFt, type RectFt, type SitePlan, type WalkPlan } from '../sites/sitePlan';
import { backdropBuilding, backdropLights } from './backdropBuildings';
import { CURB_PAINTS, curbProfile, fillOutline, insetLine, sweepProfile } from './curbs';
import { CURB_HEIGHT_FT, traceCurb, type CurbSample } from '../sites/curbPath';
import { gutterLidParts, manholeParts, tactileParts, wheelStopParts } from './japanStreet';
import { CONCRETE, CONCRETE_GUTTER, FLOW_LINE, PAINT_COLORS, SLAB_LIFT_FT, paintArrow, paintLine, paintStripe, pave } from './paving';
import { box, cylinder, lerp } from './partShapes';
import { createBlockParts } from './siteBlocks';
import { createStreetParts, gutterStrip, type GroundParts } from './siteStreet';
import { rampCuts, walkHeight } from '../sites/walkRamps';
import { mirrorWetPaving } from './wetPaving';

const BOLLARD_YELLOW = 0xd8a62a;
const DOME_YELLOW = 0xe0a81c;
const MULCH = 0xffffff;
const GROUND_COVER = 0x6f7050;
const GROUND_COVER_FT = 0.4;
/** 淋濕的水泥比雨後半乾的深：潮濕的作用乘上這個值（surfaceMaterial.ts 的 wetResponse）。 */
const SOAKED_RESPONSE = 2;

/** 淋濕的水泥地：正在下雨，或雨剛停。 */
export interface WetPaving {
  /** 地面的倒影貼圖；這個畫質不畫倒影就沒有。 */
  readonly reflection: GroundReflectionUniforms | undefined;
}

/** 燈桿：換成鍍鋅的淺灰色；回傳每一根的位置（英尺）。 */
function dressLamps(environment: Object3D): PointFt[] {
  const posts = environment.getObjectByName('lampPosts');
  if (!(posts instanceof InstancedMesh)) {
    return [];
  }
  posts.material = createScenerySurface('galvanized', { color: 0xa9aba8, roughness: 0.55, metalness: 0.35, overlayTint: 0.8 });
  const matrix = new Matrix4();
  return Array.from({ length: posts.count }, (_, index) => {
    posts.getMatrixAt(index, matrix);
    const at = new Vector3().setFromMatrixPosition(matrix);
    return { x: mToFt(at.x), z: mToFt(at.z) };
  });
}

/** 路緣的圓角後面，水泥補滿到直角（內凹）或圓心（外凸）。 */
function cornerFill({ x, z, radius, sideX, sideZ, convex, color = CONCRETE }: CornerFill): BufferGeometry {
  // 兩邊的路緣從直角往哪裡去：內凹的離開水泥那一側，外凸的往水泥那一側。
  const away = convex === undefined ? -6 : 6;
  const alongX = { x: x + sideX * away, z };
  const alongZ = { x, z: z + sideZ * away };
  const turn = { x, z, radius };
  // 路線的車道在右手邊：照方向排。
  const line = sideX * sideZ * away > 0 ? [alongX, turn, alongZ] : [alongZ, turn, alongX];
  const back = insetLine(traceCurb(line), 0.45).slice(1, -1);
  const inside = convex === undefined ? 0.45 : radius;
  return fillOutline([...back, new Vector2(x + sideX * inside, z + sideZ * inside)], CURB_HEIGHT_FT, color);
}

/** 停車場的燈桿站在水泥墩上：露出地面 2 ft 多，免得被車撞到；街燈直接鎖在人行道上。 */
const LAMP_PIER_FT = 2.4;
const lampFootFt = ({ street }: SitePlan): number => (street === null ? CURB_HEIGHT_FT : LAMP_PIER_FT + 0.08);

/** 路緣的縫：整條澆的每 10 ft 一道伸縮縫；日本的是一塊一塊 60 公分的預鑄石。 */
const curbLine = ({ japan }: SitePlan, { points, far }: CurbRun): CurbSample[] =>
  traceCurb(points, far === true ? {} : { jointFt: japan === undefined ? 10 : 1.97 });

/** 人行道的高度：跟著坡道走；四個角給了高度的（日本的街）自己斜。 */
function walkSurface({ ramps }: SitePlan, { rect: [x0, z0, x1, z1], heights }: WalkPlan): (x: number, z: number) => number {
  if (heights === undefined) {
    return (x, z) => walkHeight(ramps, x, z);
  }
  const [northwest, northeast, southwest, southeast] = heights;
  return (x, z) => {
    const east = (x - x0) / (x1 - x0);
    return lerp(lerp(northwest, northeast, east), lerp(southwest, southeast, east), (z - z0) / (z1 - z0));
  };
}

/** 燈桿的水泥墩、沒漆的路緣與側溝、V 溝、車輪擋、側溝蓋。 */
function concreteParts(plan: SitePlan, lamps: readonly PointFt[]): BufferGeometry[] {
  const curb = curbProfile(CONCRETE);
  return [
    ...(plan.street === null ? [] : lamps).flatMap(({ x, z }) => [
      cylinder(1, 1, LAMP_PIER_FT, x, 0, z, CONCRETE, 24),
      cylinder(0.92, 1, 0.08, x, LAMP_PIER_FT, z, CONCRETE, 24),
    ]),
    ...plan.curbs.flatMap((run) => {
      const strips = [...(run.gutterFt === undefined ? [] : [gutterStrip(run.gutterFt)]), ...(run.paint === 'plain' ? curb : [])];
      return strips.length === 0 ? [] : [sweepProfile(curbLine(plan, run), strips)];
    }),
    ...plan.gutters.map(({ line: [x0, z0, x1, z1], width = 3 }) =>
      sweepProfile(traceCurb([{ x: x0, z: z0 }, { x: x1, z: z1 }], { jointFt: 10 }), [
        [-width / 2, -0.12, 0, 0.12, width / 2].map((inFt) => ({
          inFt,
          rise: 0,
          y: SLAB_LIFT_FT,
          color: inFt === 0 ? FLOW_LINE : CONCRETE_GUTTER,
        })),
      ]),
    ),
    ...wheelStopParts(plan, 'concrete'),
    ...gutterLidParts(plan),
  ];
}

/** 人行道與街角。 */
function walkParts(plan: SitePlan): BufferGeometry[] {
  return [
    ...plan.walks.map((walk) => {
      const { rect, jointX, jointZ, color, flush } = walk;
      return flush === undefined
        ? pave(rect, { heightAt: walkSurface(plan, walk), jointX, jointZ, ...rampCuts(plan.ramps), color, skirt: true })
        : pave(rect, { heightAt: () => SLAB_LIFT_FT, jointX, jointZ, color });
    }),
    ...plan.cornerFills.map(cornerFill),
  ];
}

function paintedCurbParts(plan: SitePlan): BufferGeometry[] {
  return plan.curbs.flatMap((run) => (run.paint === 'plain' ? [] : [sweepProfile(curbLine(plan, run), curbProfile(CURB_PAINTS[run.paint]))]));
}

/** 花圃的覆土：從路緣後面往內 1.6 ft 隆起，再填平。貼著鋪面、牆腳的邊沒有路緣擋著，直立的側面封到地面。 */
const MULCH_EDGE_RISE = 0.78;
export const MULCH_TOP_FT = 0.58;
const MULCH_SLOPE_FT = 1.6;

function mulchParts({ beds }: SitePlan): BufferGeometry[] {
  return beds.flatMap((outline) => {
    const loop = traceCurb(outline, { closed: true });
    return [
      sweepProfile(loop, [
        // 藏在路緣微微後傾的正面後面。
        [
          { inFt: 0.03, rise: 0, color: MULCH },
          { inFt: 0.06, rise: MULCH_EDGE_RISE, color: MULCH },
        ],
        [
          { inFt: 0.06, rise: MULCH_EDGE_RISE, color: MULCH },
          { inFt: 0.7, rise: 0.25, y: 0.36, color: MULCH },
          { inFt: MULCH_SLOPE_FT, rise: 0, y: MULCH_TOP_FT, color: MULCH },
        ],
      ]),
      fillOutline(insetLine(loop, MULCH_SLOPE_FT), MULCH_TOP_FT, MULCH),
    ];
  });
}

/** 種在停車場旁邊人行道上的樹（街在南邊的基地才有）：腳下留一塊土，5 ft 長、2 ft 寬，貼著路緣。 */
export function treeWells({ street, trees }: SitePlan): RectFt[] {
  if (street === null) {
    return [];
  }
  const back = street.curb - sectionOf(street).walk;
  return trees.filter(({ z }) => street.side === 'south' && z > back && z < street.curb).map(({ x, z }) => [x - 2.5, z - 1, x + 2.5, z + 1]);
}

/** 標線、箭頭，與無障礙圖案底下的藍色方塊（白色的圖案在 siteSigns.ts）。 */
function paintParts({ stripes, curvedLines = [], marks }: SitePlan): BufferGeometry[] {
  return [
    ...stripes.map(({ line, width, color }) => paintStripe(line, width, PAINT_COLORS[color])),
    ...curvedLines.map(({ points, width, color }) => paintLine(points, width, PAINT_COLORS[color])),
    ...marks.filter(({ kind }) => kind === 'arrow').map((mark) => paintArrow(mark, PAINT_COLORS.white).deleteAttribute('uv')),
    ...marks
      .filter(({ kind }) => kind === 'access')
      .map(({ x, z, headingDeg }) => {
        const [dx, dz] = [2.1 * Math.cos(degToRad(headingDeg)), 2.1 * Math.sin(degToRad(headingDeg))];
        return paintStripe([x - dx, z - dz, x + dx, z + dz], 4.2, PAINT_COLORS.blue);
      }),
  ];
}

/** 防撞柱、集水井的格柵、坡道底的黃色警示磚、燈桿的底板；日本的導盲磚與車輪擋的反光片。 */
function fittingParts(plan: SitePlan, detail: VehicleDetail, lamps: readonly PointFt[]): BufferGeometry[] {
  const parts: BufferGeometry[] = [...tactileParts(plan, detail), ...wheelStopParts(plan, 'tape')];
  // 燈桿的鋼底板與四根錨栓。
  const foot = lampFootFt(plan);
  for (const { x, z } of lamps) {
    parts.push(box(1.2, 0.08, 1.2, x, foot, z, 0x8c8f8d));
    for (const [sideX, sideZ] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
      parts.push(cylinder(0.05, 0.05, 0.2, x + sideX * 0.47, foot + 0.08, z + sideZ * 0.47, 0x6f7274, 6));
    }
  }
  // 頂端一樣高；站在坡道斜翼上的，腳往下伸到斜面。
  for (const { x, z } of plan.bollards) {
    const [foot, top] = [walkHeight(plan.ramps, x, z) - 0.05, CURB_HEIGHT_FT + 3.2];
    parts.push(cylinder(0.3, 0.3, top - foot, x, foot, z, BOLLARD_YELLOW, 16), cylinder(0.05, 0.3, 0.16, x, top, z, BOLLARD_YELLOW, 16));
  }
  // 格柵：深色的井口，上面一排鐵條。
  for (const { x, z, depth = 3, southward } of plan.inlets) {
    /** 沿著溝 long、橫過溝 wide；離中心沿著溝 along、橫過溝 across。 */
    const iron = (long: number, high: number, wide: number, along: number, across: number, color = 0x4a4d50): BufferGeometry =>
      southward === true ? box(wide, high, long, x + across, SLAB_LIFT_FT, z + along, color) : box(long, high, wide, x + along, SLAB_LIFT_FT, z + across, color);
    parts.push(iron(3, 0.004, depth, 0, 0, 0x0c0d0e));
    // 南北向的都在日本：鐵條密一點，腳踏車的輪胎掉不進去。
    const [bars, wide] = southward === true ? [25, 0.05] : [11, 0.1];
    for (let index = 0; index < bars; index += 1) {
      parts.push(iron(wide, 0.02, depth, -1.45 + (index * 2.9) / (bars - 1), 0));
    }
    for (const side of [-1, 0, 1]) {
      parts.push(iron(3, 0.021, 0.12, 0, side * (depth / 2 - 0.05)));
    }
  }
  parts.push(...manholeParts(plan));
  // 警示磚：3 ft 深，整個坡道寬；近看有一顆顆的圓突。
  for (const tile of plan.warningTiles) {
    const [x0, z0, x1, z1] = tile;
    const middle = (x0 + x1) / 2;
    const slope = plan.walks.find(({ rect: [west, north, east, south], heights }) => heights !== undefined && x0 >= west && x1 <= east && z0 >= north && z1 <= south);
    const surface = slope === undefined ? (_: number, z: number) => walkHeight(plan.ramps, middle, z) : walkSurface(plan, slope);
    const top = (x: number, z: number): number => surface(x, z) + 0.012;
    parts.push(pave(tile, { heightAt: top, color: DOME_YELLOW }));
    const pitch = 0.2;
    for (let x = x0 + pitch / 2; detail === 'high' && x < x1; x += pitch) {
      for (let z = z1 - pitch / 2; z > z0; z -= pitch) {
        parts.push(cylinder(0.035, 0.06, 0.018, x, top(x, z) - 0.002, z, DOME_YELLOW, 5));
      }
    }
  }
  return parts;
}

/** 依材質分開的全部零件；停車場旁邊的街（或這條街的街廓）併在一起。 */
function siteParts(plan: SitePlan, lamps: readonly PointFt[]): GroundParts {
  const street =
    plan.street === null ? createBlockParts(plan, MULCH) : createStreetParts(plan.street, treeWells(plan), MULCH, GROUND_COVER, GROUND_COVER_FT);
  const cover = { heightAt: () => GROUND_COVER_FT, color: GROUND_COVER };
  return {
    concrete: [...street.concrete, ...concreteParts(plan, lamps)],
    paintedCurbs: [...street.paintedCurbs, ...paintedCurbParts(plan)],
    mulch: [...street.mulch, ...mulchParts(plan)],
    paint: [...street.paint, ...paintParts(plan)],
    groundCover: [...street.groundCover, ...plan.groundCover.map((rect) => pave(rect, cover))],
  };
}

/**
 * 整個基地（公尺）。
 * @param environment 擺設佈局建好的東西（lotProps）：裡面的燈桿換色、腳下加水泥墩
 * @param wet 正在下雨或雨剛停：水泥比較深，有倒影貼圖的話還映出上面的東西
 */
export function createSiteGround(plan: SitePlan, detail: VehicleDetail, environment: Object3D, wet?: WetPaving): Group {
  const site = new Group();
  site.name = 'siteGround';
  /** 這一關沒有的東西（例如巷子沒有花圃）就沒有那個網格。 */
  const add = (name: string, parts: BufferGeometry[], material: Material, castShadow: boolean): Mesh | undefined => {
    if (parts.length === 0) {
      return undefined;
    }
    const merged = mergeGeometries(parts.map((part) => (part.getAttribute('uv') === undefined ? part : part.deleteAttribute('uv'))));
    const scale = ftToM(1);
    const mesh = new Mesh(merged.scale(scale, scale, scale), material);
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.renderOrder = DRAW_ORDER.paving;
    site.add(mesh);
    return mesh;
  };
  /** overlayTint：漆掉的地方露出來的底有多亮（1 = 柏油）。 */
  const surface = (id: SurfaceId, roughness: number, metalness = 0, overlayTint = 1, wetResponse = 1): MeshStandardMaterial =>
    createScenerySurface(id, { color: 0xffffff, roughness, metalness, overlayTint, wetResponse, parameters: { vertexColors: true } });
  // 路緣才 6 吋高：它落在地上的影子地面著色器自己會算（plan.raised），只有高畫質再畫進陰影貼圖。
  const lamps = dressLamps(environment);
  const parts = siteParts(plan, lamps);
  const pavement = surface('pavement', 0.9, 0, 1, wet === undefined ? 1 : SOAKED_RESPONSE);
  if (wet?.reflection !== undefined) {
    mirrorWetPaving(pavement, wet.reflection);
  }
  const walks = walkParts(plan);
  const paving = add('sitePavement', [...parts.concrete, ...walks], pavement, detail === 'high');
  if (paving !== undefined && plan.pavers === true) {
    // 人行道併在最後面。
    const { count } = paving.geometry.getAttribute('position');
    const first = count - walks.reduce((sum, walk) => sum + walk.getAttribute('position').count, 0);
    paving.geometry.setAttribute('paver', new BufferAttribute(Float32Array.from({ length: count }, (_, vertex) => (vertex >= first ? 1 : 0)), 1));
    addPavers(pavement);
  }
  if (paving !== undefined && wet?.reflection !== undefined) {
    // 它自己讀倒影貼圖，不能同時畫進去。
    paving.userData[SKIP_GROUND_REFLECTION] = true;
  }
  add('sitePaintedCurbs', parts.paintedCurbs, surface('wornPaint', 0.82, 0, 2), detail === 'high');
  add('siteMulch', parts.mulch, createScenerySurface('mulch'), false);
  const lines = surface('wornPaint', 0.8);
  const paint = add('sitePaint', parts.paint, lines, false);
  if (plan.petals !== undefined) {
    const along = plan.petals.along.map(ftToM);
    [pavement, lines].forEach((material) => addPetalLitter(material, along, detail));
  }
  if (plan.snow !== undefined) {
    addSnowOver(lines, plan.snow, 0.7);
  }
  if (paint !== undefined) {
    paint.userData[SKIP_GROUND_REFLECTION] = true;
  }
  add('siteFittings', fittingParts(plan, detail, lamps), surface('paintedMetal', 0.6, 0.1), true);
  add('siteGroundCover', parts.groundCover, surface('mulch', 0.97), false);
  for (const mesh of [
    add('siteBackdrop', plan.backdrops.flatMap(backdropBuilding), surface('plaster', 0.92), true),
    add('siteBackdropLights', plan.backdrops.filter(({ lit }) => lit).flatMap(backdropLights), new MeshBasicMaterial({ vertexColors: true }), false),
  ]) {
    if (mesh !== undefined) {
      mesh.renderOrder = DRAW_ORDER.backdrop;
    }
  }
  return site;
}
