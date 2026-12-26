// 2-1 大街的北側（正面朝南）：咖啡店、郵局、五金行、理髮店、冰淇淋店、銀行。
import type { Group } from 'three';
import { block } from './partShapes';
import { assembleBuilding, createParts, type BuildingOptions } from './storefrontKit';

/** 由西往東：左、右、屋頂多高、深度。 */
const SHOPS = [
  [-108, -80, 17, 46, 0x9a5a44],
  [-80, 0, 24, 56, 0xcfc4ab],
  [0, 28, 18, 46, 0x8d8f7c],
  [28, 52, 26, 46, 0x8a4b3b],
  [52, 82, 16, 46, 0xe5d9bd],
  [82, 108, 28, 46, 0xb8b1a2],
] as const;

export function createMainNorth(options: BuildingOptions): Group {
  const parts = createParts();
  parts.stucco.push(...SHOPS.map(([x0, x1, top, deep, color]) => block(x0, x1, 0, top, -deep, 0, color)), block(-42, -30, 9, 9.5, 0, 3, 0x55524a));
  return assembleBuilding('mainNorth', parts, { ...options, blocks: SHOPS.map(([x0, x1, top, deep]) => ({ x0, x1, front: 0, back: -deep, top })) });
}
