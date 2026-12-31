// 基地的鋪面與漆：有接縫、高度可以變化的水泥，以及貼在地上的漆條。單位是英尺，北是 −Z。
import { BufferGeometry, Color, Float32BufferAttribute, ShapeUtils, Vector2, Vector3 } from 'three';
import { degToRad } from '../core/units';
import type { GroundMark, LineFt, RectFt } from '../sites/sitePlan';
import { sweepProfile } from './curbs';
import { CURB_HEIGHT_FT, traceCurb, type CurbPoint } from '../sites/curbPath';
import { polygons } from './partShapes';

export const CONCRETE = 0xbdb6a7;
export const CONCRETE_GUTTER = 0xb0a99a;
export const FLOW_LINE = 0x8d8679;
export const JOINT = 0x6d675c;

/** 貼在柏油上的水泥（溝緣、V 溝）比柏油高一點點；漆再高一點。 */
export const SLAB_LIFT_FT = 0.008;
const PAINT_LIFT_FT = 0.02;

export interface PaveOptions {
  readonly heightAt?: (x: number, z: number) => number;
  /** 縫的間距；釘在世界座標的整數倍上，相鄰兩塊鋪面的縫才對得起來。不給 = 這個方向沒有縫。 */
  readonly jointX?: number | undefined;
  readonly jointZ?: number | undefined;
  /** 高度轉折的地方。 */
  readonly breaksX?: readonly number[];
  readonly breaksZ?: readonly number[];
  readonly color?: number | undefined;
  /** 四周垂直的側面，往下到地面：旁邊的花圃比鋪面低，看得到水泥的厚度。 */
  readonly skirt?: boolean;
  /** 空著不鋪的地方（樹穴）。 */
  readonly holes?: readonly RectFt[];
}

const JOINT_HALF_FT = 0.035;

/** 一個方向的切點：從這裡到下一個切點是不是縫、是第幾塊。 */
interface Cut {
  readonly at: number;
  readonly seam: boolean;
  readonly slab: number;
}

function cuts(from: number, to: number, joint: number | undefined, breaks: readonly number[]): Cut[] {
  const edges = [{ at: from, seam: false }];
  if (joint !== undefined) {
    for (let at = Math.ceil((from + 0.2) / joint) * joint; at < to - 0.2; at += joint) {
      edges.push({ at: at - JOINT_HALF_FT, seam: true }, { at: at + JOINT_HALF_FT, seam: false });
    }
  }
  const inSeam = (at: number): boolean => edges.some((edge, index) => edge.seam && at >= edge.at && at <= (edges[index + 1]?.at ?? at));
  const extra = [...new Set(breaks)].filter((at) => at > from && at < to && !inSeam(at)).map((at) => ({ at, seam: false }));
  const slabOf = (at: number): number => Math.floor((at + JOINT_HALF_FT * 1.5) / (joint ?? 1e9));
  return [...edges, ...extra, { at: to, seam: false }].sort((a, b) => a.at - b.at).map((cut) => ({ ...cut, slab: slabOf(cut.at) }));
}

/** 一格鋪面的顏色：縫是暗的細條，每一塊水泥的深淺差一點。 */
function cellColor(column: Cut, row: Cut, color: number): Color {
  const tone = 1 + 0.1 * (Math.abs(Math.sin(column.slab * 12.9898 + row.slab * 78.233) * 43758.5453) % 1 - 0.5);
  return column.seam || row.seam ? new Color(JOINT) : new Color(color).multiplyScalar(tone);
}

type HeightAt = NonNullable<PaveOptions['heightAt']>;

/** 一格鋪面的法線：四個角的高度決定往哪邊斜。 */
function cellNormal(heightAt: HeightAt, left: number, top: number, right: number, bottom: number): readonly [number, number, number] {
  const y = [heightAt(left, top), heightAt(right, top), heightAt(left, bottom), heightAt(right, bottom)] as const;
  const slopeX = (y[1] - y[0] + y[3] - y[2]) / 2 / (right - left);
  const slopeZ = (y[2] - y[0] + y[3] - y[1]) / 2 / (bottom - top);
  const unit = Math.hypot(slopeX, 1, slopeZ);
  return [-slopeX / unit, 1 / unit, -slopeZ / unit];
}

