// 5-2 七間店（riverShops.ts）用畫的東西：樓上窗裡的簾子、曬衣竿上的衣服與棉被、玻璃後面一整架的書、麵包、杯子與碗盤。
import { createRng, type Rng } from '../core/rng';
import { circle, cup, fade, pill, shape, stroke, type Art } from './hinodeMartSigns';
import { pick } from './interiorKit';
import { fillBox, type Pen, type SignPainter } from './japanSigns';

// ── 樓上的窗 ─────────────────────────────────────────────────────────────

/** 布的摺子：一道亮、一道暗。 */
function pleats(pen: Pen, x: number, w: number, h: number, count: number): void {
  const wide = w / count;
  for (let fold = 0; fold < count; fold += 1) {
    const light = pen.createLinearGradient(x + fold * wide, 0, x + (fold + 1) * wide, 0);
    for (const [stop, tone] of [[0, 'rgba(0,0,0,.34)'], [0.45, 'rgba(255,255,255,.16)'], [1, 'rgba(0,0,0,.2)']] as const) {
      light.addColorStop(stop, tone);
    }
    pen.fillStyle = light;
    pen.fillRect(x + fold * wide, 0, wide + 1, h);
  }
}
function folds(pen: Pen, x: number, w: number, h: number, color: string, count: number): void {
  fillBox(pen, color, x, 0, w, h);
  pleats(pen, x, w, h, count);
}
/** 白天從外面看，屋裡是暗的；靠上面是窗楣的影子。 */
const dark = (pen: Pen, w: number, h: number): void => {
  fade(pen, [[0, '#14181a'], [0.6, '#2b3032'], [1, '#3a3b37']], 0, 0, w, h);
};
const lintel = (pen: Pen, w: number, h: number): void => {
  fade(pen, [[0, 'rgba(8,10,12,.62)'], [0.22, 'rgba(8,10,12,.1)'], [1, 'rgba(8,10,12,.18)']], 0, 0, w, h);
};

/** 白色的蕾絲窗簾，中間沒拉攏。 */
export const lace: SignPainter = (pen, w, h) => {
  dark(pen, w, h);
  folds(pen, 0, w * 0.47, h, '#c9ccc4', 9);
  folds(pen, w * 0.52, w * 0.48, h, '#c4c8c1', 9);
  lintel(pen, w, h);
};
/** 拉到兩旁的窗簾，看得到暗的房間與一盞圓形的吸頂燈。 */
export const drapes =
  (color: string): SignPainter =>
  (pen, w, h) => {
    dark(pen, w, h);
    circle(pen, 'rgba(255,232,190,.75)', w * 0.52, h * 0.15, w * 0.13, h * 0.03);
    fillBox(pen, '#4a4038', w * 0.3, h * 0.72, w * 0.4, h * 0.28);
    folds(pen, 0, w * 0.3, h, color, 5);
    folds(pen, w * 0.74, w * 0.26, h, color, 4);
    lintel(pen, w, h);
  };
