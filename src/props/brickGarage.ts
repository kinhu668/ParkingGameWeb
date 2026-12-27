// 3-2 1914 年的磚造車庫（docs/web-rollout-plan.md §10）。用關卡的座標（英尺），y = 0 是地面，街在南邊。
// CUT 以上的牆、木樑、屋頂與天窗是一組（roof）：鏡頭低於木樑看得到整個室內，高過木樑就整組看穿，像剖開的模型。
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Group, InstancedMesh, Matrix4, Mesh, PlaneGeometry, type BufferGeometry } from 'three';
import { degToRad, ftToM } from '../core/units';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { LightPanel } from '../render/lightBake';
import { directionToSun } from '../render/sky';
import { WEATHER_PRESETS, sunAzimuthDeg } from '../render/weatherPresets';
import { glowing } from './interiorKit';
import { occluderBox, registerOccluders } from './occluders';
import { block, only, type BoxFace } from './partShapes';
import { SLAB_LIFT_FT } from './paving';
import { assembleBuilding, createParts, type BuildingBlock, type BuildingOptions, type Parts } from './storefrontKit';

/** 牆的內側；南邊的正面。 */
const [LEFT, RIGHT, BACK, FRONT] = [-48, 43, -66.5, 69];
const CUT = 9;
/** 木樑的底與頂、屋頂板的底與頂。 */
const [GIRDER, GIRDER_TOP, CEILING, ROOF] = [16.5, 17.9, 19.5, 20];
const LINTEL = 10.5;

const BRICK = 0xb06a52;
const PAINTED = 0xe3ddcf;
const WOOD = 0x7d5a3a;
const SIDES: readonly BoxFace[] = ['front', 'back', 'left', 'right'];

/** 四面的外牆、儲藏室、候車室、入口旁邊的牆垛。 */
const WALLS: readonly BuildingBlock[] = [
  { x0: -50, x1: 45, back: -69, front: BACK, top: CEILING },
  { x0: -50, x1: LEFT, back: BACK, front: FRONT, top: CEILING },
  { x0: RIGHT, x1: 45, back: BACK, front: FRONT, top: CEILING },
  { x0: LEFT, x1: -26, back: 50, front: 52, top: CEILING },
  { x0: LEFT, x1: -26, back: 67, front: FRONT, top: CEILING },
  { x0: -28, x1: -26, back: 52, front: 67, top: CEILING },
  { x0: -12, x1: 29, back: 50, front: 52, top: CEILING },
  { x0: -12, x1: 29, back: 67, front: FRONT, top: CEILING },
  { x0: -12, x1: -10, back: 52, front: 67, top: CEILING },
  { x0: 27, x1: 29, back: 52, front: 67, top: CEILING },
  { x0: 42, x1: RIGHT, back: 50, front: FRONT, top: CEILING },
];
/** 兩扇大門上面的牆。 */
const LINTELS: readonly BuildingBlock[] = [
  { x0: -26, x1: -12, back: 67, front: FRONT, base: LINTEL, top: CEILING },
  { x0: 29, x1: 42, back: 67, front: FRONT, base: LINTEL, top: CEILING },
];
/** 正中間的改裝店：矮磚牆，上面是玻璃窗，沒有天花板。 */
const SHOP = { x0: 10, x1: 28, back: -28, front: 30, sill: 3.4, top: CUT } as const;
const SHOP_WALLS: readonly BuildingBlock[] = [
  { x0: 10, x1: 28, back: -28, front: -27, top: SHOP.sill },
  { x0: 10, x1: 11, back: -27, front: 30, top: SHOP.sill },
  { x0: 27, x1: 28, back: -27, front: 30, top: SHOP.sill },
  { x0: 11, x1: 27, back: 29, front: 30, top: SHOP.top },
];

/** 店外面靠著牆的輪胎架。 */
const TYRE_RACK: BuildingBlock = { x0: 12, x1: 22, back: -31, front: SHOP.back, top: 4.6 };

