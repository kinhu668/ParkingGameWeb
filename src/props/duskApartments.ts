// 2-4 坡街北側的四棟公寓（duskHomes.ts）：赤陶色的磚樓、淡黃的灰泥樓、最大的焦橘色樓、玫瑰色的裝飾藝術樓。
// 四個年代、四種凸窗與簷口；每一棟的牆腳順著坡往下長，低的那一頭多出一整層。單位是英尺，座標見 duskKit.ts。
import { Vector3 } from 'three';
import { createRng } from '../core/rng';
import {
  along,
  archHead,
  archWindow,
  barredWindow,
  bayWindow,
  behind,
  blockOf,
  casing,
  cornice,
  courseLine,
  doorwayAt,
  flank,
  flatWindow,
  floorsOf,
  garage,
  garageAt,
  hangingLantern,
  holeOf,
  homeOf,
  homeWindow,
  houseShell,
  ironBalcony,
  ironEscape,
  JAMB,
  jambs,
  ledge,
  lid,
  lintel,
  lotOn,
  masonry,
  porch,
  raised,
  steps,
  under,
  voussoirs,
  type Glazing,
  type Street,
} from './duskKit';
import { glowing } from './interiorKit';
import { circle, molding, relief, reveals } from './northKit';
import { bar, block, only, polygons, shade } from './partShapes';
import { post, rail, slab, spread, thin, timberDoor, wallLantern, type Spot } from './plazaStores';
import { addressPlate, downspout, electricalBox, glassDoor, hoseBib, louver, roofVent, skylight, stain, wall, type BuildingBlock, type Opening } from './storefrontKit';
import { shrub } from './foliage';

// ── 赤陶色的磚樓（1912 年）─────────────────────────────────────────────────

const CREAM = 0xeadfc6;

