// 4-3 海灘的地形：沙多高、哪裡被踩得多、沙面的格子切在哪裡。沙、海、山壁與站在沙上的東西都問這裡，接縫才對得起來。
// 座標是關卡的英尺（x 往東、z 往南），高度從柏油算起。基地資料也讀這裡，所以不 import three。
import type { VehicleDetail } from '../render/quality';

/** 遊戲畫的木棧道：西端、東端、南緣。 */
export const BOARDWALK = { west: -126, east: 118, south: 31.6 } as const;
/** 兩條下沙灘的步道的中心（beachWalk.ts）：木棧道邊的沙在那裡堆得跟板面一樣高。 */
export const PATHS_X = [-8, 54] as const;
/** 停車場東邊花圃的外緣、對街人行道的外緣：再過去是我們的地面。 */
export const LOT_EAST = 76;
export const WALK_WEST = -119;
/** 平均的水邊，與海平面（柏油在 0，海要蓋得住它）。 */
export const SHORE_Z = 93.6;
export const SEA_LEVEL = 0.14;
/** 從這裡開始由海（sea.ts）畫：濕沙、水膜與浪。 */
export const WASH_FROM_Z = SHORE_Z - 26;

const lerp = (from: number, to: number, t: number): number => from + (to - from) * t;
export const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
/** 從 from 到 to 平順地由 0 變 1；from 可以比 to 大。 */
export function ramp(from: number, to: number, value: number): number {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}

/** 格點的亂數，0 到 1。 */
function lattice(x: number, z: number, seed: number): number {
  let bits = Math.imul(x, 0x27d4eb2f) ^ Math.imul(z, 0x165667b1) ^ Math.imul(seed, 0x9e3779b1);
  bits = Math.imul(bits ^ (bits >>> 15), 0x85ebca6b);
  bits = Math.imul(bits ^ (bits >>> 13), 0xc2b2ae35);
  return ((bits ^ (bits >>> 16)) >>> 0) / 0x100000000;
}

/** 平滑的雜訊，0 到 1；一格是 1。 */
export function noise(x: number, z: number, seed: number): number {
  const [column, row] = [Math.floor(x), Math.floor(z)];
  const [tx, tz] = [ramp(0, 1, x - column), ramp(0, 1, z - row)];
  const at = (dx: number, dz: number): number => lattice(column + dx, row + dz, seed);
  return lerp(lerp(at(0, 0), at(1, 0), tx), lerp(at(0, 1), at(1, 1), tx), tz);
}

/** 通過每一點的平順曲線（點照第一個數字由小到大）。 */
export function curve(points: readonly (readonly [at: number, value: number])[], at: number): number {
  const last = points.length - 1;
  const point = (index: number): readonly [number, number] => points[Math.min(last, Math.max(0, index))] ?? [0, 0];
  const next = points.findIndex(([from]) => from > at);
  if (next <= 0) {
    return point(next === 0 ? 0 : last)[1];
  }
  const slope = (index: number): number => {
    const [[x0, y0], [x1, y1]] = [point(index - 1), point(index + 1)];
    return x1 === x0 ? 0 : (y1 - y0) / (x1 - x0);
  };
  const [[x0, y0], [x1, y1]] = [point(next - 1), point(next)];
  const span = x1 - x0;
  const t = (at - x0) / span;
  const [t2, t3] = [t * t, t * t * t];
  return y0 * (2 * t3 - 3 * t2 + 1) + slope(next - 1) * span * (t3 - 2 * t2 + t) + y1 * (3 * t2 - 2 * t3) + slope(next) * span * (t3 - t2);
}

/**
 * 沙灘的斷面：木棧道邊的沙比木板低一點，往海鼓起一道灘肩，再斜斜地下到水邊。
 * 灘肩不能再高：近距離跟車的鏡頭離地 5 ft，看得到水邊才像海邊。
 */
const BEACH = [[31.6, 0.26], [38, 0.5], [48, 1], [57, 1.36], [64, 1.4], [72, 1.08], [84, 0.54], [SHORE_Z, 0.15], [104, 0.04], [130, 0.02]] as const;

/** 離停車場與木棧道的兩端多遠；中間是 0。 */
export const aside = (x: number): number => Math.max(BOARDWALK.west - x, x - BOARDWALK.east, 0);

/** 沙面的高度。 */
export function sandHeight(x: number, z: number): number {
  const out = aside(x);
  const loose = ramp(80, 62, z);
  const lumps = 0.34 * (noise(x / 15, z / 10, 11) - 0.5) + 0.16 * (noise(x / 5.5, z / 4.5, 12) - 0.5);
  const spill = Math.max(...PATHS_X.map((path) => ramp(8, 3, Math.abs(x - path)))) * ramp(39, 32, z);
  const beach = curve(BEACH, z) + lumps * loose * lerp(0.45, 1, ramp(32, 42, z)) * (1 - 0.8 * spill) + 0.23 * spill;
  if (out === 0 && z > BOARDWALK.south - 0.1) {
    return beach;
  }
  // 兩側沒有木棧道擋著：沙被風堆成一排一排的矮丘，越往兩邊越高；人行道與木棧道的邊上還是平的。
  const far = ramp(0, 46, out);
  const dune = (0.5 + 2.6 * noise(x / 34, z / 15, 13) * noise(x / 90, 4.5, 14)) * ramp(66, 44, z);
  const ground = 0.45 + 0.5 * noise(x / 22, z / 16, 15) * ramp(0, 16, out + Math.max(0, 6 - z) * (x > 0 ? 1 : 0));
  return Math.max(lerp(z > BOARDWALK.south ? Math.max(beach, 0.42) : ground, Math.max(beach, ground) + dune, far), 0.03);
}

/** 沙被踩得多亂，0 到 1：木棧道的兩個出口與瞭望台附近最多，沙丘上與水邊幾乎沒有。 */
export function trodden(x: number, z: number): number {
  const crowd = Math.max(...[[-8, 40, 34], [54, 40, 30], [27, 58, 30], [-48, 56, 34]].map(([cx = 0, cz = 0, reach = 1]) => 1 - Math.hypot(x - cx, (z - cz) * 1.4) / reach), 0);
  return clamp01(0.42 + 0.75 * crowd + 0.3 * (noise(x / 18, z / 12, 16) - 0.5)) * ramp(210, 60, aside(x)) * ramp(82, 68, z);
}

/**
 * 沙面與海面共用的直線（x）：中間密、兩邊越來越疏，一直到天邊。沙與海在 WASH_FROM_Z 那一條線上用同一組頂點，才不會有縫。
 */
export function shoreColumns(detail: VehicleDetail): number[] {
  const [step, dense, growth] = detail === 'high' ? [3.2, 84, 1.16] : [8, 72, 1.42];
  const half: number[] = [];
  for (let x = 0, gap = step; x < 1600; x += gap) {
    half.push(x);
    gap = x < dense ? step : gap * growth;
  }
  // 木棧道的兩端、花圃與人行道的邊要剛好有一條線。
  const wanted = [BOARDWALK.west, WALK_WEST, LOT_EAST, BOARDWALK.east];
  const free = [...half.map((x) => -x), ...half, -1700, 1700].filter((x) => wanted.every((edge) => Math.abs(edge - x) > step * 0.45));
  return [...new Set([...free, ...wanted])].sort((a, b) => a - b);
}
