// 「ひのでマート」架上的貨：一層一層畫在畫布上的飲料、零食、泡麵、酒、飯糰與便當。都是虛構的包裝，只有品名，沒有品牌。雜誌與熱食在 hinodeMartPrints.ts。
import { createRng } from '../core/rng';
import { fillBox, write, type Pen, type SignPainter } from './japanSigns';
import { circle, fade, pill, shape, stroke } from './hinodeMartSigns';

/** 主色、標籤、點綴（蓋子、圖案）。 */
type Colors = readonly [body: string, label: string, mark: string];
/** 站在 base 上、左緣在 x 的一件貨（像素）。 */
type Draw = (pen: Pen, x: number, base: number, w: number, h: number, colors: Colors) => void;

interface Product {
  readonly draw: Draw;
  /** 寬、高（英尺）。 */
  readonly wide: number;
  readonly high: number;
  readonly colors: readonly Colors[];
}

/** 一層貨架：畫法與高（英尺，連層板前緣的價格牌）；橫的都是 ROW_FT 寬。 */
export interface Row {
  readonly paint: SignPainter;
  readonly high: number;
  readonly px: number;
}
export const ROW_FT = 4.2;
/** 價格牌那一條多高：擺的時候往前凸出來，跟後面的貨分開。 */
export const RAIL_FT = 0.14;

// ── 一件一件的貨 ─────────────────────────────────────────────────────────

/** 圓的東西：兩旁暗、偏左一道亮。 */
function round(pen: Pen, x: number, y: number, w: number, h: number): void {
  const light = pen.createLinearGradient(x, 0, x + w, 0);
  for (const [at, color] of [[0, 'rgba(0,0,0,.42)'], [0.2, 'rgba(255,255,255,.34)'], [0.42, 'rgba(255,255,255,0)'], [0.7, 'rgba(0,0,0,.08)'], [1, 'rgba(0,0,0,.46)']] as const) {
    light.addColorStop(at, color);
  }
  pen.fillStyle = light;
  pen.fillRect(x, y, w, h);
}

