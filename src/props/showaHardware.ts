// 5-3 昭和商店街南側：「金物 ひらの」。整個店面敞開的五金行：橫桿上掛著一排一排的水壺、篩子與掃帚，台子上疊著鍋子，
// 地上是鍍鋅的水桶、大臉盆、草繩與鐵絲網；一道生鏽的浪板雨遮，黑底的招牌。
// 單位是英尺；正面朝 +Z（北），x 往西，牆面在 z = 0，y = 0 是柏油。
import { Vector3, type BufferGeometry } from 'three';
import type { LightPanel } from '../render/lightBake';
import { timber } from './backyardHouses';
import { chunk, stacked } from './diningRoomKit';
import type { Rgb } from './interiorKit';
import { flat } from './japanSigns';
import { cutout, oval } from './nightNorthKit';
import { chamber, emptyRoom, furnish, pendant, sheet, spread, type Room } from './nightSouthKit';
import { bar, block, only, polygons, shade, type Point } from './partShapes';
import type { Spot } from './plazaStores';
import { groundFrame, houseBlock, innerFrame, innerSides, timberShell, transom, type TimberHouse } from './showaHouseKit';
import { lathe, shadeLamp, signBoard, slidingDoors, type ShowaHouse, type ShowaShop } from './showaKit';
import { corrugated } from './showaRoofKit';
import { board, paperStrip, priceTag } from './showaSignKit';
import { panel } from './storefrontKit';
import { pipe } from './tubes';

const [X0, X1] = [14.6, 39.5] as const;
const FRAME = 0x4a3424;
const HOUSE: TimberHouse = {
  x: [X0, X1], depth: 32, eave: 20.4, tone: 0x575c5f, clad: 'boards', color: 0x6f5239, from: 12.5, frame: FRAME,
  // 窗與窗中間留給接戶線（18.8、26.9、34.6）；鈴蘭燈在 x = 16。
  windows: [
    { hole: [20.4, 25.4, 13.9, 17.7], life: 'dark', leaves: 2, hood: 1.25 },
    { hole: [28.4, 33.4, 13.9, 17.7], life: 'paper', leaves: 2, hood: 1.25, bright: 0.9 },
    { hole: [35.9, 38.5, 14.9, 17.7], life: 'curtain', leaves: 2, bright: 0.85 },
  ],
};
/** 敞開的店面，與西邊關著的兩扇玻璃門。 */
const OPEN: Spot = [15.02, 33.9];
const SHUT: Spot = [34.35, 39.08];
/** 照著招牌的兩盞笠燈。 */
const LAMPS = [21.4, 32.8] as const;
const ZINC = 0x9aa3a3;
const ALUMINIUM = 0xd0d2cb;

const SIGN = board({
  text: '金物ひらの', ground: '#2a2622', ink: '#f0e2c0', font: 'mincho', wide: 0.5, from: 0.25, small: [['荒物・雑貨', 0.05, 0.15], ['鍋・釜・大工道具', 0.785, 0.18]], line: '#a8864a', seed: 251,
});

/** 水壺：圓肩的身體、蓋子上的一顆鈕、壺嘴、半圈的提把；y 是壺底。 */
function kettle({ solid, low }: Room, [x, y, z]: Point, size: number, color: number): void {
  const arc = oval(x, y + 0.42 * size, 0.33 * size, 0.52 * size, 0, 180, low ? 2 : 6).map(([px, py]): Point => [px, py, z]);
  solid.push(
    lathe(low, [[0.34 * size, 0], [0.42 * size, 0.1 * size], [0.38 * size, 0.34 * size], [0.2 * size, 0.5 * size], [0.02, 0.58 * size]], x, y, z, color, 10),
    lathe(low, [[0.05, 0.54 * size], [0.05, 0.66 * size]], x, y, z, 0x2a2622, 6),
    only(bar([x + 0.34 * size, y + 0.16 * size, z], [x + 0.62 * size, y + 0.46 * size, z], 0.11 * size, shade(color, 0.92)), 'left', 'right', 'up', 'down', 'front'),
    pipe(arc, 0.028, low ? 0x5a5650 : 0x3a3531, low ? 3 : 4, 'open'),
  );
}

