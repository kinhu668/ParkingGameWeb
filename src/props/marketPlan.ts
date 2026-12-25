// 樣板關 1-1 的基地平面圖（docs/web-golden-plan.md §2）：各部分的位置，純數字。單位是英尺，北是 −Z。

/** 三塊停車場走道中線的 x。 */
export const LOT_CENTERS_FT = [-69, 0, 71] as const;
/** 基地平面圖上的一點（英尺）。 */
export interface PointFt {
  readonly x: number;
  readonly z: number;
}
/** 各部分的位置（相對走道中線，或世界座標的 z）。 */
export const MARKET_FT = {
  /** 停車場的半寬（走道 24 ft ＋ 兩排 18 ft 的車格）、車道開口的半寬。 */
  lotHalf: 30,
  throatHalf: 13,
  /** 人行道在開口兩側往下斜的長度（6 ft 降 6 吋 = 1:12）。 */
  dipRun: 6,
  cornerRadius: 3,
  storeCurbZ: -53,
  storeFaceZ: -63,
  /** 車格南端的花圃邊、人行道的裡側、街道路緣的正面、溝緣的外側。 */
  bedZ: 32.5,
  walkBackZ: 55,
  streetCurbZ: 61.5,
  gutterZ: 63.5,
  /** 街道中央分隔島的兩面、對面的路緣。 */
  medianNorthZ: 83,
  medianSouthZ: 88,
  farCurbZ: 108.5,
  /** 店前坡道底的中心（相對走道中線）與半寬、兩側斜翼的寬度、坡道的長度。 */
  rampX: -19.5,
  rampHalf: 2.5,
  rampFlare: 5,
  rampRun: 6,
  /** 街道往兩頭畫多遠；路緣的伸縮縫只畫到 streetJoints（再遠看不出來）。 */
  streetHalf: 420,
  streetJoints: 130,
} as const;
