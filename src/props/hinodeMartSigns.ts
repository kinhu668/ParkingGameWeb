// 「ひのでマート」的招牌、貼紙與標示：每一個都是畫在畫布上的函式（japanSigns.ts）；海報在 hinodeMartPosters.ts。店名、店徽與文案都是虛構的。
import { createRng } from '../core/rng';
import { fillBox, write, type Pen, type SignPainter } from './japanSigns';

export const [INDIGO, VERMILION, CREAM] = ['#1f2d68', '#e2452c', '#fbf6ea'];
export const INK = '#2b2b2b';

// ── 筆 ───────────────────────────────────────────────────────────────────

/** 一串點圍成的一塊。 */
export function shape(pen: Pen, color: string, points: readonly (readonly [number, number])[]): void {
  pen.fillStyle = color;
  pen.beginPath();
  for (const [x, y] of points) {
    pen.lineTo(x, y);
  }
  pen.fill();
}

export function circle(pen: Pen, color: string, x: number, y: number, radius: number, tall = radius): void {
  pen.fillStyle = color;
  pen.beginPath();
  pen.ellipse(x, y, radius, tall, 0, 0, Math.PI * 2);
  pen.fill();
}

/** 一筆：圓頭的折線。 */
export function stroke(pen: Pen, color: string, width: number, points: readonly (readonly [number, number])[]): void {
  [pen.strokeStyle, pen.lineWidth, pen.lineCap, pen.lineJoin] = [color, width, 'round', 'round'];
  pen.beginPath();
  for (const [x, y] of points) {
    pen.lineTo(x, y);
  }
  pen.stroke();
}

/** 圓角的方塊。 */
export function pill(pen: Pen, color: string, x: number, y: number, width: number, height: number, radius: number): void {
  pen.fillStyle = color;
  pen.beginPath();
  pen.moveTo(x + radius, y);
  pen.arcTo(x + width, y, x + width, y + height, radius);
  pen.arcTo(x + width, y + height, x, y + height, radius);
  pen.arcTo(x, y + height, x, y, radius);
  pen.arcTo(x, y, x + width, y, radius);
  pen.fill();
}

/** 由上到下的漸層。 */
export function fade(pen: Pen, stops: readonly (readonly [at: number, color: string])[], x: number, y: number, width: number, height: number): void {
  const gradient = pen.createLinearGradient(0, y, 0, y + height);
  for (const [at, color] of stops) {
    gradient.addColorStop(at, color);
  }
  pen.fillStyle = gradient;
  pen.fillRect(x, y, width, height);
}

// ── 店招 ─────────────────────────────────────────────────────────────────

/** 店徽：從地平線升起來的半個太陽，七道光芒。(x, y) 是太陽底邊的中間。 */
export function sunrise(pen: Pen, x: number, y: number, radius: number): void {
  for (let ray = 0; ray < 7; ray += 1) {
    const middle = Math.PI * (1 + (ray + 0.5) / 7);
    const at = (turn: number, out: number): [number, number] => [x + Math.cos(middle + turn) * radius * out, y + Math.sin(middle + turn) * radius * out];
    shape(pen, '#ffb23e', [at(-0.13, 1.16), at(-0.104, 1.62), at(0.104, 1.62), at(0.13, 1.16)]);
  }
  pen.fillStyle = '#ff5a36';
  pen.beginPath();
  pen.arc(x, y, radius, Math.PI, 0);
  pen.fill();
}

/** 燈箱的底：靛藍，下緣一道米白、一道朱紅。 */
export const bandBlank: SignPainter = (pen, w, h) => {
  fillBox(pen, INDIGO, 0, 0, w, h);
  fillBox(pen, CREAM, 0, h * 0.74, w, h * 0.1);
  fillBox(pen, VERMILION, 0, h * 0.84, w, h * 0.16);
};
export const bandLogo: SignPainter = (pen, w, h) => {
  bandBlank(pen, w, h);
  sunrise(pen, w / 2, h * 0.66, h * 0.34);
};
export const bandName: SignPainter = (pen, w, h) => {
  bandBlank(pen, w, h);
  write(pen, 'ひのでマート', [w * 0.01, h * 0.08, w * 0.98, h * 0.6]);
};
export const bandLatin: SignPainter = (pen, w, h) => {
  bandBlank(pen, w, h);
  write(pen, 'HINODE MART', [w * 0.01, h * 0.24, w * 0.98, h * 0.32], { color: CREAM, weight: 700 });
};

