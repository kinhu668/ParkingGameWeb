// 5-7 東湾パーキングエリア本館外面的牌面：屋簷上的四塊燈箱、販賣機、道路情報、電話、消防箱、洗手間、旗子。
// 只有「東湾」是這座休息站的名字，其他都是通稱；地名是編的。屋裡的在 restStopMenus.ts。
import { cup, circle, fade, pill, shape, stroke, type Art } from './hinodeMartSigns';
import { fillBox, write, type Pen, type SignPainter } from './japanSigns';
import { spread } from './neonSigns';

const [INK, WHITE, RED, BLUE, GREEN] = ['#17191c', '#ffffff', '#cf2a1c', '#1f57a8', '#0f6a3a'] as const;

/** 壓克力後面一支接一支的燈管：正對燈管的地方亮，接頭與四邊暗一點。 */
function backlit(pen: Pen, w: number, h: number, lamps: number): void {
  const across = pen.createLinearGradient(0, 0, w, 0);
  for (let lamp = 0; lamp < lamps; lamp += 1) {
    across.addColorStop(lamp / lamps, 'rgba(0,0,0,.24)');
    across.addColorStop((lamp + 0.25) / lamps, 'rgba(0,0,0,0)');
    across.addColorStop((lamp + 0.75) / lamps, 'rgba(0,0,0,0)');
  }
  across.addColorStop(1, 'rgba(0,0,0,.24)');
  pen.fillStyle = across;
  pen.fillRect(0, 0, w, h);
  fade(pen, [[0, 'rgba(0,0,0,.34)'], [0.2, 'rgba(0,0,0,0)'], [0.78, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.4)']], 0, 0, w, h);
}

// ── 屋簷上的燈箱 ─────────────────────────────────────────────────────────

/** 男、女、輪椅：公廁門口的圖。(x, top) 是頭頂的中間，tall 是身高。 */
function pictogram(pen: Pen, who: 'man' | 'woman' | 'wheelchair', x: number, top: number, tall: number, color: string): void {
  const at = (dx: number, dy: number): readonly [number, number] => [x + dx * tall, top + dy * tall];
  if (who === 'wheelchair') {
    circle(pen, color, ...at(-0.06, 0.09), tall * 0.085);
    stroke(pen, color, tall * 0.095, [at(-0.06, 0.26), at(-0.03, 0.56), at(0.2, 0.56), at(0.3, 0.9), at(0.4, 0.88)]);
    stroke(pen, color, tall * 0.07, [at(-0.04, 0.38), at(0.17, 0.38)]);
    [pen.strokeStyle, pen.lineWidth] = [color, tall * 0.075];
    pen.beginPath();
    pen.arc(...at(-0.03, 0.68), tall * 0.27, 0.35, Math.PI * 1.32);
    pen.stroke();
    return;
  }
  circle(pen, color, ...at(0, 0.09), tall * 0.09);
  if (who === 'man') {
    pill(pen, color, ...at(-0.165, 0.21), tall * 0.33, tall * 0.4, tall * 0.07);
    for (const side of [-0.135, 0.015]) {
      pill(pen, color, ...at(side, 0.5), tall * 0.12, tall * 0.5, tall * 0.04);
    }
    return;
  }
  shape(pen, color, [at(-0.08, 0.21), at(0.08, 0.21), at(0.23, 0.68), at(-0.23, 0.68)]);
  stroke(pen, color, tall * 0.065, [at(-0.1, 0.25), at(-0.23, 0.55)]);
  stroke(pen, color, tall * 0.065, [at(0.1, 0.25), at(0.23, 0.55)]);
  for (const side of [-0.1, 0.02]) {
    pill(pen, color, ...at(side, 0.62), tall * 0.08, tall * 0.38, tall * 0.03);
  }
}

const board =
  (text: string, bg: string, ink: string, lamps: number, restroom = false): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, bg, 0, 0, w, h);
    const left = restroom ? w * 0.235 : w * 0.04;
    write(pen, text, [left, h * 0.1, w * 0.965 - left, h * 0.78], { color: ink });
    if (restroom) {
      pictogram(pen, 'man', w * 0.075, h * 0.14, h * 0.72, '#1f57a8');
      pictogram(pen, 'woman', w * 0.17, h * 0.14, h * 0.72, '#cf3350');
    }
    backlit(pen, w, h, lamps);
  };
