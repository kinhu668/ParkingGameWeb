// 2-2 晚上的市區，南側（擺在基地上時轉 180°，正面朝北）：轉角的酒吧、唱片行、拉麵店、自助洗衣，隔著停車場是二手書店。
// 一間店一個檔（nightSouth*.ts），共用的在 nightSouthKit.ts。本地座標：正面是 z = 0、朝 +Z；x 往看的人的右手邊（往西）；y = 0 是人行道頂面。
import type { Group } from 'three';
import type { LightPanel } from '../render/lightBake';
import { assembleAlley, createAlleyParts } from './alleyKit';
import { BAR_LIGHTS, BAR_SOLIDS, crookedStool } from './nightSouthBar';
import { BOOK_LIGHTS, BOOK_SOLIDS, candleEndBooks } from './nightSouthBooks';
import { LAUNDRY_LIGHTS, LAUNDRY_SOLIDS, midnightSuds } from './nightSouthLaundry';
import { thinned } from './nightSouthKit';
import { littleSteamRamen, RAMEN_LIGHTS, RAMEN_SOLIDS } from './nightSouthRamen';
import { crateNineRecords, RECORD_LIGHTS, RECORD_SOLIDS } from './nightSouthRecords';
import { dimGlassAtNight, type BuildingBlock, type BuildingOptions } from './storefrontKit';

/** 站在街上看，由左往右（由東往西）：左、右、屋頂多高。 */
const SHOPS = [
  [-97, -58, 22],
  [-58, -26, 26],
  [-26, 4, 18],
  [4, 30, 20],
  [84, 125, 24],
] as const;

/** 高處挑出來的東西，鏡頭要繞開：瓦簷、唱片與高腳凳的霓虹（佔地要夠大才算擋塊，左右放寬一點）、洗衣店的雨棚與上面的字。 */
const OVERHEAD: readonly BuildingBlock[] = [
  { x0: -26, x1: 4, front: 3.4, back: 0, base: 9.8, top: 12.8 },
  { x0: -28.3, x1: -26.1, front: 4.9, back: 0, base: 14.5, top: 18.9 },
  { x0: -73.5, x1: -71.3, front: 4.8, back: 0, base: 13.5, top: 19.5 },
  { x0: 4.2, x1: 29.8, front: 3.8, back: 0, base: 10.3, top: 14.4 },
];

/** 擋光的盒子：與畫出來的牆一樣大。 */
export const NIGHT_SOUTH_SOLIDS: readonly BuildingBlock[] = [...BAR_SOLIDS, ...RAMEN_SOLIDS, ...RECORD_SOLIDS, ...LAUNDRY_SOLIDS, ...BOOK_SOLIDS];
export const NIGHT_SOUTH_LIGHTS: readonly LightPanel[] = [
  ...BAR_LIGHTS,
  ...RAMEN_LIGHTS,
  ...RECORD_LIGHTS,
  ...LAUNDRY_LIGHTS,
  ...BOOK_LIGHTS,
];

export function createNightSouth(options: BuildingOptions): Group {
  const parts = createAlleyParts();
  crookedStool(parts, options);
  littleSteamRamen(parts, options);
  crateNineRecords(parts, options);
  midnightSuds(parts, options);
  candleEndBooks(parts, options);
  if (options.detail === 'low') {
    for (const pieces of Object.values(parts)) {
      pieces.forEach(thinned);
    }
  }
  const blocks = [...SHOPS.map(([x0, x1, top]) => ({ x0, x1, front: 0, back: -49, top })), ...OVERHEAD];
  return dimGlassAtNight(assembleAlley('nightSouth', parts, { ...options, blocks }), options);
}
