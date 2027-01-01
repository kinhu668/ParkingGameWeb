// 5-6 巷子東側、起點右手邊的三間吃的（towerEast.ts）：大衆酒場（早上捲門拉起一半，正在開店）、中華そば（二樓是長了綠鏽的銅板）、弁当・惣菜。
// 座標見 towerLaneKit.ts：這一排的 +x 是南，車從 +x 那一頭開過來，右手邊先看到的是每一間靠 x = wide 的那一端。
import type { BufferGeometry } from 'three';
import { face, fluorescent, item, turned as lathe, type Room } from './interiorKit';
import { bicycle } from './japanBicycle';
import { lantern, lanternPaint } from './japanKit';
import { flat, type SignPainter } from './japanSigns';
import { clothAwning, type Span } from './mainSouthKit';
import { duct } from './neonKit';
import { wallSign } from './neonSigns';
import { block, only, roller, shade, type Point } from './partShapes';
import { person } from './plazaInterior';
import { crate, post, slab } from './plazaStores';
import { balcony, blade, futon, picture, plaque, storey, turned, washing, type Shop } from './riverShopsKit';
import { drapes, frosted, lace, quilt, shoji, washFamily } from './riverShopsPanes';
import { hung, norenPaint } from './showaSignKit';
import { stain, type Opening } from './storefrontKit';
import { bowl, stool } from './towerLaneGoods';
import {
  ALU, armLight, crack, DARK, groundWall, hood, meter, niche, plasticCrates, plinth, recess, serviceEntry, shutter, slidingDoors, sticker, umbrellaStand, vent,
  wallPipe, wallUnit, weathered, windowRail, type Lot,
} from './towerLaneKit';
import { beerPoster, coldCase, lunches, ramenWall } from './towerLanePanes';
import { copperScales, falseFront, hull, roofThings } from './towerLaneRoofs';
import { litRoom } from './towerLaneRooms';
import { FLOOR, glazedShop, openFront, shelfWall, standing } from './towerLaneShops';
import { BOARDS, FINS, inspected, menuRow, notice, rolled, stickers } from './towerLaneSigns';
import { pebbled } from './towerLaneWindows';

const UP = 11.2;

// ── 大衆酒場 ─────────────────────────────────────────────────────────────

const [MOSS_MORTAR, CEDAR, POLE] = [0x99a196, 0x4a3323, [2.8, 4.45]] as const;
const RED_LANTERN = lanternPaint('酒場', '#c0281c', '#f6efe2');
const STRIPS = menuRow(['やきとり', 'もつ煮込み', '冷やっこ', '枝豆', 'おでん', '玉子焼', '熱燗'], '#efe6cc', '#22201c');
const TAVERN_WALL = menuRow(['生ビール', '日本酒', '焼酎', 'やきとり', 'もつ煮', '刺身', '冷やっこ', '枝豆', 'おでん', '煮魚'], '#e9dfc2', '#7a1f18', '#8a6a48');

const BEER = coldCase('ビール・冷酒', [['#3b2213', '#e8dcb4'], ['#3b2213', '#d9e2e6'], ['#23533a', '#efe8d6'], ['#a9bcc4', '#4a78a0']]);
const DRINKS = coldCase('お茶・飲みもの', [['#47713a', '#e9efdc'], ['#8a5a22', '#f0e9d4'], ['#c9782a', '#f2efe6'], ['#9fb9c2', '#3f6f9a']]);
/** 直立的冷藏櫃：左下前方的角、多寬、多高。門是畫的，自己會亮。 */
function coldBox(shop: Shop, [x, y, z]: Point, wide: number, tall: number, door: SignPainter): BufferGeometry {
  picture(shop, [x + 0.02, x + wide - 0.02, y + 0.12, y + tall - 0.02], z + 0.02, door, { size: [1.9, 5.3], px: 72, glow: 0.62 });
  return item(x, x + wide, y, y + tall, z - 1.6, z, 0x9fa4a2);
}