/** 鍋子：有蓋子、兩邊的耳。 */
function pot({ solid, low }: Room, [x, y, z]: Point, radius: number, high: number, color: number): void {
  solid.push(
    lathe(low, [[radius * 0.92, 0], [radius, 0.08], [radius, high], [radius * 1.05, high]], x, y, z, color, 12),
    lathe(low, [[radius * 1.02, high], [radius * 0.6, high + 0.13], [0.06, high + 0.16], [0.06, high + 0.28]], x, y, z, shade(color, 1.06), 12),
    chunk(x - radius - 0.13, x + radius + 0.13, y + high * 0.68, y + high * 0.8, z - 0.08, z + 0.08, shade(color, 0.8)),
  );
}

/** 倒過來一個套一個的水桶。 */
function buckets({ solid, low }: Room, x: number, z: number, count: number): void {
  for (let index = 0; index < count - 1; index += 1) {
    solid.push(lathe(low, [[0.56, 0], [0.56, 0.07], [0.5, 0.09], [0.47, 0.21]], x, 0.08 + index * 0.21, z, shade(ZINC, 0.7 + 0.16 * (index % 3)), 12));
  }
  // 最上面一個看得到桶底與兩道壓出來的筋。
  const y = 0.08 + (count - 1) * 0.21;
  solid.push(
    lathe(low, [[0.56, 0], [0.56, 0.07], [0.5, 0.09], [0.4, 0.92]], x, y, z, ZINC, 12),
    lathe(low, [[0.4, 0.92], [0.37, 0.97], [0.34, 0.92], [0.02, 0.92]], x, y, z, shade(ZINC, 1.22), 12),
    ...(low ? [] : [0.32, 0.62].map((up) => lathe(low, [[0.49 - 0.11 * up, up], [0.52 - 0.11 * up, up + 0.03], [0.48 - 0.11 * up, up + 0.06]], x, y, z, shade(ZINC, 1.2), 12))),
  );
}

/** 靠著的大臉盆或篩子：盆底朝街，一圈一圈的摺；[x, y] 是中心。 */
function basin({ solid, low }: Room, [x, y, z]: Point, radius: number, color: number): void {
  const rings: readonly (readonly [share: number, out: number, tone: number])[] = low ? [[1, 0, 1.05], [0.8, 0.02, 0.72]] : [
    [1, 0, 1.1], [0.93, 0.02, 0.7], [0.78, 0.035, 0.86], [0.5, 0.05, 0.94],
  ];
  const sides = low ? 9 : 18;
  solid.push(...rings.map(([share, out, tone]) => cutout(
    oval(0, 0, radius * share, radius * share, 0, 360 - 360 / sides, sides - 1), out, shade(color, tone),
  ).rotateX(-0.12).translate(x, y, z)));
}

/** 掛著的掃帚：柄在上、一把帚毛在下。 */
function broom({ solid, low, rng }: Room, x: number, top: number, z: number, long: number, straw: number): void {
  const [neck, half] = [top - long * 0.6, 0.3 + 0.08 * rng()];
  solid.push(sheet(x - 0.045, x + 0.045, neck, top, z, 0xb89a62));
  for (const [share, out, tone] of low ? ([[1, 0, 1]] as const) : ([[1, 0, 0.8], [0.72, 0.03, 1], [0.34, 0.06, 1.15]] as const)) {
    solid.push(cutout([[x - half * share, top - long], [x + half * share, top - long], [x + 0.11, neck + 0.1], [x - 0.11, neck + 0.1]], z + out, shade(straw, tone)));
  }
  solid.push(sheet(x - 0.13, x + 0.13, neck - 0.05, neck + 0.12, z + 0.08, 0x8a2f24));
}

/** 灑水壺：圓筒的身體、長的壺嘴與蓮蓬頭。 */
function wateringCan({ solid, low }: Room, [x, y, z]: Point): void {
  solid.push(
    lathe(low, [[0.4, 0], [0.4, 0.72], [0.26, 0.82]], x, y, z, ZINC, 10),
    only(bar([x - 0.36, y + 0.14, z], [x - 1.02, y + 0.86, z], 0.1, shade(ZINC, 0.9)), 'left', 'right', 'up', 'down', 'front'),
    chunk(x - 1.18, x - 0.96, y + 0.8, y + 0.98, z - 0.13, z + 0.13, shade(ZINC, 1.08)),
    pipe([[x + 0.3, y + 0.1, z], [x + 0.72, y + 0.62, z], [x + 0.1, y + 0.98, z]], 0.035, shade(ZINC, 0.8), 3, 'open'),
  );
}

