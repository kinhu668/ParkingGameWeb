// 4-5 餐廳街南排：琴行（MUSIC），最西邊的一棟。淺黃的磚、樓上五扇圓拱窗連成一排，櫥窗裡擺著平台鋼琴與直立鋼琴。
// 單位是英尺；朝 +Z 做（擺上街的時候整排轉 180 度，本地的 +x 是西邊）。
import { Vector3, type BufferGeometry } from 'three';
import { turned } from './alleyKit';
import { dim } from './cinemaKit';
import { blade, COMMON_BRICK, cornice, dentils, display, entry, fascia, flat, LAMP_OUT, LAMP_UP, massOf, sill, stairDoor, transom, type Home, type House } from './diningKit';
import { chunk, pendantRow, picture, shelving, stacked } from './diningRoomKit';
import { glowing } from './interiorKit';
import { archHead } from './mainSouthKit';
import { cutout, facet, hollowed, oval, type Shop } from './nightNorthKit';
import { chamber, emptyRoom, furnish, quad, slab, spread, type Room } from './nightSouthKit';
import { polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { facade, footing, ring, roof } from './publicStreetKit';
import type { Opening } from './storefrontKit';

const [X0, X1, TOP] = [110, 150, 26];
const BRICK = 0xb79a70;
const DARK = 0x9a7c56;
const PAINT = 0x3a2f28;
const GOLD = 0xf0d9a0;
const STONE = 0xc8bb9c;
const LEFT: Spot = [111.6, 122.4];
const MOUTH: Spot = [123.6, 130.2];
const RIGHT: Spot = [131.4, 142.2];
const STAIR: Spot = [145, 148.4];
const HEAD = 8.8;
const mass = massOf(X0, X1, TOP);

/** 鍵盤：一條白鍵、上面兩三個一組的黑鍵；從琴的正面看。 */
function keys({ lights, power, low }: Room, x0: number, x1: number, y: number, z: number): void {
  const at = (x: number, deep: number, up: number): Vector3 => new Vector3(x, y + up, z - deep);
  const face = (a: number, b: number, from: number, to: number, up: number): Vector3[] => [at(a, from, up), at(b, from, up), at(b, to, up), at(a, to, up)];
  lights.push(glowing(polygons([face(x0, x1, 0, 0.5, 0)], 0), dim([0.95, 0.8, 0.56], power)));
  const pitch = (x1 - x0) / 28;
  lights.push(glowing(polygons(spread(x0, x1, 28).slice(1, -1).filter((_, index) => !low && [0, 1, 3, 4, 5].includes(index % 7)).map((x) => face(x - pitch * 0.3, x + pitch * 0.3, 0.17, 0.5, 0.03)).concat([face(x0, x1, 0.5, 0.52, 0.03)]), 0), dim([0.05, 0.04, 0.035], power)));
}

/** 平台鋼琴：彎的琴身、撐開的琴蓋、三支腳、鍵盤朝 +Z、一張琴凳。 */
function grand(room: Room, x: number, z: number, lacquer: number): void {
  const { solid, sides } = room;
  const outline: readonly Spot[] = [[-2.4, 0], [2.4, 0], [2.4, -2.2], [1.7, -3.7], [0.7, -5.2], [-0.6, -6], [-1.8, -5.8], [-2.4, -4.8]];
  const at = ([dx, dz]: Spot, y: number): Vector3 => new Vector3(x + dx, y, z + dz);
  const inside = new Vector3(x, 2.6, z - 2.4);
  solid.push(polygons([...outline.map((from, index) => {
    const to = outline[(index + 1) % outline.length] ?? from;
    return [at(from, 2.1), at(to, 2.1), at(to, 3.05), at(from, 3.05)];
  }), outline.map((spot) => at(spot, 3.05))], lacquer, inside));
  // 琴蓋鉸在左邊，撐起來露出金色的鐵架與琴弦。
  const lift = (spot: Spot): Vector3 => new Vector3(x + spot[0] * 0.8 - 0.48, 3.1 + (spot[0] + 2.4) * 0.72, z + spot[1]);
  solid.push(polygons([outline.slice(1).map(lift)], shade(lacquer, 1.4), new Vector3(x + 9, -6, z)), polygons([outline.slice(1).map(lift)], shade(lacquer, 2), new Vector3(x - 9, 40, z)), polygons([outline.slice(2).map(([dx, dz]) => at([dx * 0.86, dz * 0.94 - 0.2], 3.07))], 0xb08a42, new Vector3(x, -9, z)));
  solid.push(slab(x - 2.4, x + 2.4, 2, 2.35, z, z + 0.85, lacquer), ...[-2.3, 2.1].map((dx) => chunk(x + dx, x + dx + 0.2, 2.35, 2.9, z, z + 0.85, lacquer)));
  keys(room, x - 2.05, x + 2.05, 2.42, z + 0.75);
  for (const [dx, dz] of [[-2, 0.2], [2, 0.2], [-1, -5.1]] as const) {
    solid.push(turned([[0.1, 0], [0.16, 0.2], [0.13, 1.4], [0.24, 2.1]], x + dx, 0, z + dz, lacquer, sides));
  }
  solid.push(chunk(x - 1.2, x + 1.2, 1.45, 1.7, z + 1.5, z + 2.5, 0x4a2420), ...[-1.05, 0.93].flatMap((dx) => [1.56, 2.3].map((dz) => chunk(x + dx, x + dx + 0.12, 0, 1.45, z + dz, z + dz + 0.12, lacquer))));
}

/** 直立鋼琴：靠牆，鍵盤朝 +Z，譜架上一本打開的譜。 */
function upright(room: Room, x: number, z: number, wood: number): void {
  const { solid } = room;
  solid.push(chunk(x - 2.4, x + 2.4, 0, 4.1, z, z + 1.1, wood), slab(x - 2.4, x + 2.4, 2, 2.3, z + 1.1, z + 2, shade(wood, 1.1)), slab(x - 2.5, x + 2.5, 4.1, 4.22, z - 0.05, z + 1.2, shade(wood, 1.2)), slab(x - 2, x + 2, 0.5, 1.8, z + 1.1, z + 1.14, shade(wood, 1.25)), slab(x - 2, x + 2, 2.9, 3.9, z + 1.1, z + 1.14, shade(wood, 1.25)), slab(x - 0.8, x + 0.8, 2.95, 3.8, z + 1.16, z + 1.2, 0xe4dcc6));
  keys(room, x - 2.05, x + 2.05, 2.34, z + 1.9);
  solid.push(...[-2.35, 2.15].map((dx) => chunk(x + dx, x + dx + 0.2, 0, 2, z + 1.7, z + 1.9, shade(wood, 0.9))));
}

function interior({ parts, options }: Shop): void {
  const room = emptyRoom(options, 0x3051);
  const { low } = room;
  const [back, ceiling] = [-15, 11.2];
  chamber(room, [X0 + 0.6, 143.2, 0, ceiling], [back, -0.75], 0x7a4f34, 0xa08a68, 0xcabd9e);
  grand(room, 117.4, -3.9, 0x1d1815);
  upright(room, 134.6, -5.6, 0x5c3420);
  upright(room, 139.9, -5.2, 0x2a211c);
  upright(room, 119, back, 0x6a4024);
  // 後牆的樂譜架與幾幅老海報。
  shelving(room, [125, 142], [1.2, 2.9, 4.6, 6.3], 8, [back, back + 1], 0x5f4229);
  for (const y of low ? [2.9] : [1.2, 2.9, 4.6, 6.3]) {
    stacked(room, [125.2, 141.8], y, 1.5, back + 0.8, 0.42, [0xe0d6bc, 0xc8b48a, 0x8a3a30, 0x3f5a6a, 0xd8cdb0]);
  }
  picture(room, 114, 6.6, back + 0.05, [2.4, 3.4], 0x3a2a1c, [0x8a3a2c, 0xd8b46a, 0x2f3f4a]);
  picture(room, 122.6, 6.6, back + 0.05, [2.2, 3], 0x3a2a1c, [0x3a5a5a, 0xd8c8a0, 0x8a4a2a]);
  const lamps = [114.6, 120, 126.9, 134.4, 139.8];
  pendantRow(room, lamps, 8.2, -5.6, 0.5, ceiling, 0xa8844a, [3.4, 2, 0.8]);
  furnish(parts, room, [
    ...lamps.map((x) => ({ at: [x, 7.9, -5] as const, light: [1.75, 1.08, 0.48] as const, reach: 5 })),
    { at: [133, 7, back + 2.4], light: [1.1, 0.68, 0.3], reach: 6 },
  ]);
}

function upstairs(shop: Shop): void {
  const { parts, low } = shop;
  const [y0, spring, crown, half] = [15.8, 19.7, 21.35, 1.65];
  const xs = spread(115.4, 144.6, 4);
  parts.brick.push(facade(shop, [X0, X1, 14.2, 23], BRICK, xs.map((x): Opening => [x - half, x + half, y0, crown]), 0.42));
  const lives: readonly Home[] = ['dark', 'lamp', 'lamp', 'dark', 'blind'];
  for (const [index, x] of xs.entries()) {
    const span: Spot = [x - half, x + half];
    flat(shop, { hole: [...span, y0, crown], life: lives[index] ?? 'dark', frame: PAINT, columns: 2, tint: [1, 0.94, 0.82], ...(index % 2 === 0 ? { curtain: 0xc0b49a } : {}) });
    if (!low) {
      parts.brick.push(archHead(span, spring, crown, 0, 0.42, BRICK, 11));
    }
    parts.brick.push(ring(shop, span, [spring, crown - 0.04], 0.6, 0.1, [DARK, shade(DARK, 1.1), shade(DARK, 0.92)], [13, 5]));
    parts.stone.push(sill(shop, span, y0, STONE), slab(x - 0.24, x + 0.24, crown - 0.12, crown + 0.82, 0.02, 0.22, STONE));
  }
  // 拱腳之間一道連起來的石線，讓五扇窗成一排。
  for (const [index, x] of [X0 - half, ...xs].entries()) {
    const to = (xs[index] ?? X1 + half) - half;
    parts.stone.push(slab(Math.max(X0, x + half), Math.min(X1, to), spring - 0.3, spring, 0, 0.16, STONE));
  }
  parts.brick.push(
    dentils(shop, [X0 + 0.4, X1 - 0.4], 1.24, [22.3, 23], 0.26, 0.62, DARK),
    cornice([X0, X1], [[0, 22.98], [0.28, 23], [0.28, 23.4], [0.46, 23.4], [0.46, 23.75], [0.64, 23.75], [0.64, 24.1], [0.2, 24.2], [0, 24.2]], [DARK, BRICK, DARK, shade(BRICK, 1.05), DARK, shade(BRICK, 1.08), DARK, DARK]),
    facade(shop, [X0, X1, 24.1, 25.6], BRICK, [], 0),
  );
  for (const x of [X0 + 1.1, 130, X1 - 1.1]) {
    parts.brick.push(slab(x - 1.1, x + 1.1, 24.1, 25.7, 0, 0.24, shade(BRICK, 1.06)));
  }
}

function build(shop: Shop): void {
  const { parts, low } = shop;
  parts.brick.push(facade({ ...shop, low: false }, [X0, X1, 0, 14.2], BRICK, [[...LEFT, 0, 11], [...MOUTH, 0, 11], [...RIGHT, 0, 11], [...STAIR, 0, 9.4]], 0.55));
  for (const [a, b] of [[X0, LEFT[0]], [LEFT[1], MOUTH[0]], [MOUTH[1], RIGHT[0]], [RIGHT[1], STAIR[0]], [STAIR[1], X1]] as const) {
    parts.stone.push(...footing(shop, [a, b, 1.8], -0.5, 0.08, 0x9a9080));
  }
  for (const span of [LEFT, RIGHT]) {
    display(shop, [span[0], -0.1], [span[1], -0.1], { panes: 2, sill: 1.6, glass: HEAD, paint: PAINT });
    transom(shop, span, [HEAD, 11], -0.3, PAINT, 5, true);
  }
  entry(shop, { mouth: MOUTH, door: [125.2, 128.6], deep: 3, head: HEAD, sill: 1.6, paint: PAINT, floor: [0xc8b48e, 0x6a3a2c] });
  transom(shop, MOUTH, [HEAD, 11], -0.3, PAINT, 3, true);
  stairDoor(shop, STAIR, 0.6, 9.4, 0x4a3a2c, 1093);
  interior(shop);
  parts.stone.push(cornice([X0, X1], [[0, 14.1], [0.16, 14.14], [0.3, 14.4], [0.3, 14.56], [0, 14.64]], STONE));
  fascia(shop, { text: 'MUSIC', box: [119, 134.8, 11.5, 13.5], board: PAINT, ink: GOLD, height: 1.26, tracking: 0.7, lamps: [121.8, 126.9, 132] });
  // 兩顆連在一起的八分音符。
  blade(shop, 143.6, 10.7, 1.9, spread(0, Math.PI * 2, low ? 10 : 24).slice(0, -1).map((angle): Spot => [1.12 * Math.cos(angle), 1.12 * Math.sin(angle)]), [PAINT, GOLD], () => [
    ...[-0.46, 0.4].map((x, index) => cutout(oval(x, -0.5 + index * 0.1, 0.23, 0.17, 0, 360, low ? 7 : 12).slice(0, -1), 0.03, GOLD)),
    polygons([quad(-0.32, -0.24, -0.48, 0.56, 0.04), quad(0.54, 0.62, -0.38, 0.66, 0.04), [new Vector3(-0.32, 0.4, 0.05), new Vector3(0.62, 0.5, 0.05), new Vector3(0.62, 0.72, 0.05), new Vector3(-0.32, 0.62, 0.05)]], GOLD),
  ]);
  upstairs(shop);
  // 西側的街角：普通的磚、三扇窗。
  facet(shop, [X1, 0], [X1, -46], (face, width) => {
    face.parts.stone.push(...footing(face, [-width / 2, width / 2, 1.8], 0, 0.08, 0x9a9080));
    for (const [index, x] of [-13, 1, 14].entries()) {
      flat({ ...face, low: true }, { hole: [x - 1.6, x + 1.6, 15.8, 20.6], life: index === 0 ? 'lamp' : 'dark', frame: PAINT });
      face.parts.stone.push(slab(x - 2, x + 2, 15.46, 15.8, 0, 0.24, STONE), slab(x - 2, x + 2, 20.6, 21.2, 0, 0.12, STONE));
    }
  });
  const party: BufferGeometry[] = [];
  roof(shop, party, { x0: X0, x1: X1, back: mass.back, front: 0, base: 0, top: 25.6, deck: 23.4, color: COMMON_BRICK, cap: { height: 0.36, out: 0.14, color: 0xa89c84 }, sides: ['left', 'right', 'back'], tone: 0xa29b8d, units: [[126, -32, 7], [140, -46, 6]], vents: [[116, -20, 0.5]] });
  parts.brick.push(...party);
}

export const music: House = {
  build,
  blocks: [mass],
  solids: hollowed(mass, { x0: MOUTH[0], x1: MOUTH[1], top: HEAD, deep: 2.9 }),
  lights: [
    ...[LEFT, RIGHT].map(([a, b]) => ({ at: [(a + b) / 2, 5.3, 0.45] as const, facing: 180, size: [10, 6.8] as const, color: 0xffb466, strength: 1.3 })),
    { at: [126.9, 7.4, -1.5], facing: 'down', size: [1.6, 1.6], color: 0xffbe78, strength: 0.7 },
    { at: [126.9, 13.5 + LAMP_UP - 0.1, LAMP_OUT], facing: 'down', size: [11, 0.8], color: 0xffc27c, strength: 0.6 },
    { at: [126.9, 13.5 + LAMP_UP - 0.1, LAMP_OUT - 0.2], facing: 0, size: [11, 0.8], color: 0xffc27c, strength: 0.6 },
  ],
};
