// 5-6 窄巷兩側樓上的窗：從巷子抬頭看得到的那一點室內。簾子借 riverShopsPanes.ts。
import { createRng } from '../core/rng';
import { circle, fade, shape, stroke } from './hinodeMartSigns';
import { fillBox, type Pen, type SignPainter } from './japanSigns';

const dark = (pen: Pen, w: number, h: number): void => {
  fade(pen, [[0, '#15191b'], [0.6, '#2a2f31'], [1, '#373936']], 0, 0, w, h);
};
const lintel = (pen: Pen, w: number, h: number): void => {
  fade(pen, [[0, 'rgba(8,10,12,.6)'], [0.2, 'rgba(8,10,12,.08)'], [1, 'rgba(8,10,12,.16)']], 0, 0, w, h);
};
/** 樓上當倉庫：紙箱從窗台堆上去。 */
export const cartons: SignPainter = (pen, w, h) => {
  dark(pen, w, h);
  const rng = createRng(91);
  for (let row = 0; row < 4; row += 1) {
    for (let x = -w * 0.1 * rng(); x < w; ) {
      const [wide, tall] = [w * (0.24 + 0.16 * rng()), h * 0.2];
      if (row < 2 || rng() < 0.55) {
        const y = h - tall * (row + 1);
        fillBox(pen, ['#a5845a', '#b3926a', '#98774e'][Math.floor(rng() * 3)] ?? '#a5845a', x, y, wide * 0.97, tall * 0.97);
        fillBox(pen, 'rgba(230,214,170,.5)', x + wide * 0.42, y, wide * 0.12, tall * 0.97);
        fillBox(pen, 'rgba(0,0,0,.35)', x, y + tall * 0.93, wide, tall * 0.07);
      }
      x += wide;
    }
  }
  lintel(pen, w, h);
};
/** 事務所：放下一半的百葉、天花板的日光燈、窗邊一排檔案夾。 */
export const office: SignPainter = (pen, w, h) => {
  dark(pen, w, h);
  for (const [x, y] of [[0.12, 0.44], [0.55, 0.47]] as const) {
    fillBox(pen, 'rgba(236,244,240,.9)', w * x, h * y, w * 0.34, h * 0.018);
  }
  for (let slat = 0; slat < 13; slat += 1) {
    fillBox(pen, slat % 5 === 3 ? '#a9aea9' : '#c0c4bd', 0, h * 0.031 * slat, w, h * 0.022);
  }
  const rng = createRng(92);
  for (let x = w * 0.05; x < w * 0.92; x += w * 0.075) {
    fillBox(pen, ['#4a6a8a', '#8a8f8c', '#a8563e', '#3f5a4c'][Math.floor(rng() * 4)] ?? '#8a8f8c', x, h * (0.8 + 0.03 * rng()), w * 0.062, h * 0.2);
  }
  lintel(pen, w, h);
};
/** 型板玻璃：看不清楚裡面，只有一點顏色與下半截的影子。 */
export const pebbled: SignPainter = (pen, w, h) => {
  fade(pen, [[0, '#727e7e'], [0.55, '#98a4a0'], [1, '#7d8782']], 0, 0, w, h);
  const rng = createRng(93);
  for (let grain = 0; grain < 260; grain += 1) {
    circle(pen, rng() < 0.5 ? 'rgba(255,255,255,.12)' : 'rgba(20,30,32,.12)', w * rng(), h * rng(), w * 0.03);
  }
  fillBox(pen, 'rgba(60,50,40,.28)', w * 0.1, h * 0.62, w * 0.34, h * 0.38);
  fillBox(pen, 'rgba(70,110,120,.25)', w * 0.6, h * 0.7, w * 0.2, h * 0.3);
  lintel(pen, w, h);
};
/** 喫茶店樓上的彩色玻璃：琥珀與酒紅，鉛條分成一格一格的菱形。 */
export const leaded: SignPainter = (pen, w, h) => {
  fade(pen, [[0, '#8a5a24'], [0.5, '#c58a38'], [1, '#7c4a1e']], 0, 0, w, h);
  const [step, colors] = [w / 3, ['rgba(140,34,24,.72)', 'rgba(40,92,70,.66)', 'rgba(240,196,96,.5)']];
  for (let row = -1; row < 9; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      if ((row * 5 + column * 3) % 4 === 0) {
        const [x, y] = [column * step + (row % 2 === 0 ? 0 : step / 2), row * step * 0.62];
        shape(pen, colors[(row + column + 6) % 3] ?? 'rgba(0,0,0,0)', [[x, y - step * 0.62], [x + step / 2, y], [x, y + step * 0.62], [x - step / 2, y]]);
      }
    }
  }
  for (let line = -8; line < 9; line += 1) {
    stroke(pen, '#241a12', w * 0.018, [[line * step, 0], [line * step + h / 1.24, h]]);
    stroke(pen, '#241a12', w * 0.018, [[line * step + h / 1.24, 0], [line * step, h]]);
  }
  lintel(pen, w, h);
};