/** 一捲一捲疊起來的草繩。 */
function ropes({ solid, low, rng }: Room, x: number, z: number, count: number): void {
  for (let index = 0; index < count; index += 1) {
    solid.push(lathe(
      low, [[0.42, 0], [0.74, 0.05], [0.8, 0.2], [0.72, 0.36], [0.4, 0.38]], x + 0.1 * (rng() - 0.5), 0.08 + index * 0.37, z, shade(0xc2a468, 0.82 + 0.3 * rng()), 12,
    ));
  }
}

const TONES = [0xc8402e, 0x4a78a0, 0xe0b23c, 0x4f8a64, ALUMINIUM] as const;

function store(shop: ShowaShop): void {
  const { parts, faces, options, low } = shop;
  const room = emptyRoom(options, 5061);
  const { solid, rng } = room;
  const [span, back] = [[X0 + 0.4, X1 - 0.4] as const, -12];
  chamber(room, [...span, 0.06, 9.1], [back, -0.3], 0x7d776b, 0xa98f68, 0x5f4a36);
  innerFrame(room, span, back, 0.4, 9.1, 0x5c4029);
  innerSides(room, span, [back, -0.3], 3, 9.1, 0x5c4029, 'right');

  // 前排左邊的台子：鍋子一大一小；右邊地上是水桶、臉盆、草繩與鐵絲網。
  solid.push(chunk(15.3, 23.2, 0.08, 1.5, -2.2, -0.42, 0x8a6440), chunk(15.3, 23.2, 1.5, 2.7, -3.9, -2.2, 0x7a5636));
  for (const [x, radius, high, color] of [
    [16.1, 0.5, 0.66, 0x4f8a64], [17.6, 0.62, 0.7, ALUMINIUM], [19.1, 0.52, 0.62, 0xc8402e], [20.4, 0.6, 0.86, ALUMINIUM], [21.75, 0.46, 0.5, 0xe6dcc0],
    [22.7, 0.38, 0.42, 0x4a78a0],
  ] as const) {
    pot(room, [x, 1.5, -1.25], radius, high, color);
  }
  for (const [index, x] of (low ? [16.3, 18.4, 20.4, 22.4] : [16.2, 17.5, 18.7, 19.9, 21.1, 22.4]).entries()) {
    kettle(room, [x, 2.7, -3], 0.95 + 0.2 * rng(), TONES[(index * 2 + 4) % TONES.length] ?? ALUMINIUM);
  }
  for (const [x, z, count] of [[24, -1, 5], [25.3, -1.1, 7], [26.6, -1, 4]] as const) {
    buckets(room, x, z, count);
  }
  basin(room, [24.4, 1.45, -2.5], 1.3, ZINC);
  basin(room, [26.7, 1.3, -2.35], 1.12, shade(ZINC, 0.92));
  ropes(room, 29.2, -1.15, low ? 3 : 4);
  ropes(room, 30.9, -1.5, low ? 2 : 3);
  for (const [x, color] of [[32.1, 0x6d8a7c], [32.75, 0x8a8f8c], [33.35, 0x6d8a7c]] as const) {
    solid.push(lathe(low, [[0.27, 0], [0.27, 3 + 0.4 * rng()]], x, 0.08, -1.1, color, 9));
  }
  wateringCan(room, [28.9, 1.75, -2.6]);
  wateringCan(room, [31, 1.75, -2.8]);
  solid.push(chunk(28.2, 33.7, 0.08, 1.75, -3.6, -2.2, 0x7a5636));

  // 橫桿上掛的東西：前面一排水壺與篩子，後面一排掃帚、畚箕與鐵鍋。
  for (const [y, z] of [[8, -0.7], [7.75, -2.3]] as const) {
    solid.push(sheet(OPEN[0], OPEN[1], y - 0.04, y + 0.04, z, 0xa98a54));
  }
  for (const [index, x] of (low ? [16.6, 20, 23.4, 26.4] : [15.9, 17.3, 18.7, 20.1, 21.5, 22.9, 24.3, 25.6, 26.9]).entries()) {
    const [size, drop] = [0.86 + 0.16 * rng(), 0.12 + 0.25 * rng()];
    solid.push(sheet(x - 0.012, x + 0.012, 8 - drop, 8, -0.7, 0x3a3531));
    kettle(room, [x, 8 - drop - 0.94 * size, -0.7], size, index % 3 === 1 ? (TONES[(index * 3) % 4] ?? 0xc8402e) : ALUMINIUM);
  }
  for (const [index, x] of (low ? [29.2, 32] : [28.9, 30.2, 31.6, 32.9]).entries()) {
    basin(room, [x, 7.15 - 0.12 * (index % 2), -0.72], 0.56 + 0.1 * (index % 2), index % 2 === 0 ? 0xc9a462 : 0xb08a4c);
  }
  for (let x = 15.7; x < 33.4; x += low ? 2.6 : 1.15 + 0.3 * rng()) {
    broom(room, x, 7.7, -2.3, 2.7 + 0.5 * rng(), rng() < 0.5 ? 0xb8924e : 0x8a6a3c);
  }
  // 後面的層架：一盒一盒的釘子、工具；櫃台。
  for (const y of [2.5, 4, 5.5, 7]) {
    solid.push(chunk(15.4, 33, y - 0.09, y, back, back + 1.1, 0x7a5636));
    stacked(room, [15.5, 32.9], y, 1.25, back + 0.95, 0.72, [0x8a6a4a, 0x9a9a90, 0x4a6a94, 0xb8423a, 0xc9b27a, 0x5f7a66]);
  }
  solid.push(chunk(29.5, 34, 0.08, 3, -8.8, -7.4, 0x7a4f30));
  // 西邊的牆：一排掛著的鋸子與平底鍋，往西開的時候正對著它。
  for (const [index, z] of (low ? [-2.4, -5] : [-1.6, -2.9, -4.2, -5.6]).entries()) {
    const x = span[1] - 0.14;
    solid.push(index % 2 === 0
      ? cutout([[-0.1, 0.9], [0.1, 0.9], [0.42, -1], [-0.24, -1]], 0, 0xb9c0be).rotateY(-Math.PI / 2).translate(x, 6.2, z)
      : cutout(oval(0, 0, 0.52, 0.52, 0, 324, low ? 6 : 11), 0, 0x37383a).rotateY(-Math.PI / 2).translate(x, 6, z));
  }
  const tag = [0.92, 0.6] as const;
  for (const [x, y, z, name, price] of [
    [19.1, 2.55, -0.5, '両手鍋', '六百円'], [22.2, 5.95, -0.55, 'やかん', '三百円'], [25.3, 2.75, -0.5, 'バケツ', '百八十円'], [30.2, 5.75, -0.55, 'ざる', '八十円'], [32.6, 4.45, -0.7, '金網', '九十円'],
    [18.3, 4.5, -2.1, '竹ぼうき', '七十円'],
  ] as const) {
    faces.push({ size: tag, shape: flat(tag, [x, y, z]), paint: priceTag(name, price), glow: 0.88, px: 72 });
  }
  const strip = [0.6, 2.2] as const;
  faces.push(
    { size: strip, shape: flat(strip, [15.45, 5.9, -0.42]), paint: paperStrip('合鍵つくります', '#1d1a17'), glow: 0.85, px: 60 },
    { size: strip, shape: flat(strip, [33.5, 6.1, -0.42]), paint: paperStrip('包丁とぎます', '#b8281c'), glow: 0.85, px: 60 },
  );
  const lamps: readonly (readonly [number, number, Rgb])[] = [
    [19, -1.6, [1.18, 0.82, 0.44]], [25.4, -1.8, [1.18, 0.82, 0.44]], [31, -1.6, [1.12, 0.78, 0.42]], [27, -7.4, [1.1, 0.78, 0.42]],
  ];
  for (const [x, z] of lamps) {
    pendant(room, x, 6.7, z - 2, 0.5, 9.1, 0x3f5f52, [3, 2.1, 1.05]);
  }
  furnish(parts, room, lamps.map(([x, z, light]) => ({ at: [x, 6.6, z + 0.7], light, reach: 3.8 })));
}

