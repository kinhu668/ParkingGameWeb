// 中型房車的車身曲面（F < 0 在裡面）：車頭朝 −Z、右側 +X、公尺。
// 比例照四張後側面的照片解出來的點，再縮到車款表的長寬；車頭照同一種語言自己畫。
import { evenCurve, fairCurve, ramp, softMax, softMin, type Field } from '../hero/surface';

export const AXLE_M = 1.40208;
export const WHEEL = { radiusM: 0.335, widthM: 0.215, rimRadiusM: 0.24 } as const;
/** 輪拱的鈑金邊離輪心多遠。 */
export const ARCH_M = 0.376;

/** 腰線那道稜（門把的高度）的半寬；兩條腰線的高度。 */
const wide = fairCurve([[-2.1, 0.8], [-1.75, 0.842], [-1.3, 0.853], [-0.6, 0.845], [0.3, 0.845], [1.1, 0.85], [1.7, 0.856], [2.1, 0.84]], 0.4);
export const ridgeY = fairCurve([[-2.2, 0.56], [-1.95, 0.665], [-1.7, 0.735], [-0.95, 0.778], [0.25, 0.856], [1.2, 0.888], [2.1, 0.9]], 0.35);
export const creaseY = fairCurve([[-0.95, 0.455], [0.25, 0.585], [0.95, 0.672]], 1);
/** 引擎蓋邊 → 窗台 → 行李廂邊：高度、離中線多遠。 */
export const beltY = fairCurve([[-2.15, 0.715], [-1.95, 0.79], [-1.7, 0.865], [-1.4, 0.92], [-1, 0.95], [-0.5, 0.96], [0.3, 0.978], [1, 1.004], [1.7, 1.015], [2.2, 1.02]], 0.35);
const beltX = fairCurve([[-2.15, 0.7], [-1.7, 0.745], [-1.2, 0.752], [-0.6, 0.753], [0.3, 0.76], [1, 0.732], [1.4, 0.706], [1.8, 0.682], [2.2, 0.66]], 0.35);
/** 窗台那道凹折多圓：前葉子板與車尾是大圓弧，車門上很利。 */
const beltRound = fairCurve([[-2, 0.1], [-1.3, 0.1], [-0.8, 0.03], [0.9, 0.03], [1.4, 0.1], [2, 0.14]], 0.2);
/** 玻璃屋往上收多少。 */
const tumble = fairCurve([[-0.9, 0.42], [0.3, 0.44], [1, 0.4], [1.8, 0.42]], 0.5);
/** 引擎蓋、車頂、後擋的中線與往兩側降多少。 */
const hood = fairCurve([[-2.2, 0.715], [-2.08, 0.782], [-1.9, 0.848], [-1.65, 0.912], [-1.35, 0.965], [-1, 1], [-0.7, 1.01]], 0.15);
const hoodCrown = fairCurve([[-2.15, 0.16], [-1.5, 0.11], [-0.9, 0.07]], 0.6);
const roof = fairCurve([[-0.6, 1.33], [-0.35, 1.372], [-0.1, 1.407], [0.25, 1.43], [0.6, 1.427], [0.95, 1.408], [1.25, 1.37], [1.45, 1.309], [1.65, 1.217], [1.9, 1.095]], 0.14);
const roofCrown = fairCurve([[-0.4, 0.11], [0.5, 0.1], [1.3, 0.12], [1.9, 0.08]], 0.5);
/** 行李廂蓋：後緣微微翹起。 */
const deck = fairCurve([[1.7, 1.108], [1.9, 1.1], [2.08, 1.087], [2.2, 1.08], [2.3, 1.078]], 0.2);
/** 頂面和側面交接的圓角寬。 */
const topRound = fairCurve([[-2.1, 0.09], [-1.4, 0.1], [-0.8, 0.07], [-0.2, 0.1], [0.8, 0.13], [1.5, 0.09], [2.1, 0.06]], 0.25);
/** 車頭、車尾在中線上的側影；俯視往兩側退多少。 */
const nose = fairCurve([[0.16, -2.25], [0.24, -2.272], [0.33, -2.2795], [0.5, -2.271], [0.6, -2.252], [0.68, -2.224], [0.76, -2.19]], 0.1);
const noseBow = evenCurve([[0, 0], [0.18, 0.003], [0.34, 0.027], [0.5, 0.075], [0.66, 0.158], [0.8, 0.255]], 0.15);
const tail = fairCurve([[0.2, 2.24], [0.34, 2.272], [0.46, 2.2825], [0.56, 2.283], [0.63, 2.275], [0.68, 2.258], [0.8, 2.254], [0.93, 2.268], [1, 2.27], [1.06, 2.262], [1.12, 2.245]], 0.07);
const tailBow = evenCurve([[0, 0], [0.2, 0.002], [0.36, 0.014], [0.5, 0.039], [0.66, 0.09], [0.8, 0.16]], 0.15);
const NOSE_CORNER_M = 0.17;
const TAIL_CORNER_M = 0.26;

