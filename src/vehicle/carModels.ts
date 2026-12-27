// 車款表：每一款車的外框尺寸（英尺）。不 import three、不碰 DOM——關卡的碰撞盒與程序化模型都讀這一份，
// 所以「看到的車有多大」與「會撞到的範圍」是同一組數字。
// 外框 = 整台車最外緣（含車外後視鏡、保險桿、尾翼、輪胎）；模型必須剛好填滿長與寬。
// 隨機配車的車款（carModelMix）長寬都不超過轎車（15 × 6 ft）：照轎車大小排好的車位與路線，換成哪一款都開得過。
import { createRng, type Rng } from '../core/rng';
import { ftToM } from '../core/units';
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
  /** 雙排座短斗皮卡：全部車款裡最長、最寬、最高（車寬含拖車用的大後視鏡）；同樣只由關卡指定。 */
  pickup: { lengthFt: 18, widthFt: 6.9, heightFt: 6.3, wheelbaseFt: 11.6 },
  /** 小型跨界休旅車（賣場停車場最常見的那一種）：長寬與轎車相同、比較高（車高含車頂行李架）。 */
  crossover: { lengthFt: 15, widthFt: 6, heightFt: 5.5, wheelbaseFt: 8.8 },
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
