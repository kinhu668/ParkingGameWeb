// 「ひのでマート」店裡印的與現做的：雜誌封面、香菸、炸物、蒸包子、咖啡機、冰箱上的燈箱與櫃檯上的品項表。刊名、品名都是普通的詞。
import { createRng, type Rng } from '../core/rng';
import { pick } from './interiorKit';
import { bun, circle, fade, INDIGO, pill, shape, stroke, VERMILION, type Art } from './hinodeMartSigns';
import { fillBox, write, type Pen, type SignPainter } from './japanSigns';

// ── 雜誌 ─────────────────────────────────────────────────────────────────

/** 一本雜誌的封面（刊名以外的）。 */
type Cover = (pen: Pen, x: number, y: number, w: number, h: number, rng: Rng) => void;

/** 人像：長髮或短髮、瀏海、衣領；臉有一點明暗，眼睛與嘴只是兩三筆。 */
const portrait: Cover = (pen, x, y, w, h, rng) => {
  const [top, bottom, clothes] = pick(
    rng,
    [
      ['#f7d9d0', '#e88f86', '#f4f0e6'], ['#dfe9ee', '#7fa9c4', '#c8302a'], ['#f4e4b0', '#e0a63a', '#26406e'], ['#e8dff0', '#a487b8', '#2b2b2b'],
      ['#e6ecd8', '#8fae78', '#f6e9c8'],
    ] as const,
    ['#f7d9d0', '#e88f86', '#f4f0e6'] as const,
  );
  fade(pen, [[0, top], [1, bottom]], x, y, w, h);
  const [middle, eyes] = [x + w * (0.44 + 0.14 * rng()), y + h * 0.55];
  const hair = pick(rng, ['#2a1d16', '#4a3020', '#17120f', '#6a4426'], '#2a1d16');
  const long = rng() < 0.6;
  circle(pen, hair, middle, eyes + h * (long ? 0.05 : -0.03), w * 0.28, h * (long ? 0.27 : 0.17));
  circle(pen, clothes, middle, y + h * 1.05, w * 0.46, h * 0.24);
  shape(pen, '#e3b48e', [[middle - w * 0.08, eyes + h * 0.08], [middle + w * 0.08, eyes + h * 0.08], [middle + w * 0.1, eyes + h * 0.31], [middle - w * 0.1, eyes + h * 0.31]]);
  circle(pen, '#f0c8a6', middle, eyes + h * 0.015, w * 0.195, h * 0.155);
  circle(pen, 'rgba(190,110,80,.22)', middle + w * 0.09, eyes + h * 0.05, w * 0.1, h * 0.09);
  // 瀏海往一邊撥。
  shape(
    pen, hair,
    [
      [middle - w * 0.24, eyes + h * 0.01], [middle - w * 0.2, eyes - h * 0.16], [middle + w * 0.12, eyes - h * 0.18], [middle + w * 0.24, eyes],
      [middle + w * 0.1, eyes - h * 0.075],
    ],
  );
  for (const side of [-1, 1]) {
    fillBox(pen, '#2b1c16', middle + side * w * 0.085 - w * 0.03, eyes + h * 0.005, w * 0.06, h * 0.022);
  }
  fillBox(pen, '#c2524a', middle - w * 0.04, eyes + h * 0.095, w * 0.08, h * 0.02);
};
/** 山：天、山、雪、林線。 */
const mountain: Cover = (pen, x, y, w, h, rng) => {
  const dusk = rng() < 0.4;
  fade(pen, dusk ? [[0, '#3a4a86'], [0.4, '#e08a5a'], [0.6, '#f6cf8a'], [1, '#4a4a5a']] : [[0, '#2f78bf'], [0.6, '#cfe6f0'], [1, '#e8f0ea']], x, y, w, h);
  shape(pen, dusk ? '#4a4460' : '#6f8aa6', [[x, y + h * 0.78], [x + w * 0.52, y + h * 0.36], [x + w, y + h * 0.74], [x + w, y + h], [x, y + h]]);
  shape(pen, '#f6f6f2', [[x + w * 0.37, y + h * 0.48], [x + w * 0.52, y + h * 0.36], [x + w * 0.67, y + h * 0.47], [x + w * 0.56, y + h * 0.46], [x + w * 0.49, y + h * 0.5]]);
  shape(pen, dusk ? '#23283a' : '#2f6a3c', [[x, y + h * 0.8], [x + w * 0.4, y + h * 0.7], [x + w, y + h * 0.82], [x + w, y + h], [x, y + h]]);
};
/** 海上的小船與跳起來的魚。 */
const sea: Cover = (pen, x, y, w, h) => {
  fade(pen, [[0, '#7ec3e6'], [0.45, '#dff0f0'], [0.46, '#1f7aa8'], [1, '#0f3f66']], x, y, w, h);
  circle(pen, '#c9d6da', x + w * 0.52, y + h * 0.66, w * 0.27, h * 0.085);
  shape(pen, '#8fa6b0', [[x + w * 0.74, y + h * 0.66], [x + w * 0.94, y + h * 0.57], [x + w * 0.92, y + h * 0.76]]);
  circle(pen, '#16232c', x + w * 0.35, y + h * 0.645, w * 0.03);
  shape(pen, '#f4f0e4', [[x + w * 0.1, y + h * 0.46], [x + w * 0.44, y + h * 0.46], [x + w * 0.38, y + h * 0.51], [x + w * 0.16, y + h * 0.51]]);
};
/** 木桌上的一盤菜。 */
const dish: Cover = (pen, x, y, w, h, rng) => {
  fade(pen, [[0, '#c79a63'], [1, '#8f5f34']], x, y, w, h);
  circle(pen, '#f8f6ee', x + w * 0.5, y + h * 0.62, w * 0.42, h * 0.27);
  circle(pen, '#e6e1d2', x + w * 0.5, y + h * 0.62, w * 0.31, h * 0.2);
  for (const color of ['#c8402a', '#5f9a34', '#e8b83c', '#8a4a20', '#e07a3a', '#5f9a34']) {
    circle(pen, color, x + w * (0.34 + 0.32 * rng()), y + h * (0.53 + 0.18 * rng()), w * 0.09, h * 0.055);
  }
};
/** 電車的正面。 */
const train: Cover = (pen, x, y, w, h, rng) => {
  fade(pen, [[0, '#a8d0e8'], [0.7, '#eef2e4'], [0.71, '#7a7f6a'], [1, '#55584c']], x, y, w, h);
  const paint = pick(rng, ['#c8302a', '#e8862a', '#2f6a4a'], '#c8302a');
  pill(pen, paint, x + w * 0.2, y + h * 0.34, w * 0.6, h * 0.54, w * 0.08);
  fillBox(pen, '#f4eeda', x + w * 0.2, y + h * 0.44, w * 0.6, h * 0.2);
  for (const at of [0.25, 0.43, 0.61]) {
    fillBox(pen, '#1f3040', x + w * at, y + h * 0.46, w * 0.14, h * 0.15);
  }
  for (const at of [0.3, 0.7]) {
    circle(pen, '#fff3b0', x + w * at, y + h * 0.73, w * 0.05);
  }
};
const cat: Cover = (pen, x, y, w, h, rng) => {
  const [fur, dark] = pick(rng, [['#d8944a', '#a8602a'], ['#8f8a84', '#5f5a55'], ['#f4efe4', '#c9b59a']] as const, ['#d8944a', '#a8602a'] as const);
  fade(pen, [[0, '#f8e3b4'], [1, '#e9a98f']], x, y, w, h);
  const [mx, my] = [x + w * 0.5, y + h * 0.66];
  for (const side of [-1, 1]) {
    shape(pen, dark, [[mx + side * w * 0.33, my - h * 0.06], [mx + side * w * 0.29, my - h * 0.31], [mx + side * w * 0.08, my - h * 0.2]]);
  }
  circle(pen, fur, mx, my, w * 0.35, h * 0.23);
  for (const side of [-1, 1]) {
    circle(pen, '#e6d24a', mx + side * w * 0.14, my - h * 0.03, w * 0.065, h * 0.04);
    circle(pen, '#17140f', mx + side * w * 0.14, my - h * 0.03, w * 0.022, h * 0.036);
    stroke(pen, 'rgba(255,255,255,.8)', w * 0.012, [[mx + side * w * 0.08, my + h * 0.07], [mx + side * w * 0.42, my + h * 0.04]]);
  }
  shape(pen, '#d8707a', [[mx - w * 0.04, my + h * 0.035], [mx + w * 0.04, my + h * 0.035], [mx, my + h * 0.065]]);
};
/** 山路上的一台跑車，從斜前方看。 */
const sports: Cover = (pen, x, y, w, h, rng) => {
  fade(pen, [[0, '#22304a'], [0.55, '#8aa0b4'], [0.56, '#5a5c5e'], [1, '#2f3133']], x, y, w, h);
  const paint = pick(rng, ['#d8a81c', '#c8281e', '#e8e9ea', '#2458a8'], '#c8281e');
  const at = (dx: number, dy: number): [number, number] => [x + w * dx, y + h * dy];
  shape(pen, '#1b2630', [at(0.26, 0.62), at(0.36, 0.49), at(0.7, 0.49), at(0.8, 0.62)]);
  shape(pen, paint, [at(0.06, 0.68), at(0.24, 0.6), at(0.82, 0.6), at(0.95, 0.67), at(0.95, 0.8), at(0.06, 0.82)]);
  fillBox(pen, '#14181a', x + w * 0.16, y + h * 0.73, w * 0.5, h * 0.05);
  for (const dx of [0.13, 0.7]) {
    circle(pen, '#f8f6da', ...at(dx, 0.675), w * 0.055, h * 0.018);
  }
  for (const dx of [0.2, 0.84]) {
    circle(pen, '#101214', ...at(dx, 0.82), w * 0.08, h * 0.055);
  }
};
const flowers: Cover = (pen, x, y, w, h, rng) => {
  fade(pen, [[0, '#dceab4'], [1, '#3f7a34']], x, y, w, h);
  for (let index = 0; index < 11; index += 1) {
    const [px, py] = [x + w * (0.1 + 0.8 * rng()), y + h * (0.4 + 0.54 * rng())];
    circle(pen, pick(rng, ['#e8507a', '#f4a0b8', '#fff4f0', '#f0c22c'], '#e8507a'), px, py, w * 0.1, h * 0.07);
    circle(pen, '#f2d24a', px, py, w * 0.03);
  }
};
/** 週刊漫畫：爆炸形的底、斜的大色塊。 */
const comic: Cover = (pen, x, y, w, h, rng) => {
  fillBox(pen, '#ffd400', x, y, w, h);
  for (let ray = 0; ray < 9; ray += 1) {
    const at = (turn: number): [number, number] => [x + w * 0.5 + Math.cos(turn) * h, y + h * 0.6 + Math.sin(turn) * h];
    shape(pen, '#f07a1c', [[x + w * 0.5, y + h * 0.6], at((ray / 4.5) * Math.PI), at(((ray + 0.45) / 4.5) * Math.PI)]);
  }
  shape(pen, '#26406e', [[x + w * 0.22, y + h], [x + w * 0.34, y + h * 0.68], [x + w * 0.68, y + h * 0.68], [x + w * 0.82, y + h]]);
  circle(pen, '#f0c8a6', x + w * 0.5, y + h * 0.55, w * 0.18, h * 0.13);
  // 刺刺的頭髮。
  shape(
    pen, pick(rng, ['#17120f', '#b8281e'], '#17120f'),
    [
      [0.28, 0.56], [0.2, 0.42], [0.34, 0.44], [0.38, 0.32], [0.5, 0.41], [0.63, 0.31], [0.66, 0.43], [0.81, 0.4], [0.72, 0.56], [0.62, 0.49], [0.4, 0.49],
    ].map(([dx = 0, dy = 0]) => [x + w * dx, y + h * dy] as const),
  );
};
/** 週刊誌：白底，紅黑兩色的直標題。 */
const weekly: Cover = (pen, x, y, w, h) => {
  fillBox(pen, '#fbfaf4', x, y, w, h);
  for (const [dx, words, color, wide] of [[0.68, '大特集', '#c8201a', 0.28], [0.4, '保存版', '#1b1b1b', 0.24], [0.17, '町の名人', '#1b1b1b', 0.18]] as const) {
    write(pen, words, [x + w * dx, y + h * 0.3, w * wide, h * 0.64], { color, vertical: true });
  }
};
const stars: Cover = (pen, x, y, w, h, rng) => {
  fade(pen, [[0, '#2a1c5a'], [1, '#8a4a9a']], x, y, w, h);
  circle(pen, '#f6e08a', x + w * 0.52, y + h * 0.62, w * 0.27);
  circle(pen, '#4a2c78', x + w * 0.64, y + h * 0.58, w * 0.24);
  for (let index = 0; index < 14; index += 1) {
    circle(pen, '#fff6d0', x + w * rng(), y + h * (0.3 + 0.68 * rng()), w * 0.018);
  }
};

