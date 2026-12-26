// 2-1 大街的南側（擺在基地上時轉 180°，正面朝北）：藥局、唱片行、麵包店、花店、餐館、書店。
import type { Group } from 'three';
import { block } from './partShapes';
import { assembleBuilding, createParts, type BuildingOptions } from './storefrontKit';

/** 站在街上看，由左往右（由東往西）：左、右、屋頂多高。 */
const SHOPS = [
  [-108, -72, 20, 0x8f4e3c],
  [-72, -34, 15, 0xa9a596],
  [-34, 4, 18, 0xe3d6b4],
  [4, 38, 16, 0x8fa08a],
  [38, 72, 15, 0x9a5a44],
  [72, 108, 20, 0xd8cdb2],
] as const;

export function createMainSouth(options: BuildingOptions): Group {
  const parts = createParts();
  parts.stucco.push(...SHOPS.map(([x0, x1, top, color]) => block(x0, x1, 0, top, -46, 0, color)), block(44, 66, 9, 9.5, 0, 3, 0x55524a));
  return assembleBuilding('mainSouth', parts, { ...options, blocks: SHOPS.map(([x0, x1, top]) => ({ x0, x1, front: 0, back: -46, top })) });
}
