// 中置引擎輕型敞篷車的車身曲面（F < 0 在裡面），到腰線為止；擋風玻璃是另一片曲面。
// 數值是用五張照片一起解出鏡頭位置後擬合的；z = 0 在車身長的正中間。
import { fairCurve, ramp, softMax, softMin, type Curve, type Field } from './surface';

/** 節點的位置一排、數值一排。 */
function curve(at: readonly number[], value: readonly number[], calmM: number): Curve {
  return fairCurve(
    at.map((t, i) => [t, value[i]!] as const),
    calmM,
  );
}

/** 側面：半寬（沿車長），上下往內收多少（沿高度）。 */
const halfWidth = curve(
  [-1.5, -1.1, -0.65, 0, 0.55, 1, 1.25, 1.5],
  [0.7255, 0.7057, 0.7011, 0.6872, 0.6929, 0.6939, 0.6816, 0.6852],
  0.2,
);
const tuck = curve(
  [0.16, 0.2, 0.25, 0.3, 0.36, 0.44, 0.54, 0.64, 0.74, 0.84],
  [0.1001, 0.0673, 0.0354, 0.0173, 0.0049, -0.0026, -0.0039, -0.0089, -0.0012, -0.01],
  0.05,
);
/** 上面：中線的高度、離中線 0.6 m 處的高度，兩者之間是拋物線；轉到側面的圓角多寬。 */
const crown = curve(
  [-1.6, -1.45, -1.3, -1.1, -0.9, -0.7, -0.2, 0.5, 0.95, 1.1, 1.25, 1.4, 1.55],
  [0.5666, 0.6229, 0.6689, 0.7464, 0.7881, 0.8331, 0.867, 0.9005, 0.8943, 0.876, 0.838, 0.8276, 0.8345],
  0.12,
);
const ridge = curve(
  [-1.6, -1.45, -1.3, -1.1, -0.9, -0.76, -0.62, -0.45, -0.2, 0.2, 0.55, 0.8, 1, 1.2, 1.4, 1.55],
  [0.5515, 0.5999, 0.6636, 0.711, 0.7489, 0.7591, 0.7966, 0.8003, 0.7995, 0.7922, 0.8187, 0.8497, 0.8779, 0.8913, 0.879, 0.8465],
  0.08,
);
const RIDGE_X2 = 0.36;
const shoulder = curve(
  [-1.5, -1.2, -0.9, -0.62, -0.35, 0, 0.5, 0.9, 1.2, 1.5],
  [0.2136, 0.3476, 0.1389, 0.2089, 0.3147, 0.179, 0.112, 0.3598, 0.4401, 0.3827],
  0.2,
);
/** 車頭與車尾的正面：中線離車身中心多遠（沿高度）、往兩旁退多少、和側面的圓角多寬。 */
const nose = curve(
  [0.18, 0.24, 0.3, 0.36, 0.42, 0.48, 0.54, 0.6],
  [1.5774, 1.578, 1.5913, 1.6301, 1.682, 1.6441, 1.5944, 1.6673],
  0.06,
);
const noseRound = curve([0.25, 0.4, 0.55], [0.2157, 0.4414, 0.5309], 0.1);
const tail = curve(
  [0.24, 0.3, 0.36, 0.42, 0.5, 0.58, 0.64, 0.7, 0.76, 0.82],
  [1.5411, 1.5909, 1.6403, 1.6487, 1.6225, 1.6682, 1.6096, 1.5816, 1.5872, 1.5876],
  0.05,
);
const tailSweep = curve([0.3, 0.5, 0.7], [0.1919, 0.1133, -0.05], 0.1);
const tailRound = curve([0.3, 0.5, 0.7], [0.05, 0.2565, 0.4], 0.1);
/** 車身的底：比鈑金的下緣低一點，下緣才還是直立的。 */
const UNDER_Y_M = 0.17;

/** 車頭的正面（正的是外面）。 */
function noseFace(x: number, y: number, z: number): number {
  const q = x * x;
  return -z - nose(y) + (0.1965 - 0.0913 * q) * q;
}
function tailFace(x: number, y: number, z: number): number {
  const q = x * x;
  return z - tail(y) + (tailSweep(y) - 0.0135 * q) * q;
}

/** 門上那道稜線：往前接著翼子板的下緣，往後是進氣口的上緣。底下的門板往裡凹，到門下緣的稜線才出來。 */
export const doorCrease = curve([-1, -0.66, 0, 0.57], [0.612, 0.639, 0.672, 0.7], 0.2);
export const doorLedge = curve([-0.62, -0.09, 0.22, 0.38, 0.48], [0.34, 0.353, 0.362, 0.368, 0.372], 0.2);
/** 一階斜面：0 到 1 之間是直的，兩頭小小的圓角（往外多伸 0.3）。 */
const bevel = (t: number): number => softMin(softMax(t, 0, 0.3), 1, 0.3);
const CREASE_M = 0.014;
const LEDGE_M = 0.021;
/** 門板凹進去多少：越往後越深，空氣才順著流進門後的進氣口。 */
function scoop(y: number, z: number): number {
  const below = (doorCrease(z) - y) / CREASE_M;
  const above = (y - doorLedge(z)) / LEDGE_M;
  if (below < -0.3 || above < -0.3 || z < -1.25) {
    return 0;
  }
  const deepM = 0.0015 + 0.0065 * ramp((z + 0.8) / 1.35);
  const slope = 0.8 + 0.2 * ramp(above / 15);
  return deepM * slope * bevel(below) * bevel(above) * ramp((z + 1.25) / 0.2);
}

