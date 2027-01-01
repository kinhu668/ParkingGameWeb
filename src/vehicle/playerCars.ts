// 玩家開的車：每台的尺寸、輪軸、漆色與貼在車上的鏡頭位置（docs/web-jdm-cars-plan.md §2）。
// 關卡 JSON 的 vehicle 填這裡的 id。對外一律英尺；不 import three。
// 車的狀態（bicycleModel.ts 的 VehicleState）帶著這裡的一筆：物理、碰撞、停車判定、鏡頭、車燈都用 carOf 讀。
import { mirrored, rect, scaled, type Outline } from '../core/outline';
import { ftToM } from '../core/units';
import { CURB_HEIGHT_FT } from '../sites/curbPath';
import { VEHICLE_CONFIG_US } from './vehicleConfig';

/** 規格 §4 的房車（原型關與測試用）、照 JDM 跑車做的六台、日本窄街用的輕型敞篷車、休息站車聚的轉子跑車。 */
export const PLAYER_CAR_IDS = [
  'sedan',
  'liftback',
  'softtop',
  'gtcoupe',
  'hothatch',
  'turbosedan',
  'boxersedan',
  'keiroadster',
  'rotary',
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
   * 車身從上面看的外形（右半邊）：量模型得來，包得住車身，最多多出 0.1 ft（tests/playerHitbox.test.ts）。
   * 不含自己的後視鏡：它擦到東西不算碰撞。
   */
  readonly bodyFt: Outline;
  /** 駕駛的眼睛。 */
  readonly eyeFt: Offset;
  /** 引擎蓋鏡頭；目標車位的光牆照它的高度縮矮（props/spotGlow.ts 的 glowHeightM）。 */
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
  /** 車身最寬的地方（不含後視鏡）。 */
  readonly bodyWidthM: number;
  /** 從上面看：車身的外形，與四個輪胎碰得到路緣的那一塊（左前、右前、左後、右後）。 */
  readonly bodyM: Outline;
  readonly tiresM: readonly Outline[];
  /** 車身與輪胎整個在這個半徑的圓裡（圓心是車身中心）。 */
  readonly bodyRadiusM: number;
  readonly eyeM: Offset;
  readonly hoodEyeM: Offset;
  readonly lampOffsetM: number;
  readonly lampHeightM: number;
  readonly paints: readonly [string, ...string[]];
  /** 在日本的關（japaneseCar）：車牌上的地名。 */
  readonly japan?: string;
}

/** 每一台都不比規格的房車大：路上的淨空、鏡頭的擺位都是照那一台抓的。 */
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
    bodyFt: [[0, 7.5], [2.25, 7.48], [2.49, 7.38], [2.65, 7.16], [2.76, 3.03], [2.77, -2.4], [2.65, -7.19], [2.46, -7.44], [2.19, -7.5]],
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
    trackFt: 4.42,
    tireRadiusFt: 0.95,
    tireWidthFt: 0.61,
    rimRadiusFt: 0.62,
    bodyFt: [
      [0, 6.9], [1.96, 6.85], [2.23, 6.7], [2.37, 6.49], [2.65, 4.97], [2.7, -4.48], [2.58, -6.19], [2.43, -6.56], [2.18, -6.79], [1.59, -6.89],
    ],
    eyeFt: [-1.1, 3.65, -0.75],
    hoodEyeFt: [0, 3.5, 3.6],
    lampOffsetFt: 1.66,
    lampHeightFt: 2.22,
    paints: ['panda', 'red'],
  },
  softtop: {
    lengthFt: 13.57,
    widthFt: 6,
    heightFt: 4.08,
    wheelbaseFt: 7.87,
    frontAxleFt: 4.13,
    trackFt: 4.92,
    tireRadiusFt: 1.04,
    tireWidthFt: 0.7,
    rimRadiusFt: 0.77,
    bodyFt: [
      [0.54, 6.79], [1.56, 6.47], [1.99, 6.22], [2.39, 5.92], [2.83, 5.16], [2.89, -4.61], [2.74, -6], [2.37, -6.38], [1.46, -6.67],
      [0.54, -6.79],
    ],
    eyeFt: [-1.15, 3.45, -1.6],
    hoodEyeFt: [0, 3.5, 2.6],
    lampOffsetFt: 1.75,
    lampHeightFt: 1.97,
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
    bodyFt: [
      [0, 7.5], [1, 7.43], [2.04, 7.05], [2.4, 6.76], [2.84, 6.12], [2.9, 5.06], [2.94, -4.51], [2.81, -6.57], [2.56, -7.14], [2.31, -7.26],
      [1.45, -7.41], [0.39, -7.5],
    ],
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
    frontAxleFt: 3.99,
    trackFt: 4.86,
    tireRadiusFt: 0.98,
    tireWidthFt: 0.64,
    rimRadiusFt: 0.67,
    bodyFt: [
      [0.89, 6.85], [1.62, 6.67], [2.13, 6.39], [2.43, 6.14], [2.64, 5.8], [2.77, 4.68], [2.78, -5.37], [2.58, -6.31], [2.3, -6.55],
      [1.02, -6.82], [0, -6.87],
    ],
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
    frontAxleFt: 4.15,
    trackFt: 4.95,
    tireRadiusFt: 1.04,
    tireWidthFt: 0.74,
    rimRadiusFt: 0.75,
    bodyFt: [
      [0.67, 7.12], [1.7, 6.98], [2.43, 6.64], [2.66, 6.41], [2.88, 5.35], [2.91, -4.98], [2.79, -6.43], [2.63, -6.72], [2, -7.06], [0, -7.14],
    ],
    eyeFt: [-1.15, 3.75, -0.5],
    hoodEyeFt: [0, 3.6, 3.9],
    lampOffsetFt: 1.7,
    lampHeightFt: 2,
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
    bodyFt: [[0.55, 7.24], [1.88, 6.95], [2.29, 6.67], [2.82, 5.02], [2.86, -4.77], [2.64, -6.57], [2.47, -6.91], [2.14, -7.15], [0, -7.24]],
    eyeFt: [-1.2, 3.75, -0.65],
    hoodEyeFt: [0, 3.65, 3.8],
    lampOffsetFt: 1.8,
    lampHeightFt: 2.07,
    paints: ['blue', 'white'],
  },
  keiroadster: {
    lengthFt: 10.81,
    widthFt: 5.37,
    heightFt: 3.816,
    wheelbaseFt: 7.48,
    frontAxleFt: 3.657,
    trackFt: 3.97,
    tireRadiusFt: 0.873,
    tireWidthFt: 0.51,
    rimRadiusFt: 0.62,
    bodyFt: [
      [0.54, 5.4], [1.37, 5.3], [1.84, 5.17], [2.11, 4.98], [2.28, 4.74], [2.32, 3.77], [2.32, -3.25], [2.25, -4.92], [2.1, -5.19],
      [1.79, -5.33], [0.96, -5.4],
    ],
    eyeFt: [-0.92, 3.3, -0.8],
    hoodEyeFt: [0, 2.9, 3.2],
    lampOffsetFt: 1.41,
    lampHeightFt: 1.62,
    paints: ['yellow', 'red', 'silver'],
  },
  rotary: {
    lengthFt: 14.06,
    widthFt: 6,
    heightFt: 4.04,
    wheelbaseFt: 7.96,
    frontAxleFt: 4.13,
    trackFt: 4.79,
    tireRadiusFt: 1.04,
    tireWidthFt: 0.74,
    rimRadiusFt: 0.75,
    bodyFt: [
      [0.36, 7.03], [2.19, 6.45], [2.63, 6.11], [2.87, 5.61], [2.87, -3.03], [2.8, -4.64], [2.46, -6.18], [2.33, -6.47],
      [2.19, -6.63], [1.36, -6.85], [0.36, -7.03],
    ],
    eyeFt: [-1.15, 3.42, -1.35],
    // 靠擋風玻璃，升起來的燈罩才不會擋住車頭兩角。
    hoodEyeFt: [0, 3.8, 2.7],
    lampOffsetFt: 1.88,
    lampHeightFt: 2.5,
    paints: ['yellow', 'red', 'white'],
  },
};

