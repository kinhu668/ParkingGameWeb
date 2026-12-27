// 3-1 市中心的公共停車場（docs/web-rollout-plan.md §10）。用關卡的座標（英尺）與真的高度：街與入口是 0，
// z = 0 以北停車的那半層是 5 ft，中間是坡道。CUT（矮牆是 BEAM）以上是一組（roof）：鏡頭低於樑看得到整個室內，
// 高過樑就整組看穿，像剖開的模型。
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Group, InstancedMesh, Matrix4, Vector3, type BufferGeometry, type Mesh } from 'three';
import { ftToM } from '../core/units';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { LightPanel } from '../render/lightBake';
import { glowing } from './interiorKit';
import { occluderBox, registerOccluders } from './occluders';
import { block, only, polygons, strip, type BoxFace } from './partShapes';
import { SLAB_LIFT_FT } from './paving';
import { assembleBuilding, createParts, type BuildingBlock, type BuildingOptions, type Parts } from './storefrontKit';

/** 整棟的外緣、停車那半層的內側、車道口的一半。 */
const [LEFT, RIGHT, BACK, FRONT] = [-61, 33, -69, 90];
const DOOR = 13;
const RISE = 5;
/** 前半棟的牆在這裡剖開；樑的底、天花板、樓板的頂。 */
const [CUT, BEAM, CEILING, SLAB] = [9.6, 13.4, 15.2, 16];
/** 門楣的底。 */
const LINTEL = 11.5;
/** 坡道：從南往北的 z 與高度，頭尾各 10 ft 是一半的坡度。 */
const RAMP = [
  [45.7, 0],
  [35.7, 0.7],
  [10, 4.3],
  [0, RISE],
] as const;
/** 往樓上的坡道：從停車的那半層往南再上一層半。 */
const UP_FOOT = -41;
const UP_TOP = [42, 15.25] as const;
const upAt = (z: number): number => RISE + ((z - UP_FOOT) / (UP_TOP[0] - UP_FOOT)) * (UP_TOP[1] - RISE);

const CONCRETE = 0xb3aea2;
const INSIDE = 0xc4c0b6;
const BLUE = 0x1f4f86;
const YELLOW = 0xd9a516;
const CAP = 0x4b4a47;
const SIDES: readonly BoxFace[] = ['front', 'back', 'left', 'right'];

/** 前半棟：車道兩邊的房間（店面、儲藏室、大廳、電梯）。 */
const ROOMS: readonly BuildingBlock[] = [
  { x0: -33, x1: -DOOR, back: 0, front: FRONT, top: CEILING },
  { x0: LEFT, x1: -33, back: UP_TOP[0], front: FRONT, top: CEILING },
  { x0: DOOR, x1: RIGHT, back: 0, front: FRONT, top: CEILING },
];
/** 北邊與西邊（往樓上的坡道外側）的牆頂到天花板；東邊與車位前面是 3 ft 7 in 的矮牆。鏡頭越不過頂到天花板的牆，擋鏡頭的塊再高一點。 */
const HIGH_WALLS: readonly BuildingBlock[] = [
  { x0: LEFT, x1: RIGHT, back: BACK, front: -67, top: CEILING },
  { x0: LEFT, x1: -59, back: -67, front: UP_TOP[0], top: CEILING },
];
const LOW_WALLS: readonly BuildingBlock[] = [
  { x0: 31, x1: RIGHT, back: -67, front: 0, top: 8.6 },
  { x0: -33, x1: -31, back: -37, front: 0, base: 4, top: 8.6 },
  { x0: -33, x1: -DOOR, back: UP_FOOT, front: -37, base: 4, top: 8.6 },
];
/** 柱子站在牆的那條線上，兩格一根；樑跨過整個停車層。 */
const COLUMN_Z = [-1, -19, -37, -55];
const COLUMNS: readonly BuildingBlock[] = COLUMN_Z.flatMap((z) => [-33, 31].map((x0) => ({ x0, x1: x0 + 2, back: z - 1, front: z + 1, base: RISE, top: BEAM })));
const BEAMS: readonly BuildingBlock[] = COLUMN_Z.map((z) => ({ x0: z < UP_FOOT ? -59 : -33, x1: RIGHT, back: z - 0.8, front: z + 0.8, base: BEAM, top: CEILING }));
const LINTEL_WALL: BuildingBlock = { x0: -DOOR, x1: DOOR, back: 88.4, front: FRONT, base: LINTEL, top: CEILING };
/** 天花板：停車層、車道上面。 */
const CEILINGS: readonly BuildingBlock[] = [
  { x0: LEFT, x1: RIGHT, back: BACK, front: UP_FOOT, base: CEILING, top: SLAB },
  { x0: -33, x1: RIGHT, back: UP_FOOT, front: 0, base: CEILING, top: SLAB },
  { x0: -DOOR, x1: DOOR, back: 0, front: 88.4, base: CEILING, top: SLAB },
];
/** 票亭島、票亭、取票機。 */
const ISLAND: BuildingBlock = { x0: -2, x1: 2, back: 48, front: 84, top: 0.5 };
const BOOTH: BuildingBlock = { x0: -1.6, x1: 1.6, back: 70, front: 79, base: 0.5, top: 8.4 };
const MACHINES: readonly BuildingBlock[] = [
  { x0: 1.1, x1: 1.95, back: 61, front: 62.6, base: 0.5, top: 4.8 },
  { x0: -1.95, x1: -1.1, back: 60, front: 61.6, base: 0.5, top: 4.8 },
];

