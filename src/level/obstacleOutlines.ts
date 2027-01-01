// 會擋車的東西從上面看的真實外形：車身碰得到的那一段高度（路面以上 0.5–4 ft），量模型得來（tests/realHits*.test.ts 比對）。
// 座標是東西自己的 [往右, 往前]，英尺；不凸的拆成幾塊。不 import three。
import { circle, mirrored, rect, scaled, type Outline } from '../core/outline';
import { degToRad } from '../core/units';
import type { SiteBuildingId } from '../props/siteBuildings';
import type { FurnitureKind } from '../props/streetFurniture';
import { CAR_MODEL_OUTLINES_FT } from '../vehicle/carModels';
import type { LevelObstacleFt } from './levelSchema';
import { defaultObstacleSizeFt, type ObstacleType } from './obstacleTypes';

/** 預設大小的樣子；沒列的類型，外框就是外形。 */
const OUTLINES_FT: Readonly<Partial<Record<ObstacleType, readonly Outline[]>>> = {
  cone: [circle(0.4)],
  bollard: [circle(0.38)],
  // 兩側的欄杆與盡頭那一道，車尾那一頭是開的；裡面兩排推車。
  cart_corral: [
    rect(-3, -8, -2.86, 8),
    rect(2.86, -8, 3, 8),
    rect(-3, 7.8, 3, 8),
    rect(-2.3, 1.62, -0.3, 7.14),
    rect(0.3, 2.62, 2.3, 6.94),
  ],
  trash_bin: [mirrored([[1, 1.26], [1.16, 1.16], [1.26, 0.8], [1.26, -0.8], [1.16, -1.16], [1, -1.26]])],
  dumpster: [mirrored([[2.89, 1.74], [3, 1.34], [3, -1.32], [2.86, -1.58]])],
  // 橫板與兩端的腳。
  barrier: [rect(-3.03, -0.1, 3.03, 0.1), rect(-2.73, -0.68, -2.47, 0.68), rect(2.47, -0.68, 2.73, 0.68)],
  // 車身，與撐開的棚子底下：檯面與兩根撐桿。
  food_truck: [
    [[-4.74, 10.98], [2.32, 10.98], [2.54, 5.52], [2.56, -9.34], [2.42, -10.78], [-4.84, -10.78], [-4.98, -9.34], [-4.96, 5.52]],
    rect(3.06, 6.1, 4.96, 6.28),
    rect(4.88, 3.44, 5, 3.56),
    rect(4.88, -6.54, 5, -6.42),
  ],
  delivery_van: [mirrored([[0, 10], [3.3, 9.96], [3.4, -10]])],
  ambulance: [mirrored([[3.16, 10], [3.3, 4.6], [3.41, -5.31], [3.3, -9.6], [3.24, -10]])],
  pineapple_standee: [circle(1.44), circle(0.3, -1.7, 0.27)],
  // 桌子與四張椅子。
  umbrella_table: [
    circle(1.5),
    [[-1.5, 2.4], [-0.45, 1.45], [-1.4, 0.6], [-2.35, 1.55]],
    [[1.85, 2.5], [2.5, 1.55], [1.35, 0.7], [0.62, 1.72]],
    [[1.35, -0.65], [2.3, -1.55], [1.5, -2.45], [0.42, -1.5]],
    [[-1.7, -0.75], [-0.6, -1.35], [-1.3, -2.6], [-2.35, -2.05]],
  ],
  railing: [rect(-4, -0.13, 4, 0.13)],
};

/** 關卡 JSON 裡一個障礙物的外形；`size` 拉長或縮短的跟著變。 */
export function outlinesOf({ type, model, widthFt, lengthFt }: LevelObstacleFt): readonly Outline[] {
  if (model !== undefined) {
    return CAR_MODEL_OUTLINES_FT[model];
  }
  const size = defaultObstacleSizeFt(type);
  const outlines = OUTLINES_FT[type];
  return size === null || outlines === undefined
    ? [rect(-widthFt / 2, -lengthFt / 2, widthFt / 2, lengthFt / 2)]
    : outlines.map((outline) => scaled(outline, widthFt / size.widthFt, lengthFt / size.lengthFt));
}