/** 三層樓加上石頭牆腳：兩排斜面的木凸窗、托座很密的簷口、低的那一頭是石拱的大門；右邊兩排窗前面一座鐵梯。 */
export function terracotta(street: Street): BuildingBlock {
  const { parts, sill, detail } = street;
  const lot = lotOn(street, -62, -12, 42);
  const { x0, x1, foot, top } = lot;
  const rng = createRng(0x3202);
  const [brick, stone] = [0xb8674a, 0xcfc3a8];
  const storey = 9.7;
  const floors = floorsOf(top - 3, storey, 3);
  const [first = 0, second = 0, third = 0] = floors;
  const sashes: Glazing = { frame: 0x4a2f28, kind: 'hung' };
  houseShell(street, lot, { skin: 'brick', color: shade(brick, 0.86), roof: 0x9a8f82, cap: { height: 0.3, out: 0.1, color: 0xb7ab93 }, parapet: 2.6 });

  // 牆腳：石塊一皮一皮，順著坡往下長；開口的上下緣都在皮縫上。
  const tall = 1.2;
  const line = (y: number): number => courseLine(first, tall, y);
  const arch = doorwayAt(street, -60.2, -54.6, 0);
  const entry = { ...arch, head: line(Math.min(arch.level + 10.4, first - 1.4)) };
  const cars = garageAt(street, -35, 7.4);
  const parking = { ...cars, head: line(cars.head) };
  const room = doorwayAt(street, -46.6, -43.2, 7);
  const store = { ...room, head: line(room.head) };
  const grilles: readonly Opening[] = [
    [-53, -50.4, line(first - 5), line(first - 2.4)],
    [-49.6, -47.8, line(first - 5), line(first - 2.4)],
    [-21.4, -18.2, line(first - 3.6), line(first - 1.2)],
  ];
  parts.stucco.push(...masonry([x0, x1, foot, first], 0, stone, [entry, parking, store].map(holeOf).concat(grilles), [detail === 'low' ? 5 : 2.6, tall], createRng(0x2412)));
  for (const opening of grilles) {
    parts.stucco.push(reveals(opening, 0, 0.5, shade(stone, 0.85)));
    barredWindow(street, opening, { frame: 0x39332e, kind: 'hung' }, homeOf(rng, 0.5), rng);
  }
  parts.stone.push(...ledge([[x0, 0], [x1, 0]], [[0, first - 0.62], [0.24, first - 0.5], [0.24, first - 0.3], [0.44, first - 0.16], [0.44, first + 0.06], [0, first + 0.24]], CREAM));

  // 大門：石拱、往裡退的門廳、兩扇橡木門、信箱與吊著的燈籠。
  const span: Spot = [entry.x0, entry.x1];
  const spring = entry.head - (entry.x1 - entry.x0) / 2;
  parts.stone.push(archHead(span, spring, entry.head, 0, JAMB, CREAM, detail), voussoirs(span, spring, entry.head - 0.06 - spring, 0.95, 0, CREAM, 11), ...jambs([entry.x0, entry.x1, entry.level, spring], JAMB, CREAM));
  parts.stone.push(...[entry.x0 - 0.42, entry.x1 + 0.42].map((x) => slab(x - 0.52, x + 0.52, spring - 0.36, spring, 0, 0.26, CREAM)));
  porch(street, entry, 3.6, { walls: 0xd9c7a2, dado: 0x7a5a42, floor: 0x7d746a }, [2.5, 1.65, 0.88], { spring });
  steps(street, entry, 0, 0xbdb29b);
  const middle = (entry.x0 + entry.x1) / 2;
  raised(parts, entry.level, (local) => {
    timberDoor(local, middle - 2, middle, 7, -3.4, 0x6f4326, middle - 0.25, detail);
    timberDoor(local, middle, middle + 2, 7, -3.4, 0x6f4326, middle + 0.25, detail);
    local.matte.push(slab(middle - 2.2, middle + 2.2, 7, 7.3, -3.6, -3.3, 0x6f4326), ...[-2.2, 2].map((dx) => post(middle + dx, middle + dx + 0.2, 0, 7, -3.6, -3.3, 0x6f4326)));
    // 左邊牆上的一排銅信箱。
    local.steel.push(...[3.9, 4.75].flatMap((y) => [-2.6, -1.95, -1.3].map((z) => only(block(entry.x0, entry.x0 + 0.08, y, y + 0.74, z, z + 0.56, 0xb89a5e), 'right', 'front', 'up'))));
  });
  hangingLantern(street, middle, entry.head - 2.6, -1.5, entry.head);

  // 儲藏室的鐵門、電表與水龍頭、車庫。
  parts.stucco.push(reveals(holeOf(store), 0, 0.8, shade(stone, 0.85)));
  steps(street, store, 0, 0xa59c8a, 0.8);
  parts.trim.push(slab(store.x0, store.x1, store.level, store.head, -0.85, -0.72, 0x5b4a3c), ...spread(store.x0 + 0.2, store.x1 - 0.2, 4).slice(1).map((x) => thin(detail, post, x - 0.72, x - 0.08, store.level + 0.3, store.head - 0.3, -0.72, -0.64, 0x6a5747)));
  garage(street, parking, { paint: 0x73503a, jamb: shade(stone, 0.9), kind: 'boards' });
  raised(parts, sill(-41.2) + 1.6, (local) => {
    electricalBox(local, -41.2, 1.2, 0, 5.4, 'elbow');
    electricalBox(local, -39.7, 1.2, 0, 5.4, 'elbow');
  });
  raised(parts, sill(-23.4), (local) => hoseBib(local, -23.4, 0));
  addressPlate(parts, 1124, -53.6, entry.level + 5.6, 0.02);

  // 樓上：磚牆上的單扇窗與兩座凸窗中間的小浴室窗。
  const singles = [[-59.2, -56], [-22.4, -19.2], [-17, -13.8]] as const;
  const openings = floors.flatMap((floor): Opening[] => [...singles.map(([a, b]): Opening => [a, b, floor + 2.55, floor + storey - 1.55]), [-38.5, -36.5, floor + 4.4, floor + storey - 1.55]]);
  const bays = [-45, -30].map((x): Spot[] => [[x - 5.2, 0], [x - 2.75, 2.9], [x + 2.75, 2.9], [x + 5.2, 0]]);
  parts.brick.push(wall([x0, x1, first, top], 0, brick, [...openings, ...bays.map((plan) => behind(plan, first, top - 3))], 0.52));
  for (const opening of openings) {
    homeWindow(street, opening, -0.42, sashes, homeOf(rng), rng);
    lintel(parts, opening, CREAM, detail);
  }
  for (const plan of bays) {
    bayWindow(street, { plan, windows: [1, 2, 1], skin: 'trim', color: CREAM, trim: 0xf2e9d4, glazing: sashes, drop: 1.15 }, floors, storey, rng);
    parts.gravel.push(lid(plan, top - 0.06, 0x9a8f82));
  }
  const front: readonly Spot[] = [[x0, 0], ...bays.flat(), [x1, 0]];
  cornice(street, front, top, { color: 0xf0e6cf, frieze: shade(CREAM, 0.95), out: 2.6, wide: 0.42, pitch: 1.55 });
  // 兩側的轉角石，一長一短；西邊高出咖啡店的那一截繞過轉角。
  const quoins = spread(first + 0.3, top - 3.1, 22);
  const cafe = sill(-79) + 24;
  parts.stone.push(...quoins.slice(1).flatMap((high, index) => {
    const [low, wide] = [(quoins[index] ?? high) + 0.03, index % 2 === 0 ? 1.5 : 1];
    return [
      low > cafe + 0.6 ? only(block(x0 - 0.1, x0 + wide, low, high - 0.03, wide - 2.5, 0.1, CREAM), 'front', 'left', 'right', 'up', 'down') : thin(detail, slab, x0, x0 + wide, low, high - 0.03, 0, 0.1, CREAM),
      thin(detail, slab, x1 - wide, x1, low, high - 0.03, 0, 0.1, CREAM),
    ];
  }));
  ironEscape(street, [-23.9, -12.7], [second, third], top);
  raised(parts, sill(-61.4), (local) => downspout(local, -61.3, 0.1, top - 3 - sill(-61.4), 0x7d4a36, detail));

  // 西邊的側牆高出咖啡店 26 ft：一層一排小窗、通風口。
  flank(street, lot, 'left', cafe, (side) => {
    for (const floor of [second - 1.5, third - 1]) {
      for (const [a, b] of [[7, 9.6], [18.5, 21.7], [24, 27.2], [36, 38.6]] as const) {
        flatWindow(side, [a, b, floor + 2.6, floor + 7.6], 0xd8ccb2, homeOf(rng));
      }
    }
    louver(side.parts, 13.4, third + 3.4, 0, 1.6, 1.6, 0x8d8a80, detail);
  });
  roofVent(parts, -50, top - 2.6, -12, 0.4, detail);
  roofVent(parts, -22, top - 2.6, -20, 0.5, detail);
  skylight(parts, -37, top - 2.6, -26);
  parts.stains.push(stain(-52, 14, first - 0.7, detail === 'low' ? 4 : 10, 3.4, 0, 2402), stain(-16, 6, first - 0.7, 4, 2, 0, 2403));
  return blockOf(lot);
}

