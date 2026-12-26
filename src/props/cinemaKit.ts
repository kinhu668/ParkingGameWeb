// 電影院（cinemaHall.ts、cinemaFront.ts）共用的零件：霓虹管與它照亮的底板、一排一排的燈泡、漸層的發光面、沿著圓角拉出來的飾帶。
// 單位是英尺。發光的都放進 inside：不受場景的光影響，頂點顏色就是亮度，大於 1 的在高畫質會泛光。
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { tinge } from './backyardHouses';
import { glowing, plain, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import type { BuildingOptions } from './storefrontKit';

// 整座電影院的配色：酒紅的琺瑯、象牙白的飾條、黃銅、古銅、黑色花崗石。
export const OXBLOOD = 0x6b1216;
export const IVORY = 0xe6dabd;
export const BRASS = 0xc6a565;
export const BRONZE = 0x5d4a30;
export const GRANITE = 0x121315;

/** 用頂點、法線與三角形組成網格；這些零件都不貼圖，貼圖座標是 0。 */
export function meshOf(positions: readonly number[], normals: readonly number[], indices: number[], color: number): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.setIndex(indices);
  return tinted(geometry, color);
}

export const dim = ([red, green, blue]: Rgb, scale: number): Rgb => [red * scale, green * scale, blue * scale];

// ── 霓虹管 ───────────────────────────────────────────────────────────────

const NEON = {
  red: [9.5, 0.95, 0.15],
  sea: [0.2, 5, 3.6],
  white: [5.6, 4, 2.1],
  gold: [8, 3.4, 0.5],
} as const satisfies Record<string, Rgb>;
export type NeonColor = keyof typeof NEON;

/** 沒亮的管子是灰白的玻璃；低細節的畫質沒有泛光，太亮只會變成白的，調暗才看得出顏色。 */
function neon(color: NeonColor, { lampsLit, detail }: BuildingOptions): Rgb {
  return lampsLit ? dim(NEON[color], detail === 'low' ? 0.45 : 1) : [0.6, 0.58, 0.55];
}

/** 一串點上第 index 點的方向；頭尾只看一邊。 */
function directionAt(points: readonly Vector3[], index: number, closed: boolean): Vector3 {
  const count = points.length;
  const at = (k: number): Vector3 => points[closed ? (k + count) % count : Math.min(Math.max(k, 0), count - 1)] ?? new Vector3();
  return at(index + 1).clone().sub(at(index - 1)).normalize();
}

/** 順著一串點走的細圓管；截面的方向一路帶過去，轉彎時不會扭。 */
export function pipe(points: readonly Vector3[], closed: boolean, radius: number, color: number, sides: number): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  let across = new Vector3(0, 0, 1);
  for (const [index, point] of points.entries()) {
    const along = directionAt(points, index, closed);
    if (index === 0 && Math.abs(along.z) > 0.9) {
      across = new Vector3(0, 1, 0);
    }
    across = across.clone().addScaledVector(along, -across.dot(along)).normalize();
    const out = along.clone().cross(across);
    for (let side = 0; side < sides; side += 1) {
      const angle = (side / sides) * Math.PI * 2;
      const normal = across.clone().multiplyScalar(Math.cos(angle)).addScaledVector(out, Math.sin(angle));
      positions.push(point.x + normal.x * radius, point.y + normal.y * radius, point.z + normal.z * radius);
      normals.push(normal.x, normal.y, normal.z);
    }
  }
  for (let index = 0; index < (closed ? points.length : points.length - 1); index += 1) {
    const [a, b] = [index * sides, ((index + 1) % points.length) * sides];
    for (let side = 0; side < sides; side += 1) {
      const next = (side + 1) % sides;
      indices.push(a + side, a + next, b + next, a + side, b + next, b + side);
    }
  }
  return meshOf(positions, normals, indices, color);
}