const bottle: Draw = (pen, x, base, w, h, [liquid, label, cap]) => {
  const [neck, shoulder] = [w * 0.4, base - h * 0.68];
  const left = x + (w - neck) / 2;
  shape(pen, liquid, [[x, base], [x, shoulder], [left, base - h * 0.88], [left + neck, base - h * 0.88], [x + w, shoulder], [x + w, base]]);
  fillBox(pen, cap, left - w * 0.03, base - h, neck + w * 0.06, h * 0.12);
  fillBox(pen, label, x, base - h * 0.6, w, h * 0.36);
  fillBox(pen, cap, x + w * 0.24, base - h * 0.55, w * 0.4, h * 0.22);
  round(pen, x, shoulder, w, base - shoulder);
};
const can: Draw = (pen, x, base, w, h, [body, label, mark]) => {
  fillBox(pen, body, x, base - h, w, h);
  fillBox(pen, label, x, base - h * 0.74, w, h * 0.44);
  circle(pen, mark, x + w * 0.45, base - h * 0.52, w * 0.26);
  fillBox(pen, '#d9dad6', x + w * 0.04, base - h, w * 0.92, h * 0.07);
  round(pen, x, base - h, w, h);
};
/** 屋頂形的紙盒。 */
const carton: Draw = (pen, x, base, w, h, [body, label, mark]) => {
  fillBox(pen, body, x, base - h * 0.82, w, h * 0.82);
  shape(pen, '#e4e2da', [[x, base - h * 0.82], [x + w * 0.14, base - h * 0.95], [x + w * 0.86, base - h * 0.95], [x + w, base - h * 0.82]]);
  fillBox(pen, label, x + w * 0.14, base - h, w * 0.72, h * 0.06);
  fillBox(pen, label, x, base - h * 0.34, w, h * 0.34);
  circle(pen, mark, x + w / 2, base - h * 0.54, w * 0.28);
  fillBox(pen, 'rgba(0,0,0,.2)', x + w * 0.92, base - h * 0.82, w * 0.08, h * 0.82);
};
/** 鼓鼓的零食袋：上下壓平的封口、中間一塊品名、底下幾片內容物。 */
const bag: Draw = (pen, x, base, w, h, [body, label, mark]) => {
  shape(pen, body, [[x + w * 0.05, base - h], [x + w * 0.95, base - h], [x + w, base - h * 0.5], [x + w * 0.95, base], [x + w * 0.05, base], [x, base - h * 0.5]]);
  circle(pen, label, x + w / 2, base - h * 0.63, w * 0.4, h * 0.17);
  fillBox(pen, mark, x + w * 0.24, base - h * 0.66, w * 0.52, h * 0.07);
  for (const [dx, dy] of [[0.3, 0.24], [0.52, 0.3], [0.7, 0.21], [0.45, 0.15]] as const) {
    circle(pen, '#e9b654', x + w * dx, base - h * dy, w * 0.13, w * 0.09);
  }
  round(pen, x + w * 0.03, base - h, w * 0.94, h);
  for (const y of [base - h, base - h * 0.06]) {
    fillBox(pen, 'rgba(255,255,255,.4)', x + w * 0.05, y, w * 0.9, h * 0.06);
  }
};
const cupNoodle: Draw = (pen, x, base, w, h, [body, label, mark]) => {
  shape(pen, body, [[x + w * 0.1, base], [x + w * 0.9, base], [x + w, base - h * 0.92], [x, base - h * 0.92]]);
  shape(pen, label, [[x + w * 0.05, base - h * 0.4], [x + w * 0.95, base - h * 0.4], [x + w * 0.98, base - h * 0.74], [x + w * 0.02, base - h * 0.74]]);
  circle(pen, mark, x + w * 0.5, base - h * 0.56, w * 0.24, h * 0.13);
  round(pen, x + w * 0.04, base - h * 0.92, w * 0.92, h * 0.92);
  pill(pen, '#efe9da', x - w * 0.01, base - h, w * 1.02, h * 0.12, h * 0.04);
};
const box: Draw = (pen, x, base, w, h, [body, label, mark]) => {
  fillBox(pen, body, x, base - h, w, h);
  fillBox(pen, label, x + w * 0.08, base - h * 0.93, w * 0.84, h * 0.32);
  fillBox(pen, mark, x + w * 0.18, base - h * 0.84, w * 0.62, h * 0.11);
  circle(pen, mark, x + w * 0.5, base - h * 0.3, w * 0.26, h * 0.19);
  fillBox(pen, 'rgba(255,255,255,.25)', x, base - h, w, h * 0.03);
  fillBox(pen, 'rgba(0,0,0,.22)', x + w * 0.95, base - h, w * 0.05, h);
};
/** 三角飯糰：海苔、口味的貼紙、透明膜的反光。 */
const onigiri: Draw = (pen, x, base, w, h, [, label, mark]) => {
  shape(
    pen, '#f6f3e8',
    [
      [x + w * 0.5, base - h], [x + w * 0.6, base - h * 0.94], [x + w, base - h * 0.06], [x + w * 0.95, base], [x + w * 0.05, base], [x, base - h * 0.06],
      [x + w * 0.4, base - h * 0.94],
    ],
  );
  shape(
    pen, '#1b231d',
    [[x + w * 0.29, base - h * 0.62], [x + w * 0.71, base - h * 0.62], [x + w, base - h * 0.06], [x + w * 0.95, base], [x + w * 0.05, base], [x, base - h * 0.06]],
  );
  fillBox(pen, label, x + w * 0.3, base - h * 0.76, w * 0.4, h * 0.56);
  fillBox(pen, mark, x + w * 0.42, base - h * 0.68, w * 0.16, h * 0.4);
  stroke(pen, 'rgba(255,255,255,.5)', Math.max(1, w * 0.04), [[x + w * 0.44, base - h * 0.86], [x + w * 0.1, base - h * 0.12]]);
};
/** 三角形的夾心吐司，切面朝外。 */
const sandwich: Draw = (pen, x, base, w, h, [bread, first, second]) => {
  // 直角在右下；三片吐司之間兩層餡，順著斜邊平行。
  const slice = (from: number, to: number, color: string): void =>
    shape(pen, color, [[x + w * from, base], [x + w * to, base], [x + w, base - h * (1 - to)], [x + w, base - h * (1 - from)]]);
  slice(0, 1, bread);
  slice(0.12, 0.34, first);
  slice(0.46, 0.66, second);
  fillBox(pen, '#fff', x + w * 0.62, base - h * 0.3, w * 0.36, h * 0.26);
  fillBox(pen, '#c8372a', x + w * 0.66, base - h * 0.24, w * 0.28, h * 0.09);
  stroke(pen, 'rgba(255,255,255,.7)', Math.max(1, w * 0.035), [[x + w * 0.05, base - h * 0.03], [x + w * 0.97, base - h * 0.95]]);
};
/** 斜放著的便當：黑色的盒子，一半白飯、一半菜，右上角的標價。 */
const bento: Draw = (pen, x, base, w, h, [rice, main, side]) => {
  pill(pen, '#1d1a19', x, base - h, w, h, h * 0.12);
  fillBox(pen, rice, x + w * 0.05, base - h * 0.9, w * 0.42, h * 0.8);
  circle(pen, '#c8301f', x + w * 0.26, base - h * 0.5, h * 0.09);
  for (const [dx, dy] of [[0.58, 0.68], [0.7, 0.6], [0.62, 0.42], [0.78, 0.4]] as const) {
    circle(pen, main, x + w * dx, base - h * dy, w * 0.085, h * 0.15);
  }
  fillBox(pen, side, x + w * 0.52, base - h * 0.28, w * 0.2, h * 0.17);
  fillBox(pen, '#eac94a', x + w * 0.74, base - h * 0.28, w * 0.2, h * 0.17);
  fillBox(pen, '#fff', x + w * 0.66, base - h * 0.98, w * 0.3, h * 0.24);
  fillBox(pen, '#c8372a', x + w * 0.69, base - h * 0.92, w * 0.2, h * 0.09);
  fade(pen, [[0, 'rgba(255,255,255,.4)'], [0.4, 'rgba(255,255,255,0)']], x, base - h, w, h);
};
/** 袋裝麵包。 */
const bread: Draw = (pen, x, base, w, h, [crust, label, mark]) => {
  fillBox(pen, 'rgba(230,236,238,.55)', x, base - h, w, h);
  circle(pen, crust, x + w / 2, base - h * 0.44, w * 0.43, h * 0.38);
  circle(pen, 'rgba(255,240,200,.55)', x + w * 0.4, base - h * 0.58, w * 0.2, h * 0.12);
  fillBox(pen, label, x + w * 0.2, base - h * 0.98, w * 0.6, h * 0.26);
  fillBox(pen, mark, x + w * 0.28, base - h * 0.9, w * 0.44, h * 0.09);
  stroke(pen, 'rgba(255,255,255,.7)', Math.max(1, w * 0.04), [[x + w * 0.1, base - h * 0.86], [x + w * 0.22, base - h * 0.14]]);
};
/** 有圓頂蓋的甜點杯。 */
const dessert: Draw = (pen, x, base, w, h, [cream, fruit, sauce]) => {
  shape(pen, cream, [[x + w * 0.12, base], [x + w * 0.88, base], [x + w, base - h * 0.62], [x, base - h * 0.62]]);
  fillBox(pen, sauce, x + w * 0.08, base - h * 0.36, w * 0.84, h * 0.13);
  circle(pen, 'rgba(236,240,240,.75)', x + w / 2, base - h * 0.62, w * 0.46, h * 0.36);
  circle(pen, fruit, x + w * 0.5, base - h * 0.74, w * 0.2, h * 0.16);
  round(pen, x + w * 0.04, base - h * 0.62, w * 0.92, h * 0.62);
};
/** 清酒瓶、葡萄酒瓶：長脖子、白標籤上直寫一個詞。 */
const liquor =
  (word?: string): Draw =>
  (pen, x, base, w, h, [glass, label, mark]) => {
    const neck = w * 0.34;
    const left = x + (w - neck) / 2;
    shape(
      pen, glass,
      [
        [x, base], [x, base - h * 0.56], [left, base - h * 0.74], [left, base - h * 0.95], [left + neck, base - h * 0.95], [left + neck, base - h * 0.74],
        [x + w, base - h * 0.56], [x + w, base],
      ],
    );
    fillBox(pen, mark, left - w * 0.03, base - h, neck + w * 0.06, h * 0.12);
    round(pen, x, base - h * 0.56, w, h * 0.56);
    fillBox(pen, label, x + w * 0.1, base - h * 0.48, w * 0.76, h * 0.38);
    if (word === undefined) {
      // 葡萄酒：酒標上一個小徽記、兩行小字。
      circle(pen, mark, x + w * 0.48, base - h * 0.38, w * 0.16, h * 0.05);
      fillBox(pen, mark, x + w * 0.2, base - h * 0.28, w * 0.56, h * 0.03);
      fillBox(pen, '#8a8272', x + w * 0.26, base - h * 0.21, w * 0.44, h * 0.02);
    } else {
      write(pen, word, [x + w * 0.14, base - h * 0.47, w * 0.68, h * 0.36], { color: mark, vertical: true, font: 'mincho' });
    }
  };