// ── 焦橘色的大樓（1908 年）─────────────────────────────────────────────────

/** 四層樓：兩端各一座方的凸窗，中間一座三層的鐵梯；大門是白大理石的門框、銅名牌與兩盞壁燈，低的那一頭是磚牆腳與車庫。 */
export function burntOrange(street: Street): BuildingBlock {
  const { parts, sill, detail, lampsLit } = street;
  const lot = lotOn(street, 26, 78, 44);
  const { x0, x1, foot, top } = lot;
  const rng = createRng(0x2404);
  const [body, trim, brick] = [0xb97c58, 0xe6dac2, 0x8a5342];
  const marble = 0xd9d3c8;
  const storey = 9.3;
  const floors = floorsOf(top - 2.4, storey, 4);
  const [first = 0, second = 0, third = 0, fourth = 0] = floors;
  const sashes: Glazing = { frame: 0x2f3d38, kind: 'hung' };
  houseShell(street, lot, { skin: 'stucco', color: shade(body, 0.8), roof: 0x8f8b82, cap: { height: 0.3, out: 0.1, color: 0xb9ad96 }, parapet: 2.4 });

  // 牆腳：深紅的磚，上緣一道石線；車庫在低的那一頭。
  const parking = garageAt(street, 31, 6.9);
  const lobby = doorwayAt(street, 48.4, 55.6, 9.6, 0.3);
  const cellar: Opening = [43.4, 46, first - 3.4, first - 1.2];
  parts.brick.push(wall([x0, lobby.x0, foot, first], 0, brick, [holeOf(parking), cellar], 0.02), reveals(cellar, 0, 0.5, brick), wall([lobby.x1, x1, foot, first], 0, brick));
  barredWindow(street, cellar, sashes, homeOf(rng, 0.3), rng);
  for (const [a, b] of [[x0, lobby.x0 - 1.3], [lobby.x1 + 1.3, x1]] as const) {
    parts.stone.push(...ledge([[a, 0], [b, 0]], [[0, first - 0.5], [0.2, first - 0.4], [0.34, first - 0.2], [0.34, first + 0.05], [0, first + 0.22]], trim));
  }
  garage(street, parking, { paint: 0x3d4a44, jamb: shade(brick, 0.8), kind: 'panels' });
  parts.stone.push(slab(parking.x0 - 0.5, parking.x1 + 0.5, parking.head, parking.head + 0.5, 0, 0.12, trim));

  // 一樓以上的牆：兩側凸窗底下的兩排窗，中間兩排窗；大門佔掉一樓中間。
  const pairs = [[29.2, 32.4], [34.4, 37.6], [39.6, 42.8], [61.2, 64.4], [66.4, 69.6], [71.6, 74.8]] as const;
  const middles = [[46.6, 50], [54, 57.4]] as const;
  const [sillUp, headUp] = [2.5, storey - 1.6];
  const openings = [
    ...pairs.filter(([, b]) => first + sillUp > sill(b) + 1).map(([a, b]): Opening => [a, b, first + sillUp, first + headUp]),
    ...[second, third, fourth].flatMap((floor) => middles.map(([a, b]): Opening => [a, b, floor + sillUp, floor + headUp])),
  ];
  const portal: Opening = [lobby.x0, lobby.x1, first, lobby.head];
  const area: Opening = [x0, x1, first, top];
  parts.stucco.push(wall(area, 0, body, [...openings, portal], 0.02));
  for (const opening of openings) {
    parts.stucco.push(reveals(opening, 0, 0.45, body));
    homeWindow(street, opening, -0.34, sashes, homeOf(rng), rng);
    casing(parts, opening, trim, detail);
  }

  // 大門：大理石的門框、柱子與門楣，裡面亮著燈的大理石門廳。
  const [a, b, deep] = [lobby.x0, lobby.x1, 4.4];
  porch(street, lobby, deep, { walls: 0xe6ddcb, dado: 0xa3978a, floor: 0x8a847c }, [2.6, 1.8, 1]);
  steps(street, { ...lobby, x0: a - 0.9, x1: b + 0.9, bottom: under(sill, a - 0.9, b + 0.9) }, 0.55, marble, 0.55);
  parts.enamel.push(
    ...[a - 0.95, b].flatMap((x) => [
      post(x, x + 0.95, lobby.level + 0.8, lobby.head - 0.5, 0, 0.06, shade(marble, 0.94)),
      slab(x, x + 0.95, lobby.level, lobby.level + 0.8, 0, 0.62, shade(marble, 0.94)),
      thin(detail, post, x + 0.08, x + 0.87, lobby.level + 0.8, lobby.head - 0.5, 0.06, 0.42, marble),
      slab(x - 0.04, x + 0.99, lobby.head - 0.5, lobby.head, 0, 0.58, shade(marble, 1.04)),
    ]),
    ...ledge([[a - 1.1, 0], [b + 1.1, 0]], [[0.3, lobby.head], [0.3, lobby.head + 0.9], [0.46, lobby.head + 0.96], [0.9, lobby.head + 1.3], [0.9, lobby.head + 1.46], [0, lobby.head + 1.6]], marble),
    reveals([a, b, lobby.level, lobby.head], 0, JAMB, marble),
  );
  parts.trim.push(relief(circle(0.62, detail === 'low' ? 6 : 14), [(a + b) / 2, lobby.head + 0.48], 0.31, 0.22, trim));
  const center = (a + b) / 2;
  raised(parts, lobby.level, (local) => {
    timberDoor(local, center - 2.1, center, 7.4, -deep + 0.2, 0x3c2a20, center - 0.25, detail);
    timberDoor(local, center, center + 2.1, 7.4, -deep + 0.2, 0x3c2a20, center + 0.25, detail);
    local.matte.push(slab(center - 2.4, center + 2.4, 7.4, 7.75, -deep, -deep + 0.34, 0x3c2a20), ...[-2.4, 2.1].map((dx) => post(center + dx, center + dx + 0.3, 0, 7.4, -deep, -deep + 0.34, 0x3c2a20)));
    // 名牌：一片銅板，兩排小牌子與電鈴。
    local.steel.push(slab(b + 0.24, b + 0.78, 3.9, 5.7, 0.42, 0.48, 0xb89a5e), ...spread(4.05, 5.5, 6).map((y) => thin(detail, slab, b + 0.3, b + 0.6, y, y + 0.15, 0.48, 0.5, 0xe4d9b8)));
    for (const x of [a - 1.75, b + 1.75]) {
      wallLantern(local, x, 5.6, 0.02, lampsLit, detail);
    }
  });
  hangingLantern(street, center, lobby.head - 2.7, -2, lobby.head, 0.42);
  addressPlate(parts, 1152, center, lobby.head + 1.75, 0.1);

  // 方的凸窗：二樓到四樓，三面都有窗；簷口繞著它們走。
  const bays = [36, 68].map((x): Spot[] => [[x - 5.6, 0], [x - 5.6, 3], [x + 5.6, 3], [x + 5.6, 0]]);
  for (const plan of bays) {
    bayWindow(street, { plan, windows: [1, 3, 1], skin: 'stucco', color: shade(body, 1.04), trim, glazing: sashes }, [second, third, fourth], storey, rng);
    parts.gravel.push(lid(plan, top - 0.06, 0x8f8b82));
  }
  const front: readonly Spot[] = [[x0, 0], ...bays.flat(), [x1, 0]];
  cornice(street, front, top, { color: trim, frieze: body, out: 2.3, wide: 0.7, pitch: 2.8 });
  // 飾帶：托座中間一塊一塊的方鑲板。
  along(street, [41.6, 0], [62.4, 0], (side, length) => {
    side.parts.trim.push(...spread(0, length, 9).slice(1).map((x) => thin(detail, slab, x - 1.9, x - 0.4, top - 2.4, top - 1.4, 0.06, 0.16, shade(body, 0.8))));
  });
  parts.trim.push(molding([[41.6, 0], [62.4, 0]], [[0, second - 0.3], [0.2, second - 0.24], [0.2, second + 0.06], [0, second + 0.16]], trim));
  ironEscape(street, [45.4, 58.6], [second, third, fourth], top);

  raised(parts, sill(27.6), (local) => downspout(local, 27, 0, top - 3 - sill(27.6), 0x9b5f38, detail));
  raised(parts, sill(43) + 0.2, (local) => {
    electricalBox(local, 44, 1.1, 0, 4.4, 'elbow');
  });
  raised(parts, sill(58.8), (local) => hoseBib(local, 58.8, 0));
  flank(street, lot, 'left', sill(7) + 38, (side) => {
    for (const [from, to] of [[9, 12], [22, 25], [35, 38]] as const) {
      flatWindow(side, [from, to, fourth + 2.6, fourth + 7.4], 0xd8ccb2, homeOf(rng));
    }
  });
  skylight(parts, 52, top - 2.4, -22);
  roofVent(parts, 36, top - 2.4, -14, 0.45, detail);
  roofVent(parts, 70, top - 2.4, -30, 0.45, detail);
  parts.stains.push(stain(52, 20, second - 0.4, detail === 'low' ? 4 : 10, 3, 0, 2404));
  return blockOf(lot);
}