/** 百葉簾，放下八成。 */
export const blinds: SignPainter = (pen, w, h) => {
  dark(pen, w, h);
  for (let slat = 0; slat < 24; slat += 1) {
    fillBox(pen, slat % 9 === 4 ? '#b9b3a2' : '#cbc6b6', w * 0.02, (h * 0.8 * slat) / 24, w * 0.96, h * 0.023);
  }
  lintel(pen, w, h);
};
/** 浴室與廚房的毛玻璃：看得到窗台上瓶瓶罐罐的影子。 */
export const frosted: SignPainter = (pen, w, h) => {
  fade(pen, [[0, '#7f8b89'], [1, '#a9b4af']], 0, 0, w, h);
  for (const [x, tall, color] of [[0.16, 0.34, '#5f8f9c'], [0.32, 0.24, '#c9a24e'], [0.45, 0.3, '#b5605a'], [0.7, 0.2, '#6a8f62']] as const) {
    pen.save();
    pen.globalAlpha = 0.45;
    pill(pen, color, w * x, h * (1 - tall), w * 0.13, h * tall, w * 0.05);
    pen.restore();
  }
  lintel(pen, w, h);
};
/** 沒拉窗簾：窗台上一盆葉子，後面一座矮書架。 */
export const plants: SignPainter = (pen, w, h) => {
  dark(pen, w, h);
  fillBox(pen, '#5b4a3a', w * 0.55, h * 0.5, w * 0.45, h * 0.5);
  for (let book = 0; book < 9; book += 1) {
    fillBox(pen, ['#8d5a48', '#5d7486', '#b9a878'][book % 3] ?? '#8d5a48', w * (0.58 + 0.045 * book), h * 0.56, w * 0.035, h * 0.16);
  }
  for (let leaf = 0; leaf < 11; leaf += 1) {
    const turn = Math.PI * (1.08 + (0.84 * leaf) / 10);
    stroke(pen, leaf % 2 === 0 ? '#5f8a4c' : '#46703c', w * 0.045, [[w * 0.26, h * 0.84], [w * (0.26 + 0.2 * Math.cos(turn)), h * (0.84 + 0.24 * Math.sin(turn))]]);
  }
  fillBox(pen, '#a8573a', w * 0.18, h * 0.84, w * 0.16, h * 0.16);
  lintel(pen, w, h);
};
/** 紙門：木格子後面透著一點燈光。 */
export const shoji: SignPainter = (pen, w, h) => {
  fade(pen, [[0, '#b9a98a'], [0.4, '#e6d6b2'], [1, '#d9c69e']], 0, 0, w, h);
  for (const x of [0, 0.24, 0.49, 0.74, 0.97]) {
    fillBox(pen, '#5a3f2a', w * x, 0, w * 0.03, h);
  }
  for (const y of [0, 0.19, 0.38, 0.57, 0.76, 0.97]) {
    fillBox(pen, '#5a3f2a', 0, h * y, w, h * 0.02);
  }
};

/** 西餐館窗上的半截窗簾：紅白格子，底下縫一道白邊。 */
export const gingham: SignPainter = (pen, w, h) => {
  fillBox(pen, '#efe5d2', 0, 0, w, h);
  const cell = h / 11;
  for (let y = 0; y < h * 0.9; y += cell * 2) {
    fillBox(pen, 'rgba(176,48,38,.5)', 0, y, w, cell);
  }
  for (let x = 0; x < w; x += cell * 2) {
    fillBox(pen, 'rgba(176,48,38,.5)', x, 0, cell, h * 0.92);
  }
  pleats(pen, 0, w, h, 19);
  fillBox(pen, 'rgba(60,20,10,.4)', 0, 0, w, h * 0.05);
};

