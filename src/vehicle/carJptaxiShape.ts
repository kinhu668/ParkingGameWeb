// 高車頂的日本計程車：外形的數字（公尺）。短車頭、像倫敦計程車一樣高的車頂、往上收的車側；車尾下半截直立、後窗在上面往前倒。
import type { VehicleDetail } from '../render/quality';
import { carModelDimsM } from './carModels';
import { smoothstep, spline } from './carShell';
import { createTallCarBody, type TallCarBody } from './tallCarBody';
import { createTallCarShape } from './tallCarShape';

export const AXLES_Z = carModelDimsM('jptaxi').axlesZM;
/** 15 吋的輪子。 */
export const WHEEL_RADIUS_M = 0.3015;
const ARCH_RADIUS_M = 0.348;
const FLARE_M = 0.008;
/** 車頂最高的地方；車高還要加上車頂燈。 */
export const ROOF_Y = 1.75;

const profile = spline([[0.25, 0.822], [0.32, 0.832], [0.5, 0.842], [0.66, 0.8465], [0.75, 0.8475], [0.88, 0.841], [0.97, 0.828], [1.04, 0.811], [1.12, 0.794], [1.3, 0.755], [1.5, 0.709], [1.6, 0.684], [1.68, 0.66], [1.76, 0.632]]);
const hoodAt = spline([[-2.12, 0.84], [-2.05, 0.888], [-1.9, 0.945], [-1.7, 0.988], [-1.5, 1.018], [-1.3, 1.042], [-1.1, 1.06]]);
const roofAt = spline([[-0.75, 1.5], [-0.62, 1.568], [-0.46, 1.63], [-0.233, 1.692], [0, 1.728], [0.2, 1.744], [0.5, ROOF_Y], [0.95, ROOF_Y], [1.2, 1.742], [1.44, 1.722], [1.6, 1.7], [1.78, 1.66], [1.9, 1.62]]);
/** 車頂兩側比正中低多少：前緣圓、後面平。 */
const crownAt = spline([[-0.7, 0.07], [-0.45, 0.05], [0, 0.018], [0.4, 0.012], [1.4, 0.012], [1.7, 0.025]]);

const shape = createTallCarShape({
  front: {
    faceZM: spline([[0.18, -2.08], [0.24, -2.155], [0.32, -2.172], [0.45, -2.176], [0.55, -2.162], [0.65, -2.138], [0.757, -2.108], [0.86, -2.074], [0.92, -2.03], [1, -1.95]]),
    bowM: 0.1,
    cornerXM: spline([[0.25, 0.5], [0.5, 0.52], [0.75, 0.84], [0.9, 0.84]]),
    cornerZM: 0.42,
  },
  rear: {
    faceZM: spline([[0.2, 2.1], [0.25, 2.15], [0.35, 2.19], [0.45, 2.1995], [0.66, 2.194], [0.8, 2.184], [0.9, 2.17], [1, 2.15], [1.05, 2.13], [1.078, 2.09], [1.1, 2.045], [1.15, 2.014], [1.237, 1.968], [1.516, 1.812], [1.62, 1.745], [1.75, 1.65]]),
    bowM: 0.02,
    cornerXM: spline([[0.3, 0.36], [0.72, 0.36], [0.92, 0.46], [1.7, 0.45]]),
    cornerZM: 0.45,
  },
  flankXM: (zM, yM) => {
    const flareM = AXLES_Z.reduce((widest, axleZM) => {
      const outsideM = Math.hypot(zM - axleZM, Math.max(yM - WHEEL_RADIUS_M, 0)) - ARCH_RADIUS_M;
      return Math.max(widest, FLARE_M * (1 - smoothstep(outsideM / 0.055)));
    }, 0);
    // 門檻往內收。
    const doors = smoothstep((AXLES_Z[1] - Math.abs(zM)) / 0.1);
    // 前葉子板的肩往前愈來愈圓。
    const shoulderM = 0.042 * smoothstep((-1.25 - zM) / 0.45) * smoothstep((yM - 0.78) / 0.2);
    return Math.min(profile(yM) - 0.012 * doors * smoothstep((0.36 - yM) / 0.1) - shoulderM + flareM, 0.8475);
  },
  hoodYM: (xM, zM) => hoodAt(zM) - 0.02 * Math.abs(xM / 0.75) ** 2.4,
  roofYM: (xM, zM) => roofAt(zM) - crownAt(zM) * (xM / 0.6) ** 2,
  cowlZM: (xM) => -1.2 + 0.305 * xM * xM,
  headerZM: (xM) => -0.62 + 0.375 * xM * xM,
  screenBulgeM: 0.012,
});

/** 下緣離地：前保險桿、門檻、後保險桿。 */
const footYM = (zM: number): number => (zM < AXLES_Z[0] ? 0.225 : zM < AXLES_Z[1] ? 0.235 : 0.27);
const sideLevelsYM = (zM: number, high: boolean): readonly number[] =>
  high ? [footYM(zM), footYM(zM) + 0.04, 0.34, 0.45, 0.6, 0.74, 0.88, 1, 1.05, 1.11, 1.32, 1.52] : [footYM(zM), 0.34, 0.6, 0.88, 1.05, 1.35];

export function createJptaxiBody(detail: VehicleDetail): TallCarBody {
  const high = detail === 'high';
  return createTallCarBody(
    shape,
    {
      nose: high ? [2, 7] : [1, 4],
      tail: high ? [2, 6] : [1, 3],
      sideZs: high ? [-1.5, -1.25, -1.05, -0.9, -0.75, -0.6, -0.42, -0.2, 0.1, 0.5, 0.95, 1.2, 1.4, 1.55, 1.68] : [-1.35, -0.95, -0.5, 0.1, 0.95, 1.4, 1.68],
      levelsYM: (zM) => sideLevelsYM(zM, high),
      // 與側面相接的那一行取一樣的高度，接縫才密合。
      tailLevelsYM: (uM) => (uM > 1.1 ? sideLevelsYM(2, high) : high ? [0.27, 0.31, 0.34, 0.45, 0.6, 0.74, 0.88, 1, 1.05, 1.08, 1.1, 1.35] : [0.27, 0.45, 0.6, 0.88, 1.05, 1.1]),
      rollM: spline([[-2.1, 0.05], [-1.7, 0.075], [-1.1, 0.055], [-0.6, 0.06], [-0.3, 0.08], [1.7, 0.08]]),
      tailRollM: 0.04,
      tailDepthM: 0.44,
      arches: [
        { axleZM: AXLES_Z[0], axleYM: WHEEL_RADIUS_M, radiusM: ARCH_RADIUS_M, footYM: [0.225, 0.235] },
        { axleZM: AXLES_Z[1], axleYM: WHEEL_RADIUS_M, radiusM: ARCH_RADIUS_M, footYM: [0.235, 0.27] },
      ],
    },
    detail,
  );
}
