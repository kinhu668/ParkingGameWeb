// 4-5 餐廳街南排：塔可店（TACOS），出口旁邊那一家。淺黃的磚、中間拱起來的女兒牆；左半邊是往上捲的外帶窗口與高腳凳，右半邊是門與一扇窗。
// 單位是英尺；朝 +Z 做（擺上街的時候整排轉 180 度，本地的 +x 是西邊）。
import { Vector3, type BufferGeometry } from 'three';
import { signText } from '../level/environmentSigns';
import { turned } from './alleyKit';
import { bulbs, dim } from './cinemaKit';
import { awning, blade, COMMON_BRICK, cornice, flat, massOf, sill, stairDoor, tiled, type Home, type House } from './diningKit';
import { chunk, counter, hanging, RISTRA, stacked, stool } from './diningRoomKit';
import { glowing } from './interiorKit';
import { cutout, oval, type Shop } from './nightNorthKit';
import { chamber, emptyRoom, furnish, panelDoor, pendant, post, quad, rail, round, sash, slab, spread } from './nightSouthKit';
import { block, only, polygons, shade } from './partShapes';
import { shapedParapet, type Spot } from './plazaStores';
import { facade, roof } from './publicStreetKit';
import { lettering } from './signLetters';
import { panel, type Opening } from './storefrontKit';

const [X0, X1, TOP] = [-78, -52, 25];
const BRICK = 0xc2a57c;
const CHILI = 0xb84a28;
const TRIM = 0x3a2f28;
const TEAL = 0x3f8f8a;
/** 外帶窗口、門、門旁邊的窗；最左邊是上樓的門。 */
const HATCH: Opening = [-72.9, -64.2, 3.45, 8.7];
const DOOR: Spot = [-62.6, -59];
const WINDOW: Opening = [-58, -53.2, 2.3, 8.7];
const STAIR: Spot = [-77.1, -73.9];
const SIGN = [-71.6, -56.4, 11.35, 13.95] as const;
const UPPER = [-72.2, -65, -57.8] as const;
const mass = massOf(X0, X1, TOP);
/** 節慶的剪紙旗：五種顏色輪著來。 */
const PAPERS = [0xc9327a, 0x2f8f9a, 0xe0a62c, 0x7a4a9a, 0x5a9a48] as const;

/** 一片塔拉韋拉花磚的顏色：一格花、一格素，花磚再四塊拼一朵。 */
const talavera = (column: number, row: number): number =>
  ([[0x2f5f9a, 0xe0c26a, 0xe2dac6, 0xb84a28], [0xe2dac6, 0x2f5f9a, 0x4f8f62, 0xe2dac6], [0xe0c26a, 0xe2dac6, 0x2f5f9a, 0xe0c26a]][row % 3]?.[(column + Math.floor(row / 3)) % 4] ?? 0xe2dac6);

/** 一串剪紙旗，掛在兩點之間微微下垂；朝 +Z。 */
function papers([x0, y0]: Spot, [x1, y1]: Spot, z: number, size: number, low: boolean): BufferGeometry {
  const count = Math.max(3, Math.round((x1 - x0) / (size * (low ? 2.4 : 1.24))));
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  for (const [index, x] of spread(x0, x1, count).slice(0, -1).entries()) {
    const t = (index + 0.5) / count;
    const [middle, top] = [x + (x1 - x0) / count / 2, y0 + (y1 - y0) * t - 1.6 * t * (1 - t)];
    const [half, color] = [(size / 2) * (low ? 1.8 : 1), PAPERS[index % PAPERS.length] ?? 0xc9327a];
    // 下緣剪成三個尖角，中間鏤空一個菱形。
    faces.push([new Vector3(middle - half, top, z), new Vector3(middle - half, top - size * 0.72, z), new Vector3(middle - half * 0.5, top - size * 0.86, z), new Vector3(middle, top - size * 0.74, z), new Vector3(middle + half * 0.5, top - size * 0.86, z), new Vector3(middle + half, top - size * 0.72, z), new Vector3(middle + half, top, z)]);
    colors.push(color);
    if (!low) {
      faces.push([new Vector3(middle - half * 0.4, top - size * 0.4, z + 0.012), new Vector3(middle, top - size * 0.6, z + 0.012), new Vector3(middle + half * 0.4, top - size * 0.4, z + 0.012), new Vector3(middle, top - size * 0.2, z + 0.012)]);
      colors.push(shade(color, 0.45));
    }
  }
  return polygons(faces, colors);
}

