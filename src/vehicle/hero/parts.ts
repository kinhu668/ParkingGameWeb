// 不貼在車身上的零件：沿一條路掃出來的條狀物（輪弧、雨刷、排氣管），以及圓潤的一塊（後視鏡、霧燈殼）。
import { ShapeUtils, Vector2, Vector3 } from 'three';
import type { Bucket, Point } from './bucket';
import { cast, settle, softMax, type Field, type Ray, type SurfacePoint } from './surface';

/** 掃掠路上的一站：位置與斷面的兩個軸（單位長、互相垂直）；a × b 朝路的前方。 */
export interface Station {
  readonly at: Point;
  readonly a: Point;
  readonly b: Point;
}

/** 斷面的一個角：[a, b, 圓角半徑]。 */
export type SectionCorner = readonly [aM: number, bM: number, roundM?: number];

/** 斷面上的點與法線；角是尖的就放兩點。 */
export interface SectionPoint {
  readonly a: number;
  readonly b: number;
  readonly na: number;
  readonly nb: number;
}

/** 沿一串點走的路；斷面的 b 軸盡量朝 up，a 軸就在旁邊。 */
export function pathOf(points: readonly Point[], up: Point): Station[] {
  return points.map((at, i) => {
    const before = points[Math.max(i - 1, 0)]!;
    const after = points[Math.min(i + 1, points.length - 1)]!;
    const ahead = new Vector3(
      after[0] - before[0],
      after[1] - before[1],
      after[2] - before[2],
    ).normalize();
    const a = new Vector3(...up).cross(ahead).normalize();
    return { at, a: a.toArray(), b: ahead.cross(a).toArray() };
  });
}

/** 圓的斷面；inward = 管子的內壁。 */
export function circle(radiusM: number, count: number, inward = false): SectionPoint[] {
  const way = inward ? -1 : 1;
  return Array.from({ length: count + 1 }, (_, i) => {
    const angle = (way * 2 * Math.PI * i) / count;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    return { a: radiusM * cos, b: radiusM * sin, na: way * cos, nb: way * sin };
  });
}

/** 斷面（逆時針的折線）磨好圓角、配好法線。steps 是一個圓角切幾段，0 是不磨。 */
export function section(
  corners: readonly SectionCorner[],
  closed: boolean,
  steps: number,
): SectionPoint[] {
  const count = corners.length;
  const points: SectionPoint[] = [];
  const direction = (i: number): readonly [number, number] => {
    const [a0, b0] = corners[(i + count) % count]!;
    const [a1, b1] = corners[(i + 1) % count]!;
    const long = Math.hypot(a1 - a0, b1 - b0) || 1;
    return [(a1 - a0) / long, (b1 - b0) / long];
  };
  corners.forEach(([a, b, roundM = 0], i) => {
    const isEnd = !closed && (i === 0 || i === count - 1);
    const [inA, inB] = isEnd && i === 0 ? direction(0) : direction(i - 1);
    const [outA, outB] = isEnd && i > 0 ? direction(i - 1) : direction(i);
    const turn = Math.atan2(inA * outB - inB * outA, inA * outA + inB * outB);
    if (isEnd || Math.abs(turn) < 0.02) {
      points.push({ a, b, na: outB, nb: -outA });
      return;
    }
    if (roundM === 0 || steps === 0) {
      points.push({ a, b, na: inB, nb: -inA }, { a, b, na: outB, nb: -outA });
      return;
    }
    const cut = roundM * Math.abs(Math.tan(turn / 2));
    const side = Math.sign(turn);
    // 圓心在角的內側。
    const centreA = a - inA * cut - side * inB * roundM;
    const centreB = b - inB * cut + side * inA * roundM;
    for (let k = 0; k <= steps; k += 1) {
      const angle = (turn * k) / steps;
      const na = inB * Math.cos(angle) + inA * Math.sin(angle);
      const nb = -inA * Math.cos(angle) + inB * Math.sin(angle);
      points.push({
        a: centreA + side * roundM * na,
        b: centreB + side * roundM * nb,
        na,
        nb,
      });
    }
  });
  if (closed) {
    points.push(points[0]!);
  }
  return points;
}

