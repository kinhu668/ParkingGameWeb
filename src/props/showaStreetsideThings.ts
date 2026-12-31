// 5-3 擺在街邊的東西：圓的老郵筒、八百屋門口的菜攤、豆腐店的木箱、花盆、防火用水的水桶架。
// 車碰得到的外形在 level/obstacleOutlines.ts 的 showaStreetside。單位是英尺，y = 0 是水溝蓋。
import { CylinderGeometry, PlaneGeometry, SphereGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { arc, turned, type AlleyParts } from './alleyKit';
import { timber, tinge } from './backyardHouses';
import { shrub } from './foliage';
import { flat, type SignFace, type SignPainter } from './japanSigns';
import { tinted } from './lotProps';
import { block, only, polygons, shade, type Point } from './partShapes';
import type { Spot } from './plazaStores';
import { POST_RED, PRICES, bucketFront, fireWater, postFront, tofuBrand } from './showaStreetsideSigns';
import { panel } from './storefrontKit';
import { pipe } from './tubes';

/** 北邊、南邊的牆線：東西都貼著它放。 */
const WALL = 10.2;

// ── 郵筒 ─────────────────────────────────────────────────────────────────

/** 鑄鐵的圓郵筒，投信口朝街（北）。 */
function postBox({ metal }: AlleyParts, faces: SignFace[], low: boolean): void {
  const [x, z] = [24.6, 9.35];
  const sides = low ? 10 : 24;
  const place = (piece: BufferGeometry): BufferGeometry => piece.rotateY(Math.PI).translate(x, 0, z);
  const front = (radius: number, y0: number, y1: number, half: number): BufferGeometry =>
    new CylinderGeometry(radius, radius, y1 - y0, low ? 4 : 10, 1, true, -half, 2 * half).translate(0, (y0 + y1) / 2, 0);
  metal.push(
    turned([[0.7, 0], [0.7, 0.26], [0.65, 0.32]], x, 0, z, 0x3b2a26, sides),
    turned(
      [
        [0.62, 0.32], [0.62, 3.42], [0.67, 3.46], [0.67, 3.55], [0.62, 3.59], [0.7, 3.72], [0.73, 3.8], [0.73, 3.87], [0.68, 3.98], [0.5, 4.14],
        [0.25, 4.26], [0.11, 4.29], [0.1, 4.38], [0.02, 4.42],
      ],
      x, 0, z, POST_RED, sides,
    ),
    // 投信口：上面一片遮雨的唇。
    place(tinted(front(0.632, 3.07, 3.21, 0.56), 0x160c0a)),
    place(tinted(front(0.7, 3.23, 3.31, 0.66), shade(POST_RED, 0.92))),
    place(
      polygons(
        [-1, 1].map(
          (side) => [0.6, 0.7].flatMap((out, index) => (index === 0 ? [3.23, 3.31] : [3.31, 3.23]).map((y) => new Vector3(side * out * Math.sin(0.66), y, out * Math.cos(0.66)))),
        ),
        shade(POST_RED, 0.8), new Vector3(0, 3.27, 0.4),
      ),
    ),
    // 取信的門：把手與鎖孔。
    place(only(block(0.4, 0.46, 1.5, 1.78, 0.46, 0.52, 0x8c8478), 'front', 'left', 'right', 'up', 'down')),
  );
  faces.push({ size: [0.82, 2.2], shape: place(front(0.63, 0.75, 2.95, 0.65)), paint: postFront, px: 120 });
}

// ── 木箱 ─────────────────────────────────────────────────────────────────

/** 釘起來的木箱，正面朝南：前面橫的木條（中間透著黑）、兩側的板子；lid = 有蓋子。 */
function crate({ wood, matte }: AlleyParts, [x0, x1]: Spot, [y0, y1]: Spot, [z0, z1]: Spot, color: number, rng: Rng, slats: number, lid: boolean): void {
  const each = (y1 - y0) / slats;
  matte.push(panel(x0 + 0.06, x1 - 0.06, y0, y1, z1 - 0.07, 0x20150d));
  for (let row = 0; row < slats; row += 1) {
    wood.push(timber([x0, x1], [y0 + row * each + 0.025, y0 + (row + 1) * each - 0.025], [z1 - 0.05, z1], color, rng, 'front', 'up', 'down', 'left', 'right'));
  }
  for (const [a, b, face] of [[x0, x0 + 0.05, 'left'], [x1 - 0.05, x1, 'right']] as const) {
    wood.push(timber([a, b], [y0, y1], [z0, z1 - 0.05], color, rng, face, 'up'));
  }
  if (lid) {
    const wide = (z1 - z0) / 3;
    wood.push(...[0, 1, 2].map((plank) => timber([x0, x1], [y1 - 0.05, y1], [z0 + plank * wide + 0.02, z0 + (plank + 1) * wide - 0.02], color, rng, 'up')));
  }
}

// ── 菜攤 ─────────────────────────────────────────────────────────────────

/** 一種菜：一顆的半徑（寬、高、深）、顏色、一排擺幾顆、擺幾排。 */
interface Crop {
  readonly size: Point;
  readonly colors: readonly [number, number];
  readonly columns: number;
  readonly rows: number;
  /** 帶著葉子的（蘿蔔、紅蘿蔔）。 */
  readonly leafy?: true;
}
/** 五個攤子，由西到東：左邊一箱、右邊一箱、價牌。 */
const STANDS: readonly (readonly [Crop, Crop, SignPainter])[] = [
  [
    { size: [0.145, 0.13, 0.145], colors: [0xc4301f, 0xd8542a], columns: 5, rows: 3 },
    { size: [0.075, 0.075, 0.42], colors: [0x3f6b2c, 0x54803a], columns: 9, rows: 1 },
    PRICES[0],
  ],
  [
    { size: [0.14, 0.12, 0.14], colors: [0xe08a24, 0xe9a23a], columns: 5, rows: 3 },
    { size: [0.15, 0.14, 0.15], colors: [0xb52a24, 0xcf6a3a], columns: 5, rows: 3 },
    PRICES[1],
  ],
  [
    { size: [0.12, 0.12, 0.5], colors: [0xe9e4d2, 0xdcd8c0], columns: 6, rows: 1, leafy: true },
    { size: [0.085, 0.085, 0.4], colors: [0xd9702a, 0xe0843a], columns: 8, rows: 1, leafy: true },
    PRICES[2],
  ],
  [
    { size: [0.29, 0.24, 0.27], colors: [0x8fb26a, 0xa9c488], columns: 3, rows: 2 },
    { size: [0.11, 0.1, 0.2], colors: [0x3b2446, 0x4d2f58], columns: 6, rows: 2 },
    PRICES[3],
  ],
  [
    { size: [0.16, 0.12, 0.13], colors: [0xa5835a, 0xb7986c], columns: 5, rows: 3 },
    { size: [0.145, 0.14, 0.145], colors: [0xc2843c, 0xd09a52], columns: 5, rows: 3 },
    PRICES[4],
  ],
];

/** 一箱菜：斜斜地朝街，後面高。[x0, x1] 是箱子裡面。 */
function pile({ matte, leaves }: AlleyParts, crop: Crop, [x0, x1]: Spot, rng: Rng, low: boolean, seed: number): void {
  const { size: [wide, high, deep], colors, columns: most } = crop;
  const rows = low ? Math.min(2, crop.rows) : crop.rows;
  const [front, back] = [-9.14, -10.08];
  const onSlope = (z: number): number => 1.42 + ((z - front) / (back - front)) * 0.42;
  const columns = low ? Math.ceil(most / 2) : most;
  // 墊高的底板，兩側封起來。
  matte.push(polygons([
    [[x0, front], [x1, front], [x1, back], [x0, back]].map(([x = 0, z = 0]) => new Vector3(x, onSlope(z), z)),
    ...[x0, x1].map((x) => [new Vector3(x, 1.42, front), new Vector3(x, 1.42, back), new Vector3(x, onSlope(back), back)]),
  ], 0x4f3a24, new Vector3((x0 + x1) / 2, 1.5, back + 0.2)));
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const step = (x1 - x0) / columns;
      const x = x0 + (column + 0.5 + (row % 2 === 0 ? -0.08 : 0.14)) * step + (rng() - 0.5) * 0.03;
      const z = front + ((row + 0.5) / rows) * (back - front);
      const grown = 0.92 + 0.16 * rng();
      const body = new SphereGeometry(
        1, low ? 5 : 6, low ? 2 : 3, 0, Math.PI * 2, 0, Math.PI * 0.6,
      ).scale(low ? step * 0.52 : wide * grown, high * grown, deep * grown).rotateX(-0.42).rotateY((rng() - 0.5) * 0.3);
      matte.push(
        tinge(
          tinted(body, shade(rng() < 0.6 ? colors[0] : colors[1], 0.9 + 0.2 * rng())), (_x, y) => 0.72 + 0.34 * Math.max(0, Math.min(1, y / high)),
        ).translate(x, onSlope(z) + high * 0.55, z),
      );
    }
  }
  // 葉子朝著後面，攤在底板上。
  if (crop.leafy === true && !low) {
    leaves.push(...[0.2, 0.5, 0.8].map((at, index) => shrub(0.19, 0, 0, 0, 0x5c8a3a, 'low', seed + index).scale(1.3, 0.55, 0.8).translate(x0 + (x1 - x0) * at, 1.86, back + 0.13)));
  }
}

