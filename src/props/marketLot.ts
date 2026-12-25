// 樣板關 1-1 的基地（docs/web-golden-plan.md §2）：三塊相鄰的小店面停車場，各有自己的車道開口，後面一排店面、前面是街道。
// 路緣是一整條掃出來的（curbs.ts）；人行道、溝緣、花圃、坡道、標線都跟著路緣的線走。
// 單位是英尺，北是 −Z。中間那一塊是可以開的範圍；會擋車的只有關卡 JSON，路緣畫在它的邊上（tests/marketLot.test.ts 比對）。
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Vector3,
  type MeshStandardMaterial,
  type Object3D,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ftToM, mToFt } from '../core/units';
import type { LevelBoundsFt } from '../level/levelSchema';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { SurfaceId } from '../materials/surfaces';
import { DRAW_ORDER } from '../render/drawOrder';
import { SKIP_GROUND_REFLECTION } from '../render/groundReflectionFlag';
import {
  CURB_HEIGHT_FT,
  curbProfile,
  fillOutline,
  insetLine,
  sweepProfile,
  traceCurb,
  type CurbPoint,
  type ProfilePoint,
  type TraceOptions,
} from './curbs';
import { box, cylinder } from './partShapes';
import { createStorefrontRow } from './storefront';

/** 三塊停車場走道中線的 x。 */
export const LOT_CENTERS_FT = [-69, 0, 71] as const;
/** 各部分的位置（相對走道中線，或世界座標的 z）。 */
export const MARKET_FT = {
  /** 停車場的半寬（走道 24 ft ＋ 兩排 18 ft 的車格）、車道開口的半寬。 */
  lotHalf: 30,
  throatHalf: 13,
  /** 人行道在開口兩側往下斜的長度（6 ft 降 6 吋 = 1:12）。 */
  dipRun: 6,
  cornerRadius: 3,
  storeCurbZ: -53,
  storeFaceZ: -63,
  /** 車格南端的花圃邊、人行道的裡側、街道路緣的正面、溝緣的外側。 */
  bedZ: 32.5,
  walkBackZ: 55,
  streetCurbZ: 61.5,
  gutterZ: 63.5,
  /** 街道中央分隔島的兩面、對面的路緣。 */
  medianNorthZ: 83,
  medianSouthZ: 88,
  farCurbZ: 108.5,
  /** 店前坡道底的中心（相對走道中線）與半寬、兩側斜翼的寬度、坡道的長度。 */
  rampX: -19.5,
  rampHalf: 2.5,
  rampFlare: 5,
  rampRun: 6,
  /** 街道往兩頭畫多遠；路緣的伸縮縫只畫到 streetJoints（再遠看不出來）。 */
  streetHalf: 420,
  streetJoints: 130,
} as const;
/** 太陽的陰影貼圖要蓋到的範圍：三塊停車場與整排店面，不只是車開得到的那一塊。 */
export const MARKET_SHADOW_FT: LevelBoundsFt = { minXFt: -88, maxXFt: 88, minZFt: MARKET_FT.storeCurbZ, maxZFt: MARKET_FT.medianNorthZ };

const M = MARKET_FT;
const [WEST_LOT, , EAST_LOT] = LOT_CENTERS_FT;

/** 開口那裡的路緣降到幾乎與溝緣齊平。 */
const FLUSH_FT = 0.02;
/** 貼在柏油上的水泥（溝緣、V 溝）比柏油高一點點；漆再高一點。 */
const SLAB_LIFT_FT = 0.008;
const PAINT_LIFT_FT = 0.02;

const CONCRETE = 0xbdb6a7;
const CONCRETE_GUTTER = 0xb0a99a;
const FLOW_LINE = 0x8d8679;
const JOINT = 0x6d675c;
const CURB_YELLOW = 0xd8a62a;
const CURB_RED = 0xa5342b;
const DOME_YELLOW = 0xe0a81c;
const MULCH = 0xffffff;
const GROUND_COVER = 0x6f7050;
const PAINT_WHITE = 0xe6e3d8;
const PAINT_BLUE = 0x2f62a8;
const PAINT_YELLOW = 0xd9a531;

type CurbPaint = 'plain' | 'yellow' | 'red';
const CURB_COLORS: Readonly<Record<CurbPaint, number>> = { plain: CONCRETE, yellow: CURB_YELLOW, red: CURB_RED };

