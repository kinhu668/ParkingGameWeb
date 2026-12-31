// 軽自動車的高頂旅行車：外形的數字（公尺）。方正的盒子、短車頭、幾乎直立的前擋與尾門，側面在門把上方有一道折線。
import type { VehicleDetail } from '../render/quality';
import { carModelDimsM } from './carModels';
import { smoothstep, spline } from './carShell';
import { createTallCarBody, type TallCarBody } from './tallCarBody';
import { createTallCarShape } from './tallCarShape';

const DIMS = carModelDimsM('keiwagon');
export const AXLES_Z = DIMS.axlesZM;
/** 14 吋的小輪子，輪拱只比輪胎大一圈。 */
export const WHEEL_RADIUS_M = 0.279;
const ARCH_RADIUS_M = 0.337;
const FLARE_M = 0.009;

/** 側面在車身中段由下往上的半寬：車窗往內倒，門把那裡有一道折線，線的上面比下面凸出來一點，所以看起來是一條暗的細線。 */
const profile = spline([[0.3, 0.7245], [0.55, 0.7265], [0.75, 0.7285], [0.9, 0.7275], [0.98, 0.7245], [0.999, 0.7225], [1.004, 0.7215], [1.018, 0.7262], [1.023, 0.7262], [1.1, 0.7065], [1.16, 0.692], [1.3, 0.6755], [1.45, 0.6565], [1.6, 0.6355], [1.7, 0.6195], [1.8, 0.6]]);
/** 車門底下往內收，再接上凸出來的門檻。 */
const sillTuck = spline([[0.285, 0.022], [0.308, 0.012], [0.336, 0.025], [0.45, 0.011], [0.62, 0]]);
/** 折線往車尾慢慢升高多少。 */
export const beltRiseM = spline([[-1.5, -0.045], [-0.9, -0.033], [-0.3, -0.008], [0.1, 0.006], [1.6, 0.058]]);
const hoodAt = spline([[-1.7, 1.02], [-1.55, 1.04], [-1.4, 1.063], [-1.2, 1.093], [-1, 1.115]]);
const roofAt = spline([[-1.05, 1.675], [-0.9, 1.716], [-0.7, 1.751], [-0.4, 1.777], [0, DIMS.heightM], [0.6, DIMS.heightM], [1.2, 1.774], [1.6, 1.747]]);

const shape = createTallCarShape({
  front: {
    faceZM: spline([[0.15, -1.62], [0.2, -1.668], [0.26, -1.685], [0.36, -1.692], [0.5, -1.692], [0.62, -1.688], [0.72, -1.682], [0.82, -1.676], [0.9, -1.666], [0.96, -1.65], [1.03, -1.615], [1.1, -1.56]]),
    bowM: 0.004,
    cornerXM: spline([[0.205, 0.12], [0.26, 0.08], [0.34, 0.052], [0.4, 0.05], [0.48, 0.07], [0.57, 0.14], [0.655, 0.28], [0.78, 0.44], [0.9, 0.48]]),
    cornerZM: 0.25,
  },
  rear: {
    faceZM: spline([[0.2, 1.665], [0.26, 1.69], [0.35, 1.6965], [0.45, 1.692], [0.6, 1.686], [0.9, 1.676], [1.05, 1.667], [1.154, 1.648], [1.32, 1.615], [1.5, 1.577], [1.656, 1.543], [1.8, 1.51]]),
    bowM: 0.012,
    cornerXM: () => 0.11,
    cornerZM: 0.13,
  },
  flankXM: (zM, yM) => {
    const lift = beltRiseM(zM) * smoothstep((yM - 0.6) / 0.3) * (1 - smoothstep((yM - 1.2) / 0.35));
    // 門檻往內收，前後保險桿只在最下緣收一點。
    const doors = smoothstep((AXLES_Z[1] - Math.abs(zM)) / 0.1);
    const tuckM = doors * sillTuck(Math.max(yM, 0.285)) + 0.03 * (1 - doors) * Math.max((0.34 - yM) / 0.14, 0) ** 2;
    // 滑軌下面那一塊比上面凸出來一點。
    const railM = 0.007 * smoothstep((zM - 1.03) / 0.05) * smoothstep((0.746 - yM) / 0.014) * smoothstep((1.66 - zM) / 0.05);
    const flareM = AXLES_Z.reduce((widest, axleZM) => {
      const outsideM = Math.hypot(zM - axleZM, Math.max(yM - WHEEL_RADIUS_M, 0)) - ARCH_RADIUS_M;
      return Math.max(widest, FLARE_M * (1 - smoothstep(outsideM / 0.055)));
    }, 0);
    return profile(yM - lift) - tuckM - 0.004 * (zM / 1.6) ** 2 + Math.max(flareM, railM);
  },
  hoodYM: (xM, zM) => hoodAt(zM) - 0.024 * Math.abs(xM / 0.69) ** 2.4,
  roofYM: (xM, zM) => roofAt(zM) - 0.06 * (xM / 0.6) ** 2,
  cowlZM: (xM) => -1.19 + 0.3 * xM * xM,
  headerZM: (xM) => -0.935 + 0.4 * xM * xM,
  screenBulgeM: 0.012,
});

