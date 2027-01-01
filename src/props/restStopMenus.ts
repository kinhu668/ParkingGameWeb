// 5-7 休息站屋裡的牌面：餐廳上面一塊一塊的菜單燈箱（畫出來的料理）、食券機、吊牌、海報、土產。菜名是普通的菜名，沒有店名。
import { createRng } from '../core/rng';
import { circle, fade, pill, shape, stroke, type Art } from './hinodeMartSigns';
import { fillBox, write, type Pen, type SignPainter } from './japanSigns';

const [INK, WHITE, RED] = ['#241a14', '#ffffff', '#cf2a1c'] as const;

// ── 料理 ─────────────────────────────────────────────────────────────────

/** 從斜上方看的一碗：碗的外側、碗口、湯。 */
function bowl(pen: Pen, x: number, y: number, r: number, skin: string, inside: string): void {
  circle(pen, 'rgba(20,10,4,.35)', x, y + r * 0.5, r * 0.96, r * 0.4);
  shape(pen, skin, [[x - r, y - r * 0.06], [x + r, y - r * 0.06], [x + r * 0.5, y + r * 0.72], [x - r * 0.5, y + r * 0.72]]);
  circle(pen, skin, x, y - r * 0.06, r, r * 0.5);
  circle(pen, '#f6efe0', x, y - r * 0.08, r * 0.95, r * 0.45);
  circle(pen, inside, x, y - r * 0.05, r * 0.85, r * 0.37);
}
/** 半顆溏心蛋。 */
const egg: Art = (pen, x, y, r) => {
  circle(pen, '#fffaf0', x, y, r, r * 0.72);
  circle(pen, '#f0921c', x, y, r * 0.52, r * 0.38);
};
const noodles = (pen: Pen, x: number, y: number, r: number, color: string): void => {
  for (let row = 0; row < 5; row += 1) {
    const dy = (row - 2) * r * 0.09;
    stroke(pen, color, r * 0.055, [-0.6, -0.3, 0, 0.3, 0.6].map((dx, step) => [x + dx * r, y + dy + (step % 2 === 0 ? 0.05 : -0.05) * r]));
  }
};
const leaves = (pen: Pen, x: number, y: number, r: number, color: string, count: number, seed: number): void => {
  const rng = createRng(seed);
  for (let index = 0; index < count; index += 1) {
    circle(pen, color, x + (rng() - 0.5) * r * 1.1, y + (rng() - 0.5) * r * 0.42, r * 0.07, r * 0.05);
  }
};

const ramen: Art = (pen, x, y, r) => {
  bowl(pen, x, y, r, '#b4261a', '#a8602a');
  noodles(pen, x, y, r, '#f4d27a');
  circle(pen, '#c88a6a', x - r * 0.36, y - r * 0.12, r * 0.3, r * 0.17);
  circle(pen, '#e8c4a8', x - r * 0.34, y - r * 0.13, r * 0.16, r * 0.09);
  egg(pen, x + r * 0.2, y - r * 0.18, r * 0.18);
  shape(pen, '#1c2a20', [[x + r * 0.42, y - r * 0.5], [x + r * 0.78, y - r * 0.42], [x + r * 0.7, y + r * 0.02], [x + r * 0.36, y - r * 0.06]]);
  leaves(pen, x, y + r * 0.06, r, '#6ab83a', 12, 11);
};
const udon: Art = (pen, x, y, r) => {
  bowl(pen, x, y, r, '#2f4a78', '#d8a85a');
  noodles(pen, x, y, r, '#fbf3de');
  shape(pen, '#e0a24a', [[x - r * 0.62, y - r * 0.24], [x + r * 0.02, y - r * 0.34], [x + r * 0.1, y + r * 0.02], [x - r * 0.52, y + r * 0.1]]);
  circle(pen, '#f8c8d0', x + r * 0.4, y - r * 0.16, r * 0.15, r * 0.1);
  leaves(pen, x + r * 0.2, y + r * 0.1, r * 0.8, '#5aa83a', 9, 12);
};
/** 蓋飯：先鋪飯，再放料。 */
const onRice =
  (skin: string, top: (pen: Pen, x: number, y: number, r: number) => void): Art =>
  (pen, x, y, r) => {
    bowl(pen, x, y, r, skin, '#fbf8ee');
    top(pen, x, y - r * 0.1, r);
  };
