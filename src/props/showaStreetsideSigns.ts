// 5-3 街上的牌面：拱門的圓燈箱與半個太陽、鈴蘭燈下面的旗子、郵筒、菜攤的價牌、消防水桶；每一個都是畫在畫布上的函式（japanSigns.ts）。
import { circle, fade, shape, stroke } from './hinodeMartSigns';
import { fillBox, write, type Pen, type SignPainter } from './japanSigns';

const [CREAM, RED] = ['#f7ecd0', '#b92c20'] as const;

/** 圓的燈箱：後面一顆燈泡，中間亮、外圈暗；外面一道奶油色的圈，中間一個字。 */
const letter =
  (color: string, dark: string, word: string): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, dark, 0, 0, w, h);
    circle(pen, CREAM, w / 2, h / 2, w * 0.485);
    circle(pen, color, w / 2, h / 2, w * 0.43);
    const glow = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.5);
    glow.addColorStop(0, 'rgba(255,240,200,.3)');
    glow.addColorStop(0.55, 'rgba(255,240,200,.05)');
    glow.addColorStop(1, 'rgba(20,10,0,.34)');
    pen.fillStyle = glow;
    pen.fillRect(0, 0, w, h);
    write(pen, word, [w * 0.16, h * 0.17, w * 0.68, h * 0.7], { color: '#fffaf0', outline: dark, outlineWidth: 0.1 });
  };

/** 由左到右：ゆうひ銀座。 */
export const ARCH_LETTERS: readonly SignPainter[] = [
  letter('#c8372a', '#6e1712', 'ゆ'),
  letter('#dd8f22', '#7a4508', 'う'),
  letter('#2f7a4a', '#123c22', 'ひ'),
  letter('#1f5a9a', '#0c2c50', '銀'),
  letter('#a83a6a', '#561a34', '座'),
];

/** 拱門頂上的半個太陽（圓的上半邊）與一道光芒。 */
export const halfSun: SignPainter = (pen, w, h) => {
  const glow = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  glow.addColorStop(0, '#ffd07a');
  glow.addColorStop(0.5, '#f58a3c');
  glow.addColorStop(1, '#c93d22');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, w, h);
};
export const sunRay: SignPainter = (pen, w, h) => fade(pen, [[0, '#c98a34'], [0.5, '#f3c262'], [1, '#d9a044']], 0, 0, w, h);

/** 拱門柱子上直的琺瑯牌。 */
export const streetName: SignPainter = (pen, w, h) => {
  fillBox(pen, '#23508a', 0, 0, w, h);
  fillBox(pen, '#eadfc2', w * 0.07, w * 0.07, w * 0.86, h - w * 0.14);
  write(pen, 'ゆうひ銀座', [w * 0.16, h * 0.04, w * 0.68, h * 0.62], { color: RED, vertical: true });
  write(pen, '商店会', [w * 0.24, h * 0.69, w * 0.52, h * 0.27], { color: '#23508a', vertical: true, weight: 800 });
  // 釘子邊的鏽。
  for (const [x, y] of [[0.5, 0.02], [0.5, 0.98], [0.1, 0.5]] as const) {
    circle(pen, 'rgba(110,60,28,.6)', w * x, h * y, w * 0.05, w * 0.07);
  }
};

/** 鈴蘭燈下面的旗子：橘紅的布，上下各一道黃，頂上一個小太陽。 */
export const lampFlag: SignPainter = (pen, w, h) => {
  fade(pen, [[0, '#cf4a30'], [1, '#b93a26']], 0, 0, w, h);
  for (const [y, high] of [[0, 0.055], [0.945, 0.055]] as const) {
    fillBox(pen, '#f0c04e', 0, h * y, w, h * high);
  }
  pen.fillStyle = '#ffdf96';
  pen.beginPath();
  pen.arc(w / 2, h * 0.185, w * 0.2, Math.PI, 0);
  pen.fill();
  for (let ray = 0; ray < 5; ray += 1) {
    const angle = Math.PI * (1 + (ray + 0.5) / 5);
    stroke(pen, '#ffdf96', w * 0.035, [0.27, 0.36].map((out) => [w / 2 + Math.cos(angle) * w * out, h * 0.185 + Math.sin(angle) * w * out]));
  }
  write(pen, 'ゆうひ銀座', [w * 0.17, h * 0.215, w * 0.66, h * 0.7], { color: '#fff2d2', vertical: true });
};

// ── 地上的東西 ───────────────────────────────────────────────────────────

