// 1-5 後巷的西側：街角的店、商店後院的鐵皮圍籬、一層的店、磚造的倉庫。用關卡的座標（英尺），y = 0 是柏油。
import type { Group } from 'three';
import { block } from './partShapes';
import { assembleBuilding, createParts, type BuildingBlock, type BuildingOptions } from './storefrontKit';

const FENCE: BuildingBlock = { x0: -10.5, x1: -10, back: -44, front: 44, top: 7 };
const BLOCKS: readonly BuildingBlock[] = [
  { x0: -70, x1: -10, back: 44, front: 92, top: 26 },
  { x0: -70, x1: -34, back: -44, front: 44, top: 14 },
  { x0: -70, x1: -10, back: -84, front: -44, top: 15 },
  { x0: -70, x1: -10, back: -100, front: -84, top: 24 },
];

export function createAlleyWest(options: BuildingOptions): Group {
  const parts = createParts();
  parts.stucco.push(...[...BLOCKS, FENCE].map(({ x0, x1, front, back, top }) => block(x0, x1, 0, top, back, front, 0x9a8f82)));
  // 圍籬對鏡頭來說厚 2 ft（太薄的東西不擋鏡頭：cameraBlockers.ts）、高 9 ft（從上面越過去的時候，看得到整台車）。
  return assembleBuilding('alleyWest', parts, { ...options, blocks: [...BLOCKS, { ...FENCE, x0: -12, top: 9 }] });
}
