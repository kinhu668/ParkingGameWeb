// 兩噸箱型貨車的曲面：駕駛室、保險桿、車頂的導流罩。尺寸量自實車照片（解出相機位置再反投影），前後位置都從前軸量起。
// 單位是公尺，車頭朝 −Z、右側 +X。
import { carModelDimsM } from './carModels';
import { createCabPlaces } from './carKeitruckShell';
import type { Place } from './carModelKit';
import { smoothstep, spline } from './carShell';
import type { Uv } from './carSurferKit';

export const DIMS = carModelDimsM('boxtruck');
export const [FRONT_AXLE_Z, REAR_AXLE_Z] = DIMS.axlesZM;
/** 從前軸量起的 z 換成車的座標。 */
export const ahead = (z: number): number => FRONT_AXLE_Z + z;
const along = (knots: readonly Uv[]): ((v: number) => number) => spline(knots.map(([v, z]): Uv => [v, ahead(z)]));

/** 前輪拱的下緣，從前往後：後半段是平的，一直到駕駛室的後緣。 */
const ARCH: readonly Uv[] = ([[-0.407, 0.4], [-0.402, 0.49], [-0.378, 0.585], [-0.33, 0.67], [-0.262, 0.73], [-0.175, 0.768], [-0.07, 0.788], [0.06, 0.793], [0.2, 0.802], [0.345, 0.817]] as const).map(([z, y]) => [ahead(z), y]);
/** 輪拱往外推 outM 的一圈。 */
export const archRing = (outM: number): Uv[] =>
  ARCH.map((here, index) => {
    const [[z0, y0], [z1, y1]] = [ARCH[index - 1] ?? here, ARCH[index + 1] ?? here];
    const share = outM / Math.hypot(z1 - z0, y1 - y0);
    return [here[0] - (y1 - y0) * share, here[1] + (z1 - z0) * share];
  });
/** 側面的一點離輪拱多遠。 */
const fromArch = (z: number, y: number): number =>
  Math.min(
    ...ARCH.slice(1).map(([z1, y1], index) => {
      const [z0, y0] = ARCH[index] ?? [z1, y1];
      const [dz, dy] = [z1 - z0, y1 - y0];
      const t = Math.min(1, Math.max(0, ((z - z0) * dz + (y - y0) * dy) / (dz * dz + dy * dy)));
      return Math.hypot(z - z0 - t * dz, y - y0 - t * dy);
    }),
  );
/** 輪拱外凸起來的那一圈到這裡為止。 */
export const FLARE_M = 0.066;

/** 側面從這裡以下順著輪拱排，以上一排一排疊到車頂。 */
export const BELT_V = 1.02;
export const TOP_V = 2.077;

const halfX = spline([[0.4, 0.85], [0.9, 0.852], [1.15, 0.852], [1.25, 0.85], [1.35, 0.846], [1.7, 0.832], [2, 0.806], [2.03, 0.795], [2.05, 0.78], [2.066, 0.757], [TOP_V, 0.715]]);
export const CAB = createCabPlaces(
  {
    frontZ: along([
      [0.4, -1.062], [0.56, -1.075], [0.7, -1.085], [0.9, -1.096], [1.1, -1.094], [1.17, -1.089], [1.22, -1.072], [1.245, -1.05], [1.262, -1.02],
      [1.272, -1], [1.64, -0.93], [2, -0.855], [2.03, -0.842], [2.05, -0.822], [2.066, -0.788], [TOP_V, -0.735],
    ]),
    sideZ: along([[0.4, -0.86], [1.2, -0.86], [2, -0.66], [TOP_V, -0.6]]),
    noseX: halfX,
    halfX,
    bulge: (z, v) => 0.009 * (1 - smoothstep((fromArch(z, v) - 0.052) / (FLARE_M - 0.052))),
    lift: () => 0,
    inside: [0, 1.2, ahead(-0.2)],
  },
  0.9,
);
/** 車頭與車門的分界：門縫就在這條線上。 */
export const joinZ = along([[0.4, -0.872], [1.2, -0.868], [1.3, -0.858], [2, -0.735], [TOP_V, -0.71]]);
export const joinU = (v: number): number => CAB.uAtZ(joinZ(v), v);
/** 側面的後緣，上面的角是圓的。 */
export const rearZ = along([[0.8, 0.345], [1.14, 0.37], [1.6, 0.35], [1.94, 0.28], [2.02, 0.23], [TOP_V, 0.14]]);

/** 保險桿：比駕駛室寬一點，兩端包到車門前面。 */
export const BUMPER = createCabPlaces(
  {
    frontZ: along([[0.35, -1.068], [0.36, -1.09], [0.38, -1.101], [0.45, -1.106], [0.505, -1.103], [0.526, -1.093], [0.538, -1.07]]),
    sideZ: () => ahead(-0.85),
    noseX: spline([[0.35, 0.85], [0.36, 0.861], [0.38, 0.868], [0.5, 0.87], [0.526, 0.864], [0.538, 0.85]]),
    halfX: () => 0.87,
    bulge: () => 0,
    lift: () => 0,
    inside: [0, 0.45, ahead(-0.6)],
  },
  0.45,
);

/** 導流罩：前擋上面先是一圈外擴的裙邊，再往後升到貨廂的頂；側面圓角走完的 z。 */
const deflectorSideZ = along([[2.085, -0.45], [2.2, -0.27], [2.6, 0.02], [2.93, 0.37]]);
const deflectorX = spline([[2.085, 0.8], [2.16, 0.79], [2.3, 0.785], [2.93, 0.78]]);
const deflector = createCabPlaces(
  {
    frontZ: along([
      [2.085, -0.8], [2.12, -0.788], [2.15, -0.755], [2.17, -0.71], [2.19, -0.62], [2.215, -0.48], [2.24, -0.405], [2.28, -0.365],
      [2.4, -0.335], [2.5, -0.295], [2.6, -0.22], [2.75, -0.09], [2.85, 0], [2.9, 0.055], [2.93, 0.1],
    ]),
    sideZ: deflectorSideZ,
    noseX: deflectorX,
    halfX: deflectorX,
    bulge: () => 0,
    lift: () => 0,
    inside: [0, 2.3, ahead(0.2)],
  },
  2.4,
);
/** 圓角在這裡走完，再過去是側面。 */
const DEFLECTOR_BEND = deflector.uAtZ(ahead(2), 2.4);
/** 導流罩的右半是一整片：u 從中線沿外緣走，過了圓角順著側面往後。 */
export const onDeflector: Place = (u, v, proudM) => (u < DEFLECTOR_BEND ? deflector.nose(u, v, proudM) : deflector.side(deflectorSideZ(v) + u - DEFLECTOR_BEND, v, proudM));
/** 側面上從前軸量起 z 的地方是哪一個 u。 */
export const deflectorU = (z: number, v: number): number => DEFLECTOR_BEND + ahead(z) - deflectorSideZ(v);

/** 貨廂：外面的 x、前後的 z（門的外面）、下緣與頂。 */
export const BOX = { x: 0.9975, frontZ: ahead(0.456), rearZ: 2.93, bottomY: 0.792, topY: DIMS.heightM } as const;
/** 店家的色帶：靛藍的一條，底下一條細的朱紅。側面、車尾的升降台板同樣高。 */
export const BAND = { y0: 1.62, y1: 2.2, stripeY0: 1.525, stripeY1: 1.585 } as const;
export const STRIPE = 0xe2452c;
/** 鋁型材與鋁板、白漆的鋼管、底盤的黑漆。 */
export const ALUMINIUM = 0x868a8d;
export const STEEL = 0x202326;
