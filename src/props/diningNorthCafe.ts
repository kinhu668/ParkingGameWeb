// 4-5 餐廳街北排：咖啡館（CAFE），玩家起點的正對面。淺藍的灰泥牆、二〇年代一階一階的山牆與圓牌，整排落地窗上面一頂長長的條紋雨棚。
// 單位是英尺；朝 +Z 做，本地的 x 就是基地的 x。
import type { BufferGeometry } from 'three';
import { signText } from '../level/environmentSigns';
import { turned } from './alleyKit';
import { dim } from './cinemaKit';
import { awning, blade, COMMON_BRICK, cornice, display, flat, globe, LAMP_OUT, massOf, sill, stepped, tiled, transom, WARM, type Home, type House } from './diningKit';
import { bouquet, chair, chunk, counter, picture, shelving, stacked } from './diningRoomKit';
import { glowing } from './interiorKit';
import { cutout, oval, type Shop } from './nightNorthKit';
import { chamber, emptyRoom, furnish, panelDoor, post, quad, rail, signLamp, slab, spread } from './nightSouthKit';
import { block, only, polygons, shade } from './partShapes';
import { cake } from './plazaInterior';
import type { Spot } from './plazaStores';
import { facade, footing, roof } from './publicStreetKit';
import { lettering } from './signLetters';
import { downspout, panel, type Opening } from './storefrontKit';

const [X0, X1, TOP] = [0, 36, 26];
const WALL = 0x9db6bd;
const TRIM = 0x38464c;
const CREAM = 0xd9d1bd;
const TEAL = 0x5b7f8a;
/** 左邊的窗、門、右邊的長窗。 */
const LEFT: Spot = [2.2, 10.6];
const DOOR: Spot = [11.8, 16];
const RIGHT: Spot = [17.2, 33.8];
const HEAD = 10.6;
const mass = massOf(X0, X1, TOP);

