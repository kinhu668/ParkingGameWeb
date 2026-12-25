// 裁在輪廓裡的鐵絲網與反光稜（水箱罩、燈罩裡面）。
import type { Bucket } from './bucket';
import type { FlatKnot, Loop, Skin } from './panels';
import type { Chart, SurfacePoint } from './surface';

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