// ── 一層一層 ─────────────────────────────────────────────────────────────

/** 一層貨架的背景與擺法；冷藏櫃的層板斜斜的，看得到後面 tiers 排，一排比一排高 rise（英尺）。 */
interface Display {
  readonly px?: number;
  readonly back?: string;
  readonly tiers?: number;
  readonly rise?: number;
}

/** 一層貨架：同一種貨兩三個一起擺，後面還有一排；上面那層板投下影子，下緣是一張一張的價格牌。 */
const row = (seed: number, high: number, products: readonly Product[], { px = 64, back = '#4a463f', tiers = 1, rise = 0.06 }: Display = {}): Row => ({
  high,
  px,
  paint: (pen, w, h) => {
    const rng = createRng(seed);
    const ft = h / high;
    const base = h - RAIL_FT * ft;
    fillBox(pen, back, 0, 0, w, h);
    const variants = products.flatMap(({ colors, ...product }) => colors.map((color) => ({ ...product, color })));
    for (let [x, turn] = [0.01 * ft, 0]; x < w; turn += 1) {
      const { draw, wide, high: tall, color } = variants[(turn * 7 + Math.floor(seed / 3)) % variants.length] ?? {
        draw: box, wide: 0.3, high: 0.5, color: ['#888', '#ccc', '#444'] as const,
      };
      const [itemW, itemH] = [wide * ft, tall * ft];
      const count = Math.max(2, Math.round((0.55 + 0.5 * rng()) / wide));
      const across = count * itemW * 1.04;
      // 由後往前：後面的先畫，再蓋一層陰影。
      for (let tier = tiers; tier >= 0; tier -= 1) {
        for (let item = 0; item < count; item += 1) {
          // 前排偶爾被拿走一個。
          if (tier > 0 || rng() > 0.07) {
            draw(pen, x + item * itemW * 1.04 + (tier > 0 ? itemW * 0.1 : 0), base - tier * rise * ft, itemW * (1 - 0.05 * tier), itemH * (1 - 0.03 * tier), color);
          }
        }
        if (tier > 0) {
          fillBox(pen, tiers > 1 ? 'rgba(34,28,22,.2)' : 'rgba(34,28,22,.5)', x, 0, across, base);
        }
      }
      x += across + 0.035 * ft * rng();
    }
    fade(pen, [[0, 'rgba(20,16,12,.72)'], [1, 'rgba(20,16,12,0)']], 0, 0, w, h * (tiers > 1 ? 0.22 : 0.36));
    fillBox(pen, '#dcdbd4', 0, base, w, h - base);
    fillBox(pen, 'rgba(0,0,0,.25)', 0, h - 0.02 * ft, w, 0.02 * ft);
    for (let x = 0.08 * ft; x < w - 0.2 * ft; x += (0.34 + 0.2 * rng()) * ft) {
      const special = rng() < 0.18;
      fillBox(pen, special ? '#ffd23c' : '#fbfaf6', x, base + 0.02 * ft, 0.24 * ft, 0.1 * ft);
      fillBox(pen, special ? '#c8372a' : '#55524c', x + 0.1 * ft, base + 0.045 * ft, 0.11 * ft, 0.05 * ft);
    }
  },
});

