// 3-4 錯層車庫的頂樓（docs/web-rollout-plan.md §10）。用關卡的座標（英尺）與真的高度：z = 0 以南的半層是 0，以北的是 5 ft；
// 街面在下面 48 ft。四條坡道：兩條連著上下兩個半層，兩條通到樓下。
import { Group, Mesh, Vector3, type BufferGeometry } from 'three';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { LightPanel } from '../render/lightBake';
import { glowing } from './interiorKit';
import { block, only, polygons, type BoxFace } from './partShapes';
import { cityBuildings } from './rooftopCity';
import { assembleBuilding, createParts, type BuildingBlock, type BuildingOptions, type Parts } from './storefrontKit';

const RISE = 5;
/** 矮牆的內側；車格的走道那一端、坡道的兩端。 */
const [WEST, EAST, NORTH, SOUTH] = [-78, 34.5, -54, 54];
const RAMP_END = 18;
/** 矮牆高 3 ft 6 in。 */
const PARAPET = 3.5;
const HIGH = RISE + PARAPET;
/** 坡道的折點：從南往北，z 與高度；頭尾各 8 ft 是一半的坡度。往樓下的那兩條往北是下坡，高度相反。 */
const PROFILE = [
  [RAMP_END, 0],
  [10, RISE / 7],
  [-10, (RISE * 6) / 7],
  [-RAMP_END, RISE],
] as const;
/** 連著兩個半層的坡道、往樓下的坡道。 */
const BETWEEN = [[-6, 6], [-62, -50]] as const;
const DOWNSTAIRS = [[8, 20], [-76, -64]] as const;

const CONCRETE = 0x9b9a94;
const COPING = 0xb1aea6;
const SIDES: readonly BoxFace[] = ['front', 'back', 'left', 'right'];

/** 外圈的矮牆、兩個半層中間的牆、坡道旁邊的牆（北半層那一段）。 */
const WALLS: readonly BuildingBlock[] = [
  { x0: WEST - 1.5, x1: EAST + 1.5, back: NORTH - 1.5, front: NORTH, base: 0, top: HIGH },
  { x0: WEST - 1.5, x1: EAST + 1.5, back: SOUTH, front: SOUTH + 1.5, base: -5, top: PARAPET },
  ...[[WEST - 1.5, WEST], [EAST, EAST + 1.5]].flatMap(([x0 = 0, x1 = 0]) => [
    { x0, x1, back: NORTH, front: 0, base: 0, top: HIGH },
    { x0, x1, back: 0, front: SOUTH, base: -5, top: PARAPET },
  ]),
  ...[[WEST, -76], [-50, -6], [20, EAST]].map(([x0 = 0, x1 = 0]) => ({ x0, x1, back: -0.35, front: 0.35, base: 0, top: HIGH })),
  ...[[-76, -75.3], [-64, -62], [-50.7, -50], [-6.7, -6], [6, 8], [20, 20.7]].map(([x0 = 0, x1 = 0]) => ({ x0, x1, back: -RAMP_END, front: 0, base: -6, top: HIGH })),
  ...[[-76, -64], [8, 20]].map(([x0 = 0, x1 = 0]) => ({ x0, x1, back: -RAMP_END - 0.7, front: -RAMP_END, base: RISE - 1, top: HIGH })),
  // 南半層：往樓下的坡道外側。
  ...[[-76, -75.3], [20, 20.7]].map(([x0 = 0, x1 = 0]) => ({ x0, x1, back: 0, front: RAMP_END, base: -6, top: PARAPET })),
];
/** 南半層，坡道往上爬的那一側：牆頂跟著坡道，一直高出 3 ft 6 in。 */
const SLOPED_WALLS = [[-64, -62], [-50.7, -50], [-6.7, -6], [6, 8]] as const;

/** 樓梯與電梯：門往裡退 3 ft，走出來不會直接踩進車道。 */
const TOWER_TOP = RISE + 13;
const TOWER: readonly BuildingBlock[] = [
  { x0: 4.75, x1: 8, back: NORTH, front: -36, base: RISE, top: TOWER_TOP },
  { x0: 15, x1: 23, back: NORTH, front: -36, base: RISE, top: TOWER_TOP },
  { x0: 8, x1: 15, back: NORTH, front: -39, base: RISE, top: TOWER_TOP },
  { x0: 8, x1: 15, back: -39, front: -36, base: RISE + 8.2, top: TOWER_TOP },
];

/** 燈柱站在兩個半層中間的牆上，一根兩盞，往南北照。 */
const POLES_X = [-44, -9, 26];
const LAMP_Y = 25.6;
const LAMP_Z = 4;

/** 樓板：x0、z0、x1、z1，北半層與南半層。坡道的地方是空的。 */
const DECKS = [
  { rect: [WEST, NORTH, EAST, -RAMP_END], y: RISE },
  ...[[WEST, -76], [-50, -6], [20, EAST]].flatMap(([x0 = 0, x1 = 0]) => [
    { rect: [x0, -RAMP_END, x1, 0], y: RISE },
    { rect: [x0, 0, x1, RAMP_END], y: 0 },
  ]),
  { rect: [WEST, RAMP_END, EAST, SOUTH], y: 0 },
] as const;

