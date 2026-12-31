// 5-4 夜街一樓的店共用的零件（西側 neonWest*.ts，東側照樣用）：開著燈的店面、貨架、堆到人行道上的貨、價格牌、
// 立在地上的燈箱、暖簾、圓椅。朝 +Z 做：牆面在 z = 0、x 往看的人的右手邊。單位是英尺。
import { CylinderGeometry, LatheGeometry, Vector2, type BufferGeometry } from 'three';
import { degToRad } from '../core/units';
import { createRng } from '../core/rng';
import { GROCERY, face, fluorescent, item, lightRoom, plain, roomShell, stocked, turned, type Rgb } from './interiorKit';
import { fillBox, flat, write, type Pen, type SignPainter } from './japanSigns';
import { dim, type Build } from './neonKit';
import { finBox, spread, tubes } from './neonSigns';
import { block, only, shade, type Point } from './partShapes';
import { tube, type Opening } from './storefrontKit';

interface ShopRoom {
  readonly x0: number;
  readonly x1: number;
  readonly back: number;
  readonly ceiling: number;
  readonly colors: readonly [floor: number, wall: number, ceiling: number];
  /** 店裡的光：乘在每一樣東西的顏色上。 */
  readonly light: Rgb;
  /** 天花板的燈：由前往後幾排、一排幾支、一支多長、多亮。 */
  readonly lamps: readonly [rows: number, columns: number, length: number];
  readonly lamp: Rgb;
}

/** 開著燈的店面：地板、牆、天花板、一排一排的燈，與店裡的東西。 */
export function shopRoom({ parts, options }: Build, room: ShopRoom, goods: readonly BufferGeometry[]): void {
  const { x0, x1, back, ceiling, colors: [floorColor, wallColor, ceilingColor], light, lamps: [rows, columns, length], lamp } = room;
  const power = options.lampsLit ? 1 : 0.5;
  const shellOf = roomShell({ x0, x1, frontZ: -0.2, backZ: back, ceiling, floorColor, wallColor, ceilingColor });
  parts.inside.push(...lightRoom([...shellOf, ...goods], dim(light, power), back));
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const [x, z] = [x0 + ((x1 - x0) * (column + 0.5)) / columns, (back * (row + 0.5)) / rows];
      parts.inside.push(fluorescent(x, ceiling - 0.12, z, length, dim(lamp, power)));
    }
  }
}

/** 一座與街道垂直的貨架，兩面都是貨：從 z0（後）到 z1（前）。 */
export function gondola(x: number, wide: number, [z0, z1]: readonly [number, number], rows: number, seed: number): BufferGeometry[] {
  const half = wide / 2;
  const top = 0.35 + rows * 1.15;
  return [
    stocked([x - half, z0], [x - half, z1], 0.35, rows, GROCERY, seed * 0.31),
    stocked([x + half, z1], [x + half, z0], 0.35, rows, GROCERY, seed * 0.47 + 0.2),
    stocked([x - half, z1], [x + half, z1], 0.35, rows, GROCERY, seed * 0.61 + 0.5),
    plain(only(block(x - half, x + half, 0, 0.35, z0, z1, 0xd8d8d4), 'front', 'left', 'right')),
    plain(only(block(x - half, x + half, top, top + 0.12, z0, z1, 0xe8e8e4), 'front', 'left', 'right', 'up')),
  ];
}

// ── 貨與價格 ─────────────────────────────────────────────────────────────

/** 一排貨的底色與標籤上的字色；日用品多半是白底配一個顏色。 */
const WRAPS = [
  ['#eef2f6', '#2a5cb0'], ['#f4dfe6', '#c03a6a'], ['#d3e6f5', '#1f6fb0'], ['#dcebd2', '#2f7a44'], ['#f5ecca', '#c8781a'], ['#c8372a', '#fff2d8'],
  ['#24559c', '#eaf2ff'], ['#e0842a', '#fff6e0'], ['#2c8450', '#f2ffe8'], ['#e9e4da', '#6a4a32'], ['#6a3f86', '#f4e6ff'],
] as const;
type Wrap = (typeof WRAPS)[number];