const hills: Art = (pen, x, y, r) => {
  fade(pen, [[0, '#7fb0cf'], [1, '#e9ddb8']], x - r, y - r, 2 * r, 2 * r);
  circle(pen, '#f0c878', x + r * 0.4, y - r * 0.35, r * 0.2);
  shape(pen, '#6f8f6a', [[x - r, y + r * 0.2], [x - r * 0.2, y - r * 0.3], [x + r * 0.5, y + r * 0.3], [x + r, y], [x + r, y + r], [x - r, y + r]]);
  shape(pen, '#4f6f50', [[x - r, y + r * 0.6], [x, y + r * 0.25], [x + r, y + r * 0.7], [x + r, y + r], [x - r, y + r]]);
};
/** 店裡朝南的那面牆：車往北開，斜斜看進窗裡看到的多半是它。下半是木牆板，上面掛著幾幅畫、一盞壁燈、一塊擺著盆栽與書的層板。 */
export const parlour =
  (plaster: string, boards: string, frame: string): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, plaster, 0, 0, w, h);
    for (const reach of [0.3, 0.2, 0.11]) {
      circle(pen, 'rgba(255,226,168,.2)', w * 0.56, h * 0.26, h * reach);
    }
    circle(pen, '#ffeec4', w * 0.56, h * 0.27, h * 0.045);
    for (const [x, y, wide, tall, art] of [[0.05, 0.2, 0.15, 0.27, cup], [0.24, 0.12, 0.23, 0.36, hills], [0.63, 0.34, 0.13, 0.22, hills]] as const) {
      fillBox(pen, 'rgba(0,0,0,.25)', w * x + h * 0.012, h * y + h * 0.018, w * wide, h * tall);
      fillBox(pen, frame, w * x, h * y, w * wide, h * tall);
      fillBox(pen, art === cup ? '#3a4a42' : '#efe6d0', w * x + h * 0.02, h * y + h * 0.02, w * wide - h * 0.04, h * tall - h * 0.04);
      art(pen, w * (x + wide / 2), h * (y + tall / 2), Math.min(w * wide, h * tall) * 0.36);
    }
    const [shelf, rng] = [h * 0.27, createRng(0x5e1f)];
    for (let x = w * 0.8; x < w * 0.97; x += w * 0.014) {
      const tall = h * (0.09 + 0.05 * rng());
      fillBox(pen, pick(rng, ['#8d3a30', '#2f4d68', '#c9b98e', '#4a6b52', '#7a5a3a'], '#8d3a30'), x, shelf - tall, w * 0.011, tall);
    }
    for (let leaf = 0; leaf < 12; leaf += 1) {
      stroke(pen, leaf % 2 === 0 ? '#5f8a4c' : '#456c3b', h * 0.016, [[w * 0.78, shelf - h * 0.05], [w * (0.78 + 0.05 * (rng() - 0.5)), shelf + h * (0.2 * rng() - 0.12)]]);
    }
    fillBox(pen, frame, w * 0.76, shelf, w * 0.22, h * 0.022);
    fillBox(pen, boards, 0, h * 0.62, w, h * 0.38);
    for (let x = 0; x < w; x += w / 24) {
      fillBox(pen, 'rgba(0,0,0,.28)', x, h * 0.63, Math.max(1, w * 0.003), h * 0.37);
    }
    fillBox(pen, frame, 0, h * 0.605, w, h * 0.025);
    fade(pen, [[0, 'rgba(50,30,12,.4)'], [0.3, 'rgba(50,30,12,0)'], [1, 'rgba(30,18,8,.3)']], 0, 0, w, h);
  };

// ── 曬的東西 ─────────────────────────────────────────────────────────────

type Spots = readonly (readonly [number, number])[];
const TEE: Spots = [
  [-0.16, 0.05], [0.16, 0.05], [0.5, 0.14], [0.68, 0.42], [0.47, 0.5], [0.38, 0.38], [0.37, 1], [-0.37, 1], [-0.38, 0.38], [-0.47, 0.5], [-0.68, 0.42], [-0.5, 0.14],
];
const TROUSERS: Spots = [[-0.32, 0.04], [0.32, 0.04], [0.37, 1.3], [0.1, 1.3], [0, 0.42], [-0.1, 1.3], [-0.37, 1.3]];
const TOWEL: Spots = [[-0.42, 0], [0.42, 0], [0.4, 1.02], [-0.42, 1.05]];
const SOCK: Spots = [[-0.1, 0.04], [0.1, 0.04], [0.1, 0.32], [0.24, 0.42], [0.2, 0.52], [-0.04, 0.48], [-0.1, 0.38]];

/** 一竿衣服：沒畫的地方看得穿。[形狀, 中心（0–1）, 大小（0–1 是竿子到底）, 顏色, 橫條的顏色]。 */
const line =
  (items: readonly (readonly [spots: Spots, at: number, scale: number, color: string, band?: string])[]): SignPainter =>
  (pen, w, h) => {
    for (const [spots, at, scale, color, band] of items) {
      const size = h * scale;
      shape(pen, color, spots.map(([x, y]) => [at * w + x * size, y * size] as const));
      pen.save();
      // 橫條與陰影只畫在布上。
      pen.globalCompositeOperation = 'source-atop';
      for (let stripe = 0; band !== undefined && stripe < 5; stripe += 1) {
        fillBox(pen, band, at * w - size * 0.7, size * (0.2 + 0.18 * stripe), size * 1.4, size * 0.07);
      }
      const light = pen.createLinearGradient(at * w - size * 0.45, 0, at * w + size * 0.45, 0);
      for (const [stop, tone] of [[0, 'rgba(0,0,0,.05)'], [0.35, 'rgba(0,0,0,.2)'], [0.55, 'rgba(255,255,255,.12)'], [1, 'rgba(0,0,0,.24)']] as const) {
        light.addColorStop(stop, tone);
      }
      pen.fillStyle = light;
      pen.fillRect(at * w - size * 0.7, 0, size * 1.4, h);
      pen.restore();
    }
    fillBox(pen, '#c9ced0', 0, 0, w, Math.max(1, h * 0.02));
  };
