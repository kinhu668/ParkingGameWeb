// 4-5 餐廳街北排：披薩店（PIZZA）。深紅的磚、樓上三扇弧頂窗配墨綠的百葉板與紅色的天竺葵；左邊一個外帶的小窗口，右邊的大窗看得到店中央燒著火的磚窯。
// 單位是英尺；朝 +Z 做，本地的 x 就是基地的 x。
import type { BufferGeometry } from 'three';
import { turned } from './alleyKit';
import { dim } from './cinemaKit';
import { archCasing, awning, blade, COMMON_BRICK, cornice, dentils, display, fascia, flat, globe, LAMP_OUT, LAMP_UP, massOf, sill, tiled, transom, type Home, type House } from './diningKit';
import { chunk, clothTable, counter, pendantRow, picture, stacked } from './diningRoomKit';
import { glowing } from './interiorKit';
import { archHead, flowerBush } from './mainSouthKit';
import { cutout, oval, type Shop } from './nightNorthKit';
import { chamber, emptyRoom, furnish, panelDoor, post, quad, rail, round, sheet, slab, spread } from './nightSouthKit';
import { block, only, polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { facade, footing, ring, roof } from './publicStreetKit';
import { downspout, panel, type Opening } from './storefrontKit';

const [X0, X1, TOP] = [-88, -58, 25];
const BRICK = 0x7a4838;
const DARK = 0x5c342a;
const STONE = 0xb5a68c;
const GREEN = 0x31403a;
const RED = 0xa83a2c;
const CREAM = 0xe2d6bc;
/** 外帶的窗口、大窗、門。 */
const HATCH: Spot = [-85.2, -79.8];
const MAIN: Spot = [-77.6, -66.8];
const DOOR: Spot = [-65.4, -61];
const HEAD = 9.8;
const mass = massOf(X0, X1, TOP);

function interior(shop: Shop): void {
  const { parts, options } = shop;
  const room = emptyRoom(options, 0x712a);
  const { solid, lights, low, power, sides, rng } = room;
  const [back, ceiling] = [-14, 10.9];
  chamber(room, [X0 + 0.7, X1 - 0.7, 0, ceiling], [back, -0.75], 0x7a5238, 0xc9b48a, 0xb9a684);
  solid.push(tiled([X0 + 0.7, X1 - 0.7], [0, 4.4], back + 0.05, low ? 1.5 : 0.7, 0x8c8272, (column, row) => shade(row === 5 ? RED : 0xd4c8ae, 0.92 + 0.04 * ((column * 3 + row) % 4))));
  // 磚窯：圓頂、拱形的爐口，火光把爐口照得最亮。
  const [ox, oz] = [-71.6, back + 4];
  solid.push(chunk(ox - 3.6, ox + 3.6, 0, 3.3, oz - 3, oz + 3.6, 0x8a4a34), turned([[3.6, 0], [3.5, 1.3], [3, 2.6], [2.1, 3.6], [0.8, 4.1], [0.01, 4.2]], ox, 3.3, oz - 0.3, 0xb8a890, low ? 10 : 26));
  const mouth = (half: number, high: number): Spot[] => [[ox - half, 3.3], [ox + half, 3.3], ...oval(ox, 3.3 + high - half, half, half, 0, 180, low ? 5 : 13)];
  solid.push(only(block(ox - 1.9, ox + 1.9, 3.3, 5.9, oz + 1.6, oz + 3.6, 0x8f5038), 'front', 'left', 'right', 'up'));
  lights.push(glowing(cutout(mouth(1.25, 2), oz + 3.62, 0), dim([0.75, 0.16, 0.03], power)), glowing(cutout(mouth(1.05, 1.5), oz + 3.64, 0), dim([2.2, 0.5, 0.05], power)));
  // 爐膛裡的三道火舌。
  for (const [dx, high] of [[-0.45, 0.62], [0.05, 0.95], [0.5, 0.55]] as const) {
    lights.push(glowing(cutout([[ox + dx - 0.26, 3.36], [ox + dx + 0.26, 3.36], [ox + dx + 0.2, 3.36 + high * 0.5], [ox + dx + 0.04, 3.36 + high], [ox + dx - 0.2, 3.36 + high * 0.45]], oz + 3.66, 0), dim([4.6, 1.9, 0.28], power)));
  }
  solid.push(chunk(ox - 0.5, ox + 0.5, 7.2, ceiling, oz - 0.8, oz + 0.2, 0x9a5a3a));
  // 前面的工作台：擀開的麵皮、烤好的披薩；旁邊一疊紙盒。
  counter(room, [-77, -68], [-4.6, -2.8], 3.3, 0x6a3a2c, 0xcfc8b8);
  for (const [index, x] of (low ? [-73] : [-76, -74, -72, -69.6]).entries()) {
    solid.push(turned([[0.78, 0], [0.82, 0.05], [0.72, 0.08], [0.01, 0.06]], x, 3.32, -3.5, index === 0 ? 0xe4d6b4 : 0xc8843c, sides), ...(index === 0 ? [] : [turned([[0.68, 0.07], [0.01, 0.075]], x, 3.32, -3.5, 0xb8402a, sides)]));
  }
  solid.push(...(low ? [0] : [0, 1, 2, 3, 4, 5]).map((step) => chunk(-83.6, -81.6, 3.4 + step * 0.17, 3.55 + step * 0.17, -3.6, -1.7, step % 2 === 0 ? 0xcab48c : 0xbfa67a)));
  counter(room, [-85.6, -79.6], [-3.8, -1.4], 3.4, 0x6a3a2c, 0xb08a5c);
  stacked(room, [-85, -79.4], 6, 1.1, back + 0.7, 0.62, [0xa83a2c, 0x4a6a3a, 0xd8b86a]);
  solid.push(slab(-85.2, -79.2, 5.9, 6, back, back + 0.9, 0x5a4030));
  for (const [x, z] of low ? [[-63, -6]] as const : [[-62.6, -5], [-62.8, -10.2]] as const) {
    clothTable(room, x, z, 0xa8402f, 0x4a3226);
  }
  // 東牆的黑板菜單。
  const board = sheet(-3, 3, 4.6, 8.6, 0.05, 0x26302b);
  const chalk = polygons(spread(5, 7.8, low ? 3 : 6).flatMap((y) => [quad(-2.5, -1 + rng(), y, y + 0.1, 0.07), quad(1.6, 2.4, y, y + 0.1, 0.07)]), 0xd8d0b8);
  solid.push(...[board, chalk].map((piece) => piece.rotateY(-Math.PI / 2).translate(X1 - 0.75, 0, -8)));
  const lamps = [-82.4, -75.4, -69.4, -63];
  pendantRow(room, lamps, 7.4, -4.4, 0.6, ceiling, RED, [3.3, 2, 0.8]);
  picture(room, -77.5, 6.7, back + 0.02, [2.5, 3], 0x3a2a20, [0xb5452f, 0xd9a94e, 0x4f6f45]);
  furnish(parts, room, [
    ...lamps.map((x) => ({ at: [x, 7, -4.4] as const, light: [1.9, 1.16, 0.54] as const, reach: 4.6 })),
    { at: [ox, 4.6, oz + 4.6], light: [2.6, 1.05, 0.28], reach: 3.6 },
    { at: [-80, 7, back + 3], light: [1.2, 0.78, 0.36], reach: 5 },
  ]);
}

/** 外帶的窗口：上推的窗、往外伸的木檯面、兩旁的小黑板。 */
function hatch(shop: Shop): void {
  const { parts, low } = shop;
  const [a, b] = HATCH;
  parts.trim.push(...[a, b - 0.2].map((x) => post(x, x + 0.2, 3.4, 8.2, -0.5, 0.06, GREEN)), rail(a, b, 8, 8.2, -0.5, 0.06, GREEN), rail(a, b, 5.9, 6.06, -0.42, -0.3, GREEN), post((a + b) / 2 - 0.07, (a + b) / 2 + 0.07, 5.9, 8, -0.42, -0.3, GREEN));
  parts.glass.push(panel(a, b, 6, 8, -0.36, 0xffffff));
  parts.wood.push(only(block(a - 0.3, b + 0.3, 3.2, 3.4, -0.5, 1.1, 0xa87a4c), 'front', 'left', 'right', 'up', 'down'));
  for (const x of low ? [] : [a + 0.5, b - 0.5]) {
    parts.trim.push(only(block(x - 0.08, x + 0.08, 2.5, 3.2, 0, 0.8, GREEN), 'front', 'left', 'right', 'down'));
  }
}

function upstairs(shop: Shop): void {
  const { parts, low, rng, options } = shop;
  const [y0, spring, crown, half] = [14.8, 19, 19.7, 1.9];
  const xs = [-82.8, -73, -63.2];
  parts.brick.push(facade(shop, [X0, X1, 13.4, 22.6], BRICK, xs.map((x): Opening => [x - half, x + half, y0, crown]), 0.42));
  const lives: readonly Home[] = ['lamp', 'dark', 'lamp'];
  for (const [index, x] of xs.entries()) {
    const span: Spot = [x - half, x + half];
    flat(shop, { hole: [...span, y0, crown], life: lives[index] ?? 'dark', frame: 0xd0c6ae, columns: 2, tint: [1, 0.92, 0.8], ...(index === 0 ? { curtain: 0xb05a40 } : {}) });
    if (!low) {
      parts.brick.push(archHead(span, spring, crown, 0, 0.42, BRICK, 10));
      parts.trim.push(archCasing([span[0] + 0.12, span[1] - 0.12], [spring - 0.02, crown - 0.04], 0.2, -0.3, 0xd0c6ae, 10));
    }
    parts.brick.push(ring(shop, span, [spring, crown], 0.62, 0.1, [shade(BRICK, 1.2), DARK], [15, 5]));
    parts.stone.push(sill(shop, span, y0, STONE));
    // 百葉板：外框、一片一片斜的葉子、鐵的風鉤。
    for (const [from, to] of [[span[0] - 1.5, span[0] - 0.12], [span[1] + 0.12, span[1] + 1.5]] as const) {
      parts.trim.push(slab(from, to, y0, spring, 0.02, 0.12, GREEN), polygons(spread(y0 + 0.24, spring - 0.24, low ? 6 : 19).slice(0, -1).flatMap((y) => [quad(from + 0.18, to - 0.18, y, y + 0.1, 0.135)]), shade(GREEN, 1.55)));
      parts.metal.push(...(low ? [] : [slab(from + 0.6, from + 0.78, y0 - 0.12, y0 + 0.1, 0.1, 0.2, 0x1e1d1c)]));
    }
    // 窗下的花箱。
    parts.trim.push(only(block(x - 1.7, x + 1.7, y0, y0 + 0.62, 0.26, 0.98, 0x2a2826), 'front', 'left', 'right', 'back', 'down'));
    parts.matte.push(only(block(x - 1.66, x + 1.66, y0 + 0.5, y0 + 0.56, 0.3, 0.94, 0x3a2a20), 'up'));
    for (const dx of low ? [0] : [-1.1, 0, 1.1]) {
      flowerBush(parts, { at: [x + dx, y0 + 0.72, 0.64], radii: [low ? 1.6 : 0.66, 0.42, 0.42], leaf: 0x5a7a40, petals: [0xc23a30, 0xd4574a], heads: 9, size: 0.17, cards: 42 }, options.detail, rng);
    }
  }
  // 女兒牆：斜砌的一排磚、一格一格凹進去的方塊、中間略高的一段。
  parts.brick.push(dentils(shop, [X0 + 0.3, X1 - 0.3], 0.62, [21, 21.5], 0.26, 0.34, DARK), cornice([X0, X1], [[0, 21.48], [0.3, 21.5], [0.3, 21.82], [0.46, 21.82], [0.46, 22.1], [0, 22.16]], [BRICK, shade(BRICK, 1.12), DARK, shade(BRICK, 1.12), DARK]));
  parts.brick.push(only(block(X0, X1, 22.6, 24.2, -0.9, 0, BRICK), 'front', 'left', 'right', 'back'), only(block(-78, -68, 24.2, 25.2, -0.9, 0, BRICK), 'front', 'left', 'right', 'back'));
  for (const x of spread(X0 + 1, X1 - 1, 7).slice(0, -1)) {
    parts.brick.push(slab(x + 0.4, x + 3.6, 22.6, 23.9, 0, 0.1, shade(BRICK, 0.86)));
  }
  parts.stone.push(...[[X0, -78, 24.2], [-68, X1, 24.2], [-78.14, -67.86, 25.2]].map(([a = 0, b = 0, y = 0]) => only(block(a, b, y, y + 0.28, -1.05, 0.18, STONE), 'front', 'back', 'left', 'right', 'up', 'down')));
}

function build(shop: Shop): void {
  const { parts, low, options } = shop;
  parts.brick.push(facade({ ...shop, low: false }, [X0, X1, 0, 13.4], BRICK, [[...HATCH, 3.4, 8.2], [...MAIN, 0, HEAD], [...DOOR, 0, HEAD]], 0.55));
  for (const [a, b] of [[X0, MAIN[0]], [MAIN[1], DOOR[0]], [DOOR[1], X1]] as const) {
    parts.stone.push(...footing(shop, [a, b, 1.5], a === X0 ? 0 : -0.5, 0.08, 0x7d7468));
  }
  display(shop, [MAIN[0], -0.1], [MAIN[1], -0.1], { panes: 3, sill: 1.9, glass: 8, paint: GREEN, tile: { size: 0.36, color: (column, row) => shade((column + row) % 2 === 0 ? RED : 0xd8ccb2, 0.94 + 0.04 * ((column * 5 + row) % 3)) } });
  transom(shop, MAIN, [8, HEAD], -0.3, GREEN, 6, false);
  panelDoor(parts, [DOOR[0] + 0.2, DOOR[1] - 0.2], 7.7, -0.5, GREEN, DOOR[0] + 0.6);
  parts.trim.push(...[DOOR[0], DOOR[1] - 0.2].map((x) => post(x, x + 0.2, 0, HEAD, -0.62, -0.36, GREEN)), rail(...DOOR, 7.7, 7.94, -0.62, -0.36, GREEN));
  parts.glass.push(panel(...DOOR, 7.94, HEAD, -0.5, 0xffffff));
  parts.stone.push(only(block(...DOOR, 0, 0.1, -0.5, 0, 0x9a958a), 'up', 'front'));
  hatch(shop);
  interior(shop);
  awning(shop, { x0: -78.2, x1: -60.4, wall: [11.25, 0.06], edge: [9.9, 3.6], valance: 0.55, stripe: 0.92, colors: [RED, CREAM], scalloped: true });
  awning(shop, { x0: HATCH[0] - 0.4, x1: HATCH[1] + 0.4, wall: [10.1, 0.06], edge: [9, 2.6], valance: 0.5, stripe: 0.9, colors: [CREAM, RED], scalloped: true });
  fascia(shop, { text: 'PIZZA', box: [-77.4, -61.2, 11.35, 13.25], board: 0x9c3226, ink: 0xf4e8cc, height: 1.24, tracking: 0.78, lamps: [-74.8, -69.3, -63.8] });
  globe(shop, -82.5, 10.95, 0.62, 0.3, 11.4);
  parts.metal.push(only(block(-82.58, -82.42, 11.36, 11.46, 0, 0.7, 0x2a2826), 'left', 'right', 'up', 'down', 'front'));
  // 一片披薩。
  blade(shop, -58.9, 11.6, 2, [[0, -1.3], [0.98, 0.72], ...oval(0, 0.72, 0.98, 0.34, 20, 160, low ? 3 : 8), [-0.98, 0.72]], [0xd8a24a, 0x9a5a2a], () => [
    cutout([[0, -1], [0.76, 0.62], [-0.76, 0.62]], 0.025, 0xe0b85c),
    ...([[-0.32, 0.34], [0.34, 0.28], [0.02, -0.28]] as const).map(([dx, dy]) => round(dx, dy, 0.045, 0.2, RED, 12)),
  ]);
  upstairs(shop);
  const party: BufferGeometry[] = [];
  roof(shop, party, { x0: X0, x1: X1, back: mass.back, front: -0.9, base: 0, top: 24.2, deck: 22.3, color: COMMON_BRICK, cap: { height: 0.3, out: 0.06, color: 0x9a9184 }, sides: ['left', 'right', 'back'], tone: 0x908a82, units: [[-80, -32, 7]], vents: [[-64, -26, 0.45]] });
  party.push(only(block(X0, X1, 0, 22.6, -1, 0, COMMON_BRICK), 'left', 'right'));
  parts.brick.push(...party);
  // 磚窯的煙囪：不鏽鋼管，頂上一個擋雨的錐帽。
  parts.steel.push(turned([[0.62, 0], [0.62, 0.1], [0.5, 0.12], [0.5, 4.8]], -71.6, 22.4, -10.6, 0xa7a59d, low ? 7 : 16), turned([[0.02, 5], [0.86, 5.02], [0.86, 5.1], [0.02, 5.7]], -71.6, 22.4, -10.6, 0x9a978f, low ? 7 : 16));
  downspout(parts, X0 + 0.5, 0, 21.8, 0x4a3a32, options.detail);
}

export const pizza: House = {
  build,
  blocks: [mass],
  solids: [mass],
  lights: [
    { at: [-82.5, 5.7, 0.05], facing: 180, size: [5, 4.6], color: 0xffb468, strength: 1 },
    { at: [-72.2, 5.4, 0.45], facing: 180, size: [10.2, 6.6], color: 0xffac5c, strength: 1.5 },
    { at: [-63.2, 5, 0.3], facing: 180, size: [3.8, 8.2], color: 0xffb468, strength: 0.64 },
    { at: [-69.3, 13.25 + LAMP_UP - 0.1, LAMP_OUT], facing: 'down', size: [11.8, 0.8], color: 0xffc27c, strength: 0.7 },
    { at: [-69.3, 13.25 + LAMP_UP - 0.1, LAMP_OUT - 0.2], facing: 0, size: [11.8, 0.8], color: 0xffc27c, strength: 0.7 },
    { at: [-82.5, 10.95, 0.62], facing: 'all', size: [0.7, 0.7], color: 0xffc27c, strength: 0.6 },
  ],
};
