// 2-2 北側的宵夜 The Night Ladle：整夜不打烊的湯與派。黃磁磚與白鐵條的流線型門面，玻璃在門口彎進去；
// 圓角的雨棚上站著一排霓虹字，西邊一根直的鐵鰭，上面是一碗冒著熱氣的湯。座標見 nightNorthKit.ts。
import { CircleGeometry, SphereGeometry, Vector3, type BufferGeometry } from 'three';
import { signText } from '../level/environmentSigns';
import type { LightPanel } from '../render/lightBake';
import { glowSheet, pointAt, roundedFront, sweep, type Station } from './cinemaKit';
import type { Lamp } from './cinemaLobby';
import { dot, face, glow, glowing, item, plain, sheet, turned, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import {
  BACK,
  board,
  bothSides,
  ceilingOf,
  createInterior,
  cutout,
  floorOf,
  glowOn,
  hollowed,
  lightUp,
  massOf,
  NEON,
  neon,
  neonText,
  onSide,
  oval,
  post,
  rim,
  ringed,
  rooftop,
  sideOf,
  solid,
  strip,
  type NightBuilding,
  type Shop,
  type Spot,
  type Tube,
} from './nightNorthKit';
import { bar, block, only, rod, type Point } from './partShapes';
import { lettering } from './signLetters';
import { addressPlate, DARK_STEEL, glassDoor, glazing, panel, shell, stain, tube, wall } from './storefrontKit';
import { polygons, shade } from './victorianHouse';

const [X0, X1, TOP] = [36, 66, 18] as const;
const YELLOW = 0xc79128;
const STEEL = 0xa9adab;
const BLACK = 0x17181a;

/** 玻璃的線：門旁往裡，彎出來，再沿著人行道直直到東邊。 */
const GLASS = { door: 43, bend: 45.8, x1: 64.9, sill: 2.4, head: 9 } as const;
const ENTRY = { x0: 37.8, x1: GLASS.bend, top: 9.4, deep: 4.6 } as const;
const CANOPY = { x0: 36.5, x1: 65.6, front: 4.7, low: 9.4, high: 10.7, corner: 2.3 } as const;
/** 鐵鰭與上面的碗：x 是鰭的正中間，z 是碗的中心。 */
const FIN = { x: 38.4, z: 3.3, bowl: 17.6 } as const;

const LIGHTS: readonly LightPanel[] = [
  { at: [55, 5.6, 0.3], facing: 180, size: [19, 6.4], color: 0xffd694, strength: 2.7 },
  { at: [43.2, 5.4, -1.6], facing: 215, size: [4, 6], color: 0xffe0a6, strength: 1.2 },
  // 雨棚底下的圓燈、站在雨棚上的字往後照著牆、往街上照。
  { at: [51, CANOPY.low - 0.15, 2.5], facing: 'down', size: [26, 2.6], color: 0xffd9a0, strength: 3.2 },
  { at: [54.6, 12, 3.9], facing: 0, size: [19, 1.8], color: 0xffbe5c, strength: 1.1 },
  { at: [54.6, 12, 4.3], facing: 180, size: [19, 1.8], color: 0xffb04a, strength: 0.55 },
  { at: [FIN.x, FIN.bowl, FIN.z], facing: 'all', size: [3, 7], color: 0xffc46a, strength: 1 },
];

/** 從門旁到東邊的玻璃線。 */
function glassLine(steps: number): Station[] {
  const { door, bend, x1 } = GLASS;
  const radius = bend - door;
  return [
    { x: door, z: -ENTRY.deep, nx: -1, nz: 0 },
    ...Array.from({ length: steps + 1 }, (_, index): Station => {
      const angle = Math.PI - ((index / steps) * Math.PI) / 2;
      return { x: bend + radius * Math.cos(angle), z: -radius - 0.1 + radius * Math.sin(angle), nx: Math.cos(angle), nz: Math.sin(angle) };
    }),
    { x: x1, z: -0.1, nx: 0, nz: 1 },
  ];
}

// ── 店裡 ─────────────────────────────────────────────────────────────────

const ROOM = { x0: 36.9, x1: 65.3, back: -13.4, top: 9.7 } as const;
const COUNTER = { x0: 46.4, x1: 63.4, front: -5.6, back: -7.7, top: 3.5 } as const;
const PENDANTS = [48, 51.6, 55.2, 58.8, 62.4] as const;
const LAMPS: readonly Lamp[] = [
  ...PENDANTS.map((x): Lamp => ({ at: [x, 7.2, -6.4], light: [1.02, 0.8, 0.46], reach: 4.4 })),
  ...[45, 51, 57, 63].map((x): Lamp => ({ at: [x, 8.6, -11], light: [0.85, 0.68, 0.42], reach: 4 })),
  { at: [40, 8.8, -8], light: [0.9, 0.7, 0.42], reach: 4.5 },
];

/** 不鏽鋼的圓桶：左右各一道亮，中間映著外面的暗。 */
function gleam(geometry: BufferGeometry): BufferGeometry {
  const [normals, colors] = [geometry.getAttribute('normal'), geometry.getAttribute('color')];
  for (let index = 0; index < colors.count; index += 1) {
    const tone = 0.45 + 1.1 * Math.sin(normals.getX(index) * 2.6) ** 2;
    colors.setXYZ(index, colors.getX(index) * tone, colors.getY(index) * tone, colors.getZ(index) * tone);
  }
  return geometry;
}

/** 一格一格深淺不同的磁磚牆，朝 +Z。 */
function tiles(x0: number, x1: number, y0: number, y1: number, z: number, color: number, wide: number, high: number, rng: () => number): BufferGeometry {
  const [columns, rows] = [Math.max(1, Math.round((x1 - x0) / wide)), Math.max(1, Math.round((y1 - y0) / high))];
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  const gap = 0.018;
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const [a, b] = [x0 + ((x1 - x0) * column) / columns + gap, x0 + ((x1 - x0) * (column + 1)) / columns - gap];
      const [c, d] = [y0 + ((y1 - y0) * row) / rows + gap, y0 + ((y1 - y0) * (row + 1)) / rows - gap];
      faces.push([new Vector3(a, c, z), new Vector3(b, c, z), new Vector3(b, d, z), new Vector3(a, d, z)]);
      colors.push(shade(color, 0.86 + 0.24 * rng()));
    }
  }
  return polygons(faces, colors);
}