export const washFamily = line([
  [TEE, 0.09, 0.72, '#dfe3e2'], [TEE, 0.27, 0.66, '#7f9fb8', '#e4e8e6'], [TROUSERS, 0.42, 0.68, '#3b4a62'], [TEE, 0.58, 0.56, '#d8a34e'],
  [SOCK, 0.69, 0.7, '#8a8f96'], [SOCK, 0.735, 0.7, '#8a8f96'], [SOCK, 0.78, 0.7, '#c26a72'], [TOWEL, 0.9, 0.78, '#e2ded2', '#c98a94'],
]);
export const washTowels = line([
  [TOWEL, 0.08, 0.86, '#d9c7a6'], [TOWEL, 0.25, 0.8, '#a9c4cc', '#eef2f0'], [TOWEL, 0.42, 0.88, '#e4e2da'], [TOWEL, 0.58, 0.7, '#cf9aa6'],
  [TEE, 0.75, 0.74, '#5c6b58'], [TEE, 0.92, 0.6, '#e6e2d6', '#4f6a8a'],
]);
/** 棉被：淺色的底、印花、縫線。 */
export const quilt =
  (ground: string, print: string): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, ground, 0, 0, w, h);
    for (let row = 0; row < 9; row += 1) {
      for (let column = 0; column < 6; column += 1) {
        circle(pen, print, (column + (row % 2 === 0 ? 0.3 : 0.75)) * (w / 6), (row + 0.5) * (h / 9), w * 0.045);
      }
    }
    for (const x of [0.25, 0.5, 0.75]) {
      fillBox(pen, 'rgba(0,0,0,.12)', w * x, 0, Math.max(1, w * 0.012), h);
    }
  };

// ── 一整架的貨 ───────────────────────────────────────────────────────────

/** 把一件東西畫在層板上：左緣 x、層板的高度 base、上面有多少空間 room；回傳這件佔了多寬。 */
export type Item = (pen: Pen, x: number, base: number, room: number, rng: Rng, row: number) => number;

/** 一面架子：一層一層的板子，由左往右擺滿；每一層的上半在上面那塊板子的影子裡。 */
export const shelves =
  (rows: number, back: string, wood: string, seed: number, item: Item): SignPainter =>
  (pen, w, h) => {
    const rng = createRng(seed);
    const tall = h / rows;
    fillBox(pen, back, 0, 0, w, h);
    for (let row = 0; row < rows; row += 1) {
      const base = (row + 0.92) * tall;
      for (let x = tall * 0.06 * rng(); x < w; ) {
        x += item(pen, x, base, tall * 0.84, rng, row);
      }
      fade(pen, [[0, 'rgba(0,0,0,.55)'], [1, 'rgba(0,0,0,0)']], 0, row * tall, w, tall * 0.5);
      fillBox(pen, wood, 0, base, w, tall * 0.08);
    }
  };
/** 圓的東西：左右兩邊暗。 */
export const roundOff = (pen: Pen, x: number, y: number, w: number, h: number): void => {
  const light = pen.createLinearGradient(x, 0, x + w, 0);
  for (const [stop, tone] of [[0, 'rgba(0,0,0,.35)'], [0.35, 'rgba(255,255,255,.18)'], [1, 'rgba(0,0,0,.38)']] as const) {
    light.addColorStop(stop, tone);
  }
  pen.save();
  pen.globalCompositeOperation = 'source-atop';
  pen.fillStyle = light;
  pen.fillRect(x, y, w, h);
  pen.restore();
};

