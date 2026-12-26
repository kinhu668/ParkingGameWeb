// 街上的設備（streetFurniture.ts）共用的零件表與形狀：一圈一圈的點連成的皮、粗細會變的桿子、倒角的盒子、彎的扁鐵。
// 單位是英尺，正面朝 +Z。
import { Vector3, type BufferGeometry } from 'three';
import { createAlleyParts, type AlleyParts } from './alleyKit';
import type { Rgb } from './interiorKit';
import { block, lerp, only, type Point } from './partShapes';
import type { BuildingOptions } from './storefrontKit';
import { directionAt, meshOf } from './tubes';
import { polygons, prism } from './victorianHouse';

/**
 * 後巷那一套材質（wood 是木頭、rust 是鍍鋅鋼），加上 openings：路面上的洞口。
 * 洞口只寫深度、不上色：比洞裡的東西晚畫、比路面早畫，路面在那裡就蓋不上去，看得到底下的坑。
 */
export interface FurnitureParts extends AlleyParts {
  readonly openings: BufferGeometry[];
}

export const createFurnitureParts = (): FurnitureParts => ({ ...createAlleyParts(), openings: [] });

/** 一件設備的模型；seed 由擺的位置決定，同一種擺好幾件才不會一模一樣。 */
export type FurnitureModel = (parts: FurnitureParts, options: BuildingOptions, seed: number) => void;

/** 鍍鋅鋼的桿子。 */
export const GALVANISED = 0xa3a8a6;

/** 一盞燈白天與晚上的顏色。低、中畫質（low）沒有泛光，太亮的顏色會洗成白色，晚上另外用一個暗一點的。 */
export interface LampLight {
  readonly day: Rgb;
  readonly night: Rgb;
  readonly nightLow: Rgb;
}

export const lampLight = ({ day, night, nightLow }: LampLight, { detail, lampsLit }: BuildingOptions): Rgb => (!lampsLit ? day : detail === 'low' ? nightLow : night);

type Ring = readonly Vector3[];

const middleOf = (ring: Ring): Vector3 => ring.reduce((sum, point) => sum.add(point), new Vector3()).multiplyScalar(1 / Math.max(1, ring.length));

/** 一圈一圈的點（每圈的點數與繞的方向都相同）連成平滑的皮；capped 時頭尾封起來。 */
export function skin(rings: readonly Ring[], color: number, ends: 'capped' | 'open' = 'capped'): BufferGeometry {
  const sides = rings[0]?.length ?? 0;
  const last = rings.length - 1;
  const at = (row: number, side: number): Vector3 => rings[Math.min(Math.max(row, 0), last)]?.[(side + sides) % sides] ?? new Vector3();
  const middles = rings.map(middleOf);
  const positions: number[] = [];
  const directions: Vector3[] = [];
  let outside = 0;
  for (let row = 0; row <= last; row += 1) {
    const middle = middles[row] ?? new Vector3();
    for (let side = 0; side < sides; side += 1) {
      const point = at(row, side);
      const along = at(row + 1, side).clone().sub(at(row - 1, side));
      const normal = at(row, side + 1).clone().sub(at(row, side - 1)).cross(along).normalize();
      outside += normal.dot(point.clone().sub(middle));
      positions.push(...point.toArray());
      directions.push(normal);
    }
  }
  // 整張皮的裡外只判斷一次：每一圈繞的方向都一樣。
  const sign = outside < 0 ? -1 : 1;
  const indices: number[] = [];
  const triangle = (a: number, b: number, c: number): void => {
    indices.push(a, sign > 0 ? b : c, sign > 0 ? c : b);
  };
  for (let row = 0; row < last; row += 1) {
    for (let side = 0; side < sides; side += 1) {
      const [a, b] = [row * sides + side, row * sides + ((side + 1) % sides)];
      triangle(a, b, b + sides);
      triangle(a, b + sides, a + sides);
    }
  }
  const normals = directions.flatMap((normal) => normal.multiplyScalar(sign).toArray());
  for (const row of ends === 'capped' ? [0, last] : []) {
    // 端面的法線由那一圈繞的方向決定：頭朝外、尾也朝外，就算端面比旁邊那一圈凹進去也一樣。
    const middle = middles[row] ?? new Vector3();
    const out = new Vector3();
    for (let side = 0; side < sides; side += 1) {
      out.add(at(row, side).clone().sub(middle).cross(at(row, side + 1).clone().sub(middle)));
    }
    out.normalize().multiplyScalar(row === 0 ? -sign : sign);
    const first = positions.length / 3;
    for (let side = 0; side < sides; side += 1) {
      positions.push(...at(row, side).toArray());
      normals.push(...out.toArray());
    }
    for (let side = 1; side + 1 < sides; side += 1) {
      triangle(first, first + side + (row === 0 ? 1 : 0), first + side + (row === 0 ? 0 : 1));
    }
  }
  return meshOf(positions, normals, indices, color);
}