/** 檯面上：派櫃、咖啡機、糖罐與紙巾、幾碗湯。 */
function onCounter({ low, rng }: Shop, pieces: BufferGeometry[], glowIn: (geometry: BufferGeometry, light: Rgb) => void): void {
  const { top, front } = COUNTER;
  const sides = low ? 6 : 12;
  // 派櫃：三層玻璃架，每層幾個派；頂上有燈。
  const [a, b] = [58.6, 61.4];
  glowIn(panel(a, b, top + 0.1, top + 2.5, front - 1.55, 0), [0.95, 0.74, 0.42]);
  glowIn(only(block(a, b, top + 2.45, top + 2.55, front - 1.5, front - 0.4, 0), 'front', 'down'), [2.6, 2.1, 1.3]);
  pieces.push(item(a - 0.1, a, top, top + 2.7, front - 1.6, front - 0.35, 0xd0d2cf), item(b, b + 0.1, top, top + 2.7, front - 1.6, front - 0.35, 0xd0d2cf), item(a - 0.1, b + 0.1, top + 2.55, top + 2.75, front - 1.6, front - 0.35, 0xd0d2cf));
  const crusts = [0xc98a3c, 0xa8321f, 0xe3c878, 0x7a3a22, 0xf0e2c0, 0xb86a2a];
  for (let shelf = 0; shelf < 3; shelf += 1) {
    const y = top + 0.12 + shelf * 0.78;
    pieces.push(item(a, b, y - 0.05, y, front - 1.5, front - 0.4, 0xe8e6dc));
    for (let index = 0; index < 3; index += 1) {
      const color = crusts[Math.floor(rng() * 6)] ?? 0;
      const x = a + 0.5 + index * 0.9;
      pieces.push(low ? plain(cutout([[x - 0.4, y], [x + 0.4, y], [x + 0.36, y + 0.18], [x, y + 0.28], [x - 0.36, y + 0.18]], front - 0.6, color)) : turned([[0.4, y], [0.42, y + 0.16], [0, y + 0.27]], x, front - 0.95, color, 9));
    }
  }
  // 三碗還冒著熱氣的湯、筷架與杯子；糖罐、紙巾盒排在檯面後緣。
  for (const [index, x] of [47.8, 51.2, 55.6].entries()) {
    pieces.push(turned(low ? [[0.18, top], [0.44, top + 0.32]] : [[0.18, top], [0.42, top + 0.26], [0.44, top + 0.32]], x, front - 0.75, [0xb8322a, 0xe6dfcc, 0x2f6f78][index] ?? 0, sides), dot(0, 0, 0, 0.4, 0xb8642a, sides).rotateX(-Math.PI / 2).translate(x, top + 0.29, front - 0.75), turned([[0.14, top], [0.16, top + 0.38]], x + 0.75, front - 0.6, 0xf0e8d4, low ? 5 : 8));
  }
  for (const x of [49.4, 53.4, 57.2]) {
    const bottle = (at: number, z: number, color: number): BufferGeometry => (low ? face(at - 0.11, at + 0.11, top, top + 0.48, z, color) : turned([[0.12, top], [0.12, top + 0.42], [0.06, top + 0.5]], at, z, color, 7));
    pieces.push(face(x - 0.16, x + 0.16, top, top + 0.42, front - 0.85, 0xc4c8c6), bottle(x + 0.4, front - 0.95, 0xc23a24), bottle(x + 0.66, front - 1, 0xe6c23c));
  }
}

