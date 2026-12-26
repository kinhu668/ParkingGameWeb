// 2-2 北側轉角的旅館 Thimble Hotel：褐紅的磚、石頭的底層、綠鐵皮的簷口；亮著的大廳裡有櫃檯、鑰匙格與扶手椅，
// 西邊一塊直的霓虹招牌，頂上是一個頂針。東牆（x = 97）朝著有紅綠燈的橫街，牆上是褪色的頂針與線軸壁畫。座標見 nightNorthKit.ts。
import { Vector3, type BufferGeometry } from 'three';
import { signText } from '../level/environmentSigns';
import type { LightPanel } from '../render/lightBake';
import { EAST, place } from './alleyKit';
import { windowUnit, type WindowLife } from './alleyWindows';
import { dim, glowSheet } from './cinemaKit';
import type { Lamp } from './cinemaLobby';
import { dot, face, glow, glowing, item, plain, sheet, turned, type Rgb } from './interiorKit';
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
  neckLamp,
  NEON,
  neon,
  neonText,
  onSide,
  oval,
  pleats,
  post,
  rim,
  ringed,
  rooftop,
  sideOf,
  soffitBulbs,
  solid,
  spout,
  strip,
  upperWindow,
  type NightBuilding,
  type Shop,
  type Spot,
  type Tube,
} from './nightNorthKit';
import { bar, block, only, rod } from './partShapes';
import { addressPlate, DARK_STEEL, electricalBox, glazing, louver, panel, shell, stain, wall, type Opening } from './storefrontKit';
import { polygons, shade } from './victorianHouse';

const [X0, X1, TOP] = [66, 97, 26] as const;
const BRICK = 0x6a3d30;
const STONE = 0xb5a88f;
const PATINA = 0x4f5d50;
const WOOD = 0x4a2415;
const BRASS = 0xc29a52;

/** 底層的開口：大廳的窗、門口、轉角的小房間（正面與東面各一扇）。 */
const LOBBY = { x0: 69.4, x1: 80.6 } as const;
const DOOR = { x0: 83.2, x1: 89.8, top: 10.2, deep: 2.6 } as const;
const CORNER = { x0: 91.6, x1: 95.4, z0: -6.4, z1: -1.6 } as const;
const [SILL, HEAD] = [2.2, 10.2] as const;
/** 樓上的窗：正面的 x、東牆上離轉角多遠。 */
const FLOOR = { y0: 14.3, y1: 19.9, half: 1.55 } as const;
const FRONT_ROOMS: readonly (readonly [number, WindowLife])[] = [[73.2, 'dark'], [78.6, 'curtain'], [84, 'dark'], [89.4, 'dark'], [94.2, 'room']];
const SIDE_ROOMS: readonly (readonly [number, WindowLife])[] = [[4, 'room'], [10.4, 'dark'], [17.4, 'dark'], [24.4, 'curtain'], [31.4, 'dark'], [38.4, 'blind'], [45, 'dark']];
const BLADE = { x: 68, z: 2.25, half: 1.6, y0: 13.6, y1: 31.4 } as const;
/** 門口的雨棚：左右、上下、伸出來多少。 */
const CANOPY = { x0: 81.9, x1: 91.1, low: 10.6, high: 11.7, out: 5.5 } as const;
/** 東牆：側門離轉角多遠、壁畫的左右與上下、照著壁畫的彎頸燈。 */
const SIDE_DOOR = [9.5, 12.7, 0.4, 7.8] as const;
const MURAL = [15, 30.2, 2.6, 12.2] as const;
const MURAL_LAMPS = [18, 22.6, 27.2] as const;

const LIGHTS: readonly LightPanel[] = [
  { at: [75, 6.2, 0.3], facing: 180, size: [10.8, 7.6], color: 0xffbd72, strength: 1.7 },
  { at: [93.5, 6.2, 0.3], facing: 180, size: [3.6, 7.4], color: 0xffbd72, strength: 0.75 },
  { at: [97.3, 6.2, -4], facing: 90, size: [4.4, 7.4], color: 0xffbd72, strength: 0.8 },
  // 門口的雨棚底下、直的霓虹招牌、側門的燈（這裡已經快到烘光的邊緣，要亮一些）。
  { at: [86.5, 10.4, 2.8], facing: 'down', size: [8.4, 4.4], color: 0xffcb88, strength: 4 },
  { at: [BLADE.x, 23, BLADE.z], facing: 'all', size: [2, 14], color: 0xff7a5a, strength: 1.5 },
  { at: [97.95, 8.7, -11.1], facing: 'down', size: [1, 2.4], color: 0xffc88a, strength: 3.4 },
];

// ── 大廳 ─────────────────────────────────────────────────────────────────

const ROOM = { x0: 66.9, x1: 82.4, back: -15, front: -0.9, top: 11.2 } as const;
const LAMPS: readonly Lamp[] = [
  { at: [75, 8.4, -7], light: [1.15, 0.78, 0.42], reach: 5.4 },
  { at: [71.6, 6.2, -12.4], light: [0.95, 0.64, 0.32], reach: 3.6 },
  { at: [78, 5.7, -3.6], light: [1.15, 0.74, 0.34], reach: 2.7 },
  { at: [68.6, 4.9, -10.2], light: [0.55, 0.7, 0.34], reach: 1.7 },
  { at: [79.6, 9.4, -13], light: [0.8, 0.52, 0.26], reach: 3.4 },
  // 轉角的小房間。
  { at: [93.6, 7.6, -4.4], light: [1.1, 0.74, 0.38], reach: 3.6 },
];

