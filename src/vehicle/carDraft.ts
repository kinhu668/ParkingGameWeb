// 替身（暫時的）：還沒做好的車款先用拉長的廂型車代替。
import type { VehicleDetail } from '../render/quality';
import { createMinivanParts } from './carMinivan';
import type { CarModelParts } from './carModelParts';
import { carModelDimsM, type CarModelId } from './carModels';

export function createDraftParts(model: CarModelId, detail: VehicleDetail): CarModelParts {
  const { body, wheel, plateText } = createMinivanParts(detail);
  const from = carModelDimsM('minivan');
  const to = carModelDimsM(model);
  const scale = [to.widthM / from.widthM, to.heightM / from.heightM, to.lengthM / from.lengthM] as const;
  const [x] = wheel.centers[0];
  return {
    body: new Map([...body].map(([part, geometry]) => [part, geometry.scale(...scale)])),
    wheel: { ...wheel, centers: [[x * scale[0], wheel.radiusM, to.axlesZM[0]], [x * scale[0], wheel.radiusM, to.axlesZM[1]]] },
    plateText: (text) => plateText(text).scale(...scale),
  };
}
