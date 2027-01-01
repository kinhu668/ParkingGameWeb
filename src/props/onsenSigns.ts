// 5-5 溫泉街的招牌：刻了字的木板、紙糊的行燈、染的暖簾，與把它們掛上去的架子、小屋頂、上面的雪與燈。
// 畫的時候用像素（japanSigns.ts），掛的時候用英尺；店名都是一般的行業名。
import { CircleGeometry, ConeGeometry, LatheGeometry, Vector2, Vector3 } from 'three';
import { createRng } from '../core/rng';
import type { LightPanel } from '../render/lightBake';
import { turned } from './alleyKit';
import { timber } from './backyardHouses';
import { glowing, type Rgb } from './interiorKit';
import { fillBox, flat, write, type Lettering, type SignPainter } from './japanSigns';
import { tinted } from './lotProps';
import { signLamp } from './nightSouthKit';
import { bar, only, polygons, shade, type Point } from './partShapes';
import type { Spot } from './plazaStores';
import { powerOf, signBoard, type ShowaShop } from './showaKit';
import { snowCap } from './snowKit';
import type { Opening } from './storefrontKit';

// ── 畫 ───────────────────────────────────────────────────────────────

export interface Carved {
  readonly text: string;
  readonly ground: string;
  readonly ink: string;
  readonly font?: Lettering['font'];
  /** 字佔牌子的寬度；左邊從哪裡開始（0–1），不給就置中。 */
  readonly wide?: number;
  readonly from?: number;
  /** 旁邊的小字：內容、從哪裡開始、多寬、直的還是橫的。 */
  readonly small?: readonly (readonly [text: string, from: number, wide: number, vertical?: true])[];
  /** 上面有幾盞燈照下來；0 = 沒有。 */
  readonly lamps?: number;
  readonly line?: string;
  readonly seed: number;
}

/** 刻了字、字裡塗了顏料的木板：橫的木紋、字的邊緣一圈暗的刻痕、上面的燈照出來的一團一團的光。 */
export const carved =
  ({ text, ground, ink, font = 'mincho', wide, from, small = [], lamps = 2, line, seed }: Carved): SignPainter =>
  (pen, width, height) => {
    const rng = createRng(seed);
    fillBox(pen, ground, 0, 0, width, height);
    for (let y = 0; y < height; y += 1.5) {
      const tone = rng();
      fillBox(pen, tone < 0.5 ? `rgba(0,0,0,${String(0.16 * tone)})` : `rgba(255,214,160,${String(0.1 * (tone - 0.5))})`, 0, y, width, 1.5);
    }
    // 木板的接縫與幾道長的裂紋。
    for (let crack = 0; crack < 5; crack += 1) {
      fillBox(pen, 'rgba(0,0,0,0.3)', rng() * width * 0.7, rng() * height, width * (0.1 + 0.3 * rng()), Math.max(1, height * 0.006));
    }
    if (line !== undefined) {
      pen.strokeStyle = line;
      pen.lineWidth = height * 0.022;
      pen.strokeRect(height * 0.08, height * 0.08, width - height * 0.16, height * 0.84);
    }
    const letters = [...text];
    const span = wide ?? Math.min(0.78, (letters.length * height * 0.9) / width);
    const each = (span * width) / letters.length;
    letters.forEach((letter, index) => {
      const box = [width * (from ?? 0.5 - span / 2) + each * (index + 0.03), height * 0.1, each * 0.94, height * 0.8] as const;
      const cut = height * 0.018;
      write(pen, letter, [box[0] - cut, box[1] - cut, box[2], box[3]], { color: 'rgba(0,0,0,0.75)', font, outline: 'rgba(0,0,0,0.75)', outlineWidth: 0.07 });
      write(pen, letter, box, { color: ink, font, outline: ink, outlineWidth: 0.035 });
    });
    for (const [words, start, share, vertical] of small) {
      write(
        pen, words, [width * start, height * (vertical ? 0.14 : 0.36), width * share, height * (vertical ? 0.72 : 0.3)],
        { color: ink, font, ...(vertical ? { vertical } : {}) },
      );
    }
    // 雪水沿著上緣流下來的痕。
    for (let drip = 0; drip < width / height * 5; drip += 1) {
      const [x, long] = [rng() * width, height * (0.1 + 0.5 * rng() ** 2)];
      const run = pen.createLinearGradient(0, 0, 0, long);
      run.addColorStop(0, 'rgba(10,6,3,0.32)');
      run.addColorStop(1, 'rgba(10,6,3,0)');
      pen.fillStyle = run;
      pen.fillRect(x, 0, height * (0.01 + 0.03 * rng()), long);
    }
    if (lamps > 0) {
      fillBox(pen, 'rgba(8,5,3,0.42)', 0, 0, width, height);
      pen.globalCompositeOperation = 'lighter';
      for (let lamp = 0; lamp < lamps; lamp += 1) {
        const x = (width * (lamp + 0.5)) / lamps;
        const pool = pen.createRadialGradient(x, -height * 0.1, 0, x, -height * 0.1, Math.max(height * 1.5, (width / lamps) * 0.62));
        pool.addColorStop(0, 'rgba(255,190,110,0.34)');
        pool.addColorStop(0.5, 'rgba(255,180,100,0.12)');
        pool.addColorStop(1, 'rgba(255,170,90,0)');
        pen.fillStyle = pool;
        pen.fillRect(0, 0, width, height);
      }
      pen.globalCompositeOperation = 'source-over';
    }
  };

