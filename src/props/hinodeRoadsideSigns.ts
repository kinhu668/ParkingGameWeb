// 5-1 縣道邊的牌面：高招牌的燈箱、旗子、站牌與時刻表、藍色的路標；每一個都是畫在畫布上的函式（japanSigns.ts）。地名與店名都是虛構的。
import { CREAM, INDIGO, VERMILION, bun, circle, cup, fade, pill, riceBall, shape, stroke, sunrise, type Art } from './hinodeMartSigns';
import { fillBox, write, type Pen, type SignPainter } from './japanSigns';

/** 曬了幾年的牌面：上緣泛白、下緣積灰。 */
const weathered = (pen: Pen, w: number, h: number): void => fade(
  pen, [[0, 'rgba(255,255,255,.1)'], [0.35, 'rgba(255,255,255,0)'], [0.8, 'rgba(60,50,40,0)'], [1, 'rgba(60,50,40,.16)']], 0, 0, w, h,
);

// ── 高招牌 ───────────────────────────────────────────────────────────────

export const pylonLogo: SignPainter = (pen, w, h) => {
  fillBox(pen, INDIGO, 0, 0, w, h);
  sunrise(pen, w / 2, h * 0.42, w * 0.2);
  write(pen, 'ひのでマート', [w * 0.05, h * 0.47, w * 0.9, h * 0.21]);
  fillBox(pen, CREAM, 0, h * 0.73, w, h * 0.04);
  fillBox(pen, VERMILION, 0, h * 0.77, w, h * 0.23);
  write(pen, '24時間営業', [w * 0.09, h * 0.795, w * 0.82, h * 0.18]);
  // 兩塊壓克力板的接縫。
  fillBox(pen, 'rgba(0,0,0,.18)', w * 0.498, 0, Math.max(1, w * 0.004), h);
  weathered(pen, w, h);
};
export const pylonParking: SignPainter = (pen, w, h) => {
  fillBox(pen, '#eeece3', 0, 0, w, h);
  pill(pen, '#2a63ab', w * 0.045, h * 0.13, h * 0.74, h * 0.74, h * 0.09);
  write(pen, 'P', [w * 0.045, h * 0.16, h * 0.74, h * 0.7]);
  write(pen, '大型車', [w * 0.36, h * 0.2, w * 0.4, h * 0.6], { color: '#2a2a2a', weight: 800 });
  write(pen, 'OK', [w * 0.78, h * 0.2, w * 0.18, h * 0.6], { color: VERMILION });
  weathered(pen, w, h);
};

// ── 旗子 ─────────────────────────────────────────────────────────────────

/** 爆炸形的「NEW!」。 */
const burst: Art = (pen, x, y, r) => {
  shape(pen, '#d8402c', Array.from({ length: 24 }, (_, index) => {
    const [angle, out] = [(index / 24) * Math.PI * 2, r * (index % 2 === 0 ? 1.12 : 0.84)];
    return [x + Math.cos(angle) * out, y + Math.sin(angle) * out] as const;
  }));
  write(pen, 'NEW!', [x - r * 0.7, y - r * 0.4, r * 1.4, r * 0.8]);
};
/** 甜筒。 */
const cone: Art = (pen, x, y, r) => {
  shape(pen, '#e0a458', [[x - r * 0.46, y - r * 0.02], [x + r * 0.46, y - r * 0.02], [x, y + r]]);
  stroke(pen, '#b97f38', r * 0.05, [[x - r * 0.3, y + r * 0.05], [x + r * 0.16, y + r * 0.62]]);
  stroke(pen, '#b97f38', r * 0.05, [[x + r * 0.3, y + r * 0.05], [x - r * 0.16, y + r * 0.62]]);
  for (const [up, wide] of [[0.02, 0.56], [0.3, 0.44], [0.55, 0.28]] as const) {
    circle(pen, '#fffaf0', x, y - r * up, r * wide, r * 0.24);
    circle(pen, '#ead9be', x + r * wide * 0.4, y - r * (up - 0.09), r * wide * 0.42, r * 0.07);
  }
  shape(pen, '#fffaf0', [[x - r * 0.14, y - r * 0.68], [x + r * 0.16, y - r * 0.68], [x + r * 0.06, y - r * 0.98]]);
};
/** 日之丸便當。 */
const lunchBox: Art = (pen, x, y, r) => {
  pill(pen, '#26201c', x - r, y - r * 0.66, r * 2, r * 1.32, r * 0.16);
  fillBox(pen, '#fffdf4', x - r * 0.88, y - r * 0.54, r * 0.92, r * 1.08);
  circle(pen, '#d13a2e', x - r * 0.42, y, r * 0.17);
  fillBox(pen, '#6fa03c', x + r * 0.12, y - r * 0.54, r * 0.76, r * 0.36);
  fillBox(pen, '#e8b73c', x + r * 0.12, y - r * 0.12, r * 0.36, r * 0.66);
  circle(pen, '#c9682c', x + r * 0.7, y + r * 0.2, r * 0.19, r * 0.3);
};
/** 一芯二葉。 */
const teaLeaf: Art = (pen, x, y, r) => {
  stroke(pen, '#3f6f26', r * 0.09, [[x, y + r * 0.95], [x, y - r * 0.2]]);
  for (const [side, tone] of [[-1, '#4f8a2c'], [1, '#6aa53a']] as const) {
    shape(
      pen, tone,
      [[x, y + r * 0.42], [x + side * r * 0.3, y - r * 0.14], [x + side * r * 0.86, y - r * 0.5], [x + side * r * 0.72, y + r * 0.08], [x + side * r * 0.36, y + r * 0.38]],
    );
  }
  shape(pen, '#8cbf4f', [[x, y + r * 0.1], [x - r * 0.17, y - r * 0.4], [x, y - r * 0.95], [x + r * 0.17, y - r * 0.4]]);
};

