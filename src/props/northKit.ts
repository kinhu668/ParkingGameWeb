// 2-1 大街北側六間店（mainNorth.ts）共用的零件：沿著平面圖拉出來的線腳、一塊一塊的石牆、浮雕與楓葉鎮徽。
// 單位是英尺；座標與 storefrontKit.ts 相同（正面朝 +Z，x 往看的人的右手邊）。
import { Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { face, glowing, plain } from './interiorKit';
import { block, only } from './partShapes';
import { paintFilm, place, post, quad, rail, sash, slab, spread, thin, type Spot } from './plazaStores';
import { airConditioner, createParts, disc, type Opening, type Parts } from './storefrontKit';
import { polygons, shade } from './victorianHouse';

/** 平面圖上每一點往外推的方向與倍率：轉角是斜接的，兩段的線腳才對得齊。 */
function miters(path: readonly Spot[]): Spot[] {
  const normals = path.slice(1).map(([x, z], index): Spot => {
    const [ax, az] = path[index] ?? [x, z];
    const length = Math.hypot(x - ax, z - az);
    return [(az - z) / length, (x - ax) / length];
  });
  return path.map((_, index): Spot => {
    const [ax, az] = normals[Math.max(0, index - 1)] ?? [0, 1];
    const [bx, bz] = normals[Math.min(normals.length - 1, index)] ?? [0, 1];
    const scale = 1 / (1 + ax * bx + az * bz);
    return [(ax + bx) * scale, (az + bz) * scale];
  });
}

/**
 * 沿著平面圖上的折線（x、z；從外面看由左到右）拉出一條線腳。
 * @param profile 剖面，由下往上：往外凸多少、多高
 * @param color 一種顏色，或剖面的每一段各一種
 */
export function molding(path: readonly Spot[], profile: readonly Spot[], color: number | readonly number[]): BufferGeometry {
  const out = miters(path);
  const at = (corner: number, [reach, y]: Spot): Vector3 => {
    const [[x, z], [mx, mz]] = [path[corner] ?? [0, 0], out[corner] ?? [0, 0]];
    return new Vector3(x + mx * reach, y, z + mz * reach);
  };
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  for (const [step, high] of profile.slice(1).entries()) {
    const low = profile[step] ?? high;
    for (let corner = 0; corner + 1 < path.length; corner += 1) {
      faces.push([at(corner, low), at(corner + 1, low), at(corner + 1, high), at(corner, high)]);
      colors.push(typeof color === 'number' ? color : (color[step] ?? 0xffffff));
    }
  }
  return polygons(faces, colors);
}

/** 兩個前角是圓弧的平面：從左後往前、沿著正面、再回到右後。 */
export function roundedPath(x0: number, x1: number, back: number, front: number, radius: number, steps: number): Spot[] {
  const corner = (cx: number, from: number): Spot[] => spread(from, from - Math.PI / 2, steps).map((angle): Spot => [cx + Math.cos(angle) * radius, front - radius + Math.sin(angle) * radius]);
  return [[x0, back], ...corner(x0 + radius, Math.PI), ...corner(x1 - radius, Math.PI / 2), [x1, back]];
}

/** 有 count 道凹槽的柱子在平面圖上的折線。 */
export function flutedPath(x0: number, x1: number, back: number, front: number, count: number, detail: VehicleDetail): Spot[] {
  const edge = 0.16;
  const [pitch, steps] = [(x1 - x0 - 2 * edge) / count, detail === 'low' ? 2 : 4];
  const half = pitch * 0.4;
  const flutes = spread(x0 + edge, x1 - edge, count)
    .slice(0, -1)
    .flatMap((left) => spread(Math.PI, 0, steps).map((angle): Spot => [left + pitch / 2 + Math.cos(angle) * half, front - Math.sin(angle) * half * 0.85]));
  return [[x0, back], [x0, front], ...flutes, [x1, front], [x1, back]];
}

/** 石板牆：一皮一皮錯縫，每塊深淺不同，縫露出後面比較暗的底；openings 是整皮整塊讓開的地方。 */
export function ashlar([x0, x1, y0, y1]: Opening, z: number, color: number, [long, tall]: Spot, rng: Rng): BufferGeometry {
  const gap = 0.017;
  const courses = spread(y0, y1, Math.max(1, Math.round((y1 - y0) / tall)));
  const [faces, colors] = [[quad(x0, x1, y0, y1, z - 0.02)], [shade(color, 0.54)]];
  for (const [course, low] of courses.slice(0, -1).entries()) {
    const high = courses[course + 1] ?? low;
    for (let x = x0 - (course % 2) * long * 0.5; x < x1 - 0.05; x += long) {
      const [left, right] = [Math.max(x, x0), Math.min(x + long, x1)];
      if (right - left > 0.2) {
        faces.push(quad(left + (left > x0 ? gap : 0), right - (right < x1 ? gap : 0), low + gap, high - gap, z));
        colors.push(shade(color, 0.93 + 0.11 * rng()));
      }
    }
  }
  return polygons(faces, colors);
}

/** 牆上一個開口的四個側面：從牆面 z 往裡 deep。 */
export function reveals([x0, x1, y0, y1]: Opening, z: number, deep: number, color: number): BufferGeometry {
  const at = (x: number, y: number, back: number): Vector3 => new Vector3(x, y, z - back);
  const faces = [
    [at(x0, y0, 0), at(x0, y0, deep), at(x0, y1, deep), at(x0, y1, 0)],
    [at(x1, y0, deep), at(x1, y0, 0), at(x1, y1, 0), at(x1, y1, deep)],
    [at(x0, y1, deep), at(x1, y1, deep), at(x1, y1, 0), at(x0, y1, 0)],
    [at(x0, y0, 0), at(x1, y0, 0), at(x1, y0, deep), at(x0, y0, deep)],
  ];
  return polygons(faces, color);
}

/** 浮雕：輪廓貼在牆上、中心鼓起來的一片片斜面。輪廓要從中心一眼看得到每一點。 */
export function relief(outline: readonly Spot[], [cx, cy]: Spot, z: number, rise: number, color: number): BufferGeometry {
  const peak = new Vector3(cx, cy, z + rise);
  const points = outline.map(([x, y]) => new Vector3(cx + x, cy + y, z));
  return polygons(points.map((from, index) => [from, points[(index + 1) % points.length] ?? from, peak]), color);
}

/** 平的徽章：輪廓往外浮 depth，四周有側面；low 只有正面。輪廓要從中心一眼看得到每一點。 */
export function emblem(outline: readonly Spot[], [cx, cy]: Spot, z: number, depth: number, color: number, detail: VehicleDetail): BufferGeometry {
  const at = ([x, y]: Spot, out: number): Vector3 => new Vector3(cx + x, cy + y, z + out);
  const edges = outline.map((from, index) => [from, outline[(index + 1) % outline.length] ?? from] as const);
  const fan = edges.map(([from, to]) => [at(from, depth), at(to, depth), at([0, 0], depth)]);
  const rim = detail === 'low' ? [] : edges.map(([from, to]) => [at(from, 0), at(to, 0), at(to, depth), at(from, depth)]);
  return polygons([...fan, ...rim], [...fan.map(() => color), ...rim.map(() => shade(color, 0.8))]);
}

/** 楓葉（鎮的標誌）的輪廓，高 size，逆時針；low 的缺口少一點。 */
export function mapleLeaf(size: number, detail: VehicleDetail): Spot[] {
  const right: readonly Spot[] =
    detail === 'low'
      ? [[0.03, -0.5], [0.03, -0.24], [0.24, -0.28], [0.48, 0.05], [0.3, 0.23], [0.16, 0.15], [0.19, 0.38]]
      : [[0.025, -0.5], [0.025, -0.24], [0.25, -0.28], [0.21, -0.17], [0.48, 0.03], [0.41, 0.07], [0.46, 0.22], [0.32, 0.18], [0.29, 0.25], [0.15, 0.15], [0.21, 0.38], [0.11, 0.33]];
  const left = [...right].reverse().map(([x, y]): Spot => [-x, y]);
  return [...right, [0, 0.52] as const, ...left].map(([x, y]): Spot => [x * size, y * size]);
}

/** 圓的輪廓，逆時針。 */
export const circle = (radius: number, sides: number): Spot[] =>
  spread(0, Math.PI * 2, sides)
    .slice(0, -1)
    .map((angle): Spot => [Math.cos(angle) * radius, Math.sin(angle) * radius]);

/** 漆在牆上的一塊顏色：半透明的薄膜，磚縫還隱約看得到（放進 stains）。每一片都要是凸的。 */
export const painted = (faces: readonly (readonly Spot[])[], z: number, color: number, cover: number): BufferGeometry =>
  paintFilm(polygons(faces.map((face) => face.map(([x, y]) => new Vector3(x, y, z))), color), color, cover);

/** 木造店面的一面櫥窗。 */
export interface ShopWindow {
  readonly paint: number;
  /** 窗台、大玻璃上面的橫檔、氣窗頂端的高度。 */
  readonly sill: number;
  readonly bar: number;
  readonly top: number;
  /** 大玻璃分幾片、氣窗分幾格（0 就沒有氣窗）。 */
  readonly panes: number;
  readonly lights: number;
}

/** 從 from 到 to（從外面看由左到右）做一面櫥窗：石腳、嵌板的窗下牆、窗台、大玻璃、橫檔、一排氣窗。玻璃在線後面 0.6 ft。 */
export function shopWindow(parts: Parts, from: Spot, to: Spot, { paint, sill, bar, top, panes, lights }: ShopWindow, detail: VehicleDetail): void {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const local = createParts();
  const cells = spread(0, length, panes);
  const kick = 0.36;
  local.stone.push(thin(detail, rail, 0, length, 0, kick, -0.5, 0.05, 0x6b675f));
  local.matte.push(
    thin(detail, rail, 0, length, kick, sill - 0.18, -0.5, -0.17, shade(paint, 0.78)),
    thin(detail, rail, 0, length, kick, kick + 0.26, -0.17, -0.04, paint),
    thin(detail, rail, 0, length, sill - 0.42, sill - 0.16, -0.17, -0.04, paint),
    rail(0, length, sill - 0.18, sill, -0.8, 0.12, shade(paint, 1.12)),
    rail(0, length, bar, bar + 0.34, -0.85, -0.22, paint),
    // 上框：從線一直到玻璃後面，與門口的天花板接起來。
    only(block(0, length, top - 0.02, top + 0.12, -0.9, 0.02, paint), 'front', 'down'),
    ...cells.map((x) => thin(detail, post, Math.max(0, x - 0.18), Math.min(length, x + 0.18), kick + 0.26, sill - 0.42, -0.17, -0.04, paint)),
    ...cells.slice(0, -1).map((x) => thin(detail, slab, x + 0.38, x + length / panes - 0.38, kick + 0.44, sill - 0.6, -0.17, -0.09, shade(paint, 1.08))),
  );
  sash(local, -0.6, spread(0.07, length - 0.07, panes), [sill + 0.06, bar], paint, 0.15, 0.26, detail);
  if (lights > 0) {
    sash(local, -0.6, spread(0.07, length - 0.07, lights), [bar + 0.36, top - 0.06], paint, 0.1, 0.2, detail);
  }
  place(parts, local, from, to);
}

/** 簷口下面的托座：side 是側面的輪廓（往外凸多少、多高；由下往上，越高越凸，第一點就要凸出來一點），左右從 x0 到 x1。 */
export function bracket(x0: number, x1: number, z: number, side: readonly Spot[], color: number): BufferGeometry {
  const at = (x: number, [out, y]: Spot): Vector3 => new Vector3(x, y, z + out);
  const [bottom, top]: [Spot, Spot] = [[0, side[0]?.[1] ?? 0], [0, side.at(-1)?.[1] ?? 0]];
  const front = side.slice(1).map((high, index) => {
    const low = side[index] ?? high;
    return [at(x0, low), at(x1, low), at(x1, high), at(x0, high)];
  });
  const left = [top, bottom, ...side].map((point) => at(x0, point));
  const right = [top, ...[...side].reverse(), bottom].map((point) => at(x1, point));
  return polygons([...front, left, right], [...front.map(() => color), shade(color, 0.92), shade(color, 0.92)]);
}

/** 樓上的一扇推拉窗。 */
interface UpperWindow {
  readonly paint: number;
  readonly curtain: number;
  /** 捲簾從上面拉下來多少（0 到 1）。 */
  readonly blind: number;
}

/** 推拉窗：上下兩片窗扇（下面那片靠裡面一點）、兩旁打摺的窗簾、捲簾與後面暗暗的房間。z 是上面那片玻璃的位置。 */
export function upperWindow(parts: Parts, [x0, x1, y0, y1]: Opening, z: number, { paint, curtain, blind }: UpperWindow, detail: VehicleDetail): void {
  const middle = (y0 + y1) / 2;
  sash(parts, z, [x0 + 0.07, x1 - 0.07], [middle, y1 - 0.07], paint, 0.15, 0.16, detail);
  sash(parts, z - 0.14, [x0 + 0.07, x1 - 0.07], [y0 + 0.07, middle + 0.05], paint, 0.15, 0.16, detail);
  const folds = detail === 'low' ? 2 : 4;
  const width = (x1 - x0) * 0.26;
  const strips = [x0, x1 - width].flatMap((left) => spread(left, left + width, folds).slice(0, -1));
  const edge = y1 - blind * (y1 - y0);
  parts.inside.push(
    glowing(face(x0, x1, y0, y1, z - 1.1, 0xffffff), [0.085, 0.075, 0.06]),
    plain(polygons([...strips.map((x) => quad(x, x + width / folds, y0, y1, z - 0.3)), quad(x0, x1, edge, y1, z - 0.26)], [...strips.map((_, index) => shade(curtain, index % 2 === 0 ? 0.55 : 0.4)), 0x8f8468])),
  );
}

/** 平屋頂的防水層：tone 是那一家的顏色，一捲一捲的接縫與幾塊後來補的。 */
export function roofing(parts: Parts, [x0, x1]: Spot, [back, front]: Spot, deck: number, tone: number, detail: VehicleDetail): void {
  const strip = (a: number, b: number, z0: number, z1: number, lift: number, light: number): BufferGeometry => only(block(a, b, deck, deck + lift, z0, z1, shade(tone, light)), 'up');
  const [left, right, far, near] = [x0 + 0.9, x1 - 0.9, back + 0.9, front - 0.9];
  const seams = spread(far, near, detail === 'low' ? 3 : 8).slice(1, -1);
  parts.gravel.push(strip(left, right, far, near, 0.02, 1), ...seams.map((z) => strip(left, right, z - 0.11, z + 0.11, 0.04, 0.82)));
  if (detail === 'high') {
    const rng = createRng(Math.round(Math.abs(x0) * 31 + deck * 7));
    for (let patch = 0; patch < 4; patch += 1) {
      const [x, z, wide, deep] = [left + 2 + rng() * (right - left - 9), far + 2 + rng() * (near - far - 8), 2.5 + rng() * 3, 1.6 + rng() * 2.4];
      parts.gravel.push(strip(x, x + wide, z, z + deep, 0.06, 0.74 + 0.4 * rng()));
    }
  }
}

/** 屋頂的冷氣機組；low 只有機身與兩個風扇。 */
export function rooftopUnit(parts: Parts, x: number, deck: number, z: number, length: number, detail: VehicleDetail): void {
  if (detail === 'high') {
    airConditioner(parts, x, deck, z, length, detail);
    return;
  }
  const [half, top] = [length / 2, deck + 4.4];
  parts.metal.push(
    only(block(x - half, x + half, deck, top, z - 2.2, z + 2.2, 0xc4c5be), 'front', 'left', 'right', 'up'),
    ...[-0.1, 0.58].map((side) => disc(1.12, x + half * side, top + 0.02, z, 0x2a2d2e, 6)),
  );
}
