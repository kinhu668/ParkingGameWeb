// 4-5 餐廳街南排：轉角的麵包店（BAKERY）。紅磚樓，樓上三間之間是磚壁柱、柱間一排小圓拱；女兒牆中間高起來，嵌著刻年份的石板；兩扇大窗各一頂條紋雨棚。
// 單位是英尺；朝 +Z 做（擺上街的時候整排轉 180 度，本地的 +x 是西邊，−x 那一頭是街角）。
import type { BufferGeometry } from 'three';
import { turned } from './alleyKit';
import { glowPanel } from './alleyWindows';
import { dim } from './cinemaKit';
import { awning, blade, chimney, COMMON_BRICK, cornice, display, fascia, flat, LAMP_OUT, LAMP_UP, massOf, sill, stepped, transom, type Home, type House } from './diningKit';
import { chunk, counter, pendantRow, shelving } from './diningRoomKit';
import { archHead, fanlight } from './mainSouthKit';
import { cutout, facet, oval, type Shop } from './nightNorthKit';
import { chamber, crate, emptyRoom, furnish, panelDoor, post, rail, slab, spread, type Room } from './nightSouthKit';
import { block, only, shade } from './partShapes';
import { cake } from './plazaInterior';
import type { Spot } from './plazaStores';
import { facade, footing, ring, roof } from './publicStreetKit';
import { lettering } from './signLetters';
import { downspout, type Opening } from './storefrontKit';

const [X0, X1, TOP] = [-138, -110, 26];
const BRICK = 0x9a5a42;
const STONE = 0xbdb096;
const PAINT = 0x2f3b38;
const WINDOWS = [[-136.4, -128], [-120, -111.6]] as const;
const DOOR: Spot = [-126, -122];
const [HEAD, SPRING, CROWN] = [10.6, 8.2, 10.2];
const PIERS = [-137.2, -128.5, -119.5, -110.8] as const;
const mass = massOf(X0, X1, TOP);
const CRUST = [0xb8783c, 0xc98f52, 0xa3622c, 0xd9ab6c] as const;

/** 層板上一排麵包：一個一個胖瘦、深淺不同，斜靠著。 */
function loaves({ solid, low, rng }: Room, [x0, x1]: Spot, y: number, z: number, long: number): void {
  for (const x of spread(x0, x1, Math.max(1, Math.round((x1 - x0) / (low ? 1.9 : 0.82)))).slice(0, -1)) {
    const [half, fat] = [long * (0.85 + 0.3 * rng()), (long > 0.6 ? 0.19 : 0.3) + 0.06 * rng()];
    solid.push(turned([[0.02, -half], [fat * 0.8, -half * 0.7], [fat, 0], [fat * 0.8, half * 0.7], [0.02, half]], 0, 0, 0, CRUST[Math.floor(rng() * CRUST.length)] ?? 0xb8783c, low ? 4 : 5).rotateX(Math.PI / 2 - 0.5).translate(x + 0.42, y + fat + half * 0.34, z));
  }
}

