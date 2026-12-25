// 敞篷車自己的工具：兩個面交出來的摺線、輪弧的邊、平滑的點列、一排一排的點連成的面、橢圓的斷面。
import { CatmullRomCurve3, Vector3 } from 'three';
import type { Bucket, Point } from './bucket';
import type { FlatKnot, Loop, Skin, SurfaceLine } from './panels';
import type { SectionPoint } from './parts';
import { ARCH, LIP_M } from './softtopShape';
import { SIDE_VIEW, type Chart, type Field, type SurfacePoint } from './surface';

/**
 * 摺線的節點：圖表上每一個 u，往上下找 side 變號的那個高度。
 * between 是找的範圍；asideM 是平行地挪開多少（窄的彎要在兩端各補一條線）。
 */
export function creaseKnots(
  skin: Skin,
  chart: Chart,
  side: Field,
  us: readonly number[],
  [low, high]: FlatKnot,
  asideM = 0,
): FlatKnot[] {
  return us.map((u) => {
    const isAbove = (v: number): boolean => {
      const { x, y, z } = skin.spot(chart, u, v);
      return side(x, y, z) > 0;
    };
    const first = isAbove(low);
    let [near, far] = [low, high];
    for (let i = 0; i < 20; i += 1) {
      const middle = (near + far) / 2;
      [near, far] = isAbove(middle) === first ? [middle, far] : [near, middle];
    }
    return [u, near + asideM];
  });
}

/** 輪拱的開口：前輪或後輪。 */
export type Axle = 'front' | 'rear';
const archOf = (axle: Axle): readonly [zM: number, radiusM: number] =>
  axle === 'front' ? [ARCH.frontZM, ARCH.frontM] : [ARCH.rearZM, ARCH.rearM];

/** 開口上高度 y 的那一點；towards 是靠車頭（−1）或車尾（1）的那一側。 */
export function onArch(skin: Skin, axle: Axle, y: number, towards: 1 | -1): SurfacePoint {
  const [axleZ, radius] = archOf(axle);
  return skin.spot(SIDE_VIEW, axleZ + towards * Math.sqrt(radius ** 2 - (y - ARCH.hubYM) ** 2), y);
}

/** 開口外 awayM 的那一圈圓弧。角度由正上方算起，往車尾是正的。 */
function arc(axle: Axle, from: number, to: number, awayM: number): FlatKnot[] {
  const [axleZ, radius] = archOf(axle);
  const pieces = Math.max(2, Math.ceil(Math.abs(to - from) / 0.3));
  return Array.from({ length: pieces + 1 }, (_, i): FlatKnot => {
    const angle = from + ((to - from) * i) / pieces;
    return [
      axleZ + (radius + awayM) * Math.sin(angle),
      ARCH.hubYM + (radius + awayM) * Math.cos(angle),
    ];
  });
}

/** 沿著開口，由一點過頂到另一點。 */
export function archLine(skin: Skin, axle: Axle, from: SurfacePoint, to: SurfacePoint): SurfaceLine {
  const angleOf = ({ y, z }: SurfacePoint): number =>
    Math.atan2(z - archOf(axle)[0], y - ARCH.hubYM);
  const knots = arc(axle, angleOf(from), angleOf(to), 0);
  return skin.trace(SIDE_VIEW, [from, ...knots.slice(1, -1), to]);
}

/** 輪拱的窄面和車身之間的稜線：彎的前後各一條，三角形才會沿著它排。 */
export function lipFolds(skin: Skin, axle: Axle): SurfaceLine[] {
  return [-0.0025, 0.0025].map((aside) =>
    skin.trace(SIDE_VIEW, arc(axle, -1.8, 1.8, LIP_M + aside)),
  );
}

/** 穿過幾個點的平滑曲線，每一段再切成 pieces 份。 */
export function smoothPoints(points: readonly Point[], pieces: number): Point[] {
  const curve = new CatmullRomCurve3(
    points.map((p) => new Vector3(...p)),
    false,
    'centripetal',
  );
  const count = (points.length - 1) * pieces;
  return Array.from({ length: count + 1 }, (_, i) => curve.getPoint(i / count).toArray());
}

/** 右半邊的點（由中線往外）補上左半邊：由左到右一整排。 */
export function bothSides(right: readonly Point[]): Point[] {
  const left = right
    .slice(1)
    .reverse()
    .map(([x, y, z]): Point => [-x, y, z]);
  return [...left, ...right];
}

/**
 * 一排一排的點連成平滑的面。站在外面看，排是由下往上（或由前往後）疊，每一排由左往右走。
 */
export function loft(bucket: Bucket, rows: readonly (readonly Point[])[]): void {
  const at = (i: number, k: number): Point =>
    rows[Math.min(Math.max(i, 0), rows.length - 1)]![
      Math.min(Math.max(k, 0), rows[0]!.length - 1)
    ]!;
  const between = (a: Point, b: Point): Vector3 => new Vector3(...b).sub(new Vector3(...a));
  const vertices = rows.map((row, i) =>
    row.map((p, k) => {
      const along = between(at(i, k - 1), at(i, k + 1));
      const up = between(at(i - 1, k), at(i + 1, k));
      const normal = along.cross(up);
      return bucket.vertex(...p, normal.x, normal.y, normal.z);
    }),
  );
  for (let i = 0; i + 1 < rows.length; i += 1) {
    const [row, next] = [vertices[i]!, vertices[i + 1]!];
    for (let k = 0; k + 1 < row.length; k += 1) {
      bucket.quad(row[k]!, row[k + 1]!, next[k + 1]!, next[k]!);
    }
  }
}

/** 曲面上的橢圓：圖表上的中心與兩個方向的半徑。 */
export function ellipse(skin: Skin, chart: Chart, [u, v]: FlatKnot, [ru, rv]: FlatKnot): Loop {
  const count = skin.fine ? 12 : 5;
  const half = (from: number): SurfaceLine =>
    skin.trace(
      chart,
      Array.from({ length: count + 1 }, (_, i): FlatKnot => {
        const angle = from + (Math.PI * i) / count;
        return [u + ru * Math.cos(angle), v + rv * Math.sin(angle)];
      }),
    );
  return skin.loop([half(0), half(Math.PI)], 0);
}

/** 橢圓的斷面：a、b 兩個方向的半徑。 */
export function oval(aM: number, bM: number, count: number): SectionPoint[] {
  return Array.from({ length: count + 1 }, (_, i) => {
    const angle = (2 * Math.PI * i) / count;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    return { a: aM * cos, b: bM * sin, na: cos / aM, nb: sin / bM };
  });
}

/** 開口的內壁：由開口的線筆直往 by 的方向伸進去，正面朝開口裡面。 */
export function shaft(bucket: Bucket, opening: Loop, [byX, byY, byZ]: Point): void {
  const rows = opening.map(({ at: { x, y, z }, inX, inY, inZ }) => [
    bucket.vertex(x, y, z, inX, inY, inZ),
    bucket.vertex(x + byX, y + byY, z + byZ, inX, inY, inZ),
  ]);
  opening.forEach(({ at }, i) => {
    const next = (i + 1) % opening.length;
    if (at.x > 1e-6 || opening[next]!.at.x > 1e-6) {
      const [a, b] = rows[i]!;
      const [c, d] = rows[next]!;
      bucket.quad(a!, c!, d!, b!);
    }
  });
}