/** 屋簷上的四塊：中心在哪、多寬（英尺）。位置與顏色照定案的圖。 */
export const BOARDS: readonly { readonly x: number; readonly width: number; readonly paint: SignPainter }[] = [
  { x: -28.22, width: 34.78, paint: board('東湾パーキングエリア', GREEN, WHITE, 8) },
  { x: 7.87, width: 14.44, paint: board('お食事', '#c8321e', '#fff3d2', 4) },
  { x: 28.22, width: 9.84, paint: board('売店', '#1f5aa8', WHITE, 3) },
  { x: 47.9, width: 13.78, paint: board('お手洗い', '#f0f0ea', '#1f3a5a', 4, true) },
];

/** 辦公室的小窗：百葉簾一邊放到底、一邊拉起一半，看得到天花板的燈與架上的檔案夾。 */
export const officeWindow: SignPainter = (pen, w, h) => {
  fade(pen, [[0, '#d9e2da'], [1, '#8f9a93']], 0, 0, w, h);
  fillBox(pen, '#ffffff', w * 0.56, h * 0.46, w * 0.3, h * 0.05);
  for (let book = 0; book < 12; book += 1) {
    fillBox(pen, ['#3a5a8a', '#a04a3a', '#d8d6ca', '#4a6a4a', '#2c3236'][book % 5] ?? INK, w * (0.55 + book * 0.035), h * (0.66 - 0.03 * (book % 3)), w * 0.029, h * 0.4);
  }
  for (const [x, wide, down] of [[0, 0.495, 1], [0.505, 0.495, 0.42]] as const) {
    fillBox(pen, '#6f7a74', w * x, 0, w * wide, h * down);
    for (let y = 0; y < down; y += 0.075) {
      fillBox(pen, '#e6e9dd', w * x, h * y, w * wide, h * 0.052);
    }
  }
};
/** 洗手間高處的毛玻璃：後面一支日光燈，糊成一條亮帶。 */
export const frosted: SignPainter = (pen, w, h) => {
  fade(pen, [[0, '#9fb2b2'], [0.34, '#f6fdfb'], [0.52, '#dbe7e5'], [1, '#879899']], 0, 0, w, h);
  const across = pen.createLinearGradient(0, 0, w, 0);
  across.addColorStop(0, 'rgba(40,56,58,.42)');
  across.addColorStop(0.3, 'rgba(40,56,58,0)');
  across.addColorStop(0.75, 'rgba(40,56,58,0)');
  across.addColorStop(1, 'rgba(40,56,58,.34)');
  pen.fillStyle = across;
  pen.fillRect(0, 0, w, h);
};

// ── 販賣機 ───────────────────────────────────────────────────────────────

/** 九台上面那條長燈箱的一段：左邊冷的、右邊熱的。 */
export const vendingBand: SignPainter = (pen, w, h) => {
  fillBox(pen, '#eef4f8', 0, 0, w, h);
  fillBox(pen, '#1f62c4', 0, h * 0.86, w * 0.5, h * 0.14);
  fillBox(pen, '#d62a1e', w * 0.5, h * 0.86, w * 0.5, h * 0.14);
  write(pen, '自動販売機', [w * 0.28, h * 0.08, w * 0.44, h * 0.72], { color: '#1a3f86' });
  write(pen, 'つめた〜い', [w * 0.04, h * 0.2, w * 0.2, h * 0.5], { color: '#1f62c4' });
  write(pen, 'あたたか〜い', [w * 0.755, h * 0.2, w * 0.21, h * 0.5], { color: '#d62a1e' });
  backlit(pen, w, h, 4);
};

