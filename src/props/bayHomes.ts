// 2-3 緩坡兩側的彩色排屋。每一棟站在自己那一階：一樓比門口最高的人行道還高，地基伸到最低的地方底下。
// 單位是英尺，本地座標同 siteBuildings.ts；sill(x) 是門口那裡人行道的高度。
import type { Group } from 'three';
import { block } from './partShapes';
import { assembleBuilding, createParts, type BuildingBlock, type BuildingOptions } from './storefrontKit';

/** 一塊地：左、右（本地的 x）、屋頂比門口高多少、牆的顏色、車庫口的左端。 */
export type Lot = readonly [x0: number, x1: number, height: number, color: number, garage: number | null];

const NORTH: readonly Lot[] = [
  [-300, -126, 31, 0xc9b9a4, null],
  [-126, -99, 30, 0xd8a0a4, -111],
  [-99, -74, 33, 0x8ea6c8, null],
  [-74, -49, 31, 0xe0cc88, null],
  [-49, -24, 34, 0xa2c6b0, -36],
  [-24, 1, 30, 0xb8a4cc, null],
  [1, 41, 33, 0xe0b690, 29],
  [41, 66, 31, 0xa4c4dc, null],
  [66, 94, 34, 0xded2b0, 81],
  [161, 300, 31, 0xb9c0bd, null],
];
/** 南側轉了 180°：本地的 x 是世界的 −x。 */
const SOUTH: readonly Lot[] = (
  [
    [-300, -126, 31, 0xbfb7a8, null],
    [-126, -89, 31, 0xded2b0, null],
    [-89, -64, 33, 0xa2c6b0, null],
    [-64, -39, 30, 0xe0b690, null],
    [-39, -14, 33, 0xa4c4dc, -25],
    [-14, 9, 31, 0xd8a0a4, null],
    [29, 54, 32, 0xe0cc88, 42],
    [54, 78, 30, 0xb8a4cc, null],
    [78, 94, 31, 0x8ea6c8, null],
    [161, 300, 31, 0xc4b6a2, null],
  ] as const
).map(([x0, x1, height, color, garage]) => [-x1, -x0, height, color, garage === null ? null : -garage - 10]);

const DEEP = 46;

export function homes(name: string, lots: readonly Lot[], options: BuildingOptions): Group {
  const { rise = 0 } = options;
  const sill = (x: number): number => rise * x;
  const parts = createParts();
  const blocks: BuildingBlock[] = [];
  for (const [x0, x1, height, color, garage] of lots) {
    const steps = Math.max(1, Math.round((x1 - x0) / 30));
    for (let step = 0; step < steps; step += 1) {
      const [left, right] = [x0 + ((x1 - x0) * step) / steps, x0 + ((x1 - x0) * (step + 1)) / steps];
      const foot = Math.min(sill(left), sill(right)) - 0.15;
      const top = sill((left + right) / 2) + height;
      parts.stucco.push(block(left + 0.1, right - 0.1, foot, top, -DEEP, 0, color));
      parts.trim.push(block(left, right, top, top + 1, -DEEP, 0.8, 0xeee6d6), block(left + 4, left + 11, sill(left + 8) + 10, top - 4, 0, 2.4, 0xe8e0d0));
      blocks.push({ x0: left, x1: right, front: 0, back: -DEEP, base: foot, top });
    }
    if (garage !== null) {
      parts.metal.push(block(garage + 1.2, garage + 8.8, sill(garage + 5) - 0.15, sill(garage + 5) + 7.4, 0, 0.1, 0xe9e4d8));
    }
  }
  return assembleBuilding(name, parts, { ...options, blocks });
}

export const createBayNorth = (options: BuildingOptions): Group => homes('bayNorth', NORTH, options);
export const createBaySouth = (options: BuildingOptions): Group => homes('baySouth', SOUTH, options);
