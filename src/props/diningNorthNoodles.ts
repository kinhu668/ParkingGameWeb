// 4-5 餐廳街北排：麵館（NOODLE BAR）。淺黃的磚、樓上三個大圓拱，拱裡嵌著花磚；樓下整面朱漆的木格店面，上面一片木底板的平棚，西端一塊霓虹的麵碗。
// 單位是英尺；朝 +Z 做，本地的 x 就是基地的 x。
import { Vector3, type BufferGeometry } from 'three';
import { turned } from './alleyKit';
import { glowPanel } from './alleyWindows';
import { dim } from './cinemaKit';
import { COMMON_BRICK, cornice, dentils, fascia, flat, lamplit, massOf, powerOf, sill, stepped, type Home, type House } from './diningKit';
import { chunk, counter, hanging, POT, stool } from './diningRoomKit';
import { glowing } from './interiorKit';
import { bothSides, cutout, neon, NEON, oval, rim, type Shop } from './nightNorthKit';
import { boards, chamber, emptyRoom, furnish, post, quad, rail, round, slab, spread } from './nightSouthKit';
import { block, only, polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { archFill, facade, footing, ring, roof } from './publicStreetKit';
import { downspout, panel, type Opening } from './storefrontKit';
import { pipe } from './tubes';

const [X0, X1, TOP] = [36, 66, 28.8];
const BRICK = 0xb99c73;
const DARK = 0x8f6f4c;
const STONE = 0xc2b596;
const LACQUER = 0x84291f;
const FRONT: Spot = [38, 64];
const HEAD = 10.3;
/** 店面分成五格：窗、窗、拉門、拉門、窗。 */
const CELLS = [38.4, 44.4, 50.4, 54.2, 58, 63.6] as const;
const BAYS = [41.4, 51, 60.6] as const;
const CANOPY = { x0: 37.2, x1: 64.8, y0: 10.75, y1: 11.2, out: 4 } as const;
const mass = massOf(X0, X1, TOP);

function interior({ parts, options }: Shop): void {
  const room = emptyRoom(options, 0x900d);
  const { solid, lights, low, power, sides, rng } = room;
  const [back, ceiling] = [-13, 11];
  chamber(room, [X0 + 0.7, X1 - 0.7, 0, ceiling], [back, -0.75], 0x6a5240, 0x8a4a38, 0x6a5038);
  // 後牆：木條的牆裙、一格一格放碗的架子，中間的出菜口最亮。
  solid.push(...boards([X0 + 0.7, X1 - 0.7, 0, 4.4], back + 0.08, low ? 2.4 : 0.8, 0x7a5a3c, 0, rng));
  lights.push(glowPanel(46, 58, 4.6, 7.6, back + 0.1, dim([1.7, 1.12, 0.52], power), dim([1.3, 0.8, 0.34], power)));
  solid.push(slab(45.7, 58.3, 7.6, 7.9, back, back + 1.6, 0x4a3426), ...[45.7, 58].map((x) => slab(x, x + 0.3, 4.4, 7.6, back, back + 0.5, 0x4a3426)));
  hanging(room, spread(46.8, 57.2, low ? 4 : 9), 7.6, back + 1.2, POT, [0x9a968c, 0x55504a, 0xb06a3e]);
  for (const [from, to] of [[37.6, 45], [59, 64.6]] as const) {
    for (const y of low ? [5.2] : [4.9, 6.4, 7.9]) {
      solid.push(slab(from, to, y - 0.1, y, back, back + 0.9, 0x5a4030));
      for (const x of spread(from + 0.5, to - 0.5, low ? 3 : Math.round((to - from) / 0.95))) {
        const high = 0.2 + 0.16 * Math.floor(rng() * 4);
        solid.push(turned([[0.18, 0], [0.36, high], [0.38, high + 0.1]], x, y, back + 0.5, [0xd8d0bd, 0x3a5a78, 0x8a2f26, 0x2f2c2a][Math.floor(rng() * 4)] ?? 0xd8d0bd, sides));
      }
    }
  }
  // 灶台上的大湯鍋。
  solid.push(chunk(45, 59, 0, 3.1, back + 1, back + 3, 0x8f8b82));
  for (const x of [47, 49.6, 54.4, 57]) {
    solid.push(turned([[0.8, 0], [0.8, 1.3], [0.86, 1.36], [0.7, 1.4], [0.6, 1.3], [0.01, 1.3]], x, 3.1, back + 2, 0xa8a49a, sides));
  }
  // 長吧台：每個位子前面一碗麵，一排高腳凳。
  counter(room, [39, 59.4], [-6.6, -5], 3.5, 0x6a3024, 0xb88a56);
  for (const [seat, x] of spread(40.4, 58.2, low ? 4 : 8).entries()) {
    stool(room, x, -3.9, 0x2f2b28, 0x4a4036);
    if (seat % 3 !== 1) {
      solid.push(turned([[0.16, 0], [0.4, 0.3], [0.36, 0.3], [0.3, 0.24], [0.01, 0.26]], x, 3.5, -5.6, seat % 2 === 0 ? 0xd8d0bd : 0x35506a, sides));
      lights.push(glowing(polygons([[new Vector3(x - 0.24, 3.79, -5.46), new Vector3(x + 0.22, 3.79, -5.44), new Vector3(x + 0.16, 3.79, -5.78), new Vector3(x - 0.2, 3.79, -5.76)]], 0), dim([1.3, 0.72, 0.24], power)));
    }
  }
  // 竹編的燈罩一個一個掛在吧台上面。
  const lamps = [41.2, 46, 50.8, 55.6, 60.4];
  for (const x of lamps) {
    const shape: readonly Spot[] = [[0.62, 0], [0.7, 0.16], [0.52, 0.6], [0.2, 0.86]];
    lights.push(lamplit(turned(shape, x, 6.7, -5.4, 0xd8a868, low ? 6 : 12), dim([1.6, 1.05, 0.5], power)), glowing(turned([[0.02, 0.02], [0.6, 0.04]], x, 6.7, -5.4, 0, sides), dim([3.2, 2, 0.8], power)));
    solid.push(chunk(x - 0.02, x + 0.02, 7.5, ceiling, -5.42, -5.38, 0x1f1c1a));
  }
  // 東牆一排掛著的木牌。
  for (const [index, z] of (low ? [] : spread(-10.5, -2.4, 8)).entries()) {
    solid.push(...[slab(-0.4, 0.4, 5.8, 8.6, 0, 0.07, index % 3 === 1 ? 0xc8a878 : 0xb8935f), polygons([6.2, 6.75, 7.3, 7.85].map((y) => quad(-0.16, 0.16, y, y + 0.32, 0.08)), 0x3a2a20)].map((piece) => piece.rotateY(-Math.PI / 2).translate(X1 - 0.75, 0, z)));
  }
  furnish(parts, room, [
    ...lamps.map((x) => ({ at: [x, 6.5, -5.2] as const, light: [1.9, 1.12, 0.46] as const, reach: 3.8 })),
    { at: [52, 6, back + 2.6], light: [1.9, 1.2, 0.55], reach: 5 },
  ]);
}

/** 朱漆的店面：柱、楣、窗下的直木板、窗上透光的木格，中間兩扇格子拉門。 */
function timberFront(shop: Shop): void {
  const { parts, low, rng } = shop;
  const z = -0.4;
  const power = powerOf(shop);
  for (const x of [FRONT[0] + 0.2, CELLS[2], CELLS[4], FRONT[1] - 0.2]) {
    parts.trim.push(only(block(x - 0.25, x + 0.25, 0.3, HEAD, z - 0.3, 0.06, LACQUER), 'front', 'left', 'right'));
    parts.stone.push(only(block(x - 0.34, x + 0.34, 0, 0.3, z - 0.3, 0.14, 0x7a746a), 'front', 'left', 'right', 'up'));
  }
  parts.trim.push(rail(...FRONT, 8.4, 8.8, z - 0.2, 0, LACQUER), rail(...FRONT, HEAD - 0.3, HEAD, z - 0.2, 0, LACQUER), only(block(...FRONT, 0, 0.14, -0.6, 0, 0x7a746a), 'up', 'front'));
  // 氣窗的木格，後面是透光的紙。
  parts.inside.push(glowPanel(FRONT[0], FRONT[1], 8.8, HEAD - 0.3, z - 0.12, dim([1.35, 0.82, 0.36], power), dim([1.05, 0.62, 0.26], power)));
  parts.trim.push(polygons([...spread(...FRONT, low ? 20 : 52).map((x) => quad(x - 0.045, x + 0.045, 8.8, HEAD - 0.3, z + 0.02)), quad(...FRONT, 9.36, 9.44, z + 0.03)], shade(LACQUER, 0.86)));
  for (const [index, left] of CELLS.slice(0, -1).entries()) {
    const [a, b] = [left + 0.05, (CELLS[index + 1] ?? left) - 0.05];
    if (index === 2 || index === 3) {
      // 拉門：兩扇一前一後，下面是木板、上面是細格子。
      const at = z + (index === 2 ? 0.02 : -0.14);
      const cols = spread(a + 0.2, b - 0.2, low ? 2 : 5);
      parts.trim.push(...[[a, a + 0.24], [b - 0.24, b]].map(([c = 0, d = 0]) => post(c, d, 0.14, 8.4, at - 0.06, at + 0.08, LACQUER)), rail(a, b, 0.14, 2, at - 0.06, at + 0.06, LACQUER), rail(a, b, 8.16, 8.4, at - 0.06, at + 0.08, LACQUER), polygons([...cols.slice(1, -1).map((x) => quad(x - 0.035, x + 0.035, 2, 8.16, at + 0.05)), ...spread(2, 8.16, low ? 3 : 7).slice(1, -1).map((y) => quad(a + 0.2, b - 0.2, y - 0.035, y + 0.035, at + 0.055))], shade(LACQUER, 1.12)));
      parts.glass.push(panel(a, b, 2, 8.16, at, 0xffffff));
      parts.matte.push(slab(index === 2 ? b - 0.18 : a + 0.06, index === 2 ? b - 0.06 : a + 0.18, 3.6, 4.6, at + 0.08, at + 0.1, 0x1f1a18));
    } else {
      parts.trim.push(...boards([left, CELLS[index + 1] ?? left, 0.14, 2.7], z - 0.05, low ? 1.6 : 0.55, 0x4a2c22, 0, rng));
      parts.trim.push(only(block(a, b, 2.7, 2.95, z - 0.2, 0.42, shade(LACQUER, 1.15)), 'front', 'left', 'right', 'up', 'down'), ...spread(a, b, 2).map((x) => post(x - 0.06, x + 0.06, 2.95, 8.4, z - 0.1, z + 0.06, LACQUER)));
      parts.glass.push(panel(a, b, 2.95, 8.4, z - 0.04, 0xffffff));
    }
  }
}

/** 木底板的平棚：鐵的邊、六盞嵌燈、四根斜拉的鐵桿，上緣一條往回照招牌的燈管。 */
function canopy(shop: Shop): void {
  const { parts, low } = shop;
  const { x0, x1, y0, y1, out } = CANOPY;
  const power = powerOf(shop);
  const iron = 0x2a2826;
  parts.trim.push(only(block(x0, x1, y0, y1, 0, out, iron), 'front', 'left', 'right'), slab(x0 - 0.05, x1 + 0.05, y1 - 0.1, y1 + 0.04, 0, out + 0.06, shade(iron, 1.5)));
  parts.gravel.push(only(block(x0, x1, y1, y1 + 0.05, 0, out, 0x6d6a64), 'up'));
  const planks = spread(0.05, out - 0.05, low ? 3 : 8);
  parts.matte.push(polygons(planks.slice(0, -1).map((z, index) => [new Vector3(x0 + 0.05, y0 + 0.02, z + 0.02), new Vector3(x1 - 0.05, y0 + 0.02, z + 0.02), new Vector3(x1 - 0.05, y0 + 0.02, (planks[index + 1] ?? z) - 0.02), new Vector3(x0 + 0.05, y0 + 0.02, (planks[index + 1] ?? z) - 0.02)]), planks.slice(1).map((_, index) => shade(0xa87a4c, 0.88 + 0.08 * ((index * 5) % 4))), new Vector3(51, 40, 2)));
  for (const x of spread(x0 + 2.3, x1 - 2.3, 5)) {
    parts.inside.push(glowing(round(0, 0, 0, 0.27, 0, low ? 6 : 12).rotateX(Math.PI / 2).translate(x, y0 - 0.015, 2.4), dim([3.4, 2.2, 1], power)));
    parts.steel.push(turned([[0.26, -0.04], [0.34, -0.04], [0.37, 0.03]], x, y0, 2.4, 0x8a867c, low ? 6 : 12));
  }
  for (const x of low ? [] : [x0 + 1.2, x1 - 1.2]) {
    parts.metal.push(pipe([[x, y1, out - 0.5], [x, 14, 0.02]], 0.05, iron, 4, 'open'), slab(x - 0.2, x + 0.2, 13.7, 14.3, 0, 0.06, iron));
  }
  parts.trim.push(only(block(43, 59, y1 + 0.04, y1 + 0.24, 1.2, 1.5, iron), 'front', 'left', 'right', 'back'));
  parts.inside.push(glowing(only(block(43.1, 58.9, y1 + 0.24, y1 + 0.28, 1.24, 1.46, 0), 'up'), dim([2.4, 1.6, 0.75], power)));
}

/** 掛在西端的霓虹：黑底的牌子上一碗麵、一雙筷子、三道熱氣，兩面都亮。 */
function bowlSign(shop: Shop): void {
  const { parts, low } = shop;
  const [x, y, z] = [37.3, 16.6, 2.6];
  const outline = spread(0, Math.PI * 2, low ? 12 : 28).slice(0, -1).map((angle): Spot => [1.9 * Math.cos(angle), 2.1 * Math.sin(angle)]);
  parts.enamel.push(rim(outline, -0.2, 0.2, 0x8a2e24).rotateY(Math.PI / 2).translate(x, y, z));
  parts.trim.push(only(block(x - 0.07, x + 0.07, y + 1.2, y + 1.34, 0, z - 1.5, 0x22211f), 'left', 'right', 'up', 'down'), only(block(x - 0.07, x + 0.07, y - 1.34, y - 1.2, 0, z - 1.5, 0x22211f), 'left', 'right', 'up', 'down'));
  bothSides(shop, x, z, 0.4, (face) => {
    face.parts.enamel.push(cutout(outline, 0, 0x1f1a1a).translate(0, y, 0));
    const at = ([u, v]: Spot): readonly [number, number, number] => [u, y + v, 0.12];
    const glow = (light: readonly [number, number, number], ...lines: readonly (readonly Spot[])[]): void => neon(face, lines.map((points) => ({ points: points.map(at), light: dim(light, 0.62) })), 0.055);
    glow(NEON.red, oval(0, -0.3, 1.2, 1.1, 180, 360, low ? 8 : 18), [[-1.35, -0.3], [1.35, -0.3]], [[-0.5, -1.5], [0.5, -1.5]]);
    glow(NEON.gold, [[0.1, -0.14], [1.32, 0.86]], [[0.34, -0.14], [1.48, 0.7]]);
    glow(NEON.white, ...[-0.72, -0.24, 0.24].map((u) => spread(0, 1, low ? 5 : 10).map((t): Spot => [u + 0.13 * Math.sin(t * Math.PI * 2), 0.02 + 1.3 * t])));
  });
}

function upstairs(shop: Shop): void {
  const { parts, low } = shop;
  const [y0, y1, half, spring, crown] = [15.7, 20.5, 1.9, 20.6, 22.9];
  parts.brick.push(facade(shop, [X0, X1, 13.9, 26.1], BRICK, BAYS.map((x): Opening => [x - half, x + half, y0, y1]), 0.42));
  const lives: readonly Home[] = ['dark', 'lamp', 'blind'];
  for (const [index, x] of BAYS.entries()) {
    const wide: Spot = [x - half - 0.5, x + half + 0.5];
    flat(shop, { hole: [x - half, x + half, y0, y1], life: lives[index] ?? 'dark', frame: 0x4a2f28, columns: 3, tint: [1, 0.92, 0.82], ...(index === 0 ? { curtain: 0xa89c84 } : {}) });
    // 大圓拱：兩圈深淺的磚，裡面嵌著菱形的花磚。
    parts.enamel.push(archFill(wide, spring + 0.5, crown - spring - 0.5, 0.05, 0x7d4a3a, low ? 6 : 14));
    const faces: Vector3[][] = [];
    for (let row = 0; row < (low ? 0 : 3); row += 1) {
      const reach = [1.86, 1.4, 0.6][row] ?? 1;
      for (const at of spread(x - reach, x + reach, [6, 4, 2][row] ?? 2)) {
        const middle = spring + 0.78 + row * 0.44;
        faces.push([new Vector3(at - 0.17, middle, 0.07), new Vector3(at, middle - 0.17, 0.07), new Vector3(at + 0.17, middle, 0.07), new Vector3(at, middle + 0.17, 0.07)]);
      }
    }
    if (faces.length > 0) {
      parts.enamel.push(polygons(faces, faces.map((_, at) => (at % 2 === 0 ? 0xc4aa7c : 0x4f6a66))));
    }
    parts.stone.push(slab(x - half - 0.5, x + half + 0.5, y1, y1 + 0.6, 0, 0.16, STONE), sill(shop, [x - half, x + half], y0, STONE));
    parts.brick.push(ring(shop, wide, [spring + 0.5, crown], 0.42, 0.12, [DARK, shade(DARK, 1.12)], [15, 6]), ring(shop, [wide[0] - 0.42, wide[1] + 0.42], [spring + 0.5, crown + 0.42], 0.42, 0.26, [BRICK, shade(BRICK, 0.92), shade(BRICK, 1.06)], [15, 6]));
  }
  // 拱與拱之間的磚柱、柱頭，連成一排。
  for (const x of [36.6, 46.2, 55.8, 65.4]) {
    const half2 = x === 36.6 || x === 65.4 ? 0.6 : 1.04;
    parts.brick.push(slab(x - half2, x + half2, 14.9, spring + 0.1, 0, 0.26, shade(BRICK, 1.05)));
    parts.stone.push(slab(x - half2 - 0.08, x + half2 + 0.08, spring + 0.1, spring + 0.5, 0, 0.36, STONE));
  }
  parts.brick.push(dentils(shop, [X0 + 0.4, X1 - 0.4], 0.98, [24.7, 25.7], 0.32, 0.46, DARK), cornice([X0, X1], [[0, 25.68], [0.36, 25.7], [0.36, 26.05], [0.54, 26.05], [0.54, 26.4], [0, 26.5]], [DARK, BRICK, DARK, shade(BRICK, 1.08), DARK]));
  parts.stone.push(cornice([X0, X1], [[0, 14.6], [0.16, 14.64], [0.28, 14.84], [0.28, 14.96], [0, 15.02]], STONE));
  stepped(parts.brick, parts.stone, 26.1, [[X0, X1, 27.2], [46.4, 55.6, 28.5]], BRICK, STONE);
  // 兩端的矮墩。
  for (const x of [X0 + 1.5, X1 - 1.5]) {
    parts.brick.push(only(block(x - 1.5, x + 1.5, 27.2, 28, -0.9, 0, BRICK), 'front', 'left', 'right', 'back'));
    parts.stone.push(only(block(x - 1.5, x + 1.5, 28, 28.26, -1.05, 0.18, STONE), 'front', 'back', 'left', 'right', 'up', 'down'));
  }
}

function build(shop: Shop): void {
  const { parts, options: { detail } } = shop;
  parts.brick.push(facade({ ...shop, low: false }, [X0, X1, 0, 13.9], BRICK, [[...FRONT, 0, HEAD]], 0.55));
  parts.stone.push(...footing(shop, [X0, FRONT[0], 1.6], -0.5, 0.08, 0x8f877a), ...footing(shop, [FRONT[1], X1, 1.6], -0.5, 0.08, 0x8f877a));
  timberFront(shop);
  interior(shop);
  canopy(shop);
  fascia(shop, { text: 'NOODLE BAR', box: [43.4, 58.6, 11.9, 13.8], board: 0x7a2e2a, ink: 0xf6e9c8, height: 1.14, tracking: 0.36, lamps: [] });
  bowlSign(shop);
  upstairs(shop);
  const party: BufferGeometry[] = [];
  roof(shop, party, { x0: X0, x1: X1, back: mass.back, front: -0.9, base: 0, top: 27.2, deck: 25, color: COMMON_BRICK, cap: { height: 0.3, out: 0.06, color: 0x9a9184 }, sides: ['left', 'right', 'back'], tone: 0x98938a, units: [[56, -28, 7]], vents: [[44, -13, 0.8], [48, -42, 0.5]] });
  party.push(only(block(X0, X1, 0, 26.1, -1, 0, COMMON_BRICK), 'left', 'right'));
  parts.brick.push(...party);
  downspout(parts, X1 - 0.5, 0, 24.4, 0x5a4a3c, detail);
}

export const noodleBar: House = {
  build,
  blocks: [mass, { x0: CANOPY.x0, x1: CANOPY.x1, front: CANOPY.out, back: 0, base: CANOPY.y0, top: CANOPY.y1 }],
  solids: [mass],
  lights: [
    { at: [44.4, 5.7, 0.5], facing: 180, size: [11.4, 5.4], color: 0xffa858, strength: 1.4 },
    { at: [54.2, 4.75, 0.5], facing: 180, size: [7, 7.7], color: 0xffa858, strength: 0.91 },
    { at: [60.8, 5.7, 0.5], facing: 180, size: [5.2, 5.4], color: 0xffa858, strength: 1.2 },
    { at: [51, CANOPY.y0 - 0.1, 2.4], facing: 'down', size: [23, 0.8], color: 0xffc07a, strength: 1.1 },
    { at: [51, CANOPY.y1 + 0.4, 1.35], facing: 0, size: [15.8, 0.3], color: 0xffc07a, strength: 0.8 },
    { at: [37.3, 16.6, 2.6], facing: 'all', size: [2.6, 3], color: 0xff6a48, strength: 0.6 },
  ],
};