function vegetables(parts: AlleyParts, faces: SignFace[], low: boolean): void {
  const rng = createRng(0x7a08);
  const { matte } = parts;
  for (const [stand, [west, east, price]] of STANDS.entries()) {
    const x = 50 + 4 * stand;
    // 底下是倒過來的木箱，上面兩箱菜。
    crate(parts, [x - 1.72, x + 1.72], [0, 1.16], [-10.15, -9.04], 0x8a6642, rng, low ? 2 : 3, false);
    for (const [index, crop] of [west, east].entries()) {
      const inner: Spot = index === 0 ? [x - 1.72, x - 0.04] : [x + 0.04, x + 1.72];
      crate(parts, inner, [1.17, 1.5], [-10.12, -9.02], shade(0xb08a58, 0.94 + 0.1 * rng()), rng, 1, false);
      pile(parts, crop, [inner[0] + 0.06, inner[1] - 0.06], rng, low, 700 + stand * 10 + index * 3);
    }
    const lean = 0.1 * (rng() - 0.5);
    matte.push(only(block(x - 0.03 + lean, x + 0.03 + lean, 1.3, 2.05, -9.72, -9.66, 0xa98d58), 'front', 'left', 'right'));
    faces.push({ size: [0.84, 0.56], shape: flat([0.84, 0.56], [x + lean, 2.06, -9.62], 180, -10), paint: price, px: 100 });
  }
}

