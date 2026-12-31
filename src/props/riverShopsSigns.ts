// 5-2 七間店（riverShops.ts）的店招、突出的招牌、立牌、海報：每一塊是畫在畫布上的函式（japanSigns.ts）。店名、圖案與價錢都是虛構的。
import { createRng } from '../core/rng';
import { circle, cup, fade, pill, shape, stroke, type Art } from './hinodeMartSigns';
import { fillBox, write, type Pen, type SignPainter } from './japanSigns';
import { tubes } from './neonSigns';

const [GOLD, CREAM, PURPLE, BROWN] = ['#f1d49a', '#fff6e2', '#3b2a4a', '#3a2416'];

// ── 筆 ───────────────────────────────────────────────────────────────────

/** 招牌的底：橫的木紋或刷痕、淡淡的雨痕、上亮下暗。 */
function ground(pen: Pen, w: number, h: number, color: string, seed: number, grain = 0.1): void {
  fillBox(pen, color, 0, 0, w, h);
  const rng = createRng(seed);
  for (let line = 0; line < 24; line += 1) {
    fillBox(pen, `rgba(${rng() < 0.5 ? '0,0,0' : '255,255,255'},${(grain * rng()).toFixed(3)})`, 0, h * rng(), w, h * (0.01 + 0.04 * rng()));
  }
  for (let streak = 0; streak < 10; streak += 1) {
    fade(pen, [[0, 'rgba(40,34,26,.22)'], [1, 'rgba(40,34,26,0)']], w * rng(), 0, w * (0.002 + 0.008 * rng()), h * (0.3 + 0.7 * rng()));
  }
  fade(pen, [[0, 'rgba(255,255,255,.08)'], [1, 'rgba(0,0,0,.16)']], 0, 0, w, h);
}

/** 沿著邊的一圈細線。 */
function frame(pen: Pen, w: number, h: number, color: string, inset: number): void {
  [pen.strokeStyle, pen.lineWidth] = [color, Math.max(1, inset * 0.35)];
  pen.strokeRect(inset, inset, w - 2 * inset, h - 2 * inset);
}

/** 五瓣的花；eye 是花心。 */
const flower =
  (petal: string, eye: string): Art =>
  (pen, x, y, r) => {
    for (let index = 0; index < 5; index += 1) {
      const turn = (index / 5) * Math.PI * 2 - Math.PI / 2;
      circle(pen, petal, x + Math.cos(turn) * r * 0.52, y + Math.sin(turn) * r * 0.52, r * 0.46);
    }
    circle(pen, eye, x, y, r * 0.24);
  };
/** 三色糰子。 */
const dango: Art = (pen, x, y, r) => {
  stroke(pen, '#8a5a2a', r * 0.11, [[x, y - r * 0.9], [x, y + r]]);
  for (const [color, at] of [['#e77f9c', -0.62], ['#fdf8ec', -0.02], ['#86ad52', 0.56]] as const) {
    circle(pen, color, x, y + at * r, r * 0.33);
  }
};
/** 往右上飛的燕子。 */
const swallow =
  (color: string): Art =>
  (pen, x, y, r) => {
    const at = (points: readonly (readonly [number, number])[]): void => {
      shape(pen, color, points.map(([px, py]) => [x + px * r, y + py * r] as const));
    };
    at([[-1, -0.62], [0.05, -0.3], [0.34, 0.06], [-0.06, 0.12]]);
    at([[0.42, 1], [0.1, 0.1], [0.36, -0.12], [0.62, 0.02]]);
    at([[-0.95, 0.42], [-0.1, 0.02], [0.5, -0.42], [0.98, -0.5], [0.62, -0.18], [0.1, 0.26], [-0.55, 0.44], [-0.98, 0.78], [-0.62, 0.4]]);
  };
