// 3-1 停車場前面的街（docs/web-rollout-plan.md §10）：對面五棟、同一側的左右鄰居、旁邊的防火巷。用關卡的座標（英尺），y = 0 是人行道的頂面。
import type { Group } from 'three';
import { block, only, type BoxFace } from './partShapes';
import { assembleBuilding, createParts, type BuildingBlock, type BuildingOptions } from './storefrontKit';

const SIDES: readonly BoxFace[] = ['front', 'back', 'left', 'right'];

/** 對面：正面朝北，在 z = 146.7。 */
const FAR_FACE = 146.7;
const FAR_SIDE: readonly (BuildingBlock & { readonly wall: number })[] = [
  { x0: 66, x1: 112, back: FAR_FACE, front: 196, top: 26, wall: 0x9d6b52 },
  { x0: 24, x1: 66, back: FAR_FACE, front: 196, top: 38, wall: 0xc4b595 },
  { x0: -8, x1: 24, back: FAR_FACE, front: 196, top: 18, wall: 0xb9ad98 },
  { x0: -50, x1: -8, back: FAR_FACE, front: 196, top: 40, wall: 0x8c5644 },
  { x0: -112, x1: -50, back: FAR_FACE, front: 196, top: 54, wall: 0xb6a58a },
];
/** 停車場的左右鄰居：正面朝南，在 z = 90。東邊那棟隔著防火巷，後半段很低，早上的太陽才照得進停車的那半層。 */
const NEAR_FACE = 90;
const NEAR_SIDE: readonly (BuildingBlock & { readonly wall: number })[] = [
  { x0: -118.9, x1: -61.1, back: 10, front: NEAR_FACE, top: 44, wall: 0xb98462 },
  { x0: 56, x1: 110, back: 45, front: NEAR_FACE, top: 38, wall: 0x9c5f49 },
  { x0: 56, x1: 110, back: -75, front: 45, top: 20, wall: 0xa0644e },
];

export function createPublicStreet(options: BuildingOptions): Group {
  const parts = createParts();
  for (const { x0, x1, back, front, top, wall } of [...FAR_SIDE, ...NEAR_SIDE]) {
    parts.brick.push(only(block(x0, x1, 0, top, back, front, wall), ...SIDES, 'up'));
  }
  return assembleBuilding('publicStreet', parts, { ...options, blocks: [...FAR_SIDE, ...NEAR_SIDE] });
}