/** 皮的扶手椅，椅面朝街。 */
const armchair = (x: number, z: number, color: number): BufferGeometry[] => [
  plain(only(block(x - 1.05, x + 1.05, 0.35, 1.45, z - 1.5, z + 0.7, color), 'front', 'up')),
  item(x - 1.3, x - 0.85, 0.3, 2.15, z - 1.6, z + 0.6, shade(color, 1.1)),
  item(x + 0.85, x + 1.3, 0.3, 2.15, z - 1.6, z + 0.6, shade(color, 1.1)),
  item(x - 1.15, x + 1.15, 1.4, 3.5, z - 1.95, z - 1.4, shade(color, 0.92)),
];

/** 立燈：銅腳與布罩，罩子自己亮著。 */
function floorLamp(glowIn: (geometry: BufferGeometry, light: Rgb) => void, x: number, z: number, low: boolean): BufferGeometry[] {
  glowIn(turned([[0.78, 4.9], [0.48, 6]], x, z, 0, low ? 6 : 12), [1.9, 1.25, 0.58]);
  return [turned([[0.5, 0], [0.5, 0.1], [0.06, 0.2], [0.05, 4.9]], x, z, BRASS, low ? 4 : 7)];
}

function lobby(shop: Shop): void {
  const { low, rng } = shop;
  const room = createInterior(shop);
  const { solid: pieces } = room;
  const glowIn = (geometry: BufferGeometry, light: Rgb): void => {
    glow(room, geometry, light);
  };
  const { x0, x1, back, front, top } = ROOM;
  const paper = 0xb98a3e;
  pieces.push(
    floorOf(x0, x1, back, front, 0.04, 0x7a5136, low ? 3 : 9, low ? 3 : 8),
    floorOf(70, 80, -10, -2.4, 0.06, 0x7c2420, low ? 3 : 6, low ? 2 : 5),
    ceilingOf(x0, x1, back, front, top, 0xcdb88e, low ? 3 : 9, low ? 2 : 7),
    sheet(x0, x1, 3.4, top, back, paper, low ? 5 : 11, low ? 2 : 5),
    sheet(x0, x1, 0, 3.4, back + 0.05, WOOD, low ? 2 : 8, 1),
    item(x0, x1, 3.4, 3.56, back, back + 0.15, shade(WOOD, 1.4)),
    sideOf(x1, back, front, 0, top, -1, paper, low ? 3 : 8, low ? 2 : 5),
    sideOf(x0, back, front, 0, top, 1, paper, low ? 1 : 3, 2),
  );
  // 櫃檯：嵌板的木頭、大理石的檯面，上面是綠罩的檯燈、銅鈴與登記簿。
  pieces.push(item(67.4, 75.4, 0, 3.6, -11.4, -9.2, WOOD), item(67.2, 75.7, 3.6, 3.78, -11.6, -8.95, 0xc9bfa6));
  for (const x of low ? [] : [68.4, 70.4, 72.4, 74.4]) {
    pieces.push(face(x - 0.8, x + 0.8, 0.6, 3.1, -9.18, shade(WOOD, 1.7)));
  }
  pieces.push(turned([[0.3, 3.78], [0.05, 3.9], [0.05, 4.7]], 68.6, -9.8, BRASS, low ? 3 : 7), turned([[0.22, 3.78], [0.2, 3.92], [0.05, 4.05]], 72.6, -9.4, BRASS, low ? 3 : 8), item(70.4, 71.7, 3.78, 3.88, -10.2, -9.3, 0xe9dfc6));
  glowIn(plain(only(block(68.05, 69.15, 4.7, 4.95, -10.05, -9.5, 0), 'front', 'left', 'right', 'up')), [0.12, 0.75, 0.3]);
  glowIn(face(68.05, 69.15, 4.66, 4.71, -9.48, 0), [2.6, 2.2, 1.2]);
  // 鑰匙格：一格一把鑰匙，有的插著信。
  const [columns, rows] = low ? [6, 3] : [10, 5];
  const [left, right, bottom, high] = [68, 75, 4.3, 8.6];
  pieces.push(item(left - 0.2, right + 0.2, bottom - 0.2, high + 0.3, back, back + 0.6, shade(WOOD, 1.25)));
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      const [wide, tall] = [(right - left) / columns, (high - bottom) / rows];
      const [x, y] = [left + column * wide, bottom + row * tall];
      pieces.push(face(x + 0.05, x + wide - 0.05, y + 0.05, y + tall - 0.05, back + 0.62, 0x1d0e08));
      const fate = rng();
      if (fate < 0.62) {
        pieces.push(face(x + wide * 0.42, x + wide * 0.58, y + tall * 0.3, y + tall * 0.62, back + 0.64, 0xe0b45a), face(x + wide * 0.34, x + wide * 0.66, y + tall * 0.12, y + tall * 0.34, back + 0.65, 0x9a2c22));
      } else if (fate < 0.82) {
        pieces.push(face(x + wide * 0.2, x + wide * 0.8, y + tall * 0.1, y + tall * 0.6, back + 0.64, 0xe6dcc2));
      }
    }
  }
  glowIn(dot(71.5, 9.7, back + 0.12, 0.55, 0, low ? 8 : 16), [1.3, 1.05, 0.66]);
  pieces.push(dot(71.5, 9.7, back + 0.08, 0.68, BRASS, low ? 8 : 16), face(71.47, 71.53, 9.7, 10.1, back + 0.14, 0x101010), face(71.5, 71.82, 9.67, 9.73, back + 0.14, 0x101010));
  // 往樓上的樓梯：靠著後牆往右上，紅地毯、白欄杆、深色的扶手。
  const steps = low ? 5 : 10;
  for (let step = 0; step < steps; step += 1) {
    const [a, b, up] = [76 + (step * 6.2) / steps, 76 + ((step + 1) * 6.2) / steps, ((step + 1) * 6.6) / steps];
    pieces.push(
      plain(only(block(a, b, 0, up, back + 0.3, back + 3.4, shade(WOOD, 1.5)), 'front', 'left', 'up')),
      plain(only(block(a - 0.01, b, up - 0.06, up + 0.02, back + 0.8, back + 2.9, 0x9a2620), 'up', 'left')),
      plain(only(block((a + b) / 2 - 0.06, (a + b) / 2 + 0.06, up, up + 2.5, back + 3.2, back + 3.32, 0xe2d5b6), 'front', 'left')),
    );
  }
  pieces.push(plain(bar([76, 3.1, back + 3.26], [82.3, 9.75, back + 3.26], 0.2, WOOD)), turned([[0.22, 0], [0.2, 3.4], [0.32, 3.55], [0.3, 3.9], [0, 4.05]], 75.8, back + 3.26, WOOD, low ? 5 : 8));
  // 吊燈：三個乳白的玻璃碗。
  pieces.push(plain(rod([75, 9.2, -7], [75, top, -7], 0.05, 0.05, BRASS, 4)));
  for (const angle of [0.3, 2.4, 4.5]) {
    const [x, z] = [75 + 0.95 * Math.cos(angle), -7 + 0.95 * Math.sin(angle)];
    if (!low) {
      pieces.push(plain(rod([75, 9.3, -7], [x, 8.9, z], 0.04, 0.04, BRASS, 3)));
    }
    glowIn(turned(low ? [[0.1, 8.2], [0.44, 8.8]] : [[0.08, 8.2], [0.36, 8.4], [0.42, 8.8]], x, z, 0, low ? 6 : 10), [2.5, 1.75, 0.9]);
  }
  // 窗邊：兩張皮椅、立燈、小桌；門那邊一疊行李箱與一盆棕櫚。
  pieces.push(...armchair(76.2, -3.3, 0x7a3a1e), ...armchair(71.6, -3.6, 0x3f5a44), ...floorLamp(glowIn, 78.2, -3.8, low));
  pieces.push(turned(low ? [[0.08, 0], [0.8, 1.9], [0, 1.98]] : [[0.7, 0], [0.08, 0.15], [0.08, 1.8], [0.8, 1.86], [0.8, 1.96], [0, 1.98]], 73.9, -3, WOOD, low ? 5 : 11), item(73.6, 74.2, 1.98, 2.12, -3.2, -2.8, 0xb8a47c));
  pieces.push(item(79.6, 81.6, 0.05, 1.5, -5.6, -4.8, 0x8a5a2c), item(79.8, 81.4, 1.5, 2.6, -5.5, -4.9, 0x5a2a22), item(80, 81.1, 2.6, 3.3, -5.45, -4.95, 0x2f5a5a), face(80.4, 80.6, 0.05, 1.5, -4.78, 0xd9b26a), face(80.75, 80.95, 0.05, 1.5, -4.78, 0xd9b26a));
  pieces.push(turned([[0.45, 0], [0.62, 1.3], [0.66, 1.4]], 69.8, -2.2, 0x8a4a2a, low ? 6 : 10));
  // 葉子由窄變寬、到尖端收成一點，往外彎下來。
  const blade = low ? [[0, 0.05], [0.55, 0.17], [1, 0]] as const : [[0, 0.04], [0.3, 0.13], [0.6, 0.16], [0.85, 0.1], [1, 0]] as const;
  for (let leaf = 0; leaf < (low ? 6 : 15); leaf += 1) {
    const [angle, reach, tall] = [leaf * 2.4, 1 + 0.6 * rng(), 2.4 + 1.3 * rng()];
    const at = (t: number, side: number): Vector3 => new Vector3(69.8 + Math.cos(angle) * reach * t ** 1.6 - Math.sin(angle) * side, 1.4 + tall * Math.sin(t * 1.95), -2.2 + (Math.sin(angle) * reach * t ** 1.6 + Math.cos(angle) * side) * 0.6);
    const faces = blade.slice(1).map(([to, half], index) => {
      const [from, before] = blade[index] ?? [0, 0];
      return [at(from, -before), at(from, before), at(to, half), at(to, -half)];
    });
    pieces.push(plain(polygons(faces, leaf % 2 === 0 ? 0x3f6a30 : 0x5a7f3a, new Vector3(69.8, 2, -20))));
  }
  corner(shop, pieces, glowIn);
  lightUp(shop, room, LAMPS, 1.5);
}