/** 店裡：明亮的外帶廚房，後牆是菜單板、鐵板與排煙罩；右邊一張小桌。 */
function interior({ parts, options }: Shop): void {
  const room = emptyRoom(options, 0x7ac0);
  const { solid, lights, low, power, rng, sides } = room;
  const [back, z] = [-11, -10.4];
  chamber(room, [-73.6, X1 + 0.6, 0, 11], [back, -0.7], 0x8a7a68, 0x5f9f94, 0xd8d0bc);
  solid.push(tiled([-73.6, X1 + 0.6], [0, 4.6], back + 0.06, low ? 1.4 : 0.7, 0xb0a48c, (column, row) => (row === 5 ? 0x2f8f9a : (column + row) % 7 === 0 ? 0xd9b25a : 0xe0d8c4)));
  // 菜單板：黑底、三欄字、上面一排彩色的標題與兩張圖。
  const [m0, m1] = [-72.6, -64.6];
  lights.push(glowing(panel(m0, m1, 6.7, 9.9, z + 0.2, 0), dim([0.09, 0.07, 0.055], power)));
  for (const [column, x] of spread(m0 + 0.3, m1 - 0.1, 3).slice(0, -1).entries()) {
    lights.push(glowing(panel(x, x + 1.7, 9.3, 9.6, z + 0.22, 0), dim(([[2.2, 0.8, 0.3], [0.5, 1.5, 1.3], [2.1, 1.4, 0.35]] as const)[column] ?? [2, 1, 0.4], power)));
    const lines = low ? 3 : 8;
    lights.push(glowing(polygons(spread(6.95, 9.1, lines).slice(0, -1).flatMap((y) => [quad(x, x + 1.1 + 0.5 * rng(), y, y + 0.09, z + 0.22), quad(x + 1.95, x + 2.2, y, y + 0.09, z + 0.22)]), 0), dim([1.5, 1.3, 0.95], power)));
  }
  // 鐵板爐與排煙罩、罩子裡的燈。
  solid.push(chunk(-63.4, -57.2, 0, 3.1, z - 0.4, z + 1.8, 0xa8a59c), chunk(-63.2, -57.4, 3.1, 3.25, z - 0.3, z + 1.6, 0x35312c), polygons([[new Vector3(-63.8, 6.6, z + 2), new Vector3(-56.8, 6.6, z + 2), new Vector3(-57.6, 8.6, z), new Vector3(-63, 8.6, z)]], 0xc4c0b6), slab(-63.8, -56.8, 6.35, 6.65, z - 0.4, z + 2.05, 0xd8d4ca));
  lights.push(glowing(polygons([quad(-63, -57.6, 6.3, 6.42, z + 1.8)], 0), dim([2.6, 2, 1.2], power)));
  for (const x of low ? [-60.4] : [-62.6, -61.8, -61, -59.6, -58.8, -58]) {
    solid.push(round(0, 0, 0, 0.3, [0xd8b878, 0x8a4a28, 0xd0ac68][Math.abs(Math.round(x * 5)) % 3] ?? 0xd8b878, sides).rotateX(-Math.PI / 2).translate(x, 3.28, z + 0.9 + 0.4 * rng()));
  }
  // 窗口裡面的檯子：一盒一盒的配料、醬瓶、疊著的紙盤、保溫燈。
  counter(room, [-73.2, -64], [-3.4, -1], 3.4, 0x5a4a3c, 0xc9c4b8);
  stacked(room, [-72.4, -65], 3.42, 0.62, -1.9, 0.72, [0x5a9a48, 0xb8402a, 0xe8e0c8, 0xd9a83a, 0x7a3a2a, 0xc8d8a0]);
  for (const x of low ? [] : [-72.6, -72.3, -72, -65.1, -64.8]) {
    solid.push(turned([[0.11, 0], [0.11, 0.5], [0.04, 0.62], [0.04, 0.72]], x, 3.42, -1.35, [0xb8301e, 0x4f8a3a, 0xc8761e][Math.abs(Math.round(x * 10)) % 3] ?? 0xb8301e, 6));
  }
  const lamps = [-71, -68.5, -66];
  for (const x of lamps) {
    pendant(room, x, 7, -2.6, 0.36, 11, 0xb8622a, [4, 2.3, 0.9]);
  }
  hanging(room, spread(-62.6, -58, low ? 2 : 6), 10.4, z + 1.2, RISTRA, [0xa8301e, 0x8a2a1a, 0x96341c]);
  solid.push(papers([-73.2, 10.6], [-53, 10.5], -4.6, 0.8, low));
  counter(room, [-57.4, -53.6], [-2.6, -1.1], 3.4, 0x6a4a34, 0x9a6a42);
  stool(room, -56.4, -3.4, CHILI);
  furnish(parts, room, [
    ...lamps.map((x) => ({ at: [x, 6.7, -2.6] as const, light: [2.1, 1.3, 0.6] as const, reach: 3.6 })),
    { at: [-60.3, 6, z + 2], light: [2.2, 1.6, 0.9], reach: 4.6 },
    { at: [-68.5, 9.8, -7], light: [1.6, 1.15, 0.64], reach: 6 },
    { at: [-56, 9.6, -5], light: [1.5, 1, 0.5], reach: 5 },
  ]);
}