// ── 淡黃的灰泥樓（1925 年）─────────────────────────────────────────────────

/** 三層樓：淺淺的弓形窗、樓梯間高低錯開的拱窗、很深的簷口；大門是拱形的石門框，兩旁各一盞壁燈，牆上爬著九重葛。 */
export function paleYellow(street: Street): BuildingBlock {
  const { parts, sill, detail, lampsLit } = street;
  const low = detail === 'low';
  const lot = lotOn(street, -12, 26, 38);
  const { x0, x1, foot, top } = lot;
  const rng = createRng(0x2403);
  const [body, trim, base] = [0xf6dca3, 0xf5ead6, 0xd3ba90];
  const storey = 9.6;
  const [first = 0, second = 0, third = 0] = floorsOf(top - 2.9, storey, 3);
  const steel: Glazing = { frame: 0x33493d, kind: 'steel' };
  houseShell(street, lot, { skin: 'stucco', color: shade(body, 0.84), roof: 0xa39a8a, cap: { height: 0.3, out: 0.1, color: 0xc2b496 }, parapet: 2.6 });

  // 牆腳：灰泥畫成一皮一皮的石頭；低的那一頭是儲藏室的兩扇門與鐵窗。
  const lobby = doorwayAt(street, 14.4, 20, 10);
  const tall = 1.15;
  const door = doorwayAt(street, -10.6, -6, 6.8);
  const store = { ...door, head: courseLine(first, tall, door.head) };
  const grilles: readonly Opening[] = [[-3.4, -0.8, first - 3 * tall, first - tall], [1.8, 4.4, first - 3 * tall, first - tall]];
  parts.stucco.push(...masonry([x0, lobby.x0, foot, first], 0, base, [holeOf(store), ...grilles], [80, tall], rng), ...masonry([lobby.x1, x1, foot, first], 0, base, [], [80, tall], rng), reveals([store.x0, store.x1, store.bottom, store.head], 0, 0.8, base));
  for (const opening of grilles) {
    parts.stucco.push(reveals(opening, 0, 0.5, base));
    barredWindow(street, opening, steel, homeOf(rng, 0.4), rng);
  }
  steps(street, store, 0, 0xa59c8a, 0.8);
  const half = (store.x0 + store.x1) / 2;
  parts.trim.push(
    slab(store.x0, store.x1, store.level, store.head, -0.8, -0.7, 0x4d5c4c),
    thin(detail, post, half - 0.09, half + 0.09, store.level, store.head, -0.7, -0.62, 0x3f4c40),
    ...[store.x0, half].flatMap((x) => [0.8, 4.6].map((y) => thin(detail, slab, x + 0.35, x + 1.95, store.level + y, store.level + y + 1.5, -0.7, -0.62, 0x586957))),
  );
  parts.stone.push(...[[x0, lobby.x0 - 1], [lobby.x1 + 1, x1]].flatMap(([a = 0, b = 0]) => ledge([[a, 0], [b, 0]], [[0, first - 0.4], [0.26, first - 0.3], [0.26, first - 0.04], [0, first + 0.1]], trim)));

  // 樓上：左邊一樓一面大拱窗，上面兩層各兩扇落地窗與小鐵陽台；中間是樓梯間的窗，高度錯開半層。
  const [left, right] = [-10, -3.6];
  const arched: Opening = [left, right, first + 2, first + storey - 1];
  const french = [second, third].flatMap((floor) => [[-9.8, -7.3], [-6.3, -3.8]].map(([a = 0, b = 0]): Opening => [a, b, floor + 0.6, floor + storey - 1.8]));
  const stairs: readonly Opening[] = [[1.8, 5.4, second - 3.6, second + 4.2], [1.8, 5.4, third - 3.6, third + 4.6]];
  const portal: Opening = [lobby.x0, lobby.x1, first, lobby.head];
  // 大門上面的弓形窗：六片，中間四片有窗。
  const center = (lobby.x0 + lobby.x1) / 2;
  const bow = spread(-1, 1, 6).map((t): Spot => [center + 5.4 * t, 2.5 * Math.sqrt(1 - 0.86 * t * t) - 2.5 * Math.sqrt(0.14)]);
  const plan: readonly Spot[] = [[center - 5.4, 0], ...bow.slice(1, -1), [center + 5.4, 0]];
  parts.stucco.push(wall([x0, x1, first, top], 0, body, [arched, ...french, ...stairs, portal, behind(plan, second, top - 2.9)], 0.02));
  for (const opening of [arched, ...stairs]) {
    archWindow(street, opening, 0.5, { glazing: steel, body, trim }, homeOf(rng, 0.55), rng);
  }
  for (const opening of french) {
    parts.stucco.push(reveals(opening, 0, 0.55, body));
    homeWindow(street, opening, -0.45, steel, homeOf(rng, 0.45), rng);
    parts.trim.push(thin(detail, slab, opening[0] - 0.24, opening[1] + 0.24, opening[3], opening[3] + 0.34, 0, 0.16, trim));
  }
  for (const floor of [second, third]) {
    ironBalcony(street, [-10.4, -3.2], floor + 0.5, 2, trim);
  }

  // 大門：拱形的石門框、鐵花玻璃門、兩盞壁燈。
  const span: Spot = [lobby.x0, lobby.x1];
  const spring = lobby.head - (lobby.x1 - lobby.x0) / 2;
  parts.stone.push(
    archHead(span, spring, lobby.head, 0, JAMB, trim, detail),
    voussoirs(span, spring, lobby.head - 0.06 - spring, 0.9, 0, trim, low ? 7 : 15),
    ...[lobby.x0 - 0.95, lobby.x1].flatMap((x) => [post(x, x + 0.95, under(sill, lobby.x0, lobby.x1), spring - 0.4, 0, 0.16, trim), slab(x - 0.1, x + 1.05, spring - 0.4, spring, 0, 0.34, trim)]),
    ...jambs([lobby.x0, lobby.x1, lobby.level, spring], JAMB, trim),
  );
  porch(street, lobby, 3.4, { walls: 0xe2d2a8, dado: 0x5f7f6c, floor: 0x8f6a56 }, [2.4, 1.6, 0.85], { spring });
  steps(street, lobby, 0, 0xd8d0c0);
  raised(parts, lobby.level, (local) => {
    glassDoor(local, center - 2, center, 7.2, -3.2, 0x2a2826, center - 0.3);
    glassDoor(local, center, center + 2, 7.2, -3.2, 0x2a2826, center + 0.3);
    local.metal.push(...spread(center - 1.7, center + 1.7, low ? 4 : 10).map((x) => post(x - 0.03, x + 0.03, 0.8, 7, -3.12, -3.06, 0x2a2826)));
    for (const x of [lobby.x0 - 1.7, lobby.x1 + 1.7]) {
      wallLantern(local, x, 5.8, 0.02, lampsLit, detail);
    }
  });
  hangingLantern(street, center, lobby.head - 2.4, -1.6, lobby.head, 0.3);
  addressPlate(parts, 1140, lobby.x0 - 2.6, lobby.level + 4.6, 0.02);

  bayWindow(street, { plan, windows: [0, 1, 1, 1, 1, 0], skin: 'stucco', color: body, trim, glazing: steel }, [second, third], storey, rng);
  parts.gravel.push(lid(plan, top - 0.06, 0xa39a8a));
  const front: readonly Spot[] = [[x0, 0], ...plan, [x1, 0]];
  cornice(street, front, top, { color: trim, frieze: shade(body, 0.96), out: 3, wide: 0.34, pitch: 1.1 });
  // 飾帶上的圓徽。
  along(street, [x0, 0], [center - 5.4, 0], (side, length) => {
    side.parts.trim.push(...spread(0, length, 5).slice(1, -1).map((x) => relief(circle(0.5, low ? 6 : 12), [x, top - 3.9], 0, 0.16, trim)));
  });

  // 九重葛：一根老藤貼著牆爬到二樓，葉子一叢一叢，花開在外圍。
  const from = sill(9.8);
  const climb = spread(0, 1, low ? 7 : 20);
  const stem = (t: number): Spot => [9.8 + 1.1 * Math.sin(t * 5.2) + 2.6 * t * t * t, from + 0.3 + 13.6 * t];
  parts.matte.push(...climb.slice(1).map((t, index) => bar([...stem(climb[index] ?? 0), 0.08], [...stem(t), 0.08], 0.13, 0x4b3a2c)));
  parts.leaves.push(
    ...climb.flatMap((t, index) => {
      const [x, y] = stem(t);
      if (y < from + 1.6) {
        return [];
      }
      const [side, size] = [(rng() - 0.5) * (0.7 + 1.9 * t), (low ? 0.85 : 0.5) + 0.22 * rng()];
      return [
        shrub(size, x + side * 0.5, y, 0.2, index % 2 === 0 ? 0x5b7440 : 0x4d6a38, detail, 2430 + index),
        ...(t > 0.3 && index % (low ? 2 : 3) !== 0 ? [shrub(size * 0.62, x + side * 1.3, y + 0.3, 0.42, 0xa84a6c, detail, 2460 + index)] : []),
      ];
    }),
  );
  raised(parts, sill(-11.4), (local) => downspout(local, -11.3, 0, top - 3 - sill(-11.4), 0xc9ba8e, detail));
  raised(parts, sill(7) + 0.2, (local) => electricalBox(local, 7.2, 1.2, 0, 4, 'elbow'));
  flank(street, lot, 'left', sill(-37) + 42, () => undefined);
  skylight(parts, 8, top - 2.6, -20);
  roofVent(parts, -4, top - 2.6, -14, 0.4, detail);
  roofVent(parts, 18, top - 2.6, -30, 0.4, detail);
  parts.stains.push(stain(1, 20, top - 3.2, low ? 4 : 10, 4, 0, 2431), stain(-4, 14, first - 0.4, low ? 3 : 8, 3.6, 0, 2432));
  return blockOf(lot);
}