/**
 * 一塊停車場的路緣：從街道進來、繞一圈、回到街道。照漆色分段（開口與轉角黃、走道盡頭紅），段與段接在直線上。
 */
export function lotCurbLines(centerX: number): { readonly paint: CurbPaint; readonly points: readonly CurbPoint[] }[] {
  const at = (x: number, z: number, rest: Partial<CurbPoint> = {}): CurbPoint => ({ x: centerX + x, z, ...rest });
  const corner = { radius: M.cornerRadius };
  const flush = { height: FLUSH_FT };
  const paintEnd = M.throatHalf + 6;
  const ramp = { from: M.rampX - M.rampHalf, to: M.rampX + M.rampHalf };
  return [
    {
      paint: 'yellow',
      points: [
        at(-M.throatHalf, M.walkBackZ, flush),
        at(-M.throatHalf, M.walkBackZ - 3),
        at(-M.throatHalf, M.bedZ, corner),
        at(-paintEnd, M.bedZ),
      ],
    },
    {
      paint: 'plain',
      points: [
        at(-paintEnd, M.bedZ),
        at(-M.lotHalf, M.bedZ, corner),
        at(-M.lotHalf, M.storeCurbZ, corner),
        at(ramp.from - M.rampFlare, M.storeCurbZ),
        at(ramp.from, M.storeCurbZ, flush),
        at(ramp.to, M.storeCurbZ, flush),
        at(ramp.to + M.rampFlare, M.storeCurbZ),
      ],
    },
    { paint: 'red', points: [at(-12, M.storeCurbZ), at(12, M.storeCurbZ)] },
    {
      paint: 'plain',
      points: [
        at(12, M.storeCurbZ),
        at(M.lotHalf, M.storeCurbZ, corner),
        at(M.lotHalf, M.bedZ, corner),
        at(paintEnd, M.bedZ),
      ],
    },
    {
      paint: 'yellow',
      points: [
        at(paintEnd, M.bedZ),
        at(M.throatHalf, M.bedZ, corner),
        at(M.throatHalf, M.walkBackZ - 3),
        at(M.throatHalf, M.walkBackZ, flush),
      ],
    },
  ];
}

/** 花圃的外框（從上面看是逆時針）：靠停車場的轉角跟著路緣走，貼著人行道的是直角。 */
export function bedOutlines(): readonly (readonly CurbPoint[])[] {
  const { throatHalf, lotHalf, dipRun, bedZ, walkBackZ, storeCurbZ } = M;
  const round = { radius: M.cornerRadius };
  const square = { radius: 0 };
  /** 開口東側（花圃的西南角）與西側（東南角）：跟著人行道斜下去。 */
  const eastOfThroat = (lot: number): CurbPoint[] => [
    { x: lot + throatHalf, z: walkBackZ - 3 },
    { x: lot + throatHalf, z: walkBackZ, ...square, height: FLUSH_FT },
    { x: lot + throatHalf + dipRun, z: walkBackZ },
  ];
  const westOfThroat = (lot: number): CurbPoint[] => [
    { x: lot - throatHalf - dipRun, z: walkBackZ },
    { x: lot - throatHalf, z: walkBackZ, ...square, height: FLUSH_FT },
    { x: lot - throatHalf, z: walkBackZ - 3 },
  ];
  const corner = (x: number, z: number, rest: { readonly radius: number }): CurbPoint => ({ x, z, ...rest });
  return [
    // 最西邊。
    [
      corner(-111, walkBackZ, square),
      ...westOfThroat(WEST_LOT),
      corner(WEST_LOT - throatHalf, bedZ, round),
      corner(WEST_LOT - lotHalf, bedZ, round),
      corner(WEST_LOT - lotHalf, storeCurbZ, square),
      corner(-111, storeCurbZ, square),
    ],
    // 西邊與中間之間。
    [
      ...eastOfThroat(WEST_LOT),
      ...westOfThroat(0),
      corner(-throatHalf, bedZ, round),
      corner(-lotHalf, bedZ, round),
      corner(-lotHalf, storeCurbZ, square),
      corner(WEST_LOT + lotHalf, storeCurbZ, square),
      corner(WEST_LOT + lotHalf, bedZ, round),
      corner(WEST_LOT + throatHalf, bedZ, round),
    ],
    // 開口東側，到步道為止。
    [
      ...eastOfThroat(0),
      corner(lotHalf, walkBackZ, square),
      corner(lotHalf, bedZ, square),
      corner(throatHalf, bedZ, round),
    ],
    // 步道與東邊之間。
    [
      corner(PATH_EAST_FT, walkBackZ, square),
      ...westOfThroat(EAST_LOT),
      corner(EAST_LOT - throatHalf, bedZ, round),
      corner(EAST_LOT - lotHalf, bedZ, round),
      corner(EAST_LOT - lotHalf, storeCurbZ, square),
      corner(PATH_EAST_FT, storeCurbZ, square),
    ],
    // 最東邊。
    [
      ...eastOfThroat(EAST_LOT),
      corner(113, walkBackZ, square),
      corner(113, storeCurbZ, square),
      corner(EAST_LOT + lotHalf, storeCurbZ, square),
      corner(EAST_LOT + lotHalf, bedZ, round),
      corner(EAST_LOT + throatHalf, bedZ, round),
    ],
  ];
}