function interior(shop: Shop): void {
  const { parts, options } = shop;
  const room = emptyRoom(options, 0xcafe);
  const { solid, lights, low, power, sides, rng } = room;
  const { detail } = options;
  const [back, ceiling] = [-14, 11.4];
  chamber(room, [X0 + 0.6, X1 - 0.6, 0, ceiling], [back, -0.75], 0x86664a, 0xb7a684, 0xcfc4a8);
  solid.push(tiled([X0 + 0.6, X1 - 0.6], [0, 4.2], back + 0.05, low ? 1.4 : 0.7, 0x7d8c8c, (column, row) => shade(row === 5 ? TRIM : TEAL, 0.92 + 0.05 * ((column * 3 + row) % 4))));
  // 吧台：義式咖啡機、磨豆機、蛋糕罩，後面一排放杯子的層架。
  counter(room, [9, 28], [back + 3.4, back + 5.4], 3.6, 0x6a5038, 0xd8d0bf);
  const [mx, mz] = [15.4, back + 4.2];
  solid.push(chunk(mx - 1.7, mx + 1.7, 4.2, 5.1, mz - 0.7, mz + 0.7, 0xb8b4aa), chunk(mx - 1.6, mx + 1.6, 3.6, 3.8, mz - 0.7, mz + 0.8, 0x6a6862), slab(mx - 1.5, mx + 1.5, 4.35, 4.95, mz + 0.7, mz + 0.74, 0xa03a2c), ...[-0.9, 0, 0.9].map((dx) => slab(mx + dx - 0.07, mx + dx + 0.07, 4, 4.2, mz + 0.4, mz + 1.05, 0x2a2826)));
  for (const x of [18.4, 19.3]) {
    solid.push(turned([[0.22, 0], [0.22, 0.7], [0.12, 0.8], [0.34, 1.35], [0.3, 1.4]], x, 3.6, mz, 0x3a3836, sides));
  }
  for (const [index, x] of (low ? [23] : [21.4, 23, 24.6]).entries()) {
    solid.push(turned([[0.34, 0], [0.06, 0.06], [0.06, 0.4], [0.6, 0.42], [0.6, 0.48], [0.01, 0.48]], x, 3.6, mz + 0.2, 0xe0d8c8, sides), ...cake(x, 4.08, mz + 0.2, 0.44, ([[0x5a3626, 0xe0c8a0], [0xe8dcc6, 0xc8783a], [0xc88a5a, 0xf0e6d0]] as const)[index] ?? [0x5a3626, 0xe0c8a0], detail));
  }
  shelving(room, [9.4, 27.6], [5.2, 6.6], 7.9, [back, back + 0.9], 0x7a5a3c);
  for (const y of [5.2, 6.6]) {
    stacked(room, [9.8, 27.2], y, 0.86, back + 0.74, 0.36, [0xe4dccb, 0xe4dccb, 0x5b7f8a, 0xc9a06a]);
  }
  // 東牆的黑板菜單：從西邊開過來看得到。
  const board = emptyRoom(options, 9);
  board.solid.push(slab(-4.2, 4.2, 4.2, 9, 0, 0.12, 0x6d4d30));
  board.lights.push(glowing(panel(-4, 4, 4.4, 8.8, 0.14, 0), dim([0.075, 0.085, 0.08], power)), glowing(polygons([
    ...spread(-3.4, 1.2, 2).flatMap((x) => spread(4.9, 7.6, low ? 3 : 7).slice(0, -1).map((y) => quad(x, x + 1 + 0.7 * rng(), y, y + 0.09, 0.16))),
    quad(-1.6, 1.6, 8.1, 8.36, 0.16),
  ], 0), dim([1.05, 0.95, 0.74], power)));
  const turn = (piece: BufferGeometry): BufferGeometry => piece.rotateY(-Math.PI / 2).translate(X1 - 0.62, 0, -6.6);
  solid.push(...board.solid.map(turn));
  lights.push(...board.lights.map(turn));
  picture(room, 5, 7, back + 0.05, [3, 3.6], 0x3a2a1c, [0x5b7f8a, 0xd8b46a, 0x8a4a34]);
  // 窗邊的小圓桌。
  for (const x of low ? [6, 27] : [5.6, 20.4, 25.4, 30.6]) {
    solid.push(turned([[0.75, 0], [0.08, 0.14], [0.08, 2.4], [1.15, 2.42], [1.15, 2.52], [0.01, 2.52]], x, 0, -3, 0xcfc6b2, sides), turned([[0.1, 0], [0.16, 0.24]], x + 0.4, 2.52, -2.7, 0xe8e2d6, 6));
    chair(room, [x - 1.6, -3.2], Math.PI / 2, 0x7a4a2c);
    chair(room, [x + 1.6, -3], -Math.PI / 2, 0x7a4a2c);
    bouquet(room, x - 0.2, 2.52, -3.1, 0.3, 0xd8d2c4, [0xd98a5a, 0xe4c04a, 0xd8d0c0]);
  }
  const globes = [4.8, 10.6, 16.4, 22.2, 28, 33];
  for (const x of globes) {
    globe(shop, x, 8.4, -5.8, 0.48, ceiling);
  }
  furnish(parts, room, [
    ...globes.map((x) => ({ at: [x, 8.2, -5.6] as const, light: [1.6, 1.02, 0.48] as const, reach: 4.6 })),
    { at: [18.4, 6.6, back + 2.4], light: [1.5, 0.94, 0.42], reach: 5.4 },
  ]);
}