/** 透明的塑膠袋、紙盒上的反光：左上亮、右下暗。 */
function sheen(pen: Pen, [x, y, w, h]: Opening): void {
  const light = pen.createLinearGradient(x, y, x + w, y + h);
  light.addColorStop(0, 'rgba(255,255,255,.32)');
  light.addColorStop(0.35, 'rgba(255,255,255,0)');
  light.addColorStop(1, 'rgba(0,0,0,.3)');
  pen.fillStyle = light;
  pen.fillRect(x, y, w, h);
}
/** 一袋衛生紙：塑膠袋裡看得到一捲一捲的圓。 */
function rolls(pen: Pen, [x, y, w, h]: Opening, [paper, ink]: Wrap): void {
  fillBox(pen, paper, x, y, w, h);
  fillBox(pen, ink, x, y + h * 0.1, w, h * 0.3);
  write(pen, '12ロール', [x + w * 0.08, y + h * 0.13, w * 0.84, h * 0.24], { color: paper });
  pen.lineWidth = Math.max(1, w * 0.02);
  for (let index = 0; index < 8; index += 1) {
    const [cx, cy, radius] = [x + w * (0.14 + 0.24 * (index % 4)), y + h * (index < 4 ? 0.56 : 0.82), w * 0.105];
    for (const [r, tone] of [[radius, '#ffffff'], [radius * 0.35, 'rgba(120,110,100,.7)']] as const) {
      pen.beginPath();
      pen.arc(cx, cy, r, 0, Math.PI * 2);
      pen.fillStyle = tone;
      pen.fill();
    }
  }
  sheen(pen, [x, y, w, h]);
}
/** 一瓶洗髮精或清潔劑：瓶蓋、肩膀、標籤，左右兩邊暗。 */
function bottle(pen: Pen, [x, y, w, h]: Opening, [body, ink]: Wrap): void {
  fillBox(pen, ink, x + w * 0.36, y + h * 0.03, w * 0.28, h * 0.13);
  pen.fillStyle = body;
  pen.beginPath();
  pen.moveTo(x + w * 0.1, y + h);
  pen.lineTo(x + w * 0.1, y + h * 0.32);
  pen.quadraticCurveTo(x + w * 0.12, y + h * 0.16, x + w * 0.38, y + h * 0.15);
  pen.lineTo(x + w * 0.62, y + h * 0.15);
  pen.quadraticCurveTo(x + w * 0.88, y + h * 0.16, x + w * 0.9, y + h * 0.32);
  pen.lineTo(x + w * 0.9, y + h);
  pen.fill();
  fillBox(pen, ink, x + w * 0.16, y + h * 0.44, w * 0.68, h * 0.12);
  fillBox(pen, 'rgba(255,255,255,.8)', x + w * 0.16, y + h * 0.58, w * 0.68, h * 0.24);
  fillBox(pen, ink, x + w * 0.24, y + h * 0.64, w * 0.44, h * 0.05);
  const round = pen.createLinearGradient(x + w * 0.1, 0, x + w * 0.9, 0);
  round.addColorStop(0, 'rgba(0,0,0,.42)');
  round.addColorStop(0.35, 'rgba(255,255,255,.2)');
  round.addColorStop(1, 'rgba(0,0,0,.45)');
  pen.fillStyle = round;
  pen.fillRect(x + w * 0.1, y + h * 0.2, w * 0.8, h * 0.8);
}
/** 一盒面紙、藥、點心：色帶、品名、一個圓標。 */
function carton(pen: Pen, [x, y, w, h]: Opening, [paper, ink]: Wrap): void {
  fillBox(pen, paper, x, y, w, h);
  fillBox(pen, ink, x, y + h * 0.66, w, h * 0.2);
  pen.fillStyle = ink;
  pen.beginPath();
  pen.arc(x + w * 0.2, y + h * 0.36, Math.min(w, h) * 0.2, 0, Math.PI * 2);
  pen.fill();
  fillBox(pen, ink, x + w * 0.42, y + h * 0.2, w * 0.46, h * 0.14);
  fillBox(pen, ink, x + w * 0.42, y + h * 0.42, w * 0.32, h * 0.07);
  sheen(pen, [x, y, w, h]);
}
const DRAW = { rolls, bottle, carton } as const;