/** 自己發光、整支一樣亮：四邊的管子看起來就是圓的。低細節沒有泛光，畫粗一點遠處才看得到。 */
export function neonTube(points: readonly Vector3[], radius: number, color: NeonColor, options: BuildingOptions, closed = false): BufferGeometry {
  const low = options.detail === 'low';
  return glowing(pipe(points, closed, low ? radius * 1.6 : radius, 0xffffff, low ? 3 : 4), neon(color, options));
}

/**
 * 管子後面被照亮的底板：中間亮、往兩側暗到和底板一樣黑。只能貼在很暗的板子上。
 * @param facing 板子的朝向；管子離板子多遠就往後退多少（back）
 */
export function neonHalo(points: readonly Vector3[], width: number, color: NeonColor, options: BuildingOptions, facing: Vector3, back: number, closed = false): BufferGeometry {
  const core = options.lampsLit ? dim(neon(color, options), options.detail === 'low' ? 0.1 : 0.05) : ([0.012, 0.012, 0.014] as const);
  const edge: Rgb = options.lampsLit ? dim(core, 0.04) : core;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const count = points.length;
  for (const [index, point] of points.entries()) {
    const across = facing.clone().cross(directionAt(points, index, closed)).normalize();
    for (const side of [-1, 0, 1]) {
      const at = point.clone().addScaledVector(across, (side * width) / 2).addScaledVector(facing, -back);
      positions.push(at.x, at.y, at.z);
      colors.push(...(side === 0 ? core : edge));
    }
  }
  for (let index = 0; index < (closed ? count : count - 1); index += 1) {
    const [a, b] = [index * 3, ((index + 1) % count) * 3];
    for (const k of [0, 1]) {
      indices.push(a + k, b + k, b + k + 1, a + k, b + k + 1, a + k + 1);
    }
  }
  const ribbon = plain(meshOf(positions, positions.map((_, index) => facing.getComponent(index % 3)), indices, 0xffffff));
  ribbon.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  return ribbon;
}

/** 一筆的中心線；closed 是頭尾相接的一圈（O）。 */
interface NeonStroke {
  readonly points: Vector3[];
  readonly closed: boolean;
}

/** 立體字每一筆的中心線：正面的一片片四邊形，左右兩邊的中點連起來就是；兩端離筆畫的邊 inset。 */
export function strokesOf(letters: BufferGeometry, inset: number): NeonStroke[] {
  const positions = letters.getAttribute('position');
  const normals = letters.getAttribute('normal');
  const middle = (a: number, b: number): Vector3 => new Vector3().fromBufferAttribute(positions, a).add(new Vector3().fromBufferAttribute(positions, b)).multiplyScalar(0.5);
  const strokes: Vector3[][] = [];
  for (let corner = 0; corner < positions.count; corner += 4) {
    if (normals.getZ(corner) > 0.9) {
      const [from, to] = [middle(corner, corner + 3), middle(corner + 1, corner + 2)];
      const last = strokes[strokes.length - 1];
      if (last?.[last.length - 1]?.distanceTo(from) === 0) {
        last.push(to);
      } else {
        strokes.push([from, to]);
      }
    }
  }
  const pulled = (end: Vector3, towards: Vector3): Vector3 => end.clone().add(towards.clone().sub(end).setLength(inset));
  return strokes.map((stroke) => {
    const [first, last] = [stroke[0] ?? new Vector3(), stroke[stroke.length - 1] ?? new Vector3()];
    if (first.distanceTo(last) < 0.01) {
      return { points: stroke.slice(1), closed: true };
    }
    return { points: [pulled(first, stroke[1] ?? last), ...stroke.slice(1, -1), pulled(last, stroke[stroke.length - 2] ?? first)], closed: false };
  });
}

// ── 燈泡與發光的面 ───────────────────────────────────────────────────────

/** 沿著平面圖上的一條線：位置與朝外的方向。 */
export interface Station {
  readonly x: number;
  readonly z: number;
  readonly nx: number;
  readonly nz: number;
}