/** 行燈的紙：裡面的燈在中間偏下，越往邊緣越暗；直寫的字。 */
export const paperLamp =
  (text: string, { ink = '#1c1613', paper = '#fff1d2', mark }: { readonly ink?: string; readonly paper?: string; readonly mark?: string } = {}): SignPainter =>
  (pen, width, height) => {
    fillBox(pen, paper, 0, 0, width, height);
    const glow = pen.createRadialGradient(width / 2, height * 0.55, width * 0.1, width / 2, height * 0.55, height * 0.62);
    glow.addColorStop(0, 'rgba(255,236,190,0)');
    glow.addColorStop(0.7, 'rgba(214,140,60,0.26)');
    glow.addColorStop(1, 'rgba(150,80,30,0.5)');
    pen.fillStyle = glow;
    pen.fillRect(0, 0, width, height);
    const top = mark === undefined ? 0.05 : 0.2;
    if (mark !== undefined) {
      write(pen, mark, [width * 0.2, height * 0.04, width * 0.6, height * 0.13], { color: '#a8281c', font: 'mincho' });
    }
    write(pen, text, [width * 0.12, height * top, width * 0.76, height * (0.95 - top)], { color: ink, font: 'mincho', vertical: true, outline: ink, outlineWidth: 0.03 });
  };

// ── 掛 ───────────────────────────────────────────────────────────────

/** 招牌燈的光。 */
export const SHADE_LIGHT: Rgb = [3.4, 2.3, 1.15];

export interface Hung {
  readonly paint: SignPainter;
  readonly edge: number;
  readonly glow: number;
  readonly px?: number;
  /** 上面有沒有自己的小屋頂；沒有的話雪直接積在框上。 */
  readonly roofed?: true;
  /** 燈的 x；燈罩的顏色。 */
  readonly lamps?: readonly number[];
  readonly shell?: number;
  readonly thick?: number;
}

