// 軽自動車的高頂旅行車（停放用，只由關卡指定）。
import type { BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { normalized, steps } from './carFittings';
import type { CarModelParts } from './carModelParts';
import { fitKeiwagonFront } from './carKeiwagonFront';
import { fitKeiwagonRear } from './carKeiwagonRear';
import { fitKeiwagonSides } from './carKeiwagonSides';
import { AXLES_Z, createKeiwagonBody, WHEEL_RADIUS_M } from './carKeiwagonShape';
import { FacetBuilder, type Point3 } from './facetBuilder';
import { assembleTallCar, createUnderbody, type TallCarBody } from './tallCarBody';
import { createTallCarWheel, type TallCarWheelStyle } from './tallCarWheel';

/** 塑膠輪圈蓋：十片往同一個方向扭的葉片，每一片有一道亮的稜線；外半圈的葉片之間是黑色的開口。 */
const WHEEL: TallCarWheelStyle = {
  radiusM: WHEEL_RADIUS_M,
  widthM: 0.155,
  rimRadiusM: 0.187,
  rimColor: 0xb9bdc0,
  xM: 0.6525,
  sectors: 10,
  facets: {
    high: [
      // 由稜線往後斜下去的葉片，到下一道稜線前面的陡坡。
      [[0.2, 0, -0.004], [0.2, 0.86, 0.004], [0.52, 0.1, -0.002], [0.52, 0.94, 0.012]],
      [[0.2, 0.86, 0.004], [0.2, 1, -0.004], [0.52, 0.94, 0.012], [0.52, 1.1, -0.002]],
      [[0.52, 0.1, -0.002], [0.52, 0.5, 0.006], [0.87, 0.24, 0.006], [0.87, 0.76, 0.012]],
      [[0.52, 0.94, 0.012], [0.52, 1.1, -0.002], [0.87, 1.12, 0.018], [0.87, 1.24, 0.006]],
      [[0.87, 0.24, 0.006], [0.87, 0.76, 0.012], [0.95, 0.27, 0.009], [0.95, 0.78, 0.011]],
      [[0.87, 0.76, 0.012], [0.87, 1.24, 0.006], [0.95, 0.78, 0.011], [0.95, 1.27, 0.009]],
    ],
    low: [
      [[0.2, 0, -0.004], [0.2, 1, 0.004], [0.52, 0.1, -0.002], [0.52, 1.1, 0.012]],
      [[0.52, 0.1, -0.002], [0.52, 0.6, 0.008], [0.95, 0.26, 0.008], [0.95, 0.86, 0.012]],
    ],
  },
  hub: [0.24, 0.002, -0.007],
};

/** 雙色車的車頂（accent）不投影：底下墊一層看不到的襯裡，陽光才不會從車頂漏進影子裡。 */
function createRoofLiner({ shape }: TallCarBody): BufferGeometry {
  const { onHull, hullAtZ, onTop, onScreen, screenM } = shape;
  const side = (zM: number, yM: number): Point3 => onHull(hullAtZ(zM, yM), yM, -0.005);
  /** 右半邊的一排：車窗上緣、圓角、頂面、正中。 */
  const rows = [
    [0.55, 0.55, 0.5, 0.3, 0].map((xM) => onScreen(xM, screenM - 0.078, -0.012)),
    ...steps(-0.78, 1.5, 6).map((zM): Point3[] => [side(zM, 1.565), side(zM, 1.65), onTop(0.57, zM, -0.008), onTop(0.45, zM, -0.01), onTop(0, zM, -0.012)]),
  ];
  return normalized(
    [1, -1].reduce((builder, mirror) => builder.grid(rows.map((row) => row.map(([x, y, z]): Point3 => [mirror * x, y, z]).reverse()), [0, -1, 0]), new FacetBuilder()).build(),
  );
}

/** 前車牌偏右（駕駛座那一側）。 */
const FRONT_PLATE_X_M = 0.204;

export function createKeiwagonParts(detail: VehicleDetail): CarModelParts {
  const body = createKeiwagonBody(detail);
  fitKeiwagonFront(body);
  fitKeiwagonRear(body);
  const sides = fitKeiwagonSides(body, detail);
  return assembleTallCar(body, [['trim', createUnderbody(body, 0.2)], ['trim', createRoofLiner(body)], ...sides], createTallCarWheel(WHEEL, AXLES_Z, detail), {
    front: { yM: 0.369, zM: -1.6965 },
    rear: { yM: 0.884, zM: 1.69 },
  }, FRONT_PLATE_X_M);
}
