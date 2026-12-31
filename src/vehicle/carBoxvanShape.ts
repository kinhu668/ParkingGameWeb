// 家用的大廂型車：外形的數字（公尺）。直立的車頭、很斜的前擋接著短短的引擎蓋、高而平的車頂、微微前傾的尾門；車窗往內倒，門把上面有一道圓潤的肩線。
import type { VehicleDetail } from '../render/quality';
import { carModelDimsM } from './carModels';
import { smoothstep, spline } from './carShell';
import { createTallCarBody, type TallCarBody } from './tallCarBody';
import { createTallCarShape } from './tallCarShape';

const DIMS = carModelDimsM('boxvan');
export const AXLES_Z = DIMS.axlesZM;
export const TOP_Y = DIMS.heightM;
/** 16 吋的輪子。 */
export const WHEEL_RADIUS_M = 0.326;
const ARCH_RADIUS_M = 0.378;
const FLARE_M = 0.011;
/** 車身最寬的地方（不含後視鏡）。 */
const HALF_WIDTH_M = 0.865;

/** 側面在 z = 0.2 那一站由下往上的半寬；肩線（1.0–1.1）跟著車窗下緣往車尾慢慢升高。 */
const profile = spline([[0.2, 0.832], [0.3, 0.846], [0.45, 0.851], [0.62, 0.8545], [0.8, 0.855], [0.92, 0.853], [0.985, 0.848], [1.03, 0.834], [1.07, 0.8145], [1.11, 0.8], [1.16, 0.7915], [1.3, 0.771], [1.5, 0.7385], [1.62, 0.7175], [1.7, 0.701], [1.78, 0.68], [1.9, 0.64]]);
export const beltRiseM = spline([[-1.6, -0.072], [-0.8, -0.043], [0.2, 0], [1.4, 0.04], [2.3, 0.055]]);
const hoodAt = spline([[-2.25, 0.93], [-2.18, 0.968], [-2.05, 1.012], [-1.9, 1.05], [-1.7, 1.094], [-1.5, 1.128], [-1.3, 1.155]]);
const roofAt = spline([[-0.72, 1.63], [-0.6, 1.68], [-0.45, 1.723], [-0.2, 1.767], [0.1, 1.799], [0.45, 1.819], [0.8, 1.828], [1.2, 1.829], [1.6, 1.822], [1.9, 1.803], [2.15, 1.773], [2.35, 1.745]]);
/** 車頂兩側比正中低多少：前緣圓、後面平。 */
const crownAt = spline([[-0.7, 0.06], [-0.4, 0.05], [0.1, 0.036], [1.6, 0.034], [2.2, 0.045]]);

const shape = createTallCarShape({
  front: {
    faceZM: spline([[0.17, -2.285], [0.22, -2.313], [0.3, -2.322], [0.6, -2.324], [0.76, -2.319], [0.815, -2.306], [0.86, -2.277], [0.95, -2.213], [1, -2.165], [1.1, -2.03]]),
    bowM: 0.1,
    cornerXM: spline([[0.2, 0.48], [0.5, 0.5], [0.85, 0.52], [1, 0.52]]),
    cornerZM: 0.6,
  },
  rear: {
    faceZM: spline([[0.2, 2.29], [0.26, 2.33], [0.35, 2.342], [0.5, 2.3435], [0.64, 2.341], [0.74, 2.334], [0.86, 2.328], [1, 2.326], [1.09, 2.323], [1.158, 2.307], [1.4, 2.247], [1.68, 2.17], [1.8, 2.13]]),
    bowM: 0.14,
    cornerXM: spline([[0.3, 0.36], [0.6, 0.38], [0.85, 0.42], [1.7, 0.4]]),
    cornerZM: 0.33,
  },
  flankXM: (zM, yM) => {
    const lift = beltRiseM(zM) * smoothstep((yM - 0.6) / 0.3) * (1 - smoothstep((yM - 1.25) / 0.35));
    const flareM = AXLES_Z.reduce((widest, axleZM) => {
      const outsideM = Math.hypot(zM - axleZM, Math.max(yM - WHEEL_RADIUS_M, 0)) - ARCH_RADIUS_M;
      return Math.max(widest, FLARE_M * (1 - smoothstep((outsideM - 0.03) / 0.05)));
    }, 0);
    // 車門下半截往內收一點，門檻的飾板再凸出來。
    const doors = smoothstep((AXLES_Z[1] - 0.05 - Math.abs(zM)) / 0.25);
    const waistM = 0.011 * doors * smoothstep((yM - 0.26) / 0.05) * (1 - smoothstep((yM - 0.36) / 0.3));
    // 車窗上緣俯視是一道往外的弧：滑門那裡最寬。
    const roofM = 0.024 * smoothstep((yM - 1.15) / 0.45) * smoothstep((zM + 0.35) / 1.2) * (1 - smoothstep((zM - 1.4) / 0.8));
    return Math.min(profile(yM - lift) - waistM + roofM + flareM, HALF_WIDTH_M);
  },
  hoodYM: (xM, zM) => hoodAt(zM) - 0.022 * Math.abs(xM / 0.75) ** 2.4,
  roofYM: (xM, zM) => roofAt(zM) - crownAt(zM) * (xM / 0.6) ** 2,
  cowlZM: (xM) => -1.6 + 0.34 * xM * xM,
  headerZM: (xM) => -0.6 + 0.28 * xM * xM,
  screenBulgeM: 0.02,
});

