// 5-5 溫泉街：橋頭的「そば処」，三層樓的老木屋，過橋以前一直看著的那一間。庇上立著大木招牌，角落掛著手打そば的行燈；
// 一樓左邊是擺著蠟碗的櫥窗，中間掛藍染的暖簾，右邊的格子窗裡面坐著客人。單位是英尺；正面朝 +Z，x 往右（北）。
import { flat } from './japanSigns';
import { chair, chunk, counter } from './diningRoomKit';
import { timber } from './backyardHouses';
import { sheet } from './nightSouthKit';
import { bar, block, only, shade, type Point } from './partShapes';
import type { Spot } from './plazaStores';
import { CREAM, DARK, flank, massOf, overhang, shell, snowPent, storey, type Body } from './onsenKit';
import { noodles, shopRoom, standing } from './onsenRooms';
import { andon, carved, eaveLamp, paperLamp, snowySign, wallGlow } from './onsenSigns';
import { groundFrame, showWindow, transom } from './showaHouseKit';
import { clapboards, lattice, mortar, slidingDoors, type ShowaHouse, type ShowaShop } from './showaKit';
import { hung, norenPaint, paperStrip, priceTag } from './showaSignKit';
import { electricalBox, panel, type Opening } from './storefrontKit';

const [X0, X1] = [-40.6, -17.06] as const;
const BODY: Body = { x: [X0, X1], depth: 26, eave: 27.2, rise: 5.9, out: 3.15, snow: 1.55 };
/** 一樓的三間：蠟碗的櫥窗、門口、格子窗；門楣的高度。 */
const SHOW: Opening = [-40.14, -34.95, 2.7, 7.2];
const DOOR: Spot = [-34.5, -28.2];
const WINDOW: Opening = [-27.75, -17.52, 2.5, 7.2];
const HEAD = 7.2;
const PENT = { span: [X0 - 0.15, X1 + 0.35], high: 12.05, foot: 10.78, out: 3.1, snow: 0.95, ice: [0.12, 0.82] } as const;
const SIGN: Opening = [-37.9, -26.6, 11.55, 13.95];

const BOARD = carved({
  text: 'そば処', ground: '#2a180d', ink: '#f7e3b0', wide: 0.62, from: 0.2, small: [['手打', 0.055, 0.1, true], ['きそば', 0.86, 0.09, true]], lamps: 2, seed: 501,
});
// 左右兩幅空著，字才不會被布縫切開。
const NOREN = norenPaint('　そば　', '#1f2f52', '#f4efe2', 4);
const LAMP = paperLamp('手打そば');
const MENU = ['もりそば', 'ざるそば', 'かけそば', '天ぷらそば', '山菜そば', '鴨南蛮', '甘酒', '熱燗'] as const;
const PRICES = ['八百円', '九百円', '八百円', '千二百円', '千円', '千二百円'] as const;

