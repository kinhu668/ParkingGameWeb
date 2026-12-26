// 2-2 南側那一排店（nightSouth.ts）共用的：貼牆的料、一排一排的板子、分格的窗、彩色的霓虹、店裡的房間與燈、樓上的窗。
// 單位是英尺，座標與整排建築相同（+Z 朝街）。
import { CircleGeometry, PlaneGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { place, turned, type AlleyParts } from './alleyKit';
import { sashWindow, sillAndHead, type WindowLife } from './alleyWindows';
import { grain } from './backyardHouses';
import { dim } from './cinemaKit';
import { lit, type Lamp } from './cinemaLobby';
import { glowing, plain, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import { block, only, type Point } from './partShapes';
import { lettering } from './signLetters';
import { panel, type BuildingOptions, type Opening } from './storefrontKit';
import { directionAt, pipe, strokesOf } from './tubes';
import { polygons, prism, shade } from './victorianHouse';

// ── 一塊一塊的料 ─────────────────────────────────────────────────────────

export type Box = readonly [x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number];

/** low 省掉的盒子側面：小於這麼多平方英尺的。 */
const SMALL_FACE = 1;

/** 貼在牆上的一塊：背面看不到。 */
export const slab = (...box: Box): BufferGeometry => only(block(...box), 'front', 'left', 'right', 'up', 'down');
/** 上下兩端接著別的東西的直料，與左右兩端接著別的東西的橫料。 */
export const post = (...box: Box): BufferGeometry => only(block(...box), 'front', 'left', 'right');
export const rail = (...box: Box): BufferGeometry => only(block(...box), 'front', 'up', 'down');
/** 放在地上或檯面上的一塊：底下與背面看不到。 */
export const crate = (...box: Box): BufferGeometry => only(block(...box), 'front', 'left', 'right', 'up');

/** from 到 to 平均分成 count 段的每一個分點，含兩端。 */
export const spread = (from: number, to: number, count: number): number[] => Array.from({ length: count + 1 }, (_, index) => from + ((to - from) * index) / count);

export const quad = (x0: number, x1: number, y0: number, y1: number, z: number): Vector3[] => [new Vector3(x0, y0, z), new Vector3(x1, y0, z), new Vector3(x1, y1, z), new Vector3(x0, y1, z)];

/** 朝 +Z 的圓片或扇形。 */
export const round = (x: number, y: number, z: number, radius: number, color: number, sides: number, from = 0, to = Math.PI * 2): BufferGeometry =>
  tinted(new CircleGeometry(radius, sides, from, to).translate(x, y, z), color);

/** 一排直的木條，條與條之間是縫；low 的木條又寬又疏，只有正面。 */
export function slats([x0, x1, y0, y1]: Opening, z: number, pitch: number, color: number, rng: Rng, low: boolean): BufferGeometry[] {
  const count = Math.max(2, Math.round((x1 - x0) / (low ? pitch * 2.4 : pitch)));
  const each = (x1 - x0) / count;
  return Array.from({ length: count }, (_, index) => {
    const x = x0 + (index + 0.5) * each;
    const piece = block(x - each * 0.29, x + each * 0.29, y0, y1, z - 0.12, z, shade(color, 0.8 + 0.4 * rng()));
    return grain(low ? only(piece, 'front') : only(piece, 'front', 'left', 'right'), Math.PI / 2, rng);
  });
}

/** 一片木板牆：後面是暗的縫，前面一塊一塊深淺不同；tilt 是木紋與板子的走向（0 橫、PI/2 直）。 */
export function boards([x0, x1, y0, y1]: Opening, z: number, width: number, color: number, tilt: number, rng: Rng): BufferGeometry[] {
  const upright = tilt > 0;
  const edges = upright ? spread(x0, x1, Math.max(1, Math.round((x1 - x0) / width))) : spread(y0, y1, Math.max(1, Math.round((y1 - y0) / width)));
  return [
    grain(panel(x0, x1, y0, y1, z - 0.03, shade(color, 0.3)), 0, rng),
    ...edges.slice(0, -1).map((from, index) => {
      const to = edges[index + 1] ?? from;
      const paint = shade(color, 0.8 + 0.4 * rng());
      return grain(upright ? panel(from + 0.02, to - 0.02, y0, y1, z, paint) : panel(x0, x1, from + 0.02, to - 0.02, z, paint), tilt, rng);
    }),
  ];
}

/** 分格的玻璃窗：xs、ys 是直的與橫的框（都含兩端）；low 的框只有正面。 */
export function sash(parts: AlleyParts, z: number, xs: readonly number[], ys: readonly number[], color: number, width: number, depth: number, low: boolean): void {
  const [left, right, foot, head] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const [half, front] = [width / 2, z + depth / 2];
  parts.glass.push(panel(left, right, foot, head, z, 0xffffff));
  parts.trim.push(
    ...xs.map((x) => only(block(x - half, x + half, foot, head, z - depth / 2, front, color), 'front', ...(low ? [] : (['left', 'right'] as const)))),
    ...ys.map((y) => only(block(left, right, y - half, y + half, z - depth / 2, front - 0.02, color), 'front', ...(low ? [] : (['up', 'down'] as const)))),
  );
}

/** 把正面朝 +Z、從 x = 0 往右做好的東西，擺到平面圖上 from → to 那一段。 */
export function along(parts: AlleyParts, [ax, az]: readonly [number, number], [bx, bz]: readonly [number, number], build: (side: AlleyParts, length: number) => void): void {
  place(parts, Math.atan2(az - bz, bx - ax), ax, az, (side) => {
    build(side, Math.hypot(bx - ax, bz - az));
  });
}

/** 木造店面的尺寸與顏色：窗台、大玻璃的上緣、氣窗的上緣；line 是玻璃上面那一道細線。 */
interface Shopfront {
  readonly sill: number;
  readonly glass: number;
  readonly head: number;
  readonly color: number;
  readonly line: number;
}

/** 平面圖上 from → to 的一段櫥窗：石腳、嵌板的窗下牆、窗台、panes 塊大玻璃、上面一排小格的氣窗。 */
export function shopWindow(parts: AlleyParts, from: readonly [number, number], to: readonly [number, number], panes: number, { sill, glass, head, color, line }: Shopfront, low: boolean): void {
  along(parts, from, to, (part, length) => {
    part.stone.push(rail(0, length, 0, 0.34, -0.4, 0.06, 0x6c665c));
    part.trim.push(
      rail(0, length, 0.34, sill - 0.2, -0.4, -0.1, shade(color, 0.7)),
      ...[[0.34, 0.6], [sill - 0.45, sill - 0.2]].map(([a = 0, b = 0]) => rail(0, length, a, b, -0.1, 0, color)),
      rail(0, length, sill - 0.2, sill, -0.6, 0.14, shade(color, 1.25)),
      rail(0, length, glass, glass + 0.32, -0.55, 0.02, color),
      rail(0, length, glass + 0.11, glass + 0.19, 0.02, 0.07, line),
      rail(0, length, head - 0.2, head + 0.2, -0.55, 0.02, color),
    );
    const cells = spread(0, length, panes);
    for (const [index, x] of cells.entries()) {
      part.trim.push(only(block(Math.max(0, x - 0.16), Math.min(length, x + 0.16), 0.6, sill - 0.45, -0.1, 0, color), 'front', 'left', 'right'));
      const next = cells[index + 1];
      if (next !== undefined) {
        part.trim.push(slab(x + 0.38, next - 0.38, 0.8, sill - 0.63, -0.1, -0.03, shade(color, 1.15)));
      }
    }
    sash(part, -0.28, spread(0.07, length - 0.07, panes), [sill + 0.06, glass - 0.02], color, 0.15, 0.26, low);
    sash(part, -0.28, spread(0.07, length - 0.07, panes * (low ? 2 : 4)), [glass + 0.34, head - 0.22], color, 0.09, 0.2, low);
  });
}

/** 一扇木門：四邊的框、下半一塊凸起的嵌板、上半是玻璃，黃銅的踢腳板與把手（在 handleX）。 */
export function panelDoor(parts: AlleyParts, [x0, x1]: readonly [number, number], high: number, z: number, color: number, handleX: number): void {
  const brass = 0xcfae68;
  parts.trim.push(
    ...[x0, x1 - 0.42].map((x) => post(x, x + 0.42, 0.05, high, z - 0.1, z + 0.06, color)),
    rail(x0, x1, high - 0.42, high, z - 0.1, z + 0.05, color),
    rail(x0, x1, 0.05, 2.3, z - 0.1, z + 0.05, color),
    slab(x0 + 0.62, x1 - 0.62, 0.9, 1.9, z + 0.05, z + 0.1, shade(color, 1.18)),
  );
  parts.glass.push(panel(x0, x1, 2.3, high - 0.42, z, 0xffffff));
  parts.steel.push(slab(x0 + 0.1, x1 - 0.1, 0.1, 0.6, z + 0.05, z + 0.08, brass), slab(handleX - 0.1, handleX + 0.1, 3, 4.3, z + 0.06, z + 0.09, shade(brass, 0.85)), slab(handleX - 0.04, handleX + 0.04, 3.1, 4.2, z + 0.16, z + 0.24, brass));
}

/**
 * 招牌上的彎頸燈：牆上的座、往外彎的管子、圓罩，朝下的燈面中間最亮。一整排店有二十盞，面數要省。
 * @param out 燈離牆（wallZ）多遠
 */
export function signLamp(parts: AlleyParts, x: number, y: number, wallZ: number, out: number, shell: number, light: Rgb, { lampsLit, detail }: BuildingOptions): void {
  const low = detail === 'low';
  const [radius, sides, z] = [0.43, low ? 6 : 10, wallZ + out];
  if (low) {
    // 管子只是兩段朝街的帶子。
    const at = (up: number, away: number, dx: number): Vector3 => new Vector3(x + dx, y + up, wallZ + away);
    const bend = [at(0.95, out * 0.6, 0.06), at(0.95, out * 0.6, -0.06)];
    parts.trim.push(turned([[radius, 0], [radius * 0.22, 0.28]], x, y, z, shell, sides), polygons([[at(0.45, 0, -0.06), at(0.45, 0, 0.06), ...bend], [at(0.3, out, -0.06), at(0.3, out, 0.06), ...bend]], shell));
  } else {
    const arm: Point[] = [[x, y + 0.5, wallZ], [x, y + 0.55, wallZ + out * 0.3], [x, y + 0.9, wallZ + out * 0.6], [x, y + 0.92, wallZ + out * 0.86], [x, y + 0.72, z - 0.04], [x, y + 0.26, z]];
    parts.trim.push(
      turned([[radius, 0], [radius * 0.82, 0.13], [radius * 0.24, 0.27]], x, y, z, shell, sides),
      pipe(arm, 0.055, shell, 4, 'open'),
      slab(x - 0.16, x + 0.16, y + 0.3, y + 0.7, wallZ, wallZ + 0.08, shell),
    );
  }
  const face = glowing(new CircleGeometry(radius * 0.96, sides).rotateX(Math.PI / 2).translate(x, y + 0.03, z), dim(light, lampsLit ? 0.7 : 0.2));
  face.getAttribute('color').setXYZ(0, ...dim(light, lampsLit ? (low ? 1.6 : 3) : 0.22));
  parts.inside.push(face);
}

/**
 * low：盒子的小側面在畫面上不到一兩個像素，不畫。只動四四方方的盒子；
 * 朝街的正面、最大的一面、碰到地的盒子的四周一定留著（少了會看穿到後面，東西像浮著）。
 */
export function thinned(piece: BufferGeometry): BufferGeometry {
  const [index, positions] = [piece.getIndex()?.array ?? [], piece.getAttribute('position')];
  const faces = Array.from({ length: Math.floor(index.length / 6) }, (_, face) => {
    const [a, b, c] = [0, 1, 2].map((corner) => new Vector3().fromBufferAttribute(positions, index[face * 6 + corner] ?? 0)) as [Vector3, Vector3, Vector3];
    const normal = b.clone().sub(a).cross(c.clone().sub(a));
    return { corners: Array.from(index.slice(face * 6, face * 6 + 6)), area: normal.length(), normal: normal.normalize() };
  });
  const square = new Set(index).size === faces.length * 4 && faces.every(({ normal }) => Math.max(Math.abs(normal.x), Math.abs(normal.y), Math.abs(normal.z)) > 0.999);
  if (!square || faces.every(({ normal }) => Math.abs(normal.dot(faces[0]?.normal ?? normal)) > 0.9)) {
    return piece;
  }
  const largest = Math.max(...faces.map(({ area }) => area));
  const grounded = Math.min(...Array.from(index, (corner) => positions.getY(corner))) < 0.1;
  const kept = faces.filter(({ area, normal }) => area >= Math.min(largest, SMALL_FACE) || normal.z > 0.9 || (grounded && Math.abs(normal.y) < 0.1));
  return piece.setIndex(kept.flatMap(({ corners }) => corners));
}

/** 牆上的方燈籠：背板、斜的頂蓋、發亮的玻璃與四角的細框；玻璃底在 y。 */
export function wallLantern(parts: AlleyParts, x: number, y: number, z: number, { lampsLit, detail }: BuildingOptions): void {
  const iron = 0x25211d;
  const low = detail === 'low';
  parts.metal.push(
    slab(x - 0.15, x + 0.15, y - 0.2, y + 1.35, z, z + 0.07, iron),
    slab(x - 0.23, x + 0.23, y - 0.08, y, z + 0.13, z + 0.61, iron),
    prism([[x - 0.3, z + 0.06], [x + 0.3, z + 0.06], [x + 0.3, z + 0.68], [x - 0.3, z + 0.68]], y + 0.95, y + 1.05, iron),
    prism([[x - 0.17, z + 0.18], [x + 0.17, z + 0.18], [x + 0.17, z + 0.54], [x - 0.17, z + 0.54]], y + 1.05, y + 1.25, iron),
    ...(low ? [] : [-0.2, 0, 0.2].map((dx) => post(x + dx - 0.02, x + dx + 0.02, y, y + 0.95, z + 0.54, z + 0.58, iron))),
  );
  parts.inside.push(glowing(post(x - 0.19, x + 0.19, y, y + 0.95, z + 0.18, z + 0.54, 0xffffff), lampsLit ? (low ? [1.9, 1.25, 0.55] : [2.9, 1.85, 0.8]) : [0.72, 0.62, 0.42]));
}

/** 掛出來的招牌：朝 +Z、中心在原點做好的一面，貼到鐵盤（厚 2 × half）的左右兩側。 */
export const bothSides = ([x, y, z]: Point, half: number, face: () => readonly BufferGeometry[]): BufferGeometry[] =>
  [1, -1].flatMap((turn) => face().map((piece) => piece.rotateY((turn * Math.PI) / 2).translate(x + turn * half, y, z)));

// ── 霓虹 ─────────────────────────────────────────────────────────────────

const NEON = {
  pink: [7.4, 0.55, 2.5],
  blue: [0.3, 1.7, 7.4],
  red: [9, 0.75, 0.3],
  amber: [7.5, 2.6, 0.4],
  green: [0.35, 5.2, 1.7],
  white: [4.6, 4.8, 5.4],
  ice: [1.3, 2.5, 3.1],
} as const satisfies Record<string, Rgb>;
type Neon = keyof typeof NEON;

/** 沒亮的管子是灰白的玻璃；low 沒有泛光，太亮只會變成白的，調暗才看得出顏色。 */
export const neonLight = (color: Neon, { lampsLit, detail }: BuildingOptions): Rgb => (lampsLit ? dim(NEON[color], detail === 'low' ? 0.42 : 1) : [0.6, 0.58, 0.56]);

/** 一根朝 +Z 看的霓虹管：四個邊看起來就是圓的；low 是一條寬一點的扁帶子，遠處一樣是一道光。 */
export function neonTube(points: readonly Point[], radius: number, color: Neon, options: BuildingOptions, closed = false): BufferGeometry {
  if (options.detail !== 'low') {
    return glowing(pipe(points, radius, 0xffffff, 4, closed ? 'joined' : 'open'), neonLight(color, options));
  }
  const line = points.map((point) => new Vector3(...point));
  const edges = line.map((point, index) => {
    const along = directionAt(line, index, closed);
    const across = new Vector3(along.y, -along.x, 0).normalize().multiplyScalar(radius * 1.35);
    return [point.clone().sub(across), point.clone().add(across)] as const;
  });
  const strip = (closed ? edges : edges.slice(0, -1)).map(([left, right], index) => {
    const [nextLeft, nextRight] = edges[(index + 1) % edges.length] ?? [left, right];
    return [left, right, nextRight, nextLeft];
  });
  return glowing(polygons(strip, 0), neonLight(color, options));
}

/** 一行霓虹字，中心在 x、字底在 y。 */
export function neonWord(text: string, x: number, y: number, z: number, height: number, color: Neon, options: BuildingOptions, tracking = 0.2): BufferGeometry[] {
  const letters = lettering(text, { x, y, z, height, depth: 0, color: 0xffffff, tracking }, options.detail);
  // 窗上的小字，彎的筆畫隔一個點取一個：管子細，看不出來。
  const every = height < 1.2 ? 2 : 1;
  return strokesOf(letters, height * 0.08).map(({ points, closed }) =>
    neonTube(points.filter((_, index) => index % every === 0 || index === points.length - 1).map((point) => point.toArray()), height * 0.036, color, options, closed),
  );
}

// ── 店裡 ─────────────────────────────────────────────────────────────────

/** solid 由店裡的燈照亮，goods 是貼了貨品圖的（也由燈照亮），lights 自己發光。 */
export interface Room {
  readonly solid: BufferGeometry[];
  readonly goods: BufferGeometry[];
  readonly lights: BufferGeometry[];
  readonly low: boolean;
  readonly power: number;
  readonly sides: number;
  readonly rng: Rng;
}

/** 高畫質的玻璃會吃掉一半的光（interiorKit.ts 的 createStorefrontGlass）；白天店裡暗一些。 */
export function emptyRoom({ lampsLit, detail }: BuildingOptions, seed: number): Room {
  const low = detail === 'low';
  return { solid: [], goods: [], lights: [], low, power: lampsLit ? (low ? 0.72 : 1.25) : 0.42, sides: low ? 5 : 9, rng: createRng(seed) };
}

/** 朝上（up）或朝下的一片。 */
export const level = (x0: number, x1: number, z0: number, z1: number, y: number, color: number, columns: number, rows: number, up = true): BufferGeometry =>
  tinted(new PlaneGeometry(x1 - x0, z1 - z0, columns, rows).rotateX(up ? -Math.PI / 2 : Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2), color);
/** 側牆上的一片：turn 1 朝 +X、−1 朝 −X。 */
export const side = (x: number, z0: number, z1: number, y0: number, y1: number, color: number, columns: number, rows: number, turn: 1 | -1): BufferGeometry =>
  tinted(new PlaneGeometry(z1 - z0, y1 - y0, columns, rows).rotateY((turn * Math.PI) / 2).translate(x, (y0 + y1) / 2, (z0 + z1) / 2), color);
/** 朝 +Z 的一片，切成幾格，燈光的漸層才畫得出來。 */
export const sheet = (x0: number, x1: number, y0: number, y1: number, z: number, color: number, columns = 1, rows = 1): BufferGeometry =>
  tinted(new PlaneGeometry(x1 - x0, y1 - y0, columns, rows).translate((x0 + x1) / 2, (y0 + y1) / 2, z), color);

/** 地板、天花板、後牆與兩側牆；切得夠細，離燈遠的角落才會暗下來。 */
export function chamber({ solid, low }: Room, [x0, x1, y0, y1]: Opening, [back, front]: readonly [number, number], floor: number, walls: number, ceiling: number): void {
  const cells = (length: number, step: number): number => Math.max(1, Math.round(length / (low ? step * 2 : step)));
  const [columns, rows, ranks] = [cells(x1 - x0, 2.9), cells(y1 - y0, 3.2), cells(front - back, 3.2)];
  solid.push(
    level(x0, x1, back, front, y0, floor, columns, ranks),
    level(x0, x1, back, front, y1, ceiling, columns, ranks, false),
    sheet(x0, x1, y0, y1, back, walls, columns, rows),
    side(x0, back, front, y0, y1, walls, ranks, rows, 1),
    side(x1, back, front, y0, y1, walls, ranks, rows, -1),
  );
}

/** 房間照亮之後放進建築。 */
export function furnish(parts: AlleyParts, { solid, goods, lights, power }: Room, lamps: readonly Lamp[]): void {
  parts.inside.push(...lit([...solid.map(plain), ...goods], power, lamps), ...lights);
}

/** 店裡的吊燈：線、燈罩、罩口裡的燈。 */
export function pendant({ solid, lights, power, low }: Room, x: number, y: number, z: number, radius: number, ceiling: number, shell: number, light: Rgb): void {
  const sides = low ? 5 : 8;
  solid.push(
    sheet(x - 0.02, x + 0.02, y + radius * 0.8, ceiling, z, 0x14110f),
    tinted(cone(radius * 0.14, radius, radius * 0.8, sides).translate(x, y, z), shell),
  );
  lights.push(glowing(new CircleGeometry(radius * 0.92, sides).rotateX(Math.PI / 2).translate(x, y + 0.02, z), dim(light, power)));
  if (!low) {
    lights.push(glowing(cone(radius * 0.34, radius * 0.42, radius * 0.3, sides).translate(x, y - radius * 0.24, z), dim(light, power)));
  }
}

/** 直立的圓管或圓錐，底在 y = 0，只有側面。 */
function cone(top: number, bottom: number, height: number, sides: number): BufferGeometry {
  const at = (index: number, radius: number, y: number): Vector3 => new Vector3(Math.sin((index / sides) * Math.PI * 2) * radius, y, Math.cos((index / sides) * Math.PI * 2) * radius);
  return polygons(
    Array.from({ length: sides }, (_, index) => [at(index, bottom, 0), at(index + 1, bottom, 0), at(index + 1, top, height), at(index, top, height)]),
    0xffffff,
  );
}

// ── 樓上 ─────────────────────────────────────────────────────────────────

export interface UpperWindow {
  readonly x: number;
  readonly life: WindowLife;
}

/** 樓上的一排窗：牆面在 z、窗洞往裡退 deep；窗台與楣石是 stone。回傳開口，牆自己留洞。 */
export function upperWindows(
  parts: AlleyParts,
  windows: readonly UpperWindow[],
  { half, y0, y1, z, deep, frame, stone, bright = 1 }: { readonly half: number; readonly y0: number; readonly y1: number; readonly z: number; readonly deep: number; readonly frame: number; readonly stone: number; readonly bright?: number },
  { lampsLit, detail }: BuildingOptions,
  rng: Rng,
): Opening[] {
  place(parts, 0, 0, z, (row) => {
    for (const { x, life } of windows) {
      sashWindow(row, { x0: x - half, x1: x + half, y0, y1, life, frame, deep, bright }, lampsLit, detail, rng);
      sillAndHead(row, x - half, x + half, y0, y1, stone, detail);
    }
  });
  return windows.map(({ x }) => [x - half, x + half, y0, y1]);
}