// ── 玫瑰色的裝飾藝術樓（1931 年）───────────────────────────────────────────

/** 三層樓：直的扶壁一路頂過屋頂、一座船首一樣的尖凸窗、鋼窗與閃電紋的窗下牆；大門在高的那一頭，黑石頭一圈一圈的門框。 */
export function dustyRose(street: Street): BuildingBlock {
  const { parts, sill, detail, lampsLit } = street;
  const low = detail === 'low';
  const lot = lotOn(street, 78, 126, 40);
  const { x0, x1, foot, top } = lot;
  const rng = createRng(0x2405);
  const [body, pale, granite] = [0xbd9285, 0xdac3b2, 0x3a3738];
  const storey = 9.8;
  const floors = floorsOf(top - 3, storey, 3);
  const [first = 0, second = 0] = floors;
  const steel: Glazing = { frame: 0x2f3a3c, kind: 'steel' };
  houseShell(street, lot, { skin: 'stucco', color: shade(body, 0.84), roof: 0x8f8b82, cap: { height: 0.3, out: 0.1, color: 0xb09a8e }, parapet: 2.4 });

  // 牆腳：黑花崗石，低的那一頭是洗衣間的高窗與設備間的門。
  const lobby = doorwayAt(street, 118.6, 123.6, 8.4);
  const store = doorwayAt(street, 92.6, 96, 7);
  const laundry = [[80.6, 83.8], [87.6, 90.8]].map(([a = 0, b = 0]): Opening => [a, b, first - 5, first - 2.4]);
  parts.stone.push(wall([x0, lobby.x0, foot, first], 0, granite, [holeOf(store), ...laundry], 0.6), wall([lobby.x1, x1, foot, first], 0, granite));
  for (const opening of laundry) {
    homeWindow(street, opening, -0.5, steel, homeOf(rng, 0.6), rng);
  }
  steps(street, store, 0, 0x8b8780, 0.65);
  parts.trim.push(slab(store.x0, store.x1, store.level, store.head, -0.7, -0.6, 0x5c6664));
  louver(parts, (store.x0 + store.x1) / 2, store.level + 4.4, -0.58, 2.2, 1.4, 0x6b7573, detail);
  parts.trim.push(rail(x0, x1, first - 0.3, first, 0, 0.2, pale));

  // 樓上：扶壁之間三格鋼窗。
  const cells = [[93.4, 100], [102.2, 108.8], [111, 117.2]] as const;
  const openings = floors.flatMap((floor) => cells.map(([a, b]): Opening => [a, b, floor + 2.8, floor + storey - 1.2]));
  const single = floors.slice(1).map((floor): Opening => [119.6, 122.8, floor + 2.8, floor + storey - 1.2]);
  // 船首一樣的尖凸窗。
  const plan: readonly Spot[] = [[80.4, 0], [85.7, 2.9], [91, 0]];
  parts.stucco.push(wall([x0, x1, first, top], 0, body, [...openings, ...single, [lobby.x0, lobby.x1, first, lobby.head], behind(plan, first, top - 3)], 0.02));
  for (const opening of [...openings, ...single]) {
    const [a, b, c, d] = opening;
    parts.stucco.push(reveals(opening, 0, 0.65, body));
    homeWindow(street, opening, -0.55, steel, homeOf(rng), rng);
    parts.trim.push(slab(a, b, c - 0.26, c + 0.03, -0.4, 0.16, pale));
    // 窗下的閃電紋。
    const teeth = spread(a, b, low ? 4 : 8);
    parts.trim.push(polygons(teeth.slice(1).map((to, index) => [new Vector3(teeth[index], c - 2.2, 0.06), new Vector3(to, c - 2.2, 0.06), new Vector3((to + (teeth[index] ?? to)) / 2, c - 0.6, 0.16)]), pale));
    parts.trim.push(thin(detail, rail, a, b, d + 0.24, d + 0.5, 0, 0.1, pale));
  }
  const piers = [92, 101.1, 109.9, 118.2] as const;
  for (const x of [x0 + 0.75, ...piers, x1 - 0.75]) {
    const [bottom, peak] = [x > lobby.x0 - 2 && x < lobby.x1 ? lobby.head + 1 : first, top + 1.6];
    parts.stucco.push(only(block(x - 0.8, x + 0.8, bottom, peak - 1.2, -1, 0.7, body), 'front', 'left', 'right', 'up', 'down'), only(block(x - 0.5, x + 0.5, peak - 1.2, peak, -0.8, 0.55, pale), 'front', 'left', 'right', 'up', 'back'));
    if (!low) {
      parts.trim.push(...[-0.42, 0, 0.42].map((dx) => post(x + dx - 0.08, x + dx + 0.08, bottom + 1, peak - 1.6, 0.7, 0.79, pale)));
    }
  }
  bayWindow(street, { plan, windows: [1, 1], skin: 'stucco', color: shade(body, 1.05), trim: pale, glazing: steel }, floors, storey, rng);
  parts.stucco.push(molding(plan, [[0, top - 3], [0, top]], shade(body, 1.05)));
  parts.gravel.push(lid(plan, top - 0.06, 0x8f8b82));
  const front: readonly Spot[] = [[x0, 0], ...plan, [x1, 0]];
  parts.trim.push(...ledge(front, [[0, top - 2.2], [0.3, top - 2.1], [0.3, top - 1.7], [0, top - 1.6]], pale), ...ledge(front, [[0, top - 0.5], [0.24, top - 0.4], [0.24, top + 0.03], [-1, top + 0.03]], pale));

  // 大門：黑石頭的階梯狀門框、磨砂玻璃的燈箱、鋼門。
  const { x0: a, x1: b, level, head } = lobby;
  parts.enamel.push(...[0, 1, 2].flatMap((ring) => {
    const [grow, out] = [0.4 * (3 - ring), 0.18 * (ring + 1)];
    return [slab(a - grow, a, lobby.bottom, head + grow, 0, out, granite), slab(b, b + grow, lobby.bottom, head + grow, 0, out, granite), slab(a, b, head, head + grow, 0, out, granite)];
  }));
  parts.enamel.push(reveals([a, b, level, head], 0, JAMB, granite));
  porch(street, lobby, 2.4, { walls: 0xcbb09f, dado: 0x4a4544, floor: 0x5f5a57 }, [2.2, 1.5, 0.85]);
  steps(street, lobby, 0, 0x77736e);
  raised(parts, level, (local) => glassDoor(local, a + 0.7, b - 0.7, 7.4, -2.2, 0x9da3a2, b - 1.2));
  parts.trim.push(slab(a - 1.6, b + 1.6, head + 1.5, head + 1.9, 0, 2.6, 0x9da3a2), slab(a - 1.4, b + 1.4, head + 1.9, head + 2.05, 0, 2.3, granite));
  parts.inside.push(glowing(only(block(a - 1.2, b + 1.2, head + 1.44, head + 1.5, 0.3, 2.3, 0xffffff), 'down'), lampsLit ? [2.4, 1.7, 0.9] : [0.4, 0.38, 0.34]));
  addressPlate(parts, 1170, a - 2, level + 5.4, 0.02);
  raised(parts, sill(101.6), (local) => hoseBib(local, 101.6, 0));
  flank(street, lot, 'left', sill(52) + 44, () => undefined);
  skylight(parts, 100, top - 2.4, -24);
  roofVent(parts, 112, top - 2.4, -14, 0.45, detail);
  parts.stains.push(stain(105, 22, second - 0.2, low ? 4 : 10, 3, 0, 2451));
  return blockOf(lot);
}