// ── 小圖 ─────────────────────────────────────────────────────────────────

/** 畫在 (x, y) 四周 radius 以內的小圖。 */
export type Art = (pen: Pen, x: number, y: number, radius: number) => void;

const steam = (pen: Pen, x: number, y: number, r: number, color: string): void => {
  for (const side of [-0.32, 0, 0.32]) {
    stroke(pen, color, r * 0.09, [0, 1, 2, 3, 4].map((step) => [x + r * (side + 0.07 * (step % 2 === 0 ? -1 : 1)), y - r * 0.13 * step]));
  }
};
/** 一串關東煮：蒟蒻、蛋、竹輪。 */
export const skewer: Art = (pen, x, y, r) => {
  stroke(pen, '#d9b27a', r * 0.1, [[x, y - r], [x, y + r]]);
  shape(pen, '#8f8377', [[x, y - r * 0.9], [x + r * 0.5, y - r * 0.22], [x - r * 0.5, y - r * 0.22]]);
  circle(pen, '#f4dfb2', x, y + r * 0.13, r * 0.36, r * 0.33);
  pill(pen, '#e8b877', x - r * 0.42, y + r * 0.48, r * 0.84, r * 0.36, r * 0.12);
};
/** 冒著熱氣的肉包。 */
export const bun: Art = (pen, x, y, r) => {
  steam(pen, x, y - r * 0.5, r, 'rgba(255,255,255,.75)');
  pen.fillStyle = '#fff8e8';
  pen.beginPath();
  pen.moveTo(x - r * 0.86, y + r * 0.62);
  pen.bezierCurveTo(x - r * 0.95, y - r * 0.12, x - r * 0.3, y - r * 0.3, x, y - r * 0.38);
  pen.bezierCurveTo(x + r * 0.3, y - r * 0.3, x + r * 0.95, y - r * 0.12, x + r * 0.86, y + r * 0.62);
  pen.fill();
  for (const side of [-0.5, -0.2, 0.2, 0.5]) {
    stroke(pen, '#d9c29a', r * 0.05, [[x + r * side * 0.2, y - r * 0.28], [x + r * side * 0.7, y - r * 0.12], [x + r * side, y + r * 0.12]]);
  }
};
/** 一杯咖啡。 */
export const cup: Art = (pen, x, y, r) => {
  steam(pen, x - r * 0.08, y - r * 0.4, r, 'rgba(255,255,255,.7)');
  [pen.strokeStyle, pen.lineWidth] = ['#fff6e2', r * 0.13];
  pen.beginPath();
  pen.arc(x + r * 0.6, y + r * 0.16, r * 0.24, -1.4, 1.4);
  pen.stroke();
  shape(pen, '#fff6e2', [[x - r * 0.72, y - r * 0.2], [x + r * 0.6, y - r * 0.2], [x + r * 0.44, y + r * 0.62], [x - r * 0.56, y + r * 0.62]]);
  circle(pen, '#4a2a18', x - r * 0.06, y - r * 0.2, r * 0.6, r * 0.11);
  circle(pen, '#e8d8b8', x - r * 0.06, y + r * 0.74, r * 0.82, r * 0.1);
};
/** 飯糰。 */
export const riceBall: Art = (pen, x, y, r) => {
  [pen.strokeStyle, pen.lineWidth, pen.lineJoin] = ['#fffdf4', r * 0.5, 'round'];
  pen.beginPath();
  pen.moveTo(x, y - r * 0.52);
  pen.lineTo(x + r * 0.56, y + r * 0.42);
  pen.lineTo(x - r * 0.56, y + r * 0.42);
  pen.closePath();
  pen.stroke();
  shape(pen, '#fffdf4', [[x, y - r * 0.52], [x + r * 0.56, y + r * 0.42], [x - r * 0.56, y + r * 0.42]]);
  fillBox(pen, '#1d2a20', x - r * 0.3, y + r * 0.08, r * 0.6, r * 0.6);
};
/** 紙箱。 */
const parcel: Art = (pen, x, y, r) => {
  shape(pen, '#d9a766', [[x - r * 0.8, y - r * 0.3], [x, y - r * 0.05], [x, y + r * 0.85], [x - r * 0.8, y + r * 0.55]]);
  shape(pen, '#bd8747', [[x + r * 0.8, y - r * 0.3], [x, y - r * 0.05], [x, y + r * 0.85], [x + r * 0.8, y + r * 0.55]]);
  shape(pen, '#ecc48c', [[x - r * 0.8, y - r * 0.3], [x, y - r * 0.6], [x + r * 0.8, y - r * 0.3], [x, y - r * 0.05]]);
  shape(pen, '#fff3d8', [[x - r * 0.48, y - r * 0.42], [x - r * 0.3, y - r * 0.49], [x + r * 0.5, y - r * 0.2], [x + r * 0.32, y - r * 0.14]]);
};