/** 日本的車輪擋（props/japanStreet.ts）：一塊長 60 公分、寬 15 公分、高 12 公分。 */
export const WHEEL_STOP_FT = { length: 1.97, depth: 0.49, height: 0.39 };
/** 輪胎的外形是照路緣的高度量的，車輪擋矮一點，真的碰到的時候輪胎再往前 0.08 ft：兩面各往裡縮。 */
export const WHEEL_STOP_OUTLINE_FT = rect(
  -WHEEL_STOP_FT.length / 2,
  0.08 - WHEEL_STOP_FT.depth / 2,
  WHEEL_STOP_FT.length / 2,
  WHEEL_STOP_FT.depth / 2 - 0.08,
);

/** 街上的設備；站在人行道上的從路緣的高度再往上一點量起（底座與矮邊，保險桿懸得過去）。 */
export const FURNITURE_OUTLINES_FT: Readonly<Record<FurnitureKind, readonly Outline[]>> = {
  meter: [circle(0.16)],
  hydrant: [mirrored([[0, 0.7], [0.26, 0.62], [0.68, 0.11], [0.68, -0.15], [0.15, -0.48]])],
  mailbox: [rect(-0.89, -0.87, 0.89, 0.93)],
  bench: [rect(-2.96, -0.94, 2.96, 0.96)],
  litterBin: [circle(1)],
  newsBoxes: [
    [[-2.36, 0.66], [-1.94, 0.81], [-0.85, 0.6], [-0.93, -0.68], [-2.44, -0.59]],
    [[-0.72, 0.6], [1.8, 0.73], [2.31, 0.62], [2.43, -0.55], [1.07, -0.68], [-0.72, -0.56]],
  ],
  bikeRack: [[[-0.94, 0.9], [2.9, 0.18], [2.9, -0.03], [1.3, -0.54], [-0.42, -0.85], [-1.98, -0.92], [-2.85, -0.27]]],
  signal: [circle(0.5)],
  signalPost: [circle(0.4)],
  // 桿子與沿著它下來的管子。
  utilityPole: [circle(0.55), rect(0.4, 0.1, 0.72, 0.4)],
  // 蓋著坑的鐵板與土堆、夯實機、水桶、放在路邊的東西。
  roadWork: [
    [[-3.51, 9.26], [-1.78, 9.44], [3.19, 9.44], [3.8, 9.36], [3.91, 6.96], [3.76, 5.02], [0.82, 4.92], [-3.56, 4.92], [-3.62, 5.46], [-3.62, 8.66]],
    [[-3.08, -2.34], [-1.46, -2.57], [-1.17, -2.65], [-1.13, -2.9], [-1.2, -3.42], [-1.3, -3.66], [-1.78, -3.66], [-3.53, -3.41], [-3.4, -2.34]],
    circle(0.52, 2.76, 3.01),
    rect(-3.92, 0.34, -3.34, 1.62),
    [[0.37, 3.43], [1.09, 3.25], [1, 2.9], [0.5, 2.9], [0.25, 3.31]],
  ],
  roadWorkSign: [[[-2, 0.13], [-0.82, 0.72], [0.8, 0.76], [2, 0.13], [0.9, -0.7], [-0.84, -0.78]]],
  // 板子與兩端的沙包。
  fullSign: [rect(-4.5, 0.07, 4.5, 0.28), rect(-3.8, -0.25, -2.78, 0.1), rect(2.98, -0.22, 3.95, 0.1)],
  // 葉子與枝條的那一頭，和折斷的樹幹。
  fallenBranch: [
    [[-6.55, 1.45], [-5.8, 2.18], [-3.5, 1.98], [-3, 1.75], [-3, -2.15], [-5.8, -2.05], [-6.5, -1.6], [-7, -1], [-7.1, 0.5]],
    [[-3, 1.85], [-0.8, 2.08], [0.87, 1.95], [0.93, -0.58], [0.79, -0.87], [0.1, -1.6], [-1.08, -2.1], [-3, -2.15]],
    [[0.96, 0.72], [1.94, 0.89], [3.99, 0.35], [4, -0.31], [3.55, -0.6], [0.94, -0.49]],
    [[4.04, 0.34], [4.87, 0.88], [6.59, 0.54], [7.18, -0.25], [4.05, -0.32]],
  ],
};

