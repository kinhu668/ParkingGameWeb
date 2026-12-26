// 2-3 緩坡兩側的彩色排屋。每一棟站在自己那一階：一樓比門口最高的人行道還高，地基伸到最低的地方底下。
// 單位是英尺，本地座標同 siteBuildings.ts；sill(x) 是門口那裡人行道的高度。
import { Mesh, type Group } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng';
import { ftToM } from '../core/units';
import { farHouse, type FarLook } from './bayFarHouses';
import { stairGarden } from './bayGarden';
import { createHomeParts, DEEP, type House } from './bayHouseKit';
import { bowHouse, cornerHouse, craftsmanHouse, italianateHouse, mediterraneanHouse, queenAnneHouse, stickHouse, twinHouse } from './bayNorthHouses';
import { colonialHouse, eastlakeHouse, gambrelHouse, mansardHouse, missionHouse, narrowHouse, romeoHouse, tudorHouse } from './baySouthHouses';
import { block } from './partShapes';
import { addParts, assembleBuilding, createParts, type BuildingBlock, type BuildingOptions } from './storefrontKit';
import { createWindowMaterial } from './windowGlass';

/** 一塊地：左、右（本地的 x）、屋頂比門口高多少、牆的顏色、車庫口的左端。 */
export type Lot = readonly [x0: number, x1: number, height: number, color: number, garage: number | null];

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

/** 一塊地：左、右（本地的 x）、正面的簷與兩側的牆比門口高多少、怎麼蓋。 */
interface Plot {
  readonly x0: number;
  readonly x1: number;
  readonly height: number;
  /** 空地沒有。 */
  readonly side?: number;
  readonly build: (house: House) => void;
}

/** 遠處的一排：從 x0 開始，一棟接一棟的寬、高、樣子。 */
const farRow = (x0: number, rows: readonly (readonly [wide: number, height: number, look: FarLook])[]): Plot[] =>
  rows.map(([wide, height, look], index) => {
    const from = x0 + rows.slice(0, index).reduce((sum, [before]) => sum + before, 0);
    return { x0: from, x1: from + wide, height, side: height - (look.roof === 'mansard' ? 7 : look.roof === 'gable' ? 8 : 1), build: farHouse(look) };
  });

// 遠處的顏色：牆、線腳、點綴。
const ROSE = [0xd9b5ab, 0xf1e8dc, 0x7d4a4a] as const;
const SAGE = [0xaebfa4, 0xf0ead9, 0x44584a] as const;
const CREAM = [0xe6dabb, 0xf6f0e2, 0x5a4a38] as const;
const BLUE = [0xa9bfcd, 0xf1efe6, 0x3c5268] as const;
const BUTTER = [0xe6d09a, 0xf3ecda, 0x5c6b4c] as const;
const LILAC = [0xb9b1cc, 0xf0eae0, 0x544766] as const;
const PEACH = [0xe5c09d, 0xf4e9d6, 0x7a4b35] as const;
const CHALK = [0xe2e0d6, 0xf7f4ec, 0x46606b] as const;
const TEAL = [0x97b3b0, 0xefe9db, 0x2f4f52] as const;

const NORTH: readonly Plot[] = [
  ...farRow(-300, [
    [25, 31, { colors: SAGE, bays: [[2, 12]], roof: 'cornice', door: 18.5 }],
    [24, 33, { colors: CREAM, bays: [[1.5, 9.5], [14.5, 22.5]], roof: 'cornice', door: 12 }],
    [26, 30, { colors: ROSE, bays: [[13, 24]], roof: 'gable', door: 6 }],
    [25, 34, { colors: BLUE, bays: [[1.6, 11.6]], square: true, roof: 'cornice', door: 18 }],
    [24, 30, { colors: PEACH, bays: [[1.4, 11.8]], roof: 'half', door: 18 }],
    [25, 32, { colors: CHALK, bays: [[13, 23.4]], roof: 'mansard', door: 6.4 }],
    [25, 34, { colors: BUTTER, bays: [[2, 12.4]], roof: 'cornice', door: 18.6 }],
  ]),
  { x0: -126, x1: -99, height: 30, side: 29.8, build: mediterraneanHouse },
  { x0: -99, x1: -74, height: 33, side: 31.6, build: italianateHouse },
  { x0: -74, x1: -49, height: 31, side: 26.6, build: queenAnneHouse },
  { x0: -49, x1: -24, height: 34, side: 32.6, build: stickHouse },
  { x0: -24, x1: 1, height: 30, side: 28.6, build: bowHouse },
  { x0: 1, x1: 41, height: 33, side: 31.6, build: twinHouse },
  { x0: 41, x1: 66, height: 31, side: 26.4, build: craftsmanHouse },
  { x0: 66, x1: 94, height: 34, side: 32.6, build: cornerHouse },
  ...farRow(161, [
    [25, 33, { colors: ROSE, bays: [[13.4, 23.6]], roof: 'cornice', door: 6.6, corner: 'left' }],
    [23, 31, { colors: CHALK, bays: [[1.2, 11.8]], roof: 'half', door: 17.4 }],
    [25, 34, { colors: SAGE, bays: [[1.4, 9.4], [15.6, 23.6]], roof: 'cornice', door: 12.5 }],
    [22, 30, { colors: BUTTER, bays: [[2, 11.6]], roof: 'mansard', door: 16.8 }],
    [24, 33, { colors: LILAC, bays: [[12, 22.6]], square: true, roof: 'cornice', door: 6 }],
    [20, 31, { colors: PEACH, bays: [[1.6, 11.4]], roof: 'gable', door: 15.8 }],
  ]),
];