// ── 豆腐店的木箱 ─────────────────────────────────────────────────────────

function tofuBoxes(parts: AlleyParts, faces: SignFace[], low: boolean): void {
  const rng = createRng(0x70f0);
  for (const [x0, x1, y0, tone] of [[-23.16, -21.98, 0, 1], [-21.9, -20.72, 0, 0.9], [-22.66, -21.46, 1.06, 1.06]] as const) {
    crate(parts, [x0, x1], [y0, y0 + 1.04], [-10.15, -9.06], shade(0xb08a58, tone), rng, low ? 1 : 2, true);
    faces.push({ size: [0.86, 0.36], shape: flat([0.86, 0.36], [(x0 + x1) / 2, y0 + 0.77, -9.035]), paint: tofuBrand, px: 90 });
  }
}

// ── 花盆 ─────────────────────────────────────────────────────────────────

/** 盆子的顏色、葉子、花的兩種顏色、一朵多大、幾朵：繡球花大，天竺葵小。 */
const POTS: readonly (readonly [x: number, side: 1 | -1, pot: number, leaf: number, flowers: readonly [number, number], size: number, heads: number])[] = [
  [-42, -1, 0x9a5638, 0x4d7238, [0x6a78c4, 0x8f96da], 0.23, 4],
  [-38.4, -1, 0x2f4660, 0x56793c, [0xc46a9e, 0xdf98c0], 0.23, 4],
  [-34.8, -1, 0x8f5134, 0x48702f, [0xd8402f, 0xe06a50], 0.14, 6],
  [-31.2, -1, 0x5c3a28, 0x5d8040, [0xe3ae2e, 0xeecb62], 0.13, 6],
  [-31, 1, 0x9c5a3c, 0x4c7236, [0xdb5a7a, 0xe88aa2], 0.14, 6],
  [58, 1, 0x35506a, 0x54783a, [0xdb5a7a, 0xeb9ab0], 0.23, 4],
];