const slab = ({ rect: [x0 = 0, z0 = 0, x1 = 0, z1 = 0], y }: { readonly rect: readonly number[]; readonly y: number }): BuildingBlock => ({ x0, x1, back: z0, front: z1, base: y - 1, top: y - 0.05 });

/** 擋光的盒子：與畫出來的一樣大。 */
export const GARAGE_ROOFTOP_SOLIDS: readonly BuildingBlock[] = [
  ...WALLS,
  ...SLOPED_WALLS.flatMap(([x0, x1]) => [
    { x0, x1, back: 0, front: 9, base: -6, top: 5.1 },
    { x0, x1, back: 9, front: RAMP_END, base: -6, top: 3.9 },
  ]),
  ...TOWER,
  ...DECKS.map(slab),
];

const WARM = 0xffcf8c;
export const GARAGE_ROOFTOP_LIGHTS: readonly LightPanel[] = [
  // 燈頭往下照，另外往外打得遠一點，才照得到最外面那排車。
  ...POLES_X.flatMap((x) =>
    [-1, 1].flatMap((side): LightPanel[] => [
      { at: [x, LAMP_Y, side * LAMP_Z], facing: 'down', size: [1.8, 1], color: 0xffe0b4, strength: 7 },
      { at: [x, LAMP_Y, side * (LAMP_Z + 0.6)], facing: side < 0 ? 0 : 180, size: [1.8, 0.4], color: 0xffe0b4, strength: 5, focus: 2, lowBeam: true },
    ]),
  ),
  // 樓梯間：門口的崁燈、玻璃門、朝車位與朝走道的窗。
  { at: [11.5, RISE + 8, -37.5], facing: 'down', size: [5, 1.4], color: WARM, strength: 5 },
  { at: [11.5, RISE + 3.8, -38.8], facing: 180, size: [5.4, 7.4], color: WARM, strength: 2 },
  { at: [4.6, RISE + 7.2, -45], facing: 270, size: [10, 8.4], color: WARM, strength: 2.6 },
  { at: [18.5, RISE + 6.7, -35.8], facing: 180, size: [5, 9.4], color: WARM, strength: 1.8 },
  // 樓下的日光燈從坡道口透上來。
  ...DOWNSTAIRS.map(([x0, x1]): LightPanel => ({ at: [(x0 + x1) / 2, 0.2, -12], facing: 'up', size: [x1 - x0 - 1, 10], color: 0xe6efff, strength: 1.2 })),
];

const at = ({ x0, x1, back, front, base = 0, top }: BuildingBlock, color: number, ...faces: readonly BoxFace[]): BufferGeometry =>
  only(block(x0, x1, base, top, back, front, color), ...faces);

/** 朝上的一片，沿著南北向的折線；points 是 z 與高度，從南往北。 */
const strip = (x0: number, x1: number, points: readonly (readonly [number, number])[], color: number): BufferGeometry =>
  polygons(
    points.slice(1).map(([z, y], index) => {
      const [southZ, southY] = points[index] ?? [z, y];
      return [new Vector3(x0, southY, southZ), new Vector3(x1, southY, southZ), new Vector3(x1, y, z), new Vector3(x0, y, z)];
    }),
    color,
  );

/** 兩個半層與四條坡道的地面，一個網格。 */
function createFloor(): Mesh {
  const parts = createParts();
  parts.stone.push(
    ...DECKS.map(({ rect: [x0, z0, x1, z1], y }) => strip(x0, x1, [[z1, y], [z0, y]], 0xffffff)),
    ...BETWEEN.map(([x0, x1]) => strip(x0, x1, PROFILE, 0xffffff)),
    ...DOWNSTAIRS.map(([x0, x1]) => strip(x0, x1, PROFILE.map(([z, y]) => [z, -y] as const), 0xffffff)),
  );
  const floor = assembleBuilding('rooftopFloor', parts, { detail: 'low', lampsLit: false, blocks: [] }).children[0] as Mesh;
  floor.material = createScenerySurface('concrete', { color: 0x8f8d88, overlays: { dirt: 0.5, oil: 0.6, tireMarks: 0.7 } });
  floor.removeFromParent();
  floor.name = 'rooftopFloor';
  return floor;
}

