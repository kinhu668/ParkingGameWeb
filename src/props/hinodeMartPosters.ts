// 「ひのでマート」的四張海報：特價的飯糰、徵人、草莓夾心吐司、新茶。貼在玻璃裡面，也掛在店裡的天花板下。
import { circle, CREAM, fade, INDIGO, INK, pill, riceBall, shape, VERMILION } from './hinodeMartSigns';
import { fillBox, write, type Pen, type SignPainter } from './japanSigns';

/** 特價：放射狀的底、一個大飯糰、大大的價錢。飯糰只畫一個：並排的兩片海苔遠看像一對眼睛。 */
export const riceSale: SignPainter = (pen, w, h) => {
  fillBox(pen, '#ffd23c', 0, 0, w, h);
  for (let ray = 0; ray < 18; ray += 1) {
    const at = (turn: number): [number, number] => [w / 2 + Math.cos(turn) * h, h * 0.45 + Math.sin(turn) * h];
    shape(pen, '#ffbf1f', [[w / 2, h * 0.45], at((ray / 9) * Math.PI), at(((ray + 0.5) / 9) * Math.PI)]);
  }
  fillBox(pen, '#d62f24', 0, 0, w, h * 0.2);
  write(pen, 'おにぎり全品', [w * 0.06, h * 0.03, w * 0.88, h * 0.14]);
  circle(pen, 'rgba(120,60,0,.25)', w * 0.5, h * 0.372 + w * 0.21, w * 0.32, w * 0.05);
  riceBall(pen, w * 0.5, h * 0.372, w * 0.31);
  write(pen, '100', [w * 0.04, h * 0.53, w * 0.66, h * 0.32], { color: '#d62f24', outline: '#fff' });
  write(pen, '円', [w * 0.7, h * 0.66, w * 0.25, h * 0.17], { color: '#d62f24', outline: '#fff' });
  fillBox(pen, '#fff', 0, h * 0.87, w, h * 0.13);
  write(pen, '今週末まで', [w * 0.1, h * 0.885, w * 0.8, h * 0.1], { color: INK, weight: 700 });
};

/** 徵人：每家店門口都有一張。 */
export const hiring: SignPainter = (pen, w, h) => {
  fillBox(pen, '#fdfcf6', 0, 0, w, h);
  fillBox(pen, INDIGO, 0, 0, w, h * 0.36);
  write(pen, 'アルバイト', [w * 0.08, h * 0.04, w * 0.84, h * 0.13], { weight: 700 });
  write(pen, '募集中', [w * 0.1, h * 0.17, w * 0.8, h * 0.17], { color: '#ffd35a' });
  write(pen, '時給', [w * 0.07, h * 0.41, w * 0.22, h * 0.09], { color: INK, weight: 700 });
  write(pen, '1,150円〜', [w * 0.3, h * 0.38, w * 0.64, h * 0.15], { color: VERMILION });
  write(pen, '週二日からOK', [w * 0.08, h * 0.57, w * 0.84, h * 0.09], { color: INK, weight: 700 });
  write(pen, '未経験の方も歓迎', [w * 0.08, h * 0.68, w * 0.84, h * 0.09], { color: INK, weight: 700 });
  fillBox(pen, CREAM, 0, h * 0.82, w, h * 0.18);
  write(pen, 'くわしくは店長まで', [w * 0.08, h * 0.86, w * 0.84, h * 0.1], { color: INDIGO, weight: 700 });
};

/** 草莓：上寬下尖；由中間到外緣四個顏色，剖開的中間是白的。 */
const berry = (pen: Pen, x: number, y: number, r: number, [core, inner, flesh, skin]: readonly [string, string, string, string]): void => {
  const paint = pen.createRadialGradient(x, y - r * 0.1, 0, x, y - r * 0.05, r);
  for (const [at, color] of [[0, core], [0.25, inner], [0.6, flesh], [1, skin]] as const) {
    paint.addColorStop(at, color);
  }
  pen.fillStyle = paint;
  pen.beginPath();
  pen.moveTo(x, y + r);
  pen.bezierCurveTo(x - r * 1.25, y + r * 0.3, x - r * 1.35, y - r, x, y - r * 0.8);
  pen.bezierCurveTo(x + r * 1.35, y - r, x + r * 1.25, y + r * 0.3, x, y + r);
  pen.fill();
};