/** 限高桿吊在門楣前面。 */
const CLEARANCE_BAR: BuildingBlock = { x0: 2.4, x1: 12.6, back: 92.05, front: 92.55, base: 8.17, top: 8.7 };

/** 地板：入口的平地、坡道、停車的那半層、往樓上的坡道看得到的一段。 */
const FLOORS: readonly (readonly [x0: number, x1: number, points: readonly (readonly [number, number])[]])[] = [
  [-DOOR, DOOR, [[FRONT, SLAB_LIFT_FT], [45.7, SLAB_LIFT_FT]]],
  [-DOOR, DOOR, RAMP],
  [-31, 31, [[0, RISE], [-67, RISE]]],
  [-33, -31, [[UP_FOOT, RISE], [-67, RISE]]],
  [-59, -33, [UP_TOP, [UP_FOOT, RISE], [-67, RISE]]],
];

/** 樓上：四層開放的停車層與頂樓的矮牆。 */
const STOREY = 10.25;
const STOREYS = [0, 1, 2, 3].map((level) => 13 + STOREY * level);
const TOP = 13 + STOREY * 4 + 3.8;
const TOWER: BuildingBlock = { x0: 16, x1: 34, back: 80, front: 91.4, base: LINTEL, top: 60 };

/** 沿著坡道把一塊切開：每一段照那裡的地面多高放低（props/occluders.ts 的 lowerBoxes）。 */
const alongRamp = (wall: BuildingBlock): BuildingBlock[] => {
  const cuts = [wall.back, ...[0, 10, 22.85, 35.7, 45.7].filter((z) => z > wall.back && z < wall.front), wall.front];
  return cuts.slice(1).map((front, index) => ({ ...wall, back: cuts[index] ?? wall.back, front }));
};

/** 斜的地板底下：一階一階的實心塊，頂面在地板底下。 */
const under = (x0: number, x1: number, z0: number, z1: number, height: (z: number) => number): BuildingBlock[] =>
  Array.from({ length: Math.ceil((z1 - z0) / 6) }, (_, index) => {
    const [back, front] = [z0 + 6 * index, Math.min(z0 + 6 * index + 6, z1)];
    return { x0, x1, back, front, top: Math.max(Math.min(height(back), height(front)) - 0.05, 0.01) };
  });
const rampAt = (z: number): number => {
  const next = RAMP.findIndex(([at]) => at <= z);
  const [[z0, y0], [z1, y1]] = [RAMP[next - 1] ?? RAMP[0], RAMP[next] ?? RAMP[3]];
  return z0 === z1 ? y0 : y0 + ((z0 - z) / (z0 - z1)) * (y1 - y0);
};