/** 一條吐司：圓頂、兩道割痕。 */
const bread: Art = (pen, x, y, r) => {
  pill(pen, '#e9b469', x - r, y - r * 0.55, r * 2, r * 1.2, r * 0.5);
  pill(pen, '#c07f38', x - r * 0.92, y - r * 0.5, r * 1.84, r * 0.42, r * 0.2);
  for (const side of [-0.45, 0, 0.45]) {
    stroke(pen, '#f8dca4', r * 0.1, [[x + r * (side - 0.12), y - r * 0.38], [x + r * (side + 0.12), y + r * 0.02]]);
  }
};
/** 一把叉子與一把刀。 */
const cutlery =
  (color: string): Art =>
  (pen, x, y, r) => {
    for (const tine of [-0.62, -0.46, -0.3]) {
      stroke(pen, color, r * 0.09, [[x + r * tine, y - r * 0.9], [x + r * tine, y - r * 0.35]]);
    }
    stroke(pen, color, r * 0.13, [[x - r * 0.62, y - r * 0.34], [x - r * 0.3, y - r * 0.34]]);
    stroke(pen, color, r * 0.17, [[x - r * 0.46, y - r * 0.3], [x - r * 0.46, y + r * 0.9]]);
    shape(pen, color, [[x + r * 0.34, y - r * 0.95], [x + r * 0.62, y - r * 0.5], [x + r * 0.6, y + r * 0.1], [x + r * 0.34, y + r * 0.1]]);
    stroke(pen, color, r * 0.17, [[x + r * 0.43, y], [x + r * 0.43, y + r * 0.9]]);
  };
/** 一塊草莓蛋糕、一盤蛋包飯。 */
const slice: Art = (pen, x, y, r) => {
  shape(pen, '#fbeed6', [[x - r, y + r * 0.1], [x + r * 0.7, y - r * 0.42], [x + r, y - r * 0.1], [x + r, y + r * 0.62], [x - r, y + r * 0.62]]);
  fillBox(pen, '#e58a9a', x - r, y + r * 0.27, r * 2, r * 0.12);
  circle(pen, '#d8283a', x + r * 0.5, y - r * 0.52, r * 0.24);
};
const omelette: Art = (pen, x, y, r) => {
  circle(pen, '#f4f1e8', x, y + r * 0.2, r * 1.1, r * 0.55);
  circle(pen, '#f3b62e', x, y, r * 0.78, r * 0.42);
  stroke(pen, '#c8281c', r * 0.17, [[x - r * 0.45, y - r * 0.08], [x - r * 0.15, y + r * 0.06], [x + r * 0.15, y - r * 0.1], [x + r * 0.45, y + r * 0.04]]);
};

// ── 店招 ─────────────────────────────────────────────────────────────────

