// 5-6 窄巷兩側（towerWest*.ts、towerEast*.ts）用畫的東西：店裡一整架的貨、一整面的後牆。舊書借 riverShopsPanes.ts，樓上的窗在 towerLaneWindows.ts。
import { createRng } from '../core/rng';
import { circle, fade, pill, shape, stroke } from './hinodeMartSigns';
import { pick } from './interiorKit';
import { fillBox, write, type Pen, type SignPainter } from './japanSigns';
import { roundOff, shelves } from './riverShopsPanes';

// ── 一整架的貨 ───────────────────────────────────────────────────────────

/** 一格一格的盒子與罐子：每一種連著擺幾個；labels 是正面那一小塊標籤的顏色。 */
const goods = (rows: number, back: string, wood: string, seed: number, colors: readonly string[], labels: readonly string[], round: number): SignPainter =>
  shelves(rows, back, wood, seed, (pen, x, base, room, rng) => {
    const [color, label] = [pick(rng, colors, colors[0] ?? '#888'), pick(rng, labels, labels[0] ?? '#eee')];
    const [wide, tall, count] = [room * (0.22 + 0.3 * rng()), room * (0.5 + 0.42 * rng()), 2 + Math.floor(rng() * 4)];
    for (let index = 0; index < count; index += 1) {
      const left = x + index * wide * 1.04;
      if (rng() < 0.94) {
        fillBox(pen, color, left, base - tall, wide, tall);
        fillBox(pen, label, left + wide * 0.12, base - tall * 0.72, wide * 0.76, tall * 0.34);
        if (rng() < round) {
          roundOff(pen, left, base - tall, wide, tall);
        }
        fillBox(pen, 'rgba(0,0,0,.35)', left + wide, base - tall, Math.max(1, wide * 0.05), tall);
      }
    }
    return wide * 1.04 * count + room * 0.06 * rng();
  });