/** 擋光的盒子：與畫出來的一樣大。 */
export const PUBLIC_GARAGE_SOLIDS: readonly BuildingBlock[] = [
  ...ROOMS,
  ...HIGH_WALLS,
  ...LOW_WALLS,
  ...COLUMNS,
  ...BEAMS,
  LINTEL_WALL,
  ...CEILINGS,
  ISLAND,
  BOOTH,
  ...MACHINES,
  { x0: LEFT, x1: RIGHT, back: -67, front: 0, top: RISE - 0.05 },
  ...under(-DOOR, DOOR, 0, 45.7, rampAt),
  ...under(-59, -33, UP_FOOT, UP_TOP[0], upAt),
  // 往樓上那條坡道的頂：再上一層的坡道。
  ...under(LEFT, -33, UP_FOOT, UP_TOP[0], (z) => upAt(z) + STOREY + 1).map((slab) => ({ ...slab, base: slab.top - 1 })),
];

const TUBE_Y = 14.6;
/** 日光燈：停車層的走道兩側、車道的正中間。 */
const TUBES = [...[-10, -28, -46].flatMap((z) => [-11, 11].map((x) => ({ x, z }))), ...[14, 32, 50, 68, 84].map((z) => ({ x: 0, z }))];
export const PUBLIC_GARAGE_LIGHTS: readonly LightPanel[] = [
  ...TUBES.map(({ x, z }): LightPanel => ({ at: [x, TUBE_Y - 0.15, z], facing: 'all', size: [8, 0.4], color: 0xe8efff, strength: 1.6 })),
  // 照進門口的陽光從地上反射回來。
  { at: [-2, 0.1, 85.5], facing: 'up', size: [22, 6], color: 0xffe2b8, strength: 1.6 },
];

const at = ({ x0, x1, back, front, base = 0, top }: BuildingBlock, color: number, ...faces: readonly BoxFace[]): BufferGeometry =>
  only(block(x0, x1, base, top, back, front, color), ...faces);

function createFloor(): Mesh {
  const parts = createParts();
  parts.stone.push(...FLOORS.map(([x0, x1, points]) => strip(x0, x1, points, 0xffffff)));
  const floor = assembleBuilding('publicGarageFloor', parts, { detail: 'low', lampsLit: false, blocks: [] }).children[0] as Mesh;
  floor.material = createScenerySurface('concrete', { color: 0x9a968c, overlays: { dirt: 0.45, oil: 0.6, tireMarks: 0.7 } });
  floor.removeFromParent();
  floor.name = 'publicGarageFloor';
  return floor;
}

/** 剖面以下：牆、矮牆、柱子、票亭島、閘桿、限高桿、鐵鍊。 */
function room(parts: Parts): void {
  for (const wall of ROOMS) {
    parts.stone.push(at({ ...wall, top: CUT }, CONCRETE, ...SIDES));
    parts.trim.push(at({ ...wall, base: CUT - 0.1, top: CUT }, CAP, 'up'));
  }
  parts.stone.push(...HIGH_WALLS.map((wall) => at({ ...wall, top: BEAM }, INSIDE, ...SIDES)), ...LOW_WALLS.map((wall) => at(wall, INSIDE, ...SIDES, 'up')));
  // 往樓上的坡道側面：高過矮牆的一段。
  parts.stone.push(polygons([[new Vector3(-33, 4, 0), new Vector3(-33, 4, UP_FOOT), new Vector3(-33, RISE, UP_FOOT), new Vector3(-33, upAt(0), 0)]], INSIDE));
  parts.stone.push(at(ISLAND, 0xaaa69b, 'up'));
  parts.trim.push(at(ISLAND, YELLOW, ...SIDES), at(BOOTH, 0xd6d4ca, ...SIDES, 'up'), at({ x0: -1.63, x1: 1.63, back: 71, front: 78, base: 3.7, top: 7.4 }, 0x28323c, ...SIDES));
  parts.trim.push(...MACHINES.map((machine) => at(machine, BLUE, ...SIDES, 'up')));
  const post = (x0: number, x1: number, z: number, y0: number, y1: number, color: number): void => void parts.trim.push(at({ x0, x1, back: z - 0.25, front: z + 0.25, base: y0, top: y1 }, color, ...SIDES, 'up', 'down'));
  // 入口的閘桿抬起來、出口的放下來。
  post(1.35, 1.9, 55.25, 0.5, 3.6, YELLOW);
  post(1.5, 1.8, 55.25, 3.6, 11.5, 0xf2efe6);
  post(-1.9, -1.35, 54.25, 0.5, 3.6, YELLOW);
  post(-11.5, -1.9, 54.25, 3, 3.4, 0xf2efe6);
  // 往樓上的坡道：三根桿子、兩道鐵鍊。
  for (const z of [-66, -54, -42]) {
    post(-32.2, -31.8, z, RISE, 8.4, YELLOW);
  }
  for (const y of [6.5, 7.7]) {
    parts.trim.push(at({ x0: -32.06, x1: -31.94, back: -66, front: -42, base: y, top: y + 0.12 }, YELLOW, ...SIDES, 'up', 'down'));
  }
  // 防火巷對面：後半段很低，早上的太陽才照得進來。
  parts.brick.push(at({ x0: 56, x1: 110, back: -75, front: 45, top: 20 }, 0xa0644e, ...SIDES, 'up'));
}

