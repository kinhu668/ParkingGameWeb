// 後巷兩側晚上的窗：上下拉的木窗，裡面亮著燈（捲簾、窗簾、看得到房間）或是黑的；鐵窗、窗型冷氣，與大圓罩的彎頸燈。
// 朝 +Z 做，牆面在 z = 0、窗在牆的開口裡往後退。單位是英尺。
import { CircleGeometry, Color, SphereGeometry, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { bent, streaks, turned, type AlleyParts } from './alleyKit';
import { glowing, plain, type Rgb } from './interiorKit';
import { bar, block, only, type Point } from './partShapes';
import { DARK_STEEL, panel } from './storefrontKit';
import { pipe } from './tubes';
import { shade } from './victorianHouse';

/** 窗裡的樣子：關燈、放下的捲簾、半開的窗簾、沒有遮的房間、開著電視、蓋著霜的毛玻璃。 */
export type WindowLife = 'dark' | 'blind' | 'curtain' | 'room' | 'tv' | 'frosted';

export interface Sash {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
  readonly life: WindowLife;
  readonly frame: number;
  /** 亮度的倍率。 */
  readonly bright?: number;
  /** 玻璃離牆面多深。 */
  readonly deep?: number;
}

/** 上下兩端亮度不同的一片，朝 +Z。 */
export function glowPanel(x0: number, x1: number, y0: number, y1: number, z: number, low: Rgb, high: Rgb = low): BufferGeometry {
  const face = panel(x0, x1, y0, y1, z, 0xffffff);
  const colors = face.getAttribute('color');
  for (let index = 0; index < 4; index += 1) {
    colors.setXYZ(index, ...(index < 2 ? low : high));
  }
  return plain(face);
}

const scaled = ([r, g, b]: Rgb, by: number): Rgb => [r * by, g * by, b * by];

/** 窗戶裡的房間。沒開燈（白天）時每一片都暗。 */
function room(parts: AlleyParts, { x0, x1, y0, y1, life, bright = 1 }: Sash, z: number, lampsLit: boolean, detail: VehicleDetail, rng: Rng): void {
  const level = bright * (lampsLit ? 0.46 : 0.16);
  const [wide, tall, middle] = [x1 - x0, y1 - y0, (x0 + x1) / 2];
  const add = (a: number, b: number, c: number, d: number, out: number, low: Rgb, high: Rgb = low): void => {
    parts.inside.push(glowPanel(a, b, c, d, z + out, scaled(low, level), scaled(high, level)));
  };
  const drape = (a: number, b: number, tone: Rgb): void => {
    const folds = Math.max(2, Math.round((b - a) / (detail === 'low' ? 0.4 : 0.17)));
    for (let fold = 0; fold < folds; fold += 1) {
      const by = 0.62 + 0.42 * (fold % 2) + 0.16 * rng();
      add(a + ((b - a) * fold) / folds, a + ((b - a) * (fold + 1)) / folds, y0, y1, 0.05, scaled(tone, by * 0.86), scaled(tone, by));
    }
  };
  if (life === 'blind') {
    const hem = y0 + tall * (0.1 + 0.3 * rng());
    add(x0, x1, y0, hem, 0, [1.7, 0.95, 0.34], [1.35, 0.72, 0.23]);
    add(x0, x1, hem, y1, 0.03, [1.2, 0.62, 0.17], [0.42, 0.2, 0.055]);
    add(x0, x1, hem, hem + 0.09, 0.035, [0.42, 0.26, 0.1]);
    add(middle - 0.02, middle + 0.02, hem - 0.3, hem, 0.036, [0.25, 0.16, 0.08]);
  } else if (life === 'curtain' || life === 'room') {
    add(x0, x1, y0, y1, 0, [0.42, 0.21, 0.06], [1.2, 0.64, 0.2]);
    // 後牆上的畫、門框與一盞立燈。
    const side = rng() < 0.5 ? -1 : 1;
    add(middle + side * wide * 0.2 - 0.32, middle + side * wide * 0.2 + 0.32, y0 + tall * 0.52, y0 + tall * 0.76, 0.01, [0.2, 0.13, 0.08], [0.3, 0.2, 0.12]);
    add(middle - side * wide * 0.16 - 0.28, middle - side * wide * 0.16 + 0.28, y0 + tall * 0.34, y0 + tall * 0.47, 0.02, [3, 1.75, 0.68], [2.1, 1.15, 0.4]);
    add(middle - side * wide * 0.16 - 0.03, middle - side * wide * 0.16 + 0.03, y0, y0 + tall * 0.34, 0.015, [0.1, 0.07, 0.04]);
    add(x0, x1, y1 - tall * 0.08, y1, 0.02, [1.4, 0.8, 0.3]);
    if (life === 'curtain') {
      drape(x0, x0 + wide * 0.28, [0.95, 0.42, 0.13]);
      drape(x1 - wide * 0.28, x1, [0.95, 0.42, 0.13]);
    }
  } else if (life === 'tv') {
    add(x0, x1, y0, y1, 0, [0.1, 0.17, 0.32], [0.045, 0.075, 0.15]);
    add(middle - wide * 0.24, middle + wide * 0.18, y0 + tall * 0.12, y0 + tall * 0.34, 0.01, [0.85, 1.25, 1.9], [0.55, 0.95, 1.6]);
    drape(x0, x0 + wide * 0.2, [0.1, 0.16, 0.3]);
    drape(x1 - wide * 0.2, x1, [0.1, 0.16, 0.3]);
  } else if (life === 'frosted') {
    add(x0, x1, y0, y1, 0, [0.7, 0.38, 0.12], [1.6, 0.9, 0.32]);
  } else {
    parts.enamel.push(panel(x0, x1, y0, y1, z, 0x090c11));
    if (rng() < 0.6) {
      // 關著的百葉簾，暗暗的。
      const slats = detail === 'low' ? 4 : 12;
      for (let slat = 0; slat < slats; slat += 1) {
        const y = y0 + (tall * slat) / slats;
        parts.matte.push(panel(x0 + 0.05, x1 - 0.05, y + 0.02, y + (tall / slats) * 0.8, z + 0.004, 0x3d3b36));
      }
    }
  }
}

/** 上下拉的窗：窗框、中間的橫檔、裡面的房間；窗台與上面的楣石。 */
export function sashWindow(parts: AlleyParts, sash: Sash, lampsLit: boolean, detail: VehicleDetail, rng: Rng): void {
  const { x0, x1, y0, y1, frame, deep = 0.38 } = sash;
  const z = -deep;
  room(parts, sash, z, lampsLit, detail, rng);
  const middle = (y0 + y1) / 2;
  // 貼著牆洞的那幾面不畫。
  const side = (a: number, b: number, inner: 'left' | 'right'): BufferGeometry => only(block(a, b, y0, y1, z, z + 0.17, frame), 'front', inner);
  const rail = (a: number, b: number, out: number, ...edges: readonly ('up' | 'down')[]): BufferGeometry => only(block(x0, x1, a, b, z, z + out, frame), 'front', ...edges);
  parts.trim.push(side(x0, x0 + 0.17, 'right'), side(x1 - 0.17, x1, 'left'), rail(y0, y0 + 0.24, 0.16, 'up'), rail(y1 - 0.18, y1, 0.16, 'down'), rail(middle - 0.08, middle + 0.08, 0.13, 'up', 'down'));
}

/** 窗台與楣石：凸出牆面的一塊，底下一道水痕。 */
export function sillAndHead(parts: AlleyParts, x0: number, x1: number, y0: number, y1: number, stone: number, detail: VehicleDetail, out = 0.2): void {
  parts.stone.push(
    only(block(x0 - 0.3, x1 + 0.3, y0 - 0.34, y0, -0.3, out, stone), 'front', 'left', 'right', 'up', 'down'),
    only(block(x0 - 0.35, x1 + 0.35, y1, y1 + 0.62, 0, Math.min(out, 0.08), shade(stone, 0.92)), 'front', 'left', 'right', 'up', 'down'),
  );
  parts.stains.push(streaks(detail)((x0 + x1) / 2, x1 - x0 + 0.5, y0 - 0.32, 6, 2.8, 0, Math.round(x0 * 31 + y0 * 7)));
}

/** 鐵窗：直的圓鋼與三道橫的扁鋼，離牆不到 0.3 ft。 */
export function windowBars(parts: AlleyParts, x0: number, x1: number, y0: number, y1: number, detail: VehicleDetail): void {
  const iron = 0x2b2725;
  const count = Math.round((x1 - x0) / (detail === 'low' ? 0.62 : 0.4));
  for (let index = 0; index <= count; index += 1) {
    const x = x0 + ((x1 - x0) * index) / count;
    parts.rust.push(only(bar([x, y0 - 0.1, 0.17], [x, y1 + 0.1, 0.17], 0.06, iron), 'left', 'right', 'up', 'down'));
  }
  for (const y of [y0 + 0.05, (y0 + y1) / 2, y1 - 0.05]) {
    parts.rust.push(only(block(x0 - 0.12, x1 + 0.12, y - 0.06, y + 0.06, 0.12, 0.2, iron), 'front', 'up', 'down', 'left', 'right'));
    for (const x of [x0 - 0.12, x1 + 0.04]) {
      parts.rust.push(only(block(x, x + 0.08, y - 0.06, y + 0.06, 0, 0.14, iron), 'up', 'down', 'left', 'right'));
    }
  }
}

/** 窗型冷氣：伸出牆外的鐵箱、背後的散熱網、底下的撐腳與滴水的痕跡。 */
export function windowUnit(parts: AlleyParts, x: number, y: number, detail: VehicleDetail): void {
  const shell = 0xa9a698;
  const [x0, x1, top, out] = [x - 0.98, x + 0.98, y + 1.3, 1.15];
  parts.metal.push(only(block(x0, x1, y, top, -0.3, out, shell), 'left', 'right', 'up', 'down'), panel(x0, x1, y, top, out, shade(shell, 0.4)));
  const slats = detail === 'low' ? 3 : 8;
  for (let slat = 0; slat < slats; slat += 1) {
    const at = y + 0.1 + (slat * 1.1) / slats;
    parts.metal.push(panel(x0 + 0.1, x1 - 0.1, at, at + 0.6 / slats, out + 0.012, shade(shell, 0.92)));
    if (detail === 'high') {
      parts.metal.push(only(block(x0 - 0.012, x0, at, at + 0.06, 0.25, out - 0.15, shade(shell, 0.45)), 'left'), only(block(x1, x1 + 0.012, at, at + 0.06, 0.25, out - 0.15, shade(shell, 0.45)), 'right'));
    }
  }
  for (const side of [x0 + 0.1, x1 - 0.1]) {
    parts.trim.push(only(bar([side, y - 0.75, 0], [side, y, out - 0.25], 0.07, 0x4c4d4c), 'left', 'right', 'up', 'down'));
  }
  parts.stains.push(streaks(detail)(x + 0.3, 0.7, y - 0.3, 4, 5.5, 0.004, Math.round(x * 23)));
}

/**
 * 倉庫與後門的大圓罩燈（RLM）：牆上的座、往外彎的管子、搪瓷的圓罩，朝下的燈面。
 * @param out 燈泡離牆多遠
 * @param light 燈面的亮度；燈泡再亮四倍
 */
export function domeLamp(parts: AlleyParts, x: number, y: number, out: number, radius: number, light: Rgb, lampsLit: boolean, detail: VehicleDetail, shell = DARK_STEEL): void {
  const low = detail === 'low';
  const sides = low ? (radius > 0.8 ? 10 : 8) : 20;
  const top = y + radius * 0.72;
  const rise = Math.max(0.55, radius * 0.7);
  const arm: Point[] = [[x, top + rise * 0.35, 0], [x, top + rise * 0.35, out * 0.3], [x, top + rise, out * 0.55], [x, top + rise, out], [x, top - 0.02, out]];
  parts.trim.push(
    turned(
      low
        ? [[radius, 0.02], [radius * 0.84, radius * 0.27], [radius * 0.24, radius * 0.56], [radius * 0.18, radius * 0.74]]
        : [[radius, 0.02], [radius * 1.01, 0.06], [radius * 0.86, radius * 0.24], [radius * 0.52, radius * 0.46], [radius * 0.24, radius * 0.56], [radius * 0.2, radius * 0.72], [0.01, radius * 0.76]],
      x, y, out, shell, sides,
    ),
    pipe(low ? arm : bent(arm, 0.3, 4), 0.055, shell, low ? 4 : 8),
    only(block(x - 0.17, x + 0.17, top + rise * 0.35 - 0.2, top + rise * 0.35 + 0.2, 0, 0.08, shell), 'front', 'left', 'right', 'up', 'down'),
  );
  // 罩子裡面：中間最亮，往邊緣暗下來。
  const face = new CircleGeometry(radius * 0.985, sides, 0, Math.PI * 2).rotateX(Math.PI / 2).translate(x, y + 0.04, out);
  const rim = scaled(light, lampsLit ? 0.42 : 0.2);
  const colors = glowing(face, rim).getAttribute('color');
  colors.setXYZ(0, ...scaled(light, lampsLit ? 1.25 : 0.22));
  parts.inside.push(face, glowing(new SphereGeometry(radius * 0.2, low ? 5 : 10, low ? 3 : 7).translate(x, y + 0.05, out), scaled(light, lampsLit ? 4 : 0.3)));
}

/** 牆上的防爆燈：鑄鐵的座與罩、朝下的玻璃瓶、外面四根鐵條的籠子。玻璃的中心在 (x, y)、離牆 out。 */
export function jarLamp(parts: AlleyParts, x: number, y: number, out: number, light: Rgb, lampsLit: boolean, detail: VehicleDetail): void {
  const low = detail === 'low';
  const sides = low ? 6 : 12;
  parts.trim.push(
    only(block(x - 0.2, x + 0.2, y + 0.16, y + 0.66, 0, 0.12, DARK_STEEL), 'front', 'left', 'right', 'up', 'down'),
    only(bar([x, y + 0.42, 0.1], [x, y + 0.42, out], 0.13, DARK_STEEL), 'left', 'right', 'up', 'down'),
    turned([[0.21, 0], [0.21, 0.1], [0.12, 0.2], [0.01, 0.22]], x, y + 0.25, out, DARK_STEEL, sides),
    turned([[0.19, 0], [0.19, 0.03]], x, y - 0.12, out, DARK_STEEL, sides),
    ...[45, 135, 225, 315].map((deg) => {
      const [dx, dz] = [0.19 * Math.cos((deg * Math.PI) / 180), 0.19 * Math.sin((deg * Math.PI) / 180)];
      return only(bar([x + dx, y + 0.27, out + dz], [x + dx * 0.45, y - 0.33, out + dz * 0.45], 0.028, DARK_STEEL), 'left', 'right', 'up', 'down');
    }),
  );
  parts.inside.push(glowing(turned([[0.02, -0.3], [0.1, -0.25], [0.14, -0.08], [0.14, 0.25]], x, y, out, 0xffffff, sides), scaled(light, lampsLit ? 1.6 : 0.24)));
}

/** 兩個顏色之間。 */
export const mixed = (from: number, to: number, t: number): number => new Color(from).lerp(new Color(to), t).getHex();
