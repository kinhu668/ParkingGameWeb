// 玩家開的車：每台的尺寸、輪軸、漆色與貼在車上的鏡頭位置（docs/web-jdm-cars-plan.md §2）。
// 關卡 JSON 的 vehicle 填這裡的 id。對外一律英尺；不 import three。
// 車的狀態（bicycleModel.ts 的 VehicleState）帶著這裡的一筆：物理、碰撞、停車判定、鏡頭、車燈都用 carOf 讀。
import { ftToM } from '../core/units';
import { VEHICLE_CONFIG_US } from './vehicleConfig';

/** 規格 §4 的房車（原型關與測試用），以及照 JDM 跑車做的六台。 */
export const PLAYER_CAR_IDS = [
  'sedan',
  'liftback',
  'softtop',
  'gtcoupe',
  'hothatch',
  'turbosedan',
  'boxersedan',
] as const;

export type PlayerCarId = (typeof PLAYER_CAR_IDS)[number];

/** 相對車身中心（地面）的位置：右、上、前。 */
type Offset = readonly [right: number, up: number, ahead: number];

interface PlayerCarFt {
  readonly lengthFt: number;
  /** 含後視鏡。 */
  readonly widthFt: number;
  readonly heightFt: number;
  readonly wheelbaseFt: number;
  /** 前軸在車身中心前方多遠。 */
  readonly frontAxleFt: number;
  /** 左右輪胎中線的距離。 */
  readonly trackFt: number;
  /** 輪胎的半徑與寬、輪圈的半徑。 */
  readonly tireRadiusFt: number;
  readonly tireWidthFt: number;
  readonly rimRadiusFt: number;
  /**
   * 碰撞外形是量模型得來的圓角矩形：車身（不含後視鏡）最寬處進位到 0.01，長就是 lengthFt，
   * 四個角的半徑取還包得住車身的最大值再捨一點。後視鏡離地 2.5 ft 以上，不算碰撞面。
   */
  readonly bodyWidthFt: number;
  readonly cornerRadiusFt: number;
  /** 駕駛的眼睛。 */
  readonly eyeFt: Offset;
  /** 引擎蓋鏡頭；3.45 ft 以下近平面會切到目標車位的光牆。 */
  readonly hoodEyeFt: Offset;
  /** 頭燈：離中線多遠、離地多高。 */
  readonly lampOffsetFt: number;
  readonly lampHeightFt: number;
  /** 漆色的名字（關卡 JSON 的 paint）；第一個是預設。 */
  readonly paints: readonly [string, ...string[]];
}

/** 一台車在程式裡用的數值（公尺）。 */
export interface PlayerCar {
  readonly id: PlayerCarId;
  readonly lengthM: number;
  readonly widthM: number;
  readonly heightM: number;
  readonly wheelbaseM: number;
  /** 前軸在車身中心前方、後軸在後方多遠。 */
  readonly frontAxleM: number;
  readonly rearAxleM: number;
  readonly trackM: number;
  readonly tireRadiusM: number;
  readonly tireWidthM: number;
  readonly rimRadiusM: number;
  readonly bodyWidthM: number;
  readonly cornerRadiusM: number;
  readonly eyeM: Offset;
  readonly hoodEyeM: Offset;
  readonly lampOffsetM: number;
  readonly lampHeightM: number;
  readonly paints: readonly [string, ...string[]];
}