const TITLES: readonly (readonly [title: string, ink: string, cover: Cover])[] = [
  ['旅', '#ffffff', mountain], ['まんが', '#c8201a', comic], ['釣り', '#ffe23c', sea], ['暮らし', '#c8302a', portrait], ['鉄道', '#1f2d68', train], ['猫', '#7a3a1c', cat],
  ['料理', '#ffffff', dish], ['車', '#ffe23c', sports], ['週刊 町', '#1b1b1b', weekly], ['髪型', '#ffffff', portrait], ['園芸', '#1f4a1c', flowers], ['占い', '#ffe9a0', stars],
  ['山歩き', '#ffffff', mountain], ['手芸', '#a82a5a', portrait],
];

/** 一格貨架放得下幾本；一本的寬與高（英尺）。 */
export const MAGAZINE = { count: 14, wide: 0.66, high: 0.92 } as const;
/** 全部的封面排成一條：每一本再從這裡各取一格，擺的時候前後左右都差一點點。 */
export const magazines: SignPainter = (pen, w, h) => {
  const rng = createRng(1);
  const wide = w / MAGAZINE.count;
  TITLES.forEach(([title, ink, cover], index) => {
    const x = index * wide;
    pen.save();
    pen.beginPath();
    pen.rect(x, 0, wide, h);
    pen.clip();
    cover(pen, x, 0, wide, h, rng);
    write(
      pen, title, [x + wide * 0.05, h * 0.02, wide * 0.9, h * 0.24],
      { color: ink, outline: ink === '#ffffff' || ink.startsWith('#ffe') ? 'rgba(20,20,30,.55)' : 'rgba(255,255,255,.85)', outlineWidth: 0.12 },
    );
    // 兩旁幾行小標，右下角的條碼。
    for (let line = 0; line < 4; line += 1) {
      fillBox(pen, line % 2 === 0 ? 'rgba(255,255,255,.92)' : '#ffe23c', x + wide * 0.05, h * (0.32 + 0.075 * line), wide * (0.12 + 0.16 * rng()), h * 0.035);
      fillBox(pen, 'rgba(255,255,255,.85)', x + wide * 0.08, h * (0.82 + 0.05 * line), wide * (0.3 + 0.4 * rng()), h * 0.028);
    }
    fillBox(pen, '#fff', x + wide * 0.76, h * 0.88, wide * 0.2, h * 0.09);
    fillBox(pen, 'rgba(0,0,0,.6)', x + wide * 0.79, h * 0.895, wide * 0.14, h * 0.055);
    // 亮面紙的反光。
    fade(pen, [[0, 'rgba(255,255,255,.2)'], [0.3, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.14)']], x, 0, wide, h);
    pen.restore();
  });
};

// ── 櫃檯裡外 ─────────────────────────────────────────────────────────────

/** 櫃檯後面的香菸：一格一格的小盒子，底下貼號碼。 */
export const cigarettes: SignPainter = (pen, w, h) => {
  const rng = createRng(61);
  fillBox(pen, '#3a3632', 0, 0, w, h);
  const [columns, rows] = [30, 6];
  const [wide, high] = [w / columns, h / rows];
  for (let index = 0; index < columns * rows; index += 1) {
    const [x, y] = [(index % columns) * wide, Math.floor(index / columns) * high];
    fillBox(
      pen, pick(rng, ['#f4f2ea', '#f4f2ea', '#c8302a', '#1f3f7a', '#d8b45a', '#2f7a4a', '#26282c', '#7ab0d0', '#e8e4d8'], '#f4f2ea'), x + wide * 0.08,
      y + high * 0.1, wide * 0.84, high * 0.68,
    );
    fillBox(pen, pick(rng, ['#c8302a', '#1f3f7a', '#d8b45a', '#26282c', '#fff'], '#fff'), x + wide * 0.08, y + high * 0.1, wide * 0.84, high * 0.2);
    circle(pen, 'rgba(255,255,255,.8)', x + wide * 0.5, y + high * 0.5, wide * 0.18);
    fillBox(pen, '#f6e27a', x + wide * 0.2, y + high * 0.82, wide * 0.6, high * 0.14);
  }
};

/** 炸物的保溫櫃：上層一顆一顆的炸雞、中層疊著的可樂餅、下層一根一根的春捲，暖黃的燈。 */
export const hotCase: SignPainter = (pen, w, h) => {
  const rng = createRng(62);
  fade(pen, [[0, '#fff0c4'], [0.5, '#f0c070'], [1, '#b8742e']], 0, 0, w, h);
  for (const [level, [step, rx, ry]] of ([[0.055, 0.034, 0.045], [0.075, 0.045, 0.075], [0.06, 0.026, 0.085]] as const).entries()) {
    const base = h * (0.33 * (level + 1) - 0.03);
    for (let x = w * 0.03; x < w * 0.93; x += w * step) {
      circle(pen, '#7c4615', x + w * rx, base - h * ry * 0.96, w * rx, h * ry);
      circle(pen, pick(rng, ['#c8782a', '#a85a1c', '#d8983a', '#b8662a'], '#c8782a'), x + w * rx * 0.94, base - h * ry * 1.06, w * rx * 0.9, h * ry * 0.92);
      circle(pen, 'rgba(255,226,160,.6)', x + w * rx * 0.75, base - h * ry * 1.35, w * rx * 0.45, h * ry * 0.35);
    }
    fillBox(pen, '#8d8f8c', 0, base, w, h * 0.022);
    for (let tag = 0; tag < 4; tag += 1) {
      fillBox(pen, '#ffe25a', w * (0.05 + 0.245 * tag), base + h * 0.022, w * 0.15, h * 0.07);
      fillBox(pen, '#c8302a', w * (0.075 + 0.245 * tag), base + h * 0.042, w * 0.1, h * 0.028);
    }
  }
  fade(pen, [[0, 'rgba(255,252,230,.6)'], [0.3, 'rgba(255,240,190,0)']], 0, 0, w, h);
};

/** 蒸籠櫃：三層包子。 */
export const steamer: SignPainter = (pen, w, h) => {
  fade(pen, [[0, '#f0d9a4'], [1, '#c09a58']], 0, 0, w, h);
  for (const level of [0, 1, 2]) {
    for (const [index, x] of [0.18, 0.5, 0.82].entries()) {
      circle(pen, 'rgba(110,70,20,.35)', w * x, h * (0.265 + 0.31 * level), w * 0.15, h * 0.02);
      bun(pen, w * x, h * (0.17 + 0.31 * level), w * 0.15);
      if ((index + level) % 3 === 0) {
        circle(pen, level === 1 ? 'rgba(216,120,40,.55)' : 'rgba(232,160,60,.4)', w * x, h * (0.18 + 0.31 * level), w * 0.13, w * 0.09);
      }
    }
    fillBox(pen, '#8d8f8c', 0, h * (0.29 + 0.31 * level), w, h * 0.02);
  }
};

/** 冰箱與架子上緣的燈箱：中間的詞，兩旁的小圖。 */
export const header =
  (paper: string, ink: string, words: string, art?: Art): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, paper, 0, 0, w, h);
    fillBox(pen, 'rgba(255,255,255,.16)', 0, 0, w, h * 0.12);
    fillBox(pen, VERMILION, 0, h * 0.88, w, h * 0.12);
    write(pen, words, [w * 0.2, h * 0.12, w * 0.6, h * 0.7], { color: ink });
    for (const x of [0.08, 0.92]) {
      art?.(pen, w * x, h * 0.46, h * 0.34);
    }
  };

