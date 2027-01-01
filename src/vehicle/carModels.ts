// 車款表：每一款車的外框尺寸（英尺）。不 import three、不碰 DOM——關卡的障礙物與程序化模型都讀這一份，
// 所以「看到的車有多大」與「會撞到的範圍」是同一組數字；撞不撞得到，看的是外框裡面的真實外形（CAR_MODEL_OUTLINES_FT）。
// 外框 = 整台車最外緣（含車外後視鏡、保險桿、尾翼、輪胎）；模型必須剛好填滿長與寬。
// 隨機配車的車款（carModelMix）長寬都不超過轎車（15 × 6 ft）：照轎車大小排好的車位與路線，換成哪一款都開得過。
import { circle, mirrored, rect, scaled, type Outline } from '../core/outline';
import { createRng, type Rng } from '../core/rng';
import { ftToM, mToFt } from '../core/units';
import { PLAYER_CARS, type PlayerCarId } from './playerCars';
import { VEHICLE_CONFIG_US } from './vehicleConfig';

/** 停放的車款；原型關（第 0 世界）的玩家也開 sedan。新車款加在最後面。 */
export const CAR_MODEL_IDS = [
  'sedan',
  'rally',
  'widebody',
  'fastback',
  'roadster',
  'suv',
  'minivan',
  'midsize',
  'pickup',
  'crossover',
  'hatchback',
  'landscaper',
  'flatbed',
  'camper',
  'van',
  'surfer',
  'keiwagon',
  'keitruck',
  'jptaxi',
  'boxvan',
  'boxtruck',
  'bubble',
  'trike',
  // 展示車：停在那裡的主角車（showCars.ts），id 是 show_ 加上那台車的 id。
  'show_liftback',
  'show_softtop',
  'show_gtcoupe',
  'show_hothatch',
  'show_turbosedan',
  'show_boxersedan',
  'show_keiroadster',
] as const;

export type CarModelId = (typeof CAR_MODEL_IDS)[number];

/**
 * 隨機配車（carModelMix）抽的車款：真的停車場大多是日常車，偶爾一台跑車。比轎車大的車款只能由關卡指定（`obstacles[].model`），
 * 不放進這裡：這份清單一變，每一關沒指定車款的停放車都會換款。
 */
const EVERYDAY_CAR_MODEL_IDS: readonly CarModelId[] = ['sedan', 'midsize', 'crossover', 'hatchback'];
const SPORTS_CAR_MODEL_IDS: readonly CarModelId[] = ['rally', 'widebody', 'fastback', 'roadster'];

/** 一款車的外框與軸距（英尺）。 */
export interface CarModelDimsFt {
  readonly lengthFt: number;
  readonly widthFt: number;
  readonly heightFt: number;
  readonly wheelbaseFt: number;
  /** 兩根車軸的中點在車長中點的後面多遠（負 = 前面）；不給 = 正中間。貨車的後懸長，衝浪客的板子伸出車尾。 */
  readonly axleShiftFt?: number;
}

/** 展示車的外框、外形都是主角車的（playerCars.ts）；外形另外加上兩邊的後視鏡（前後的範圍，英尺）：停著的車，擦到鏡子也是碰到。 */
function shownDims(id: PlayerCarId): CarModelDimsFt {
  const { lengthM, widthM, heightM, wheelbaseM, frontAxleM } = PLAYER_CARS[id];
  return {
    lengthFt: mToFt(lengthM),
    widthFt: mToFt(widthM),
    heightFt: mToFt(heightM),
    wheelbaseFt: mToFt(wheelbaseM),
    axleShiftFt: mToFt(wheelbaseM / 2 - frontAxleM),
  };
}
function shownOutlines(id: PlayerCarId, mirrorBack: number, mirrorFront: number): readonly Outline[] {
  const half = mToFt(PLAYER_CARS[id].widthM) / 2;
  return [scaled(PLAYER_CARS[id].bodyM, mToFt(1)), rect(-half, mirrorBack, half, mirrorFront)];
}

