// 1-6 電影院架空的影廳：樓下停車（cinemaParking.ts：柱子、頂棚、海報牆、樓梯間），樓上是沒有窗戶的影廳。
// 用關卡的座標（英尺），y = 0 是柏油。
import { InstancedMesh, Group, Matrix4, Vector3, CylinderGeometry, type BufferGeometry } from 'three';
import { ftToM } from '../core/units';
import { signText } from '../level/environmentSigns';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { LightPanel } from '../render/lightBake';
import type { VehicleDetail } from '../render/quality';
import { halfRound, IVORY, neonHalo, neonTube, outOf, OXBLOOD, sweep, type Station } from './cinemaKit';
import { ceiling, columnGeometry, posterWall, stairTower } from './cinemaParking';
import { tinted } from './lotProps';
import { MOVIES, type MovieTitle } from './moviePosters';
import { occluderBox, registerOccluders } from './occluders';
import { block, only } from './partShapes';
import { airConditioner, assembleBuilding, createParts, joint, panel, roofVent, shell, type BuildingBlock, type BuildingOptions, type Parts } from './storefrontKit';
import { shade } from './victorianHouse';

const SOFFIT = 10.5;
const COLUMNS = [37, 9, -20, -49, -60.17].flatMap((x) => [-16.5, -32].map((z) => ({ x, z })));
/** 樓梯間的東牆比碰撞盒退後一點：管子與欄板才放得下。 */
const TOWER: BuildingBlock = { x0: -84, x1: -61.4, back: -39, front: -17.2, top: SOFFIT };
const WALLS: readonly BuildingBlock[] = [{ x0: -84, x1: 38, back: -120, front: -39, top: SOFFIT }, TOWER];
const UPPER: BuildingBlock = { x0: -84, x1: 38, back: -120, front: -13, base: SOFFIT, top: 42 };

/** 牆上的海報燈箱，由西到東；頂棚下的三排 8 ft 日光燈（z、從哪一支開始、隔幾支）。 */
const POSTERS_X = Array.from({ length: 9 }, (_, index) => -52 + 10.4 * index);
const TUBES = [
  { z: -14.4, from: 0, every: 1 },
  { z: -24, from: 0, every: 1 },
  { z: -35, from: 1, every: 2 },
].flatMap(({ z, from, every }) => Array.from({ length: 8 }, (_, index) => ({ x: -54 + 12.1 * index, z })).filter((_, index) => index % every === from));
/** 樓板邊緣的霓虹線：南面一整條，轉過東邊的角到大廳為止。 */
const SLAB_NEON = { y: 11.5, out: 0.24 } as const;
/** 牆上的三道流線往東頂到第三支直鰭。 */
const STREAMLINE_EAST_X = 27.4;
/** 樓梯間南面：門、壁燈、玻璃磚窗。 */
const STAIR = { door: -64.6, lamp: -68.6, window: [-79, -72] } as const;

/** 擋光的盒子：與畫出來的一樣大。 */
export const CINEMA_HALL_SOLIDS: readonly BuildingBlock[] = [
  ...WALLS,
  UPPER,
  ...COLUMNS.map(({ x, z }) => ({ x0: x - 1, x1: x + 1, back: z - 1, front: z + 1, top: SOFFIT })),
];
/** 燈具在這些位置。 */
export const CINEMA_HALL_LIGHTS: readonly LightPanel[] = [
  ...TUBES.map(({ x, z }): LightPanel => ({ at: [x, SOFFIT - 0.5, z], facing: 'down', size: [8, 0.6], color: 0xeef4e6, strength: 1.1, focus: 0.5 })),
  ...POSTERS_X.map((x): LightPanel => ({ at: [x, 5.7, -38.6], facing: 180, size: [4, 5.4], color: 0xffe2b8, strength: 0.3 })),
  // 樓板邊緣的霓虹：往外照街上與底下的車，也往上洗亮牆面。
  { at: [-23, SLAB_NEON.y, -12.7], facing: 180, size: [122, 0.3], color: 0x38e0bc, strength: 1.6 },
  { at: [-23, SLAB_NEON.y + 0.9, -11.5], facing: 'up', size: [122, 0.3], color: 0x38e0bc, strength: 14 },
  { at: [38.3, SLAB_NEON.y, -26], facing: 90, size: [26, 0.3], color: 0x38e0bc, strength: 0.4 },
  // 直鰭上的金色、流線之間的紅色：都往回照在牆上。光只算到 32 ft 高，再往上的牆沿用最上面那一格。
  { at: [24.6, 25, -11], facing: 0, size: [22, 22], color: 0xffa838, strength: 0.6 },
  { at: [(UPPER.x0 + STREAMLINE_EAST_X) / 2, 31.8, -12.4], facing: 0, size: [STREAMLINE_EAST_X - UPPER.x0, 1.6], color: 0xff2a12, strength: 1.5 },
  // 樓梯間：玻璃磚窗、門旁的壁燈。
  { at: [-75.5, 5.6, -16.9], facing: 180, size: [7, 6], color: 0xffc98a, strength: 0.4 },
  { at: [STAIR.lamp, 7.3, -16.7], facing: 180, size: [0.6, 0.6], color: 0xffd9a0, strength: 0.35 },
];

