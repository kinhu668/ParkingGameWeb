// 日本當地車的灰盒子（暫時的檔案）：佔地、高度、輪子都對，造型等正式的模型；每一款做好就不再用它。
import type { BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { box } from './carFittings';
import { assembleCarModel } from './carModelKit';
import type { CarModelPart, CarModelParts } from './carModelParts';
import { carModelDimsM, type CarModelId } from './carModels';
import type { CarShell } from './carShell';
import type { WheelSize } from './carWheel';

/** 車身多寬、窗台多高、車室從車頭後面多遠開始到車尾前面多遠（公尺）。 */
interface GreyCar {
  readonly wheel: WheelSize;
  readonly bodyWidthM: number;
  readonly beltYM: number;
  readonly cabinM: readonly [number, number];
  /** 三輪車：前輪在正中間。 */
  readonly singleFront?: true;
}

export const greyCar =
  (model: CarModelId, { wheel, bodyWidthM, beltYM, cabinM, singleFront }: GreyCar) =>
  (detail: VehicleDetail): CarModelParts => {
    const dims = carModelDimsM(model);
    const [front, rear, wide] = [-dims.lengthM / 2, dims.lengthM / 2, bodyWidthM];
    const [from, to] = [front + cabinM[0], rear - cabinM[1]];
    const pieces: [CarModelPart, BufferGeometry][] = [
      ['paint', box([wide, beltYM - 0.2, dims.lengthM - 0.04], [0, (beltYM + 0.2) / 2, 0])],
      ['paint', box([wide - 0.12, 0.06, to - from], [0, dims.heightM - 0.03, (from + to) / 2])],
      ['glass', box([wide - 0.08, dims.heightM - 0.06 - beltYM, to - from], [0, (dims.heightM - 0.06 + beltYM) / 2, (from + to) / 2])],
      ['trim', box([dims.widthM, 0.14, 0.08], [0, beltYM + 0.1, from + 0.1])],
      ['trim', box([wide, 0.12, 0.02], [0, 0.26, front + 0.01])],
      ['trim', box([wide, 0.12, 0.02], [0, 0.26, rear - 0.01])],
    ];
    for (const side of [-1, 1]) {
      pieces.push(['headlight', box([0.26, 0.12, 0.02], [side * (wide / 2 - 0.2), beltYM - 0.2, front + 0.015])]);
      pieces.push(['taillight', box([0.16, 0.24, 0.02], [side * (wide / 2 - 0.12), beltYM - 0.12, rear - 0.015])]);
    }
    const wheelXM = wide / 2 - 0.02 - wheel.widthM / 2;
    return assembleCarModel(
      detail,
      dims,
      { geometries: new Map() } as unknown as CarShell,
      pieces,
      wheel,
      [singleFront === true ? 0 : wheelXM, wheelXM],
      { spokes: 6, spokeWidth: 0.8, color: 0xa7abb0 },
      { front: { yM: 0.42, zM: front + 0.002 }, rear: { yM: 0.6, zM: rear - 0.002 } },
    );
  };