/** 水平的一圈：半寬 halfX、半深 halfZ；power 2 是橢圓，越大越方。 */
export function oval(x: number, y: number, z: number, halfX: number, halfZ: number, power: number, sides: number): Vector3[] {
  const bulge = (value: number): number => Math.sign(value) * Math.abs(value) ** (2 / power);
  return Array.from({ length: sides }, (_, side) => {
    const angle = ((side + 0.5) / sides) * Math.PI * 2;
    return new Vector3(x + halfX * bulge(Math.cos(angle)), y, z + halfZ * bulge(Math.sin(angle)));
  });
}

/** 順著一串點、每個點上一圈的截面；截面的方向一段一段往前帶，轉彎時不會扭。 */
export function ringsAlong(points: readonly Point[], radiusAt: (index: number, side: number) => number, sides: number): Vector3[][] {
  const path = points.map((point) => new Vector3(...point));
  let across = Math.abs(directionAt(path, 0, false).z) > 0.9 ? new Vector3(0, 1, 0) : new Vector3(0, 0, 1);
  return path.map((center, index) => {
    const along = directionAt(path, index, false);
    across = across.clone().addScaledVector(along, -across.dot(along)).normalize();
    const up = along.clone().cross(across);
    return Array.from({ length: sides }, (_, side) => {
      const angle = (side / sides) * Math.PI * 2;
      const radius = radiusAt(index, side);
      return center.clone().addScaledVector(across, Math.cos(angle) * radius).addScaledVector(up, Math.sin(angle) * radius);
    });
  });
}

/** 粗細會變的彎桿子：從 from 粗到 to，沿著點的順序平均變化。 */
export function tapered(points: readonly Point[], from: number, to: number, color: number, sides: number, ends: 'capped' | 'open' = 'capped'): BufferGeometry {
  return skin(ringsAlong(points, (index) => lerp(from, to, index / Math.max(1, points.length - 1)), sides), color, ends);
}

/** 倒角的盒子：每一條邊都削掉 cut，邊上才有一道亮線（44 個三角形）。 */
export function eased(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, cut: number, color: number): BufferGeometry {
  const middle = new Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const half = new Vector3((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2);
  /** 一個角落（三個 ±1）上、貼著第 axis 面的那個點：另外兩個方向各縮進 cut。 */
  const corner = (signs: Vector3, axis: number): Vector3 =>
    new Vector3(...([0, 1, 2] as const).map((index) => signs.getComponent(index) * (half.getComponent(index) - (index === axis ? 0 : cut)))).add(middle);
  const faces: Vector3[][] = [];
  const signs = [-1, 1] as const;
  for (const axis of [0, 1, 2]) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    const pick = (a: number, b: number, c: number): Vector3 => new Vector3().setComponent(axis, a).setComponent(u, b).setComponent(v, c);
    for (const side of signs) {
      faces.push([pick(side, -1, -1), pick(side, 1, -1), pick(side, 1, 1), pick(side, -1, 1)].map((at) => corner(at, axis)));
      // 沿著 axis 方向的四條邊，各一片斜面。
      for (const other of signs) {
        const [from, to] = [pick(-1, side, other), pick(1, side, other)];
        faces.push([corner(from, u), corner(to, u), corner(to, v), corner(from, v)]);
      }
    }
  }
  for (const x of signs) {
    for (const y of signs) {
      for (const z of signs) {
        faces.push([0, 1, 2].map((axis) => corner(new Vector3(x, y, z), axis)));
      }
    }
  }
  return polygons(faces, color, middle);
}

/** 盒子：high 有倒角，low 是一般的盒子。 */
export const solid =
  (detail: BuildingOptions['detail']) =>
  (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, cut: number, color: number): BufferGeometry =>
    detail === 'low' ? block(x0, x1, y0, y1, z0, z1, color) : eased(x0, x1, y0, y1, z0, z1, cut, color);

/** 側面的輪廓（凸多邊形 [z, y]）沿著 x 拉成一塊，每一面都是平的。 */
export const profile = (outline: readonly (readonly [z: number, y: number])[], x0: number, x1: number, color: number): BufferGeometry =>
  prism(outline.map(([z, y]) => [z, -y] as const), -x1, -x0, color).rotateX(Math.PI / 2).rotateY(-Math.PI / 2);