function dining(shop: ShowaShop): void {
  const { faces, low } = shop;
  shopRoom(shop, {
    span: [DOOR[0] - 0.3, X1 - 0.42], deep: [-12, -0.5], high: 8.9, floor: 0x5d5347, walls: 0xb89a68, wood: 0x4a3222, dado: 2.9,
    lamps: [[-32, -4.4], [-26, -3], [-21, -3.4], [-22.6, -8.6]], hang: 6.3, shell: 0x3f5247, seed: 5101,
  }, (room) => {
    const { solid } = room;
    // 靠窗的兩張桌子；後面是墊高的榻榻米。
    for (const [x, z] of [[-25.4, -3], [-20.4, -3.2]] as const) {
      solid.push(chunk(x - 1.5, x + 1.5, 2.3, 2.44, z - 0.95, z + 0.95, 0x8a5c34), chunk(x - 1.2, x + 1.2, 0.1, 2.3, z - 0.12, z + 0.12, 0x4a3020));
      for (const side of [-1, 1] as const) {
        chair(room, [x + side * 2.05, z], (-side * Math.PI) / 2, 0x5a3a26);
      }
      noodles(room, x - 0.5, 2.44, z + 0.2, x < -23 ? 0 : 1, 0.85);
      if (!low) {
        noodles(room, x + 0.5, 2.44, z - 0.1, 2, 0.8);
      }
    }
    solid.push(chunk(-27.4, X1 - 0.45, 0.1, 1.3, -12, -7, 0x5a3c26), chunk(-27.3, X1 - 0.46, 1.3, 1.36, -12, -7.1, 0x9a8f58));
    solid.push(chunk(-24.6, -21.4, 2.1, 2.24, -10.4, -8.6, 0x6b2c1e), chunk(-24.3, -21.7, 1.36, 2.1, -10.1, -8.9, 0x3a2418));
    // 出菜口：櫃台後面站著老闆，頭上一道短簾。
    counter(room, [-34.4, -28.4], [-9.6, -8.4], 3.4, 0x55402e, 0x8a7050);
    solid.push(sheet(-34.2, -28.6, 6.2, 7.5, -8.2, 0x24365c, low ? 2 : 8, 1), sheet(-34.2, -28.6, 7.5, 7.62, -8.18, 0x8a6a42));
    if (!low) {
      standing(room, -31, -10.4, 0.2, { top: 0xe6e0d0, trousers: 0x2a3148, skin: 0xd9a67e, hair: 0x1a1512, tall: 0.96, nod: 0.1, hands: [[-0.42, 3.5, 0.8], [0.42, 3.5, 0.8]] });
    }
    for (const [index, words] of (low ? MENU.slice(0, 4) : MENU).entries()) {
      const size = [0.56, 2.2] as const;
      faces.push({ size, shape: flat(size, [-26.6 + index * (low ? 2.3 : 1.15), 6.2, -11.86]), paint: paperStrip(words, index === 3 ? '#a8281c' : '#1d1a17'), glow: 0.8, px: 36 });
    }
  });
}

/** 櫥窗：兩層架子上的蠟碗，後面糊著紙，前面夾著價錢。 */
function samples(shop: ShowaShop): void {
  const { faces, parts, low } = shop;
  const [x0, x1, y0, y1] = SHOW;
  shopRoom(shop, {
    span: [x0, x1], deep: [-2.6, -0.32], high: y1 + 0.3, floor: 0x6b4a30, walls: 0xd9c79c,
    wood: 0x5a3c26, dado: 2.8, lamps: [[-38.8, -1.1], [-36.2, -1.1]], hang: 6.55, shell: 0xd8d0bc,
    light: [1.1, 0.8, 0.46], reach: 3, seed: 5102,
  }, (room) => {
    for (const [row, y] of [y0 + 0.5, y0 + 2.05].entries()) {
      const front = -0.55 - 0.5 * row;
      room.solid.push(chunk(x0, x1, row === 0 ? 0.2 : y - 0.1, y, -2.6, front, 0x4a2f1e));
      for (const [index, x] of (low ? [-38.6, -36.4] : [-39.2, -37.6, -36]).entries()) {
        noodles(room, x + 0.1 * row, y, front - 0.55, (index + row) % 3, 1.15);
        const tag = [0.6, 0.32] as const;
        // 中間的那一張往旁邊放：正前方是窗戶的直條。
        const beside = x === -37.6 ? 0.55 : 0.1 * row;
        faces.push({ size: tag, shape: flat(tag, [x + beside, y - 0.16, front + 0.03]), paint: priceTag(MENU[(index + row * 3) % 6] ?? '', PRICES[(index + row * 3) % 6] ?? ''), glow: 0.8, px: 64 });
      }
    }
  });
  showWindow(shop, SHOW, 2, DARK);
  parts.stone.push(only(block(x0, x1, 0, 0.5, -0.3, 0.02, 0x7c776c), 'front', 'up'));
}

