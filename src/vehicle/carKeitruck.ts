// 輕型卡車：駕駛室坐在前輪上面，後面是三面放得下來的貨斗，載著茶農的箱子與帆布。
// 駕駛室、貨斗、底盤、貨物各一個檔案；這裡把它們併起來，掛上車牌。
import type { VehicleDetail } from '../render/quality';
import { createBed } from './carKeitruckBed';
import { createCab } from './carKeitruckCab';
import { createKeitruckChassis } from './carKeitruckChassis';
import { createKeitruckLoad } from './carKeitruckLoad';
import { assembled, createCabinMark } from './carKeitruckShell';
import { createSteelWheel } from './carKeitruckWheel';
import { PLATE_TEXT_PROUD_M } from './carModelKit';
import type { CarModelParts } from './carModelParts';
import { carModelDimsM } from './carModels';

const DIMS = carModelDimsM('keitruck');
/** 前牌偏右掛在保險桿上，後牌在貨斗的橫樑底下、中間偏右。 */
const PLATES = [
  { x: 0.306, yM: 0.452, zM: PLATE_TEXT_PROUD_M - DIMS.lengthM / 2, outwardZ: -1 },
  { x: 0.11, yM: 0.462, zM: DIMS.lengthM / 2 - 0.02, outwardZ: 1 },
] as const;

export const createKeitruckParts = (detail: VehicleDetail): CarModelParts =>
  assembled(
    [
      ...createCab(detail, DIMS.widthM / 2),
      ...createBed(detail, DIMS.lengthM / 2, DIMS.heightM),
      ...createKeitruckChassis(detail),
      ['cargo', createKeitruckLoad(detail)],
      // 藏在右邊那疊箱子裡、帆布底下。
      createCabinMark(0.1, 1.2, -0.02),
    ],
    PLATES,
    createSteelWheel(detail),
    [0.6525, 0.645],
    DIMS.axlesZM,
  );
