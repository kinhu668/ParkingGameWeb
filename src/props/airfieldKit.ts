// 4-6 鐵網外的機場（airfield.ts）共用的配置、零件籃子與曲面。
// 本地座標（英尺）：原點在鐵網中間，x 往東、z 往南，y = 0 是人行道的頂面。停車場在 z > 0，機場在 z < 0。
// 由南往北：鐵網、巡邏道、草地、滑行道、停機坪、航廈、塔台、跑道、山。西邊隔著一條街是停車樓與旅館。
//
// 鐵網以外都不在場地光（render/lightBake.ts）的範圍裡：燈、陰影、遠近的霾全部由 airfieldNight.ts 自己算，
// 所以零件不是套件（storefrontKit.ts）的材質，而是一籃帶著 surface 屬性的幾何。
import { BufferAttribute, BufferGeometry, PlaneGeometry, Vector3 } from 'three';
import type { VehicleDetail } from '../render/quality';
import type { Rgb } from './interiorKit';
import { tinted } from './lotProps';
import type { Point } from './partShapes';
import type { Opening } from './storefrontKit';

export const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);

/** 機場地面的高度：比基地鋪的草皮高一點點。 */
export const GROUND = 0.2;
/** 西邊的鐵網與街之間的界線；機場的東緣與北緣。 */
export const WEST_FENCE = -102.6;
export const EAST_EDGE = 500;
export const NORTH_EDGE = -538;

/** 滑行道的中線與半寬；離鐵網、離停著的飛機都要夠遠。 */
export const TAXIWAY = { z: -84, half: 25 } as const;
/** 停機坪的南緣。 */
export const APRON_Z = -110;

/** 航廈：玻璃牆的那一面、東西兩端、進深；大廳的地板與屋頂的摺板（谷、脊）。 */
export const TERMINAL = { front: -352, back: -452, west: -88, east: 296, floor: 15, valley: 41, ridge: 50 } as const;
/** 從航廈往南伸出來的登機廊。 */
export const PIER = { west: 146, east: 194, south: -196, valley: 31, ridge: 37 } as const;
export const TOWER = { x: 108, z: -478, floor: 126, top: 149 } as const;

/** 停著的飛機：機鼻在哪裡、朝哪裡（0 = 北、90 = 東）、大小、尾翼的顏色。 */
export interface Stand {
  readonly x: number;
  readonly z: number;
  readonly headingDeg: number;
  readonly size: 'narrow' | 'wide';
  readonly tail: number;
}
export const STANDS: readonly Stand[] = [
  // 正前方：橫著停在登機廊西側，整個側面朝著停車場。
  { x: 122, z: -226, headingDeg: 90, size: 'narrow', tail: 0x1f6f7e },
  // 左前方：斜斜地靠著航廈，看得到尾翼的側面。
  { x: -8, z: -322, headingDeg: 18, size: 'narrow', tail: 0xb4552a },
  // 右邊：大的那一架，靠在登機廊東側。
  { x: 218, z: -256, headingDeg: 270, size: 'wide', tail: 0x7a2740 },
  // 東邊遠的地方：沒有空橋的停機位。
  { x: 372, z: -196, headingDeg: 245, size: 'narrow', tail: 0xc08a24 },
  { x: 372, z: -404, headingDeg: 290, size: 'narrow', tail: 0x3f7350 },
];

/** 停機坪的高燈柱：站在哪裡、多高。都在停機坪的邊上、登機廊與航廈的角落，不擋飛機的路。 */
export const MASTS = [
  { x: -88, z: -150, high: 64 },
  { x: 134, z: -182, high: 80 },
  { x: 206, z: -182, high: 80 },
  { x: 28, z: -344, high: 84 },
  { x: 318, z: -344, high: 84 },
  { x: 344, z: -128, high: 80 },
] as const;

/** 一籃零件：solid 是不透明的（自己算光）；veil 是半透明的，照先後疊（天邊的光、玻璃與窗框、地上的光、一點一點的燈）。 */
export interface FieldParts {
  readonly solid: BufferGeometry[];
  readonly haze: BufferGeometry[];
  readonly glints: BufferGeometry[];
}
export const createFieldParts = (): FieldParts => ({ solid: [], haze: [], glints: [] });

// ── 表面的種類（airfieldNight.ts 照這個算）──────────────────────────────────

/** surface 屬性的第一個數；後三個的意思每一種不同。 */
export const SURFACE = {
  /** 漆或水泥：多亮（0–1）、自己多亮（尾翼的投光燈）。 */
  paint: 0,
  /** 自己發光：頂點顏色就是亮度。 */
  light: 1,
  /** 機場的地面：圖案全由位置決定。 */
  ground: 2,
  /** 機身：離機鼻多遠、離中線多高、機身長（小數是種子）。 */
  fuselage: 3,
  /** 一格一格的窗：第幾格、第幾層、種子。 */
  windows: 4,
} as const;

/** 每個頂點一組 surface；用不到貼圖座標。 */
export function tagged(geometry: BufferGeometry, surface: (at: Vector3) => readonly [number, number, number, number]): BufferGeometry {
  const positions = geometry.getAttribute('position');
  const values = new Float32Array(positions.count * 4);
  const at = new Vector3();
  for (let index = 0; index < positions.count; index += 1) {
    values.set(surface(at.fromBufferAttribute(positions, index)), index * 4);
  }
  geometry.setAttribute('surface', new BufferAttribute(values, 4));
  geometry.deleteAttribute('uv');
  return geometry;
}

/** 漆過的東西；gloss 是多亮，glow 是另外有燈照著它。 */
export const paint = (geometry: BufferGeometry, gloss = 0.15, glow = 0): BufferGeometry => tagged(geometry, () => [SURFACE.paint, gloss, glow, 0]);