/** 轉角的小房間：書架、圓桌、兩張椅子、拉到一半的窗簾；正面與東面都看得到。 */
function corner({ low, rng }: Shop, pieces: BufferGeometry[], glowIn: (geometry: BufferGeometry, light: Rgb) => void): void {
  const [x0, x1, back, front, top] = [90.6, 96.5, -9.6, -0.8, 11.2];
  const green = 0x55704f;
  pieces.push(
    floorOf(x0, x1, back, front, 0.04, 0x7a5136, low ? 1 : 3, low ? 2 : 4),
    ceilingOf(x0, x1, back, front, top, 0xcdb88e, low ? 1 : 3, low ? 2 : 4),
    sheet(x0, x1, 0, top, back, green, low ? 2 : 5, low ? 3 : 5),
    sideOf(x0, back, front, 0, top, 1, green, low ? 2 : 6, low ? 2 : 5),
    sideOf(x1, back, CORNER.z0, 0, top, -1, green, low ? 1 : 2, 2),
  );
  // 東面看進去的那道牆：書架。
  const books: BufferGeometry[] = [face(-6.4, -1.2, 0.2, 8.2, 0.05, WOOD)];
  for (let shelf = low ? 1 : 0; shelf < 5; shelf += 1) {
    const y = 0.6 + shelf * 1.5;
    books.push(plain(only(block(-6.4, -1.2, y - 0.12, y, 0, 0.75, shade(WOOD, 1.5)), 'front', 'up')));
    for (let x = -6.2; x < -1.5; x += low ? 1.2 : 0.42) {
      const tall = 0.8 + 0.4 * rng();
      books.push(face(x, x + (low ? 1 : 0.36), y, y + tall, 0.6, [0x7a2a22, 0x2f4a5a, 0x8a6a34, 0x3f5a3a, 0xb9a884][Math.floor(rng() * 5)] ?? 0));
    }
  }
  pieces.push(...onSide(books, x0, -1.6, 1).map((piece) => piece.translate(0, 0, -7.2)));
  pieces.push(turned(low ? [[0.1, 0.2], [0.1, 2.4], [1.35, 2.5], [0, 2.6]] : [[0.8, 0], [0.1, 0.15], [0.1, 2.4], [1.35, 2.46], [1.35, 2.56], [0, 2.6]], 93.8, -4.4, WOOD, low ? 6 : 12), ...armchair(94.6, -6.8, 0x8a3a26));
  glowIn(turned([[0.72, 7], [0.5, 7.7], [0.1, 7.9]], 93.6, -4.4, 0, low ? 6 : 12), [2.1, 1.4, 0.7]);
  pieces.push(plain(rod([93.6, 7.9, -4.4], [93.6, top, -4.4], 0.04, 0.04, BRASS, 3)), turned([[0.16, 2.6], [0.2, 2.95], [0, 2.95]], 93.5, -4, 0xe9dfc6, low ? 4 : 6));
  const cloth = 0x9a3a28;
  pieces.push(pleats(91.7, 92.6, 2.3, 9.8, -1.3, low ? 3 : 6, cloth), pleats(94.5, 95.3, 2.3, 9.8, -1.3, low ? 3 : 6, cloth));
}

