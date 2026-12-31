// 5-4 下雨的東京夜街，東側的大樓：正面朝西，自己的 x 往南。玩家隔著四線道看它，倒進車格之後正對著它。
// 共用的零件在 neonKit.ts、neonSigns.ts、neonShop.ts；一樓的店在 neonEastStores.ts、neonEastFood.ts，二樓以上在 neonEastTowers.ts。
import type { Group } from 'three';
import type { LightPanel } from '../render/lightBake';
import { createSigns } from './japanSigns';
import { beefBowl, coffeeHouse, karaokeHall, sushiBar } from './neonEastFood';
import { bookStore, cameraStore, drugStore, fashionStore } from './neonEastStores';
import { AD_TOWER, DEEP, FIN_SIGNS, MASSES, MOON, towers } from './neonEastTowers';
import { createBuild, smallTiles } from './neonKit';
import { assembleBuilding, dimGlassAtNight, resurface, type BuildingBlock, type BuildingOptions } from './storefrontKit';

/** 擋光的盒子：整排連在一起，一個就夠。 */
export const NEON_EAST_SOLIDS: readonly BuildingBlock[] = [{ x0: MASSES.fashion.x0, x1: MASSES.books.x1, front: 0, back: DEEP, top: 60 }];

/** 朝街的一片光：櫥窗、橫招牌。 */
const front = ([x0, x1]: readonly [number, number], [y0, y1]: readonly [number, number], z: number, color: number, strength: number): LightPanel => ({
  at: [(x0 + x1) / 2, (y0 + y1) / 2, z], facing: 180, size: [x1 - x0, y1 - y0], color, strength,
});
/** 立出牆外的招牌的一面，照著街的那一頭；燈光只算到 40 ft 高。 */
const fin = (facing: 90 | 270, { x, y }: { readonly x: number; readonly y: number }, width: number, color: number, strength: number): LightPanel => ({
  at: [x + (facing === 90 ? 0.8 : -0.8), (y + 39) / 2, 0.8 + width / 2], facing, size: [width, 39 - y], color, strength,
});
/** 同一座招牌四面八方的那一份：照亮自己後面的牆，再上去的牆用最上面那一層的光。 */
const halo = ({ x }: { readonly x: number }, width: number, color: number, strength: number): LightPanel => ({
  at: [x, 38.4, 1 + width], facing: 'all', size: [1, width * 0.5], color, strength,
});

const { fashion, comics, camera, sushi, karaoke, coffee, sauna } = FIN_SIGNS;
/** 燈的位置跟著畫出來的招牌與櫥窗走。並排的兩座招牌只算朝外的兩面。 */
export const NEON_EAST_LIGHTS: readonly LightPanel[] = [
  fin(90, fashion, 3.4, 0xb0d0ff, 1.2),
  fin(270, fashion, 3.4, 0xb0d0ff, 1.2),
  halo(fashion, 3.4, 0xffd8e8, 0.9),
  fin(90, comics, comics.width, 0xff8a34, 1.7),
  fin(270, comics, comics.width, 0xff8a34, 1.7),
  halo(comics, comics.width, 0xffb070, 1.2),
  fin(270, camera, 3.4, 0xffc8a0, 1.4),
  fin(90, sushi, 3.4, 0xffb090, 1.4),
  halo(camera, 3.4, 0xffd8b8, 1),
  fin(270, karaoke, karaoke.width, 0xb050ff, 1.9),
  fin(90, coffee, 3.4, 0xffd0a8, 1.3),
  halo(karaoke, karaoke.width, 0xd890ff, 1.3),
  fin(90, sauna, sauna.width, 0x4a90ff, 1.4),
  fin(270, sauna, sauna.width, 0x4a90ff, 1.4),
  halo(sauna, sauna.width, 0x90b8ff, 1),
  // 服飾：白的櫥窗一直到三樓。
  front([-90.8, -63.2], [0.5, 10.6], 0.4, 0xffeee8, 3),
  front([-91.4, -62.6], [11.4, 15.8], 1.3, 0xffb8d0, 1.2),
  front([-88.2, -63.2], [17, 36.2], 0.3, 0xffeee8, 2.2),
  // 牛丼：橘的。
  front([-60.5, -38.5], [0.5, 9], 0.4, 0xffd49a, 2.8),
  front([-61.1, -37.9], [9.7, 13.9], 1.4, 0xff8a2a, 1.6),
  // 相機：黃的招牌、紅的免稅、上面的大看板。
  front([-36, -11], [0.5, 9.4], 0.5, 0xfff0cc, 3),
  front([-36.6, -10.4], [10, 14.9], 1.6, 0xffcc30, 1.7),
  front([-36.4, -13.9], [16, 21.6], 1.3, 0xff3a4a, 1.6),
  front([-36, -14.3], [23.2, 39.4], 1, 0xffc040, 1.6),
  // 壽司：格子窗與二樓紙門的黃光。
  front([-5.3, 11.5], [0.4, 8.6], 0.4, 0xffbc74, 2.2),
  front([-6.3, 12.1], [10.4, 13.7], 0.9, 0xfff0d8, 1),
  front([-4.6, 11.4], [15, 21.8], 0.2, 0xffcc88, 0.9),
  // 卡拉OK：粉紅的門廳與招牌、滿月。
  front([17.4, 37.6], [0.5, 9.8], 0.4, 0xff70bc, 2.8),
  front([13.5, 41.5], [11, 15], 1.4, 0xff3a90, 2),
  { at: [MOON.x, MOON.y, 1.4], facing: 180, size: [10, 10], color: 0xffd070, strength: 1.5 },
  // 咖啡：暗一點的黃光。
  front([46.5, 67.5], [0.5, 9.2], 0.4, 0xffbc78, 2),
  front([43.1, 67.9], [10.7, 14.1], 1, 0xffc080, 0.8),
  front([47.6, 67.4], [17, 23], 0.2, 0xffc890, 0.9),
  // 藥妝：白的與綠的。
  front([70, 95.6], [0.5, 9.4], 0.4, 0xecfff4, 3),
  front([69.2, 98.8], [10, 14.4], 1.6, 0x50e088, 1.5),
  // 書店只有一半在燈光算得到的範圍裡。
  front([104.8, 109], [0.5, 9], 0.4, 0xfff0d8, 1.4),
];

export function createNeonEast(options: BuildingOptions): Group {
  const build = createBuild(options);
  for (const piece of [towers, fashionStore, beefBowl, cameraStore, sushiBar, karaokeHall, coffeeHouse, drugStore, bookStore]) {
    piece(build);
  }
  const { x0, x1, back, front: near, y0, y1 } = AD_TOWER;
  const blocks: readonly BuildingBlock[] = [
    ...Object.values(MASSES).map((mass) => ({ x0: mass.x0, x1: mass.x1, front: 0, back: DEEP, top: mass.top })),
    { x0, x1, front: near, back, base: y0, top: y1 },
  ];
  const group = assembleBuilding('neonEast', build.parts, { ...options, blocks });
  resurface(group, 'brick', smallTiles());
  group.add(...createSigns('neonEast', build.faces, options));
  return dimGlassAtNight(group, options);
}
