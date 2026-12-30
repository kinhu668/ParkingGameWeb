// 4-5 餐廳街北排：畫廊（GALLERY）。把老房子刷白、換上黑鐵框的落地玻璃；店裡白牆上幾張大畫，天花板一排投射燈。
// 樓上是畫室：三扇一格一格的鐵窗，屋頂上兩道朝北的鋸齒天窗。單位是英尺；朝 +Z 做，本地的 x 就是基地的 x。
import { Vector3, type BufferGeometry } from 'three';
import { signText } from '../level/environmentSigns';
import { turned } from './alleyKit';
import { glowPanel } from './alleyWindows';
import { dim } from './cinemaKit';
import { COMMON_BRICK, cornice, flat, massOf, powerOf, sill, type Home, type House } from './diningKit';
import { chunk } from './diningRoomKit';
import { glowing } from './interiorKit';
import type { Shop } from './nightNorthKit';
import { chamber, emptyRoom, furnish, post, quad, rail, round, sheet, slab, spread, type Room } from './nightSouthKit';
import { block, only, polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { facade, footing, roof } from './publicStreetKit';
import { lettering } from './signLetters';
import { panel, type Opening } from './storefrontKit';

const [X0, X1, TOP] = [-116, -88, 29.6];
const WALL = 0xd8d2c5;
const STEEL = 0x2b2f33;
const FRONT: Spot = [-113.6, -90.4];
const DOOR: Spot = [-99.6, -95.4];
const HEAD = 11.2;
const mass = massOf(X0, X1, TOP);

/** 一張大畫：細的黑框，裡面是落日、直條或兩塊浮著的顏色。 */
function canvas({ solid, low }: Room, x: number, y: number, z: number, [wide, high]: Spot, kind: 'sun' | 'stripes' | 'fields', [ground, first, second]: readonly [number, number, number]): void {
  const [a, b, c, d] = [x - wide / 2, x + wide / 2, y - high / 2, y + high / 2];
  solid.push(slab(a - 0.08, b + 0.08, c - 0.08, d + 0.08, z, z + 0.12, 0x24211f), sheet(a, b, c, d, z + 0.13, ground));
  if (kind === 'sun') {
    solid.push(sheet(a, b, c, c + high * 0.36, z + 0.145, second), round(x + wide * 0.12, c + high * 0.56, z + 0.16, high * 0.2, first, low ? 10 : 28), sheet(a, b, c, c + high * 0.2, z + 0.175, shade(second, 0.7)));
  } else if (kind === 'stripes') {
    const xs = spread(a + 0.2, b - 0.2, low ? 5 : 11);
    solid.push(polygons(xs.slice(0, -1).map((left, index) => quad(left, (xs[index + 1] ?? left) - 0.06 - 0.03 * (index % 3), c + 0.25 + 0.4 * ((index * 7) % 3), d - 0.25, z + 0.145)), xs.map((_, index) => [first, second, shade(first, 1.3), ground, shade(second, 0.7)][(index * 3) % 5] ?? first)));
  } else {
    solid.push(sheet(a + 0.3, b - 0.3, y + 0.15, d - 0.35, z + 0.145, first), sheet(a + 0.38, b - 0.38, y + 0.3, d - 0.5, z + 0.16, shade(first, 1.18)), sheet(a + 0.3, b - 0.3, c + 0.35, y - 0.2, z + 0.145, second), sheet(a + 0.38, b - 0.38, c + 0.5, y - 0.35, z + 0.16, shade(second, 1.2)));
  }
}

function interior({ parts, options }: Shop): void {
  const room = emptyRoom(options, 0x9a11);
  const { solid, lights, low, power, sides } = room;
  const [back, ceiling] = [-15, 12.2];
  chamber(room, [X0 + 0.7, X1 - 0.7, 0, ceiling], [back, -0.75], 0x8d8678, 0xcfc8b8, 0xb8b2a4);
  canvas(room, -110, 5.9, back, [5.6, 6], 'fields', [0xb86a3a, 0xd8a04a, 0x8a3226]);
  canvas(room, -102.2, 5.7, back, [6.4, 4.8], 'sun', [0xe0b890, 0xc8502e, 0x3f5a72]);
  canvas(room, -93.6, 5.9, back, [5, 6], 'stripes', [0xe4dcc8, 0x2f5a6a, 0xd8963a]);
  // 東牆的畫：從西邊開過來看得到。
  const wall = emptyRoom(options, 5);
  canvas(wall, -2.6, 5.8, 0, [5.4, 5.4], 'fields', [0x35506a, 0x6f98a8, 0xd8b870]);
  canvas(wall, 3.6, 5.8, 0, [3.6, 5.4], 'stripes', [0x2a2a2c, 0xb8402a, 0xd8cdb4]);
  solid.push(...wall.solid.map((piece) => piece.rotateY(-Math.PI / 2).translate(X1 - 0.75, 0, -7.4)));
  // 台座上的銅雕：一個立著的環與一個疊石；中間一張長凳。
  solid.push(chunk(-108.4, -106.8, 0, 3.2, -5.6, -4, 0xdcd6ca), ...Array.from({ length: low ? 9 : 22 }, (_, index) => {
    const [from, to] = [index, index + 1].map((step) => (step / (low ? 9 : 22)) * Math.PI * 2) as [number, number];
    const at = (angle: number, radius: number, z: number): Vector3 => new Vector3(-107.6 + radius * Math.cos(angle), 4.4 + radius * Math.sin(angle), -4.8 + z);
    return polygons([[at(from, 1.15, 0.24), at(to, 1.15, 0.24), at(to, 0.62, 0.24), at(from, 0.62, 0.24)], [at(from, 1.15, -0.24), at(to, 1.15, -0.24), at(to, 1.15, 0.24), at(from, 1.15, 0.24)], [at(from, 0.62, 0.24), at(to, 0.62, 0.24), at(to, 0.62, -0.24), at(from, 0.62, -0.24)]], 0xa8743c);
  }));
  solid.push(chunk(-93.2, -91.8, 0, 2.6, -5.2, -3.8, 0xdcd6ca), ...[[0.55, 0, 0x8d8a84], [0.42, 0.62, 0x6f6c66], [0.3, 1.1, 0xa39f96]].map(([radius = 0, up = 0, color = 0]) => turned([[0.05, 0], [radius * 0.8, radius * 0.2], [radius, radius * 0.55], [radius * 0.75, radius], [0.05, radius * 1.16]], -92.5, 2.6 + up, -4.5, color, sides)));
  solid.push(chunk(-105, -98, 1.3, 1.6, -8.2, -6.8, 0x5a4030), chunk(-104.4, -104, 0, 1.3, -8, -7, 0x2a2826), chunk(-99, -98.6, 0, 1.3, -8, -7, 0x2a2826));
  // 軌道燈：一根黑軌、一顆一顆斜斜照著畫的燈。
  solid.push(slab(X0 + 1.4, X1 - 1.4, ceiling - 0.32, ceiling - 0.2, back + 5, back + 5.12, 0x24221f));
  const spots = [-111.4, -108.6, -104, -100.4, -95, -92.2];
  for (const x of spots) {
    solid.push(turned([[0.18, 0], [0.18, 0.6]], x, ceiling - 1, back + 5, 0x24221f, 7));
    lights.push(glowing(round(0, 0, 0, 0.16, 0, 8).rotateX(Math.PI * 0.35).translate(x, ceiling - 1.02, back + 4.96), dim([5, 3.8, 2.2], power)));
  }
  furnish(parts, room, [
    ...[-110, -102.2, -93.6].map((x) => ({ at: [x, 7.4, back + 3.4] as const, light: [1.9, 1.45, 0.92] as const, reach: 4.2 })),
    { at: [X1 - 4, 7.4, -7], light: [1.5, 1.14, 0.72], reach: 4.4 },
    { at: [-107.6, 8, -4], light: [1.2, 0.92, 0.58], reach: 5 },
    { at: [-97, 9, -5], light: [1, 0.76, 0.48], reach: 6 },
  ]);
}

/** 黑鐵框的落地玻璃，中間一扇高高的門；底下是一道黑色的矮腳。 */
function glazing({ parts, low }: Shop): void {
  const z = -0.42;
  const xs = [FRONT[0], -106.6, DOOR[0], DOOR[1], FRONT[1]] as const;
  parts.trim.push(rail(...FRONT, HEAD - 0.26, HEAD, z - 0.16, z + 0.14, STEEL), rail(...FRONT, 8.6, 8.78, z - 0.12, z + 0.1, STEEL), ...xs.map((x) => post(Math.max(FRONT[0], x - 0.1), Math.min(FRONT[1], x + 0.1), 0, HEAD, z - 0.16, z + 0.14, STEEL)));
  for (const [a, b] of [[FRONT[0], DOOR[0]], [DOOR[1], FRONT[1]]] as const) {
    parts.trim.push(rail(a, b, 0, 0.7, z - 0.1, z + 0.12, STEEL), ...(low ? [] : [rail(a, b, 0.7, 0.78, z - 0.1, z + 0.18, shade(STEEL, 1.6))]));
    parts.glass.push(panel(a, b, 0.7, HEAD, z, 0xffffff));
  }
  parts.trim.push(...[DOOR[0] + 0.1, DOOR[1] - 0.26].map((x) => post(x, x + 0.16, 0.06, 8.6, z - 0.02, z + 0.12, shade(STEEL, 1.3))), rail(...DOOR, 0.06, 0.5, z - 0.02, z + 0.12, shade(STEEL, 1.3)));
  parts.glass.push(panel(...DOOR, 0.5, HEAD, z, 0xffffff));
  parts.steel.push(post(DOOR[0] + 0.6, DOOR[0] + 0.7, 2, 6.6, z + 0.22, z + 0.32, 0xc0bdb4), ...[2.4, 6.2].map((y) => rail(DOOR[0] + 0.6, DOOR[0] + 0.7, y, y + 0.08, z, z + 0.24, 0xc0bdb4)));
  parts.stone.push(only(block(...FRONT, 0, 0.06, -0.6, 0, 0x9a958c), 'up', 'front'));
}

function upstairs(shop: Shop): void {
  const { parts } = shop;
  const holes: readonly Opening[] = [[-111.6, -105.8, 16.2, 24.4], [-104.9, -99.1, 16.2, 24.4], [-98.2, -92.4, 16.2, 24.4]];
  parts.stucco.push(facade(shop, [X0, X1, 14.6, 28.6], WALL, holes, 0.42));
  const lives: readonly Home[] = ['dark', 'lamp', 'lamp'];
  for (const [index, hole] of holes.entries()) {
    flat(shop, { hole, life: lives[index] ?? 'dark', frame: STEEL, steel: [4, 6], tint: [0.95, 1.06, 1.3] });
    parts.stone.push(sill(shop, [hole[0], hole[1]], hole[2], shade(WALL, 0.86)));
  }
  parts.stone.push(cornice([X0, X1], [[0, 26.4], [0.12, 26.44], [0.3, 26.8], [0.3, 27], [0.62, 27.2], [0.62, 27.46], [0, 27.6]], shade(WALL, 0.96)), cornice([X0, X1], [[0, 14.6], [0.16, 14.64], [0.16, 14.94], [0, 15]], shade(WALL, 0.94)));
  parts.stone.push(only(block(X0, X1, 28.6, 28.9, -1.05, 0.14, shade(WALL, 0.9)), 'front', 'back', 'left', 'right', 'up', 'down'));
  for (const x of [X0 + 0.7, X1 - 0.7]) {
    parts.stucco.push(slab(x - 0.7, x + 0.7, 0, 26.4, 0, 0.18, shade(WALL, 1.02)));
  }
}

/** 鋸齒天窗：朝北（−Z）一面玻璃，朝南是鐵皮的斜面。 */
function sawtooth({ parts, low }: Shop, z: number, y: number): void {
  const [a, b, high, deep] = [X0 + 5, X1 - 5, 3, 6.4];
  const at = (x: number, up: number, back: number): Vector3 => new Vector3(x, y + up, z - back);
  parts.metal.push(polygons([
    [at(a, 0.6, 0), at(b, 0.6, 0), at(b, high, deep), at(a, high, deep)],
    [at(a, 0, 0), at(b, 0, 0), at(b, 0.6, 0), at(a, 0.6, 0)],
    [at(a, 0, deep), at(a, 0, 0), at(a, 0.6, 0), at(a, high, deep)],
    [at(b, 0, 0), at(b, 0, deep), at(b, high, deep), at(b, 0.6, 0)],
    [at(b, 0, deep), at(a, 0, deep), at(a, 0.6, deep), at(b, 0.6, deep)],
  ], [0x8a8f8e, 0x6f7473, 0x7b807f, 0x7b807f, 0x6f7473]));
  const pane = createPane(b - a, high - 0.6, low);
  for (const [kind, piece] of pane) {
    parts[kind].push(piece.rotateY(Math.PI).translate((a + b) / 2, y + 0.6, z - deep));
  }
}
/** 天窗的玻璃與鐵條，朝 +Z。 */
const createPane = (wide: number, high: number, low: boolean): readonly (readonly ['inside' | 'trim', BufferGeometry])[] => [
  ['inside', glowPanel(-wide / 2, wide / 2, 0, high, 0.01, [0.42, 0.36, 0.27], [0.3, 0.27, 0.22])],
  ['trim', polygons([...spread(-wide / 2, wide / 2, low ? 5 : 12).map((x) => quad(x - 0.05, x + 0.05, 0, high, 0.05)), quad(-wide / 2, wide / 2, high - 0.12, high, 0.06), quad(-wide / 2, wide / 2, 0, 0.12, 0.06)], STEEL)],
];

function build(shop: Shop): void {
  const { parts, low, options } = shop;
  parts.stucco.push(facade({ ...shop, low: false }, [X0, X1, 0, 14.6], WALL, [[...FRONT, 0, HEAD]], 0.55));
  for (const [a, b] of [[X0, FRONT[0]], [FRONT[1], X1]] as const) {
    parts.stone.push(...footing(shop, [a, b, 0.7], -0.5, 0.24, 0x6d6a64));
  }
  glazing(shop);
  interior(shop);
  // 薄薄的黑字，上面一根長條的燈。
  parts.letters.push(lettering(signText('city_street', 'GALLERY'), { x: -106.9, y: 12.2, z: 0.02, height: 1.1, depth: low ? 0.04 : 0.1, color: STEEL, tracking: 0.42 }, options.detail));
  parts.metal.push(only(block(-111.4, -102.4, 14.02, 14.14, 0.9, 1.06, STEEL), 'front', 'back', 'left', 'right', 'up'), ...[-110, -103.8].map((x) => only(block(x - 0.04, x + 0.04, 14.06, 14.12, 0, 0.92, STEEL), 'left', 'right', 'up', 'down')));
  parts.inside.push(glowing(only(block(-111.3, -102.5, 13.98, 14.02, 0.93, 1.03, 0), 'down'), dim([3, 2.3, 1.4], powerOf(shop))));
  upstairs(shop);
  const party: BufferGeometry[] = [];
  const deck = 26.6;
  roof(shop, party, { x0: X0, x1: X1, back: mass.back, front: -0.9, base: 0, top: 28.6, deck, color: COMMON_BRICK, cap: { height: 0.3, out: 0.06, color: 0x9a9184 }, sides: ['left', 'right', 'back'], tone: 0xa39e95, units: [[-96, -50, 7]], vents: [[-92, -12, 0.45]] });
  party.push(only(block(X0, X1, 0, 28.6, -1, 0, WALL), 'left', 'right'));
  parts.stucco.push(...party.splice(-1));
  parts.brick.push(...party);
  sawtooth(shop, -16, deck);
  sawtooth(shop, -28, deck);
}

export const gallery: House = {
  build,
  blocks: [mass],
  solids: [mass],
  lights: [
    { at: [-106.6, 5.4, 0.3], facing: 180, size: [13, 9.4], color: 0xffcf96, strength: 1.34 },
    { at: [-93, 5.4, 0.3], facing: 180, size: [5, 9.4], color: 0xffcf96, strength: 1.05 },
    { at: [-106.9, 13.9, 0.98], facing: 'down', size: [8.8, 0.3], color: 0xffd8a4, strength: 0.6 },
    { at: [-106.9, 13.9, 0.8], facing: 0, size: [8.8, 0.3], color: 0xffd8a4, strength: 0.6 },
  ],
};
