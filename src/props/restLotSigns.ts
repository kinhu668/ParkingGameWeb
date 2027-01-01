// 5-7 停車場上的牌面：小型車的 P、請熄火、往高速公路的綠色指示牌；還有看車的人手機裡的畫面與衣服上的字（restLotPeople.ts）。
import { shape, stroke } from './hinodeMartSigns';
import { fillBox, write, type SignPainter } from './japanSigns';

const [BLUE, GREEN, WHITE] = ['#1b4f9e', '#0b6239', '#eef3f2'];

/** 沿著牌邊往內縮一點的白線，四個角是圓的。 */
const border = (pen: Parameters<SignPainter>[0], w: number, h: number, inset: number, width: number, radius: number): void => {
  [pen.strokeStyle, pen.lineWidth] = [WHITE, width];
  pen.beginPath();
  pen.roundRect(inset, inset, w - inset * 2, h - inset * 2, radius);
  pen.stroke();
};

export const smallCars: SignPainter = (pen, w, h) => {
  fillBox(pen, BLUE, 0, 0, w, h);
  border(pen, w, h, h * 0.045, h * 0.028, h * 0.07);
  write(pen, 'P', [w * 0.07, h * 0.12, w * 0.24, h * 0.78], { color: WHITE });
  write(pen, '小型車', [w * 0.36, h * 0.24, w * 0.58, h * 0.52], { color: WHITE });
};

export const idleStop: SignPainter = (pen, w, h) => {
  fillBox(pen, '#e4e7e2', 0, 0, w, h);
  fillBox(pen, '#1f7a46', 0, h * 0.62, w, h * 0.38);
  write(pen, 'アイドリングストップ', [w * 0.05, h * 0.12, w * 0.9, h * 0.42], { color: '#1f6a3e' });
  write(pen, 'ご協力をお願いします', [w * 0.1, h * 0.68, w * 0.8, h * 0.26], { color: WHITE, weight: 700 });
};

/** 高速公路的指示牌：綠底白字，日文下面一行小的羅馬字。 */
export const expressway: SignPainter = (pen, w, h) => {
  fillBox(pen, GREEN, 0, 0, w, h);
  border(pen, w, h, h * 0.04, h * 0.022, h * 0.08);
  write(pen, '東湾高速', [w * 0.06, h * 0.1, w * 0.46, h * 0.28], { color: WHITE, weight: 700 });
  write(pen, 'Towan Expwy', [w * 0.06, h * 0.375, w * 0.3, h * 0.105], { color: WHITE, weight: 500 });
  write(pen, '東湾 IC', [w * 0.06, h * 0.53, w * 0.46, h * 0.27], { color: WHITE, weight: 700 });
  write(pen, 'Towan', [w * 0.06, h * 0.8, w * 0.145, h * 0.105], { color: WHITE, weight: 500 });
  write(pen, '1', [w * 0.655, h * 0.53, w * 0.09, h * 0.32], { color: WHITE, weight: 700 });
  write(pen, 'km', [w * 0.755, h * 0.62, w * 0.13, h * 0.22], { color: WHITE, weight: 700 });
  const arrow = [[0.79, 0.09], [0.9, 0.27], [0.83, 0.27], [0.83, 0.44], [0.75, 0.44], [0.75, 0.27], [0.68, 0.27]] as const;
  shape(pen, WHITE, arrow.map(([x, y]) => [x * w, y * h] as const));
};

/** 手機的畫面：正在拍眼前的車。橫的，底下一排按鈕。 */
export const viewfinder: SignPainter = (pen, w, h) => {
  fillBox(pen, '#1a2536', 0, 0, w, h);
  fillBox(pen, '#6d7480', 0, h * 0.52, w, h * 0.48);
  for (const [x, wide] of [[0.03, 0.2], [0.26, 0.09], [0.6, 0.24]] as const) {
    fillBox(pen, '#cfe0ee', x * w, h * 0.34, wide * w, h * 0.1);
  }
  const body = [[0.2, 0.74], [0.2, 0.62], [0.32, 0.56], [0.4, 0.42], [0.6, 0.42], [0.69, 0.56], [0.79, 0.62], [0.79, 0.74]] as const;
  shape(pen, '#f0b418', body.map(([x, y]) => [x * w, y * h] as const));
  shape(pen, '#222a33', ([[0.37, 0.555], [0.425, 0.45], [0.575, 0.45], [0.64, 0.555]] as const).map(([x, y]) => [x * w, y * h] as const));
  for (const x of [0.24, 0.7]) {
    fillBox(pen, '#fffbe8', x * w, h * 0.63, w * 0.055, h * 0.045);
    fillBox(pen, '#15181c', (x - 0.005) * w, h * 0.72, w * 0.075, h * 0.08);
  }
  // 取景的框線與快門。
  for (const x of [1 / 3, 2 / 3]) {
    stroke(pen, 'rgba(255,255,255,.35)', w * 0.004, [[x * w * 0.86, 0], [x * w * 0.86, h]]);
  }
  fillBox(pen, '#0a0c10', w * 0.86, 0, w * 0.14, h);
  fillBox(pen, '#f4f6f8', w * 0.895, h * 0.4, w * 0.07, h * 0.2);
};

/** 工作服背後的字。 */
export const serviceBack: SignPainter = (pen, w, h) => {
  pen.clearRect(0, 0, w, h);
  write(pen, '自動車整備', [w * 0.02, h * 0.06, w * 0.96, h * 0.88], { color: '#dfe3e0' });
};

/** 帽T背後印的圖：一條彎路與月亮。 */
export const nightDrive: SignPainter = (pen, w, h) => {
  pen.clearRect(0, 0, w, h);
  const ink = '#d9d5c8';
  pen.fillStyle = '#d2a94a';
  pen.beginPath();
  pen.arc(w * 0.5, h * 0.27, h * 0.2, 0, Math.PI * 2);
  pen.fill();
  shape(pen, ink, ([[0.12, 0.62], [0.42, 0.36], [0.58, 0.36], [0.88, 0.62]] as const).map(([x, y]) => [x * w, y * h] as const));
  stroke(pen, '#3a3f45', w * 0.022, [[w * 0.5, h * 0.38], [w * 0.5, h * 0.44]]);
  stroke(pen, '#3a3f45', w * 0.032, [[w * 0.5, h * 0.48], [w * 0.5, h * 0.6]]);
  write(pen, '深夜走行', [w * 0.08, h * 0.68, w * 0.84, h * 0.3], { color: ink });
};