/** 櫃檯上方的品項表：左邊一張圖、右邊三行品名與價錢。 */
export const menu =
  (paper: string, title: string, art: Art, lines: readonly (readonly [string, string])[]): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, '#fbf6ea', 0, 0, w, h);
    fillBox(pen, paper, 0, 0, w * 0.34, h);
    write(pen, title, [w * 0.03, h * 0.66, w * 0.28, h * 0.24]);
    art(pen, w * 0.17, h * 0.37, h * 0.25);
    lines.forEach(([name, price], index) => {
      const y = h * (0.1 + 0.29 * index);
      write(pen, name, [w * 0.38, y, w * 0.36, h * 0.22], { color: '#2b2b2b', weight: 700 });
      write(pen, price, [w * 0.76, y, w * 0.2, h * 0.22], { color: '#c8302a' });
    });
  };

/** 咖啡機的正面：黑色面板、螢幕、兩個出口。 */
export const coffeeMachine: SignPainter = (pen, w, h) => {
  fade(pen, [[0, '#2f3234'], [1, '#17191a']], 0, 0, w, h);
  fillBox(pen, '#5a3a28', w * 0.06, h * 0.04, w * 0.88, h * 0.2);
  write(pen, '淹れたて珈琲', [w * 0.1, h * 0.07, w * 0.8, h * 0.14], { color: '#ffe9c8' });
  for (const x of [0.08, 0.54]) {
    fillBox(pen, '#bfe0ea', w * x, h * 0.28, w * 0.38, h * 0.2);
    circle(pen, '#c8302a', w * (x + 0.1), h * 0.38, w * 0.05);
    circle(pen, '#2f5f9e', w * (x + 0.28), h * 0.38, w * 0.05);
    fillBox(pen, '#0d0e0f', w * x, h * 0.55, w * 0.38, h * 0.36);
    fillBox(pen, '#8d9290', w * (x + 0.12), h * 0.55, w * 0.14, h * 0.07);
    shape(pen, '#f4f0e4', [[w * (x + 0.12), h * 0.72], [w * (x + 0.26), h * 0.72], [w * (x + 0.24), h * 0.9], [w * (x + 0.14), h * 0.9]]);
  }
};

/** 牆頂的三色帶：靛藍、米白、朱紅，繞著店裡一圈。 */
export const wallBand: SignPainter = (pen, w, h) => {
  fillBox(pen, INDIGO, 0, 0, w, h * 0.66);
  fillBox(pen, '#fbf6ea', 0, h * 0.66, w, h * 0.12);
  fillBox(pen, VERMILION, 0, h * 0.78, w, h * 0.22);
};