interface Banner {
  /** 大字；small 是上面那一行小的。 */
  readonly words: string;
  readonly small?: string;
  /** 布的顏色，由上到下。 */
  readonly ground: readonly [string, string];
  readonly ink: string;
  readonly rim: string;
  readonly art: Art;
  /** 小圖後面的圓。 */
  readonly plate: string;
}

const banner =
  ({ words, small, ground, ink, rim, art, plate }: Banner): SignPainter =>
  (pen, w, h) => {
    fade(pen, [[0, ground[0]], [1, ground[1]]], 0, 0, w, h);
    circle(pen, 'rgba(255,255,255,.16)', w * 0.5, h * 0.3, w * 0.72);
    const from = small === undefined ? 0.035 : 0.245;
    if (small !== undefined) {
      write(pen, small, [w * 0.3, h * 0.03, w * 0.4, h * 0.2], { color: ink, vertical: true });
    }
    write(pen, words, [w * 0.1, h * from, w * 0.8, h * (0.75 - from)], { color: ink, vertical: true, outline: rim, outlineWidth: 0.17 });
    circle(pen, plate, w / 2, h * 0.875, w * 0.41);
    art(pen, w / 2, h * 0.875, w * 0.27);
    // 車縫的邊，下襬髒一點。
    for (const x of [0, w * 0.97]) {
      fillBox(pen, 'rgba(0,0,0,.12)', x, 0, w * 0.03, h);
    }
    fade(pen, [[0, 'rgba(70,55,40,0)'], [1, 'rgba(70,55,40,.2)']], 0, h * 0.8, w, h * 0.2);
  };

/** 七面旗子，由西到東。 */
export const BANNERS: readonly SignPainter[] = [
  banner({ words: 'おにぎり', ground: ['#d8402c', '#c23324'], ink: '#fff', rim: '#8f1f17', art: riceBall, plate: '#f3d9a0' }),
  banner({ words: '新発売', ground: ['#f6ca3c', '#eeb728'], ink: '#c22d1f', rim: '#fff6dc', art: burst, plate: '#fff6dc' }),
  banner({ words: '珈琲', small: '淹れたて', ground: ['#5f3e2c', '#4a2d1e'], ink: '#ffe9c8', rim: '#2c180e', art: cup, plate: '#8a5c40' }),
  banner({ words: '肉まん', ground: ['#e98a2a', '#dc7418'], ink: '#fff', rim: '#a24a0c', art: bun, plate: '#b8541a' }),
  banner({ words: 'アイス', ground: ['#4a9cd2', '#2f80bd'], ink: '#fff', rim: '#1b5488', art: cone, plate: '#d3e8f3' }),
  banner({ words: 'お弁当', ground: ['#35804f', '#28693f'], ink: '#fff', rim: '#164428', art: lunchBox, plate: '#f3e7c4' }),
  banner({ words: 'お茶', ground: ['#7ca53e', '#5f8a2e'], ink: '#fff', rim: '#34561a', art: teaLeaf, plate: '#f1f0d6' }),
];

// ── 站牌 ─────────────────────────────────────────────────────────────────