/** 文具店：一疊一疊的筆記本、紙盒、一筒一筒的筆。 */
export const notebooks: SignPainter = shelves(6, '#d9d2c0', '#b9a37c', 0x5ba7, (pen, x, base, room, rng, row) => {
  if (row % 3 === 1) {
    const wide = room * 0.34;
    for (let pen0 = 0; pen0 < 9; pen0 += 1) {
      fillBox(
        pen, pick(rng, ['#2b3f86', '#b8322a', '#2a2c2e', '#2f7f56', '#e0b63a'], '#2a2c2e'), x + wide * (0.08 + 0.1 * pen0), base - room * (0.62 + 0.24 * rng()), wide * 0.07,
        room * 0.5,
      );
    }
    fillBox(pen, pick(rng, ['#7f9fb4', '#d8d4c6', '#c98a5a'], '#7f9fb4'), x, base - room * 0.42, wide, room * 0.42);
    roundOff(pen, x, base - room * 0.42, wide, room * 0.42);
    return wide * 1.12;
  }
  const [wide, color] = [room * (0.6 + 0.2 * rng()), pick(rng, ['#3f7fae', '#c8463a', '#4f9a62', '#e4b93e', '#e8e4da', '#8a6fa8'], '#3f7fae')];
  const count = 3 + Math.floor(rng() * 6);
  for (let book = 0; book < count; book += 1) {
    fillBox(pen, book % 3 === 2 ? '#f2efe6' : color, x, base - room * 0.09 * (book + 1), wide * (0.96 + 0.04 * rng()), room * 0.075);
  }
  if (row % 3 === 0) {
    fillBox(pen, color, x + wide * 0.1, base - room * 0.09 * count - room * 0.06, wide * 0.8, room * 0.05);
  }
  return wide * 1.1;
});
/** 藥局：一盒一盒的藥，白、綠、紅。 */
export const medicines = goods(
  7, '#e6e9e4', '#cfd6d2', 0x3ed1, ['#f1f1ec', '#dfe9e2', '#c6402f', '#2f8a5c', '#e9c04a', '#3f7fb0'], ['#c6402f', '#2f7f56', '#f4f2ea', '#2f5a9a'], 0.1,
);
/** 一支瓶子：圓的肩膀、細的頸子、一張標籤、玻璃上一條亮光。 */
const bottle = (pen: Pen, x: number, base: number, wide: number, tall: number, glass: string, paper: string): void => {
  pill(pen, glass, x, base - tall * 0.68, wide, tall * 0.68, wide * 0.3);
  fillBox(pen, glass, x + wide * 0.32, base - tall, wide * 0.36, tall * 0.42);
  fillBox(pen, paper, x + wide * 0.08, base - tall * 0.5, wide * 0.84, tall * 0.28);
  fillBox(pen, 'rgba(255,255,255,.26)', x + wide * 0.16, base - tall * 0.64, wide * 0.1, tall * 0.56);
};
/** 酒屋：一升瓶，深綠、茶色、霧白，肩膀上一張和紙的標籤。 */
export const bottles: SignPainter = shelves(4, '#3a2c20', '#7a5a38', 0x5a4e, (pen, x, base, room, rng) => {
  const [glass, paper, count] = [
    pick(rng, ['#1f3a2a', '#4a2a16', '#2a4a5a', '#b9c4bc'], '#1f3a2a'), pick(rng, ['#efe6cc', '#e8e2d2', '#c2342a', '#d9b45a'], '#efe6cc'), 2 + Math.floor(rng() * 3),
  ];
  const wide = room * 0.3;
  for (let index = 0; index < count; index += 1) {
    const left = x + index * wide * 1.08;
    bottle(pen, left, base, wide, room * 0.94, glass, paper);
    fillBox(pen, '#c9b27a', left + wide * 0.3, base - room * 0.97, wide * 0.4, room * 0.06);
    stroke(pen, 'rgba(30,20,14,.8)', wide * 0.09, [[left + wide * 0.5, base - room * 0.44], [left + wide * 0.48, base - room * 0.26]]);
    roundOff(pen, left, base - room * 0.94, wide, room * 0.94);
  }
  return wide * 1.08 * count + room * 0.05;
});
/** 冷藏櫃的正面：鋁框、褪色的招牌、玻璃門裡四層亮著燈的架子；shelf 是每一層瓶子與標籤的顏色，後面還有一排。 */
export const coldCase = (title: string, shelf: readonly (readonly [glass: string, paper: string])[]): SignPainter => (pen, w, h) => {
  fillBox(pen, '#9da3a2', 0, 0, w, h);
  fade(pen, [[0, '#a8483a'], [1, '#8c3328']], w * 0.04, h * 0.015, w * 0.92, h * 0.09);
  write(pen, title, [w * 0.1, h * 0.028, w * 0.8, h * 0.062], { color: '#f2e8d2' });
  const [left, top, wide, room] = [w * 0.09, h * 0.13, w * 0.82, h * 0.185];
  fillBox(pen, '#2c3133', w * 0.05, h * 0.115, w * 0.9, h * 0.77);
  const rng = createRng(0x1ce5);
  for (const [row, [glass, paper]] of shelf.entries()) {
    const base = top + room * (row + 1);
    fade(pen, [[0, '#f0f5f2'], [0.35, '#c3cecb'], [1, '#76827f']], left, base - room, wide, room);
    const each = wide / (row < 2 ? 6 : 7);
    for (let x = left + each * 0.55; x < left + wide - each; x += each) {
      fillBox(pen, 'rgba(40,46,46,.55)', x, base - room * 0.74, each * 0.8, room * 0.7);
    }
    for (let x = left + each * 0.08; x < left + wide - each * 0.7; x += each) {
      if (rng() < 0.9) {
        bottle(pen, x, base - room * 0.06, each * 0.84, room * (row < 2 ? 0.84 : 0.72), glass, paper);
      }
    }
    fillBox(pen, '#aab2b0', left, base - room * 0.07, wide, room * 0.07);
    fillBox(pen, '#efe7cf', left + wide * 0.08, base - room * 0.065, wide * 0.16, room * 0.055);
    fillBox(pen, '#efe7cf', left + wide * 0.56, base - room * 0.065, wide * 0.16, room * 0.055);
  }
  shape(pen, 'rgba(255,255,255,.13)', [[w * 0.5, h * 0.12], [w * 0.74, h * 0.12], [w * 0.36, h * 0.88], [w * 0.12, h * 0.88]]);
  fillBox(pen, '#d5d9d6', w * 0.9, h * 0.42, w * 0.05, h * 0.2);
  for (let slit = 0; slit < 5; slit += 1) {
    fillBox(pen, 'rgba(30,34,35,.6)', w * 0.1, h * (0.905 + 0.016 * slit), w * 0.8, h * 0.007);
  }
};
/** 牆上褪了色的海報：一大杯生啤酒。 */
export const beerPoster: SignPainter = (pen, w, h) => {
  fade(pen, [[0, '#3f6d94'], [1, '#22415f']], 0, 0, w, h);
  write(pen, '生ビール', [w * 0.08, h * 0.05, w * 0.84, h * 0.2], { color: '#f4e6b6' });
  stroke(pen, '#cfd6d4', w * 0.055, [[w * 0.66, h * 0.48], [w * 0.82, h * 0.5], [w * 0.82, h * 0.7], [w * 0.66, h * 0.74]]);
  fade(pen, [[0, '#e5b04a'], [1, '#b97a22']], w * 0.24, h * 0.42, w * 0.42, h * 0.4);
  pill(pen, '#f4eedd', w * 0.21, h * 0.33, w * 0.48, h * 0.14, w * 0.07);
  fillBox(pen, 'rgba(255,255,255,.35)', w * 0.3, h * 0.5, w * 0.05, h * 0.26);
  write(pen, '中 480円', [w * 0.16, h * 0.86, w * 0.68, h * 0.1], { color: '#f2eee2' });
};
export const teaTins = goods(5, '#4a3a28', '#8a6a42', 0x7ea0, ['#2f5a3c', '#7a2a22', '#c9a24a', '#26343c', '#b9b09a'], ['#efe6cc', '#e6d8b0'], 1);
/** 金物店：鍋子、水壺、一捲一捲的線、工具盒。 */
export const hardwareWall: SignPainter = shelves(5, '#8a8270', '#6f6048', 0x6a2d, (pen, x, base, room, rng, row) => {
  if (row < 2) {
    const wide = room * (0.5 + 0.4 * rng());
    fillBox(pen, pick(rng, ['#b9bcba', '#c8a24a', '#7f8688', '#a8543a'], '#b9bcba'), x, base - wide * 0.55, wide, wide * 0.55);
    roundOff(pen, x, base - wide * 0.55, wide, wide * 0.55);
    fillBox(pen, '#24282a', x + wide * 0.96, base - wide * 0.46, wide * 0.3, wide * 0.09);
    return wide * 1.34;
  }
  const [wide, tall] = [room * (0.3 + 0.35 * rng()), room * (0.4 + 0.4 * rng())];
  fillBox(pen, pick(rng, ['#c2392a', '#2f6fa8', '#d9b43a', '#4a5054', '#5a8a5a', '#cfc9ba'], '#4a5054'), x, base - tall, wide, tall);
  fillBox(pen, 'rgba(240,238,228,.8)', x + wide * 0.12, base - tall * 0.8, wide * 0.6, tall * 0.26);
  return wide * 1.06;
});
/** 紙行：一令一令包著牛皮紙的紙、一捲一捲的紙看得到圓圓的端面。 */
export const paperStock: SignPainter = shelves(5, '#c9c0aa', '#8a7350', 0x9a9e, (pen, x, base, room, rng, row) => {
  if (row === 1 || row === 3) {
    const r = room * (0.15 + 0.08 * rng());
    for (const [dx, lift] of [[1, 1], [3.04, 1], [2.02, 2.72]] as const) {
      circle(pen, pick(rng, ['#b08f62', '#e4dfd0', '#c9b48e', '#8fa9b4'], '#b08f62'), x + r * dx, base - r * lift, r);
      circle(pen, 'rgba(70,54,34,.5)', x + r * dx, base - r * lift, r * 0.62);
      circle(pen, '#d9cfb8', x + r * dx, base - r * lift, r * 0.52);
      circle(pen, '#2c241a', x + r * dx, base - r * lift, r * 0.2);
    }
    return r * 4.3;
  }
  const [wide, count] = [room * (0.72 + 0.3 * rng()), 3 + Math.floor(3 * rng())];
  const wrap = pick(rng, ['#b7966a', '#c4a67a', '#e6e2d6', '#a9855a'], '#b7966a');
  for (let ream = 0; ream < count; ream += 1) {
    const top = base - room * 0.15 * (ream + 1);
    fillBox(pen, wrap, x, top, wide, room * 0.145);
    fillBox(pen, 'rgba(0,0,0,.28)', x, top + room * 0.13, wide, room * 0.015);
    fillBox(pen, '#f0ece0', x + wide * 0.36, top + room * 0.03, wide * 0.3, room * 0.08);
  }
  return wide * 1.05;
});
/** 診所的牆：上白下綠，一扇門、時鐘、月曆、衛教海報，牆邊一排拖鞋。 */
export const clinic: SignPainter = (pen, w, h) => {
  fillBox(pen, '#e4e6dd', 0, 0, w, h);
  fillBox(pen, '#b9ccc0', 0, h * 0.62, w, h * 0.38);
  fillBox(pen, '#8fa89b', 0, h * 0.61, w, h * 0.016);
  fillBox(pen, '#c9b492', w * 0.68, h * 0.16, w * 0.2, h * 0.84);
  fillBox(pen, '#e9eee9', w * 0.73, h * 0.26, w * 0.1, h * 0.2);
  circle(pen, '#4a4f50', w * 0.585, h * 0.15, h * 0.058);
  circle(pen, '#f6f4ec', w * 0.585, h * 0.15, h * 0.048);
  stroke(pen, '#2a2c2d', h * 0.008, [[w * 0.585 - h * 0.036, h * 0.152], [w * 0.585, h * 0.15], [w * 0.585 + h * 0.02, h * 0.118]]);
  for (const [x, color] of [[0.05, '#3f8fb0'], [0.22, '#d98a5a'], [0.39, '#4f9a72']] as const) {
    fillBox(pen, '#f4f2ea', w * x, h * 0.16, w * 0.13, h * 0.33);
    fillBox(pen, color, w * (x + 0.012), h * 0.18, w * 0.106, h * 0.13);
    for (let row = 0; row < 4; row += 1) {
      fillBox(pen, 'rgba(50,52,52,.5)', w * (x + 0.015), h * (0.34 + 0.033 * row), w * (row === 3 ? 0.06 : 0.1), h * 0.01);
    }
  }
  fillBox(pen, '#9a7a54', w * 0.04, h * 0.9, w * 0.56, h * 0.022);
  for (let pair = 0; pair < 9; pair += 1) {
    fillBox(pen, pair % 4 === 1 ? '#7a3f3a' : '#4f7f6a', w * (0.055 + 0.06 * pair), h * 0.855, w * 0.044, h * 0.045);
  }
};
/** 理髮廳的鏡台：兩面大鏡子映著對面的窗，層架上的瓶子與毛巾，牆上的執照、時鐘與價目表。 */
export const mirrors: SignPainter = (pen, w, h) => {
  fillBox(pen, '#dfe0d6', 0, 0, w, h);
  for (let x = 0; x < w; x += h * 0.05) {
    fillBox(pen, 'rgba(120,130,126,.22)', x, h * 0.3, h * 0.004, h * 0.7);
  }
  for (const x of [0.08, 0.53]) {
    fillBox(pen, '#6d4a30', w * x - h * 0.018, h * 0.172, w * 0.3 + h * 0.036, h * 0.456);
    fade(pen, [[0, '#8fa3a6'], [0.5, '#c3cfcd'], [1, '#8d9a98']], w * x, h * 0.19, w * 0.3, h * 0.42);
    shape(pen, 'rgba(255,255,255,.3)', [[w * (x + 0.05), h * 0.19], [w * (x + 0.11), h * 0.19], [w * (x + 0.04), h * 0.61], [w * (x - 0), h * 0.61], [w * x, h * 0.5]]);
    fillBox(pen, 'rgba(52,62,66,.5)', w * (x + 0.17), h * 0.27, w * 0.08, h * 0.34);
    fillBox(pen, '#a97f52', w * x - h * 0.03, h * 0.66, w * 0.3 + h * 0.06, h * 0.022);
    ['#3f8a9a', '#e9e4d6', '#b3281e', '#3f6a4a', '#d9b24a', '#e9e4d6', '#2f4f7a'].forEach((color, index) => {
      fillBox(pen, color, w * (x + 0.012 + 0.03 * index), h * (0.6 - 0.012 * (index % 3)), w * 0.018, h * (0.06 + 0.012 * (index % 3)));
      fillBox(pen, '#3a3c3c', w * (x + 0.017 + 0.03 * index), h * (0.582 - 0.012 * (index % 3)), w * 0.008, h * 0.02);
    });
    ['#f0eee6', '#a9c4cf', '#f0eee6'].forEach((color, index) => {
      fillBox(pen, color, w * (x + 0.235), h * (0.635 - 0.018 * index), w * 0.055, h * 0.016);
    });
    fillBox(pen, '#c9ccc6', w * x - h * 0.02, h * 0.72, w * 0.3 + h * 0.04, h * 0.28);
  }
  fillBox(pen, '#f6f2e4', w * 0.415, h * 0.2, w * 0.08, h * 0.26);
  write(pen, '調髪', [w * 0.422, h * 0.21, w * 0.066, h * 0.05], { color: '#24509a' });
  for (let row = 0; row < 5; row += 1) {
    fillBox(pen, 'rgba(40,44,48,.6)', w * 0.424, h * (0.285 + 0.032 * row), w * 0.034, h * 0.01);
    fillBox(pen, '#b3281e', w * 0.468, h * (0.285 + 0.032 * row), w * 0.018, h * 0.01);
  }
  for (const x of [0.87, 0.94]) {
    fillBox(pen, '#8a6a34', w * x, h * 0.2, w * 0.05, h * 0.11);
    fillBox(pen, '#f3efe0', w * x + h * 0.01, h * 0.21, w * 0.05 - h * 0.02, h * 0.09);
  }
  circle(pen, '#2f3436', w * 0.455, h * 0.11, h * 0.055);
  circle(pen, '#f6f4ec', w * 0.455, h * 0.11, h * 0.046);
  stroke(pen, '#24282a', h * 0.008, [[w * 0.455 - h * 0.034, h * 0.112], [w * 0.455, h * 0.11], [w * 0.455 + h * 0.018, h * 0.08]]);
};
/** 旅行社：一格一格插著的宣傳冊，封面是海、山、溫泉與楓葉的顏色。 */
export const brochures: SignPainter = shelves(5, '#dfe1dc', '#b9beba', 0x7ae1, (pen, x, base, room, rng) => {
  const wide = room * 0.66;
  const [sky, ground, title] = [
    pick(rng, ['#5fa8d0', '#e9a24a', '#8fc4d8', '#c9dce4'], '#5fa8d0'), pick(rng, ['#2f7f56', '#c2452e', '#3a6f9a', '#d8b35a'], '#2f7f56'),
    pick(rng, ['#ffffff', '#ffe27a', '#b3241c'], '#ffffff'),
  ];
  for (let copy = 0; copy < 2; copy += 1) {
    const left = x + copy * wide * 1.08;
    fade(pen, [[0, sky], [0.55, '#eef0e6'], [1, ground]], left, base - room * 0.88, wide, room * 0.88);
    fillBox(pen, title, left + wide * 0.12, base - room * 0.8, wide * 0.76, room * 0.14);
    fillBox(pen, 'rgba(0,0,0,.3)', left + wide, base - room * 0.88, room * 0.02, room * 0.88);
  }
  return wide * 2.24;
});
/** 拉麵店的牆：上面一排紅字的菜單，中間不鏽鋼的層板上疊著碗，下面是磁磚、掛著的勺子與日曆。 */
export const ramenWall: SignPainter = (pen, w, h) => {
  fillBox(pen, '#cbb68f', 0, 0, w, h);
  const dishes = ['中華そば', 'ワンタン', 'チャーシュー', '味噌', '塩', '餃子', '炒飯', '半ライス', '大盛', 'メンマ', '味玉', '冷やし', 'ビール', '麦茶'];
  const each = w / dishes.length;
  dishes.forEach((dish, index) => {
    fillBox(pen, '#f5efda', each * (index + 0.12), h * (0.05 + 0.006 * (index % 3)), each * 0.74, h * 0.25);
    write(pen, dish, [each * (index + 0.25), h * 0.065, each * 0.48, h * 0.2], { color: '#a8241a', vertical: true, weight: 800 });
  });
  const rng = createRng(0x4a3e);
  for (let y = h * 0.52; y < h; y += h * 0.032) {
    fillBox(pen, '#d6d8d0', 0, y, w, h * 0.029);
  }
  for (let x = w * 0.01; x < w; ) {
    const [wide, count] = [h * 0.085, 3 + Math.floor(4 * rng())];
    for (let bowl = 0; bowl < count; bowl += 1) {
      pill(pen, pick(rng, ['#b3281c', '#f0eee4', '#b3281c'], '#b3281c'), x, h * (0.475 - 0.022 * bowl), wide, h * 0.02, h * 0.008);
    }
    x += wide * (1.1 + rng());
  }
  fillBox(pen, '#9aa2a2', 0, h * 0.495, w, h * 0.022);
  for (let x = w * 0.04; x < w; x += w * 0.075) {
    stroke(pen, '#7d8688', h * 0.008, [[x, h * 0.53], [x, h * 0.66]]);
    circle(pen, '#a9b1b1', x, h * 0.68, h * 0.026);
  }
};
/** 炸豬排店的牆：一排木片的菜單，架子上疊著盤子，下半截是深色的木板。 */
export const cutletWall: SignPainter = (pen, w, h) => {
  fade(pen, [[0, '#cbb48d'], [1, '#b39a72']], 0, 0, w, h * 0.56);
  ['ロースかつ', 'ヒレかつ', 'かつ丼', 'えびフライ', 'カレー', 'とん汁'].forEach((dish, index) => {
    fillBox(pen, '#e2cc9e', w * (0.05 + 0.155 * index), h * 0.05, w * 0.115, h * 0.29);
    write(pen, dish, [w * (0.073 + 0.155 * index), h * 0.065, w * 0.07, h * 0.26], { color: '#3a2416', font: 'mincho', vertical: true });
  });
  const rng = createRng(0x70a4);
  for (let x = w * 0.03; x < w * 0.9; x += w * 0.13) {
    const stack = 3 + Math.floor(5 * rng());
    for (let plate = 0; plate < stack; plate += 1) {
      pill(pen, plate % 2 === 0 ? '#e9e4d6' : '#c3c8c4', x, h * (0.457 - 0.012 * plate), w * 0.1, h * 0.013, h * 0.005);
    }
  }
  fillBox(pen, '#5a3a22', 0, h * 0.47, w, h * 0.02);
  for (let board = 0; board < 18; board += 1) {
    fillBox(pen, ['#5f4029', '#694830', '#573a25'][board % 3] ?? '#5f4029', (w * board) / 18, h * 0.56, w / 18 - w * 0.004, h * 0.44);
  }
  fillBox(pen, '#452c1b', 0, h * 0.545, w, h * 0.022);
};
/** 便當店的櫃子：一盒一盒的便當，價錢牌插在前面。 */
export const lunches: SignPainter = (pen, w, h) => {
  const rng = createRng(0xbe47);
  fillBox(pen, '#e9e2d0', 0, 0, w, h);
  const [rows, columns] = [3, Math.max(4, Math.round((w / h) * 4))];
  for (let row = 0; row < rows; row += 1) {
    const [y, tall] = [(h * row) / rows, h / rows];
    fade(pen, [[0, 'rgba(60,44,20,.4)'], [1, 'rgba(60,44,20,0)']], 0, y, w, tall * 0.4);
    for (let column = 0; column < columns; column += 1) {
      const [x, wide] = [(w * column) / columns, w / columns];
      pill(pen, '#2a1a16', x + wide * 0.06, y + tall * 0.36, wide * 0.88, tall * 0.4, tall * 0.05);
      fillBox(pen, '#f7f4ea', x + wide * 0.12, y + tall * 0.42, wide * 0.36, tall * 0.28);
      circle(pen, '#c8302a', x + wide * 0.3, y + tall * 0.55, tall * 0.045);
      const dish = pick(rng, ['#c9853a', '#a8582a', '#dcb04a', '#b9402c'], '#c9853a');
      fillBox(pen, dish, x + wide * 0.52, y + tall * 0.42, wide * 0.36, tall * 0.15);
      fillBox(pen, '#6f9a48', x + wide * 0.52, y + tall * 0.59, wide * 0.17, tall * 0.11);
      fillBox(pen, '#e8c860', x + wide * 0.71, y + tall * 0.59, wide * 0.17, tall * 0.11);
      fillBox(pen, '#fbf7e6', x + wide * 0.22, y + tall * 0.8, wide * 0.56, tall * 0.15);
      write(pen, `${String(380 + 50 * Math.floor(rng() * 6))}円`, [x + wide * 0.26, y + tall * 0.81, wide * 0.48, tall * 0.13], { color: '#b8241c' });
    }
    fillBox(pen, '#c6cbc8', 0, y + tall * 0.96, w, tall * 0.04);
  }
};
/** 鐘錶店的牆：大大小小的掛鐘，都停在九點五分；方的是有鐘擺的。 */
export const clockWall: SignPainter = (pen, w, h) => {
  const rng = createRng(0xc10c);
  fillBox(pen, '#c9bb9a', 0, 0, w, h);
  for (let row = 0; row < 5; row += 1) {
    for (let x = h * (0.07 + 0.06 * rng()); x < w - h * 0.06; ) {
      const r = h * (0.036 + 0.034 * rng());
      const [cy, square] = [h * (0.1 + 0.185 * row + 0.03 * rng()), rng() < 0.35];
      const rim = pick(rng, ['#4a2e1c', '#b8954a', '#2a2c2e', '#7a4a2a', '#a9aca8'], '#4a2e1c');
      if (square) {
        fillBox(pen, rim, x - r, cy - r, 2 * r, 3 * r);
        fillBox(pen, '#1e1610', x - r * 0.62, cy + r * 1.02, r * 1.24, r * 0.82);
        circle(pen, '#c9a24a', x + r * 0.16, cy + r * 1.44, r * 0.26);
      } else {
        circle(pen, rim, x, cy, r);
      }
      circle(pen, '#f3eedd', x, cy, r * 0.8);
      stroke(pen, '#1c1c1c', r * 0.1, [[x, cy], [x + r * 0.32, cy - r * 0.58]]);
      stroke(pen, '#1c1c1c', r * 0.13, [[x, cy], [x - r * 0.46, cy - r * 0.02]]);
      x += r * 2 + h * (0.03 + 0.05 * rng());
    }
  }
};
/** 裱框店的牆：上排掛著裱好的畫，下排是角料的樣本，一支一支斜斜的框角。 */
export const framed: SignPainter = (pen, w, h) => {
  const rng = createRng(0xf4a3);
  const WOODS = ['#8a6a34', '#2a2624', '#5a3a24', '#b59a5a', '#c9c2b0', '#7a2a20'];
  fillBox(pen, '#d6cfbf', 0, 0, w, h);
  for (const [top, room] of [[0.05, 0.25], [0.34, 0.21]] as const) {
    for (let x = h * (0.03 + 0.05 * rng()); x < w - h * 0.16; ) {
      const [wide, tall, rim] = [h * (0.13 + 0.14 * rng()), h * room * (0.7 + 0.3 * rng()), h * 0.014];
      const y = h * (top + room / 2) - tall / 2;
      fillBox(pen, 'rgba(60,50,36,.3)', x + rim * 0.5, y + rim * 0.7, wide, tall);
      fillBox(pen, pick(rng, WOODS, '#8a6a34'), x, y, wide, tall);
      fillBox(pen, '#f0ebdf', x + rim, y + rim, wide - rim * 2, tall - rim * 2);
      const [px, py, pw, ph] = [x + rim * 2.6, y + rim * 2.6, wide - rim * 5.2, tall - rim * 5.2];
      fade(pen, [[0, pick(rng, ['#a9c6d2', '#e0c49a', '#d5d8c2', '#e6dfd0'], '#a9c6d2')], [1, '#ece6d6']], px, py, pw, ph);
      shape(
        pen, pick(rng, ['#5f7f5a', '#7a4a34', '#33506a', '#9a3a2c'], '#5f7f5a'),
        [[px, py + ph], [px, py + ph * 0.7], [px + pw * 0.4, py + ph * (0.35 + 0.2 * rng())], [px + pw, py + ph * 0.66], [px + pw, py + ph]],
      );
      x += wide + h * (0.02 + 0.04 * rng());
    }
  }
  fillBox(pen, '#a59c88', 0, h * 0.6, w, h * 0.34);
  for (let row = 0; row < 3; row += 1) {
    for (let x = h * 0.02; x < w; x += h * 0.072) {
      const [y, arm, color] = [h * (0.615 + 0.105 * row), h * 0.056, pick(rng, WOODS, '#8a6a34')];
      stroke(pen, color, h * 0.017, [[x, y + arm * 1.4], [x, y + h * 0.008], [x + arm, y + h * 0.008]]);
    }
  }
};
/** 印章店的牆：上面掛著框起來的印影，玻璃櫃裡立著一排一排的印材，下面是一格一格的小抽屜。 */
export const sealCabinet: SignPainter = (pen, w, h) => {
  const rng = createRng(0x5ea1);
  fillBox(pen, '#b9a37e', 0, 0, w, h);
  for (const [x, count] of [[0.04, 3], [0.37, 4], [0.79, 2]] as const) {
    const wide = h * (0.06 + 0.085 * count);
    fillBox(pen, '#3f2a1c', w * x, h * 0.05, wide, h * 0.26);
    fillBox(pen, '#f1ecdb', w * x + h * 0.015, h * 0.065, wide - h * 0.03, h * 0.23);
    for (let seal = 0; seal < count * 2; seal += 1) {
      const [cx, cy] = [w * x + h * (0.073 + 0.085 * (seal % count)), h * (seal < count ? 0.125 : 0.235)];
      circle(pen, '#b8281e', cx, cy, h * 0.031);
      circle(pen, '#f1ecdb', cx, cy, h * 0.025);
      for (const [dx, dy, a, b] of [[-0.012, -0.016, 0.005, 0.032], [0.004, -0.018, 0.005, 0.02], [-0.016, 0, 0.032, 0.005], [0.002, 0.01, 0.014, 0.005]] as const) {
        fillBox(pen, '#b8281e', cx + h * dx, cy + h * dy, h * a, h * b);
      }
    }
  }
  fillBox(pen, '#4a3020', 0, h * 0.36, w, h * 0.64);
  fillBox(pen, '#e2d6bb', h * 0.02, h * 0.38, w - h * 0.04, h * 0.17);
  for (const y of [0.395, 0.475]) {
    for (let x = h * 0.04; x < w - h * 0.04; x += h * 0.019) {
      fillBox(pen, pick(rng, ['#f4ecd2', '#1f1815', '#a8783a', '#5f1f16', '#f4ecd2'], '#f4ecd2'), x, h * y, h * 0.011, h * 0.055);
    }
    fillBox(pen, '#7a5638', h * 0.02, h * (y + 0.056), w - h * 0.04, h * 0.012);
  }
  for (let row = 0; row < 6; row += 1) {
    for (let x = h * 0.02; x < w - h * 0.09; x += h * 0.1) {
      const y = h * (0.57 + 0.07 * row);
      fillBox(pen, ['#7f5836', '#8a603c', '#775030'][Math.floor(3 * rng())] ?? '#7f5836', x, y, h * 0.094, h * 0.064);
      fillBox(pen, '#eee5cc', x + h * 0.027, y + h * 0.012, h * 0.04, h * 0.02);
      circle(pen, '#d0b070', x + h * 0.047, y + h * 0.046, h * 0.006);
    }
  }
};
/** 洗衣店的架子：一疊一疊燙好的襯衫與床單，腰上一圈紙帶，夾著號碼牌。 */
export const linens: SignPainter = shelves(6, '#dcdcd2', '#aeb4b1', 0x11e5, (pen, x, base, room, rng) => {
  const [wide, layers, color] = [room * (0.7 + 0.2 * rng()), 3 + Math.floor(4 * rng()), pick(rng, ['#eceae2', '#c3d3de', '#e6dccb', '#a9bccb', '#d9c9c4'], '#eceae2')];
  for (let layer = 0; layer < layers; layer += 1) {
    const top = base - room * 0.13 * (layer + 1);
    pill(pen, color, x, top, wide, room * 0.125, room * 0.04);
    fillBox(pen, 'rgba(60,66,70,.3)', x, top + room * 0.11, wide, room * 0.018);
  }
  fillBox(pen, '#4f86a8', x + wide * 0.42, base - room * 0.13 * layers, wide * 0.12, room * 0.13 * layers);
  fillBox(pen, '#f0cf5a', x + wide * 0.08, base - room * 0.11, wide * 0.2, room * 0.085);
  return wide * 1.12;
});
