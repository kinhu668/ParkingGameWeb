// 小型跨界休旅車的車身曲面（F < 0 在裡面）：車頭朝 −Z、右側 +X、公尺。
// 比例照前後五張照片一起解出來的點，再縮到車款表的長寬高。
import { evenCurve, fairCurve, ramp, softMax, softMin, type Field } from '../hero/surface';

export const AXLE_M = 1.34112;
export const WHEEL = { radiusM: 0.35, widthM: 0.225, rimRadiusM: 0.246 } as const;
/** 輪拱的開口：圓心比輪心高一點、半徑；外面一圈黑色飾板的外緣。 */
export const ARCH_Y_M = 0.372;
export const ARCH_M = 0.388;
export const ARCH_TRIM_M = 0.463;
/** 黑色飾板（輪拱、門檻、保險桿下半）比烤漆凸出多少。 */
export const CLAD_M = 0.012;

/** 車門最寬的那道肩（門把的高度）：半寬、高度。 */
const wide = fairCurve([[-2.1, 0.812], [-1.8, 0.838], [-1.34, 0.848], [-0.6, 0.84], [0.3, 0.842], [1.1, 0.848], [1.6, 0.85], [2.1, 0.84]], 0.4);
export const ridgeY = fairCurve([[-2.2, 0.66], [-1.9, 0.76], [-1.6, 0.84], [-1, 0.93], [-0.3, 0.985], [0.3, 1.0], [1.1, 1.03], [1.7, 1.045], [2.1, 1.04]], 0.35);
/** 引擎蓋邊 → 窗台 → 尾門邊：高度、離中線多遠。 */
export const beltY = fairCurve([[-2.2, 0.83], [-2, 0.9], [-1.8, 0.958], [-1.6, 1.005], [-1.3, 1.06], [-1.05, 1.095], [-0.88, 1.108], [-0.3, 1.126], [0.27, 1.145], [0.8, 1.17], [1.25, 1.198], [1.7, 1.215], [2.1, 1.22]], 0.3);
const beltX = fairCurve([[-2.2, 0.69], [-1.9, 0.74], [-1.6, 0.762], [-1.2, 0.765], [-0.88, 0.756], [-0.3, 0.762], [0.27, 0.763], [0.8, 0.75], [1.25, 0.727], [1.7, 0.7], [2.1, 0.68]], 0.35);
/** 窗台那道凹折多圓。 */
const beltRound = fairCurve([[-2, 0.1], [-1.4, 0.1], [-0.9, 0.05], [0.9, 0.04], [1.5, 0.12], [2, 0.14]], 0.2);
/** 玻璃屋往上收多少。 */
const tumble = fairCurve([[-0.9, 0.36], [0.3, 0.37], [1.1, 0.4], [1.9, 0.4]], 0.5);
/** 引擎蓋與車頂的中線、往兩側降多少。 */
const hood = fairCurve([[-2.28, 0.84], [-2.17, 0.93], [-2, 1.005], [-1.8, 1.062], [-1.5, 1.12], [-1.25, 1.155], [-1.05, 1.175], [-0.8, 1.19]], 0.15);
const hoodCrown = fairCurve([[-2.15, 0.17], [-1.6, 0.1], [-1, 0.045]], 0.6);
const roof = fairCurve([[-0.6, 1.49], [-0.42, 1.548], [-0.15, 1.607], [0.15, 1.635], [0.45, 1.6435], [0.85, 1.639], [1.25, 1.62], [1.6, 1.588], [2, 1.54]], 0.25);
const roofCrown = fairCurve([[-0.5, 0.12], [0.5, 0.13], [1.9, 0.15]], 0.5);
/** 頂面和側面交接的圓角寬。 */
const topRound = fairCurve([[-2.1, 0.08], [-1.4, 0.1], [-0.9, 0.08], [-0.2, 0.12], [0.8, 0.14], [1.9, 0.12]], 0.25);
/** 車頭、車尾在中線上的側影；俯視往兩側退多少。 */
const nose = fairCurve([[0.16, -2.225], [0.26, -2.25], [0.36, -2.254], [0.5, -2.256], [0.58, -2.264], [0.74, -2.262], [0.84, -2.232], [0.94, -2.185]], 0.1);
const noseBow = evenCurve([[0, 0], [0.18, 0.006], [0.35, 0.037], [0.5, 0.088], [0.65, 0.15], [0.78, 0.235], [0.9, 0.33]], 0.15);
const tail = fairCurve([[0.18, 2.2], [0.3, 2.248], [0.42, 2.267], [0.54, 2.268], [0.61, 2.26], [0.7, 2.25], [0.85, 2.247], [1, 2.243], [1.1, 2.226], [1.2, 2.18], [1.35, 2.072], [1.5, 1.957], [1.65, 1.84]], 0.08);
const tailBow = evenCurve([[0, 0], [0.27, 0.005], [0.5, 0.026], [0.62, 0.05], [0.72, 0.088], [0.84, 0.17]], 0.15);
const NOSE_CORNER_M = 0.17;
const TAIL_CORNER_M = 0.12;

