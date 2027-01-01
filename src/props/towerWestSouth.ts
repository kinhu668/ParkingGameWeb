// 5-6 巷子西側南段的四間（towerWest.ts）：神社隔壁的立ち食いそば，再往南是クリーニング、花、事務用品（在起點後面，空拍與開場的鏡頭才看得到）。
// 座標見 towerLaneKit.ts。
import type { BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { face, item, turned as lathe } from './interiorKit';
import { flat } from './japanSigns';
import { clothAwning, flowerBush } from './mainSouthKit';
import { duct } from './neonKit';
import { wallSign } from './neonSigns';
import { roller, shade } from './partShapes';
import { person } from './plazaInterior';
import { crate, rail, slab } from './plazaStores';
import { aluWindow, balcony, easel, picture, storey, turned, washing, type Shop } from './riverShopsKit';
import { blinds, bouquets, drapes, frosted, lace, washFamily, washTowels } from './riverShopsPanes';
import { hung, norenPaint } from './showaSignKit';
import { stain } from './storefrontKit';
import { bowl } from './towerLaneGoods';
import {
  ALU, armLight, crack, DARK, grille, groundWall, hood, meter, plinth, recess, serviceEntry, shutter, sticker, umbrellaStand, vent, wallPipe, wallUnit, weathered,
  windowRail, type Lot,
} from './towerLaneKit';
import { linens } from './towerLanePanes';
import { falseFront, hull, roofThings } from './towerLaneRoofs';
import { canopy, FLOOR, floors, glazedShop, openFront, standing, steam } from './towerLaneShops';
import { BOARDS, chalkMenu, inspected, menuRow, notice, painted, rolled, stickers, ticketMachine } from './towerLaneSigns';
import { cartons, office, pebbled } from './towerLaneWindows';

// ── 立ち食いそば ─────────────────────────────────────────────────────────

const [TERRACOTTA, NAVY, UP] = [0xb98a6e, '#1f2f52', 10.8];
const NOREN = norenPaint('そばうどん', NAVY, '#f3efe2', 5);
const MENU = menuRow(['かけそば', 'もりそば', '天ぷらそば', '月見そば', 'きつね', 'たぬき', 'カレー', 'いなり'], '#efe2bd', '#22201c', '#6a4a30');
const TODAY = chalkMenu('本日のおすすめ', ['かき揚げそば 480円', 'カレー丼セット 620円', '朝そば 380円']);
const END_MENU = menuRow(['朝そば', 'かき揚げ', 'おにぎり', '冷やし'], '#efe2bd', '#22201c', '#6a4a30');

/** 朝神社的側牆：下半截的水泥、廚房的排煙管、瓦斯表、褪色的大字。 */
function yardSide(shop: Shop, { wide, top, deep }: Lot): void {
  turned(shop, 90, [wide, 0, 0], (side) => {
    const { parts } = side;
    const zinc = 0x9aa0a3;
    parts.stucco.push(rail(0, deep, 0, 4.6, -0.1, 0.1, 0x9f978a));
    parts.metal.push(slab(6.2, 7.9, 7.6, 9.1, 0, 0.92, zinc));
    duct(side, 7.05, [9.1, top + 1.4], 1, 0.66);
    parts.stains.push(stain(7.05, 1.7, 7.6, 5, 5, 0, 211));
    for (const [x0, x1, y0, y1] of [[2, 4.4, 5.2, 7.4], [10.4, 13.2, 5, 7.4]] as const) {
      aluWindow(side, { hole: [x0, x1, y0, y1], pane: frosted }, ALU, true);
      grille(side, [x0 - 0.05, x1 + 0.05, y0 - 0.1, y1 + 0.1], 0x8f9591, 0.24);
      hood(side, [x0 - 0.2, x1 + 0.2], y1 + 0.55, 0.9, 0x87908c);
    }
    for (const [x0, x1, pane] of [[2.4, 6, lace], [12.4, 16, pebbled], [24, 28.4, lace], [34, 37, frosted]] as const) {
      aluWindow(side, { hole: [x0, x1, 13.6, 17.4], pane }, ALU, true);
      hood(side, [x0 - 0.2, x1 + 0.2], 18, 0.9, 0x87908c);
    }
    side.faces.push({
      size: [6.4, 9.4], shape: flat([6.4, 9.4], [20, 10.6, 0.05]),
      paint: painted([['そば', 0.02, 0.4, '#3f4f78'], ['うどん', 0.5, 0.26, '#8f3a2c'], ['神社となり', 0.82, 0.14, '#6a5a4a']], 212, 'mincho'), cloth: true, px: 34,
    });
    wallUnit(side, 16.4, 8.6, 3);
    wallUnit(side, 26, 8.6, 3);
    parts.metal.push(crate(0.6, 1.3, 6.1, 7, 0, 0.5, 0xb9b5a4));
    wallPipe(side, 0.8, [0.1, 6.1], 0xa89f88, 0.06);
    wallPipe(side, 1.12, [0.1, 6.1], 0xa89f88, 0.06);
    wallPipe(side, 14.8, [0.1, top - 0.3], 0x7f6a5a);
    wallPipe(side, 31, [0.1, top - 0.3], 0x7f6a5a);
    vent(side, 9.2, 11.6, 213);
    vent(side, 5.2, 11.2, 214);
    weathered(side, [0.3, deep - 0.4], top - 0.18, 6, 215);
    crack(side, 9.6, 20.2, 6, 0.2, 216);
  });
}

export function sobaStand(shop: Shop, lot: Lot): void {
  const { parts, faces, options: { detail }, low } = shop;
  const { wide, top } = lot;
  const [entry, open]: readonly [readonly [number, number], readonly [number, number]] = [[1.2, 4.9], [5.8, 22.6]];
  const deck = hull(shop, lot, { skin: 'stucco', color: TERRACOTTA, deck: 0x9b9a90 });
  groundWall(shop, 'stucco', [0, wide, UP], TERRACOTTA, [[...entry, 0, 7.6], [...open, 0, 7.8]], 0.5);
  for (const span of [[0, entry[0]], [entry[1], open[0]], [open[1], wide]] as const) {
    plinth(shop, span, 1.6, 'stone', 0x7c766c);
  }
  // 餐券機站在門口的凹處，機器的面就在牆面後面一點。
  recess(shop, entry, { deep: 2.8, head: 7.6, skin: 'stucco', color: 0xb99a84 });
  parts.metal.push(crate(1.5, 3.7, FLOOR, 6.5, -2.4, -0.55, 0xc4c7c4));
  sticker(shop, [2.1, 5.8], flat([2.1, 5.8], [2.6, 3.5, -0.52]), ticketMachine, 64);
  umbrellaStand(shop, [4.25, FLOOR, -1.6]);

  // 櫃台與站著吃的兩個客人；裡面的師傅、煮麵的鍋子、一整排的菜單。
  const counter = -3.5;
  const goods: BufferGeometry[] = [
    item(open[0] + 1.4, open[1], FLOOR, 3.85, counter - 0.3, counter, 0x7a5236), item(open[0] + 1.2, open[1], 3.85, 4, counter - 1.4, counter + 0.35, 0xb98a56),
    item(open[0], open[1], FLOOR, 3.4, -8.6, -6.6, 0xaeb4b4), item(open[0], open[1], 3.4, 3.5, -8.6, -6.4, 0xc6cccb),
    ...standing(9.4, counter + 1.25, { coat: 0x3a4456, away: true }, detail), ...standing(13.2, counter + 1.35, { coat: 0x7b7468, hair: 0x6f6a66, away: true }, detail),
    ...standing(16.9, counter - 2.2, { coat: 0xeae7de, hair: 0xe6e3da, apron: 0x2a3550 }, detail), ...standing(11.4, -5.9, { coat: 0xe4e1d6, hair: 0x2a3550 }, detail),
  ];
  // 櫃台的前面釘著一片一片的木板，底下一根踩腳的鐵管。
  for (let x = open[0] + 2.4; !low && x < open[1]; x += 1.05) {
    goods.push(face(x - 0.03, x + 0.03, FLOOR, 3.85, counter + 0.02, 0x4f3423));
  }
  if (!low) {
    goods.push(item(open[0] + 1.4, open[1], 1.1, 1.2, counter + 0.28, counter + 0.38, 0xa4a8a6));
  }
  for (const x of [9.4, 13.2, 15.4]) {
    goods.push(...bowl(x, 4, counter + 0.05, 0x23262b, 0x8a5a2c, low));
  }
  for (const x of low ? [18.6] : [10.9, 14.6, 18.6, 21.2]) {
    goods.push(lathe([[0.1, 4], [0.12, 4.45], [0.04, 4.5]], x, counter - 0.4, 0xb3281e, 6), lathe([[0.12, 4], [0.13, 4.36], [0.02, 4.4]], x + 0.34, counter - 0.4, 0xc9a86a, 6));
  }
  for (const x of [8.6, 11.4, 14.2]) {
    goods.push(lathe([[0.72, 3.5], [0.72, 4.5], [0.02, 4.5]], x, -7.6, 0xb9bdbb, low ? 6 : 12));
  }
  // 一盤一盤的炸物。
  goods.push(
    item(19, 22, 4, 5.3, counter - 1.3, counter - 0.2, 0xb9a880), item(19.1, 21.9, 4.55, 4.62, counter - 1.2, counter - 0.18, 0xd9a24a),
    item(19.1, 21.9, 5, 5.07, counter - 1.2, counter - 0.18, 0xc98436),
  );
  openFront(shop, { span: open, head: 7.8, deep: 9, floorColor: 0x7d776c, wallColor: 0xd9c8a6, ceilingColor: 0xc9b996, light: [1.12, 0.98, 0.78], lamp: [2.5, 2.2, 1.7] }, goods);
  picture(shop, [open[0] + 0.4, open[1] - 0.4, 5.6, 7.5], -8.85, MENU, { px: 34 });
  turned(shop, 270, [open[1] - 0.05, 0, 0], (side) => {
    picture(side, [-8.4, -1, 5.3, 7.3], 0, END_MENU, { px: 34 });
  });
  // 門檻裡面的立牌，朝著開過來的車，與剛送來的一疊麵箱：整面打開的店，車頭會撞到的地方要看得到東西。
  turned(shop, 180, [11.5, FLOOR, -1], (front) => {
    easel(front, 0, 0, 212, [1.5, 2.8], TODAY, 0x7a5236);
  });
  const trays = low ? 3 : 7;
  for (let tray = 0; tray < trays; tray += 1) {
    const [high, shift] = [2.6 / trays, 0.04 * ((tray * 5) % 3)];
    parts.enamel.push(crate(17.7 + shift, 19.7 + shift, FLOOR + high * tray, FLOOR + high * (tray + 1) - 0.05, -1.75, -0.4 - shift, tray % 3 === 1 ? 0xb9c4c6 : 0xc98a2a));
  }
  faces.push({ size: [0.62, 0.72], shape: flat([0.62, 0.72], [5.35, 5.2, 0.03]), paint: inspected, glow: 0.4, px: 60 });
  sticker(shop, [1.2, 1.7], flat([1.2, 1.7], [23.05, 5, 0.03]), notice('朝六時から', '#a8261c'), 60);

  // 暖簾掛在 6 ft 以上，伸出牆面不到半尺。
  const hem = [6.05, 7.75] as const;
  parts.matte.push(roller(0.05, 12, 14.4, 7.8, 0.3, 0x6b5230));
  faces.push({ size: [11.6, 1.7], shape: hung([11.6, 1.7], [14.4, (hem[0] + hem[1]) / 2, 0.3], 5, 0.3, low), paint: NOREN, cloth: true, px: 40 });
  wallSign(shop, [0.4, wide - 0.4, 8.3, 10.8], [0, 0.5], BOARDS.soba, { glow: 0.95, px: 40, frame: 0x6b2a20 });
  for (const x of low ? [12] : [4, 9.4, 14.8, 20.2]) {
    armLight(shop, x, 10.9, 0.02);
  }

  // 樓上：兩扇窗、一台室外機；廚房的熱氣從北邊的通風帽冒出來。
  storey(shop, 'stucco', [0, wide, UP, top - 0.12], TERRACOTTA, ALU, [{ hole: [2, 7.6, 13.5, 17.8], pane: drapes('#7f9a8a') }, { hole: [14, 19.6, 13.5, 17.8], pane: lace }]);
  for (const x0 of [2, 14]) {
    hood(shop, [x0 - 0.3, x0 + 5.9], 18.5, 1.05, 0x7f8a86);
    windowRail(shop, [x0 - 0.1, x0 + 5.7], 13.8, 1.3, 0x747b78);
  }
  wallUnit(shop, 10.8, 12.6, 4.4);
  vent(shop, 21.8, 12.6, 217, 0.4);
  steam(shop, 21.8, 12.8, 0.45, 5.4, 218);
  serviceEntry(shop, 21.2, 19.8, 11.4);
  meter(shop, 23.25, 6.3, 8.3);
  wallPipe(shop, 0.32, [0.1, top - 0.3], 0x7f6a5a);
  weathered(shop, [0.3, wide - 0.3], top - 0.18, 4.5, 219);
  crack(shop, 12.2, 20.6, 4, 0.3, 220);
  roofThings(shop, deck, { tank: [16, -20], units: [5, -10, 2], mast: [19.6, -9, 6.6], garden: [11, -14] });
  yardSide(shop, lot);
}

// ── 起點後面的三間 ───────────────────────────────────────────────────────

/** 套著塑膠袋掛成一整排的衣服。 */
const garments = (x0: number, x1: number, y: number, z: number, low: boolean): BufferGeometry[] => {
  const rng = createRng(0xc1ea);
  const goods = [item(x0, x1, y, y + 0.08, z - 0.05, z + 0.05, 0xb4b8b6)];
  for (let x = x0 + 0.2; x < x1 - 0.3; x += low ? 1.7 : 0.42) {
    const color = [0xe6e4dc, 0x2b3442, 0xa9b8c4, 0xe9e6de, 0x6a5a4a, 0xc9c4b8][Math.floor(rng() * 6)] ?? 0xe6e4dc;
    goods.push(item(x, x + 0.26, y - 3.1 - 0.5 * rng(), y - 0.15, z - 0.75, z + 0.75, color));
  }
  return goods;
};

export function laundry(shop: Shop, lot: Lot): void {
  const { options: { detail }, low } = shop;
  const { wide, top } = lot;
  const color = 0xcfcabd;
  const deck = hull(shop, lot, { skin: 'stucco', color, deck: 0x788b7d });
  glazedShop(shop, lot, {
    skin: 'stucco', color, frame: ALU, up: 10.8, windows: [[1, 9.2, 2, 7.8], [16, 24.5, 2, 7.8]], door: [10, 15.2], head: 7.8, foot: { skin: 'brick', color: 0x5f8f98 },
    room: { deep: 11, floor: 0xa8a59a, wall: 0xdedcd2, light: [1, 1.02, 0.98] }, back: linens, size: [8, 7.4],
  }, 'right', [
    ...garments(1.2, 15, 7.2, -6.4, low), ...garments(4, 24.4, 7.2, -9, low), item(16.4, 24.4, 0, 3.4, -4.4, -2.8, 0xd9d6ca), item(16.3, 24.5, 3.4, 3.52, -4.5, -2.6, 0x7fb0b8),
    ...person(19.4, -5.4, { coat: 0x7fb0b8, apron: 0xe9e6da }, detail),
  ]);
  wallSign(shop, [0.4, wide - 0.4, 8.4, 10.7], [0, 0.8], BOARDS.laundry, { glow: 0.95, px: 26, frame: 0x8f9694 });
  floors(
    shop, lot,
    {
      skin: 'stucco', color, frame: ALU, from: 10.8, high: 10.3, count: 2, windows: [[3.6, 10.2], [15.2, 21.8]], sill: 0.7, head: 7.2,
      panes: [lace, drapes('#c9b8a0'), frosted, drapes('#8fa3b0')],
    },
  );
  for (const [index, y] of [11.4, 21.6].entries()) {
    balcony(shop, { span: [1.2, wide - 1.2], y, out: 0.98, fence: 'bars', color: 0x9aa3a1, slab: 0xbab6aa });
    washing(shop, index === 0 ? [4, 10.6] : [14.6, 21.4], y + 6.6, 0.72, index === 0 ? washFamily : washTowels);
  }
  wallPipe(shop, 0.35, [0.1, top - 0.3], 0xb0ac9e);
  weathered(shop, [0.3, wide - 0.3], top - 0.18, 5, 231);
  roofThings(shop, deck, { house: [3, 11.4, -30, -21, 8.4, shade(color, 0.96)], tank: [18, -24], rack: [12, 22, -8], hang: washTowels, mast: [8, -25, 6] });
}

const FLOWERS = [[0xd8405a, 0xe6e0d6], [0xe9b43a, 0xf0dc8a], [0xf0eee6, 0xe9d6dc], [0x9a6fb0, 0xc9b0d8], [0xe07a4a, 0xf0c49a]] as const;
export function florist(shop: Shop, lot: Lot): void {
  const { parts, options: { detail }, low } = shop;
  const { wide, top } = lot;
  const color = 0xb4bbb0;
  const ridge = falseFront(shop, lot, { skin: 'stucco', color, tile: 0x5b6f78, metal: true, eave: 15.4 });
  groundWall(shop, 'stucco', [0, wide, 10.8], color, [[0.9, wide - 0.9, 0, 7.8]], 0.5);
  // 兩座階梯一樣的花架：木板一片一片釘，縫是深色的。
  const stairs: BufferGeometry[] = [];
  for (const [x0, x1] of [[3, 9], [14, 21]] as const) {
    stairs.push(item(x0, x1, FLOOR, 2.2, -4.6, -3, 0x8a7458), item(x0, x1, 2.2, 3.4, -6, -4.6, 0x7d6a50));
    for (const [y, z] of low ? [] : [[1.08, -3], [1.64, -3], [2.78, -4.6]] as const) {
      stairs.push(face(x0, x1, y, y + 0.05, z + 0.02, 0x3f3226));
    }
  }
  openFront(shop, { span: [0.9, wide - 0.9], head: 7.8, deep: 10, floorColor: 0x8f8c82, wallColor: 0xd6d9cc, ceilingColor: 0xdadccf, light: [1, 1, 0.9] }, [
    ...stairs, ...standing(11.6, -5, { coat: 0x7a8a6a, apron: 0x2f4a3a }, detail),
  ]);
  picture(shop, [1.2, wide - 1.2, 0.8, 7.2], -9.85, bouquets, { px: 28 });
  const rng = createRng(0xf10a);
  for (const x of low ? [] : [3.6, 4.7, 5.8, 7.2, 8.3, 14.7, 15.9, 17, 18.3, 19.4, 20.4]) {
    const [petal, eye] = FLOWERS[Math.floor(rng() * 5)] ?? FLOWERS[0];
    parts.matte.push(lathe([[0.2, 2.2], [0.28, 2.66], [0.24, 2.66], [0.2, 2.6]], x, -3.75, 0x9a5a3c, 9));
    flowerBush(parts, { at: [x, 2.92, -3.75], radii: [0.36, 0.34, 0.36], leaf: 0x5f8242, petals: [petal, shade(petal, 1.15)], eye, heads: 7, size: 0.16, cards: 14 }, detail, rng);
  }
  for (let index = 0; index < 10; index += 1) {
    const [x, z] = [2 + 2.25 * index + 0.4 * rng(), index % 2 === 0 ? -1.4 : -2.2];
    const [petal, eye] = FLOWERS[Math.floor(rng() * 5)] ?? FLOWERS[0];
    parts.metal.push(lathe([[0.34, FLOOR], [0.44, FLOOR + 1.1], [0.4, FLOOR + 1.1], [0.36, FLOOR + 0.9]], x, z, 0xa9aeac, low ? 6 : 10));
    flowerBush(
      parts, { at: [x, FLOOR + 1.75, z], radii: [0.62, 0.72, 0.6], leaf: 0x56793c, petals: [petal, shade(petal, 1.15)], eye, heads: 16, size: 0.22, cards: 36 }, detail, rng,
    );
  }
  parts.matte.push(roller(0.1, wide - 0.8, wide / 2, 8.75, 0.12, 0x6b6460));
  clothAwning(parts, { x0: 0.4, x1: wide - 0.4, wall: [8.8, 0.06], edge: [7.7, 1.12], valance: 0.42, stripe: 0.8, colors: [0x3a7a4a, 0xe6e3d4], scalloped: true }, detail);
  wallSign(shop, [0.5, wide - 0.5, 9, 11], [0, 0.4], BOARDS.flowers, { glow: 0.95, px: 26, frame: 0x2f4a34 });
  storey(
    shop, 'stucco', [0, wide, 10.8, top - 0.12], color, 0xe0ded4,
    [{ hole: [2.4, 6.6, 13.6, 17.8], pane: drapes('#d9d2bc') }, { hole: [10, 14.2, 13.6, 17.8], pane: lace }, { hole: [17.8, 22, 13.6, 17.8], pane: lace }],
  );
  for (const x0 of [2.4, 10, 17.8]) {
    hood(shop, [x0 - 0.3, x0 + 4.5], 18.5, 1, 0x4a6a54);
  }
  wallPipe(shop, wide - 0.35, [0.1, top - 0.3], 0xa8ada2);
  weathered(shop, [0.3, wide - 0.3], top - 0.18, 4.5, 232);
  roofThings(shop, ridge, { mast: [wide / 2, -14, 5.6] });
}

export function officeSupplies(shop: Shop, lot: Lot): void {
  const { parts } = shop;
  const { wide, top } = lot;
  const color = 0xa3adb2;
  const deck = hull(shop, lot, { skin: 'stucco', color, deck: 0x9fa29e });
  groundWall(shop, 'stucco', [0, wide, 11.8], color, [[1.2, 16.4, 0, 8.4], [19.4, 26.2, 0, 7.8]], 0.5);
  shutter(
    shop, [1.2, 16.4, 0, 8.2], rolled({ color: '#8f9a9c', words: [['事務用品', [0.14, 0.34, 0.72, 0.2]], ['机・椅子・用紙', [0.24, 0.6, 0.52, 0.08]]], ink: '#2a4a6a', seed: 233 }),
    { z: -0.2, px: 22 },
  );
  recess(shop, [19.4, 26.2], { deep: 2, head: 7.8, skin: 'stucco', color: 0x98a1a4 });
  parts.trim.push(slab(20.2, 25.4, FLOOR, 7.2, -2, -1.9, 0x5f686a));
  sticker(shop, [0.9, 0.62], flat([0.9, 0.62], [22.8, 4.8, -1.86]), stickers);
  canopy(shop, [0.6, wide - 0.6], 8.9, 0.95, 0x7f8a8e);
  wallSign(shop, [0.4, wide - 0.4, 9.3, 11.6], [0, 0.7], BOARDS.office, { glow: 0.95, px: 26, frame: 0x8f9694 });
  floors(
    shop, lot,
    {
      skin: 'stucco', color, frame: DARK, from: 11.8, high: 9.8, count: 2, windows: [[1.6, 9.4], [10, 17.8], [18.4, 26.2]], sill: 2.4, head: 7,
      panes: [office, blinds, cartons, office, office], leaves: 3, band: 0.1,
    },
  );
  wallUnit(shop, 13.8, 12.2, 1);
  wallPipe(shop, 0.35, [0.1, top - 0.3], 0x8f989b);
  weathered(shop, [0.3, wide - 0.3], top - 0.18, 5, 234);
  roofThings(shop, deck, { house: [4, 13, -32, -22, 8.6, shade(color, 0.95)], tank: [20, -26], units: [16, -10, 3], mast: [9, -26, 7] });
}