/** 後檯：爐子上三大鍋湯、抽油煙罩、兩台咖啡機、疊起來的碗盤、上面一排菜單燈箱。 */
function backBar({ low, rng }: Shop, pieces: BufferGeometry[], glowIn: (geometry: BufferGeometry, light: Rgb) => void): void {
  const { back } = ROOM;
  const sides = low ? 6 : 14;
  pieces.push(item(44, 65, 0, 3.3, back, back + 2, 0x9ea2a0), item(43.9, 65, 3.3, 3.42, back, back + 2.1, 0xd4d7d4));
  for (const x of low ? [] : [47, 50, 53, 56, 59, 62]) {
    pieces.push(face(x - 0.02, x + 0.02, 0.2, 3.2, back + 2.01, 0x4c4f4e));
  }
  for (const [index, x] of [46.2, 48.7, 51.2].entries()) {
    const lid = 5.14 + index * 0.25;
    pieces.push(gleam(turned([[0.98, 3.45], [1, lid]], x, back + 1.1, 0xd6d9d6, sides)), turned(low ? [[1.04, lid], [0, lid + 0.45]] : [[1.05, lid], [0.5, lid + 0.28], [0.12, lid + 0.32], [0.12, lid + 0.48], [0, lid + 0.5]], x, back + 1.1, 0xbfc3c0, sides));
  }
  // 抽油煙罩：斜的前緣，底下的燈照著鍋子。
  const hood = (y: number, z: number): [Vector3, Vector3] => [new Vector3(44.6, y, z), new Vector3(52.8, y, z)];
  const [lowA, lowB] = hood(7, back + 2.5);
  const [highA, highB] = hood(8.6, back + 1.1);
  pieces.push(plain(polygons([[lowA, lowB, highB, highA]], 0xc3c7c4)), item(44.6, 52.8, 6.75, 7, back, back + 2.52, 0xd9dcd9), item(44.6, 52.8, 8.6, ROOM.top, back, back + 1.1, 0xb4b8b5));
  glowIn(only(block(45.4, 52, 6.72, 6.75, back + 0.8, back + 2, 0), 'down', 'front'), [3, 2.4, 1.5]);
  // 咖啡機：兩個直的桶與一台有玻璃壺的。
  for (const x of [54.4, 55.6]) {
    pieces.push(gleam(turned(low ? [[0.44, 3.45], [0.44, 5.3], [0, 5.7]] : [[0.44, 3.45], [0.44, 5.3], [0.3, 5.5], [0.08, 5.6], [0, 5.75]], x, back + 1.2, 0xdcdfdc, sides)), face(x - 0.12, x + 0.12, 3.9, 4.8, back + 1.66, 0x5a3218));
  }
  pieces.push(item(57, 59, 3.45, 5, back + 0.4, back + 1.6, 0x2a2c2c), item(57.1, 58.9, 3.9, 4.6, back + 1.55, back + 1.62, 0x101010));
  for (const x of [57.5, 58.5]) {
    pieces.push(turned([[0.26, 3.6], [0.32, 3.9], [0.16, 4.25]], x, back + 1.75, 0x3a1a0a, low ? 5 : 9));
    glowIn(face(x - 0.05, x + 0.05, 4.75, 4.85, back + 1.64, 0), [2.2, 0.25, 0.1]);
  }
  // 碗盤的架子：右邊兩層，一疊一疊。
  for (const y of [4.6, 6]) {
    pieces.push(item(60, 65, y - 0.1, y, back, back + 1.1, 0xc4c8c6));
    for (let index = 0; index < (low ? 4 : 7); index += 1) {
      const color = [0xefe8d6, 0xd9a02c, 0x9a2c22, 0xefe8d6][Math.floor(rng() * 4)] ?? 0;
      const [x, tall] = [60.5 + (index * 4.1) / (low ? 3 : 6), 0.5 + 0.4 * rng()];
      pieces.push(low ? plain(cutout([[x - 0.22, y], [x + 0.22, y], [x + 0.3, y + tall], [x - 0.3, y + tall]], back + 0.9, color)) : turned([[0.22, y], [0.3, y + tall]], x, back + 0.6, color, 8));
    }
  }
  // 菜單：四片燈箱，彩色的圖與一行一行的字（看不出內容）。
  for (let index = 0; index < 4; index += 1) {
    const [a, b] = [53.4 + index * 2.95, 56.1 + index * 2.95];
    pieces.push(item(a - 0.1, b + 0.1, 7.1, 9.3, back, back + 0.3, 0x3a3c3b));
    glowIn(glowSheet(a, b, 7.25, 9.15, back + 0.31, 2, 2, () => [1, 1, 1]), index % 2 === 0 ? [1.5, 1.2, 0.72] : [1.35, 0.86, 0.3]);
    glowIn(dot(a + 0.7, 8.35, back + 0.33, 0.5, 0, low ? 6 : 12), [0.9, 0.28, 0.1]);
    glowIn(dot(a + 0.7, 8.4, back + 0.34, 0.34, 0, low ? 6 : 12), [1.5, 0.85, 0.3]);
    for (let row = 0; row < (low ? 3 : 5); row += 1) {
      glowIn(face(a + 1.4, a + 2.1 + 0.4 * rng(), 8.85 - row * 0.3, 8.95 - row * 0.3, back + 0.33, 0), [0.22, 0.13, 0.08]);
    }
  }
}