const cutlet = onRice('#26282c', (pen, x, y, r) => {
  circle(pen, '#f2c23a', x, y, r * 0.74, r * 0.3);
  for (let slice = 0; slice < 5; slice += 1) {
    pill(pen, '#b4682a', x - r * 0.56 + slice * r * 0.23, y - r * 0.24, r * 0.2, r * 0.42, r * 0.06);
    fillBox(pen, '#f4dcb0', x - r * 0.53 + slice * r * 0.23, y - r * 0.02, r * 0.13, r * 0.09);
  }
  leaves(pen, x, y, r * 0.9, '#5aa83a', 7, 13);
});
/** 鮪魚、鮭魚與花枝。 */
const SASHIMI = [
  [-0.42, -0.08, '#d8402c'], [-0.12, -0.16, '#f08a4a'], [0.2, -0.12, '#d8402c'], [0.48, -0.02, '#f6e2d0'], [-0.2, 0.12, '#f08a4a'], [0.16, 0.13, '#f6e2d0'],
] as const;
const seafood = onRice('#7a2018', (pen, x, y, r) => {
  for (const [dx, dy, color] of SASHIMI) {
    circle(pen, color, x + r * dx, y + r * dy, r * 0.21, r * 0.11);
  }
  circle(pen, '#e8501c', x + r * 0.02, y - r * 0.02, r * 0.13, r * 0.09);
  leaves(pen, x + r * 0.1, y, r * 0.7, '#3f8a2a', 5, 14);
});
const curry: Art = (pen, x, y, r) => {
  circle(pen, 'rgba(20,10,4,.35)', x, y + r * 0.2, r * 1.06, r * 0.5);
  circle(pen, '#f4f1e8', x, y, r * 1.05, r * 0.5);
  circle(pen, '#fdfbf2', x - r * 0.36, y - r * 0.04, r * 0.5, r * 0.32);
  circle(pen, '#8a4a16', x + r * 0.3, y + r * 0.02, r * 0.62, r * 0.34);
  for (const [dx, dy, color] of [[0.1, -0.08, '#d87a2a'], [0.42, 0.1, '#e8c05a'], [0.6, -0.08, '#d87a2a'], [0.3, 0.16, '#6a3410']] as const) {
    circle(pen, color, x + r * dx, y + r * dy, r * 0.11, r * 0.08);
  }
  circle(pen, '#d8301c', x - r * 0.72, y + r * 0.08, r * 0.12, r * 0.08);
};
/** 定食：托盤上一盤炸雞、一碗飯、一碗湯。 */
const setMeal: Art = (pen, x, y, r) => {
  shape(pen, '#3a2018', [[x - r * 1.05, y - r * 0.34], [x + r * 1.05, y - r * 0.34], [x + r * 1.18, y + r * 0.62], [x - r * 1.18, y + r * 0.62]]);
  circle(pen, '#f4f1e8', x + r * 0.05, y - r * 0.02, r * 0.66, r * 0.28);
  for (const [dx, dy] of [[-0.24, -0.04], [0.02, -0.12], [0.24, -0.02], [0, 0.06]] as const) {
    circle(pen, '#b8641c', x + r * (dx + 0.05), y + r * dy, r * 0.17, r * 0.12);
  }
  leaves(pen, x + r * 0.46, y - r * 0.02, r * 0.4, '#7ac04a', 8, 15);
  for (const [dx, skin, inside] of [[-0.68, '#2f4a78', '#fdfbf2'], [0.72, '#7a2018', '#b87a3a']] as const) {
    circle(pen, skin, x + r * dx, y + r * 0.36, r * 0.32, r * 0.2);
    circle(pen, inside, x + r * dx, y + r * 0.32, r * 0.26, r * 0.13);
  }
};

