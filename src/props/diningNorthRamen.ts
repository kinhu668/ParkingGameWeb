// 4-5 餐廳街北排：拉麵店（RAMEN）。赭色的灰泥牆與深色的木作：一扇圓窗、掛著靛藍布簾的拉門、一整面直格柵的長窗，上面一道鐵皮的小屋簷與一排紙燈籠；
// 樓上兩扇落地窗外面是窄窄的木陽台。單位是英尺；朝 +Z 做，本地的 x 就是基地的 x。
import { Vector3, type BufferGeometry } from 'three';
import { createAlleyParts, turned } from './alleyKit';
import { glowPanel } from './alleyWindows';
import { dim } from './cinemaKit';
import { COMMON_BRICK, cornice, dentils, fascia, flat, massOf, powerOf, sill, type Home, type House } from './diningKit';
import { chunk, counter, pendantRow, stool } from './diningRoomKit';
import { glowing } from './interiorKit';
import { archHead } from './mainSouthKit';
import type { Shop } from './nightNorthKit';
import { boards, chamber, emptyRoom, furnish, post, quad, rail, round, slab, spread } from './nightSouthKit';
import { bar, block, only, polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { facade, footing, roof } from './publicStreetKit';
import { addParts, downspout, panel, pottedShrub, type Opening } from './storefrontKit';

const [X0, X1, TOP] = [-58, -26, 27.2];
const WALL = 0xba925c;
const DARK = 0x3a2a22;
const CEDAR = 0x8f6440;
const INDIGO = 0x2c4068;
const MOON = { x: -51.8, y: 5.4, radius: 2.7 } as const;
const DOOR: Spot = [-46.6, -38.6];
const SLATS: Spot = [-36.8, -28.2];
const HEAD = 9.2;
const DEEP = 1.7;
const EAVE = { x0: -57.4, x1: -26.6, high: 11.5, low: 10, out: 3 } as const;
const BALCONY = { x0: -50.6, x1: -33.4, floor: 14.7, out: 2.7 } as const;
const LANTERNS = [-55.4, -47.4, -37.8, -29.4] as const;
const mass = massOf(X0, X1, TOP);

function interior({ parts, options }: Shop): void {
  const room = emptyRoom(options, 0x4a3e);
  const { solid, lights, low, power, sides, rng } = room;
  const [back, ceiling] = [-13, 10.6];
  chamber(room, [X0 + 0.7, X1 - 0.7, 0, ceiling], [back, -0.75], 0x5a4c40, 0xc4a070, 0x8a6a48);
  solid.push(...boards([X0 + 0.7, X1 - 0.7, 0, 4], back + 0.06, low ? 2.2 : 0.66, 0xa57a4c, 0, rng));
  // 後牆高處一整排寫著菜名的紙條。
  const strips = spread(-55.6, -30, low ? 12 : 30);
  solid.push(polygons(strips.map((x) => quad(x - 0.27, x + 0.27, 6.4 + 0.12 * Math.sin(x * 9), 9, back + 0.08)), strips.map((_, index) => (index % 6 === 4 ? 0xb8452f : 0xe6dcc4))), polygons(strips.flatMap((x) => (low ? [] : [6.8, 7.3, 7.8, 8.3].map((y) => quad(x - 0.1, x + 0.1, y, y + 0.28, back + 0.095)))), 0x2a2420));
  // 長吧台：一格一格的矮隔板、筷筒與醬料罐；後面的廚房有兩口大鍋。
  counter(room, [-49.4, -29], [-6.8, -5.2], 3.5, 0x4a3428, 0xb48a58);
  for (const [index, x] of spread(-48, -30.4, low ? 4 : 8).entries()) {
    stool(room, x, -4, 0xa03a2c, 0x3a3632);
    if (!low) {
      solid.push(turned([[0.13, 0], [0.13, 0.42]], x + 0.7, 3.5, -5.9, index % 2 === 0 ? 0x4a2f22 : 0xc8bfa8, sides), turned([[0.16, 0], [0.4, 0.3], [0.36, 0.3], [0.3, 0.24], [0.01, 0.26]], x, 3.5, -5.8, index % 3 === 0 ? 0x2a2624 : 0xd8d0bd, sides));
    }
  }
  solid.push(chunk(-46, -32, 0, 3.2, back + 1, back + 3, 0x8a867c), slab(-46.4, -31.6, 6, 6.12, back, back + 1.8, 0x5a5650));
  for (const x of [-43.6, -40.4, -35.2]) {
    solid.push(turned([[0.95, 0], [0.95, 1.5], [1, 1.56], [0.84, 1.6], [0.74, 1.5], [0.01, 1.5]], x, 3.2, back + 2, 0xa49f94, sides));
  }
  lights.push(glowPanel(-46, -32, 4.1, 5.9, back + 0.12, dim([1.15, 0.74, 0.36], power), dim([1.5, 0.98, 0.46], power)));
  const lamps = [-54, -47.6, -42.4, -37.2, -32];
  pendantRow(room, lamps, 7.2, -5.4, 0.5, ceiling, 0x2a2624, [3.2, 1.9, 0.75]);
  furnish(parts, room, lamps.map((x) => ({ at: [x, 6.8, -5.4] as const, light: [1.9, 1.16, 0.52] as const, reach: 4.4 })));
}

/** 方洞裡的圓窗：上下各補半圈牆，外面套一圈木框，裡面疏疏的木格。 */
function moonWindow({ parts, low }: Shop): void {
  const { x, y, radius } = MOON;
  const span: Spot = [x - radius, x + radius];
  const half = (): BufferGeometry => archHead(span, y, y + radius, 0, 0.5, WALL, low ? 9 : 24);
  parts.stucco.push(half(), half().translate(-x, -y, 0).rotateZ(Math.PI).translate(x, y, 0));
  parts.trim.push(turned([[radius + 0.32, 0], [radius + 0.32, 0.2], [radius - 0.14, 0.2], [radius - 0.14, -0.5]], 0, 0, 0, DARK, low ? 18 : 48).rotateX(Math.PI / 2).translate(x, y, 0));
  const chord = (at: number): number => Math.sqrt(Math.max(0, radius ** 2 - at ** 2));
  parts.trim.push(polygons([
    ...[-1.75, -1.05, -0.35, 0.35, 1.05, 1.75].map((dx) => quad(x + dx - 0.06, x + dx + 0.06, y - chord(dx), y + chord(dx), -0.26)),
    ...[-1, 1].map((dy) => quad(x - chord(dy), x + chord(dy), y + dy - 0.06, y + dy + 0.06, -0.24)),
  ], shade(DARK, 1.3)));
  parts.glass.push(round(x, y, -0.32, radius, 0xffffff, low ? 18 : 40));
}

/** 門口退進去一點：石板地、格子拉門，門楣下掛著五片布簾。 */
function doorway(shop: Shop): void {
  const { parts, low, options } = shop;
  const [a, b] = DOOR;
  parts.stucco.push(only(block(a - 1, a, 0, HEAD, -DEEP, -0.5, WALL), 'right'), only(block(b, b + 1, 0, HEAD, -DEEP, -0.5, WALL), 'left'));
  parts.trim.push(only(block(a, b, HEAD, HEAD + 0.2, -DEEP, -0.5, CEDAR), 'down'));
  const slabs = spread(a, b, low ? 2 : 4);
  parts.stone.push(only(block(a, b, -0.1, 0.03, -DEEP, 0, 0x4f4c47), 'up'));
  parts.enamel.push(polygons(slabs.slice(0, -1).flatMap((left, index) => [[-DEEP + 0.03, -0.86], [-0.82, 0]].map(([back = 0, front = 0]) => {
    const right = slabs[index + 1] ?? left;
    return [new Vector3(left + 0.03, 0.045, front), new Vector3(right - 0.03, 0.045, front), new Vector3(right - 0.03, 0.045, back), new Vector3(left + 0.03, 0.045, back)];
  })), Array.from({ length: 16 }, (_, index) => shade(0x6d6a63, 0.86 + 0.07 * ((index * 5) % 4)))));
  for (const [index, left] of spread(a, b, 4).slice(0, -1).entries()) {
    const [c, d, z] = [left + 0.02, left + (b - a) / 4 - 0.02, -DEEP + (index === 1 || index === 2 ? 0.1 : 0)];
    parts.trim.push(...[c, d - 0.2].map((x) => post(x, x + 0.2, 0.05, 7.6, z - 0.06, z + 0.06, CEDAR)), rail(c, d, 0.05, 1.5, z - 0.05, z + 0.05, CEDAR), rail(c, d, 7.4, 7.6, z - 0.06, z + 0.06, CEDAR), polygons(spread(c + 0.2, d - 0.2, low ? 2 : 6).slice(1, -1).map((x) => quad(x - 0.04, x + 0.04, 1.5, 7.4, z + 0.03)), shade(CEDAR, 0.8)));
    parts.glass.push(panel(c, d, 1.5, 7.4, z, 0xffffff));
  }
  parts.trim.push(rail(a, b, 7.6, 7.84, -DEEP - 0.1, -DEEP + 0.12, DARK));
  parts.glass.push(panel(a, b, 7.84, HEAD, -DEEP, 0xffffff));
  // 布簾：每一片微微鼓著、下擺不齊，中間三片上有一個白圈。
  parts.metal.push(only(bar([a, 8.62, -0.35], [b, 8.62, -0.35], 0.09, 0x2a2724), 'front', 'back', 'up', 'down'));
  const cloths = spread(a + 0.3, b - 0.3, 5);
  const folds = low ? 1 : 5;
  for (const [index, from] of cloths.slice(0, -1).entries()) {
    const wide = (cloths[index + 1] ?? from) - from - 0.06;
    const at = (step: number, down: number): Vector3 => new Vector3(from + (wide * step) / folds, 8.6 - (2.5 + 0.06 * Math.sin(index * 2.3)) * down, -0.32 + 0.1 * down * Math.sin((step / folds) * Math.PI * 2 + index * 1.7));
    const faces = Array.from({ length: folds }, (_, step) => [at(step, 1), at(step + 1, 1), at(step + 1, 0), at(step, 0)]);
    parts.matte.push(polygons([...faces, ...faces.map((face) => [...face].reverse())], [...faces, ...faces].map((_, step) => shade(INDIGO, 0.84 + 0.12 * (step % 3)))));
  }
  if (options.detail !== 'low') {
    parts.matte.push(turned([[0.78, 0], [0.62, 0]], 0, 0, 0, 0xd8d2c2, 28).rotateX(Math.PI / 2).translate((a + b) / 2, 7.3, -0.19));
  }
}

/** 直格柵的長窗：方木條在玻璃外面，裡面的光從縫裡透出來；窗下一張等位子的長凳。 */
function slatWindow({ parts, low, rng }: Shop): void {
  const [a, b] = SLATS;
  const count = low ? 11 : 24;
  parts.trim.push(...[a, b - 0.24].map((x) => post(x, x + 0.24, 2.3, HEAD, -0.4, 0.1, DARK)), rail(a, b, HEAD - 0.24, HEAD, -0.4, 0.1, DARK), rail(a, b, 2.06, 2.3, -0.5, 0.2, DARK));
  parts.trim.push(...spread(a + 0.24, b - 0.24, count).slice(1, -1).map((x) => post(x - 0.08, x + 0.08, 2.3, HEAD - 0.24, -0.2, 0, shade(CEDAR, 0.9 + 0.16 * rng()))), rail(a, b, 5.8, 5.94, -0.26, -0.16, DARK));
  parts.glass.push(panel(a, b, 2.3, HEAD - 0.24, -0.36, 0xffffff));
  parts.wood.push(...[0.5, 0.94, 1.38].map((z) => only(block(a + 0.4, b - 0.4, 1.4, 1.56, z, z + 0.38, shade(0xa5794e, 0.92 + 0.12 * rng())), 'front', 'back', 'left', 'right', 'up')));
  parts.trim.push(...[a + 1.2, b - 1.2].map((x) => only(block(x - 0.12, x + 0.12, 0, 1.4, 0.56, 1.7, DARK), 'front', 'back', 'left', 'right')));
}

/** 鐵皮的小屋簷：一道一道立起來的接縫、露出來的椽子，簷下一排紙燈籠。 */
function eave(shop: Shop): void {
  const { parts, low } = shop;
  const { x0, x1, high, low: foot, out } = EAVE;
  const tin = 0x4a4e4c;
  const power = powerOf(shop);
  const slope = (x: number, t: number, up: number): Vector3 => new Vector3(x, high + (foot - high) * t + up, out * t);
  parts.metal.push(polygons([[slope(x0, 1, 0.12), slope(x1, 1, 0.12), slope(x1, 0, 0.12), slope(x0, 0, 0.12)]], tin), polygons(spread(x0 + 0.05, x1 - 0.05, low ? 8 : 24).flatMap((x) => [
    [slope(x, 1, 0.12), slope(x, 0, 0.12), slope(x, 0, 0.26), slope(x, 1, 0.26)].reverse(),
    [slope(x + 0.05, 1, 0.12), slope(x + 0.05, 0, 0.12), slope(x + 0.05, 0, 0.26), slope(x + 0.05, 1, 0.26)],
    [slope(x, 1, 0.26), slope(x + 0.05, 1, 0.26), slope(x + 0.05, 0, 0.26), slope(x, 0, 0.26)],
  ]), shade(tin, 1.2)));
  parts.trim.push(slab(x0, x1, foot - 0.2, foot + 0.14, out - 0.1, out, DARK), polygons([[slope(x0, 0, 0), slope(x1, 0, 0), slope(x1, 1, 0), slope(x0, 1, 0)]], shade(CEDAR, 0.85)), polygons([
    [slope(x0, 0, -0.2), slope(x0, 1, -0.2), slope(x0, 1, 0.12), slope(x0, 0, 0.12)],
    [slope(x1, 1, -0.2), slope(x1, 0, -0.2), slope(x1, 0, 0.12), slope(x1, 1, 0.12)],
  ], DARK), ...spread(x0 + 0.5, x1 - 0.5, low ? 6 : 16).map((x) => only(bar([x, high - 0.16, 0], [x, foot - 0.12, out - 0.1], 0.2, DARK), 'left', 'right', 'down', 'up')));
  for (const [index, x] of LANTERNS.entries()) {
    const [y, z] = [8.3 + 0.03 * (index % 2), 2.2];
    const outline: readonly Spot[] = low ? [[0.24, 0.05], [0.44, 0.6], [0.24, 1.15]] : [[0.24, 0.05], [0.37, 0.2], [0.44, 0.45], [0.44, 0.75], [0.37, 1], [0.24, 1.15]];
    const paper = glowing(turned(outline, x, y, z, 0, low ? 7 : 16), [1, 1, 1]);
    const [positions, colors] = [paper.getAttribute('position'), paper.getAttribute('color')];
    for (let vertex = 0; vertex < positions.count; vertex += 1) {
      colors.setXYZ(vertex, ...dim([2.1, 1.42, 0.72], power * (1 - 0.5 * Math.abs((positions.getY(vertex) - y - 0.6) / 0.6))));
    }
    parts.inside.push(paper);
    parts.matte.push(turned([[0.02, 0], [0.24, 0], [0.24, 0.08]], x, y, z, 0x1f1c1a, 10), turned([[0.24, 1.13], [0.24, 1.22], [0.02, 1.22]], x, y, z, 0x1f1c1a, 10), chunk(x - 0.015, x + 0.015, y + 1.2, 10.1, z - 0.015, z + 0.015, 0x1f1c1a));
  }
}

function upstairs(shop: Shop): void {
  const { parts, low, rng, options } = shop;
  const holes: readonly Opening[] = [[-55.6, -53, 16.4, 20.6], [-48.6, -44.4, 14.9, 21.2], [-39.6, -35.4, 14.9, 21.2], [-31, -28.4, 16.4, 20.6]];
  parts.stucco.push(facade(shop, [X0, X1, 13.6, 26.2], WALL, holes, 0.42));
  const lives: readonly Home[] = ['dark', 'lamp', 'blind', 'lamp'];
  for (const [index, [a, b, c, d]] of holes.entries()) {
    flat(shop, { hole: [a, b, c, d], life: lives[index] ?? 'dark', frame: DARK, columns: 2, tint: [1, 0.9, 0.76], ...(index === 1 ? { curtain: 0xc8b48c } : {}) });
    parts.trim.push(...[a - 0.3, b].map((x) => post(x, x + 0.3, c, d + 0.36, 0, 0.12, DARK)), rail(a - 0.5, b + 0.5, d + 0.1, d + 0.46, 0, 0.2, DARK));
    if (index === 0 || index === 3) {
      parts.trim.push(sill(shop, [a, b], c, DARK));
    }
  }
  // 陽台：板子、托座、立柱、扶手、一根一根的欄杆，角落擺著盆栽。
  const { x0, x1, floor, out } = BALCONY;
  parts.trim.push(only(block(x0, x1, floor - 0.26, floor, 0, out, CEDAR), 'front', 'left', 'right', 'up', 'down'));
  for (const x of spread(x0 + 0.3, x1 - 0.3, 3)) {
    parts.trim.push(only(bar([x, floor - 1, 0], [x, floor - 0.2, 1.5], 0.24, DARK), 'left', 'right', 'down', 'front'), post(x - 0.12, x + 0.12, floor, floor + 3.2, out - 0.24, out, DARK));
  }
  parts.trim.push(only(block(x0, x1, floor + 2.95, floor + 3.12, out - 0.28, out + 0.04, DARK), 'front', 'back', 'up', 'down', 'left', 'right'), only(block(x0, x1, floor + 0.3, floor + 0.42, out - 0.18, out - 0.06, DARK), 'front', 'back', 'up', 'down'));
  parts.trim.push(...spread(x0 + 0.3, x1 - 0.3, low ? 16 : 44).map((x) => only(block(x - 0.05, x + 0.05, floor + 0.42, floor + 2.95, out - 0.17, out - 0.07, CEDAR), 'front', 'back', 'left', 'right')));
  for (const x of [x0 + 0.06, x1 - 0.06]) {
    parts.trim.push(only(block(x - 0.06, x + 0.06, floor + 2.95, floor + 3.12, 0, out, DARK), 'left', 'right', 'up', 'down'), ...spread(0.3, out - 0.4, low ? 2 : 6).map((z) => only(block(x - 0.05, x + 0.05, floor, floor + 2.95, z - 0.05, z + 0.05, CEDAR), 'front', 'left', 'right')));
  }
  for (const [x, radius, leaf] of low ? [[-42, 0.6, 0x5f7a44]] as const : [[-49.6, 0.55, 0x4f6f3f], [-42.9, 0.62, 0x64803f], [-41.2, 0.46, 0x7a8a48], [-34.5, 0.5, 0x4a6a44]] as const) {
    const pot = createAlleyParts();
    pottedShrub(pot, x, 1.4, radius, 0x7a5a44, leaf, options.detail, Math.round(rng() * 900));
    addParts(parts, pot, (piece) => piece.translate(0, floor, 0));
  }
  // 屋頂：露出來的椽頭，上面一道深色的瓦。
  parts.trim.push(dentils(shop, [X0 + 1.3, X1 - 1.3], 1.5, [25.4, 25.9], 0.95, 0.3, DARK), cornice([X0, X1], [[0, 25], [0.14, 25.02], [0.14, 25.36], [0, 25.4]], DARK));
  parts.matte.push(cornice([X0, X1], [[0, 25.9], [1.2, 25.92], [1.24, 26.12], [0, 26.9]], [0x5a4230, 0x3d3b3a, 0x494644]));
}

function build(shop: Shop): void {
  const { parts, options } = shop;
  const { x, y, radius } = MOON;
  parts.stucco.push(facade({ ...shop, low: false }, [X0, X1, 0, 13.6], WALL, [[x - radius, x + radius, y - radius, y + radius], [...DOOR, 0, HEAD], [...SLATS, 2.2, HEAD]], 0.5));
  for (const [a, b] of [[X0, DOOR[0]], [DOOR[1], X1]] as const) {
    parts.stone.push(...footing(shop, [a, b, 1.1], 0, 0.08, 0x5f5a53));
  }
  moonWindow(shop);
  doorway(shop);
  slatWindow(shop);
  interior(shop);
  eave(shop);
  fascia(shop, { text: 'RAMEN', box: [-48.4, -35.6, 11.95, 13.55], board: 0x2a2422, ink: 0xe8b468, height: 0.98, tracking: 0.62, lamps: [] });
  // 陽台底下一條往招牌照的燈。
  parts.inside.push(glowing(only(block(-48, -36, BALCONY.floor - 0.36, BALCONY.floor - 0.3, 0.9, 1.06, 0), 'down', 'front', 'back'), dim([2.6, 1.7, 0.8], powerOf(shop))));
  upstairs(shop);
  const party: BufferGeometry[] = [];
  roof(shop, party, { x0: X0, x1: X1, back: mass.back, front: -0.3, base: 0, top: 26.9, deck: 24.8, color: COMMON_BRICK, cap: { height: 0.3, out: 0.06, color: 0x8f877b }, sides: ['left', 'right', 'back'], tone: 0x958f86, units: [[-48, -30, 7]], vents: [[-40, -11, 0.7], [-34, -20, 0.4]] });
  party.push(only(block(X0, X1, 0, 26.9, -1, 0, WALL), 'left', 'right'));
  parts.stucco.push(...party.splice(-1));
  parts.brick.push(...party);
  downspout(parts, X1 - 0.5, 0, 25, 0x3f3a34, options.detail);
}

export const ramen: House = {
  build,
  blocks: [mass, { x0: BALCONY.x0, x1: BALCONY.x1, front: BALCONY.out, back: 0, base: BALCONY.floor - 1, top: BALCONY.floor + 3 }],
  solids: [mass],
  lights: [
    { at: [MOON.x, MOON.y, 0.4], facing: 180, size: [4.8, 4.8], color: 0xffb060, strength: 1.1 },
    { at: [-42.6, 5, 0.4], facing: 180, size: [7.4, 6], color: 0xffb060, strength: 1 },
    { at: [-32.5, 5.6, 0.4], facing: 180, size: [8, 6], color: 0xffb060, strength: 1.1 },
    ...LANTERNS.map((x) => ({ at: [x, 8.9, 2.2] as const, facing: 'all' as const, size: [0.8, 1] as const, color: 0xffc488, strength: 0.5 })),
    { at: [-42, BALCONY.floor - 0.4, 0.98], facing: 'down', size: [12, 0.3], color: 0xffc07a, strength: 0.7 },
    { at: [-42, BALCONY.floor - 0.4, 0.8], facing: 0, size: [12, 0.3], color: 0xffc07a, strength: 0.7 },
  ],
};