// ── 門面 ─────────────────────────────────────────────────────────────────

/** 門口：石框裡一對嵌銅的木門、透光的氣窗、兩盞壁燈；上面是鐵與玻璃的雨棚。 */
function entrance(shop: Shop): void {
  const { parts, options, low } = shop;
  const { x0, x1, top, deep } = DOOR;
  const z = -deep;
  const power = options.lampsLit ? 1 : 0.35;
  const middle = (x0 + x1) / 2;
  parts.stone.push(only(block(x0 - 0.1, x0, 0, top, z, 0, STONE), 'right'), only(block(x1, x1 + 0.1, 0, top, z, 0, STONE), 'left'), only(block(x0, x1, top, top + 0.1, z, 0, STONE), 'down'), only(block(x0, x1, -0.1, 0.06, z, -0.05, 0x8a8577), 'up', 'front'));
  parts.trim.push(panel(x0, x1, 0, top, z, WOOD));
  const pane = (a: number, b: number, c: number, d: number, light: (u: number, v: number) => Rgb): void => {
    parts.inside.push(glowSheet(a, b, c, d, z + 0.16, 2, low ? 2 : 4, (u, v) => dim(light(u, v), power)));
  };
  for (const [a, b, pull] of [[middle - 2.3, middle - 0.03, middle - 0.36], [middle + 0.03, middle + 2.3, middle + 0.36]] as const) {
    parts.trim.push(solid(a, b, 0.06, 7.4, z, z + 0.13, shade(WOOD, 1.5)), solid(a + 0.2, b - 0.2, 0.2, 1, z + 0.13, z + 0.16, BRASS), post(pull - 0.06, pull + 0.06, 2.8, 4.8, z + 0.2, z + 0.34, BRASS));
    pane(a + 0.42, b - 0.42, 1.5, 6.9, (_u, v) => [0.3 + 0.85 * v, 0.17 + 0.52 * v, 0.07 + 0.22 * v]);
  }
  for (const [a, b] of [[x0 + 0.15, middle - 2.5], [middle + 2.5, x1 - 0.15]] as const) {
    pane(a, b, 1, 7.2, (_u, v) => [0.22 + 0.7 * v, 0.13 + 0.42 * v, 0.05 + 0.18 * v]);
  }
  pane(x0 + 0.2, x1 - 0.2, 7.9, top - 0.3, (u, v) => [1.15 - 0.7 * Math.abs(u - 0.5) + 0.2 * v, 0.74 - 0.45 * Math.abs(u - 0.5), 0.33]);
  parts.trim.push(strip(x0, x1, 7.4, 7.8, z, z + 0.26, shade(WOOD, 1.3)));
  for (let index = 1; index < 5; index += 1) {
    const x = x0 + ((x1 - x0) * index) / 5;
    parts.trim.push(post(x - 0.05, x + 0.05, 7.8, top, z, z + 0.24, shade(WOOD, 1.3)));
  }
  // 壁燈：銅托與直立的乳白玻璃。
  for (const x of [82.3, 90.7]) {
    parts.trim.push(solid(x - 0.2, x + 0.2, 5.9, 6.9, 0.3, 0.42, BRASS), only(bar([x, 6.2, 0.4], [x, 6.2, 0.85], 0.1, BRASS), 'left', 'right', 'up', 'down'));
    parts.inside.push(glowing(turned(low ? [[0.24, 6.3], [0.24, 7.4]] : [[0.12, 6.3], [0.26, 6.5], [0.26, 7.3], [0.1, 7.5]], x, 0.85, 0, low ? 6 : 10), options.lampsLit ? [2.6, 1.8, 0.95] : [0.5, 0.46, 0.4]));
  }
  // 雨棚：鐵框、頂上的玻璃、底下一格一格的燈泡，兩根拉桿；正面是金字 HOTEL。
  const { x0: a, x1: b, low: y0, high: y1, out } = CANOPY;
  parts.trim.push(solid(a, b, y0, y1, 0, out, PATINA), strip(a - 0.12, b + 0.12, y0, y0 + 0.14, 0, out + 0.12, BRASS), strip(a - 0.12, b + 0.12, y1 - 0.14, y1, 0, out + 0.12, BRASS), only(block(a, b, y0, y0 + 0.1, 0, out, 0xcab892), 'down'));
  const [columns, rows] = low ? [5, 2] : [8, 4];
  const lamps: Vector3[] = [];
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      lamps.push(new Vector3(a + 0.8 + (column * (b - a - 1.6)) / (columns - 1), y0, 0.9 + (row * (out - 1.6)) / (rows - 1)));
    }
  }
  parts.inside.push(soffitBulbs(lamps, low ? 0.24 : 0.17, options));
  for (const x of [a + 0.6, b - 0.6]) {
    parts.metal.push(only(bar([x, y1, out - 0.5], [x, 15.4, 0.05], 0.09, DARK_STEEL), 'left', 'right', 'up', 'down'));
  }
}

