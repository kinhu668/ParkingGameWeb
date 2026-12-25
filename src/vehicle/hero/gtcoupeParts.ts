// 這台車多用到的做法：斜著看的圖表、沒有隔壁的板邊（輪拱、缺口）、往後挖的口子、口子裡的網、轉一圈的盤子（圓燈）。
import { Vector3 } from 'three';
import { Bucket, type Point } from './bucket';
import {
  around,
  Skin,
  type FlatKnot,
  type Loop,
  type SurfaceLine,
} from './panels';
import { FRONT_VIEW, type Chart, type Field, type SurfacePoint } from './surface';

/** 從斜的方向正對著看（頭燈那一面同時朝前、朝外、朝上）：hub 在車身裡面，way 朝外；u 往右、v 往上。 */
export function slantChart(hub: Point, way: Point, reachM: number): Chart {
  const out = new Vector3(...way).normalize();
  const right = new Vector3(0, 1, 0).cross(out).normalize();
  const up = out.clone().cross(right);
  const point = new Vector3();
  return {
    reachM,
    ray: (u, v, ray) => {
      point.set(...hub).addScaledVector(right, u).addScaledVector(up, v).toArray(ray);
      out.toArray(ray, 3);
    },
    flat: (x, y, z) => {
      point.set(x - hub[0], y - hub[1], z - hub[2]);
      return [point.dot(right), point.dot(up)];
    },
  };
}

/** 高 edgeM 的一階（ramp）要排的四排點：上下各一排是原來的面，中間兩排是斜面，亮暗才分得開。 */
export function stepRows(topYM: number, edgeM: number): number[] {
  return [topYM + 0.001, topYM - 0.25 * edgeM, topYM - 0.75 * edgeM, topYM - edgeM - 0.001];
}

/** 一條平順的線，在它經過的 at 那一點切成兩段。 */
export function splitAt(line: SurfaceLine, at: SurfacePoint): [SurfaceLine, SurfaceLine] {
  const away = line.map((p) => Math.hypot(p.x - at.x, p.y - at.y, p.z - at.z));
  const i = away.indexOf(Math.min(...away));
  return [line.slice(0, i + 1), line.slice(i)];
}

/** 跨過中線的一圈，去掉中線上那一段：從下面的中線出發，繞到上面的中線。 */
export function upward(loop: Loop): SurfaceLine {
  const points = loop.map(({ at }) => at);
  const start = points.findIndex(
    (p, i) => p.x < 1e-6 && points[(i + 1) % points.length]!.x > 1e-6,
  );
  const turned = [...points.slice(start), ...points.slice(0, start)];
  const edge = turned.filter((p, i) => p.x > 1e-6 || i === 0 || turned[i - 1]!.x > 1e-6);
  return edge[0]!.y < edge.at(-1)!.y ? edge : edge.reverse();
}

/** 縫的尺寸和 Skin.panel 的一樣：漆面折進去多少、黑牆到多深、往隔壁底下伸多少。 */
const PAINTED_EDGE_M = 0.004;
const DARK_WALL_M = 0.013;
const DARK_FLANGE_M = 0.009;

/** 沒有隔壁的邊：在這幾條線上的外框，整片折邊都是漆的，折進去 returnM。 */
interface Cuts {
  readonly lines: readonly SurfaceLine[];
  readonly returnM: number;
}

/** 和 Skin.panel 一樣的一塊鈑金，但外框在 cuts 上的那幾段後面沒有擋光的黑片：輪拱、車底、缺口看得到折邊。 */
export function cutPanel(
  skin: Skin,
  paint: Bucket,
  dark: Bucket,
  chart: Chart,
  outline: Loop,
  openings: Parameters<Skin['panel']>[4],
  gapM: number,
  cuts: Cuts,
  folds: readonly SurfaceLine[] = [],
): void {
  skin.panel(paint, new Bucket(), chart, outline, openings, gapM, folds);
  const half = gapM / 2;
  const top = skin.fine ? PAINTED_EDGE_M : 0;
  const edges = [
    ...stretches(outline, cuts.lines),
    ...openings
      .filter(({ edge }) => edge === 'gap')
      .flatMap(({ loop }) => stretches(around(loop), [])),
  ];
  for (const { edge, cut } of edges) {
    if (cut) {
      // 法線和 Skin.panel 一樣只轉 60°，才不會映出地平線、沿著邊亮成一條。
      skin.border(
        paint,
        edge,
        [
          [half, top, 60],
          [half, cuts.returnM, 60],
        ],
        true,
      );
    } else {
      skin.border(
        dark,
        edge,
        [
          [half, top, 90],
          [half, DARK_WALL_M, 90],
        ],
        true,
      );
      skin.border(
        dark,
        edge,
        [
          [half, DARK_WALL_M, 0],
          [-DARK_FLANGE_M, DARK_WALL_M, 0],
        ],
        true,
      );
    }
  }
}

/** 板邊往外捲的一道圓邊（寬 1 公分、高 2 公釐）：缺口從斜後方看也看得出一階。接在 cutPanel 的折邊外面。 */
const ROLL = [
  [0.012, 0.0004, -15],
  [0.0095, -0.0009, -30],
  [0.0065, -0.002, 0],
  [0.0035, -0.0012, 40],
  [0.002, 0.001, 60],
  [0.002, PAINTED_EDGE_M, 60],
] as const;

