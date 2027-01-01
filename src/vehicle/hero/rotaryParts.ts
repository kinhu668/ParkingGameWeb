// 這台車多用到的做法：兩個方向都平順的一張面、往裡捲的口子。
import type { Bucket, Point } from './bucket';
import { upward } from './gtcoupeParts';
import { HALF_GAP_M, type Loop, type Skin } from './panels';
import { cap, loft } from './parts';
import { fairKnots, type Chart, type Curve } from './surface';

/** 一張面的一個方向：節點在哪裡、比 calmM 短的起伏都抹掉、表格一格多長；even 是左右對稱（只寫右半邊，從 0 開始）。 */
interface Axis {
  readonly at: readonly number[];
  readonly calmM: number;
  readonly stepM: number;
  readonly even?: boolean;
}

/** 這個方向的表從哪裡開始、幾格，和一排節點值連成的曲線。兩端各多三格給內插用。 */
function axisTable({ at, calmM, stepM, even }: Axis) {
  const from = even ? 0 : at[0]!;
  const mirrored = (values: readonly number[], sign: 1 | -1): number[] =>
    even ? [...values.slice(1).map((v) => sign * v).reverse(), ...values] : [...values];
  const knots = mirrored(at, -1);
  return {
    first: from - 3 * stepM,
    count: Math.round((at.at(-1)! - from) / stepM) + 7,
    curve: (values: readonly number[]): Curve => fairKnots(knots, mirrored(values, 1), calmM),
  };
}

/** 均勻三次 B 樣條在 cell 這一格的四個權重。 */
function weigh(cell: number, out: Float64Array): void {
  const f = cell - Math.floor(cell);
  const g = 1 - f;
  out[0] = (g * g * g) / 6;
  out[1] = (4 - 6 * f * f + 3 * f * f * f) / 6;
  out[2] = (4 - 6 * g * g + 3 * g * g * g) / 6;
  out[3] = (f * f * f) / 6;
}

/**
 * 兩個方向都平順的一張面：rows[i][j] 是 (u.at[i], v.at[j]) 的節點值。先沿 u、再沿 v 用 fairKnots 連起來，
 * 排成均勻的表，讀的時候當作三次 B 樣條的控制點，曲率才連續；表外沿用最邊上的值。
 */
export function fairSheet(
  u: Axis,
  v: Axis,
  rows: readonly (readonly number[])[],
): (a: number, b: number) => number {
  const [along, across] = [axisTable(u), axisTable(v)];
  const columns = v.at.map((_, j) => along.curve(rows.map((row) => row[j]!)));
  const table = new Float64Array(along.count * across.count);
  for (let i = 0; i < along.count; i += 1) {
    const curve = across.curve(columns.map((column) => column(along.first + i * u.stepM)));
    for (let j = 0; j < across.count; j += 1) {
      table[i * across.count + j] = curve(across.first + j * v.stepM);
    }
  }
  const [wa, wb] = [new Float64Array(4), new Float64Array(4)];
  return (a, b) => {
    const ca = Math.min(Math.max(((u.even ? Math.abs(a) : a) - along.first) / u.stepM, 1), along.count - 2.001);
    const cb = Math.min(Math.max(((v.even ? Math.abs(b) : b) - across.first) / v.stepM, 1), across.count - 2.001);
    weigh(ca, wa);
    weigh(cb, wb);
    let sum = 0;
    for (let p = 0; p < 4; p += 1) {
      const k = (Math.floor(ca) - 1 + p) * across.count + Math.floor(cb) - 1;
      sum +=
        wa[p]! *
        (wb[0]! * table[k]! + wb[1]! * table[k + 1]! + wb[2]! * table[k + 2]! + wb[3]! * table[k + 3]!);
    }
    return sum;
  };
}

/** 同一圈線（在圖表上的位置不變）搬到另一張面上：燈的內殼照著燈口的外形。 */
export function onto(skin: Skin, chart: Chart, loop: Loop): Loop {
  return loop.map((edge) => ({
    ...edge,
    at: skin.spot(chart, ...chart.flat(edge.at.x, edge.at.y, edge.at.z)),
  }));
}

/** 鈑金折邊的尾端（沉 fromM 深、退半條縫）：跨過中線的口子只有右半邊，其他的是頭尾相接的一圈。 */
function rimOf(opening: Loop, fromM: number): Point[] {
  const ring = opening.map((edge) => {
    const { at, inX, inY, inZ } = edge;
    return {
      ...edge,
      at: {
        ...at,
        x: at.x < 1e-6 ? 0 : at.x - inX * HALF_GAP_M - at.nx * fromM,
        y: at.y - inY * HALF_GAP_M - at.ny * fromM,
        z: at.z - inZ * HALF_GAP_M - at.nz * fromM,
      },
    };
  });
  const rim = ring.some(({ at }) => at.x < 1e-6) ? upward(ring) : [...ring, ring[0]!].map(({ at }) => at);
  return rim.map(({ x, y, z }): Point => [x, y, z]);
}

/** 一圈點的範圍 [左, 右, 下, 上]。 */
function spanOf(rim: readonly Point[]): readonly [number, number, number, number] {
  const [xs, ys] = [rim.map(([x]) => x), rim.map(([, y]) => y)];
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
}

/**
 * 口子的四壁：從鈑金折邊的尾端順著捲進去，收到 holeAt 那一圈；再往後是黑的，直直走到 floorZM。
 * 先往裡收、再往後走，口子的邊看起來才是圓的。
 */
export function throat(
  wall: Bucket,
  dark: Bucket,
  opening: Loop,
  fromM: number,
  holeAt: (at: Point) => Point,
  floorZM: number,
): void {
  const edge = rimOf(opening, fromM);
  const hole = edge.map(holeAt);
  const between = (t: number): Point[] =>
    edge.map(([x, y, z], i) => {
      const [hx, hy, hz] = hole[i]!;
      const aside = 1 - (1 - t) ** 2;
      return [x + (hx - x) * aside, y + (hy - y) * aside, z + (hz - z) * t];
    });
  const [left, right, low, high] = spanOf(hole);
  const inward = ([x, y]: Point): Point => [(left + right) / 2 - x, (low + high) / 2 - y, 0];
  loft(wall, [0, 0.2, 0.5, 1].map(between), inward);
  loft(dark, [hole, hole.map(([x, y]): Point => [x, y, floorZM])], inward);
  dark.flat([right, low, floorZM], [left, low, floorZM], [left, high, floorZM], [right, high, floorZM]);
}

/** 車尾的淺坑（車牌）：四壁從鈑金折邊的尾端直直往前，底是一片斜面：y = 0 的地方在 atZM，每高 1 公尺往後 slope。 */
export function niche(wall: Bucket, opening: Loop, fromM: number, atZM: number, slope: number): void {
  const edge = rimOf(opening, fromM);
  const back = edge.map(([x, y]): Point => [x, y, atZM + slope * y]);
  const [left, right, low, high] = spanOf(edge);
  loft(wall, [edge, back], ([x, y]) => [(left + right) / 2 - x, (low + high) / 2 - y, 0]);
  const long = Math.hypot(1, slope);
  const floor = { at: [0, 0, atZM], a: [1, 0, 0], b: [0, 1 / long, slope / long] } as const;
  cap(wall, floor, back.map(([x, y]) => ({ a: x, b: y * long, na: 0, nb: 0 })), true);
}
