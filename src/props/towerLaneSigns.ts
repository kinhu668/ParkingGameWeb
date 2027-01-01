// 5-6 窄巷兩側（towerWest*.ts、towerEast*.ts）的招牌、鐵捲門、牆上褪色的大字、門口的貼紙：每一塊是畫在畫布上的函式（japanSigns.ts）。
// 沒有店名，只寫行業。
import { createRng } from '../core/rng';
import { circle, cup, fade, pill, shape, stroke, type Art } from './hinodeMartSigns';
import { fillBox, write, type Lettering, type Pen, type SignPainter } from './japanSigns';
import { spread } from './neonSigns';

const rgba = (rgb: string, alpha: number): string => `rgba(${rgb},${alpha.toFixed(3)})`;

/** 掛了三十年：曬淡的一塊一塊、從上緣流下來的雨痕、底邊積的灰。 */
export function weather(pen: Pen, w: number, h: number, seed: number, much = 1): void {
  const rng = createRng(seed);
  for (let patch = 0; patch < 8; patch += 1) {
    const [x, y, r] = [w * rng(), h * rng(), Math.min(w, h) * (0.5 + 1.3 * rng())];
    const pale = pen.createRadialGradient(x, y, 0, x, y, r);
    const tone = rng() < 0.6 ? '250,244,228' : '30,26,20';
    pale.addColorStop(0, rgba(tone, 0.13 * much * rng()));
    pale.addColorStop(1, rgba(tone, 0));
    pen.fillStyle = pale;
    pen.fillRect(0, 0, w, h);
  }
  for (let streak = 0; streak < 6 + w / 22; streak += 1) {
    const dark = rgba('38,32,24', (0.08 + 0.2 * rng()) * much);
    fade(pen, [[0, dark], [1, 'rgba(38,32,24,0)']], w * rng(), 0, Math.max(1, Math.min(w, h) * 0.02 * rng()), h * (0.2 + 0.8 * rng() ** 2));
  }
  fade(pen, [[0, 'rgba(52,46,36,0)'], [1, rgba('52,46,36', 0.3 * much)]], 0, h * 0.8, w, h * 0.2);
}

// ── 店招 ─────────────────────────────────────────────────────────────────

interface Small {
  readonly text: string;
  /** 左、上、寬、高：佔牌子的幾成。 */
  readonly box: readonly [x: number, y: number, w: number, h: number];
  readonly ink: string;
  /** 小字底下的一塊顏色。 */
  readonly on?: string;
}
interface Plate {
  readonly text: string;
  readonly ground: string;
  readonly ink: string;
  readonly font?: Lettering['font'];
  /** 字的描邊。 */
  readonly rim?: string;
  /** 大字從哪裡到哪裡、上下留多少（0–1）。 */
  readonly span?: readonly [from: number, to: number];
  readonly inset?: number;
  readonly small?: readonly Small[];
  /** 畫在字底下的圖樣。 */
  readonly under?: SignPainter;
  readonly seed: number;
  readonly worn?: number;
}

/** 橫的店招：壓克力或鐵皮一片一片接起來，中間一行大字，旁邊可以有小字。 */
export const plate =
  ({ text, ground, ink, font = 'gothic', rim, span: [from, to] = [0.14, 0.86], inset = 0.13, small = [], under, seed, worn = 1 }: Plate): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, ground, 0, 0, w, h);
    under?.(pen, w, h);
    const letters = [...text];
    const each = ((to - from) * w) / letters.length;
    letters.forEach((letter, index) => {
      const outline = rim === undefined ? {} : { outline: rim, outlineWidth: 0.16 };
      spread(pen, letter, [from * w + each * index + each * 0.04, h * inset, each * 0.92, h * (1 - 2 * inset)], { color: ink, font, ...outline });
    });
    for (const { text: words, box: [x, y, wide, tall], ink: color, on } of small) {
      if (on !== undefined) {
        pill(pen, on, w * x, h * y, w * wide, h * tall, h * tall * 0.18);
      }
      write(pen, words, [w * (x + wide * 0.05), h * (y + tall * 0.1), w * wide * 0.9, h * tall * 0.8], { color, weight: 700 });
    }
    fade(pen, [[0, 'rgba(255,255,255,.1)'], [0.5, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.14)']], 0, 0, w, h);
    const sheets = Math.max(1, Math.round(w / h / 2.4));
    for (let sheet = 1; sheet < sheets; sheet += 1) {
      fillBox(pen, 'rgba(20,18,14,.4)', (w * sheet) / sheets, 0, Math.max(1, h * 0.012), h);
    }
    weather(pen, w, h, seed, worn);
  };

/** 上緣與下緣各一條色帶。 */
const bands =
  (color: string, thick: number, both = true): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, color, 0, h * (1 - thick), w, h * thick);
    if (both) {
      fillBox(pen, color, 0, 0, w, h * thick);
    }
  };