/** 柱子一根一個實例：擋在鏡頭與車之間的那一根自己淡掉。每一根轉 90 度的倍數，刮痕才不會一樣。 */
function createColumns(detail: VehicleDetail): Group {
  const columns = new InstancedMesh(
    columnGeometry(SOFFIT, { detail }).scale(ftToM(1), ftToM(1), ftToM(1)),
    createScenerySurface('concrete', { color: 0xffffff, parameters: { vertexColors: true } }),
    COLUMNS.length,
  );
  columns.name = 'cinemaColumns';
  columns.castShadow = true;
  columns.receiveShadow = true;
  COLUMNS.forEach(({ x, z }, index) => {
    columns.setMatrixAt(index, new Matrix4().makeRotationY((((index * 3) % 4) * Math.PI) / 2).setPosition(ftToM(x), 0, ftToM(z)));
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

// ── 樓上的影廳 ───────────────────────────────────────────────────────────

const WALL_COLOR = 0xc2a98a;
/** 屋頂的高度；女兒牆擋住大部分的機器。 */
const DECK = 37.9;

/** 轉角旁邊的直鰭，越靠近直立的招牌越高；前緣是圓的，鑲一條金色的霓虹。 */
function fins(parts: Parts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const front = UPPER.front;
  for (const [index, top] of [40.6, 38.8, 36.4, 33.4, 29.8, 25.6, 20.8].entries()) {
    const x = 33.9 - index * 3.1;
    const [half, deep] = [0.34, 1.25];
    parts.trim.push(only(block(x - half, x + half, 12.75, top, front, front + deep, IVORY), 'left', 'right', 'up', 'down'));
    parts.trim.push(tinted(new CylinderGeometry(half, half, top - 12.75, low ? 4 : 10, 1, true, -Math.PI / 2, Math.PI).translate(x, (12.75 + top) / 2, front + deep), IVORY));
    parts.trim.push(only(block(x - half - 0.12, x + half + 0.12, top, top + 0.35, front, front + deep + 0.32, OXBLOOD), 'front', 'left', 'right', 'up', 'down'));
    parts.inside.push(neonTube([new Vector3(x, 13.6, front + deep + half + 0.06), new Vector3(x, top - 0.5, front + deep + half + 0.06)], 0.06, 'gold', options));
  }
}

/** 樓板邊緣：上下兩道米白的飾帶夾一條深色的凹槽，槽裡一條海綠色的霓虹，轉過東邊的角。 */
function slabEdge(parts: Parts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const { x0, x1, front } = UPPER;
  const turn = 0.6;
  const steps = low ? 2 : 6;
  const line: Station[] = [
    { x: x0, z: front, nx: 0, nz: 1 },
    ...Array.from({ length: steps + 1 }, (_, index) => {
      const angle = ((index / steps) * Math.PI) / 2;
      return { x: x1 - turn + turn * Math.sin(angle), z: front - turn + turn * Math.cos(angle), nx: Math.sin(angle), nz: Math.cos(angle) };
    }),
    { x: x1, z: -39, nx: 1, nz: 0 },
  ];
  parts.trim.push(
    sweep(line, [[0, SOFFIT], [0.3, SOFFIT], [0.3, SOFFIT + 0.62], [0.02, SOFFIT + 0.7]], IVORY),
    sweep(line, [[0.02, 12.3], [0.3, 12.38], [0.3, 12.95], [0, 13.05]], IVORY),
    sweep(line, [[0.02, SOFFIT + 0.7], [0.02, 12.3]], 0x0d1217),
    sweep(line, halfRound(0.3, SOFFIT + 0.31, 0.07, low ? 2 : 4), OXBLOOD, true),
  );
  const tube = line.map((station) => new Vector3(station.x, SLAB_NEON.y, station.z).addScaledVector(outOf(station), SLAB_NEON.out));
  // 一支管子 12 ft，兩支之間一個小接頭。
  parts.inside.push(neonTube(tube, 0.075, 'sea', options));
  const south = [tube[0] ?? new Vector3(), tube[1] ?? new Vector3()];
  const east = tube.slice(-2);
  parts.inside.push(
    neonHalo(south, 1.05, 'sea', options, new Vector3(0, 0, 1), SLAB_NEON.out - 0.035),
    neonHalo(east, 1.05, 'sea', options, new Vector3(1, 0, 0), SLAB_NEON.out - 0.035),
  );
  for (let x = x0 + 12; !low && x < x1 - 2; x += 12) {
    parts.trim.push(only(block(x - 0.09, x + 0.09, SLAB_NEON.y - 0.1, SLAB_NEON.y + 0.1, front, front + 0.34, 0x20262a), 'front', 'left', 'right', 'up', 'down'));
  }
}

/** 影廳的外牆：大片的灰泥分格、流線的橫條、東邊一排直鰭；屋頂有女兒牆與機器。 */
function auditorium(parts: Parts, options: BuildingOptions): void {
  const { detail } = options;
  const { x0, x1, back, front, top } = UPPER;
  const walls: BufferGeometry[] = [panel(x0, x1, SOFFIT, top - 0.8, front, WALL_COLOR)];
  shell(parts, walls, { x0, x1, back, front, base: SOFFIT, top, deck: DECK, color: WALL_COLOR, cap: { height: 0.8, out: 0.24, color: IVORY } });
  parts.stucco.push(...walls);
  // 分格的縫。
  for (const x of [-64, -44.4, -24.8, -5.2]) {
    parts.stucco.push(joint(x - 0.04, x + 0.04, 13, 41.2, front, WALL_COLOR));
  }
  for (const y of [21.6, 31.2]) {
    parts.stucco.push(joint(x0, 13.8, y - 0.04, y + 0.04, front, WALL_COLOR));
  }
  // 三道流線，西邊收在牆角、東邊頂到直鰭；之間是深色的凹槽，裡面走紅色的霓虹。
  const straight: Station[] = [x0, STREAMLINE_EAST_X].map((x) => ({ x, z: front, nx: 0, nz: 1 }));
  for (const y of [33.4, 34.8, 36.2]) {
    parts.trim.push(sweep(straight, halfRound(0, y, 0.26, detail === 'low' ? 2 : 5), OXBLOOD, true));
  }
  for (const y of [34.1, 35.5]) {
    const line = [new Vector3(x0 + 0.4, y, front + 0.2), new Vector3(STREAMLINE_EAST_X - 0.2, y, front + 0.2)];
    parts.trim.push(only(block(x0, STREAMLINE_EAST_X, y - 0.45, y + 0.45, front, front + 0.04, 0x0d0a0c), 'front'));
    parts.inside.push(neonTube(line, 0.07, 'red', options), neonHalo(line, 0.9, 'red', options, new Vector3(0, 0, 1), 0.14));
  }
  // 最上面一條頂到最高的那一支。
  parts.trim.push(only(block(x0, 33.6, 39.4, 39.9, front, front + 0.16, OXBLOOD), 'front', 'up', 'down', 'left'));
  fins(parts, options);
  slabEdge(parts, options);
  // 西面的壁柱。
  for (const z of [-39, -60, -80, -100]) {
    parts.trim.push(only(block(x0 - 0.22, x0, SOFFIT, 41.2, z - 0.7, z + 0.7, shade(IVORY, 0.92)), 'left', 'front', 'back'));
  }
  airConditioner(parts, -10, DECK, -60, 12, detail);
  airConditioner(parts, -46, DECK, -78, 12, detail);
  for (const [x, z] of [[8, -34], [-30, -40], [-66, -52]] as const) {
    roofVent(parts, x, DECK, z, 0.6, detail);
  }
}

export function createCinemaHall(options: BuildingOptions): Group {
  const titles = Object.keys(MOVIES).map((title) => signText('open_lot', title)) as MovieTitle[];
  const exit = signText('open_lot', 'EXIT');
  const parts = createParts();
  const [ground] = WALLS;
  if (ground !== undefined) {
    parts.stucco.push(only(block(ground.x0, ground.x1, 0, SOFFIT, ground.back, ground.front, WALL_COLOR), 'left', 'back'));
  }
  // 俯視時樓上會看穿：牆的頂上蓋一片深色的剖面，不然看得到空的盒子。
  parts.matte.push(...WALLS.map(({ x0, x1, back, front }) => only(block(x0, x1, SOFFIT - 0.1, SOFFIT - 0.02, back, front, 0x1f1d1c), 'up')));
  posterWall(
    parts,
    { x0: TOWER.x1, x1: 38, z: -39, floor: 0.5, top: SOFFIT, cases: POSTERS_X.flatMap((x, index) => ({ x, title: titles[index] ?? 'REVERSE GEAR' })), doorX: -57.4, exit },
    options,
  );
  stairTower(parts, { box: TOWER, door: STAIR.door, lamp: STAIR.lamp, window: STAIR.window, floor: 0.5, exit }, options);

  const upper = createParts();
  auditorium(upper, options);
  ceiling(upper, { slab: { x0: TOWER.x1, x1: 38, back: -39, front: UPPER.front, y: SOFFIT }, tubes: TUBES, columnRows: [-16.5, -32] }, options);
  // 樓梯間前面那一條也在樓板底下。
  upper.stone.push(only(block(TOWER.x0, TOWER.x1, SOFFIT, SOFFIT + 0.1, TOWER.front - 0.2, UPPER.front, 0xc4beb2), 'down'));
  const group = new Group();
  group.add(
    createColumns(options.detail),
    // 後牆與樓梯間對鏡頭來說一路到屋頂：不然鏡頭先從牆頂上看過去，車一退就被牆頂擋住、突然跳到前面。
    assembleBuilding('cinemaHall', parts, { ...options, blocks: WALLS.map((wall) => ({ ...wall, top: UPPER.top })) }),
    assembleBuilding('cinemaUpper', upper, { ...options, blocks: [UPPER], roof: true }),
  );
  return group;
}
