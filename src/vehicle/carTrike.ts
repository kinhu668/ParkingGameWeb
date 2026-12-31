// 昭和的三輪小貨車：圓圓的船頭底下只有一個前輪，兩個頭燈在兩旁的燈臂上，窄窄的駕駛座、低低的鐵皮貨斗，
// 載著要送到菜店的菜箱。這裡把各部分組起來：曲面 carTrikeShape.ts、鈑金 carTrikeSkin.ts、駕駛座 carTrikeCab.ts、
// 燈 carTrikeLamps.ts、貨斗 carTrikeBed.ts、配件 carTrikeTrim.ts、輪子 carTrikeWheels.ts、菜 carTrikeLoad.ts。
import { Matrix4, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { createPlate, merged, normalized } from './carFittings';
import type { CarModelPart, CarModelParts } from './carModelParts';
import { carModelDimsM } from './carModels';
import { createTrikeBed } from './carTrikeBed';
import { createTrikeCab } from './carTrikeCab';
import { createTrikeLoad } from './carTrikeLoad';
import { createTrikeTrim } from './carTrikeTrim';
import { createTrikeRim, createTrikeWheel, TRIKE_WHEEL } from './carTrikeWheels';

/** 後輪的輪心離中線多遠；前輪在正中間。 */
const REAR_WHEEL_XM = 0.578;

export function createTrikeParts(detail: VehicleDetail): CarModelParts {
  const { axlesZM } = carModelDimsM('trike');
  const { tire, cap } = createTrikeWheel(detail);
  const centers = [
    [0, TRIKE_WHEEL.radiusM, axlesZM[0]],
    [REAR_WHEEL_XM, TRIKE_WHEEL.radiusM, axlesZM[1]],
  ] as const;
  /** 前牌立在保險桿上、鼻尖的前面；後牌掛在尾板下面的架子上。 */
  const plates = (text: string): ReturnType<typeof createPlate>[] => [createPlate(text, 0.64, -1.478, -1), createPlate(text, 0.3, 1.462, 1)];
  const byPart = new Map<CarModelPart, BufferGeometry[]>();
  const put = (part: CarModelPart, geometry: BufferGeometry): void => {
    byPart.set(part, [...(byPart.get(part) ?? []), normalized(geometry)]);
  };
  for (const [part, geometry] of [...createTrikeCab(detail), ...createTrikeBed(detail, axlesZM[1]), ...createTrikeTrim(detail, axlesZM[0])]) {
    put(part, geometry);
  }
  // 鋼圈是左右對稱的烤漆件：每個輪子的兩側都裝（前輪兩側都看得到；後輪的內側埋在車底，不裝）。
  for (const [part, geometry] of createTrikeRim(detail)) {
    for (const [xM, yM, zM] of centers) {
      for (const side of [-1, 1]) {
        put(part, geometry.clone().applyMatrix4(new Matrix4().makeTranslation(side * xM, yM, zM).multiply(new Matrix4().makeRotationY(side > 0 ? 0 : Math.PI))));
      }
    }
  }
  for (const { plate } of plates('')) {
    put('plate', plate);
  }
  put('cargo', createTrikeLoad(detail));
  return {
    body: new Map([...byPart].map(([part, own]) => [part, merged(own)])),
    wheel: { ...TRIKE_WHEEL, rimColor: 0xd6dade, tire, rim: cap, centers },
    plateText: (text) => merged(plates(text).map((plate) => plate.text)),
  };
}
