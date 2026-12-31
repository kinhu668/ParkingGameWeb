// 便利商店的兩噸冷藏貨車：平頭的駕駛室、頂上的導流罩、側面有色帶的貨廂，車尾的升降台收起來直立著。
// 駕駛室、導流罩、貨廂、車尾、底盤各一個檔案；這裡把它們併起來，掛上車牌。
import type { VehicleDetail } from '../render/quality';
import { createCargoBox } from './carBoxtruckBox';
import { createCab } from './carBoxtruckCab';
import { createChassis } from './carBoxtruckChassis';
import { createDeflector } from './carBoxtruckDeflector';
import { BOX, DIMS } from './carBoxtruckShape';
import { createTail } from './carBoxtruckTail';
import { createTruckWheel, WHEEL_X } from './carBoxtruckWheel';
import { assembled, createCabinMark } from './carKeitruckShell';
import { PLATE_TEXT_PROUD_M } from './carModelKit';
import type { CarModelParts } from './carModelParts';

/** 前牌在保險桿正中間，後牌在貨廂底下偏左。 */
const PLATES = [
  { x: 0, yM: 0.44, zM: PLATE_TEXT_PROUD_M - DIMS.lengthM / 2, outwardZ: -1 },
  { x: -0.3, yM: 0.655, zM: 2.916, outwardZ: 1 },
] as const;

export const createBoxtruckParts = (detail: VehicleDetail): CarModelParts =>
  assembled(
    [...createCab(detail, DIMS.widthM / 2), createCabinMark(0, 1.6, BOX.frontZ + 0.04), ...createDeflector(detail), ...createCargoBox(detail), ...createTail(detail), ...createChassis(detail)],
    PLATES,
    createTruckWheel(detail),
    [WHEEL_X.front, WHEEL_X.rear],
    DIMS.axlesZM,
  );