/** 燈泡：從底座往 out 鼓出來的半顆球，尖端最亮；低細節是朝著 out 的一片六邊形，遠看就是圓的。 */
export function bulbs(at: readonly { readonly point: Vector3; readonly out: Vector3 }[], radius: number, options: BuildingOptions): BufferGeometry {
  const low = options.detail === 'low';
  const sides = low ? 6 : 5;
  const rings = low ? ([[1, 0.3, 1]] as const) : ([[1, 0, 0.7], [0.85, 0.75, 1]] as const);
  const light: Rgb = !options.lampsLit ? [0.62, 0.59, 0.52] : low ? [2.7, 1.9, 0.95] : [7, 4.5, 2];
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (const { point, out } of at) {
    const first = positions.length / 3;
    const across = (Math.abs(out.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)).cross(out).normalize();
    const up = out.clone().cross(across);
    for (const [reach, rise, tone] of rings) {
      for (let side = 0; side < sides; side += 1) {
        const angle = (side / sides) * Math.PI * 2;
        const place = point
          .clone()
          .addScaledVector(across, Math.cos(angle) * reach * radius)
          .addScaledVector(up, Math.sin(angle) * reach * radius)
          .addScaledVector(out, rise * radius);
        positions.push(place.x, place.y, place.z);
        colors.push(...(options.lampsLit ? dim(light, tone) : light));
      }
    }
    if (low) {
      for (let side = 1; side + 1 < sides; side += 1) {
        indices.push(first, first + side, first + side + 1);
      }
      continue;
    }
    const tip = point.clone().addScaledVector(out, 1.25 * radius);
    positions.push(tip.x, tip.y, tip.z);
    colors.push(...light);
    const last = first + sides;
    for (let side = 0; side < sides; side += 1) {
      const next = (side + 1) % sides;
      indices.push(last + side, last + next, last + sides, first + side, first + next, last + next, first + side, last + next, last + side);
    }
  }
  const geometry = plain(meshOf(positions, positions.map((_, index) => (index % 3 === 1 ? 1 : 0)), indices, 0xffffff));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  return geometry;
}

/** 朝 +Z 的一片發光面，切成幾格；light 給每個頂點的亮度（u 往右、v 往上，0–1）。 */
export function glowSheet(x0: number, x1: number, y0: number, y1: number, z: number, columns: number, rows: number, light: (u: number, v: number) => Rgb): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      const [u, v] = [column / columns, row / rows];
      positions.push(x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, z);
      normals.push(0, 0, 1);
      colors.push(...light(u, v));
      if (row < rows && column < columns) {
        const corner = row * (columns + 1) + column;
        const above = corner + columns + 1;
        indices.push(corner, corner + 1, above + 1, corner, above + 1, above);
      }
    }
  }
  const geometry = plain(meshOf(positions, normals, indices, 0xffffff));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  return geometry;
}

/** 磨亮的黃銅：夜裡四周太暗，反光畫不出來，所以烘進頂點顏色——朝著雨棚燈泡（北邊、上面）的地方亮，朝地平線的一圈暗。 */
export function polished(geometry: BufferGeometry): BufferGeometry {
  const normals = geometry.getAttribute('normal');
  return tinge(geometry, (_x, _y, _z, index) => {
    const [x, y, z] = [normals.getX(index), normals.getY(index), normals.getZ(index)];
    const bulbsAt = Math.max(0, 0.72 * y - 0.69 * z);
    const streetAt = Math.max(0, 0.8 * z + 0.52 * y + 0.3 * x);
    const windowAt = Math.max(0, -0.98 * z - 0.2 * y);
    return 0.42 + 1.5 * bulbsAt ** 6 + 0.45 * streetAt ** 8 + 0.8 * windowAt ** 10;
  });
}

// ── 飾帶 ─────────────────────────────────────────────────────────────────