export const bakeryBoard: SignPainter = (pen, w, h) => {
  ground(pen, w, h, '#7a4a2a', 11, 0.16);
  bread(pen, w * 0.1, h * 0.52, h * 0.34);
  write(pen, 'ぱん工房', [w * 0.17, h * 0.24, w * 0.2, h * 0.56], { color: GOLD, weight: 700 });
  write(pen, 'こがね耳', [w * 0.39, h * 0.08, w * 0.32, h * 0.84], { color: CREAM, weight: 800 });
  write(pen, 'BAKERY', [w * 0.78, h * 0.3, w * 0.16, h * 0.4], { color: GOLD, weight: 600 });
};
export const floristBoard: SignPainter = (pen, w, h) => {
  ground(pen, w, h, '#efe9da', 12, 0.06);
  frame(pen, w, h, '#3f6a45', h * 0.09);
  flower('#e58aa2', '#f6d25a')(pen, w * 0.08, h * 0.5, h * 0.3);
  flower('#e8b23a', '#8a4a1e')(pen, w * 0.915, h * 0.5, h * 0.27);
  write(pen, '花屋', [w * 0.14, h * 0.2, w * 0.13, h * 0.62], { color: '#3f6a45', font: 'mincho', weight: 700 });
  write(pen, 'はなむら', [w * 0.29, h * 0.08, w * 0.34, h * 0.84], { color: '#2f5636', font: 'mincho', weight: 800 });
  write(pen, 'FLOWERS', [w * 0.69, h * 0.3, w * 0.17, h * 0.4], { color: '#3f6a45', weight: 600 });
};
export const cafeBoard: SignPainter = (pen, w, h) => {
  ground(pen, w, h, '#26292b', 13, 0.12);
  cup(pen, w * 0.185, h * 0.52, h * 0.36);
  write(pen, '珈琲 かわべ', [w * 0.24, h * 0.07, w * 0.37, h * 0.86], { color: GOLD, font: 'mincho', weight: 800 });
  write(pen, 'COFFEE & CAKE', [w * 0.685, h * 0.26, w * 0.26, h * 0.48], { color: GOLD, weight: 600 });
};
export const booksBoard: SignPainter = (pen, w, h) => {
  ground(pen, w, h, PURPLE, 14);
  pill(pen, '#ffe3ea', w * 0.05, h * 0.16, w * 0.12, h * 0.68, h * 0.12);
  write(pen, '古書', [w * 0.06, h * 0.2, w * 0.1, h * 0.6], { color: PURPLE, font: 'mincho' });
  write(pen, 'さくら堂', [w * 0.2, h * 0.05, w * 0.38, h * 0.9], { color: '#ffe3ea', font: 'mincho', weight: 800 });
  flower('#f2a9bf', '#fff1f4')(pen, w * 0.62, h * 0.36, h * 0.24);
  flower('#f2a9bf', '#fff1f4')(pen, w * 0.655, h * 0.68, h * 0.16);
  write(pen, 'BOOKS', [w * 0.71, h * 0.28, w * 0.21, h * 0.44], { color: '#ffe3ea', weight: 600 });
};
export const sweetsBoard: SignPainter = (pen, w, h) => {
  ground(pen, w, h, '#d3b585', 15, 0.3);
  frame(pen, w, h, BROWN, h * 0.07);
  dango(pen, w * 0.075, h * 0.5, h * 0.36);
  dango(pen, w * 0.925, h * 0.5, h * 0.36);
  write(pen, '甘味処', [w * 0.14, h * 0.24, w * 0.2, h * 0.54], { color: '#8a2a34', font: 'mincho' });
  write(pen, 'みたらし', [w * 0.37, h * 0.08, w * 0.48, h * 0.84], { color: BROWN, font: 'mincho', outline: BROWN, outlineWidth: 0.03 });
};
export const goodsBoard: SignPainter = (pen, w, h) => {
  ground(pen, w, h, '#2f6a7a', 16);
  swallow('#ffffff')(pen, w * 0.1, h * 0.5, h * 0.4);
  write(pen, '雑貨', [w * 0.18, h * 0.22, w * 0.13, h * 0.58], { color: '#f7dc93', weight: 700 });
  write(pen, 'つばめ', [w * 0.33, h * 0.06, w * 0.27, h * 0.88], { weight: 800 });
  write(pen, 'TSUBAME GOODS', [w * 0.67, h * 0.3, w * 0.26, h * 0.4], { weight: 600 });
};
export const westernBoard: SignPainter = (pen, w, h) => {
  ground(pen, w, h, '#a2392a', 17);
  frame(pen, w, h, GOLD, h * 0.08);
  cutlery(GOLD)(pen, w * 0.08, h * 0.5, h * 0.32);
  write(pen, '洋食', [w * 0.13, h * 0.18, w * 0.17, h * 0.64], { color: GOLD, font: 'mincho' });
  write(pen, 'みなも軒', [w * 0.32, h * 0.06, w * 0.39, h * 0.88], { color: CREAM, font: 'mincho' });
  write(pen, 'KITCHEN', [w * 0.75, h * 0.3, w * 0.19, h * 0.4], { color: GOLD, weight: 600 });
};

