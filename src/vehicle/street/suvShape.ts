// 全尺寸休旅車的車身曲面（F < 0 在裡面）：車頭朝 −Z、右側 +X、公尺。
// 比例照三張照片解出來的點；車寬含後視鏡，所以車身收在鏡子裡面一點。
import { evenCurve, fairCurve, ramp, softMax, softMin, type Field } from '../hero/surface';

export const AXLE_M = 1.49352;
export const WHEEL = { radiusM: 0.395, widthM: 0.275, rimRadiusM: 0.268 } as const;
/** 輪拱的鈑金邊離輪心多遠；外面那一圈鼓起來的到哪裡。 */
export const ARCH_M = 0.495;
export const FLARE_M = [0.55, 0.67] as const;

const wide = fairCurve([[-2.4, 0.968], [-2, 0.98], [-1.5, 0.986], [-0.8, 0.988], [0, 0.99], [0.9, 0.99], [1.5, 0.986], [2, 0.98], [2.45, 0.968]], 0.5);
/** 車門下半部那道稜的高度。 */
export const CREASE_Y_M = 0.715;
/** 車側從上到下往內縮多少：稜線以下收進去一階，再直直往下。 */
const tuck = fairCurve([[0.3, 0.056], [0.4, 0.04], [0.5, 0.031], [0.6, 0.027], [0.66, 0.018], [0.72, 0.004], [0.78, 0], [0.95, 0], [1.1, 0.004]], 0.05);
/** 肩線：車側從這裡開始往窗台斜進去。 */
export const shoulderY = fairCurve([[-2.3, 1.03], [-1.6, 1.09], [-0.9, 1.13], [0.3, 1.155], [1.3, 1.175], [2.4, 1.185]], 0.5);
export const beltY = fairCurve([[-2.3, 1.15], [-1.6, 1.22], [-0.86, 1.268], [0.23, 1.303], [1.3, 1.33], [2.3, 1.345]], 0.5);
const beltX = fairCurve([[-2.3, 0.94], [-1.7, 0.945], [-1.2, 0.925], [-0.85, 0.907], [-0.3, 0.902], [0.5, 0.903], [1.3, 0.898], [2, 0.88], [2.45, 0.866]], 0.35);
/** 引擎蓋、車頂的中線與往兩側降多少。 */
const hood = fairCurve([[-2.52, 1.118], [-2.4, 1.15], [-2.2, 1.178], [-1.9, 1.205], [-1.5, 1.236], [-1.2, 1.258], [-0.9, 1.268]], 0.2);
const hoodCrown = fairCurve([[-2.4, 0.04], [-1.6, 0.045], [-1, 0.03]], 0.6);
const roof = fairCurve([[-0.6, 1.71], [-0.4, 1.757], [-0.1, 1.796], [0.3, 1.813], [0.9, 1.816], [1.5, 1.81], [2, 1.797], [2.4, 1.78]], 0.25);
const ROOF_CROWN = 0.045;
/** 車頭、車尾在中線上的側影；俯視往兩側退多少。 */
const nose = fairCurve([[0.2, -2.49], [0.3, -2.53], [0.4, -2.566], [0.5, -2.586], [0.6, -2.587], [0.67, -2.578], [0.72, -2.562], [0.78, -2.543], [0.95, -2.52], [1.06, -2.5], [1.14, -2.476]], 0.035);
const noseBow = evenCurve([[0, 0], [0.3, 0.005], [0.62, 0.022], [0.86, 0.043], [1, 0.06]], 0.2);
const tail = fairCurve([[0.25, 2.47], [0.36, 2.545], [0.46, 2.58], [0.58, 2.588], [0.72, 2.583], [0.8, 2.566], [0.87, 2.525], [0.93, 2.49], [1.05, 2.478], [1.2, 2.458], [1.34, 2.43], [1.55, 2.366], [1.76, 2.297], [1.85, 2.266]], 0.04);
/** 尾門：沒有保險桿的那一面，一路直下去。 */
const gate = fairCurve([[0.6, 2.498], [0.93, 2.49], [1.05, 2.478], [1.2, 2.458], [1.34, 2.43], [1.55, 2.366], [1.76, 2.297]], 0.1);
const tailBow = evenCurve([[0, 0], [0.4, 0.006], [0.7, 0.02], [0.85, 0.032], [1, 0.05]], 0.2);

/** 車側：直立的門板、肩線、窗台、往上收的玻璃屋。 */
function flank(x: number, y: number, z: number): number {
  const axle = z < 0 ? -AXLE_M : AXLE_M;
  const away = Math.hypot(z - axle, y - WHEEL.radiusM);
  const flare = 0.017 * ramp((FLARE_M[1] - away) / (FLARE_M[1] - FLARE_M[0]));
  // 稜線只在兩個輪拱之間；前後的葉子板與保險桿是直的。
  const between = ramp((z + 1) / 0.25) * ramp((1.05 - z) / 0.25);
  const door = x - wide(z) + tuck(y) * (0.35 + 0.65 * between) - flare;
  const belt = beltY(z);
  const above = softMax(y - belt, 0, 0.05);
  const under = above - (y - belt);
  const slope = (wide(z) - beltX(z)) / (belt - shoulderY(z));
  const shoulder = (x - beltX(z) - slope * under + 0.37 * above + 0.12 * above * above) * 0.9;
  return softMax(door, shoulder, 0.05);
}

/** 前擋那一面：中線上的一點、往上多斜、往兩側降多少。 */
const SCREEN = { zM: -0.46, yM: 1.765, slope: 0.53, bow: 0.12 } as const;

function roofs(x: number, y: number, z: number): number {
  const xx = x * x;
  const cabin = y - roof(z) + ROOF_CROWN * xx;
  if (z > 0.3) {
    return cabin;
  }
  const screen = (y - SCREEN.yM - (z - SCREEN.zM) * SCREEN.slope + SCREEN.bow * xx) * 0.88;
  // 引擎蓋中間高起來的一大塊，往車頭慢慢收窄。
  const edge = 0.66 + 0.09 * (z + 1.3);
  const dome = 0.022 * ramp((edge - x) / 0.1) * ramp((z + 2.5) / 0.5);
  return softMin(y - hood(z) + hoodCrown(z) * xx - dome, softMax(screen, cabin, 0.07), 0.02);
}

/** 頂面和側面交接的圓角寬。 */
const topRound = fairCurve([[-2.4, 0.07], [-1.5, 0.1], [-0.9, 0.08], [-0.3, 0.1], [0.5, 0.12], [2.4, 0.1]], 0.3);

const body = (rear: (y: number) => number): Field => (x, y, z) => {
  const high = ramp((y - 0.7) / 0.16);
  const around = z < 0
    ? softMax(flank(x, y, z), (nose(y) + noseBow(x) * (1 + 0.6 * high) + 0.24 * high * x ** 4 - z) * 0.97, 0.26 + 0.2 * high)
    : softMax(flank(x, y, z), z - rear(y) + tailBow(x), 0.17);
  return softMax(around, roofs(x, y, z), topRound(z));
};

export const suvField = body(tail);
export const gateField = body(gate);
/** 車頂後緣的擾流板：同一個車頂與側面，只是往後伸出去蓋住尾門玻璃的上緣。 */
export const spoilerField = body((y) => 2.392 - 0.35 * (y - 1.76));
