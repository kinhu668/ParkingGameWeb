// 霓虹招牌（1-5 的街角）：彎成字與圖案的玻璃管、上了漆的鐵盒、管子照在鐵盒上的光。牌面朝 +Z，單位是英尺。
import { Vector3, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { arc, type AlleyParts } from './alleyKit';
import { plain, type Rgb } from './interiorKit';
import { bar, block, only, type Point } from './partShapes';
import { pipe } from './tubes';
import { polygons, shade } from './victorianHouse';

/** 一根管子的中心線：平面上的點（x 往右、y 往上）；closed 頭尾相接。 */
export interface Tube {
  readonly points: readonly (readonly [x: number, y: number])[];
  readonly closed?: boolean;
}

/** 管子的亮度（大於 1 的在高畫質會暈開）與沒通電時的灰白色。 */
export const NEON = {
  red: [9, 0.75, 0.3],
  amber: [7.5, 2.6, 0.4],
  white: [5.4, 4.3, 2.8],
  teal: [0.3, 5, 4.2],
} as const satisfies Record<string, Rgb>;
export type NeonColor = keyof typeof NEON;
const UNLIT: Rgb = [0.6, 0.57, 0.54];

const curve = (x: number, y: number, rx: number, ry: number, from: number, to: number, steps: number): (readonly [number, number])[] =>
  arc(0, 0, 0, 1, from, to, steps).map(([cos, sin]) => [x + rx * cos, y + ry * sin] as const);

/** 字母：一筆是一根管子（字高 = 1）。 */
function letterTubes(steps: number): Readonly<Record<string, { readonly width: number; readonly tubes: readonly Tube[] }>> {
  const bowl = curve(0.27, 0.73, 0.25, 0.27, 90, -90, steps);
  return {
    A: { width: 0.62, tubes: [{ points: [[0, 0], [0.31, 1], [0.62, 0]] }, { points: [[0.13, 0.33], [0.49, 0.33]] }] },
    D: { width: 0.56, tubes: [{ points: [[0, 0], [0, 1], [0.2, 1], ...curve(0.2, 0.5, 0.36, 0.5, 75, -75, steps + 2), [0.2, 0]], closed: true }] },
    E: { width: 0.48, tubes: [{ points: [[0.48, 1], [0, 1], [0, 0], [0.48, 0]] }, { points: [[0.06, 0.52], [0.4, 0.52]] }] },
    I: { width: 0.06, tubes: [{ points: [[0.03, 0], [0.03, 1]] }] },
    K: { width: 0.54, tubes: [{ points: [[0, 0], [0, 1]] }, { points: [[0.5, 1], [0.06, 0.45], [0.54, 0]] }] },
    L: { width: 0.44, tubes: [{ points: [[0, 1], [0, 0], [0.44, 0]] }] },
    M: { width: 0.72, tubes: [{ points: [[0, 0], [0, 1], [0.36, 0.3], [0.72, 1], [0.72, 0]] }] },
    N: { width: 0.56, tubes: [{ points: [[0, 0], [0, 1], [0.56, 0], [0.56, 1]] }] },
    O: { width: 0.6, tubes: [{ points: curve(0.3, 0.5, 0.3, 0.5, 0, 360, steps * 2 + 2).slice(1), closed: true }] },
    P: { width: 0.52, tubes: [{ points: [[0, 0], [0, 1], ...bowl, [0.05, 0.46]] }] },
    R: { width: 0.54, tubes: [{ points: [[0, 0], [0, 1], ...bowl, [0.05, 0.46]] }, { points: [[0.24, 0.42], [0.54, 0]] }] },
    T: { width: 0.56, tubes: [{ points: [[0, 1], [0.56, 1]] }, { points: [[0.28, 0.94], [0.28, 0]] }] },
  };
}

/** 一個字母的管子：左下角在 (x, y)；middle 給了就以 x 為中心。 */
export function letterAt(letter: string, x: number, y: number, height: number, detail: VehicleDetail, middle = false): { readonly width: number; readonly tubes: Tube[] } {
  const glyph = letterTubes(detail === 'low' ? 3 : 6)[letter];
  if (glyph === undefined) {
    throw new Error(`霓虹管沒有「${letter}」`);
  }
  const left = middle ? x - (glyph.width * height) / 2 : x;
  return {
    width: glyph.width * height,
    tubes: glyph.tubes.map(({ points, closed = false }) => ({ points: points.map(([px, py]) => [left + px * height, y + py * height] as const), closed })),
  };
}

/** 一行字，中心在 x。 */
export function wordTubes(word: string, x: number, y: number, height: number, gap: number, detail: VehicleDetail): Tube[] {
  const letters = [...word].map((letter) => (letter === ' ' ? { width: height * 0.32, tubes: [] } : letterAt(letter, 0, y, height, detail)));
  const total = letters.reduce((sum, { width }) => sum + width + gap, -gap);
  let pen = x - total / 2;
  return letters.flatMap(({ width, tubes }) => {
    const left = pen;
    pen += width + gap;
    return tubes.map(({ points, closed = false }) => ({ points: points.map(([px, py]) => [px + left, py] as const), closed }));
  });
}

/** 圓角的方框。 */
export function frameTube(x0: number, x1: number, y0: number, y1: number, radius: number, detail: VehicleDetail): Tube {
  const steps = detail === 'low' ? 2 : 4;
  return {
    points: ([[x1 - radius, y1 - radius, 0], [x0 + radius, y1 - radius, 90], [x0 + radius, y0 + radius, 180], [x1 - radius, y0 + radius, 270]] as const).flatMap(([x, y, from]) => curve(x, y, radius, radius, from, from + 90, steps)),
    closed: true,
  };
}

/** 往兩側推開的兩根平行的管子（老招牌的字是雙管的）。 */
export function doubled({ points, closed = false }: Tube, apart: number): Tube[] {
  const last = points.length - 1;
  return [-1, 1].map((side) => ({
    closed,
    points: points.map(([x, y], index) => {
      const before = points[index - 1] ?? (closed ? points[last] : undefined) ?? [x, y];
      const after = points[index + 1] ?? (closed ? points[0] : undefined) ?? [x, y];
      const unit = ([ax, ay]: readonly [number, number], [bx, by]: readonly [number, number]): readonly [number, number] => {
        const length = Math.hypot(bx - ax, by - ay) || 1;
        return [(bx - ax) / length, (by - ay) / length];
      };
      const [a, b] = [unit(before, [x, y]), unit([x, y], after)];
      const [from, to] = [index === 0 && !closed ? b : a, index === last && !closed ? a : b];
      const [nx, ny] = [-(from[1] + to[1]), from[0] + to[0]];
      const length = Math.hypot(nx, ny) || 1;
      // 轉角推遠一點，兩段才平行；太尖的轉角不推過頭。
      const reach = Math.min(1.6, 1 / Math.max(0.4, (nx * -from[1] + ny * from[0]) / length));
      return [x + (side * apart * reach * nx) / length, y + (side * apart * reach * ny) / length] as const;
    }),
  }));
}

/** 點亮的玻璃管，中心離牌面 z；high 另外畫固定管子的小夾子。 */
export function glassTubes(parts: AlleyParts, tubes: readonly Tube[], z: number, radius: number, color: NeonColor, lampsLit: boolean, detail: VehicleDetail): void {
  const low = detail === 'low';
  // low 沒有光暈：暗一點，紅的才不會變成白的。
  const [r, g, b] = NEON[color];
  const tone = low ? 0.5 : 1;
  const light: Rgb = lampsLit ? [r * tone, g * tone, b * tone] : UNLIT;
  for (const { points, closed = false } of tubes) {
    const line = points.map(([x, y]): Point => [x, y, z]);
    parts.inside.push(lit(pipe(line, radius, 0xffffff, low ? 3 : 6, closed ? 'joined' : 'capped'), light));
    const [first, last] = [line[0], line[line.length - 1]];
    if (!low && !closed && first !== undefined && last !== undefined) {
      // 兩端塗黑、折進鐵盒裡。
      parts.matte.push(...[first, last].map(([x, y]) => only(bar([x, y, z - 0.16], [x, y, z + radius * 0.6], radius * 2.3, 0x151414), 'left', 'right', 'up', 'down', 'front')));
    }
  }
}

/** 每個頂點同一個亮度。 */
const lit = (geometry: BufferGeometry, [r, g, b]: Rgb): BufferGeometry => {
  const colors = geometry.getAttribute('color');
  for (let index = 0; index < colors.count; index += 1) {
    colors.setXYZ(index, r, g, b);
  }
  return plain(geometry);
};

/**
 * 鐵盒的正面：漆的顏色，加上管子照在上面的光（離管子越近越亮）；切成 step 見方的小格。
 * @param shape 給一個高度、回傳那裡的左右邊界（圓頂的招牌）
 */
export function litFace(
  tubes: readonly Tube[],
  [y0, y1]: readonly [number, number],
  shape: (y: number) => readonly [number, number],
  z: number,
  paint: number,
  color: NeonColor,
  lampsLit: boolean,
  detail: VehicleDetail,
): BufferGeometry {
  const step = detail === 'low' ? 0.62 : 0.27;
  const [r, g, b] = NEON[color];
  const segments = tubes.flatMap(({ points, closed = false }) => points.map((point, index) => [point, points[index + 1] ?? (closed ? points[0] : undefined)] as const)).flatMap(([from, to]) => (to === undefined ? [] : [[...from, ...to] as const]));
  const glow = (x: number, y: number): number => {
    let nearest = Infinity;
    for (const [ax, ay, bx, by] of segments) {
      const [dx, dy] = [bx - ax, by - ay];
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      nearest = Math.min(nearest, Math.hypot(x - ax - t * dx, y - ay - t * dy));
    }
    return 0.05 / (0.05 + nearest * nearest) + 0.03;
  };
  const rows = Math.ceil((y1 - y0) / step);
  const positions: Vector3[][] = [];
  const lights: number[] = [];
  const base = [16, 8, 0].map((shift) => (((paint >> shift) & 255) / 255) ** 2.2);
  for (let row = 0; row < rows; row += 1) {
    const [low, high] = [y0 + ((y1 - y0) * row) / rows, y0 + ((y1 - y0) * (row + 1)) / rows];
    const [[a0, a1], [b0, b1]] = [shape(low), shape(high)];
    const columns = Math.max(1, Math.round((Math.max(a1 - a0, b1 - b0)) / step));
    for (let column = 0; column < columns; column += 1) {
      const [u, v] = [column / columns, (column + 1) / columns];
      const quad = [[a0 + (a1 - a0) * u, low], [a0 + (a1 - a0) * v, low], [b0 + (b1 - b0) * v, high], [b0 + (b1 - b0) * u, high]] as const;
      positions.push(quad.map(([x, y]) => new Vector3(x, y, z)));
      for (const [x, y] of quad) {
        const near = lampsLit ? glow(x, y) : 0;
        const ambient = lampsLit ? 0.035 : 0.7;
        // 漆再暗也會被近處的管子照亮。
        lights.push(...[r, g, b].map((channel, index) => (base[index] ?? 0) * ambient + near * channel * (0.045 + 0.16 * (base[index] ?? 0))));
      }
    }
  }
  const face = polygons(positions, 0xffffff);
  const colors = face.getAttribute('color');
  for (let index = 0; index < colors.count; index += 1) {
    colors.setXYZ(index, lights[index * 3] ?? 0, lights[index * 3 + 1] ?? 0, lights[index * 3 + 2] ?? 0);
  }
  return plain(face);
}

/** 變壓器的鐵盒，與接到牌子的兩根電線管；(x, y) 是盒底的中心，盒子的背面在 z。 */
export function transformerBox(parts: AlleyParts, x: number, y: number, z: number, conduit: readonly Point[], detail: VehicleDetail): void {
  const steel = 0x55595a;
  parts.metal.push(
    only(block(x - 0.55, x + 0.55, y, y + 0.8, z, z + 0.5, steel), 'front', 'left', 'right', 'up', 'down'),
    only(block(x - 0.5, x + 0.5, y + 0.06, y + 0.74, z + 0.5, z + 0.53, shade(steel, 1.15)), 'front', 'left', 'right', 'up'),
  );
  parts.trim.push(pipe(conduit, 0.05, 0x7b8082, detail === 'low' ? 4 : 6));
}