/**
 * 從上面看的真實外形，可以有好幾塊：照模型量的；每一關與畫面比對過，差不到 0.3 ft（tests/realHits*.test.ts）。
 * 只看離地 4 ft 以下：玩家的車頂比那高一點，但縮在車身裡面，碰不到更高的東西（貨車的後視鏡、車頂的衝浪板）。
 */
export const CAR_MODEL_OUTLINES_FT: Readonly<Record<CarModelId, readonly Outline[]>> = {
  sedan: [
    mirrored([[0, 7.5], [2.25, 7.48], [2.49, 7.38], [2.65, 7.16], [2.77, 2.59], [2.77, -2.58], [2.65, -7.19], [2.46, -7.44], [2.19, -7.5]]),
    rect(-3, 1.79, 3, 2.03),
  ],
  rally: [
    mirrored([[0.6, 7.25], [2.11, 7.13], [2.34, 6.83], [2.7, 4.87], [2.7, -4.32], [2.64, -6.94], [2.45, -7.19], [2.18, -7.25]]),
    rect(-2.95, 1.61, 2.95, 1.85),
  ],
  widebody: [
    mirrored([[1.4, 7.5], [2.24, 7.27], [2.6, 6.98], [2.91, 5.8], [2.99, 4.88], [2.99, -5.68], [2.47, -7.31], [2.23, -7.5]]),
  ],
  fastback: [
    mirrored([[2.31, 7.5], [2.64, 7.44], [2.86, 7.17], [2.86, -7.17], [2.64, -7.44], [2.38, -7.5]]),
    rect(-2.95, 0.69, 2.95, 0.8),
  ],
  roadster: [
    mirrored([[0.6, 6.5], [1.81, 6.39], [2.04, 6.29], [2.53, 5.38], [2.71, 4.02], [2.71, -4.15], [2.54, -6.28], [2.25, -6.5]]),
    rect(-2.85, 0.92, 2.85, 1.12),
  ],
  suv: [
    mirrored([
      [0.59, 8.5], [2.16, 8.41], [2.7, 8.34], [2.89, 8.27], [3, 8.18], [3.13, 7.89], [3.27, 6.28], [3.35, 2.9], [3.35, -2.9],
      [3.27, -6.21], [3.18, -7.88], [3.1, -8.21], [2.97, -8.33], [2.79, -8.38], [1.78, -8.46], [0.3, -8.5],
    ]),
  ],
  minivan: [
    mirrored([
      [0.59, 8.25], [1.42, 8.17], [2.14, 8.02], [2.4, 7.94], [2.67, 7.81], [2.78, 7.7], [2.85, 7.56], [3.02, 6.09], [3.1, -0.8],
      [3.03, -5.52], [2.91, -7.48], [2.85, -7.77], [2.77, -7.91], [2.68, -8], [2.2, -8.14], [1.83, -8.2], [0.5, -8.25],
    ]),
    rect(-3.25, 3.38, 3.25, 3.63),
  ],
  midsize: [
    mirrored([
      [0.59, 7.48], [1.4, 7.29], [2.07, 7.02], [2.21, 6.94], [2.51, 6.68], [2.62, 6.49], [2.78, 5.9], [2.87, 4.05], [2.86, -5.17],
      [2.82, -5.84], [2.72, -6.52], [2.6, -6.83], [2.45, -7.01], [2.27, -7.14], [2.07, -7.23], [1.44, -7.4], [0.96, -7.47],
      [0.25, -7.5],
    ]),
    rect(-3, 1.84, 3, 2.04),
  ],
  pickup: [
    mirrored([
      [0.59, 9], [1.42, 8.97], [2.13, 8.89], [2.39, 8.78], [2.6, 8.65], [2.97, 8.26], [3.08, 8], [3.18, 7.17], [3.22, 3.44],
      [3.21, -7.07], [3.12, -8.49], [3.06, -8.61], [2.96, -8.7], [2.47, -8.89], [2, -8.96], [0.59, -9],
    ]),
  ],
  crossover: [
    mirrored([
      [0.59, 7.5], [1.4, 7.28], [2.03, 7.01], [2.32, 6.84], [2.53, 6.68], [2.64, 6.53], [2.8, 6.06], [2.84, 5.63], [2.87, 4.08],
      [2.87, -5.21], [2.76, -6.69], [2.67, -6.95], [2.61, -7.02], [2.2, -7.26], [1.73, -7.4], [1.1, -7.49], [0.21, -7.5],
    ]),
    rect(-3, 2.1, 3, 2.3),
  ],
  hatchback: [
    mirrored([
      [0.59, 6.86], [1.69, 6.62], [2.09, 6.43], [2.32, 6.29], [2.51, 6.1], [2.67, 5.74], [2.72, 5.54], [2.77, 3.92], [2.8, -3.18],
      [2.76, -5.05], [2.69, -5.79], [2.54, -6.34], [2.42, -6.49], [2.24, -6.6], [1.61, -6.8], [0.84, -6.86],
    ]),
    rect(-2.9, 1.84, 2.9, 2.04),
  ],
  landscaper: [
    mirrored([[0, 10], [1.86, 9.96], [2.4, 9.87], [2.82, 9.61], [3.09, 9.27], [3.09, 9.06], [2.98, 4.35]]),
    mirrored([[2.56, 4.35], [3.12, 4.04], [3.49, 3.45], [3.49, -9.64], [0, -10]]),
  ],
  flatbed: [
    mirrored([[0, 10], [1.86, 9.96], [2.4, 9.87], [2.82, 9.61], [3.09, 9.27], [3.09, 9.06], [2.98, 4.35]]),
    mirrored([[2.38, 4.35], [3.12, 4.04], [3.45, 3.61], [3.5, 2.45], [3.5, -9.64], [0, -10]]),
  ],
  camper: [
    mirrored([
      [0.71, 10], [1.77, 9.87], [2.58, 9.63], [2.82, 9.43], [3.11, 9.01], [3.25, 8.61], [3.33, 3.41], [3.33, -4.38], [3.27, -9.27], [2.33, -10],
    ]),
  ],
  van: [
    mirrored([
      [0.71, 10], [1.77, 9.87], [2.58, 9.63], [2.82, 9.43], [3.11, 9.01], [3.25, 8.61], [3.33, 3.41], [3.33, -9.29], [3.24, -9.6], [3.05, -9.88],
      [2.52, -10],
    ]),
  ],
  surfer: [
    mirrored([[0, 9.5], [2.88, 9.45], [3.1, 9.23], [3.1, -6.47], [2.88, -6.68], [0, -6.77]]),
    rect(-3.26, 3.02, 3.26, 3.32),
    // 車尾後面的地上：一桶沖腳的水、一個冰桶。
    circle(0.74, -2.51, -8.71),
    [[2.03, -7.34], [2.95, -7.27], [3.12, -7.41], [3.24, -9.25], [3.12, -9.39], [2.2, -9.47], [2.06, -9.35], [1.91, -7.48]],
  ],
  keiwagon: [
    mirrored([[1.26, 5.57], [2.18, 5.54], [2.28, 5.46], [2.37, 5.2], [2.41, 4.64], [2.43, -1.17], [2.41, -5.11], [2.35, -5.37], [2.14, -5.53], [1.5, -5.57]]),
    rect(-2.73, 1.7, 2.73, 2.06),
  ],
  keitruck: [
    mirrored([[1.55, 5.57], [2.06, 5.36], [2.2, 5.26], [2.34, 5.1], [2.42, 4.9], [2.44, 4.6], [2.44, -5.15], [2.42, -5.57]]),
    rect(-2.75, 3.58, 2.75, 4.17),
  ],
  jptaxi: [
    mirrored([
      [0.59, 7.21], [1.38, 7.07], [1.99, 6.84], [2.33, 6.59], [2.55, 6.33], [2.68, 6.03], [2.78, 5.54], [2.79, -5.75], [2.72, -6.37], [2.63, -6.62],
      [2.42, -6.91], [2.19, -7.06], [1.84, -7.17], [0.46, -7.22],
    ]),
    // 葉子板上的後視鏡。
    rect(-2.98, 5.16, 2.98, 5.44),
  ],
  boxvan: [
    mirrored([
      [0.4, 7.7], [1.55, 7.58], [2.04, 7.35], [2.45, 6.9], [2.69, 6.57], [2.84, 5.68], [2.85, -0.95], [2.84, -5.68], [2.81, -6.6], [2.68, -6.99],
      [2.35, -7.27], [2.07, -7.42], [1.42, -7.58], [0.3, -7.7],
    ]),
    rect(-3.08, 2.19, 3.08, 2.74),
  ],
  boxtruck: [
    // 駕駛室比貨廂窄；後視鏡都比 4 ft 高。車尾是收起來的升降台板。
    mirrored([[0.6, 10], [1.51, 9.94], [2.26, 9.86], [2.64, 9.79], [2.83, 9.48], [2.87, 9.3], [2.92, 8.3], [2.97, 4.8]]),
    mirrored([[3.28, 4.83], [3.28, -9.64], [3.09, -10.01]]),
  ],
  bubble: [
    mirrored([
      [0.6, 4.92], [1.4, 4.77], [1.76, 4.64], [2, 4.48], [2.14, 4.31], [2.17, 4.12], [2.17, -2.4], [2.14, -3.4], [2.1, -4.18], [2.07, -4.34],
      [1.92, -4.52], [1.69, -4.67], [1.37, -4.79], [1, -4.87], [0.5, -4.91],
    ]),
    rect(-2.25, 3.02, 2.25, 3.3),
  ],
  trike: [
    // 船頭越往前越窄；最寬的是後葉子板。
    mirrored([
      [0.6, 4.87], [0.97, 4.42], [1.24, 4.06], [1.64, 3.43], [1.69, 3.28], [1.96, 2], [1.99, 1.77], [2.13, -1.65], [2.13, -3.56], [2.07, -4.48],
      [1.99, -4.7], [1.9, -4.79], [1.72, -4.84], [1.38, -4.87],
    ]),
    rect(-2.3, 2.54, 2.3, 2.78),
  ],
  show_liftback: shownOutlines('liftback', 1.52, 1.93),
  show_softtop: shownOutlines('softtop', 0.09, 0.81),
  show_gtcoupe: shownOutlines('gtcoupe', 1.27, 1.79),
  show_hothatch: shownOutlines('hothatch', 0.98, 1.68),
  show_turbosedan: shownOutlines('turbosedan', 1.34, 1.85),
  show_boxersedan: shownOutlines('boxersedan', 1.42, 1.86),
  show_keiroadster: shownOutlines('keiroadster', 1.12, 1.68),
};