/** 前保險桿下緣翻出來的唇：稜線的高度，往輪拱升高、變薄。 */
const lipCrest = curve([0, 0.3, 0.49, 0.558, 0.611, 0.649, 0.68], [0.252, 0.252, 0.252, 0.257, 0.264, 0.272, 0.283], 0.05);
/** 平滑的框（圖表上的一塊）：裡面是負的，離邊多遠。 */
function patch(x: number, y: number, [outX, lowY, highY]: readonly [number, number, number], roundM: number): number {
  return softMax(softMax(y - highY, lowY - y, 0.03), x - outX, roundM);
}
/** 兩排進氣孔、車尾兩排散熱孔各在一塊淺淺的凹面裡；大燈內側那一頭的車身斜斜地沉下去。 */
const NOSE_DISH = [0.5, 0.266, 0.406] as const;
const TAIL_DISH = [0.542, 0.382, 0.519] as const;
const DISH_M = 0.006;

/** 前保險桿上的起伏：凸出來多少。 */
function noseRelief(x: number, y: number): number {
  const lip = (0.003 + 0.01 * (1 - ramp((x - 0.42) / 0.27))) * (1 - ramp((y - lipCrest(x) + 0.006) / 0.02));
  const dish = DISH_M * ramp(-patch(x, y, NOSE_DISH, 0.06) / 0.016);
  // 大燈底下的保險桿上緣微微鼓出來，燈坐在它後面一點。
  const under = 0.4535 - y;
  const step = (under > 0 ? 0.0035 * ramp(under / 0.011) * (1 - ramp((under - 0.02) / 0.09)) : -0.002 * (1 - ramp(-under / 0.04))) * ramp((x - 0.33) / 0.06);
  const lamp = softMax(Math.abs(y - 0.488) - 0.037, 0.307 - x, 0.04);
  const lid = 0.007 * (1 - ramp((lamp - 0.002) / 0.026)) * (1 - ramp((x - 0.33) / 0.12)) * (1 - ramp((y - 0.507) / 0.016));
  return lip + step - dish - lid;
}

/** 後保險桿的上緣（板縫）：中間在行李廂蓋底下，尾燈底下低一階，繞到側面一直到輪拱。 */
const tailSeam = curve([-1.31, -0.95, -0.882, -0.811, -0.747, -0.639], [0.622, 0.624, 0.631, 0.629, 0.627, 0.621], 0.03);
const tailSeamY = (x: number, z: number): number => tailSeam(Math.max(x - z, -1.31)) + 0.03 * (1 - ramp((x - 0.287) / 0.033));
/** 後保險桿上的起伏：比上面的燈和鈑金凸出一公分，上緣是圓的；往輪拱兩片又平了。 */
function tailRelief(x: number, y: number, z: number): number {
  const under = tailSeamY(x, z) - y;
  const proud = 0.3 + 0.7 * ramp((z - 1.34) / 0.2);
  const step = under > 0 ? 0.0065 * ramp(under / 0.017) * (1 - ramp((under - 0.03) / 0.14)) : -0.004 * (1 - ramp(-under / 0.11));
  return step * proud - DISH_M * ramp(-patch(x, y, TAIL_DISH, 0.06) / 0.016);
}

/** 整個車身（右半邊）；門與前輪後面的側板是凹進去的，另外算。 */
export const keiroadsterField: Field = (x, y, z) => {
  const ahead = z < 0;
  const side = x - halfWidth(z) + tuck(y);
  let wall = ahead
    ? softMax(side, noseFace(x, y, z), noseRound(y))
    : softMax(side, tailFace(x, y, z), tailRound(y));
  if (z < -1.3) {
    wall -= noseRelief(x, y) * ramp((-1.3 - z) / 0.08);
  } else if (z > 1.3) {
    wall -= tailRelief(x, y, z);
  }
  const middle = crown(z);
  const top = y - middle + ((middle - ridge(z)) * x * x) / RIDGE_X2;
  return softMax(softMax(wall, top, Math.max(shoulder(z), 0.02)), UNDER_Y_M - y, 0.02);
};

export const doorField: Field = (x, y, z) => keiroadsterField(x + scoop(y, z), y, z);

/** 前輪後面的側板：比翼子板往裡，越靠輪拱退得越多；接著車門的地方是平的。 */
export const sidePanelField: Field = (x, y, z) =>
  doorField(x + 0.0165 * ramp((-0.66 - z) / 0.2), y, z);

/** 擋風玻璃的外表面：往後躺 60°，左右兩邊往後彎。 */
export function windscreenZ(x: number, y: number): number {
  const rise = y - 0.79;
  return -0.829 + 1.77 * rise + (0.65 - 0.609 * rise) * x * x;
}
/** 同一片面寫成場（前面是外面）；乘上斜度，沉多深才是公尺。 */
export const windscreenField: Field = (x, y, z) => 0.492 * (windscreenZ(x, y) - z);