/** 自己發光的東西。 */
export function shining(geometry: BufferGeometry, [red, green, blue]: Rgb): BufferGeometry {
  const count = geometry.getAttribute('position').count;
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(Array.from({ length: count }, () => [red, green, blue]).flat()), 3));
  return tagged(geometry, () => [SURFACE.light, 0, 0, 0]);
}

/** 屋裡的東西：頂點顏色已經乘好燈光，直接就是亮度。 */
export const litInside = (geometry: BufferGeometry): BufferGeometry => tagged(geometry, () => [SURFACE.light, 0, 0, 0]);

/** 一面有窗的牆，朝 +Z：分成幾格、幾層；哪一間亮著由 seed 決定。 */
export function windowWall([x0, x1, y0, y1]: Opening, z: number, color: number, columns: number, rows: number, seed: number): BufferGeometry {
  const wall = tinted(new PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, z), color);
  return tagged(wall, ({ x, y }) => [SURFACE.windows, ((x - x0) / (x1 - x0)) * columns, ((y - y0) / (y1 - y0)) * rows, seed]);
}

// ── 半透明的 ─────────────────────────────────────────────────────────────

/** 半透明那一層的種類（glint 屬性的第四個數）。 */
export const VEIL = {
  /** 一盞燈：永遠面向鏡頭的一小片，遠了也至少有一兩個像素。 */
  glint: 0,
  /** 玻璃牆：窗框是深色的線。 */
  pane: 1,
  /** 一片光：中間亮、四邊淡掉（天邊的光、燈照在地上的一圈）。 */
  glow: 2,
} as const;

/** 四個角的一片；at 是每個角的位置，uv 是那個角在圖案上的座標。 */
export function veil(corners: readonly Point[], uv: readonly (readonly [number, number])[], [red, green, blue]: Rgb, kind: number): BufferGeometry {
  const geometry = new BufferGeometry();
  const normal = new Vector3(...(corners[1] ?? [0, 0, 0])).sub(new Vector3(...(corners[0] ?? [0, 0, 0]))).cross(new Vector3(...(corners[3] ?? [0, 0, 0])).sub(new Vector3(...(corners[0] ?? [0, 0, 0])))).normalize();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(corners.flat()), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(corners.flatMap(() => normal.toArray())), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(corners.flatMap(() => [red, green, blue])), 3));
  geometry.setAttribute('glint', new BufferAttribute(new Float32Array(uv.flatMap(([u, v]) => [u, v, 0, kind])), 4));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  return geometry;
}

/** 一盞燈：四個頂點都在燈的位置，由頂點著色器撐開。size 是燈的半徑（英尺）；光暈是它的好幾倍。 */
export function glint([x, y, z]: Point, size: number, [red, green, blue]: Rgb): BufferGeometry {
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(corners.flatMap(() => [x, y, z])), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(corners.flatMap(() => [0, 0, 1])), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(corners.flatMap(() => [red, green, blue])), 3));
  geometry.setAttribute('glint', new BufferAttribute(new Float32Array(corners.flatMap(([u, v]) => [u, v, size, VEIL.glint])), 4));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  return geometry;
}

// ── 曲面 ─────────────────────────────────────────────────────────────────

/**
 * 一圈一圈的點連成一張皮，每一圈的點數一樣；法線取相鄰的面平均，圓的才圓。
 * @param closed 每一圈頭尾相接（管子、機身）；不接的是一張面（屋頂）
 * @param out 正面朝哪裡：管子不給（朝外），一張面要給一個大概的方向
 */
export function loft(rings: readonly (readonly Vector3[])[], closed: boolean, color: number, out?: Vector3): BufferGeometry {
  const around = rings[0]?.length ?? 0;
  const points = rings.flat();
  const indices: number[] = [];
  for (let ring = 0; ring + 1 < rings.length; ring += 1) {
    for (let point = 0; point < (closed ? around : around - 1); point += 1) {
      const [a, b] = [ring * around + point, ring * around + ((point + 1) % around)];
      indices.push(a, b, b + around, a, b + around, a + around);
    }
  }
  // 整張皮的方向：管子看每個面離那一圈的中心是往外還是往內。
  const middles = rings.map((ring) => ring.reduce((sum, point) => sum.add(point), new Vector3()).divideScalar(around));
  let outward = 0;
  for (let corner = 0; corner < indices.length; corner += 3) {
    const [a, b, c] = [0, 1, 2].map((offset) => points[indices[corner + offset] ?? 0] ?? new Vector3()) as [Vector3, Vector3, Vector3];
    const normal = b.clone().sub(a).cross(c.clone().sub(a));
    outward += normal.dot(out ?? a.clone().sub(middles[Math.floor((indices[corner] ?? 0) / around)] ?? a));
  }
  if (outward < 0) {
    for (let corner = 0; corner < indices.length; corner += 3) {
      [indices[corner + 1], indices[corner + 2]] = [indices[corner + 2] ?? 0, indices[corner + 1] ?? 0];
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points.flatMap((point) => point.toArray())), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(points.length * 2), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return tinted(geometry, color);
}

/** 圓圈：中心、半徑、兩個方向；第一點在 u 的方向上。 */
export const hoop = (center: Vector3, u: Vector3, v: Vector3, sides: number): Vector3[] =>
  Array.from({ length: sides }, (_, side) => {
    const angle = (side / sides) * Math.PI * 2;
    return center.clone().addScaledVector(u, Math.cos(angle)).addScaledVector(v, Math.sin(angle));
  });

export const few = <T,>(detail: VehicleDetail, low: T, high: T): T => (detail === 'low' ? low : high);