/** 直的招牌：墨綠的鐵箱，一個字一個字往下的 THIMBLE，底下橫的 HOTEL，頂上一個戴著光圈的頂針。 */
function blade(shop: Shop, thimble: string, hotel: string): void {
  const { parts, low } = shop;
  const { x, z, half, y0, y1 } = BLADE;
  const pitch = 2.12;
  bothSides(shop, x, z, 0.9, (side) => {
    const face1 = 0.14;
    const letters = [...thimble].flatMap((letter, index) => neonText(side, letter, { x: 0, y: y1 - 2.25 - index * pitch, z: face1, height: 1.62 }, NEON.red, 0.1));
    const under = neonText(side, hotel, { x: 0, y: y0 + 0.62, z: face1, height: 0.74, tracking: 0.16 }, NEON.white, 0.045);
    const inset = 0.16;
    const border: Tube = { points: [[-half + inset, y0 + inset, 0.1], [half - inset, y0 + inset, 0.1], [half - inset, y1 - inset, 0.1], [-half + inset, y1 - inset, 0.1]], closed: true, light: NEON.blue };
    const rule: Tube = { points: [[-half + inset, y0 + 1.7, 0.1], [half - inset, y0 + 1.7, 0.1]], light: NEON.blue };
    neon(side, [border, rule], 0.045);
    glowOn(side, board(-half, half, y0, y1, 0, 0x22303f, low ? 1.6 : 0.4), [...letters, ...under, border, rule], 0.26);
    // 頂針：上窄下寬的杯子，底下一圈邊，身上一排一排的小點。
    const base = y1 + 0.35;
    const shape: Spot[] = [[-1.15, base], [1.15, base], [1.15, base + 0.42], [0.98, base + 0.5], [0.78, base + 2.2], [0.5, base + 2.62], [-0.5, base + 2.62], [-0.78, base + 2.2], [-0.98, base + 0.5], [-1.15, base + 0.42]];
    const outline: Tube = { points: shape.map(([px, py]) => [px * 0.92, base + 0.1 + (py - base) * 0.93, 0.12] as const), closed: true, light: NEON.white };
    const band: Tube = { points: [[-0.95, base + 0.5, 0.12], [0.95, base + 0.5, 0.12]], light: NEON.red };
    neon(side, [outline, band], 0.05);
    const dimples = (low ? [] : [0.95, 1.4, 1.85]).flatMap((up, row) => {
      const count = 4 - (row % 2);
      return Array.from({ length: count }, (_, index): Spot => [((index + 0.5) / count - 0.5) * 1.5, base + up]);
    });
    side.parts.inside.push(...dimples.map(([px, py]) => glowing(dot(px, py, 0.1, 0.085, 0, 6), dim(NEON.gold, shop.options.lampsLit ? 0.7 : 0.08))));
    glowOn(side, ringed(shape, [0, base + 1.2], 0, 0x7a7466, low ? [1, 0.5] : [1, 0.78, 0.45]), [outline, band], 0.34);
  });
  // 箱子的側邊與接到牆上的鋼架。
  parts.trim.push(only(block(x - 0.45, x + 0.45, y0, y1, z - half, z + half, 0x161e28), 'front', 'back', 'up', 'down'));
  const base = y1 + 0.35;
  parts.trim.push(rim([[-1.15, base], [1.15, base], [1.15, base + 0.42], [0.98, base + 0.5], [0.78, base + 2.2], [0.5, base + 2.62], [-0.5, base + 2.62], [-0.78, base + 2.2], [-0.98, base + 0.5], [-1.15, base + 0.42]], -0.45, 0.45, 0x6a655a).rotateY(Math.PI / 2).translate(x, 0, z));
  for (const y of [15, 19.4, 23.8]) {
    parts.metal.push(only(block(x - 0.12, x + 0.12, y, y + 0.24, 0, z - half, DARK_STEEL), 'left', 'right', 'up', 'down'), ...(low ? [] : [solid(x - 0.35, x + 0.35, y - 0.3, y + 0.54, 0, 0.1, DARK_STEEL)]));
  }
  parts.metal.push(only(bar([x, 25.9, -0.4], [x, 30.4, z - half], 0.09, DARK_STEEL), 'left', 'right', 'up', 'down'));
}