const rusty = (pen: Pen, x: number, y: number, radius: number): void => circle(pen, 'rgba(70,28,16,.35)', x, y, radius, radius * 1.6);

/** 郵筒正面的一圈：記號、投信口下面的字、收信時間的牌子；底色就是筒身的紅。 */
export const POST_RED = 0xb3281c;
export const postFront: SignPainter = (pen, w, h) => {
  fillBox(pen, '#b3281c', 0, 0, w, h);
  // 〒：兩橫一豎。
  const [x, y, size] = [w / 2, h * 0.13, w * 0.15];
  for (const [ax, ay, bx, by] of [[-1, -1, 1, -1], [-1, -0.25, 1, -0.25], [0, -0.25, 0, 1.1]] as const) {
    pen.lineCap = 'butt';
    [pen.strokeStyle, pen.lineWidth] = ['#efe2c4', size * 0.32];
    pen.beginPath();
    pen.moveTo(x + ax * size, y + ay * size);
    pen.lineTo(x + bx * size, y + by * size);
    pen.stroke();
  }
  write(pen, '郵便', [w * 0.24, h * 0.26, w * 0.52, h * 0.16], { color: '#efe2c4', weight: 800 });
  fillBox(pen, '#6e160f', w * 0.27, h * 0.49, w * 0.46, h * 0.4);
  fillBox(pen, '#ece3cb', w * 0.285, h * 0.5, w * 0.43, h * 0.38);
  write(pen, '取集時刻', [w * 0.32, h * 0.515, w * 0.36, h * 0.075], { color: RED, weight: 700 });
  for (const [row, time] of ['９時', '１３時', '１７時'].entries()) {
    write(pen, time, [w * 0.36, h * (0.605 + 0.085 * row), w * 0.28, h * 0.07], { color: '#2a2724', weight: 600 });
  }
  rusty(pen, w * 0.12, h * 0.96, w * 0.05);
  rusty(pen, w * 0.86, h * 0.9, w * 0.035);
};

/** 菜攤的價牌：厚紙板，毛筆寫的。 */
const price =
  (name: string, much: string): SignPainter =>
  (pen, w, h) => {
    fade(pen, [[0, '#f9f1dc'], [1, '#ebdfbf']], 0, 0, w, h);
    write(pen, name, [w * 0.07, h * 0.05, w * 0.86, h * 0.43], { color: '#1f1b17', font: 'mincho' });
    write(pen, much, [w * 0.07, h * 0.5, w * 0.86, h * 0.45], { color: RED });
  };
export const PRICES = [price('トマト', '一山 30円'), price('みかん', '一山 50円'), price('大根', '一本 20円'), price('キャベツ', '一個 25円'), price('じゃがいも', '一盛 30円')] as const;

/** 豆腐店的木箱上貼的紙：圓圈裡一個「ふく」是店的記號。 */
export const tofuBrand: SignPainter = (pen, w, h) => {
  fade(pen, [[0, '#ded0aa'], [1, '#cdbb90']], 0, 0, w, h);
  [pen.strokeStyle, pen.lineWidth] = [RED, h * 0.06];
  pen.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h * 0.86);
  pen.beginPath();
  pen.arc(h * 0.6, h * 0.5, h * 0.3, 0, Math.PI * 2);
  pen.stroke();
  write(pen, 'ふく', [h * 0.36, h * 0.3, h * 0.48, h * 0.4], { color: RED });
  write(pen, '豆腐', [h * 1.02, h * 0.17, w - h * 1.2, h * 0.66], { color: '#2c2018' });
};

/** 消防水桶的一圈與架子上的牌子。 */
export const bucketFront: SignPainter = (pen, w, h) => {
  fade(pen, [[0, '#b92c20'], [1, '#97211a']], 0, 0, w, h);
  write(pen, '防火', [w * 0.2, h * 0.24, w * 0.6, h * 0.5], { color: '#f3e8cc' });
  rusty(pen, w * 0.1, h * 0.95, w * 0.05);
};
export const fireWater: SignPainter = (pen, w, h) => {
  fillBox(pen, '#ece0c2', 0, 0, w, h);
  shape(pen, RED, [[0, 0], [w * 0.05, 0], [w * 0.05, h], [0, h]]);
  shape(pen, RED, [[w * 0.95, 0], [w, 0], [w, h], [w * 0.95, h]]);
  write(pen, '防火用水', [w * 0.1, h * 0.12, w * 0.8, h * 0.76], { color: RED });
};