/** 一層底下的價格條：十格，左邊 cold 格是冷的、其餘是熱的；一格一張價錢、一顆亮著的按鈕。 */
const priceStrip =
  (cold: number): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, '#dfe4e6', 0, 0, w, h);
    const split = (cold / 10) * w;
    for (const [from, to, tone, words] of [[0, split, '#1f62c4', 'つめた〜い'], [split, w, '#d62a1e', 'あたたか〜い']] as const) {
      fillBox(pen, tone, from, 0, to - from, h * 0.42);
      const count = Math.round((to - from) / (w * 0.4));
      for (let index = 0; index < count; index += 1) {
        const each = (to - from) / count;
        write(pen, words, [from + (index + 0.12) * each, h * 0.02, each * 0.76, h * 0.38]);
      }
    }
    for (let slot = 0; slot < 10; slot += 1) {
      const x = ((slot + 0.1) / 10) * w;
      fillBox(pen, '#fdfdf8', x, h * 0.48, w * 0.052, h * 0.46);
      write(pen, slot % 3 === 1 ? '160' : '140', [x, h * 0.5, w * 0.052, h * 0.42], { color: INK });
      fillBox(pen, slot < cold ? '#58d4ff' : '#ff7a4a', x + w * 0.056, h * 0.54, w * 0.026, h * 0.34);
    }
  };
export const STRIPS = { cold: priceStrip(10), hot: priceStrip(0), both: priceStrip(6) } as const;

/** 山與霧：礦泉水那台的門。 */
export const mountainDoor: SignPainter = (pen, w, h) => {
  fade(pen, [[0, '#bfe2f2'], [0.55, '#e8f4f6'], [1, '#d4e6ea']], 0, 0, w, h);
  shape(pen, '#7aa9c4', [[0, h * 0.86], [w * 0.26, h * 0.3], [w * 0.44, h * 0.62], [w * 0.6, h * 0.44], [w, h * 0.9], [w, h], [0, h]]);
  shape(pen, '#ffffff', [[w * 0.17, h * 0.5], [w * 0.26, h * 0.3], [w * 0.35, h * 0.47], [w * 0.29, h * 0.45], [w * 0.24, h * 0.52]]);
  shape(pen, '#3f7a5a', [[0, h * 0.92], [w * 0.4, h * 0.8], [w, h * 0.94], [w, h], [0, h]]);
  write(pen, '天然水', [w * 0.36, h * 0.08, w * 0.3, h * 0.24], { color: '#1a5a94' });
};
/** 茶園與一片茶葉。 */
export const teaDoor: SignPainter = (pen, w, h) => {
  fade(pen, [[0, '#f2f4dc'], [1, '#cfe0a4']], 0, 0, w, h);
  for (const [y, tone] of [[0.62, '#8fb85a'], [0.74, '#6a9c40'], [0.88, '#467a2c']] as const) {
    circle(pen, tone, w * 0.36, h * (y + 0.36), w * 0.8, h * 0.36);
  }
  shape(pen, '#3f7a2c', [[w * 0.1, h * 0.42], [w * 0.2, h * 0.14], [w * 0.3, h * 0.1], [w * 0.28, h * 0.3]]);
  write(pen, 'お茶どうぞ', [w * 0.32, h * 0.12, w * 0.32, h * 0.2], { color: '#2f5a1c' });
};