/** 外帶窗口：捲起來的鐵捲門、伸出來的木檯面、花磚的窗下牆、四張高腳凳。 */
function hatch(shop: Shop): void {
  const { parts, low, options } = shop;
  const [a, b, y0, y1] = HATCH;
  // 捲門的箱子與兩旁的軌道，露出最下面兩片。
  parts.metal.push(rail(a - 0.2, b + 0.2, y1, y1 + 1, 0, 0.5, 0x8d8b84), ...[a, b - 0.14].map((x) => post(x, x + 0.14, y0, y1, -0.34, -0.12, 0x77756e)), ...[0, 0.24].map((dy) => rail(a, b, y1 - 0.24 - dy, y1 - 0.02 - dy, -0.3, -0.18 + dy * 0.12, shade(0x8d8b84, 1 - dy))));
  const top = 0x9a6a42;
  parts.wood.push(only(block(a - 0.25, b + 0.25, y0 - 0.16, y0 + 0.02, -1, 1.25, top), 'front', 'left', 'right', 'up', 'down'));
  parts.trim.push(...spread(a + 0.5, b - 0.5, 3).map((x) => polygons([[new Vector3(x - 0.05, y0 - 1.3, 0.02), new Vector3(x + 0.05, y0 - 1.3, 0.02), new Vector3(x + 0.05, y0 - 0.16, 1), new Vector3(x - 0.05, y0 - 0.16, 1)], [new Vector3(x - 0.05, y0 - 1.3, 0.02), new Vector3(x - 0.05, y0 - 0.16, 1), new Vector3(x - 0.05, y0 - 0.16, 0.02)]], TRIM)));
  parts.enamel.push(tiled([a - 0.25, b + 0.25], [0.35, y0 - 0.2], 0.06, low ? 0.9 : 0.46, 0xb8ae98, talavera));
  parts.stone.push(only(block(a - 0.3, b + 0.3, 0, 0.35, 0, 0.12, 0x6a6258), 'front', 'left', 'right', 'up'));
  if (!low) {
    // 檯面上的紙巾盒與兩瓶醬。
    parts.metal.push(only(block(-66.3, -65.75, y0 + 0.02, y0 + 0.55, 0.5, 0.85, 0xb0aea6), 'front', 'left', 'right', 'up', 'back'));
    parts.enamel.push(...[-65.4, -65.1].map((x, index) => turned([[0.09, 0], [0.09, 0.42], [0.03, 0.56], [0.03, 0.64]], x, y0 + 0.02, 0.62, index === 0 ? 0xa82a1a : 0x3f7a34, 8)));
  }
  for (const x of low ? [-71, -66.4] : [-71.9, -69.7, -67.4, -65.2]) {
    const seat = emptyRoom(options, 1);
    stool(seat, x, 2.15, [CHILI, TEAL][Math.abs(Math.round(x)) % 2] ?? CHILI, 0x3a3a38);
    parts.enamel.push(...seat.solid);
  }
}