const SPINES = [
  '#7d2a26', '#23415e', '#2f5a48', '#b98f3e', '#cfc4aa', '#53324f', '#a8502c', '#2a3038', '#75855a', '#ddd6c4', '#8c5a36', '#2f6f78', '#d9cdb0', '#5b2a22', '#8f8a78',
] as const;
/** 舊書：一套一套的書背、題簽，偶爾有幾本橫著塞在上面。 */
export const oldBooks = shelves(7, '#1c130d', '#6b4a30', 0xb00c, (pen, x, base, room, rng) => {
  const [color, tall, count] = [pick(rng, SPINES, SPINES[0]), room * (0.6 + 0.34 * rng()), 1 + Math.floor(rng() * 7)];
  const wide = room * (0.09 + 0.12 * rng());
  const label = rng() < 0.6 ? 0.25 + 0.4 * rng() : 0;
  for (let book = 0; book < count; book += 1) {
    const [left, high] = [x + book * wide, tall * (0.97 + 0.03 * rng())];
    fillBox(pen, color, left, base - high, wide * 0.9, high);
    fillBox(pen, `rgba(0,0,0,${(0.05 + 0.25 * rng()).toFixed(2)})`, left, base - high, wide * 0.9, high);
    fillBox(pen, `rgba(236,224,196,${label.toFixed(2)})`, left + wide * 0.2, base - high * 0.86, wide * 0.5, high * 0.4);
  }
  if (rng() < 0.4) {
    fillBox(pen, pick(rng, SPINES, SPINES[0]), x, base - tall - room * 0.09, wide * count, room * 0.08);
  }
  return wide * count + room * 0.03 * rng();
});

/** 咖啡店的架子：杯子、豆罐、玻璃瓶。 */
export const cups = shelves(4, '#4a3628', '#8a6238', 0xcafe, (pen, x, base, room, rng, row) => {
  if (row === 1) {
    const [wide, tall] = [room * 0.36, room * 0.66];
    pill(pen, pick(rng, ['#5a3422', '#7a4a2a', '#2f3b38', '#b08a4a'], '#5a3422'), x, base - tall, wide, tall, wide * 0.12);
    fillBox(pen, '#e8dcc0', x + wide * 0.14, base - tall * 0.62, wide * 0.72, tall * 0.3);
    fillBox(pen, '#c9a55a', x, base - tall, wide, tall * 0.16);
    roundOff(pen, x, base - tall, wide, tall);
    return wide * 1.25;
  }
  const [wide, tall] = [room * 0.34, room * (0.3 + 0.1 * rng())];
  const color = pick(rng, ['#f1ead9', '#dfe6e4', '#c9d6d0', '#e7c9a4', '#3f5a5c', '#a2503a'], '#f1ead9');
  circle(pen, color, x + wide * 0.98, base - tall * 0.55, wide * 0.16);
  pill(pen, color, x, base - tall, wide, tall, wide * 0.18);
  fillBox(pen, '#d8cfba', x - wide * 0.1, base - tall * 0.08, wide * 1.2, tall * 0.1);
  roundOff(pen, x, base - tall, wide, tall);
  return wide * (1.35 + 0.3 * rng());
});

/** 麵包架：一盤一種，圓的、長的、方的。 */
export const loaves = shelves(5, '#6f4d30', '#b98a54', 0xb4ea, (pen, x, base, room, rng, row) => {
  const [wide, tall] = [room * (row % 2 === 0 ? 0.62 : 0.9) * (0.92 + 0.16 * rng()), room * (row === 3 ? 0.62 : 0.42)];
  pill(pen, pick(rng, ['#b87434', '#a8622a', '#c98a48', '#94541f'], '#b87434'), x, base - tall, wide, tall, tall * 0.42);
  pill(pen, 'rgba(255,220,160,.35)', x + wide * 0.16, base - tall * 0.9, wide * 0.5, tall * 0.3, tall * 0.14);
  roundOff(pen, x, base - tall, wide, tall);
  return wide * 1.06;
});