/** 橫的木招牌：框、上面的小屋頂與雪、從上面照下來的彎頸燈。 */
export function snowySign(shop: ShowaShop, [x0, x1, y0, y1]: Opening, z: number, { paint, edge, glow, px = 24, roofed, lamps = [], shell = 0x2f3a36, thick = 0.4 }: Hung): void {
  const { parts, rng, options } = shop;
  signBoard(shop, [x0, x1, y0, y1], z, paint, edge, { glow: glow * powerOf(shop), px, thick });
  const middle = z - thick / 2;
  if (roofed) {
    // 兩片斜的小板子，像一把傘蓋在牌子上。
    const [a, b, peak, foot, half] = [x0 - 0.4, x1 + 0.4, y1 + 0.42, y1 + 0.06, thick / 2 + 0.42];
    parts.wood.push(
      polygons([
        [new Vector3(a, foot, middle + half), new Vector3(b, foot, middle + half), new Vector3(b, peak, middle), new Vector3(a, peak, middle)],
        [new Vector3(b, foot, middle - half), new Vector3(a, foot, middle - half), new Vector3(a, peak, middle), new Vector3(b, peak, middle)],
        [new Vector3(a, foot, middle - half), new Vector3(a, foot, middle + half), new Vector3(a, peak, middle)],
        [new Vector3(b, foot, middle + half), new Vector3(b, foot, middle - half), new Vector3(b, peak, middle)],
        [new Vector3(a, foot, middle - half), new Vector3(b, foot, middle - half), new Vector3(b, foot, middle + half), new Vector3(a, foot, middle + half)],
      ], shade(edge, 0.9)),
      timber([a, b], [foot - 0.1, foot + 0.02], [middle + half - 0.06, middle + half + 0.02], edge, rng, 'front', 'down'),
    );
    parts.gravel.push(snowCap(shop, [[a + 0.05, foot + 0.16, middle], [b - 0.05, foot + 0.16, middle]], 2 * half, 0.74));
  } else {
    parts.gravel.push(snowCap(shop, [[x0 + 0.02, y1, middle + 0.02], [x1 - 0.02, y1, middle + 0.02]], thick + 0.1, 0.36));
  }
  for (const x of lamps) {
    signLamp(parts, x, y1 + (roofed ? 0.36 : 0.3), z, 1.35, shell, SHADE_LIGHT, options);
  }
}

export interface Andon {
  readonly wide: number;
  readonly tall: number;
  readonly paint: SignPainter;
  readonly edge: number;
  readonly glow?: number;
}

/** 掛出牆外的行燈：四根角柱、三面糊紙，上面一個小屋頂蓋著雪；[x, y, z] 是底面的中心，牆在 z = 0。 */
export function andon(shop: ShowaShop, [x, y, z]: Point, { wide, tall, paint, edge, glow = 1.25 }: Andon): void {
  const { parts, faces, low, rng } = shop;
  const [half, top] = [wide / 2, y + tall];
  const [size, bright] = [[wide - 0.1, tall - 0.1] as const, glow * powerOf(shop)];
  for (const [dx, dz, deg] of [[-1, 0, 270], [1, 0, 90], [0, 1, 180]] as const) {
    faces.push({ size, shape: flat(size, [x + dx * (half - 0.03), y + tall / 2, z + dz * (half - 0.03)], deg), paint, glow: bright, px: 40 });
  }
  const sides = ['front', 'left', 'right'] as const;
  parts.wood.push(
    ...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([dx = 0, dz = 0]) => timber(
      [x + dx * (half - 0.06) - 0.07, x + dx * (half - 0.06) + 0.07], [y - 0.16, top + 0.1], [z + dz * (half - 0.06) - 0.07, z + dz * (half - 0.06) + 0.07], edge, rng, ...sides,
    )),
    ...[y - 0.12, top - 0.02].map((at) => timber([x - half - 0.05, x + half + 0.05], [at, at + 0.14], [z - half - 0.05, z + half + 0.05], edge, rng, ...sides, 'up', 'down')),
    ...(low ? [] : [0.3, 0.62].map((t) => timber([x - half, x + half], [y + tall * t, y + tall * t + 0.05], [z - half, z + half], edge, rng, ...sides))),
    // 小屋頂：四面斜的板子。
    polygons([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([ax = 0, az = 0], index, all) => {
      const [bx = 0, bz = 0] = all[(index + 1) % 4] ?? [];
      const eave = half + 0.34;
      return [new Vector3(x + ax * eave, top + 0.1, z + az * eave), new Vector3(x + bx * eave, top + 0.1, z + bz * eave), new Vector3(x, top + 0.62, z)];
    }), shade(edge, 0.85), new Vector3(x, top, z)),
    timber([x - half - 0.34, x + half + 0.34], [top + 0.02, top + 0.12], [z - half - 0.34, z + half + 0.34], shade(edge, 1.15), rng, ...sides, 'down'),
  );
  // 掛在牆上伸出來的兩根鐵臂上。
  parts.metal.push(...[y + 0.35, top - 0.3].map((at) => only(bar([x, at, 0], [x, at, z - half + 0.04], 0.1, 0x26231f), 'left', 'right', 'up', 'down')));
  parts.gravel.push(snowCap(shop, [[x, top + 0.16, z]], wide + 0.66, 0.78));
}

