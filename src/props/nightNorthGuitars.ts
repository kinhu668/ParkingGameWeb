// 2-2 北側的樂器行 Loose String Guitars：米白的釉面磚，兩個大櫥窗往中間的門斜著收進去；已經打烊，只留櫥窗的燈，
// 店裡是黑的，樓上兩扇窗亮著。西邊伸出一把霓虹吉他，有一根弦鬆開翹了起來。座標見 nightNorthKit.ts。
import { Vector3, type BufferGeometry } from 'three';
import { signText } from '../level/environmentSigns';
import type { LightPanel } from '../render/lightBake';
import type { WindowLife } from './alleyWindows';
import type { Lamp } from './cinemaLobby';
import { dot, face, glow, glowing, item, plain, sheet, turned } from './interiorKit';
import {
  BACK,
  board,
  bothSides,
  createInterior,
  cutout,
  facet,
  glowOn,
  hollowed,
  lightUp,
  massOf,
  NEON,
  neon,
  oval,
  post,
  rim,
  ringed,
  rooftop,
  sideOf,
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
import { lettering } from './signLetters';
import { addressPlate, DARK_STEEL, glazing, joint, panel, shell, skylight, stain, tube, wall } from './storefrontKit';
import { strokesOf } from './tubes';
import { polygons, prism, shade } from './victorianHouse';

const [X0, X1, TOP] = [2, 36, 28] as const;
const CREAM = 0xd8c9a6;
const TILE = 0x23382f;
const BRONZE = 0x5a4326;
const WALNUT = 0x4a2c18;

/** 櫥窗的平面：左右兩個，前緣在牆面後面一點，往門口斜著收。 */
const FRONT = { x0: 4.2, x1: 33.8, head: 9.8, z: -0.45, sill: 1.6 } as const;
const ENTRY = { x0: 14.6, x1: 23.4, in0: 16.7, in1: 21.3, back: -6 } as const;
/** 樓上五扇窗的中心與裡面的樣子。 */
const UPSTAIRS: readonly (readonly [number, WindowLife])[] = [[6.4, 'dark'], [12.7, 'room'], [19, 'dark'], [25.3, 'curtain'], [31.6, 'dark']];
const SIGN = { x: 4.3, y: 14.7, z: 2.6 } as const;

const LIGHTS: readonly LightPanel[] = [
  { at: [9.4, 5.6, 0.3], facing: 180, size: [9.4, 7], color: 0xffdcab, strength: 1.7 },
  { at: [28.6, 5.6, 0.3], facing: 180, size: [9.4, 7], color: 0xffdcab, strength: 1.7 },
  { at: [19, 9, -2.8], facing: 'down', size: [1, 1], color: 0xffd39a, strength: 1.3 },
  // 字後面透出來的光、霓虹吉他。
  { at: [19, 12.4, 0.5], facing: 180, size: [23, 1.6], color: 0xffd9a4, strength: 0.42 },
  { at: [SIGN.x, SIGN.y + 5, SIGN.z], facing: 'all', size: [3, 9], color: 0xff9a5c, strength: 1.1 },
];

// ── 吉他 ─────────────────────────────────────────────────────────────────

type Body = 'acoustic' | 'horns' | 'cutaway';

/** 琴身右半邊的輪廓，由下往上；底邊的中點是原點，左半邊鏡射（電吉他左右不一樣）。 */
const HALVES: Record<Body, { readonly right: readonly Spot[]; readonly left: readonly Spot[] }> = (() => {
  const round: Spot[] = [[0.34, 0.03], [0.58, 0.22], [0.67, 0.52], [0.6, 0.84], [0.47, 1.06], [0.47, 1.24], [0.52, 1.44], [0.42, 1.68], [0.18, 1.78]];
  const mirrored = (half: readonly Spot[]): Spot[] => half.map(([x, y]) => [-x, y] as const);
  return {
    acoustic: { right: round, left: mirrored(round) },
    horns: {
      right: [[0.36, 0.03], [0.56, 0.2], [0.58, 0.48], [0.46, 0.8], [0.42, 0.98], [0.5, 1.24], [0.52, 1.44], [0.42, 1.44], [0.26, 1.24], [0.12, 1.2]],
      left: mirrored([[0.36, 0.03], [0.58, 0.2], [0.6, 0.48], [0.48, 0.8], [0.43, 1], [0.52, 1.3], [0.56, 1.62], [0.44, 1.62], [0.26, 1.32], [0.12, 1.26]]),
    },
    cutaway: {
      right: [[0.34, 0.03], [0.55, 0.2], [0.6, 0.46], [0.5, 0.76], [0.42, 0.94], [0.47, 1.14], [0.48, 1.3], [0.34, 1.26], [0.16, 1.16]],
      left: mirrored([[0.34, 0.03], [0.55, 0.2], [0.6, 0.46], [0.5, 0.76], [0.42, 0.94], [0.45, 1.16], [0.46, 1.38], [0.34, 1.54], [0.14, 1.58]]),
    },
  };
})();

/** 逆時針的整圈；every 是每幾個點留一個。 */
const bodyOutline = (kind: Body, every: number): Spot[] => {
  const keep = (half: readonly Spot[]): Spot[] => half.filter((_, index) => index % every === 0 || index === half.length - 1);
  return [...keep(HALVES[kind].right), ...keep(HALVES[kind].left).reverse()];
};

/** 一把吉他，正面朝 +Z，琴身的底在原點：琴身、面板、護板、琴橋、琴頸、琴頭。 */
function guitar(kind: Body, color: number, top: number, low: boolean): BufferGeometry[] {
  const outline = bodyOutline(kind, low ? 2 : 1);
  const deep = kind === 'acoustic' ? 0.3 : 0.14;
  const inner = outline.map(([x, y]) => [x * 0.9, 0.86 + (y - 0.86) * 0.92] as const);
  const pieces = [plain(cutout(outline, deep, color)), plain(cutout(inner, deep + 0.012, top)), face(-0.085, 0.085, 1.05, 3, deep + 0.07, 0x2c1a10), plain(cutout([[-0.09, 3], [0.09, 3], [0.16, 3.2], [0.13, 3.56], [-0.1, 3.52], [-0.15, 3.2]], deep + 0.07, kind === 'horns' ? 0xc99a5c : 0x1c120c))];
  if (!low) {
    pieces.push(plain(rim(outline, 0, deep, shade(color, 0.7))), plain(only(block(-0.085, 0.085, 1.6, 3.5, deep - 0.06, deep + 0.07, 0x4a2c18), 'left', 'right')));
  }
  if (kind === 'acoustic') {
    pieces.push(dot(0, 1.08, deep + 0.02, 0.19, 0x120b07, low ? 6 : 12), face(-0.24, 0.24, 0.5, 0.58, deep + 0.03, 0x2a170d), plain(cutout([[0.12, 0.72], [0.36, 0.8], [0.32, 1.02], [0.18, 1.12]], deep + 0.022, 0x3a1810)));
  } else {
    pieces.push(plain(cutout([[-0.12, 0.42], [0.3, 0.3], [0.38, 0.52], [0.26, 0.86], [0.3, 1.14], [-0.2, 1.14], [-0.22, 0.8]], deep + 0.02, kind === 'horns' ? 0xe9e2d0 : 0x1a1512)));
    for (const y of [0.44, 0.68, 0.94]) {
      pieces.push(face(-0.17, 0.17, y, y + 0.09, deep + 0.03, 0xc9c5ba));
    }
  }
  return pieces;
}

const moved = (pieces: readonly BufferGeometry[], x: number, y: number, z: number, tilt = 0): BufferGeometry[] => pieces.map((piece) => piece.translate(0, -1.6, 0).rotateZ(tilt).translate(x, y + 1.6, z));

// ── 櫥窗裡 ───────────────────────────────────────────────────────────────

const LAMPS: readonly Lamp[] = [
  ...[6, 9.4, 12.8, 25, 28.6, 32].map((x): Lamp => ({ at: [x, 9.2, -1.5], light: [1.3, 0.98, 0.58], reach: 4.6 })),
];

/** 音箱：黑皮的箱子、亮邊、布面、一排旋鈕。 */
const amplifier = (x: number, y: number, z: number, wide: number, high: number, cloth: number, low: boolean): BufferGeometry[] => [
  item(x - wide / 2, x + wide / 2, y, y + high, z - 0.9, z, 0x1b1917),
  face(x - wide / 2 + 0.1, x + wide / 2 - 0.1, y + 0.1, y + high - 0.5, z + 0.02, 0xc7bda4),
  face(x - wide / 2 + 0.15, x + wide / 2 - 0.15, y + 0.15, y + high - 0.55, z + 0.03, cloth),
  face(x - wide / 2 + 0.1, x + wide / 2 - 0.1, y + high - 0.4, y + high - 0.12, z + 0.02, 0x8d8779),
  ...Array.from({ length: low ? 0 : 5 }, (_, index) => dot(x - wide / 2 + 0.35 + index * 0.22, y + high - 0.26, z + 0.04, 0.05, 0x14110f, 5)),
];

/** 小平台鋼琴：鍵盤在左、琴尾在右，琴蓋往街上掀開，看得到裡面的金色鐵架。 */
function piano(x: number, y: number, low: boolean): BufferGeometry[] {
  const [near, far] = [-1.4, -5.5];
  const [black, gold] = [0x0e0d10, 0xc79a4a];
  const curve: Spot[] = low
    ? [[1.5, near], [2.6, -2.6], [4.4, -3.5]]
    : [[1.2, near], [2, near - 0.35], [2.6, near - 1.1], [3.1, near - 1.7], [3.9, near - 2], [4.5, near - 2.5], [4.7, near - 3.2]];
  const outline: Spot[] = [[0, far], [0, near], ...curve, [4.7, far]];
  const at = (px: number, pz: number, up: number): Vector3 => new Vector3(x + px, up, pz);
  const [bed, rimTop] = [y + 1.95, y + 2.95];
  const lift = 0.72;
  const lid = outline.slice(1).map(([px, pz]) => at(px + 0.05, far + (pz - far) * Math.cos(lift), rimTop + 0.06 + (pz - far) * Math.sin(lift)));
  lid.push(at(0.05, far, rimTop + 0.06));
  const under = new Vector3(x + 2, rimTop + 6, far - 4);
  const pieces = [
    plain(prism(outline.map(([px, pz]) => [x + px, pz] as const), bed, rimTop, black)),
    plain(polygons([outline.map(([px, pz]) => at(2.2 + (px - 2.2) * 0.9, -3.6 + (pz + 3.6) * 0.9, rimTop + 0.01))], gold, new Vector3(x + 2, 0, -3))),
    plain(polygons([lid], 0x2c2420, under)),
    plain(polygons([lid.map((point) => point.clone().lerp(new Vector3(x + 2, lid[0]?.y ?? 0, -4.6), 0.12).add(new Vector3(0, -0.02, 0.02)))], 0x7a5a30, under)),
    plain(rod([x + 2.7, rimTop, near - 1.6], [x + 2.4, rimTop + 1.95, near - 1.35], 0.04, 0.04, gold, 4)),
    // 鍵盤：黑色的鍵台、一排白鍵、黑鍵，與譜架。
    item(x - 0.95, x + 0.02, y + 2, y + 2.35, far + 0.1, near - 0.05, black),
    plain(only(block(x - 0.85, x - 0.12, y + 2.36, y + 2.42, far + 0.35, near - 0.3, 0xe9e4d6), 'up', 'left', 'front')),
    ...Array.from({ length: low ? 4 : 12 }, (_, index) => plain(only(block(x - 0.5, x - 0.12, y + 2.42, y + 2.48, far + 0.5 + index * (low ? 0.9 : 0.28), far + (low ? 0.9 : 0.64) + index * (low ? 0.9 : 0.28), 0x100e0d), 'up', 'left', 'front'))),
    item(x + 0.3, x + 0.36, rimTop, rimTop + 0.8, -4.4, -2.4, 0x241c18),
    face(x + 0.02, x + 1.2, y + 2.02, y + 2.1, near + 0.01, gold),
  ];
  for (const [px, pz] of [[0.4, near - 0.4], [0.4, far + 0.4], [4, -4.5]] as const) {
    pieces.push(low ? item(x + px - 0.14, x + px + 0.14, y, bed, pz - 0.14, pz + 0.14, black) : turned([[0.1, y], [0.16, y + 0.2], [0.14, y + 0.4], [0.24, y + 1.7], [0.2, bed]], x + px, pz, black, 6));
  }
  // 琴凳。
  pieces.push(item(x - 2.6, x - 1.3, y + 1.35, y + 1.6, -4.4, -2.5, 0x5a1f1c), ...[-2.5, -1.5].map((px) => item(x + px, x + px + 0.12, y, y + 1.35, -2.7, -2.58, black)));
  return pieces;
}

/** 一個櫥窗的台面、背板與側牆；背板只到一半，上面看得到關了燈的店裡。 */
function showcase(wallX: number, entryX: number, innerX: number, low: boolean): BufferGeometry[] {
  const y = FRONT.sill;
  const [far, near] = [-5.8, FRONT.z - 0.1];
  const towards = wallX < entryX ? 1 : -1;
  const [a, b] = [Math.min(wallX, innerX), Math.max(wallX, innerX)];
  const steps = low ? 4 : 9;
  // 台面的前後緣不一樣寬：一條一條排過去。
  const deck: Vector3[][] = Array.from({ length: steps }, (_, index) => {
    const at = (t: number, z: number): Vector3 => new Vector3(wallX + ((z === far ? innerX : entryX) - wallX) * t, y + 0.05, z);
    const [from, to] = [index / steps, (index + 1) / steps];
    return [at(from, near), at(to, near), at(to, far), at(from, far)];
  });
  const slats = low ? 3 : 7;
  return [
    plain(polygons(deck, 0x8a5a34, new Vector3((a + b) / 2, 0, -3))),
    sheet(a, b, y, 7.7, far, 0x6d2b27, low ? 5 : 10, low ? 3 : 6),
    ...Array.from({ length: slats }, (_, index) => item(a, b, y + 0.5 + (index * 5.6) / slats, y + 0.62 + (index * 5.6) / slats, far, far + 0.06, WALNUT)),
    item(a, b, 7.7, 7.9, far - 0.1, far + 0.12, WALNUT),
    sideOf(wallX, far, near, y, FRONT.head, towards, 0x8c7a5c, low ? 2 : 4, low ? 2 : 4),
  ];
}

function displays(shop: Shop): void {
  const { low } = shop;
  const room = createInterior(shop);
  const { solid: pieces } = room;
  const { sill, head, x0, x1 } = FRONT;
  pieces.push(...showcase(x0, ENTRY.x0, ENTRY.in0, low), ...showcase(x1, ENTRY.x1, ENTRY.in1, low));
  // 左邊：背板上一排電吉他，前面吊著兩把木吉他；地上是音箱與小鼓。
  const wallGuitars: readonly (readonly [number, number, Body, number, number])[] = [
    [5.4, 3.7, 'horns', 0x7a2a16, 0xd98a2c],
    [7.1, 4.1, 'cutaway', 0x5a1210, 0xa8201a],
    [8.8, 3.7, 'horns', 0x2f7f78, 0x4fa79c],
    [10.5, 4.1, 'cutaway', 0x2a1a0c, 0xc88a30],
    [12.2, 3.7, 'horns', 0xb9a884, 0xe6dcc0],
    [14, 4.1, 'cutaway', 0x121214, 0x24242a],
  ];
  for (const [x, y, kind, side, front] of wallGuitars) {
    pieces.push(...moved(guitar(kind, side, front, low), x, y, -5.7));
  }
  const strung = (x: number, y: number, z: number, side: number, front: number, tilt: number): void => {
    pieces.push(...moved(guitar('acoustic', side, front, low), x, y, z, tilt), plain(rod([x - 0.1, y + 3.4, z + 0.2], [x - 0.1, head, z + 0.2], 0.015, 0.015, 0x8a8272, 3)));
  };
  strung(6.6, 5.1, -2, 0x7a4a22, 0xd9a356, 0.06);
  strung(11.6, 5.2, -2.2, 0x4a2412, 0xb8621e, -0.05);
  pieces.push(...amplifier(6, sill, -3.4, 2.3, 2.05, 0x8a7a5c, low), ...amplifier(8.7, sill, -3.8, 1.7, 1.55, 0x3a3a38, low), ...amplifier(8.7, sill + 1.55, -3.9, 1.5, 0.75, 0x7d2c22, low));
  // 小鼓與兩片銅鈸。
  pieces.push(turned([[0.62, sill + 1], [0.62, sill + 1.6], [0, sill + 1.62]], 12.2, -3.2, 0xa8342a, low ? 7 : 14), turned([[0.64, sill + 1.56], [0.64, sill + 1.64]], 12.2, -3.2, 0xd9d3c4, low ? 7 : 14));
  for (const [x, up, z] of [[13.4, 3.3, -3.9], [10.9, 2.9, -4.4]] as const) {
    pieces.push(face(x - 0.04, x + 0.04, sill, sill + up, z, 0x9a968c), plain(turned(low ? [[0.75, 0], [0, 0.18]] : [[0.75, 0], [0.2, 0.1], [0, 0.18]], 0, 0, 0xd8a83e, low ? 7 : 14).rotateX(0.35).translate(x, sill + up, z)));
  }
  // 右邊：小平台鋼琴，兩把吊著的吉他、一把大提琴靠在牆邊、一座譜架。
  pieces.push(...piano(26.4, sill, low));
  strung(24.9, 5.2, -1.9, 0x5a2a14, 0xd0903c, 0.05);
  strung(32.3, 5.1, -2, 0x2a1810, 0x8a3018, -0.06);
  pieces.push(...moved(guitar('acoustic', 0x6a3214, 0xa85a24, low).map((piece) => piece.scale(1.25, 1.15, 1)), 32.8, sill + 0.4, -4.9, -0.1));
  for (const [x, y] of [[23.2, 4.2], [25.3, 4.5]] as const) {
    pieces.push(...moved(guitar('cutaway', 0x3a1c10, 0xc07a2c, low).map((piece) => piece.scale(0.8, 0.8, 1)), x, y, -5.7));
  }
  // 天花板的投射燈：一條黑軌道、朝裡的燈頭。
  for (const [from, to] of [[5, 14], [24, 33]] as const) {
    pieces.push(item(from, to, head - 0.28, head - 0.16, -1.5, -1.38, 0x1a1a1a));
    for (let index = 0; index < 4; index += 1) {
      const x = from + 0.9 + (index * (to - from - 1.8)) / 3;
      pieces.push(low ? face(x - 0.13, x + 0.13, head - 0.75, head - 0.28, -1.56, 0x1a1a1a) : plain(rod([x, head - 0.3, -1.44], [x, head - 0.75, -1.7], 0.13, 0.16, 0x1a1a1a, 7)));
      glow(room, dot(x, head - 0.72, -1.52, 0.12, 0, low ? 4 : 7), [5, 3.9, 2.4]);
    }
  }
  lightUp(shop, room, LAMPS, 1.55);
  // 關了燈的店裡：遠遠一面牆，掛著看不清楚的吉他，角落一點紅光。
  const night = (geometry: BufferGeometry, tone: number): BufferGeometry => glowing(geometry, shop.options.lampsLit ? [0.075 * tone, 0.06 * tone, 0.05 * tone] : [0.05 * tone, 0.045 * tone, 0.04 * tone]);
  shop.parts.inside.push(night(panel(x0, x1, 0, 12, -17, 0), 1), night(only(block(x0, x1, 0, 0.02, -17, -6, 0), 'up'), 0.6));
  for (let index = 0; index < 9; index += low ? 2 : 1) {
    shop.parts.inside.push(night(cutout(bodyOutline(index % 2 === 0 ? 'acoustic' : 'horns', 2), 0, 0).translate(5.4 + index * 3.4, 6.2 + (index % 2) * 0.3, -16.9), 0.35), night(panel(5.32 + index * 3.4, 5.48 + index * 3.4, 7.6, 9.6, -16.9, 0), 0.35));
  }
  shop.parts.inside.push(glowing(panel(20.4, 21.2, 7.6, 7.9, -16.8, 0), shop.options.lampsLit ? [1.4, 0.12, 0.06] : [0.2, 0.04, 0.03]));
}

// ── 門面 ─────────────────────────────────────────────────────────────────

/** 一段櫥窗：綠磁磚的矮牆、銅的壓條與框、玻璃、上面一排小格的氣窗。 */
function windowRun(shop: Shop, from: Spot, to: Spot, columns: number): void {
  facet(shop, from, to, ({ parts, low }, width) => {
    const half = width / 2;
    const { sill, head } = FRONT;
    parts.enamel.push(strip(-half, half, 0, 0.35, -0.2, 0.1, shade(TILE, 0.7)), strip(-half, half, 0.35, sill - 0.12, -0.2, 0.04, TILE));
    const tiles = Math.round(width / 0.8);
    for (let index = 1; index < (low ? 0 : tiles); index += 1) {
      const x = -half + (width * index) / tiles;
      parts.matte.push(panel(x - 0.015, x + 0.015, 0.35, sill - 0.12, 0.045, shade(TILE, 0.45)));
    }
    parts.trim.push(strip(-half, half, sill - 0.12, sill + 0.04, -0.2, 0.16, BRONZE));
    glazing(parts, 0, Array.from({ length: columns + 1 }, (_, index) => -half + 0.05 + ((width - 0.1) * index) / columns), [sill + 0.08, 8.3, head], BRONZE, 0.12, 0.2);
  });
}

function storefront(shop: Shop): void {
  const { parts, options, low } = shop;
  const { x0, x1, z, head } = FRONT;
  windowRun(shop, [x0, z], [ENTRY.x0, z], 3);
  windowRun(shop, [ENTRY.x0, z], [ENTRY.in0, ENTRY.back], low ? 1 : 2);
  windowRun(shop, [ENTRY.in1, ENTRY.back], [ENTRY.x1, z], low ? 1 : 2);
  windowRun(shop, [ENTRY.x1, z], [x1, z], 3);
  // 門口：磨石子的地、深色的天花板與一顆圓燈，裡面的門；門上一塊小牌子。
  const plan = (inset: number): Vector3[] => [[ENTRY.x0 + inset, -0.05], [ENTRY.x1 - inset, -0.05], [ENTRY.in1 - inset, ENTRY.back + inset], [ENTRY.in0 + inset, ENTRY.back + inset]].map(([px = 0, pz = 0]) => new Vector3(px, inset > 0 ? 0.045 : 0.03, inset > 0 ? pz - (pz > -1 ? inset : 0) : pz));
  const under = new Vector3(19, -9, -3);
  parts.stone.push(polygons([plan(0)], 0x7b2f28, under), polygons([plan(0.55)], 0xb9ab8c, under));
  parts.trim.push(polygons([plan(0).map((point) => point.clone().setY(head - 0.02))], 0xb8a884, new Vector3(19, 90, -3)));
  parts.inside.push(glowing(tube(0.34, 0.24, 0.4, 19, 8.98, -2.8, 0, low ? 6 : 10), options.lampsLit ? [3, 2.2, 1.2] : [0.5, 0.46, 0.4]));
  const [left, right, back] = [ENTRY.in0, ENTRY.in1, ENTRY.back];
  glazing(parts, back, [left, left + 0.7, right - 0.7, right], [0.1, 7.2, head], BRONZE, 0.16, 0.24);
  parts.trim.push(post(left + 0.7, right - 0.7, 0.1, 1.1, back, back + 0.1, WALNUT), post(right - 1.15, right - 1.03, 2.9, 4.4, back + 0.1, back + 0.24, 0xc9a55c));
  const closed = signText('city_street', 'CLOSED');
  parts.trim.push(solid(18.2, 19.8, 4.9, 5.5, back + 0.14, back + 0.18, 0xd9cfb4));
  // 低細節遠遠的看不清楚字，畫一條紅的。
  parts.letters.push(low ? panel(18.4, 19.6, 5.1, 5.3, back + 0.2, 0x8a2318) : lettering(closed, { x: 19, y: 5.06, z: back + 0.2, height: 0.28, depth: 0, color: 0x8a2318 }, 'low'));
}

/** 招牌的牆帶：退進去的板子，字後面透光，字本身是暗的銅。 */
function nameBand(shop: Shop): void {
  const { parts, low } = shop;
  const [x0, x1, y0, y1] = [6, 32, 11.1, 13.8];
  const name = signText('city_street', 'LOOSE STRING GUITARS');
  const letters = lettering(name, { x: 19, y: 11.72, z: 0.32, height: 1.45, depth: 0, color: low ? 0x20150c : 0x2a1c10, tracking: 0.17 }, shop.options.detail);
  const tubes = strokesOf(letters, 0.12).map(({ points, closed }): Tube => ({ points: points.map((point) => [point.x, point.y, 0.2] as const), closed, light: [3.4, 2.5, 1.35] }));
  glowOn(shop, board(x0, x1, y0, y1, 0.04, 0x8a7650, low ? 1.6 : 0.42), tubes, 0.42);
  parts.inside.push(plain(letters));
  for (const [a, b, c, d] of [[x0 - 0.35, x1 + 0.35, y1, y1 + 0.35], [x0 - 0.35, x1 + 0.35, y0 - 0.35, y0], [x0 - 0.35, x0, y0, y1], [x1, x1 + 0.35, y0, y1]] as const) {
    parts.stone.push(solid(a, b, c, d, 0, 0.3, shade(CREAM, 1.04)));
  }
}

/** 伸出去的霓虹吉他：琴身是一圈一圈漸層的鐵皮，管子描邊，四根白色的弦，最外面那根鬆了，在琴頭上面捲起來。 */
function neonGuitar(shop: Shop): void {
  const { parts, low } = shop;
  const scale = 3.15;
  bothSides(shop, SIGN.x, SIGN.z, 0.5, (side, outward) => {
    const at = ([x, y]: Spot): Spot => [outward * x * scale, SIGN.y + y * scale];
    const line = (spots: readonly Spot[], light: Tube['light'], closed = false, z = 0.14): Tube => ({ points: spots.map((spot) => [...at(spot), z] as const), light, closed });
    const flip = (spots: Spot[]): Spot[] => (outward < 0 ? spots.reverse() : spots);
    const body = bodyOutline('acoustic', low ? 2 : 1);
    const inside = body.map(([x, y]) => [x * 0.86, 0.88 + (y - 0.88) * 0.88] as const);
    const hole = Array.from({ length: low ? 7 : 12 }, (_, index): Spot => [0.2 * Math.cos((index * 2 * Math.PI) / (low ? 7 : 12)), 1.1 + 0.2 * Math.sin((index * 2 * Math.PI) / (low ? 7 : 12))]);
    const neck: Spot[] = [[0.1, 1.78], [0.1, 3.02], [0.2, 3.2], [0.16, 3.6], [-0.16, 3.6], [-0.2, 3.2], [-0.1, 3.02], [-0.1, 1.78]];
    const curl = Array.from({ length: low ? 9 : 20 }, (_, index): Spot => {
      const t = index / (low ? 8 : 19);
      const angle = -1.9 + t * 7.2;
      const reach = 0.46 * (1 - 0.72 * t);
      return [0.62 + reach * Math.cos(angle), 3.18 + reach * Math.sin(angle)];
    });
    const tubes = [
      line(inside, NEON.amber, true),
      line(hole, NEON.red, true),
      line(neck, NEON.amber),
      line([[-0.045, 0.52], [-0.045, 3.1]], NEON.white),
      line([[0.02, 0.52], [0.02, 3.1]], NEON.white),
      // 鬆掉的那條弦：離開琴身以後兩面共用一條，做在正中間。
      { points: [...line([[0.085, 0.52], [0.1, 1.3]], NEON.teal).points, ...line([[0.3, 2.3], ...curl], NEON.teal, false, -0.23).points], light: NEON.teal },
      line([[-0.26, 0.5], [0.26, 0.5]], NEON.red),
    ];
    neon(side, tubes, 0.065);
    glowOn(side, ringed(flip(body.map(at)), at([0, 0.88]), 0, 0xa8481c, low ? [1, 0.7] : [1, 0.86, 0.66, 0.4]), tubes, 0.42);
    const stem: Spot[] = [[0.1, 1.7], [0.13, 3.02], [0.24, 3.2], [0.2, 3.66], [-0.2, 3.66], [-0.24, 3.2], [-0.13, 3.02], [-0.1, 1.7]];
    glowOn(side, cutout(flip(stem.map(at)), 0.01, 0x5a3218), tubes, 0.3);
    if (outward > 0) {
      parts.trim.push(...[body, stem].map((outline) => rim(outline.map(([x, y]) => [x * scale, SIGN.y + y * scale] as const), -0.25, 0.25, 0x33241a).rotateY(Math.PI / 2).translate(SIGN.x, 0, SIGN.z)));
    }
  });
  for (const y of [SIGN.y + 2, SIGN.y + 7.4]) {
    parts.metal.push(only(bar([SIGN.x, y, 0], [SIGN.x, y, SIGN.z], 0.16, DARK_STEEL), 'left', 'right', 'up', 'down'), solid(SIGN.x - 0.3, SIGN.x + 0.3, y - 0.4, y + 0.4, 0, 0.1, DARK_STEEL));
  }
  parts.metal.push(only(bar([SIGN.x, SIGN.y + 10.4, 0.05], [SIGN.x, SIGN.y + 9, SIGN.z], 0.06, DARK_STEEL), 'left', 'right', 'up', 'down'));
}

/** 樓上：五扇窗的石框、窗與窗之間的壁柱、帶圓花的簷口。 */
function upstairs(shop: Shop): void {
  const { parts, low } = shop;
  const [y0, y1] = [15.8, 22.2];
  for (const [x, life] of UPSTAIRS) {
    upperWindow(shop, { x0: x - 1.65, x1: x + 1.65, y0, y1, life, frame: 0x3c4a3f, bright: 1.05, deep: low ? -0.02 : 0.55 }, CREAM);
    parts.stone.push(
      (low ? post : solid)(x - 2.05, x - 1.65, y0, y1 + 0.4, 0, 0.2, shade(CREAM, 1.05)),
      (low ? post : solid)(x + 1.65, x + 2.05, y0, y1 + 0.4, 0, 0.2, shade(CREAM, 1.05)),
      strip(x - 1.65, x + 1.65, y1, y1 + 0.4, 0, 0.2, shade(CREAM, 1.05)),
      (low ? post : solid)(x - 0.32, x + 0.32, y1 - 0.05, y1 + 0.95, 0, 0.36, shade(CREAM, 1.08)),
    );
    parts.stains.push(stain(x, 3.6, y0 - 0.45, low ? 2 : 5, 1.6, 0, Math.round(x * 19)));
  }
  for (const x of [X0 + 0.55, 9.55, 15.85, 22.15, 28.45, X1 - 0.55]) {
    parts.stone.push(post(x - 0.5, x + 0.5, 14.6, 23.6, 0, 0.34, shade(CREAM, 0.97)), solid(x - 0.65, x + 0.65, 23.1, 23.6, 0, 0.46, CREAM));
  }
  parts.stone.push(strip(X0, X1, 14.2, 14.6, 0, 0.5, CREAM), strip(X0, X1, 23.6, 24, 0, 0.5, CREAM), strip(X0, X1, 26.2, 26.7, 0, 1, CREAM), strip(X0, X1, 26.7, 27.5, 0, 1.35, shade(CREAM, 1.04)));
  const pitch = low ? 2.2 : 1.1;
  for (let x = X0 + 0.25; x + 0.5 < X1; x += pitch) {
    const tooth = block(x, x + pitch / 2, 25.7, 26.2, 0, 0.62, shade(CREAM, 0.96));
    parts.stone.push(low ? only(tooth, 'front', 'down') : only(tooth, 'front', 'left', 'right', 'down'));
  }
  for (const x of [6.4, 12.7, 19, 25.3, 31.6]) {
    parts.stone.push(low ? cutout(oval(x, 24.85, 0.55, 0.55, 0, 300, 5), 0.06, shade(CREAM, 0.8)) : disc3(x, 24.85, 0.55, 12));
  }
}

/** 牆上凸出來的圓花。 */
const disc3 = (x: number, y: number, radius: number, sides: number): BufferGeometry =>
  polygons(
    Array.from({ length: sides }, (_, index) => {
      const at = (step: number, reach: number, out: number): Vector3 => new Vector3(x + reach * Math.cos((step / sides) * Math.PI * 2), y + reach * Math.sin((step / sides) * Math.PI * 2), out);
      return [
        [at(index, radius, 0), at(index + 1, radius, 0), at(index + 1, radius * 0.6, 0.22), at(index, radius * 0.6, 0.22)],
        [at(index, radius * 0.6, 0.22), at(index + 1, radius * 0.6, 0.22), at(index, 0, 0.1)],
      ];
    }).flat(),
    shade(CREAM, 1.05),
  );

function build(shop: Shop): void {
  const { parts, low } = shop;
  const { x0, x1, head } = FRONT;
  parts.stone.push(wall([X0, X1, 0, 27.5], 0, CREAM, [[x0, x1, 0, head], ...(low ? [] : UPSTAIRS).map(([x]) => [x - 1.65, x + 1.65, 15.8, 22.2] as const)], 0.55));
  shell(parts, parts.stucco, { x0: X0, x1: X1, back: BACK, front: 0, base: 0, top: TOP, deck: 25.6, color: shade(CREAM, 0.72), cap: { height: 0.5, out: 1.5, color: shade(CREAM, 0.94) } });
  // 釉面磚的縫：一皮一皮橫的，兩側的牆墩上。
  for (const [a, b] of [[X0, x0], [x1, X1]] as const) {
    for (let y = 1.5; y < 14; y += low ? 3 : 1.5) {
      parts.matte.push(joint(a, b, y, y + 0.045, 0, CREAM));
    }
    parts.enamel.push(solid(a, b, 0, 1.5, 0, 0.14, TILE));
  }
  displays(shop);
  storefront(shop);
  nameBand(shop);
  upstairs(shop);
  neonGuitar(shop);
  parts.stone.push(strip(x0, x1, head, head + 0.5, 0, 0.3, shade(CREAM, 1.03)));
  addressPlate(parts, 35, 6.3, 0);
  spout(shop, 35.5, 0.34, 23, shade(CREAM, 0.7));
  skylight(parts, 25, 25.6, -20);
  rooftop(shop, 25.6, [[12, -26, 7]], [[30, -34, 0.7]]);
}

const MASS = massOf(X0, X1, TOP);

/** 伸出來的霓虹吉他也擋鏡頭；佔地不到 10 平方呎的鏡頭不理，所以比吉他寬一點。 */
const SIGN_BLOCK = { x0: SIGN.x - 1.1, x1: SIGN.x + 1.1, front: SIGN.z + 2.2, back: 0, base: SIGN.y - 0.2, top: SIGN.y + 11.5 };

export const GUITARS: NightBuilding = { build, blocks: [MASS, SIGN_BLOCK], lights: LIGHTS, solids: hollowed(MASS, { x0: ENTRY.x0, x1: ENTRY.x1, top: FRONT.head, deep: 6 }) };
