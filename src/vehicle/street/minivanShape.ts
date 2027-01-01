// 家用廂型車（MPV）的車身曲面（F < 0 在裡面）：車頭朝 −Z、右側 +X、公尺。
// 比例照四張照片解出來的點，再縮到車款表的長寬：短引擎蓋、很斜的前擋、一條線到底的長車頂。
import { evenCurve, fairCurve, ramp, softMax, softMin, type Field } from '../hero/surface';

export const AXLE_M = 1.50876;
export const WHEEL = { radiusM: 0.36, widthM: 0.225, rimRadiusM: 0.245 } as const;
/** 輪拱的鈑金邊離輪心多遠。 */
export const ARCH_M = 0.402;

/** 門把上面那道稜的半寬與高度：滑門上最高，往車尾一路降到尾燈底下。 */
const wide = fairCurve([[-2.3, 0.878], [-1.9, 0.9], [-1.4, 0.904], [-0.6, 0.91], [0.3, 0.913], [1.2, 0.91], [1.8, 0.904], [2.4, 0.886]], 0.4);
export const ridgeY = fairCurve([[-2.4, 0.7], [-2, 0.79], [-1.5, 0.895], [-1, 0.962], [-0.33, 1.002], [0.23, 1.031], [0.75, 1.05], [1.04, 1.032], [1.28, 1.002], [1.6, 0.958], [2.05, 0.893], [2.45, 0.84]], 0.25);
/** 車門下半那道彎鉤：從前葉子板彎下來，再往車尾慢慢升高。 */
export const creaseY = fairCurve([[-1.7, 0.76], [-1.3, 0.765], [-1.1, 0.745], [-0.95, 0.69], [-0.78, 0.611], [-0.56, 0.54], [-0.29, 0.518], [0.01, 0.53], [0.5, 0.567], [0.94, 0.598], [1.5, 0.62]], 0.16);
/** 引擎蓋邊 → 窗台：滑門的窗台先拱起來，到後側窗再降下去。 */
export const beltY = fairCurve([[-2.5, 0.79], [-2.2, 0.875], [-1.9, 0.94], [-1.5, 1.005], [-1.1, 1.03], [-0.6, 1.066], [0, 1.105], [0.35, 1.132], [0.7, 1.147], [0.9, 1.137], [1.12, 1.113], [1.35, 1.108], [1.7, 1.123], [2.1, 1.136], [2.5, 1.148]], 0.16);
const beltX = fairCurve([[-2.45, 0.72], [-2, 0.772], [-1.5, 0.806], [-1, 0.824], [-0.3, 0.832], [1, 0.832], [1.6, 0.826], [2.1, 0.806], [2.5, 0.775]], 0.35);
/** 窗台那道凹折多圓：前葉子板與車尾是大圓弧，車門上很利。 */
const beltRound = fairCurve([[-2.2, 0.1], [-1.5, 0.1], [-1, 0.035], [1.4, 0.03], [2.4, 0.03]], 0.2);
/** 玻璃屋往上收多少。 */
const tumble = fairCurve([[-1.3, 0.24], [-0.4, 0.21], [1, 0.19], [2.3, 0.22]], 0.5);
const hood = fairCurve([[-2.52, 0.79], [-2.44, 0.84], [-2.3, 0.896], [-2.1, 0.954], [-1.85, 1.01], [-1.6, 1.051], [-1.3, 1.088], [-1, 1.11]], 0.15);
const hoodCrown = fairCurve([[-2.5, 0.06], [-2, 0.085], [-1.4, 0.08]], 0.6);
const roof = fairCurve([[-0.8, 1.47], [-0.5, 1.553], [-0.2, 1.611], [0.2, 1.654], [0.7, 1.677], [1.2, 1.676], [1.7, 1.654], [2.1, 1.622], [2.4, 1.59]], 0.2);
const roofCrown = fairCurve([[-0.5, 0.14], [0.4, 0.13], [2.2, 0.12]], 0.5);
/** 頂面和側面交接的圓角寬。 */
const topRound = fairCurve([[-2.4, 0.07], [-1.5, 0.12], [-0.9, 0.09], [-0.2, 0.13], [0.8, 0.16], [1.9, 0.15], [2.4, 0.1]], 0.25);
/** 車頭、車尾在中線上的側影；俯視往兩側退多少。 */
const nose = fairCurve([[0.16, -2.47], [0.24, -2.498], [0.33, -2.5065], [0.42, -2.505], [0.5, -2.503], [0.58, -2.495], [0.68, -2.477], [0.78, -2.45], [0.86, -2.42]], 0.1);
const noseBow = evenCurve([[0, 0], [0.2, 0.002], [0.4, 0.014], [0.55, 0.034], [0.7, 0.072], [0.8, 0.118]], 0.15);
const tail = fairCurve([[0.2, 2.455], [0.28, 2.494], [0.36, 2.51], [0.46, 2.5155], [0.545, 2.506], [0.6, 2.478], [0.66, 2.469], [0.745, 2.475], [0.84, 2.46], [0.98, 2.463], [1.08, 2.457], [1.15, 2.43], [1.25, 2.36], [1.4, 2.25], [1.55, 2.14], [1.7, 2.03]], 0.07);
const tailBow = evenCurve([[0, 0], [0.25, 0.003], [0.45, 0.009], [0.6, 0.024], [0.72, 0.045], [0.84, 0.085]], 0.15);
const NOSE_CORNER_M = 0.14;
const TAIL_CORNER_M = 0.15;

