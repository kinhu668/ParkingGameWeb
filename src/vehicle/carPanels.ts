// 沿著車殼曲面做的造型片（現代車款用）：上下緣是曲線的帶狀貼片（往車角後掃的燈、水箱罩、窗框的亮條）、
// 斷面沿車身外緣掃過去的薄殼（保險桿、下唇、側裙）、照任意路徑走的接縫。
// 凸出量一律沿曲面的法線，所以同一片可以從車頭正面繞過車角貼到側面，厚度不變。
import { CatmullRomCurve3, Vector3, type BufferGeometry } from 'three';
import { merged, steps } from './carFittings';
import { createPatch, type Place } from './carModelKit';
import { spline, type CarShell, type Knots } from './carShell';
import { FacetBuilder, type Point3 } from './facetBuilder';

/** 接縫：線寬、凸出曲面多少（遠看才不會與鈑金搶深度）、多長分一段（跟著曲面彎，不會斷斷續續地沉進鈑金）。 */
const SEAM = { widthM: 0.008, proudM: 0.005, stepM: 0.04 } as const;
/** 用差分算法線時往兩側各走多遠。 */
const NORMAL_STEP_M = 0.004;

/** 曲面的取樣函式做成貼片用的 Place：凸出量沿曲面的法線，朝車外。 */
function alongNormal(point: (u: number, v: number) => Point3): Place {
  const difference = (a: Point3, b: Point3): Vector3 => new Vector3(...a).sub(new Vector3(...b));
  return (u, v, proudM) => {
    const at = point(u, v);
    if (proudM === 0) {
      return at;
    }
    const normal = difference(point(u + NORMAL_STEP_M, v), point(u - NORMAL_STEP_M, v))
      .cross(difference(point(u, v + NORMAL_STEP_M), point(u, v - NORMAL_STEP_M)))
      .normalize();
    // 車外：遠離車身中線上、略往車中間靠的那一點。
    const outward = difference(at, [0, 0.5, 0.8 * at[2]]);
    normal.multiplyScalar(normal.dot(outward) < 0 ? -proudM : proudM);
    return [at[0] + normal.x, at[1] + normal.y, at[2] + normal.z];
  };
}

/** 繞著車頭（或車尾）走：u = 俯視從中線往外沿車身外緣走的距離（過了車角就在側面上）、v = 高度。 */
export function onWrap(shell: CarShell, front: boolean): Place {
  return alongNormal((alongM, yM) => shell.wrapPoint(front, alongM, yM));
}

/** 右側面，含側窗與窗框：u = z、v = 高度。 */
export function onFlank(shell: CarShell): Place {
  return alongNormal((zM, yM) => shell.sidePoint(zM, yM));
}

/** 頂面，含車頭車尾收圓的那一段：u = x、v = 那一站的 z。 */
export function onDeck(shell: CarShell): Place {
  return alongNormal((xM, zM) => shell.topPoint(zM, xM));
}

/** 一條曲線整條上下平移。 */
export function raised(knots: Knots, byM: number): Knots {
  return knots.map(([at, value]) => [at, value + byM]);
}

/** 一條算得出來的曲線（引擎蓋的稜線、車頂線）在 fromU 到 toU 之間的那一段，取樣成控制點。 */
export function traced(valueAt: (u: number) => number, fromU: number, toU: number): Knots {
  return steps(fromU, toU, 8).map((u) => [u, valueAt(u)]);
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

/** 曲面上的一條縫：通過一串 (u, v) 的平滑曲線，貼著曲面的一條細帶。 */
export function createSeam(place: Place, path: readonly (readonly [number, number])[]): BufferGeometry {
  const curve = new CatmullRomCurve3(
    path.map(([u, v]) => new Vector3(u, v, 0)),
    false,
    'centripetal',
  );
  const points = curve.getSpacedPoints(Math.ceil(curve.getLength() / SEAM.stepM));
  const on = points.map(({ x: u, y: v }) => new Vector3(...place(u, v, 0)));
  const normals = points.map(({ x: u, y: v }, index) =>
    new Vector3(...place(u, v, 1)).sub(on[index] ?? new Vector3()),
  );
  const edges = [-1, 1].map((side) =>
    on.map((at, index): Point3 => {
      const normal = normals[index] ?? new Vector3();
      const along = (on[index + 1] ?? at).clone().sub(on[index - 1] ?? at);
      const point = along
        .cross(normal)
        .setLength((side * SEAM.widthM) / 2)
        .addScaledVector(normal, SEAM.proudM)
        .add(at);
      return [point.x, point.y, point.z];
    }),
  );
  const first = normals[0] ?? new Vector3();
  return new FacetBuilder().grid(edges, [first.x, first.y, first.z]).build();
}

/** 葉子板上的加油口蓋：一圈方形的縫，中心在 (u, v)。 */
export function createFuelDoorSeam(place: Place, u: number, v: number): BufferGeometry {
  const halfM = 0.065;
  return merged(
    [-halfM, halfM].flatMap((offsetM) => [
      createSeam(place, [[u + offsetM, v - halfM], [u + offsetM, v + halfM]]),
      createSeam(place, [[u - halfM, v + offsetM], [u + halfM, v + offsetM]]),
    ]),
  );
}
