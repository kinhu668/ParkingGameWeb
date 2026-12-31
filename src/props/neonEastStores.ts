// 5-4 夜街東側賣東西的：服飾（一到三樓整面玻璃，櫥窗裡站著假人）、相機與時計、藥妝、書店。
// x 從各棟左邊的牆角量起，正面在 z = 0；從對面的車道看過來，最近也有 25 ft，貨架上的東西多半用畫的。
import type { BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { GROCERY, face, item, plain, stocked, turned } from './interiorKit';
import { fillBox, write, type SignPainter } from './japanSigns';
import { MASSES } from './neonEastTowers';
import { placed, type Build } from './neonKit';
import { PRICES, backs, board, card, counter, crowd, gondola, pile, priceCard, shopRoom, standSign, wagon } from './neonShop';
import { ledLine, spread, tubes, wallSign } from './neonSigns';
import { block, only } from './partShapes';
import { panel, wall } from './storefrontKit';

// ── 服飾 ─────────────────────────────────────────────────────────────────

const fashionName: SignPainter = (pen, w, h) => {
  fillBox(pen, '#fbf4f6', 0, 0, w, h);
  fillBox(pen, '#e8327e', 0, h * 0.86, w, h * 0.14);
  spread(pen, 'ファッション', [w * 0.03, h * 0.07, w * 0.62, h * 0.74], { color: '#e8327e', outline: '#e8327e', outlineWidth: 0.03 });
  write(pen, '1F 婦人　2F 紳士　3F 靴・かばん', [w * 0.68, h * 0.16, w * 0.29, h * 0.28], { color: '#2a2428' });
  write(pen, '秋物 最大半額', [w * 0.69, h * 0.48, w * 0.27, h * 0.32], { color: '#e8327e' });
  tubes(pen, w, h);
};
const [KNITS, SHIRTS] = [
  ['#d8506a', '#e8b04a', '#4a8ac0', '#f0e8e0', '#7a5aa8', '#3a9a7a', '#e88a9a', '#c8c0b8'],
  ['#2a3a5a', '#8a9aa8', '#e8e4dc', '#5a4a3a', '#a83a34', '#4a5a44', '#c8a878', '#1c1e24'],
] as const;
/** 店裡後面那一面牆：上下兩排掛著的衣服、中間疊好的一格一格，上面一排投射燈。 */
const clothes =
  (hues: readonly string[], seed: number): SignPainter =>
  (pen, w, h) => {
    const rng = createRng(seed);
    fillBox(pen, '#d9d0cc', 0, 0, w, h);
    for (let lamp = 0; lamp < 9; lamp += 1) {
      const x = ((lamp + 0.5) / 9) * w;
      const pool = pen.createRadialGradient(x, 0, 0, x, 0, h * 0.5);
      pool.addColorStop(0, '#fffaf0');
      pool.addColorStop(1, 'rgba(255,250,240,0)');
      pen.fillStyle = pool;
      pen.fillRect(0, 0, w, h);
    }
    const hue = (): string => hues[Math.floor(rng() * hues.length)] ?? '#888888';
    for (let bay = 0; bay < 6; bay += 1) {
      const [left, wide] = [((bay + 0.06) / 6) * w, (0.88 / 6) * w];
      if (bay % 3 === 1) {
        for (let cell = 0; cell < 15; cell += 1) {
          const [x, y] = [left + (cell % 3) * (wide / 3), h * (0.2 + 0.155 * Math.floor(cell / 3))];
          fillBox(pen, '#a89c94', x, y, wide / 3 - 2, h * 0.145);
          for (let fold = 0; fold < 4; fold += 1) {
            fillBox(pen, hue(), x + 2, y + h * (0.118 - 0.028 * fold), wide / 3 - 6, h * 0.022);
          }
        }
      } else {
        for (const [y, tall] of [[0.2, 0.32], [0.58, 0.34]] as const) {
          fillBox(pen, '#5a5452', left, h * y, wide, Math.max(1, h * 0.012));
          for (let x = 0; x < wide - 2; ) {
            const thick = w * (0.004 + 0.006 * rng());
            const [color, drop] = [hue(), tall * (0.72 + 0.28 * rng())];
            fillBox(pen, color, left + x, h * (y + 0.015), thick, h * drop);
            fillBox(pen, 'rgba(0,0,0,.35)', left + x + thick, h * (y + 0.015), 1, h * drop);
            x += thick + 1;
          }
        }
      }
    }
  };
const WARDROBE = [clothes(KNITS, 411), clothes(SHIRTS, 412), clothes([...KNITS, ...SHIRTS], 413)] as const;

/** 櫥窗裡的假人：一件洋裝或外套，白的頭與腳。 */
function mannequin(x: number, z: number, y: number, dress: number, low: boolean): BufferGeometry[] {
  const [sides, skin] = [low ? 5 : 9, 0xe8e2dc];
  const body: readonly (readonly [number, number])[] = [[0.72, 2], [0.62, 2.6], [0.4, 3.7], [0.55, 4.5], [0.62, 4.9], [0.2, 5.16]];
  return [
    turned([[0.6, 0], [0.6, 0.12], [0.16, 0.14], [0.2, 2.1]], x, z, skin, sides),
    turned(low ? body.filter((_, index) => index % 2 === 0) : body, x, z, dress, sides),
    turned(low ? [[0.14, 5.1], [0.3, 5.75], [0, 6.1]] : [[0.13, 5.1], [0.13, 5.36], [0.25, 5.5], [0.3, 5.76], [0.22, 6.03], [0, 6.14]], x, z, skin, sides),
  ].map((piece) => piece.translate(0, y, 0));
}

/** 一支吊桿上掛滿的衣服。 */
function rail([x0, x1]: readonly [number, number], z: number, floor: number, hues: readonly number[], seed: number, low: boolean): BufferGeometry[] {
  const rng = createRng(seed);
  const count = Math.round((x1 - x0) / (low ? 1.1 : 0.34));
  return [
    item(x0 - 0.2, x1 + 0.2, floor + 4.9, floor + 5, z - 0.05, z + 0.05, 0x8a8d90),
    ...[x0 - 0.2, x1 + 0.1].map((x) => item(x, x + 0.1, floor, floor + 4.9, z - 0.05, z + 0.05, 0x8a8d90)),
    ...Array.from({ length: count }, (_, index) => {
      const x = x0 + ((x1 - x0) * index) / count;
      const [hem, thick] = [floor + 2.4 - 0.9 * rng(), 0.6 + 0.12 * rng()];
      return item(x, x + ((x1 - x0) / count) * 0.8, hem, floor + 4.75, z - 0.7, z + thick, hues[Math.floor(rng() * hues.length)] ?? 0xffffff);
    }),
  ];
}
const RACKS = [
  { hues: [0xe0607a, 0xf0b850, 0xf4ece4, 0x5a9ad0, 0xf0a0b0, 0x8a6ab8, 0xd8d0c8], at: [[3.4, 9, -5.4], [12.6, 18.2, -7.6], [21, 26.8, -5.2]] },
  { hues: [0x2a3a5a, 0x8a9aa8, 0xe8e4dc, 0x6a5a48, 0xa83a34, 0xc8a878, 0x20222a], at: [[6.4, 12.4, -5.6], [18, 25, -6.6]] },
  { hues: [0xa86a3a, 0x5a3420, 0xd8b890, 0xb03a30, 0x2c2a30, 0xe8dccc], at: [[8, 14, -6.4], [19.4, 26, -5.4]] },
] as const;

const salePoster: SignPainter = (pen, w, h) => {
  fillBox(pen, '#e01a2c', 0, 0, w, h);
  spread(pen, 'SALE', [w * 0.06, h * 0.08, w * 0.88, h * 0.34], { color: '#ffffff' });
  spread(pen, '半額', [w * 0.06, h * 0.44, w * 0.88, h * 0.34], { color: '#ffe64a' });
  write(pen, '秋物総ざらえ', [w * 0.08, h * 0.82, w * 0.84, h * 0.13], { color: '#ffffff' });
};

export function fashionStore(build: Build): void {
  placed(build, 180, [MASSES.fashion.x0, 0, 0], (side) => {
    const { parts, low } = side;
    const [top, wide] = [37.4, 30];
    parts.enamel.push(wall([0, wide, 0, top], 0, 0xb4aeb3, [[1.2, 28.8, 0, 10.8], [3.8, 28.8, 17, 25.6], [3.8, 28.8, 27.6, 36.2]], 0.7));
    [[1.2, 0, 10.8], [3.8, 17, 25.6], [3.8, 27.6, 36.2]].forEach(([x0 = 0, floor = 0, head = 0], level) => {
      const middle = (x0 + 28.8) / 2;
      const span = 28.8 - x0;
      placed(side, 180, [0, floor, 0], (room) => {
        const tall = head - floor + 0.3;
        shopRoom(room, {
          x0: x0 - 0.2, x1: 29, back: -14, ceiling: tall,
          colors: [0xc4a888, 0xe0d2c6, 0xe0d8d2], light: [1.62, 1.48, 1.34], lamps: [low ? 2 : 3, 5, 2.6], lamp: [3.8, 3.5, 3.1],
        }, [
          ...(RACKS[level]?.at ?? []).slice(0, low ? 1 : 3).flatMap(([from, to, z], index) => rail([from, to], z, 0, RACKS[level]?.hues ?? [], 420 + level * 7 + index, low)),
          ...(low ? [0.2, 0.52, 0.86] : [0.12, 0.3, 0.56, 0.78, 0.93]).slice(level === 0 ? 0 : 1).flatMap((share, index) =>
            mannequin(x0 + span * share, -2.2 - (index % 2) * 0.9, 0.5, [0xd8506a, 0x2a3a5a, 0xe8b04a, 0x3a9a7a, 0xe8e4dc][(index + level * 2) % 5] ?? 0xffffff, low)),
          item(x0 + 0.4, 28.6, 0, 0.5, -4, -1.2, 0xc8beb8),
        ]);
        card(room, [middle, tall * 0.47, -13.8], [span, tall * 0.92], WARDROBE[level] ?? WARDROBE[0], { glow: 1.05, px: 13 });
        if (level === 0) {
          crowd(room, [18, 0, -9], 14, backs(439, [0.3, 0.78]), 18);
        }
        room.parts.glass.push(panel(x0, 28.8, 0, head - floor, -0.4, 0xffffff));
        const posts = low ? 3 : 6;
        for (let post = 0; post <= posts; post += 1) {
          const x = x0 + 0.08 + ((span - 0.16) * post) / posts;
          room.parts.trim.push(only(block(x - 0.08, x + 0.08, 0, head - floor, -0.55, -0.3, 0x6a686c), 'front', 'left', 'right'));
        }
      });
    });
    // 樓板的邊上一條粉紅的燈。
    ledLine(side, [3.6, 29, 26.4, 26.7], 0.05, [4.4, 0.9, 2.6]);
    ledLine(side, [3.6, 29, 36.7, 37], 0.05, [4.4, 0.9, 2.6]);
    wallSign(side, [0.6, wide - 0.6, 11.4, 15.8], [0, 1.1], fashionName, { glow: 1.3, px: 20, frame: 0xc9c5c8, lamps: 4 });
    for (const x of [6.4, 20.4]) {
      card(side, [x, 5, -0.25], [2.6, 3.8], salePoster, { glow: 1.2, px: 28 });
    }
  });
}

// ── 相機・時計 ───────────────────────────────────────────────────────────

const cameraName: SignPainter = (pen, w, h) => {
  fillBox(pen, '#ffdf1e', 0, 0, w, h);
  fillBox(pen, '#d81a18', 0, h * 0.82, w, h * 0.18);
  spread(pen, 'カメラ・時計', [w * 0.03, h * 0.06, w * 0.66, h * 0.72], { color: '#d81a18', outline: '#d81a18', outlineWidth: 0.04 });
  write(pen, '日本最安に挑戦', [w * 0.71, h * 0.12, w * 0.27, h * 0.28], { color: '#16181c' });
  write(pen, '新品・中古', [w * 0.72, h * 0.44, w * 0.25, h * 0.32], { color: '#d81a18' });
  write(pen, 'レンズ　三脚　双眼鏡　腕時計　電池交換　写真プリント', [w * 0.03, h * 0.835, w * 0.94, h * 0.15], { color: '#ffffff' });
  tubes(pen, w, h);
};
/** 一層一層的相機：黑的機身、銀的上蓋、一個鏡頭，前面插著價格牌。 */
const cameras: SignPainter = (pen, w, h) => {
  const rng = createRng(431);
  const [rows, columns] = [4, 11];
  fillBox(pen, '#cfcac0', 0, 0, w, h);
  for (let row = 0; row < rows; row += 1) {
    const y = (row / rows) * h;
    const tall = h / rows;
    fillBox(pen, 'rgba(255,255,255,.6)', 0, y, w, tall * 0.12);
    for (let column = 0; column < columns; column += 1) {
      const [x, wide] = [((column + 0.08) / columns) * w, (0.84 / columns) * w];
      const silver = rng() < 0.3;
      fillBox(pen, silver ? '#a9abae' : '#1c1d20', x, y + tall * 0.4, wide, tall * 0.36);
      fillBox(pen, silver ? '#c9cbce' : '#33353a', x + wide * 0.28, y + tall * 0.29, wide * 0.44, tall * 0.13);
      for (const [r, color] of [[0.2, '#0c0d10'], [0.13, '#2a3a7a'], [0.05, '#dfe8ff']] as const) {
        pen.fillStyle = color;
        pen.beginPath();
        pen.arc(x + wide * 0.5, y + tall * 0.58, r * tall, 0, Math.PI * 2);
        pen.fill();
      }
      fillBox(pen, rng() < 0.6 ? '#ffe22e' : '#ffffff', x + wide * 0.1, y + tall * 0.79, wide * 0.8, tall * 0.13);
      fillBox(pen, '#d0201a', x + wide * 0.2, y + tall * 0.82, wide * 0.6, tall * 0.07);
    }
    fillBox(pen, '#8f8a80', 0, y + tall * 0.94, w, tall * 0.06);
  }
};
/** 玻璃櫃裡的手錶：一排一排斜靠著的錶面。 */
const watches: SignPainter = (pen, w, h) => {
  const rng = createRng(433);
  fillBox(pen, '#1a2238', 0, 0, w, h);
  for (let row = 0; row < 3; row += 1) {
    fillBox(pen, 'rgba(255,250,235,.5)', 0, h * (row / 3), w, h * 0.02);
    for (let column = 0; column < 12; column += 1) {
      const [x, y, r] = [((column + 0.5) / 12) * w, h * ((row + 0.52) / 3), h * 0.085];
      const [strap, dial] = [['#3a2a1e', '#101216', '#c8ccd0'][Math.floor(rng() * 3)] ?? '#101216', rng() < 0.5 ? '#f4f2ea' : '#16243a'];
      fillBox(pen, strap, x - r * 0.5, y - r * 1.9, r, r * 3.8);
      for (const [size, color] of [[1, '#d8c48a'], [0.82, dial]] as const) {
        pen.fillStyle = color;
        pen.beginPath();
        pen.arc(x, y, r * size, 0, Math.PI * 2);
        pen.fill();
      }
    }
  }
};
/** 天花板垂下來的一排手寫牌。 */
const slogans =
  (words: readonly string[], colors: readonly (readonly [bg: string, ink: string])[]): SignPainter =>
  (pen, w, h) => {
    words.forEach((word, index) => {
      const [x, wide] = [(index / words.length) * w, w / words.length];
      const [bg, ink] = colors[index % colors.length] ?? ['#ffffff', '#000000'];
      fillBox(pen, bg, x + 1, 0, wide - 2, h);
      write(pen, word, [x + wide * 0.08, h * 0.12, wide * 0.84, h * 0.76], { color: ink });
    });
  };
const cameraFlags = slogans(['中古', '大特価', 'レンズ', '下取り', '免税', '即納'], [['#d81a18', '#ffffff'], ['#ffe22e', '#d81a18'], ['#1f5ac0', '#ffffff']]);

export function cameraStore(build: Build): void {
  placed(build, 180, [MASSES.camera.x0, 0, 0], (side) => {
    const { parts, low } = side;
    const [wide, storey] = [27, 15];
    parts.brick.push(wall([0, wide, 0, storey], 0, 0xa89c7e, [[1, 26, 0, 9.5]], 0.7));
    shopRoom(side, {
      x0: 0.8, x1: 26.2, back: -14, ceiling: 9.9,
      colors: [0xb8b2a4, 0xd8cfae, 0xdedacb], light: [1.3, 1.24, 1.06], lamps: [low ? 2 : 3, 4, 4.4], lamp: [3.5, 3.4, 3],
    }, [
      ...counter([4, 22], [-9.4, -7.6], 3.2, 0xd81a18, 0xf0ead8),
      ...[1.2, 24.6].map((x) => item(x, x + 1.2, 0, 7.6, -12, -2.4, 0xe8dca8)),
    ]);
    card(side, [13.5, 5.2, -13.8], [24.6, 8.4], cameras, { glow: 1.05, px: 15 });
    // 店門兩邊的玻璃櫃：上面相機、下面手錶。
    for (const [x0, x1] of [[1.4, 10.2], [16.8, 25.6]] as const) {
      const [middle, across] = [(x0 + x1) / 2, x1 - x0];
      parts.enamel.push(only(block(x0, x1, 0, 1.4, -2.6, 0.5, 0xd81a18), 'front', 'left', 'right'));
      card(side, [middle, 2.9, 0.3], [across, 2.8], watches, { glow: 1.25, px: 22 });
      card(side, [middle, 5.8, -0.4], [across, 2.6], cameras, { glow: 1.25, px: 22 });
      parts.trim.push(
        ...[1.4, 4.4, 7.2].map((y) => only(block(x0 - 0.05, x1 + 0.05, y - 0.06, y + 0.06, -2.6, 0.55, 0xc9ccd0), 'front', 'up', 'down', 'left', 'right')),
        ...[x0, x1].map((x) => only(block(x - 0.06, x + 0.06, 1.4, 7.2, 0.4, 0.55, 0xc9ccd0), 'front', 'left', 'right')),
      );
      parts.glass.push(panel(x0, x1, 1.4, 7.2, 0.45, 0xffffff));
    }
    card(side, [13.5, 8.6, -0.5], [24.6, 1.2], cameraFlags, { glow: 1.2, px: 24 });
    [priceCard('中古', '9,800円'), priceCard('新品', '39,800円', '#ffffff'), priceCard('腕時計', '1,980円')].forEach((paint, index) => {
      card(side, [11.9 + index * 1.7, 6.9 - (index % 2) * 0.9, -1.4], [1.5, 1.1], paint, { glow: 1.15, px: 34 });
    });
    wallSign(side, [0.4, wide - 0.4, 10, 14.9], [0, 1.4], cameraName, { glow: 1.25, px: 21, lamps: low ? 3 : 5 });
    crowd(side, [13.5, 0, -5], 8, backs(457, [0.3, 0.7]), 18);
    standSign(side, 13.4, 0.6, [2, 3.9], board(['写真', '#1f5ac0', '#ffffff'], ['プリント', '1枚 25円', '証明写真', '30分仕上げ'], '#ffffff', '#1a2a5a'), 1.2);
  });
}

// ── 藥妝 ─────────────────────────────────────────────────────────────────

const drugName: SignPainter = (pen, w, h) => {
  fillBox(pen, '#17a04c', 0, 0, w, h);
  fillBox(pen, '#ffffff', 0, h * 0.8, w, h * 0.2);
  spread(pen, 'ドラッグストア', [w * 0.03, h * 0.07, w * 0.7, h * 0.66], { color: '#ffffff', outline: '#ffffff', outlineWidth: 0.03 });
  fillBox(pen, '#ffe22e', w * 0.76, h * 0.1, w * 0.215, h * 0.58);
  write(pen, '24時間', [w * 0.775, h * 0.14, w * 0.185, h * 0.5], { color: '#d8281a' });
  write(pen, '薬・化粧品・飲料・日用品・ベビー用品', [w * 0.05, h * 0.82, w * 0.9, h * 0.16], { color: '#0c6a30' });
  tubes(pen, w, h);
};
const stationery: SignPainter = (pen, w, h) => {
  fillBox(pen, '#ffffff', 0, 0, w, h);
  write(pen, '文具', [w * 0.1, h * 0.12, w * 0.8, h * 0.76], { color: '#1c4a9a', vertical: true });
};
const drugFlags = slogans(['ポイント5倍', '目薬', 'マスク', '特売日', 'お米', 'のど飴'], [['#ffe22e', '#d8180f'], ['#ffffff', '#17a04c'], ['#e0201a', '#ffffff']]);
const [WATER, BOXES, SPRAY] = [pile('bottle', 3, 8, 441), pile('carton', 5, 4, 443), pile('bottle', 4, 10, 449)];

export function drugStore(build: Build): void {
  placed(build, 180, [MASSES.drugs.x0, 0, 0], (side) => {
    const { parts, low } = side;
    const [wide, storey] = [30, 14.8];
    parts.stone.push(wall([0, wide, 0, storey], 0, 0x9aa09e, [[1.2, 26.4, 0, 9.4]], 0.7));
    shopRoom(side, {
      x0: 1, x1: 26.6, back: -16, ceiling: 9.8,
      colors: [0xc4c8c4, 0xd6dad6, 0xdcdedb], light: [1.2, 1.28, 1.28], lamps: [low ? 2 : 4, 4, 4.6], lamp: [3.4, 3.7, 3.6],
    }, [
      ...[5.4, 10.6, 15.8, 21].flatMap((x, index) => gondola(x, 2.4, [-11.6, -2.6], index % 2 === 0 ? 5 : 4, index + 21)),
      stocked([1.2, -15.6], [26.4, -15.6], 0.4, 5, GROCERY, 0.33),
      stocked([26.5, -15.6], [26.5, -1.2], 0.4, 5, GROCERY, 0.61),
      face(1.2, 26.4, 6.4, 9.6, -15.7, 0x17a04c),
      plain(only(block(26.5, 26.8, 6.4, 9.6, -15.7, -1, 0x17a04c), 'left')),
    ]);
    crowd(side, [14, 0, -2.2], 24, backs(467, [0.34, 0.8]), 18);
    card(side, [13.8, 8.75, -0.5], [24.8, 1.15], drugFlags, { glow: 1.15, px: 22 });
    wagon(side, [1.4, 4.6, 0.6, 4.6], [0.5, 2.5], WATER, PRICES[2]);
    wagon(side, [5, 7.8, 0.6, 3.9], [0.6, 2.6], BOXES, PRICES[1]);
    wagon(side, [17.4, 20.4, 0.6, 4.2], [0.6, 2.5], SPRAY, PRICES[4]);
    wagon(side, [20.8, 24.2, 0.6, 4.9], [0.5, 2.6], WATER, PRICES[0]);
    parts.trim.push(only(block(0.2, wide - 0.2, 9.5, 9.95, 0, 2.4, 0xd4d8d6), 'front', 'left', 'right', 'up', 'down'));
    wallSign(side, [0.2, wide - 0.2, 10, 14.4], [0, 1.4], drugName, { glow: 1.55, px: 20, frame: 0xd4d8d6, lamps: 4 });
    card(side, [28.2, 5, 0.06], [2.2, 8.2], tall, { glow: 1.1, px: 22 });
  });
}
const tall: SignPainter = (pen, w, h) => {
  fillBox(pen, '#ffffff', 0, 0, w, h);
  fillBox(pen, '#17a04c', 0, 0, w, h * 0.2);
  spread(pen, '薬', [w * 0.12, h * 0.02, w * 0.76, h * 0.16], { color: '#ffffff' });
  write(pen, '処方せん調剤', [w * 0.2, h * 0.23, w * 0.6, h * 0.74], { color: '#17a04c', vertical: true });
};

// ── 書店 ─────────────────────────────────────────────────────────────────

const bookName: SignPainter = (pen, w, h) => {
  fillBox(pen, '#1c4a9a', 0, 0, w, h);
  fillBox(pen, '#ffffff', w * 0.015, h * 0.1, h * 0.8, h * 0.8);
  write(pen, '本', [w * 0.02, h * 0.12, h * 0.74, h * 0.76], { color: '#d8281a' });
  spread(pen, '書店', [w * 0.17, h * 0.1, w * 0.26, h * 0.8], { color: '#ffffff', font: 'mincho' });
  write(pen, '雑誌・文庫・コミック・文具', [w * 0.46, h * 0.12, w * 0.5, h * 0.36], { color: '#ffffff' });
  write(pen, '深夜二時まで', [w * 0.48, h * 0.54, w * 0.36, h * 0.34], { color: '#ffe22e' });
  tubes(pen, w, h);
};
/** 店門口的雜誌架：一格一格的封面。 */
const magazines: SignPainter = (pen, w, h) => {
  const rng = createRng(461);
  const hues = ['#e84a5a', '#f0b830', '#3a8ad0', '#f4f0e6', '#5aa85a', '#d86aa8', '#26304a', '#f08a3a'];
  fillBox(pen, '#4a3a2c', 0, 0, w, h);
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 12; column += 1) {
      const [x, y, wide, high] = [((column + 0.06) / 12) * w, ((row + 0.06) / 4) * h, (0.88 / 12) * w, 0.8 * (h / 4)];
      const [paper, ink] = [hues[Math.floor(rng() * hues.length)] ?? '#ffffff', rng() < 0.5 ? '#ffffff' : '#1c1c22'];
      fillBox(pen, paper, x, y, wide, high);
      fillBox(pen, ink, x + wide * 0.08, y + high * 0.06, wide * 0.84, high * 0.16);
      pen.fillStyle = 'rgba(250,220,190,.85)';
      pen.beginPath();
      pen.arc(x + wide * (0.4 + 0.2 * rng()), y + high * 0.52, wide * 0.2, 0, Math.PI * 2);
      pen.fill();
      fillBox(pen, ink, x + wide * 0.1, y + high * 0.82, wide * 0.6, high * 0.06);
    }
  }
};

