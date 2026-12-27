/**
 * 不透明的東西由近到遠畫，被擋住的像素就不必算（數字越大越晚畫）。three 只在同一種材質裡照遠近排，
 * 大片的、遠的東西要自己往後排；沒寫的（車、店面、擺設）是 0，最先畫。
 */
export const DRAW_ORDER = {
  /** 葉子只寫深度的那一遍（foliage.ts）。 */
  leafDepth: 1,
  trees: 2,
  /** 路面上的洞口（streetFurniture.ts）：只寫深度，排在洞裡的東西之後、所有鋪面之前。 */
  openings: 2.5,
  /** 人行道、花圃、車庫的地坪這些鋪在地上的。 */
  paving: 3,
  /** 遠處的建築與樹林。 */
  backdrop: 4,
  ground: 5,
  sky: 1000,
} as const;