/** 每一個面自己的頂點：顏色與法線不跟隔壁的混在一起。 */
function facets() {
  const [positions, normals, colors, indices]: [number[], number[], number[], number[]] = [[], [], [], []];
  return {
    add(corners: readonly (readonly [number, number, number])[], normal: readonly [number, number, number], paint: Color, triangles: readonly number[]): void {
      const first = positions.length / 3;
      for (const corner of corners) {
        positions.push(...corner);
        normals.push(...normal);
        colors.push(paint.r, paint.g, paint.b);
      }
      indices.push(...triangles.map((index) => first + index));
    },
    geometry(): BufferGeometry {
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
      geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
      geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
      geometry.setIndex(indices);
      return geometry;
    },
  };
}

/** 四個角（從外面看是左上、右上、左下、右下）的兩個三角形。 */
const QUAD = [0, 2, 1, 1, 2, 3] as const;

/** 一片矩形的鋪面。 */
export function pave([x0, z0, x1, z1]: RectFt, options: PaveOptions = {}): BufferGeometry {
  const { heightAt = () => CURB_HEIGHT_FT, jointX, jointZ, breaksX = [], breaksZ = [], color = CONCRETE, skirt = false, holes = [] } = options;
  const xs = cuts(x0, x1, jointX, [...breaksX, ...holes.flatMap(([west, , east]) => [west, east])]);
  const zs = cuts(z0, z1, jointZ, [...breaksZ, ...holes.flatMap(([, north, , south]) => [north, south])]);
  const mesh = facets();
  xs.slice(0, -1).forEach((left, column) => {
    zs.slice(0, -1).forEach((top, row) => {
      const right = xs[column + 1]?.at ?? left.at;
      const bottom = zs[row + 1]?.at ?? top.at;
      const [x, z] = [(left.at + right) / 2, (top.at + bottom) / 2];
      if (holes.some(([west, north, east, south]) => x > west && x < east && z > north && z < south)) {
        return;
      }
      mesh.add(
        ([[left.at, top.at], [right, top.at], [left.at, bottom], [right, bottom]] as const).map(([cornerX, cornerZ]) => [cornerX, heightAt(cornerX, cornerZ), cornerZ]),
        cellNormal(heightAt, left.at, top.at, right, bottom),
        cellColor(left, top, color),
        QUAD,
      );
    });
  });
  if (skirt) {
    const paint = new Color(color);
    const side = (ax: number, az: number, bx: number, bz: number, normalX: number, normalZ: number): void =>
      mesh.add([[ax, heightAt(ax, az), az], [bx, heightAt(bx, bz), bz], [ax, 0, az], [bx, 0, bz]], [normalX, 0, normalZ], paint, QUAD);
    xs.slice(0, -1).forEach(({ at }, index) => {
      const next = xs[index + 1]?.at ?? at;
      side(next, z0, at, z0, 0, -1);
      side(at, z1, next, z1, 0, 1);
    });
    zs.slice(0, -1).forEach(({ at }, index) => {
      const next = zs[index + 1]?.at ?? at;
      side(x0, at, x0, next, -1, 0);
      side(x1, next, x1, at, 1, 0);
    });
  }
  return mesh.geometry();
}

/** 多邊形（y 是地面的 z）切掉直線另一邊的部分；留下 side 那一側。 */
export function clip(points: readonly Vector2[], axis: 'x' | 'y', at: number, side: 1 | -1): Vector2[] {
  return points.flatMap((point, index) => {
    const next = points[(index + 1) % points.length] ?? point;
    const [here, there] = [side * (point[axis] - at), side * (next[axis] - at)];
    const crossing = here > 0 === there > 0 ? [] : [point.clone().lerp(next, here / (here - there)).setComponent(axis === 'x' ? 0 : 1, at)];
    return here > 0 ? [point, ...crossing] : crossing;
  });
}