/** 下緣離地：前保險桿、門檻、後保險桿。 */
const footYM = (zM: number): number => (zM < AXLES_Z[0] ? 0.195 : zM < AXLES_Z[1] ? 0.215 : 0.24);
/** 側面取樣的高度；肩線那幾排跟著車窗下緣升降。 */
const sideLevelsYM = (zM: number, high: boolean): readonly number[] => {
  const [footY, riseM] = [footYM(zM), beltRiseM(zM)];
  return high
    ? [footY, 0.275, 0.33, 0.5, 0.72, 0.92, 0.995 + riseM, 1.04 + riseM, 1.085 + riseM, 1.14 + riseM, 1.42]
    : [footY, 0.31, 0.62, 0.96 + riseM, 1.1 + riseM, 1.45];
};
const noseLevelsYM = (high: boolean): readonly number[] =>
  high ? [0.195, 0.225, 0.3, 0.62, 0.76, 0.815, 0.86, 0.95, 1, 1.05, 1.42] : [0.195, 0.25, 0.77, 0.85, 1.05, 1.45];

export function createBoxvanBody(detail: VehicleDetail): TallCarBody {
  const high = detail === 'high';
  const side = (zM: number): readonly number[] => sideLevelsYM(zM, high);
  return createTallCarBody(
    shape,
    {
      nose: high ? [3, 7] : [1, 4],
      tail: high ? [3, 6] : [1, 3],
      sideZs: high ? [-1.5, -1.25, -1, -0.8, -0.6, -0.3, 0.1, 0.6, 1.05, 1.35, 1.6, 1.87] : [-1.4, -0.9, 0.1, 1.05, 1.5, 1.87],
      // 車頭正面照著水箱罩與燈的折線取樣，過了車角慢慢換成側面的高度。
      levelsYM: (zM, uM) => {
        const share = smoothstep((Math.abs(uM) - 0.6) / 0.5);
        const [nose, flank] = [noseLevelsYM(high), side(zM)];
        return nose.map((yM, index) => yM + ((flank[index] ?? yM) - yM) * share);
      },
      // 與側面相接的那一行取一樣的高度，接縫才密合。
      tailLevelsYM: (uM) => (uM > 1 ? side(1.87) : high ? [0.24, 0.275, 0.33, 0.5, 0.64, 0.74, 0.9, 1.06, 1.1, 1.158, 1.4] : [0.24, 0.31, 0.62, 0.96, 1.12, 1.45]),
      rollM: spline([[-2.2, 0.04], [-1.8, 0.055], [-1.4, 0.042], [-0.9, 0.04], [-0.55, 0.05], [-0.2, 0.075], [1.9, 0.075]]),
      tailRollM: 0.045,
      tailDepthM: 0.42,
      arches: [
        { axleZM: AXLES_Z[0], axleYM: WHEEL_RADIUS_M, radiusM: ARCH_RADIUS_M, footYM: [0.195, 0.215] },
        { axleZM: AXLES_Z[1], axleYM: WHEEL_RADIUS_M, radiusM: ARCH_RADIUS_M, footYM: [0.215, 0.24] },
      ],
    },
    detail,
  );
}
