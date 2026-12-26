// 後巷東側鄰居的兩間車庫（alleyHomes.ts），門都關著。南邊：平屋頂的灰泥牆、整片往上掀的木門；
// 北邊：雨淋板、四坡的瓦屋頂、兩扇對開的木門。正面朝西（關卡的 x 17），做成朝 +Z：本地 x 往南。單位是英尺。
import { CylinderGeometry, Vector3 } from 'three';
import type { Rng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { LightPanel } from '../render/lightBake';
import type { VehicleDetail } from '../render/quality';
import { WEST, damp, place, streaks, type AlleyParts } from './alleyKit';
import { grain, shingles, tinge, timber, type Slope } from './backyardHouses';
import { lantern } from './homeGarage';
import { tinted } from './lotProps';
import { bar, block, only } from './partShapes';
import { lettering } from './signLetters';
import { MEMBRANE, panel, roofVent, wall, type BuildingBlock } from './storefrontKit';
import { polygons, shade } from './victorianHouse';

const [FACE_X, REAR_X] = [17, 40];
const SOUTH = { back: 48, front: 70, top: 11 } as const;
const NORTH = { back: -70, front: -48, eave: 8.9 } as const;
/** 門：本地的左右（正中央是 11）、高。 */
const DOOR = { x0: 3, x1: 19, top: 7.3 } as const;
const LANTERN = { x: 20.5, y: 6.6, out: 0.6 } as const;

/** 擋光的盒子：牆，與四坡屋頂裡面的兩塊。 */
export const NEIGHBOUR_SOLIDS: readonly BuildingBlock[] = [
  { x0: FACE_X, x1: REAR_X, back: SOUTH.back, front: SOUTH.front, top: SOUTH.top },
  { x0: FACE_X, x1: REAR_X, back: NORTH.back, front: NORTH.front, top: NORTH.eave },
  { x0: FACE_X + 1, x1: REAR_X - 1, back: NORTH.back + 1, front: NORTH.front - 1, base: NORTH.eave, top: 10 },
  { x0: FACE_X + 4, x1: REAR_X - 4, back: NORTH.back + 4, front: NORTH.front - 4, base: 10, top: 11.4 },
];
/** 擋鏡頭的盒子。 */
export const NEIGHBOUR_BLOCKS: readonly BuildingBlock[] = [SOUTH, NORTH].map(({ back, front }) => ({ x0: FACE_X, x1: REAR_X, back, front, top: 11 }));
export const NEIGHBOUR_LIGHTS: readonly LightPanel[] = [
  { at: [FACE_X - LANTERN.out, LANTERN.y, SOUTH.back + LANTERN.x], facing: 'all', size: [0.5, 0.5], color: 0xffc27a, strength: 0.2 },
];

const STUCCO = 0xc9b493;
const DOOR_PAINT = 0x86a89e;
const WHITE = 0xd8d2c2;
const SIDING = 0xcdbb8e;
const GREEN = 0x4e6b58;
const IRON = 0x22242a;

/** 南邊：灰泥牆與筒瓦的壓頂；門是一整片直溝的夾板，釘著六十年代的斜條。 */
function southGarage(parts: AlleyParts, lampsLit: boolean, detail: VehicleDetail): void {
  const stain = streaks(detail);
  const length = SOUTH.front - SOUTH.back;
  const { x0, x1, top } = DOOR;
  const z = -0.24;
  parts.stucco.push(wall([0, length, -0.1, SOUTH.top - 0.2], 0, STUCCO, [[x0, x1, -0.1, top]], 0.3), panel(0, x0 - 0.35, -0.1, 1.1, 0.012, shade(STUCCO, 0.7)), panel(x1 + 0.35, length, -0.1, 1.1, 0.012, shade(STUCCO, 0.7)));
  // 門框。
  parts.trim.push(
    ...[x0 - 0.4, x1].map((x) => only(block(x, x + 0.4, 0, top + 0.4, 0, 0.04, WHITE), 'front', 'left', 'right')),
    only(block(x0 - 0.4, x1 + 0.4, top, top + 0.45, 0, 0.04, WHITE), 'front', 'up', 'down'),
  );
  // 門板：一道一道的直溝。
  const strips = detail === 'low' ? 8 : 32;
  for (let strip = 0; strip < strips; strip += 1) {
    const [a, b] = [x0 + ((x1 - x0) * strip) / strips, x0 + ((x1 - x0) * (strip + 1)) / strips];
    parts.trim.push(tinge(panel(a, b - 0.03, 0.1, top, z, shade(DOOR_PAINT, 0.95 + 0.08 * (strip % 3))), (_x, y) => (y < 1 ? 0.66 : 1.02)));
  }
  parts.trim.push(panel(x0, x1, 0.02, top, z - 0.02, shade(DOOR_PAINT, 0.4)));
  // 白色的斜條：三格，每一格一個人字。
  const strip = (from: readonly [number, number], to: readonly [number, number]): void => {
    parts.trim.push(only(bar([from[0], from[1], z + 0.03], [to[0], to[1], z + 0.03], 0.3, WHITE), 'left', 'right', 'up', 'down'));
  };
  const third = (x1 - x0) / 3;
  const flat = (a: number, b: number, c: number, d: number): void => {
    parts.trim.push(only(block(a, b, c, d, z, z + 0.11, WHITE), 'front', 'left', 'right', 'up', 'down'));
  };
  flat(x0 + 0.05, x1 - 0.05, 0.25, 0.58);
  flat(x0 + 0.05, x1 - 0.05, top - 0.4, top - 0.08);
  for (const x of [x0 + 0.05, x0 + third - 0.16, x0 + 2 * third - 0.16, x1 - 0.37]) {
    flat(x, x + 0.32, 0.58, top - 0.4);
  }
  for (const cell of [0, 2]) {
    const [a, b, middle] = [x0 + cell * third + 0.3, x0 + (cell + 1) * third - 0.3, x0 + (cell + 0.5) * third];
    strip([a, 0.75], [middle, 3.7]);
    strip([b, 0.75], [middle, 3.7]);
    strip([a, top - 0.55], [middle, 3.7]);
    strip([b, top - 0.55], [middle, 3.7]);
  }
  // 把手、鎖孔、門底的膠條。
  parts.trim.push(only(block(10.6, 11.4, 1.35, 1.5, z + 0.05, z + 0.17, IRON), 'front', 'up', 'down', 'left', 'right'), only(block(x0, x1, 0, 0.12, z, z + 0.04, 0x1c1c1b), 'front', 'up'));
  // 不准停車的牌子：釘在門的正中間，兩行紅字。
  const [plateX, plateY] = [11, 4.55];
  parts.trim.push(only(block(plateX - 1.25, plateX + 1.25, plateY - 0.85, plateY + 0.85, z, z + 0.14, 0xe8e4d8), 'front', 'left', 'right', 'up', 'down'));
  for (const [a, b, c, d] of [[-1.18, 1.18, -0.79, -0.72], [-1.18, 1.18, 0.72, 0.79], [-1.18, -1.11, -0.79, 0.79], [1.11, 1.18, -0.79, 0.79]] as const) {
    parts.trim.push(panel(plateX + a, plateX + b, plateY + c, plateY + d, z + 0.145, 0xa32a1f));
  }
  signText('narrow_alley', 'NO PARKING').split(' ').forEach((word, line) => {
    parts.trim.push(lettering(word, { x: plateX, y: plateY + (line === 0 ? 0.08 : -0.6), z: z + 0.14, height: 0.5, depth: 0.012, color: 0xa32a1f, tracking: 0.05 }, detail));
  });
  // 筒瓦的壓頂：一片疊一片。
  const tiles = detail === 'low' ? 7 : 15;
  for (let tile = 0; tile < tiles; tile += 1) {
    const [a, wide] = [(length * tile) / tiles, length / tiles];
    parts.gravel.push(
      tinted(new CylinderGeometry(0.36, 0.3, wide + 0.1, detail === 'low' ? 5 : 8, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).translate(a + wide / 2, SOUTH.top - 0.2, -0.22), shade(0xa65a3a, 0.84 + 0.1 * (tile % 4))),
    );
  }
  for (const x of [2.3, 6.6, 11, 15.4, 19.7]) {
    parts.stains.push(stain(x, 4.3, SOUTH.top - 0.3, 7, 3, 0.05, Math.round(x * 61)));
  }
  lantern(parts, LANTERN.x, LANTERN.y, LANTERN.out, lampsLit ? [5.2, 3.1, 1.25] : [0.5, 0.46, 0.38], detail);
}

/** 北邊：黃色的雨淋板、綠色對開的木門（下半釘著白色的叉、上面一排小窗）。 */
function northGarage(parts: AlleyParts, detail: VehicleDetail, rng: Rng): void {
  const length = NORTH.front - NORTH.back;
  const { x0, x1, top } = DOOR;
  const exposure = detail === 'low' ? 0.9 : 0.45;
  const lap = (a: number, b: number, from: number): void => {
    const faces: Vector3[][] = [];
    const paints: number[] = [];
    for (let y = from; y < NORTH.eave; y += exposure) {
      const high = Math.min(NORTH.eave, y + exposure);
      faces.push(
        [new Vector3(a, y, 0.04), new Vector3(b, y, 0.04), new Vector3(b, high, -0.03), new Vector3(a, high, -0.03)],
        [new Vector3(a, y, -0.03), new Vector3(b, y, -0.03), new Vector3(b, y, 0.04), new Vector3(a, y, 0.04)],
      );
      paints.push(shade(SIDING, (y < 1 ? 0.72 : 0.92) + 0.12 * rng()), shade(SIDING, 0.3));
    }
    parts.trim.push(polygons(faces, paints));
  };
  lap(0, x0, 0.5);
  lap(x1, length, 0.5);
  lap(x0, x1, top + 0.4);
  parts.stucco.push(...[[0, x0], [x1, length]].map(([a = 0, b = 0]) => only(block(a, b, -0.15, 0.5, -0.2, 0.03, 0x8d877b), 'front', 'up')));
  parts.trim.push(
    ...[x0 - 0.42, x1].map((x) => only(block(x, x + 0.42, 0, top + 0.42, -0.3, 0.05, WHITE), 'front', 'left', 'right')),
    only(block(x0 - 0.5, x1 + 0.5, top, top + 0.46, -0.3, 0.05, WHITE), 'front', 'up', 'down', 'left', 'right'),
    ...[0, length - 0.36].map((x) => only(block(x, x + 0.36, 0.2, NORTH.eave, 0, 0.05, WHITE), 'front', 'left', 'right')),
  );
  // 兩扇門。
  const z = -0.26;
  const middle = (x0 + x1) / 2;
  for (const [a, b, hinge] of [[x0 + 0.05, middle - 0.03, x0 + 0.05], [middle + 0.03, x1 - 0.05, x1 - 0.05]] as const) {
    const boards = detail === 'low' ? 5 : 14;
    for (let index = 0; index < boards; index += 1) {
      const from = a + ((b - a) * index) / boards;
      parts.wood.push(timber([from + 0.01, from + (b - a) / boards - 0.01], [0.12, top - 0.04], [z - 0.05, z], shade(GREEN, 0.92 + 0.14 * rng()), rng, 'front'));
    }
    const rail = (c: number, d: number, e: number, f: number): void => {
      parts.trim.push(only(block(c, d, e, f, z, z + 0.1, WHITE), 'front', 'left', 'right', 'up', 'down'));
    };
    rail(a, b, 0.14, 0.62);
    rail(a, b, 4.5, 4.9);
    rail(a, b, top - 0.46, top - 0.06);
    rail(a, a + 0.42, 0.62, top - 0.46);
    rail(b - 0.42, b, 0.62, top - 0.46);
    for (const [from, to] of [[0.7, 4.45], [4.45, 0.7]] as const) {
      parts.trim.push(only(bar([a + 0.45, from, z + 0.02], [b - 0.45, to, z + 0.02], 0.3, WHITE), 'left', 'right', 'up', 'down'));
    }
    // 四格小窗。
    parts.enamel.push(panel(a + 0.42, b - 0.42, 4.9, top - 0.46, z + 0.01, 0x0c1014));
    for (let pane = 1; pane < 4; pane += 1) {
      const x = a + 0.42 + ((b - a - 0.84) * pane) / 4;
      parts.trim.push(only(block(x - 0.07, x + 0.07, 4.9, top - 0.46, z, z + 0.08, WHITE), 'front', 'left', 'right'));
    }
    // 長的帶狀鉸鏈與拉把。
    const inward = hinge === a ? 1 : -1;
    for (const y of [0.32, 4.64, top - 0.32]) {
      const [c, d] = [Math.min(hinge, hinge + inward * 2.6), Math.max(hinge, hinge + inward * 2.6)];
      parts.trim.push(only(block(c, d, y - 0.075, y + 0.075, z + 0.1, z + 0.125, IRON), 'front', 'up', 'down', 'left', 'right'));
    }
    const pull = hinge === a ? b - 0.3 : a + 0.14;
    parts.trim.push(only(block(pull, pull + 0.14, 2.9, 3.9, z + 0.1, z + 0.22, IRON), 'front', 'left', 'right', 'up', 'down'));
  }
  parts.trim.push(only(block(middle - 0.7, middle + 0.7, 2.5, 2.64, z + 0.1, z + 0.16, IRON), 'front', 'up', 'down', 'left', 'right'), only(block(middle - 0.12, middle + 0.1, 2.22, 2.5, z + 0.12, z + 0.2, 0xa88b45), 'front', 'left', 'right', 'down'));
  // 門縮在牆裡面：它的水痕跟著門走。
  for (const [x, wide, out] of [[x0 / 2, x0 - 0.62, 0.016], [middle, x1 - x0 - 0.62, z + 0.076], [(x1 + length) / 2, length - x1 - 0.62, 0.016]] as const) {
    parts.stains.push(damp(detail)(x, wide, 0.16, 1.8, Math.ceil(wide * 1.7), out, Math.round(x * 71)));
  }
}

/** 四坡屋頂（關卡座標）：瓦（course：一排多高，0 是一整片）、簷口的封簷板與朝下的簷底。 */
export function hipRoof(parts: AlleyParts, [x0, x1, back, front]: readonly [number, number, number, number], eave: number, pitch: number, colors: readonly [number, number], trim: number, course: number, rng: Rng): void {
  const [wide, deep] = [x1 - x0, front - back];
  const run = Math.min(wide, deep) / 2;
  const top = eave + run * pitch;
  const [cx, cz] = [(x0 + x1) / 2, (back + front) / 2];
  const [rx, rz] = [Math.max(0, wide / 2 - run), Math.max(0, deep / 2 - run)];
  const corner = (x: number, z: number): Vector3 => new Vector3(x, eave, z);
  const ridge = (sx: number, sz: number): Vector3 => new Vector3(cx + sx * rx, top, cz + sz * rz);
  const slopes: readonly Slope[] = [
    [corner(x0, front), corner(x1, front), ridge(1, 1), ridge(-1, 1)],
    [corner(x1, back), corner(x0, back), ridge(-1, -1), ridge(1, -1)],
    [corner(x0, back), corner(x0, front), ridge(-1, 1), ridge(-1, -1)],
    [corner(x1, front), corner(x1, back), ridge(1, -1), ridge(1, 1)],
  ];
  parts.gravel.push(...slopes.map((slope) => (course > 0 ? shingles(slope, colors, [course, 6.8 * course], rng) : polygons([[...slope]], shade(colors[1], 0.8)))));
  parts.trim.push(
    only(block(x0, x1, eave - 0.5, eave + 0.02, back, front, trim), 'left', 'right', 'front', 'back'),
    only(block(x0, x1, eave - 0.32, eave - 0.3, back, front, shade(trim, 0.7)), 'down'),
  );
  // 屋脊與四條斜脊的蓋瓦。
  const hips: readonly (readonly [Vector3, Vector3])[] = [
    [corner(x0, front), ridge(-1, 1)],
    [corner(x1, front), ridge(1, 1)],
    [corner(x0, back), ridge(-1, -1)],
    [corner(x1, back), ridge(1, -1)],
    ...(rx + rz > 0.1 ? [[ridge(-1, -1), ridge(1, 1)] as const] : []),
  ];
  for (const [from, to] of hips) {
    parts.gravel.push(only(bar(from.toArray(), to.toArray(), 0.22, colors[0]), 'left', 'right', 'up', 'down'));
  }
}

/** 兩間車庫的外殼（關卡座標）：其餘三面牆與屋頂。 */
function shells(parts: AlleyParts, detail: VehicleDetail, rng: Rng): void {
  const inset = 0.05;
  parts.stucco.push(only(block(FACE_X, REAR_X, -0.1, SOUTH.top - 0.2, SOUTH.back, SOUTH.front, STUCCO), 'right', 'front', 'back'));
  parts.gravel.push(only(block(FACE_X + 0.6, REAR_X, SOUTH.top - 1, SOUTH.top - 0.9, SOUTH.back + 0.3, SOUTH.front - 0.3, shade(MEMBRANE, 0.8)), 'up'));
  parts.trim.push(only(block(FACE_X + 0.5, REAR_X + 0.05, SOUTH.top - 0.2, SOUTH.top - 0.08, SOUTH.back - 0.05, SOUTH.front + 0.05, WHITE), 'front', 'back', 'right', 'up'));
  roofVent(parts, 30, SOUTH.top - 0.9, 56, 0.45, detail);
  parts.trim.push(only(block(FACE_X + inset, REAR_X - inset, -0.1, NORTH.eave, NORTH.back + inset, NORTH.front - inset, SIDING), 'right', 'front', 'back'));
  hipRoof(parts, [FACE_X - 0.9, REAR_X + 0.9, NORTH.back - 0.9, NORTH.front + 0.9], NORTH.eave + 0.1, 0.36, [0x5b4a40, 0x75625a], WHITE, detail === 'low' ? 1.6 : 0.55, rng);
}

/** 兩間車庫。 */
export function neighbourGarages(parts: AlleyParts, lampsLit: boolean, detail: VehicleDetail, rng: Rng): void {
  place(parts, WEST, FACE_X, SOUTH.back, (side) => southGarage(side, lampsLit, detail));
  place(parts, WEST, FACE_X, NORTH.back, (side) => northGarage(side, detail, rng));
  shells(parts, detail, rng);
  // 車庫旁邊靠牆的一疊舊木料。
  parts.wood.push(grain(only(block(40.1, 41.4, 0, 1.1, 52, 60, 0x8a7358), 'up', 'front', 'back', 'right'), 0, rng));
}
