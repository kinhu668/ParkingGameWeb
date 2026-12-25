// 四門渦輪房車外加的空力件：前下唇、後下唇、側裙，以及車牌後面那塊面板。各自是一個曲面，右半邊。
import { fairCurve, ramp, softMax, softMin, type Field } from './surface';
import { frontPlan, rearPlan, tail, tailBow, turbosedanField } from './turbosedanShape';

/** 前下唇的稜線比保險桿的外框再往前多少（橫軸是 x²）。 */
const lipReach = fairCurve(
  [
    [0, 0.0024],
    [0.08, 0.025],
    [0.16, 0.021],
    [0.26, 0.0085],
    [0.4, 0.002],
    [0.6, 0.001],
    [0.74, -0.005],
  ],
  0.15,
);
/** 稜線的高度（橫軸是 x²）：中間低，稜線後面是往上接到進氣口的斜坡；外側高，後面是一道窄窄的台階。 */
export const lipEdge = fairCurve(
  [
    [0, 0.235],
    [0.06, 0.236],
    [0.1, 0.244],
    [0.14, 0.261],
    [0.2, 0.268],
    [0.4, 0.268],
    [0.6, 0.2685],
    [0.68, 0.275],
    [0.75, 0.284],
  ],
  0.04,
);
export const frontLip: Field = (x, y, z) => {
  const xx = x * x;
  const up = y - lipEdge(xx);
  const face = 0.6 * up * (up + 0.09);
  const behind = (0.37 + 5 * xx + 1.2 * ramp((xx - 0.1) / 0.05)) * up;
  return frontPlan(x, z, softMax(face, behind, 0.006) - lipReach(xx));
};

/** 後下唇兩件：上面一條帶子、下面一塊往外斜的板子。到側面往車輪那裡慢慢降低，下緣降得最多。 */
const RISE = (z: number): number => ramp((2.02 - z) / 0.5);
export const rearLipTop = (z: number): number => 0.405 - 0.034 * RISE(z);
export const rearLipGroove = (z: number): number => 0.376 - 0.036 * RISE(z);
export const rearLipLow = (z: number): number => 0.3 - 0.084 * RISE(z);
/** 帶子的面：一片直立的平面，上緣斜斜接進保險桿，下緣翻進車底。 */
const bandLean = (y: number, z: number): number =>
  0.0115 +
  2.5 * softMax(y - rearLipTop(z) + 0.001, 0, 0.005) +
  0.9 * softMax(rearLipLow(z) + 0.012 - y, 0, 0.016);
export const rearBand: Field = (x, y, z) => rearPlan(x, z, bandLean(y, z));
/** 下面那塊：從溝往下斜斜地伸出來，到底翻進車底；側面到車輪前慢慢和帶子齊平。 */
export const rearBar: Field = (x, y, z) => {
  const low = rearLipLow(z);
  const lean =
    -0.003 +
    0.36 * softMax(y - low - 0.022, 0, 0.02) +
    0.95 * softMax(low + 0.02 - y, 0, 0.024);
  const flush = ramp((1.93 - z) / 0.15);
  return rearPlan(x, z, lean + (bandLean(Math.min(y, rearLipTop(z) - 0.01), z) - lean) * flush);
};

/** 側裙：從車門下緣往外斜出來，到最凸的稜再收進車底；前後兩頭併進輪眉。 */
const skirtSide = fairCurve(
  [
    [-1, 0.819],
    [-0.55, 0.829],
    [0, 0.836],
    [0.5, 0.841],
    [1, 0.845],
  ],
  0.5,
);
const skirtLean = fairCurve(
  [
    [0.15, 0.03],
    [0.17, 0.004],
    [0.19, -0.013],
    [0.215, -0.0215],
    [0.235, -0.021],
    [0.27, -0.0115],
    [0.303, 0],
    [0.32, 0.012],
  ],
  0.03,
);
export const skirt: Field = (x, y, z) =>
  softMin(turbosedanField(x, y, z), x - skirtSide(z) + skirtLean(y), 0.02);

/** 車牌後面那塊面板：比尾板退進去，越往上退越多。 */
export const platePanel: Field = (x, y, z) =>
  z - tail(y) + tailBow(x * x) + 0.029 + 0.1 * (y - 0.7);