export const CAR_MODEL_DIMS_FT: Readonly<Record<CarModelId, CarModelDimsFt>> = {
  sedan: {
    lengthFt: VEHICLE_CONFIG_US.lengthFt,
    widthFt: VEHICLE_CONFIG_US.widthFt,
    heightFt: VEHICLE_CONFIG_US.heightFt,
    wheelbaseFt: VEHICLE_CONFIG_US.wheelbaseFt,
  },
  /** 小型拉力房車：短車身、高尾翼（車高含尾翼）。 */
  rally: { lengthFt: 14.5, widthFt: 5.9, heightFt: 4.8, wheelbaseFt: 8.4 },
  /** 寬體性能房車：輪拱外擴到幾乎與後視鏡同寬，車身低。 */
  widebody: { lengthFt: 15, widthFt: 6, heightFt: 4.55, wheelbaseFt: 9 },
  /** 1960 年代的斜背肌肉車：長車頭、矮車頂。 */
  fastback: { lengthFt: 15, widthFt: 5.9, heightFt: 4.25, wheelbaseFt: 9 },
  /** 兩座敞篷小跑車：最短、最矮。 */
  roadster: { lengthFt: 13, widthFt: 5.7, heightFt: 3.85, wheelbaseFt: 7.6 },
  /** 全尺寸休旅車：比轎車長、寬、高；不進隨機配車，只由關卡指定（`obstacles[].model`）。 */
  suv: { lengthFt: 17, widthFt: 6.8, heightFt: 6.2, wheelbaseFt: 9.8 },
  /** 多功能休旅車（MPV，有滑門）：比轎車長、寬、高，比全尺寸休旅車小一點；同樣只由關卡指定。 */
  minivan: { lengthFt: 16.5, widthFt: 6.5, heightFt: 5.7, wheelbaseFt: 9.9 },
  /** 現代的家用中型房車：與轎車同樣的長寬，軸距長、車頂一路弧到短而高的車尾。 */
  midsize: { lengthFt: 15, widthFt: 6, heightFt: 4.75, wheelbaseFt: 9.2 },
  /** 雙排座短斗皮卡（車寬含拖車用的大後視鏡）；同樣只由關卡指定。 */
  pickup: { lengthFt: 18, widthFt: 6.9, heightFt: 6.3, wheelbaseFt: 11.6 },
  /** 小型跨界休旅車（賣場停車場最常見的那一種）：長寬與轎車相同、比較高（車高到車頂中線與天線；行李架在車頂兩側，比中線低）。 */
  crossover: { lengthFt: 15, widthFt: 6, heightFt: 5.4, wheelbaseFt: 8.8 },
  /** 五門小掀背：比轎車短、窄，高一點。 */
  hatchback: { lengthFt: 13.8, widthFt: 5.8, heightFt: 4.85, wheelbaseFt: 8.5 },
  /** 造景公司的貨車：平頭的駕駛室、木欄圍起來的車斗，載著樹苗與工具（車高含樹苗）。 */
  landscaper: { lengthFt: 20, widthFt: 7, heightFt: 9.6, wheelbaseFt: 11.5, axleShiftFt: -0.75 },
  /** 同一種底盤的平台貨車：送土來的，車斗上還有幾棧板。 */
  flatbed: { lengthFt: 20, widthFt: 7, heightFt: 7.6, wheelbaseFt: 11.5, axleShiftFt: -0.75 },
  /** 高頂廂型車改裝的露營車。 */
  camper: { lengthFt: 20, widthFt: 7, heightFt: 9.5, wheelbaseFt: 12, axleShiftFt: -0.7 },
  /** 快遞的高頂廂型車：與露營車同一種車身。 */
  van: { lengthFt: 20, widthFt: 7, heightFt: 9, wheelbaseFt: 12, axleShiftFt: -0.7 },
  /** 衝浪客的老休旅車：車頂的長板往車尾多伸出將近 3 ft。 */
  surfer: { lengthFt: 19, widthFt: 6.6, heightFt: 7, wheelbaseFt: 9.6, axleShiftFt: -1.8 },
  // 日本當地的車（第 5 世界，docs/web-japan-plan.md §3）：真車的長、高、軸距；寬是車身再加兩邊的後視鏡。
  /** 高頂的輕型車（kei）：3.395 × 1.475 × 1.79 m。 */
  keiwagon: { lengthFt: 11.14, widthFt: 5.45, heightFt: 5.87, wheelbaseFt: 8.27 },
  /** 輕型卡車：駕駛室坐在前輪上面，後面是三面放得下來的貨斗。 */
  keitruck: { lengthFt: 11.14, widthFt: 5.5, heightFt: 5.84, wheelbaseFt: 6.25, axleShiftFt: 0.33 },
  /** 計程車：高車身、滑門；車高含車頂燈，車頂本身 1.75 m。 */
  jptaxi: { lengthFt: 14.44, widthFt: 5.95, heightFt: 6.15, wheelbaseFt: 9.02 },
  /** 家用的大廂型車：4.695 × 1.73 × 1.89 m。 */
  boxvan: { lengthFt: 15.4, widthFt: 6.15, heightFt: 6.2, wheelbaseFt: 9.35 },
  /** 送貨的兩噸箱型貨車。 */
  boxtruck: { lengthFt: 20.01, widthFt: 7.1, heightFt: 9.74, wheelbaseFt: 11.15, axleShiftFt: -0.75 },
  /** 昭和的老泡泡車：後置引擎，圓的。 */
  bubble: { lengthFt: 9.83, widthFt: 4.5, heightFt: 4.46, wheelbaseFt: 5.91 },
  /** 昭和的三輪貨車：前面只有一輪，在鼻子正下方；後懸比前懸長。 */
  trike: { lengthFt: 9.74, widthFt: 4.6, heightFt: 4.774, wheelbaseFt: 6.4, axleShiftFt: -0.607 },
  show_liftback: shownDims('liftback'),
  show_softtop: shownDims('softtop'),
  show_gtcoupe: shownDims('gtcoupe'),
  show_hothatch: shownDims('hothatch'),
  show_turbosedan: shownDims('turbosedan'),
  show_boxersedan: shownDims('boxersedan'),
  show_keiroadster: shownDims('keiroadster'),
};