/** 南側轉了 180°：本地的 x 是世界的 −x，由東往西。 */
const SOUTH: readonly Plot[] = [
  ...farRow(-300, [
    [20, 32, { colors: SAGE, bays: [[1.4, 10.4]], roof: 'cornice', door: 15.4 }],
    [24, 30, { colors: CREAM, bays: [[12.4, 22.8]], roof: 'half', door: 6 }],
    [22, 33, { colors: BLUE, bays: [[1.2, 8.8], [13.2, 20.8]], roof: 'cornice', door: 11 }],
    [25, 31, { colors: ROSE, bays: [[2, 12.6]], roof: 'gable', door: 18.8 }],
    [23, 34, { colors: TEAL, bays: [[11.6, 21.6]], square: true, roof: 'cornice', door: 5.8 }],
    [25, 32, { colors: BUTTER, bays: [[1.6, 11.8]], roof: 'cornice', door: 18, corner: 'right' }],
  ]),
  { x0: -94, x1: -78, height: 31, side: 29.4, build: narrowHouse },
  { x0: -78, x1: -54, height: 30, side: 23, build: mansardHouse },
  { x0: -54, x1: -29, height: 32, side: 30.4, build: colonialHouse },
  { x0: -29, x1: -9, height: 0, build: stairGarden },
  { x0: -9, x1: 14, height: 31, side: 29.4, build: eastlakeHouse },
  { x0: 14, x1: 39, height: 33, side: 31.4, build: romeoHouse },
  { x0: 39, x1: 64, height: 30, side: 20.2, build: tudorHouse },
  { x0: 64, x1: 89, height: 33, side: 20.4, build: gambrelHouse },
  { x0: 89, x1: 126, height: 31, side: 27.4, build: missionHouse },
  ...farRow(126, [
    [25, 33, { colors: LILAC, bays: [[1.8, 12]], roof: 'cornice', door: 18.4 }],
    [24, 30, { colors: BUTTER, bays: [[12.4, 22.6]], roof: 'mansard', door: 6.2 }],
    [26, 32, { colors: BLUE, bays: [[1.6, 9.6], [16.4, 24.4]], roof: 'cornice', door: 13 }],
    [25, 31, { colors: CREAM, bays: [[13, 23.6]], roof: 'half', door: 19 }],
    [24, 34, { colors: ROSE, bays: [[1.6, 11.6]], square: true, roof: 'cornice', door: 17.6 }],
    [25, 30, { colors: SAGE, bays: [[2, 12.4]], roof: 'gable', door: 18.6 }],
    [25, 33, { colors: PEACH, bays: [[13, 23]], roof: 'cornice', door: 6.4 }],
  ]),
];

function raise(name: string, plots: readonly Plot[], options: BuildingOptions): Group {
  const { rise = 0, detail, lampsLit } = options;
  const parts = createHomeParts();
  const blocks: BuildingBlock[] = [];
  const datum = ({ x0, x1 }: Plot): number => (rise * (x0 + x1)) / 2;
  for (const [index, plot] of plots.entries()) {
    const { x0, x1, height, build } = plot;
    const [wide, level] = [x1 - x0, datum(plot)];
    const foot = -(Math.abs(rise) * wide) / 2 - 0.15;
    const beside = (next: Plot | undefined, edge: number | undefined, mine: number): number => (next?.side !== undefined && edge === mine ? datum(next) + next.side - level : foot);
    const [left, right] = [plots[index - 1], plots[index + 1]];
    const local = createHomeParts();
    const solids: BuildingBlock[] = [];
    build({
      parts: local, solids, detail, lampsLit, rng: createRng(7919 * (index + 1)), wide, top: height, foot,
      beside: [beside(left, left?.x1, x0), beside(right, right?.x0, x1)],
      ground: (x) => rise * (x - wide / 2),
    });
    addParts(parts, local, (piece) => piece.translate(x0, level, 0));
    if (plot.side !== undefined) {
      blocks.push(
        { x0, x1, front: 0, back: -DEEP, base: level + foot, top: level + height },
        ...solids.map((part) => ({ ...part, x0: x0 + part.x0, x1: x0 + part.x1, base: level + (part.base ?? 0), top: level + part.top })),
      );
    }
  }
  const group = assembleBuilding(name, parts, { ...options, blocks });
  const scale = ftToM(1);
  const panes = new Mesh(mergeGeometries(parts.pane).scale(scale, scale, scale), createWindowMaterial(lampsLit));
  panes.name = `${name}:pane`;
  panes.castShadow = true;
  panes.receiveShadow = true;
  group.add(panes);
  return group;
}

export const createBayNorth = (options: BuildingOptions): Group => raise('bayNorth', NORTH, options);
export const createBaySouth = (options: BuildingOptions): Group => raise('baySouth', SOUTH, options);
