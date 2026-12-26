// 一關的基地：路緣是一整條掃出來的（curbs.ts），人行道、溝緣、花圃、坡道、標線都跟著路緣的線走。位置全部來自
// 基地資料（src/sites/）；會擋車的只有關卡 JSON，路緣畫在它的邊上（tests/sites.test.ts 比對）。單位是英尺，北是 −Z。
import { Group, InstancedMesh, Matrix4, Mesh, Vector2, Vector3, type BufferGeometry, type MeshStandardMaterial, type Object3D } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ftToM, mToFt } from '../core/units';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { SurfaceId } from '../materials/surfaces';
import { DRAW_ORDER } from '../render/drawOrder';
import { SKIP_GROUND_REFLECTION } from '../render/groundReflectionFlag';
import type { GroundReflectionUniforms } from '../render/groundReflection';
import type { VehicleDetail } from '../render/quality';
import { RAMP_FLARE_FT, RAMP_RUN_FT, sectionOf, type BackdropPlan, type CornerFill, type PointFt, type RectFt, type SitePlan } from '../sites/sitePlan';
import { CURB_FLUSH_FT, CURB_HEIGHT_FT, CURB_RED, CURB_WHITE, curbProfile, fillOutline, insetLine, sweepProfile, traceCurb } from './curbs';
import { CONCRETE, CONCRETE_GUTTER, FLOW_LINE, PAINT_COLORS, SLAB_LIFT_FT, paintStripe, pave } from './paving';
import { box, cylinder } from './partShapes';
import { createStreetParts, type StreetParts } from './siteStreet';
import { mirrorWetPaving } from './wetPaving';

const BOLLARD_YELLOW = 0xd8a62a;
const DOME_YELLOW = 0xe0a81c;
const MULCH = 0xffffff;
const GROUND_COVER = 0x6f7050;
const GROUND_COVER_FT = 0.4;
/** 雨中的水泥比雨後的深：潮濕的作用乘上這個值（surfaceMaterial.ts 的 wetResponse）。 */
const RAIN_WET_RESPONSE = 2;

/** 正在下雨。 */
export interface SiteRain {
  /** 地面的倒影貼圖；這個畫質不畫倒影就沒有。 */
  readonly reflection: GroundReflectionUniforms | undefined;
}

/** 燈桿：換成鍍鋅的淺灰色；回傳每一根的位置（英尺），底下要有水泥墩。 */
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