function interior({ parts, options }: Shop): void {
  const room = emptyRoom(options, 0xba4e);
  const { solid, lights, low, power, rng } = room;
  const { detail } = options;
  const [back, wood] = [-12, 0x8a6238];
  chamber(room, [X0 + 0.6, X1 - 0.6, 0, 11.4], [back, -0.75], 0x8f7a62, 0xd2b88a, 0xd8cdb2);
  const shelves = [2.2, 3.9, 5.6, 7.3];
  shelving(room, [-136.8, -119], shelves, 9, [back, back + 1.5], wood);
  for (const [row, y] of (low ? shelves.slice(1, 3) : shelves).entries()) {
    loaves(room, [-136.4, -119.6], y, back + 0.8, row % 2 === 0 ? 0.82 : 0.44);
  }
  counter(room, [-134, -121], [-8.2, -6.6], 3.4, 0x6f5136, 0xd2c6ac);
  // 東牆的架子：一籃一籃的長棍。
  for (const z of low ? [-6] : [-9, -6.4, -3.8]) {
    solid.push(crate(X0 + 0.7, X0 + 2, 0, 2.2, z - 0.9, z + 0.9, 0x8f6a42));
    for (let stick = 0; stick < (low ? 3 : 7); stick += 1) {
      const lean = (rng() - 0.5) * 0.36;
      solid.push(turned([[0.02, 0], [0.13, 0.2], [0.14, 1.7], [0.02, 2]], 0, 0, 0, CRUST[stick % 4] ?? 0xb8783c, 5).rotateX(lean).translate(X0 + 1.1 + 0.6 * rng(), 1.5, z - 0.6 + 0.18 * stick));
    }
  }
  // 櫥窗：高低不同的蛋糕架、一盤一盤的小麵包。
  for (const [from, to] of WINDOWS) {
    solid.push(crate(from + 0.1, to - 0.1, 0, 2.3, -2.9, -0.7, 0xa98a62));
    for (const [index, x] of spread(from + 1.1, to - 1.1, low ? 1 : 3).entries()) {
      const high = 0.25 + 0.55 * (index % 2);
      solid.push(turned([[0.36, 0], [0.06, 0.08], [0.06, high], [0.66, high + 0.02], [0.66, high + 0.08], [0.01, high + 0.08]], x, 2.3, -1.6, 0xe0d8c6, room.sides));
      solid.push(...cake(x, 2.38 + high, -1.6, 0.5, ([[0xe8dcc6, 0xa8302c], [0x5a3626, 0xe0c8a0], [0xe6c0b4, 0xb04050], [0xd9b878, 0x6a3a24]] as const)[index % 4] ?? [0xe8dcc6, 0xa8302c], detail));
    }
  }
  // 後面的大烤箱：三層玻璃門，透著爐火。
  solid.push(chunk(-117.6, -112, 0, 7.4, back, back + 2.4, 0xa09a8c));
  for (const y of [1, 3, 5]) {
    solid.push(slab(-117.3, -112.3, y, y + 1.8, back + 2.4, back + 2.5, 0x6d685e), slab(-116.8, -112.8, y + 1.5, y + 1.62, back + 2.5, back + 2.64, 0xd0ccc0));
    lights.push(glowPanel(-116.8, -112.8, y + 0.3, y + 1.35, back + 2.52, dim([1.5, 0.52, 0.12], power), dim([0.7, 0.22, 0.05], power)));
  }
  const lamps = [-133, -128.6, -123.4, -116];
  pendantRow(room, lamps, 7.8, -6.4, 0.55, 11.4, 0xe0d8c8, [3.6, 2.2, 0.95]);
  furnish(parts, room, [
    ...lamps.map((x) => ({ at: [x, 7.5, -6.2] as const, light: [2, 1.28, 0.58] as const, reach: 4.6 })),
    ...WINDOWS.map(([from, to]) => ({ at: [(from + to) / 2, 7.6, -1.8] as const, light: [1.5, 0.98, 0.46] as const, reach: 4 })),
  ]);
}