/** 六台跑車都不比規格的房車大：路上的淨空、鏡頭的擺位都是照那一台抓的。 */
const CARS_FT: Readonly<Record<PlayerCarId, PlayerCarFt>> = {
  sedan: {
    lengthFt: VEHICLE_CONFIG_US.lengthFt,
    widthFt: VEHICLE_CONFIG_US.widthFt,
    heightFt: VEHICLE_CONFIG_US.heightFt,
    wheelbaseFt: VEHICLE_CONFIG_US.wheelbaseFt,
    frontAxleFt: VEHICLE_CONFIG_US.wheelbaseFt / 2,
    trackFt: 4.63,
    tireRadiusFt: 1.1,
    tireWidthFt: 0.75,
    rimRadiusFt: 0.72,
    bodyWidthFt: 5.53,
    cornerRadiusFt: 0.6,
    eyeFt: [-1.3, 3.8, -0.8],
    hoodEyeFt: [0, 3.55, 4.2],
    lampOffsetFt: 2,
    lampHeightFt: 2.15,
    paints: ['blue'],
  },
  liftback: {
    lengthFt: 13.8,
    widthFt: 5.8,
    heightFt: 4.38,
    wheelbaseFt: 7.87,
    frontAxleFt: 4.2,
    trackFt: 4.5,
    tireRadiusFt: 0.95,
    tireWidthFt: 0.61,
    rimRadiusFt: 0.62,
    bodyWidthFt: 5.37,
    cornerRadiusFt: 0.6,
    eyeFt: [-1.1, 3.55, -0.75],
    hoodEyeFt: [0, 3.5, 3.6],
    lampOffsetFt: 1.66,
    lampHeightFt: 2.22,
    paints: ['panda', 'red'],
  },
  softtop: {
    lengthFt: 13.57,
    widthFt: 6,
    heightFt: 4.22,
    wheelbaseFt: 7.87,
    frontAxleFt: 4.13,
    trackFt: 4.92,
    tireRadiusFt: 1.04,
    tireWidthFt: 0.7,
    rimRadiusFt: 0.71,
    bodyWidthFt: 5.75,
    cornerRadiusFt: 0.6,
    eyeFt: [-1.15, 3.45, -1.6],
    hoodEyeFt: [0, 3.5, 2.6],
    lampOffsetFt: 2.05,
    lampHeightFt: 2.1,
    paints: ['yellow', 'red', 'silver'],
  },
  gtcoupe: {
    lengthFt: 15,
    widthFt: 6,
    heightFt: 4.46,
    wheelbaseFt: 8.74,
    frontAxleFt: 4.38,
    trackFt: 4.9,
    tireRadiusFt: 1.07,
    tireWidthFt: 0.8,
    rimRadiusFt: 0.79,
    bodyWidthFt: 5.86,
    cornerRadiusFt: 0.6,
    eyeFt: [-1.2, 3.65, -0.6],
    hoodEyeFt: [0, 3.5, 3.6],
    lampOffsetFt: 2.1,
    lampHeightFt: 2.2,
    paints: ['blue', 'purple', 'silver'],
  },
  hothatch: {
    lengthFt: 13.73,
    widthFt: 5.9,
    heightFt: 4.46,
    wheelbaseFt: 8.6,
    frontAxleFt: 4.09,
    trackFt: 4.86,
    tireRadiusFt: 0.98,
    tireWidthFt: 0.64,
    rimRadiusFt: 0.67,
    bodyWidthFt: 5.57,
    cornerRadiusFt: 0.6,
    eyeFt: [-1.15, 3.65, -0.8],
    hoodEyeFt: [0, 3.5, 3.9],
    lampOffsetFt: 2,
    lampHeightFt: 2.15,
    paints: ['white', 'yellow', 'black'],
  },
  turbosedan: {
    lengthFt: 14.27,
    widthFt: 6,
    heightFt: 4.6,
    wheelbaseFt: 8.23,
    frontAxleFt: 4.31,
    trackFt: 4.95,
    tireRadiusFt: 1.04,
    tireWidthFt: 0.74,
    rimRadiusFt: 0.75,
    bodyWidthFt: 5.81,
    cornerRadiusFt: 0.6,
    eyeFt: [-1.15, 3.75, -0.5],
    hoodEyeFt: [0, 3.6, 3.9],
    lampOffsetFt: 2.05,
    lampHeightFt: 2.25,
    paints: ['red', 'white', 'blue'],
  },
  boxersedan: {
    lengthFt: 14.48,
    widthFt: 6,
    heightFt: 4.6,
    wheelbaseFt: 8.28,
    frontAxleFt: 4.09,
    trackFt: 4.88,
    tireRadiusFt: 1.04,
    tireWidthFt: 0.74,
    rimRadiusFt: 0.75,
    bodyWidthFt: 5.71,
    cornerRadiusFt: 0.6,
    eyeFt: [-1.2, 3.75, -0.65],
    hoodEyeFt: [0, 3.65, 3.8],
    lampOffsetFt: 2.05,
    lampHeightFt: 2.25,
    paints: ['blue', 'white', 'black'],
  },
};

function offsetM([right, up, ahead]: Offset): Offset {
  return [ftToM(right), ftToM(up), ftToM(ahead)];
}

function toSi(id: PlayerCarId, car: PlayerCarFt): PlayerCar {
  return {
    id,
    lengthM: ftToM(car.lengthFt),
    widthM: ftToM(car.widthFt),
    heightM: ftToM(car.heightFt),
    wheelbaseM: ftToM(car.wheelbaseFt),
    frontAxleM: ftToM(car.frontAxleFt),
    rearAxleM: ftToM(car.wheelbaseFt - car.frontAxleFt),
    trackM: ftToM(car.trackFt),
    tireRadiusM: ftToM(car.tireRadiusFt),
    tireWidthM: ftToM(car.tireWidthFt),
    rimRadiusM: ftToM(car.rimRadiusFt),
    bodyWidthM: ftToM(car.bodyWidthFt),
    cornerRadiusM: ftToM(car.cornerRadiusFt),
    eyeM: offsetM(car.eyeFt),
    hoodEyeM: offsetM(car.hoodEyeFt),
    lampOffsetM: ftToM(car.lampOffsetFt),
    lampHeightM: ftToM(car.lampHeightFt),
    paints: car.paints,
  };
}

export const PLAYER_CARS: Readonly<Record<PlayerCarId, PlayerCar>> = {
  sedan: toSi('sedan', CARS_FT.sedan),
  liftback: toSi('liftback', CARS_FT.liftback),
  softtop: toSi('softtop', CARS_FT.softtop),
  gtcoupe: toSi('gtcoupe', CARS_FT.gtcoupe),
  hothatch: toSi('hothatch', CARS_FT.hothatch),
  turbosedan: toSi('turbosedan', CARS_FT.turbosedan),
  boxersedan: toSi('boxersedan', CARS_FT.boxersedan),
};

/** 這個狀態（或算圖姿態）是哪一台車；沒填 = 規格的轎車。 */
export function carOf(vehicle: { readonly car?: PlayerCar }): PlayerCar {
  return vehicle.car ?? PLAYER_CARS.sedan;
}