/** 外框經過 lines 的那幾段加上捲邊。 */
export function rollEdge(
  skin: Skin,
  paint: Bucket,
  outline: Loop,
  lines: readonly SurfaceLine[],
): void {
  for (const { edge, cut } of stretches(outline, lines)) {
    if (cut) {
      skin.border(paint, edge, ROLL, true);
    }
  }
}

/** 一圈外框切成幾段：在 lines 上的，和不在的。 */
function stretches(
  loop: Loop,
  lines: readonly SurfaceLine[],
): { readonly edge: Loop; readonly cut: boolean }[] {
  const count = loop.length;
  const on = loop.map(({ at }) =>
    lines.some((line) =>
      line.some((p) => Math.hypot(p.x - at.x, p.y - at.y, p.z - at.z) < 1e-4),
    ),
  );
  const isCut = (i: number): boolean => on[i % count]! && on[(i + 1) % count]!;
  const start = Math.max(
    loop.findIndex((_, i) => isCut(i) !== isCut(i + count - 1)),
    0,
  );
  const found: { edge: Loop[number][]; cut: boolean }[] = [];
  for (let k = 0; k < count; k += 1) {
    const i = (start + k) % count;
    const next = loop[(i + 1) % count]!;
    const last = found.at(-1);
    if (last?.cut === isCut(i)) {
      last.edge.push(next);
    } else {
      found.push({ edge: [loop[i]!, next], cut: isCut(i) });
    }
  }
  return found;
}

/**
 * 正面的口子往車尾的方向挖：四壁從鈑金折邊的尾端（fromM 深、退半條縫）直直往後，
 * 底是車身曲面往後挪 deepAt(x)。傳回底的曲面，裡面的東西貼著它放。
 */
export function scoop(
  skin: Skin,
  field: Field,
  wall: Bucket,
  floor: Bucket,
  opening: Loop,
  gapM: number,
  fromM: number,
  deepAt: (xM: number) => number,
): Skin {
  const sunk = new Skin((x, y, z) => field(x, y, z - deepAt(x)), skin.grain);
  const rim = opening.map(({ at, inX, inY, inZ }): Point => [
    at.x - (inX * gapM) / 2,
    at.y - (inY * gapM) / 2,
    at.z - (inZ * gapM) / 2,
  ]);
  const bottom = opening.map((edge, i) => ({
    ...edge,
    at: sunk.spot(FRONT_VIEW, rim[i]![0], rim[i]![1]),
  }));
  const rows = opening.map(({ at, inX, inY }, i) => {
    const [x, y, z] = rim[i]!;
    return [
      wall.vertex(x - at.nx * fromM, y - at.ny * fromM, z - at.nz * fromM, inX, inY, 0),
      wall.vertex(x, y, bottom[i]!.at.z, inX, inY, 0),
    ] as const;
  });
  rows.forEach(([a, d], i) => {
    const next = (i + 1) % rows.length;
    if (opening[i]!.at.x > 1e-6 || opening[next]!.at.x > 1e-6) {
      const [b, c] = rows[next]!;
      wall.quad(a, b, c, d);
    }
  });
  sunk.fill(floor, FRONT_VIEW, bottom, [], 0, 0);
  return sunk;
}

/** 口子裡的菱形網：兩個方向的斜條，貼在 ring（正面看是凸的一圈）前面 liftM。 */
export function mesh(
  bucket: Bucket,
  ring: Loop,
  depthAt: (xM: number, yM: number) => number,
  pitchM: number,
  barM: number,
): void {
  for (const slope of [0.62, -0.62]) {
    const [cos, sin] = [1 / Math.hypot(1, slope), slope / Math.hypot(1, slope)];
    /** 離原點那條斜線多遠。 */
    const off = (x: number, y: number): number => y * cos - x * sin;
    const reach = ring.map(({ at }) => off(at.x, at.y));
    const last = Math.max(...reach);
    for (let at = Math.min(...reach) + pitchM / 2; at < last; at += pitchM) {
      const ends = ring.flatMap(({ at: p }, i): FlatKnot[] => {
        const q = ring[(i + 1) % ring.length]!.at;
        const [a, b] = [off(p.x, p.y) - at, off(q.x, q.y) - at];
        const t = a / (a - b);
        return a < 0 !== b < 0 ? [[p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t]] : [];
      });
      const [from, to] = ends;
      if (!from || !to) {
        continue;
      }
      const [left, right] = from[0] < to[0] ? [from, to] : [to, from];
      const pieces = Math.max(1, Math.round(Math.abs(right[0] - left[0]) / 0.08));
      const corner = (t: number, side: number): Point => {
        const x = left[0] + (right[0] - left[0]) * t - (side * sin * barM) / 2;
        const y = left[1] + (right[1] - left[1]) * t + (side * cos * barM) / 2;
        return [x, y, depthAt(Math.max(x, 0), y)];
      };
      for (let k = 0; k < pieces; k += 1) {
        const [a, b] = [k / pieces, (k + 1) / pieces];
        // 朝車頭：從前面看 x 往左。
        bucket.flat(corner(b, -1), corner(a, -1), corner(a, 1), corner(b, 1));
      }
    }
  }
}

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
 * 給了 rippleM 就是一格一面平的小鏡子，每一格歪得不一樣，有的照到天、有的照到地。
 */
export function dish(
  bucket: Bucket,
  rim: readonly Point[],
  axis: Vector3,
  profile: readonly FlatKnot[],
  rippleM?: number,
): void {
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
  const vertices = rippleM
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
      if (rippleM) {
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