function upstairs(shop: Shop): void {
  const { parts, low } = shop;
  const [y0, y1, half] = [16.6, 21.4, 1.5];
  const xs = [6.6, 10.4, 25.6, 29.4];
  parts.stucco.push(facade(shop, [X0, X1, 14.4, 23.4], WALL, xs.map((x): Opening => [x - half, x + half, y0, y1]), 0.42));
  const lives: readonly Home[] = ['lamp', 'dark', 'blind', 'lamp'];
  for (const [index, x] of xs.entries()) {
    flat(shop, { hole: [x - half, x + half, y0, y1], life: lives[index] ?? 'dark', frame: CREAM, columns: 3, tint: [1, 0.94, 0.84], ...(index === 0 ? { curtain: 0xd0a070 } : {}) });
  }
  for (const [a, b] of [[xs[0] ?? 0, xs[1] ?? 0], [xs[2] ?? 0, xs[3] ?? 0]] as const) {
    const [left, right] = [a - half, b + half];
    // 一對窗共用的框：兩旁與中間的扁柱、窗台、上面一片有三道直溝的飾板。
    parts.stone.push(...[left - 0.44, (a + b) / 2 - 0.4, right].map((x, index) => slab(x, x + (index === 1 ? 0.8 : 0.44), y0, y1, 0, 0.16, CREAM)), sill(shop, [left - 0.2, right + 0.2], y0, CREAM, 0.34), slab(left - 0.44, right + 0.44, y1, y1 + 0.9, 0, 0.16, CREAM), slab(left - 0.6, right + 0.6, y1 + 0.9, y1 + 1.1, 0, 0.3, shade(CREAM, 1.04)));
    parts.enamel.push(polygons(spread(left + 0.3, right - 0.3, low ? 6 : 13).filter((_, index) => index % 2 === 0).map((x) => quad(x - 0.09, x + 0.09, y1 + 0.16, y1 + 0.74, 0.18)), TEAL));
  }
  // 兩端的扁柱一路上到女兒牆，頂上三道直溝。
  for (const x of [0.9, 18, 35.1]) {
    const wide = x === 18 ? 3.4 : 0.9;
    parts.stucco.push(slab(x - wide, x + wide, 14.9, 23.4, 0, 0.24, shade(WALL, 1.06)));
    parts.stone.push(...(low ? [] : [-0.4, 0, 0.4].map((dx) => slab(x + dx - 0.09, x + dx + 0.09, 21.2, 23.1, 0.24, 0.32, CREAM))));
  }
  parts.stone.push(cornice([X0, X1], [[0.24, 23.4], [0.4, 23.45], [0.62, 23.72], [0.62, 23.88], [0, 23.96]], CREAM));
  stepped(parts.stucco, parts.stone, 23.4, [[X0, X1, 24.3], [9, 27, 25.1], [12.6, 23.4, 26]], WALL, CREAM);
  // 圓牌：一圈瓷磚中間一杯咖啡。
  const ringOf = (radius: number): Spot[] => oval(18, 18.6, radius, radius, 0, 360, low ? 12 : 28).slice(0, -1);
  parts.enamel.push(cutout(ringOf(1.9), 0.3, TRIM), cutout(ringOf(1.68), 0.33, CREAM), cutout(ringOf(1.5), 0.36, TEAL));
  parts.enamel.push(cutout([...oval(17.85, 18.5, 0.78, 0.72, 180, 360, low ? 6 : 14), [18.63, 18.62], [17.07, 18.62]], 0.39, CREAM), cutout(oval(18.7, 18.3, 0.28, 0.26, 0, 360, 10).slice(0, -1), 0.375, CREAM), cutout(oval(18.72, 18.3, 0.16, 0.14, 0, 360, 10).slice(0, -1), 0.382, TEAL), cutout([[16.9, 17.62], [18.8, 17.62], [18.6, 17.76], [17.1, 17.76]], 0.39, CREAM));
}