/** 圓的站牌（形狀自己是圓的，畫滿整塊就好）。 */
export const busStop: SignPainter = (pen, w, h) => {
  fillBox(pen, '#c9382b', 0, 0, w, h);
  circle(pen, '#efece1', w / 2, h / 2, w * 0.405);
  write(pen, 'バスのりば', [w * 0.27, h * 0.17, w * 0.46, h * 0.14], { color: '#c9382b', weight: 800 });
  write(pen, '茶畑前', [w * 0.12, h * 0.33, w * 0.76, h * 0.29], { color: '#23262a' });
  write(pen, 'Chabatake-mae', [w * 0.22, h * 0.64, w * 0.56, h * 0.1], { color: '#23262a', weight: 600 });
  fillBox(pen, '#2f5f9a', w * 0.24, h * 0.77, w * 0.52, h * 0.03);
  weathered(pen, w, h);
};

/** 鄉下的班次：幾點、平日幾分、假日幾分。 */
const BUSES = [
  ['6', '48', ''], ['7', '15 42', '32'], ['8', '20', '20'], ['9', '35', ''], ['11', '05', '05'], ['13', '10', '10'],
  ['15', '25', '25'], ['16', '40', ''], ['17', '15 50', '30'], ['18', '32', ''], ['19', '20', ''],
] as const;
export const timetable: SignPainter = (pen, w, h) => {
  fillBox(pen, '#efece1', 0, 0, w, h);
  fillBox(pen, '#2f5f9a', 0, 0, w, h * 0.15);
  write(pen, '茶畑前', [w * 0.05, h * 0.025, w * 0.5, h * 0.1]);
  write(pen, '時刻表', [w * 0.62, h * 0.045, w * 0.32, h * 0.065], { weight: 600 });
  ['時', '平日', '土日祝'].forEach(
    (head, column) => write(
      pen, head, [w * ([0.04, 0.24, 0.63][column] ?? 0), h * 0.17, w * 0.32 * (column === 0 ? 0.45 : 1), h * 0.055],
      { color: ['#23262a', '#23262a', '#c9382b'][column] ?? '#000', weight: 700 },
    ),
  );
  BUSES.forEach(([hour, weekday, holiday], row) => {
    const y = h * (0.235 + 0.06 * row);
    if (row % 2 === 0) {
      fillBox(pen, '#dfe5e4', 0, y, w, h * 0.06);
    }
    [hour, weekday, holiday].forEach((minutes, column) => {
      if (minutes !== '') {
        write(
          pen, minutes, [w * ([0.04, 0.24, 0.63][column] ?? 0), y + h * 0.004, w * 0.32 * (column === 0 ? 0.45 : 1), h * 0.055],
          { color: column === 2 ? '#c9382b' : '#23262a', weight: column === 0 ? 800 : 500 },
        );
      }
    });
  });
  fillBox(pen, '#8d9494', w * 0.21, h * 0.16, Math.max(1, w * 0.008), h * 0.74);
  write(pen, '時刻は道路の混雑で遅れることがあります', [w * 0.05, h * 0.92, w * 0.9, h * 0.045], { color: '#4a4d50', weight: 500 });
  weathered(pen, w, h);
};

// ── 路標 ─────────────────────────────────────────────────────────────────

/** 方面及方向的藍色路標：直走進市街、左轉往富士山。 */
export const guideSign: SignPainter = (pen, w, h) => {
  const white = '#f2f3ee';
  pill(pen, white, 0, 0, w, h, h * 0.07);
  pill(pen, '#1b4d97', h * 0.018, h * 0.018, w - h * 0.036, h * 0.964, h * 0.058);
  [pen.strokeStyle, pen.lineWidth] = [white, h * 0.018];
  pen.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.9);
  // 箭頭：直的一條往上，左邊岔出去一條。
  const [x, y, thick] = [w * 0.52, h * 0.66, h * 0.1];
  fillBox(pen, white, x - thick / 2, h * 0.24, thick, h * 0.66);
  shape(pen, white, [[x, h * 0.1], [x + h * 0.125, h * 0.27], [x - h * 0.125, h * 0.27]]);
  fillBox(pen, white, w * 0.17, y - thick / 2, x - w * 0.17, thick);
  shape(pen, white, [[w * 0.075, y], [w * 0.185, y - h * 0.125], [w * 0.185, y + h * 0.125]]);
  const name = (words: string, latin: string, left: number, top: number, wide: number): void => {
    write(pen, words, [left, top, wide, h * 0.24], { color: white, weight: 700 });
    write(pen, latin, [left, top + h * 0.24, wide, h * 0.12], { color: white, weight: 600 });
  };
  name('富士山', 'Mt. Fuji', w * 0.08, h * 0.12, w * 0.32);
  name('市街', 'City', w * 0.65, h * 0.14, w * 0.26);
  write(pen, '12km', [w * 0.65, h * 0.6, w * 0.26, h * 0.2], { color: white, weight: 700 });
  weathered(pen, w, h);
};
