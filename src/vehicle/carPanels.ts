// 沿著車殼曲面做的造型片（現代車款用）：上下緣是曲線的帶狀貼片（往車角後掃的燈、水箱罩、窗框的亮條）、
// 斷面沿車身外緣掃過去的薄殼（保險桿、下唇、側裙）。
// 凸出量一律沿曲面的法線，所以同一片可以從車頭正面繞過車角貼到側面，厚度不變。
import type { BufferGeometry } from 'three';
import { createPatch, type Place } from './carModelKit';
import { spline, type Knots } from './carShell';
import { FacetBuilder } from './facetBuilder';

/** 一條曲線整條上下平移。 */
export function raised(knots: Knots, byM: number): Knots {
  return knots.map(([at, value]) => [at, value + byM]);
}

/** 一條曲線從第一點到最後一點，走到比例 s 的 (u, v)。 */
function alongKnots(knots: Knots): (s: number) => readonly [number, number] {
  const fromU = knots[0]?.[0] ?? 0;
  const toU = knots.at(-1)?.[0] ?? 0;
  const valueAt = spline(knots);
  return (s) => {
    const u = fromU + (toU - fromU) * s;
    return [u, valueAt(u)];
  };
}

/** 上下緣各是一條曲線的貼片：兩條的頭尾錯開，那一端就是斜的；頭尾碰在一起，那一端就收成尖角。 */
export function createBand(
  place: Place,
  lower: Knots,
  upper: Knots,
  proudM: number,
  columns: number,
  rows = 1,
): BufferGeometry {
  const lowerAt = alongKnots(lower);
  const upperAt = alongKnots(upper);
  return createPatch(
    place,
    (s, t) => {
      const [lowU, lowV] = lowerAt(s);
      const [highU, highV] = upperAt(s);
      return [lowU + (highU - lowU) * t, lowV + (highV - lowV) * t];
    },
    proudM,
    columns,
    rows,
  );
}

/**
 * 斷面沿 u 掃過去的薄殼：profileAt(u) 是那一站的斷面，由下往上 [v, 凸出量]，每一站的點數相同。
 * 整片的法線是平滑的（保險桿圓潤的斷面）；頭尾、上下緣要收進車身裡，斷面自己給負的凸出量。
 */
export function createSweep(
  place: Place,
  us: readonly number[],
  profileAt: (u: number) => readonly (readonly [number, number])[],
): BufferGeometry {
  return new FacetBuilder()
    .grid(
      us.map((u) => profileAt(u).map(([v, proudM]) => place(u, v, proudM))),
      (center) => [center.x, center.y - 0.5, 0.2 * center.z],
    )
    .build();
}
