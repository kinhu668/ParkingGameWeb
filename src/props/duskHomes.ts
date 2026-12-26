// 2-4 陡坡兩側的房子：北側是坡底的轉角咖啡店與一棟一棟的公寓，南側是灰泥排屋。
// 每一棟各是一個函式，站在自己的一階上；樣式在 duskApartments、duskCafe、duskRowHouses 與 duskFar，共用的零件在 duskKit。
// 單位是英尺，本地座標同 siteBuildings.ts。
import type { Group } from 'three';
import { burntOrange, dustyRose, paleYellow, terracotta } from './duskApartments';
import { slidingSaucer } from './duskCafe';
import { farRow } from './duskFar';
import type { Street } from './duskKit';
import { beigePair, creamCorner, pinkMission, paleBlue, sageStreamline, tanMediterranean, yellowBow } from './duskRowHouses';
import { assembleBuilding, createParts, type BuildingBlock, type BuildingOptions } from './storefrontKit';

type House = (street: Street) => BuildingBlock;

/** 遠處的牆色：北側的公寓與南側的排屋。 */
const APARTMENTS = [0xb9694c, 0xe3cfa6, 0x9fa99a, 0xc89a80, 0xe6d6bb, 0xb08a78, 0xd8b48c];
const ROW_HOUSES = [0xb7c3a6, 0xe6d3ac, 0xd8a794, 0xaebfc8, 0xe2c68c, 0xd2b392, 0xeadcc4];

const NORTH: readonly House[] = [
  ...farRow({ x0: -300, x1: -163, houses: 5, height: 34, storeys: 2, storey: 10.4, seed: 0x2460, end: 'right', bodies: APARTMENTS }),
  slidingSaucer,
  terracotta,
  paleYellow,
  burntOrange,
  dustyRose,
  ...farRow({ x0: 126, x1: 300, houses: 6, height: 38, storeys: 3, storey: 9.2, seed: 0x2470, bodies: APARTMENTS.slice(1) }),
];
/** 南側轉了 180°：本地的 x 是世界的 −x，坡頂在左邊。 */
const SOUTH: readonly House[] = [
  ...farRow({ x0: -300, x1: -126, houses: 7, height: 31, storeys: 2, storey: 9.6, seed: 0x2570, bodies: ROW_HOUSES }),
  ...beigePair,
  yellowBow,
  paleBlue,
  pinkMission,
  tanMediterranean,
  sageStreamline,
  creamCorner,
  ...farRow({ x0: 163, x1: 300, houses: 5, height: 31, storeys: 2, storey: 9.6, seed: 0x2560, end: 'left', bodies: ROW_HOUSES.slice(3) }),
];

function row(name: string, houses: readonly House[], options: BuildingOptions): Group {
  const { rise = 0 } = options;
  const parts = createParts();
  const blocks = houses.map((house) => house({ ...options, parts, sill: (x) => rise * x }));
  return assembleBuilding(name, parts, { ...options, blocks });
}

export const createDuskNorth = (options: BuildingOptions): Group => row('duskNorth', NORTH, options);
export const createDuskSouth = (options: BuildingOptions): Group => row('duskSouth', SOUTH, options);