const steam: Art = (pen, x, y, r) => {
  for (const side of [-0.4, 0, 0.4]) {
    stroke(pen, 'rgba(255,240,220,.7)', r * 0.1, [0, 1, 2, 3, 4].map((step) => [x + r * (side + 0.08 * (step % 2 === 0 ? -1 : 1)), y - r * 0.16 * step]));
  }
};
/** 紙杯式咖啡機的正面：上面一大杯現煮的，中間兩排按鈕，下面取杯口。 */
export const coffeeFace: SignPainter = (pen, w, h) => {
  fade(pen, [[0, '#5a2a14'], [0.4, '#8a4a22'], [0.5, '#3a1a0c'], [1, '#2a140a']], 0, 0, w, h);
  steam(pen, w * 0.7, h * 0.13, w * 0.2);
  shape(pen, '#fbf4e4', [[w * 0.5, h * 0.17], [w * 0.92, h * 0.17], [w * 0.85, h * 0.46], [w * 0.57, h * 0.46]]);
  shape(pen, '#b4412a', [[w * 0.525, h * 0.26], [w * 0.898, h * 0.26], [w * 0.87, h * 0.38], [w * 0.553, h * 0.38]]);
  circle(pen, '#e8d8b8', w * 0.71, h * 0.17, w * 0.21, h * 0.022);
  circle(pen, '#4a2410', w * 0.71, h * 0.172, w * 0.185, h * 0.016);
  write(pen, '挽きたて', [w * 0.06, h * 0.05, w * 0.4, h * 0.1], { color: '#ffe2a8' });
  write(pen, '珈琲', [w * 0.05, h * 0.16, w * 0.42, h * 0.2], { color: WHITE });
  write(pen, '¥150', [w * 0.08, h * 0.37, w * 0.34, h * 0.09], { color: '#ffd04a' });
  for (let button = 0; button < 12; button += 1) {
    const [x, y] = [w * (0.06 + 0.15 * (button % 6)), h * (0.53 + 0.115 * Math.floor(button / 6))];
    fillBox(pen, '#f4ead2', x, y, w * 0.125, h * 0.095);
    cup(pen, x + w * 0.06, y + h * 0.045, w * 0.036);
    fillBox(pen, button % 5 === 3 ? '#4ab8ff' : '#ff6a3a', x, y + h * 0.078, w * 0.125, h * 0.017);
  }
  fillBox(pen, '#c9cdcd', w * 0.06, h * 0.79, w * 0.4, h * 0.17);
  fade(pen, [[0, '#ffe9c0'], [1, '#6a5a48']], w * 0.09, h * 0.81, w * 0.34, h * 0.13);
  shape(pen, '#fbf7ee', [[w * 0.21, h * 0.845], [w * 0.31, h * 0.845], [w * 0.29, h * 0.935], [w * 0.23, h * 0.935]]);
  write(pen, '取出口', [w * 0.52, h * 0.88, w * 0.2, h * 0.05], { color: '#ffe2a8' });
};

/** 一支冰：甜筒、冰棒、杯裝輪流。 */
const treat = (pen: Pen, x: number, y: number, r: number, kind: number, tone: string): void => {
  if (kind === 0) {
    shape(pen, '#d9a050', [[x - r * 0.5, y], [x + r * 0.5, y], [x, y + r * 1.05]]);
    circle(pen, tone, x, y - r * 0.12, r * 0.56, r * 0.4);
    circle(pen, tone, x, y - r * 0.55, r * 0.36, r * 0.36);
  } else if (kind === 1) {
    pill(pen, '#d9b27a', x - r * 0.1, y + r * 0.3, r * 0.2, r * 0.7, r * 0.08);
    pill(pen, tone, x - r * 0.42, y - r * 0.95, r * 0.84, r * 1.45, r * 0.34);
  } else {
    shape(pen, '#f4f0e6', [[x - r * 0.62, y - r * 0.1], [x + r * 0.62, y - r * 0.1], [x + r * 0.44, y + r * 0.85], [x - r * 0.44, y + r * 0.85]]);
    fillBox(pen, tone, x - r * 0.56, y + r * 0.16, r * 1.12, r * 0.34);
    circle(pen, tone, x, y - r * 0.14, r * 0.58, r * 0.3);
  }
};
/** 冰淇淋機的正面：一格一種口味，照片下面是按鈕。 */
export const iceFace: SignPainter = (pen, w, h) => {
  fade(pen, [[0, '#dff2fb'], [0.62, '#b8e0f4'], [0.63, '#2f7ec8'], [1, '#174f94']], 0, 0, w, h);
  write(pen, 'アイス', [w * 0.05, h * 0.02, w * 0.46, h * 0.1], { color: '#1a4c94' });
  write(pen, '各種 ¥180', [w * 0.55, h * 0.04, w * 0.4, h * 0.06], { color: RED });
  const tones = ['#fff4d8', '#e8507a', '#6a3a20', '#8ac04a', '#f4b8c8', '#f2c230', '#fbf4ea', '#7a4aa0', '#4aa8d8', '#e88a2a', '#a8602a', '#d8e8a8'];
  tones.forEach((tone, index) => {
    const [x, y] = [w * (0.05 + 0.232 * (index % 4)), h * (0.14 + 0.162 * Math.floor(index / 4))];
    fillBox(pen, '#fdfefe', x, y, w * 0.21, h * 0.145);
    treat(pen, x + w * 0.105, y + h * 0.062, w * 0.062, index % 3, tone);
    fillBox(pen, '#ffffff', x, y + h * 0.122, w * 0.21, h * 0.023);
    fillBox(pen, '#2f7ec8', x + w * 0.02, y + h * 0.126, w * 0.1, h * 0.015);
    fillBox(pen, '#ff8a3a', x + w * 0.15, y + h * 0.124, w * 0.04, h * 0.019);
  });
  for (const [x, y, r] of [[0.14, 0.76, 0.05], [0.3, 0.72, 0.03], [0.66, 0.75, 0.04], [0.86, 0.71, 0.05]] as const) {
    circle(pen, 'rgba(255,255,255,.35)', w * x, h * y, w * r);
  }
  fillBox(pen, '#0f1a26', w * 0.1, h * 0.84, w * 0.52, h * 0.1);
  write(pen, 'ソフト・もなか・カップ', [w * 0.06, h * 0.655, w * 0.88, h * 0.045]);
};

