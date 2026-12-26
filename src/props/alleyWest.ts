// 1-5 後巷的西側：街角的店、商店後院的鐵皮圍籬、一層的店、磚造的倉庫。用關卡的座標（英尺），y = 0 是柏油。
import type { BufferGeometry, Group } from 'three';
import type { LightPanel } from '../render/lightBake';
import { glowing } from './interiorKit';
import { block } from './partShapes';
import { assembleBuilding, createParts, type BuildingBlock, type BuildingOptions } from './storefrontKit';

const FENCE: BuildingBlock = { x0: -10.5, x1: -10, back: -44, front: 44, top: 7 };
const BLOCKS: readonly BuildingBlock[] = [
  { x0: -70, x1: -10, back: 44, front: 92, top: 26 },
  { x0: -70, x1: -34, back: -44, front: 44, top: 14 },
  { x0: -70, x1: -10, back: -84, front: -44, top: 15 },
  { x0: -70, x1: -10, back: -100, front: -84, top: 24 },
];

/** 擋光的盒子：與畫出來的牆一樣大。 */
export const ALLEY_WEST_SOLIDS: readonly BuildingBlock[] = [...BLOCKS, FENCE];
/** 燈具在這些位置。 */
export const ALLEY_WEST_LIGHTS: readonly LightPanel[] = [
  // 街角的店：櫥窗、招牌上面一排鵝頸燈。
  { at: [-41, 5.2, 92.3], facing: 180, size: [48, 7.5], color: 0xffd8a0, strength: 1.2 },
  { at: [-41, 13.6, 94], facing: 'down', size: [44, 1], color: 0xffc88a, strength: 1 },
  // 後巷：後門的鵝頸燈、貼在牆上的直立霓虹、突出在街角的霓虹（兩面）。
  { at: [-8.3, 9.6, 72], facing: 'down', size: [1, 1], color: 0xffbd74, strength: 1.6 },
  { at: [-9.3, 18, 52], facing: 90, size: [4, 10], color: 0xff2a18, strength: 0.9 },
  { at: [-8.7, 18, 87.9], facing: 180, size: [2.6, 12], color: 0xff3a1c, strength: 0.6 },
  { at: [-8.7, 18, 86.9], facing: 0, size: [2.6, 12], color: 0xff3a1c, strength: 0.6 },
  // 商店後院與倉庫牆上的燈。
  { at: [-32.8, 10.5, -6], facing: 'down', size: [1, 1], color: 0xffcf94, strength: 1 },
  { at: [-9.2, 12, -57], facing: 'down', size: [1, 1], color: 0xd6f0de, strength: 1.4 },
];

/** 灰盒子的燈：發光的面本身。 */
const greyLamp = ({ at: [x, y, z], facing, size: [wide, high] }: LightPanel): BufferGeometry => {
  const [dx, dy, dz] = facing === 'down' ? [wide, 0.2, high] : facing === 90 ? [0.2, high, wide] : [wide, high, 0.2];
  return glowing(block(x - dx / 2, x + dx / 2, y - dy / 2, y + dy / 2, z - dz / 2, z + dz / 2, 0xffffff), [2, 1.6, 1.2]);
};

export function createAlleyWest(options: BuildingOptions): Group {
  const parts = createParts();
  parts.stucco.push(...[...BLOCKS, FENCE].map(({ x0, x1, front, back, top }) => block(x0, x1, 0, top, back, front, 0x9a8f82)));
  parts.inside.push(...ALLEY_WEST_LIGHTS.map(greyLamp));
  // 圍籬對鏡頭來說厚 2 ft（太薄的東西不擋鏡頭：cameraBlockers.ts）、高 9 ft（從上面越過去的時候，看得到整台車）。
  return assembleBuilding('alleyWest', parts, { ...options, blocks: [...BLOCKS, { ...FENCE, x0: -12, top: 9 }] });
}