/** 人行道的高度：無障礙坡道 1:12 往下到路緣，兩側的斜翼 1:10；parallel 的只往兩側斜，1:12。 */
function walkHeight({ ramps }: SitePlan, x: number, z: number): number {
  return Math.min(
    CURB_HEIGHT_FT,
    ...ramps.map((ramp) => {
      const across = Math.max(Math.abs(x - ramp.x) - ramp.half, 0);
      const slope = CURB_HEIGHT_FT / RAMP_RUN_FT;
      return CURB_FLUSH_FT + (ramp.parallel === undefined ? across / 10 + Math.max(ramp.z - z, 0) * slope : across * slope);
    }),
  );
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

/** 燈桿的水泥墩、沒漆的路緣、V 溝、人行道。 */
function concreteParts(plan: SitePlan, lamps: readonly PointFt[]): BufferGeometry[] {
  const curb = curbProfile(CONCRETE);
  // 坡道附近的切點：斜翼與坡道面都要落在格線上。
  const breaksX = plan.ramps.flatMap(({ x, half, parallel }) => {
    const reach = half + (parallel === undefined ? RAMP_FLARE_FT : RAMP_RUN_FT);
    return Array.from({ length: 2 * reach + 1 }, (_, step) => x - reach + step);
  });
  const breaksZ = plan.ramps.flatMap(({ z }) => Array.from({ length: RAMP_RUN_FT + 1 }, (_, step) => z - step));
  return [
    // 水泥墩露出地面 2 ft 多，免得燈桿被車撞到。
    ...lamps.flatMap(({ x, z }) => [cylinder(1, 1, 2.4, x, 0, z, CONCRETE, 24), cylinder(0.92, 1, 0.08, x, 2.4, z, CONCRETE, 24)]),
    ...plan.curbs.filter(({ paint }) => paint === 'plain').map(({ points }) => sweepProfile(traceCurb(points, { jointFt: 10 }), curb)),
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
    ...plan.walks.map(({ rect, jointX, jointZ, color, flush }) =>
      flush === undefined
        ? pave(rect, { heightAt: (x, z) => walkHeight(plan, x, z), jointX, jointZ, breaksX, breaksZ, color, skirt: true })
        : pave(rect, { heightAt: () => SLAB_LIFT_FT, jointX, jointZ, color }),
    ),
    ...plan.cornerFills.map(cornerFill),
  ];
}

function paintedCurbParts(plan: SitePlan): BufferGeometry[] {
  const profiles = { red: curbProfile(CURB_RED), white: curbProfile(CURB_WHITE) };
  return plan.curbs.flatMap(({ paint, points }) => (paint === 'plain' ? [] : [sweepProfile(traceCurb(points, { jointFt: 10 }), profiles[paint])]));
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

/** 種在街邊人行道上的樹（街在南邊的基地才有）：腳下留一塊土，5 ft 長、2 ft 寬，貼著路緣。 */
export function treeWells({ street, trees }: SitePlan): RectFt[] {
  const back = street.curb - sectionOf(street).walk;
  return trees.filter(({ z }) => street.side === 'south' && z > back && z < street.curb).map(({ x, z }) => [x - 2.5, z - 1, x + 2.5, z + 1]);
}

/** 標線，與無障礙圖案底下的藍色方塊（白色的圖案在 siteSigns.ts）。 */
function paintParts({ stripes, marks }: SitePlan): BufferGeometry[] {
  return [
    ...stripes.map(({ line, width, color }) => paintStripe(line, width, PAINT_COLORS[color])),
    ...marks.filter(({ kind }) => kind === 'access').map(({ x, z }) => paintStripe([x - 2.1, z, x + 2.1, z], 4.2, PAINT_COLORS.blue)),
  ];
}

/** 防撞柱、集水井的格柵、坡道底的黃色警示磚、燈桿的底板。 */
function fittingParts(plan: SitePlan, detail: VehicleDetail, lamps: readonly PointFt[]): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  // 燈桿的鋼底板與四根錨栓，鎖在水泥墩上。
  for (const { x, z } of lamps) {
    parts.push(box(1.2, 0.08, 1.2, x, 2.48, z, 0x8c8f8d));
    for (const [sideX, sideZ] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
      parts.push(cylinder(0.05, 0.05, 0.2, x + sideX * 0.47, 2.56, z + sideZ * 0.47, 0x6f7274, 6));
    }
  }
  // 頂端一樣高；站在坡道斜翼上的，腳往下伸到斜面。
  for (const { x, z } of plan.bollards) {
    const [foot, top] = [walkHeight(plan, x, z) - 0.05, CURB_HEIGHT_FT + 3.2];
    parts.push(cylinder(0.3, 0.3, top - foot, x, foot, z, BOLLARD_YELLOW, 16), cylinder(0.05, 0.3, 0.16, x, top, z, BOLLARD_YELLOW, 16));
  }
  // 格柵：深色的井口，上面一排鐵條。
  for (const { x, z } of plan.inlets) {
    parts.push(box(3, 0.004, 3, x, SLAB_LIFT_FT, z, 0x0c0d0e));
    for (let index = 0; index <= 10; index += 1) {
      parts.push(box(0.1, 0.02, 3, x - 1.45 + index * 0.29, SLAB_LIFT_FT, z, 0x4a4d50));
    }
    for (const dz of [-1.45, 0, 1.45]) {
      parts.push(box(3, 0.021, 0.12, x, SLAB_LIFT_FT, z + dz, 0x4a4d50));
    }
  }
  // 警示磚：3 ft 深，整個坡道寬；近看有一顆顆的圓突。
  for (const tile of plan.warningTiles) {
    const [x0, z0, x1, z1] = tile;
    const middle = (x0 + x1) / 2;
    const top = (z: number): number => walkHeight(plan, middle, z) + 0.012;
    parts.push(pave(tile, { heightAt: (_, z) => top(z), color: DOME_YELLOW }));
    const pitch = 0.2;
    for (let x = x0 + pitch / 2; detail === 'high' && x < x1; x += pitch) {
      for (let z = z1 - pitch / 2; z > z0; z -= pitch) {
        parts.push(cylinder(0.035, 0.06, 0.018, x, top(z) - 0.002, z, DOME_YELLOW, 5));
      }
    }
  }
  return parts;
}

/** 遠處的樓：素牆、女兒牆的壓頂、一排深色的窗或櫥窗、雨棚。 */
function backdropBuilding({ x, z, facingX, facingZ, width, depth, height, wall, accent }: BackdropPlan): BufferGeometry[] {
  // 正面沿 (facingZ, −facingX) 方向展開；全部與座標軸平行。
  const acrossX = facingZ !== 0;
  const block = (along: number, wide: number, out0: number, out1: number, y0: number, y1: number, color: number): BufferGeometry => {
    const middle = (out0 + out1) / 2;
    const thick = Math.abs(out1 - out0);
    return box(
      acrossX ? wide : thick,
      y1 - y0,
      acrossX ? thick : wide,
      x + (acrossX ? along : facingX * middle),
      y0,
      z + (acrossX ? facingZ * middle : along),
      color,
    );
  };
  const parts = [
    block(0, width, -depth, 0, 0, height, wall),
    block(0, width + 1, -depth - 0.5, 0.5, height, height + 0.9, 0x8d8376),
    block(0, width - 4, 0, 4, 10, 10.8, accent),
    block(0, width, 0, 0.3, 0, 2.2, 0x776c60),
  ];
  const bays = Math.max(2, Math.round(width / 15));
  for (let bay = 0; bay < bays; bay += 1) {
    const along = ((bay + 0.5) / bays - 0.5) * width;
    parts.push(block(along, (width / bays) * 0.72, 0, 0.15, 2.2, 9.4, 0x1c2529));
    parts.push(block(along, 0.3, 0, 0.35, 2.2, 9.4, 0xb9b3a6));
    parts.push(block(along + width / bays / 2, 1.4, 0, 0.6, 0, height, wall));
  }
  return parts;
}

/** 依材質分開的全部零件；街道的併在一起。 */
function siteParts(plan: SitePlan, lamps: readonly PointFt[]): StreetParts {
  const street = createStreetParts(plan.street, treeWells(plan), MULCH, GROUND_COVER, GROUND_COVER_FT);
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
 * @param rain 正在下雨：水泥比較深，有倒影貼圖的話還映出上面的燈
 */
export function createSiteGround(plan: SitePlan, detail: VehicleDetail, environment: Object3D, rain?: SiteRain): Group {
  const site = new Group();
  site.name = 'siteGround';
  /** 這一關沒有的東西（例如巷子沒有花圃）就沒有那個網格。 */
  const add = (name: string, parts: BufferGeometry[], material: MeshStandardMaterial, castShadow: boolean): Mesh | undefined => {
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
  const pavement = surface('pavement', 0.9, 0, 1, rain === undefined ? 1 : RAIN_WET_RESPONSE);
  if (rain?.reflection !== undefined) {
    mirrorWetPaving(pavement, rain.reflection);
  }
  add('sitePavement', parts.concrete, pavement, detail === 'high');
  add('sitePaintedCurbs', parts.paintedCurbs, surface('wornPaint', 0.82, 0, 2), detail === 'high');
  add('siteMulch', parts.mulch, createScenerySurface('mulch'), false);
  const paint = add('sitePaint', parts.paint, surface('wornPaint', 0.8), false);
  if (paint !== undefined) {
    paint.userData[SKIP_GROUND_REFLECTION] = true;
  }
  add('siteFittings', fittingParts(plan, detail, lamps), surface('paintedMetal', 0.6, 0.1), true);
  add('siteGroundCover', parts.groundCover, surface('mulch', 0.97), false);
  const backdrop = add('siteBackdrop', plan.backdrops.flatMap(backdropBuilding), surface('plaster', 0.92), true);
  if (backdrop !== undefined) {
    backdrop.renderOrder = DRAW_ORDER.backdrop;
  }
  return site;
}