function upstairs(shop: Shop): void {
  const { parts, low, options } = shop;
  const [y0, y1, half] = [15.9, 20.6, 1.7];
  const xs = [-132.85, -124, -115.15];
  parts.brick.push(facade(shop, [X0, X1, 14.6, 23.2], BRICK, xs.map((x): Opening => [x - half, x + half, y0, y1]), 0.42));
  const lives: readonly Home[] = ['blind', 'lamp', 'lamp'];
  for (const [index, x] of xs.entries()) {
    flat(shop, { hole: [x - half, x + half, y0, y1], life: lives[index] ?? 'dark', frame: PAINT, tint: [1, 0.96, 0.88], ...(index === 1 ? { curtain: 0xc8b890 } : {}) });
    parts.stone.push(sill(shop, [x - half, x + half], y0, STONE), slab(x - half - 0.4, x + half + 0.4, y1, y1 + 0.62, 0, 0.09, STONE));
  }
  const relief = shade(BRICK, 1.08);
  for (const x of PIERS) {
    parts.brick.push(slab(x - 0.8, x + 0.8, 14.9, 23.2, 0, 0.34, relief));
  }
  // 壁柱之間往外挑的一排小圓拱，再上去是一層一層疊出來的磚。
  for (const [index, x] of PIERS.slice(0, -1).entries()) {
    const [from, to] = [x + 0.8, (PIERS[index + 1] ?? x) - 0.8];
    const cells = spread(from, to, low ? 3 : 6);
    for (const [at, left] of cells.slice(0, -1).entries()) {
      const right = cells[at + 1] ?? left;
      const bay: Spot = [left + 0.14, right - 0.14];
      parts.brick.push(archHead(bay, 21.75, 22.4, 0.32, 0.32, relief, low ? 3 : 7), post(left, left + 0.14, 21.3, 22.4, 0, 0.32, relief), post(right - 0.14, right, 21.3, 22.4, 0, 0.32, relief));
    }
    parts.brick.push(rail(from, to, 22.4, 23.2, 0, 0.32, relief));
  }
  parts.brick.push(cornice([X0, X1], [[0.34, 23.2], [0.5, 23.2], [0.5, 23.55], [0.68, 23.55], [0.68, 23.9], [0.44, 23.9], [0, 23.92]], [relief, relief, shade(BRICK, 0.9), shade(BRICK, 1.12), shade(BRICK, 0.9), shade(BRICK, 0.8)]));
  // 中間高起來的一段，嵌著刻年份的石板。
  stepped(parts.brick, parts.stone, 23.2, [[X0, X1, 24.3], [-129.6, -118.4, 26]], BRICK, STONE);
  parts.stone.push(slab(-126.4, -121.6, 24.6, 25.94, 0, 0.12, shade(STONE, 1.08)));
  parts.letters.push(lettering('1908', { x: -124, y: 24.86, z: 0.15, height: 0.78, depth: 0, color: 0x5d5242, tracking: 0.24 }, options.detail));
}

/** 街角那一面：普通的磚、三扇窗，磚上褪色的一塊舊白漆。 */
function corner(shop: Shop): void {
  facet(shop, [X0, -46], [X0, 0], (face, width) => {
    face.parts.stone.push(...footing(face, [-width / 2, width / 2, 1.6], 0, 0.08, 0x8f877a));
    for (const [index, x] of [-14, -2, 11].entries()) {
      flat({ ...face, low: true }, { hole: [x - 1.6, x + 1.6, 15.9, 20.6], life: index === 1 ? 'lamp' : 'dark', frame: PAINT });
      face.parts.stone.push(slab(x - 2, x + 2, 15.56, 15.9, 0, 0.24, STONE), slab(x - 2, x + 2, 20.6, 21.2, 0, 0.12, STONE));
    }
  });
}

