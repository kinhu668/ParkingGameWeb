// 2-5 雨中陡街的兩側：北側是站在擋土牆上的木屋（車庫挖在牆裡），南側是公園的矮牆、階梯與草地。
// 單位是英尺，本地座標同 siteBuildings.ts：z = 0 是牆的正面；sill(x) 是那裡人行道的高度。
import type { Group } from 'three';
import { createRng } from '../core/rng';
import { farHouse, HOUSES } from './rainHouses';
import { assembleRain, createRainParts, put, type Look } from './rainKit';
import { parkWallBlocks, rainParkParts } from './rainPark';
import { garageRoof, rainWalls, SOIL_FT, stairPlan } from './rainWalls';
import type { BuildingBlock, BuildingOptions } from './storefrontKit';

/** 房子退在牆後面 6 ft；一樓的地板比上坡那一端的人行道高多少。 */
const HOUSE_Z = -6;
const FLOOR_FT = 6.4;
const DEEP = 46;
/** 遠處的房子一棟大約多寬。 */
const FAR_FT = 34.8;

export function createRainNorth(options: BuildingOptions): Group {
  const { rise = 0, detail, lampsLit } = options;
  const sill = (x: number): number => rise * x;
  const parts = createRainParts();
  const blocks: BuildingBlock[] = [];
  /** 一樓的地板：上坡那一端的牆頂再高一點；車庫的屋頂是那一戶的平台，不能比地板高。 */
  const floorOf = (x0: number, x1: number): number => Math.max(sill(x1) + FLOOR_FT, garageRoof(x0, x1, sill) ?? -Infinity);
  const floorAt = (x: number): number => {
    const lot = HOUSES.find(({ x0, x1 }) => x >= x0 && x < x1);
    return lot === undefined ? 0 : floorOf(lot.x0, lot.x1);
  };
  const solid = (x0: number, x1: number, floor: number): void => {
    blocks.push({ x0, x1, front: 0, back: -DEEP, base: Math.min(sill(x0), sill(x1)) - 0.15, top: floor + 28 });
  };
  for (const [index, { x0, x1, stair, build }] of HOUSES.entries()) {
    const floor = floorOf(x0, x1);
    const look: Look = { detail, lampsLit, rng: createRng(0x2500 + index) };
    const landing = stair === undefined ? 0 : stairPlan(stair, floor, sill).landing - HOUSE_Z;
    put(parts, [x0, floor, HOUSE_Z], 0, (side) => build(side, { ground: (x) => sill(x0 + x) - floor + SOIL_FT, terrace: (garageRoof(x0, x1, sill) ?? -Infinity) - floor, landing }, look));
    solid(x0, x1, floor);
  }
  for (const [from, to] of [[-300, -126], [161, 300]] as const) {
    const count = Math.round((to - from) / FAR_FT);
    const wide = (to - from) / count;
    for (let index = 0; index < count; index += 1) {
      const x0 = from + index * wide;
      const floor = floorOf(x0, x0 + wide);
      put(parts, [x0, floor, HOUSE_Z], 0, (side) => farHouse(side, index + (from > 0 ? 2 : 0), wide, { ground: (x) => sill(x0 + x) - floor + SOIL_FT, terrace: -Infinity, landing: 0 }, { detail, lampsLit, rng: createRng(0x25f0 + index + from) }, from > 0 && index === 0));
      solid(x0, x0 + wide, floor);
    }
  }
  rainWalls(parts, sill, floorAt, { detail, lampsLit, rng: createRng(0x25aa) });
  return assembleRain('rainNorth', parts, { ...options, blocks });
}

/** 南側轉了 180°：本地的 x 是世界的 −x；階梯在世界的 x 38 到 50。 */
export function createRainPark(options: BuildingOptions): Group {
  const { rise = 0, detail, lampsLit } = options;
  const sill = (x: number): number => rise * x;
  const parts = createRainParts();
  rainParkParts(parts, sill, { detail, lampsLit, rng: createRng(0x25bb) });
  return assembleRain('rainPark', parts, { ...options, blocks: parkWallBlocks(sill) });
}
