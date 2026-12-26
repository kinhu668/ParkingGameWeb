// 1-6 電影院的大廳與門口：玻璃大廳、燈泡雨棚、直立的霓虹招牌、售票亭。用關卡的座標（英尺），y = 0 是柏油。
import type { Group } from 'three';
import { glowing } from './interiorKit';
import { block } from './partShapes';
import { assembleBuilding, createParts, type BuildingBlock, type BuildingOptions } from './storefrontKit';

const LOBBY: BuildingBlock = { x0: 38, x1: 140, back: -120, front: -39, top: 30 };
const MARQUEE: BuildingBlock = { x0: 44, x1: 116, back: -39, front: -33, base: 15, top: 19 };
const BOOTH: BuildingBlock = { x0: 74, x1: 80, back: -37, front: -31, top: 9 };

const solid = ({ x0, x1, front, back, base = 0, top }: BuildingBlock, color: number) => block(x0, x1, base, top, back, front, color);

export function createCinemaFront(options: BuildingOptions): Group {
  const parts = createParts();
  parts.stucco.push(solid(LOBBY, 0x7a4a44), solid(BOOTH, 0x8c6a3a));
  parts.matte.push(solid(MARQUEE, 0xd8cfae), block(37, 38, 14, 46, -13, -11, 0x7a1f1c));
  parts.inside.push(
    glowing(block(42, 118, 1, 13, -39, -38.9, 0xffffff), [2.2, 1.8, 1.2]),
    glowing(block(44.4, 115.6, 14.9, 15, -38.6, -33.4, 0xffffff), [4, 3.2, 2]),
    glowing(block(38, 38.2, 13, 33, -36, -16, 0xffffff), [0.8, 0.5, 0.5]),
  );
  return assembleBuilding('cinemaFront', parts, { ...options, blocks: [LOBBY, MARQUEE] });
}