/** 沿著邊的一圈細線。 */
const lined =
  (color: string, at = 0.09, thick = 0.028): SignPainter =>
  (pen, w, h) => {
    [pen.strokeStyle, pen.lineWidth] = [color, Math.max(1, h * thick)];
    pen.strokeRect(h * at, h * at, w - 2 * h * at, h * (1 - 2 * at));
  };
/** 左右兩頭各一個圖案。 */
const flanked =
  (art: Art, size: number, at = 0.07): SignPainter =>
  (pen, w, h) => {
    for (const x of [at, 1 - at]) {
      art(pen, w * x, h * 0.5, h * size);
    }
  };
/** 中華料理店的回紋。 */
const fret: SignPainter = (pen, w, h) => {
  const [cell, y0] = [h * 0.15, h * 0.83];
  for (let x = cell * 0.4; x < w; x += cell * 1.25) {
    stroke(
      pen, '#ffd94a', cell * 0.12,
      [
        [x, y0 + cell], [x, y0 + cell * 0.1], [x + cell, y0 + cell * 0.1], [x + cell, y0 + cell * 0.8], [x + cell * 0.35, y0 + cell * 0.8], [x + cell * 0.35, y0 + cell * 0.45],
        [x + cell * 0.68, y0 + cell * 0.45],
      ],
    );
  }
};
/** 理髮店紅、白、藍的斜條。 */
const barberEnds: SignPainter = (pen, w, h) => {
  for (const from of [0, w - h * 0.62]) {
    pen.save();
    pen.beginPath();
    pen.rect(from, 0, h * 0.62, h);
    pen.clip();
    for (let step = -2; step < 6; step += 1) {
      const y = step * h * 0.3;
      shape(pen, step % 2 === 0 ? '#c22a2c' : '#24509a', [[from, y + h * 0.3], [from + h * 0.62, y], [from + h * 0.62, y + h * 0.15], [from, y + h * 0.45]]);
    }
    pen.restore();
  }
};
/** 印刷店的四個顏色。 */
const inks: SignPainter = (pen, w, h) => {
  ['#23a3cf', '#cf3a80', '#e9cc2e', '#e8e6de'].forEach((color, index) => {
    circle(pen, color, w * 0.05 + index * h * 0.3, h * 0.5, h * 0.19);
  });
};
const pencil: Art = (pen, x, y, r) => {
  pen.save();
  pen.translate(x, y);
  pen.rotate(0.6);
  fillBox(pen, '#f0b52c', -r * 0.2, -r, r * 0.4, r * 1.4);
  fillBox(pen, '#d9483a', -r * 0.2, -r * 1.2, r * 0.4, r * 0.24);
  shape(pen, '#ecd3a4', [[-r * 0.2, r * 0.4], [r * 0.2, r * 0.4], [0, r]]);
  shape(pen, '#24262a', [[-r * 0.07, r * 0.8], [r * 0.07, r * 0.8], [0, r]]);
  pen.restore();
};
/** 便當：白飯、梅干、一格一格的菜。 */
const lunch: Art = (pen, x, y, r) => {
  pill(pen, '#3a1a14', x - r * 1.35, y - r * 0.85, r * 2.7, r * 1.7, r * 0.2);
  fillBox(pen, '#fbf8ef', x - r * 1.2, y - r * 0.7, r * 1.3, r * 1.4);
  circle(pen, '#d02a28', x - r * 0.55, y, r * 0.2);
  fillBox(pen, '#e2a24a', x + r * 0.2, y - r * 0.7, r, r * 0.66);
  fillBox(pen, '#6f9f4a', x + r * 0.2, y + r * 0.06, r * 0.46, r * 0.64);
  fillBox(pen, '#d8553a', x + r * 0.76, y + r * 0.06, r * 0.44, r * 0.64);
};