/** 圓角矩形的斷面：沿 a 寬 widthM、沿 b 高 heightM，底邊在 b = 0。 */
export function slab(
  widthM: number,
  heightM: number,
  roundM: number,
  steps: number,
): SectionPoint[] {
  return section(
    [
      [-widthM / 2, 0, roundM],
      [widthM / 2, 0, roundM],
      [widthM / 2, heightM, roundM],
      [-widthM / 2, heightM, roundM],
    ],
    true,
    steps,
  );
}

/** 斷面沿路掃過去；capped 時兩頭封起來。shapeAt 可以讓每一站的斷面不同（點數要一樣）。 */
export function sweep(
  bucket: Bucket,
  path: readonly Station[],
  shapeAt: (index: number) => readonly SectionPoint[],
  capped = false,
): void {
  const place = ({ at, a, b }: Station, p: SectionPoint): number =>
    bucket.vertex(
      at[0] + a[0] * p.a + b[0] * p.b,
      at[1] + a[1] * p.a + b[1] * p.b,
      at[2] + a[2] * p.a + b[2] * p.b,
      a[0] * p.na + b[0] * p.nb,
      a[1] * p.na + b[1] * p.nb,
      a[2] * p.na + b[2] * p.nb,
    );
  const rows = path.map((station, i) => shapeAt(i).map((p) => place(station, p)));
  for (let i = 0; i + 1 < rows.length; i += 1) {
    const row = rows[i]!;
    const next = rows[i + 1]!;
    for (let k = 0; k + 1 < row.length; k += 1) {
      bucket.quad(row[k]!, row[k + 1]!, next[k + 1]!, next[k]!);
    }
  }
  if (capped) {
    cap(bucket, path[0]!, shapeAt(0), false);
    cap(bucket, path.at(-1)!, shapeAt(path.length - 1), true);
  }
}

/** 掃掠的端面。 */
export function cap(
  bucket: Bucket,
  { at, a, b }: Station,
  shape: readonly SectionPoint[],
  ahead: boolean,
): void {
  const ring = shape.filter((p, i) => {
    const before = shape[(i + shape.length - 1) % shape.length]!;
    return Math.hypot(p.a - before.a, p.b - before.b) > 1e-6;
  });
  const faces = ShapeUtils.triangulateShape(
    ring.map((p) => new Vector2(p.a, p.b)),
    [],
  );
  const way = ahead ? 1 : -1;
  const normal: Point = [
    (a[1] * b[2] - a[2] * b[1]) * way,
    (a[2] * b[0] - a[0] * b[2]) * way,
    (a[0] * b[1] - a[1] * b[0]) * way,
  ];
  const vertices = ring.map((p) =>
    bucket.vertex(
      at[0] + a[0] * p.a + b[0] * p.b,
      at[1] + a[1] * p.a + b[1] * p.b,
      at[2] + a[2] * p.a + b[2] * p.b,
      ...normal,
    ),
  );
  for (const [i, j, k] of faces as [number, number, number][]) {
    if (ahead) {
      bucket.triangle(vertices[i]!, vertices[j]!, vertices[k]!);
    } else {
      bucket.triangle(vertices[i]!, vertices[k]!, vertices[j]!);
    }
  }
}

/** 立在表面上的圓鈕（鎖頭、雨刷軸）：沿法線凸出 proudM，邊緣磨圓。 */
export function stud(
  bucket: Bucket,
  at: SurfacePoint,
  radiusM: number,
  proudM: number,
  count: number,
): void {
  const along = (byM: number): Point => [
    at.x + at.nx * byM,
    at.y + at.ny * byM,
    at.z + at.nz * byM,
  ];
  const side = Math.abs(at.ny) > 0.7 ? ([0, 0, 1] as const) : ([0, 1, 0] as const);
  const path = pathOf([along(-0.002), along(0.7 * proudM), along(proudM)], side);
  const rings = [radiusM, radiusM, 0.8 * radiusM].map((radius) => circle(radius, count));
  sweep(bucket, path, (i) => rings[i]!);
  cap(bucket, path[2]!, rings[2]!, true);
}

