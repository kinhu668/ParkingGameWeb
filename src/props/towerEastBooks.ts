// 5-6 巷子東側（towerEast.ts）停車塔對面的古書店與隔壁的理容店：倒車與停好之後，後照鏡與車尾的鏡頭看的就是它們；還有起點右手邊的茶舖（樓梯間是一座鐵的螺旋梯）。
// 座標見 towerLaneKit.ts：這一排的 +x 是南。
import { CylinderGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { shape } from './hinodeMartSigns';
import { fluorescent, item, pick, plain, turned as lathe, type Room } from './interiorKit';
import { fillBox, flat, type SignPainter } from './japanSigns';
import type { Span } from './mainSouthKit';
import { wallSign } from './neonSigns';
import { block, only, polygons, roller, shade } from './partShapes';
import { bookStack, facedBook, pendant, person } from './plazaInterior';
import { crate, post, rail, slab } from './plazaStores';
import { aluWindow, blade, BRONZE, picture, plaque, sashes, storey, turned, WARM, type Shop } from './riverShopsKit';
import { blinds, drapes, frosted, lace, oldBooks, plants, washTowels } from './riverShopsPanes';
import { strip, tag } from './riverShopsSigns';
import { hung, norenPaint } from './showaSignKit';
import { tube, wall, type Opening } from './storefrontKit';
import { barberChair, canister, leaning } from './towerLaneGoods';
import {
  ALU, armLight, crack, EDGE, groundWall, hood, mailboxes, meter, niche, plinth, recess, serviceEntry, slidingDoors, steelDoor, sticker, vent, wallPipe, wallUnit,
  weathered, windowRail, type Lot,
} from './towerLaneKit';
import { mirrors, teaTins } from './towerLanePanes';
import { hull, roofThings, spiralStair } from './towerLaneRoofs';
import { boxed, litRoom } from './towerLaneRooms';
import { FLOOR, floors, glazedShop, openFront, shelfWall, standing } from './towerLaneShops';
import { BOARDS, FINS, inspected, notice, painted, stickers } from './towerLaneSigns';
import { cartons, office, pebbled } from './towerLaneWindows';

// ── 古書 ─────────────────────────────────────────────────────────────────

const [UMBER_TILE, WOOD, SPINES] = [0x9a8672, 0x6f4c33, [0x8a3a30, 0x2f4d68, 0x4a6b52, 0xb9954e, 0xd6ccb4, 0x5d4159, 0xa65f38, 0x39414a, 0xe2dac6, 0x7b8a62]] as const;
const PAPER = '#f2ead6';
const UNIFORM = [tag('均一 100円', '#fbf3dc', '#b3241c', 'mincho'), tag('三冊 200円', '#fbf3dc', '#23415e', 'mincho'), tag('文庫 50円', '#fbf3dc', '#2f5a3c', 'mincho')] as const;
const SUBJECTS = [strip('文学', PAPER, '#2b2320'), strip('歴史', PAPER, '#7a2a1e'), strip('美術', PAPER, '#2b2320'), strip('地図', PAPER, '#23415e')] as const;

/** 一排立著的舊書：書背朝街、頂上看得到書口，最南邊那一本看得到封面。 */
function bookRow([left, right]: Span, y: number, front: number, rng: Rng, low: boolean): BufferGeometry {
  const [faces, tones]: [Vector3[][], number[]] = [[], []];
  for (let x = left; x < right - 0.1; ) {
    const [wide, tall, back] = [(0.08 + 0.09 * rng()) * (low ? 3.4 : 1), 0.62 + 0.24 * rng(), front - 0.52];
    const end = Math.min(right, x + wide);
    const color = shade(pick(rng, SPINES, SPINES[0]), 0.85 + 0.3 * rng());
    const at = (px: number, py: number, pz: number): Vector3 => new Vector3(px, y + py, pz - py * 0.12);
    const [a, b] = [x, end - 0.01];
    faces.push(
      [at(a, 0, front), at(b, 0, front), at(b, tall, front), at(a, tall, front)], [at(a, tall, front), at(b, tall, front), at(b, tall, back), at(a, tall, back)],
      [at(b, 0, front), at(b, 0, back), at(b, tall, back), at(b, tall, front)],
    );
    tones.push(color, 0xd8ccb0, shade(color, 0.8));
    if (!low && rng() < 0.3) {
      faces.push([
        at(a + 0.02, tall * 0.55, front + 0.01), at(b - 0.02, tall * 0.55, front + 0.01), at(b - 0.02, tall * 0.85, front + 0.01), at(a + 0.02, tall * 0.85, front + 0.01),
      ]);
      tones.push(0xe9dfc6);
    }
    x = end;
  }
  return plain(polygons(faces, tones));
}

/** 門檻裡面的均一台：木箱兩層，下層往前、上層往後，插著一張價錢。 */
function bargainTable(shop: Shop, [left, right]: Span, seed: number): BufferGeometry[] {
  const { low } = shop;
  const rng = createRng(seed);
  const goods: BufferGeometry[] = [];
  for (const [y, back, front] of [[1.5, -2.1, -0.72], [2.75, -2.1, -1.3]] as const) {
    goods.push(
      item(left, right, y - 0.22, y, back, front, shade(WOOD, 1.25)), item(left, right, y, y + 0.3, front - 0.06, front, shade(WOOD, 1.35)),
      item(left, left + 0.08, y, y + 0.42, back, front - 0.06, shade(WOOD, 1.15)), item(right - 0.08, right, y, y + 0.42, back, front - 0.06, shade(WOOD, 1.15)),
      bookRow([left + 0.12, right - 0.12], y, front - 0.1, rng, low),
    );
  }
  for (const x of [left + 0.05, right - 0.2]) {
    goods.push(item(x, x + 0.15, FLOOR, 2.75, -2.05, -1.9, WOOD), item(x, x + 0.15, FLOOR, 1.4, -0.95, -0.8, WOOD));
  }
  const middle = (left + right) / 2;
  picture(shop, [middle - 1.1, middle + 1.1, 3.72, 4.47], -1.72, UNIFORM[seed % 3] ?? UNIFORM[0], { px: 60, glow: 0.95 });
  goods.push(item(middle - 1.14, middle + 1.14, 3.68, 4.51, -1.8, -1.74, WOOD));
  return goods;
}

function booksInside(shop: Shop, span: Span): void {
  const { options: { detail }, low } = shop;
  const [x0, x1] = span;
  const rng = createRng(0xb1b0);
  const spines = { size: [9, 7.4] as const, px: 50, glow: 0.62 };
  const [goods, lamps]: [BufferGeometry[], BufferGeometry[]] = [[], []];
  goods.push(...bargainTable(shop, [x0 + 0.5, x0 + 6.3], 30), ...bargainTable(shop, [x0 + 9.8, x0 + 15.2], 31), ...bargainTable(shop, [x0 + 16.6, x1 - 0.4], 32));
  // 往裡走的書架：車從南邊來，看得到的是每一座朝南的那一面。
  for (const [index, x] of [x0 + 7.6, x0 + 15.9].entries()) {
    goods.push(item(x - 0.6, x + 0.6, FLOOR, 7.5, -12, -3.2, 0x6b4a30));
    turned(shop, 90, [x + 0.62, 0, 0], (side) => {
      picture(side, [3.3, 11.9, 0.7, 7.3], 0, oldBooks, spines);
    });
    picture(shop, [x - 0.36, x + 0.36, 4.4, 6.6], -3.16, SUBJECTS[index] ?? SUBJECTS[0], { size: [0.72, 2.2], px: 56, glow: 0.9 });
  }
  turned(shop, 90, [x0 + 0.05, 0, 0], (side) => {
    picture(side, [2.2, 12.8, 0.7, 7.5], 0, oldBooks, spines);
  });
  turned(shop, 270, [x1 - 0.05, 0, 0], (side) => {
    picture(side, [-12.8, -2.2, 0.7, 7.5], 0, oldBooks, spines);
  });
  for (let x = x0 + 0.2; x < x1 - 4; x += 8) {
    picture(shop, [x, Math.min(x1, x + 8), 0.7, 7.7], -13.8, oldBooks, spines);
  }
  // 老闆在門口把書排出來；地上一疊一疊還沒上架的。
  goods.push(
    ...standing(x0 + 8.4, -2, { coat: 0x5a6a5a, hair: 0x9a948c, apron: 0x2a3a4a }, detail), item(x0 + 17.6, x1 - 1, FLOOR, 3.4, -11.4, -9.8, WOOD),
    ...standing(x0 + 20, -12.2, { coat: 0x7a6a58, seat: 2.4 }, detail),
  );
  for (const [x, z, count] of [[x0 + 8.9, -1.1, 6], [x0 + 7.5, -1.2, 9], [x0 + 15.9, -1.1, 7], [x0 + 6.7, -4.6, 11], [x0 + 10, -5.4, 8]] as const) {
    goods.push(bookStack(x, FLOOR, z, low ? 4 : count, detail, rng));
  }
  for (let x = x0 + 10.4; !low && x < x1 - 1; x += 1.05) {
    goods.push(facedBook(x, 4.7, -2.5, 1, rng));
  }
  goods.push(item(x0 + 9.8, x1 - 0.4, 4.6, 4.7, -2.9, -2.3, shade(WOOD, 1.2)));
  for (const [x, z] of [[x0 + 3.6, -3.6], [x0 + 11.8, -3.8], [x0 + 19.6, -3.4], [x0 + 11.8, -9.4]] as const) {
    const { solid, light } = pendant(x, 6.9, z, 0.62, 8.2, 0xe9e2cf, WARM, detail);
    goods.push(...solid);
    lamps.push(light);
  }
  openFront(shop, { span, head: 8.2, deep: 14, floorColor: 0x8a7256, wallColor: 0xb9a684, ceilingColor: 0xc4b698, light: [1.06, 0.9, 0.68], lamp: [2.3, 2, 1.5] }, goods);
  shop.parts.inside.push(...lamps);
}

export function bookShop(shop: Shop, lot: Lot): void {
  const { parts, low } = shop;
  const { wide, top, deep } = lot;
  const open: Span = [1, wide - 1];
  const deck = hull(shop, lot, { skin: 'stucco', color: 0xb5a998, deck: 0x70847a });
  parts.brick.push(wall([0, wide, 0, 11.9], 0, UMBER_TILE, [[...open, 0, 8.2]], 0.55));
  plinth(shop, [0, open[0]], 1.3, 'stone', 0x7d766a);
  plinth(shop, [open[1], wide], 1.3, 'stone', 0x7d766a);
  booksInside(shop, open);
  // 收在兩旁的木框玻璃門。
  for (const [from, to] of [[open[0], open[0] + 1.5], [open[1] - 1.5, open[1]]] as const) {
    sashes(shop, -0.42, [from + 0.08, to - 0.08], [FLOOR + 0.1, 2.4, 5.2, 8.05], WOOD, 0.2, 0.14);
    parts.matte.push(rail(from, to, FLOOR, 2.3, -0.5, -0.33, shade(WOOD, 0.9)));
    parts.glass.push(only(crate(from + 0.1, to - 0.1, 2.4, 8, -0.43, -0.41, 0xffffff), 'front'));
  }
  plaque(shop, [1.1, 1.5], [open[1] - 0.75, 4.2, -0.3], notice('古本 買入', '#7a2a1e'));

  wallSign(shop, [0.7, wide - 0.7, 8.75, 11.5], [0, 0.42], BOARDS.books, { glow: 0.95, px: 48, frame: 0x2a1c12 });
  for (const x of low ? [12.7] : [4, 9.8, 15.6, 21.4]) {
    armLight(shop, x, 11.6, 0.02);
  }
  floors(shop, lot, {
    skin: 'brick', color: UMBER_TILE, frame: BRONZE, from: 11.9, high: 9.75, count: 2, windows: [[2.2, 9], [11, 14.4], [16.4, 23.2]], sill: 2.2, head: 7,
    panes: [drapes('#a8906a'), oldBooks, lace, plants, cartons, frosted, blinds], band: 0.16,
  });
  windowRail(shop, [2.1, 9.1], 14.4, 1.3, 0x5a5348);
  windowRail(shop, [16.3, 23.3], 24.15, 1.3, 0x5a5348);
  wallUnit(shop, 12.7, 21.4, 2);
  wallUnit(shop, 19.6, 12.2, 0.6);
  for (const x of [0.35, wide - 0.35]) {
    wallPipe(shop, x, [0.1, top - 0.3], 0x7a6a5a);
  }
  serviceEntry(shop, 9.8, 19.8, 11.8);
  weathered(shop, [0.4, wide - 0.4], top - 0.18, 5, 451);
  roofThings(shop, deck, { house: [3, 11, -23, -15, 8.2, 0xb0a492], units: [15, -7, 2], mast: [7, -19, 6.4], tank: [20, -18], garden: [3, -7] });

  // 朝南的側牆比隔壁高出一層樓：早上的太陽正照著，褪色的大字、一扇小窗。
  turned(shop, 90, [wide, 0, 0], (side) => {
    side.faces.push({
      size: [10.4, 7.6], shape: flat([10.4, 7.6], [7.2, 26.6, 0.05]), paint: painted([['古本', 0.02, 0.56, '#6a3f34'], ['高価買取', 0.66, 0.28, '#3f4f6a']], 452, 'mincho'), cloth: true,
      px: 38,
    });
    aluWindow(side, { hole: [16, 18.6, 25, 28.2], pane: pebbled }, ALU, true);
    hood(side, [15.8, 18.8], 28.9, 0.8, 0x7f8a86);
    wallPipe(side, 0.4, [21.6, top - 0.3], 0x8f8576);
    wallPipe(side, 21, [21.6, top - 0.3], 0x8f8576);
    weathered(side, [0.4, deep - 0.4], top - 0.18, 5, 453);
    crack(side, 13.6, 30, 6, 0.2, 454);
  });
}

// ── 理容 ─────────────────────────────────────────────────────────────────

const [WHITE_TILE, SKY, POLE] = [0xcfd2cc, 0x7fa6b8, [6.93, 8.58]] as const;
/** 紅、白、藍的斜條，繞著柱子往上轉。 */
const stripes: SignPainter = (pen, w, h) => {
  fillBox(pen, '#ecebe4', 0, 0, w, h);
  const step = h / 3;
  for (let band = -4; band < 6; band += 1) {
    for (const [at, color] of [[0, '#c0282c'], [0.5, '#24509a']] as const) {
      const y = (band + at) * step;
      shape(pen, color, [[0, y + step], [w, y], [w, y + step * 0.24], [0, y + step * 1.24]]);
    }
  }
  const shine = pen.createLinearGradient(0, 0, w, 0);
  for (const [stop, tone] of [[0, 'rgba(0,0,0,.3)'], [0.3, 'rgba(255,255,255,.2)'], [0.6, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.3)']] as const) {
    shine.addColorStop(stop, tone);
  }
  pen.fillStyle = shine;
  pen.fillRect(0, 0, w, h);
};

/** 理髮廳的三色柱：不鏽鋼的上下蓋，中間是轉動的條紋。6 ft 以上才能凸出牆面。 */
function barberPole({ parts, faces, low }: Shop, x: number, y: number): void {
  const [radius, tall, z, sides] = [0.34, 2.1, 0.62, low ? 8 : 18];
  faces.push({
    size: [2 * Math.PI * radius, tall], shape: new CylinderGeometry(radius, radius, tall, sides, 1, true).translate(x, y + 0.36 + tall / 2, z), paint: stripes, glow: 1, px: 60,
  });
  for (const [from, top0] of [[y, y + 0.36], [y + 0.36 + tall, y + 0.72 + tall]] as const) {
    parts.metal.push(tube(radius + 0.08, radius + 0.08, top0 - from, x, from, z, 0xc6cac8, sides));
  }
  parts.metal.push(
    lathe([[radius + 0.08, y + 0.72 + tall], [radius * 0.7, y + 0.92 + tall], [0.02, y + 1 + tall]], x, z, 0xc6cac8, sides),
    slab(x - 0.12, x + 0.12, y + 0.05, y + 0.3, 0, z, 0x9aa09f), slab(x - 0.12, x + 0.12, y + 0.42 + tall, y + 0.66 + tall, 0, z, 0x9aa09f),
  );
}

export function barber(shop: Shop, lot: Lot): void {
  const { parts, options: { detail }, low } = shop;
  const { wide, top } = lot;
  const deck = hull(shop, lot, { skin: 'stucco', color: 0xbfc2ba, deck: 0xa1a5a1, slot: POLE });
  niche(shop, POLE, top - 0.16, 'brick', WHITE_TILE);
  // 北邊是上樓的門口，南邊是店面；中間讓給電線桿。
  groundWall(shop, 'brick', [0, POLE[0], 11.2], WHITE_TILE, [[1.2, 5.6, 0, 7.6]], 0.5);
  recess(shop, [1.2, 5.6], { deep: 2.6, head: 7.6, skin: 'brick', color: shade(WHITE_TILE, 0.94) });
  steelDoor(shop, 3.5, FLOOR, -2.5, SKY);
  mailboxes(shop, [1.35, 4.1, -2.48], 1, 3);
  meter(shop, 6.2, 6.3, 9);
  sticker(shop, [0.62, 0.72], flat([0.62, 0.72], [6.25, 4.6, 0.03]), inspected);

  const [door, window]: readonly [Span, Opening] = [[9.4, 12.6], [13.5, 20.7, 2.1, 7.7]];
  groundWall(shop, 'brick', [POLE[1], wide, 11.2], WHITE_TILE, [[...door, 0, 7.7], window], 0.5);
  parts.brick.push(
    only(block(POLE[1], door[0], 0, 2, 0, EDGE - 0.05, SKY), 'front', 'up', 'left'), only(block(door[1], wide, 0, 2, 0, EDGE - 0.05, SKY), 'front', 'up', 'left', 'right'),
  );
  sashes(shop, -0.28, [13.56, 17.1, 20.64], [2.2, 7.6], ALU, 0.17, 0.2);
  parts.trim.push(slab(13.4, 20.8, 2, 2.12, -0.3, EDGE - 0.03, 0xb9bdb9));
  recess(shop, door, { deep: 1.7, head: 7.7, skin: 'brick', color: WHITE_TILE });
  turned(shop, 180, [door[0], FLOOR, -1.55], (inner) => {
    slidingDoors(inner, [0, 3.2, 6.8], { leaves: 1, color: ALU, kick: 1.2, board: SKY });
    sticker(inner, [0.9, 0.62], flat([0.9, 0.62], [1.6, 4.8, 0.13]), stickers);
  });

  // 店裡：兩張理髮椅對著牆上的鏡子，一個客人披著白布。
  const room: Room = { x0: 9, x1: 21.2, frontZ: -0.6, backZ: -10.4, ceiling: 8.2, floorColor: 0x9aa09c, wallColor: 0xd9dcd6, ceilingColor: 0xdfe1db };
  const goods: BufferGeometry[] = [
    lathe([[1, 1.9], [0.7, 3.2], [0.34, 4.1], [0.1, 4.3]], 17.6, -5.2, 0xe6e6e0, low ? 7 : 14), ...person(17.6, -7.2, { coat: 0xe9ebe8, hair: 0x3a332e }, detail),
    // 窗邊等人的長椅、雜誌、一盆觀葉植物。
    item(13.7, 16.4, 0, 1.5, -2, -0.9, 0x6a1f22), item(13.7, 16.4, 1.5, 1.66, -2.1, -0.8, 0x7f2a2c), item(14, 14.8, 1.66, 1.86, -1.8, -1.2, 0xd9c9a0),
    item(15, 15.7, 1.66, 1.8, -1.8, -1.2, 0x3f6f8a),
    lathe([[0.34, 2], [0.42, 2.7]], 20.1, -1.2, 0xe2ddd0, low ? 6 : 11), item(19.6, 20.7, 0, 2, -1.7, -0.7, 0x8a6a48),
  ];
  for (const [index, x] of [12, 17.6].entries()) {
    goods.push(...barberChair(x, -5.4, index === 0 ? 0x6a1f22 : 0x1f3a44, low));
  }
  const rng = createRng(0xbab);
  for (let leaf = 0; leaf < (low ? 6 : 16); leaf += 1) {
    const [turn, reach] = [6.28 * rng(), 0.25 + 0.4 * rng()];
    goods.push(leaning([20.1, 2.6, -1.2], [20.1 + reach * Math.cos(turn), 3.4 + 0.9 * rng(), -1.2 + 0.7 * reach * Math.sin(turn)], 0.1, shade(0x4f7f46, 0.8 + 0.5 * rng())));
  }
  goods.push(...boxed(door, 1.7, room.ceiling, room.wallColor));
  litRoom(shop, room, [1, 1.03, 1.02], goods, (low ? [15] : [11.6, 17.6]).map((x) => fluorescent(x, 8, -4.7, 3.6, [2.3, 2.38, 2.35])));
  shelfWall(shop, [room.x0, room.x1, 0.2, 7.8], -10.3, mirrors, [12.2, 7.6], 38);
  turned(shop, 90, [room.x0 + 0.05, 0, 0], (side) => {
    shelfWall(side, [0.9, 10.3, 0.2, 7.8], 0, mirrors, [12.2, 7.6], 38);
  });
  picture(shop, [door[0] + 0.1, door[1] - 0.1, 1.8, 7.2], -1.66, lace, { size: [3.2, 4.2], px: 28 });
  picture(shop, [13.7, 15.1, 5.6, 7.4], -0.46, notice('調髪 1,800円', '#24509a'), { size: [1.4, 1.8], px: 56 });

  wallSign(shop, [9, wide - 0.4, 8.4, 10.8], [0, 0.55], BOARDS.barber, { glow: 0.95, px: 48, frame: 0x9aa4a8 });
  barberPole(shop, 21.02, 6.2);
  const windows: readonly Opening[] = [[1.6, 5.2, 0, 0], [10.4, 14.2, 0, 0], [16, 19.8, 0, 0]];
  for (const [level, y] of [11.2, 21.3].entries()) {
    const holes = windows.map(([x0, x1], index) => ({
      hole: [x0, x1, y + 2.6, y + 6.8] as const, pane: [lace, blinds, drapes('#9ab0b8'), frosted, cartons, lace][index + level * 3] ?? lace,
    }));
    storey(shop, 'brick', [0, POLE[0], y, level === 0 ? 21.3 : top - 0.12], WHITE_TILE, ALU, holes.slice(0, 1));
    storey(shop, 'brick', [POLE[1], wide, y, level === 0 ? 21.3 : top - 0.12], WHITE_TILE, ALU, holes.slice(1));
    for (const [x0, x1] of [[0, POLE[0]], [POLE[1], wide]] as const) {
      parts.brick.push(only(block(x0, x1, y - 0.3, y + 0.3, 0, 0.1, SKY), 'front', 'up', 'down', 'left', 'right'));
    }
    hood(shop, [15.7, 20.1], y + 7.4, 0.95, 0x6f8a96);
    hood(shop, [10.1, 14.5], y + 7.4, 0.95, 0x6f8a96);
  }
  wallUnit(shop, 18, 11.6, 0.6);
  wallUnit(shop, 12.4, 21.8, 0.6);
  vent(shop, 9.4, 13, 461);
  wallPipe(shop, 0.35, [0.1, top - 0.3], 0xb4b8b2);
  wallPipe(shop, wide - 0.35, [9, top - 0.3], 0xb4b8b2);
  weathered(shop, [8.8, wide - 0.4], top - 0.18, 5, 462);
  roofThings(shop, deck, { house: [2, 10, -23, -15, 8.2, 0xbfc2ba], tank: [15.6, -18], units: [13, -7, 2], rack: [2.4, 9, -8], hang: washTowels });
}

// ── 茶 ───────────────────────────────────────────────────────────────────

const [GREEN_TILE, IVORY, SLOT] = [0x5d6f55, 0xb9b39f, 4.9] as const;
const TIN = [0x2f5a3c, 0x7a2a22, 0xb8923f, 0x26343c] as const;
const TEA_CLOTH = norenPaint(' お茶 ', '#3f5a34', '#f1ead2', 4);

/** 南邊是七〇年代的小樓：苔綠的小磚、象牙色的樓板線，一樓是茶舖；北邊留一條縫，立著一座鐵的螺旋梯。 */
export function teaShop(shop: Shop, lot: Lot): void {
  const { parts, faces, options: { detail }, low } = shop;
  const { top } = lot;
  // 樓梯間：地坪、後面的牆、每一層的平台。
  parts.stone.push(only(block(0, SLOT, 0, FLOOR, -7, EDGE - 0.04, 0x8f8c84), 'front', 'up'));
  parts.stucco.push(only(block(0, SLOT, 0, top - 0.4, -7.2, -7, 0x8f8c80), 'front'), only(block(-0.05, 0, 0, 21, -7, 0, 0x8a887c), 'right'));
  spiralStair(shop, [2.35, -2.5], 2.1, [FLOOR, 22.4], 0x6f5a4a);
  for (const y of [11.9, 21.7]) {
    parts.metal.push(slab(0.1, SLOT, y - 0.16, y, -6.9, -4.4, 0x6a5648));
  }
  mailboxes(shop, [0.7, 4, -6.98], 3, 4);

  turned(shop, 180, [SLOT, 0, 0], (main) => {
    const own: Lot = { ...lot, wide: lot.wide - SLOT };
    const { wide } = own;
    const deck = hull(main, own, { skin: 'stucco', color: 0xa8a595, deck: 0x6b8074 });
    main.parts.brick.push(only(block(-0.04, 0, 0, top - 0.2, -7, 0, GREEN_TILE), 'left', 'front'));
    glazedShop(main, own, {
      skin: 'brick', color: GREEN_TILE, frame: BRONZE, up: 11.4, windows: [[0.9, 5.4, 2.2, 7.7], [10.6, 15.8, 2.2, 7.7]], door: [6, 10], head: 7.7,
      foot: { skin: 'stone', color: 0x6a665c },
      room: { deep: 10, floor: 0x7a6248, wall: 0xb9a37c, light: [1.08, 0.96, 0.74], lamp: [2.4, 2.1, 1.6] }, back: teaTins, size: [8, 7],
    }, 'left', [
      item(1.2, 5.2, 0, 2.3, -2.6, -0.8, 0x5d3f28), item(10.8, 15.6, 0, 2.3, -2.6, -0.8, 0x5d3f28), item(1, 15.6, 0, 3.2, -6.4, -4.8, 0x6e4a2e),
      item(0.9, 15.7, 3.2, 3.34, -6.5, -4.6, 0x9a6f44),
      ...(low ? [2, 4, 11.8, 14] : [1.6, 2.3, 3, 3.9, 4.6, 11.2, 11.9, 12.6, 13.6, 14.3, 15]).flatMap((x, index) => canister(
        x, 2.3, -1.3 - 0.35 * (index % 2), 0.72 + 0.18 * (index % 3), TIN[index % 4] ?? TIN[0], low,
      )),
      item(11, 13, 3.34, 4.7, -6.2, -5, 0x8a6a44), ...person(7.8, -7.2, { coat: 0x3f5a34, apron: 0xe2dac2 }, detail),
    ]);
    main.parts.matte.push(roller(0.05, 4.4, 8, 7.98, 0.3, 0x6b5230));
    main.faces.push({ size: [4, 1.75], shape: hung([4, 1.75], [8, 7.05, 0.28], 4, 0.24, low), paint: TEA_CLOTH, cloth: true, px: 46 });
    wallSign(main, [0.4, wide - 0.4, 8.5, 10.9], [0, 0.5], BOARDS.tea, { glow: 0.95, px: 48, frame: 0x26331f });
    // 樓上：整排的古銅色窗，窗台底下一道象牙色的水泥。
    floors(
      main, own,
      { skin: 'brick', color: GREEN_TILE, frame: BRONZE, from: 11.4, high: 10, count: 2, windows: [[0.8, 15.9]], sill: 2.9, head: 7.4, panes: [office, blinds, office], leaves: 6 },
    );
    for (const y of [11.4, 21.4]) {
      main.parts.stucco.push(only(block(0, wide, y - 0.1, y + 1.3, 0, 0.28, IVORY), 'front', 'up', 'down', 'left', 'right'));
    }
    wallUnit(main, 4, 13.1, 0);
    wallUnit(main, 12.6, 23.1, 0);
    wallPipe(main, wide - 0.3, [0.1, top - 0.3], 0x4f5d49);
    serviceEntry(main, 0.6, 19.6, 13);
    weathered(main, [0.3, wide - 0.3], top - 0.18, 5, 471);
    roofThings(main, deck, { house: [2, 9, -24, -16, 8.2, 0xa8a595], tank: [12.6, -19], units: [6, -7, 2], mast: [5, -20, 6.4] });
    blade(main, { x: 0.8, y: 14.6, width: 1.9, height: 5.4, paint: FINS.design, frame: 0x5a5648, px: 40 });
  });
  faces.push({ size: [1.5, 0.75], shape: flat([1.5, 0.75], [2.4, 7.2, -6.96]), paint: notice('二階・三階', '#3a3a36', '#d9d5c6'), glow: 0.4, px: 48 });
  parts.trim.push(post(SLOT - 0.12, SLOT, FLOOR, 8, -0.14, 0, 0x6f5a4a));
}
