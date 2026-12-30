// 4-5 餐廳街南排：書店（BOOKS）。深色的磚樓、三扇弧頂窗、磚砌的簷口；黑色的木造店面，中間的門口往裡退，西端是上樓的門。
// 單位是英尺；朝 +Z 做（擺上街的時候整排轉 180 度，本地的 +x 是西邊）。
import { turned } from './alleyKit';
import { dim } from './cinemaKit';
import { archCasing, blade, COMMON_BRICK, cornice, dentils, display, entry, fascia, flat, LAMP_OUT, LAMP_UP, massOf, sill, stairDoor, transom, type Home, type House } from './diningKit';
import { chunk, ladder } from './diningRoomKit';
import { glowing } from './interiorKit';
import { archHead, cutout, hollowed, type Shop } from './nightNorthKit';
import { chamber, crate, emptyRoom, furnish, pendant, quad, spread } from './nightSouthKit';
import { block, only, polygons, shade } from './partShapes';
import { bookcase, bookStack, bookTable, facedBook } from './plazaInterior';
import type { Spot } from './plazaStores';
import { facade, ring, roof } from './publicStreetKit';
import { downspout, type BuildingBlock } from './storefrontKit';

const [X0, X1, TOP] = [-8, 18, 26];
const BRICK = 0x7f4a3a;
const PAINT = 0x23282a;
const GOLD = 0xe8c987;
/** 店面的左右、門口的左右、上樓的門。 */
const FRONT: Spot = [-6.9, 12];
const MOUTH: Spot = [-0.5, 5.6];
const STAIR: Spot = [13.2, 16.9];
const HEAD = 8.9;
const WINDOWS = [-3.6, 5, 13.6];

const mass = massOf(X0, X1, TOP);

/** 店裡：三面到頂的書架、梯子、書桌，櫥窗裡封面朝外的新書與一盞讀書燈。 */
function interior({ parts, options }: Shop): void {
  const room = emptyRoom(options, 0xb00c);
  const { solid, lights, low, power, rng } = room;
  const { detail } = options;
  const [back, front, wood] = [-15, -0.8, 0x6f4a2c];
  chamber(room, [-7.6, 12.6, 0, 11.4], [back, front], 0x6a4a30, 0x9a8258, 0xcabfa2);
  const look = { base: 0.5, rows: 7, room: 1.12, thick: low ? 7 : 2.4, wood };
  solid.push(
    ...bookcase({ ...look, from: [-7.4, back + 0.6], to: [12.4, back + 0.6] }, rng),
    ...bookcase({ ...look, from: [-7.2, -4.2], to: [-7.2, back + 0.7] }, rng),
    ...bookcase({ ...look, from: [12.2, back + 0.7], to: [12.2, -4.2] }, rng),
    ...bookTable(-3.4, -8.6, 4.6, detail, rng),
    ...bookTable(8.2, -9.4, 4, detail, rng),
  );
  ladder(room, 2.2, 8.6, [back + 0.9, back + 3], 0x8a6238);
  // 櫥窗的台子：前排封面朝外，後排一疊一疊。
  for (const [from, to] of [[-6.7, -0.9], [6, 11.8]] as const) {
    solid.push(crate(from, to, 0, 1.92, -3, -0.62, 0x4f3a28));
    for (const x of spread(from + 0.6, to - 0.6, low ? 2 : 5)) {
      solid.push(facedBook(x, 1.93, -1.25, 0.95 + 0.35 * rng(), rng), bookStack(x + 0.4, 1.93, -2.3, 3 + Math.floor(rng() * 6), detail, rng));
    }
  }
  // 讀書燈：黃銅的桿子、綠玻璃罩。
  const [x, z] = [9.6, -2.1];
  solid.push(turned([[0.36, 0], [0.32, 0.08], [0.04, 0.14], [0.035, 1.7]], x, 1.93, z, 0xb08a48, room.sides), only(block(x - 0.62, x + 0.62, 3.5, 3.78, z - 0.24, z + 0.24, 0x2c6a45), 'front', 'left', 'right', 'up'));
  lights.push(glowing(polygons([quad(x - 0.56, x + 0.56, 3.38, 3.52, z + 0.2)], 0), dim([2.6, 1.7, 0.7], power)));
  const shades = [-4.4, 2.6, 9.4];
  for (const at of shades) {
    pendant(room, at, 8.3, -7.4, 0.62, 11.4, 0x2f5f47, [3.2, 2, 0.9]);
  }
  solid.push(chunk(3.6, 6.4, 0, 3.3, -13, -11.6, 0x54382a));
  furnish(parts, room, [
    ...shades.map((at) => ({ at: [at, 7.9, -7.4] as const, light: [2.1, 1.22, 0.5] as const, reach: 6.2 })),
    ...[-3.8, 8.9].map((at) => ({ at: [at, 7.6, -1.9] as const, light: [1.7, 1.02, 0.44] as const, reach: 3.8 })),
    { at: [2.5, 9.6, -13], light: [1, 0.58, 0.22], reach: 6 },
  ]);
}