// ── 西側的牆：道路情報、電話、消防箱 ─────────────────────────────────────

/** 路況的螢幕：兩圈環狀線、四條放射線，全部是綠的（順暢）。 */
export const roadInfo: SignPainter = (pen, w, h) => {
  fillBox(pen, '#0b1522', 0, 0, w, h);
  fillBox(pen, GREEN, 0, 0, w, h * 0.13);
  write(pen, '道路情報', [w * 0.03, h * 0.015, w * 0.34, h * 0.1]);
  write(pen, '0:24 現在', [w * 0.68, h * 0.025, w * 0.29, h * 0.08], { color: '#ffe06a' });
  // 海在右下角。
  shape(pen, '#123a5c', [[w * 0.52, h], [w * 0.56, h * 0.76], [w * 0.7, h * 0.62], [w, h * 0.5], [w, h]]);
  const [cx, cy] = [w * 0.42, h * 0.53];
  const ring = (rx: number, ry: number, wide: number, color: string): void => {
    [pen.strokeStyle, pen.lineWidth] = [color, wide];
    pen.beginPath();
    pen.ellipse(cx, cy, rx, ry, -0.12, 0, Math.PI * 2);
    pen.stroke();
  };
  const roads: readonly (readonly (readonly [number, number])[])[] = [
    [[0.02, 0.36], [0.2, 0.42], [0.35, 0.5]], [[0.3, 0.16], [0.36, 0.3], [0.4, 0.46]], [[0.6, 0.16], [0.56, 0.34], [0.48, 0.48]],
    [[0.1, 0.86], [0.24, 0.7], [0.36, 0.58]], [[0.98, 0.42], [0.76, 0.52], [0.5, 0.55]],
  ];
  for (const [color, wide] of [['#0b1522', 0.05], ['#2fd06a', 0.026]] as const) {
    ring(w * 0.27, h * 0.27, h * wide, color);
    ring(w * 0.1, h * 0.12, h * wide, color);
    for (const road of roads) {
      stroke(pen, color, h * wide, road.map(([x, y]) => [w * x, h * y]));
    }
  }
  const spots = [['中浜', 0.17, 0.41], ['北台', 0.36, 0.27], ['東湾', 0.7, 0.55], ['西ノ島', 0.2, 0.73], ['湾央', 0.42, 0.53], ['南埠頭', 0.5, 0.8]] as const;
  for (const [name, x, y] of spots) {
    circle(pen, WHITE, w * x, h * y, h * 0.018);
    write(pen, name, [w * x - w * 0.06, h * y - h * 0.085, w * 0.12, h * 0.06], { weight: 700 });
  }
  // 現在位置：紅的 P。
  pill(pen, RED, w * 0.735, h * 0.57, h * 0.09, h * 0.09, h * 0.02);
  write(pen, 'P', [w * 0.735, h * 0.572, h * 0.09, h * 0.086]);
  write(pen, '現在地', [w * 0.8, h * 0.585, w * 0.13, h * 0.06], { color: '#ff9a8a' });
  fillBox(pen, '#061018', 0, h * 0.86, w, h * 0.14);
  write(pen, '東湾高速 渋滞なし', [w * 0.03, h * 0.875, w * 0.5, h * 0.105], { color: '#4aff8a' });
  write(pen, '東湾ICまで 1分', [w * 0.6, h * 0.89, w * 0.37, h * 0.08], { color: '#ffc04a' });
};
/** 印的周邊地圖。 */
export const areaMap: SignPainter = (pen, w, h) => {
  fillBox(pen, '#f4f1e4', 0, 0, w, h);
  fillBox(pen, BLUE, 0, 0, w, h * 0.12);
  write(pen, 'ご案内図', [w * 0.2, h * 0.015, w * 0.6, h * 0.09]);
  shape(pen, '#9fd0e4', [[0, h], [0, h * 0.72], [w * 0.36, h * 0.64], [w * 0.6, h * 0.76], [w, h * 0.6], [w, h]]);
  for (const [x, y, wide, tall] of [[0.08, 0.2, 0.24, 0.13], [0.62, 0.18, 0.28, 0.16], [0.1, 0.45, 0.2, 0.12]] as const) {
    fillBox(pen, '#b9d79a', w * x, h * y, w * wide, h * tall);
  }
  stroke(pen, '#2f8a5a', w * 0.035, [[0, h * 0.42], [w * 0.4, h * 0.4], [w * 0.62, h * 0.56], [w, h * 0.5]]);
  stroke(pen, '#e8a03a', w * 0.022, [[w * 0.42, h * 0.12], [w * 0.45, h * 0.42], [w * 0.38, h * 0.64]]);
  stroke(pen, '#c9c4b4', w * 0.016, [[0, h * 0.3], [w, h * 0.34]]);
  circle(pen, RED, w * 0.6, h * 0.54, w * 0.035);
  write(pen, '現在地', [w * 0.64, h * 0.58, w * 0.3, h * 0.07], { color: RED });
};
export const phoneSign: SignPainter = (pen, w, h) => {
  fillBox(pen, '#f4f6f0', 0, 0, w, h);
  fillBox(pen, '#2f8a3a', 0, 0, w * 0.2, h);
  pill(pen, WHITE, w * 0.045, h * 0.28, w * 0.11, h * 0.18, h * 0.08);
  fillBox(pen, WHITE, w * 0.06, h * 0.46, w * 0.08, h * 0.28);
  write(pen, '公衆電話', [w * 0.24, h * 0.1, w * 0.72, h * 0.8], { color: '#1f6a2a' });
};
export const hydrantDoor: SignPainter = (pen, w, h) => {
  fade(pen, [[0, '#d0281c'], [1, '#a81c12']], 0, 0, w, h);
  write(pen, '消火栓', [w * 0.12, h * 0.1, w * 0.76, h * 0.2]);
  fillBox(pen, 'rgba(0,0,0,.35)', w * 0.06, h * 0.4, w * 0.88, h * 0.008);
  write(pen, '火災のとき開けてください', [w * 0.1, h * 0.46, w * 0.8, h * 0.06], { weight: 700 });
  fillBox(pen, '#d8dad6', w * 0.42, h * 0.66, w * 0.16, h * 0.07);
};