/** 一款車的外框與軸距（公尺）。 */
export interface CarModelDimsM {
  readonly lengthM: number;
  readonly widthM: number;
  readonly heightM: number;
  readonly wheelbaseM: number;
  /** 前軸、後軸的 z。 */
  readonly axlesZM: readonly [number, number];
}

export function carModelDimsM(model: CarModelId): CarModelDimsM {
  const { lengthFt, widthFt, heightFt, wheelbaseFt, axleShiftFt = 0 } = CAR_MODEL_DIMS_FT[model];
  return {
    lengthM: ftToM(lengthFt),
    widthM: ftToM(widthFt),
    heightM: ftToM(heightFt),
    wheelbaseM: ftToM(wheelbaseFt),
    axlesZM: [ftToM(axleShiftFt - wheelbaseFt / 2), ftToM(axleShiftFt + wheelbaseFt / 2)],
  };
}

/** 字串 → 32 位元種子（FNV-1a）：演算法本身的常數，不是可調數值。 */
function seedOf(key: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < key.length; index += 1) {
    hash = Math.imul(hash ^ key.charCodeAt(index), 0x01000193);
  }
  return hash >>> 0;
}

function shuffled(rng: Rng, models: readonly CarModelId[]): CarModelId[] {
  const order = [...models];
  for (let index = order.length - 1; index > 0; index -= 1) {
    const other = Math.floor(rng() * (index + 1));
    const moved = order[index] ?? 'sedan';
    order[index] = order[other] ?? 'sedan';
    order[other] = moved;
  }
  return order;
}

/**
 * 一批停放車輛各是哪一款：同一個 key 永遠得到同一串，而且前面幾台不因為 count 變大而改變。
 * 每五台是四款日常車各一台、加一台跑車（四款輪流），一輪一輪洗牌；相鄰兩台不同款。
 * @param key 這一批車的名字（關卡 id 之類）；不同的 key 洗出不同的順序
 */
export function carModelMix(key: string, count: number): CarModelId[] {
  const rng = createRng(seedOf(key));
  const sports = shuffled(rng, SPORTS_CAR_MODEL_IDS);
  const mix: CarModelId[] = [];
  for (let turn = 0; mix.length < count; turn += 1) {
    const round = shuffled(rng, [...EVERYDAY_CAR_MODEL_IDS, sports[turn % sports.length] ?? 'rally']);
    // 這一輪的第一台與上一輪的最後一台同款：把它挪到這一輪的最後。
    if (round[0] === mix[mix.length - 1]) {
      round.push(round.shift() ?? 'sedan');
    }
    mix.push(...round);
  }
  return mix.slice(0, count);
}