/** 浪板的雨遮：一根一根的木椽、外緣的橫木、兩根鐵撐。 */
function canopy(shop: ShowaShop): void {
  const { parts, low, rng } = shop;
  const [a, b, high, foot, out] = [X0 + 0.05, X1 - 0.05, 10.05, 8.95, 3.05];
  const at = (x: number, z: number, under = 0): Vector3 => new Vector3(x, high - ((high - foot) * z) / out - under, z);
  const face = [at(a, out), at(b, out), at(b, 0), at(a, 0)] as const;
  parts.rust.push(corrugated(face, 0x5f5146, rng, low, 0.7), polygons([[at(a, 0, 0.05), at(b, 0, 0.05), at(b, out, 0.05), at(a, out, 0.05)]], 0x4a3d33));
  const rafters = spread(a + 0.2, b - 0.2, low ? 5 : 11);
  parts.wood.push(
    timber([a, b], [foot - 0.22, foot + 0.02], [out - 0.24, out - 0.1], FRAME, rng, 'front', 'down', 'back'),
    timber([a, b], [high - 0.42, high - 0.12], [0, 0.18], FRAME, rng, 'front', 'down'),
    ...rafters.map((x): BufferGeometry => {
      const piece = only(bar([x, high - 0.2, 0], [x, foot - 0.12, out - 0.15], 0.16, shade(FRAME, 0.9 + 0.3 * rng())), 'left', 'right', 'down');
      piece.userData['whole'] = true;
      return piece;
    }),
  );
  for (const x of [a + 0.5, (a + b) / 2, b - 0.5]) {
    parts.metal.push(only(bar([x, 8.5, 0.02], [x, foot - 0.1, out - 0.5], 0.07, 0x4a3a30), 'left', 'right', 'up', 'down'));
  }
}