/** 彎的扁鐵：y–z 平面裡的一條折線（[z, y]），厚 thick、沿 x 從 x0 到 x1；彎的地方是平滑的。 */
export function strap(path: readonly (readonly [z: number, y: number])[], thick: number, x0: number, x1: number, color: number): BufferGeometry {
  const points = path.map(([z, y]) => new Vector3(0, y, z));
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  /** 沿著路徑的一條帶子：每個點兩個頂點。 */
  const ribbon = (edge: (point: Vector3, out: Vector3) => readonly [Vector3, Vector3], facing: (out: Vector3) => Vector3): void => {
    const first = positions.length / 3;
    points.forEach((point, index) => {
      const along = directionAt(points, index, false);
      const out = new Vector3(0, along.z, -along.y);
      for (const vertex of edge(point, out)) {
        positions.push(...vertex.toArray());
        normals.push(...facing(out).toArray());
      }
      if (index > 0) {
        const at = first + (index - 1) * 2;
        indices.push(at, at + 3, at + 1, at, at + 2, at + 3);
      }
    });
  };
  const at = (point: Vector3, out: Vector3, x: number, side: number): Vector3 => point.clone().addScaledVector(out, (side * thick) / 2).setX(x);
  ribbon((point, out) => [at(point, out, x0, 1), at(point, out, x1, 1)], (out) => out);
  ribbon((point, out) => [at(point, out, x1, -1), at(point, out, x0, -1)], (out) => out.clone().negate());
  ribbon((point, out) => [at(point, out, x1, 1), at(point, out, x1, -1)], () => new Vector3(1, 0, 0));
  ribbon((point, out) => [at(point, out, x0, -1), at(point, out, x0, 1)], () => new Vector3(-1, 0, 0));
  // 兩頭的切面。
  for (const [index, sign] of [[0, -1], [points.length - 1, 1]] as const) {
    const along = directionAt(points, index, false);
    const out = new Vector3(0, along.z, -along.y);
    const first = positions.length / 3;
    for (const [x, side] of [[x0, -sign], [x1, -sign], [x1, sign], [x0, sign]] as const) {
      positions.push(...at(points[index] ?? along, out, x, side).toArray());
      normals.push(...along.clone().multiplyScalar(sign).toArray());
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  return meshOf(positions, normals, indices, color);
}

/**
 * 一片布（或一塊起伏的地面）：columns × rows 格，at 說 0–1 的 (u, v) 在哪裡；u × v 的那一面是正面。
 * both：兩面都看得到。
 */
export function cloth(columns: number, rows: number, at: (u: number, v: number) => Vector3, color: number, both = true): BufferGeometry {
  const grid = Array.from({ length: rows + 1 }, (_, row) => Array.from({ length: columns + 1 }, (_unused, column) => at(column / columns, row / rows)));
  const point = (row: number, column: number): Vector3 => grid[Math.min(Math.max(row, 0), rows)]?.[Math.min(Math.max(column, 0), columns)] ?? new Vector3();
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (const sign of both ? [1, -1] : [1]) {
    const first = positions.length / 3;
    for (let row = 0; row <= rows; row += 1) {
      for (let column = 0; column <= columns; column += 1) {
        const across = point(row, column + 1).clone().sub(point(row, column - 1));
        const along = point(row + 1, column).clone().sub(point(row - 1, column));
        positions.push(...point(row, column).toArray());
        normals.push(...across.cross(along).normalize().multiplyScalar(sign).toArray());
        if (row > 0 && column > 0) {
          const [a, b, c, d] = [first + (row - 1) * (columns + 1) + column - 1, first + (row - 1) * (columns + 1) + column, first + row * (columns + 1) + column, first + row * (columns + 1) + column - 1];
          indices.push(...(sign > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]));
        }
      }
    }
  }
  return meshOf(positions, normals, indices, color);
}

/** 繞著 y 軸轉到 angle（弧度，0 朝 +Z）：桿子四周的東西先當作在正面做，再轉過去。 */
export const around = (angle: number, pieces: readonly BufferGeometry[]): BufferGeometry[] => pieces.map((piece) => piece.rotateY(angle));

/** 貼在桿子上的小牌子、小盒子：不畫背面。 */
export const plate = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number): BufferGeometry =>
  only(block(x0, x1, y0, y1, z0, z1, color), 'front', 'left', 'right', 'up', 'down');
