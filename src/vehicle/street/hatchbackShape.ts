// 五門掀背的車身曲面（F < 0 在裡面）：車頭朝 −Z、右側 +X、公尺。
// 比例照五張照片解出來的點，再縮到車款表的長寬：楔形的車頭、拱形車頂、短而斜的後擋、寬的後葉子板。
import { evenCurve, fairCurve, ramp, softMax, softMin, type Field } from '../hero/surface';

export const AXLE_M = 1.2954;
export const WHEEL = { radiusM: 0.318, widthM: 0.21, rimRadiusM: 0.222 } as const;
/** 輪拱的鈑金邊離輪心多遠。 */
export const ARCH_M = 0.362;

/** 腰線那道稜（門把的高度）的半寬；兩條腰線的高度。 */
const wide = fairCurve([[-2, 0.79], [-1.6, 0.822], [-1.2, 0.826], [-0.6, 0.818], [0.3, 0.818], [0.9, 0.822], [1.4, 0.826], [1.7, 0.822], [2, 0.8]], 0.4);
export const ridgeY = fairCurve([[-2.05, 0.55], [-1.85, 0.625], [-1.6, 0.7], [-0.9, 0.79], [0.25, 0.862], [1, 0.888], [1.5, 0.885], [2, 0.87]], 0.35);
export const creaseY = fairCurve([[-0.9, 0.42], [0.25, 0.49], [0.9, 0.56]], 1);
/** 引擎蓋邊 → 窗台 → 後肩：高度、離中線多遠。 */
export const beltY = fairCurve([[-2.05, 0.68], [-1.85, 0.735], [-1.6, 0.805], [-1.35, 0.875], [-1.1, 0.93], [-0.85, 0.949], [-0.3, 0.959], [0.3, 0.979], [0.9, 1.005], [1.25, 1], [1.6, 0.967], [2, 0.945]], 0.3);
const beltX = fairCurve([[-2, 0.68], [-1.55, 0.735], [-1.15, 0.752], [-0.6, 0.757], [0.3, 0.765], [0.9, 0.753], [1.2, 0.75], [1.6, 0.752], [1.9, 0.74]], 0.35);
/** 窗台那道凹折多圓：前葉子板與車尾是大圓弧，車門上很利。 */
const beltRound = fairCurve([[-2, 0.1], [-1.3, 0.1], [-0.8, 0.03], [0.7, 0.03], [1.2, 0.12], [2, 0.16]], 0.2);
/** 玻璃屋往上收多少：到了後葉子板上面收得很快，那裡就是寬寬的後肩。 */
const tumble = fairCurve([[-0.9, 0.4], [0.3, 0.43], [0.9, 0.48], [1.2, 0.52], [1.4, 0.68], [1.6, 1.05], [1.8, 1.25], [2, 1.3]], 0.2);
/** 引擎蓋、車頂的中線與往兩側降多少。 */
const hood = fairCurve([[-2.08, 0.722], [-2, 0.765], [-1.85, 0.823], [-1.6, 0.893], [-1.35, 0.945], [-1.1, 0.985], [-0.8, 1.015]], 0.15);
const hoodCrown = fairCurve([[-2, 0.17], [-1.5, 0.12], [-0.9, 0.06]], 0.6);
const roof = fairCurve([[-0.6, 1.345], [-0.35, 1.388], [-0.05, 1.42], [0.3, 1.434], [0.65, 1.43], [1, 1.412], [1.3, 1.376], [1.55, 1.332]], 0.2);
const roofCrown = fairCurve([[-0.4, 0.11], [0.5, 0.1], [1.2, 0.11], [1.6, 0.1]], 0.5);
/** 後擋玻璃下面那一段斜的平台：再往後翻下去就是尾門的直面。 */
const shelf = fairCurve([[1.6, 1.028], [1.76, 0.987], [1.9, 0.945], [2.02, 0.9], [2.12, 0.857]], 0.15);
/** 頂面和側面交接的圓角寬。 */
const topRound = fairCurve([[-2.1, 0.08], [-1.4, 0.1], [-0.8, 0.07], [-0.2, 0.1], [0.8, 0.13], [1.4, 0.1], [1.8, 0.1], [2.1, 0.07]], 0.25);
/** 車頭、車尾在中線上的側影；俯視往兩側退多少。 */
const nose = fairCurve([[0.16, -1.99], [0.24, -2.03], [0.36, -2.074], [0.5, -2.099], [0.58, -2.099], [0.66, -2.074], [0.74, -2.035]], 0.1);
const noseBow = evenCurve([[0, 0], [0.18, 0.008], [0.34, 0.03], [0.48, 0.066], [0.6, 0.116], [0.7, 0.172], [0.8, 0.245]], 0.15);
const tail = fairCurve([[0.18, 2.035], [0.3, 2.068], [0.42, 2.088], [0.54, 2.104], [0.6, 2.102], [0.65, 2.065], [0.7, 2.027], [0.8, 2.027], [0.88, 2.03], [1, 2.02]], 0.06);
/** 尾門兩旁的葉子板沒有保險桿那一階，一路順著上去。 */
const tailSide = fairCurve([[0.18, 2.035], [0.3, 2.068], [0.42, 2.088], [0.54, 2.104], [0.6, 2.102], [0.68, 2.083], [0.8, 2.05], [1, 1.99]], 0.1);
const tailBow = evenCurve([[0, 0], [0.2, 0.002], [0.36, 0.009], [0.5, 0.026], [0.66, 0.07], [0.8, 0.14]], 0.15);
const NOSE_CORNER_M = 0.17;
const TAIL_CORNER_M = 0.2;

