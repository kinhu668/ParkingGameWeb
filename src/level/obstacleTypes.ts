// 關卡障礙物的類型表：每種類型的預設碰撞盒（英尺）。不 import three、不碰 DOM。
// 碰撞盒一律是 2D 矩形：寬 = 垂直於 heading 的橫向、長 = 沿 heading 的縱向；圓形物件用正方形近似。

/** 碰撞盒的大小（英尺）。 */
export interface ObstacleSizeFt {
  /** 橫向（垂直於 heading）的寬度。 */
  readonly widthFt: number;
  /** 縱向（沿 heading）的長度。 */
  readonly lengthFt: number;
}

/**
 * 每種類型的預設碰撞盒；關卡可以用 `size` 覆蓋。
 * null = 沒有預設值，關卡必須自己給 `size`（牆的長短每一面都不同）。
 */
export const OBSTACLE_DEFAULT_SIZE_FT = {
  parked_car: { widthFt: 6, lengthFt: 15 },
  cone: { widthFt: 1.2, lengthFt: 1.2 },
  shopping_cart: { widthFt: 2, lengthFt: 3.2 },
  cart_corral: { widthFt: 6, lengthFt: 16 },
  trash_bin: { widthFt: 2.5, lengthFt: 2.5 },
  dumpster: { widthFt: 6, lengthFt: 3.5 },
  mailbox: { widthFt: 1.8, lengthFt: 1.8 },
  pallet: { widthFt: 3.4, lengthFt: 4 },
  pallet_stack: { widthFt: 3.4, lengthFt: 4 },
  bollard: { widthFt: 0.8, lengthFt: 0.8 },
  barrier: { widthFt: 6, lengthFt: 1.5 },
  planter: { widthFt: 4, lengthFt: 4 },
  /** 車排盡頭的安全島：路緣圍起來的花台，中間立一盞路燈（燈由環境佈局擺）。預設比一格車位略小。 */
  lamp_island: { widthFt: 8, lengthFt: 17 },
  /** 柱子：方形水泥柱。 */
  pillar: { widthFt: 2, lengthFt: 2 },
  /** 餐車：車身 7.5 ft 寬靠左（−X），右側 2.5 ft 是撐開的遮陽棚與出餐檯；長度含車頭。 */
  food_truck: { widthFt: 10, lengthFt: 22 },
  /** 郵務／快遞的廂型貨車。 */
  delivery_van: { widthFt: 7, lengthFt: 20 },
  /** 停著的廂型救護車（車頂有燈條）：碰撞盒與廂型貨車相同。 */
  ambulance: { widthFt: 7, lengthFt: 20 },
  /** 車頂綁著衝浪板的休旅車：車身 16 ft，衝浪板往車尾（+Z）多伸出 3 ft。 */
  surf_suv: { widthFt: 6.6, lengthFt: 19 },
  /** 巨型鳳梨吉祥物立牌（含底座）。 */
  pineapple_standee: { widthFt: 4, lengthFt: 4 },
  /** 傘桌：圓桌、四張椅子，上面撐一把遮陽傘。 */
  umbrella_table: { widthFt: 6, lengthFt: 6 },
  /** 路緣邊的消防栓。 */
  fire_hydrant: { widthFt: 1.4, lengthFt: 1.4 },
  /**
   * 金屬行人欄杆的一節（兩端各一根立柱）：寬 = 欄杆的長、長 = 厚度。`size` 可以把一節拉長或縮短；
   * 很長的一道欄杆用幾節頭尾相接（一節拉太長，立柱與直桿會跟著變粗）。
   */
  railing: { widthFt: 8, lengthFt: 0.5 },
  /** 室內車庫的結構柱：方形水泥柱，頂到天花板（戶外的 pillar 連柱頭約 11 ft，比車庫的天花板高）。 */
  garage_column: { widthFt: 2, lengthFt: 2 },
  /**
   * 限高桿的立柱。兩根立柱（中心相距不超過 22 ft）之間自動架一根橫樑、吊一根橫桿與限高牌；
   * 橫桿只是佈景，車從下面過（碰撞是 2D 的，只有立柱會撞到）。
   */
  clearance_post: { widthFt: 0.8, lengthFt: 0.8 },
  /** 車庫坡道兩側與上半層邊緣的矮牆：擋住高低落差。長度由關卡的 `size` 給。 */
  garage_parapet: { widthFt: 0.7, lengthFt: 10 },
  wall: null,
} as const satisfies Readonly<Record<string, ObstacleSizeFt | null>>;

/** 關卡 JSON 的 `obstacles[].type` 可用的值。 */
export type ObstacleType = keyof typeof OBSTACLE_DEFAULT_SIZE_FT;

/** 全部的類型（依上表的順序）。 */
export const OBSTACLE_TYPES = Object.keys(OBSTACLE_DEFAULT_SIZE_FT) as readonly ObstacleType[];

export function isObstacleType(value: string): value is ObstacleType {
  return (OBSTACLE_TYPES as readonly string[]).includes(value);
}

/** 這個類型的預設碰撞盒；沒有預設值（wall）回傳 null。 */
export function defaultObstacleSizeFt(type: ObstacleType): ObstacleSizeFt | null {
  return OBSTACLE_DEFAULT_SIZE_FT[type];
}