// ── 洗手間 ───────────────────────────────────────────────────────────────

/** 門洞裡正對著人的那面色牆：一個大大的圖。 */
export const restroomWall =
  (who: 'man' | 'woman', top: string, bottom: string, word: string): SignPainter =>
  (pen, w, h) => {
    fade(pen, [[0, top], [1, bottom]], 0, 0, w, h);
    pictogram(pen, who, w * 0.5, h * 0.13, h * 0.56, WHITE);
    write(pen, word, [w * 0.24, h * 0.75, w * 0.52, h * 0.13]);
  };
export const everyone: SignPainter = (pen, w, h) => {
  fillBox(pen, '#2f7a5a', 0, 0, w, h);
  pictogram(pen, 'wheelchair', w * 0.27, h * 0.12, h * 0.56, WHITE);
  pictogram(pen, 'woman', w * 0.68, h * 0.14, h * 0.5, WHITE);
  circle(pen, WHITE, w * 0.87, h * 0.38, h * 0.06);
  pill(pen, WHITE, w * 0.835, h * 0.45, w * 0.07, h * 0.19, h * 0.03);
  write(pen, 'だれでもトイレ', [w * 0.06, h * 0.74, w * 0.88, h * 0.17]);
};

// ── 店門口 ───────────────────────────────────────────────────────────────

