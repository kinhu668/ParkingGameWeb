// 高車頂的日本計程車（停放用，只由關卡指定）。
import type { BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { box, merged } from './carFittings';
import type { CarModelParts } from './carModelParts';
import { fitJptaxiFront } from './carJptaxiFront';
import { fitJptaxiRear } from './carJptaxiRear';
import { AXLES_Z, createJptaxiBody, ROOF_Y, WHEEL_RADIUS_M } from './carJptaxiShape';
import { fitJptaxiSides } from './carJptaxiSides';
import { assembleTallCar, createUnderbody } from './tallCarBody';
import { createPod } from './tallCarParts';
import { createTallCarWheel, type TallCarWheelStyle } from './tallCarWheel';
import { sheetGeometry } from './vanSheet';

/** 塑膠輪圈蓋：外圈十八個梯形的孔，孔與孔之間、一直到輪心附近，都有一道往外放射的稜線。 */
const WHEEL: TallCarWheelStyle = {
  radiusM: WHEEL_RADIUS_M,
  widthM: 0.185,
  rimRadiusM: 0.2135,
  rimColor: 0xb9bdc0,
  xM: 0.742,
  sectors: 18,
  facets: {
    high: [
      [[0.2, 0, -0.012], [0.2, 1, -0.012], [0.58, 0, -0.002], [0.58, 0.5, 0.004]],
      [[0.2, 1, -0.012], [0.2, 0, -0.012], [0.58, 1, -0.002], [0.58, 0.5, 0.004]],
      [[0.58, -0.29, 0.004], [0.58, 0, -0.003], [0.88, -0.25, 0.01], [0.88, 0, 0.002]],
      [[0.58, 0, -0.003], [0.58, 0.29, 0.004], [0.88, 0, 0.002], [0.88, 0.25, 0.01]],
      [[0.88, 0, 0.005], [0.88, 1, 0.005], [0.96, 0, 0.01], [0.96, 1, 0.01]],
    ],
    low: [
      [[0.2, 0, -0.012], [0.2, 1, -0.012], [0.58, 0, 0], [0.58, 1, 0]],
      [[0.58, 0, 0], [0.58, 0.5, 0], [0.96, 0, 0.006], [0.96, 0.5, 0.006]],
    ],
  },
  hub: [0.17, -0.014, -0.02],
};

/** 車頂燈的燈殼：夜裡要讓它亮起來，疊一片同樣形狀的發光面就行。 */
export function createJptaxiRoofLamp(detail: VehicleDetail): BufferGeometry {
  const high = detail === 'high';
  return sheetGeometry(createPod([0, ROOF_Y + 0.0665, 0.14], [0.17, 0.058, 0.078], 0.32, high ? 24 : 12, high ? [-1, -0.8, -0.4, 0, 0.4, 0.8, 1] : [-0.8, 0, 0.7, 1]));
}

export function createJptaxiParts(detail: VehicleDetail): CarModelParts {
  const body = createJptaxiBody(detail);
  fitJptaxiFront(body);
  const pieces = [...fitJptaxiRear(body), ...fitJptaxiSides(body, detail)];
  return assembleTallCar(
    body,
    [['trim', merged([createUnderbody(body, 0.2), box([0.27, 0.03, 0.1], [0, ROOF_Y - 0.002, 0.14])])], ['accent', createJptaxiRoofLamp(detail)], ...pieces],
    createTallCarWheel(WHEEL, AXLES_Z, detail),
    { front: { yM: 0.452, zM: -2.199 }, rear: { yM: 0.749, zM: 2.19 } },
  );
}
