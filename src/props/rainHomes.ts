// 2-5 雨中陡街的兩側：北側是站在擋土牆上的木屋（車庫挖在牆裡），南側是公園的矮牆、階梯與草地。
// 單位是英尺，本地座標同 siteBuildings.ts：z = 0 是牆的正面；sill(x) 是那裡人行道的高度。
import { PlaneGeometry, type Group } from 'three';
import { tinted } from './lotProps';
import { block } from './partShapes';
import { assembleBuilding, createParts, type BuildingBlock, type BuildingOptions } from './storefrontKit';

/** 房子退在牆後面 6 ft；牆比人行道高多少（北側、公園）。 */
const HOUSE_Z = -6;
const WALL_FT = { homes: 6, park: 5 } as const;
const WALL = 0x8d877c;
const LAWN = 0x4d6334;

type Lot = readonly [x0: number, x1: number, height: number, color: number];
const LOTS: readonly Lot[] = [
  [-300, -126, 32, 0x7f8478],
  [-126, -92, 34, 0x8a5b41],
  [-92, -58, 32, 0x8ea083],
  [-58, -24, 35, 0x7b8896],
  [-24, 10, 33, 0x8a5b41],
  [10, 44, 35, 0xd9cfb2],
  [44, 76, 32, 0x8ea083],
  [76, 101, 34, 0x7b8896],
  [161, 300, 32, 0x84786a],
];
const WALLS: readonly (readonly [x0: number, x1: number])[] = [[-300, -84], [-78, -50], [-44, -24], [-14, -4], [2, 29], [39, 52], [58, 101], [161, 300]];
const GARAGES = [-24, 29];
const DEEP = 46;

/** 一段一段跟著坡往上的矮牆。 */
function wall(parts: ReturnType<typeof createParts>, x0: number, x1: number, height: number, sill: (x: number) => number): void {
  const count = Math.ceil((x1 - x0) / 6);
  for (let index = 0; index < count; index += 1) {
    const [left, right] = [x0 + ((x1 - x0) * index) / count, x0 + ((x1 - x0) * (index + 1)) / count];
    parts.stone.push(block(left, right, Math.min(sill(left), sill(right)) - 0.15, sill((left + right) / 2) + height, -1.5, 0, WALL));
  }
}

export function createRainNorth(options: BuildingOptions): Group {
  const { rise = 0 } = options;
  const sill = (x: number): number => rise * x;
  const parts = createParts();
  const blocks: BuildingBlock[] = [];
  WALLS.forEach(([x0, x1]) => wall(parts, x0, x1, WALL_FT.homes, sill));
  for (const [x0, x1, height, color] of LOTS) {
    const steps = Math.max(1, Math.round((x1 - x0) / 34));
    for (let step = 0; step < steps; step += 1) {
      const [left, right] = [x0 + ((x1 - x0) * step) / steps, x0 + ((x1 - x0) * (step + 1)) / steps];
      const foot = Math.min(sill(left), sill(right)) - 0.15;
      const top = sill((left + right) / 2) + WALL_FT.homes + height;
      parts.stucco.push(block(left + 0.8, right - 0.8, foot, top, -DEEP, HOUSE_Z, color));
      parts.trim.push(block(left + 0.2, right - 0.2, top, top + 1, -DEEP, HOUSE_Z + 1.2, 0xeee6d6));
      blocks.push({ x0: left, x1: right, front: 0, back: -DEEP, base: foot, top });
    }
  }
  for (const west of GARAGES) {
    const floor = sill(west + 5) - 0.15;
    parts.stone.push(block(west, west + 10, floor, floor + 9, HOUSE_Z, -0.4, WALL));
    parts.metal.push(block(west + 1.2, west + 8.8, floor, floor + 7.6, -0.4, 0.1, 0xe9e4d8));
  }
  return assembleBuilding('rainNorth', parts, { ...options, blocks });
}

/** 南側轉了 180°：本地的 x 是世界的 −x；階梯在世界的 x 38 到 50。 */
export function createRainPark(options: BuildingOptions): Group {
  const { rise = 0 } = options;
  const sill = (x: number): number => rise * x;
  const parts = createParts();
  wall(parts, -101, -50, WALL_FT.park, sill);
  wall(parts, -38, 300, WALL_FT.park, sill);
  for (let step = 0; step < 10; step += 1) {
    parts.stone.push(block(-50, -38, Math.min(sill(-50), sill(-38)) - 0.15, sill(-44) + 0.5 * (step + 1), -1.2 * (step + 1), -1.2 * step, 0x9c968a));
  }
  const lawn = new PlaneGeometry(401, 398).rotateX(-Math.PI / 2).translate(99.5, WALL_FT.park - 0.3, -200.5);
  const spots = lawn.getAttribute('position');
  for (let index = 0; index < spots.count; index += 1) {
    spots.setY(index, spots.getY(index) + sill(spots.getX(index)));
  }
  parts.gravel.push(tinted(lawn, LAWN));
  return assembleBuilding('rainPark', parts, { ...options, blocks: [] });
}