// ── 玻璃上沿的一排商品牌 ─────────────────────────────────────────────────

/** 一塊橫的牌子：底色、細框；有小圖的話圖在左、字在右，兩行字的第一行比較小。字照原來的比例，不壓扁。 */
const label =
  (paper: string, ink: string, lines: readonly [string, string?], art?: Art): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, paper, 0, 0, w, h);
    fade(pen, [[0, 'rgba(255,255,255,.16)'], [0.5, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.14)']], 0, 0, w, h);
    [pen.strokeStyle, pen.lineWidth] = [ink, h * 0.028];
    pen.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h * 0.86);
    art?.(pen, h * 0.62, h * 0.52, h * 0.38);
    const [left, wide] = art === undefined ? [h * 0.16, w - h * 0.32] : [h * 1.12, w - h * 1.3];
    const line = (words: string, middle: number, most: number, weight: number): void => {
      const tall = Math.min(h * most, (wide / [...words].length) * 1.1);
      write(pen, words, [left, h * middle - tall / 2, wide, tall], { color: ink, weight });
    };
    const [first, second] = lines;
    if (second === undefined) {
      line(first, 0.5, 0.68, 900);
    } else {
      line(first, 0.27, 0.27, 700);
      line(second, 0.64, 0.54, 900);
    }
  };

/** 直的牌子。 */
const tall =
  (paper: string, ink: string, words: string): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, paper, 0, 0, w, h);
    [pen.strokeStyle, pen.lineWidth] = [ink, w * 0.035];
    pen.strokeRect(w * 0.07, w * 0.07, w * 0.86, h - w * 0.14);
    write(pen, words, [w * 0.14, w * 0.2, w * 0.72, h - w * 0.4], { color: ink, vertical: true });
  };

/** 上沿那一排：中心的 x、寬、畫法；高都是 1.6 ft。 */
export const LABELS: readonly (readonly [x: number, width: number, paint: SignPainter])[] = [
  [-24.9, 4.3, label('#c8372a', '#fff', ['おでん'], skewer)],
  [-18.35, 4.3, label('#dd8a22', '#fff', ['肉まん'], bun)],
  [-12.3, 4.2, label('#5a3a28', '#ffe9c8', ['淹れたて', '珈琲'], cup)],
  [-5.95, 4.8, label('#2f7a4a', '#fff', ['おにぎり'], riceBall)],
  [0.6, 4.4, label('#2f5f9e', '#fff', ['宅配便'], parcel)],
  [16.3, 3, label('#d23a5a', '#fff', ['ATM'])],
  [21.8, 1.9, label('#fdfbf4', '#c8372a', ['酒'])],
];
export const openAllYear = tall(INDIGO, '#ffd35a', '年中無休');
export const tobacco = tall('#fdfbf4', '#c8372a', 'たばこ');

// ── 貼紙與標示 ───────────────────────────────────────────────────────────