/** 從街道到店門口的步道：緊貼中間停車場的東側。 */
const PATH_EAST_FT = M.lotHalf + 6;

/** 街邊路緣（與人行道）在 x 這裡的高度：開口處降到平，兩側各一段斜坡。 */
function frontageHeight(x: number): number {
  const out = Math.min(...LOT_CENTERS_FT.map((lot) => Math.abs(x - lot) - M.throatHalf));
  return Math.min(CURB_HEIGHT_FT, Math.max(FLUSH_FT, (out / M.dipRun) * CURB_HEIGHT_FT));
}

/** 店前人行道的高度：坡道 1:12 往下到路緣，兩側的斜翼 1:10。 */
function storeWalkHeight(x: number, z: number): number {
  const across = Math.min(...LOT_CENTERS_FT.map((lot) => Math.abs(x - lot - M.rampX) - M.rampHalf));
  const back = (WALK_FRONT_Z - z) / 12;
  return Math.min(CURB_HEIGHT_FT, Math.max(across, 0) / 10 + Math.max(back, 0) + FLUSH_FT);
}

/** 店前人行道從路緣的背面開始。 */
const WALK_FRONT_Z = M.storeCurbZ - 0.45;

// ── 鋪面 ──────────────────────────────────────────────

interface PaveOptions {
  readonly heightAt?: (x: number, z: number) => number;
  /** 縫的間距；釘在世界座標的整數倍上，相鄰兩塊鋪面的縫才對得起來。不給 = 這個方向沒有縫。 */
  readonly jointX?: number;
  readonly jointZ?: number;
  /** 高度轉折的地方。 */
  readonly breaksX?: readonly number[];
  readonly breaksZ?: readonly number[];
  readonly color?: number;
}

const JOINT_HALF_FT = 0.035;

/** 一個方向的切點，與每一段是不是縫、是第幾塊。 */
function cuts(from: number, to: number, joint: number | undefined, breaks: readonly number[]): { at: number; seam: boolean; slab: number }[] {
  const edges = [{ at: from, seam: false }];
  if (joint !== undefined) {
    for (let at = Math.ceil((from + 0.2) / joint) * joint; at < to - 0.2; at += joint) {
      edges.push({ at: at - JOINT_HALF_FT, seam: true }, { at: at + JOINT_HALF_FT, seam: false });
    }
  }
  const inSeam = (at: number): boolean => edges.some((edge, index) => edge.seam && at >= edge.at && at <= (edges[index + 1]?.at ?? at));
  const extra = breaks.filter((at) => at > from && at < to && !inSeam(at)).map((at) => ({ at, seam: false }));
  const slabOf = (at: number): number => Math.floor((at + JOINT_HALF_FT * 1.5) / (joint ?? 1e9));
  return [...edges, ...extra, { at: to, seam: false }].sort((a, b) => a.at - b.at).map((cut) => ({ ...cut, slab: slabOf(cut.at) }));
}

