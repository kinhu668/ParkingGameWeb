// 1-6 電影院架空的影廳：樓下停車（柱子、海報牆、樓梯間），樓上是沒有窗戶的影廳。用關卡的座標（英尺），y = 0 是柏油。
import { Group, InstancedMesh, Matrix4 } from 'three';
import { ftToM } from '../core/units';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { LightPanel } from '../render/lightBake';
import { glowing } from './interiorKit';
import { occluderBox, registerOccluders } from './occluders';
import { block } from './partShapes';
import { assembleBuilding, createParts, type BuildingBlock, type BuildingOptions } from './storefrontKit';

const SOFFIT = 10.5;
const COLUMNS = [37, 9, -20, -49, -60.17].flatMap((x) => [-16.5, -32].map((z) => ({ x, z })));
const WALLS: readonly BuildingBlock[] = [
  { x0: -84, x1: 38, back: -120, front: -39, top: SOFFIT },
  { x0: -84, x1: -61.17, back: -39, front: -17, top: SOFFIT },
];
const UPPER: BuildingBlock = { x0: -84, x1: 38, back: -120, front: -13, base: SOFFIT, top: 42 };

/** 牆上的海報燈箱，由西到東；頂棚下的三排 8 ft 日光燈（z、從哪一支開始、隔幾支）。 */
const POSTERS_X = Array.from({ length: 9 }, (_, index) => -52 + 10.4 * index);
const TUBES = [
  { z: -14.4, from: 0, every: 1 },
  { z: -24, from: 0, every: 1 },
  { z: -35, from: 1, every: 2 },
].flatMap(({ z, from, every }) => Array.from({ length: 8 }, (_, index) => ({ x: -54 + 12.1 * index, z })).filter((_, index) => index % every === from));

/** 擋光的盒子：與畫出來的一樣大。 */
export const CINEMA_HALL_SOLIDS: readonly BuildingBlock[] = [
  ...WALLS,
  UPPER,
  ...COLUMNS.map(({ x, z }) => ({ x0: x - 1, x1: x + 1, back: z - 1, front: z + 1, top: SOFFIT })),
];
/** 燈具在這些位置。 */
export const CINEMA_HALL_LIGHTS: readonly LightPanel[] = [
  ...TUBES.map(({ x, z }): LightPanel => ({ at: [x, SOFFIT - 0.5, z], facing: 'down', size: [8, 0.6], color: 0xeef4e6, strength: 1.1, focus: 0.5 })),
  ...POSTERS_X.map((x): LightPanel => ({ at: [x, 5.7, -38.7], facing: 180, size: [4, 5.4], color: 0xffe2b8, strength: 0.3 })),
];

const solid = ({ x0, x1, front, back, base = 0, top }: BuildingBlock, color: number) => block(x0, x1, base, top, back, front, color);

/** 柱子一根一個實例：擋在鏡頭與車之間的那一根自己淡掉。 */
function createColumns(): Group {
  const columns = new InstancedMesh(
    block(-1, 1, 0, SOFFIT, -1, 1, 0xb8b2a6).scale(ftToM(1), ftToM(1), ftToM(1)),
    createScenerySurface('concrete', { color: 0xffffff, parameters: { vertexColors: true } }),
    COLUMNS.length,
  );
  columns.name = 'cinemaColumns';
  columns.castShadow = true;
  columns.receiveShadow = true;
  COLUMNS.forEach(({ x, z }, index) => {
    columns.setMatrixAt(index, new Matrix4().makeTranslation(ftToM(x), 0, ftToM(z)));
  });
  const group = new Group();
  group.add(columns);
  registerOccluders(
    group,
    COLUMNS.map(({ x, z }, index) => ({
      boxes: [occluderBox({ x: ftToM(x), y: ftToM(SOFFIT / 2), z: ftToM(z) }, { x: ftToM(2), y: ftToM(SOFFIT), z: ftToM(2) })],
      parts: [{ mesh: columns, index }],
      passable: true,
    })),
  );
  return group;
}

export function createCinemaHall(options: BuildingOptions): Group {
  const parts = createParts();
  parts.stucco.push(...WALLS.map((wall) => solid(wall, 0x8d8378)));
  parts.inside.push(...POSTERS_X.map((x) => glowing(block(x - 2, x + 2, 3, 8.4, -39, -38.8, 0xffffff), [1.4, 1.2, 0.9])));
  const upper = createParts();
  upper.stucco.push(solid(UPPER, 0x5d4f4a));
  upper.inside.push(...TUBES.map(({ x, z }) => glowing(block(x - 4, x + 4, SOFFIT - 0.4, SOFFIT, z - 0.3, z + 0.3, 0xffffff), [3, 3.1, 2.8])));
  const group = new Group();
  group.add(
    createColumns(),
    // 後牆與樓梯間對鏡頭來說一路到屋頂：不然鏡頭先從牆頂上看過去，車一退就被牆頂擋住、突然跳到前面。
    assembleBuilding('cinemaHall', parts, { ...options, blocks: WALLS.map((wall) => ({ ...wall, top: UPPER.top })) }),
    assembleBuilding('cinemaUpper', upper, { ...options, blocks: [UPPER], roof: true }),
  );
  return group;
}