/** 門上的「自動ドア」：左右兩個箭頭。 */
export const automatic: SignPainter = (pen, w, h) => {
  fillBox(pen, '#fff', 0, 0, w, h);
  fillBox(pen, '#1f66b0', w * 0.03, h * 0.04, w * 0.94, h * 0.92);
  shape(pen, '#fff', [[w * 0.09, h * 0.3], [w * 0.24, h * 0.12], [w * 0.24, h * 0.48]]);
  shape(pen, '#fff', [[w * 0.91, h * 0.3], [w * 0.76, h * 0.12], [w * 0.76, h * 0.48]]);
  fillBox(pen, '#fff', w * 0.3, h * 0.24, w * 0.4, h * 0.12);
  write(pen, '自動ドア', [w * 0.07, h * 0.52, w * 0.86, h * 0.4]);
};
export const cameras: SignPainter = (pen, w, h) => {
  fillBox(pen, '#ffd400', 0, 0, w, h);
  pill(pen, INK, w * 0.08, h * 0.2, w * 0.24, h * 0.24, h * 0.05);
  shape(pen, INK, [[w * 0.32, h * 0.32], [w * 0.4, h * 0.2], [w * 0.4, h * 0.44]]);
  write(pen, '防犯', [w * 0.47, h * 0.1, w * 0.46, h * 0.38], { color: INK });
  write(pen, 'カメラ作動中', [w * 0.05, h * 0.54, w * 0.9, h * 0.38], { color: '#c8201a' });
};
export const allDay: SignPainter = (pen, w, h) => {
  fillBox(pen, INDIGO, 0, 0, w, h);
  write(pen, '24', [w * 0.06, h * 0.08, w * 0.46, h * 0.84], { color: '#ffd35a' });
  write(pen, '時間', [w * 0.54, h * 0.12, w * 0.4, h * 0.38]);
  write(pen, '営業', [w * 0.54, h * 0.52, w * 0.4, h * 0.38]);
};
/** 店裡有哪些服務：六格。 */
export const services: SignPainter = (pen, w, h) => {
  fillBox(pen, '#fbfaf5', 0, 0, w, h);
  const cells = [['ATM', '#d23a5a'], ['宅配便', '#2f5f9e'], ['コピー', '#5a6a72'], ['切手', '#c8372a'], ['酒', '#7a4a2a'], ['たばこ', '#2f7a4a']] as const;
  cells.forEach(([word, color], index) => {
    const [x, y] = [w * (0.06 + 0.46 * (index % 2)), h * (0.04 + 0.32 * Math.floor(index / 2))];
    fillBox(pen, color, x, y, w * 0.42, h * 0.28);
    write(pen, word, [x + w * 0.03, y + h * 0.07, w * 0.36, h * 0.15]);
  });
};
/** 車頭朝店停的牌子。 */
export const noseIn: SignPainter = (pen, w, h) => {
  fillBox(pen, '#fdfcf8', 0, 0, w, h);
  fillBox(pen, '#1f5fa8', 0, 0, w, h * 0.13);
  write(pen, '前向き駐車', [w * 0.05, h * 0.2, w * 0.9, h * 0.44], { color: '#1f5fa8' });
  write(pen, 'でお願いします', [w * 0.12, h * 0.67, w * 0.76, h * 0.25], { color: '#333', weight: 700 });
};
export const engineOff: SignPainter = (pen, w, h) => {
  fillBox(pen, '#fdfcf8', 0, 0, w, h);
  fillBox(pen, '#2f7a4a', 0, 0, w, h * 0.3);
  write(pen, '駐車中は', [w * 0.1, h * 0.05, w * 0.8, h * 0.21], { weight: 700 });
  write(pen, 'アイドリングストップ', [w * 0.05, h * 0.36, w * 0.9, h * 0.3], { color: '#2f7a4a' });
  write(pen, 'にご協力ください', [w * 0.12, h * 0.7, w * 0.76, h * 0.22], { color: '#333', weight: 700 });
};
/** 送貨口與後門的小牌子。 */
export const delivery: SignPainter = (pen, w, h) => {
  fillBox(pen, '#fdfcf8', 0, 0, w, h);
  fillBox(pen, '#c8372a', 0, 0, w, h * 0.12);
  write(pen, '搬入口', [w * 0.1, h * 0.18, w * 0.8, h * 0.44], { color: INK });
  write(pen, '駐車ご遠慮ください', [w * 0.06, h * 0.67, w * 0.88, h * 0.24], { color: '#c8372a', weight: 700 });
};

// ── 垃圾桶 ───────────────────────────────────────────────────────────────