/** 木柱：底下 3 ft 是 2 ft 見方的水泥座。 */
const POSTS = [
  ...[-30, -8, 10, 28].map((x) => ({ x, z: -51 })),
  ...[-27, -9, 9, 27, 45].map((z) => ({ x: -30, z })),
  ...[-27, -9, 9, 27].map((z) => ({ x: -8, z })),
];
const FOOT = 3;
/** 東西向的木樑；最南邊的一根只到西邊那排柱子。 */
const GIRDERS: readonly BuildingBlock[] = [
  ...[-51, -27, -9, 9, 27].map((z) => ({ x0: LEFT, x1: RIGHT, z })),
  { x0: LEFT, x1: -29, z: 45 },
].map(({ x0, x1, z }) => ({ x0, x1, back: z - 0.5, front: z + 0.5, base: GIRDER, top: GIRDER_TOP }));

/** 兩排天窗在兩條走道上面，每兩根樑中間一片。 */
const SKYLIGHT_X = [[-24, -14], [30.5, 40.5]] as const;
const SKYLIGHT_Z = [[-63.5, -54.5], [-46, -32], [-24, -12], [-6, 6], [12, 24], [31, 45], [53, 66]] as const;
/** 屋頂板：天窗以外的地方。 */
const DECK: readonly BuildingBlock[] = [
  ...[[-50, -24], [-14, 30.5], [40.5, 45]].map(([x0 = 0, x1 = 0]) => ({ x0, x1, back: -69, front: FRONT, base: CEILING, top: ROOF })),
  ...SKYLIGHT_X.flatMap(([x0, x1]) =>
    [...SKYLIGHT_Z, [FRONT, FRONT] as const].map(([z], index) => ({ x0, x1, back: SKYLIGHT_Z[index - 1]?.[1] ?? -69, front: z, base: CEILING, top: ROOF })),
  ),
];
/** 北牆的高窗。 */
const WINDOWS = [-39, -22, -3, 15, 33].map((x) => ({ x0: x - 5, x1: x + 5, y0: 9.6, y1: 15.6 }));

/** 隔壁的房子：只從上面看得到屋頂。 */
const NEIGHBOURS: readonly BuildingBlock[] = [
  { x0: -140, x1: -50.4, back: -110, front: FRONT, top: 8.5 },
  { x0: 45.4, x1: 140, back: -110, front: FRONT, top: 8.5 },
  { x0: -50.4, x1: 45.4, back: -110, front: -69.4, top: 8.5 },
];

/** 陽光從天窗斜斜照進來，落在地上的一塊一塊往北、往東挪多少。 */
const TO_SUN = directionToSun(degToRad(sunAzimuthDeg('clear', 'w3_l04')), degToRad(WEATHER_PRESETS.clear.sun.elevationDeg));
const SUN_SHIFT = { x: (-TO_SUN.x / TO_SUN.y) * CEILING, z: (-TO_SUN.z / TO_SUN.y) * CEILING };
const SKY = 0xdfe9ff;

/** 擋光的盒子：與畫出來的一樣大。 */
export const BRICK_GARAGE_SOLIDS: readonly BuildingBlock[] = [
  ...WALLS,
  ...LINTELS,
  ...SHOP_WALLS,
  TYRE_RACK,
  ...GIRDERS,
  ...DECK,
  ...POSTS.flatMap(({ x, z }) => [
    { x0: x - 1, x1: x + 1, back: z - 1, front: z + 1, top: FOOT },
    { x0: x - 0.55, x1: x + 0.55, back: z - 0.55, front: z + 0.55, base: FOOT, top: GIRDER },
  ]),
];
export const BRICK_GARAGE_LIGHTS: readonly LightPanel[] = [
  // 天窗與高窗外面的天空。
  ...SKYLIGHT_X.flatMap(([x0, x1]) =>
    SKYLIGHT_Z.map(([z0, z1]): LightPanel => ({ at: [(x0 + x1) / 2, CEILING - 0.2, (z0 + z1) / 2], facing: 'down', size: [x1 - x0, z1 - z0], color: SKY, strength: ((x1 - x0) * (z1 - z0)) / 50 })),
  ),
  ...WINDOWS.map(({ x0, x1, y0, y1 }): LightPanel => ({ at: [(x0 + x1) / 2, (y0 + y1) / 2, BACK + 0.2], facing: 180, size: [x1 - x0, y1 - y0], color: SKY, strength: 1.4 })),
  // 照在地上的陽光反射回來。
  ...SKYLIGHT_X.flatMap(([x0, x1]) =>
    SKYLIGHT_Z.filter(([z0]) => z0 + SUN_SHIFT.z > BACK).map(([z0, z1]): LightPanel => ({ at: [(x0 + x1) / 2 + SUN_SHIFT.x, 0.1, (z0 + z1) / 2 + SUN_SHIFT.z], facing: 'up', size: [x1 - x0, z1 - z0], color: 0xffd9a8, strength: 1 })),
  ),
  // 改裝店裡暖黃的吊燈；候車室的窗。
  ...[-20, -6, 8, 22].map((z): LightPanel => ({ at: [19, 10.4, z], facing: 'down', size: [1.4, 1.4], color: 0xffbf72, strength: 3 })),
  { at: [6, 5.6, 49.8], facing: 0, size: [9, 4], color: 0xffd9a0, strength: 0.5 },
];