/** 一塊菜單燈箱：上面一條菜別，下面三道菜，各有名字與價錢。 */
const board =
  (title: string, head: string, bg: readonly [string, string], ink: string, dishes: readonly (readonly [Art, string, string])[]): SignPainter =>
  (pen, w, h) => {
    fade(pen, [[0, bg[0]], [1, bg[1]]], 0, 0, w, h);
    fillBox(pen, head, 0, 0, w, h * 0.2);
    write(pen, title, [w * 0.06, h * 0.025, w * 0.88, h * 0.155]);
    dishes.forEach(([art, name, price], index) => {
      const x = w * ((index + 0.5) / dishes.length);
      art(pen, x, h * 0.46, (w / dishes.length) * 0.42);
      write(pen, name, [x - w * 0.15, h * 0.67, w * 0.3, h * 0.13], { color: ink, weight: 700 });
      write(pen, price, [x - w * 0.12, h * 0.81, w * 0.24, h * 0.14], { color: ink === WHITE ? '#ffd84a' : RED });
    });
  };
export const MENU_BOARDS: readonly SignPainter[] = [
  board('ラーメン', '#b4261a', ['#fbeed2', '#f0d8a4'], INK, [[ramen, '醤油', '¥750'], [ramen, '味噌', '¥820'], [ramen, '塩', '¥750']]),
  board('カレー', '#7a4412', ['#fff4d4', '#f4d078'], INK, [[curry, 'カレー', '¥680'], [curry, 'カツカレー', '¥920']]),
  board('丼', '#1f2a44', ['#2a3450', '#161c2c'], WHITE, [[cutlet, 'かつ丼', '¥880'], [seafood, '海鮮丼', '¥1,280']]),
  board('うどん・そば', '#2a5a3a', ['#f6f2e2', '#dfe6c8'], INK, [[udon, 'きつね', '¥560'], [udon, '天ぷら', '¥720'], [udon, '月見', '¥600']]),
  board('定食', '#a83a16', ['#fdf0dc', '#f2d2a0'], INK, [[setMeal, 'から揚げ', '¥900'], [setMeal, '生姜焼き', '¥950']]),
];

/** 食券機：上面兩排大張的照片，下面一格一格的按鈕，右邊收錢。 */
export const ticketMachine: SignPainter = (pen, w, h) => {
  fillBox(pen, '#e4e2da', 0, 0, w, h);
  fillBox(pen, '#c8321e', 0, 0, w, h * 0.1);
  write(pen, '食券', [w * 0.24, h * 0.008, w * 0.52, h * 0.085]);
  const photos = [ramen, curry, cutlet, udon, setMeal, seafood];
  photos.forEach((art, index) => {
    const [x, y] = [w * (0.04 + 0.315 * (index % 3)), h * (0.115 + 0.115 * Math.floor(index / 3))];
    fillBox(pen, index % 2 === 0 ? '#fff4dc' : '#fbe2b4', x, y, w * 0.29, h * 0.105);
    art(pen, x + w * 0.145, y + h * 0.042, w * 0.1);
    fillBox(pen, RED, x, y + h * 0.085, w * 0.29, h * 0.02);
  });
  const tones = ['#f4c83a', '#f08a3a', '#e8e4d4', '#8ac05a', '#6ab0e0', '#e87a8a'];
  for (let button = 0; button < 30; button += 1) {
    const [x, y] = [w * (0.04 + 0.188 * (button % 5)), h * (0.355 + 0.052 * Math.floor(button / 5))];
    fillBox(pen, tones[Math.floor(button / 5)] ?? WHITE, x, y, w * 0.17, h * 0.042);
    fillBox(pen, 'rgba(40,24,12,.7)', x + w * 0.02, y + h * 0.009, w * 0.13, h * 0.011);
    fillBox(pen, 'rgba(40,24,12,.55)', x + w * 0.06, y + h * 0.025, w * 0.09, h * 0.009);
  }
  fillBox(pen, '#9aa0a2', w * 0.04, h * 0.69, w * 0.92, h * 0.13);
  fillBox(pen, '#16181a', w * 0.1, h * 0.72, w * 0.36, h * 0.022);
  fillBox(pen, '#16181a', w * 0.62, h * 0.71, w * 0.05, h * 0.05);
  fillBox(pen, '#3aff7a', w * 0.1, h * 0.755, w * 0.36, h * 0.012);
  fillBox(pen, '#ff5a2a', w * 0.74, h * 0.72, w * 0.18, h * 0.035);
  fillBox(pen, '#2a2c2e', w * 0.18, h * 0.86, w * 0.5, h * 0.075);
};