/** 靠牆的一座雨棚或亭子的外緣：西邊、圓角、正面、圓角、東邊；從外面看是由左到右。 */
export function roundedFront(x0: number, x1: number, back: number, front: number, radius: number, steps: number): Station[] {
  const corner = (x: number, from: number): Station[] =>
    Array.from({ length: steps + 1 }, (_, index) => {
      const angle = from + ((index / steps) * Math.PI) / 2;
      const [nx, nz] = [-Math.cos(angle), Math.sin(angle)];
      return { x: x + nx * radius, z: front - radius + nz * radius, nx, nz };
    });
  return [{ x: x0, z: back, nx: -1, nz: 0 }, ...corner(x0 + radius, 0), ...corner(x1 - radius, Math.PI / 2), { x: x1, z: back, nx: 1, nz: 0 }];
}

/** 沿著線每隔差不多 pitch 取一點，兩端各留半格。 */
export function walkAlong(stations: readonly Station[], pitch: number): Station[] {
  const lengths = stations.slice(1).map((to, index) => Math.hypot(to.x - (stations[index]?.x ?? to.x), to.z - (stations[index]?.z ?? to.z)));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  const count = Math.round(total / pitch);
  return Array.from({ length: count }, (_, step) => {
    let left = ((step + 0.5) * total) / count;
    let index = 0;
    while (index < lengths.length - 1 && left > (lengths[index] ?? 0)) {
      left -= lengths[index] ?? 0;
      index += 1;
    }
    const [from, to] = [stations[index], stations[index + 1]];
    if (from === undefined || to === undefined) {
      throw new Error('線上至少要有兩點');
    }
    const t = left / (lengths[index] ?? 1);
    const [nx, nz] = [from.nx + (to.nx - from.nx) * t, from.nz + (to.nz - from.nz) * t];
    const size = Math.hypot(nx, nz);
    return { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t, nx: nx / size, nz: nz / size };
  });
}

export const pointAt = ({ x, z, nx, nz }: Station, out: number, y: number): Vector3 => new Vector3(x + nx * out, y, z + nz * out);
export const outOf = ({ nx, nz }: Station): Vector3 => new Vector3(nx, 0, nz);

/** 剖面（離線多遠、多高，由下往上）沿著線拉出來；rounded 的剖面是一整條圓弧，法線連續，反光才是軟的。 */
export function sweep(stations: readonly Station[], profile: readonly (readonly [out: number, y: number])[], color: number, rounded = false): BufferGeometry {
  const slopes = profile.slice(1).map(([out, y], index) => {
    const [fromOut, fromY] = profile[index] ?? [out, y];
    const length = Math.hypot(out - fromOut, y - fromY);
    return [(y - fromY) / length, (fromOut - out) / length] as const;
  });
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (const [segment, slope] of slopes.entries()) {
    const first = positions.length / 3;
    for (const { x, z, nx, nz } of stations) {
      for (const end of [0, 1]) {
        const [out, y] = profile[segment + end] ?? [0, 0];
        const beside = rounded ? (slopes[segment + 2 * end - 1] ?? slope) : slope;
        const [normalOut, normalY] = [slope[0] + beside[0], slope[1] + beside[1]];
        const size = Math.hypot(normalOut, normalY);
        positions.push(x + nx * out, y, z + nz * out);
        normals.push((nx * normalOut) / size, normalY / size, (nz * normalOut) / size);
      }
    }
    for (let column = 0; column + 1 < stations.length; column += 1) {
      const corner = first + column * 2;
      indices.push(corner, corner + 2, corner + 3, corner, corner + 3, corner + 1);
    }
  }
  return meshOf(positions, normals, indices, color);
}

/** 半圓的橫條：中心離線 out、高 y。 */
export const halfRound = (out: number, y: number, radius: number, steps: number): (readonly [number, number])[] =>
  Array.from({ length: steps + 1 }, (_, index) => {
    const angle = (index / steps - 0.5) * Math.PI;
    return [out + radius * Math.cos(angle), y + radius * Math.sin(angle)] as const;
  });