/** 疊起來的貨的正面：一層一層同樣的東西，前緣是一張一張紅字的價格卡。 */
export const pile =
  (kind: keyof typeof DRAW, rows: number, columns: number, seed: number): SignPainter =>
  (pen, w, h) => {
    const rng = createRng(seed);
    const wrap = (): Wrap => WRAPS[Math.floor(rng() * WRAPS.length)] ?? WRAPS[0];
    fillBox(pen, '#14171a', 0, 0, w, h);
    const [wide, tall] = [w / columns, h / rows];
    for (let row = 0; row < rows; row += 1) {
      let goods = wrap();
      for (let column = 0; column < columns; column += 1) {
        if (rng() < 0.3) {
          goods = wrap();
        }
        // 偶爾被拿走一個，看得到後面的黑。
        if (rng() > 0.05) {
          DRAW[kind](pen, [column * wide + wide * 0.03, (row + 0.05 * rng()) * tall, wide * 0.94, tall * 0.85], goods);
        }
      }
      fillBox(pen, '#d9dad4', 0, (row + 0.9) * tall, w, tall * 0.1);
      for (let tag = 0.15; tag < columns; tag += 1.3 + rng()) {
        fillBox(pen, rng() < 0.5 ? '#ffe22e' : '#ffffff', tag * wide, (row + 0.86) * tall, wide * 0.8, tall * 0.13);
        fillBox(pen, '#d0201a', (tag + 0.12) * wide, (row + 0.89) * tall, wide * 0.56, tall * 0.07);
      }
    }
    // 越靠近地面越暗。
    const fade = pen.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, 'rgba(0,0,0,0)');
    fade.addColorStop(1, 'rgba(8,10,14,.5)');
    pen.fillStyle = fade;
    pen.fillRect(0, 0, w, h);
  };

/** 手寫的特價牌：黃底紅字，數字特別大。 */
export const priceCard =
  (word: string, price: string, bg = '#ffe52a', ink = '#d8180f'): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, bg, 0, 0, w, h);
    fillBox(pen, ink, 0, 0, w, h * 0.33);
    write(pen, word, [w * 0.05, h * 0.02, w * 0.9, h * 0.29], { color: '#ffffff' });
    spread(pen, price, [w * 0.05, h * 0.36, w * 0.9, h * 0.58], { color: ink, outline: ink, outlineWidth: 0.05 });
  };
export const PRICES = [
  priceCard('お買得', '298円'), priceCard('特価', '98円'), priceCard('本日限り', '498円', '#ffffff'), priceCard('まとめ買い', '3点千円'), priceCard('超目玉', '178円', '#ffffff'),
] as const;

/** 掛著或插著的牌子。 */
export function card({ faces }: Build, [x, y, z]: Point, size: readonly [number, number], paint: SignPainter, { glow = 0.95, px = 54, facingDeg = 180 } = {}): void {
  faces.push({ size, shape: flat(size, [x, y, z], facingDeg), paint, glow, px });
}

