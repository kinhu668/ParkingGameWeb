// 5-4 下雨的東京夜街，西側的大樓：正面朝東，自己的 x 往北。由南往北是家電、居酒屋、藥妝、〔投幣停車場〕、拉麵、遊樂場、街角，
// 停車場後面隔一塊空地還有一排大樓的背面。共用的零件在 neonKit.ts、neonSigns.ts、neonShop.ts。
import type { Group } from 'three';
import type { LightPanel } from '../render/lightBake';
import { createSigns } from './japanSigns';
import { createBuild, smallTiles } from './neonKit';
import { arcade } from './neonWestArcade';
import { izakaya, ramen } from './neonWestFood';
import { AD_LAMP, FLOODS, FLOOD_OUT, LOT_LAMPS, REAR, REAR_LAMP, STAIR, lotWalls } from './neonWestLot';
import { appliance, corner, drugstore } from './neonWestStores';
import { DEEP, FIN_SIGNS, MASSES, towers } from './neonWestTowers';
import { assembleBuilding, dimGlassAtNight, resurface, type BuildingBlock, type BuildingOptions } from './storefrontKit';

const block = (x0: number, x1: number, top: number): BuildingBlock => ({ x0, x1, front: 0, back: DEEP, top });
/** 擋光的盒子：停車場兩邊的樓各一個，與畫出來的牆一樣大；後面那一排在燈光算得到的範圍外。 */
export const NEON_WEST_SOLIDS: readonly BuildingBlock[] = [block(MASSES.appliance.x0, MASSES.drugstore.x1, 60), block(MASSES.ramen.x0, MASSES.corner.x1, 60)];

/** 朝街的一片光：櫥窗、橫招牌。 */
const front = ([x0, x1]: readonly [number, number], [y0, y1]: readonly [number, number], z: number, color: number, strength: number): LightPanel => ({
  at: [(x0 + x1) / 2, (y0 + y1) / 2, z], facing: 180, size: [x1 - x0, y1 - y0], color, strength,
});
/** 立出牆外的招牌：左右兩面照街上，四面八方的那一份照亮自己後面的牆。燈光只算到 40 ft 高，再上去的牆用最上面那一層的光。 */
const fin = ({ x, y }: { readonly x: number; readonly y: number }, width: number, colors: readonly [low: number, high: number], strength: number): LightPanel[] => [
  ...[90, 270].map((facing): LightPanel => ({
    at: [x + (facing === 90 ? 0.8 : -0.8), (y + 39) / 2, 0.8 + width / 2], facing, size: [width, 39 - y], color: colors[0], strength,
  })),
  { at: [x, 38.4, 1 + width], facing: 'all', size: [1, width * 0.5], color: colors[1], strength: strength * 0.7 },
];
/** 招牌底下往下照的一排燈。 */
const under = ([x0, x1]: readonly [number, number], y: number, [z0, z1]: readonly [number, number], color: number, strength: number): LightPanel => ({
  at: [(x0 + x1) / 2, y, (z0 + z1) / 2], facing: 'down', size: [x1 - x0, z1 - z0], color, strength,
});

/** 停車場兩面牆上的燈：wallX 是哪一面牆，x 是那面牆自己的（離街多遠）。wide 超過 2 ft 就不畫光錐：高處的燈，光錐會有三層樓那麼大。 */
const lotLamp = (wallX: number, { x, y }: { readonly x: number; readonly y: number }, strength: number, wide = 0.84): LightPanel => ({
  at: [wallX + (wallX > 0 ? -0.52 : 0.52), y - 0.1, -Math.abs(x)], facing: 'down', size: [0.7, wide], color: 0xfff0d8, strength,
});

/** 投光器：從牆上朝對面照。 */
const flood = (wallX: number, { x, y }: { readonly x: number; readonly y: number }, strength: number): LightPanel => ({
  at: [wallX + (wallX > 0 ? -FLOOD_OUT : FLOOD_OUT), y, -Math.abs(x)], facing: wallX > 0 ? 270 : 90, size: [1.4, 0.9], color: 0xeef4ff, strength,
});