/** 建築的本地座標（siteBuildings.ts：往東、往南，英尺）裡的一塊：中心、大小、順時針轉幾度。 */
function block(x: number, south: number, width: number, length: number, headingDeg = 0): Outline {
  const [cos, sin] = [Math.cos(degToRad(headingDeg)), Math.sin(degToRad(headingDeg))];
  return rect(-width / 2, -length / 2, width / 2, length / 2).map(([right, ahead]) => [x + right * cos + ahead * sin, ahead * cos - right * sin - south] as const);
}

const post = (x: number, south: number, diameter: number): Outline => circle(diameter / 2, x, -south);

interface BuildingOutlines {
  /** 島上的柱子、花台、機器：一棟算一個東西，同時擦到兩根柱子也只計一次。 */
  readonly solid: readonly Outline[];
  /** 建築自己鋪的路緣與輪擋：只有輪胎碰得到。 */
  readonly low?: readonly Outline[];
  /** 停車塔鐵板兩側的擋邊：跟車輪擋一樣，輪胎頂到就停住，不算碰撞。 */
  readonly stops?: readonly Outline[];
}

/** 5-1 灌木裡的七面旗子站在哪裡：從對面看過來，要讓開空的那一格、店門與玻璃上的商品牌。 */
export const HINODE_FLAGS = { x: [-14.5, -9.3, -4.5, 5.85, 17.1, 25.5, 33.5], z: 42.4 } as const;