// ── 吊牌與海報 ───────────────────────────────────────────────────────────

/** 吊在櫃檯上面的小燈箱：注文口、受取口、返却口。 */
export const counterSign =
  (text: string, bg: string): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, bg, 0, 0, w, h);
    write(pen, text, [w * 0.08, h * 0.12, w * 0.84, h * 0.76]);
  };
/** 天氣圖上的那座島：在畫面裡的比例。 */
const ISLAND = [[0.24, 0.92], [0.3, 0.6], [0.48, 0.48], [0.58, 0.24], [0.72, 0.3], [0.62, 0.56], [0.44, 0.74], [0.34, 0.94]] as const;
/** 牆上的電視：深夜的天氣預報。 */
export const weather: SignPainter = (pen, w, h) => {
  fade(pen, [[0, '#1f5a9a'], [1, '#0f2f5a']], 0, 0, w, h);
  fillBox(pen, '#0a1f3c', 0, 0, w, h * 0.17);
  write(pen, 'あすの天気', [w * 0.05, h * 0.025, w * 0.42, h * 0.12]);
  shape(pen, '#4a9a5a', ISLAND.map(([x, y]) => [w * x, h * y]));
  for (const [x, y, sunny] of [[0.32, 0.68, true], [0.5, 0.52, true], [0.64, 0.34, false]] as const) {
    circle(pen, sunny ? '#ffb02a' : '#e8eef4', w * x, h * y, h * 0.075);
    write(pen, sunny ? '9' : '6', [w * (x + 0.06), h * (y - 0.07), w * 0.06, h * 0.14], { color: '#ffe26a' });
  }
};
/** 餐廳牆上的海報：季節的料理。 */
export const mealPoster: SignPainter = (pen, w, h) => {
  fade(pen, [[0, '#f8e4c0'], [1, '#e2a24a']], 0, 0, w, h);
  write(pen, '冬の味覚', [w * 0.1, h * 0.04, w * 0.8, h * 0.13], { color: RED });
  write(pen, '味噌ラーメン', [w * 0.08, h * 0.18, w * 0.84, h * 0.11], { color: INK });
  ramen(pen, w * 0.5, h * 0.56, w * 0.42);
  pill(pen, RED, w * 0.5, h * 0.8, w * 0.44, h * 0.14, h * 0.03);
  write(pen, '¥820', [w * 0.54, h * 0.81, w * 0.36, h * 0.12]);
};
/** 休息站的觀光海報：海灣、大橋、夜景。 */
export const bayPoster: SignPainter = (pen, w, h) => {
  fade(pen, [[0, '#0f1c44'], [0.5, '#e0784a'], [0.62, '#f4c06a'], [0.63, '#1f3a5c'], [1, '#0a1428']], 0, 0, w, h);
  stroke(pen, '#141a2a', w * 0.03, [[w * 0.2, h * 0.66], [w * 0.2, h * 0.34]]);
  stroke(pen, '#141a2a', w * 0.03, [[w * 0.74, h * 0.66], [w * 0.74, h * 0.34]]);
  stroke(pen, '#141a2a', w * 0.014, [[0, h * 0.5], [w * 0.2, h * 0.35], [w * 0.47, h * 0.55], [w * 0.74, h * 0.35], [w, h * 0.5]]);
  stroke(pen, '#141a2a', w * 0.026, [[0, h * 0.59], [w, h * 0.59]]);
  write(pen, '東湾の夜', [w * 0.1, h * 0.06, w * 0.8, h * 0.15]);
  write(pen, '湾岸さんぽ', [w * 0.2, h * 0.8, w * 0.6, h * 0.09], { color: '#ffd88a' });
};

