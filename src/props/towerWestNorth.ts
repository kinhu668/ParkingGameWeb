// 5-6 巷子西側北段的八間（towerWest.ts）：停車塔隔壁的印刷・製本，往北是四、五層的小辦公樓與公寓。
// 印刷・製本朝南的側牆就在停好的車旁邊四公尺，從起點也看得到它高高露出來的褪色大字。座標見 towerLaneKit.ts。
import type { BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { item } from './interiorKit';
import { flat, type SignPainter } from './japanSigns';
import { clothAwning, type Span } from './mainSouthKit';
import { duct, pipeRun } from './neonKit';
import { wallSign } from './neonSigns';
import { roller, shade } from './partShapes';
import { figure } from './plazaInterior';
import { crate, rail, slab } from './plazaStores';
import { aluWindow, balcony, blade, BRONZE, plaque, SILVER, turned, washing, type Shop } from './riverShopsKit';
import { blinds, drapes, frosted, lace, plants, washFamily, washTowels } from './riverShopsPanes';
import { stain } from './storefrontKit';
import { leaning } from './towerLaneGoods';
import {
  ALU, crack, DARK, grille, groundWall, hood, mailboxes, meter, plinth, recess, serviceEntry, shutter, steelDoor, sticker, vent, wallPipe, wallUnit, weathered,
  windowRail, type Lot,
} from './towerLaneKit';
import { brochures, clinic, cutletWall, paperStock } from './towerLanePanes';
import { hull, roofThings } from './towerLaneRoofs';
import { canopy, FLOOR, floors, glazedShop, lobby, openFront, standing } from './towerLaneShops';
import { BOARDS, FINS, inspected, notice, painted, rolled, stickers } from './towerLaneSigns';
import { cartons, office, pebbled } from './towerLaneWindows';

// ── 印刷・製本 ───────────────────────────────────────────────────────────

const [BEIGE_TILE, PAINTED, UP] = [0xb8a98c, 0xc2bbaa, 13.4];

/** 對著停車塔前面空地的側牆：樓梯間的小窗、一路上去的管子、兩台室外機、高處褪色的大字。 */
function forecourtWall(shop: Shop, { deep, top }: Lot): void {
  turned(shop, 270, [0, 0, 0], (side) => {
    const { parts } = side;
    parts.stucco.push(
      rail(-deep, 0, 0, 3.4, -0.1, 0.09, 0x8f897c), rail(-deep, 0, 13.2, 13.42, 0, 0.12, shade(PAINTED, 0.85)), rail(-deep, 0, 31.1, 31.32, 0, 0.12, shade(PAINTED, 0.85)),
    );
    side.faces.push({
      size: [11.6, 12.4], shape: flat([11.6, 12.4], [-8, 38.4, 0.05]), paint: painted([['印刷', 0.01, 0.44, '#4c5f7a'], ['製本', 0.5, 0.44, '#4c5f7a']], 301), cloth: true, px: 36,
    });
    // 一樓的小窗與鐵門；樓梯間每一層一扇小窗。
    aluWindow(side, { hole: [-6.6, -3.6, 4.4, 6.6], pane: frosted }, ALU, true);
    grille(side, [-6.7, -3.5, 4.3, 6.7], 0x8f9591, 0.24);
    hood(side, [-6.9, -3.3], 7.3, 0.9, 0x7f8a86);
    parts.trim.push(slab(-12.9, -10.1, 0.12, 6.75, 0, 0.13, 0x6a6f68), rail(-12.74, -10.26, 0.2, 6.6, 0.13, 0.16, 0x8a9088));
    parts.metal.push(slab(-10.7, -10.5, 3.1, 3.3, 0.16, 0.25, 0xb7b9b4));
    hood(side, [-13.1, -9.9], 7.7, 0.95, 0x7f8a86);
    sticker(side, [1.5, 0.75], flat([1.5, 0.75], [-11.5, 5.5, 0.18]), notice('通用口', '#3a3a36', '#d9d5c6'));
    for (const [y, pane] of [[15.8, pebbled], [24.7, frosted]] as const) {
      aluWindow(side, { hole: [-12.4, -10, y, y + 3], pane }, ALU, true);
      hood(side, [-12.7, -9.7], y + 3.6, 0.85, 0x7f8a86);
      aluWindow(side, { hole: [-6.2, -2.6, y, y + 3.4], pane: y < 20 ? blinds : cartons }, ALU, true);
      hood(side, [-6.5, -2.3], y + 4, 0.85, 0x7f8a86);
    }
    wallUnit(side, -8.2, 8.5, 2.9);
    wallUnit(side, -8.2, 20.4, 2.6);
    wallUnit(side, -1.9, 20.4, 2.6);
    // 紅的消防送水管、灰的電線管、咖啡色的排水管，一路到頂。
    pipeRun(side, [[-14.4, 0.1, 0.16], [-14.4, top - 0.4, 0.16]], 0.14, 0x7c6a58);
    wallPipe(side, -13.7, [0.1, top - 0.4], 0x8a867a, 0.08);
    wallPipe(side, -9.2, [7.6, top - 0.4], 0x9a968a, 0.06);
    wallPipe(side, -0.6, [0.1, top - 0.4], 0x8a867a, 0.1);
    for (const [x, y] of [[-1.6, 11.6], [-13, 11.4], [-7.6, 28.6], [-1.4, 28.8]] as const) {
      vent(side, x, y, Math.round(310 + x * 3 + y));
    }
    parts.metal.push(crate(-2.6, -1.4, 6.2, 8, 0, 0.55, 0xb0b3ac), crate(-2.5, -1.5, 6.4, 7.8, 0.55, 0.6, 0xbfc2ba));
    parts.stains.push(stain(-8.2, 12, 31, 14, 8, 0, 302));
    weathered(side, [-deep + 0.5, -0.5], top - 0.18, 7, 303);
    crack(side, -4.4, 30.6, 9, 0.2, 304);
    crack(side, -11.6, 14.4, 4.6, -0.3, 305);
  });
}

export function printer(shop: Shop, lot: Lot): void {
  const { parts, options: { detail }, low } = shop;
  const { wide, top } = lot;
  const [bay, hall]: readonly [Span, Span] = [[1.2, 14.4], [17, 22.4]];
  const deck = hull(shop, lot, { skin: 'stucco', color: PAINTED, deck: 0x74877b });
  groundWall(shop, 'brick', [0, wide, UP], BEIGE_TILE, [[...bay, 0, 9.4], [...hall, 0, 8.6]], 0.5);
  for (const span of [[0, bay[0]], [bay[1], hall[0]], [hall[1], wide]] as const) {
    plinth(shop, span, 1.2, 'stone', 0x6d6a64);
  }
  // 卸貨口：捲門拉起來一半，裡面是印刷機、一疊一疊的紙與正在搬紙的人。
  const goods: BufferGeometry[] = [
    item(2, 9.4, FLOOR, 4.4, -9.4, -6.6, 0x7f8f98), item(2.2, 5, 4.4, 6, -9.2, -6.8, 0x55636c), item(6, 9.2, 4.4, 5.4, -9.2, -6.8, 0x8f9ea6),
    item(9.4, 11.6, FLOOR, 3, -8.8, -7, 0xd9d5c6),
    ...standing(6.6, -5.2, { coat: 0x3f5a78, hair: 0x2a2320 }, detail), ...standing(12.6, -4.2, { coat: 0x5d6a5a, away: true }, detail),
  ];
  const rng = createRng(0x9a97);
  for (const [x, z] of [[2.7, -2.4], [5.6, -2.8], [10.2, -2.2], [13, -7.6]] as const) {
    goods.push(item(x - 1.3, x + 1.3, FLOOR, FLOOR + 0.42, z - 1, z + 1, 0x9a7a50));
    for (let ream = 0, y = FLOOR + 0.42; ream < (low ? 2 : 4 + Math.floor(3 * rng())); ream += 1) {
      const tall = 0.42 + 0.2 * rng();
      goods.push(item(x - 1.2 + 0.06 * rng(), x + 1.18, y, y + tall - 0.03, z - 0.9, z + 0.9, [0xe9e6dc, 0xded6c2, 0xb99a6a, 0xe6e2d6][Math.floor(4 * rng())] ?? 0xe9e6dc));
      y += tall;
    }
  }
  // 門檻後面停著一台手推車：捲門開著的地方，車頭會撞到的高度要看得到東西。
  const [deckTop, load] = [FLOOR + 0.62, [0xb99a6a, 0xb08f60, 0xe6e2d6, 0xb99a6a]];
  goods.push(
    item(7, 8.8, deckTop - 0.14, deckTop, -2.6, -0.45, 0x2f5a86),
    ...[7.2, 8.45].flatMap((x) => [-0.75, -2.5].map((z) => item(x, x + 0.16, FLOOR, deckTop - 0.14, z, z + 0.42, 0x1d1f21))),
    ...[7.05, 8.67].map((x) => item(x, x + 0.08, deckTop, 3.9, -2.58, -2.5, 0xb7bcbb)), item(7.05, 8.75, 3.82, 3.9, -2.58, -2.5, 0xb7bcbb),
    ...load.map((color, index) => item(7.1 + 0.05 * (index % 2), 8.68, deckTop + 0.46 * index, deckTop + 0.46 * index + 0.43, -2.3, -0.58 - 0.04 * (index % 3), color)),
  );
  openFront(shop, { span: bay, head: 9.4, deep: 11, floorColor: 0x86837a, wallColor: 0xb7b3a6, ceilingColor: 0x9c998e, light: [0.98, 1, 0.98] }, goods);
  shutter(shop, [bay[0], bay[1], 5.4, 9.2], rolled({ color: '#a9b0ae', seed: 306 }), { z: -0.24, px: 22 });

  lobby(shop, hall, 8.6, 0xa39a88, BRONZE);
  mailboxes(shop, [23.4, 3.9, 0], 3, 5);
  sticker(shop, [3.1, 1.1], flat([3.1, 1.1], [24.93, 7.2, 0.03]), notice('テナント案内', '#2a2d30', '#d8dad4'), 40);
  sticker(shop, [0.62, 0.72], flat([0.62, 0.72], [15.7, 5.4, 0.03]), inspected);
  wallSign(shop, [0.6, wide - 0.6, 10.2, 12.8], [0, 0.55], BOARDS.print, { glow: 0.95, px: 34, frame: 0x55595b });
  canopy(shop, [16.4, 23], 9, 0.95, 0x6a6f70);
  floors(
    shop, lot,
    {
      skin: 'brick', color: BEIGE_TILE, frame: BRONZE, from: UP, high: 8.95, count: 4, windows: [[1.4, 13], [14.6, 26.2]], sill: 2.6, head: 7,
      panes: [office, cartons, blinds, office, office], leaves: 4,
    },
  );
  for (const [x, y] of [[6.4, UP + 0.3], [20.6, UP + 9.2], [8, UP + 18.2], [20.6, UP + 27.1]] as const) {
    wallUnit(shop, x, y, 0.4);
  }
  blade(shop, { x: 1.2, y: 15, width: 2.2, height: 6.4, paint: FINS.print, frame: 0x3a3e42, px: 40 });
  serviceEntry(shop, 24.6, 20.6, 13.2);
  wallPipe(shop, wide - 0.4, [0.1, top - 0.4], 0x8f8672);
  weathered(shop, [0.3, wide - 0.3], top - 0.18, 6, 307);
  roofThings(shop, deck, { house: [4, 14, -30, -19, 9, PAINTED], tank: [21, -24], units: [16, -8, 3], mast: [9, -24, 7] });
  parts.matte.push(roller(0.03, 9, 9, 12.98, 0.35, 0x2a2c2d));
  forecourtWall(shop, lot);
}

// ── 往北的小樓 ───────────────────────────────────────────────────────────

/** 紙・包装；樓上是一間測量事務所。 */
export function paperMerchant(shop: Shop, lot: Lot): void {
  const { options: { detail }, low } = shop;
  const { wide, top } = lot;
  const color = 0xa9a294;
  const deck = hull(shop, lot, { skin: 'stucco', color, deck: 0xa3a6a3 });
  // 窗邊一個木箱，立著一捲一捲的包裝紙，長短不一。
  const rolls = (low ? [1.6, 3, 4.4] : [1.5, 2.1, 2.8, 3.4, 4, 4.7, 5.3]).map((x, index) => leaning(
    [x, 0.3, -2.2], [x + 0.25 * ((index % 3) - 1), 4 + 0.7 * ((index * 5) % 3), -2.6], 0.42,
    [0xb99a6a, 0xe2ddd0, 0x4f7f8a, 0xa9452f, 0xd8cdb2, 0x3f5a44, 0xc9a24a][index] ?? 0xb99a6a,
  ));
  glazedShop(shop, lot, {
    skin: 'stucco', color, frame: BRONZE, up: 11.2, windows: [[1, 9.6, 1.4, 8], [16.4, 24.5, 1.4, 8]], door: [10.6, 15.4], head: 8, foot: { skin: 'brick', color: 0x7a5f4a },
    room: { deep: 11, floor: 0x8a8578, wall: 0xcdc6b4, light: [1, 0.98, 0.9] }, back: paperStock, size: [9, 7],
  }, 'right', [
    ...rolls, item(1.2, 5.8, 0, 1.9, -2.9, -1.8, 0x9a7a50), item(6.2, 9.4, 0, 2.7, -3.4, -1.4, 0xb39a72), item(6.5, 9.1, 2.7, 3.1, -3.2, -1.6, 0xe2ddd0),
    item(6.6, 9, 3.1, 3.4, -3.2, -1.6, 0xc4a67a),
    item(17, 24, 0, 3.2, -5, -3, 0xb39a72), item(17.4, 20, 3.2, 4.4, -4.8, -3.2, 0xb99a6a), item(20.6, 23.4, 3.2, 3.9, -4.8, -3.2, 0xe2ddd0),
    ...figure(13, -6, { coat: 0x4a5a6a, apron: 0x2f3a3f }, detail),
  ]);
  wallSign(shop, [0.5, wide - 0.5, 8.6, 11], [0, 0.6], BOARDS.paper, { glow: 0.95, px: 28, frame: 0x3f3428 });
  floors(
    shop, lot,
    {
      skin: 'stucco', color, frame: BRONZE, from: 11.2, high: 9.45, count: 4, windows: [[1.6, 11.8], [13.6, 23.8]], sill: 2.8, head: 7.4,
      panes: [office, office, blinds, plants, office, cartons, blinds], leaves: 4, band: 0.12,
    },
  );
  wallSign(shop, [2, 11.4, 19, 20.8], [0, 0.16], BOARDS.survey, { glow: 0.95, px: 26 });
  for (const [x, y] of [[18.8, 11.5], [6, 21], [18.8, 30.4]] as const) {
    wallUnit(shop, x, y, 0.4);
  }
  wallPipe(shop, 0.4, [0.1, top - 0.4], 0x8f897c);
  serviceEntry(shop, 22.4, 20, 11.4);
  weathered(shop, [0.3, wide - 0.3], top - 0.18, 6, 311);
  roofThings(shop, deck, { house: [13, 22, -32, -22, 8.8, shade(color, 1.03)], tank: [6, -24], units: [5, -9, 2], mast: [16, -26, 6.6] });
}

interface Flats {
  readonly color: number;
  readonly skin: 'stucco' | 'brick';
  readonly deck: number;
  readonly from: number;
  readonly high: number;
  readonly count: number;
  readonly windows: readonly Span[];
  readonly panes: readonly SignPainter[];
  /** 陽台從哪裡到哪裡；哪幾層晾著衣服。 */
  readonly balcony: Span;
  readonly fence: 'bars' | 'panels' | 'wall';
  readonly wash: readonly number[];
  readonly seed: number;
}
/** 樓上是公寓：每一層一道淺淺的陽台，欄杆裡晾著衣服、擺著室外機。 */
function flats(shop: Shop, lot: Lot, { color, skin, deck: roof, from, high, count, windows, panes, balcony: [b0, b1], fence, wash, seed }: Flats): number {
  const { wide, top } = lot;
  const deck = hull(shop, lot, { skin, color, deck: roof });
  floors(shop, lot, { skin, color, frame: ALU, from, high, count, windows, sill: 0.6, head: 7, panes });
  for (let level = 0; level < count; level += 1) {
    const y = from + level * high + 0.3;
    balcony(shop, { span: [b0, b1], y, out: 0.98, fence, color: fence === 'wall' ? shade(color, 1.04) : 0x8f9896, slab: shade(color, 0.9) });
    if (wash.includes(level)) {
      const start = b0 + 1 + ((level * 5) % Math.max(1, b1 - b0 - 9));
      washing(shop, [start, start + 6.6], y + 6.4, 0.7, level % 2 === 0 ? washFamily : washTowels);
    }
  }
  wallPipe(shop, b1 < wide - 1 ? wide - 0.4 : 0.4, [0.1, top - 0.4], shade(color, 0.78));
  weathered(shop, [0.3, wide - 0.3], top - 0.18, 5, seed);
  return deck;
}

/** 歯科：一樓是診所，樓上三層公寓。 */
export function dentist(shop: Shop, lot: Lot): void {
  const { options: { detail }, low } = shop;
  const { wide } = lot;
  const color = 0xb8ab98;
  const deck = flats(shop, lot, {
    color, skin: 'brick', deck: 0xb1b4ad, from: 11.2, high: 9.35, count: 3, windows: [[2, 9], [12, 19]], panes: [lace, drapes('#b8a488'), lace, drapes('#8fa3a8'), blinds],
    balcony: [1, 20.6], fence: 'panels', wash: [0, 2], seed: 321,
  });
  glazedShop(shop, lot, {
    skin: 'brick', color, frame: 0xdedcd2, up: 11.2, windows: [[1, 11, 2.4, 8]], door: [12.6, 17.4], also: [19.3, 22.3, 0, 6.9], head: 8, foot: { skin: 'stone', color: 0x8d8a80 },
    room: { deep: 9, floor: 0xb9b2a0, wall: 0xdfe2da, light: [1, 1.04, 1.02] }, back: clinic, size: [9, 7],
  }, 'right', [item(2, 9, 0, 1.4, -6.4, -4.4, 0x5f8f7a), item(2, 9, 1.4, 3, -6.6, -6.1, 0x5f8f7a), ...(low ? [] : figure(5, -3.6, { coat: 0xe6e9e4 }, detail))]);
  recess(shop, [19.3, 22.3], { deep: 0.9, head: 6.9, skin: 'brick', color, floor: 0.3 });
  steelDoor(shop, 20.8, 0.3, -0.88, 0x6f7f7a, 2.7);
  wallSign(shop, [0.8, 17.6, 8.6, 10.6], [0, 0.5], BOARDS.dentist, { glow: 0.95, px: 30, frame: 0xc9ccc6 });
  blade(shop, { x: wide - 1.4, y: 14.4, width: 2.1, height: 6, paint: FINS.dentist, frame: 0xaeb4b0, px: 34 });
  if (!low) {
    mailboxes(shop, [17.9, 4.2, 0], 1, 4);
  }
  roofThings(shop, deck, { house: [12, 21, -30, -21, 8.4, shade(color, 1.05)], tank: [5.4, -24], rack: [3, 11, -8], mast: [16, -25, 6] });
}

/** 合鍵・靴修理：窄窄的一間開著門，隔壁的鐵捲門還沒開。 */
export function keyCutter(shop: Shop, lot: Lot): void {
  const { options: { detail }, low } = shop;
  const { wide, top } = lot;
  const color = 0x9aa09c;
  const deck = hull(shop, lot, { skin: 'stucco', color, deck: 0x6f7473 });
  groundWall(shop, 'stucco', [0, wide, 11.2], color, [[1, 9, 0, 7.8], [11, 23.4, 0, 8.4]], 0.5);
  const goods = [item(1.4, 8.6, FLOOR, 3.6, -4, -2.6, 0x9a6a3a), ...standing(5.6, -5, { coat: 0x5a4a3a, apron: 0x7a3a26 }, detail)];
  for (let x = 1.6; x < 8.4; x += low ? 1.6 : 0.62) {
    goods.push(item(x, x + 0.44, 3.6, 4.1, -3.6, -2.8, [0x2a1d16, 0x6b3a1e, 0x1d1e20, 0x8a5a34][Math.round(x * 3) % 4] ?? 0x2a1d16));
  }
  openFront(shop, { span: [1, 9], head: 7.8, deep: 7, floorColor: 0x7f7a70, wallColor: 0xc9bda2, ceilingColor: 0xbdb299, light: [1.06, 0.96, 0.8] }, goods);
  shutter(shop, [11, 23.4, 0, 8.2], rolled({ color: '#7f8f96', words: [['貸店舗', [0.28, 0.36, 0.44, 0.16]]], ink: '#d8d5c8', seed: 331 }), { z: -0.2, px: 18 });
  wallSign(shop, [0.4, 9.8, 8.3, 10.6], [0, 0.6], BOARDS.keys, { glow: 0.95, px: 30, frame: 0x7a2418 });
  floors(
    shop, lot,
    {
      skin: 'stucco', color, frame: ALU, from: 11.2, high: 9.35, count: 3, windows: [[1.8, 7.4], [9.2, 14.8], [16.6, 22.2]], sill: 2.4, head: 6.8,
      panes: [lace, cartons, blinds, frosted, office, drapes('#a89a86'), lace],
    },
  );
  for (let level = 0; level < 3; level += 1) {
    windowRail(shop, [1.7, 7.5], 13.9 + 9.35 * level, 1.4, 0x6f7773);
    hood(shop, [16.3, 22.5], 18.6 + 9.35 * level, 0.95, 0x6f7d78);
  }
  wallUnit(shop, 12, 11.5, 0.4);
  wallUnit(shop, 12, 30.2, 0.4);
  wallPipe(shop, wide - 0.4, [0.1, top - 0.4], 0x858b87);
  weathered(shop, [0.3, wide - 0.3], top - 0.18, 6, 332);
  roofThings(shop, deck, { rack: [4, 13, -8], tank: [17, -22], units: [15, -10, 2] });
}

/** 整骨院：樓上公寓的陽台是水泥的矮牆。 */
export function boneSetter(shop: Shop, lot: Lot): void {
  const { options: { detail }, low } = shop;
  const { wide } = lot;
  const color = 0xb09a86;
  const deck = flats(shop, lot, {
    color, skin: 'stucco', deck: 0x86908a, from: 11.2, high: 9.35, count: 3, windows: [[2.4, 10], [14, 21.6]], panes: [drapes('#c9b79a'), lace, lace, drapes('#a3aeb4')],
    balcony: [0.8, wide - 0.8], fence: 'wall', wash: [1], seed: 341,
  });
  glazedShop(shop, lot, {
    skin: 'stucco', color, frame: ALU, up: 11.2, windows: [[1.2, 10, 2, 7.8], [17.4, 25, 2, 7.8]], door: [11, 16], head: 7.8, foot: { skin: 'stone', color: 0x88847a },
    room: { deep: 9, floor: 0xa99f88, wall: 0xdad9cc, light: [1, 1.02, 0.96] }, back: clinic, size: [9, 7],
  }, 'right', [item(3, 9.4, 0, 2, -6, -4, 0x3a78a8), ...(low ? [] : figure(19, -4.6, { coat: 0xe9ece8 }, detail))]);
  wallSign(shop, [0.6, wide - 0.6, 8.4, 10.6], [0, 0.7], BOARDS.bones, { glow: 0.95, px: 22, frame: 0x8f9694 });
  roofThings(shop, deck, { house: [3, 12, -31, -22, 8.4, shade(color, 1.05)], mast: [8, -26, 6.4], units: [16, -9, 2], tank: [20, -26] });
}

/** とんかつ：紅白的雨棚、門口一排食品模型，樓上貼著舊舊的磚。 */
export function cutletShop(shop: Shop, lot: Lot): void {
  const { parts, options: { detail }, low } = shop;
  const { wide, top } = lot;
  const color = 0x8a6a52;
  const deck = hull(shop, lot, { skin: 'stucco', color: 0xa8a496, deck: 0x8a988d });
  glazedShop(shop, lot, {
    skin: 'brick', color, frame: 0x4a2c1a, up: 11.4, windows: [[1, 8.4, 2.4, 7.6], [15.6, 22.4, 2.4, 7.6]], door: [9.4, 14.6], head: 7.6, foot: { skin: 'stone', color: 0x6a6660 },
    room: { deep: 9, floor: 0x7a5a3e, wall: 0xc9aa7c, light: [1.15, 0.95, 0.7], lamp: [2.5, 1.9, 1.2] }, back: cutletWall, size: [8, 7.2],
  }, 'right', [item(1.4, 8, 0, 2.4, -4, -2.4, 0x6e4327), item(16, 22, 0, 2.4, -4, -2.4, 0x6e4327), ...(low ? [] : figure(12, -5.4, { coat: 0xe9e6dc, hair: 0xe6e3da }, detail))]);
  clothAwning(parts, { x0: 0.6, x1: wide - 0.6, wall: [8.7, 0.06], edge: [7.7, 1.1], valance: 0.4, stripe: 0.9, colors: [0x8a2a22, 0xe2d8c4], scalloped: false }, detail);
  wallSign(shop, [0.8, wide - 0.8, 8.9, 10.9], [0, 0.4], BOARDS.cutlet, { glow: 0.95, px: 24, frame: 0x5a2414 });
  floors(
    shop, lot,
    {
      skin: 'brick', color, frame: DARK, from: 11.4, high: 9.3, count: 3, windows: [[2, 9.6], [13.8, 21.4]], sill: 2.4, head: 6.9,
      panes: [lace, drapes('#a87a5a'), cartons, lace, blinds], leaves: 3,
    },
  );
  wallUnit(shop, 11.8, 12, 1);
  wallUnit(shop, 11.8, 30.4, 1);
  duct(shop, 22.6, [9.6, top + 1.4], 0.9, 0.7);
  wallPipe(shop, 0.4, [0.1, top - 0.4], 0x5f4a3c);
  weathered(shop, [0.3, wide - 0.3], top - 0.18, 5, 351);
  roofThings(shop, deck, { units: [4, -8, 3], tank: [16, -22], rack: [4, 12, -16] });
}

/** 旅行社與樓上的事務所：玻璃多、樓板線一條一條的六十年代小樓。 */
export function travelAgency(shop: Shop, lot: Lot): void {
  const { options: { detail }, low } = shop;
  const { wide, top } = lot;
  const color = 0x9fa8ac;
  const deck = hull(shop, lot, { skin: 'stucco', color, deck: 0x94958f });
  glazedShop(shop, lot, {
    skin: 'stucco', color, frame: SILVER, up: 11.2, windows: [[1, 10, 1.6, 8], [17, 24.6, 1.6, 8]], door: [11, 16], head: 8, foot: { skin: 'brick', color: 0x4a7f98 },
    room: { deep: 9, floor: 0x8f9290, wall: 0xdfe2de, light: [1, 1.03, 1.02] }, back: brochures, size: [9, 7],
  }, 'right', [item(2, 9, 0, 3.3, -5, -3.6, 0xdedbd0), ...(low ? [] : figure(6, -6, { coat: 0x2f5a86 }, detail))]);
  wallSign(shop, [0.5, wide - 0.5, 8.6, 10.9], [0, 0.6], BOARDS.travel, { glow: 0.95, px: 22, frame: 0x8f9694 });
  floors(
    shop, lot,
    {
      skin: 'stucco', color, frame: SILVER, from: 11.2, high: 9.45, count: 4, windows: [[1.2, 12.4], [13.3, 24.5]], sill: 2.4, head: 7.6,
      panes: [office, blinds, office, office, cartons, plants, blinds], leaves: 4, band: 0.3,
    },
  );
  wallUnit(shop, 6.6, 11.4, 0.4);
  wallUnit(shop, 18.8, 30.3, 0.4);
  wallPipe(shop, wide - 0.4, [0.1, top - 0.4], 0x8a9396);
  weathered(shop, [0.3, wide - 0.3], top - 0.18, 5, 361);
  roofThings(shop, deck, { house: [4, 14, -30, -20, 9, shade(color, 0.96)], tank: [20, -24], units: [15, -8, 3] });
}

/** 質屋：最北邊的一間，門口一道厚厚的灰牆，直招牌一個大字。 */
export function pawnShop(shop: Shop, lot: Lot): void {
  const { parts } = shop;
  const { wide, top } = lot;
  const color = 0xbab09c;
  const deck = hull(shop, lot, { skin: 'stucco', color, deck: 0x8f6a5c });
  groundWall(shop, 'brick', [0, wide, 11.2], 0x6f7a80, [[2, 7, 0, 7.8], [10, 24.4, 0, 8.4]], 0.5);
  recess(shop, [2, 7], { deep: 2.4, head: 7.8, skin: 'brick', color: 0x6f7a80 });
  steelDoor(shop, 4.5, FLOOR, -2.3, 0x4a3a2c, 3.2);
  shutter(shop, [10, 24.4, 0, 8.2], rolled({ color: '#9a948a', seed: 371 }), { z: -0.2, px: 16 });
  sticker(shop, [0.9, 0.62], flat([0.9, 0.62], [8.2, 5, 0.03]), stickers);
  wallSign(shop, [0.6, 9.4, 8.4, 10.8], [0, 0.5], BOARDS.lending, { glow: 0.95, px: 26, frame: 0x7a1420 });
  blade(shop, { x: 1.2, y: 14.4, width: 2.4, height: 3.4, paint: FINS.pawn, frame: 0x7a1420, px: 34 });
  floors(
    shop, lot,
    {
      skin: 'stucco', color, frame: ALU, from: 11.2, high: 9.35, count: 3, windows: [[4, 10.4], [15.4, 21.8]], sill: 2.4, head: 6.8,
      panes: [frosted, lace, pebbled, drapes('#a39a86'), cartons],
    },
  );
  for (let level = 0; level < 3; level += 1) {
    grille(shop, [3.9, 10.5, 13.5 + 9.35 * level, 18.1 + 9.35 * level], 0x7f8783, 0.3);
  }
  meter(shop, 8.6, 6.3, 8.2);
  plaque(shop, [1.4, 0.5], [8.4, 4.2, 0.06], notice('営業中', '#7a1420'), 40);
  wallPipe(shop, wide - 0.4, [0.1, top - 0.4], 0x9c9483);
  parts.stains.push(stain(17, 14, 8.4, 9, 3, 0, 372));
  weathered(shop, [0.3, wide - 0.3], top - 0.18, 6, 373);
  roofThings(shop, deck, { house: [12, 22, -32, -22, 8.6, shade(color, 1.03)], tank: [6, -26], mast: [17, -27, 6.8] });
}
