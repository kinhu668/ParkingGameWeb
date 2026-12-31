// 家用的大廂型車（停放用，只由關卡指定）。烤漆的第二個顏色是亮黑的飾板：兩燈之間、尾燈之間、尾燈的底。
import type { VehicleDetail } from '../render/quality';
import { fitBoxvanFront } from './carBoxvanFront';
import { fitBoxvanRear } from './carBoxvanRear';
import { AXLES_Z, createBoxvanBody, TOP_Y, WHEEL_RADIUS_M } from './carBoxvanShape';
import { fitBoxvanSides } from './carBoxvanSides';
import { createSharkFin } from './carModelKit';
import type { CarModelParts } from './carModelParts';
import { assembleTallCar, createUnderbody } from './tallCarBody';
import { createTallCarWheel, type RimFacet, type TallCarWheelStyle } from './tallCarWheel';

/** 鋁圈一組輪輻的斷面，繞著圈走：兩根各有一道稜線，中間夾一道淺溝；組與組之間是黑的開口。每一列：轉了幾成、比圈緣深多少。 */
const SPOKES: readonly (readonly [radiusShare: number, line: readonly (readonly [turnShare: number, depthM: number])[]])[] = [
  [0.16, [[0.01, -0.002], [0.22, -0.012], [0.43, -0.002], [0.51, -0.002], [0.72, -0.012], [0.93, -0.002]]],
  [0.5, [[0.11, 0.014], [0.27, -0.001], [0.43, 0.012], [0.51, 0.012], [0.67, -0.001], [0.83, 0.014]]],
  [0.95, [[0.05, 0.014], [0.24, 0.002], [0.43, 0.013], [0.51, 0.013], [0.7, 0.002], [0.89, 0.014]]],
];
const spokeFacets = SPOKES.slice(1).flatMap(([toShare, outer], ring) => {
  const [fromShare, inner] = SPOKES[ring] ?? [0, []];
  return outer.slice(1).map(([turnShare, depthM], index): RimFacet => {
    const [[a, aM], [b, bM], [c, cM]] = [inner[index] ?? [0, 0], inner[index + 1] ?? [0, 0], outer[index] ?? [0, 0]];
    return [[fromShare, a, aM], [fromShare, b, bM], [toShare, c, cM], [toShare, turnShare, depthM]];
  });
});

/** 16 吋的鋁圈：五組成對的輪輻。 */
const WHEEL: TallCarWheelStyle = {
  radiusM: WHEEL_RADIUS_M,
  widthM: 0.205,
  rimRadiusM: 0.223,
  rimColor: 0xb4b8bb,
  xM: 0.75,
  sectors: 5,
  facets: {
    high: spokeFacets,
    low: [0.03, 0.47].map((turn) => [[0.18, turn, -0.006], [0.18, turn + 0.46, -0.006], [0.95, turn + 0.07, 0.008], [0.95, turn + 0.33, 0.008]]),
  },
  hub: [0.2, -0.01, -0.016],
};

export function createBoxvanParts(detail: VehicleDetail): CarModelParts {
  const body = createBoxvanBody(detail);
  fitBoxvanFront(body);
  const pieces = [...fitBoxvanRear(body), ...fitBoxvanSides(body, detail)];
  // 車高算到車頂天線的尖端。
  const fin = createSharkFin([0, body.shape.topYM(0, 1.735), 1.735], TOP_Y);
  return assembleTallCar(body, [['trim', createUnderbody(body, 0.2)], ['paint', fin], ...pieces], createTallCarWheel(WHEEL, AXLES_Z, detail), {
    front: { yM: 0.4465, zM: -2.336 },
    rear: { yM: 0.8875, zM: 2.322 },
  });
}
