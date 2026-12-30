// 衝浪客的老休旅車（停放用，只由關卡指定）：車身在 carSurferBody.ts，長板與行李架在 carSurferBoards.ts，
// 潛水衣、冰桶、草蓆這些隨身的東西在 carSurferGear.ts。這裡裝上車頭車尾的配件、輪子與車牌，依材質分區併起來。
import type { BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { createPlate, merged, normalized } from './carFittings';
import type { CarModelPart, CarModelParts } from './carModelParts';
import { carModelDimsM } from './carModels';
import { createSurferBody, WHEEL, type Piece } from './carSurferBody';
import { createSurferBoards } from './carSurferBoards';
import { createSurferGear } from './carSurferGear';
import { createSurferTrim, PLATES } from './carSurferTrim';
import { createSurferWheel } from './carSurferWheels';

const DIMS = carModelDimsM('surfer');

export function createSurferParts(detail: VehicleDetail): CarModelParts {
  const plates = (text: string): ReturnType<typeof createPlate>[] => [
    createPlate(text, PLATES.front.yM, PLATES.front.zM, -1),
    createPlate(text, PLATES.rear.yM, PLATES.rear.zM, 1),
  ];
  const byPart = new Map<CarModelPart, BufferGeometry[]>();
  const pieces: Piece[] = [
    ...createSurferBody(detail),
    ...createSurferTrim(detail),
    ...createSurferBoards(detail),
    ['cargo', createSurferGear(detail)],
    ...plates('').map(({ plate }): Piece => ['plate', plate]),
  ];
  for (const [part, geometry] of pieces) {
    if (part !== 'cargo') {
      geometry.deleteAttribute('color');
    }
    byPart.set(part, [...(byPart.get(part) ?? []), normalized(geometry)]);
  }
  const wheelXM = 0.905 - WHEEL.widthM / 2;
  return {
    body: new Map([...byPart].map(([part, geometries]) => [part, merged(geometries)])),
    wheel: {
      ...WHEEL,
      rimColor: 0xb9bcc0,
      ...createSurferWheel(WHEEL, detail),
      centers: [[wheelXM, WHEEL.radiusM, DIMS.axlesZM[0]], [wheelXM, WHEEL.radiusM, DIMS.axlesZM[1]]],
    },
    plateText: (text) => merged(plates(text).map((plate) => plate.text)),
  };
}