/** 正在開店：椅子倒扣在桌上，老闆站在櫃台前面擦桌子，後面一整排的酒瓶。 */
function tavernInside(shop: Shop, span: Span): void {
  const { options: { detail }, low } = shop;
  const [x0, x1] = span;
  const goods: BufferGeometry[] = [
    item(x0, x1, FLOOR, 4, -9.4, -8.8, 0x59402c), item(x0, x1, 4, 4.14, -9.5, -8.2, 0x8a6a48),
    // 北邊的牆從街上看得到：下半截是深色的木板。
    item(x0, x0 + 0.08, FLOOR, 3.1, -8.8, -0.6, 0x50392a), item(x0, x0 + 0.14, 3.1, 3.24, -8.8, -0.6, 0x6a4a34),
    ...standing(x1 - 2.6, -5.6, { coat: 0x2a3550, apron: 0x1f2a3a, hair: 0xe9e2d0 }, detail),
    coldBox(shop, [x0 + 0.3, FLOOR, -2.6], 1.9, 5.4, BEER),
  ];
  for (const [x, z] of [[x0 + 4, -3.2], [x0 + 7.4, -3.4], [x0 + 4.2, -6.6]] as const) {
    goods.push(item(x - 1.15, x + 1.15, 2.85, 2.98, z - 0.8, z + 0.8, 0x7d6045));
    for (const [dx, dz] of [[-1, -0.65], [1, -0.65], [-1, 0.65], [1, 0.65]] as const) {
      goods.push(item(x + dx - 0.06, x + dx + 0.06, FLOOR, 2.85, z + dz - 0.06, z + dz + 0.06, 0x54402f));
    }
    // 倒扣在桌上的圓凳：椅面朝下，四支腳朝上。
    for (const dx of [-0.55, 0.55]) {
      goods.push(lathe([[0.42, 2.99], [0.42, 3.14], [0.02, 3.14]], x + dx, z, 0x84291f, low ? 5 : 10));
      for (const [lx, lz] of low ? [[0, 0]] as const : [[-0.26, -0.26], [0.26, -0.26], [-0.26, 0.26], [0.26, 0.26]] as const) {
        goods.push(item(x + dx + lx - 0.03, x + dx + lx + 0.03, 3.14, 4.7, z + lz - 0.03, z + lz + 0.03, 0x565b5c));
      }
    }
  }
  for (let x = x0 + 0.6; x < x1 - 0.4; x += low ? 1.1 : 0.42) {
    goods.push(lathe([[0.13, 4.14], [0.13, 4.7], [0.05, 4.86], [0.05, 5.1]], x, -8.9, [0x2a4a34, 0x4a2a16, 0xb9c4bc, 0x24404a][Math.round(x * 5) % 4] ?? 0x2a4a34, low ? 4 : 7));
  }
  openFront(shop, { span, head: 8, deep: 10, floorColor: 0x6f6a60, wallColor: 0xa39278, ceilingColor: 0x8f8069, light: [1.08, 0.94, 0.72], lamp: [2.4, 1.9, 1.2] }, goods);
  shelfWall(shop, [x0 + 0.3, x1 - 0.3, 5.5, 7.4], -9.8, TAVERN_WALL, [x1 - x0 - 0.6, 1.9], 32);
  turned(shop, 90, [x0 + 0.05, 0, 0], (side) => {
    shelfWall(side, [0.9, 9.6, 5.3, 7.2], 0, TAVERN_WALL, [x1 - x0 - 0.6, 1.9], 32);
    picture(side, [0.95, 2.35, 3.35, 5.25], 0.02, beerPoster, { px: 72, glow: 0.58 });
  });
}