/** 招牌：鐵皮的盒子，四周一圈燈泡，裡面是立體字。 */
function sign(shop: Shop): void {
  const { parts, low, options } = shop;
  const [a, b, y0, y1] = SIGN;
  parts.enamel.push(slab(a, b, y0, y1, 0, 0.42, CHILI));
  for (const [inset, out, color] of [[0, 0.5, 0xe2c070], [0.62, 0.46, 0xe2c070]] as const) {
    const [l, r, d, u] = [a + inset, b - inset, y0 + inset, y1 - inset];
    const w = inset === 0 ? 0.1 : 0.05;
    parts.enamel.push(rail(l, r, d, d + w, 0.42, out, color), rail(l, r, u - w, u, 0.42, out, color), post(l, l + w, d, u, 0.42, out, color), post(r - w, r, d, u, 0.42, out, color));
  }
  const pitch = low ? 2 : 0.82;
  const ring = [
    ...spread(a + 0.36, b - 0.36, Math.round((b - a) / pitch)).flatMap((x) => [[x, y0 + 0.36], [x, y1 - 0.36]] as const),
    ...spread(y0 + 0.36, y1 - 0.36, Math.max(2, Math.round((y1 - y0) / pitch))).slice(1, -1).flatMap((y) => [[a + 0.36, y], [b - 0.36, y]] as const),
  ];
  parts.inside.push(bulbs(ring.map(([x, y]) => ({ point: new Vector3(x, y, 0.45), out: new Vector3(0, 0, 1) })), low ? 0.17 : 0.13, options));
  parts.letters.push(lettering(signText('city_street', 'TACOS'), { x: (a + b) / 2, y: (y0 + y1) / 2 - 0.66, z: 0.42, height: 1.32, depth: low ? 0.05 : 0.16, color: 0xf6ead0, tracking: 0.7 }, options.detail));
}

function upstairs(shop: Shop): void {
  const { parts, low, rng } = shop;
  const [y0, y1, half] = [15.8, 20.4, 1.55];
  parts.brick.push(facade(shop, [X0, X1, 14.4, 22], BRICK, UPPER.map((x): Opening => [x - half, x + half, y0, y1]), 0.42));
  const lives: readonly Home[] = ['dark', 'lamp', 'blind'];
  for (const [index, x] of UPPER.entries()) {
    flat(shop, { hole: [x - half, x + half, y0, y1], life: lives[index] ?? 'dark', frame: TEAL, curtain: index === 1 ? 0xd98a5a : 0xb8b0a0, tint: index === 1 ? [1.05, 0.86, 0.72] : [1, 1, 1] });
    parts.stone.push(sill(shop, [x - half, x + half], y0, 0xb0623f));
    // 一排立著的過樑磚。
    const bricks = low ? 5 : 11;
    parts.brick.push(polygons(spread(x - half - 0.3, x + half + 0.3, bricks).slice(0, -1).map((left, at, all) => quad(left + 0.02, (all[at + 1] ?? x + half + 0.3) - 0.02, y1, y1 + 0.72, 0.03)), spread(0, 1, bricks - 1).map(() => shade(0xae8f68, 0.86 + 0.24 * rng()))));
  }
  // 中間拱起來的女兒牆，壓頂是陶瓦。
  const curve = oval(-65, 23.1, 5.2, 1.5, 180, 0, low ? 6 : 14);
  shapedParapet(parts, parts.brick, [[X0, 22.4], [-74.4, 22.4], [-74.1, 22.75], [-73.1, 23.1], ...curve, [-56.9, 23.1], [-55.9, 22.75], [-55.6, 22.4], [X1, 22.4]], 22, 0, BRICK, { height: 0.34, out: 0.2, color: 0xb0623f }, rng);
  parts.stone.push(cornice([X0, X1], [[0, 21.9], [0.12, 21.95], [0.26, 22.2], [0.26, 22.32], [0, 22.36]], 0xb0623f));
  // 山牆中間的星形花磚。
  if (!low) {
    parts.enamel.push(round(-65, 23.35, 0.05, 0.62, 0x2f5f9a, 16), cutout(spread(0, Math.PI * 2, 16).slice(0, -1).map((angle, index): Spot => [-65 + Math.sin(angle) * (index % 2 === 0 ? 0.54 : 0.24), 23.35 + Math.cos(angle) * (index % 2 === 0 ? 0.54 : 0.24)]).reverse(), 0.07, 0xe0c26a));
  }
}

