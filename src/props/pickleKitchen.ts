// PICKLE ROCKET 的廚房（從東面最北邊的窗看進去）與北邊得來速取餐窗裡面的小櫃台。
import type { BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import { turned } from './alleyKit';
import { dim } from './cinemaKit';
import type { Lamp } from './cinemaLobby';
import { clockHands, dot, glow } from './interiorKit';
import { level, quad, sheet, side, slab, spread, type Room } from './nightSouthKit';
import { block, cylinder, only, polygons, shade } from './partShapes';
import { CHROME, INSIDE, MINT, onEastFace, RED, STAINLESS, thing } from './pickleKit';
import { tube, type Opening } from './storefrontKit';

/** 天花板的日光燈盤：廚房三個、取餐窗一個（x、z）。 */
const PANELS = [[13.4, -46.4], [13.4, -52.4], [6, -49.4]] as const;
/** 取餐窗那一間：往北凸出去的範圍。 */
export const BAY = { x0: -9, x1: 3, north: -64.4, ceiling: 9.4, sill: 3.3, head: 7.3 } as const;

export const KITCHEN_LAMPS: readonly Lamp[] = [
  ...PANELS.map(([x, z]): Lamp => ({ at: [x, 10.4, z], light: [0.62, 0.58, 0.44], reach: 5 })),
  // 排煙罩底下與保溫燈的橘光。
  { at: [3.6, 6.4, -49.4], light: [1.1, 0.62, 0.22], reach: 3.6 },
  { at: [12.2, 6.2, -46.6], light: [0.9, 0.46, 0.14], reach: 2.4 },
  { at: [12.2, 6.2, -51.4], light: [0.9, 0.46, 0.14], reach: 2.4 },
  { at: [-3, 8.4, -61], light: [1.25, 1, 0.66], reach: 5.5 },
];

const TILE = 0xd6d1c0;

/** 貼磁磚的牆（朝 +Z）：一塊一塊深淺不同，縫比較暗；low 是一整面。 */
function tiled([x0, x1, y0, y1]: Opening, z: number, cell: number, color: number, low: boolean, rng: Rng): BufferGeometry[] {
  if (low) {
    return [sheet(x0, x1, y0, y1, z, color, 3, 2)];
  }
  const [xs, ys] = [spread(x0, x1, Math.round((x1 - x0) / cell)), spread(y0, y1, Math.round((y1 - y0) / cell))];
  const faces = xs.slice(0, -1).flatMap((left, column) => ys.slice(0, -1).map((bottom, row) => quad(left + 0.02, (xs[column + 1] ?? left) - 0.02, bottom + 0.02, (ys[row + 1] ?? bottom) - 0.02, z + 0.03)));
  return [sheet(x0, x1, y0, y1, z, shade(color, 0.55), Math.round((x1 - x0) / 3), 3), polygons(faces, faces.map(() => shade(color, 0.9 + 0.14 * rng())))];
}

function cooking({ solid, low, power, lights, rng }: Room): void {
  const { east, north, kitchen, ceiling } = INSIDE;
  const west = 0;
  const cells = (length: number): number => Math.max(1, Math.round(length / (low ? 6 : 2.6)));
  solid.push(
    level(west, east, north, kitchen - 0.3, 0.02, 0x9c4a34, cells(17), cells(12)),
    level(west, east, north, kitchen - 0.3, ceiling, 0xdcd9cd, cells(17), cells(12), false),
    // 西牆的爐台後面是不鏽鋼板，北牆貼磁磚、上面一條紅。
    ...onEastFace(west, tiled([-kitchen + 0.3, -north, 0, ceiling], 0, 1.9, 0xa8aca8, low, rng)),
    ...tiled([west, east, 0, 7.6], north, 0.95, TILE, low, rng),
    sheet(west, east, 7.6, 8, north + 0.04, RED, cells(17), 1),
    sheet(west, east, 8, ceiling, north, MINT, cells(17), cells(3)),
  );
  for (const [x, z] of PANELS) {
    glow({ lights, power }, only(block(x - 1, x + 1, ceiling - 0.12, ceiling, z - 1.9, z + 1.9, 0xffffff), 'down', 'right', 'front', 'back'), [1.35, 1.25, 0.95]);
  }
  // 牆上的煎台、炸爐與大的排煙罩；罩子底下一排保溫的橘光。
  solid.push(
    thing(0, 2.9, 0, 3.05, -54.6, -44.2, 0x8c918f),
    thing(0, 3.0, 3.05, 3.2, -54.6, -44.2, 0xc4c9c7),
    only(block(0, 3.6, 6.7, 9.4, -54.8, -44, 0xa9aeac), 'right', 'front', 'back'),
    ...onEastFace(3.0, [46.2, 48.4, 50.6, 52.8].map((x) => sheet(x - 0.8, x + 0.8, 1, 2.5, 0.03, 0x5e6362))),
  );
  glow({ lights, power }, only(block(0.6, 3.3, 6.6, 6.72, -54, -44.8, 0xffffff), 'down', 'right'), [2.1, 1.05, 0.32]);
  for (const z of [-45.6, -47, -48.4]) {
    solid.push(thing(1, 2.3, 3.2, 3.32, z - 0.5, z + 0.5, 0x2d2622), ...(low ? [] : [0, 1, 2].map((patty) => turned([[0.2, 0], [0.2, 0.08], [0, 0.1]], 1.3 + 0.4 * patty, 3.32, z + 0.3 * (rng() - 0.5), 0x6b3417, 7))));
  }
  for (const z of [-51, -52.2, -53.4]) {
    solid.push(thing(0.9, 2.2, 3.2, 3.75, z - 0.42, z + 0.42, STAINLESS), thing(1, 2.1, 3.75, 3.85, z - 0.34, z + 0.34, 0xe0a83a), thing(2.2, 3.1, 3.72, 3.8, z - 0.05, z + 0.05, 0x2a2a28));
  }
  // 窗邊的備餐檯：麵包、生菜、番茄、調味料，一疊一疊的紙盒；上面吊著鍋子與夾單子的橫桿。
  solid.push(thing(11, 14.2, 0, 2.95, -54.6, -44.4, 0x9ba09e), thing(10.9, 14.3, 2.95, 3.08, -54.7, -44.3, 0xcfd3d1), thing(11.2, 12.2, 4.6, 4.7, -54.4, -44.6, CHROME));
  const bins = [0x7fae3c, 0xc8412a, 0xe6ddbd, 0x6f9b33, 0xe3b53a, 0xb98a58, 0xd8d0ba];
  for (const [index, color] of bins.entries()) {
    const z = -45.4 - index * 1.28;
    solid.push(thing(13, 13.9, 3.08, 3.36, z - 0.46, z + 0.46, STAINLESS), thing(13.08, 13.82, 3.36, 3.44, z - 0.4, z + 0.4, color));
    solid.push(thing(11.3, 12.1, 4.7, 5.1 + 0.5 * rng(), z - 0.42, z + 0.42, index % 3 === 0 ? RED : index % 3 === 1 ? 0xe9dfc4 : MINT));
  }
  // 出餐檯上面一排紅銅罩子的保溫燈；旁邊夾著單子。
  for (const z of [-45.6, -47.8, -50, -52.2]) {
    solid.push(tube(0.03, 0.03, ceiling - 7, 12.2, 7, z, 0x2a2826, 3), turned(low ? [[0.42, 6.4], [0.06, 7]] : [[0.42, 6.4], [0.36, 6.62], [0.16, 6.9], [0.06, 7.02]], 12.2, 0, z, 0xb8683a, low ? 5 : 12));
    glow({ lights, power }, cylinder(0.36, 0.36, 0.05, 12.2, 6.38, z, 0xffffff, low ? 5 : 10), [2.5, 1.15, 0.3]);
  }
  for (const z of low ? [] : [-46.6, -48.6, -49.1, -51.2, -53.4]) {
    solid.push(sheet(-0.18, 0.18, 5, 5.75, 0, 0xe9e2cc).rotateY(Math.PI / 2 + 0.25 * (rng() - 0.5)).translate(12.4, 0, z));
  }
  // 冰箱靠著北牆（兩扇門、直的把手），旁邊的層架一格一格的紙箱；牆上的鐘。
  solid.push(
    thing(4.6, 8.4, 0, 7, -55.3, -52.8, 0x9ea4a2),
    ...[4.7, 6.55].map((x) => sheet(x, x + 1.75, 0.5, 6.8, -52.77, 0xb9bebc, 1, low ? 1 : 3)),
    ...[6.2, 6.7].map((x) => thing(x, x + 0.1, 3, 4.8, -52.76, -52.6, 0x3d4241)),
    dot(14.6, 9.4, north + 0.05, 0.85, 0x2c2f30, low ? 10 : 24),
    dot(14.6, 9.4, north + 0.08, 0.74, 0xeee7d2, low ? 10 : 24),
    ...clockHands(14.6, 9.4, north + 0.11, 0.6, 0x1c1c1c),
    thing(8.8, 8.9, 0, 7.4, -55.3, -53.4, CHROME),
  );
  for (const y of [1.2, 3, 4.8, 6.6]) {
    solid.push(thing(8.8, 10.8, y - 0.08, y, -55.3, -53.4, CHROME), ...[9.2, 9.9, 10.5].slice(low ? 2 : 0).map((x) => thing(x - 0.3, x + 0.28, y, y + 0.7 + 0.5 * rng(), -55, -53.6, shade(0xb98d5c, 0.8 + 0.4 * rng()))));
  }
}

/** 隔間朝北的那一面：先當作朝 +Z 做好（x 往西量），再轉過去。磁磚、推門、洗手槽、層板上的罐頭、掛著的圍裙。 */
function partition({ solid, low, rng }: Room): void {
  const { east, kitchen, ceiling } = INSIDE;
  const apron = (x: number, color: number): BufferGeometry[] => [
    ...[1, 0.8, 0.94].map((tone, fold) => sheet(x + fold * 0.32, x + fold * 0.32 + 0.32, 3.9 + 0.1 * rng(), 6.1, 0.12, shade(color, tone))),
    sheet(x + 0.24, x + 0.72, 6.1, 6.72, 0.12, shade(color, 0.9)),
  ];
  const cans = [0xc8412a, 0xe6ddbd, 0xc8412a, 0x5d8a3a, 0xe3b53a, 0xe6ddbd, 0x8d5a30, 0xc8412a];
  const pieces = [
    ...tiled([-east, 0, 0, 7.6], 0, 1.1, TILE, low, rng),
    sheet(-east, 0, 7.6, 8, 0.04, RED, 4),
    sheet(-east, 0, 8, ceiling, 0, MINT, 4),
    // 圍裙掛在一排鉤子上。
    slab(-16.6, -12.8, 6.7, 6.86, 0, 0.1, 0x8a6a45),
    ...apron(-16.3, RED),
    ...apron(-15, 0xe6ddbd),
    ...apron(-13.8, MINT),
    // 層板與罐頭；底下是紙巾盒、洗手槽。
    slab(-12.2, -7.6, 5.95, 6.05, 0, 0.9, CHROME),
    ...cans.map((color, index) => turned([[0.22, 0], [0.22, 0.62], [0, 0.62]], -11.8 + index * 0.56, 6.05, 0.45, color, low ? 5 : 10)),
    slab(-11.4, -10.4, 4.1, 5.2, 0, 0.42, 0xd9dcd8),
    slab(-11.9, -9.7, 2.5, 3.2, 0, 1.3, STAINLESS),
    // 不鏽鋼的推門，上面一個圓窗。
    slab(-6.9, -3.3, 0, 7.1, 0, 0.12, 0x9fa4a2),
    slab(-6.7, -3.5, 0.1, 1.3, 0.12, 0.16, 0x787d7c),
    dot(-5.1, 5.2, 0.15, 0.54, 0x3b3f3e, low ? 8 : 18),
    dot(-5.1, 5.2, 0.18, 0.44, 0xf0d9a0, low ? 8 : 18),
  ];
  solid.push(...pieces.map((piece) => piece.rotateY(Math.PI).translate(0, 0, kitchen - 0.3)));
}

/** 取餐窗裡面：朝北看進去的檯面、保溫架、紙袋、杯子與後面的廚房。 */
function pickup({ solid, low, power, lights }: Room): void {
  const { x0, x1, north, ceiling, sill } = BAY;
  const back = -56.4;
  /** 朝北的那幾面：做好朝南的再轉過去，x 就反過來。 */
  const facingNorth = (pieces: readonly BufferGeometry[]): BufferGeometry[] => pieces.map((piece) => piece.rotateY(Math.PI));
  const cells = low ? 2 : 5;
  solid.push(
    level(x0 + 0.4, x1 - 0.4, north + 0.4, back, 0.02, 0x9c4a34, cells, cells),
    level(x0 + 0.4, x1 - 0.4, north + 0.4, back, ceiling, 0xe2dccb, cells, cells, false),
    side(x0 + 0.4, north + 0.4, back, 0, ceiling, TILE, cells, cells, 1),
    side(x1 - 0.4, north + 0.4, back, 0, ceiling, TILE, cells, cells, -1),
    ...facingNorth([sheet(-x1 + 0.4, -x0 - 0.4, 0, ceiling, -back, shade(MINT, 0.92), low ? 2 : 6, cells)]),
  );
  const seen = (a: number, b: number, y0: number, y1: number, z0: number, z1: number, color: number): BufferGeometry => only(block(a, b, y0, y1, z0, z1, color), 'back', 'left', 'right', 'up');
  solid.push(seen(-6.6, 0.4, 0, sill - 0.2, -63.6, -62, STAINLESS), seen(-6.6, -5.4, sill - 0.2, sill + 1.1, -63.2, -62.2, 0x4d5452));
  // 紙袋、兩杯飲料、一疊杯蓋。
  solid.push(seen(-2.6, -1.8, sill - 0.2, sill + 1, -63.3, -62.8, 0xcfa06a), seen(-1.5, -0.8, sill - 0.2, sill + 0.7, -63.2, -62.7, 0xe4d8bc));
  for (const [x, color] of [[-4.6, RED], [-4.1, 0xe9e0c8], [-0.3, MINT]] as const) {
    solid.push(turned([[0.13, 0], [0.19, 0.62], [0.2, 0.68], [0, 0.7]], x, sill - 0.2, -63, color, low ? 6 : 10));
  }
  // 後牆的保溫架與它上面的兩支紅燈；牆上的時鐘與單子。
  solid.push(seen(-6.8, -1, 0, 3.4, -58.2, back, 0x9aa09d), seen(-6.8, -1, 5.4, 5.6, -58, back, CHROME));
  for (const x of low ? [-4] : [-6, -4.9, -3.8, -2.7, -1.7]) {
    solid.push(seen(x - 0.4, x + 0.4, 3.4, 3.9, -58, -57.2, x > -3 ? 0xe2d6b6 : 0xc63a24));
  }
  glow({ lights, power }, only(block(-6.6, -1.2, 5.26, 5.4, -57.9, -57.1, 0xffffff), 'down', 'back'), [2.3, 0.75, 0.2]);
  // 架子上面：點單的螢幕（一行一行）與掛鐘。
  solid.push(
    seen(-5.7, -3.7, 5.95, 7.15, back - 0.2, back, 0x26292a),
    ...facingNorth([dot(1.9, 6.5, -back + 0.05, 0.56, 0x2c2f30, low ? 9 : 20), dot(1.9, 6.5, -back + 0.08, 0.48, 0xeee7d2, low ? 9 : 20), ...clockHands(1.9, 6.5, -back + 0.11, 0.4, 0x1c1c1c)]),
  );
  for (const [line, long] of [1.5, 1.1, 1.3, 0.8].entries()) {
    glow({ lights, power }, facingNorth([sheet(3.85, 3.85 + long, 6.86 - line * 0.24, 6.98 - line * 0.24, -back + 0.23, 0xffffff)])[0] ?? sheet(0, 1, 0, 1, 0, 0), line === 0 ? [1.5, 0.5, 0.12] : [0.35, 1.2, 0.6]);
  }
  lights.push(...[-5.6, -0.4].flatMap((x) => {
    const holder: BufferGeometry[] = [];
    glow({ lights: holder, power }, only(block(x - 1.6, x + 1.6, ceiling - 0.14, ceiling, -61.4, -60, 0xffffff), 'down', 'back', 'left', 'right'), dim([1.9, 1.66, 1.15], 1));
    return holder;
  }));
}

export function kitchen(room: Room): void {
  cooking(room);
  partition(room);
  pickup(room);
}