function flowerPots({ matte, leaves }: AlleyParts, low: boolean): void {
  POTS.forEach(([x, side, pot, leaf, flowers, size, heads], index) => {
    const rng = createRng(0x90 + index * 13);
    const z = side * (WALL - 0.64);
    const [radius, high] = [0.41 + 0.03 * rng(), 0.72 + 0.12 * rng()];
    const outline: readonly Spot[] = low
      ? [[0.7, 0], [1, high], [0.86, high - 0.06], [0.02, high - 0.08]]
      : [[0.68, 0], [0.92, high * 0.8], [1.06, high * 0.82], [1.06, high], [0.92, high], [0.9, high - 0.08], [0.02, high - 0.06]];
    matte.push(turned(outline.map(([wide, y]) => [wide * radius, y] as const), x, 0, z, pot, low ? 6 : 13));
    leaves.push(shrub(0.5, x, high + 0.36, z, leaf, low ? 'low' : 'high', 40 + index));
    // 花是染成花色的葉團，一朵一小叢；low 整盆一大叢。
    for (let head = 0; head < (low ? 1 : heads); head += 1) {
      const [angle, out] = [head * 2.4 + rng(), head === 0 ? 0 : 0.27 + 0.13 * rng()];
      const up = high + 0.84 - out * 0.75 + 0.06 * rng();
      leaves.push(
        shrub(
          low ? 0.36 : size * (0.85 + 0.3 * rng()), x + Math.cos(angle) * out, low ? up - 0.16 : up, z + Math.sin(angle) * out,
          flowers[head % 2] ?? leaf, 'low', 300 + index * 10 + head,
        ),
      );
    }
  });
}

// ── 防火用水 ─────────────────────────────────────────────────────────────

/** 兩層的木架子，四個紅水桶。 */
function fireBuckets({ wood, metal }: AlleyParts, faces: SignFace[], low: boolean): void {
  const rng = createRng(0xf18e);
  const [x, back, front] = [-47.3, -10.15, -9.32];
  for (const side of [-1, 1]) {
    wood.push(
      ...[back, front - 0.1].map(
        (z) => timber([x + side * 0.8 - 0.05, x + side * 0.8 + 0.05], [0, z === back ? 2.95 : 1.9], [z, z + 0.1], 0x6a4c34, rng, 'front', 'left', 'right', 'up'),
      ),
    );
  }
  for (const y of [0.36, 1.62]) {
    wood.push(
      ...[0, 1].map(
        (plank) => timber([x - 0.88, x + 0.88], [y, y + 0.08], [back + 0.02 + plank * 0.42, back + 0.41 + plank * 0.42], 0x7a5a3e, rng, 'front', 'up', 'down', 'left', 'right'),
      ),
    );
    for (const side of [-1, 1]) {
      const [cx, cz] = [x + side * 0.41, back + 0.44];
      const outline = low ? ([[0.25, 0], [0.34, 0.68]] as const) : ([[0.25, 0], [0.33, 0.64], [0.35, 0.65], [0.35, 0.69], [0.32, 0.69], [0.01, 0.5]] as const);
      metal.push(turned(outline, cx, y + 0.08, cz, 0xa92a20, low ? 7 : 14));
      if (!low) {
        metal.push(pipe(arc(0, 0, 0, 0.34, 8, 172, 9).map(([dx, dy]): Point => [cx + dx, y + 0.72 + dy * 0.5, cz + dy * 0.3]), 0.018, 0x6d6a62, 3, 'open'));
      }
      faces.push({ size: [0.46, 0.46], shape: new CylinderGeometry(0.322, 0.268, 0.46, low ? 3 : 7, 1, true, -0.75, 1.5).translate(cx, y + 0.42, cz), paint: bucketFront, px: 80 });
    }
  }
  wood.push(timber([x - 0.8, x + 0.8], [2.52, 2.94], [back + 0.1, back + 0.15], 0x8a6a48, rng, 'front', 'up', 'down', 'left', 'right'));
  faces.push({ size: [1.44, 0.34], shape: new PlaneGeometry(1.44, 0.34).translate(x, 2.73, back + 0.18), paint: fireWater, px: 80 });
}

export function streetThings(parts: AlleyParts, faces: SignFace[], low: boolean): void {
  postBox(parts, faces, low);
  vegetables(parts, faces, low);
  tofuBoxes(parts, faces, low);
  flowerPots(parts, low);
  fireBuckets(parts, faces, low);
}