/** 一面牆的樓上：窗、石頭的窗台與楣、有的裝著冷氣。 */
function rooms(shop: Shop, list: readonly (readonly [number, WindowLife])[], units: readonly number[]): void {
  const { parts, options, low } = shop;
  const { y0, y1, half } = FLOOR;
  for (const [x, life] of list) {
    upperWindow(shop, { x0: x - half, x1: x + half, y0, y1, life, frame: 0xb8ad94, bright: 1.1, deep: low ? -0.02 : 0.5 }, STONE);
    parts.stone.push((low ? strip : solid)(x - half - 0.35, x + half + 0.35, y1, y1 + 0.62, 0, 0.08, shade(STONE, 0.92)));
  }
  for (const x of units) {
    windowUnit(parts, x, y0, options.detail);
  }
}

/** 底層的石頭：一皮一皮的橫縫、牆腳、窗台、上面一道凸出來的腰線；朝 +Z，扣掉開口。beyond 是轉角那一端多做多長，兩面才接得起來。 */
function ground(shop: Shop, x0: number, x1: number, openings: readonly Opening[], beyond = 0): void {
  const { parts, low } = shop;
  const top = 11.4;
  parts.stone.push(wall([x0, x1 + Math.min(beyond, 0.12), 0, top], 0.12, STONE, openings, 0.75));
  const edges = [x0, ...openings.flatMap(([a, b]) => [a, b]), x1 + Math.min(beyond, 0.34)];
  for (let index = 0; index < edges.length; index += 2) {
    const [a = 0, b = 0] = [edges[index], edges[index + 1]];
    for (let y = 1.7; y < 10.4; y += low ? 2.9 : 1.45) {
      parts.matte.push(panel(a, b, y, y + 0.07, 0.13, shade(STONE, 0.42)));
    }
    parts.stone.push((low ? strip : solid)(a, b, 0, 1.1, 0.12, 0.34, shade(STONE, 0.72)));
  }
  parts.stone.push(solid(x0, x1 + beyond, top - 0.1, top + 0.3, 0, 0.55, shade(STONE, 1.05)), solid(x0, x1 + Math.min(beyond, 0.3), top + 0.3, top + 0.62, 0, 0.3, STONE));
}

/** 簷口：綠鐵皮，一排托座；朝 +Z。beyond 是轉角那一端多做多長。 */
function cornice({ parts, low }: Shop, x0: number, x1: number, beyond: number): void {
  const out = 1.35;
  parts.trim.push(strip(x0, x1, 21.6, 21.9, 0, 0.25, PATINA), strip(x0, x1, 21.9, 23.9, 0, 0.1, shade(PATINA, 0.85)), solid(x0, x1 + beyond * 0.72, 23.9, 24.3, 0, out * 0.72, PATINA), solid(x0, x1 + beyond, 24.3, 25.1, 0, out, shade(PATINA, 1.12)));
  const pitch = low ? 5.3 : 2.2;
  for (let x = x0 + 0.5; x + 0.45 < x1; x += pitch) {
    const bracket = block(x, x + 0.45, 22.3, 23.9, 0, out * 0.6, shade(PATINA, 1.08));
    parts.trim.push(low ? only(bracket, 'front', 'down') : only(bracket, 'front', 'left', 'right', 'down'));
  }
}

/** 東牆：x 是離正面轉角多遠。轉角的窗、側門、壁畫、封起來的窗、管子與電表。 */
function sideWall(shop: Shop): void {
  const { parts, options, low, rng } = shop;
  const { detail } = options;
  const long = -BACK;
  const window: Opening = [-CORNER.z1, -CORNER.z0, SILL, HEAD];
  const [door0, door1, step, lintel] = SIDE_DOOR;
  const blocked: readonly Opening[] = low ? [] : [[35.4, 38.6, 4, 9], [41.4, 44.6, 4, 9]];
  parts.brick.push(wall([0, long, 0, TOP - 0.5], 0, BRICK, [window, SIDE_DOOR, ...blocked, ...upperHoles(SIDE_ROOMS, low)], 0.5));
  // 石頭的底層只包到轉角的窗。
  ground(shop, 0, 8.2, [window]);
  parts.trim.push(solid(-0.3 - CORNER.z1, 0.3 - CORNER.z0, SILL - 0.3, SILL, -0.5, 0.4, shade(STONE, 1.05)));
  glazing(parts, -0.45, [window[0], (window[0] + window[1]) / 2, window[1]], [SILL, 7.9, HEAD], WOOD, 0.24, 0.3);
  parts.stone.push(strip(8.2, long, 0, 1, 0, 0.14, shade(STONE, 0.6)));
  rooms(shop, SIDE_ROOMS, low ? [] : [31.4]);
  // 側門：綠色的木門，上半是透著光的毛玻璃；門檻、上面一盞燈。
  const middle = (door0 + door1) / 2;
  parts.trim.push(panel(door0, door1, step, lintel, -0.5, 0x2c3a33), solid(door0 + 0.2, door1 - 0.2, step, lintel - 0.2, -0.5, -0.42, 0x3f5247), solid(door1 - 0.6, door1 - 0.45, 3.4, 3.9, -0.42, -0.25, BRASS));
  parts.inside.push(glowSheet(door0 + 0.6, door1 - 0.6, 4.4, 7.1, -0.4, 1, 2, (_u, v) => dim([0.5 + 0.7 * v, 0.29 + 0.42 * v, 0.11 + 0.17 * v], options.lampsLit ? 0.85 : 0.3)));
  parts.stone.push(solid(door0 - 0.3, door1 + 0.3, 0, step, -0.5, 1, 0x77736a));
  neckLamp(shop, middle, 8.6, 0.95, 0.45, DARK_STEEL);
  for (const [a, b, c, d] of blocked) {
    parts.brick.push(panel(a, b, c, d, -0.3, shade(BRICK, 1.25)));
    parts.stone.push(solid(a - 0.3, b + 0.3, c - 0.35, c, -0.3, 0.22, shade(STONE, 0.8)), solid(a - 0.3, b + 0.3, d, d + 0.6, 0, 0.08, shade(STONE, 0.75)));
  }
  mural(shop);
  for (const x of low ? MURAL_LAMPS.slice(1) : MURAL_LAMPS) {
    neckLamp(shop, x, 12.7, 1, 0.45, DARK_STEEL);
  }
  spout(shop, 8.75, 0, 22, 0x3f4a40);
  if (!low) {
    spout(shop, 47.6, 0, 22, 0x3f4a40);
    electricalBox(parts, 32.2, 3.4, 0, 12.4);
    louver(parts, 40, 10, 0, 2.2, 1.3, 0x7c7a70, detail);
  }
  const flows: readonly (readonly [number, number, number, number])[] = [[6, 9, 21.6, 6], [22, 12, 21.6, 7], [37, 14, 21.6, 6]];
  parts.stains.push(...flows.map(([x, width, y, reach]) => stain(x, width, y, low ? 3 : 9, reach, 0.004, Math.round(x * 41 + 100 * rng()))));
  cornice(shop, 0, long, 0);
}

