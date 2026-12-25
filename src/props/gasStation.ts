// 1-4 推車地獄旁邊的加油站：棚子、加油島與加油機。是佈景，玩家開不進去。
// 單位是英尺，最後整組換成公尺。本地座標：原點在棚子的中心，y = 0 是柏油；加油島沿著 z 排，停車場在 −X 那一側。
import type { Group } from 'three';
import { block } from './partShapes';
import { assembleBuilding, createParts, type BuildingOptions } from './storefrontKit';

const HALF_FT = 24;
const [UNDER_FT, TOP_FT] = [14.5, 17.5];
/** 三座加油島的 x；加油機與柱子都站在島上。 */
const ISLANDS = [-12, 0, 12] as const;

export function createGasStation({ detail, lampsLit }: BuildingOptions): Group {
  const parts = createParts();
  parts.trim.push(block(-HALF_FT, HALF_FT, UNDER_FT, TOP_FT, -HALF_FT, HALF_FT, 0xe9e6dc));
  for (const x of ISLANDS) {
    parts.stone.push(block(x - 1.6, x + 1.6, 0, 0.5, -16, 16, 0xb9b3a5));
    for (const z of [-10, 10]) {
      parts.trim.push(block(x - 0.6, x + 0.6, 0.5, UNDER_FT, z - 0.6, z + 0.6, 0xe9e6dc));
    }
  }
  // 棚子底下是空的，而且離玩家開得到的地方很遠：不擋鏡頭。
  return assembleBuilding('fuel', parts, { detail, lampsLit, blocks: [] });
}
