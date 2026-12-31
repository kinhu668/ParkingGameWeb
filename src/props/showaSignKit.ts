// 5-3 昭和商店街的招牌怎麼畫：曬褪色的鐵皮橫招牌、直招牌、釘子鏽了的琺瑯板、暖簾、竹簾、手寫的價錢牌。
// 都畫在畫布上（japanSigns.ts），單位是像素；店名都是虛構的。
import { PlaneGeometry, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { fillBox, write, type Lettering, type Pen, type SignPainter } from './japanSigns';
import type { Point } from './partShapes';

/** 釘子鏽出來的一圈，與往下流的一道鏽水。 */
function rust(pen: Pen, x: number, y: number, size: number, drip: number): void {
  const spot = pen.createRadialGradient(x, y, 0, x, y, size);
  spot.addColorStop(0, 'rgba(74,34,16,0.95)');
  spot.addColorStop(0.4, 'rgba(110,56,26,0.7)');
  spot.addColorStop(1, 'rgba(120,66,32,0)');
  pen.fillStyle = spot;
  pen.fillRect(x - size, y - size, size * 2, size * 2);
  const trail = pen.createLinearGradient(0, y, 0, y + drip);
  trail.addColorStop(0, 'rgba(110,58,28,0.5)');
  trail.addColorStop(1, 'rgba(110,58,28,0)');
  pen.fillStyle = trail;
  pen.fillRect(x - size * 0.22, y, size * 0.44, drip);
}

/** 掛了幾十年：上緣淋過雨的灰痕、曬白的地方、一塊一塊深淺不同的漆。 */
function aged(pen: Pen, width: number, height: number, seed: number): void {
  const rng = createRng(seed);
  for (let patch = 0; patch < 9; patch += 1) {
    const [x, wide] = [rng() * width, height * (0.5 + 2.2 * rng())];
    const tone = rng() < 0.5 ? '255,248,230' : '40,26,14';
    const wash = pen.createLinearGradient(x, 0, x + wide, 0);
    wash.addColorStop(0, `rgba(${tone},0)`);
    wash.addColorStop(0.5, `rgba(${tone},${String(0.04 + 0.05 * rng())})`);
    wash.addColorStop(1, `rgba(${tone},0)`);
    pen.fillStyle = wash;
    pen.fillRect(x, 0, wide, height);
  }
  for (let drip = 0; drip < width / height * 7; drip += 1) {
    const [x, long] = [rng() * width, height * (0.15 + 0.6 * rng() ** 2)];
    const run = pen.createLinearGradient(0, 0, 0, long);
    run.addColorStop(0, `rgba(52,38,26,${String(0.1 + 0.16 * rng())})`);
    run.addColorStop(1, 'rgba(52,38,26,0)');
    pen.fillStyle = run;
    pen.fillRect(x, 0, height * (0.008 + 0.02 * rng()), long);
  }
}

export interface Board {
  readonly text: string;
  readonly ground: string;
  readonly ink: string;
  readonly font?: Lettering['font'];
  readonly weight?: number;
  /** 字佔牌子的寬度；左邊從哪裡開始（0–1），不給就置中。 */
  readonly wide?: number;
  readonly from?: number;
  /** 旁邊的小字：內容、從哪裡開始、多寬（0–1）。 */
  readonly small?: readonly (readonly [text: string, from: number, wide: number])[];
  /** 牌子邊緣的一圈線。 */
  readonly line?: string;
  readonly shadow?: string;
  readonly seed: number;
  /** 額外畫的圖樣。 */
  readonly draw?: SignPainter;
}

/** 橫的招牌：底色、一圈線、店名與小字；接縫每三尺一道，上下兩排釘子。 */
export const board =
  ({ text, ground, ink, font = 'gothic', weight = 900, wide, from, small = [], line, shadow, seed, draw }: Board): SignPainter =>
  (pen, width, height) => {
    const rng = createRng(seed);
    fillBox(pen, ground, 0, 0, width, height);
    if (line !== undefined) {
      pen.strokeStyle = line;
      pen.lineWidth = height * 0.03;
      pen.strokeRect(height * 0.07, height * 0.07, width - height * 0.14, height * 0.86);
    }
    const span = wide ?? Math.min(0.72, ([...text].length * height * 0.92) / width);
    const left = width * (from ?? 0.5 - span / 2);
    // 一個字一個字量著寫，字距跟著牌子拉開。
    const each = (span * width) / [...text].length;
    [...text].forEach((letter, index) => {
      const box = [left + each * index + each * 0.03, height * 0.12, each * 0.94, height * 0.76] as const;
      if (shadow !== undefined) {
        write(pen, letter, [box[0] + height * 0.035, box[1] + height * 0.035, box[2], box[3]], { color: shadow, font, weight });
      }
      write(pen, letter, box, { color: ink, font, weight });
    });
    for (const [words, start, share] of small) {
      write(pen, words, [width * start, height * 0.34, width * share, height * 0.32], { color: ink, font, weight: 700 });
    }
    draw?.(pen, width, height);
    aged(pen, width, height, seed);
    const sheets = Math.max(2, Math.round(width / height / 1.3));
    for (let index = 0; index <= sheets; index += 1) {
      const x = Math.min(width - height * 0.05, Math.max(height * 0.05, (index / sheets) * width));
      if (index > 0 && index < sheets) {
        fillBox(pen, 'rgba(30,20,12,0.28)', x, 0, Math.max(1, height * 0.008), height);
      }
      for (const y of [0.05, 0.95]) {
        rust(pen, x, height * y, height * (0.03 + 0.05 * rng()), height * 0.3 * rng());
      }
    }
  };

/** 直的招牌：字由上往下，四角的釘子。 */
export const tallSign =
  (text: string, ground: string, ink: string, seed: number, line?: string): SignPainter =>
  (pen, width, height) => {
    fillBox(pen, ground, 0, 0, width, height);
    if (line !== undefined) {
      pen.strokeStyle = line;
      pen.lineWidth = width * 0.04;
      pen.strokeRect(width * 0.07, width * 0.07, width * 0.86, height - width * 0.14);
    }
    write(pen, text, [width * 0.14, width * 0.16, width * 0.72, height - width * 0.32], { color: ink, vertical: true });
    aged(pen, width, height, seed);
    for (const [x, y] of [[0.05, 0.03], [0.95, 0.03], [0.05, 0.97], [0.95, 0.97]] as const) {
      rust(pen, width * x, height * y, width * 0.08, width * 0.3);
    }
  };

/** 琺瑯看板：亮的底色、白邊；釘子與邊緣的琺瑯剝了，露出鏽的鐵。 */
export const enamelPlate =
  (text: string, ground: string, ink: string, seed: number, { vertical = false, sub }: { readonly vertical?: boolean; readonly sub?: string } = {}): SignPainter =>
  (pen, width, height) => {
    const rng = createRng(seed);
    const edge = Math.min(width, height) * 0.045;
    fillBox(pen, ink, 0, 0, width, height);
    fillBox(pen, ground, edge, edge, width - edge * 2, height - edge * 2);
    const room = sub === undefined ? 0 : height * 0.16;
    const box = [width * 0.12, height * 0.07, width * 0.76, height * 0.86 - room] as const;
    write(pen, text, vertical ? box : [box[0], height * 0.2, box[2], height * 0.6 - room], { color: ink, ...(vertical ? { vertical: true } : {}) });
    if (sub !== undefined) {
      write(pen, sub, [width * 0.1, height * 0.94 - room, width * 0.8, room * 0.8], { color: ink, weight: 700 });
    }
    // 琺瑯的反光：左上到右下一道淡淡的白。
    const shine = pen.createLinearGradient(0, 0, width, height);
    shine.addColorStop(0.2, 'rgba(255,255,255,0)');
    shine.addColorStop(0.4, 'rgba(255,255,255,0.13)');
    shine.addColorStop(0.55, 'rgba(255,255,255,0)');
    pen.fillStyle = shine;
    pen.fillRect(0, 0, width, height);
    const small = Math.min(width, height);
    for (const [x, y] of [[0.08, 0.05], [0.92, 0.05], [0.08, 0.95], [0.92, 0.95], [0.5, 0.03]] as const) {
      rust(pen, width * x, height * y, small * (0.05 + 0.06 * rng()), height * (0.05 + 0.16 * rng()));
    }
    for (let chip = 0; chip < 5; chip += 1) {
      const [side, along] = [rng() < 0.5 ? 0 : 1, rng()];
      const [x, y] = rng() < 0.6 ? [side * width, along * height] : [along * width, side * height];
      rust(pen, x, y, small * (0.05 + 0.1 * rng()), 0);
    }
  };

/** 暖簾：染的布，上緣一個一個套在竹竿上的耳，下面分成幾幅。 */
export const norenPaint =
  (text: string, ground: string, ink: string, panels: number): SignPainter =>
  (pen, width, height) => {
    fillBox(pen, ground, 0, 0, width, height);
    // 布的直紋，與上緣被竿子遮住的一道影子。
    for (let x = 0; x < width; x += 3) {
      fillBox(pen, x % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.05)', x, 0, 1.5, height);
    }
    fillBox(pen, 'rgba(0,0,0,0.16)', 0, 0, width, height * 0.09);
    const each = width / panels;
    [...text].forEach((letter, index) => {
      const share = width / [...text].length;
      write(pen, letter, [share * index + share * 0.16, height * 0.28, share * 0.68, height * 0.5], { color: ink, font: 'mincho', weight: 900 });
    });
    for (let index = 1; index < panels; index += 1) {
      pen.clearRect(each * index - width * 0.004, height * 0.24, width * 0.008, height);
    }
    const loops = panels * 3;
    for (let index = 0; index < loops; index += 1) {
      pen.clearRect(((index + 0.62) * width) / loops, 0, (width / loops) * 0.38, height * 0.07);
    }
  };

/** 掛著的布：微微起伏；[x, y, z] 是中心，最前面不超過 z。 */
export function hung([width, height]: readonly [number, number], [x, y, z]: Point, folds: number, deep: number, low: boolean): BufferGeometry {
  const shape = new PlaneGeometry(width, height, low ? folds : folds * 4, low ? 1 : 3);
  const points = shape.getAttribute('position');
  for (let index = 0; index < points.count; index += 1) {
    // 上緣套在竿子上是平的，越往下晃得越大。
    const free = 0.5 - points.getY(index) / height;
    const wave = 0.5 + 0.5 * Math.sin((points.getX(index) / width) * folds * Math.PI * 2 + 1.1 * free);
    points.setXYZ(index, points.getX(index), points.getY(index), -deep * free * wave);
  }
  shape.computeVertexNormals();
  return shape.translate(x, y, z);
}

/** 葦簾：一根一根的葦稈、幾道編繩、上下兩道布邊。 */
export const reedPaint =
  (seed: number): SignPainter =>
  (pen, width, height) => {
    const rng = createRng(seed);
    const pitch = 2;
    for (let y = 0; y < height; y += pitch) {
      const tone = 0.7 + 0.3 * rng();
      fillBox(pen, `rgb(${[168, 134, 82].map((channel) => String(Math.round(channel * tone))).join(',')})`, 0, y, width, pitch);
      fillBox(pen, 'rgba(48,30,14,0.45)', 0, y + pitch - 0.6, width, 0.6);
    }
    const cords = Math.max(3, Math.round(width / height * 4));
    for (let index = 0; index <= cords; index += 1) {
      fillBox(pen, 'rgba(60,40,22,0.75)', Math.min(width - 2, (index / cords) * width), 0, 1.6, height);
    }
    fillBox(pen, 'rgba(38,58,48,0.9)', 0, 0, width, height * 0.035);
    fillBox(pen, 'rgba(38,58,48,0.9)', 0, height * 0.965, width, height * 0.035);
  };

/** 手寫的價錢牌：厚紙、紅字的價錢，上面是品名。 */
export const priceTag =
  (name: string, price: string, ground = '#f4edd8'): SignPainter =>
  (pen, width, height) => {
    fillBox(pen, ground, 0, 0, width, height);
    write(pen, name, [width * 0.08, height * 0.05, width * 0.84, height * 0.44], { color: '#1d1a17', weight: 800 });
    write(pen, price, [width * 0.08, height * 0.5, width * 0.84, height * 0.46], { color: '#c02a1c', weight: 900 });
    fillBox(pen, 'rgba(90,70,40,0.35)', 0, height * 0.96, width, height * 0.04);
  };

/** 日めくり：厚紙的底板、一天撕一張的大數字。 */
export const dayCalendar =
  (month: string, day: string, weekday: string): SignPainter =>
  (pen, width, height) => {
    fillBox(pen, '#b9a678', 0, 0, width, height);
    write(pen, month, [width * 0.1, height * 0.03, width * 0.8, height * 0.13], { color: '#7c2a1e', weight: 800 });
    fillBox(pen, '#efe8d6', width * 0.07, height * 0.19, width * 0.86, height * 0.78);
    write(pen, day, [width * 0.14, height * 0.24, width * 0.72, height * 0.5], { color: '#1d1a17', weight: 900 });
    write(pen, weekday, [width * 0.24, height * 0.8, width * 0.52, height * 0.12], { color: '#7c2a1e', weight: 700 });
  };

/** 貼在牆上、窗上的紙條：直寫的幾個字，紙邊曬黃了。 */
export const paperStrip =
  (text: string, ink = '#1d1a17', ground = '#efe6cd'): SignPainter =>
  (pen, width, height) => {
    fillBox(pen, ground, 0, 0, width, height);
    write(pen, text, [width * 0.14, height * 0.04, width * 0.72, height * 0.92], { color: ink, vertical: true, weight: 800 });
    fillBox(pen, 'rgba(150,110,50,0.22)', 0, 0, width * 0.08, height);
  };
