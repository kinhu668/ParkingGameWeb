// 5-5 溫泉街：足湯北邊的「みやげ」，三層樓、山牆朝街。一樓整面敞開，五顏六色的禮盒一路堆到裡面；
// 南邊的整面牆都看得到（車子在橋頭右轉的時候正對著它）：下半截釘木板，樓上有窗，掛著直的大招牌。單位是英尺；正面朝 +Z，x 往右（北）。
import { timber } from './backyardHouses';
import { chunk, counter } from './diningRoomKit';
import { flat } from './japanSigns';
import { signLamp, spread, type Room } from './nightSouthKit';
import { bar, block, only } from './partShapes';
import type { Spot } from './plazaStores';
import { DARK, flank, gableFace, massOf, OCHRE, overhang, shell, snowPent, storey, type Body } from './onsenKit';
import { parcelStack, shelved, shopRoom, standing } from './onsenRooms';
import { andon, carved, eaveLamp, paperLamp, SHADE_LIGHT, snowySign, wallGlow } from './onsenSigns';
import { groundFrame, showWindow } from './showaHouseKit';
import { clapboards, powerOf, signBoard, slidingDoors, type ShowaHouse, type ShowaShop } from './showaKit';
import { enamelPlate, hung, norenPaint, priceTag, tallSign } from './showaSignKit';
import { snowCap } from './snowKit';
import type { Opening } from './storefrontKit';

const [X0, X1] = [16.08, 41.6] as const;
const BODY: Body = { x: [X0, X1], depth: 26, eave: 27, rise: 6.2, gabled: true, out: 2.9, snow: 1.55 };
const BOARDS = 0x5a4029;
const LEFT: Opening = [X0 + 0.45, 23.2, 1.5, 7.35];
const DOOR: Spot = [23.65, 34.2];
const RIGHT: Opening = [34.65, X1 - 0.45, 1.5, 7.35];
const HEAD = 7.35;

const SIGN = carved({
  text: 'みやげ', ground: '#2a180d', ink: '#f7e3b0', wide: 0.36, from: 0.32,
  small: [['名物', 0.07, 0.12], ['菓子・木彫・漬物', 0.74, 0.21]], lamps: 3, line: '#a8864a', seed: 551,
});
const NOREN = norenPaint('　土産　', '#1f2f52', '#f4efe2', 4);

/** 一座階梯形的台子，一階一階堆著禮盒；最前面夾著價錢。 */
function rack(shop: ShowaShop, room: Room, [x0, x1]: Spot, front: number, tiers: readonly number[], first: number): void {
  const { faces, low } = shop;
  for (const [row, y] of tiers.entries()) {
    const near = front - 0.95 * row;
    room.solid.push(chunk(x0, x1, row === 0 ? 0.1 : (tiers[row - 1] ?? 0), y, front - 0.95 * tiers.length - 0.2, near, 0x5a3f2a));
    const cells = spread(x0 + 0.08, x1 - 0.08, Math.max(1, Math.round((x1 - x0) / (low ? 3.2 : 1.75))));
    for (const [index, x] of cells.slice(0, -1).entries()) {
      const next = cells[index + 1] ?? x;
      parcelStack(shop, room, [x + 0.05, next - 0.05], [y, y + 0.54 + 0.27 * ((index * 2 + row) % 3)], [near - 0.88, near - 0.08], first + row * 3 + index);
    }
    const tag = [0.8, 0.36] as const;
    for (const x of low ? [(x0 + x1) / 2] : [x0 + (x1 - x0) * 0.3, x0 + (x1 - x0) * 0.72]) {
      faces.push({
        size: tag, shape: flat(tag, [x, y - 0.2, near + 0.02]),
        paint: priceTag(['羊羹', '最中', '湯の花', '漬物', '煎餅'][(row + first) % 5] ?? '羊羹', '五百円'), glow: 0.82, px: 50,
      });
    }
  }
}