/** 任意形狀的鋪面（街角、外推的路口）：格子與縫同 pave，每一格只留外框裡面的部分。 */
export function paveOutline(outline: readonly Vector2[], options: Omit<PaveOptions, 'skirt' | 'holes'> = {}): BufferGeometry {
  const { heightAt = () => CURB_HEIGHT_FT, jointX, jointZ, breaksX = [], breaksZ = [], color = CONCRETE } = options;
  const [xs, zs] = [outline.map(({ x }) => x), outline.map(({ y }) => y)];
  const columns = cuts(Math.min(...xs), Math.max(...xs), jointX, breaksX);
  const rows = cuts(Math.min(...zs), Math.max(...zs), jointZ, breaksZ);
  const mesh = facets();
  columns.slice(0, -1).forEach((left, column) => {
    const right = columns[column + 1]?.at ?? left.at;
    const strip = clip(clip(outline, 'x', left.at, 1), 'x', right, -1);
    const depths = strip.map(({ y }) => y);
    const [first, last] = [Math.min(...depths), Math.max(...depths)];
    rows.slice(0, -1).forEach((top, row) => {
      const bottom = rows[row + 1]?.at ?? top.at;
      if (bottom <= first || top.at >= last) {
        return;
      }
      const cell = clip(clip(strip, 'y', top.at, 1), 'y', bottom, -1);
      const points = cell.filter((point, index) => point.distanceTo(cell[(index + cell.length - 1) % cell.length] ?? point) > 1e-4);
      const triangles = points.length > 2 ? ShapeUtils.triangulateShape(points, []).flatMap(([a = 0, b = 0, c = 0]) => [a, c, b]) : [];
      // 切凹的外框時，會沿著格子的邊伸出去又折回來：沒有面積的那幾點不用。
      const used = [...new Set(triangles)];
      mesh.add(
        used.flatMap((index) => points[index] ?? []).map(({ x, y: z }) => [x, heightAt(x, z), z]),
        cellNormal(heightAt, left.at, top.at, right, bottom),
        cellColor(left, top, color),
        triangles.map((index) => used.indexOf(index)),
      );
    });
  });
  return mesh.geometry();
}

/** 一條平貼地面的漆，寬 width：沿著路線走，轉角照給的半徑畫成圓弧。 */
export function paintLine(points: readonly CurbPoint[], width: number, color: number): BufferGeometry {
  const edge = { rise: 0, y: PAINT_LIFT_FT, color };
  return sweepProfile(traceCurb(points), [[{ inFt: -width / 2, ...edge }, { inFt: width / 2, ...edge }]]).deleteAttribute('uv');
}

/** 一條直的漆：從一點到另一點，寬 width。 */
export const paintStripe = ([x0, z0, x1, z1]: LineFt, width: number, color: number): BufferGeometry =>
  paintLine([{ x: x0, z: z0 }, { x: x1, z: z1 }], width, color);

/** 地上的直行箭頭，7 ft 長，指著車頭的方向。 */
export function paintArrow({ x, z, headingDeg }: GroundMark, color: number): BufferGeometry {
  const [sin, cos] = [Math.sin(degToRad(headingDeg)), Math.cos(degToRad(headingDeg))];
  const at = (across: number, ahead: number): Vector3 => new Vector3(x + across * cos + ahead * sin, PAINT_LIFT_FT, z + across * sin - ahead * cos);
  const stem = [at(-0.36, -3.5), at(0.36, -3.5), at(0.36, 0.7), at(-0.36, 0.7)];
  const head = [at(-1.3, 0.7), at(1.3, 0.7), at(0, 3.5)];
  return polygons([stem, head], color, new Vector3(x, -1, z));
}

export const PAINT_COLORS = { white: 0xe6e3d8, blue: 0x2f62a8, yellow: 0xd9a531 } as const;
