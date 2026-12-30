// 衝浪客老休旅車（carSurfer*.ts）的造型工具。這台車有稜有角、鈑金又大又平，不走 carShell.ts 的放樣：
// 一片一片的面板拼起來再焊接，法線依面積加權——大片的鈑金是平的，只有窄窄的圓角在轉。
// 建模約定同其他車款：公尺、車頭朝 −Z、右側 +X、地面 y = 0。
import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { degToRad } from '../core/units';
import type { VehicleDetail } from '../render/quality';
import { pipe } from '../props/tubes';
import { box, merged, normalized } from './carFittings';
import type { Place } from './carModelKit';
import { FacetBuilder, type Outward, type Point3 } from './facetBuilder';

/** 曲面上的二維座標（見 Place）。 */
export type Uv = readonly [number, number];
/** 四個角：左下、右下、右上、左上。 */
export type Quad = readonly [Uv, Uv, Uv, Uv];

export const mix = (from: number, to: number, t: number): number => from + (to - from) * t;

/** 一片網格。 */
export function sheet(rows: readonly (readonly Point3[])[], outward: Outward): BufferGeometry {
  return new FacetBuilder().grid(rows, outward).build();
}

/**
 * 位置相同的頂點焊起來、重算法線：夾角小於 creaseDeg 的面共用法線（依面積加權），更大的是摺線。
 * 收成一條線的三角形丟掉；頂點顏色（有的話）留著。
 */
export function softened(geometry: BufferGeometry, creaseDeg: number): BufferGeometry {
  const flat = geometry.toNonIndexed();
  const positions = flat.getAttribute('position');
  const colors = flat.getAttribute('color') as BufferAttribute | undefined;
  const at = (vertex: number): Vector3 => new Vector3().fromBufferAttribute(positions, vertex);
  const keyOf = (vertex: number): string =>
    [positions.getX(vertex), positions.getY(vertex), positions.getZ(vertex)].map((value) => Math.round(value * 5000)).join();

  /** 每個面的法線，長度是面積的兩倍；以及碰到每個位置的面。 */
  const faces = new Map<number, { readonly normal: Vector3; readonly unit: Vector3 }>();
  const around = new Map<string, number[]>();
  for (let first = 0; first < positions.count; first += 3) {
    const a = at(first);
    const normal = at(first + 1).sub(a).cross(at(first + 2).sub(a));
    if (normal.length() < 1e-9) {
      continue;
    }
    faces.set(first, { normal, unit: normal.clone().normalize() });
    for (const vertex of [first, first + 1, first + 2]) {
      const key = keyOf(vertex);
      around.set(key, [...(around.get(key) ?? []), first]);
    }
  }

  const minCos = Math.cos(degToRad(creaseDeg));
  const kept = [...faces].flatMap(([first, { unit }]) =>
    [first, first + 1, first + 2].map((vertex) => {
      const sum = new Vector3();
      for (const other of around.get(keyOf(vertex)) ?? []) {
        const face = faces.get(other);
        if (face !== undefined && face.unit.dot(unit) >= minCos) {
          sum.add(face.normal);
        }
      }
      return { vertex, normal: sum.normalize() };
    }),
  );
  const result = new BufferGeometry();
  const fill = (name: string, valuesOf: (corner: (typeof kept)[number]) => number[]): void => {
    result.setAttribute(name, new BufferAttribute(new Float32Array(kept.flatMap(valuesOf)), 3));
  };
  fill('position', ({ vertex }) => at(vertex).toArray());
  fill('normal', ({ normal }) => normal.toArray());
  if (colors !== undefined) {
    fill('color', ({ vertex }) => [colors.getX(vertex), colors.getY(vertex), colors.getZ(vertex)]);
  }
  return mergeVertices(result, 1e-5);
}