/** 一片鋪面：縫是暗的細條，每一塊水泥的深淺差一點。 */
function pave(x0: number, z0: number, x1: number, z1: number, options: PaveOptions = {}): BufferGeometry {
  const { heightAt = () => CURB_HEIGHT_FT, jointX, jointZ, breaksX = [], breaksZ = [], color = CONCRETE } = options;
  const xs = cuts(x0, x1, jointX, breaksX);
  const zs = cuts(z0, z1, jointZ, breaksZ);
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const seam = new Color(JOINT);
  const slab = new Color();
  xs.slice(0, -1).forEach((left, column) => {
    zs.slice(0, -1).forEach((top, row) => {
      const right = xs[column + 1]?.at ?? left.at;
      const bottom = zs[row + 1]?.at ?? top.at;
      const y = [heightAt(left.at, top.at), heightAt(right, top.at), heightAt(left.at, bottom), heightAt(right, bottom)] as const;
      const slopeX = (y[1] - y[0] + y[3] - y[2]) / 2 / (right - left.at);
      const slopeZ = (y[2] - y[0] + y[3] - y[1]) / 2 / (bottom - top.at);
      const unit = Math.hypot(slopeX, 1, slopeZ);
      const tone = 1 + 0.1 * (Math.abs(Math.sin(left.slab * 12.9898 + top.slab * 78.233) * 43758.5453) % 1 - 0.5);
      const paint = left.seam || top.seam ? seam : slab.setHex(color).multiplyScalar(tone);
      const first = positions.length / 3;
      positions.push(left.at, y[0], top.at, right, y[1], top.at, left.at, y[2], bottom, right, y[3], bottom);
      for (let corner = 0; corner < 4; corner += 1) {
        normals.push(-slopeX / unit, 1 / unit, -slopeZ / unit);
        colors.push(paint.r, paint.g, paint.b);
      }
      indices.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
    });
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(positions.flatMap((_, index) => (index % 3 === 1 ? [] : [positions[index] ?? 0])), 2));
  geometry.setIndex(indices);
  return geometry;
}

/** 店前坡道附近的切點：斜翼與坡道面都要落在格線上。 */
function rampBreaks(): { x: number[]; z: number[] } {
  const half = M.rampHalf + M.rampFlare;
  return {
    x: LOT_CENTERS_FT.flatMap((lot) => Array.from({ length: 2 * half + 1 }, (_, step) => lot + M.rampX - half + step)),
    z: Array.from({ length: 7 }, (_, step) => WALK_FRONT_Z - step),
  };
}

/** 燈桿的位置（英尺）。 */
interface LampFoot {
  readonly x: number;
  readonly z: number;
}

/** 燈桿：換成鍍鋅的淺灰色；回傳每一根的位置（英尺），底下要有水泥墩。 */
function dressLamps(environment: Object3D): LampFoot[] {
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

/** 街道的一條路緣，沿 x 走（direction：往東或往西，高的那一側在左手邊）。turns 是高度轉折的 x。 */
function streetCurb(
  z: number,
  direction: 1 | -1,
  strips: readonly (readonly ProfilePoint[])[],
  heightAt: (x: number) => number = () => CURB_HEIGHT_FT,
  turns: readonly number[] = [],
): BufferGeometry[] {
  const line = (xs: readonly number[], options?: TraceOptions): BufferGeometry =>
    sweepProfile(traceCurb(xs.map((x) => ({ x: direction * x, z, height: heightAt(direction * x) })), options), strips);
  const { streetHalf: end, streetJoints: near } = M;
  return [line([-end, -near]), line([-near, ...turns, near], { jointFt: 10 }), line([near, end])];
}

/** 三塊停車場的路緣裡漆成黃色與紅色的那幾段。 */
function paintedCurbParts(): BufferGeometry[] {
  return LOT_CENTERS_FT.flatMap((lot) =>
    lotCurbLines(lot)
      .filter(({ paint }) => paint !== 'plain')
      .map(({ paint, points }) => sweepProfile(traceCurb(points, { jointFt: 10 }), curbProfile(CURB_COLORS[paint]))),
  );
}

/** 燈桿的水泥墩、沒漆的路緣、溝緣、人行道、步道、V 溝。 */
function concreteParts(lamps: readonly LampFoot[]): BufferGeometry[] {
  const { streetHalf, streetCurbZ, walkBackZ, storeCurbZ, storeFaceZ, dipRun, throatHalf, lotHalf } = M;
  const parts: BufferGeometry[] = [];

  // 燈桿的水泥墩：露出地面 2 ft 多，免得被車撞到。
  for (const { x, z } of lamps) {
    parts.push(cylinder(1, 1, 2.4, x, 0, z, CONCRETE, 24), cylinder(0.92, 1, 0.08, x, 2.4, z, CONCRETE, 24));
  }

  // 街邊：curb 與 24 吋的 gutter 一起澆，連續通過開口。
  const dips = LOT_CENTERS_FT.flatMap((lot) => [lot - throatHalf - dipRun, lot - throatHalf, lot + throatHalf, lot + throatHalf + dipRun]);
  const gutter = [
    { inFt: -2, rise: 0, y: SLAB_LIFT_FT, color: CONCRETE_GUTTER },
    { inFt: -0.45, rise: 0, y: SLAB_LIFT_FT, color: CONCRETE_GUTTER },
    { inFt: 0.02, rise: 0, y: SLAB_LIFT_FT, color: FLOW_LINE },
  ];
  const curb = curbProfile(CONCRETE);
  parts.push(
    ...streetCurb(streetCurbZ, 1, [gutter, ...curb], frontageHeight, dips),
    pave(-streetHalf, walkBackZ - 0.1, streetHalf, streetCurbZ - 0.5, { heightAt: frontageHeight, jointX: 5, breaksX: dips }),
    // 對面的路緣、溝緣與人行道；中央分隔島兩側的路緣。
    ...streetCurb(M.farCurbZ, -1, [gutter, ...curb]),
    pave(-streetHalf, M.farCurbZ + 0.5, streetHalf, M.farCurbZ + 6.5, { jointX: 5 }),
    ...streetCurb(M.medianNorthZ, -1, curb),
    ...streetCurb(M.medianSouthZ, 1, curb),
  );

  // 三塊停車場的路緣、走道中間的 V 溝。
  for (const lot of LOT_CENTERS_FT) {
    for (const { points } of lotCurbLines(lot).filter(({ paint }) => paint === 'plain')) {
      parts.push(sweepProfile(traceCurb(points, { jointFt: 10 }), curbProfile(CURB_COLORS.plain)));
    }
    parts.push(
      sweepProfile(traceCurb([{ x: lot, z: -46 }, { x: lot, z: 47.6 }], { jointFt: 10 }), [
        [-1.5, -0.12, 0, 0.12, 1.5].map((inFt) => ({
          inFt,
          rise: 0,
          y: SLAB_LIFT_FT,
          color: inFt === 0 ? FLOW_LINE : CONCRETE_GUTTER,
        })),
      ]),
    );
  }

  // 店前人行道：10 ft，中間一道縱縫；坡道與斜翼在格線上往下斜。鋪進店面底下 3 ft（門與櫥窗退在正面後面）。
  const breaks = rampBreaks();
  parts.push(
    pave(-111, storeFaceZ - 3.2, 113, WALK_FRONT_Z, {
      heightAt: storeWalkHeight,
      jointX: 5,
      jointZ: 5,
      breaksX: breaks.x,
      breaksZ: breaks.z,
    }),
  );
  // 停車場之間：人行道往前補到花圃的邊。
  const gaps = [-111, ...LOT_CENTERS_FT.flatMap((lot) => [lot - lotHalf, lot + lotHalf]), 113];
  for (let index = 0; index < gaps.length; index += 2) {
    parts.push(pave((gaps[index] ?? 0) - 0.3, WALK_FRONT_Z, (gaps[index + 1] ?? 0) + 0.3, storeCurbZ + 0.15, { jointX: 5 }));
  }
  // 街道到店門口的步道。
  parts.push(pave(lotHalf + 0.45, WALK_FRONT_Z, PATH_EAST_FT + 0.1, walkBackZ - 0.1, { jointZ: 5 }));
  // 路緣內凹的圓角後面，水泥補滿到直角。
  const filler = (x: number, z: number, sideX: 1 | -1, sideZ: 1 | -1): void => {
    // 路線的車道在右手邊：西北角與東南角的走法不同，照方向排。
    const alongX = { x: x - sideX * 6, z };
    const alongZ = { x, z: z - sideZ * 6 };
    const turn = { x, z, radius: M.cornerRadius };
    const line = sideX * sideZ < 0 ? [alongX, turn, alongZ] : [alongZ, turn, alongX];
    const back = insetLine(traceCurb(line), 0.45).slice(1, -1);
    const [first] = back;
    const last = back[back.length - 1];
    if (first !== undefined && last !== undefined) {
      const cornerPoint = first.clone().set(x + sideX * 0.45, z + sideZ * 0.45);
      parts.push(fillOutline([...back, cornerPoint], CURB_HEIGHT_FT, CONCRETE));
    }
  };
  for (const lot of LOT_CENTERS_FT) {
    filler(lot - lotHalf, storeCurbZ, -1, -1);
    filler(lot + lotHalf, storeCurbZ, 1, -1);
  }
  filler(lotHalf, M.bedZ, 1, 1);
  return parts;
}

/** 花圃的覆土：從路緣後面往內 1.6 ft 隆起，再填平。 */
const MULCH_EDGE_RISE = 0.78;
const MULCH_TOP_FT = 0.58;
const MULCH_SLOPE_FT = 1.6;

function mulchParts(): BufferGeometry[] {
  const parts = bedOutlines().flatMap((outline) => {
    const loop = traceCurb(outline, { closed: true });
    return [
      sweepProfile(loop, [
        [
          { inFt: 0.1, rise: MULCH_EDGE_RISE, color: MULCH },
          { inFt: 0.7, rise: 0.25, y: 0.36, color: MULCH },
          { inFt: MULCH_SLOPE_FT, rise: 0, y: MULCH_TOP_FT, color: MULCH },
        ],
      ]),
      fillOutline(insetLine(loop, MULCH_SLOPE_FT), MULCH_TOP_FT, MULCH),
    ];
  });
  const flat = { heightAt: () => 0.44, color: MULCH };
  parts.push(pave(-M.streetHalf, M.medianNorthZ + 0.4, M.streetHalf, M.medianSouthZ - 0.4, flat));
  return parts;
}

// ── 標線 ──────────────────────────────────────────────

/** 一條平貼地面的漆：從一點到另一點，寬 width。 */
function stripe(from: readonly [number, number], to: readonly [number, number], width: number, color: number): BufferGeometry {
  const edge = { rise: 0, y: PAINT_LIFT_FT, color };
  return sweepProfile(traceCurb([{ x: from[0], z: from[1] }, { x: to[0], z: to[1] }]), [
    [{ inFt: -width / 2, ...edge }, { inFt: width / 2, ...edge }],
  ]);
}

const LINE_FT = 0.33;
/** 車格的邊線（每側九格、每格 9 ft）。 */
const STALL_EDGES_Z = Array.from({ length: 10 }, (_, index) => M.bedZ - index * 9);
const [, , , , , , , VAN_STALL_SOUTH = 0, VAN_STALL_NORTH = 0, AISLE_NORTH = 0] = STALL_EDGES_Z;

function paintParts(): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  for (const lot of LOT_CENTERS_FT) {
    for (const side of [-1, 1] as const) {
      for (const z of STALL_EDGES_Z) {
        // 西側最北兩格是無障礙車格與通道：藍線。最南一條線讓開轉角的圓弧。
        const accessible = side === -1 && z <= VAN_STALL_SOUTH;
        const outer = z === M.bedZ || z === AISLE_NORTH ? M.lotHalf - 0.6 : M.lotHalf - 0.1;
        if (z !== M.bedZ) {
          parts.push(stripe([lot + side * 12, z], [lot + side * outer, z], LINE_FT, accessible ? PAINT_BLUE : PAINT_WHITE));
        }
      }
    }
    // 無障礙車格的藍底方塊（白色的圖案在 marketSigns.ts）。
    parts.push(stripe([lot - 17.7, -35], [lot - 13.5, -35], 4.2, PAINT_BLUE));
    // 無障礙通道：藍框與 45 度斜線，每 3 ft 一條；靠走道那一頭留給 NO PARKING 的字。
    const inner = lot - 12;
    const outer = lot - M.lotHalf + 0.3;
    parts.push(stripe([inner, VAN_STALL_NORTH], [inner, AISLE_NORTH], LINE_FT, PAINT_BLUE));
    const depth = VAN_STALL_NORTH - AISLE_NORTH;
    for (let start = outer - depth; start < inner; start += 3) {
      const from = Math.max(start, outer);
      const to = Math.min(start + depth, inner);
      if (to - from > 0.5) {
        parts.push(stripe([from, VAN_STALL_NORTH - (from - start)], [to, VAN_STALL_NORTH - (to - start)], LINE_FT, PAINT_BLUE));
      }
    }
    // 出場那一半的停止線。
    parts.push(stripe([lot - 12, 53], [lot - 2, 53], 1.5, PAINT_WHITE));
  }
  // 對向車道的邊線、分隔島旁的黃線。
  const { streetHalf } = M;
  for (const [z, color] of [[M.medianNorthZ - 1, PAINT_YELLOW], [M.medianSouthZ + 1, PAINT_YELLOW], [71, PAINT_WHITE], [101, PAINT_WHITE]] as const) {
    parts.push(stripe([-streetHalf, z], [streetHalf, z], LINE_FT, color));
  }
  return parts;
}

// ── 小東西 ──────────────────────────────────────────────

/** 防撞柱、集水井的格柵、坡道的黃色警示磚。 */
function fittingParts(detail: 'low' | 'high', lamps: readonly LampFoot[]): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  // 燈桿的鋼底板與四根錨栓，鎖在水泥墩上。
  for (const { x, z } of lamps) {
    parts.push(box(1.2, 0.08, 1.2, x, 2.48, z, 0x8c8f8d));
    for (const [sideX, sideZ] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
      parts.push(cylinder(0.05, 0.05, 0.2, x + sideX * 0.47, 2.56, z + sideZ * 0.47, 0x6f7274, 6));
    }
  }
  for (const lot of LOT_CENTERS_FT) {
    for (const x of [3, 8, 13, 18]) {
      parts.push(cylinder(0.3, 0.3, 3.2, lot + x, CURB_HEIGHT_FT, -54.4, CURB_YELLOW, 16));
      parts.push(cylinder(0.05, 0.3, 0.16, lot + x, CURB_HEIGHT_FT + 3.2, -54.4, CURB_YELLOW, 16));
    }
    // 格柵：深色的井口，上面一排鐵條。
    parts.push(box(3, 0.004, 3, lot, SLAB_LIFT_FT, 49.2, 0x0c0d0e));
    for (let index = 0; index <= 10; index += 1) {
      parts.push(box(0.1, 0.02, 3, lot - 1.45 + index * 0.29, SLAB_LIFT_FT, 49.2, 0x4a4d50));
    }
    for (const z of [-1.45, 0, 1.45]) {
      parts.push(box(3, 0.021, 0.12, lot, SLAB_LIFT_FT, 49.2 + z, 0x4a4d50));
    }
    // 警示磚：坡道底 3 ft 深，整個坡道寬；近看有一顆顆的圓突。
    const rampX = lot + M.rampX;
    const top = (z: number): number => storeWalkHeight(rampX, z) + 0.012;
    parts.push(
      pave(rampX - M.rampHalf, WALK_FRONT_Z - 3, rampX + M.rampHalf, WALK_FRONT_Z, {
        heightAt: (_, z) => top(z),
        color: DOME_YELLOW,
      }).deleteAttribute('uv'),
    );
    if (detail === 'high') {
      const pitch = 0.2;
      for (let x = rampX - M.rampHalf + pitch / 2; x < rampX + M.rampHalf; x += pitch) {
        for (let z = WALK_FRONT_Z - pitch / 2; z > WALK_FRONT_Z - 3; z -= pitch) {
          parts.push(cylinder(0.035, 0.06, 0.018, x, top(z) - 0.002, z, DOME_YELLOW, 5));
        }
      }
    }
  }
  return parts;
}

