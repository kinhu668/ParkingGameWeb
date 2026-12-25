// 轉一圈的盤子（圓燈、反光碗、燈泡）：外形一圈一圈縮到中心。
import { Vector3 } from 'three';
import type { Bucket, Point } from './bucket';
import type { FlatKnot, Loop, Skin } from './panels';
import type { Chart } from './surface';

/** 盤子的外形：圓，或磨圓的方形（大燈的反光碗）；逆時針一圈。 */
export function oval(halfAM: number, halfBM: number, square: number, count: number): FlatKnot[] {
  const soft = (value: number): number => Math.sign(value) * Math.abs(value) ** (1 - square);
  return Array.from({ length: count }, (_, i) => {
    const angle = (2 * Math.PI * (i + 0.5)) / count;
    return [halfAM * soft(Math.cos(angle)), halfBM * soft(Math.sin(angle))];
  });
}

/** 圖表上繞著 (u, v) 的一圈（圓燈、反光碗的口）；outline 的點數是 4 的倍數。 */
export function ring(skin: Skin, chart: Chart, [u, v]: FlatKnot, outline: readonly FlatKnot[]): Loop {
  const points = outline.map(([a, b]) => skin.spot(chart, u + a, v + b));
  const quarter = points.length / 4;
  return skin.loop(
    [1, 2, 3, 4].map((i) => [
      ...points.slice((i - 1) * quarter, i * quarter),
      points[(i * quarter) % points.length]!,
    ]),
    0,
  );
}

/** 一圈線往車裡沉 depthM。 */
export function sunkRim(loop: Loop, depthM: number): Point[] {
  return loop.map(({ at }) => [
    at.x - at.nx * depthM,
    at.y - at.ny * depthM,
    at.z - at.nz * depthM,
  ]);
}

/**
 * 從外緣一圈一圈縮到中心的盤子（反光碗、圓頂、燈罩）：rim 從外面看逆時針，axis 朝著看的人；
 * profile 由外往裡，每一點是 [外緣的幾成, 沉多深]，同一點放兩次是一道稜。
 * 給了 rippleM 就是一格一面平的小鏡子；大於 0 時每一格歪得不一樣，有的照到天、有的照到地。
 */
export function dish(
  bucket: Bucket,
  rim: readonly Point[],
  axis: Vector3,
  profile: readonly FlatKnot[],
  rippleM?: number,
): void {
  const facets = rippleM !== undefined;
  const count = rim.length;
  const edge = rim.map((p) => new Vector3(...p));
  const centre = edge.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(count);
  const rows = profile.map(([scale, depth], k) =>
    edge.map((p, i) => {
      const lift = (((i * i * 3 + i * k * 5 + k * 7) % 5) / 4) * (rippleM ?? 0);
      return centre.clone().lerp(p, scale).addScaledVector(axis, lift - depth);
    }),
  );
  const same = (k: number): boolean =>
    profile[k]![0] === profile[k + 1]![0] && profile[k]![1] === profile[k + 1]![1];
  /** 第 k 段由外往裡的方向。 */
  const inward = (k: number, i: number): Vector3 =>
    k < 0 || k + 1 >= rows.length || same(k)
      ? new Vector3()
      : rows[k + 1]![i]!.clone().sub(rows[k]![i]!).normalize();
  const vertices = facets
    ? []
    : rows.map((row, k) =>
        row.map((p, i) => {
          const ahead = edge[(i + 1) % count]!.clone().sub(edge[(i + count - 1) % count]!);
          const normal = ahead.cross(inward(k - 1, i).add(inward(k, i)));
          return bucket.vertex(p.x, p.y, p.z, normal.x, normal.y, normal.z);
        }),
      );
  for (let k = 0; k + 1 < rows.length; k += 1) {
    if (same(k)) {
      continue;
    }
    for (let i = 0; i < count; i += 1) {
      const next = (i + 1) % count;
      if (facets) {
        const corners = [rows[k]![i]!, rows[k]![next]!, rows[k + 1]![next]!, rows[k + 1]![i]!];
        const [p, q, r, s] = corners.map((corner) => corner.toArray());
        bucket.flat(p!, q!, r!, s!);
      } else if (profile[k + 1]![0] === 0) {
        bucket.triangle(vertices[k]![i]!, vertices[k]![next]!, vertices[k + 1]![i]!);
      } else {
        bucket.quad(
          vertices[k]![i]!,
          vertices[k]![next]!,
          vertices[k + 1]![next]!,
          vertices[k + 1]![i]!,
        );
      }
    }
  }
}
