// 招牌的立體字：一筆一筆的幾何（粗的、略窄的無襯線體），不靠字型檔與 canvas。單位是英尺，字朝 +Z。
import { Vector3, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { polygons, shade } from './partShapes';

/** 一道筆畫：中心線上的點（字高 = 1）。兩個點的是直筆或斜筆，更多點的是彎的。 */
type Stroke = readonly (readonly [number, number])[];

interface Glyph {
  readonly width: number;
  readonly strokes: readonly Stroke[];
}

/** 用得到的字母：粗的、略窄的無襯線體。steps 是半圓分成幾段。 */
function glyphTable(steps: number): Readonly<Record<string, Glyph>> {
  const bend = (x: number, y: number, rx: number, ry: number, from: number, to: number): [number, number][] =>
    Array.from({ length: steps + 1 }, (_, index) => {
      const angle = ((from + ((to - from) * index) / steps) * Math.PI) / 180;
      return [x + rx * Math.cos(angle), y + ry * Math.sin(angle)];
    });
  const stem: Stroke = [[0.1, 0], [0.1, 1]];
  const flat = (y: number, to: number): Stroke => [[0.02, y], [to, y]];
  /** 從直筆往右凸出的半圈（B、D、P、R）。 */
  const bowl = (low: number, high: number, reach: number, rx: number): Stroke => [
    [0.05, high],
    ...bend(reach, (low + high) / 2, rx, (high - low) / 2, 90, -90),
    [0.05, low],
  ];
  const [low, high] = [0.09, 0.91];
  const upper = bend(0.31, 0.66, 0.21, 0.25, 0, 180);
  const under = bend(0.31, 0.34, 0.21, 0.25, 180, 360);
  return {
    A: { width: 0.72, strokes: [[[0.11, 0], [0.36, 1]], [[0.61, 0], [0.36, 1]], [[0.2, 0.25], [0.52, 0.25]]] },
    B: { width: 0.63, strokes: [stem, bowl(0.5, high, 0.32, 0.19), bowl(low, 0.5, 0.32, 0.21)] },
    C: { width: 0.61, strokes: [[...upper, ...under]] },
    D: { width: 0.64, strokes: [stem, [[0.05, high], ...bend(0.3, 0.64, 0.24, 0.27, 90, 0), ...bend(0.3, 0.36, 0.24, 0.27, 0, -90), [0.05, low]]] },
    E: { width: 0.54, strokes: [stem, flat(high, 0.52), flat(0.5, 0.47), flat(low, 0.52)] },
    F: { width: 0.53, strokes: [stem, flat(high, 0.52), flat(0.48, 0.46)] },
    G: { width: 0.64, strokes: [[...upper, ...under, [0.52, 0.48]], [[0.32, 0.46], [0.61, 0.46]]] },
    H: { width: 0.63, strokes: [stem, [[0.53, 0], [0.53, 1]], flat(0.5, 0.6)] },
    I: { width: 0.2, strokes: [stem] },
    J: { width: 0.52, strokes: [[[0.42, 1], ...bend(0.24, 0.29, 0.18, 0.2, 0, -180)]] },
    K: { width: 0.66, strokes: [stem, [[0.13, 0.32], [0.54, 1]], [[0.55, 0], [0.29, 0.6]]] },
    L: { width: 0.52, strokes: [stem, flat(low, 0.51)] },
    M: { width: 0.82, strokes: [stem, [[0.72, 0], [0.72, 1]], [[0.12, 1], [0.41, 0.2]], [[0.7, 1], [0.41, 0.2]]] },
    N: { width: 0.65, strokes: [stem, [[0.55, 0], [0.55, 1]], [[0.12, 1], [0.53, 0]]] },
    O: { width: 0.62, strokes: [[...upper, ...under, [0.52, 0.66]]] },
    P: { width: 0.61, strokes: [stem, bowl(0.44, high, 0.31, 0.2)] },
    R: { width: 0.64, strokes: [stem, bowl(0.46, high, 0.31, 0.2), [[0.53, 0], [0.32, 0.5]]] },
    S: {
      width: 0.61,
      strokes: [[[0.51, 0.68], ...bend(0.305, 0.705, 0.205, 0.205, 0, 270), ...bend(0.305, 0.295, 0.205, 0.205, 90, -180).slice(1), [0.1, 0.32]]],
    },
    T: { width: 0.58, strokes: [flat(high, 0.56), [[0.29, 0], [0.29, 1]]] },
    U: { width: 0.62, strokes: [[[0.1, 1], ...under, [0.52, 1]]] },
    V: { width: 0.72, strokes: [[[0.11, 1], [0.36, 0]], [[0.61, 1], [0.36, 0]]] },
    W: { width: 0.94, strokes: [[[0.1, 1], [0.28, 0]], [[0.47, 0.9], [0.28, 0]], [[0.47, 0.9], [0.66, 0]], [[0.84, 1], [0.66, 0]]] },
    X: { width: 0.68, strokes: [[[0.11, 0], [0.57, 1]], [[0.57, 0], [0.11, 1]]] },
    Y: { width: 0.68, strokes: [[[0.34, 0.46], [0.11, 1]], [[0.34, 0.46], [0.57, 1]], [[0.34, 0], [0.34, 0.5]]] },
    Z: { width: 0.58, strokes: [flat(high, 0.55), flat(low, 0.56), [[0.13, 0], [0.45, 1]]] },
    0: { width: 0.62, strokes: [[...upper, ...under, [0.52, 0.66]]] },
    1: { width: 0.42, strokes: [[[0.29, 0], [0.29, 1]], [[0.1, 0.74], [0.25, 1]]] },
    2: { width: 0.6, strokes: [[...bend(0.3, 0.7, 0.2, 0.21, 175, 0), [0.4, 0.42], [0.14, 0.1]], flat(low, 0.57)] },
    3: { width: 0.6, strokes: [bend(0.29, 0.71, 0.19, 0.2, 160, -90), bend(0.29, 0.29, 0.21, 0.2, 90, -160)] },
    4: { width: 0.64, strokes: [[[0.45, 0], [0.45, 1]], [[0.1, 0.26], [0.42, 1]], flat(0.26, 0.61)] },
    5: { width: 0.6, strokes: [[[0.13, 0.46], [0.13, 1]], flat(high, 0.53), bend(0.28, 0.31, 0.22, 0.22, 120, -155)] },
    6: { width: 0.62, strokes: [bend(0.31, 0.3, 0.21, 0.21, 0, 360), [[0.1, 0.3], [0.13, 0.6], [0.27, 0.84], [0.48, 0.92]]] },
    7: { width: 0.58, strokes: [flat(high, 0.55), [[0.2, 0], [0.47, 1]]] },
    8: { width: 0.62, strokes: [bend(0.31, 0.71, 0.18, 0.2, 0, 360), bend(0.31, 0.29, 0.21, 0.2, 0, 360)] },
    9: { width: 0.62, strokes: [bend(0.31, 0.7, 0.21, 0.21, 0, 360), [[0.52, 0.7], [0.49, 0.4], [0.35, 0.16], [0.14, 0.08]]] },
    "'": { width: 0.2, strokes: [[[0.1, 0.66], [0.1, 1]]] },
    ' ': { width: 0.3, strokes: [] },
  };
}

export interface Lettering {
  /** 橫向的中心、字底、貼著的牌面。 */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly height: number;
  readonly depth: number;
  readonly color: number;
  /** 字距（字高的倍數）。 */
  readonly tracking?: number;
}

/** 一行立體字；low 與印在平面上的（depth 0）只有正面。 */
export function lettering(text: string, { x, y, z, height, depth, color, tracking = 0.13 }: Lettering, detail: VehicleDetail): BufferGeometry {
  const table = glyphTable(detail === 'low' ? 4 : 10);
  const glyphs = [...text].map((letter): Glyph => {
    const glyph = table[letter];
    if (glyph === undefined) {
      throw new Error(`字母表裡沒有「${letter}」（招牌「${text}」）`);
    }
    return glyph;
  });
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  const edge = shade(color, 0.45);
  const thick = detail === 'high' && depth > 0;
  const total = glyphs.reduce((sum, { width }) => sum + width + tracking, -tracking);
  let pen = -total / 2;
  for (const { width, strokes } of glyphs) {
    for (const stroke of strokes) {
      // 每個點往兩側推出半個筆畫寬；兩點的筆畫上下是水平切口。
      const sides = stroke.map(([px, py], index) => {
        const [ax, ay] = stroke[Math.max(0, index - 1)] ?? [px, py];
        const [bx, by] = stroke[Math.min(stroke.length - 1, index + 1)] ?? [px, py];
        const length = Math.hypot(bx - ax, by - ay);
        const slanted = stroke.length === 2 && by !== ay;
        const nx = slanted ? -Math.sign(by - ay) : -(by - ay) / length;
        const ny = slanted ? 0 : (bx - ax) / length;
        const at = (side: number, out: number): Vector3 =>
          new Vector3(x + (pen + px + side * nx * 0.105) * height, y + (py + side * ny * 0.09) * height, z + out);
        return { left: at(1, depth), right: at(-1, depth), leftBack: at(1, 0), rightBack: at(-1, 0) };
      });
      for (const [index, from] of sides.slice(0, -1).entries()) {
        const to = sides[index + 1] ?? from;
        faces.push([from.right, to.right, to.left, from.left]);
        colors.push(color);
        if (thick) {
          faces.push([to.leftBack, from.leftBack, from.left, to.left], [from.rightBack, to.rightBack, to.right, from.right]);
          colors.push(edge, edge);
        }
      }
      const [first, last] = [sides[0], sides[sides.length - 1]];
      if (thick && first !== undefined && last !== undefined) {
        faces.push([first.leftBack, first.rightBack, first.right, first.left], [last.rightBack, last.leftBack, last.left, last.right]);
        colors.push(edge, edge);
      }
    }
    pen += width + tracking;
  }
  return polygons(faces, colors);
}

/** 門牌的數字：七段，從上面起順時針是 a b c d e f，中間是 g。 */
const DIGIT_SEGMENTS = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'] as const;

/** 平貼著牆的號碼，朝 +Z：七段的數字，中心在 (x, y)、高 height。 */
export function flatNumber(value: number, x: number, y: number, z: number, height: number, color: number): BufferGeometry {
  const digits = [...String(value)];
  const [across, up, line] = [0.23 * height, height / 2, 0.075 * height];
  const rect = (cx: number, cy: number, halfX: number, halfY: number): Vector3[] =>
    ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([sx, sy]) => new Vector3(cx + sx * halfX, cy + sy * halfY, z));
  return polygons(
    digits.flatMap((digit, index) => {
      const center = x + (index - (digits.length - 1) / 2) * 0.76 * height;
      if (digit === '1') {
        return [rect(center, y, line, up)];
      }
      const segments = {
        a: rect(center, y + up - line, across + line, line), g: rect(center, y, across + line, line), d: rect(center, y - up + line, across + line, line),
        b: rect(center + across, y + up / 2, line, up / 2), c: rect(center + across, y - up / 2, line, up / 2),
        e: rect(center - across, y - up / 2, line, up / 2), f: rect(center - across, y + up / 2, line, up / 2),
      };
      return [...(DIGIT_SEGMENTS[Number(digit)] ?? '')].map((segment) => segments[segment as keyof typeof segments]);
    }),
    color,
  );
}