// ── 與牆垂直的招牌 ───────────────────────────────────────────────────────

/** 直的燈箱：上面一個圖案，字由上往下。 */
const upright =
  (text: string, bg: string, ink: string, art: Art, font: 'gothic' | 'mincho' = 'mincho'): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, bg, 0, 0, w, h);
    frame(pen, w, h, ink, w * 0.06);
    art(pen, w / 2, w * 0.52, w * 0.3);
    write(pen, text, [w * 0.14, w * 0.94, w * 0.72, h - w * 1.1], { color: ink, vertical: true, font });
    tubes(pen, w, h);
  };
export const booksBlade = upright('古書さくら堂', '#f3ecdf', PURPLE, flower('#e58aa2', '#fff4f0'));
export const sweetsBlade = upright('甘味処', '#e6d2a6', BROWN, dango);
export const goodsBlade = upright('雑貨', '#2f6a7a', '#ffffff', swallow('#ffffff'), 'gothic');
export const westernBlade = upright('洋食', '#a2392a', CREAM, cutlery(CREAM));
export const breadBlade = upright('パン', '#7a4a2a', CREAM, bread, 'gothic');

/** 圓的招牌：外圈一道線，圖案在上、字在下。 */
const round =
  (text: string, bg: string, ink: string, art: Art): SignPainter =>
  (pen, w, h) => {
    circle(pen, bg, w / 2, h / 2, w * 0.71);
    [pen.strokeStyle, pen.lineWidth] = [ink, w * 0.025];
    pen.beginPath();
    pen.arc(w / 2, h / 2, w * 0.44, 0, Math.PI * 2);
    pen.stroke();
    art(pen, w * 0.5, h * 0.36, w * 0.17);
    write(pen, text, [w * 0.18, h * 0.55, w * 0.64, h * 0.27], { color: ink, font: 'mincho', weight: 800 });
  };
export const cafeDisc = round('珈琲', '#26292b', GOLD, cup);
export const flowerDisc = round('花', '#3f6a45', CREAM, flower('#f3b9c6', '#f6d25a'));

// ── 立牌、海報、小牌子 ───────────────────────────────────────────────────

/** 手寫的黑板：標題、一個小圖、兩行菜名與價錢。 */
const chalk =
  (title: string, art: Art, rows: readonly string[], accent = '#ffd98a'): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, '#29322e', 0, 0, w, h);
    const rng = createRng(title.length * 31 + rows.length);
    for (let smear = 0; smear < 14; smear += 1) {
      circle(pen, 'rgba(255,255,255,.025)', w * rng(), h * rng(), w * (0.1 + 0.25 * rng()), h * 0.06);
    }
    write(pen, title, [w * 0.07, h * 0.04, w * 0.86, h * 0.17], { color: accent, weight: 700 });
    stroke(pen, 'rgba(255,255,255,.7)', w * 0.012, [[w * 0.1, h * 0.235], [w * 0.5, h * 0.225], [w * 0.9, h * 0.24]]);
    art(pen, w * 0.5, h * 0.42, w * 0.22);
    rows.forEach((row, index) => {
      write(pen, row, [w * 0.07, h * (0.63 + 0.17 * index), w * 0.86, h * 0.15], { color: '#f4f2ea', weight: 600 });
    });
  };
export const cafeMenu = chalk('本日のケーキ', slice, ['桜シフォン 480円', '深煎り珈琲 420円']);
export const sweetsMenu = chalk('みたらし団子', dango, ['一本 120円', '桜餅 180円'], '#ffb7c6');
export const westernMenu = chalk('本日のランチ', omelette, ['オムライス 850円', 'ハンバーグ 980円']);
export const breadMenu = chalk('焼きたて', bread, ['桜あんぱん 160円', '食パン 380円']);