function offsetM([right, up, ahead]: Offset): Offset {
  return [ftToM(right), ftToM(up), ftToM(ahead)];
}

/** 前輪的外形四個角各切掉多少（英尺）：往旁邊、往前後。 */
const FRONT_TIRE_CUT_FT = [0.25, 0.35] as const;

/**
 * 輪胎碰得到路緣的那一塊（英尺）：胎面寬，前後到輪胎在路緣高度的那一圈。照車身的方向，打了方向盤也不轉，
 * 停著打方向盤才不會撞到。前輪打滿的時候四個角是空的，所以切掉：最多早 0.26 ft 碰到，打直的時候最多晚 0.2 ft。
 */
function tiresOf({ trackFt, tireWidthFt, tireRadiusFt, frontAxleFt, wheelbaseFt }: PlayerCarFt): Outline[] {
  const [half, reach] = [tireWidthFt / 2, Math.sqrt(tireRadiusFt ** 2 - (tireRadiusFt - CURB_HEIGHT_FT) ** 2)];
  const [cut, back] = FRONT_TIRE_CUT_FT;
  const front = mirrored([[half - cut, reach], [half, reach - back], [half, back - reach], [half - cut, -reach]]);
  const rear = rect(-half, -reach, half, reach);
  return [
    { tire: front, axle: frontAxleFt },
    { tire: rear, axle: frontAxleFt - wheelbaseFt },
  ].flatMap(({ tire, axle }) => [-trackFt / 2, trackFt / 2].map((middle) => tire.map(([right, ahead]) => [middle + right, axle + ahead] as const)));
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
    bodyWidthM: ftToM(2 * Math.max(...car.bodyFt.map(([right]) => right))),
    bodyM: scaled(mirrored(car.bodyFt), ftToM(1)),
    bodyRadiusM: ftToM(Math.max(...car.bodyFt.map(([right, ahead]) => Math.hypot(right, ahead)))),
    tiresM: tiresOf(car).map((tire) => scaled(tire, ftToM(1))),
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
  keiroadster: toSi('keiroadster', CARS_FT.keiroadster),
  rotary: toSi('rotary', CARS_FT.rotary),
};

/** 日本的車是右駕、掛日本車牌：駕駛坐在中線的另一邊，其餘都一樣。 */
export function japaneseCar(car: PlayerCar, japan: string): PlayerCar {
  const [right, up, ahead] = car.eyeM;
  return { ...car, eyeM: [-right, up, ahead], japan };
}

/** 這個狀態（或算圖姿態）是哪一台車；沒填 = 規格的轎車。 */
export function carOf(vehicle: { readonly car?: PlayerCar }): PlayerCar {
  return vehicle.car ?? PLAYER_CARS.sedan;
}