/** 新產品：草莓夾心吐司，切面朝外。 */
export const newSandwich: SignPainter = (pen, w, h) => {
  fade(pen, [[0, '#f7b4bf'], [0.6, '#fde6e4'], [1, '#f7c9cc']], 0, 0, w, h);
  circle(pen, '#d62f4c', w * 0.23, h * 0.13, w * 0.18);
  write(pen, '新発売', [w * 0.08, h * 0.09, w * 0.3, h * 0.08]);
  write(pen, 'いちご', [w * 0.42, h * 0.04, w * 0.52, h * 0.13], { color: '#b8203c' });
  write(pen, 'サンド', [w * 0.42, h * 0.17, w * 0.52, h * 0.13], { color: '#b8203c' });
  // 一塊厚厚的夾心吐司，前面擺三顆整顆的草莓。
  const [left, top, wide] = [w * 0.08, h * 0.35, w * 0.84];
  circle(pen, 'rgba(150,50,60,.25)', w * 0.5, h * 0.625, w * 0.45, h * 0.025);
  pill(pen, '#e9c484', left, top, wide, h * 0.27, w * 0.05);
  pill(pen, '#fbeac4', left, top, wide, h * 0.25, w * 0.05);
  fillBox(pen, '#fffefa', left, top + h * 0.045, wide, h * 0.165);
  for (const at of [0.17, 0.5, 0.83]) {
    berry(pen, left + wide * at, top + h * 0.125, w * 0.125, ['#fff4ec', '#fcc9c0', '#ee6a70', '#c8182f']);
  }
  for (const [x, y, r] of [[0.24, 0.735, 0.13], [0.76, 0.735, 0.13], [0.5, 0.755, 0.15]] as const) {
    berry(pen, w * x, h * y, w * r, ['#f0404f', '#e62a3e', '#d81c33', '#a81025']);
    for (const [dx, dy] of [[-0.45, -0.25], [0, -0.3], [0.45, -0.25], [-0.25, 0.1], [0.25, 0.1], [0, 0.45]] as const) {
      circle(pen, '#ffd98a', w * (x + r * dx), h * y + w * r * dy, w * 0.009, w * 0.014);
    }
    shape(
      pen, '#4f9a34',
      [
        [-0.75, -0.85], [-0.3, -0.8], [0, -1.15], [0.3, -0.8], [0.75, -0.85], [0.35, -0.55], [0.1, -0.35], [-0.3, -0.5],
      ].map(([dx = 0, dy = 0]) => [w * (x + r * dx), h * y + w * r * dy] as const),
    );
  }
  write(pen, '甘さひかえめ', [w * 0.1, h * 0.87, w * 0.8, h * 0.09], { color: '#b8203c', weight: 700 });
};

/** 新茶：茶園的綠與大大的直書。 */
export const newTea: SignPainter = (pen, w, h) => {
  fade(pen, [[0, '#dfe9b8'], [0.45, '#a9c661'], [1, '#4f7f2c']], 0, 0, w, h);
  for (let row = 0; row < 7; row += 1) {
    circle(pen, row % 2 === 0 ? '#5f9034' : '#6fa03e', w * (0.2 + 0.1 * row), h * (0.76 + 0.045 * row), w * 0.75, h * 0.06);
  }
  write(pen, '新茶', [w * 0.5, h * 0.05, w * 0.44, h * 0.56], { color: '#1f4a1c', vertical: true, font: 'mincho' });
  write(pen, '冷たいお茶、あります。', [w * 0.12, h * 0.08, w * 0.16, h * 0.62], { color: '#1f4a1c', vertical: true, weight: 700, font: 'mincho' });
};