/** 東邊的牆，朝 +Z 做：腰線以下是黃磁磚，上面三張裱起來的湯。 */
function eastWall(low: boolean, long: number, rng: () => number): BufferGeometry[] {
  const pieces = [plain(tiles(0, long, 0, 5, 0, YELLOW, low ? 3.3 : 1.45, low ? 5 : 1, rng))];
  for (const [index, x] of low ? [] : [4.6, 7.2, 9.8].entries()) {
    const color = [0xb8322a, 0x2f6f78, 0xd9a02c][index] ?? 0;
    pieces.push(item(x - 0.85, x + 0.85, 5.9, 7.9, 0, 0.12, 0x4a2a16), face(x - 0.7, x + 0.7, 6.05, 7.75, 0.13, 0xe9dcb8), plain(cutout(oval(x, 7, 0.5, 0.5, 180, 360, 10), 0.14, color)), face(x - 0.58, x + 0.58, 7, 7.07, 0.15, shade(color, 0.6)));
    for (const dx of [-0.25, 0, 0.25]) {
      pieces.push(face(x + dx - 0.03, x + dx + 0.03, 7.15, 7.5, 0.14, 0x9a8c6c));
    }
  }
  return pieces;
}

function kitchen(shop: Shop): void {
  const { low } = shop;
  const room = createInterior(shop);
  const { solid: pieces } = room;
  const glowIn = (geometry: BufferGeometry, light: Rgb): void => {
    glow(room, geometry, light);
  };
  const { x0, x1, back, top } = ROOM;
  const { front, top: high } = COUNTER;
  // 格子地板、白天花板、黃磁磚腰線的白牆。
  const size = low ? 4.6 : 1.9;
  const [checks, tones]: [Vector3[][], number[]] = [[], []];
  for (let column = 0; column * size < x1 - x0; column += 1) {
    for (let row = 0; row * size < 7; row += 1) {
      const [a, b, c, d] = [x0 + column * size, Math.min(x1, x0 + (column + 1) * size), -0.3 - (row + 1) * size, -0.3 - row * size];
      checks.push([new Vector3(a, 0.04, d), new Vector3(b, 0.04, d), new Vector3(b, 0.04, c), new Vector3(a, 0.04, c)]);
      tones.push((column + row) % 2 === 0 ? 0xd9cfb4 : 0x33302c);
    }
  }
  pieces.push(
    plain(polygons(checks, tones, new Vector3(50, -9, -4))),
    floorOf(x0, x1, back, -8, 0.03, 0x6a5a48, low ? 2 : 12, low ? 1 : 2),
    ceilingOf(x0, x1, back, -0.3, top, 0xd9d0ba, low ? 6 : 16, low ? 2 : 6),
    sheet(x0, x1, 5, top, back, 0xd6cbb0, low ? 6 : 18, low ? 2 : 4),
    plain(tiles(x0, x1, 3, 5, back + 0.01, YELLOW, low ? 4 : 1.8, 1, shop.rng)),
    ...onSide(eastWall(low, -0.3 - back, shop.rng), x1, back, -1),
    sideOf(x1, back, -0.3, 5, top, -1, 0xd6cbb0, low ? 3 : 7, 2),
    sideOf(x0, back, -5, 0, top, 1, 0xd6cbb0, low ? 2 : 4, low ? 2 : 3),
  );
  // 吧台：左端是圓的，不鏽鋼的橫條、黃磁磚、黑色的踢腳、亮的檯面。
  const middle = (front + COUNTER.back) / 2;
  const half = (front - COUNTER.back) / 2;
  const nose: Station[] = [
    ...Array.from({ length: low ? 4 : 9 }, (_, index): Station => {
      const angle = Math.PI - (index / (low ? 3 : 8)) * (Math.PI / 2);
      return { x: COUNTER.x0 + half * Math.cos(angle), z: middle + half * Math.sin(angle), nx: Math.cos(angle), nz: Math.sin(angle) };
    }),
    ...Array.from({ length: low ? 4 : 9 }, (_, index): Station => ({ x: COUNTER.x0 + ((COUNTER.x1 - COUNTER.x0) * (index + 1)) / (low ? 4 : 9), z: front, nx: 0, nz: 1 })),
  ];
  const band = (y0: number, y1: number, out: number, color: number): BufferGeometry => plain(sweep(nose, [[out, y0], [out, y1]], color));
  pieces.push(band(0, 0.5, -0.2, BLACK), band(0.5, 1.6, 0, YELLOW), band(1.6, 1.85, 0.05, 0xdfe2df), band(1.85, 2.95, 0, YELLOW), band(2.95, high - 0.2, 0.05, 0xdfe2df), band(high - 0.2, high, 0.3, 0xe8eae6));
  pieces.push(plain(polygons([[...nose.map((station) => pointAt(station, 0.3, high)), new Vector3(COUNTER.x1, high, COUNTER.back), new Vector3(COUNTER.x0, high, COUNTER.back)]], 0xb9a98a, new Vector3(55, 0, middle))));
  onCounter(shop, pieces, glowIn);
  backBar(shop, pieces, glowIn);
  // 圓凳：鍍鉻的腳與圈、紅色的墊子。
  for (let x = 47.2; x < 63; x += 2.15) {
    pieces.push(low ? face(x - 0.12, x + 0.12, 0, 2.2, -4.1, 0xd6d9d6) : gleam(turned([[0.14, 0], [0.12, 2.2]], x, -4.1, 0xd6d9d6, 6)), turned(low ? [[0.64, 2.2], [0.62, 2.55], [0, 2.62]] : [[0.62, 2.2], [0.66, 2.32], [0.62, 2.55], [0, 2.62]], x, -4.1, 0xa8261c, low ? 5 : 9));
    if (!low) {
      pieces.push(gleam(turned([[0.64, 2.18], [0.67, 2.3]], x, -4.1, 0xe6e8e6, 9)));
    }
  }
  // 吊燈：白玻璃的罩子，一盞一盞。
  for (const x of PENDANTS) {
    pieces.push(face(x - 0.03, x + 0.03, 7.7, top, -6.4, 0x3a3a38));
    glowIn(turned(low ? [[0.4, 6.92], [0.56, 7.25], [0.1, 7.75]] : [[0.2, 6.9], [0.52, 7.05], [0.56, 7.3], [0.3, 7.6], [0.1, 7.75]], x, -6.4, 0, low ? 6 : 14), [2.7, 2.15, 1.25]);
  }
  // 窗邊：從天花板吊下來的鐵桿掛著銅鍋與長柄勺；窗台上一排醃菜的玻璃罐。
  pieces.push(plain(rod([46.6, 8.5, -1.3], [64.4, 8.5, -1.3], 0.05, 0.05, 0xc9a262, 4)));
  for (const x of [47, 55.5, 64]) {
    pieces.push(plain(rod([x, 8.5, -1.3], [x, top, -1.3], 0.03, 0.03, 0xc9a262, 3)));
  }
  for (const [index, x] of [47.9, 49.3, 50.6, 52.1, 53.8, 57, 58.6, 60, 61.6, 63].entries()) {
    const copper = index % 3 === 1 ? 0xc9cdca : 0xc07438;
    const long = 1.1 + 0.35 * ((index * 7) % 3);
    pieces.push(low ? face(x - 0.05, x + 0.05, 8.5 - long, 8.5, -1.26, copper) : plain(rod([x, 8.5, -1.3], [x, 8.5 - long, -1.3], 0.045, 0.05, copper, 4)));
    const end = 8.5 - long;
    if (index % 3 === 2) {
      // 平底鍋看得到鍋底：外圈亮、裡面暗。
      pieces.push(...[[0.56, 1], [0.45, 0.5]].map(([radius = 0, tone = 0], layer) => plain(cutout(oval(x, end - 0.5, radius, radius, 0, 360, low ? 7 : 14).slice(1), -1.28 + layer * 0.02, shade(copper, tone)))));
    } else {
      pieces.push(plain(tinted(new SphereGeometry(0.34, low ? 6 : 10, low ? 2 : 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(x, end, -1.15), copper)));
    }
  }
  pieces.push(item(46.2, 64.8, 2.1, 2.45, -1.3, -0.4, 0xcfd2cf), plain(sweep(glassLine(low ? 3 : 8).slice(0, -1), [[-0.1, 2.45], [-0.95, 2.45]], 0xcfd2cf)));
  const pickles = [0x7a9a34, 0xc9572a, 0xd9b84a, 0x8a2c3a, 0xb8c46a];
  for (const x of [47, 47.9, 48.8, 53.4, 54.2, 60.6, 61.5, 62.4]) {
    pieces.push(
      turned(low ? [[0.33, 2.45], [0.3, 3.36]] : [[0.3, 2.45], [0.34, 2.6], [0.34, 3.2], [0.22, 3.36]], x, -0.9, pickles[Math.floor(shop.rng() * 5)] ?? 0, low ? 5 : 9),
      turned(low ? [[0.28, 3.34], [0, 3.48]] : [[0.25, 3.34], [0.25, 3.46], [0, 3.48]], x, -0.9, 0xd9c27a, low ? 5 : 9),
    );
  }
  // 門裡面：亮著的冷藏櫃，一層一層的瓶子。
  glowIn(glowSheet(38.4, 41.8, 0.6, 7, back + 1.5, 2, 3, () => [1, 1, 1]), [0.95, 1.05, 1]);
  pieces.push(item(38.2, 38.4, 0, 7.4, back, back + 1.7, 0x33363a), item(41.8, 42, 0, 7.4, back, back + 1.7, 0x33363a), item(38.2, 42, 7, 7.7, back, back + 1.7, 0xa8261c), face(40.05, 40.15, 0.6, 7, back + 1.72, 0x33363a));
  for (let shelf = 0; shelf < 4; shelf += 1) {
    for (let index = 0; index < (low ? 4 : 9); index += 1) {
      const x = 38.65 + (index * 2.9) / (low ? 3 : 8);
      glowIn(face(x - 0.13, x + 0.13, 1 + shelf * 1.5, 1.95 + shelf * 1.5, back + 1.55, 0), ([[0.9, 0.35, 0.08], [0.2, 0.5, 0.18], [0.75, 0.6, 0.15], [0.5, 0.1, 0.1], [0.15, 0.3, 0.55]] as const)[Math.floor(shop.rng() * 5)] ?? [0.3, 0.3, 0.3]);
    }
  }
  lightUp(shop, room, LAMPS, 1.45);
}

// ── 門面 ─────────────────────────────────────────────────────────────────

function storefront(shop: Shop): void {
  const { parts, low, rng } = shop;
  const line = glassLine(low ? 3 : 8);
  const { bend, door, x1, sill, head } = GLASS;
  // 矮牆：黑的踢腳、黃磁磚、上下兩道白鐵條；彎的地方是一整條，直的地方一塊一塊。
  parts.enamel.push(sweep(line, [[0, 0], [0, 0.45]], BLACK), sweep(line.slice(0, -1), [[0, 0.45], [0, sill - 0.2]], YELLOW));
  parts.trim.push(sweep(line, [[0.02, 0.45], [0.1, 0.48], [0.1, 0.62], [0.02, 0.65]], STEEL), sweep(line, [[0.02, sill - 0.22], [0.16, sill - 0.18], [0.16, sill], [0, sill + 0.02]], STEEL), sweep(line, [[0.02, head - 0.06], [0.12, head - 0.06], [0.12, head + 0.42]], STEEL));
  parts.enamel.push(tiles(bend, x1, 0.65, sill - 0.22, -0.09, YELLOW, low ? 1.6 : 0.62, low ? 0.8 : 0.5, rng), panel(bend, x1, 0.6, sill - 0.2, -0.1, shade(YELLOW, 0.4)));
  // 彎的玻璃與直的三大片。
  for (const [index, to] of line.slice(1, -1).entries()) {
    const from = line[index] ?? to;
    parts.glass.push(polygons([[pointAt(from, 0, sill), pointAt(to, 0, sill), pointAt(to, 0, head), pointAt(from, 0, head)]], 0xffffff));
  }
  glazing(parts, -0.1, [bend, bend + 6.4, bend + 12.8, x1], [sill, head], STEEL, 0.12, 0.16);
  // 門：白鐵的框，兩旁是玻璃；上面到雨棚是黃磁磚。
  const z = -ENTRY.deep;
  glassDoor(parts, 38.9, 42.4, 7.5, z + 0.05, STEEL, 39.3);
  glazing(parts, z, [ENTRY.x0, 38.8, 42.5, door], [0.1, 7.6, ENTRY.top], STEEL, 0.16, 0.24);
  // 門廊西邊的牆：也是磁磚，掛著一塊裱起來的菜單。
  const menu = [panel(1.5, 3.3, 4.3, 7, 0.06, STEEL), panel(1.6, 3.2, 4.4, 6.9, 0.08, 0xe6dcc0), ...[0, 1, 2, 3, 4, 5].map((row) => panel(1.8, 2.7 + 0.3 * ((row * 7) % 3) * 0.5, 6.4 - row * 0.33, 6.5 - row * 0.33, 0.1, row === 0 ? 0x9a2c22 : 0x5a4a38))];
  parts.enamel.push(
    ...onSide([panel(0, ENTRY.deep, 0, 0.5, 0.02, BLACK), panel(0, ENTRY.deep, 0.5, ENTRY.top, 0, shade(YELLOW, 0.4)), tiles(0, ENTRY.deep, 0.5, ENTRY.top, 0.02, YELLOW, low ? 2.3 : 0.6, low ? 3 : 0.75, rng), ...(low ? [] : menu)], ENTRY.x0, 0, 1),
  );
  parts.trim.push(only(block(ENTRY.x0, ENTRY.x1, ENTRY.top, ENTRY.top + 0.1, z, 0.1, 0xd8d0ba), 'down'));
  // 門廊的地：比店裡的格子地板高一點點，蓋得住它。
  const step = 0.07;
  parts.stone.push(only(block(ENTRY.x0, door, -0.1, step, z, -0.05, 0x5a5650), 'up', 'front'), polygons([[...line.slice(1, -1).map((station) => new Vector3(station.x, step, station.z)), new Vector3(bend, step, 0), new Vector3(door, step, 0)]], 0x5a5650, new Vector3(44, -9, -1)));
}

/** 圓角的雨棚：白鐵的飾帶夾著兩條霓虹，底下一排圓燈，上面站著店名。 */
function canopy(shop: Shop): void {
  const { parts, options, low } = shop;
  const { x0, x1, front, low: y0, high: y1, corner } = CANOPY;
  const edge = roundedFront(x0, x1, 0, front, corner, low ? 3 : 8);
  parts.trim.push(sweep(edge, [[-0.2, y0], [0, y0 + 0.12], [0, y0 + 0.36]], STEEL), sweep(edge, [[0, y1 - 0.36], [0, y1 - 0.12], [-0.2, y1]], STEEL));
  parts.enamel.push(sweep(edge, [[0, y0 + 0.36], [-0.1, y0 + 0.4], [-0.1, y1 - 0.4], [0, y1 - 0.36]], 0x7c1f18));
  const lines = [y0 + 0.5, y1 - 0.5].map((y, index): Tube => ({ points: edge.map((station) => pointAt(station, 0.02, y).toArray()), light: index === 0 ? NEON.red : NEON.gold }));
  neon(shop, lines, 0.055);
  const flat = (y: number, inset: number): Vector3[] => edge.map((station) => pointAt(station, -inset, y));
  parts.metal.push(polygons([flat(y1, 0.2)], 0x6a6b68, new Vector3(51, 0, 1)));
  parts.trim.push(polygons([flat(y0, 0.2)], 0xd8cfb8, new Vector3(51, 90, 1)));
  for (let index = 0; index < 8; index += 1) {
    const x = x0 + 2.4 + (index * (x1 - x0 - 4.8)) / 7;
    parts.inside.push(glowing(new CircleGeometry(0.42, low ? 6 : 12).rotateX(Math.PI / 2).translate(x, y0 - 0.02, 2.7), options.lampsLit ? [4.6, 3.7, 2.3] : [0.6, 0.57, 0.5]));
    if (!low) {
      parts.trim.push(tube(0.5, 0.46, 0.1, x, y0 - 0.08, 2.7, STEEL, 12));
    }
  }
  // 字：站在一根橫桿上的鐵皮字，每個字中間一條金黃的管子。
  const name = signText('city_street', 'THE NIGHT LADLE');
  const where = { x: 54.8, y: y1 + 0.5, height: 1.95, tracking: 0.17 };
  const tubes = neonText(shop, name, { ...where, z: 4 }, NEON.gold, 0.07);
  if (!low) {
    glowOn(shop, lettering(name, { ...where, z: 3.86, depth: 0, color: 0x8a2a1c }, 'high'), tubes, 0.16);
    parts.metal.push(lettering(name, { ...where, z: 3.8, depth: 0.05, color: 0x2a1512 }, 'low'));
  }
  for (const y of [y1 + 0.35, y1 + 2.2]) {
    parts.metal.push(strip(44.4, 65.2, y - 0.05, y + 0.05, 3.62, 3.72, DARK_STEEL));
  }
  for (const x of [44.8, 49.8, 54.8, 59.8, 64.8]) {
    parts.metal.push(...(low ? [panel(x - 0.06, x + 0.06, y1, y1 + 2.3, 3.66, DARK_STEEL)] : [post(x - 0.06, x + 0.06, y1, y1 + 2.3, 3.56, 3.68, DARK_STEEL), only(bar([x, y1 + 2.1, 3.6], [x, y1, 1.6], 0.08, DARK_STEEL), 'left', 'right', 'up', 'down')]));
  }
}

/** 西邊直的鐵鰭：三道稜，前面掛著 OPEN 24 HOURS，頂上一碗湯、一支長柄勺與三縷熱氣。 */
function fin(shop: Shop): void {
  const { parts, low } = shop;
  const { x, z, bowl } = FIN;
  const [open, number, hours] = signText('city_street', 'OPEN 24 HOURS').split(' ') as [string, string, string];
  for (const [a, b, tone] of [[0, 0.5, 0.8], [0.6, 1, 0.95], [1.1, 1.5, 1.05]] as const) {
    parts.trim.push(solid(x - 0.4, x + 0.4, CANOPY.high, 23.4 - a, a, b, shade(STEEL, tone)));
  }
  const steps = low ? 6 : 12;
  // 立在空中的管子（熱氣、勺柄）兩面共用一條：都做在正中間。
  const [thick, middle] = [0.6, -0.28];
  bothSides(shop, x, z, thick, (side, outward) => {
    // 牌子：深紅的鐵皮，三行字。
    const [half, y0, y1] = [1.55, 11.3, 16.2];
    const lines = [
      ...neonText(side, open, { x: 0, y: 14.95, z: 0.14, height: 0.85, tracking: 0.17 }, NEON.green, 0.045),
      ...neonText(side, number, { x: 0, y: 12.75, z: 0.14, height: 1.85, tracking: 0.17 }, NEON.gold, 0.07),
      ...neonText(side, hours, { x: 0, y: 11.7, z: 0.14, height: 0.66, tracking: 0.17 }, NEON.green, 0.04),
    ];
    const frame: Tube = { points: [[-half + 0.1, y0 + 0.1, 0.1], [half - 0.1, y0 + 0.1, 0.1], [half - 0.1, y1 - 0.1, 0.1], [-half + 0.1, y1 - 0.1, 0.1]], closed: true, light: NEON.red };
    neon(side, [frame], 0.045);
    glowOn(side, board(-half, half, y0, y1, 0, 0x5a1712, low ? 0.8 : 0.32), [...lines, frame], 0.2);
    // 碗：半圓的碗身、碗口、碗腳；勺子斜斜插著；熱氣往上飄。
    const rimY = bowl + 2.2;
    const shape: Spot[] = [[-0.75, bowl - 0.1], [0.75, bowl - 0.1], [0.9, bowl + 0.25], ...oval(0, rimY, 2, 2, -62, 0, Math.round(steps / 2)), ...oval(0, rimY, 2, 2, 180, 242, Math.round(steps / 2)), [-0.9, bowl + 0.25]];
    const curve: Tube = { points: [...oval(0, rimY, 1.86, 1.86, 180, 360, steps)].map(([px, py]) => [px, py, 0.14] as const), closed: true, light: NEON.gold };
    const stripe: Tube = { points: oval(0, rimY, 1.86, 1.86, 200, 340, steps).map(([px, py]) => [px * 0.93, rimY - 0.55 + (py - rimY) * 0.12, 0.14] as const), light: NEON.red };
    const handle: Tube[] = [
      { points: ([[0.5, rimY + 0.1], [1.75, rimY + 3], [2.05, rimY + 3.1], [2.1, rimY + 2.8]] as const).map(([px, py]) => [outward * px, py, middle] as const), light: NEON.white },
    ];
    const steam = [-1.05, -0.35, 0.35].map((px, index): Tube => ({
      points: Array.from({ length: low ? 6 : 12 }, (_, step): Point => {
        const t = step / (low ? 5 : 11);
        return [outward * (px + 0.24 * Math.sin(index * 1.4 + t * 6.6)), rimY + 0.45 + t * (index === 1 ? 2.9 : 2.2), middle];
      }),
      light: NEON.teal,
    }));
    const tubes = [curve, stripe, ...handle, ...steam];
    neon(side, tubes, 0.065);
    glowOn(side, ringed(shape, [0, rimY - 0.7], 0, 0xb0501c, low ? [1, 0.6] : [1, 0.84, 0.6, 0.32]), tubes, 0.4);
    side.parts.trim.push(rim(shape, -thick / 2, 0, 0x8a3a16));
  });
  // 兩面之間的側邊、撐著熱氣與勺子的細鐵桿、接到鰭上的橫桿。
  parts.metal.push(only(block(x - 0.3, x + 0.3, 11.3, 16.2, z - 1.55, z + 1.55, 0x3a100d), 'front', 'up', 'down'));
  for (const y of [12.2, 15.4, bowl + 0.6, bowl + 1.8, bowl + 3.8]) {
    parts.metal.push(only(bar([x, y, 1.4], [x, y, y > bowl + 3 ? z + 1.6 : z - 1], 0.1, DARK_STEEL), 'left', 'right', 'up', 'down'));
  }
}

function build(shop: Shop): void {
  const { parts, low, rng } = shop;
  const { x1 } = GLASS;
  parts.stucco.push(wall([X0, X1, 0, TOP - 0.5], 0, 0x4a4438, [[ENTRY.x0, x1, 0, ENTRY.top]], 0.3));
  shell(parts, parts.stucco, { x0: X0, x1: X1, back: BACK, front: 0, base: 0, top: TOP, deck: 15.8, color: 0x8d8471, cap: { height: 0.5, out: 0.4, color: STEEL } });
  // 雨棚上面的牆：大片的黃搪瓷板，兩道白鐵條；牆墩也是黃磁磚。
  parts.enamel.push(tiles(X0 + 0.1, X1 - 0.1, 10.9, 16.4, 0.06, YELLOW, low ? 4.9 : 2.45, low ? 2.7 : 1.35, rng));
  for (const [a, b] of [[X0, ENTRY.x0], [x1, X1]] as const) {
    parts.enamel.push(tiles(a, b, 0.5, ENTRY.top, 0.05, YELLOW, low ? 2 : 0.6, low ? 1.8 : 0.75, rng), solid(a, b, 0, 0.5, 0, 0.1, BLACK));
  }
  parts.trim.push(strip(X0, X1, 16.5, 16.75, 0, 0.22, STEEL), strip(X0, X1, 16.95, 17.2, 0, 0.3, STEEL), strip(X0, X1, 13.55, 13.7, 0, 0.12, STEEL));
  parts.stains.push(stain(60, 9, 16.5, low ? 4 : 9, 2.6, 0.06, 4100), stain(43, 8, 16.5, low ? 3 : 8, 2.2, 0.06, 4200));
  kitchen(shop);
  storefront(shop);
  canopy(shop);
  fin(shop);
  addressPlate(parts, 65.4, 7.9, 0.06);
  // 屋頂：廚房的排煙管、兩個大風扇、冷氣。
  rooftop(shop, 15.8, [[57, -30, 8]], [[49, -12, 1.5], [53.5, -13, 1.1]]);
  parts.metal.push(block(44, 47, 15.8, 18.6, -22, -19, 0x8d918e), block(44.6, 46.4, 16.4, 18, -19, -13, 0x9a9e9b));
}

const MASS = massOf(X0, X1, TOP);

/** 雨棚（連上面的字）與鐵鰭也擋鏡頭；佔地不到 10 平方呎的鏡頭不理，所以比鐵鰭寬一點。 */
const HIGH_BLOCKS = [
  { x0: CANOPY.x0, x1: CANOPY.x1, front: CANOPY.front, back: 0, base: CANOPY.low, top: CANOPY.high + 2.6 },
  { x0: FIN.x - 1, x1: FIN.x + 1, front: FIN.z + 2, back: 0, base: CANOPY.low, top: 23.4 },
];

export const LADLE: NightBuilding = { build, blocks: [MASS, ...HIGH_BLOCKS], lights: LIGHTS, solids: hollowed(MASS, { x0: ENTRY.x0, x1: ENTRY.x1, top: ENTRY.top, deep: ENTRY.deep }) };
