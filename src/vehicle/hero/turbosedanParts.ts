// 四門渦輪房車自己用的工具：鐵絲網、照輪廓裁的反光稜、開了好幾個洞的保險桿皮。
import type { Bucket, Point } from './bucket';
import { around, type FlatKnot, type Loop, type Skin, type SurfaceLine } from './panels';
import type { Chart, SurfacePoint } from './surface';

/** 保險桿的邊往裡折多深；和隔壁之間的半條縫。 */
const FOLDED_M = 0.012;
export const HALF_GAP_M = 0.002;

/**
 * 一整片的保險桿皮。中線上的開口不只一個時，開口的邊直接走在外框裡（沿著中線一段一段接起來）；
 * holes 是不碰中線的洞。每一條邊都磨圓、往裡折。
 */
export function shell(
  skin: Skin,
  bucket: Bucket,
  chart: Chart,
  outline: Loop,
  holes: readonly Loop[],
  folds: readonly SurfaceLine[],
): void {
  const { bevelM } = skin.grain;
  const soft = bevelM * (1 - Math.SQRT1_2);
  skin.fill(bucket, chart, outline, holes, HALF_GAP_M + bevelM, 0, { folds });
  for (const loop of [outline, ...holes.map(around)]) {
    skin.border(bucket, loop, [
      ...(skin.fine
        ? ([
            [HALF_GAP_M + bevelM, 0, 0],
            [HALF_GAP_M + soft, soft, 45],
          ] as const)
        : []),
      [HALF_GAP_M, bevelM, 90],
      [HALF_GAP_M, FOLDED_M, 90],
    ]);
  }
}

/** 縫底下的擋光片：沿著外框裡相連的一段（picked 挑出來的），伸到隔壁板子底下。 */
export function seam(
  skin: Skin,
  dark: Bucket,
  outline: Loop,
  picked: (p: SurfacePoint) => boolean,
): void {
  const first = outline.findIndex(
    ({ at }, i) => picked(at) && !picked(outline.at(i - 1)!.at),
  );
  const ring: Loop = [...outline.slice(first), ...outline.slice(0, first)];
  const count = ring.findIndex(({ at }) => !picked(at));
  // 兩頭的下一點剛好在中線上就一起算，左右兩半才接得起來。
  const centred = (i: number): Loop => ring.slice(i, i + 1).filter(({ at }) => at.x < 1e-6);
  const run: Loop = [...centred(ring.length - 1), ...ring.slice(0, count), ...centred(count)];
  skin.border(
    dark,
    run,
    [
      [HALF_GAP_M, FOLDED_M, 0],
      [-0.01, FOLDED_M, 0],
    ],
    true,
  );
}

/** 一條直線（起點、方向）穿過多邊形的位置，由小到大。 */
function cuts(ring: readonly FlatKnot[], [u, v]: FlatKnot, [du, dv]: FlatKnot): number[] {
  const side = (p: FlatKnot): number => (p[0] - u) * dv - (p[1] - v) * du;
  const found: number[] = [];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const [from, to] = [side(a), side(b)];
    if (from <= 0 !== to <= 0) {
      const t = from / (from - to);
      found.push((a[0] + (b[0] - a[0]) * t - u) * du + (a[1] + (b[1] - a[1]) * t - v) * dv);
    }
  });
  return found.sort((a, b) => a - b);
}

const flatRing = (chart: Chart, loop: Loop): FlatKnot[] =>
  loop.map(({ at }) => chart.flat(at.x, at.y, at.z) as FlatKnot);

/** 菱形的鐵絲網：在曲面往裡 depthM 的地方，裁在 outline 裡。每條是一片扁的帶子。 */
export function wireMesh(
  skin: Skin,
  bucket: Bucket,
  chart: Chart,
  outline: Loop,
  pitchM: number,
  depthM: number,
): void {
  const ring = flatRing(chart, outline);
  const us = ring.map((p) => p[0]);
  const vs = ring.map((p) => p[1]);
  const middle: FlatKnot = [
    (Math.min(...us) + Math.max(...us)) / 2,
    (Math.min(...vs) + Math.max(...vs)) / 2,
  ];
  const reach = Math.hypot(Math.max(...us) - middle[0], Math.max(...vs) - middle[1]);
  const half = 0.09 * pitchM;
  const count = Math.ceil(reach / pitchM);
  for (const [du, dv] of [
    [0.8, 0.6],
    [0.8, -0.6],
  ] as const) {
    for (let i = -count; i <= count; i += 1) {
      const start: FlatKnot = [middle[0] - dv * i * pitchM, middle[1] + du * i * pitchM];
      const found = cuts(ring, start, [du, dv]);
      for (let k = 0; k + 1 < found.length; k += 2) {
        const [from, to] = [found[k]!, found[k + 1]!];
        const steps = Math.max(1, Math.ceil((to - from) / 0.06));
        const rows = Array.from({ length: steps + 1 }, (_, n) => {
          const t = from + ((to - from) * n) / steps;
          return [-half, half].map((aside) => {
            const p = skin.spot(chart, start[0] + du * t - dv * aside, start[1] + dv * t + du * aside);
            return { ...p, id: bucket.vertex(p.x - p.nx * depthM, p.y - p.ny * depthM, p.z - p.nz * depthM, p.nx, p.ny, p.nz) };
          });
        });
        for (let n = 0; n < steps; n += 1) {
          const [a, b] = rows[n] as [SurfacePoint & { id: number }, SurfacePoint & { id: number }];
          const [d, c] = rows[n + 1] as [SurfacePoint & { id: number }, SurfacePoint & { id: number }];
          // 圖表可能左右相反：照法線決定正面。
          const facing =
            a.nx * ((d.y - a.y) * (b.z - a.z) - (d.z - a.z) * (b.y - a.y)) +
            a.ny * ((d.z - a.z) * (b.x - a.x) - (d.x - a.x) * (b.z - a.z)) +
            a.nz * ((d.x - a.x) * (b.y - a.y) - (d.y - a.y) * (b.x - a.x));
          if (facing > 0) {
            bucket.quad(a.id, d.id, c.id, b.id);
          } else {
            bucket.quad(a.id, b.id, c.id, d.id);
          }
        }
      }
    }
  }
}