/** 門板：兩條腰線之間微微外鼓，下腰線以下凹進去再翻出來接門檻。 */
function door(x: number, y: number, z: number): number {
  const below = ridgeY(z) - y;
  const low = creaseY(z);
  const under = (low - y) / (low - 0.27);
  const share = softMax(under, 0, 0.12);
  const scoop = 6.75 * share * Math.max(1 - share, 0) ** 2;
  const between = ramp((z + 1.05) / 0.35) * ramp((1 - z) / 0.3);
  const lean = 0.012 * (below / 0.4) ** 2 * (1 - between);
  const sill = 0.012 * ramp((0.3 - y) / 0.06);
  // 葉子板在輪拱外面鼓起來一圈。
  const axle = z < 0 ? -AXLE_M : AXLE_M;
  const away = Math.hypot(z - axle, y - WHEEL.radiusM);
  const flare = 0.022 * ramp((0.57 - away) / 0.19);
  return x - wide(z) + 0.024 * scoop * between + lean - sill * between - flare;
}

/** 側面：門板、門把上面斜進窗台的肩、側窗。 */
function flank(x: number, y: number, z: number): number {
  const belt = beltY(z);
  const inset = beltX(z);
  const above = softMax(y - belt, 0, beltRound(z));
  const under = above - (y - belt);
  const slope = (wide(z) - inset) / (belt - ridgeY(z));
  const shoulder = (x - inset - slope * under + tumble(z) * above + 0.25 * above * above) * 0.84;
  return softMax(door(x, y, z), shoulder, 0.02 + 0.05 * ramp((-z - 1) / 0.6));
}

/** 前擋那一面在 1.37 m 高的地方離車身中心多遠、往上多斜。 */
const SCREEN = { zM: -0.33, yM: 1.372, slope: 0.535 } as const;

function roofs(x: number, y: number, z: number): number {
  const xx = x * x;
  const cabin = y - roof(z) + roofCrown(z) * xx;
  if (z < 0.2) {
    const screen = (y - SCREEN.yM - (z - SCREEN.zM) * SCREEN.slope + 0.2 * xx) * 0.87;
    // 引擎蓋兩側各一道往前收的稜。
    const spine = 0.014 * ramp((x - 0.36 - 0.12 * (z + 1)) / 0.09 + 0.5) * ramp((z + 2.15) / 0.5);
    return softMin(y - hood(z) + hoodCrown(z) * xx - spine, softMax(screen, cabin, 0.08), 0.02);
  }
  return z < 1.3 ? cabin : softMin(cabin, y - deck(z) + 0.07 * xx, 0.03);
}

function ends(x: number, y: number, z: number): number {
  if (z < 0) {
    return (nose(y) + noseBow(x) * (1 + 0.2 * ramp((y - 0.55) / 0.2)) - z) * 0.97;
  }
  // 尾燈那一段俯視比保險桿收得快，保險桿的肩才露得出來。
  return z - tail(y) + tailBow(x) * (1 + 0.9 * ramp((y - 0.62) / 0.2));
}

export const midsizeField: Field = (x, y, z) => {
  const around = softMax(flank(x, y, z), ends(x, y, z), z < 0 ? NOSE_CORNER_M : TAIL_CORNER_M);
  return softMax(around, roofs(x, y, z), topRound(z));
};