/** 柱子一根一根淡掉，不擋著看車。 */
function createColumns(): InstancedMesh {
  const [high, wide] = [BEAM - RISE, 2];
  const shape = mergeGeometries([
    only(block(-1, 1, 0, high, -1, 1, INSIDE), ...SIDES),
    only(block(-1.03, 1.03, 0, 3.7, -1.03, 1.03, BLUE), ...SIDES, 'up'),
  ]);
  const columns = new InstancedMesh(shape.scale(ftToM(1), ftToM(1), ftToM(1)), createScenerySurface('concrete', { color: 0xffffff, parameters: { vertexColors: true } }), COLUMNS.length);
  columns.name = 'publicGarageColumns';
  columns.castShadow = true;
  columns.receiveShadow = true;
  registerOccluders(
    columns,
    COLUMNS.map(({ x0, back }, index) => {
      const [x, z] = [ftToM(x0 + 1), ftToM(back + 1)];
      columns.setMatrixAt(index, new Matrix4().setPosition(x, ftToM(RISE), z));
      return { boxes: [occluderBox({ x, y: ftToM(RISE + high / 2), z }, { x: ftToM(wide), y: ftToM(high), z: ftToM(wide) })], parts: [{ mesh: columns, index }], passable: true };
    }),
  );
  return columns;
}