export const BOARDS = {
  stationery: plate({
    text: '文具', ground: '#1f4a8a', ink: '#ffffff', span: [0.09, 0.42], seed: 11, under: (pen, w, h) => {
      bands('#e9e6da', 0.07, false)(pen, w, h);
      pencil(pen, w * 0.045, h * 0.5, h * 0.3);
    },
    small: [{ text: '印鑑・コピー', box: [0.5, 0.2, 0.3, 0.52], ink: '#1f4a8a', on: '#f1efe6' }, { text: '学用品', box: [0.83, 0.22, 0.14, 0.48], ink: '#ffe27a' }],
  }),
  coffee: plate({ text: '珈琲と軽食', ground: '#4a2a18', ink: '#ffe9b8', font: 'mincho', span: [0.17, 0.83], inset: 0.17, seed: 12, worn: 0.7, under: (pen, w, h) => {
    lined('#c39a5a')(pen, w, h);
    flanked(cup, 0.27)(pen, w, h);
  } }),
  soba: plate({
    text: 'そば', ground: '#f4ecd6', ink: '#a8261c', font: 'mincho', span: [0.42, 0.88], inset: 0.08, seed: 13, under: lined('#a8261c', 0.08),
    small: [{ text: '立ち食い', box: [0.05, 0.22, 0.33, 0.56], ink: '#1f2f52' }],
  }),
  print: plate({
    text: '印刷・製本', ground: '#2a2d30', ink: '#f4f2ea', span: [0.22, 0.72], inset: 0.18, seed: 14, worn: 0.8, under: inks,
    small: [{ text: '名刺・伝票・冊子', box: [0.75, 0.3, 0.22, 0.4], ink: '#d8d5c8' }],
  }),
  office: plate({
    text: '事務用品', ground: '#e9e6dc', ink: '#2a2d30', span: [0.08, 0.62], seed: 15, under: bands('#31618f', 0.08),
    small: [{ text: '机・椅子・用紙', box: [0.67, 0.28, 0.28, 0.44], ink: '#ffffff', on: '#31618f' }],
  }),
  flowers: plate({
    text: '花', ground: '#3a6a3a', ink: '#ffffff', font: 'mincho', span: [0.08, 0.24], inset: 0.07, seed: 16,
    small: [{ text: 'ギフト・観葉植物', box: [0.36, 0.26, 0.56, 0.48], ink: '#e9f1d6' }],
  }),
  laundry: plate({
    text: 'クリーニング', ground: '#2a8a9a', ink: '#ffffff', span: [0.06, 0.7], seed: 17,
    small: [{ text: 'しみ抜き', box: [0.75, 0.14, 0.2, 0.34], ink: '#2a6a78', on: '#f6f4ea' }, { text: '即日', box: [0.75, 0.54, 0.2, 0.34], ink: '#ffffff', on: '#d2562c' }],
  }),
  ramen: plate({ text: '中華そば', ground: '#b8241c', ink: '#ffe34a', rim: '#5a0f0a', span: [0.12, 0.88], inset: 0.06, seed: 18, under: fret }),
  bento: plate({ text: '弁当・惣菜', ground: '#e98a1c', ink: '#ffffff', rim: '#a24a08', span: [0.2, 0.8], inset: 0.14, seed: 19, under: flanked(lunch, 0.3, 0.09) }),
  books: plate({ text: '古書', ground: '#3a2a20', ink: '#f4e2b0', font: 'mincho', span: [0.12, 0.46], inset: 0.07, seed: 20, worn: 0.8, under: (pen, w, h) => {
    const rng = createRng(77);
    for (let grain = 0; grain < 40; grain += 1) {
      fillBox(pen, rgba(rng() < 0.5 ? '0,0,0' : '180,130,80', 0.16 * rng()), 0, h * rng(), w, Math.max(1, h * 0.02 * rng()));
    }
    lined('#8a6a40')(pen, w, h);
  }, small: [{ text: '買取いたします', box: [0.56, 0.24, 0.36, 0.52], ink: '#3a2a20', on: '#e6d4a4' }] }),
  barber: plate({ text: '理容', ground: '#eeece4', ink: '#1f4a8a', span: [0.27, 0.73], seed: 21, under: barberEnds }),
  tavern: plate({ text: '大衆酒場', ground: '#241a14', ink: '#ffd98a', font: 'mincho', span: [0.05, 0.69], inset: 0.06, seed: 22, under: lined('#8a6a3a'), small: [
    { text: 'やきとり', box: [0.73, 0.14, 0.23, 0.33], ink: '#ffffff', on: '#a8241a' }, { text: 'おでん', box: [0.73, 0.54, 0.23, 0.33], ink: '#ffffff', on: '#a8241a' },
  ] }),
  watches: plate({
    text: '時計', ground: '#2d3f36', ink: '#efe2b8', font: 'mincho', span: [0.1, 0.46], seed: 23, under: lined('#a98f52'),
    small: [{ text: '修理・電池交換', box: [0.54, 0.28, 0.38, 0.44], ink: '#efe2b8' }],
  }),
  hardware: plate({ text: '金物', ground: '#d8b73a', ink: '#20221f', span: [0.06, 0.4], seed: 24, small: [{ text: '工具・合鍵・なべ', box: [0.48, 0.24, 0.46, 0.52], ink: '#20221f' }] }),
  medicine: plate({
    text: 'くすり', ground: '#eceae2', ink: '#c0281e', span: [0.1, 0.62], inset: 0.08, seed: 25,
    small: [{ text: '処方せん受付', box: [0.67, 0.26, 0.28, 0.48], ink: '#ffffff', on: '#2f7f56' }],
  }),
  tea: plate({
    text: 'お茶', ground: '#41573a', ink: '#f3ecd2', font: 'mincho', span: [0.08, 0.36], inset: 0.08, seed: 26,
    small: [{ text: '茶・海苔・ほうじ茶', box: [0.46, 0.28, 0.46, 0.44], ink: '#f3ecd2' }],
  }),
  tatami: plate({
    text: '畳', ground: '#cdbf96', ink: '#2c3a26', font: 'mincho', span: [0.05, 0.18], inset: 0.05, seed: 27,
    small: [{ text: '表替え・裏返し・ふすま', box: [0.28, 0.24, 0.62, 0.52], ink: '#2c3a26' }],
  }),
  seals: plate({
    text: '印章', ground: '#7a1f1c', ink: '#f6ead0', font: 'mincho', span: [0.08, 0.46], seed: 28, small: [{ text: '実印・ゴム印', box: [0.54, 0.26, 0.38, 0.48], ink: '#f6ead0' }],
  }),
  needles: plate({
    text: '鍼灸院', ground: '#dfe6dc', ink: '#2c5a48', font: 'mincho', span: [0.1, 0.56], seed: 29, small: [{ text: 'はり・きゅう', box: [0.62, 0.28, 0.3, 0.44], ink: '#2c5a48' }],
  }),
  rooms: plate({
    text: '貸会議室', ground: '#e4e6e4', ink: '#28343f', span: [0.08, 0.6], seed: 30, worn: 0.6,
    small: [{ text: '一時間から', box: [0.66, 0.28, 0.27, 0.44], ink: '#ffffff', on: '#3b6f8f' }],
  }),
  frames: plate({
    text: '額縁', ground: '#26282a', ink: '#d9c48a', font: 'mincho', span: [0.1, 0.44], seed: 31, worn: 0.6, under: lined('#d9c48a', 0.12, 0.02),
    small: [{ text: '額装・画材', box: [0.54, 0.28, 0.36, 0.44], ink: '#d9c48a' }],
  }),
  scrolls: plate({
    text: '表具', ground: '#6a4a30', ink: '#f2e4c0', font: 'mincho', span: [0.1, 0.44], seed: 32, small: [{ text: '掛軸・ふすま・障子', box: [0.5, 0.26, 0.42, 0.48], ink: '#f2e4c0' }],
  }),
  sake: plate({
    text: '酒', ground: '#2a3550', ink: '#f6f0de', font: 'mincho', span: [0.06, 0.2], inset: 0.04, seed: 33,
    small: [{ text: '地酒・味噌・しょうゆ', box: [0.3, 0.26, 0.6, 0.48], ink: '#f6f0de' }],
  }),
  dentist: plate({
    text: '歯科', ground: '#e3e9e5', ink: '#167a58', span: [0.08, 0.4], inset: 0.16, seed: 41, worn: 0.6, under: bands('#167a58', 0.06, false),
    small: [{ text: '小児歯科・予防', box: [0.48, 0.28, 0.44, 0.42], ink: '#167a58' }],
  }),
  survey: plate({ text: '測量・設計', ground: '#dfe3e2', ink: '#1f4f6a', span: [0.12, 0.88], inset: 0.2, seed: 34, worn: 0.6, under: bands('#1f4f6a', 0.07, false) }),
  paper: plate({ text: '紙・包装', ground: '#5a4632', ink: '#f3e8cc', span: [0.12, 0.88], inset: 0.16, seed: 35 }),
  keys: plate({ text: '合鍵・靴修理', ground: '#c23a26', ink: '#ffffff', span: [0.07, 0.93], inset: 0.18, seed: 36 }),
  cutlet: plate({ text: 'とんかつ', ground: '#f0e6cc', ink: '#5a2414', font: 'mincho', span: [0.14, 0.86], seed: 37, under: lined('#5a2414') }),
  bones: plate({ text: '整骨院', ground: '#3a78a8', ink: '#ffffff', span: [0.16, 0.84], seed: 38 }),
  travel: plate({
    text: '旅行', ground: '#1a8fc0', ink: '#ffffff', span: [0.08, 0.42], seed: 39, small: [{ text: '国内・温泉', box: [0.54, 0.26, 0.38, 0.48], ink: '#1a5a80', on: '#ffe27a' }],
  }),
  lending: plate({ text: '質', ground: '#b01e2c', ink: '#ffffff', span: [0.38, 0.62], inset: 0.06, seed: 40, under: lined('#ffffff', 0.07, 0.03) }),
} as const satisfies Record<string, SignPainter>;