const GLAZES = ['#e9e4d6', '#2f4f80', '#cfdcd4', '#7a4a34', '#a9b7a0', '#e2c79a', '#34403f', '#c98a7a'] as const;
/** 雜貨店的碗盤：疊起來的碗、立著的盤子、茶壺與花瓶。 */
export const crockery = shelves(5, '#d9cfba', '#a07a4e', 0x9005, (pen, x, base, room, rng) => {
  const [color, kind] = [pick(rng, GLAZES, GLAZES[0]), rng()];
  if (kind < 0.42) {
    const wide = room * (0.44 + 0.16 * rng());
    const count = 2 + Math.floor(rng() * 4);
    for (let bowl = 0; bowl < count; bowl += 1) {
      const y = base - room * 0.1 * bowl;
      shape(pen, bowl % 2 === 0 ? color : pick(rng, GLAZES, color), [[x, y - room * 0.2], [x + wide, y - room * 0.2], [x + wide * 0.74, y], [x + wide * 0.26, y]]);
    }
    roundOff(pen, x, base - room * 0.7, wide, room * 0.7);
    return wide * 1.16;
  }
  if (kind < 0.7) {
    const radius = room * (0.28 + 0.12 * rng());
    circle(pen, color, x + radius, base - radius, radius);
    circle(pen, 'rgba(255,255,255,.25)', x + radius, base - radius, radius * 0.68);
    circle(pen, pick(rng, GLAZES, color), x + radius, base - radius, radius * 0.3);
    return radius * 2.1;
  }
  const [wide, tall] = [room * 0.36, room * (0.5 + 0.3 * rng())];
  pill(pen, color, x, base - tall * 0.8, wide, tall * 0.8, wide * 0.42);
  fillBox(pen, color, x + wide * 0.34, base - tall, wide * 0.32, tall * 0.4);
  roundOff(pen, x, base - tall, wide, tall);
  return wide * 1.25;
});

const GATEAUX = [
  { cream: '#fbf2de', middle: '#e8909c', fruit: '#d42c3c' }, { cream: '#5a3320', middle: '#8a5a3a', fruit: '#e9d3a0' },
  { cream: '#f3dfa0', middle: '#d9a84a', fruit: '#8a4a20' }, { cream: '#f6d6dc', middle: '#fbf2de', fruit: '#f3a9bd' },
] as const;
/** 蛋糕櫃：兩層，一塊一塊的蛋糕排得整整齊齊，前面插著小價牌。 */
export const cakes = shelves(2, '#f3e8cf', '#d9dcd8', 0xca4e, (pen, x, base, room, rng, row) => {
  const [wide, tall] = [room * 0.42, room * 0.4];
  const { cream, middle, fruit } = pick(rng, GATEAUX, GATEAUX[0]);
  fillBox(pen, cream, x, base - tall, wide, tall);
  fillBox(pen, middle, x, base - tall * 0.6, wide, tall * 0.18);
  circle(pen, fruit, x + wide * 0.5, base - tall * 1.08, wide * 0.17);
  if (row === 0 || rng() < 0.5) {
    fillBox(pen, '#ffffff', x + wide * 0.2, base - tall * 0.24, wide * 0.6, tall * 0.24);
  }
  return wide * 1.3;
});

/** 花店的冷藏櫃：一桶一桶紮好的花。 */
export const bouquets = shelves(3, '#c9d3c6', '#8d9a88', 0xf10e, (pen, x, base, room, rng) => {
  const [wide, tall] = [room * (0.34 + 0.08 * rng()), room * 0.34];
  const petal = pick(rng, ['#d8485a', '#f0a5b8', '#f2ede0', '#eec04a', '#8f6fb0', '#e98a4a', '#f7dbe2'], '#d8485a');
  for (let leaf = 0; leaf < 9; leaf += 1) {
    circle(pen, leaf % 2 === 0 ? '#4f7340' : '#6a8a52', x + wide * rng(), base - tall - room * 0.32 * rng(), wide * 0.2);
  }
  for (let bloom = 0; bloom < 13; bloom += 1) {
    const [cx, cy] = [x + wide * (0.02 + 0.96 * rng()), base - tall - room * (0.08 + 0.42 * rng())];
    circle(pen, petal, cx, cy, wide * 0.14);
    circle(pen, 'rgba(0,0,0,.18)', cx, cy + wide * 0.03, wide * 0.06);
  }
  shape(pen, '#a9b3ae', [[x, base - tall], [x + wide, base - tall], [x + wide * 0.86, base], [x + wide * 0.14, base]]);
  roundOff(pen, x, base - tall, wide, tall);
  return wide * 1.16;
});
