// 圓頂小車：1960 年前後的國民小車，圓得像瓢蟲——車頂是另外一片、包著黑膠條，引擎蓋的縫像一張笑臉，
// 大圓頭燈鑲在鼓起來的燈座裡，車門從前面開（鉸鏈在後），引擎在車尾，十吋的小輪子配鍍鉻輪轂蓋。
// 這裡把各部分組起來：曲面 carBubbleShape.ts、鈑金 carBubbleSkin.ts、車身 carBubbleBody.ts、燈 carBubbleLamps.ts、
// 配件 carBubbleTrim.ts、輪子 carBubbleWheels.ts。
import { Matrix4, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { createBubbleBody } from './carBubbleBody';
import { createBubbleTrim } from './carBubbleTrim';
import { BUBBLE_WHEEL, createBubbleWheel } from './carBubbleWheels';
import { createPlate, merged, normalized } from './carFittings';
import { bothSides } from './carModelKit';
import type { CarModelPart, CarModelParts } from './carModelParts';
import { carModelDimsM } from './carModels';

/** 輪心離中線多遠：前輪、後輪。 */
const WHEEL_XM = [0.571, 0.553] as const;

export function createBubbleParts(detail: VehicleDetail): CarModelParts {
  const { lengthM, axlesZM } = carModelDimsM('bubble');
  const { tire, disc, cap } = createBubbleWheel(detail);
  const centers = [
    [WHEEL_XM[0], BUBBLE_WHEEL.radiusM, axlesZM[0]],
    [WHEEL_XM[1], BUBBLE_WHEEL.radiusM, axlesZM[1]],
  ] as const;
  /** 前牌掛在保險桿的正面（全車最前面），後牌在引擎蓋上、保險桿的上面。 */
  const plates = (text: string): ReturnType<typeof createPlate>[] => [
    createPlate(text, 0.326, -lengthM / 2, -1),
    createPlate(text, 0.433, 1.447, 1),
  ];
  const byPart = new Map<CarModelPart, BufferGeometry[]>();
  for (const [part, geometry] of [
    ...createBubbleBody(detail),
    ...createBubbleTrim(detail),
    ...centers.map(([xM, yM, zM]) => ['accent', bothSides(disc.clone().applyMatrix4(new Matrix4().makeTranslation(xM, yM, zM)))] as const),
    ...plates('').map(({ plate }) => ['plate', plate] as const),
  ]) {
    byPart.set(part, [...(byPart.get(part) ?? []), normalized(geometry)]);
  }
  return {
    body: new Map([...byPart].map(([part, own]) => [part, merged(own)])),
    wheel: { ...BUBBLE_WHEEL, rimColor: 0xd6dade, tire, rim: cap, centers },
    plateText: (text) => merged(plates(text).map((plate) => plate.text)),
  };
}
