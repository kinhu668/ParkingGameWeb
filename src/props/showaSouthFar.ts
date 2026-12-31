// 5-3 昭和商店街南側遠處的六間：榻榻米、米、木屐鞋（最東邊，在起點的背後），文具、藥、住家（西邊，逆著夕陽）。
// 都是 showaHouseKit.ts 的 farShop 一組參數，只有招牌、暖簾與屋頂不同。單位是英尺；x 往西，y = 0 是柏油。
import type { SignPainter } from './japanSigns';
import { bar, only } from './partShapes';
import type { Spot } from './plazaStores';
import { doorRow, farShop, houseBlock, timberShell, type TimberHouse } from './showaHouseKit';
import { bladeSign, type ShowaHouse, type ShowaShop } from './showaKit';
import { board, hung, norenPaint, tallSign } from './showaSignKit';

const [DARK, BROWN] = [0x46311f, 0x523d2b] as const;
const LAMP = [1, 0.62, 0.27] as const;
const DIM = [0.6, 0.41, 0.21] as const;
/** 場地的燈光算到自己的哪裡：東 130、西 −120。 */
const LIT: Spot = [-122, 112];

/** 門楣上的暖簾：布與竹竿；不超出牆線。 */
function noren({ parts, faces, low }: ShowaShop, [x0, x1]: Spot, paint: SignPainter): void {
  const size = [x1 - x0, 2.4] as const;
  faces.push({ size, shape: hung(size, [(x0 + x1) / 2, 6.35, 0.02], 5, 0.15, low), paint, cloth: true, px: 24 });
  parts.wood.push(only(bar([x0 - 0.3, 7.5, -0.02], [x1 + 0.3, 7.5, -0.02], 0.1, 0x9a7a4c), 'left', 'right', 'up', 'down'));
}

const TATAMI = farShop({
  house: {
    x: [-150, -128.5], depth: 32, eave: 18.3, tone: 0x5e6467, clad: 'boards', color: 0x6b4f37, from: 12, frame: DARK, near: false,
    windows: [{ hole: [-146.6, -140, 13.5, 17], life: 'paper', leaves: 4, rail: 1 }, { hole: [-137.6, -132, 13.5, 17], life: 'dark', leaves: 2 }],
  },
  bays: 4, sign: board({ text: '畳', ground: '#55663a', ink: '#f4ecd0', font: 'mincho', wide: 0.12, seed: 321, line: '#f4ecd0' }), light: LAMP, lit: LIT,
});
const RICE = farShop({
  house: {
    x: [-128, -107.5], depth: 30, gabled: true, eave: 17.4, tone: 0x64696b, clad: 'mortar', color: 0xbcab86, from: 12, frame: BROWN, near: false, plaster: true,
    windows: [{ hole: [-121.6, -113.9, 13.2, 16.6], life: 'paper', leaves: 4, bright: 0.9 }],
  },
  bays: 4, sign: board({ text: '米', ground: '#dccfa6', ink: '#234a30', wide: 0.13, from: 0.2, small: [['精米・雑穀', 0.5, 0.34]], seed: 322, line: '#234a30' }), light: LAMP, lit: LIT,
  extra: (shop) => {
    noren(shop, [-122.4, -113], norenPaint('米', '#2f5a3c', '#f2ead4', 5));
  },
});
const FOOTWEAR = farShop({
  house: {
    x: [-107, -86], depth: 32, eave: 19.8, tone: 0x595f62, clad: 'mortar', color: 0x939d90, from: 12, frame: 0x4d4438, near: false,
    // 窗讓開鈴蘭燈（x = −92），上緣低於接戶線（y 16.6 以上）。
    windows: [{ hole: [-104.4, -98.8, 12.9, 16.1], life: 'curtain', leaves: 2 }, { hole: [-97.4, -93.8, 12.9, 16.1], life: 'curtain', leaves: 2, bright: 0.8 }],
  },
  // 招牌讓開鈴蘭燈的旗子。
  bays: 4, sign: board({ text: 'はきもの', ground: '#7a2f2a', ink: '#fbeed6', wide: 0.5, from: 0.07, small: [['げた・ぞうり', 0.64, 0.29]], seed: 323 }), light: LAMP, lit: LIT,
  board: [-106.4, -93.2],
});
const STATIONERY = farShop({
  house: {
    x: [96, 123], depth: 32, gabled: true, eave: 18.2, tone: 0x5b6164, clad: 'boards', color: 0x6a4e36, from: 12, frame: DARK, near: false,
    // 窗讓開鈴蘭燈（x = 104）與接戶線（105.2、114.3、122）。
    windows: [
      { hole: [97.4, 101.8, 13.3, 16.8], life: 'paper', leaves: 2 }, { hole: [106.2, 112.8, 13.3, 16.8], life: 'curtain', leaves: 4, rail: 1, bright: 0.85 },
      { hole: [117.2, 121.6, 13.3, 16.8], life: 'dark', leaves: 2 },
    ],
  },
  bays: 5, sign: board({ text: '文房具', ground: '#e2d29f', ink: '#2a3a5a', wide: 0.4, from: 0.1, small: [['学用品・帳簿', 0.6, 0.32]], seed: 324, line: '#2a3a5a' }), light: LAMP,
  lit: LIT, board: [105.2, 122.4],
});
const MEDICINE = farShop({
  house: {
    x: [124, 158], depth: 34, eave: 20.8, tone: 0x5d6265, clad: 'mortar', color: 0xc2b594, from: 12, frame: 0x55604f, near: false,
    windows: [
      { hole: [128, 134, 13.8, 18.2], life: 'curtain', leaves: 2 }, { hole: [138, 144, 13.8, 18.2], life: 'dark', leaves: 2 },
      { hole: [148, 154, 13.8, 18.2], life: 'curtain', leaves: 2, bright: 0.8 },
    ],
  },
  bays: 6, sign: board({ text: 'くすり', ground: '#d8d3c0', ink: '#8f1a14', wide: 0.3, from: 0.12, small: [['処方・調剤', 0.56, 0.24]], seed: 325, line: '#8f1a14' }), light: LAMP,
  lit: LIT,
  extra: (shop) => {
    bladeSign(shop, 126, [13, 18], [0.5, 2.5], tallSign('くすり', '#a8261c', '#fbf6ea', 326), 0x7a1f18, { px: 24 });
  },
});

/** 最西邊的住家：沒有招牌，一排關著的格子門。 */
const HOME: TimberHouse = {
  x: [160, 194], depth: 32, gabled: true, eave: 17.6, tone: 0x565c5f, clad: 'boards', color: 0x5c4632, from: 8.75, frame: DARK, near: false,
  windows: [{ hole: [165, 173, 12, 15.8], life: 'paper', leaves: 4, rail: 1, bright: 0.8 }, { hole: [181, 189, 12, 15.8], life: 'dark', leaves: 4, rail: 1 }],
};
const DWELLING: ShowaHouse = {
  build: (shop) => {
    doorRow(shop, [...HOME.x], 6, DARK, DIM);
    timberShell(shop, HOME);
  },
  blocks: [houseBlock(HOME)], solids: [], lights: [],
};

export const SOUTH_EAST: readonly ShowaHouse[] = [TATAMI, RICE, FOOTWEAR];
export const SOUTH_WEST: readonly ShowaHouse[] = [STATIONERY, MEDICINE, DWELLING];
