// 2-4 陡坡兩側的房子：北側是轉角咖啡店與公寓，南側是排屋。單位是英尺，本地座標同 siteBuildings.ts。
import type { Group } from 'three';
import { homes, type Lot } from './bayHomes';
import type { BuildingOptions } from './storefrontKit';

const NORTH: readonly Lot[] = [
  [-300, -163, 34, 0xbfa58c, null],
  [-96, -62, 24, 0xd6c4a4, null],
  [-62, -12, 42, 0xc9ab92, -35],
  [-12, 26, 38, 0xded2b0, null],
  [26, 78, 44, 0xe0a27c, 31],
  [78, 126, 40, 0xc9ab92, null],
  [126, 300, 38, 0xc2b09c, null],
];
/** 南側轉了 180°：本地的 x 是世界的 −x。 */
const SOUTH: readonly Lot[] = (
  [
    [-300, -163, 31, 0xb8b0a4, null],
    [-96, -62, 30, 0xded2b0, null],
    [-62, -34, 33, 0xa8ccb4, -58],
    [-34, -6, 31, 0xc9b09c, null],
    [-6, 22, 34, 0xdca6b0, null],
    [22, 50, 32, 0xaccbe0, 26],
    [50, 78, 34, 0xe2d08c, null],
    [78, 126, 31, 0xcfc0a8, null],
    [126, 300, 31, 0xbdb3a2, null],
  ] as const
).map(([x0, x1, height, color, garage]) => [-x1, -x0, height, color, garage === null ? null : -garage - 10]);

export const createDuskNorth = (options: BuildingOptions): Group => homes('duskNorth', NORTH, options);
export const createDuskSouth = (options: BuildingOptions): Group => homes('duskSouth', SOUTH, options);