/** 推到人行道上的一落貨：底下是鐵籠車，正面與兩側都看得到貨。 */
export function wagon(build: Build, [x0, x1, y0, y1]: Opening, [z0, z1]: readonly [number, number], paint: SignPainter, price?: SignPainter): void {
  const { parts, faces, low } = build;
  const [size, middle] = [[x1 - x0, y1 - y0] as const, (y0 + y1) / 2];
  faces.push({ size, shape: flat(size, [(x0 + x1) / 2, middle, z1]), paint, glow: 0.85, px: 58 });
  for (const [x, facing] of [[x0, 270], [x1, 90]] as const) {
    faces.push({ size, shape: flat([z1 - z0, y1 - y0], [x, middle, (z0 + z1) / 2], facing), paint, glow: 0.6, px: 58 });
  }
  parts.matte.push(only(block(x0, x1, y1 - 0.02, y1, z0, z1, 0xb9b4a6), 'up'));
  parts.metal.push(only(block(x0 - 0.04, x1 + 0.04, y0 - 0.14, y0, z0, z1 + 0.04, 0xb8bcbd), 'front', 'left', 'right'));
  for (const x of low ? [] : [x0, x1 - 0.1]) {
    parts.metal.push(only(block(x, x + 0.1, 0, y0, z1 - 0.12, z1 - 0.02, 0x8d9294), 'front', 'left', 'right'));
  }
  if (price !== undefined) {
    card(build, [(x0 + x1) / 2, y1 + 0.52, z1 - 0.12], [1.5, 1], price);
  }
}

// ── 店門口 ───────────────────────────────────────────────────────────────

/** 立在人行道上的燈箱，左右兩面都亮：從 z 開始、往街上寬 w。 */
export function standSign(build: Build, x: number, z: number, [w, h]: readonly [number, number], paint: SignPainter, glow = 1.3): void {
  finBox(build, { x, y: 0.42, width: w, height: h, out: z, thick: 0.6, paint, glow, px: 44, frame: 0xc9ccca });
  build.parts.trim.push(only(block(x - 0.5, x + 0.5, 0, 0.42, z + 0.1, z + w - 0.1, 0x33373a), 'front', 'back', 'left', 'right', 'up'));
}

/** 只有一行字的牌子。 */
export const plate =
  (text: string, bg: string, ink: string, font: 'gothic' | 'mincho' = 'gothic'): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, bg, 0, 0, w, h);
    spread(pen, text, [w * 0.05, h * 0.1, w * 0.9, h * 0.8], { color: ink, font });
  };
/** 牌面的幾行字：第一行是顏色塊。 */
export const board =
  (head: readonly [text: string, bg: string, ink: string], rows: readonly string[], bg: string, ink: string): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, bg, 0, 0, w, h);
    const top = Math.min(h * 0.34, w * 0.62);
    fillBox(pen, head[1], 0, 0, w, top);
    spread(pen, head[0], [w * 0.06, top * 0.1, w * 0.88, top * 0.8], { color: head[2], font: 'mincho' });
    const tall = (h - top) / rows.length;
    rows.forEach((row, index) => write(pen, row, [w * 0.07, top + (index + 0.12) * tall, w * 0.86, tall * 0.76], { color: ink }));
    tubes(pen, w, h);
  };

/** 暖簾：一幅一幅的布，中間裂開；字一幅一個。 */
export const noren =
  (text: string, cloth: string, ink: string): SignPainter =>
  (pen, w, h) => {
    const letters = [...text];
    const wide = w / letters.length;
    letters.forEach((letter, index) => {
      const x = index * wide;
      fillBox(pen, cloth, x + (index === 0 ? 0 : wide * 0.025), 0, wide * 0.96, h);
      fillBox(pen, cloth, x, 0, wide, h * 0.16);
      for (const fold of [0.16, 0.52, 0.84]) {
        fillBox(pen, 'rgba(0,0,0,.22)', x + wide * fold, h * 0.08, wide * 0.05, h * 0.92);
      }
      write(pen, letter, [x + wide * 0.12, h * 0.2, wide * 0.76, h * 0.66], { color: ink, font: 'mincho' });
    });
    fillBox(pen, '#c8a468', 0, 0, w, h * 0.05);
  };
export function hangNoren({ faces, parts }: Build, [x0, x1, y0, y1]: Opening, z: number, paint: SignPainter, px = 40): void {
  const size = [x1 - x0, y1 - y0] as const;
  faces.push({ size, shape: flat(size, [(x0 + x1) / 2, (y0 + y1) / 2, z]), paint, glow: 0.8, cloth: true, px });
  parts.trim.push(only(block(x0 - 0.3, x1 + 0.3, y1 - 0.02, y1 + 0.08, z - 0.05, z + 0.05, 0xa88654), 'front', 'left', 'right', 'up', 'down'));
}