/** 門板：稜線到彎鉤之間凹進去，彎鉤以下往內收，最下面再折一次接門檻。 */
function door(x: number, y: number, z: number): number {
  const low = creaseY(z);
  const share = (ridgeY(z) - y) / (ridgeY(z) - low);
  const between = ramp((z + 1.12) / 0.45) * ramp((1.3 - z) / 0.45);
  const inside = Math.min(Math.max(share, 0), 1);
  // 兩段在彎鉤那裡相交，圓角只有兩公分寬，亮光才是一條線。
  const hollow = 0.026 * 6.75 * inside * inside * (1 - inside);
  const under = softMax(low - y, 0, 0.03);
  const tuck = 0.045 * under + 0.1 * softMax(0.375 - y, 0, 0.03);
  const lean = 0.016 * (Math.max(ridgeY(z) - y, 0) / 0.5) ** 2 * (1 - between);
  // 葉子板在輪拱外面鼓起來一圈。
  const axle = z < 0 ? -AXLE_M : AXLE_M;
  const away = Math.hypot(z - axle, y - WHEEL.radiusM);
  const flare = 0.022 * ramp((0.6 - away) / 0.19);
  return x - wide(z) + (hollow + tuck) * between + lean - flare;
}

/** 側面：門板、稜線上面斜進窗台的肩、側窗。 */
function flank(x: number, y: number, z: number): number {
  const belt = beltY(z);
  const inset = beltX(z);
  const above = softMax(y - belt, 0, beltRound(z));
  const under = above - (y - belt);
  const slope = (wide(z) - inset) / (belt - ridgeY(z));
  const shoulder = (x - inset - slope * under + tumble(z) * above + 0.25 * above * above) * 0.9;
  return softMax(door(x, y, z), shoulder, 0.04 + 0.05 * ramp((-z - 1) / 0.6) + 0.03 * ramp((z - 1.2) / 0.8));
}

/** 前擋那一面在中線上的一點、往上多斜。 */
const SCREEN = { zM: -0.572, yM: 1.525, slope: 0.47 } as const;

function roofs(x: number, y: number, z: number): number {
  const xx = x * x;
  const cabin = y - roof(z) + roofCrown(z) * xx;
  if (z > 0.2) {
    return cabin;
  }
  const screen = (y - SCREEN.yM - (z - SCREEN.zM) * SCREEN.slope + 0.16 * xx) * 0.9;
  // 引擎蓋兩側各一道往前收的稜。
  const spine = 0.013 * ramp((x - 0.42 - 0.16 * (z + 1.4)) / 0.1 + 0.5) * ramp((z + 2.45) / 0.5);
  return softMin(y - hood(z) + hoodCrown(z) * xx - spine, softMax(screen, cabin, 0.1), 0.02);
}

function ends(x: number, y: number, z: number): number {
  if (z < 0) {
    return (nose(y) + noseBow(x) * (1 + 1.3 * ramp((y - 0.45) / 0.4)) - z) * 0.97;
  }
  return (z - tail(y) + tailBow(x) * (1 + 0.7 * ramp((y - 0.58) / 0.14))) * (1 - 0.18 * ramp((y - 1.1) / 0.1));
}

export const minivanField: Field = (x, y, z) => {
  const around = softMax(flank(x, y, z), ends(x, y, z), z < 0 ? NOSE_CORNER_M : TAIL_CORNER_M - 0.06 * ramp((y - 1.05) / 0.15));
  return softMax(around, roofs(x, y, z), z < 1.9 ? topRound(z) : topRound(z) * (1 - 0.6 * ramp((z - 1.9) / 0.3)));
};
