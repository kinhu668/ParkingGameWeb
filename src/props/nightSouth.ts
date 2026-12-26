// 2-2 晚上的市區，南側（擺在基地上時轉 180°，正面朝北）：轉角的酒吧、唱片行、拉麵店、自助洗衣，隔著停車場是二手書店。
import type { Group } from 'three';
import type { LightPanel } from '../render/lightBake';
import { glowing } from './interiorKit';
import { block } from './partShapes';
import { assembleBuilding, createParts, type BuildingBlock, type BuildingOptions } from './storefrontKit';

/** 站在街上看，由左往右（由東往西）：左、右、屋頂多高、牆的顏色、櫥窗的燈。 */
const SHOPS = [
  [-97, -58, 22, 0x9a9384, 0xffb46a],
  [-58, -26, 26, 0x7d4a3b, 0xffd9b0],
  [-26, 4, 18, 0x6e5238, 0xffb060],
  [4, 30, 20, 0xc9bf9f, 0xeaf4ff],
  [84, 125, 24, 0x7a4637, 0xffcf96],
] as const;

/** 擋光的盒子：與畫出來的一樣大。 */
export const NIGHT_SOUTH_SOLIDS: readonly BuildingBlock[] = SHOPS.map(([x0, x1, top]) => ({ x0, x1, front: 0, back: -49, top }));
/** 櫥窗透出來的光。 */
export const NIGHT_SOUTH_LIGHTS: readonly LightPanel[] = SHOPS.map(([x0, x1, , , color]) => ({ at: [(x0 + x1) / 2, 5.5, 0.3], facing: 180, size: [x1 - x0 - 8, 7], color, strength: 2.4 }));

export function createNightSouth(options: BuildingOptions): Group {
  const parts = createParts();
  for (const [x0, x1, top, color] of SHOPS) {
    parts.stucco.push(block(x0, x1, 0, top, -49, 0, color), block(x0 + 3, x1 - 3, 10, 10.6, 0, 3, color));
    parts.inside.push(glowing(block(x0 + 4, x1 - 4, 2, 9, 0, 0.1, 0xffffff), options.lampsLit ? [0.9, 0.66, 0.4] : [0.2, 0.18, 0.15]));
  }
  return assembleBuilding('nightSouth', parts, { ...options, blocks: NIGHT_SOUTH_SOLIDS });
}