/** 遠處的地：基地兩側與店面後面的地被，免得柏油一路鋪到天邊。 */
function groundCoverParts(): BufferGeometry[] {
  const flat = { heightAt: () => 0.4, color: GROUND_COVER };
  const far = M.streetHalf;
  return [
    pave(-far, -far, -111, M.walkBackZ, flat),
    pave(113, -far, far, M.walkBackZ, flat),
    pave(-111, -far, 113, -112, flat),
    pave(-far, M.farCurbZ + 6.4, far, far, flat),
  ];
}

/** 遠處的樓：素牆、女兒牆的壓頂、一排深色的窗或櫥窗、雨棚。x、z 是正面的中心，facing 是正面朝的方向。 */
function backdropBuilding(x: number, z: number, facingX: number, facingZ: number, width: number, depth: number, height: number, wall: number, accent: number): BufferGeometry[] {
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

function backdropParts(): BufferGeometry[] {
  return [
    ...backdropBuilding(-172, -30, 1, 0, 130, 60, 21, 0xb59c7c, 0x7c3b30),
    ...backdropBuilding(178, -46, -1, 0, 118, 60, 23, 0xa9a596, 0x3f5b57),
    ...backdropBuilding(-96, 138, 0, -1, 120, 60, 19, 0xc0ab8a, 0x365a52),
    ...backdropBuilding(18, 140, 0, -1, 84, 60, 24, 0x9c6f56, 0x2f3b46),
    ...backdropBuilding(128, 138, 0, -1, 110, 60, 18, 0xb9b2a0, 0x8a5a2e),
  ];
}

/** 會擋住貼地光斑、也在地面上落影子的矮東西（路緣後面整片高起來的地方）；只給直線段，圓角的影子由陰影貼圖來。公尺。 */
export function marketRaisedRects(): { readonly minX: number; readonly maxX: number; readonly minZ: number; readonly maxZ: number }[] {
  const { lotHalf, throatHalf, cornerRadius: r, bedZ, storeCurbZ, walkBackZ, streetCurbZ, dipRun } = M;
  return [
    [-lotHalf - 9, -throatHalf, bedZ + r, walkBackZ - 3],
    [-lotHalf - 9, -throatHalf - r, bedZ, bedZ + r],
    [throatHalf, PATH_EAST_FT, bedZ + r, walkBackZ - 3],
    [throatHalf + r, PATH_EAST_FT, bedZ, bedZ + r],
    [-lotHalf - 9, -lotHalf, storeCurbZ + r, bedZ - r],
    [lotHalf, lotHalf + 11, storeCurbZ + r, bedZ - r],
    [-12, lotHalf - r, M.storeFaceZ, storeCurbZ],
    [-50, -throatHalf - dipRun, walkBackZ, streetCurbZ],
    [throatHalf + dipRun, 52, walkBackZ, streetCurbZ],
  ].map(([minX = 0, maxX = 0, minZ = 0, maxZ = 0]) => ({ minX: ftToM(minX), maxX: ftToM(maxX), minZ: ftToM(minZ), maxZ: ftToM(maxZ) }));
}

/**
 * 整個基地（公尺）。
 * @param environment 擺設佈局建好的東西（lotProps）：裡面的燈桿換色、腳下加水泥墩
 */
export function createMarketSite(detail: 'low' | 'high', environment: Object3D): Group {
  const site = new Group();
  site.name = 'marketSite';
  const add = (name: string, parts: BufferGeometry[], material: MeshStandardMaterial, castShadow: boolean): Mesh => {
    const plain = parts.map((part) => (part.getAttribute('uv') === undefined ? part : part.deleteAttribute('uv')));
    const merged = mergeGeometries(plain);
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
  const surface = (id: SurfaceId, roughness: number, metalness = 0, overlayTint = 1): MeshStandardMaterial =>
    createScenerySurface(id, { color: 0xffffff, roughness, metalness, overlayTint, parameters: { vertexColors: true } });
  // 路緣才 6 吋高：它落在地上的影子地面著色器自己會算（marketRaisedRects），只有高畫質再畫進陰影貼圖。
  const lamps = dressLamps(environment);
  add('sitePavement', concreteParts(lamps), surface('pavement', 0.9), detail === 'high');
  add('sitePaintedCurbs', paintedCurbParts(), surface('roadPaint', 0.75, 0, 4), detail === 'high');
  add('siteMulch', mulchParts(), createScenerySurface('mulch'), false);
  add('sitePaint', paintParts(), surface('roadPaint', 0.8), false).userData[SKIP_GROUND_REFLECTION] = true;
  add('siteFittings', fittingParts(detail, lamps), surface('paintedMetal', 0.6, 0.1), true);
  add('siteGroundCover', groundCoverParts(), surface('mulch', 0.97), false);
  add('siteBackdrop', backdropParts(), surface('plaster', 0.92), true).renderOrder = DRAW_ORDER.backdrop;
  return site;
}

/** 店面：立在人行道上，正面朝停車場。 */
export function createMarketStores(detail: 'low' | 'high', lampsLit: boolean): Group {
  const stores = createStorefrontRow({ detail, lampsLit });
  stores.position.set(0, ftToM(CURB_HEIGHT_FT), ftToM(M.storeFaceZ));
  return stores;
}