export function tavern(shop: Shop, lot: Lot): void {
  const { parts, faces, options: { detail }, low } = shop;
  const { wide, top } = lot;
  const [entry, open]: readonly [Span, Span] = [[5, 11.6], [12.9, 22.7]];
  const deck = hull(shop, lot, { skin: 'stucco', color: MOSS_MORTAR, deck: 0x8a8a83, slot: POLE });
  niche(shop, POLE, top - 0.16, 'stucco', MOSS_MORTAR);
  groundWall(shop, 'stucco', [0, POLE[0], UP], MOSS_MORTAR, []);
  groundWall(shop, 'stucco', [POLE[1], wide, UP], MOSS_MORTAR, [[...entry, 0, 7.5], [...open, 0, 8]], 0.5);
  // 牆的下半截釘著杉木板，底下一道石頭。
  for (const [x0, x1] of [[0, POLE[0]], [POLE[1], entry[0]], [entry[1], open[0]], [open[1], wide]] as const) {
    plinth(shop, [x0, x1], 0.7, 'stone', 0x6d6a62);
    parts.matte.push(only(block(x0, x1, 0.7, 4.2, 0, 0.1, CEDAR), 'front', 'up', 'left', 'right'));
    for (let x = x0 + 0.5; !low && x < x1; x += 0.62) {
      parts.matte.push(only(block(x - 0.05, x + 0.05, 0.7, 4.2, 0.1, 0.15, shade(CEDAR, 1.2)), 'front', 'left', 'right'));
    }
  }

  // 門口：兩扇格子門，左邊牆角疊著啤酒籃。
  recess(shop, entry, { deep: 2.4, head: 7.5, skin: 'stucco', color: 0x8f8f80 });
  turned(shop, 180, [entry[0] + 1.7, FLOOR, -2.2], (inner) => {
    slidingDoors(inner, [0, 4.9, 6.3], { leaves: 2, color: CEDAR, kick: 1.5, mid: 3.8 });
    picture(inner, [0.1, 4.8, 1.6, 6.2], -0.24, shoji, { size: [3.2, 4.2], px: 36, glow: 0.62 });
    for (let x = 0.42; !low && x < 4.8; x += 0.4) {
      inner.parts.trim.push(post(x - 0.035, x + 0.035, 1.6, 6.2, 0.07, 0.13, CEDAR));
    }
    plaque(inner, [0.9, 0.5], [2.45, 4.7, 0.2], notice('準備中', '#7a1f18'));
  });
  parts.stucco.push(only(crate(entry[0], entry[0] + 1.66, FLOOR, 7.4, -2.4, -2.1, 0x8f8f80), 'front', 'right'));
  plasticCrates(shop, [entry[0] + 0.86, FLOOR, -0.95], 3, 0xc9a22a);
  plasticCrates(shop, [entry[1] - 0.86, FLOOR, -0.95], 2, 0xb0362a);

  // 捲門拉起來一半，門檻後面疊著剛送來的酒籃。
  tavernInside(shop, open);
  plasticCrates(shop, [17.7, FLOOR, -0.95], 2, 0x2f5a3c);
  shutter(shop, [open[0], open[1], 5, 7.8], rolled({ color: '#8a938e', words: [['酒場', [0.3, 0.12, 0.4, 0.62]]], ink: '#e9e2cc', font: 'mincho', seed: 401 }), { z: -0.2, px: 34 });

  wallSign(shop, [4.9, wide - 0.4, 9.05, 11.5], [0, 0.55], BOARDS.tavern, { glow: 0.95, px: 48, frame: 0x3a2a1c });
  for (const x of low ? [13] : [7.4, 12, 16.6, 21.2]) {
    armLight(shop, x, 11.6, 0.02);
  }
  // 屋簷下掛著紅燈籠與一條一條的菜單，都在 6 ft 以上。
  for (const x of [entry[0] + 0.4, entry[1] - 0.4]) {
    lantern(parts, faces, [x, 8.5, 0.42], { radius: 0.62, height: 1.7, paint: RED_LANTERN, glow: 0.85, facingDeg: 180 }, detail);
    parts.matte.push(only(block(x - 0.05, x + 0.05, 8.5, 8.62, 0, 0.46, 0x2a2019), 'left', 'right', 'up', 'down'));
  }
  faces.push({ size: [4.2, 1.25], shape: flat([4.2, 1.25], [(entry[0] + entry[1]) / 2, 6.85, 0.12]), paint: STRIPS, cloth: true, px: 46 });

  const windows: readonly Opening[] = [[6.2, 11.4, 13.7, 17.6], [14.2, 19.4, 13.7, 17.6]];
  storey(shop, 'stucco', [0, POLE[0], UP, top - 0.12], MOSS_MORTAR, ALU, []);
  storey(shop, 'stucco', [POLE[1], wide, UP, top - 0.12], MOSS_MORTAR, ALU, windows.map((hole, index) => ({ hole, pane: [lace, drapes('#a88a6a')][index] ?? lace })));
  for (const [x0, x1, y0, y1] of windows) {
    hood(shop, [x0 - 0.3, x1 + 0.3], y1 + 0.6, 1, 0x7a5f4a);
    windowRail(shop, [x0 - 0.1, x1 + 0.1], y0 + 0.25, 1.3, 0x5f5a50);
  }
  duct(shop, 1.3, [7.6, top + 1.8], 0.95, 0.72);
  parts.stains.push(stain(1.3, 1.4, 7.6, 5, 5, 0, 402));
  wallUnit(shop, 12.8, 12.4, 4);
  blade(shop, { x: 22, y: 14.4, width: 2.3, height: 5.6, paint: FINS.tavern, frame: 0x7a1a14, px: 48 });
  meter(shop, 5.05, 9.2, 13);
  wallPipe(shop, wide - 0.28, [0.1, top - 0.3], 0x7f8478);
  weathered(shop, [4.7, wide - 0.3], top - 0.18, 5, 403);
  crack(shop, 20.4, 20.6, 4.6, 0.3, 404);
  crack(shop, 5.4, 19.8, 4, -0.2, 405);
  roofThings(shop, deck, { units: [13, -8, 3], tank: [17, -19], mast: [3, -18, 6.4], garden: [2.4, -7], shed: [5, -21.4, 0xaeb0a0] });
}