/** 前保險桿的下緣，沿著車頭往外走：中間低，過了車角往輪拱慢慢收高。 */
const frontFootYM = spline([[0, 0.205], [0.6, 0.205], [0.67, 0.213], [0.71, 0.223], [0.76, 0.238], [0.802, 0.256], [0.9, 0.265]]);

/** 鈑金由下往上取樣的高度。門檻、滑軌下緣、折線都是一小段陡的，上下各要一排；用不到的地方那幾排併在一起。 */
function levels(footY: number, riseM: number, hasSill: boolean, hasRail: boolean, hasBelt: boolean): number[] {
  const [sillM, railM, beltM] = [hasSill ? 0.026 : 0, hasRail ? 0.0075 : 0, hasBelt ? 1 : 0];
  return [footY, footY + 0.05 - sillM, footY + 0.05, 0.45, 0.62, 0.74 - railM, 0.74 + railM, 0.88, ...[-0.019, -0.008, 0.007, 0.019].map((offM) => 1.011 + riseM + offM * beltM), 1.12 + riseM, 1.35];
}

export function createKeiwagonBody(detail: VehicleDetail): TallCarBody {
  const high = detail === 'high';
  return createTallCarBody(
    shape,
    {
      nose: high ? [2, 7] : [1, 4],
      tail: high ? [2, 6] : [1, 3],
      sideZs: high ? [-1.3, -1.1, -0.98, -0.88, -0.8, -0.6, -0.3, 0, 0.4, 0.75, 0.85, 0.93, 1.05, 1.26, 1.4, 1.48, 1.55] : [-1.2, -0.86, -0.1, 0.86, 1.25, 1.55],
      levelsYM: (zM, uM) => {
        const riseM = beltRiseM(zM);
        const footY = zM < AXLES_Z[0] ? frontFootYM(uM) : 0.285;
        return high ? levels(footY, riseM, Math.abs(zM) < AXLES_Z[1], zM > 1, zM >= shape.shoulderZM) : [footY, 0.5, 0.72, 1.003 + riseM, 1.02 + riseM, 1.35];
      },
      tailLevelsYM: (uM) => (high ? levels(0.285, 0.058, false, uM > 0.6, uM > 0.6) : [0.285, 0.5, 0.72, 1.061, 1.078, 1.35]),
      rollM: spline([[-1.6, 0.095], [-1.4, 0.075], [-1.1, 0.06], [-0.95, 0.045], [-0.78, 0.06], [-0.5, 0.085], [1.5, 0.085]]),
      tailRollM: 0.05,
      tailDepthM: 0.127,
      arches: [
        { axleZM: AXLES_Z[0], axleYM: WHEEL_RADIUS_M, radiusM: ARCH_RADIUS_M, footYM: [0.258, 0.285] },
        { axleZM: AXLES_Z[1], axleYM: WHEEL_RADIUS_M, radiusM: ARCH_RADIUS_M, footYM: [0.31, 0.285] },
      ],
    },
    detail,
  );
}