const flame: Art = (pen, x, y, r) => {
  shape(
    pen, '#fff',
    [
      [x, y - r], [x + r * 0.42, y - r * 0.28], [x + r * 0.62, y - r * 0.44], [x + r * 0.7, y + r * 0.34], [x + r * 0.3, y + r * 0.9],
      [x - r * 0.34, y + r * 0.9], [x - r * 0.7, y + r * 0.3], [x - r * 0.36, y - r * 0.3],
    ],
  );
  shape(pen, '#c8372a', [[x, y - r * 0.1], [x + r * 0.32, y + r * 0.42], [x + r * 0.12, y + r * 0.78], [x - r * 0.16, y + r * 0.78], [x - r * 0.32, y + r * 0.4]]);
};
export const petBottle: Art = (pen, x, y, r) => {
  fillBox(pen, '#fff', x - r * 0.15, y - r, r * 0.3, r * 0.2);
  shape(
    pen, '#fff',
    [
      [x - r * 0.12, y - r * 0.74], [x + r * 0.12, y - r * 0.74], [x + r * 0.38, y - r * 0.36], [x + r * 0.38, y + r * 0.95], [x - r * 0.38, y + r * 0.95],
      [x - r * 0.38, y - r * 0.36],
    ],
  );
  fillBox(pen, '#2f7a4a', x - r * 0.38, y - r * 0.1, r * 0.76, r * 0.42);
};
const canAndBottle: Art = (pen, x, y, r) => {
  pill(pen, '#fff', x - r * 0.9, y - r * 0.3, r * 0.68, r * 1.22, r * 0.12);
  fillBox(pen, '#3b6ea8', x - r * 0.9, y + r * 0.1, r * 0.68, r * 0.36);
  shape(
    pen, '#fff',
    [
      [x + r * 0.26, y - r], [x + r * 0.54, y - r], [x + r * 0.54, y - r * 0.4], [x + r * 0.76, y - r * 0.1], [x + r * 0.76, y + r * 0.92],
      [x + r * 0.04, y + r * 0.92], [x + r * 0.04, y - r * 0.1], [x + r * 0.26, y - r * 0.4],
    ],
  );
};
const wrapper: Art = (pen, x, y, r) => {
  shape(
    pen, '#fff',
    [
      [x - r * 0.8, y - r * 0.5], [x - r * 0.45, y - r * 0.2], [x + r * 0.45, y - r * 0.2], [x + r * 0.8, y - r * 0.5], [x + r * 0.8, y + r * 0.9],
      [x + r * 0.45, y + r * 0.6], [x - r * 0.45, y + r * 0.6], [x - r * 0.8, y + r * 0.9],
    ],
  );
  fillBox(pen, '#4a4d52', x - r * 0.42, y + r * 0.02, r * 0.84, r * 0.32);
};

/** 桶子上的標示：顏色、圖、日文與英文。 */
const sorting =
  (color: string, word: string, english: string, art: Art): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, color, 0, 0, w, h);
    art(pen, w / 2, h * 0.3, h * 0.24);
    write(pen, word, [w * 0.05, h * 0.58, w * 0.9, h * 0.24]);
    write(pen, english, [w * 0.12, h * 0.82, w * 0.76, h * 0.13], { weight: 600 });
  };
export const BIN_LABELS: readonly SignPainter[] = [
  sorting('#3b6ea8', 'もえるゴミ', 'Burnable', flame),
  sorting('#2f7a4a', 'ペットボトル', 'PET bottles', petBottle),
  sorting('#8f979b', 'びん・カン', 'Glass, cans', canAndBottle),
  sorting('#4a4d52', 'プラスチック', 'Plastics', wrapper),
];

/** 門邊的折疊立牌：現煮咖啡。 */
export const coffeeBoard: SignPainter = (pen, w, h) => {
  fade(pen, [[0, '#3f2415'], [1, '#6b432a']], 0, 0, w, h);
  write(pen, '淹れたて', [w * 0.12, h * 0.05, w * 0.76, h * 0.11], { color: '#ffe9c8', weight: 700 });
  write(pen, '珈琲', [w * 0.12, h * 0.16, w * 0.76, h * 0.21], { color: '#fff' });
  cup(pen, w * 0.51, h * 0.6, w * 0.27);
  fillBox(pen, CREAM, 0, h * 0.75, w, h * 0.25);
  write(pen, '110', [w * 0.08, h * 0.76, w * 0.58, h * 0.23], { color: VERMILION });
  write(pen, '円', [w * 0.68, h * 0.84, w * 0.24, h * 0.13], { color: VERMILION });
};

// ── 鋪滿一面的 ───────────────────────────────────────────────────────────