/** 燈的位置跟著畫出來的招牌、櫥窗與燈具走。 */
export const NEON_WEST_LIGHTS: readonly LightPanel[] = [
  // 袖看板與直的長招牌。
  ...fin(FIN_SIGNS.drugstore, 3.4, [0xd8ecd0, 0xffe6d0], 1.6),
  ...fin(FIN_SIGNS.ramen, 3.4, [0xff8a5a, 0xffe2c8], 1.6),
  ...fin(FIN_SIGNS.appliance, 3.4, [0xffc890, 0xffc0a0], 1.4),
  ...fin(FIN_SIGNS.yakiniku, 4.6, [0xff5a2a, 0xffa080], 1.1),
  ...fin(FIN_SIGNS.karaoke, 4.2, [0xff3a90, 0xffa0cc], 2),
  // 家電：櫥窗、紅招牌、整面的黃看板。
  front([-114.6, -86.4], [0.5, 9.4], 0.5, 0xe4eeff, 3.4),
  front([-115.4, -85.6], [10, 14.8], 1.8, 0xff5a3a, 1.2),
  front([-114.6, -91], [17, 38], 1.2, 0xffb84a, 1.6),
  // 居酒屋：格子窗的黃光、兩排紅燈籠、招牌。
  front([-79, -63.8], [2.3, 8.2], 0.5, 0xffb870, 2.4),
  under([-78.6, -73], 7, [1.7, 2.8], 0xff7a48, 0.8),
  under([-68.6, -63], 7, [1.7, 2.8], 0xff7a48, 0.8),
  front([-79.4, -58.5], [10.9, 16.6], 1, 0xffb070, 1.2),
  // 藥妝：白得刺眼。
  front([-56, -33], [0.4, 9.3], 0.4, 0xf0f8ff, 4.4),
  under([-56.6, -32.4], 9.4, [0.2, 2.5], 0xf4fbff, 2.6),
  front([-56.8, -32.2], [10, 14.3], 1.9, 0x4adc80, 1.6),
  { at: [-31, 16.9, -3.3], facing: 90, size: [6, 5], color: 0x5ae08a, strength: 1 },
  // 停車場：北牆的藍招牌、兩面牆高處的投光器（目標車位靠它們）、門邊與鐵梯的燈。
  { at: [25.7, 28.5, -6.7], facing: 270, size: [5, 21], color: 0x7a9cff, strength: 1.8 },
  { at: [25.4, 38, -6.7], facing: 'all', size: [0.8, 4], color: 0xa8c0ff, strength: 0.9 },
  flood(MASSES.ramen.x0, FLOODS.ramen, 15),
  flood(MASSES.drugstore.x1, FLOODS.drugstore, 15),
  lotLamp(MASSES.ramen.x0, LOT_LAMPS.ramen, 2.8),
  lotLamp(MASSES.ramen.x0, AD_LAMP, 1.4, 2.4),
  lotLamp(MASSES.drugstore.x1, LOT_LAMPS.drugstore, 2.8),
  ...STAIR.floors.slice(0, 2).map((floor) => lotLamp(MASSES.drugstore.x1, { x: STAIR.x, y: floor + STAIR.lamp }, 1.4, 2.4)),
  { at: [REAR_LAMP.x, REAR_LAMP.y - 0.1, REAR + 0.52], facing: 180, size: [0.84, 0.7], color: 0xfff0d8, strength: 4 },
  // 拉麵：熱騰騰的黃光、燈籠、紅招牌、旁邊的電梯口。
  front([28.2, 44.4], [2, 9.2], 0.4, 0xffc484, 3),
  under([29.6, 43.6], 7.4, [1, 2], 0xff7a48, 0.9),
  front([27.4, 45], [9.9, 13.9], 1.3, 0xff5a34, 1.2),
  front([45.8, 51.4], [0.5, 9.2], 0.4, 0xf6ecd4, 1.6),
  front([31.4, 52], [14.5, 17], 1, 0xff9a40, 0.8),
  // 遊樂場：紫的、青的，上面的 GAME 與廣告幕。
  front([53.8, 64], [0.5, 10.4], 0.4, 0xc070ff, 2.6),
  front([64.4, 75.4], [0.5, 10.4], 0.4, 0x5ad0ff, 2.6),
  front([53.3, 75.9], [14.9, 22.3], 1.4, 0x4ab8ff, 2),
  front([54.4, 72.6], [24.4, 38.6], 0.9, 0xd060c0, 1.4),
  // 街角的免稅店，兩面。
  front([78.1, 90.5], [0.5, 9], 0.4, 0xfff0d8, 2.6),
  front([77.6, 92], [9.8, 13.6], 1.5, 0xff8a80, 1),
  { at: [92.5, 4.8, -7], facing: 90, size: [10.8, 8.6], color: 0xfff0d8, strength: 2.4 },
  { at: [92.5, 4.8, -19], facing: 90, size: [8, 8.6], color: 0xffd8a0, strength: 1.6 },
];

export function createNeonWest(options: BuildingOptions): Group {
  const build = createBuild(options);
  for (const piece of [towers, appliance, izakaya, drugstore, ramen, arcade, corner, lotWalls]) {
    piece(build);
  }
  const blocks: readonly BuildingBlock[] = [
    ...Object.values(MASSES).map(({ x0, x1, top }) => block(x0, x1, top)),
    // 停在車格裡的時候，鏡頭在這一排的牆前面：離地的那一段才擋。
    { x0: -60, x1: 60, base: 9.5, front: REAR, back: -100, top: 46 },
  ];
  const group = assembleBuilding('neonWest', build.parts, { ...options, blocks });
  resurface(group, 'brick', smallTiles());
  group.add(...createSigns('neonWest', build.faces, options));
  return dimGlassAtNight(group, options);
}