const TEAS: readonly Colors[] = [
  ['#8f9a2e', '#2f7a3a', '#f2f0dc'], ['#a4661f', '#e0a03a', '#6a2f14'], ['#7c8f2c', '#dfe6c2', '#1f5a2c'], ['#b98a3a', '#8a2f22', '#f3e2b0'],
  ['#9aa63a', '#175a3a', '#e8d23c'],
];
const SODAS: readonly Colors[] = [
  ['#33170f', '#c62a22', '#f4efe4'], ['#f08a1e', '#f6c324', '#e4572a'], ['#4d9a3f', '#dbe64a', '#2f7a2f'], ['#cfe4ea', '#f2f6f4', '#3aa0c8'],
  ['#5a2a6a', '#8a4aa8', '#f0e6f4'], ['#e9d23c', '#f7f2d0', '#d8402c'],
];
const WATERS: readonly Colors[] = [['#cfe6ee', '#3a7fc2', '#ffffff'], ['#d9ecf2', '#1f9ac0', '#e6f4f8'], ['#dceef0', '#f1f6f4', '#2f7a4a'], ['#e3eef0', '#2a5fb0', '#dfe9f4']];
const COFFEES: readonly Colors[] = [
  ['#2a1c14', '#c9a24a', '#f3ead2'], ['#1f3f7a', '#f0efe6', '#c8a040'], ['#7a4a2a', '#f0e2c0', '#3a1f12'], ['#e9e4d4', '#8a2f22', '#3a2418'],
  ['#14181c', '#7d8a90', '#e2b13c'],
];
const BEERS: readonly Colors[] = [
  ['#d8d9d6', '#f2f0e6', '#c8372a'], ['#d4a838', '#f5e6b0', '#7a2a1c'], ['#26282c', '#c9a24a', '#e9e4d0'], ['#2c5fa8', '#e6ecf2', '#c9a24a'],
  ['#e6e4da', '#3a7a3f', '#c8372a'],
];
const FRUITS: readonly Colors[] = [
  ['#f4f0e0', '#f2c21c', '#3f8a3a'], ['#f7e6ea', '#e0537a', '#c8203c'], ['#eef2dc', '#8ab43a', '#3f7a2a'], ['#f3ecf6', '#7a4aa0', '#4a2a70'],
  ['#e6f0f4', '#3a9ac0', '#f2c21c'],
];
const SNACKS: readonly Colors[] = [
  ['#e8b21c', '#f8f0d8', '#c8302a'], ['#c8302a', '#ffe9b0', '#6a1a12'], ['#2f7a4a', '#f2f0d8', '#c89a2a'], ['#3a6ab0', '#f4f2e8', '#e0572a'],
  ['#e0702a', '#fff2d8', '#7a2a12'], ['#7a3f8a', '#f0e6f0', '#e8b21c'], ['#f0ece0', '#c8302a', '#ffffff'],
];
const BOXES: readonly Colors[] = [
  ['#7a2f1c', '#f2d8a8', '#c8a040'], ['#c8302a', '#ffffff', '#e8c21c'], ['#f2e6d2', '#5a2f1c', '#b0702a'], ['#2f5f9e', '#e8eef4', '#f0c23c'],
  ['#2f7a4a', '#f4f0dc', '#c8302a'], ['#e87a9a', '#fff0f2', '#b8203c'], ['#26282c', '#c9a24a', '#e8dcc0'],
];
const NOODLES: readonly Colors[] = [
  ['#f4f0e2', '#c8302a', '#f0c23c'], ['#f0ece0', '#2f5f9e', '#f4f4f0'], ['#e8b21c', '#7a2f1c', '#ffe9b0'], ['#c8302a', '#ffe9b0', '#3a1a10'],
  ['#2f7a4a', '#f4f0dc', '#c89a2a'], ['#26282c', '#d8402c', '#f0c23c'],
];
const TUBS: readonly Colors[] = [
  ['#f2f4f4', '#3a8ac0', '#f07a2a'], ['#5ab0a0', '#f4f8f4', '#2a6a60'], ['#f0a0b8', '#fff4f6', '#c84a7a'], ['#f4f2ea', '#5a9a3a', '#e8c21c'],
  ['#3a6ab0', '#e8f0f8', '#ffffff'],
];