/** 一格白磁磚：橫 4 塊、直 8 塊，直縫對齊；每塊深淺差一點，上緣反光、下緣壓暗。 */
export const TILE = { wide: 0.66, high: 0.33, columns: 4, rows: 8 } as const;
export const whiteTiles: SignPainter = (pen, w, h) => {
  const rng = createRng(51);
  fillBox(pen, '#8d8a82', 0, 0, w, h);
  const [wide, high] = [w / TILE.columns, h / TILE.rows];
  const gap = high * 0.055;
  for (let index = 0; index < TILE.columns * TILE.rows; index += 1) {
    const [x, y] = [(index % TILE.columns) * wide + gap, Math.floor(index / TILE.columns) * high + gap];
    const tone = 212 + 12 * rng();
    fillBox(pen, `rgb(${tone},${tone - 3},${tone - 12 + 6 * rng()})`, x, y, wide - 2 * gap, high - 2 * gap);
    fillBox(pen, 'rgba(255,255,255,.28)', x, y, wide - 2 * gap, Math.max(1, high * 0.07));
    fillBox(pen, 'rgba(70,62,50,.2)', x, y + high - 2 * gap - Math.max(1, high * 0.07), wide - 2 * gap, Math.max(1, high * 0.07));
  }
};

/** 貼在玻璃下半截的霧面膜：乳白色，後面的雜誌架只剩下模糊的影子——架腳、一條層板、幾塊封面的顏色。 */
export const frosted: SignPainter = (pen, w, h) => {
  const rng = createRng(77);
  fade(pen, [[0, '#eef0ea'], [0.35, '#dfe5e2'], [1, '#c9d2d1']], 0, 0, w, h);
  const spot = (x: number, y: number, wide: number, tall: number, color: string): void => {
    pen.save();
    pen.translate(x, y);
    pen.scale(wide, tall);
    const soft = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
    soft.addColorStop(0, `rgba(${color},.3)`);
    soft.addColorStop(1, `rgba(${color},0)`);
    pen.fillStyle = soft;
    pen.fillRect(-1, -1, 2, 2);
    pen.restore();
  };
  for (let index = 0; index < 14; index += 1) {
    const color = ['200,80,60', '70,110,160', '220,170,60', '90,130,90', '120,90,130'][Math.floor(rng() * 5)] ?? '90,100,110';
    spot(w * rng(), h * (0.02 + 0.2 * rng()), w * 0.07, h * 0.22, color);
  }
  for (const x of [0.17, 0.5, 0.83]) {
    spot(w * x, h * 0.62, w * 0.035, h * 0.7, '70,82,90');
  }
  spot(w * 0.5, h * 0.86, w * 0.75, h * 0.2, '84,92,96');
};

/** 貫穿整面玻璃的三色帶。 */
export const glassStripe: SignPainter = (pen, w, h) => {
  fillBox(pen, INDIGO, 0, 0, w, h * 0.62);
  fillBox(pen, CREAM, 0, h * 0.62, w, h * 0.14);
  fillBox(pen, VERMILION, 0, h * 0.76, w, h * 0.24);
};

/** 門前的地墊：深灰的絨面、靛藍的框，字朝著走進來的客人。 */
export const welcomeMat: SignPainter = (pen, w, h) => {
  const rng = createRng(19);
  fillBox(pen, '#3a3c40', 0, 0, w, h);
  for (let speck = 0; speck < 900; speck += 1) {
    fillBox(pen, rng() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.12)', w * rng(), h * rng(), w * 0.012, h * 0.012);
  }
  [pen.strokeStyle, pen.lineWidth] = ['#59658f', h * 0.03];
  pen.strokeRect(w * 0.045, h * 0.08, w * 0.91, h * 0.84);
  write(pen, 'いらっしゃいませ', [w * 0.12, h * 0.4, w * 0.76, h * 0.22], { color: '#aeb4c4', weight: 700 });
  // 走過的地方磨得比較淡，積了一點灰。
  fade(pen, [[0, 'rgba(178,168,148,.05)'], [1, 'rgba(178,168,148,.3)']], w * 0.2, 0, w * 0.6, h);
};

/** 簷廊底下的一道紅褐色地磚。 */
export const redPavers: SignPainter = (pen, w, h) => {
  const rng = createRng(33);
  fillBox(pen, '#6d625a', 0, 0, w, h);
  const [columns, rows] = [8, 4];
  for (let index = 0; index < columns * rows; index += 1) {
    const [column, row] = [index % columns, Math.floor(index / columns)];
    const tone = 0.86 + 0.24 * rng();
    const shift = (row % 2) * 0.5;
    for (const wrap of [0, -columns]) {
      fillBox(
        pen, `rgb(${134 * tone},${84 * tone},${66 * tone})`, ((column + shift + wrap + 0.03) * w) / columns, ((row + 0.05) * h) / rows, (0.94 * w) / columns,
        (0.9 * h) / rows,
      );
    }
  }
};
