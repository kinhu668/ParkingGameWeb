// 5-3 昭和商店街北側遠處的六間：書店、乾物店、鐘錶店、和服店、印刷所（西邊，逆著夕陽），與最東邊的酒與醬油店。
// 都是 showaHouseKit.ts 的 farShop 一組參數，只有招牌、暖簾與屋頂不同。單位是英尺；x 是關卡的 x，y = 0 是柏油。
import { shrub } from './foliage';
import { fillBox, type SignPainter } from './japanSigns';
import { bar, only } from './partShapes';
import type { Spot } from './plazaStores';
import { farShop } from './showaHouseKit';
import { clockDial, lathe, type ShowaHouse, type ShowaShop } from './showaKit';
import { board, hung, norenPaint } from './showaSignKit';

const [DARK, BROWN] = [0x49331f, 0x4f3a29] as const;
const LAMP = [1, 0.6, 0.25] as const;
const DIM = [0.62, 0.42, 0.21] as const;

/** 門楣上的暖簾：布與竹竿；不超出牆線。 */
function noren({ parts, faces, low }: ShowaShop, [x0, x1]: Spot, paint: SignPainter): void {
  const size = [x1 - x0, 2.4] as const;
  faces.push({ size, shape: hung(size, [(x0 + x1) / 2, 6.35, 0.02], 5, 0.15, low), paint, cloth: true, px: 24 });
  parts.wood.push(only(bar([x0 - 0.3, 7.5, -0.02], [x1 + 0.3, 7.5, -0.02], 0.1, 0x9a7a4c), 'left', 'right', 'up', 'down'));
}

const paintOf = (
  text: string, ground: string, ink: string, wide: number, seed: number, font: 'gothic' | 'mincho' = 'gothic',
): SignPainter => board({ text, ground, ink, wide, font, seed, line: ink });

const BOOKS = farShop({
  house: {
    x: [-196, -168], depth: 32, eave: 19, tone: 0x5b6166, clad: 'boards', color: 0x70543c, from: 12, frame: DARK, near: false,
    windows: [{ hole: [-192.4, -185.4, 13.6, 17.4], life: 'paper', leaves: 4 }, { hole: [-179, -172, 13.6, 17.4], life: 'dark', leaves: 4 }],
  },
  bays: 5, sign: paintOf('本', '#2f4a3f', '#fff1cf', 0.12, 101), light: LAMP,
});
const DRIED = farShop({
  house: {
    x: [-167, -141], depth: 32, gabled: true, eave: 18.2, tone: 0x656a6b, clad: 'mortar', color: 0xbfae8a, from: 12, frame: BROWN, near: false,
    windows: [{ hole: [-162, -155, 13.6, 17], life: 'curtain', leaves: 4 }, { hole: [-153, -146, 13.6, 17], life: 'dark', leaves: 4 }],
  },
  bays: 4, sign: paintOf('乾物', '#5a3a22', '#ffe3a8', 0.22, 102, 'mincho'), light: LAMP,
});
const CLOCKS = farShop({
  house: {
    x: [-140, -116], depth: 32, eave: 20.2, tone: 0x5a5f62, clad: 'mortar', color: 0x9fa79a, from: 12, frame: 0x4a5a60, near: false,
    windows: [{ hole: [-137, -131.4, 13.6, 17.8], life: 'curtain', leaves: 2 }, { hole: [-124.6, -119, 13.6, 17.8], life: 'curtain', leaves: 2 }],
  },
  bays: 4, sign: paintOf('時計', '#1f3a5a', '#ffffff', 0.24, 103), light: LAMP,
  extra: (shop) => {
    shop.parts.trim.push(...clockDial(shop.low, [-128, 15.6, 0.3], 1.35, 0x2f3f52));
  },
});
const KIMONO = farShop({
  house: {
    x: [-115, -89], depth: 32, eave: 18.6, tone: 0x5e6467, clad: 'boards', color: 0x64492f, from: 12, frame: DARK, near: false,
    windows: [{ hole: [-111.6, -104, 13.5, 17], life: 'paper', leaves: 4, rail: 1 }, { hole: [-100, -92.4, 13.5, 17], life: 'paper', leaves: 4, rail: 1, bright: 0.7 }],
  },
  bays: 5, sign: paintOf('呉服', '#4a2a4a', '#ffe9d0', 0.24, 104, 'mincho'), light: LAMP,
  extra: (shop) => {
    noren(shop, [-107, -97], norenPaint('呉服', '#4a3a6a', '#f4ead8', 5));
  },
});
const PRINTER = farShop({
  house: {
    x: [-88, -70], depth: 32, eave: 20, tone: 0x61676a, clad: 'mortar', color: 0x9a9486, from: 12, frame: BROWN,
    windows: [{ hole: [-85.4, -80, 13.6, 17.6], life: 'dark', leaves: 2 }, { hole: [-78, -72.6, 13.6, 17.6], life: 'curtain', leaves: 2, bright: 0.8 }],
  },
  bays: 3, sign: board({ text: '印刷', ground: '#3f6a45', ink: '#ffffff', wide: 0.3, from: 0.12, small: [['名刺・はがき', 0.52, 0.34]], seed: 105 }), light: DIM,
});
const SAKE = farShop({
  house: {
    x: [98.94, 128.94], depth: 32, eave: 19.2, tone: 0x5b6063, clad: 'boards', color: 0x5f4630, from: 12, frame: DARK,
    windows: [{ hole: [102.4, 110, 13.6, 17.4], life: 'paper', leaves: 4, rail: 1.1 }, { hole: [117.6, 125.2, 13.6, 17.4], life: 'dark', leaves: 4, rail: 1.1 }],
  },
  bays: 5, sign: paintOf('酒・醤油', '#5a2f22', '#ffe0a0', 0.4, 106, 'mincho'), light: LAMP,
  extra: (shop) => {
    const { parts, low, options } = shop;
    noren(shop, [108.4, 119.4], (pen, width, height) => {
      norenPaint('酒', '#e2dcc8', '#26324e', 5)(pen, width, height);
      fillBox(pen, 'rgba(38,50,78,0.9)', 0, height * 0.9, width, height * 0.05);
    });
    // 新酒的杉玉，曬成褐色了；掛在大樑外面。
    const ball = Array.from({ length: low ? 5 : 9 }, (_, index): Spot => {
      const angle = -Math.PI / 2 + (Math.PI * index) / (low ? 4 : 8);
      return [Math.max(0.02, 0.56 * Math.cos(angle)), 0.56 * Math.sin(angle)];
    });
    parts.trim.push(lathe(low, ball, 104, 7.35, 0.85, 0x51452a, 16));
    parts.leaves.push(shrub(0.7, 104, 7.37, 0.85, 0x8a7746, options.detail, 107));
    parts.metal.push(only(bar([104, 7.9, 0.85], [104, 8.7, 0], 0.05, 0x2f2a26), 'left', 'right', 'up', 'down'));
  },
});

export const FAR_WEST: readonly ShowaHouse[] = [BOOKS, DRIED, CLOCKS, KIMONO, PRINTER];
export const FAR_EAST: readonly ShowaHouse[] = [SAKE];