// ── 中華そば ─────────────────────────────────────────────────────────────

const [CREAM_TILE, VERDIGRIS, VERMILION] = [0xb9ae98, 0x5a7d6a, 0xa8281c] as const;
const RAMEN_CLOTH = norenPaint('ラーメン', '#b3241c', '#f6efe0', 4);
const RAMEN_LANTERN = lanternPaint('中華', '#efe9da', '#b3241c');

export function ramen(shop: Shop, lot: Lot): void {
  const { parts, faces, options: { detail }, low } = shop;
  const { wide, top } = lot;
  const ridge = falseFront(shop, lot, { skin: 'stucco', color: 0xb0a48e, tile: 0x5b6266, eave: 15, cap: 0x6f9a86 });
  const [first, second]: readonly [Opening, Opening] = [[1.3, 9, 2.9, 7.5], [15.6, 23.2, 2.9, 7.5]];
  const door: Span = [9.9, 14.7];
  const goods: BufferGeometry[] = [
    item(1, 23.4, 0, 3.4, -5.2, -4.8, VERMILION), item(0.9, 23.5, 3.4, 3.56, -5.8, -4.4, 0xc99a62), item(1, 23.4, 0, 3.2, -10.6, -8.6, 0xaab0b0),
    item(1, 23.4, 3.2, 3.3, -10.6, -8.5, 0xc4c9c8),
    ...person(6, -7.2, { coat: 0xe9e6dc, hair: 0xe9e6dc, apron: 0xe2ded2 }, detail), ...person(19.4, -3.4, { coat: 0x4a4f5a, away: true, seat: 2.1 }, detail),
  ];
  // 櫃台的前面：一片一片的美耐板，鋁的壓條和踢腳。
  if (!low) {
    goods.push(item(1, 23.4, FLOOR, 1, -4.8, -4.74, 0x8f9392), item(1, 23.4, 3.2, 3.3, -4.8, -4.74, 0xa9adab));
    for (let x = 3.3; x < 23; x += 2.3) {
      goods.push(face(x, x + 0.05, 1, 3.2, -4.77, 0x6f1610));
    }
  }
  for (const x of low ? [4, 8, 17, 21] : [2.6, 4.8, 7, 9.2, 15, 17.2, 19.4, 21.6]) {
    goods.push(...stool(x, -3.4, 2.1, 0xc22a20, low));
  }
  for (const x of [4.8, 19.4]) {
    goods.push(...bowl(x, 3.56, -5, 0xb8281c, 0xc98a3a, low));
  }
  for (const [x, radius, high] of [[3.4, 0.9, 1.7], [5.8, 0.9, 1.7], [9.4, 0.7, 1.1]] as const) {
    goods.push(lathe([[radius, 3.3], [radius, 3.3 + high], [radius * 0.9, 3.3 + high], [0.02, 3.2 + high]], x, -9.6, 0xc2c7c6, low ? 7 : 14));
  }
  glazedShop(shop, lot, {
    skin: 'brick', color: CREAM_TILE, frame: 0x5a2a1c, up: UP, windows: [first, second], door, head: 7.5, foot: { skin: 'brick', color: 0x8a3226 },
    room: { deep: 11, floor: 0x8f8472, wall: 0xc9b48e, light: [1.12, 1, 0.78], lamp: [2.5, 2.25, 1.75] }, back: ramenWall, size: [12, 7],
  }, 'left', goods);
  for (const [x0] of [first, second]) {
    picture(shop, [x0 + 0.25, x0 + 1.65, 5.3, 7.2], -0.46, x0 < 5 ? notice('冷やし中華', '#2f6f9a') : notice('餃子 350円', '#a8241a'), { size: [1.4, 1.9], px: 56 });
  }
  sticker(shop, [0.62, 0.72], flat([0.62, 0.72], [15.15, 5.2, 0.03]), inspected);

  // 紅暖簾、一對燈籠、店招。
  parts.matte.push(roller(0.05, 5.6, 12.3, 7.95, 0.3, 0x6b5230));
  faces.push({ size: [5.2, 1.75], shape: hung([5.2, 1.75], [12.3, 7.02, 0.28], 4, 0.26, low), paint: RAMEN_CLOTH, cloth: true, px: 46 });
  for (const x of [9.3, 15.3]) {
    lantern(parts, faces, [x, 8.3, 0.4], { radius: 0.5, height: 1.5, paint: RAMEN_LANTERN, glow: 0.85 }, detail);
    parts.matte.push(only(block(x - 0.04, x + 0.04, 8.3, 8.42, 0, 0.44, 0x2a2019), 'left', 'right', 'up', 'down'));
  }
  wallSign(shop, [2.2, wide - 0.3, 8.5, 11.25], [0, 0.55], BOARDS.ramen, { glow: 0.95, px: 48, frame: 0x5a0f0a });

  // 看板建築：二樓整面是長了綠鏽的銅板，三扇直長的窗，頂上一層一層挑出來的飛簷。
  const windows: readonly Opening[] = [[3.6, 7, 13.4, 18], [10.5, 13.9, 13.4, 18], [17.4, 20.8, 13.4, 18]];
  storey(shop, 'stucco', [0, wide, UP, top - 0.12], VERDIGRIS, 0x5a4432, windows.map((hole, index) => ({ hole, pane: [lace, drapes('#c9b48a'), frosted][index] ?? lace })));
  copperScales(shop, [0.9, wide - 0.9, UP + 0.5, 19.9], windows, 0.06);
  for (const [x0, x1, y0, y1] of windows) {
    parts.metal.push(
      only(block(x0 - 0.42, x0 - 0.05, y0 - 0.1, y1 + 0.42, 0.02, 0.24, 0x6f9a86), 'front', 'left', 'right', 'up'),
      only(block(x1 + 0.05, x1 + 0.42, y0 - 0.1, y1 + 0.42, 0.02, 0.24, 0x6f9a86), 'front', 'left', 'right', 'up'),
      slab(x0 - 0.5, x1 + 0.5, y1 + 0.42, y1 + 0.78, 0.02, 0.42, 0x7fa892), slab(x0 - 0.5, x1 + 0.5, y0 - 0.42, y0 - 0.1, 0.02, 0.4, 0x7fa892),
    );
  }
  for (const [y, tall, out] of [[19.9, 0.4, 0.4], [20.3, 0.5, 0.72], [20.8, 0.62, 1.05]] as const) {
    parts.metal.push(block(0, wide, y, y + tall, 0, out, shade(0x6f9a86, 0.92 + 0.08 * out)));
  }
  for (let x = 1; !low && x < wide - 0.5; x += 1.25) {
    parts.metal.push(only(block(x - 0.16, x + 0.16, 19.95, 20.26, 0.4, 0.58, 0x86ad98), 'front', 'left', 'right', 'down'));
  }
  for (const x of [0.02, wide - 0.9]) {
    parts.metal.push(only(block(x, x + 0.88, UP, 19.9, 0, 0.3, 0x6a9480), 'front', 'left', 'right'));
  }
  duct(shop, 1.15, [8, top + 1.6], 1, 0.7);
  parts.metal.push(slab(0.5, 1.9, 7.2, 8, 0, 0.9, 0x9aa0a3));
  parts.stains.push(stain(1.2, 1.4, 7.2, 5, 4, 0, 413));
  weathered(shop, [2, wide - 0.4], 19.8, 5, 414);
  serviceEntry(shop, 22.4, 17.4, 11.3);
  roofThings(shop, ridge, { mast: [wide / 2, -15, 6] });
}