// ── 土產 ─────────────────────────────────────────────────────────────────

/** 一條一條疊著的禮盒正面：包裝紙的顏色、中間一塊名條。一格是一盒，橫四盒、直兩盒。 */
export const GIFTS = { wide: 0.86, high: 0.36, columns: 4, rows: 2 } as const;
export const gifts: SignPainter = (pen, w, h) => {
  const wraps = [
    ['#a8281c', '#f4dca0', '饅頭'], ['#f4efe2', '#2f5a8a', '海苔'], ['#2f5a3a', '#f0e2b0', 'お茶'], ['#e8b03a', '#7a2418', 'カステラ'],
    ['#2f3f78', '#f0f0ea', 'せんべい'], ['#f2d8dc', '#b83a5a', 'もち'], ['#6a4028', '#f4e4c4', '羊かん'], ['#7ab0c8', '#1f3a5a', 'クッキー'],
  ] as const;
  const [wide, high] = [w / GIFTS.columns, h / GIFTS.rows];
  wraps.forEach(([paper, band, name], index) => {
    const [x, y] = [(index % GIFTS.columns) * wide, Math.floor(index / GIFTS.columns) * high];
    fillBox(pen, '#2a2018', x, y, wide, high);
    fillBox(pen, paper, x + wide * 0.02, y + high * 0.05, wide * 0.96, high * 0.92);
    fillBox(pen, band, x + wide * 0.22, y + high * 0.14, wide * 0.56, high * 0.72);
    write(pen, name, [x + wide * 0.25, y + high * 0.2, wide * 0.5, high * 0.6], { color: paper });
    fillBox(pen, 'rgba(255,255,255,.25)', x + wide * 0.02, y + high * 0.05, wide * 0.96, high * 0.08);
  });
};
/** 吊在店裡的布條：おみやげ。 */
export const giftBanner: SignPainter = (pen, w, h) => {
  fillBox(pen, '#b4261a', 0, 0, w, h);
  for (let index = 0; index < 9; index += 1) {
    circle(pen, 'rgba(255,220,150,.2)', w * (index / 8), h * (index % 2), h * 0.5);
  }
  write(pen, 'おみやげ', [w * 0.14, h * 0.1, w * 0.72, h * 0.78], { color: '#fff2d0' });
};
/** 地板：一塊一塊的磚，燈在上面拖著淡淡的倒影；warm 是餐廳的木紋色。 */
export const floorOf =
  (feet: readonly [wide: number, deep: number], tone: readonly [number, number, number], lamps: readonly number[], seed: number): SignPainter =>
  (pen, w, h) => {
    const rng = createRng(seed);
    const ft = w / feet[0];
    fillBox(pen, `rgb(${tone.map((channel) => channel * 0.82).join()})`, 0, 0, w, h);
    for (let z = 0; z < feet[1]; z += 1.5) {
      for (let x = 0; x < feet[0]; x += 1.5) {
        const shift = 0.94 + 0.1 * rng();
        fillBox(pen, `rgb(${tone.map((channel) => channel * shift).join()})`, x * ft + 0.5, z * ft + 0.5, 1.5 * ft - 1, 1.5 * ft - 1);
      }
    }
    for (const lamp of lamps) {
      fade(pen, [[0, 'rgba(255,248,230,0)'], [0.5, 'rgba(255,248,230,.55)'], [1, 'rgba(255,248,230,0)']], 0, (lamp - 1.6) * ft, w, 3.2 * ft);
    }
  };
