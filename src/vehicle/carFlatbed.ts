// 送土的平板貨車：平頭貨車的底盤，木板鋪面的平板、駕駛室後面的鋼架擋板，載著還沒卸的三棧板。
import { Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { block, only, polygons } from '../props/partShapes';
import type { VehicleDetail } from '../render/quality';
import { merged, normalized, steps } from './carFittings';
import { bothSides } from './carModelKit';
import type { CarModelParts } from './carModelParts';
import { carModelDimsM } from './carModels';
import { createFlatbedLoad } from './flatbedLoad';
import { BED_HALF_M, createBed, DECK_Y } from './truckBed';
import { createDoorLettering, createTruckCab } from './truckCab';
import { assembleTruck, createChassis, STEEL } from './truckChassis';

const DIMS = carModelDimsM('flatbed');
const BED_FRONT_Z = -1.06;

/** 擋板：方管焊的框，下半是鋼板、上半是直的格柵（駕駛從後窗看得出去）；頂上就是車高。 */
function createHeadboard(high: boolean): BufferGeometry {
  const [z0, z1, top] = [-1.075, -1.025, DIMS.heightM];
  const tube = (x0: number, x1: number, y0: number, y1: number): BufferGeometry => only(block(x0, x1, y0, y1, z0, z1, STEEL), 'left', 'right', 'up', 'down', 'front', 'back');
  return merged(
    [
      tube(-1.02, 1.02, top - 0.05, top),
      ...[-0.995, 0.995].map((x) => tube(x - 0.025, x + 0.025, DECK_Y, top - 0.05)),
      tube(-0.97, 0.97, 1.46, 1.5),
      only(block(-0.97, 0.97, DECK_Y, 1.46, -1.055, -1.045, 0x2f3335), 'front', 'back'),
      ...steps(-0.78, 0.78, high ? 7 : 4).map((x) => only(block(x - 0.015, x + 0.015, 1.5, top - 0.05, -1.065, -1.035, STEEL), 'left', 'right', 'front', 'back')),
    ].map(normalized),
  );
}

/** 側樑上紅白相間的反光貼條（右側）。 */
function createSideTape(high: boolean): BufferGeometry {
  const x = BED_HALF_M - 0.014 + 0.004;
  const strips = steps(-0.86, 2.62, high ? 5 : 3).flatMap((z) =>
    [0, 1].map((half) => [[0.912, z + 0.14 * half + 0.14], [0.912, z + 0.14 * half], [0.955, z + 0.14 * half], [0.955, z + 0.14 * half + 0.14]].map(([y = 0, at = 0]) => new Vector3(x, y, at))),
  );
  return polygons(strips, strips.map((_, index) => (index % 2 === 0 ? 0x9e1b17 : 0xc9c6bb)));
}

export function createFlatbedParts(detail: VehicleDetail): CarModelParts {
  const high = detail === 'high';
  const rng = createRng(0x51a7);
  return assembleTruck(detail, DIMS, 0xb9b7b0, [
    ...createTruckCab(detail, 'trim'),
    ['accent', createDoorLettering([{ text: 'LOAMWORTH', yM: 1.03, heightM: 0.1 }, { text: 'SOILS', yM: 0.91, heightM: 0.085 }], detail)],
    ...createChassis(detail, DIMS.axlesZM[0], 0x2b2d2e),
    ...createBed(detail, BED_FRONT_Z, steps(-0.62, 2.5, 6), rng),
    ['cargo', createHeadboard(high)],
    ['cargo', bothSides(createSideTape(high))],
    ['cargo', createFlatbedLoad(rng, high)],
  ]);
}
