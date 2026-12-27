// 3-3 老公寓的地下停車場（docs/web-rollout-plan.md §10）。用關卡的座標（英尺），y = 0 是地面；整棟都在地下。
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Group, InstancedMesh, Matrix4, Mesh, PlaneGeometry, type BufferGeometry } from 'three';
import { ftToM } from '../core/units';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { LightPanel } from '../render/lightBake';
import { glowing } from './interiorKit';
import { occluderBox, registerOccluders } from './occluders';
import { block, only } from './partShapes';
import { assembleBuilding, createParts, type BuildingBlock, type BuildingOptions, type Parts } from './storefrontKit';

const CEILING = 8;
const BEAM_UNDER = 7.1;
const COLUMN_ROWS_Z = [-17, 2, 21, 40];
const COLUMNS = COLUMN_ROWS_Z.flatMap((z) => [-12, 12].map((x) => ({ x, z })));
/** 四面的牆、南邊的捲門、兩間鎖著的房間：機房與洗衣間。 */
const WALLS: readonly BuildingBlock[] = [
  { x0: -29, x1: 29, back: -32, front: -30, top: CEILING },
  { x0: 9, x1: 29, back: -30, front: -26.5, top: CEILING },
  { x0: -29, x1: -27, back: -30, front: 66, top: CEILING },
  { x0: 27, x1: 29, back: -26.5, front: 66, top: CEILING },
  { x0: -27, x1: -9, back: 50, front: 62, top: CEILING },
  { x0: 9, x1: 27, back: 50, front: 62, top: CEILING },
  { x0: -27, x1: 27, back: 62, front: 66, top: CEILING },
];
/** 擋鏡頭的牆當成更高一點：太高越不過去，鏡頭就留在房間裡、靠近車，不會跑到牆外隔著牆看。 */
const CAMERA_WALLS = WALLS.map((wall) => ({ ...wall, top: 10 }));
const SLAB: BuildingBlock = { x0: -29, x1: 29, back: -32, front: 66, base: CEILING, top: CEILING + 0.8 };
const BEAMS: readonly BuildingBlock[] = COLUMN_ROWS_Z.map((z) => ({ x0: -27, x1: 27, back: z - 0.7, front: z + 0.7, base: BEAM_UNDER, top: CEILING }));
/** 走道上一支一支的 8 ft 日光燈，左右交錯。 */
const TUBE_Y = 7.6;
const TUBES = [
  { x: -4, z: -22 },
  { x: 4, z: -8 },
  { x: -4, z: 8 },
  { x: 4, z: 24 },
  { x: -4, z: 40 },
  { x: 4, z: 55 },
];

/** 擋光的盒子：與畫出來的一樣大。 */
export const APARTMENT_BASEMENT_SOLIDS: readonly BuildingBlock[] = [
  ...WALLS,
  SLAB,
  ...BEAMS,
  ...COLUMNS.map(({ x, z }) => ({ x0: x - 1, x1: x + 1, back: z - 1, front: z + 1, top: CEILING })),
];
export const APARTMENT_BASEMENT_LIGHTS: readonly LightPanel[] = [
  ...TUBES.map(({ x, z }): LightPanel => ({ at: [x, TUBE_Y - 0.1, z], facing: 'all', size: [0.4, 8], color: 0xeaf2ff, strength: 2.4 })),
  // 電梯間：玻璃門裡暖黃的光。
  { at: [0, 3.6, -29.7], facing: 180, size: [5.8, 6.6], color: 0xffd38a, strength: 1.6 },
];

function createColumns(): Group {
  const shape = mergeGeometries([
    only(block(-1, 1, 0, CEILING, -1, 1, 0xcfcdc3), 'front', 'back', 'left', 'right'),
    ...[0, 1, 2, 3].map((y) => only(block(-1.02, 1.02, y, y + 0.5, -1.02, 1.02, 0xe0b020), 'front', 'back', 'left', 'right', 'up')),
  ]);
  const columns = new InstancedMesh(
    shape.scale(ftToM(1), ftToM(1), ftToM(1)),
    createScenerySurface('concrete', { color: 0xffffff, parameters: { vertexColors: true } }),
    COLUMNS.length,
  );
  columns.name = 'basementColumns';
  columns.castShadow = true;
  columns.receiveShadow = true;
  COLUMNS.forEach(({ x, z }, index) => {
    columns.setMatrixAt(index, new Matrix4().setPosition(ftToM(x), 0, ftToM(z)));
  });
  const group = new Group();
  group.add(columns);
  registerOccluders(
    group,
    COLUMNS.map(({ x, z }, index) => ({
      boxes: [occluderBox({ x: ftToM(x), y: ftToM(CEILING / 2), z: ftToM(z) }, { x: ftToM(2), y: ftToM(CEILING), z: ftToM(2) })],
      parts: [{ mesh: columns, index }],
      passable: true,
    })),
  );
  return group;
}

function walls(parts: Parts): void {
  for (const { x0, x1, back, front, top } of WALLS) {
    const sides = (y0: number, y1: number, color: number): BufferGeometry => only(block(x0, x1, y0, y1, back, front, color), 'front', 'back', 'left', 'right');
    parts.trim.push(sides(0, 3.4, 0x3f7f72), sides(3.4, 3.62, 0xf1efe4), sides(3.62, top, 0xd9d8cf), only(block(x0, x1, 0, top, back, front, 0x14120f), 'up'));
  }
}

function overhead(parts: Parts): void {
  parts.stone.push(only(block(SLAB.x0, SLAB.x1, CEILING, SLAB.top, SLAB.back, SLAB.front, 0xc9c8c0), 'down', 'up'));
  for (const { x0, x1, back, front } of BEAMS) {
    parts.stone.push(only(block(x0, x1, BEAM_UNDER, CEILING, back, front, 0xbdbcb4), 'front', 'back', 'down'));
  }
  for (const { x, z } of TUBES) {
    parts.trim.push(only(block(x - 0.25, x + 0.25, TUBE_Y + 0.05, CEILING, z - 4, z + 4, 0xd8d9d2), 'front', 'back', 'left', 'right'));
    parts.inside.push(glowing(block(x - 0.2, x + 0.2, TUBE_Y - 0.08, TUBE_Y + 0.05, z - 3.9, z + 3.9, 0xffffff), [3, 3.15, 3.3]));
  }
}

/** 磨光、上過保護漆的水泥地：燈管會映在上面。 */
function createFloor(): Mesh {
  const floor = new Mesh(
    new PlaneGeometry(ftToM(58), ftToM(98)).rotateX(-Math.PI / 2).translate(0, 0, ftToM(17)),
    createScenerySurface('epoxy', { color: 0x7f7f7c, roughness: 0.2, clearcoat: 0, overlays: { dirt: 0.3, oil: 0.5, tireMarks: 0.6 } }),
  );
  floor.name = 'basementFloor';
  floor.castShadow = true;
  floor.receiveShadow = true;
  return floor;
}

export function createApartmentBasement(options: BuildingOptions): Group {
  const building = new Group();
  building.name = 'apartmentBasement';
  const room = createParts();
  const roof = createParts();
  walls(room);
  room.inside.push(glowing(block(-2.9, 2.9, 0.3, 6.9, -30.1, -29.96, 0xffffff), [1.6, 1.25, 0.8]));
  overhead(roof);
  building.add(
    createFloor(),
    assembleBuilding('basementRoom', room, { ...options, blocks: CAMERA_WALLS }),
    createColumns(),
    assembleBuilding('basementCeiling', roof, { ...options, blocks: [SLAB], roof: true }),
  );
  return building;
}