export const openAllDay: SignPainter = (pen, w, h) => {
  fillBox(pen, '#fbf4e0', 0, 0, w, h);
  fillBox(pen, '#c8321e', 0, 0, w * 0.34, h);
  write(pen, '24時間', [w * 0.03, h * 0.14, w * 0.28, h * 0.72]);
  write(pen, 'いらっしゃいませ', [w * 0.38, h * 0.16, w * 0.58, h * 0.68], { color: '#8a2a1c' });
  backlit(pen, w, h, 2);
};
/** のぼり旗：直的長布，上面一小條、下面一片深色。 */
const flag =
  (bg: string, ink: string, foot: string, small: string, big: string): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, bg, 0, 0, w, h);
    fillBox(pen, foot, 0, h * 0.84, w, h * 0.16);
    write(pen, small, [w * 0.12, h * 0.03, w * 0.76, h * 0.085], { color: ink });
    write(pen, big, [w * 0.14, h * 0.13, w * 0.72, h * 0.69], { color: ink, vertical: true, outline: bg, outlineWidth: 0.05 });
    write(pen, '東湾', [w * 0.2, h * 0.87, w * 0.6, h * 0.1], { color: bg });
  };
export const FLAGS: readonly SignPainter[] = [
  flag('#d8281a', '#fff6dc', '#7a120a', '名物', 'ラーメン'), flag('#fdf6e4', '#d2331f', '#d2331f', '濃厚', 'ソフト'), flag('#f4c21c', '#4a1c10', '#4a1c10', '揚げたて', 'コロッケ'),
  flag('#1f4f9a', '#ffffff', '#0f2a5a', '深夜も', '営業中'),
];

/** 橫的長燈箱：一行字撐滿。 */
export const strip =
  (text: string, bg: string, ink: string): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, bg, 0, 0, w, h);
    spread(pen, text, [w * 0.05, h * 0.13, w * 0.9, h * 0.74], { color: ink });
    backlit(pen, w, h, 2);
  };

/** 地上的點字磚：一塊一英尺；線的是往前走，點的是停下來。 */
export const guideTile =
  (dots: boolean): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, '#c9a021', 0, 0, w, h);
    fillBox(pen, 'rgba(70,52,10,.5)', 0, 0, w, h * 0.03);
    fillBox(pen, 'rgba(70,52,10,.5)', 0, 0, w * 0.03, h);
    for (let row = 0; row < 5; row += 1) {
      for (let column = 0; column < (dots ? 5 : 1); column += 1) {
        const y = h * (0.12 + 0.19 * row);
        if (dots) {
          circle(pen, '#6f560c', w * (0.135 + 0.19 * column), y + h * 0.02, w * 0.055);
          circle(pen, '#ecc848', w * (0.12 + 0.19 * column), y, w * 0.05);
        } else {
          fillBox(pen, '#6f560c', w * 0.06, y + h * 0.05, w * 0.9, h * 0.035);
          fillBox(pen, '#ecc848', w * 0.06, y - h * 0.025, w * 0.88, h * 0.075);
        }
      }
    }
  };