/** 掛著的紅燈籠：[x, y, z] 是頂端。一整排都是同一張畫（japanKit.ts 的 lanternPaint），字朝街。 */
export function redLantern({ parts, faces, low }: Build, [x, y, z]: Point, [radius, height]: readonly [number, number], paint: SignPainter, glow: number): void {
  const [rows, sides, ring] = [low ? 4 : 9, low ? 8 : 16, height * 0.08];
  const bottom = y - ring - height;
  const profile = Array.from({ length: rows + 1 }, (_, index) => {
    const from = Math.abs((2 * index) / rows - 1);
    return new Vector2(radius * (1 - 0.4 * from ** 3), bottom + (index / rows) * height);
  });
  // 字畫在一圈的四分之一與四分之三，轉到朝街與朝牆的兩面。
  const paper = new LatheGeometry(profile, sides).rotateY(degToRad(-90)).translate(x, 0, z);
  faces.push({ size: [2 * Math.PI * radius, height], shape: paper, paint, glow, px: 60 });
  const end = radius * 0.62;
  parts.enamel.push(...[y - ring, bottom - ring].map((at) => tube(end, end, ring, x, at, z, 0x17120f, low ? 5 : 12)));
}

/** 圓椅：一根鐵柱、一塊圓墊；低畫質只有圓墊。 */
export const stool = (x: number, z: number, color: number, low: boolean): BufferGeometry[] => [
  ...(low ? [] : [turned([[0.55, 0], [0.5, 0.08], [0.09, 0.14], [0.09, 1.95]], x, z, 0x9a9d9f, 6)]),
  turned([[0.6, 2.05], [0.58, 2.2], [0, 2.24]], x, z, color, low ? 6 : 12),
];
/** 吧檯或櫃台：前板與凸出來的檯面。 */
export const counter = ([x0, x1]: readonly [number, number], [z0, z1]: readonly [number, number], height: number, front: number, top: number): BufferGeometry[] => [
  item(x0, x1, 0, height - 0.15, z0, z1 - 0.25, front),
  plain(only(block(x0, x1, height - 0.15, height, z0, z1, top), 'front', 'left', 'right', 'up', 'down')),
];
/** 牆上一排貼著的東西：一塊一塊長方形。 */
export const row = (from: number, to: number, count: number, [y0, y1]: readonly [number, number], z: number, colors: readonly number[], fill = 0.82): BufferGeometry[] =>
  Array.from({ length: count }, (_, index) => {
    const x = from + ((to - from) * index) / count;
    return face(x, x + ((to - from) / count) * fill, y0, y1, z, colors[index % colors.length] ?? 0xffffff);
  });

/** 包著草蓆的酒樽，只有朝街的半圈：上下的草繩、中間的大字。 */
export const barrelPaint =
  (word: string, ink: string, mark: string): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, '#d9c79c', 0, 0, w, h);
    for (let straw = 0; straw < 40; straw += 1) {
      fillBox(pen, straw % 2 === 0 ? 'rgba(120,90,40,.22)' : 'rgba(255,245,210,.2)', (straw / 40) * w, 0, w / 90, h);
    }
    fillBox(pen, mark, w * 0.2, h * 0.16, w * 0.6, h * 0.68);
    write(pen, word, [w * 0.24, h * 0.2, w * 0.52, h * 0.6], { color: ink, font: 'mincho' });
    for (const y of [0.03, 0.89]) {
      fillBox(pen, '#8a6a34', 0, h * y, w, h * 0.08);
      fillBox(pen, 'rgba(255,240,190,.35)', 0, h * y, w, h * 0.025);
    }
    const round = pen.createLinearGradient(0, 0, w, 0);
    round.addColorStop(0, 'rgba(10,6,0,.75)');
    round.addColorStop(0.35, 'rgba(10,6,0,0)');
    round.addColorStop(0.65, 'rgba(10,6,0,0)');
    round.addColorStop(1, 'rgba(10,6,0,.75)');
    pen.fillStyle = round;
    pen.fillRect(0, 0, w, h);
  };