/** 圖表轉 90 度：在上面做的橫稜就變成直的。 */
export const turned = (chart: Chart): Chart => ({
  reachM: chart.reachM,
  ray: (u, v, out) => chart.ray(-v, u, out),
  flat: (x, y, z) => {
    const [u, v] = chart.flat(x, y, z);
    return [v, -u];
  },
});

/** 兩組區間 [從, 到, 從, 到, …] 重疊的部分；太短的不要。 */
function overlap(a: readonly number[], b: readonly number[]): number[] {
  const found: number[] = [];
  for (let i = 0; i + 1 < a.length; i += 2) {
    for (let k = 0; k + 1 < b.length; k += 2) {
      const [from, to] = [Math.max(a[i]!, b[k]!), Math.min(a[i + 1]!, b[k + 1]!)];
      if (to - from > 0.006) {
        found.push(from, to);
      }
    }
  }
  return found;
}

/** 照輪廓裁的一排橫稜：底下先鋪一片平的，稜只做在整條都在輪廓裡的地方，邊上才沒有鋸齒。 */
export function prisms(
  skin: Skin,
  bucket: Bucket,
  chart: Chart,
  outline: Loop,
  pitchM: number,
  reliefM: number,
  depthM: number,
): void {
  skin.fill(bucket, chart, outline, [], 0, depthM + reliefM + 0.0005);
  if (!skin.fine) {
    return;
  }
  const ring = flatRing(chart, outline);
  const vs = ring.map((p) => p[1]);
  const [low, high] = [Math.min(...vs), Math.max(...vs)];
  const rows = Math.max(1, Math.round((high - low) / pitchM));
  const heightM = (high - low) / rows;
  const across = (v: number): number[] => cuts(ring, [0, v], [1, 0]);
  for (let row = 0; row < rows; row += 1) {
    const [from, to] = [low + row * heightM, low + (row + 1) * heightM];
    const inside = overlap(across(from), across(to));
    for (let k = 0; k + 1 < inside.length; k += 2) {
      skin.ribs(bucket, chart, [inside[k]!, inside[k + 1]!], [from, to], heightM, reliefM, depthM);
    }
  }
}

/**
 * 一排一排的點拉成光滑的面（至少兩排，每排點數一樣；頭尾同一點就是一圈）。
 * facing 是那一點大概朝哪邊，決定正反面。
 */
export function loft(
  bucket: Bucket,
  rows: readonly (readonly Point[])[],
  facing: (at: Point) => Point,
): void {
  const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const last = rows[0]!.length - 1;
  const ring = Math.hypot(...minus(rows[0]![0]!, rows[0]![last]!)) < 1e-6;
  let outward = 0;
  const normals = rows.map((row, r) =>
    row.map((at, i): Point => {
      const before = row[i > 0 ? i - 1 : ring ? last - 1 : 0]!;
      const after = row[i < last ? i + 1 : ring ? 1 : last]!;
      const [ax, ay, az] = minus(after, before);
      const [bx, by, bz] = minus(
        rows[Math.min(r + 1, rows.length - 1)]![i]!,
        rows[Math.max(r - 1, 0)]![i]!,
      );
      const [nx, ny, nz]: Point = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
      const [fx, fy, fz] = facing(at);
      outward += nx * fx + ny * fy + nz * fz;
      return [nx, ny, nz];
    }),
  );
  const way = Math.sign(outward);
  const ids = rows.map((row, r) =>
    row.map((at, i) => {
      const [nx, ny, nz] = normals[r]![i]!;
      // 兩排收在同一點的地方算不出方向，直接用 facing。
      return Math.hypot(nx, ny, nz) > 1e-12
        ? bucket.vertex(...at, way * nx, way * ny, way * nz)
        : bucket.vertex(...at, ...facing(at));
    }),
  );
  for (let r = 0; r + 1 < ids.length; r += 1) {
    const [row, next] = [ids[r]!, ids[r + 1]!];
    for (let i = 0; i < last; i += 1) {
      if (way > 0) {
        bucket.quad(row[i]!, row[i + 1]!, next[i + 1]!, next[i]!);
      } else {
        bucket.quad(row[i]!, next[i]!, next[i + 1]!, row[i + 1]!);
      }
    }
  }
}