const at = ({ x0, x1, back, front, base = 0, top }: BuildingBlock, color: number, ...faces: readonly BoxFace[]): BufferGeometry =>
  only(block(x0, x1, base, top, back, front, color), ...faces);

/** 木柱在 CUT 以下的部分；上面的跟著屋頂。 */
function createPosts(): Group {
  const shape = mergeGeometries([
    only(block(-1, 1, 0, FOOT, -1, 1, 0xd2ccbe), ...SIDES, 'up'),
    only(block(-1.02, 1.02, 1, 2, -1.02, 1.02, 0xc9a02a), ...SIDES),
    only(block(-0.55, 0.55, FOOT, CUT, -0.55, 0.55, WOOD), ...SIDES, 'up'),
  ]);
  const posts = new InstancedMesh(shape.scale(ftToM(1), ftToM(1), ftToM(1)), createScenerySurface('concrete', { color: 0xffffff, parameters: { vertexColors: true } }), POSTS.length);
  posts.name = 'garagePosts';
  posts.castShadow = true;
  posts.receiveShadow = true;
  POSTS.forEach(({ x, z }, index) => {
    posts.setMatrixAt(index, new Matrix4().setPosition(ftToM(x), 0, ftToM(z)));
  });
  const group = new Group();
  group.add(posts);
  registerOccluders(
    group,
    POSTS.map(({ x, z }, index) => ({
      boxes: [occluderBox({ x: ftToM(x), y: ftToM(CUT / 2), z: ftToM(z) }, { x: ftToM(2), y: ftToM(CUT), z: ftToM(2) })],
      parts: [{ mesh: posts, index }],
      passable: true,
    })),
  );
  return group;
}

/** CUT 以下的牆：靠車道的那幾面下半截漆白。 */
function lowerWalls(parts: Parts): void {
  for (const wall of WALLS) {
    parts.brick.push(at({ ...wall, top: 4 }, PAINTED, ...SIDES), at({ ...wall, base: 4, top: CUT }, BRICK, ...SIDES));
    parts.trim.push(at({ ...wall, top: CUT }, 0x4a261d, 'up'));
  }
  for (const wall of SHOP_WALLS) {
    parts.brick.push(at(wall, BRICK, ...SIDES, 'up'));
  }
  parts.matte.push(at(TYRE_RACK, 0x23262a, ...SIDES, 'up'));
  for (const roof of NEIGHBOURS) {
    parts.gravel.push(at(roof, 0x8b8780, ...SIDES, 'up'));
  }
}

/** 改裝店的玻璃窗：每 2 ft 一根黑鐵條。 */
function shopWindows(parts: Parts): void {
  const { x0, x1, back, front, sill, top } = SHOP;
  const bars = (line: BuildingBlock): void => void parts.trim.push(at(line, 0x23282a, ...SIDES, 'up', 'down'));
  for (let z = back + 0.5; z < front; z += 2) {
    [x0 + 0.5, x1 - 0.5].forEach((x) => bars({ x0: x - 0.08, x1: x + 0.08, back: z - 0.08, front: z + 0.08, base: sill, top }));
  }
  for (let x = x0 + 0.5; x < x1; x += 2.125) {
    bars({ x0: x - 0.08, x1: x + 0.08, back: back + 0.42, front: back + 0.58, base: sill, top });
  }
  for (const y of [sill, 5.2, 7.1, top - 0.16]) {
    [x0 + 0.5, x1 - 0.5].forEach((x) => bars({ x0: x - 0.08, x1: x + 0.08, back: back + 0.5, front: front - 1, base: y, top: y + 0.16 }));
    bars({ x0: x0 + 0.5, x1: x1 - 0.5, back: back + 0.42, front: back + 0.58, base: y, top: y + 0.16 });
  }
}