export function bookStore(build: Build): void {
  placed(build, 180, [MASSES.books.x0, 0, 0], (side) => {
    const { parts, low } = side;
    const [wide, storey] = [34, 14.4];
    parts.stucco.push(wall([0, wide, 0, storey], 0, 0x8a7f6e, [[5, 32.6, 0, 9.2]], 0.7));
    shopRoom(side, {
      x0: 4.8, x1: 32.8, back: -13, ceiling: 9.6,
      colors: [0xa89a84, 0xd6cdb8, 0xdcd8cc], light: [1.2, 1.18, 1.06], lamps: [2, 5, 4], lamp: [3.3, 3.2, 2.9],
    }, [
      ...(low ? [12, 24] : [9.4, 14.8, 20.2, 25.6]).flatMap((x, index) => gondola(x, 2, [-10.6, -4], 5, index + 31)),
      stocked([5, -12.8], [32.6, -12.8], 0.4, 6, GROCERY, 0.52),
    ]);
    for (const [x0, x1] of [[5.4, 15.4], [21.8, 32.2]] as const) {
      card(side, [(x0 + x1) / 2, 3, 0.4], [x1 - x0, 5], magazines, { glow: 1, px: 16 });
      parts.matte.push(only(block(x0 - 0.1, x1 + 0.1, 0, 5.6, -0.4, 0.37, 0x5a4634), 'front', 'left', 'right', 'up'));
    }
    wallSign(side, [4.4, wide - 0.6, 9.8, 13.8], [0, 1], bookName, { glow: 1.5, px: 18, lamps: 3 });
    card(side, [2.8, 5, 0.06], [2.4, 6.4], stationery, { glow: 1, px: 16 });
  });
}