export function barrel({ parts, faces, low }: Build, [x, y, z]: Point, paint: SignPainter, glow = 0.7): void {
  const [radius, tall, sides] = [0.98, 1.86, low ? 6 : 10];
  const shape = new CylinderGeometry(radius, radius, tall, sides, 1, true, -Math.PI / 2, Math.PI).translate(x, y + tall / 2, z);
  faces.push({ size: [3.2, tall], shape, paint, glow, px: 40 });
  parts.matte.push(only(block(x - radius * 0.72, x + radius * 0.72, y + tall - 0.02, y + tall, z - 0.5, z + radius * 0.72, shade(0xa8894e, 0.8)), 'up'));
}

// ── 客人 ─────────────────────────────────────────────────────────────────

/** 店裡的客人，畫的是背影：四周是空的，店裡的光勾出肩膀的邊。places 是一個一個站在哪裡（0–1）。 */
export const backs =
  (seed: number, places: readonly number[]): SignPainter =>
  (pen, w, h) => {
    const rng = createRng(seed);
    for (const place of places) {
      const [x, tall] = [place * w, h * (0.86 + 0.13 * rng())];
      const [half, top, hem] = [tall * (0.135 + 0.025 * rng()), h - tall, rng() < 0.35 ? 0.72 : 0.56];
      const [coat, trousers] = [['#1a1c26', '#3a2f28', '#22303a', '#8f8a80', '#4a2a26', '#5a5a4a'][Math.floor(rng() * 6)] ?? '#1a1c26', rng() < 0.7 ? '#14151b' : '#2a2724'];
      for (const [leg, foot] of [[-0.55, -0.62], [0.1, 0.24]] as const) {
        pen.fillStyle = trousers;
        pen.beginPath();
        for (const [dx, y] of [[leg, 0.5], [leg + 0.5, 0.5], [foot + 0.42, 1], [foot, 1]] as const) {
          pen.lineTo(x + dx * half, top + y * tall);
        }
        pen.fill();
      }
      for (const [grow, color] of [[0.07, 'rgba(255,196,120,1)'], [0, coat]] as const) {
        // 肩膀往下微微收腰，外套的下襬又放開。
        const at = (dx: number, y: number): [number, number] => [x + dx * half * (1 + grow), top + (y - grow * 0.1) * tall];
        pen.fillStyle = color;
        pen.beginPath();
        pen.moveTo(...at(-0.3, 0.155));
        pen.quadraticCurveTo(...at(-0.95, 0.165), ...at(-1, 0.26));
        pen.lineTo(...at(-1.04, 0.5));
        pen.lineTo(...at(-0.78, hem));
        pen.lineTo(...at(0.78, hem));
        pen.lineTo(...at(1.04, 0.5));
        pen.lineTo(...at(1, 0.26));
        pen.quadraticCurveTo(...at(0.95, 0.165), ...at(0.3, 0.155));
        pen.fill();
      }
      if (rng() < 0.4) {
        fillBox(pen, '#2a1c14', x + half * 0.7, top + tall * 0.5, half * 0.9, tall * 0.13);
      }
      pen.fillStyle = rng() < 0.75 ? '#17120f' : '#5a4030';
      pen.beginPath();
      pen.ellipse(x, top + tall * 0.08, tall * 0.062, tall * 0.078, 0, 0, Math.PI * 2);
      pen.fill();
    }
  };
/** 一排人站在 (x, y, z)：一片鏤空的畫，寬 wide，最高的人 5.8 ft。 */
export function crowd({ faces }: Build, [x, y, z]: Point, wide: number, paint: SignPainter, px: number): void {
  const size = [wide, 5.8] as const;
  faces.push({ size, shape: flat(size, [x, y + 2.9, z]), paint, glow: 0.8, cloth: true, px });
}
