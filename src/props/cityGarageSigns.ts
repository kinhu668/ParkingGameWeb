// 2-2 停車場大樓的招牌：入口上面紅色的「客滿」、進出口的燈箱、大廳上面與懸在人行道上的停車場招牌、入口吊著的限高桿。
// 發光的都在 inside：頂點顏色就是亮度。
import { CircleGeometry, RingGeometry, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { BLACK, CLEAR, hazard, lamp, SIDES, YELLOW, type Words } from './cityGarageKit';
import { TOWER } from './cityGarageFront';
import { glowSheet } from './cinemaKit';
import { glowing, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import { bar, block, only } from './partShapes';
import { lettering } from './signLetters';
import { panel, type BuildingOptions, type Parts } from './storefrontKit';
import { shade } from './victorianHouse';

/** 燈箱：左右、上下、正面的 z。 */
interface Box {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
  readonly z: number;
}
export const FULL_BOX: Box = { x0: 5.75, x1: 11.55, y0: 12.05, y1: 14.7, z: 0.72 };
const ENTER_BOX: Box = { x0: 1.85, x1: 5.45, y0: 12.55, y1: 14.2, z: 0.6 };
const EXIT_BOX: Box = { x0: -8.6, x1: -5, y0: 12.55, y1: 14.2, z: 0.6 };
const LOBBY_BOX: Box = { x0: 17.95, x1: 29.65, y0: 11.85, y1: 14.35, z: TOWER.front + 0.55 };
export const RATE_BOARD: Box = { x0: 13.1, x1: 16.7, y0: 4.7, y1: 9.7, z: 0.3 };
/** 懸在人行道上的直招牌：厚薄、離牆多遠到多遠、上下。 */
export const BLADE = { x: -13.6, half: 0.5, z0: 0.8, z1: 5.2, y0: 14.6, y1: 40.6 } as const;
/** 限高桿：底面 8 ft 2 in。 */
export const CLEARANCE = { x0: 2, x1: 11.4, y0: 8.17, y1: 9.1, z: -2.35 } as const;

const FRAME = 0x23282b;
const BLUE_GLASS: Rgb = [0.018, 0.085, 0.3];
const WHITE_GLASS: Rgb = [1.45, 1.5, 1.5];

/** 燈箱的鐵殼與外框；face 是發光的面。 */
function lightBox(parts: Parts, { x0, x1, y0, y1, z }: Box, back: number, face: BufferGeometry): void {
  parts.trim.push(only(block(x0, x1, y0, y1, back, z, FRAME), 'left', 'right', 'up', 'down'));
  for (const [a, b, c, d] of [[x0, x1, y0, y0 + 0.12], [x0, x1, y1 - 0.12, y1], [x0, x0 + 0.12, y0 + 0.12, y1 - 0.12], [x1 - 0.12, x1, y0 + 0.12, y1 - 0.12]] as const) {
    parts.trim.push(only(block(a, b, c, d, z - 0.05, z + 0.05, FRAME), ...SIDES));
  }
  parts.inside.push(face);
}

/** 平的字，中心在 x。 */
const flat = (text: string, x: number, y: number, z: number, height: number, light: Rgb, detail: VehicleDetail, tracking = 0.13): BufferGeometry =>
  glowing(lettering(text, { x, y, z, height, depth: 0, color: 0xffffff, tracking }, detail), light);

/** 圓牌：發光的白底、藍圈、藍色的 P。 */
function roundel(letter: string, x: number, y: number, z: number, radius: number, options: BuildingOptions): BufferGeometry[] {
  const { detail } = options;
  const segments = detail === 'low' ? 16 : 36;
  const blue = lamp(options, [0.02, 0.1, 0.36], [0.02, 0.06, 0.16]);
  return [
    glowing(tinted(new CircleGeometry(radius, segments).translate(x, y, z), 0xffffff), lamp(options, WHITE_GLASS, [0.5, 0.5, 0.49])),
    glowing(tinted(new RingGeometry(radius * 0.8, radius * 0.92, segments).translate(x, y, z + 0.015), 0xffffff), blue),
    glowing(lettering(letter, { x: x + radius * 0.04, y: y - radius * 0.56, z: z + 0.02, height: radius * 1.12, depth: 0, color: 0xffffff }, detail).translate(-x, 0, 0).scale(1.18, 1, 1).translate(x, 0, 0), blue),
  ];
}

/** 直招牌的一面：由上往下是 PUBLIC、一個字母一格的 PARKING、圓牌的 P。面朝 +Z，中心在 x = 0。 */
function bladeFace(publicWord: string, parkingWord: string, options: BuildingOptions): BufferGeometry[] {
  const { detail } = options;
  const half = (BLADE.z1 - BLADE.z0) / 2;
  const { y0, y1 } = BLADE;
  const white = lamp(options, WHITE_GLASS, [0.55, 0.55, 0.54]);
  const [r, g, b] = lamp(options, BLUE_GLASS, [0.02, 0.05, 0.13]);
  const pieces = [
    // 裡面的燈管在中間：兩邊暗一點。
    glowSheet(-half + 0.1, half - 0.1, y0 + 0.1, y1 - 0.1, 0, 4, detail === 'low' ? 4 : 13, (u) => {
      const tone = 0.72 + 0.5 * (1 - (2 * u - 1) ** 2);
      return [r * tone, g * tone, b * tone];
    }),
    flat(publicWord, 0, y1 - 1.98, 0.02, 0.9, white, detail),
    ...[...parkingWord].map((letter, index) => flat(letter, 0, y1 - 5.35 - index * 2.52, 0.02, 2.05, white, detail).scale(1.5, 1, 1)),
    ...roundel(parkingWord.charAt(0), 0, y0 + 2.3, 0.02, 1.9, options),
  ];
  const line = 0.1;
  for (const [a, c, low, high] of [
    [-half + 0.28, half - 0.28, y0 + 0.24, y0 + 0.24 + line],
    [-half + 0.28, half - 0.28, y1 - 0.24 - line, y1 - 0.24],
    [-half + 0.24, -half + 0.24 + line, y0 + 0.24, y1 - 0.24],
    [half - 0.24 - line, half - 0.24, y0 + 0.24, y1 - 0.24],
    [-half + 0.28, half - 0.28, y1 - 2.62, y1 - 2.62 + line],
  ] as const) {
    pieces.push(glowing(panel(a, c, low, high, 0.02, 0), white));
  }
  return pieces;
}

function blade(parts: Parts, publicWord: string, parkingWord: string, options: BuildingOptions): void {
  const { x, half, z0, z1, y0, y1 } = BLADE;
  const middle = (z0 + z1) / 2;
  for (const side of [-1, 1]) {
    parts.inside.push(...bladeFace(publicWord, parkingWord, options).map((piece) => piece.rotateY((side * Math.PI) / 2).translate(x + side * (half + 0.01), 0, middle)));
  }
  // 鐵殼也放在 inside：不然月光把它的影子斜斜地印在底下的牆上。
  const shell = lamp(options, [0.02, 0.022, 0.026], [0.012, 0.013, 0.016]);
  parts.inside.push(glowing(only(block(x - half, x + half, y0, y1, z0, z1, 0), 'front', 'back', 'up', 'down'), shell));
  for (const side of [-1, 1]) {
    const edge = x + side * half;
    for (const [a, b, c, d] of [[z0, z1, y0, y0 + 0.12], [z0, z1, y1 - 0.12, y1], [z0, z0 + 0.12, y0, y1], [z1 - 0.12, z1, y0, y1]] as const) {
      parts.inside.push(glowing(only(block(edge - 0.06, edge + 0.06, c, d, a, b, 0), ...SIDES, 'back'), shell));
    }
  }
  // 朝著街的那一條邊也亮著。
  parts.inside.push(glowing(panel(x - 0.16, x + 0.16, y0 + 0.4, y1 - 0.4, z1 + 0.02, 0), lamp(options, [0.9, 1.15, 1.35], [0.3, 0.32, 0.34])));
  // 鎖在胸牆上的鐵臂。
  for (const y of [y0 + 0.5, y0 + 10.3, y1 - 5.6]) {
    parts.inside.push(glowing(only(block(x - 0.2, x + 0.2, y, y + 0.35, 0, z0, 0), 'left', 'right', 'up', 'down'), shell), glowing(only(block(x - 0.45, x + 0.45, y - 0.3, y + 0.65, 0, 0.08, 0), ...SIDES), shell));
  }
}

/** 入口上面的「客滿」：黑色的面板上一筆一筆的紅燈，四周的面板與水泥都被照紅。 */
function fullSign(parts: Parts, text: string, options: BuildingOptions): void {
  const { x0, x1, y0, y1, z } = FULL_BOX;
  const { detail } = options;
  const middle = (x0 + x1) / 2;
  const height = 1.82;
  const on = options.lampsLit ? 1 : 0;
  lightBox(
    parts,
    FULL_BOX,
    0,
    glowSheet(x0 + 0.1, x1 - 0.1, y0 + 0.1, y1 - 0.1, z, detail === 'low' ? 6 : 14, detail === 'low' ? 4 : 8, (u, v) => {
      const near = Math.max(0, 1 - Math.max(Math.abs(2 * u - 1) * 0.95, Math.abs(2 * v - 1) * 1.05) ** 3);
      return [0.012 + 0.13 * near * on, 0.012 * (1 - near * on), 0.013 * (1 - near * on)];
    }),
  );
  // 紅色在這個亮度最飽和，再亮就褪成鮭魚粉。
  parts.inside.push(flat(text, middle, (y0 + y1) / 2 - height / 2, z + 0.03, height, lamp(options, [0.86, 0, 0], [0.16, 0.03, 0.03]), detail, 0.2));
}

/** 進口、出口的燈箱。 */
function laneSign(parts: Parts, box: Box, text: string, options: BuildingOptions): void {
  const { x0, x1, y0, y1, z } = box;
  const [r, g, b] = lamp(options, BLUE_GLASS, [0.02, 0.05, 0.13]);
  lightBox(parts, box, 0, glowing(panel(x0 + 0.1, x1 - 0.1, y0 + 0.1, y1 - 0.1, z, 0), [r, g, b]));
  parts.inside.push(flat(text, (x0 + x1) / 2, (y0 + y1) / 2 - 0.43, z + 0.02, 0.86, lamp(options, WHITE_GLASS, [0.55, 0.55, 0.54]), options.detail));
}

/** 限高桿：鍊子吊著的黃色牌子，兩頭是黃黑斜紋。 */
function clearanceBar(parts: Parts, text: string, options: BuildingOptions): void {
  const { x0, x1, y0, y1, z } = CLEARANCE;
  const low = options.detail === 'low';
  const end = 0.86;
  // 字小：低細節的 8 會糊成一團，兩種細節都用細的字。
  parts.trim.push(
    only(block(x0, x1, y0, y1, z - 0.16, z, YELLOW), 'up', 'down', 'left', 'right', 'back'),
    panel(x0 + end, x1 - end, y0, y1, z, 0xe8b21a),
    hazard([x0, x0 + end, y0, y1], z, 0.7, 1),
    hazard([x1 - end, x1, y0, y1], z, 0.7, 1),
  );
  parts.matte.push(lettering(text, { x: (x0 + x1) / 2, y: (y0 + y1) / 2 - 0.295, z: z + 0.012, height: 0.59, depth: 0, color: BLACK, tracking: 0.12 }, 'high'));
  for (const x of [x0 + 0.7, x1 - 0.7]) {
    if (low) {
      parts.metal.push(only(bar([x, y1, z - 0.08], [x, CLEAR, z - 0.08], 0.07, 0x9a9fa0), 'left', 'right', 'up', 'down'));
      continue;
    }
    // 一節一節交錯的鍊環。
    const links = 9;
    const pitch = (CLEAR - y1) / links;
    for (let link = 0; link < links; link += 1) {
      const y = y1 + link * pitch;
      const [wide, deep] = link % 2 === 0 ? [0.075, 0.025] : [0.025, 0.075];
      parts.metal.push(only(block(x - wide, x + wide, y, y + pitch * 1.1, z - 0.08 - deep, z - 0.08 + deep, shade(0x9a9fa0, link % 2 === 0 ? 1.1 : 0.8)), 'front', 'left', 'right', 'back'));
    }
  }
}

/** 車道右邊的收費牌：小燈箱，藍色的頭、圓牌的 P，底下一列一列看不出字的說明與價錢。 */
function rateBoard(parts: Parts, letter: string, options: BuildingOptions): void {
  const { x0, x1, y0, y1, z } = RATE_BOARD;
  const [dark, ink] = [lamp(options, [0.03, 0.05, 0.09], [0.02, 0.025, 0.035]), lamp(options, [0.02, 0.09, 0.32], [0.02, 0.05, 0.13])];
  lightBox(parts, RATE_BOARD, 0, glowing(panel(x0 + 0.1, x1 - 0.1, y0 + 0.1, y1 - 0.1, z, 0), lamp(options, [0.74, 0.76, 0.74], [0.34, 0.34, 0.33])));
  parts.inside.push(
    glowing(panel(x0 + 0.1, x1 - 0.1, y1 - 1.55, y1 - 0.1, z + 0.012, 0), ink),
    ...roundel(letter, x0 + 0.86, y1 - 0.83, z + 0.02, 0.56, options),
    ...[[1.62, 2.95, 0.62, 0.2], [1.62, 2.6, 1.02, 0.16]].map(([a = 0, b = 0, down = 0, tall = 0]) => glowing(panel(x0 + a, x0 + b, y1 - down - tall, y1 - down, z + 0.02, 0), lamp(options, [1, 1, 1], [0.5, 0.5, 0.5]))),
  );
  for (const [row, long] of [1.5, 1.15, 1.62, 0.95, 1.3].entries()) {
    const y = y1 - 2.08 - row * 0.5;
    parts.inside.push(glowing(panel(x0 + 0.3, x0 + 0.3 + long, y, y + 0.14, z + 0.012, 0), dark), glowing(panel(x1 - 0.95, x1 - 0.35, y - 0.05, y + 0.2, z + 0.012, 0), row === 4 ? lamp(options, [0.7, 0, 0], [0.14, 0.03, 0.03]) : dark));
  }
}

export function garageSigns(parts: Parts, words: Words, options: BuildingOptions): void {
  const { name } = words;
  const [publicWord = '', parkingWord = ''] = name.split(' ');
  fullSign(parts, words.full, options);
  laneSign(parts, ENTER_BOX, words.enter, options);
  laneSign(parts, EXIT_BOX, words.exit, options);
  clearanceBar(parts, words.clearance, options);
  blade(parts, publicWord, parkingWord, options);
  rateBoard(parts, parkingWord.charAt(0), options);

  // 大廳上面的燈箱：圓牌的 P 與整個名字。
  const { x0, x1, y0, y1, z } = LOBBY_BOX;
  lightBox(parts, LOBBY_BOX, TOWER.front, glowing(panel(x0 + 0.1, x1 - 0.1, y0 + 0.1, y1 - 0.1, z, 0), lamp(options, BLUE_GLASS, [0.02, 0.05, 0.13])));
  const middle = (y0 + y1) / 2;
  parts.inside.push(...roundel(parkingWord.charAt(0), x0 + 1.35, middle, z + 0.02, 1, options), flat(name, (x0 + 2.55 + x1 - 0.35) / 2, middle - 0.45, z + 0.02, 0.9, lamp(options, WHITE_GLASS, [0.55, 0.55, 0.54]), options.detail));
}