/** 門板：兩條腰線之間微微外鼓，下腰線以下淺淺凹進去再翻出來接門檻。 */
function door(x: number, y: number, z: number): number {
  const below = ridgeY(z) - y;
  const low = creaseY(z);
  const share = softMax((low - y) / (low - 0.25), 0, 0.3);
  const scoop = 6.75 * share * Math.max(1 - share, 0) ** 2;
  const between = ramp((z + 0.95) / 0.35) * ramp((0.95 - z) / 0.3);
  const lean = 0.014 * (below / 0.4) ** 2 * (1 - between);
  const sill = 0.018 * ramp((0.31 - y) / 0.08);
  // 葉子板在輪拱外面鼓起來一大圈，後面的更寬。
  const rear = z > 0;
  const away = Math.hypot(z - (rear ? AXLE_M : -AXLE_M), y - WHEEL.radiusM);
  const flare = (rear ? 0.026 : 0.022) * ramp(((rear ? 0.66 : 0.58) - away) / (rear ? 0.27 : 0.2));
  return x - wide(z) + 0.015 * scoop * between + lean - sill * between - flare;
}

/** 側面：門板、門把上面斜進窗台的肩、側窗。 */
function flank(x: number, y: number, z: number): number {
  const belt = beltY(z);
  const inset = beltX(z);
  const above = softMax(y - belt, 0, beltRound(z));
  const under = above - (y - belt);
  const slope = (wide(z) - inset) / (belt - ridgeY(z));
  const shoulder = (x - inset - slope * under + tumble(z) * above + 0.25 * above * above) * 0.82;
  return softMax(door(x, y, z), shoulder, 0.03 + 0.05 * ramp((-z - 1) / 0.6) + 0.04 * ramp((z - 0.9) / 0.5));
}

/** 前擋在中線上通過的一點與斜度；後擋也是。 */
const SCREEN = { zM: -0.48, yM: 1.377, slope: 0.62 } as const;
const HATCH = { zM: 1.76, yM: 0.985, slope: 0.82 } as const;

function roofs(x: number, y: number, z: number): number {
  const xx = x * x;
  const cabin = y - roof(z) + roofCrown(z) * xx;
  if (z < 0.2) {
    const screen = (y - SCREEN.yM - (z - SCREEN.zM) * SCREEN.slope + 0.22 * xx) * 0.85;
    // 引擎蓋兩側各一道往前收的稜。
    const spine = 0.012 * ramp((x - 0.36 - 0.14 * (z + 1)) / 0.2 + 0.5) * ramp((z + 2) / 0.5);
    return softMin(y - hood(z) + hoodCrown(z) * xx - spine, softMax(screen, cabin, 0.08), 0.02);
  }
  if (z < 1.1) {
    return cabin;
  }
  const glass = (y - HATCH.yM + (z - HATCH.zM) * HATCH.slope + 0.07 * xx) * 0.77;
  return softMin(softMax(cabin, glass, 0.06), y - shelf(z) - 0.03 * xx, 0.03);
}

function ends(x: number, y: number, z: number): number {
  if (z < 0) {
    return (nose(y) + noseBow(x) * (1 + 0.6 * ramp((y - 0.48) / 0.2)) - z) * 0.94;
  }
  // 尾門與尾燈那一段俯視比保險桿收得快，保險桿的肩才露得出來。
  const fender = ramp((x - 0.36) / 0.3);
  return z - tail(y) - (tailSide(y) - tail(y)) * fender + tailBow(x) * (1 + 1.7 * ramp((y - 0.55) / 0.25));
}

export const hatchbackField: Field = (x, y, z) => {
  const around = softMax(flank(x, y, z), ends(x, y, z), z < 0 ? NOSE_CORNER_M : TAIL_CORNER_M);
  return softMax(around, roofs(x, y, z), topRound(z));
};

/** 尾翼：車頂順著往後伸出後擋，同一條弧線；兩側接在 C 柱上。 */
export const spoilerField: Field = (x, y, z) => softMax(flank(x, y, Math.min(z, 1.36)), y - roof(z) + roofCrown(z) * x * x, 0.1);