/** 門板：肩以下微微往裡收，門檻上面再翻出來；輪拱外面鼓一圈。 */
function door(x: number, y: number, z: number): number {
  const below = ridgeY(z) - y;
  const between = ramp((z + 1.05) / 0.35) * ramp((1.05 - z) / 0.35);
  const scoop = 0.02 * ramp(below / 0.32) * (1 - ramp((0.72 - y) / 0.3));
  const lean = 0.014 * (below / 0.5) ** 2 * (1 - between);
  const sill = 0.03 * ramp((0.36 - y) / 0.2);
  const away = Math.hypot(z - (z < 0 ? -AXLE_M : AXLE_M), y - WHEEL.radiusM);
  const flare = 0.018 * ramp((0.66 - away) / 0.2);
  return x - wide(z) + scoop * between + lean + sill - flare;
}

/** 側面：門板、門把上面斜進窗台的肩、側窗。 */
function flank(x: number, y: number, z: number): number {
  const belt = beltY(z);
  const inset = beltX(z);
  const above = softMax(y - belt, 0, beltRound(z));
  const under = above - (y - belt);
  const slope = (wide(z) - inset) / (belt - ridgeY(z));
  const shoulder = (x - inset - slope * under + tumble(z) * above + 0.12 * above * above) * 0.84;
  return softMax(door(x, y, z), shoulder, 0.04 + 0.05 * ramp((Math.abs(z) - 1) / 0.6));
}

/** 引擎蓋那兩道稜離中線多遠：往車頭收攏。 */
export const creaseX = (z: number): number => 0.53 + 0.1 * (z + 1.4);

/** 前擋那一面在 1.5 m 高的地方離車身中心多遠、往上多斜。 */
const SCREEN = { zM: -0.42, yM: 1.535, slope: 0.53 } as const;

function roofs(x: number, y: number, z: number): number {
  const xx = x * x;
  const cabin = y - roof(z) + roofCrown(z) * xx;
  if (z > 0.2) {
    return cabin;
  }
  const screen = (y - SCREEN.yM - (z - SCREEN.zM) * SCREEN.slope + 0.18 * xx) * 0.87;
  // 引擎蓋中間比兩側高一階：兩道往前收攏的稜。
  const plateau = 0.026 * (1 - ramp((x - creaseX(z)) / 0.09 + 0.5)) * ramp((z + 2.05) / 0.5);
  return softMin(y - hood(z) + hoodCrown(z) * xx - plateau, softMax(screen, cabin, 0.08), 0.02);
}

function ends(x: number, y: number, z: number): number {
  if (z < 0) {
    return (nose(y) + noseBow(x) * (1 + 0.15 * ramp((y - 0.6) / 0.25)) - z) * 0.97;
  }
  return (z - tail(y) + tailBow(x) * (1 + 0.3 * ramp((y - 0.56) / 0.14) + 0.5 * ramp((y - 1.1) / 0.3))) * (1 - 0.2 * ramp((y - 1.1) / 0.15));
}

export const crossoverField: Field = (x, y, z) => {
  const around = softMax(flank(x, y, z), ends(x, y, z), z < 0 ? NOSE_CORNER_M : TAIL_CORNER_M);
  return softMax(around, roofs(x, y, z), topRound(z));
};

/** 車頂尾翼的頂面：側面照車身，往後接著車頂的弧線平平地伸出去。 */
const wing = fairCurve([[1.5, 1.607], [1.7, 1.587], [1.85, 1.567], [2.05, 1.544]], 0.2);
export const spoilerField: Field = (x, y, z) => softMax(flank(x, y, z), y - wing(z) + 0.147 * x * x, 0.1);