function inside(shop: ShowaShop): void {
  const { low } = shop;
  shopRoom(shop, {
    span: [LEFT[0], RIGHT[1]], deep: [-13, -0.35], high: 9, floor: 0x6a5e4e, walls: 0xb39a70, wood: 0x4c3524, dado: 2.9,
    lamps: [[19.8, -2.2], [26.4, -3.6], [31.4, -3.6], [38, -2.2], [22, -8.6], [29, -9], [36.4, -8.6]], hang: 6.9, shell: 0xd9d2be, reach: 5, seed: 5501,
  }, (room) => {
    const { solid } = room;
    rack(shop, room, [LEFT[0] + 0.1, LEFT[1] - 0.1], -0.7, [1.7, 3, 4.3], 0);
    rack(shop, room, [RIGHT[0] + 0.1, RIGHT[1] - 0.1], -0.7, [1.7, 3, 4.3], 2);
    // 中間的平台，兩邊留著走道。
    rack(shop, room, [26.6, 31.6], -3.6, [2.1, 2.9], 1);
    // 後牆一整面的架子。
    for (const [row, y] of (low ? [2.4, 5] : [1.2, 2.6, 4, 5.4]).entries()) {
      solid.push(chunk(24.4, 40.6, y - 0.1, y, -12.9, -11.8, 0x5a3f2a));
      for (const [index, x] of spread(24.5, 40.5, low ? 3 : 6).slice(0, -1).entries()) {
        parcelStack(shop, room, [x + 0.06, x + 16 / (low ? 3 : 6) - 0.12], [y, y + 0.81 + 0.27 * (index % 2)], [-12.8, -11.95], row * 4 + index);
      }
    }
    counter(room, [19, 23.4], [-9.4, -8.2], 3.3, 0x55402e, 0x8a7050);
    // 一排木芥子站在櫃台上。
    for (const x of low ? [20, 22] : [19.6, 20.3, 21, 21.7, 22.4]) {
      solid.push(
        shelved(low, [[0.16, 0], [0.18, 0.6], [0.11, 0.68]], x, 3.3, -8.6, 0xb8583a, 9),
        shelved(low, [[0.1, 0.66], [0.2, 0.8], [0.18, 1], [0.02, 1.1]], x, 3.3, -8.6, 0xe0bf8c, 9),
      );
    }
    if (low) {
      return;
    }
    standing(room, 21, -10.4, 0.1, {
      top: 0x35548a, trousers: 0x2a2c34, skin: 0xe0b48e, hair: 0x2a1f1a, longHair: true, tall: 0.93, nod: 0.06, hands: [[-0.42, 3.5, 0.8], [0.42, 3.5, 0.8]],
    });
    standing(room, 25.3, -2.6, 2.2, {
      top: 0x8a5a34, trousers: 0x33363c, skin: 0xd9a67e, hair: 0x1c1512, tall: 1, nod: 0.16, hands: [[-0.36, 3.4, 0.75], [0.36, 3.4, 0.75]],
    }, true);
  });
}

/** 南邊的牆：下面 9.8 ft 以內貼著牆面，車子開得到牆邊。 */
function southWall(shop: ShowaShop): void {
  flank(shop, BODY, {
    side: -1, from: 0.4, skirt: 9.7, clad: 'boards', color: BOARDS, beams: [10.2, 18.8, 26.9],
    bands: [{ hole: [5.6, 12.8, 21, 24.8], rooms: 'ppwd', grid: [2, 4] }, { hole: [15.4, 19.4, 21, 24.8], rooms: 'cc', grid: [2, 4], bright: 0.8 }],
    build: (wall, along) => {
      const { parts, faces, low, rng, options } = wall;
      parts.stone.push(only(block(along(BODY.depth), 0, 0, 0.4, -0.3, 0.03, 0x7c776c), 'front', 'up'));
      // 直的大招牌：上面一片小屋頂，一盞燈照著。
      const [x, y0, y1] = [along(2.7), 12.6, 24.2];
      signBoard(wall, [x - 1.35, x + 1.35, y0, y1], 0.42, tallSign('みやげ', '#efe6d0', '#7a2018', 552, '#7a2018'), 0x4a2f1d, { thick: 0.4, glow: 0.85 * powerOf(wall), px: 20 });
      parts.wood.push(timber([x - 1.75, x + 1.75], [y1 + 0.1, y1 + 0.24], [0, 0.95], DARK, rng, 'front', 'left', 'right', 'down'));
      parts.gravel.push(snowCap(wall, [[x - 1.7, y1 + 0.24, 0.5], [x + 1.7, y1 + 0.24, 0.5]], 0.95, 0.5));
      signLamp(parts, x, y1 - 0.1, 0.42, 1.5, 0x2f3a36, SHADE_LIGHT, options);
      const plate = [1.5, 2.2] as const;
      for (const [deep, text, ground, ink] of [[1.9, '木彫', '#efe8d6', '#2a2018'], [4, '湯の花', '#23406e', '#f4f0e2']] as const) {
        faces.push({ size: plate, shape: flat(plate, [along(deep), 6, 0.045]), paint: enamelPlate(text, ground, ink, 553 + deep, { vertical: true }), px: 36 });
      }
      if (!low) {
        parts.metal.push(only(bar([along(14), 10.2, 0.18], [along(14), 26.6, 0.18], 0.26, 0x5a5850), 'left', 'right', 'up', 'down'));
      }
    },
  });
}