function upstairs(shop: Shop): void {
  const { parts, low } = shop;
  const [y0, spring, crown] = [15.5, 20.7, 21.3];
  const lives: readonly Home[] = ['blind', 'lamp', 'dark'];
  parts.brick.push(facade(shop, [X0, X1, 13.6, 22.4], BRICK, WINDOWS.map((x) => [x - 1.65, x + 1.65, y0, crown] as const), 0.42));
  for (const [index, x] of WINDOWS.entries()) {
    const span: Spot = [x - 1.65, x + 1.65];
    flat(shop, { hole: [...span, y0, crown], life: lives[index] ?? 'dark', frame: 0x3a4a46, curtain: [0xd8c8a0, 0xc9b9a0, 0xa9b0a8][index] ?? 0xd8c8a0, tint: [[1, 1, 1], [1.05, 0.98, 0.86], [1, 1, 1]][index] as [number, number, number] });
    if (!low) {
      parts.brick.push(archHead(span[0], span[1], spring, crown, 0, 0.42, BRICK, 9));
      parts.trim.push(archCasing([span[0] + 0.12, span[1] - 0.12], [spring - 0.02, crown - 0.04], 0.2, -0.3, 0x3a4a46, 9));
    }
    // 兩圈立砌的拱磚、石頭的窗台。
    parts.brick.push(ring(shop, span, [spring, crown], 0.72, 0.06, [0x8c5442, 0x74402f, 0x9a5f4a, 0x84493a], [13, 5]));
    parts.stone.push(sill(shop, span, y0, 0xa89a82));
  }
  // 磚砌的簷口：一道凸線、一排往外疊的磚齒、上面三層線腳。
  parts.brick.push(cornice([X0, X1], [[0, 22.4], [0.16, 22.4], [0.16, 22.75], [0, 22.8]], shade(BRICK, 1.1)), facade(shop, [X0, X1, 22.4, 25.6], BRICK, [], 0));
  parts.brick.push(dentils(shop, [X0 + 0.5, X1 - 0.5], 0.92, [23.05, 23.95], 0.3, 0.42, shade(BRICK, 1.06)));
  parts.brick.push(cornice([X0, X1], [[0, 23.95], [0.34, 23.95], [0.34, 24.3], [0.5, 24.3], [0.5, 24.62], [0.12, 24.7], [0, 24.7]], [0x8a5140, 0x8a5140, 0x74412f, 0x935946, 0x6b4034, 0x6b4034]));
}

