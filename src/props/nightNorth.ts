// 2-2 晚上的市區，北側（正面朝南）：公寓、小戲院、撞球間、樂器行、宵夜、旅館。
import type { Group } from 'three';
import type { LightPanel } from '../render/lightBake';
import { glowing } from './interiorKit';
import { block } from './partShapes';
import { assembleBuilding, createParts, type BuildingBlock, type BuildingOptions } from './storefrontKit';

/** 由西往東：左、右、屋頂多高、牆的顏色、櫥窗的燈。 */
const SHOPS = [
  [-125, -72, 30, 0xa39d90, 0xffd09a],
  [-72, -34, 24, 0xa89a80, 0xffdca8],
  [-34, 2, 20, 0x7d4a3b, 0xffc07a],
  [2, 36, 28, 0xc4b994, 0xffdfb8],
  [36, 66, 18, 0x6e5238, 0xffc98a],
  [66, 97, 26, 0x80493a, 0xffd6a0],
] as const;

/** 擋光的盒子：與畫出來的一樣大。 */
export const NIGHT_NORTH_SOLIDS: readonly BuildingBlock[] = SHOPS.map(([x0, x1, top]) => ({ x0, x1, front: 0, back: -49, top }));
/** 櫥窗透出來的光。 */
export const NIGHT_NORTH_LIGHTS: readonly LightPanel[] = SHOPS.map(([x0, x1, , , color]) => ({ at: [(x0 + x1) / 2, 5.5, 0.3], facing: 180, size: [x1 - x0 - 8, 7], color, strength: 2.4 }));

export function createNightNorth(options: BuildingOptions): Group {
  const parts = createParts();
  for (const [x0, x1, top, color] of SHOPS) {
    parts.stucco.push(block(x0, x1, 0, top, -49, 0, color), block(x0 + 3, x1 - 3, 10, 10.6, 0, 3, color));
    parts.inside.push(glowing(block(x0 + 4, x1 - 4, 2, 9, 0, 0.1, 0xffffff), options.lampsLit ? [0.9, 0.66, 0.4] : [0.2, 0.18, 0.15]));
  }
  return assembleBuilding('nightNorth', parts, { ...options, blocks: NIGHT_NORTH_SOLIDS });
}