function overhead(parts: Parts): void {
  for (const wall of [...WALLS.map((wall) => ({ ...wall, base: CUT })), ...LINTELS]) {
    parts.brick.push(at(wall, BRICK, ...SIDES, 'down'));
  }
  for (const girder of GIRDERS) {
    parts.matte.push(at(girder, WOOD, 'front', 'back', 'down'));
  }
  for (const { x, z } of POSTS) {
    parts.matte.push(at({ x0: x - 0.55, x1: x + 0.55, back: z - 0.55, front: z + 0.55, base: CUT, top: GIRDER }, WOOD, ...SIDES));
  }
  for (const deck of DECK) {
    parts.matte.push(at(deck, 0x8a6a48, ...SIDES, 'up', 'down'));
  }
  for (const [x0, x1] of SKYLIGHT_X) {
    for (const [z0, z1] of SKYLIGHT_Z) {
      parts.inside.push(glowing(at({ x0, x1, back: z0, front: z1, base: CEILING + 0.3, top: ROOF }, 0xffffff, 'down'), [2.3, 2.5, 2.8]));
      const rows = Math.round((z1 - z0) / 4.5);
      const bar = (line: BuildingBlock): void => void parts.trim.push(at({ ...line, base: CEILING + 0.18, top: CEILING + 0.3 }, 0x3a3f3c, ...SIDES, 'down'));
      for (let row = 0; row <= rows; row += 1) {
        const z = z0 + ((z1 - z0) * row) / rows;
        bar({ x0, x1, back: z - 0.06, front: z + 0.06, top: 0 });
      }
      for (let column = 0; column <= 3; column += 1) {
        const x = x0 + ((x1 - x0) * column) / 3;
        bar({ x0: x - 0.06, x1: x + 0.06, back: z0, front: z1, top: 0 });
      }
    }
  }
  for (const { x0, x1, y0, y1 } of WINDOWS) {
    parts.inside.push(glowing(at({ x0, x1, back: BACK, front: BACK + 0.06, base: y0, top: y1 }, 0xffffff, 'front'), [1.9, 2.1, 2.4]));
  }
  for (const z of [-20, -6, 8, 22]) {
    parts.trim.push(at({ x0: 18.3, x1: 19.7, back: z - 0.7, front: z + 0.7, base: 10.5, top: 11 }, 0x2c4a3c, ...SIDES, 'up'));
    parts.inside.push(glowing(at({ x0: 18.4, x1: 19.6, back: z - 0.6, front: z + 0.6, base: 10.4, top: 10.5 }, 0xffffff, 'down'), [3, 2.3, 1.3]));
  }
}

/** 一百年的水泥地。 */
function createFloor(): Mesh {
  const [wide, deep] = [RIGHT - LEFT, FRONT - BACK];
  const floor = new Mesh(
    new PlaneGeometry(ftToM(wide), ftToM(deep)).rotateX(-Math.PI / 2).translate(ftToM((LEFT + RIGHT) / 2), ftToM(SLAB_LIFT_FT), ftToM((BACK + FRONT) / 2)),
    createScenerySurface('concrete', { color: 0x8d867c, overlays: { dirt: 0.5, oil: 0.7, tireMarks: 0.6 } }),
  );
  floor.name = 'garageFloor';
  floor.castShadow = true;
  floor.receiveShadow = true;
  return floor;
}

export function createBrickGarage(options: BuildingOptions): Group {
  const building = new Group();
  building.name = 'brickGarage';
  const room = createParts();
  const roof = createParts();
  lowerWalls(room);
  shopWindows(room);
  room.inside.push(glowing(at({ x0: 1.5, x1: 10.5, back: 49.96, front: 50, base: 3.6, top: 7.6 }, 0xffffff, 'back'), [1.5, 1.2, 0.8]));
  overhead(roof);
  building.add(
    createFloor(),
    // 店比 9 ft 高一點：鏡頭不會抬高到店的上面去，隔著店的牆看車。
    assembleBuilding('garageRoom', room, { ...options, blocks: [...WALLS, { ...SHOP, top: SHOP.top + 1 }] }),
    createPosts(),
    // 鏡頭一高過木樑的底面就看穿。
    assembleBuilding('garageRoof', roof, { ...options, blocks: [{ x0: -50, x1: 45, back: -69, front: FRONT, base: GIRDER - 0.2, top: ROOF }], roof: true }),
  );
  return building;
}
