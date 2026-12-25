// 水平對臥四門房車外加的空力件：前下巴（車身色的飾條和黑色的唇）、側裙、後保險桿的包角。各自是一個曲面，右半邊。
import { boxersedanField } from './boxersedanShape';
import type { Point } from './bucket';
import { fairCurve, ramp, softMax, softMin, type Field } from './surface';

/** 前下巴上面的車身色飾條：比保險桿凸出一點，到輪子前面收平。 */
export const chinStrip: Field = (x, y, z) =>
  boxersedanField(x, y, z) - 0.001 - 0.008 * ramp((0.75 - x) / 0.1);

/** 黑色下唇的上緣與下緣（橫軸是 x）：中間藏在保險桿底下，外側接著車身色的飾條。 */
export const lipTop = fairCurve(
  [
    [0, 0.247],
    [0.1, 0.247],
    [0.2, 0.247],
    [0.3, 0.246],
    [0.37, 0.24],
    [0.44, 0.226],
    [0.6, 0.216],
    [0.707, 0.207],
    [0.74, 0.194],
    [0.78, 0.187],
  ],
  0.02,
);
export const lipLow = fairCurve(
  [
    [0, 0.185],
    [0.23, 0.18],
    [0.45, 0.172],
    [0.6, 0.17],
    [0.705, 0.166],
    [0.765, 0.151],
    [0.8, 0.145],
  ],
  0.05,
);
/** 下唇的俯視外形照保險桿這個高度的斷面；越往下越往前伸。 */
const LIP_PLAN_Y_M = 0.3;
export const frontLip: Field = (x, y, z) => {
  const low = lipLow(x);
  const share = (y - low) / (lipTop(x) - low);
  return boxersedanField(x, LIP_PLAN_Y_M, z) + 0.031 * softMax(0, share, 0.3);
};

/** 側裙：從門檻往外斜出來的一片亮的檯面，外緣往下是直的，到底收進車底。 */
const skirtSide = fairCurve(
  [
    [-0.95, 0.824],
    [-0.8, 0.822],
    [-0.5, 0.818],
    [0, 0.821],
    [0.5, 0.826],
    [0.95, 0.83],
  ],
  0.3,
);
const skirtLean = fairCurve(
  [
    [0.17, 0.06],
    [0.2, 0.024],
    [0.222, 0.004],
    [0.24, 0],
    [0.262, 0],
    [0.276, 0.002],
    [0.287, 0.014],
    [0.312, 0.057],
    [0.34, 0.105],
  ],
  0.012,
);
export const skirt: Field = (x, y, z) =>
  softMin(boxersedanField(x, y, z), x - skirtSide(z) + skirtLean(y), 0.01);

/**
 * 後保險桿的包角：不跟著保險桿的起伏，自己是一圈平滑的外形。
 * 位置、高度都照「繞著車角的角度」排：0 朝車尾、π/2 朝側面。
 */
const SPAT_HUB = { xM: 0.35, zM: 1.65 } as const;
const spatReach = fairCurve(
  [
    [0.275, 0.5518],
    [0.361, 0.5665],
    [0.47, 0.5899],
    [0.636, 0.6114],
    [0.76, 0.6041],
    [0.841, 0.5864],
    [0.954, 0.553],
    [1.112, 0.5188],
    [1.287, 0.5],
    [1.47, 0.4965],
    [1.67, 0.5055],
  ],
  0.12,
);
/** 上面那片檯面貼著保險桿的高度、檯面的外緣、側面再凸出一階的地方、下緣。 */
export const SPAT_HEIGHTS = {
  gap: fairCurve(
    [
      [0.37, 0.414],
      [0.44, 0.421],
      [0.53, 0.431],
      [0.64, 0.4365],
      [0.72, 0.431],
      [0.79, 0.4205],
      [0.86, 0.4085],
      [0.96, 0.392],
      [1.12, 0.376],
      [1.29, 0.365],
      [1.44, 0.357],
      [1.6, 0.349],
    ],
    0.08,
  ),
  edge: fairCurve(
    [
      [0.37, 0.411],
      [0.45, 0.4185],
      [0.53, 0.428],
      [0.64, 0.432],
      [0.72, 0.424],
      [0.79, 0.409],
      [0.86, 0.395],
      [0.96, 0.379],
      [1.1, 0.362],
      [1.26, 0.349],
      [1.41, 0.34],
      [1.6, 0.329],
    ],
    0.08,
  ),
  step: fairCurve(
    [
      [0.7, 0.393],
      [0.79, 0.38],
      [0.87, 0.367],
      [0.96, 0.352],
      [1.1, 0.334],
      [1.27, 0.32],
      [1.42, 0.312],
      [1.6, 0.304],
    ],
    0.08,
  ),
  low: fairCurve(
    [
      [0.37, 0.398],
      [0.45, 0.382],
      [0.55, 0.346],
      [0.65, 0.327],
      [0.79, 0.322],
      [0.91, 0.317],
      [1.06, 0.305],
      [1.22, 0.29],
      [1.39, 0.275],
      [1.6, 0.26],
    ],
    0.08,
  ),
} as const;
/** 包角上的點；insideM 是比最外面那一圈退進去多少。 */
export function spatPoint(angle: number, yM: number, insideM = 0): Point {
  const reach = spatReach(angle) - insideM;
  return [SPAT_HUB.xM + reach * Math.sin(angle), yM, SPAT_HUB.zM + reach * Math.cos(angle)];
}
export const rearSpat: Field = (x, y, z) => {
  const [dx, dz] = [x - SPAT_HUB.xM, z - SPAT_HUB.zM];
  const angle = Math.atan2(dx, dz);
  const below = Math.max(SPAT_HEIGHTS.edge(angle) - y, 0);
  const step = ramp((SPAT_HEIGHTS.step(angle) - y) / 0.006 + 0.5) * ramp((angle - 0.7) / 0.1);
  return Math.hypot(dx, dz) - spatReach(angle) + 0.003 + 0.08 * below - 0.004 * step;
};