const bottles = (colors: readonly Colors[], high = 0.72): Product => ({ draw: bottle, wide: 0.215, high, colors });
const cans = (colors: readonly Colors[], high = 0.41): Product => ({ draw: can, wide: 0.205, high, colors });

/** 飲料冰箱：後面有燈，底是亮的。 */
const LIT: Display = { px: 48, back: '#a9b4b8' };
export const DRINKS = {
  tea: row(11, 0.93, [bottles(TEAS)], LIT),
  soda: row(12, 0.93, [bottles(SODAS)], LIT),
  water: row(13, 0.93, [bottles(WATERS), bottles(TEAS.slice(0, 2))], LIT),
  large: row(14, 1.24, [{ draw: bottle, wide: 0.31, high: 1.01, colors: [...WATERS.slice(0, 2), ...TEAS.slice(0, 3), ...SODAS.slice(0, 2)] }], LIT),
  coffee: row(15, 0.66, [cans(COFFEES, 0.4)], LIT),
  beer: row(16, 0.66, [cans(BEERS, 0.42)], LIT),
  fruit: row(17, 0.66, [cans(FRUITS, 0.42)], LIT),
  milk: row(
    18, 0.86,
    [{
      draw: carton, wide: 0.235, high: 0.64,
      colors: [['#f4f4f0', '#2f5f9e', '#5a9ad0'], ['#f6f2e4', '#c8302a', '#e87a3a'], ['#f2f4ea', '#2f7a4a', '#8ab43a'], ['#fbf6ea', '#e8921c', '#f0c23c']],
    }],
    LIT,
  ),
} as const;