function build(shop: Shop): void {
  const { parts, low } = shop;
  parts.brick.push(facade({ ...shop, low: false }, [X0, X1, 0, 14.4], BRICK, [HATCH, [...DOOR, 0, 8.7], WINDOW, [...STAIR, 0, 8.7]], 0.5));
  hatch(shop);
  // 門與旁邊的窗：漆成藍綠色。
  panelDoor(parts, DOOR, 7.2, -0.5, TEAL, DOOR[0] + 0.36);
  parts.trim.push(rail(...DOOR, 7.2, 7.44, -0.6, -0.4, TEAL));
  parts.glass.push(panel(...DOOR, 7.44, 8.7, -0.5, 0xffffff));
  parts.stone.push(only(block(...DOOR, 0, 0.1, -0.5, 0, 0x8d8578), 'up', 'front'), sill(shop, [WINDOW[0], WINDOW[1]], WINDOW[2], 0xb0623f));
  sash(parts, -0.34, spread(WINDOW[0] + 0.1, WINDOW[1] - 0.1, 2), [WINDOW[2] + 0.1, 7.3, 8.6], TEAL, 0.19, 0.28, low);
  stairDoor(shop, STAIR, 0.5, 8.7, 0x7a3322, 1141);
  interior(shop);
  awning(shop, { x0: HATCH[0] - 0.5, x1: HATCH[1] + 0.5, wall: [11.2, 0.06], edge: [9.75, 3.3], valance: 0.6, stripe: 1, colors: [0xb84a28, 0xb14524], scalloped: false });
  sign(shop);
  parts.matte.push(papers([X0 + 0.7, 15.1], [-65, 15.1], 0.16, 0.72, low), papers([-65, 15.1], [X1 - 0.7, 15.1], 0.16, 0.72, low));
  upstairs(shop);
  // 一個塔可：玉米餅的半圓，露出生菜、番茄與起司。
  blade(shop, X1 - 0.75, 10.7, 2, [[-1.45, -0.85], [1.45, -0.85], [1.45, 0.95], [-1.45, 0.95]], [0x2f7f7a, 0xe2c070], () => [
    ...([[0.55, 0x5a9a48, 0], [0.12, 0xb8402a, 0.012], [-0.4, 0xe0b04a, 0.024]] as const).map(([x, color, out]) => cutout(oval(x, 0.28, 0.6, 0.36, 0, 360, low ? 8 : 14).slice(0, -1), 0.03 + out, color)),
    cutout([...oval(0, -0.52, 1.18, 1.05, 0, 180, low ? 6 : 14)], 0.075, 0xdca552),
  ]);
  const party: BufferGeometry[] = [];
  roof(shop, party, { x0: X0, x1: X1, back: mass.back, front: -0.9, base: 0, top: 22.4, deck: 21.4, color: COMMON_BRICK, cap: { height: 0.3, out: 0.06, color: 0x8d7460 }, sides: ['left', 'right', 'back'], tone: 0xb3ab9c, units: [[-70, -34, 6]], vents: [[-60, -12, 0.7], [-56, -38, 0.4]] });
  party.push(only(block(X0, X1, 0, 22.1, -1, 0, COMMON_BRICK), 'left', 'right'));
  parts.brick.push(...party);
}

export const tacos: House = {
  build,
  blocks: [mass],
  solids: [mass],
  lights: [
    { at: [-68.5, 6, 0.6], facing: 180, size: [8.4, 5], color: 0xffbe74, strength: 1.9 },
    { at: [-58, 5.6, 0.45], facing: 180, size: [8, 6], color: 0xffb468, strength: 1.2 },
    { at: [-64.2, 12.5, 0.95], facing: 180, size: [16, 2], color: 0xffb060, strength: 0.8 },
    { at: [-75.5, 5.6, 0.45], facing: 180, size: [2.4, 6], color: 0xffb870, strength: 0.4 },
  ],
};
