// 5-5 溫泉街：「牛乳・プリン」。起點旁邊那一間三層樓的深色木屋：白招牌、墨綠的「甘味」暖簾，泡完湯的人來喝冰牛奶。
// 左邊一整面冷藏櫃排滿牛奶瓶，右邊窗裡是擺著布丁的小桌；牆角掛著一支發亮的大牛奶瓶。單位是英尺；正面朝 +Z，x 往右（北）。
import { LatheGeometry, Vector2 } from 'three';
import { timber } from './backyardHouses';
import { dim } from './cinemaKit';
import { chair, chunk, counter } from './diningRoomKit';
import { fluorescent, glowing } from './interiorKit';
import { fillBox, flat, write, type SignPainter } from './japanSigns';
import { sheet, spread } from './nightSouthKit';
import { bar, block, only, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { DARK, flank, ledge, massOf, overhang, shell, snowPent, storey, type Body } from './onsenKit';
import { bottles, shelved, shopRoom, standing, type Bottle } from './onsenRooms';
import { eaveLamp, snowySign, wallGlow } from './onsenSigns';
import { groundFrame, showWindow } from './showaHouseKit';
import { clapboards, lathe, powerOf, slidingDoors, type ShowaHouse, type ShowaShop } from './showaKit';
import { board, enamelPlate, hung, norenPaint, paperStrip, priceTag } from './showaSignKit';
import type { Opening } from './storefrontKit';
import { snowCap } from './snowKit';

const [X0, X1] = [-87.8, -66.6] as const;
const BODY: Body = { x: [X0, X1], depth: 26, eave: 27.2, rise: 5.9, out: 3.1, snow: 1.45 };
const BOARDS = 0x5b3f2a;
const FRIDGE: Opening = [-87.36, -80.3, 1.7, 7.3];
const DOOR: Spot = [-79.86, -73.5];
const WINDOW: Opening = [-73.06, -67.04, 2.5, 7.3];
const HEAD = 7.3;

const SIGN = board({ text: '牛乳・プリン', ground: '#efe6d0', ink: '#3a2416', wide: 0.6, from: 0.23, small: [['冷えてます', 0.04, 0.15]], line: '#3a2416', seed: 521 });
const NOREN = norenPaint('　甘味　', '#24402c', '#f4efe2', 4);
/** 大牛奶瓶上的字：前後各一次。 */
const MILK: SignPainter = (pen, width, height) => {
  fillBox(pen, '#f4eedd', 0, 0, width, height);
  for (const side of [0.25, 0.75]) {
    write(pen, '牛乳', [width * (side - 0.09), height * 0.26, width * 0.18, height * 0.42], { color: '#23539a', vertical: true, outline: '#23539a', outlineWidth: 0.04 });
  }
  fillBox(pen, '#b8342a', 0, height * 0.74, width, height * 0.035);
};

/** 冷藏櫃：四層架子，牛奶、咖啡牛奶、水果牛奶一排一排，最上面是玻璃杯裝的布丁。 */
function fridge(shop: ShowaShop): void {
  const { parts, faces, low } = shop;
  const [x0, x1, y0, y1] = FRIDGE;
  shopRoom(shop, {
    span: [x0, x1], deep: [-2.7, -0.3], high: y1 + 0.2, floor: 0xb9bdb6, walls: 0xc9cfca, wood: 0x9ba39e, dado: 2, lamps: [], hang: 6.8, shell: 0xffffff, seed: 5301,
  }, (room) => {
    const milk: readonly Bottle[] = [[0xf1ede0, 0x2f5f9c], [0xb48258, 0xa3342a], [0xe9b878, 0x3f7a4a]];
    for (const [row, y] of [2.15, 3.5, 4.85, 6.1].entries()) {
      const front = -0.62;
      room.solid.push(chunk(x0, x1, y - 0.08, y, -2.6, front, 0xaeb8b4));
      if (row < 3) {
        bottles(shop, room, [x0 + 0.2, x1 - 0.2], y, -0.95, [0.94, 0.17], Array.from({ length: 16 }, (_, index) => milk[(row + (index > 8 ? 1 : 0)) % 3] ?? [0xf1ede0, 0x2f5f9c]));
      } else {
        for (const x of spread(x0 + 0.4, x1 - 0.4, low ? 9 : 15)) {
          room.solid.push(shelved(low, [[0.13, 0], [0.19, 0.42]], x, y, -0.95, 0xe2b654, 8), shelved(low, [[0.18, 0.4], [0.02, 0.47]], x, y, -0.95, 0x6a3a1a, 8));
        }
      }
      const tag = [0.9, 0.36] as const;
      for (const x of low ? [-83.8] : [-85.6, -82]) {
        faces.push({ size: tag, shape: flat(tag, [x, y - 0.22, front + 0.02]), paint: priceTag(['牛乳', 'コーヒー牛乳', 'フルーツ牛乳', 'なめらかプリン'][row] ?? '牛乳', '百円'), glow: 0.85, px: 60 });
      }
    }
    room.lights.push(
      fluorescent((x0 + x1) / 2, y1 - 0.12, -0.7, x1 - x0 - 0.6, dim([2.3, 2.4, 2.3], room.power)),
      glowing(sheet(x0, x1, 2, y1, -2.66, 0), dim([0.62, 0.68, 0.68], room.power)),
    );
  }, [-85.8, -83.8, -81.8].map((x) => ({ at: [x, 6.9, 0.2], light: [0.86, 0.9, 0.88], reach: 4.6 })));
  showWindow(shop, FRIDGE, 3, 0x6f5a45);
  clapboards(shop, [x0, x1, 0.4, y0], -0.03, { color: BOARDS, battens: 0 });
  parts.stone.push(only(block(x0, x1, 0, 0.4, -0.3, 0.02, 0x7c776c), 'front', 'up'));
}

function parlour(shop: ShowaShop): void {
  const { faces, low } = shop;
  const span: Spot = [DOOR[0] - 0.2, X1 - 0.42];
  shopRoom(shop, {
    span, deep: [-11.5, -0.5], high: 8.9, floor: 0x8c8474, walls: 0xb9a888, wood: 0x4e3626,
    dado: 2.9, lamps: [[-76.6, -4.6], [-70, -3], [-70, -7.6]], hang: 6.7, shell: 0xe2dac6, seed: 5302,
  }, (room) => {
    const { solid } = room;
    counter(room, [-79.6, -74.2], [-9, -7.7], 3.3, 0x5a4532, 0x9a8464);
    for (const [index, x] of (low ? [-78, -76] : [-79, -78.1, -77.2, -76.3, -75.4]).entries()) {
      solid.push(shelved(low, [[0.26, 0], [0.3, 0.1], [0.3, 0.72], [0.17, 0.86], [0.17, 0.98], [0.02, 1]], x, 3.3, -8.3, [0xc9a24a, 0xa84a3a, 0x7a9a6a][index % 3] ?? 0xc9a24a, 9));
    }
    if (!low) {
      standing(room, -76.6, -10, 0.1, {
        top: 0xe9e4d6, trousers: 0x2f4438, skin: 0xe0b48e, hair: 0x1e1613, longHair: true, tall: 0.93, nod: 0.08, hands: [[-0.42, 3.5, 0.8], [0.42, 3.5, 0.8]],
      });
    }
    for (const [x, z] of ([[-70, -2.7], [-70, -7.4]] as const).slice(0, low ? 1 : 2)) {
      solid.push(lathe(low, [[1.25, 0], [1.25, 0.1], [0.02, 0.1]], x, 2.36, z, 0xa88862, 16), chunk(x - 0.1, x + 0.1, 0.1, 2.36, z - 0.1, z + 0.1, 0x2c2622));
      chair(room, [x - 1.75, z], Math.PI / 2, 0x5a3a26);
      chair(room, [x + 1.75, z], -Math.PI / 2, 0x5a3a26);
      for (const dx of [-0.45, 0.45]) {
        solid.push(
          lathe(low, [[0.24, 0], [0.09, 0.05], [0.08, 0.16], [0.36, 0.28]], x + dx, 2.46, z, 0xc4d2cc, 9),
          lathe(low, [[0.25, 0.26], [0.19, 0.5]], x + dx, 2.46, z, 0xe2b654, 8),
          lathe(low, [[0.2, 0.49], [0.02, 0.53]], x + dx, 2.46, z, 0x6a3214, 8),
        );
      }
    }
    for (const [index, words] of ['牛乳プリン', '黒蜜プリン', 'あんみつ', 'おしるこ', '甘酒', 'ソーダ水'].slice(0, low ? 3 : 6).entries()) {
      const size = [0.56, 2] as const;
      faces.push({ size, shape: flat(size, [-73.6 + index * 1.1, 6.1, -11.36]), paint: paperStrip(words, index % 3 === 1 ? '#a8281c' : '#1d1a17'), glow: 0.8, px: 36 });
    }
  });
}

/** 掛在牆角的大牛奶瓶，裡面點著燈。 */
function milkSign(shop: ShowaShop, x: number, y: number, z: number): void {
  const { parts, faces, low } = shop;
  const outline: readonly Spot[] = [[0.3, 0], [0.6, 0.06], [0.66, 0.2], [0.66, 2], [0.6, 2.3], [0.36, 2.75], [0.33, 3.15]];
  const shape = new LatheGeometry(outline.map(([radius, up]) => new Vector2(radius, up)), low ? 10 : 24).rotateY(-Math.PI / 2).translate(x, y, z);
  faces.push({ size: [4.1, 3.15], shape, paint: MILK, glow: 1.05 * powerOf(shop), px: 48 });
  parts.enamel.push(lathe(low, [[0.42, 3.1], [0.42, 3.34], [0.36, 3.42], [0.02, 3.44]], x, y, z, 0x2f5f9c, 14));
  parts.metal.push(...[y + 0.9, y + 2.5].map((at) => only(bar([x, at, 0], [x, at, z - 0.5], 0.1, 0x26231f), 'left', 'right', 'up', 'down')));
  parts.gravel.push(snowCap(shop, [[x, y + 3.42, z]], 0.92, 0.5));
}

function build(shop: ShowaShop): void {
  const { parts, faces, low, rng } = shop;
  fridge(shop);
  parlour(shop);
  groundFrame(shop, [[X0, FRIDGE[0]], [FRIDGE[1], DOOR[0]], [DOOR[1], WINDOW[0]], [WINDOW[1], X1]], HEAD, DARK);
  slidingDoors(shop, [DOOR[0], DOOR[1], 0.14, 7.05], -0.2, { leaves: 4, kick: 1.6, grid: [2, 3], color: 0x4f3626, slid: { 1: -1.5, 2: 1.5 } });
  parts.stone.push(only(block(DOOR[0], DOOR[1], 0, 0.14, -0.9, 0.02, 0x86817a), 'front', 'up'));
  const cloth = [6, 2.1] as const;
  faces.push({ size: cloth, shape: hung(cloth, [(DOOR[0] + DOOR[1]) / 2, 6.1, 0.03], 5, 0.16, low), paint: NOREN, cloth: true, px: 60 });
  parts.wood.push(only(bar([DOOR[0], 7.12, -0.03], [DOOR[1], 7.12, -0.03], 0.1, 0x9a7a4c), 'left', 'right', 'up', 'down'));
  showWindow(shop, WINDOW, 2, DARK);
  clapboards(shop, [WINDOW[0], WINDOW[1], 0.4, WINDOW[2]], -0.03, { color: BOARDS, battens: 0 });
  parts.stone.push(only(block(WINDOW[0], WINDOW[1], 0, 0.4, -0.3, 0.02, 0x7c776c), 'front', 'up'));
  const plate = [0.36, 1.7] as const;
  faces.push({ size: plate, shape: flat(plate, [(DOOR[1] + WINDOW[0]) / 2, 5.4, 0.04]), paint: enamelPlate('牛乳販売所', '#23539a', '#f4f0e2', 522, { vertical: true }), px: 80 });

  clapboards(shop, [X0, X1, HEAD + 0.45, 12.5], -0.06, { color: BOARDS, battens: 0 });
  snowySign(shop, [X0 + 0.4, X1 - 0.4, 7.85, 10.4], 0, { paint: SIGN, edge: 0x4a3324, glow: 0.8, px: 26, lamps: [-84, -77.2, -70.4], shell: 0x2f4a3c, thick: 0.05 });
  snowPent(shop, { span: [X0 - 0.15, X1 + 0.15], high: 12.45, foot: 11.65, out: 2.3, snow: 0.85, ice: [0.12, 0.9] });
  storey(shop, BODY, {
    clad: 'boards', color: BOARDS, span: [12.4, 18.8], posts: [-77.2],
    bands: [{ hole: [X0 + 1.4, -78.4, 14.1, 17.8], rooms: 'www', grid: [2, 3] }, { hole: [-76, X1 - 1.4, 14.1, 17.8], rooms: 'ppd', grid: [2, 3] }],
    rail: { span: [X0 + 0.7, X1 - 0.7], high: [13.35, 15.3], out: 1.2, kind: 'bars' },
  });
  storey(shop, BODY, {
    clad: 'boards', color: BOARDS, span: [18.8, 27], posts: [-80.6, -73.8],
    bands: [
      { hole: [X0 + 1.2, -81.4, 21, 25], rooms: 'dd', grid: [2, 3] },
      { hole: [-79.8, -74.6, 21, 25], rooms: 'pf', grid: [2, 3] },
      { hole: [-73, X1 - 1.2, 21, 25], rooms: 'cc', grid: [2, 3] },
    ],
  });
  for (const [a, b] of [[X0 + 0.9, -81.1], [-80.1, -74.3], [-73.3, X1 - 0.9]] as const) {
    ledge(shop, [a, b], 25.75, 1.1, 0.36);
    // 窗外只有一道扶手，上面也積著雪。
    parts.wood.push(
      ...[21.9, 22.6].map((y) => timber([a, b], [y, y + 0.12], [0.42, 0.54], shade(DARK, 1.15), rng, 'front', 'up', 'down')),
      ...[a, b - 0.12].map((x) => timber([x, x + 0.12], [21.5, 22.72], [0, 0.54], DARK, rng, 'front', 'left', 'right')),
    );
    parts.gravel.push(snowCap(shop, [[a, 22.72, 0.48], [b, 22.72, 0.48]], 0.26, 0.24));
  }
  for (const x of [-82.4, -72]) {
    eaveLamp(shop, [x, 18.1, 0.9], 'wall', 0x2f4a3c);
  }
  milkSign(shop, X0 + 1.05, 13.7, 2.05);
  flank(shop, BODY, { side: -1, from: 15, clad: 'boards', color: BOARDS, beams: [18.8, 27.1] });
  flank(shop, BODY, { side: 1, from: 15, clad: 'boards', color: BOARDS });
  shell(shop, BODY, 0x6a5644);
}

const WARM = 0xffdcae;
export const MILK_SHOP: ShowaHouse = {
  build,
  blocks: [massOf(BODY), overhang(BODY, 2.8)],
  solids: [massOf(BODY)],
  lights: [
    { at: [-83.8, 4.6, 0.4], facing: 180, size: [7, 5], color: 0xf2efe0, strength: 0.34 },
    { at: [-76.7, 3.6, 0.4], facing: 180, size: [6, 5], color: WARM, strength: 0.24 },
    { at: [-70, 5, 0.4], facing: 180, size: [6, 4.4], color: WARM, strength: 0.28 },
    { at: [-77.2, 10.6, 1.4], facing: 'down', size: [17, 1], color: 0xffc98a, strength: 0.55, focus: 3 },
    { at: [X0 + 1.05, 15.2, 2.05], facing: 'all', size: [1.3, 3], color: 0xfff0d8, strength: 0.2 },
    { at: [-77.2, 16, 1.2], facing: 180, size: [18, 3.6], color: 0xffc48a, strength: 0.35 },
    wallGlow(BODY.x, 18, 1, 1.3),
  ],
};