export const SHELVES = {
  chips: row(21, 1.06, [{ draw: bag, wide: 0.52, high: 0.78, colors: SNACKS }]),
  nuts: row(22, 0.86, [{ draw: bag, wide: 0.36, high: 0.56, colors: [...SNACKS].reverse() }]),
  sweets: row(23, 0.74, [{ draw: box, wide: 0.3, high: 0.46, colors: BOXES }, { draw: bag, wide: 0.27, high: 0.44, colors: SNACKS.slice(2, 5) }]),
  noodles: row(24, 0.78, [{ draw: cupNoodle, wide: 0.34, high: 0.42, colors: NOODLES }, { draw: cupNoodle, wide: 0.46, high: 0.33, colors: NOODLES.slice(1, 4) }]),
  cooking: row(25, 0.94, [{ draw: box, wide: 0.36, high: 0.62, colors: BOXES.slice(1, 5) }, { draw: can, wide: 0.24, high: 0.36, colors: COFFEES }, bottles(TEAS, 0.66)]),
  household: row(
    26, 1.06,
    [{ draw: carton, wide: 0.32, high: 0.76, colors: TUBS }, { draw: box, wide: 0.62, high: 0.34, colors: TUBS }, { draw: bottle, wide: 0.27, high: 0.72, colors: TUBS }],
  ),
  bread: row(
    27, 0.82,
    [{
      draw: bread, wide: 0.42, high: 0.42,
      colors: [['#c8842e', '#f4e2b0', '#8a3a1c'], ['#d9a24a', '#fff4f0', '#c8302a'], ['#a86428', '#f0ead8', '#2f5f9e'], ['#e0b45a', '#e8f0dc', '#2f7a4a']],
    }],
  ),
  sake: row(28, 1.42, [
    { draw: liquor('純米'), wide: 0.33, high: 1.2, colors: [['#2f4a34', '#f4f0e2', '#1f1a16'], ['#6a4022', '#f2ead2', '#8a1f16']] },
    { draw: liquor('大吟醸'), wide: 0.27, high: 1, colors: [['#8fb4bc', '#fbfaf4', '#1f3a6a'], ['#26282c', '#d8b45a', '#1f1a16']] },
    { draw: liquor('梅酒'), wide: 0.29, high: 0.94, colors: [['#c88a2a', '#f8f0d0', '#2f7a3a']] },
  ]),
  wine: row(
    29, 1.18,
    [
      { draw: liquor(), wide: 0.25, high: 0.98, colors: [['#2a1418', '#f2ead8', '#7a1a26'], ['#1f2a20', '#e8dcc0', '#3a4a7a'], ['#2a1a1a', '#1f1c1a', '#c9a24a']] },
      { draw: liquor(), wide: 0.25, high: 0.98, colors: [['#8a9a4a', '#f8f4e2', '#3a5a2a'], ['#d8b27a', '#f8f0dc', '#b0522a']] },
    ],
  ),
} as const;

