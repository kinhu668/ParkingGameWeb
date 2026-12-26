// 1-6 電影院的大廳與門口：玻璃大廳、燈泡雨棚、直立的霓虹招牌、售票亭。用關卡的座標（英尺），y = 0 是柏油。
import type { Group } from 'three';
import type { LightPanel } from '../render/lightBake';
import { glowing } from './interiorKit';
import { block } from './partShapes';
import { assembleBuilding, createParts, type BuildingBlock, type BuildingOptions } from './storefrontKit';

const LOBBY: BuildingBlock = { x0: 38, x1: 140, back: -120, front: -39, top: 30 };
const MARQUEE: BuildingBlock = { x0: 44, x1: 116, back: -39, front: -33, base: 15, top: 19 };
const BOOTH: BuildingBlock = { x0: 74, x1: 80, back: -37, front: -31, top: 9 };

/** 擋光的盒子：與畫出來的一樣大。 */
export const CINEMA_FRONT_SOLIDS: readonly BuildingBlock[] = [LOBBY, MARQUEE, BOOTH];
/** 燈具在這些位置。 */
export const CINEMA_FRONT_LIGHTS: readonly LightPanel[] = [
  // 雨棚底下滿滿的燈泡、雨棚正面與東西兩頭的片名看板。
  { at: [80, 14.8, -36], facing: 'down', size: [71, 5], color: 0xffc476, strength: 9 },
  { at: [80, 17, -32.8], facing: 180, size: [72, 4], color: 0xfff0d6, strength: 2.4 },
  { at: [43.8, 17, -36], facing: 270, size: [6, 4], color: 0xfff0d6, strength: 0.4 },
  { at: [116.2, 17, -36], facing: 90, size: [6, 4], color: 0xfff0d6, strength: 0.4 },
  // 玻璃大廳、售票亭。
  { at: [80, 7, -38.7], facing: 180, size: [76, 12], color: 0xffd3a0, strength: 4 },
  { at: [77, 6, -30.8], facing: 180, size: [5, 4], color: 0xffd9a8, strength: 0.3 },
  // 直立的霓虹店名，兩面；影廳東牆上兩層樓高的海報。
  { at: [38.2, 30, -11.4], facing: 90, size: [3, 32], color: 0xff4a2a, strength: 1.4 },
  { at: [36.8, 30, -11.4], facing: 270, size: [3, 32], color: 0xff4a2a, strength: 1.4 },
  { at: [38.4, 23, -26], facing: 90, size: [20, 20], color: 0xffe0c0, strength: 1.8 },
];

const solid = ({ x0, x1, front, back, base = 0, top }: BuildingBlock, color: number) => block(x0, x1, base, top, back, front, color);

export function createCinemaFront(options: BuildingOptions): Group {
  const parts = createParts();
  parts.stucco.push(solid(LOBBY, 0x7a4a44), solid(BOOTH, 0x8c6a3a));
  parts.matte.push(solid(MARQUEE, 0xd8cfae), block(37, 38, 14, 46, -13, -10, 0x7a1f1c));
  parts.inside.push(
    glowing(block(42, 118, 1, 13, -39, -38.9, 0xffffff), [2.2, 1.8, 1.2]),
    glowing(block(44.4, 115.6, 14.9, 15, -38.6, -33.4, 0xffffff), [4, 3.2, 2]),
    glowing(block(38, 38.2, 13, 33, -36, -16, 0xffffff), [0.8, 0.5, 0.5]),
    glowing(block(44, 116, 15.2, 18.8, -33.1, -32.9, 0xffffff), [1.2, 1.15, 1]),
    glowing(block(43.8, 116.2, 15.2, 18.8, -38.8, -33.2, 0xffffff), [1.2, 1.15, 1]),
    glowing(block(74.5, 79.5, 4, 8, -31.1, -30.9, 0xffffff), [1.6, 1.3, 1]),
    glowing(block(36.9, 38.1, 15, 45, -12.8, -10.2, 0xffffff), [2.4, 0.5, 0.3]),
  );
  return assembleBuilding('cinemaFront', parts, { ...options, blocks: [LOBBY, MARQUEE] });
}