function build(shop: Shop): void {
  const { parts, low, options: { detail } } = shop;
  parts.brick.push(facade({ ...shop, low: false }, [X0, X1, 0, 14.6], BRICK, [...WINDOWS.map(([a, b]): Opening => [a, b, 0, HEAD]), [...DOOR, 0, CROWN]], 0.55));
  for (const [a, b] of [[X0, WINDOWS[0][0]], [WINDOWS[0][1], DOOR[0]], [DOOR[1], WINDOWS[1][0]], [WINDOWS[1][1], X1]] as const) {
    parts.stone.push(...footing(shop, [a, b, 1.6], -0.5, 0.08, 0x8f877a));
  }
  for (const [a, b] of WINDOWS) {
    display(shop, [a, -0.1], [b, -0.1], { panes: 3, sill: 2.3, glass: 8.6, paint: PAINT });
    transom(shop, [a, b], [8.6, HEAD], -0.3, PAINT, 6, false);
    awning(shop, { x0: a - 0.4, x1: b + 0.4, wall: [11.5, 0.06], edge: [9.9, 3.4], valance: 0.55, stripe: 0.72, colors: [0xe0d8c2, 0x9a4a38], scalloped: true });
  }
  // 圓拱的門，上面是扇形窗。
  parts.brick.push(archHead(DOOR, SPRING, CROWN, 0, 0.55, BRICK, low ? 5 : 13), ring(shop, DOOR, [SPRING, CROWN - 0.04], 0.66, 0.1, [0xa8664c, 0x8f523c, 0xb0705a], [15, 5]));
  parts.stone.push(slab(-124.28, -123.72, CROWN - 0.14, CROWN + 0.86, 0.02, 0.2, STONE));
  fanlight(parts, DOOR, SPRING, CROWN - SPRING - 0.06, -0.5, PAINT, detail);
  panelDoor(parts, DOOR, SPRING - 0.1, -0.5, PAINT, DOOR[0] + 0.5);
  parts.stone.push(only(block(...DOOR, 0, 0.12, -0.9, 0, 0xa09a86), 'up', 'front'));
  interior(shop);
  fascia(shop, { text: 'BAKERY', box: [-131.6, -116.4, 12.25, 14.25], board: 0xd8ccb0, ink: 0x7a3a28, height: 1.2, tracking: 0.55, lamps: [-129, -124, -119] });
  // 一個扭結麵包：兩個圈與下面的一道彎。
  blade(shop, -110.7, 10.9, 1.95, spread(0, Math.PI * 2, low ? 10 : 24).slice(0, -1).map((angle): Spot => [1.15 * Math.cos(angle), 1.15 * Math.sin(angle)]), [0xd8ccb0, 0x7a3a28], () => [
    ...[-0.36, 0.36].flatMap((x, side) => [cutout(oval(x, 0.12, 0.5, 0.52, 0, 360, low ? 8 : 18).slice(0, -1), 0.03 + side * 0.012, 0x9a5a2c), cutout(oval(x, 0.14, 0.26, 0.28, 0, 360, low ? 8 : 14).slice(0, -1), 0.054 + side * 0.012, 0xd8ccb0)]),
    cutout(oval(0, -0.42, 0.52, 0.2, 0, 360, low ? 8 : 16).slice(0, -1), 0.08, 0x9a5a2c),
  ]);
  upstairs(shop);
  corner(shop);
  const party: BufferGeometry[] = [];
  roof(shop, party, { x0: X0, x1: X1, back: mass.back, front: -0.9, base: 0, top: 24.3, deck: 22.8, color: COMMON_BRICK, cap: { height: 0.3, out: 0.06, color: 0x9a9184 }, sides: ['left', 'right', 'back'], tone: 0xa39c8f, units: [[-118, -36, 6]], vents: [[-133, -40, 0.5]] });
  party.push(only(block(X0, X1, 0, 23.2, -1, 0, BRICK), 'left', 'right'));
  parts.brick.push(...party);
  // 烤爐的大煙囪。
  chimney(shop, -128, -15, 23, 32, 0x8f5a44);
  downspout(parts, X0 + 0.6, 0, 21, 0x4a4038, detail);
}

export const bakery: House = {
  build,
  blocks: [mass],
  solids: [mass],
  lights: [
    ...WINDOWS.map(([a, b]) => ({ at: [(a + b) / 2, 5.6, 0.45] as const, facing: 180, size: [7.8, 6.4] as const, color: 0xffb468, strength: 1.4 })),
    { at: [-124, 4.75, 0.45], facing: 180, size: [2.8, 7.7], color: 0xffb468, strength: 0.5 },
    { at: [-124, 14.25 + LAMP_UP - 0.1, LAMP_OUT], facing: 'down', size: [10.8, 0.8], color: 0xffc27c, strength: 0.7 },
    { at: [-124, 14.25 + LAMP_UP - 0.1, LAMP_OUT - 0.2], facing: 0, size: [10.8, 0.8], color: 0xffc27c, strength: 0.7 },
  ],
};