/** 剖面以上。 */
function overhead(parts: Parts, options: BuildingOptions): void {
  parts.trim.push(at(CLEARANCE_BAR, YELLOW, ...SIDES, 'up', 'down'));
  // 外面 13 ft 以上是樓上的矮牆，裡面一直到天花板。
  for (const wall of ROOMS) {
    parts.stone.push(at({ ...wall, base: CUT, top: 13 }, CONCRETE, 'front'), at({ ...wall, base: CUT }, CONCRETE, 'left', 'right', 'back'));
  }
  parts.stone.push(...HIGH_WALLS.map((wall) => at({ ...wall, base: BEAM }, INSIDE, ...SIDES)));
  // 往樓上的坡道兩邊：天花板以上跟著坡道的頂。
  for (const x of [-59, -33]) {
    parts.stone.push(polygons([[new Vector3(x, CEILING, UP_FOOT), new Vector3(x, CEILING, UP_TOP[0]), new Vector3(x, upAt(UP_TOP[0]) + STOREY, UP_TOP[0])]], INSIDE, new Vector3(x + Math.sign(x + 46), CEILING, 0)));
  }
  parts.inside.push(glowing(at({ x0: -59, x1: -33, back: UP_TOP[0], front: UP_TOP[0] + 0.1, base: UP_TOP[1], top: UP_TOP[1] + STOREY }, 0xffffff, 'back'), [0.05, 0.055, 0.06]));
  parts.stone.push(at({ ...LINTEL_WALL, top: 13 }, CONCRETE, ...SIDES, 'down'), at({ ...LINTEL_WALL, front: 89, top: CEILING }, CONCRETE, 'back'));
  parts.stone.push(...BEAMS.map((beam) => at(beam, INSIDE, 'front', 'back', 'down')), ...CEILINGS.map((slab) => at(slab, 0xd0ccc2, 'down')));
  // 往樓上那條坡道的上面是再上一層的坡道底面。
  parts.stone.push(polygons([[new Vector3(-59, upAt(42) + STOREY, 42), new Vector3(-59, CEILING, UP_FOOT), new Vector3(-33, CEILING, UP_FOOT), new Vector3(-33, upAt(42) + STOREY, 42)]], 0xd0ccc2));
  for (const { x, z } of TUBES) {
    parts.inside.push(glowing(block(x - 4, x + 4, TUBE_Y - 0.1, TUBE_Y + 0.1, z - 0.2, z + 0.2, 0xffffff), options.lampsLit ? [2.6, 2.7, 2.9] : [0.5, 0.5, 0.5]));
    parts.trim.push(at({ x0: x - 4.1, x1: x + 4.1, back: z - 0.35, front: z + 0.35, base: TUBE_Y + 0.1, top: TUBE_Y + 0.35 }, 0xe6e6e2, ...SIDES, 'up'));
  }
  // 樓上四層：外圈的矮牆與柱子，裡面是暗的。
  for (const y of [...STOREYS, TOP - 3.8]) {
    parts.stone.push(at({ x0: LEFT, x1: RIGHT, back: BACK, front: FRONT, base: y, top: y + 3.8 }, 0xbab4a8, ...SIDES, 'up'));
  }
  for (const y of STOREYS) {
    parts.inside.push(glowing(at({ x0: LEFT + 6, x1: RIGHT - 6, back: BACK + 6, front: FRONT - 8, base: y + 3.8, top: y + STOREY }, 0xffffff, ...SIDES), [0.05, 0.055, 0.065]));
    for (let x = LEFT; x < 14; x += 18.5) {
      parts.stone.push(...[FRONT - 2, BACK].map((back) => at({ x0: x, x1: x + 1.8, back, front: back + 2, base: y + 3.8, top: y + STOREY }, 0xa8a296, ...SIDES)));
    }
    for (let z = BACK; z < FRONT - 8; z += 18) {
      parts.stone.push(...[LEFT, RIGHT - 2].map((x0) => at({ x0, x1: x0 + 2, back: z, front: z + 1.8, base: y + 3.8, top: y + STOREY }, 0xa8a296, ...SIDES)));
    }
  }
  parts.stone.push(at(TOWER, 0xc6c0b3, ...SIDES, 'up', 'down'));
  parts.inside.push(glowing(at({ x0: 21, x1: 29, back: 91, front: 91.45, base: 13, top: 57 }, 0xffffff, 'front'), [0.14, 0.2, 0.28]));
  parts.trim.push(at({ x0: DOOR + 0.4, x1: DOOR + 1.6, back: 91.5, front: 98, base: 18, top: 44 }, BLUE, ...SIDES, 'up', 'down'));
}

export function createPublicGarage(options: BuildingOptions): Group {
  const building = new Group();
  building.name = 'publicGarage';
  const [below, above] = [createParts(), createParts()];
  room(below);
  overhead(above, options);
  building.add(
    createFloor(),
    createColumns(),
    assembleBuilding('garageRoom', below, {
      ...options,
      blocks: [...ROOMS.map((wall) => ({ ...wall, top: BEAM })).flatMap(alongRamp), ...HIGH_WALLS.map((wall) => ({ ...wall, top: BEAM + 2 })), { ...BOOTH, base: 0, top: 10 }],
    }),
    // 鏡頭一高過樑的底面就看穿。
    assembleBuilding('garageRoof', above, {
      ...options,
      blocks: [
        ...ROOMS.map((wall) => ({ ...wall, base: CUT, top: BEAM })).flatMap(alongRamp),
        ...alongRamp({ x0: LEFT, x1: RIGHT, back: BACK, front: FRONT, base: BEAM, top: TOP }),
        { ...LINTEL_WALL, top: BEAM },
        CLEARANCE_BAR,
        { ...TOWER, back: FRONT },
        { x0: DOOR + 0.4, x1: DOOR + 1.6, back: FRONT, front: 98, base: 18, top: 44 },
      ],
      roof: true,
    }),
  );
  return building;
}