function groundFloor(shop: ShowaShop): void {
  const { parts, faces, low, rng } = shop;
  groundFrame(shop, [[X0, SHOW[0]], [SHOW[1], DOOR[0]], [DOOR[1], WINDOW[0]], [WINDOW[1], X1]], HEAD, DARK);
  // 門楣上面：一排透著光的欄間，再上去是灰泥與短柱，一直到庇底下。
  const posts = [X0 + 0.22, -34.72, -27.97, X1 - 0.22];
  for (const [index, x] of posts.slice(1).entries()) {
    transom(shop, [(posts[index] ?? X0) + 0.17, x - 0.17, HEAD + 0.62, 9.15], 0x4a3324, [1.1, 0.72, 0.34]);
  }
  mortar(shop, [X0, X1, 9.5, 12.1], 0, CREAM);
  parts.wood.push(
    timber([X0, X1], [9.15, 9.55], [-0.4, 0.045], DARK, rng, 'front', 'down'),
    ...posts.map((x) => timber([x - 0.17, x + 0.17], [HEAD + 0.45, 12], [-0.3, 0.035], DARK, rng, 'front', 'left', 'right')),
    ...[-37.6, -31.4, -24.5, -21].map((x) => timber([x - 0.15, x + 0.15], [9.5, 12], [-0.1, 0.03], DARK, rng, 'front')),
  );
  clapboards(shop, [SHOW[0], SHOW[1], 0.5, SHOW[2]], -0.03, { color: 0x59402c, battens: 0 });
  // 門口：兩扇拉門推開一扇，前面掛著暖簾。
  slidingDoors(shop, [DOOR[0], DOOR[1], 0.14, 6.95], -0.2, { leaves: 4, kick: 1.7, grid: [2, 4], color: 0x5a3d29, slid: { 1: -1.5, 2: 1.5 } });
  parts.stone.push(only(block(DOOR[0], DOOR[1], 0, 0.14, -0.9, 0.02, 0x86817a), 'front', 'up'));
  const cloth = [6, 2.3] as const;
  faces.push({ size: cloth, shape: hung(cloth, [(DOOR[0] + DOOR[1]) / 2, 5.95, 0.03], 5, 0.16, low), paint: NOREN, cloth: true, px: 60 });
  parts.wood.push(only(bar([DOOR[0], 7.06, -0.03], [DOOR[1], 7.06, -0.03], 0.1, 0x9a7a4c), 'left', 'right', 'up', 'down'));
  // 右邊：腰板、細細的直格子，後面是玻璃。
  const [a, b, c, d] = WINDOW;
  clapboards(shop, [a, b, 0.5, c - 0.16], -0.03, { color: 0x59402c, battens: 0 });
  parts.stone.push(only(block(a, b, 0, 0.5, -0.3, 0.02, 0x7c776c), 'front', 'up'));
  parts.wood.push(timber([a, b], [c - 0.16, c + 0.04], [-0.45, 0.045], DARK, rng, 'front', 'up'));
  lattice(shop, [a, b, c, d], 0.02, 0x4a3324, 0.34);
  parts.glass.push(panel(a, b, c, d, -0.3, 0xffffff));
}

/** 橋頭那一面牆：從街面一直看到屋頂。貼著牆 5.5 ft 以內車子開得到，什麼都不能凸出來。 */
function northWall(shop: ShowaShop): void {
  flank(shop, BODY, {
    side: 1, from: 0.4, skirt: 9.7, clad: 'plaster', color: CREAM, beams: [10.2, 18.8, 27.1],
    bands: [
      { hole: [1.4, 4.4, 4.2, 7.2], rooms: 'pp', grid: [2, 3], bright: 0.8 }, { hole: [2.6, 6.2, 13.4, 16.8], rooms: 'ww', grid: [2, 4], bright: 0.8 },
      { hole: [8.4, 14.4, 21.2, 25], rooms: 'pfp', grid: [2, 4] },
    ],
    build: ({ parts, low }, along) => {
      parts.stone.push(only(block(0, along(BODY.depth), 0, 0.4, -0.3, 0.03, 0x7c776c), 'front', 'up'));
      if (!low) {
        electricalBox(parts, 9.6, 11.4, 0.02, 17.4);
      }
    },
  });
}

