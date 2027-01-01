// 5-6 巷子東側其餘的十間（towerEast.ts）：停車塔以北的金物、時計、くすり、鍼灸、印章、畳、貸会議室，與起點後面的額縁、表具、酒。
// 每一間的材料、樓層與窗都不一樣：瓦屋頂的木造、西洋式的灰泥、白鐵板、小磚的細長樓、清水模。座標見 towerLaneKit.ts（這一排的 +x 是南）。
import { SphereGeometry, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { circle } from './hinodeMartSigns';
import { face, item, turned as lathe } from './interiorKit';
import { bicycle } from './japanBicycle';
import { flat, write, type SignPainter } from './japanSigns';
import { tinted } from './lotProps';
import type { Span } from './mainSouthKit';
import { wallSign } from './neonSigns';
import { bar, block, only, roller, shade } from './partShapes';
import { person } from './plazaInterior';
import { crate, post, rail, slab } from './plazaStores';
import { aluWindow, balcony, blade, BLACK, BRONZE, picture, SILVER, storey, turned, washing, type Shop } from './riverShopsKit';
import { blinds, drapes, frosted, lace, plants, shoji, washTowels } from './riverShopsPanes';
import { stain, type Opening } from './storefrontKit';
import {
  ALU, crack, DARK, grille, groundWall, hood, mailboxes, meter, niche, plasticCrates, plinth, recess, serviceEntry, shutter, shutterCase, slidingDoors, steelDoor,
  sticker, vent, wallPipe, wallUnit, weathered, windowRail, type Lot,
} from './towerLaneKit';
import { bottles, clockWall, framed, hardwareWall, medicines, sealCabinet } from './towerLanePanes';
import { gabled, hull, roofThings } from './towerLaneRoofs';
import { canopy, FLOOR, floors, glazedShop, lobby, openFront, shelfWall, siding, standing } from './towerLaneShops';
import { BOARDS, FINS, inspected, notice, rolled, stickers } from './towerLaneSigns';
import { cartons, office } from './towerLaneWindows';

const [SLATE, OLD_WOOD] = [0x4d5256, 0x5a4636];

/** 金物：瓦屋頂的老房子，一樓整面打開，從地上到天花板都是水桶、掃帚、鍋子與工具。 */
export function hardware(shop: Shop, lot: Lot): void {
  const { parts, options: { detail }, low } = shop;
  const { wide } = lot;
  const [plaster, eave] = [0xa3957f, 15.5];
  gabled(shop, lot, { skin: 'stucco', color: plaster, tile: SLATE, eave });
  const open: Span = [1.1, wide - 1.1];
  groundWall(shop, 'stucco', [0, wide, 10.9], plaster, [[...open, 0, 7.8]], 0.5);
  plinth(shop, [0, open[0]], 1, 'stone', 0x7d786c);
  plinth(shop, [open[1], wide], 1, 'stone', 0x7d786c);
  const rng = createRng(0x6a2e);
  const goods: BufferGeometry[] = [...standing(9.6, -4.6, { coat: 0x4a5a4a, apron: 0x2f3a5a, hair: 0x8f8a84 }, detail)];
  // 門檻後面一整排：疊起來的水桶、捲著的水管、立著的掃帚與鏟子。
  for (const [index, x] of [2.2, 4, 5.9, 12.2, 14.2, 19.6, 21.2].entries()) {
    const color = [0x3f7fae, 0xc9cfce, 0x3f8a5a, 0xb9bfbe, 0xc2402f, 0x8f9696, 0x3f7fae][index] ?? 0xb9bfbe;
    for (let bucket = 0; bucket < (low ? 1 : 2 + (index % 3)); bucket += 1) {
      const y = FLOOR + 0.36 * bucket;
      goods.push(lathe([[0.44, y], [0.6, y + 1.05], [0.64, y + 1.08], [0.56, y + 1]], x, -1.5 - 0.2 * (index % 2), shade(color, 1 - 0.04 * bucket), low ? 6 : 12));
    }
  }
  for (let x = 7.2; x < 11.4; x += low ? 1.2 : 0.55) {
    const tall = 4.4 + 0.9 * rng();
    goods.push(
      item(x - 0.04, x + 0.04, 1.2, tall, -1.42, -1.34, 0xb9975a),
      item(x - 0.24, x + 0.24, FLOOR, 1.5, -1.5, -1.24, [0xb08a4a, 0x3f7f5a, 0xb3402f, 0xc9a45a][Math.floor(4 * rng())] ?? 0xb08a4a),
    );
  }
  for (let x = 2; x < wide - 2; x += low ? 2.6 : 1.3) {
    // 掛在門楣底下的鍋子與篩子。
    goods.push(lathe([[0.02, 6.2], [0.42, 6.24], [0.46, 6.6]], x, -1.2, [0xc4c9c8, 0x8f9696, 0xb98a4a][Math.floor(3 * rng())] ?? 0xc4c9c8, low ? 6 : 11));
  }
  goods.push(item(15.6, 18.6, FLOOR, 3.1, -5, -3.4, 0x7a5a3a), item(16, 17.4, 3.1, 3.9, -4.8, -3.8, 0x5f686a));
  openFront(shop, { span: open, head: 7.8, deep: 10, floorColor: 0x77726a, wallColor: 0xb7aa92, ceilingColor: 0xa89a80, light: [1.04, 0.96, 0.8], lamp: [2.4, 2.25, 1.9] }, goods);
  shelfWall(shop, [open[0] + 0.1, open[1] - 0.1, 0.8, 7.5], -9.86, hardwareWall, [10.4, 6.7]);
  turned(shop, 90, [open[0] + 0.05, 0, 0], (side) => {
    shelfWall(side, [0.8, 9.8, 0.8, 7.5], 0, hardwareWall, [10.4, 6.7]);
  });
  wallSign(shop, [0.6, wide - 0.6, 8.3, 10.7], [0, 0.4], BOARDS.hardware, { glow: 0.95, px: 34, frame: 0x6f5a1c });
  // 低低的二樓：木格子的窗，旁邊是收雨戶的箱子。
  const windows: readonly Opening[] = [[4.4, 10.4, 11.9, 15], [14.6, 20.6, 11.9, 15]];
  storey(shop, 'stucco', [0, wide, 10.9, eave], plaster, OLD_WOOD, windows.map((hole, index) => ({ hole, pane: index === 0 ? [shoji, shoji] : [lace, lace] })));
  for (const [x0, x1, y0, y1] of windows) {
    grille(shop, [x0, x1, y0, y1], OLD_WOOD, 0.3);
    shutterCase(shop, [x0 - 2.6, x0 - 0.1, y0 - 0.1, y1 + 0.1], shade(OLD_WOOD, 0.9));
  }
  parts.matte.push(only(block(0, wide, 10.8, 11, 0, 0.16, OLD_WOOD), 'front', 'up', 'down'));
  meter(shop, 0.5, 6.4, 10.8);
  serviceEntry(shop, 12.2, 14.4, 11);
  weathered(shop, [0.4, wide - 0.4], eave - 0.2, 3, 501);
}

/** 圓的大鐘：白的面、黑的刻度，停在九點十分。 */
const dial: SignPainter = (pen, w, h) => {
  pen.clearRect(0, 0, w, h);
  circle(pen, '#3a3228', w / 2, h / 2, w * 0.49);
  circle(pen, '#e6e0cc', w / 2, h / 2, w * 0.44);
  for (let hour = 0; hour < 12; hour += 1) {
    const turn = (hour * Math.PI) / 6;
    write(
      pen, ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'][hour] ?? '',
      [w / 2 + w * 0.34 * Math.sin(turn) - w * 0.06, h / 2 - h * 0.34 * Math.cos(turn) - h * 0.05, w * 0.12, h * 0.1], { color: '#2a231c', font: 'mincho' },
    );
  }
  for (const [turn, reach, thick] of [[-1.48, 0.22, 0.035], [1.05, 0.33, 0.024]] as const) {
    [pen.strokeStyle, pen.lineWidth] = ['#2a231c', w * thick];
    pen.beginPath();
    pen.moveTo(w / 2, h / 2);
    pen.lineTo(w / 2 + w * reach * Math.sin(turn), h / 2 - h * reach * Math.cos(turn));
    pen.stroke();
  }
};
/** 時計：昭和初年的西洋式灰泥，頂上中間拱起來，嵌著一個大圓鐘。 */
export function watchmaker(shop: Shop, lot: Lot): void {
  const { parts, faces, options: { detail }, low } = shop;
  const { wide, top } = lot;
  const [plaster, stone] = [0xb3aa94, 0x9f9884];
  const deck = hull(shop, lot, { skin: 'stucco', color: plaster, deck: 0x6f7473 });
  glazedShop(shop, lot, {
    skin: 'stucco', color: plaster, frame: 0x4a3323, up: 11, windows: [[1.4, 8.6, 2.6, 7.4], [15.9, 23.1, 2.6, 7.4]], door: [10, 14.5], head: 7.6,
    foot: { skin: 'stone', color: 0x7f7a6e },
    room: { deep: 8, floor: 0x6f5a44, wall: 0xb9a684, light: [1.08, 0.96, 0.76], lamp: [2.4, 2.1, 1.6] }, back: clockWall, size: [8, 7],
  }, 'left', [
    item(1.4, 8.6, 0, 2.8, -2, -0.7, 0x5d3f28), item(15.9, 23.1, 0, 2.8, -2, -0.7, 0x5d3f28), item(3, 21, 0, 3.1, -5.4, -4, 0x6e4a2e), face(3.2, 20.8, 2.2, 3, -3.98, 0xb9c9c8),
    ...[2.2, 3.4, 4.6, 5.8, 7, 16.8, 18, 19.2, 20.4, 21.6].flatMap((x, index) => [lathe(
      [[0.02, 2.8], [0.3, 2.8], [0.24, 3.1], [0.02, 3.12]], x, -1.2 - 0.3 * (index % 2), [0x5a1f24, 0x1f2f4a, 0xd9d2bc][index % 3] ?? 0x5a1f24, low ? 5 : 9,
    )]),
    ...person(12, -6, { coat: 0x3a3f4a, hair: 0xa9a49c }, detail),
  ]);
  wallSign(shop, [2, wide - 2, 8.5, 10.6], [0, 0.4], BOARDS.watches, { glow: 0.95, px: 34, frame: 0x26332c });
  const windows: readonly Opening[] = [[2.6, 6.6, 12.8, 17], [18, 22, 12.8, 17]];
  storey(shop, 'stucco', [0, wide, 11, top - 0.12], plaster, 0x4a3323, windows.map((hole, index) => ({ hole, pane: index === 0 ? lace : drapes('#a3926f') })));
  for (const [x0, x1, y0, y1] of windows) {
    parts.stone.push(slab(x0 - 0.4, x1 + 0.4, y1 + 0.12, y1 + 0.62, 0, 0.4, stone), slab(x0 - 0.35, x1 + 0.35, y0 - 0.42, y0 - 0.1, 0, 0.42, stone));
  }
  // 壁柱、腰線、頂上的線腳，中間一塊框著大鐘。
  for (const x of [0.1, 8.4, 15.1, wide - 1.1]) {
    parts.stone.push(only(block(x, x + 1, 11, 19.6, 0, 0.3, stone), 'front', 'left', 'right'));
  }
  parts.stone.push(
    slab(0, wide, 10.85, 11.25, 0, 0.42, stone), slab(0, wide, 19.6, 20.05, 0, 0.5, stone), slab(0, wide, 20.05, 20.35, 0, 0.8, stone),
    slab(8.2, 16.3, 20.35, 21.6, 0, 0.42, stone),
  );
  faces.push({ size: [4.2, 4.2], shape: flat([4.2, 4.2], [12.25, 15.6, 0.34]), paint: dial, cloth: true, px: 44 });
  parts.stone.push(only(block(9.6, 14.9, 13, 18.2, 0, 0.24, shade(plaster, 1.04)), 'front', 'left', 'right', 'up', 'down'));
  wallPipe(shop, wide - 0.2, [0.1, 10.8], 0x8d8570);
  meter(shop, 9.3, 6.2, 8.4);
  weathered(shop, [0.4, wide - 0.4], 19.5, 5, 511);
  crack(shop, 7.6, 19, 6, 0.1, 512);
  roofThings(shop, deck, { rack: [4, 13, -9], mast: [18, -14, 6.6], garden: [14, -8] });
}

/** くすり：八〇年代翻修過，整面白鐵板上一塊大大的紅字。 */
export function pharmacy(shop: Shop, lot: Lot): void {
  const { parts, options: { detail }, low } = shop;
  const { wide, top } = lot;
  const color = 0xcdcfc8;
  const deck = hull(shop, lot, { skin: 'stucco', color: 0xb9b8ac, deck: 0xb1b4ad });
  glazedShop(shop, lot, {
    skin: 'stucco', color: 0xb9b8ac, frame: 0xdfe0da, up: 10.6, windows: [[1, 8.6, 1.4, 7.8], [15.2, 21.6, 1.4, 7.8]], door: [9.4, 14.4], head: 7.8,
    foot: { skin: 'brick', color: 0x5f9a7a },
    room: { deep: 9, floor: 0xb4b5ac, wall: 0xdfe3dd, light: [1, 1.04, 1.02] }, back: medicines, size: [9, 7],
  }, 'left', [
    item(1.6, 13, 0, 3.4, -5.6, -4.4, 0xe2e4dc), item(1.4, 4.4, 1.4, 4.4, -2.4, -1, 0xd9dcd4), item(16, 21, 0, 4.2, -3.4, -2.2, 0xd9dcd4),
    ...person(8, -6.4, { coat: 0xeef0ec }, detail),
  ]);
  // 靠窗的貨架，正面也是一排一排的藥盒。
  picture(shop, [16.1, 20.9, 0.5, 4.1], -2.14, medicines, { size: [9, 7], px: 36 });
  for (let x = 0; x < wide - 0.1; x += wide / 5) {
    for (const [y0, y1] of [[10.6, 14.2], [14.2, 17.8], [17.8, top - 0.2]] as const) {
      parts.trim.push(only(
        block(x + 0.03, x + wide / 5 - 0.03, y0 + 0.03, y1 - 0.03, 0, 0.16, shade(color, 0.97 + 0.04 * (Math.round(x + y0) % 3))), 'front',
        ...(low ? [] : (['left', 'right', 'up', 'down'] as const)),
      ));
    }
  }
  parts.matte.push(only(block(0, wide, 10.6, top - 0.2, -0.1, 0.02, 0x4a4d4a), 'front'));
  wallSign(shop, [1.6, 17.4, 12.6, 17], [0.16, 0.4], BOARDS.medicine, { glow: 0.95, px: 30, frame: 0x8f9694 });
  canopy(shop, [0.6, wide - 0.6], 8.7, 0.95, 0x5f9a7a);
  blade(shop, { x: wide - 1, y: 14.4, width: 2.1, height: 6.4, paint: FINS.medicine, frame: 0x7f9a8a, px: 36 });
  wallPipe(shop, 0.3, [0.1, 10.6], 0xa9aaa0);
  weathered(shop, [0.4, wide - 0.4], top - 0.2, 3, 521);
  roofThings(shop, deck, { units: [5, -7, 3], tank: [16, -17] });
}

/** 鍼灸院與樓上的公寓：陽台是矮牆，樓下凹進去的門口停著腳踏車；南邊讓給電線桿。 */
export function acupuncture(shop: Shop, lot: Lot): void {
  const { parts, low } = shop;
  const { wide, top, deep } = lot;
  const [color, pole] = [0xa9a08e, [19.62, 21.28] as const];
  const deck = hull(shop, lot, { skin: 'stucco', color, deck: 0x84948a, slot: pole });
  niche(shop, pole, top - 0.16, 'stucco', color);
  groundWall(shop, 'stucco', [pole[1], wide, top - 0.2], color, []);
  groundWall(shop, 'stucco', [0, pole[0], 11], color, [[1, 7.6, 0, 7.8], [9, 12.6, 0, 7.8], [13.6, 18.8, 3, 7.2]], 0.5);
  plinth(shop, [pole[1], wide], 2.4, 'brick', 0x7a6f62);
  plinth(shop, [12.6, pole[0]], 2.4, 'brick', 0x7a6f62);
  recess(shop, [1, 7.6], { deep: 3, head: 7.8, skin: 'stucco', color: 0x9f9786 });
  steelDoor(shop, 5.8, FLOOR, -2.9, 0x6f7a6a);
  mailboxes(shop, [1.2, 3.9, -2.98], 2, 4);
  if (!low) {
    bicycle({ ...parts, steel: parts.metal }, [4.2, FLOOR, -1.1], 94, 0xb33a2c, 'low');
  }
  recess(shop, [9, 12.6], { deep: 1.7, head: 7.8, skin: 'stucco', color: 0xb9b19c });
  turned(shop, 180, [9, FLOOR, -1.55], (inner) => {
    slidingDoors(inner, [0, 3.6, 6.8], { leaves: 2, color: OLD_WOOD, kick: 1 });
    picture(inner, [0.1, 3.5, 1.1, 6.6], -0.2, drapes('#c9c2a8'), { size: [3.2, 4.2], px: 24, glow: 0.8 });
  });
  picture(shop, [13.6, 18.8, 3, 7.2], -0.3, frosted, { size: [3.2, 4.2], px: 24, glow: 0.8 });
  grille(shop, [13.6, 18.8, 3, 7.2], 0x5f5a50, 0.2);
  wallSign(shop, [8.4, pole[0] - 0.4, 8.4, 10.5], [0, 0.4], BOARDS.needles, { glow: 0.95, px: 28, frame: 0x5f7a68 });
  const own: Lot = { wide: pole[0], top, deep };
  floors(
    shop, own,
    { skin: 'stucco', color, frame: ALU, from: 11, high: 10.2, count: 2, windows: [[2, 8.6], [11.4, 18]], sill: 0.6, head: 7.2, panes: [lace, drapes('#b59a86'), blinds, lace] },
  );
  for (const y of [11.3, 21.5]) {
    balcony(shop, { span: [0.7, pole[0] - 0.7], y, out: 0.98, fence: 'wall', color: shade(color, 1.05), slab: shade(color, 0.9) });
  }
  washing(shop, [9.6, 16], 27.9, 0.6, washTowels);
  wallPipe(shop, wide - 0.6, [0.1, top - 0.4], 0x8a8272);
  wallPipe(shop, wide - 1.6, [0.1, top - 0.4], 0x8a8272, 0.07);
  vent(shop, wide - 2.6, 9.4, 531);
  weathered(shop, [0.4, pole[0] - 0.4], top - 0.18, 4, 532);
  roofThings(shop, deck, { house: [3, 11, -23, -15, 8.2, shade(color, 1.04)], tank: [16, -18], mast: [7, -19, 6.4] });
  // 朝南的側牆高出隔壁一層樓。
  turned(shop, 90, [wide, 0, 0], (side) => {
    wallPipe(side, 0.4, [21.6, top - 0.3], 0x8a8272);
    wallUnit(side, 6, 23.4, 2);
    weathered(side, [0.4, deep - 0.4], top - 0.18, 6, 533);
    crack(side, 12, 30, 7, 0.2, 534);
  });
}

/** 印章：咖啡色小磚的細長樓，櫥窗裡一盤一盤的印材。 */
export function sealCarver(shop: Shop, lot: Lot): void {
  const { options: { detail } } = shop;
  const { wide, top } = lot;
  const color = 0x7a5a48;
  const deck = hull(shop, lot, { skin: 'stucco', color: 0xa39a8a, deck: 0x9b9d99 });
  glazedShop(shop, lot, {
    skin: 'brick', color, frame: BRONZE, up: 11, windows: [[1, 7.4, 2.4, 7.4]], door: [8.4, 12.8], also: [15, 19.8, 0, 8], head: 7.6, foot: { skin: 'stone', color: 0x6a655c },
    room: { deep: 8, floor: 0x7a6248, wall: 0xc4ae88, light: [1.06, 0.96, 0.78] }, back: sealCabinet, size: [10, 7.4],
  }, 'left', [item(1, 7.4, 0, 2.6, -2, -0.7, 0x5d3f28), item(2, 12, 0, 3.2, -5.2, -4, 0x6e4a2e), ...person(6, -6, { coat: 0x4a4f5a, hair: 0x9a948c }, detail)]);
  lobby(shop, [15, 19.8], 8, 0x8f8474, BRONZE);
  mailboxes(shop, [13.35, 3.8, 0], 1, 6);
  wallSign(shop, [0.5, 13, 8.3, 10.6], [0, 0.45], BOARDS.seals, { glow: 0.95, px: 30, frame: 0x4a1412 });
  floors(
    shop, lot,
    {
      skin: 'brick', color, frame: BRONZE, from: 11, high: 10.2, count: 2, windows: [[1.4, 9.6], [11.6, 19.8]], sill: 2.6, head: 7.2,
      panes: [office, blinds, cartons, office, frosted], leaves: 3,
    },
  );
  wallUnit(shop, 5.4, 11.6, 0.6);
  wallUnit(shop, 15.6, 21.8, 0.6);
  blade(shop, { x: wide - 0.8, y: 14.4, width: 2, height: 4.4, paint: FINS.seals, frame: 0x8a1f1c, px: 34 });
  wallPipe(shop, 0.35, [0.1, top - 0.3], 0x5f4638);
  weathered(shop, [0.4, wide - 0.4], top - 0.18, 5, 541);
  roofThings(shop, deck, { house: [10, 19, -23, -15, 8.2, 0xa39a8a], units: [4, -7, 2] });
}

/** 畳：瓦屋頂的木造工作間，門開著，裡面立著一疊一疊的榻榻米。 */
export function tatamiMaker(shop: Shop, lot: Lot): void {
  const { parts, options: { detail }, low } = shop;
  const { wide } = lot;
  const [board, eave] = [0x6f5a46, 15.4];
  gabled(shop, lot, { skin: 'stucco', color: 0xa79a82, tile: 0x565b5e, eave });
  const open: Span = [1.2, 15.4];
  groundWall(shop, 'stucco', [0, wide, 11], 0xa79a82, [[...open, 0, 8], [17.4, 21.8, 0, 7.4]], 0.5);
  const goods: BufferGeometry[] = [
    item(4, 10.4, FLOOR, 2.6, -5.4, -2.8, 0x8a6a44), item(4.1, 10.3, 2.6, 2.8, -5.3, -2.9, 0xb9ae72), ...standing(12, -3.6, { coat: 0x3a4a6a, hair: 0x2a2320 }, detail),
  ];
  for (let mat = 0; mat < (low ? 3 : 8); mat += 1) {
    const x = 1.5 + 0.26 * mat;
    goods.push(item(x, x + 0.2, FLOOR, 6.3 - 0.1 * (mat % 3), -7.4, -1.6, mat % 2 === 0 ? 0xb9b07a : 0xa9a26a), face(x, x + 0.2, FLOOR, 6.2, -1.58, 0x2f4a36));
  }
  openFront(shop, { span: open, head: 8, deep: 9, floorColor: 0x7f7766, wallColor: 0xb7a888, ceilingColor: 0x9a8a6a, light: [1.02, 0.96, 0.8] }, goods);
  recess(shop, [17.4, 21.8], { deep: 1.6, head: 7.4, skin: 'stucco', color: 0x9a8d76 });
  turned(shop, 180, [17.4, FLOOR, -1.45], (inner) => {
    slidingDoors(inner, [0, 4.4, 6.5], { leaves: 2, color: OLD_WOOD, kick: 1.6 });
    picture(inner, [0.1, 4.3, 1.7, 6.4], -0.2, frosted, { size: [3.2, 4.2], px: 24, glow: 0.8 });
  });
  siding(shop, [0, wide, 11, eave - 0.1], board, 0.1, 0.7);
  for (const [x0, x1] of [[4, 10], [14, 20]] as const) {
    parts.trim.push(only(block(x0 - 0.16, x1 + 0.16, 11.9, 15, 0.1, 0.3, OLD_WOOD), 'front', 'left', 'right', 'up', 'down'));
    picture(shop, [x0, x1, 12.05, 14.85], 0.33, shoji, { size: [3.2, 2.2], px: 24, glow: 0.62 });
    grille(shop, [x0, x1, 12, 14.9], OLD_WOOD, 0.44);
  }
  wallSign(shop, [1, wide - 1, 8.4, 10.7], [0, 0.35], BOARDS.tatami, { glow: 0.95, px: 28, frame: 0x6a5a3a });
  meter(shop, 16.4, 6.2, 8.4);
}

/** 貸会議室：灰藍的小磚、整排的帶狀窗，一樓的鐵捲門還沒開。 */
export function meetingRooms(shop: Shop, lot: Lot): void {
  const { wide, top } = lot;
  const color = 0x8494a0;
  const deck = hull(shop, lot, { skin: 'brick', color, deck: 0x7f918a });
  groundWall(shop, 'brick', [0, wide, 10.4], color, [[1.2, 14.6, 0, 8.2], [17, 22.4, 0, 8]], 0.5);
  shutter(shop, [1.2, 14.6, 0, 7.8], rolled({ color: '#9aa3a6', seed: 551 }), { z: -0.2, px: 16 });
  lobby(shop, [17, 22.4], 8, 0x8a8d8a, SILVER);
  mailboxes(shop, [15.1, 3.9, 0], 1, 6);
  canopy(shop, [16.4, 23], 8.6, 0.95, 0x6f7d86);
  wallSign(shop, [0.6, 15, 8.85, 10.8], [0, 0.45], BOARDS.rooms, { glow: 0.95, px: 26, frame: 0x8f9694 });
  floors(
    shop, lot,
    {
      skin: 'brick', color, frame: SILVER, from: 10.4, high: 9.4, count: 2, windows: [[1, 11.8], [13.1, 23.9]], sill: 2.6, head: 7, panes: [blinds, office, office, blinds],
      leaves: 4, band: 0.24,
    },
  );
  blade(shop, { x: wide - 0.9, y: 14.3, width: 2.1, height: 6.8, paint: FINS.rooms, frame: 0x26414f, px: 32 });
  wallUnit(shop, 17.4, 20.1, 0.4);
  wallPipe(shop, 0.35, [0.1, top - 0.3], 0x6f7d86);
  weathered(shop, [0.4, wide - 0.4], top - 0.18, 5, 552);
  roofThings(shop, deck, { house: [12, 22, -24, -15, 8.4, 0x93a0a8], units: [4, -7, 3], tank: [6, -18] });
}

/** 額縁：清水模的小樓，一樓是畫框店的玻璃，牆上掛滿空的框。 */
export function frameShop(shop: Shop, lot: Lot): void {
  const { options: { detail } } = shop;
  const { wide, top, deep } = lot;
  const color = 0x98978e;
  const deck = hull(shop, lot, { skin: 'stone', color, deck: 0x8f918c, cap: 0x8a8c88 });
  // 每個空框：左、右、高、木頭的顏色。
  const frames = [[17, 21.4, 4.6, 0x7a5a30], [18.2, 23.2, 3.9, 0x2a2624], [17.6, 20.8, 3.4, 0xb59a5a], [19.6, 22.9, 2.9, 0x5a3a24], [17.4, 19.8, 2.5, 0x8a2f22]] as const;
  glazedShop(shop, lot, {
    skin: 'stone', color, frame: BLACK, up: 11.2, windows: [[7.4, 24, 1, 8]], door: [1.6, 6.4], head: 8, foot: { skin: 'stone', color: 0x7f7e76 },
    room: { deep: 9, floor: 0x8f8a80, wall: 0xd9d6cc, light: [1.04, 1, 0.92] }, back: framed, size: [9, 7],
  }, 'left', [
    // 裁框的工作台，與靠著牆腳疊成一排的空框。
    item(8.4, 14.6, 2.6, 2.8, -5.8, -3.6, 0x9a7a50), ...[8.6, 14.1].flatMap((x) => [item(x, x + 0.3, 0, 2.6, -5.7, -5.4, 0x6a5236), item(x, x + 0.3, 0, 2.6, -4, -3.7, 0x6a5236)]),
    item(9.4, 12.2, 2.8, 2.9, -5.2, -4, 0xe9e4d6), item(12.8, 13.4, 2.8, 3.5, -4.9, -4.4, 0x3f5a6a),
    ...frames.flatMap(([x0, x1, tall, wood], index) => {
      const z = -4.2 + 0.34 * index;
      return [item(x0, x1, 0, tall, z - 0.14, z, wood), face(x0 + 0.28, x1 - 0.28, 0.28, tall - 0.28, z + 0.02, [0xe6e0d0, 0xd9d2c0, 0xf0ebdf][index % 3] ?? 0xe6e0d0)];
    }),
    ...person(15.9, -6.4, { coat: 0x26282a, apron: 0x6a5a48 }, detail),
  ]);
  wallSign(shop, [7.4, 18, 8.7, 10.6], [0, 0.2], BOARDS.frames, { glow: 0.95, px: 26, frame: 0x1c1e1f });
  floors(
    shop, lot,
    {
      skin: 'stone', color, frame: BLACK, from: 11.2, high: 10.1, count: 2, windows: [[2, 7], [9.6, 23.4]], sill: 2.2, head: 7.4, panes: [plants, lace, blinds, office, frosted],
      leaves: 3,
    },
  );
  for (const y of [11.2, 21.3]) {
    shop.parts.matte.push(only(block(0, wide, y - 0.03, y + 0.03, 0, 0.03, 0x6a6962), 'front'));
  }
  wallPipe(shop, wide - 0.4, [0.1, top - 0.3], 0x7d7c74);
  weathered(shop, [0.4, wide - 0.4], top - 0.18, 7, 561);
  roofThings(shop, deck, { house: [3, 12, -24, -15, 8.4, 0xa3a299], units: [16, -8, 2], shed: [15, -20, 0xa9b09c] });
  turned(shop, 90, [wide, 0, 0], (side) => {
    weathered(side, [0.4, deep - 0.4], top - 0.18, 7, 562);
    wallPipe(side, 0.5, [21.6, top - 0.3], 0x7d7c74);
  });
}

/** 表具：灰泥的兩層樓，一樓是細木格子與毛玻璃的拉門；中間讓給電線桿。 */
export function scrollMounter(shop: Shop, lot: Lot): void {
  const { parts, low } = shop;
  const { wide, top } = lot;
  const [color, pole] = [0xa8987c, [9.54, 11.2] as const];
  const deck = hull(shop, lot, { skin: 'stucco', color, deck: 0x8f7263, slot: pole });
  niche(shop, pole, top - 0.16, 'stucco', color);
  for (const [x0, x1] of [[0, pole[0]], [pole[1], wide]] as const) {
    const open: Opening = [x0 + 1, x1 - 1, 0, 7.6];
    groundWall(shop, 'stucco', [x0, x1, 11], color, [open], 0.5);
    recess(shop, [open[0], open[1]], { deep: 1.4, head: 7.6, skin: 'stucco', color: shade(color, 0.92) });
    turned(shop, 180, [open[0], FLOOR, -1.25], (inner) => {
      const span = open[1] - open[0];
      slidingDoors(inner, [0, span, 6.7], { leaves: 3, color: OLD_WOOD, kick: 1.4 });
      picture(inner, [0.1, span - 0.1, 1.5, 6.6], -0.22, shoji, { size: [6, 4], px: 20, glow: 0.62 });
      for (let x = 0.3; !low && x < span; x += 0.34) {
        inner.parts.trim.push(post(x - 0.03, x + 0.03, 1.5, 6.6, 0.08, 0.13, OLD_WOOD));
      }
    });
    storey(shop, 'stucco', [x0, x1, 11, top - 0.12], color, ALU, [{ hole: [x0 + 1.8, x1 - 1.8, 13.4, 17.6], pane: x0 === 0 ? [lace, lace] : [frosted, lace] }]);
    hood(shop, [x0 + 1.5, x1 - 1.5], 18.3, 1, 0x7a5f4a);
    windowRail(shop, [x0 + 1.7, x1 - 1.7], 13.7, 1.3, 0x5f5a50);
  }
  wallSign(shop, [pole[1] + 0.3, wide - 0.4, 8.2, 10.4], [0, 0.35], BOARDS.scrolls, { glow: 0.95, px: 26, frame: 0x3f2c1c });
  sticker(shop, [0.62, 0.72], flat([0.62, 0.72], [0.5, 5, 0.03]), inspected, 40);
  parts.stains.push(stain(4.6, 6, 11, 5, 4, 0, 571));
  roofThings(shop, deck, { rack: [3, 11, -8], tank: [16, -17] });
}

/** 酒：瓦屋頂，鐵捲門還關著，門口疊著酒籃，簷下掛著一顆杉葉紮的球。 */
export function sakeShop(shop: Shop, lot: Lot): void {
  const { parts, low } = shop;
  const { wide } = lot;
  const [plaster, eave] = [0xb5ab96, 15.5];
  gabled(shop, lot, { skin: 'stucco', color: plaster, tile: 0x474c50, eave });
  groundWall(shop, 'stucco', [0, wide, 11], plaster, [[1.2, 13.6, 0, 8], [15.4, 23.2, 0, 7.6]], 0.5);
  shutter(shop, [1.2, 13.6, 0, 7.8], rolled({ color: '#6f7f86', words: [['酒', [0.36, 0.2, 0.28, 0.42]]], ink: '#e9e2cc', font: 'mincho', seed: 581 }), { z: -0.2, px: 16 });
  recess(shop, [15.4, 23.2], { deep: 2.4, head: 7.6, skin: 'stucco', color: 0xa39a84 });
  picture(shop, [15.6, 23, 0.7, 7.4], -2.34, bottles, { size: [8, 6.7], px: 24, glow: 0.5 });
  for (const [x, count, color] of [[16.4, 4, 0xc9a22a], [18, 3, 0xc9a22a], [21.8, 3, 0x2f5a8a]] as const) {
    plasticCrates(shop, [x, FLOOR, -1.4], count, color);
  }
  wallSign(shop, [0.8, wide - 0.8, 8.9, 11.2], [0, 0.4], BOARDS.sake, { glow: 0.95, px: 26, frame: 0x1c2538 });
  siding(shop, [0, wide, 11, eave - 0.1], 0x5f4c3c, 0.1, 0.7);
  // 窗貼在木板的外面，所以整個往前一點。
  turned(shop, 180, [0, 0, 0.15], (boards) => {
    for (const [x0, pane] of [[3, drapes('#a9b0a6')], [14.6, lace]] as const) {
      aluWindow(boards, { hole: [x0, x0 + 6.4, 11.9, 15], pane: [pane, pane] }, ALU, true);
    }
  });
  // 杉球：酒造好了掛上去，慢慢變成咖啡色。
  parts.matte.push(
    tinted(new SphereGeometry(0.52, low ? 7 : 14, low ? 5 : 9), 0x6a5a38).translate(14.5, 7.4, 0.62),
    only(bar([14.5, 7.9, 0.62], [14.5, 9.1, 0.62], 0.04, DARK), 'front', 'left', 'right'),
  );
  sticker(shop, [0.9, 0.62], flat([0.9, 0.62], [14.5, 4.8, 0.03]), stickers, 40);
  parts.matte.push(roller(0.05, 6, 19.3, 7.7, 0.2, 0x6b5230), rail(0, wide, 10.9, 11.05, 0, 0.18, OLD_WOOD), crate(0.1, 0.9, 6.2, 7.4, 0, 0.4, 0xb9b5a4));
  sticker(shop, [1, 1.35], flat([1, 1.35], [23.86, 5, 0.03]), notice('十時開店', '#2a3550'), 48);
}