function build(shop: Shop): void {
  const { parts, low, options } = shop;
  parts.stucco.push(facade({ ...shop, low: false }, [X0, X1, 0, 14.4], WALL, [[...LEFT, 0, HEAD], [...DOOR, 0, HEAD], [...RIGHT, 0, HEAD]], 0.55));
  for (const [a, b] of [[X0, LEFT[0]], [LEFT[1], DOOR[0]], [DOOR[1], RIGHT[0]], [RIGHT[1], X1]] as const) {
    parts.stone.push(...footing(shop, [a, b, 1.2], -0.5, 0.07, 0x8a8c88));
  }
  const tile = { size: 0.34, color: (column: number, row: number): number => shade((column + row) % 2 === 0 ? TEAL : 0xc8cfc8, 0.94 + 0.04 * ((column * 5 + row * 3) % 3)) };
  display(shop, [LEFT[0], -0.1], [LEFT[1], -0.1], { panes: 2, sill: 1.5, glass: 8.6, paint: TRIM, tile });
  display(shop, [RIGHT[0], -0.1], [RIGHT[1], -0.1], { panes: 4, sill: 1.5, glass: 8.6, paint: TRIM, tile });
  transom(shop, LEFT, [8.6, HEAD], -0.3, TRIM, 4, false);
  transom(shop, RIGHT, [8.6, HEAD], -0.3, TRIM, 8, false);
  // 雙開的門。
  panelDoor(parts, [DOOR[0] + 0.16, 13.9], 7.6, -0.5, TRIM, 13.6);
  panelDoor(parts, [13.9, DOOR[1] - 0.16], 7.6, -0.5, TRIM, 14.2);
  parts.trim.push(...[DOOR[0], DOOR[1] - 0.16].map((x) => post(x, x + 0.16, 0, HEAD, -0.62, -0.36, TRIM)), rail(...DOOR, 7.6, 7.86, -0.62, -0.36, TRIM));
  parts.glass.push(panel(...DOOR, 7.86, HEAD, -0.5, 0xffffff));
  parts.stone.push(only(block(...DOOR, 0, 0.1, -0.5, 0, 0x9a958a), 'up', 'front'));
  interior(shop);
  awning(shop, { x0: 1.6, x1: 34.4, wall: [11.5, 0.06], edge: [9.9, 3.8], valance: 0.55, stripe: 1.02, colors: [0xddd6c2, 0x557a86], scalloped: true });
  // 字直接站在灰泥牆上。
  parts.letters.push(lettering(signText('city_street', 'CAFE'), { x: 18, y: 12.45, z: 0, height: 1.72, depth: low ? 0.06 : 0.2, color: 0xefe6d0, tracking: 1.1 }, options.detail));
  for (const x of [14.4, 21.6]) {
    signLamp(parts, x, 14.7, 0.24, LAMP_OUT, 0x22211f, WARM, options);
  }
  // 一把小咖啡壺。
  blade(shop, 0.62, 10.8, 2, spread(0, Math.PI * 2, low ? 10 : 24).slice(0, -1).map((angle): Spot => [1.12 * Math.cos(angle), 1.12 * Math.sin(angle)]), [CREAM, TRIM], () => [
    cutout([[-0.46, -0.7], [0.4, -0.7], [0.28, 0.42], [-0.34, 0.42]], 0.03, TRIM),
    cutout([[0.3, 0.1], [0.78, 0.34], [0.72, 0.46], [0.27, 0.42]], 0.042, TRIM),
    cutout([[-0.28, 0.5], [0.22, 0.5], [0.02, 0.74], [-0.08, 0.74]], 0.03, TRIM),
    cutout([[-0.76, 0.28], [-0.36, 0.28], [-0.37, 0.16], [-0.64, 0.16], [-0.6, -0.42], [-0.43, -0.42], [-0.44, -0.54], [-0.74, -0.54]], 0.042, TRIM),
  ]);
  upstairs(shop);
  const party: BufferGeometry[] = [];
  roof(shop, party, { x0: X0, x1: X1, back: mass.back, front: -0.9, base: 0, top: 24.3, deck: 22.6, color: COMMON_BRICK, cap: { height: 0.3, out: 0.06, color: 0x9a9184 }, sides: ['left', 'right', 'back'], tone: 0x9b978c, units: [[24, -30, 7], [9, -44, 6]], vents: [[14, -12, 0.55], [31, -14, 0.4]] });
  party.push(only(block(X0, X1, 0, 23.4, -1, 0, WALL), 'left', 'right'));
  parts.brick.push(...party);
  downspout(parts, X1 - 0.5, 0, 22.4, 0x8a9a9c, options.detail);
}

export const cafe: House = {
  build,
  blocks: [mass],
  solids: [mass],
  lights: [
    { at: [6.4, 5.4, 0.45], facing: 180, size: [7.8, 7], color: 0xffb468, strength: 1.4 },
    { at: [13.9, 5, 0.45], facing: 180, size: [3.4, 8.2], color: 0xffb468, strength: 0.6 },
    { at: [21.4, 5.4, 0.45], facing: 180, size: [7.8, 7], color: 0xffb468, strength: 1.4 },
    { at: [29.6, 5.4, 0.45], facing: 180, size: [7.8, 7], color: 0xffb468, strength: 1.4 },
    { at: [18, 14.6, 0.24 + LAMP_OUT], facing: 'down', size: [8, 0.8], color: 0xffc27c, strength: 0.7 },
    { at: [18, 14.6, LAMP_OUT], facing: 0, size: [8, 0.8], color: 0xffc27c, strength: 0.7 },
  ],
};