function build(shop: ShowaShop): void {
  const { parts, low } = shop;
  groundFrame(shop, [[X0, OPEN[0]], [27.35, 27.8], [OPEN[1], SHUT[0]], [SHUT[1], X1]], 8.35, FRAME);
  store(shop);
  parts.stone.push(only(block(X0, OPEN[1], 0, 0.08, -0.9, 0, 0x8f8a7e), 'front', 'up'), only(block(...SHUT, 0, 0.12, -0.6, -0.02, 0x97928a), 'front', 'up'));
  transom(shop, [...SHUT, 7.1, 8.35], FRAME, [0.95, 0.64, 0.31]);
  slidingDoors(shop, [...SHUT, 0.12, 6.9], -0.16, { leaves: 2, kick: 1.9, grid: low ? [1, 2] : [2, 3], color: FRAME });
  parts.stucco.push(panel(X0, X1, 8.8, 12.7, 0, 0x8c7c64));
  canopy(shop);
  signBoard(shop, [16.7, X1 - 0.7, 10.35, 12.55], 0.45, SIGN, 0x3a2a1e, { px: 58 });
  for (const x of LAMPS) {
    shadeLamp(shop, [x, 12.85, 1.55], 0, 0x7a3a30);
  }
  timberShell(shop, HOUSE);
}

const WARM = 0xffbd76;
export const HARDWARE: ShowaHouse = {
  build,
  blocks: [houseBlock(HOUSE)],
  solids: [houseBlock(HOUSE)],
  lights: [
    { at: [21.2, 4.8, 0.4], facing: 180, size: [12, 5], color: WARM, strength: 1.2 },
    { at: [30.8, 4.8, 0.4], facing: 180, size: [5.8, 5], color: WARM, strength: 0.75 },
    { at: [36.7, 4.6, 0.4], facing: 180, size: [4.6, 4.8], color: WARM, strength: 0.45 },
    ...LAMPS.map((x): LightPanel => ({ at: [x, 12.6, 1.55], facing: 'down', size: [0.9, 0.9], color: 0xffc27c, strength: 0.45, focus: 1.6 })),
    { at: [30.9, 15.8, 0.7], facing: 180, size: [4.8, 3.6], color: 0xffb468, strength: 0.38 },
    { at: [37.2, 16.3, 0.7], facing: 180, size: [2.6, 2.8], color: 0xffb468, strength: 0.3 },
  ],
};