/** 圓角的方塊：中心、半寬、圓角半徑。 */
export function boxField([cx, cy, cz]: Point, [hx, hy, hz]: Point, roundM: number): Field {
  const width = 1.76 * roundM;
  return (x, y, z) =>
    softMax(
      softMax(Math.abs(x - cx) - hx, Math.abs(y - cy) - hy, width),
      Math.abs(z - cz) - hz,
      width,
    );
}

/** 凸的一塊：從中心往六個面打格子狀的射線，碰到 F = 0 為止。half 是大概的半寬，決定格子怎麼分。 */
export function blob(
  bucket: Bucket,
  field: Field,
  centre: Point,
  half: Point,
  steps: number,
): void {
  const ray = new Float64Array(6);
  ray.set(centre);
  for (const axis of [0, 1, 2] as const) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3] as [0 | 1 | 2, 0 | 1 | 2];
    for (const side of [1, -1]) {
      const grid = Array.from({ length: steps + 1 }, (_, i) =>
        Array.from({ length: steps + 1 }, (__, j) => {
          const way = [0, 0, 0];
          way[axis] = side * half[axis];
          way[u] = side * Math.tan((Math.PI / 4) * ((2 * i) / steps - 1)) * half[u];
          way[v] = Math.tan((Math.PI / 4) * ((2 * j) / steps - 1)) * half[v];
          const long = Math.hypot(way[0]!, way[1]!, way[2]!);
          ray.set([way[0]! / long, way[1]! / long, way[2]! / long], 3);
          const reach = cast(field, ray, long);
          const p = settle(
            field,
            centre[0] + reach * ray[3]!,
            centre[1] + reach * ray[4]!,
            centre[2] + reach * ray[5]!,
          );
          return bucket.vertex(p.x, p.y, p.z, p.nx, p.ny, p.nz);
        }),
      );
      for (let i = 0; i < steps; i += 1) {
        for (let j = 0; j < steps; j += 1) {
          bucket.quad(grid[i]![j]!, grid[i + 1]![j]!, grid[i + 1]![j + 1]!, grid[i]![j + 1]!);
        }
      }
    }
  }
}

/**
 * 後面是平的、前面凸的殼（後視鏡）：從殼裡的 hub 往外打射線，繞著前後軸轉 turns 條，每一條停在 rings 那幾圈：
 * 0 是正後方、1 是後緣（z = edgeZM，落在那裡的圓角上）、2 是正前方。剛好有一圈順著後緣走，稜線的反光才不會變成鋸齒。
 */
export function pod(
  bucket: Bucket,
  field: Field,
  hub: Point,
  edgeZM: number,
  turns: number,
  rings: readonly number[],
): void {
  const ray: Ray = new Float64Array(6);
  const hit = (z: number, turn: number, tilt: number): SurfacePoint => {
    const flat = Math.sin(tilt);
    ray.set([hub[0], hub[1], z, flat * Math.cos(turn), flat * Math.sin(turn), Math.cos(tilt)]);
    const reach = cast(field, ray, 0.05);
    return settle(
      field,
      hub[0] + reach * ray[3]!,
      hub[1] + reach * ray[4]!,
      z + reach * ray[5]!,
    );
  };
  const grid = Array.from({ length: turns + 1 }, (_, i) => {
    const turn = (2 * Math.PI * i) / turns;
    const edge = hit(edgeZM, turn, Math.PI / 2);
    const rim = Math.atan2(Math.hypot(edge.x - hub[0], edge.y - hub[1]), edge.z - hub[2]);
    return rings.map((ring) => {
      const tilt = ring < 1 ? rim * ring : rim + (Math.PI - rim) * (ring - 1);
      const p = hit(hub[2], turn, tilt);
      return bucket.vertex(p.x, p.y, p.z, p.nx, p.ny, p.nz);
    });
  });
  for (let i = 0; i < turns; i += 1) {
    const [here, next] = [grid[i]!, grid[i + 1]!];
    for (let k = 0; k + 1 < rings.length; k += 1) {
      bucket.quad(here[k]!, here[k + 1]!, next[k + 1]!, next[k]!);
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