/** 街上每一家都貼的那一張：櫻花祭的海報。 */
export const festival: SignPainter = (pen, w, h) => {
  fade(pen, [[0, '#8fc3e6'], [0.55, '#f9dbe3'], [1, '#f3a9bd']], 0, 0, w, h);
  const rng = createRng(77);
  for (let index = 0; index < 34; index += 1) {
    circle(pen, index % 3 === 0 ? '#fff2f5' : '#f7bccb', w * rng(), h * (0.02 + 0.34 * rng()), w * (0.05 + 0.07 * rng()));
  }
  write(pen, '桜まつり', [w * 0.08, h * 0.42, w * 0.84, h * 0.26], { color: '#c2304e', outline: '#ffffff', outlineWidth: 0.2 });
  write(pen, '川べりのちょうちん', [w * 0.08, h * 0.7, w * 0.84, h * 0.1], { color: '#5a2a3a', weight: 700 });
  write(pen, '4月10日まで', [w * 0.14, h * 0.82, w * 0.72, h * 0.12], { color: '#5a2a3a' });
};

/** 白底或色底的一行字。 */
export const tag =
  (text: string, bg: string, ink: string, font: 'gothic' | 'mincho' = 'gothic'): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, bg, 0, 0, w, h);
    write(pen, text, [w * 0.06, h * 0.1, w * 0.88, h * 0.8], { color: ink, font });
  };
/** 刻著字的橫匾：兩頭一道細線。 */
export const banner =
  (text: string, bg: string, ink: string): SignPainter =>
  (pen, w, h) => {
    ground(pen, w, h, bg, text.length, 0.14);
    frame(pen, w, h, ink, h * 0.08);
    write(pen, text, [w * 0.07, h * 0.16, w * 0.86, h * 0.68], { color: ink, font: 'mincho' });
  };
/** 一盤烤好的糰子：一串四顆，刷著亮亮的醬。 */
export const tray: SignPainter = (pen, w, h) => {
  fillBox(pen, '#d9d3c2', 0, 0, w, h);
  const [count, radius] = [14, h * 0.115];
  for (let index = 0; index < count; index += 1) {
    const x = (w * (index + 0.5)) / count;
    stroke(pen, '#c79a5c', h * 0.03, [[x, h * 0.04], [x, h * 0.98]]);
    for (let ball = 0; ball < 4; ball += 1) {
      const y = h * (0.15 + 0.2 * ball);
      circle(pen, index % 5 === 4 ? '#f0e6cc' : '#8a4514', x, y, radius * 1.15, radius);
      circle(pen, index % 5 === 4 ? '#6f8f4a' : '#c87a2c', x - radius * 0.15, y - radius * 0.2, radius * 0.72, radius * 0.5);
      circle(pen, 'rgba(255,240,205,.85)', x - radius * 0.35, y - radius * 0.45, radius * 0.2);
    }
  }
};
export const OPEN_NOW = tag('営業中', '#f3ead6', '#7a2a1e', 'mincho');
/** 直寫的一條。 */
export const strip =
  (text: string, bg: string, ink: string): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, bg, 0, 0, w, h);
    write(pen, text, [w * 0.1, h * 0.04, w * 0.8, h * 0.92], { color: ink, font: 'mincho', vertical: true });
  };
/** 側牆上刷的大字：上面一行大的、下面一行小的，風吹日曬褪了色。 */
export const wallAd =
  (main: string, sub: string, bg: string, ink: string, accent: string): SignPainter =>
  (pen, w, h) => {
    ground(pen, w, h, bg, 21, 0.06);
    frame(pen, w, h, ink, h * 0.06);
    write(pen, main, [w * 0.05, h * 0.1, w * 0.9, h * 0.54], { color: ink, font: 'mincho' });
    write(pen, sub, [w * 0.2, h * 0.68, w * 0.6, h * 0.22], { color: accent, font: 'mincho' });
  };
