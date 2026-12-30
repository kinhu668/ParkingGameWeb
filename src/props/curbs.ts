// 路緣石（curb）、溝緣（gutter）與人行道：把一個斷面沿著一條路線（sites/curbPath.ts）掃出來，不是用方塊拼的。
// 轉角是真的圓弧、前緣磨圓，伸縮縫跟著路線走。單位是英尺。
import { BufferAttribute, BufferGeometry, Color, ShapeUtils, Vector2 } from 'three';
import type { CurbSample } from '../sites/curbPath';

/** 頂寬 6 吋。 */
const CURB_WIDTH_FT = 0.5;
/** 路緣漆：紅 = 禁止停車（面向車道的那一側；貼著車格的維持素的水泥）、白 = 上下客、綠 = 限停 15 分鐘、藍 = 無障礙。 */
export const CURB_PAINTS = { red: 0x9c3531, white: 0xf2f0ea, green: 0x3f7a4e, blue: 0x2c5b9c } as const;
export type CurbPaint = keyof typeof CURB_PAINTS;

/** 斷面上的一點：離路緣正面多遠（往高的那一側為正）、高度 = y + rise × 這個截面的路緣高度。 */
export interface ProfilePoint {
  readonly inFt: number;
  readonly rise: number;
  readonly y?: number;
  readonly color: number;
}

/** 路線往高的那一側平移 inFt 之後的點（花圃、人行道的鋪面從這裡開始）。 */
export function insetLine(samples: readonly CurbSample[], inFt: number): Vector2[] {
  return samples.map(({ x, z, inX, inZ }) => new Vector2(x + inX * inFt, z + inZ * inFt));
}

/**
 * 把斷面沿著截面掃成一片。斷面分成幾條：同一條裡面的轉折是平滑的（磨圓的前緣），條與條之間是銳利的邊。
 * 斷面從車道往高的那一側走。
 */
export function sweepProfile(samples: readonly CurbSample[], strips: readonly (readonly ProfilePoint[])[]): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const paint = new Color();
  for (const strip of strips) {
    const first = positions.length / 3;
    samples.forEach((sample, ring) => {
      const points = strip.map(({ inFt, rise, y = 0 }) => ({ u: inFt, v: y + rise * sample.height }));
      strip.forEach(({ inFt, color }, index) => {
        const here = points[index] ?? { u: 0, v: 0 };
        const before = points[index - 1] ?? here;
        const after = points[index + 1] ?? here;
        // 相鄰兩段的法線相加：(−dv, du) 朝車道與朝上。
        let normalIn = 0;
        let normalUp = 0;
        for (const [a, b] of [[before, here], [here, after]] as const) {
          const length = Math.hypot(b.u - a.u, b.v - a.v);
          if (length > 0) {
            normalIn -= (b.v - a.v) / length;
            normalUp += (b.u - a.u) / length;
          }
        }
        const unit = Math.hypot(normalIn, normalUp) || 1;
        positions.push(sample.x + sample.inX * here.u, here.v, sample.z + sample.inZ * here.u);
        normals.push((sample.inX * normalIn) / unit, normalUp / unit, (sample.inZ * normalIn) / unit);
        paint.setHex(color).multiplyScalar(sample.shade);
        colors.push(paint.r, paint.g, paint.b);
        uvs.push(sample.along, inFt);
        if (ring + 1 < samples.length && index + 1 < strip.length) {
          const a = first + ring * strip.length + index;
          const b = a + strip.length;
          indices.push(a, b, a + 1, b, b + 1, a + 1);
        }
      });
    });
  }
  return meshOf(positions, normals, colors, uvs, indices);
}

/** 填滿一圈路線的內側：平的一片，朝上。 */
export function fillOutline(outline: readonly Vector2[], y: number, color: number): BufferGeometry {
  // 去掉重複的點（繞回起點的那一點、伸縮縫旁邊太近的點），三角化才不會有退化的三角形。
  const points = outline.filter((point, index) => {
    const previous = outline[(index + outline.length - 1) % outline.length];
    return previous === undefined || point.distanceTo(previous) > 1e-4;
  });
  const { r, g, b } = new Color(color);
  // 三角化的結果固定是同一個方向；地面座標的 z 朝南，反過來才朝上。
  const indices = ShapeUtils.triangulateShape(points, []).flatMap(([a = 0, second = 0, c = 0]) => [a, c, second]);
  return meshOf(
    points.flatMap(({ x, y: z }) => [x, y, z]),
    points.flatMap(() => [0, 1, 0]),
    points.flatMap(() => [r, g, b]),
    points.flatMap(({ x, y: z }) => [x, z]),
    indices,
  );
}

function meshOf(
  positions: readonly number[],
  normals: readonly number[],
  colors: readonly number[],
  uvs: readonly number[],
  indices: number[],
): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  return geometry;
}

/** 路緣的斷面：微微往後傾的正面、磨圓的前緣、平的頂面、埋進土裡的背面。背面兩小條各自是平的（法線不漸變，理由同伸縮縫）。 */
export function curbProfile(color: number): ProfilePoint[][] {
  const nose = Array.from({ length: 5 }, (_, index) => {
    const angle = (index / 4) * (Math.PI / 2);
    return { inFt: 0.15 - 0.1 * Math.cos(angle), rise: 0.8 + 0.2 * Math.sin(angle), color };
  });
  return [
    [
      { inFt: 0, rise: 0, color },
      ...nose,
      { inFt: 0.3, rise: 1, color },
      { inFt: CURB_WIDTH_FT - 0.05, rise: 1, color },
    ],
    [
      { inFt: CURB_WIDTH_FT - 0.05, rise: 1, color },
      { inFt: CURB_WIDTH_FT - 0.01, rise: 0.94, color },
    ],
    [
      { inFt: CURB_WIDTH_FT - 0.01, rise: 0.94, color },
      { inFt: CURB_WIDTH_FT, rise: 0.4, color },
    ],
  ];
}