function walls(parts: Parts): void {
  for (const wall of WALLS) {
    parts.stone.push(at(wall, CONCRETE, ...SIDES));
    parts.stone.push(at({ x0: wall.x0 - 0.04, x1: wall.x1 + 0.04, back: wall.back - 0.04, front: wall.front + 0.04, base: wall.top, top: wall.top + 0.25 }, COPING, ...SIDES, 'up'));
  }
  // 頂面跟著坡道的牆：從南往北，坡度一段一段的。
  const tops = [...PROFILE.filter(([z]) => z > 0), [0, RISE / 2] as const].map(([z, y]) => [z, y + PARAPET] as const);
  for (const [x0, x1] of SLOPED_WALLS) {
    const inside = new Vector3((x0 + x1) / 2, 0, RAMP_END / 2);
    const upright = (points: readonly (readonly [number, number, number])[]): Vector3[] => points.map((point) => new Vector3(...point));
    tops.slice(1).forEach(([z, y], index) => {
      const [southZ, southY] = tops[index] ?? [z, y];
      parts.stone.push(polygons([x0, x1].map((x) => upright([[x, -6, southZ], [x, southY, southZ], [x, y, z], [x, -6, z]])), CONCRETE, inside));
    });
    parts.stone.push(
      polygons([upright([[x0, -6, RAMP_END], [x1, -6, RAMP_END], [x1, PARAPET, RAMP_END], [x0, PARAPET, RAMP_END]])], CONCRETE, inside),
      strip(x0 - 0.04, x1 + 0.04, tops.map(([z, y]) => [z, y + 0.02] as const), COPING),
    );
  }
}

function tower(parts: Parts): void {
  for (const wall of TOWER) {
    parts.stucco.push(at(wall, 0xb7b2a6, ...SIDES, 'up', 'down'));
  }
  parts.inside.push(
    glowing(block(8.8, 14.2, RISE, RISE + 7.4, -39, -38.96, 0xffffff), [1.9, 1.45, 0.85]),
    glowing(block(4.71, 4.75, RISE + 3, RISE + 11.4, -50, -40, 0xffffff), [1.5, 1.15, 0.65]),
    glowing(block(16, 21, RISE + 2, RISE + 11.4, -36, -35.96, 0xffffff), [1.5, 1.15, 0.65]),
    glowing(block(8.8, 14.2, RISE + 8.1, RISE + 8.2, -38, -37, 0xffffff), [2.6, 2.2, 1.5]),
  );
}

function lampPosts(parts: Parts): void {
  for (const x of POLES_X) {
    parts.trim.push(
      block(x - 0.25, x + 0.25, HIGH, LAMP_Y + 0.6, -0.25, 0.25, 0x4a4f54),
      block(x - 0.12, x + 0.12, LAMP_Y + 0.3, LAMP_Y + 0.55, -LAMP_Z, LAMP_Z, 0x4a4f54),
    );
    for (const side of [-LAMP_Z, LAMP_Z]) {
      parts.trim.push(only(block(x - 1, x + 1, LAMP_Y + 0.05, LAMP_Y + 0.5, side - 0.6, side + 0.6, 0x4a4f54), ...SIDES, 'up'));
      parts.inside.push(glowing(block(x - 0.9, x + 0.9, LAMP_Y, LAMP_Y + 0.05, side - 0.5, side + 0.5, 0xffffff), [3.2, 2.7, 2]));
    }
  }
}

/** 往樓下的坡道底：下一層的地面、天花板與日光燈。 */
function downstairs(parts: Parts): void {
  for (const [x0, x1] of DOWNSTAIRS) {
    parts.inside.push(
      glowing(only(block(x0 - 8, x1 + 8, -5.1, -5, -46, -RAMP_END, 0xffffff), 'up'), [0.2, 0.21, 0.22]),
      glowing(only(block(x0 - 8, x1 + 8, RISE - 1, RISE - 0.9, -46, -RAMP_END, 0xffffff), 'down'), [0.12, 0.125, 0.13]),
      glowing(only(block(x0 - 8, x1 + 8, -5, RISE - 1, -46.1, -46, 0xffffff), 'front'), [0.15, 0.155, 0.16]),
      glowing(block((x0 + x1) / 2 - 4, (x0 + x1) / 2 + 4, 3.4, 3.7, -30.3, -29.7, 0xffffff), [2.4, 2.5, 2.6]),
    );
  }
}

export function createGarageRooftop(options: BuildingOptions): Group {
  const building = new Group();
  building.name = 'garageRooftop';
  const parts = createParts();
  walls(parts);
  tower(parts);
  lampPosts(parts);
  downstairs(parts);
  cityBuildings(parts);
  building.add(
    createFloor(),
    // 鏡頭都在矮牆上面，不用讓；只有車屁股貼著坡道口那兩道牆的時候，鏡頭要抬高一點才看得到車。
    assembleBuilding('rooftop', parts, {
      ...options,
      blocks: [
        { x0: 4.75, x1: 23, back: NORTH, front: -36, base: RISE, top: TOWER_TOP },
        ...[[-76, -62], [6, 20.7]].map(([x0 = 0, x1 = 0]) => ({ x0, x1, back: -RAMP_END - 0.7, front: -RAMP_END + 0.4, base: RISE, top: HIGH + 0.25 })),
      ],
    }),
  );
  return building;
}
