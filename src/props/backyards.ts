// 1-3 先出來南邊與東邊的木籬笆，與籬笆後面隔壁的兩棟房子（看到的是它們的背面）。是佈景，玩家開不過去。
// 單位是英尺，最後整組換成公尺。本地座標：南邊的籬笆在 z = 0、朝 −Z（停車場在北邊），房子在 +Z；東邊的籬笆在 x = 57.5、往 −Z。
// y = 0 是花圃的高度。
import type { Group } from 'three';
import { block } from './partShapes';
import { assembleBuilding, createParts, type BuildingOptions } from './storefrontKit';

const HALF_FT = 57.5;
const FENCE_TOP_FT = 6;
const EAST_END_FT = -138;
/** 兩棟房子：左右兩邊、屋簷的高度。 */
const HOUSES = [
  { x0: -50, x1: -10, front: 12, back: 44, top: 11, color: 0xb9a88c },
  { x0: 6, x1: 46, front: 10, back: 42, top: 20, color: 0x8f9a98 },
] as const;

export function createBackyards({ detail, lampsLit }: BuildingOptions): Group {
  const parts = createParts();
  parts.matte.push(
    block(-HALF_FT, HALF_FT, 0, FENCE_TOP_FT, 0, 0.2, 0x8a6a4c),
    block(HALF_FT - 0.2, HALF_FT, 0, FENCE_TOP_FT, EAST_END_FT, 0, 0x8a6a4c),
  );
  for (const { x0, x1, front, back, top, color } of HOUSES) {
    parts.stucco.push(block(x0, x1, 0, top, front, back, color));
  }
  return assembleBuilding('backyards', parts, {
    detail,
    lampsLit,
    blocks: HOUSES.map(({ x0, x1, front, back, top }) => ({ x0, x1, front: back, back: front, top })),
  });
}
