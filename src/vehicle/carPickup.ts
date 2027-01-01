// 停放車輛的雙排座短斗皮卡。車室（含引擎蓋）與貨斗是兩片曲面，中間留一道真的縫；前後保險桿另外站在外面。
// 曲面、線、車頭、車尾、貨斗裡面、底盤各在 street/pickup*.ts。
import type { VehicleDetail } from '../render/quality';
import type { CarModelParts } from './carModelParts';
import { carModelDimsM } from './carModels';
import { Buckets } from './hero/bucket';
import type { HeroPart } from './hero/finish';
import { topPoints, wiper } from './hero/fittings';
import { streetCarParts } from './street/convert';
import { buildBedInside } from './street/pickupBed';
import { buildBedSides, buildCab, buildTailgate } from './street/pickupBody';
import { bedLines, cabLines } from './street/pickupLines';
import { towMirror } from './street/pickupMirror';
import { buildFrontBumper, buildPickupFace } from './street/pickupNose';
import { bedField, cabField } from './street/pickupShape';
import { buildCargoLamp, buildGateHandle, buildRearBumper, buildTailLamp } from './street/pickupTail';
import { buildPickupExhaust, buildPickupUnder } from './street/pickupUnder';
import { pickupWheel } from './street/pickupWheel';
import { StreetSkin } from './street/skin';
import { doorHandle, sharkFin } from './street/trim';

export function createPickupParts(detail: VehicleDetail): CarModelParts {
  const { lengthM, widthM, heightM } = carModelDimsM('pickup');
  const cab = StreetSkin.forTruck(cabField, detail);
  const bed = StreetSkin.forTruck(bedField, detail);
  const [cabLamps, bedLamps] = [StreetSkin.forLamps(cabField, detail), StreetSkin.forLamps(bedField, detail)];
  const [front, rear] = [cabLines(cab), bedLines(bed)];
  const body = new Buckets<HeroPart>();
  const { fine } = cab;
  body.mirrored(() => {
    buildCab(cab, front, body);
    buildPickupFace(cab, cabLamps, front, body);
    buildFrontBumper(detail, body);
    buildTailgate(bed, rear, body);
    buildTailLamp(bedLamps, rear, body);
    buildGateHandle(bed, body);
    buildCargoLamp(cab, body);
    buildRearBumper(detail, body);
    buildBedInside(bed, rear, body);
    buildPickupUnder(cab, bed, body);
    doorHandle(cab, body.of('paint'), [-0.305, 1.084], [-0.105, 1.09]);
    doorHandle(cab, body.of('paint'), [0.64, 1.099], [0.84, 1.105]);
    towMirror(body, widthM / 2, fine);
  });
  buildBedSides(bed, rear, body);
  buildPickupExhaust(body, fine);
  const on = topPoints(cab);
  sharkFin(body.of('paint'), fine, (z) => on(0, z)[1], 0.42, 0.17, heightM);
  // 左駕的雨刷：軸在左邊，刷片往右倒。
  const wipers = [
    { arm: [on(-0.62, -1.315), on(-0.42, -1.335), on(-0.2, -1.345)], blade: [on(-0.56, -1.265), on(0.06, -1.365)] },
    { arm: [on(0.03, -1.43), on(0.22, -1.395), on(0.4, -1.34)], blade: [on(0.1, -1.36), on(0.62, -1.235)] },
  ] as const;
  for (const { arm, blade } of wipers) {
    wiper(body.of('trim'), arm, blade, [0, 0.83, -0.56], fine);
  }
  const plateZ = lengthM / 2 - 0.0015;
  return streetCarParts(body, pickupWheel(detail), [{ yM: 0.58, zM: -plateZ }, { yM: 0.618, zM: plateZ }]);
}