/** 褪色的壁畫，三盞彎頸燈照著：米色的底、藍灰的頂針、紅線軸，一條線從線軸繞出來穿過針眼。油漆剝落，露出後面的磚。 */
function mural(shop: Shop): void {
  const { low, rng } = shop;
  const [a, b, c, d] = MURAL;
  const room = createInterior(shop);
  const { solid: pieces } = room;
  const depth = (layer: number): number => 0.012 + layer * 0.006;
  const paint = (outline: readonly Spot[], layer: number, color: number): void => {
    pieces.push(plain(cutout(outline, depth(layer), color)));
  };
  const box = (x0: number, x1: number, y0: number, y1: number): Spot[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const cell = low ? 2.6 : 1;
  const steps = low ? 5 : 14;
  // 底色切成小格，燈光的漸層才畫得出來；裡面一圈紅褐的框線。
  pieces.push(plain(board(a, b, c, d, depth(0), 0xa89a7c, cell)));
  for (const [x0, x1, y0, y1] of [[a + 0.4, b - 0.4, d - 0.7, d - 0.4], [a + 0.4, b - 0.4, c + 0.4, c + 0.7], [a + 0.4, a + 0.7, c + 0.7, d - 0.7], [b - 0.7, b - 0.4, c + 0.7, d - 0.7]] as const) {
    pieces.push(plain(board(x0, x1, y0, y1, depth(1), 0x6f3a2c, cell)));
  }
  // 頂針。
  const [tx, ty] = [a + 4.2, 3.9];
  paint([[tx - 2.3, ty], [tx + 2.3, ty], [tx + 2.3, ty + 0.9], [tx + 1.95, ty + 1.1], [tx + 1.55, ty + 5.2], ...oval(tx, ty + 5.2, 1.55, 1.3, 0, 180, steps), [tx - 1.95, ty + 1.1], [tx - 2.3, ty + 0.9]], 3, 0x4a5d68);
  paint([[tx + 0.6, ty + 1.2], [tx + 1.95, ty + 1.1], [tx + 1.55, ty + 5.2], [tx + 1.1, ty + 6.2], [tx + 0.5, ty + 5.2]], 4, 0x3b4a54);
  paint(box(tx - 2.3, tx + 2.3, ty + 0.9, ty + 1.05), 5, 0x2f3b42);
  for (let row = 0; row < (low ? 3 : 5); row += 1) {
    for (let column = 0; column < (low ? 3 : 6); column += 1) {
      const x = tx + ((column + 0.5) / (low ? 3 : 6) - 0.5) * (3.3 - row * 0.14);
      paint(low ? box(x - 0.16, x + 0.16, ty + 1.7 + row * 1.3, ty + 2 + row * 1.3) : oval(x, ty + 1.8 + row * 0.8, 0.13, 0.17, 0, 360, 6).slice(1), 5, 0x7f8f94);
    }
  }
  // 線軸：上下兩片木頭、中間一圈一圈的紅線。
  const [sx, sy] = [a + 10.8, 3.8];
  paint(box(sx - 1.7, sx + 1.7, sy + 0.7, sy + 4.3), 3, 0x8a3428);
  for (let row = 0; row < (low ? 2 : 7); row += 1) {
    const y = sy + 0.95 + row * (low ? 1.6 : 0.53);
    paint(box(sx - 1.7, sx + 1.7, y, y + 0.1), 4, 0x66241c);
  }
  paint([[sx - 2.1, sy], [sx + 2.1, sy], [sx + 1.8, sy + 0.75], [sx - 1.8, sy + 0.75]], 4, 0x7a6038);
  paint([[sx - 1.8, sy + 4.25], [sx + 1.8, sy + 4.25], [sx + 2.1, sy + 5], [sx - 2.1, sy + 5]], 4, 0x7a6038);
  // 針與線：線從線軸繞上去，穿過針眼。
  const count = low ? 7 : 21;
  const thread = Array.from({ length: count + 1 }, (_, index): Spot => {
    const t = index / count;
    return [a + 12.5 - 5 * t + 1.1 * Math.sin(t * 7), 7.6 + 3 * Math.sin(t * 2.6) - 0.5 * t];
  });
  for (const [index, [x, y]] of thread.slice(1).entries()) {
    const [px, py] = thread[index] ?? [x, y];
    const side = 0.07 / Math.hypot(x - px, y - py);
    paint([[px - (y - py) * side, py + (x - px) * side], [px + (y - py) * side, py - (x - px) * side], [x + (y - py) * side, y - (x - px) * side], [x - (y - py) * side, y + (x - px) * side]], 6, 0x8a3428);
  }
  paint([[a + 7.1, 10.4], [a + 10.2, 4.4], [a + 10.3, 4.45], [a + 7.35, 10.55]], 5, 0x4a4a46);
  // 剝落的地方。
  for (let index = 0; index < (low ? 5 : 20); index += 1) {
    const [x, y, size] = [a + 0.7 + (b - a - 1.4) * rng(), c + 0.4 + (d - c - 0.8) * rng() ** 1.6, 0.16 + 0.42 * rng()];
    paint(Array.from({ length: low ? 4 : 6 }, (_, corner): Spot => [x + size * (0.6 + 0.6 * rng()) * Math.cos((corner * Math.PI) / (low ? 2 : 3)), y + size * (0.5 + 0.5 * rng()) * Math.sin((corner * Math.PI) / (low ? 2 : 3))]), 8, shade(BRICK, 0.8));
  }
  lightUp(shop, room, MURAL_LAMPS.map((x) => ({ at: [x, 12.3, 1.2], light: [1.5, 1.05, 0.58], reach: 3 })), 0.95);
}

/** 樓上的窗洞；低細節的窗畫在牆面上，不挖洞。 */
const upperHoles = (list: readonly (readonly [number, WindowLife])[], low: boolean): Opening[] => (low ? [] : list.map(([x]) => [x - FLOOR.half, x + FLOOR.half, FLOOR.y0, FLOOR.y1]));

function build(shop: Shop): void {
  const { parts, low } = shop;
  const [thimble, hotel] = signText('city_street', 'THIMBLE HOTEL').split(' ') as [string, string];
  const holes: readonly Opening[] = [[LOBBY.x0, LOBBY.x1, SILL, HEAD], [DOOR.x0, DOOR.x1, 0, DOOR.top], [CORNER.x0, CORNER.x1, SILL, HEAD]];
  parts.brick.push(wall([X0, X1, 0, TOP - 0.5], 0, BRICK, [...holes, ...upperHoles(FRONT_ROOMS, low)], 0.5), only(block(X0, X1, 0, TOP - 0.5, BACK, -0.02, shade(BRICK, 0.8)), 'left', 'back'));
  // 東牆有開口，自己做；這裡只要屋頂與女兒牆。
  shell(parts, [], { x0: X0, x1: X1, back: BACK, front: 0, base: 0, top: TOP, deck: 23.4, color: BRICK, cap: { height: 0.5, out: 0.3, color: PATINA } });
  ground(shop, X0, X1, holes, 0.55);
  lobby(shop);
  // 大廳的窗：深色的木框，上面一排小格；窗台下的嵌板。
  for (const { x0, x1, columns } of [{ ...LOBBY, columns: 3 }, { ...CORNER, columns: 2 }]) {
    glazing(parts, -0.45, Array.from({ length: columns + 1 }, (_, index) => x0 + ((x1 - x0) * index) / columns), [SILL, 7.9, HEAD], WOOD, 0.24, 0.3);
    parts.stone.push(solid(x0 - 0.3, x1 + 0.3, SILL - 0.3, SILL, -0.5, 0.42, shade(STONE, 1.05)));
  }
  rooms(shop, FRONT_ROOMS, [84]);
  entrance(shop);
  neonText(shop, hotel, { x: 86.5, y: 10.82, z: 5.56, height: 0.66, tracking: 0.3 }, NEON.gold, 0.036);
  blade(shop, thimble, hotel);
  cornice(shop, X0, X1, 1.35);
  // 轉角的石塊：一長一短；兩面都包。
  for (let y = 12.1; y < 21.4; y += low ? 2.3 : 1.15) {
    const long = Math.round((y - 12.1) / 1.15) % 2 === 0 ? 1.5 : 0.95;
    parts.stone.push((low ? strip : solid)(X1 - long, X1, y, y + 1.05, 0, 0.1, STONE));
  }
  place(parts, EAST, X1, 0, (side) => {
    sideWall({ ...shop, parts: side });
  });
  addressPlate(parts, 81.9, 8.4, 0.12);
  // 屋頂：樓梯間、冷氣、通風管。
  parts.stucco.push(block(74, 82, 23.4, 31, -34, -24, 0x7d7263));
  parts.trim.push(block(73.8, 82.2, 31, 31.3, -34.2, -23.8, STONE), solid(77, 79.8, 23.5, 30, -24, -23.9, 0x59615d));
  rooftop(shop, 23.4, [[90, -20, 7]], [[71, -12, 0.6], [86, -40, 0.8]]);
}

const MASS = massOf(X0, X1, TOP);

/** 直的招牌與門口的雨棚也擋鏡頭；佔地不到 10 平方呎的鏡頭不理，所以比招牌寬一點。 */
const HIGH_BLOCKS = [
  { x0: BLADE.x - 1.4, x1: BLADE.x + 1.4, front: BLADE.z + BLADE.half, back: 0, base: BLADE.y0, top: 34 },
  { x0: CANOPY.x0, x1: CANOPY.x1, front: CANOPY.out, back: 0, base: CANOPY.low, top: CANOPY.high },
];

export const HOTEL: NightBuilding = { build, blocks: [MASS, ...HIGH_BLOCKS], lights: LIGHTS, solids: hollowed(MASS, DOOR) };