/** 冷藏的開放櫃：層板斜斜的，後面兩排都看得到；燈在層板底下，底是亮的。 */
const COOL: Display = { px: 60, back: '#dfe3e2', tiers: 2, rise: 0.2 };
export const CHILLED = {
  rice: row(
    31, 0.94,
    [{
      draw: onigiri, wide: 0.4, high: 0.4,
      colors: [['', '#c8302a', '#fff'], ['', '#e8921c', '#5a2a12'], ['', '#2f7a4a', '#fff'], ['', '#3a6ab0', '#fff'], ['', '#f4ecd4', '#7a2f1c'], ['', '#8a4a9a', '#fff']],
    }],
    COOL,
  ),
  bento: row(
    32, 1.02,
    [{
      draw: bento, wide: 0.86, high: 0.5,
      colors: [['#f8f6ee', '#a85a24', '#5a9a3a'], ['#f8f6ee', '#c8782a', '#c8302a'], ['#f0d890', '#8a3f1c', '#5a9a3a'], ['#f8f6ee', '#e0a03a', '#3f7a2a']],
    }],
    COOL,
  ),
  sandwich: row(
    33, 0.94,
    [{
      draw: sandwich, wide: 0.5, high: 0.44,
      colors: [['#f6ecd4', '#f2b92c', '#e07a7a'], ['#f4e8cc', '#6aa03a', '#d8543c'], ['#e2bd7c', '#f4f0e0', '#9a4a24'], ['#f8f0dc', '#e8c83c', '#5f9a34']],
    }],
    COOL,
  ),
  dessert: row(
    34, 0.82,
    [{
      draw: dessert, wide: 0.36, high: 0.38,
      colors: [
        ['#f8e2a0', '#d8302a', '#8a4a1c'], ['#fbf4ea', '#e0405a', '#f08a9a'], ['#5a3420', '#f8f0e0', '#2a1710'], ['#f0cf78', '#e89a2a', '#c87a1c'],
        ['#c4d888', '#5a9a3a', '#4a7a2a'],
      ],
    }],
    COOL,
  ),
  salad: row(
    35, 0.88,
    [{ draw: bento, wide: 0.62, high: 0.44, colors: [['#8ab04a', '#d8402c', '#f0e8c8'], ['#a8c05a', '#e8a03a', '#7a9a3a'], ['#e8dcb0', '#c86a3a', '#6a9a3a']] }],
    COOL,
  ),
} as const;