/** 給 cargo 分區的頂點顏色：整塊一個顏色，或由位置決定。 */
export function dyed(geometry: BufferGeometry, color: number | ((at: Vector3) => Color)): BufferGeometry {
  const positions = geometry.getAttribute('position');
  const plain = typeof color === 'number' ? new Color(color) : undefined;
  const colors = new Float32Array(positions.count * 3);
  const at = new Vector3();
  for (let vertex = 0; vertex < positions.count; vertex += 1) {
    const own = plain ?? (color as (at: Vector3) => Color)(at.fromBufferAttribute(positions, vertex));
    own.toArray(colors, vertex * 3);
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  return geometry;
}

/** 十二條邊都磨圓的方塊。 */
function softBox(size: Point3, center: Point3, radiusM: number): BufferGeometry {
  const [halfX, halfY, halfZ] = size.map((side) => side / 2) as [number, number, number];
  /** 角 (sx, sy, sz) 上屬於某一面（axis）的那個頂點：那個軸頂到底，另外兩個軸讓出圓角。 */
  const corner = (axis: number, sx: number, sy: number, sz: number): Point3 => [
    center[0] + sx * (halfX - (axis === 0 ? 0 : radiusM)),
    center[1] + sy * (halfY - (axis === 1 ? 0 : radiusM)),
    center[2] + sz * (halfZ - (axis === 2 ? 0 : radiusM)),
  ];
  const builder = new FacetBuilder();
  for (const s of [-1, 1]) {
    // 六個面。
    builder.grid([[corner(0, s, -1, -1), corner(0, s, -1, 1)], [corner(0, s, 1, -1), corner(0, s, 1, 1)]], [s, 0, 0]);
    builder.grid([[corner(1, -1, s, -1), corner(1, -1, s, 1)], [corner(1, 1, s, -1), corner(1, 1, s, 1)]], [0, s, 0]);
    builder.grid([[corner(2, -1, -1, s), corner(2, -1, 1, s)], [corner(2, 1, -1, s), corner(2, 1, 1, s)]], [0, 0, s]);
    for (const t of [-1, 1]) {
      // 十二條邊、八個角。
      builder.grid([[corner(0, s, t, -1), corner(0, s, t, 1)], [corner(1, s, t, -1), corner(1, s, t, 1)]], [s, t, 0]);
      builder.grid([[corner(0, s, -1, t), corner(0, s, 1, t)], [corner(2, s, -1, t), corner(2, s, 1, t)]], [s, 0, t]);
      builder.grid([[corner(1, -1, s, t), corner(1, 1, s, t)], [corner(2, -1, s, t), corner(2, 1, s, t)]], [0, s, t]);
      for (const u of [-1, 1]) {
        builder.grid([[corner(0, s, t, u), corner(1, s, t, u)], [corner(2, s, t, u), corner(2, s, t, u)]], [s, t, u]);
      }
    }
  }
  return softened(builder.build(), 60);
}

/** 順著一串點走的圓管（props/tubes.ts 的 pipe，去掉顏色與貼圖座標）；套在別的東西外面的箍不封兩端。 */
export function tube(points: readonly Point3[], radiusM: number, sides: number, ends: 'capped' | 'open' = 'capped'): BufferGeometry {
  const geometry = pipe(points.map(([x, y, z]): [number, number, number] => [x, y, z]), radiusM, 0, sides, ends);
  geometry.deleteAttribute('color');
  return normalized(geometry);
}

/** 依細分挑方塊：high 的邊磨圓，low 的是直角。 */
export function blockOf(detail: VehicleDetail, size: Point3, center: Point3, radiusM: number): BufferGeometry {
  return detail === 'high' ? softBox(size, center, radiusM) : box(size, center);
}

/** 曲面上某一點，朝外的方向。 */
export function outwardAt(place: Place, [u, v]: Uv): Point3 {
  const [x, y, z] = place(u, v, 0);
  const [outX, outY, outZ] = place(u, v, 1);
  return [outX - x, outY - y, outZ - z];
}

/** 一條路徑往行進方向的左邊偏 byM：轉彎的地方照斜接放寬，寬度才不變。 */
export function offsetPath(path: readonly Uv[], byM: number, closed: boolean): Uv[] {
  const pointAt = (index: number): Uv | undefined => (closed ? path[(index + path.length) % path.length] : path[index]);
  const leftOf = (from: Uv | undefined, to: Uv | undefined): Uv | undefined => {
    if (from === undefined || to === undefined) {
      return undefined;
    }
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    return [-(to[1] - from[1]) / length, (to[0] - from[0]) / length];
  };
  return path.map((point, index) => {
    const before = leftOf(pointAt(index - 1), point);
    const after = leftOf(point, pointAt(index + 1));
    const [ax, ay] = before ?? after ?? [0, 0];
    const [bx, by] = after ?? before ?? [0, 0];
    const share = byM / Math.max(1 + ax * bx + ay * by, 0.6);
    return [point[0] + (ax + bx) * share, point[1] + (ay + by) * share];
  });
}

/**
 * 沿曲面上一條路徑走的飾條：high 中間是平的、兩側斜斜地收回鈑金。low 只有正面那一片，
 * 兩條邊的法線各往自己那一側倒，反光才像一根圓條，不是一片映著地面的黑。
 */
export function moulding(
  detail: VehicleDetail,
  place: Place,
  path: readonly Uv[],
  widthM: number,
  proudM: number,
  closed = false,
): BufferGeometry {
  const row = (across: number, outM: number): Point3[] => {
    const points = offsetPath(path, across * widthM, closed).map(([u, v]) => place(u, v, outM));
    return closed ? [...points, points[0] ?? [0, 0, 0]] : points;
  };
  const outward = outwardAt(place, path[0] ?? [0, 0]);
  if (detail === 'high') {
    return sheet([row(-0.5, -0.002), row(-0.3, proudM), row(0.3, proudM), row(0.5, -0.002)], outward);
  }
  const [lower, upper] = [row(-0.5, proudM), row(0.5, proudM)];
  const strip = sheet([lower, upper], outward);
  const normals = [-0.9, 0.9].flatMap((lean) =>
    lower.flatMap((from, index) => {
      const across = new Vector3(...(upper[index] ?? from)).sub(new Vector3(...from)).normalize();
      return across.multiplyScalar(lean).add(new Vector3(...outward)).normalize().toArray();
    }),
  );
  strip.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  return strip;
}

/** 曲面上凸起來的一塊（門把、護角、徽飾）：底邊貼著曲面，正面往內縮 bevelM。 */
export function boss(place: Place, [u0, v0]: Uv, [u1, v1]: Uv, proudM: number, bevelM: number): BufferGeometry {
  const loop = (insetM: number, outM: number): Point3[] => {
    const [left, right, low, high] = [u0 + insetM, u1 - insetM, v0 + insetM, v1 - insetM];
    return ([[left, low], [right, low], [right, high], [left, high], [left, low]] as const).map(([u, v]) => place(u, v, outM));
  };
  const [a, b, c, d] = loop(bevelM, proudM) as [Point3, Point3, Point3, Point3];
  const outward = outwardAt(place, [u0, v0]);
  const [midX, midY, midZ] = place((u0 + u1) / 2, (v0 + v1) / 2, 0);
  const slopes = sheet([loop(0, -0.002), loop(bevelM, proudM)], (at) => [at.x - midX, at.y - midY, at.z - midZ]);
  return merged([slopes, sheet([[a, b], [d, c]], outward)]);
}

/** 曲面上的一條縫（門縫、尾門）：貼著鈑金的一條深色細帶。 */
export function seam(place: Place, path: readonly Uv[], widthM = 0.008): BufferGeometry {
  return sheet(
    [-0.5, 0.5].map((across) => offsetPath(path, across * widthM, false).map(([u, v]) => place(u, v, 0.004))),
    outwardAt(place, path[0] ?? [0, 0]),
  );
}

/** 每個角往外推 byM（四個角大致是方的）。 */
export function grown(quad: Quad, byM: number): Quad {
  const middle = [0, 1].map((axis) => quad.reduce((sum, corner) => sum + (corner[axis] ?? 0), 0) / 4) as [number, number];
  return quad.map(([u, v]): Uv => [u + Math.sign(u - middle[0]) * byM, v + Math.sign(v - middle[1]) * byM]) as unknown as Quad;
}

/**
 * 圓角四邊形的一圈（逆時針、頭尾相接）：每個角 arc 段，上下兩條長邊各分 columns 段（跟著曲面彎）。
 * 同樣的 arc、columns 畫出來的兩圈，點一一對應。
 */
export function roundedRing(quad: Quad, radiusM: number, arc: number, columns: number): Uv[] {
  /** 從角 from 往角 to 走 radiusM。 */
  const toward = (from: Uv, to: Uv): Uv => {
    const share = radiusM / Math.hypot(to[0] - from[0], to[1] - from[1]);
    return [mix(from[0], to[0], share), mix(from[1], to[1], share)];
  };
  const ring = quad.flatMap((corner, index): Uv[] => {
    const start = toward(corner, quad[(index + 3) % 4] ?? corner);
    const next = quad[(index + 1) % 4] ?? corner;
    const end = toward(corner, next);
    const curve = Array.from({ length: arc + 1 }, (_, step): Uv => {
      const t = step / arc;
      const bend = (axis: 0 | 1): number => (1 - t) ** 2 * start[axis] + 2 * t * (1 - t) * corner[axis] + t ** 2 * end[axis];
      return [bend(0), bend(1)];
    });
    const nextStart = toward(next, corner);
    const between = index % 2 === 0 ? columns - 1 : 0;
    return [
      ...curve,
      ...Array.from({ length: between }, (_, step): Uv => {
        const t = (step + 1) / columns;
        return [mix(end[0], nextStart[0], t), mix(end[1], nextStart[1], t)];
      }),
    ];
  });
  return [...ring, ring[0] ?? [0, 0]];
}

interface WindowSize {
  readonly radiusM: number;
  /** 玻璃比鈑金凹進去多少。 */
  readonly depthM: number;
  readonly arc: number;
  readonly columns: number;
}

/**
 * 鈑金上的一扇窗：cell 是這扇窗分到的鈑金（與隔壁的窗在柱子中間相接），hole 是開口。
 * @returns panel：開口四周的鈑金；bright：開口外緣的亮框；rubber：凹進去的膠條；glass：玻璃
 */
export function createWindow(
  place: Place,
  cell: Quad,
  hole: Quad,
  { radiusM, depthM, arc, columns }: WindowSize,
): Record<'panel' | 'bright' | 'rubber' | 'glass', BufferGeometry> {
  const loop = (quad: Quad, radius: number, outM: number): Point3[] =>
    roundedRing(quad, radius, arc, columns).map(([u, v]) => place(u, v, outM));
  const middle: Uv = [(hole[0][0] + hole[2][0]) / 2, (hole[0][1] + hole[2][1]) / 2];
  const outward = outwardAt(place, middle);
  const [midX, midY, midZ] = place(...middle, 0);
  const inward = (at: Vector3): Point3 => [midX - at.x, midY - at.y, midZ - at.z];
  const brightM = 0.006;
  const pane = grown(hole, 0.004);
  const across = Array.from({ length: columns + 1 }, (_, step) => step / columns);
  return {
    panel: sheet([loop(cell, 1e-4, 0), loop(hole, radiusM, 0)], outward),
    bright: sheet(
      [loop(grown(hole, 0.013), radiusM + 0.01, 0), loop(grown(hole, 0.01), radiusM + 0.008, brightM), loop(hole, radiusM, brightM)],
      outward,
    ),
    rubber: sheet([loop(hole, radiusM, brightM), loop(hole, radiusM, -depthM)], inward),
    glass: sheet(
      ([[pane[0], pane[1]], [pane[3], pane[2]]] as const).map(([from, to]) =>
        across.map((t) => place(mix(from[0], to[0], t), mix(from[1], to[1], t), -depthM)),
      ),
      outward,
    ),
  };
}

/** 右側做好的一片，加上鏡射到左側的那一片（x 變號）。 */
export function bothHalves(rows: readonly (readonly Point3[])[], outward: Point3): BufferGeometry {
  return merged([
    sheet(rows, outward),
    sheet(rows.map((row) => row.map(([x, y, z]): Point3 => [-x, y, z])), [-outward[0], outward[1], outward[2]]),
  ]);
}
