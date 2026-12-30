// 4-5 餐廳街北排：唱片行（RECORDS）。三〇年代流線型的灰泥樓：紫紅的牆、奶油色的水平飾條、鐵窗，中間一片往外伸的直鰭鑲著霓虹；
// 圓角的平棚上站著一個一個的立體字，棚底一排燈泡，門口兩側是彎的玻璃。單位是英尺；朝 +Z 做，本地的 x 就是基地的 x。
import { Vector3, type BufferGeometry } from 'three';
import { signText } from '../level/environmentSigns';
import { turned } from './alleyKit';
import { dim } from './cinemaKit';
import { COMMON_BRICK, cornice, display, flat, globe, massOf, powerOf, stepped, type Home, type House } from './diningKit';
import { chunk, counter, pendantRow, stacked } from './diningRoomKit';
import { glowing, pick } from './interiorKit';
import { cutout, facet, hollowed, neon, NEON, oval, soffitBulbs, type Shop } from './nightNorthKit';
import { chamber, emptyRoom, furnish, panelDoor, post, quad, rail, slab, spread, type Room } from './nightSouthKit';
import { molding } from './northKit';
import { block, only, polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { bend, bentGlass, facade, footing, plate, roof } from './publicStreetKit';
import { lettering } from './signLetters';
import { panel, type Opening } from './storefrontKit';

const [X0, X1, TOP] = [66, 100, 25.2];
const PLUM = 0x7a5058;
const CREAM = 0xd8ceb8;
const BLACK = 0x1d1b1f;
const INK = 0x5a3540;
const FRONT: Spot = [68.8, 97.2];
const DOOR: Spot = [81.1, 84.9];
const [HEAD, DEEP] = [9.8, 3.4];
const MIDDLE = 83;
const mass = massOf(X0, X1, TOP);
const SLEEVES = [0xc8483a, 0x2f5a7a, 0xe0b04a, 0x3f7a5a, 0xd8cdb4, 0x7a3a5a, 0x2a2a30, 0xd87a3a, 0x8ab0b8, 0x5a4a8a] as const;

/** 一面唱片封套：一格一張，每一張裡面再一塊別的顏色。 */
function sleeves({ solid, low, rng }: Room, [x0, x1]: Spot, ys: readonly number[], z: number): void {
  const size = low ? 2.3 : 1.12;
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  for (const y of ys) {
    for (const x of spread(x0, x1, Math.round((x1 - x0) / (size + 0.16))).slice(0, -1)) {
      const color = pick(rng, SLEEVES, 0xc8483a);
      faces.push(quad(x, x + size, y, y + Math.min(size, 1.12), z));
      colors.push(shade(color, 0.85 + 0.3 * rng()));
      if (!low) {
        const [a, b, c, d] = [0.1 + 0.4 * rng(), 0.6 + 0.4 * rng(), 0.12 + 0.4 * rng(), 0.6 + 0.4 * rng()];
        faces.push(quad(x + a, x + b, y + c, y + d, z + 0.015));
        colors.push(pick(rng, SLEEVES, 0xd8cdb4));
      }
    }
  }
  solid.push(polygons(faces, colors), ...ys.map((y) => slab(x0 - 0.1, x1, y - 0.1, y - 0.02, z - 0.04, z + 0.12, 0x4a3a34)));
}

/** 一座唱片架：斜的箱子裡一片一片插著的唱片，前面貼著分類的小牌。 */
function bin(room: Room, x: number, z: number, wide: number): void {
  const { solid, low } = room;
  const wood = 0x8a6242;
  solid.push(chunk(x - wide / 2, x + wide / 2, 0.5, 2.5, z - 1.6, z + 1.2, wood), chunk(x - wide / 2 + 0.2, x + wide / 2 - 0.2, 0, 0.5, z - 1.4, z + 0.9, 0x2a2422), slab(x - wide / 2, x + wide / 2, 2.4, 2.75, z + 1.1, z + 1.24, shade(wood, 1.2)));
  for (const [row, deep] of [-1.2, -0.3, 0.6].entries()) {
    stacked(room, [x - wide / 2 + 0.05, x + wide / 2 - 0.05], 2.4, 1.35 - row * 0.12, z + deep, low ? 0.9 : 1.02, SLEEVES);
  }
}

function interior(shop: Shop): void {
  const { parts, options } = shop;
  const room = emptyRoom(options, 0x4ec0);
  const { solid, lights, low, power, sides } = room;
  const [back, ceiling] = [-14.5, 10.9];
  chamber(room, [X0 + 0.7, X1 - 0.7, 0, ceiling], [back, -0.75], 0x5a4a52, 0xb09a92, 0xb8ab9a);
  sleeves(room, [68, 98.6], low ? [4.4, 6.8] : [4, 5.35, 6.7, 8.05], back + 0.08);
  // 東牆也掛滿封套：從西邊開過來看得到。
  const wall = emptyRoom(options, 77);
  sleeves(wall, [-5.6, 5.6], low ? [4.4, 6.8] : [4, 5.35, 6.7, 8.05], 0.08);
  solid.push(...wall.solid.map((piece) => piece.rotateY(-Math.PI / 2).translate(X1 - 0.75, 0, -7.6)));
  for (const [x, z] of low ? [[74, -7], [92, -7]] as const : [[72.6, -4.6], [77.8, -4.8], [89, -4.6], [94.4, -4.8], [74.6, -9.6], [90.6, -9.6]] as const) {
    bin(room, x, z, 4.4);
  }
  counter(room, [79.6, 86.6], [back + 1, back + 2.6], 3.5, 0x6a3a4a, 0xc8bda6);
  // 櫃台上轉著的一張黑膠。
  solid.push(chunk(81.6, 83.2, 3.5, 3.8, back + 1.3, back + 2.4, 0x8a6a48), turned([[0.5, 0], [0.5, 0.03], [0.16, 0.035]], 82.4, 3.8, back + 1.85, 0x18171a, 12), turned([[0.17, 0], [0.01, 0.01]], 82.4, 3.84, back + 1.85, 0xc8483a, sides));
  const lamps = [71.6, 77.2, 88.8, 94.4];
  pendantRow(room, lamps, 7.6, -5.6, 0.62, ceiling, 0xc8483a, [3.4, 2, 0.8]);
  lights.push(...[70, 96].map((x) => glowing(only(block(x - 1.2, x + 1.2, ceiling - 0.06, ceiling - 0.02, back + 1.4, back + 2, 0), 'down', 'front'), dim([2.4, 1.6, 0.9], power))));
  furnish(parts, room, [
    ...lamps.map((x) => ({ at: [x, 7.2, -5.6] as const, light: [1.7, 1.05, 0.52] as const, reach: 4.6 })),
    ...[74, 83, 92].map((x) => ({ at: [x, 8.4, back + 2.4] as const, light: [1.35, 0.86, 0.46] as const, reach: 4.4 })),
  ]);
}

/** 店面：兩段直的櫥窗，往門口彎進去的玻璃，圓窗的門；窗下是黑色的玻璃磚夾一道奶油色的線。 */
function storefront(shop: Shop): void {
  const { parts, low } = shop;
  const tile = { size: 1.05, color: (column: number, row: number): number => (row === 1 ? 0x2a272c : shade(BLACK, 1 + 0.12 * (column % 2))) };
  const straight = [[FRONT[0], 77.4], [88.6, FRONT[1]]] as const;
  for (const [a, b] of straight) {
    display(shop, [a, -0.1], [b, -0.1], { panes: 2, sill: 1.7, glass: HEAD, paint: BLACK, tile });
    parts.enamel.push(slab(a, b, 1.02, 1.12, -0.1, -0.05, CREAM));
  }
  const steps = low ? 3 : 9;
  const left: readonly Spot[] = [[77.4, -0.1], ...bend([77.4, -DEEP + 0.2], DEEP - 0.3, 0, 90, steps).slice(1), [DOOR[0] - 0.5, -DEEP]];
  const right = [...left].reverse().map(([x, z]): Spot => [2 * MIDDLE - x, z]);
  for (const path of [left, right]) {
    parts.enamel.push(molding(path, [[0.12, 0], [0.12, 1.5]], BLACK), molding(path, [[0.14, 1], [0.17, 1.02], [0.17, 1.12], [0.14, 1.14]], CREAM));
    parts.trim.push(molding(path, [[0, 1.5], [0.24, 1.52], [0.24, 1.7], [0, 1.72]], shade(BLACK, 1.8)));
    parts.glass.push(bentGlass(path, 1.7, HEAD));
  }
  panelDoor(parts, DOOR, 7.6, -DEEP, INK, DOOR[1] - 0.4);
  parts.trim.push(...[DOOR[0] - 0.3, DOOR[1]].map((x) => post(x, x + 0.3, 0, HEAD, -DEEP - 0.1, -DEEP + 0.1, BLACK)), rail(...DOOR, 7.6, 7.86, -DEEP - 0.1, -DEEP + 0.1, BLACK));
  parts.glass.push(panel(...DOOR, 7.86, HEAD, -DEEP, 0xffffff));
  const mouth: readonly Spot[] = [[FRONT[0] + 8.6, 0], ...left, ...right, [FRONT[1] - 8.6, 0]];
  // 磨石子地，中間一張大唱片；兩邊是凹進去的弧，要真的切三角形。
  parts.enamel.push(cutout(mouth.map(([x, z]): Spot => [x, -z]), 0, 0xb8a998).rotateX(-Math.PI / 2).translate(0, 0.03, 0), turned([[1.35, 0], [0.01, 0.012]], MIDDLE, 0.05, -1.5, 0x2a272c, low ? 10 : 28), turned([[0.46, 0], [0.01, 0.006]], MIDDLE, 0.075, -1.5, 0xb84a3c, low ? 8 : 18));
  parts.trim.push(cutout(mouth, 0, 0xb8ab98).rotateX(Math.PI / 2).translate(0, HEAD, 0));
  globe(shop, MIDDLE, HEAD - 1, -1.7, 0.34, HEAD);
}

/** 圓角的平棚：三道鍍鉻的飾條、棚底兩排燈泡；字站在上面，後面一條燈管往牆上打。 */
function marquee(shop: Shop): void {
  const { parts, low, options } = shop;
  const [y0, y1, out, x0, x1] = [10.3, 11.4, 2.7, 67.4, 98.6];
  const steps = low ? 3 : 8;
  const path: readonly Spot[] = [[x0, 0], ...bend([x0 + 1.5, out - 1.5], 1.5, -90, 0, steps), ...bend([x1 - 1.5, out - 1.5], 1.5, 0, 90, steps), [x1, 0]];
  parts.enamel.push(molding(path, [[0, y0], [0, y1]], CREAM));
  parts.steel.push(...[10.4, 10.78, 11.16].map((y) => molding(path, [[0, y], [0.08, y + 0.02], [0.08, y + 0.14], [0, y + 0.16]], 0xc0bdb4)));
  parts.gravel.push(plate([...path].reverse(), y1, 0x6d6a66, 'up'));
  parts.trim.push(plate([...path].reverse(), y0, 0xc8bda8, 'down'));
  parts.inside.push(soffitBulbs(spread(x0 + 1.6, x1 - 1.6, low ? 8 : 19).flatMap((x) => [0.9, 1.9].map((z) => new Vector3(x, y0 - 0.02, z))), low ? 0.2 : 0.13, options));
  parts.letters.push(lettering(signText('city_street', 'RECORDS'), { x: MIDDLE, y: y1 + 0.16, z: 2, height: 1.7, depth: low ? 0.1 : 0.3, color: 0xe8dcc0, tracking: 0.8 }, options.detail));
  parts.steel.push(...[0.06, 0.12].map((dy, index) => only(block(74, 92, y1 + dy, y1 + dy + 0.05, 1.96 + index * 0.24, 2.04 + index * 0.24, 0x9a968c), 'front', 'left', 'right', 'up', 'back')));
  parts.inside.push(glowing(only(block(74, 92, y1 + 0.02, y1 + 0.16, 1, 1.14, 0), 'front', 'up', 'back'), dim([2.4, 1.35, 0.9], powerOf(shop))));
}

function upstairs(shop: Shop): void {
  const { parts, low } = shop;
  const [y0, y1, half] = [15.6, 20.2, 2.2];
  const xs = [71.6, 77.8, 88.2, 94.4];
  parts.stucco.push(facade(shop, [X0, X1, 13.2, 23.8], PLUM, xs.map((x): Opening => [x - half, x + half, y0, y1]), 0.42));
  const lives: readonly Home[] = ['lamp', 'lamp', 'dark', 'blind'];
  for (const [index, x] of xs.entries()) {
    flat(shop, { hole: [x - half, x + half, y0, y1], life: lives[index] ?? 'dark', frame: 0x3a3236, steel: [3, 4], tint: [[1, 0.9, 0.8], [1.05, 0.8, 0.72], [1, 1, 1], [1, 0.95, 0.86]][index] as [number, number, number] });
    parts.stone.push(slab(x - half - 0.2, x + half + 0.2, y0 - 0.3, y0, 0, 0.26, CREAM), slab(x - half - 0.2, x + half + 0.2, y1, y1 + 0.26, 0, 0.42, CREAM));
    // 窗上一排人字的浮雕。
    const zig = spread(x - half, x + half, low ? 4 : 8);
    parts.enamel.push(polygons(zig.slice(0, -1).map((a, at) => {
      const b = zig[at + 1] ?? a;
      const [c, d] = at % 2 === 0 ? [0, 0.62] : [0.62, 0];
      return [new Vector3(a, y1 + 0.72 + c, 0.05), new Vector3(b, y1 + 0.72 + d, 0.05), new Vector3(b, y1 + 1 + d, 0.05), new Vector3(a, y1 + 1 + c, 0.05)];
    }), CREAM));
  }
  // 三道水平的飾條把窗連起來。
  for (const [a, b] of [[68.6, 69.2], [74, 75.4], [80.2, 81.6], [84.4, 85.8], [90.6, 92], [96.8, 97.4]] as const) {
    parts.stone.push(...[16.6, 17.9, 19.2].map((y) => rail(a, b, y - 0.1, y + 0.1, 0, 0.12, CREAM)));
  }
  // 兩端帶直溝的扁柱。
  for (const x of [67.3, 98.7]) {
    parts.stucco.push(slab(x - 1.3, x + 1.3, 11.5, 23.8, 0, 0.26, CREAM));
    parts.trim.push(polygons([-0.72, -0.24, 0.24, 0.72].map((dx) => quad(x + dx - 0.09, x + dx + 0.09, 12.2, 23.1, 0.28)), shade(CREAM, 0.6)));
  }
  parts.stone.push(cornice([X0, X1], [[0, 23.3], [0.2, 23.34], [0.2, 23.56], [0.36, 23.6], [0.36, 23.8], [0, 23.84]], CREAM));
  stepped(parts.stucco, parts.stone, 23.8, [[X0, X1, 24.3], [75, 91, 25.1], [79, 87, 25.9]], PLUM, CREAM);
}

/** 中間往外伸的直鰭：奶油色的身體、圓的頂，兩側各兩道霓虹。 */
function fin(shop: Shop): void {
  const { parts, low } = shop;
  const [y0, y1, out, half] = [14.2, 27.4, 2.1, 0.5];
  const outline: readonly Spot[] = [[0, y0 + 1.2], [out - 0.9, y0], [out, y0 + 0.7], ...oval(out - 1.1, y1 - 1.1, 1.1, 1.1, 0, 90, low ? 3 : 8), [0, y1]];
  for (const [turn, x] of [[-Math.PI / 2, MIDDLE - half], [Math.PI / 2, MIDDLE + half]] as const) {
    const flip = turn < 0 ? outline : outline.map(([u, v]): Spot => [-u, v]).reverse();
    parts.stucco.push(cutout(flip, 0, shade(CREAM, 0.96)).rotateY(turn).translate(x, 0, 0.02));
  }
  // 鰭的前緣一段一段順著輪廓包過去，後面露出屋頂的一段接到底。
  parts.stucco.push(polygons(outline.slice(0, -1).map(([a, c], index) => {
    const [b, d] = outline[index + 1] ?? [a, c];
    return [new Vector3(MIDDLE - half, c, a + 0.02), new Vector3(MIDDLE + half, c, a + 0.02), new Vector3(MIDDLE + half, d, b + 0.02), new Vector3(MIDDLE - half, d, b + 0.02)];
  }), shade(CREAM, 1.03)), only(block(MIDDLE - half, MIDDLE + half, 25.4, y1, -0.9, 0.02, CREAM), 'left', 'right', 'back', 'up'));
  const line = (inset: number): Spot[] => [[0.4, y0 + 1.5], [out - inset, y0 + 1.5], ...oval(out - 1.1, y1 - 1.1, 1.1 - inset, 1.1 - inset, 0, 90, low ? 3 : 7), [0.4, y1 - inset]];
  for (const side of [-1, 1]) {
    facet(shop, side < 0 ? [MIDDLE - half - 0.08, 0] : [MIDDLE + half + 0.08, 2], side < 0 ? [MIDDLE - half - 0.08, 2] : [MIDDLE + half + 0.08, 0], (face) => {
      const at = ([z, y]: Spot): readonly [number, number, number] => [side < 0 ? z - 1 : 1 - z, y, 0.06];
      neon(face, [{ points: line(0.22).map(at), light: dim(NEON.pink, 0.5) }, { points: line(0.52).map(at), light: dim(NEON.teal, 0.5) }], 0.05);
    });
  }
}

function build(shop: Shop): void {
  const { parts } = shop;
  parts.stucco.push(facade({ ...shop, low: false }, [X0, X1, 0, 13.2], PLUM, [[...FRONT, 0, HEAD]], 0.55));
  parts.stone.push(...footing(shop, [X0, FRONT[0], 1.7], -0.5, 0.08, 0x57505a), ...footing(shop, [FRONT[1], X1, 1.7], -0.5, 0.08, 0x57505a));
  storefront(shop);
  interior(shop);
  marquee(shop);
  upstairs(shop);
  fin(shop);
  const party: BufferGeometry[] = [];
  roof(shop, party, { x0: X0, x1: X1, back: mass.back, front: -0.9, base: 0, top: 24.3, deck: 22.4, color: COMMON_BRICK, cap: { height: 0.3, out: 0.06, color: 0x9a9184 }, sides: ['left', 'right', 'back'], tone: 0x938d86, units: [[74, -30, 7], [92, -44, 6]], vents: [[88, -16, 0.45]] });
  party.push(only(block(X0, X1, 0, 23.8, -1, 0, COMMON_BRICK), 'left', 'right'));
  parts.brick.push(...party);
}

export const records: House = {
  build,
  blocks: [mass, { x0: 67.4, x1: 98.6, front: 2.7, back: 0, base: 10.3, top: 11.4 }],
  solids: hollowed(mass, { x0: 78, x1: 88, top: HEAD, deep: DEEP - 0.2 }),
  lights: [
    ...[73.2, 92.8].map((x) => ({ at: [x, 5.7, 0.45] as const, facing: 180, size: [8, 7] as const, color: 0xffb47a, strength: 1.4 })),
    { at: [MIDDLE, 8.4, -1.7], facing: 'down', size: [1.6, 1.6], color: 0xffbe78, strength: 0.8 },
    { at: [MIDDLE, 10.1, 1.4], facing: 'down', size: [28, 1.4], color: 0xffc07a, strength: 1.2 },
    { at: [MIDDLE, 11.9, 1], facing: 0, size: [17.6, 0.4], color: 0xffa884, strength: 0.7 },
    ...[-1, 1].map((side) => ({ at: [MIDDLE + side * 0.9, 21, 1.2] as const, facing: side < 0 ? 270 : 90, size: [1.4, 10] as const, color: 0xff8ab0, strength: 0.6 })),
  ],
};