function build(shop: Shop): void {
  const { parts, low, options: { detail } } = shop;
  // 磚牆：樓下只剩兩邊與門旁邊的磚柱。
  parts.brick.push(facade({ ...shop, low: false }, [X0, X1, 0, 13.6], BRICK, [[...FRONT, 0, 11.3], [...STAIR, 0, 9.4]], 0.55));
  display(shop, [FRONT[0], -0.1], [MOUTH[0], -0.1], { panes: 2, sill: 1.95, glass: HEAD, paint: PAINT });
  display(shop, [MOUTH[1], -0.1], [FRONT[1], -0.1], { panes: 2, sill: 1.95, glass: HEAD, paint: PAINT });
  entry(shop, { mouth: MOUTH, door: [1, 4.1], deep: 3.4, head: HEAD, sill: 1.95, paint: PAINT, floor: [0xd9d2c0, 0x2c3330] });
  transom(shop, FRONT, [HEAD, 11.3], -0.3, PAINT, 6, true);
  fascia(shop, { text: 'BOOKS', box: [FRONT[0] - 0.3, FRONT[1] + 0.3, 11.5, 13.35], board: PAINT, ink: GOLD, height: 1.12, tracking: 0.55, lamps: [-3.6, 2.55, 8.7] });
  stairDoor(shop, STAIR, 0.95, 9.4, 0x2f4a44, 1127);
  interior(shop);
  upstairs(shop);
  // 翻開的書，掛在二樓兩扇窗之間的磚牆上：掛低了，跟車鏡頭從人行道上看過去會被它擋住車。
  const page: readonly Spot[] = [[0, -0.72], [0.5, -0.56], [1.3, -0.72], [1.3, 0.72], [0.5, 0.88], [0, 0.72]];
  blade(shop, 9.3, 17, 1.95, [[-1.42, -0.9], [1.42, -0.9], [1.42, 0.98], [-1.42, 0.98]], [PAINT, 0x14171a], () => [
    cutout(page, 0.03, 0xe0d6bc),
    cutout(page.map(([u, v]): Spot => [-u, v]).reverse(), 0.03, 0xcfc3a4),
    ...(low ? [] : [-0.36, -0.12, 0.12, 0.36].map((v) => polygons([quad(-1.12, -0.24, v - 0.035, v + 0.035, 0.045), quad(0.24, 1.12, v - 0.035, v + 0.035, 0.045)], 0x8a7a5a))),
  ]);
  const party: typeof parts.brick = [];
  roof(shop, party, { x0: X0, x1: X1, back: mass.back, front: 0, base: 0, top: TOP, deck: 23.6, color: COMMON_BRICK, cap: { height: 0.4, out: 0.16, color: 0x9a9184 }, sides: ['left', 'right', 'back'], tone: 0x8f8a80, units: [[4, -30, 6]], vents: [[-2, -18, 0.4], [12, -44, 0.5]] });
  parts.brick.push(...party);
  downspout(parts, X1 - 0.45, 0, 22.2, 0x3f3b36, detail);
}

const solids: readonly BuildingBlock[] = hollowed(mass, { x0: MOUTH[0], x1: MOUTH[1], top: HEAD, deep: 3.3 });

export const books: House = {
  build,
  blocks: [mass],
  solids,
  lights: [
    { at: [-3.7, 5.4, 0.45], facing: 180, size: [6, 6.6], color: 0xffb064, strength: 1.5 },
    { at: [8.8, 5.4, 0.45], facing: 180, size: [6, 6.6], color: 0xffb064, strength: 1.5 },
    { at: [2.55, 7.6, -1.7], facing: 'down', size: [1.6, 1.6], color: 0xffbe78, strength: 0.9 },
    { at: [2.55, 13.35 + LAMP_UP - 0.1, LAMP_OUT], facing: 'down', size: [13, 0.8], color: 0xffc27c, strength: 0.8 },
    { at: [2.55, 13.35 + LAMP_UP - 0.1, LAMP_OUT - 0.2], facing: 0, size: [13, 0.8], color: 0xffc27c, strength: 0.8 },
  ],
};