/** 掛著的紙燈籠：[x, y, z] 是上面黑圈的頂端；畫用 japanKit.ts 的 lanternPaint（字在前後各一次）。 */
export function paperLantern(shop: ShowaShop, [x, y, z]: Point, radius: number, height: number, paint: SignPainter): void {
  const { parts, faces, low } = shop;
  const [rows, sides, ring] = [low ? 3 : 8, low ? 8 : 18, height * 0.09];
  const [foot, end] = [y - ring - height, radius * 0.62];
  const belly = Array.from({ length: rows + 1 }, (_, row) => new Vector2(radius * (1 - 0.4 * Math.abs((2 * row) / rows - 1) ** 3.2), foot + (row / rows) * height));
  faces.push({ size: [2 * Math.PI * radius, height], shape: new LatheGeometry(belly, sides).rotateY(-Math.PI / 2).translate(x, 0, z), paint, glow: 1.25 * powerOf(shop), px: 72 });
  const caps: readonly Spot[][] = low
    ? [[[end, y - ring], [0.02, y]], [[0.02, foot - ring], [end, foot]]]
    : [[[end, y - ring], [end, y], [0.02, y]], [[0.02, foot - ring], [end, foot - ring], [end, foot]]];
  parts.enamel.push(...caps.map((cap) => turned(cap, x, 0, z, 0x17120f, sides)));
}

/** 樓上的一排小燈照在牆上的光：從燈往牆的方向照，不照到街上；[x0, x1] 是牆的兩端。 */
export const wallGlow = ([x0, x1]: Spot, y: number, z: number, strength: number): LightPanel =>
  ({ at: [(x0 + x1) / 2, y, z], facing: 0, size: [x1 - x0 - 2, 1], color: 0xffc98a, strength });

/** 掛在屋簷下的小燈：搪瓷的圓笠、底下亮著；[x, y, z] 是笠口的中心，線往上拉到 ceiling；頭上沒有簷的，用鐵管從牆上伸出來。 */
export function eaveLamp({ parts, low, options: { lampsLit } }: ShowaShop, [x, y, z]: Point, ceiling: number | 'wall', shell: number): void {
  const sides = low ? 5 : 10;
  parts.enamel.push(low
    ? tinted(new ConeGeometry(0.4, 0.32, sides, 1, true).translate(x, y + 0.16, z), shell)
    : turned([[0.4, 0], [0.33, 0.12], [0.13, 0.22], [0.09, 0.42]], x, y, z, shell, sides));
  // 笠口裡面：燈泡在中間，往外一圈暗下來。
  const [core, edge]: readonly [Rgb, Rgb] = lampsLit ? [[5, 3.4, 1.65], [1.15, 0.72, 0.32]] : [[0.5, 0.48, 0.42], [0.4, 0.38, 0.33]];
  const mouth = glowing(new CircleGeometry(0.38, sides, Math.PI / 2).rotateX(Math.PI / 2).translate(x, y + 0.02, z), edge);
  mouth.getAttribute('color').setXYZ(0, ...core);
  parts.inside.push(mouth);
  if (ceiling === 'wall') {
    // 從起點往北開，先看到的是南邊那一面：low 只留它。
    parts.metal.push(only(bar([x, y + 0.5, 0.05], [x, y + 0.5, z + 0.04], 0.08, 0x1d1b19), 'left', ...(low ? [] : (['right', 'up', 'down', 'front'] as const))));
  }
  if (!low) {
    parts.metal.push(only(bar([x, y + 0.4, z], [x, ceiling === 'wall' ? y + 0.5 : ceiling, z], 0.05, 0x1d1b19), 'left', 'right', 'up', 'down'));
  }
}