interface Fin {
  readonly text: string;
  readonly ground: string;
  readonly ink: string;
  readonly line: string;
  readonly font?: Lettering['font'];
  readonly seed: number;
}
/** 立出牆外的直招牌：早上還沒開燈，一片曬舊的壓克力，字由上往下排。 */
const fin =
  ({ text, ground, ink, line, font = 'gothic', seed }: Fin): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, ground, 0, 0, w, h);
    [pen.strokeStyle, pen.lineWidth] = [line, w * 0.035];
    pen.strokeRect(w * 0.08, w * 0.08, w * 0.84, h - w * 0.16);
    const letters = [...text];
    const each = (h - w * 0.36) / letters.length;
    letters.forEach((letter, index) => {
      spread(pen, letter, [w * 0.17, w * 0.18 + each * (index + 0.04), w * 0.66, each * 0.92], { color: ink, font });
    });
    fade(pen, [[0, 'rgba(255,255,255,.1)'], [0.4, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.12)']], 0, 0, w, h);
    weather(pen, w, h, seed, 0.8);
  };
export const FINS = {
  coffee: fin({ text: '喫茶', ground: '#4e2d1b', ink: '#f4dcaa', line: '#b08a50', font: 'mincho', seed: 101 }),
  tavern: fin({ text: '酒場', ground: '#b0261c', ink: '#f6efe2', line: '#f6efe2', seed: 102 }),
  seals: fin({ text: '印章', ground: '#e8dfca', ink: '#8a1f1c', line: '#8a1f1c', font: 'mincho', seed: 103 }),
  medicine: fin({ text: 'くすり', ground: '#e9e6dc', ink: '#c0281e', line: '#2f7f56', seed: 104 }),
  dentist: fin({ text: '歯科', ground: '#e3e9e5', ink: '#167a58', line: '#167a58', seed: 105 }),
  pawn: fin({ text: '質', ground: '#a81e2a', ink: '#f6efe2', line: '#f6efe2', seed: 106 }),
  rooms: fin({ text: '会議室', ground: '#2f5874', ink: '#eef2f2', line: '#cfdbe2', seed: 107 }),
  design: fin({ text: '設計室', ground: '#3a4a40', ink: '#efe8d2', line: '#a9b09a', seed: 109 }),
  print: fin({ text: '印刷', ground: '#2e3235', ink: '#f0eee6', line: '#2a92b8', seed: 108 }),
} as const satisfies Record<string, SignPainter>;

// ── 鐵捲門與牆上的大字 ───────────────────────────────────────────────────

interface Rolled {
  readonly color: string;
  readonly words?: readonly (readonly [text: string, box: readonly [x: number, y: number, w: number, h: number]])[];
  readonly ink?: string;
  readonly font?: Lettering['font'];
  readonly seed: number;
}
/** 放下來的鐵捲門：曬褪的漆、撞出來的凹痕、底下與鋼片縫裡的鏽、撕掉的貼紙留下的白印。 */
export const rolled =
  ({ color, words = [], ink = '#f4f0e2', font = 'gothic', seed }: Rolled): SignPainter =>
  (pen, w, h) => {
    const rng = createRng(seed);
    fillBox(pen, color, 0, 0, w, h);
    for (const [text, [x, y, wide, tall]] of words) {
      write(pen, text, [w * x, h * y, w * wide, h * tall], { color: ink, font });
    }
    // 鋼片與鋼片之間：影子、亮邊；字也跟著斷開。
    const slat = h / 26;
    for (let y = 0; y < h; y += slat) {
      fillBox(pen, 'rgba(0,0,0,.2)', 0, y, w, slat * 0.16);
      fillBox(pen, 'rgba(255,255,255,.1)', 0, y + slat * 0.3, w, slat * 0.3);
    }
    for (let dent = 0; dent < 5; dent += 1) {
      const [x, y, r] = [w * rng(), h * (0.45 + 0.5 * rng()), h * (0.05 + 0.09 * rng())];
      for (const [dy, tone] of [[-0.35, 'rgba(0,0,0,.26)'], [0.4, 'rgba(255,255,255,.18)']] as const) {
        const hollow = pen.createRadialGradient(x, y + dy * r, 0, x, y + dy * r, r);
        hollow.addColorStop(0, tone);
        hollow.addColorStop(1, 'rgba(128,128,128,0)');
        pen.fillStyle = hollow;
        pen.fillRect(x - r * 1.4, y - r * 1.6, r * 2.8, r * 3.2);
      }
    }
    for (let spot = 0; spot < 16; spot += 1) {
      const [x, y] = [w * rng(), h * (1 - 0.5 * rng() ** 3)];
      fade(pen, [[0, rgba('122,66,30', 0.5 * rng())], [1, 'rgba(122,66,30,0)']], x, y - slat * 0.2, w * 0.012 * (0.4 + rng()), slat * (0.6 + 1.6 * rng()));
    }
    for (let mark = 0; mark < 2; mark += 1) {
      fillBox(pen, 'rgba(238,234,220,.28)', w * (0.1 + 0.75 * rng()), h * (0.4 + 0.2 * rng()), h * 0.07, h * 0.1);
    }
    weather(pen, w, h, seed + 1, 0.9);
  };

/** 直接刷在牆上的大字（要給 cloth）：只畫字，字與字之間看到的是真的牆；曬得深一塊淺一塊，零零星星掉了幾點。布的材質不是有就是沒有，半透明的會變成鋸齒。 */
export const painted =
  (rows: readonly (readonly [text: string, y: number, tall: number, ink: string])[], seed: number, font: Lettering['font'] = 'gothic'): SignPainter =>
  (pen, w, h) => {
    const rng = createRng(seed);
    pen.clearRect(0, 0, w, h);
    for (const [text, y, tall, ink] of rows) {
      const wide = Math.min(0.96, ([...text].length * tall * h * 1.05) / w);
      spread(pen, text, [w * (0.5 - wide / 2), h * y, w * wide, h * tall], { color: ink, font });
    }
    pen.save();
    pen.globalCompositeOperation = 'source-atop';
    for (let patch = 0; patch < 60; patch += 1) {
      const [x, y, r] = [w * rng(), h * rng(), Math.min(w, h) * (0.05 + 0.2 * rng())];
      const faded = pen.createRadialGradient(x, y, 0, x, y, r);
      faded.addColorStop(0, rgba('208,201,184', 0.15 + 0.4 * rng()));
      faded.addColorStop(1, 'rgba(208,201,184,0)');
      pen.fillStyle = faded;
      pen.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    weather(pen, w, h, seed + 3);
    pen.globalCompositeOperation = 'destination-out';
    for (let flake = 0; flake < 170; flake += 1) {
      const size = Math.min(w, h) * (0.002 + 0.008 * rng() ** 3);
      circle(pen, '#000000', w * rng(), h * rng(), size * (0.6 + rng()), size * (0.8 + 1.2 * rng()));
    }
    pen.restore();
  };

// ── 門口的小字 ───────────────────────────────────────────────────────────

/** 圓形的點檢貼紙。 */
export const inspected: SignPainter = (pen, w, h) => {
  fillBox(pen, '#efece0', 0, 0, w, h);
  circle(pen, '#c23a2a', w * 0.5, h * 0.42, w * 0.36);
  write(pen, '点検済', [w * 0.2, h * 0.3, w * 0.6, h * 0.24], { color: '#ffffff' });
  fillBox(pen, '#8a8678', w * 0.2, h * 0.86, w * 0.6, h * 0.05);
};
/** 一張一張的貼紙：訂報、禁止推銷、保全。 */
export const stickers: SignPainter = (pen, w, h) => {
  fillBox(pen, '#d9d6ca', 0, 0, w, h);
  fillBox(pen, '#2f6fa8', w * 0.06, h * 0.08, w * 0.4, h * 0.36);
  fillBox(pen, '#e6c23a', w * 0.54, h * 0.08, w * 0.4, h * 0.36);
  fillBox(pen, '#f4f2ea', w * 0.06, h * 0.54, w * 0.88, h * 0.38);
  write(pen, 'セールスお断り', [w * 0.1, h * 0.6, w * 0.8, h * 0.26], { color: '#b02a22' });
};
/** 手寫的一張紙：上面一行大的，下面幾行看不清楚的小字。 */
export const notice =
  (text: string, ink = '#b02a22', paper = '#f3efe2'): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, paper, 0, 0, w, h);
    write(pen, text, [w * 0.08, h * 0.08, w * 0.84, h * 0.34], { color: ink });
    for (let row = 0; row < 4; row += 1) {
      fillBox(pen, 'rgba(50,48,44,.55)', w * 0.12, h * (0.52 + 0.1 * row), w * (row === 3 ? 0.4 : 0.76), h * 0.03);
    }
  };