function build(shop: ShowaShop): void {
  const { parts, faces, low } = shop;
  inside(shop);
  groundFrame(shop, [[X0, LEFT[0]], [LEFT[1], DOOR[0]], [DOOR[1], RIGHT[0]], [RIGHT[1], X1]], HEAD, DARK);
  for (const opening of [LEFT, RIGHT]) {
    showWindow(shop, opening, 3, DARK);
    clapboards(shop, [opening[0], opening[1], 0.4, opening[2]], -0.03, { color: 0x4a3524, battens: 0 });
    parts.stone.push(only(block(opening[0], opening[1], 0, 0.4, -0.3, 0.02, 0x7c776c), 'front', 'up'));
  }
  slidingDoors(shop, [DOOR[0], DOOR[1], 0.14, 7.1], -0.2, { leaves: 4, kick: 1.5, grid: [2, 3], color: 0x4f3626, slid: { 1: -2.5, 2: 2.5 } });
  parts.stone.push(only(block(DOOR[0], DOOR[1], 0, 0.14, -0.9, 0.02, 0x86817a), 'front', 'up'));
  const cloth = [6.4, 2] as const;
  faces.push({ size: cloth, shape: hung(cloth, [(DOOR[0] + DOOR[1]) / 2, 6.2, 0.03], 5, 0.16, low), paint: NOREN, cloth: true, px: 52 });
  parts.wood.push(only(bar([DOOR[0], 7.16, -0.03], [DOOR[1], 7.16, -0.03], 0.1, 0x9a7a4c), 'left', 'right', 'up', 'down'));
  clapboards(shop, [X0, X1, HEAD + 0.45, 12.3], -0.06, { color: 0x4a3424, battens: 0 });
  snowySign(shop, [X0 + 0.4, X1 - 0.4, 7.9, 10.4], 0, { paint: SIGN, edge: 0x5a3a22, glow: 0.92, px: 26, lamps: [20.4, 28.8, 37.2], shell: 0x2f3a36, thick: 0.05 });
  snowPent(shop, { span: [X0 - 0.1, X1 + 0.15], high: 12.3, foot: 11.7, out: 2, snow: 0.85, ice: [0.12, 0.8] });
  storey(shop, BODY, {
    clad: 'boards', color: BOARDS, span: [12.3, 18.8], posts: [24.4, 33.3],
    bands: [
      { hole: [X0 + 1.3, 23.6, 14, 17.7], rooms: 'pfp', grid: [2, 4] },
      { hole: [25.2, 32.5, 14, 17.7], rooms: 'ppp', grid: [2, 4] },
      { hole: [34.1, X1 - 1.3, 14, 17.7], rooms: 'wwd', grid: [2, 4] },
    ],
    rail: { span: [X0 + 0.4, X1 - 0.4], high: [13.2, 15.2], out: 1.4, kind: 'boards' },
  });
  storey(shop, BODY, {
    clad: 'plaster', color: OCHRE, span: [18.8, 27.05], posts: [28.84],
    bands: [{ hole: [X0 + 1.6, 27.9, 20.8, 24.8], rooms: 'wwcc', grid: [2, 4] }, { hole: [29.8, X1 - 1.6, 20.8, 24.8], rooms: 'dppp', grid: [2, 4] }],
    rail: { span: [X0 + 0.4, X1 - 0.4], high: [19.6, 21.9], out: 1.7, kind: 'bars' },
  });
  gableFace(shop, BODY, 27, { clad: 'plaster', color: OCHRE });
  for (const x of [18.4, 25.4, 32.4, 39.4]) {
    eaveLamp(shop, [x, 10.75, 1.5], 11.7, 0xdad4c4);
  }
  for (const x of [20.4, 28.84, 37.2]) {
    eaveLamp(shop, [x, 18.3, 1.1], 19.4, 0xdad4c4);
    eaveLamp(shop, [x, 26.1, 1.1], 'wall', 0xdad4c4);
  }
  andon(shop, [X1 - 0.95, 13.6, 2.3], { wide: 1.3, tall: 3.4, paint: paperLamp('おみやげ'), edge: 0x35251a });
  southWall(shop);
  flank(shop, BODY, { side: 1, from: 16, clad: 'boards', color: BOARDS });
  shell(shop, BODY, 0x6a5644);
}

const WARM = 0xffdcae;
export const GIFTS: ShowaHouse = {
  build,
  blocks: [massOf(BODY), overhang(BODY, 3)],
  solids: [massOf(BODY)],
  lights: [
    { at: [20, 4.6, 0.4], facing: 180, size: [6.6, 5.4], color: WARM, strength: 0.75 },
    { at: [28.9, 3.8, 0.4], facing: 180, size: [10, 6], color: WARM, strength: 1 },
    { at: [37.8, 4.6, 0.4], facing: 180, size: [6.6, 5.4], color: WARM, strength: 0.75 },
    { at: [28.8, 10.7, 1.5], facing: 'down', size: [22, 1], color: 0xffc98a, strength: 0.6 },
    { at: [28.8, 16, 1.3], facing: 180, size: [22, 3.6], color: 0xffb468, strength: 0.35 },
    { at: [X0 - 1.4, 23.8, -2.7], facing: 'down', size: [1, 2], color: 0xffd09a, strength: 0.4 },
    wallGlow(BODY.x, 18.2, 1.2, 1.3),
    wallGlow(BODY.x, 26, 1.2, 1.3),
  ],
};