function build(shop: ShowaShop): void {
  const { rng, parts } = shop;
  samples(shop);
  dining(shop);
  groundFloor(shop);
  northWall(shop);
  flank(shop, BODY, { side: -1, from: 16, clad: 'plaster', color: shade(CREAM, 0.94), beams: [18.8, 27.1] });
  snowPent(shop, PENT);
  const lamps: readonly Point[] = [[-39.6, 9.86, 2.5], [-24.4, 9.86, 2.5], [-18.4, 9.86, 2.5]];
  for (const at of lamps) {
    eaveLamp(shop, at, 10.7, 0xdad4c4);
  }
  for (const x of [-37, -28.8, -20.6]) {
    eaveLamp(shop, [x, 18.05, 1.3], 18.9, 0xdad4c4);
    eaveLamp(shop, [x, 25, 2.35], 25.9, 0xdad4c4);
  }
  storey(shop, BODY, {
    clad: 'plaster', color: CREAM, span: [12.1, 18.7], posts: [-32.3, -25.4], bands: [{ hole: [X0 + 1.1, X1 - 1.1, 13.55, 17.7], rooms: 'ppwwpfdd' }],
    rail: { span: [-25.6, X1 - 0.3], high: [12.75, 14.75], out: 1.15, kind: 'boards' },
  });
  storey(shop, BODY, {
    clad: 'plaster', color: CREAM, span: [18.7, 27], posts: [-36.7, -28.8, -20.9], bands: [{ hole: [X0 + 1.1, X1 - 1.1, 20.7, 25.2], rooms: 'wwppddpp' }],
    rail: { span: [X0 + 0.25, X1 - 0.25], high: [19.1, 21.7], out: 2.5, kind: 'bars' },
  });
  // 招牌的腳站在庇上，斜撐拉回牆上。
  for (const x of [SIGN[0] + 1.2, SIGN[1] - 1.2]) {
    parts.wood.push(
      timber([x - 0.14, x + 0.14], [11, 14], [1.6, 1.88], DARK, rng, 'left', 'right', 'back'),
      only(bar([x, 13.6, 0], [x, 13.6, 1.7], 0.14, 0x2c2622), 'left', 'right', 'up', 'down'),
    );
  }
  snowySign(shop, SIGN, 2.2, { paint: BOARD, edge: 0x4a2f1d, glow: 0.92, px: 26, roofed: true, lamps: [-35, -29.4] });
  andon(shop, [-39.7, 13.35, 1.7], { wide: 1.45, tall: 3.7, paint: LAMP, edge: 0x35251a });
  shell(shop, BODY, 0x9a8f7c);
}

const WARM = 0xffdcae;
export const SOBA: ShowaHouse = {
  build,
  blocks: [massOf(BODY), overhang(BODY, 3.2)],
  solids: [massOf(BODY)],
  lights: [
    { at: [-37.5, 5, 0.4], facing: 180, size: [5, 4.4], color: WARM, strength: 0.45 },
    { at: [-31.3, 3.8, 0.4], facing: 180, size: [6, 5], color: WARM, strength: 0.45 },
    { at: [-22.6, 5, 0.4], facing: 180, size: [10, 4.4], color: WARM, strength: 0.5 },
    { at: [-32, 14, 3.4], facing: 'down', size: [10, 1], color: 0xffc98a, strength: 0.5 },
    { at: [-21, 9.7, 2.5], facing: 'down', size: [7, 1], color: 0xffc98a, strength: 0.6 },
    { at: [-39.7, 15, 1.7], facing: 'all', size: [1.4, 3.6], color: 0xffd9a4, strength: 0.5 },
    { at: [-29, 23, 1], facing: 180, size: [20, 4], color: 0xffb468, strength: 0.4 },
    { at: [-22, 15.6, 0.8], facing: 180, size: [9, 4], color: 0xffb468, strength: 0.35 },
    wallGlow(BODY.x, 18, 1.4, 1.3),
    wallGlow(BODY.x, 25, 2.2, 1.3),
  ],
};