/** 站在車道旁邊、車碰得到的東西。沒列的建築，車只碰得到外牆與柱子，那些寫在關卡 JSON（wall、garage_column）。 */
export const BUILDING_OUTLINES_FT: Readonly<Partial<Record<SiteBuildingId, BuildingOutlines>>> = {
  // 兩座一頭是半圓的花台、防撞柱、菜單燈箱與對講機；店那一側的花圃裡也有一座燈箱（與它的水泥墩）、一支對講機。
  orderIsland: {
    solid: [
      block(0, -22.45, 3, 9.7), post(0, -27.3, 3), block(0, 21.25, 3, 12.1), post(0, 27.3, 3),
      post(-1.15, -13.4, 0.62), post(1.15, -13.4, 0.62), post(-1.15, 1.6, 0.62),
      block(-0.05, -9.03, 0.54, 5.7, 28), block(-0.31, -1.59, 0.72, 1.48, 12),
      block(-15.45, -9.03, 0.54, 5.7, 28), block(-14.65, -10.6, 1.35, 1.35), block(-14.71, -0.59, 0.72, 1.48, 12),
    ],
  },
  // 取票機、柵欄機與票亭，和兩側的門面。
  cityGarage: {
    solid: [
      post(0.55, 3.35, 0.6), block(-0.62, 2.6, 1.41, 1.12), block(0.62, 0.95, 0.84, 1.1, 41.3), block(0, -4, 2.8, 5.28),
      block(15.2, -3.3, 6.4, 6.6), block(-18.7, -3.3, 13.4, 6.6),
    ],
    low: [rect(-1.5, -4.05, 1.5, 6.9)],
  },
  // 大門兩邊的石柱。
  nurseryYard: { solid: [block(58, 9, 2.4, 2.4), block(58, 29, 2.4, 2.4)] },
  // 變壓器、牆邊的管子、鐵門的門柱。
  clubSide: {
    solid: [block(33.4, -10.7, 8.4, 6.1), post(-1.39, 40.99, 0.3), post(-1.36, -15.06, 0.24), post(-1.15, -43.5, 0.26), block(0.35, -45, 0.7, 0.6), block(39.85, -45, 0.7, 0.6)],
  },
  // 三面花箱與角上的柱子；木平台的邊與前後兩塊擋車塊。
  diningParklet: {
    solid: [block(-0.03, -2.25, 31.05, 1.14), block(-15.21, 0.39, 1.15, 4.32), block(15.22, 0.39, 1.19, 4.32), post(-15.785, -2.74, 0.21), post(15.745, -2.74, 0.21)],
    low: [block(0, 0, 31.9, 5.9), block(-19.75, 0.36, 0.5, 3), block(19.75, 0.36, 0.5, 3)],
  },
  // 票亭、雨棚的四根柱子、繳費機與取票機、兩座柵欄機、防撞柱、價目牌。
  airportBooth: {
    solid: [
      block(3.77, -0.06, 8.74, 3.55), block(-1.1, -1.38, 0.54, 0.54), block(-1.1, 1.38, 0.54, 0.54), block(9.1, 1.38, 0.54, 0.54), block(9.41, -1.38, 1.15, 0.54),
      block(14.6, -0.86, 1.44, 1.18), block(19.7, 0.97, 1.44, 1.38), block(11.24, -1.3, 0.96, 0.62), block(16.55, 0.5, 1.04, 1.04),
      block(-3.37, 0, 1.4, 1.12), block(26.85, 0, 1.4, 1.12), block(30.32, 0, 0.18, 1), block(-10.09, 16.6, 0.62, 5.2),
      post(-4.55, 0.03, 0.62), post(31.57, -0.78, 0.62), post(31.53, 0.74, 0.61), post(17.2, -1.4, 0.58), post(22.38, 1.4, 0.59),
      post(24.4, 0.6, 0.76), post(25.1, -0.7, 0.76), post(12.3, 0, 0.31),
    ],
  },
  // 圓角的保險桿、引擎蓋、車廂。
  shuttleBus: {
    solid: [
      [[-12.45, 2.4], [-12.2, 3.05], [-11.7, 3.5], [-11.1, 3.65], [-11.1, -3.65], [-11.7, -3.5], [-12.2, -3.05], [-12.45, -2.4]],
      rect(-11.1, -3.4, -5.3, 3.4),
      rect(-5.3, -3.9, 12.5, 3.9),
    ],
  },
  // 進出兩條車道中間的島：票亭、機器與防撞柱。
  publicGarage: {
    solid: [
      block(0.12, 74.21, 3.53, 9.69), post(-1.35, 80.4, 0.57), post(1.35, 80.4, 0.57), post(-1.35, 68.4, 0.57), post(1.35, 68.4, 0.57), block(0, 82.92, 1, 0.19),
      block(1.5, 61.8, 0.77, 1.56), block(-1.5, 50.6, 0.77, 1.56), block(1.5, 55.84, 0.74, 1.54), block(-1.5, 53.66, 0.77, 1.54),
    ],
    low: [mirrored([[1.65, -48], [2, -48.35], [2, -83.65], [1.65, -84]])],
  },
  // 店的外牆（兩側包著落水管、電箱與鐵門）與四周的冷氣主機；店前走道上、每一格車頭前面的ㄇ字形防撞柱，和靠牆的菸灰缸、傘架、四個垃圾桶、塑膠箱，立牌與腳踏車。
  hinodeMart: {
    solid: [
      block(0, -19, 59.3, 38), block(-30.1, -30.4, 1.6, 7.2), block(30.1, -28.2, 1.6, 3.4), block(-6.5, -38.7, 7.3, 1.6), block(19.5, -38.7, 7.3, 1.6),
      ...[-26.25, -18.05, -9.85, -1.65, 18.05, 26.25].map((x) => block(x, 6.3, 2.95, 0.25)),
      post(-28.4, 0.75, 0.88), block(2.35, -0.2, 2.4, 0.9), block(18.4, 0.55, 8.3, 1.95), block(26.75, 0.9, 4.4, 1.2),
      block(2.5, 3.05, 1.9, 1.3, -8), block(-24.1, 2.3, 5.6, 0.4, 8),
    ],
  },
  // 高招牌的柱子、七面旗子的桿子與水桶座；對面的護欄、電線桿與站牌（底下是水泥座）；路標的柱子。
  hinodeRoadside: {
    solid: [
      post(-47, 42.5, 1.3), ...HINODE_FLAGS.x.map((x) => post(x, HINODE_FLAGS.z, 0.12)),
      block(-76.25, 79.6, 119.5, 0.3), block(60, 79.6, 112, 0.3), post(-40, 81.6, 1.2), post(58, 81.6, 1.2), post(-6, 80.4, 0.25), post(84, 49, 0.75),
    ],
    low: [...HINODE_FLAGS.x.map((x) => post(x, HINODE_FLAGS.z, 1.2)), post(-6, 80.4, 1.24)],
  },
  // 樹幹（河邊的那一排）。
  cherryTrees: { solid: [0, 1, 2, 3, 4, 5, 6, 7].map((tree) => post(10.8, -83.5 + 25.5 * tree, 1.7)) },
  // 限時停車的標誌、票亭、單行道標誌、掛燈籠的柱子。
  riverStreet: {
    solid: [
      post(-15.3, 57.4, 0.2), post(-15.3, -13, 0.2), post(-15.3, -73.8, 0.2), block(-15.75, 18, 1.5, 1.6), post(8.9, 38, 0.25),
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((lantern) => post(8.9, -98 + 26 * lantern, 0.4)),
    ],
  },
  // 拱門的兩根柱子、電線桿（包著黃黑的護套）、郵筒、菜攤、木箱、防火水桶的架子與花盆。
  showaStreetside: {
    solid: [
      post(-62, -9.78, 0.72), post(-62, 9.78, 0.72), post(-4.89, -9.1, 1.18), post(94, -9.1, 1.18), post(24.6, 9.35, 1.46),
      block(58, -9.6, 19.5, 1.2), block(-21.95, -9.6, 2.5, 1.1), block(-47.3, -9.72, 1.8, 0.86),
      ...[-42, -38.4, -34.8, -31.2].map((x) => post(x, -9.58, 1.2)), post(-31, 9.55, 1.25), post(58, 9.55, 1.25),
    ],
  },
  // 照相館門口的一級台階。
  showaNorth: { solid: [], low: [block(88.1, -1.36, 4.6, 2.5)] },
  // 味噌店前排的五個大桶；鐘錶店退進去的門口有一級台階。
  showaSouth: {
    solid: [0, 1, 2, 3, 4].map((tub) => post(-69.35 + 2.82 * tub, -1.72 - 0.12 * (tub % 2), 2.48)),
    low: [block(-41.75, -1, 5.5, 1.8)],
  },
  // 藥妝店推到人行道上的貨架（停車場入口旁邊的兩台）。
  neonWest: { solid: [block(-35.45, 1.6, 5.3, 2.2)] },
  // 停車場的燈桿、繳費機、兩台販賣機、回收桶、繳費機前面的護欄（兩根）、反光鏡的桿子；四塊升起來的鎖板。
  coinLot: {
    solid: [
      post(-18.4, -10.6, 0.5), block(-17.36, 25.95, 1.72, 2.32), block(-16.7, 29.63, 2.4, 4.56), block(-17.68, 23.1, 1.16, 1.24),
      block(-17, 24.4, 2.44, 0.24), post(13.4, 31.78, 0.25),
    ],
    low: [-22.9, -14.7, -6.5, 9.9].map((z) => block(-7.9, z, 2.6, 2.7)),
  },
  // 兩側的護欄與路燈。
  neonStreetside: {
    solid: [
      block(28.7, -31.5, 0.25, 85), block(28.7, 72, 0.25, 72), block(77.2, 17, 0.25, 182),
      ...[-40, 5, 80].map((z) => post(27.6, z, 0.65)), ...[-40, 20, 80].map((z) => post(78.3, z, 0.65)),
    ],
  },
  // 旅館門廊的四根柱子與底下的石階；外牆寫在關卡裡。
  onsenInn: {
    solid: [-7.71, 7.71].flatMap((x) => [block(x, 0.38, 0.85, 0.75), block(x, 5.74, 0.85, 0.85)]),
    low: [block(0.0, 3.12, 17.72, 6.23)],
  },
  // 小神社：石欄杆、鳥居的兩根柱子、門口中間擋車的石柱，與高一階的地。
  towerWest: {
    solid: [block(-88.58, -0.62, 9.51, 0.59), block(-69.23, -0.62, 9.51, 0.59), post(-83.04, -2.46, 0.85), post(-74.77, -2.46, 0.85), post(-78.9, -1.148, 0.7874)],
    low: [block(-78.9, -14.76, 29.53, 29.53)],
  },
  // 門旁邊的操作盤、空地角上的紅綠燈柱子；鐵板兩側的擋邊。
  parkingTower: {
    solid: [block(6.97, 13.44, 2.46, 1.15), post(-11.98, 25.66, 0.98)],
    stops: [...[-3.5, 3.5].map((x) => block(x, -0.49, 0.31, 16.08)), block(0, -8.65, 7.09, 0.25)],
  },
};