// ── 弁当・惣菜 ───────────────────────────────────────────────────────────

const [SHEET, ORANGE] = [0xaeb7bd, 0xd8781c] as const;

/** 橫貼的鐵皮牆板：每一條的下緣有一道影子，遇到窗就斷開。 */
function laps({ parts, low }: Shop, [x0, x1, y0, y1]: Opening, holes: readonly Opening[], color: number): void {
  for (let y = y0 + 0.7; y < y1; y += low ? 2.1 : 0.7) {
    let from = x0;
    for (const [h0, h1] of [...holes.filter(([, , low0, high0]) => y > low0 - 0.2 && y < high0 + 0.2), [x1, x1] as const]) {
      if (h0 - from > 0.2) {
        parts.trim.push(only(block(from, h0 - (h0 === x1 ? 0 : 0.12), y - 0.05, y + 0.02, 0, 0.05, shade(color, 0.72)), 'front', 'down'));
      }
      from = h1 + 0.12;
    }
  }
}

export function bento(shop: Shop, lot: Lot): void {
  const { parts, options: { detail }, low } = shop;
  const { wide, top } = lot;
  const ridge = falseFront(shop, lot, { skin: 'stucco', color: SHEET, tile: 0x6f4d3e, metal: true, eave: 15.4 });
  const [entry, counter]: readonly [Span, Opening] = [[0.9, 7.5], [8.8, 21.4, 3.3, 7.4]];
  groundWall(shop, 'stucco', [0, wide, UP], SHEET, [[...entry, 0, 7.4], counter], 0.5);
  plinth(shop, [entry[1], wide], 3.1, 'brick', 0xc2beb2);
  plinth(shop, [0, entry[0]], 3.1, 'brick', 0xc2beb2);
  parts.trim.push(slab(counter[0] - 0.1, counter[1] + 0.1, 3.13, 3.33, -0.6, 0.17, 0xc9ccc8));

  // 外帶的窗口：斜斜的玻璃櫃裡一排一排的便當，後面兩個人在裝菜。
  const goods: BufferGeometry[] = [
    item(9, 17.6, 0, 3.3, -3, -0.7, 0xd9d6ca), item(9, 17.6, 4.6, 4.66, -2.6, -0.9, 0xb9c4c2), item(9, 17.6, 5.5, 5.58, -2.6, -1.2, 0xc9ccc8),
    item(9, 9.08, 3.3, 5.5, -2.8, -0.8, 0xb9c4c2), item(17.52, 17.6, 3.3, 5.5, -2.8, -0.8, 0xb9c4c2),
    item(18, 21.2, 0, 3.3, -3, -1.2, 0xd9d6ca),
    // 收銀機、保溫的飯桶、一疊塑膠袋、飲料的小冰箱。
    item(18.3, 19.3, 3.3, 3.7, -2.5, -1.6, 0x3a3f42), item(18.4, 19.2, 3.7, 4.3, -2.2, -2, 0x4a5054), face(18.48, 19.12, 3.78, 4.22, -1.98, 0x7fc0b4),
    lathe([[0.42, 3.3], [0.46, 4.1], [0.4, 4.25], [0.02, 4.32]], 20.4, -2, 0xb9bfbe, low ? 7 : 14),
    item(19.5, 19.9, 3.3, 3.62, -1.9, -1.4, 0xe9e6dc), coldBox(shop, [19.2, 0, -7.6], 2.3, 6.2, DRINKS), item(8.7, 21.6, 0, 3.2, -9.6, -7.8, 0xb4babb),
    ...person(11.8, -4.6, { coat: 0xeceae2, hair: 0xeceae2, apron: 0xd8781c }, detail), ...person(18.8, -5.2, { coat: 0xeceae2, hair: 0xeceae2, apron: 0xd8781c }, detail),
  ];
  for (const [y, z] of [[3.32, -1.4], [4.68, -1.7]] as const) {
    for (let x = 9.5; x < 17.3; x += low ? 2.1 : 1.05) {
      const [box, main] = [
        [0x2a1a16, 0xb3241c, 0x3a2a20][Math.round(x * 3 + y) % 3] ?? 0x2a1a16, [0xc98436, 0x9a5a2a, 0xd8a04a, 0x7f9a4a][Math.round(x * 7 + y * 3) % 4] ?? 0xc98436,
      ];
      goods.push(
        item(x - 0.46, x + 0.46, y, y + 0.16, z - 0.4, z + 0.4, box), item(x - 0.41, x + 0.02, y + 0.16, y + 0.24, z - 0.34, z + 0.34, 0xf4f0e4),
        item(x + 0.05, x + 0.41, y + 0.16, y + 0.27, z - 0.34, z + 0.05, main),
      );
      if (!low) {
        goods.push(item(x + 0.05, x + 0.41, y + 0.16, y + 0.23, z + 0.08, z + 0.34, 0x6f9a4a), face(x - 0.24, x - 0.14, y + 0.2, y + 0.3, z + 0.35, 0xc22a28));
      }
    }
  }
  const room: Room = { x0: 8.6, x1: 21.7, frontZ: -0.6, backZ: -9.7, ceiling: 7.8, floorColor: 0x8f8c82, wallColor: 0xdad8cc, ceilingColor: 0xdddbd0 };
  litRoom(shop, room, [1.04, 1, 0.9], goods, (low ? [15] : [11.4, 15, 18.8]).map((x) => fluorescent(x, 7.6, -3.6, 3, [2.4, 2.35, 2.1])));
  shelfWall(shop, [9, 21.2, 5.75, 7.2], -9.6, lunches, [12.2, 1.45]);
  parts.glass.push(only(crate(9, 17.6, 3.32, 5.5, -0.78, -0.76, 0xffffff), 'front'));
  turned(shop, 90, [room.x0 + 0.05, 0, 0], (side) => {
    shelfWall(side, [0.9, 9.6, 5.75, 7.2], 0, lunches, [12.2, 1.45]);
  });

  // 凹進去的門口：一台送貨的腳踏車、一疊塑膠籃、後面的鋁門。
  recess(shop, entry, { deep: 3, head: 7.4, skin: 'stucco', color: 0xa4adb2 });
  turned(shop, 180, [entry[0] + 0.6, FLOOR, -2.8], (inner) => {
    slidingDoors(inner, [0, 5.4, 6.4], { leaves: 2, color: ALU, kick: 2.4 });
    picture(inner, [0.1, 5.3, 2.5, 6.3], -0.17, pebbled, { size: [3.2, 4.2], px: 24, glow: 0.7 });
    sticker(inner, [0.9, 0.62], flat([0.9, 0.62], [4.3, 4.6, 0.12]), stickers);
  });
  if (low) {
    plasticCrates(shop, [5.9, FLOOR, -1.6], 3, 0x2f5a8a);
  } else {
    bicycle({ ...parts, steel: parts.metal }, [4.1, FLOOR, -1.15], 86, 0x3f6a5a, detail);
  }
  umbrellaStand(shop, [1.6, FLOOR, -2.1]);

  parts.matte.push(roller(0.1, 14, 15.2, 8.35, 0.12, 0x6b6460));
  clothAwning(parts, { x0: 8.1, x1: wide - 0.2, wall: [8.4, 0.06], edge: [7.35, 1.12], valance: 0.42, stripe: 0.7, colors: [ORANGE, 0xe9e2cc], scalloped: true }, detail);
  wallSign(shop, [0.4, wide - 0.4, 8.65, 11], [0, 0.55], BOARDS.bento, { glow: 0.95, px: 48, frame: 0xa24a08 });

  const windows: readonly Opening[] = [[2.2, 8.2, 11.9, 18.2], [14.6, 19.8, 14, 17.8]];
  storey(shop, 'stucco', [0, wide, UP, top - 0.12], SHEET, ALU, [{ hole: windows[0] ?? [0, 0, 0, 0], pane: drapes('#d3c7a8') }, { hole: windows[1] ?? [0, 0, 0, 0], pane: lace }]);
  laps(shop, [0, wide, UP, top - 0.3], windows, SHEET);
  balcony(shop, { span: [1, 12.4], y: 11.7, out: 0.98, fence: 'bars', color: 0x8f9896, slab: 0xa9aca8 });
  washing(shop, [2, 8.6], 18.6, 0.66, washFamily);
  futon(shop, 10.4, 15.2, 0.9, 2.9, quilt('#efe3d6', '#d99a9a'));
  hood(shop, [14.3, 20.1], 18.5, 1, 0x7f8a86);
  wallUnit(shop, 17, 11.4, 1.2);
  vent(shop, 21.6, 12.8, 421);
  serviceEntry(shop, 13.4, 19.6, 11.2);
  meter(shop, 8.1, 6.2, 8.2);
  wallPipe(shop, wide - 0.28, [0.1, top - 0.3], 0x9aa3a8);
  weathered(shop, [0.3, wide - 0.3], top - 0.18, 4, 422);
  roofThings(shop, ridge, { mast: [wide / 2, -9, 5.4] });
  parts.trim.push(only(block(0, wide, UP - 0.12, UP + 0.12, 0, 0.12, DARK), 'front', 'up', 'down'));
}