/** 一整排直寫的價目：木片或紙條，一條一道菜。wall 是後面的牆；不給就鏤空（要給 cloth）。 */
export const menuRow =
  (dishes: readonly string[], paper: string, ink: string, wall?: string): SignPainter =>
  (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    if (wall !== undefined) {
      fillBox(pen, wall, 0, 0, w, h);
    }
    const each = w / dishes.length;
    dishes.forEach((dish, index) => {
      fillBox(pen, paper, each * (index + 0.09), h * (0.02 + 0.02 * (index % 2)), each * 0.82, h * 0.94);
      write(pen, dish, [each * (index + 0.2), h * 0.08, each * 0.6, h * 0.78], { color: ink, vertical: true, weight: 800 });
      fillBox(pen, '#b8281e', each * (index + 0.3), h * 0.88, each * 0.4, h * 0.03);
    });
  };

/** 餐券機：一排一排的按鈕，亮著的有貨。 */
export const ticketMachine: SignPainter = (pen, w, h) => {
  fillBox(pen, '#c9ccca', 0, 0, w, h);
  fillBox(pen, '#1f3a6a', 0, 0, w, h * 0.13);
  write(pen, '食券', [w * 0.1, h * 0.015, w * 0.8, h * 0.1], { color: '#ffffff' });
  const dishes = ['かけ', 'もり', '天ぷら', 'きつね', 'たぬき', '月見', 'カレー', 'うどん', 'いなり', '大盛', '玉子', '冷やし'];
  dishes.forEach((dish, index) => {
    const [x, y] = [w * (0.07 + 0.295 * (index % 3)), h * (0.17 + 0.1 * Math.floor(index / 3))];
    fillBox(pen, ['#f4e6b0', '#cfe3ea', '#f0c9b4', '#dfe8c4'][Math.floor(index / 3)] ?? '#f4e6b0', x, y, w * 0.27, h * 0.085);
    write(pen, dish, [x + w * 0.02, y + h * 0.008, w * 0.23, h * 0.05], { color: '#1d1f22' });
    circle(pen, index === 7 ? '#d23a2a' : '#4fae5a', x + w * 0.22, y + h * 0.07, w * 0.018);
  });
  fillBox(pen, '#4a4f52', w * 0.08, h * 0.6, w * 0.36, h * 0.05);
  fillBox(pen, '#e0b43a', w * 0.58, h * 0.6, w * 0.3, h * 0.05);
  fillBox(pen, '#23282b', w * 0.14, h * 0.76, w * 0.72, h * 0.13);
  fade(pen, [[0, 'rgba(255,255,255,.1)'], [1, 'rgba(0,0,0,.25)']], 0, 0, w, h);
};
/** 扭蛋機：透明的罩子裡一顆一顆的彩球、紙卡、轉鈕與出口。 */
export const capsules =
  (body: string, card: string, seed: number): SignPainter =>
  (pen, w, h) => {
    const rng = createRng(seed);
    fillBox(pen, body, 0, 0, w, h);
    fillBox(pen, '#2c3236', w * 0.09, h * 0.04, w * 0.82, h * 0.44);
    for (let ball = 0; ball < 46; ball += 1) {
      const [x, y] = [w * (0.17 + 0.66 * rng()), h * (0.16 + 0.27 * rng())];
      circle(pen, ['#d8463c', '#3f86c4', '#e9c23a', '#5aa860', '#e8e4da', '#d879a8'][Math.floor(rng() * 6)] ?? '#d8463c', x, y, w * 0.075);
      circle(pen, 'rgba(255,255,255,.55)', x - w * 0.02, y - w * 0.025, w * 0.022);
    }
    fillBox(pen, card, w * 0.12, h * 0.06, w * 0.36, h * 0.24);
    circle(pen, 'rgba(255,255,255,.7)', w * 0.3, h * 0.18, w * 0.1);
    circle(pen, '#e9e7de', w * 0.5, h * 0.62, w * 0.17);
    fillBox(pen, '#8d9294', w * 0.44, h * 0.56, w * 0.12, h * 0.12);
    fillBox(pen, '#23282b', w * 0.2, h * 0.78, w * 0.6, h * 0.14);
    fillBox(pen, '#f0d23a', w * 0.66, h * 0.52, w * 0.24, h * 0.07);
  };
/** 紅燈籠旁邊、櫃台上方的菜名板。 */
export const chalkMenu =
  (title: string, lines: readonly string[]): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, '#26302c', 0, 0, w, h);
    write(pen, title, [w * 0.1, h * 0.06, w * 0.8, h * 0.2], { color: '#ffd98a', font: 'mincho' });
    lines.forEach((words, index) => {
      write(pen, words, [w * 0.1, h * (0.32 + (0.62 / lines.length) * index), w * 0.8, h * (0.5 / lines.length)], { color: '#efece0', font: 'mincho', weight: 700 });
    });
  };
