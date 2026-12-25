// 車艙的零件由這幾種形狀組成：倒角的方塊、軟墊、沿路徑的管子、貼在曲面上的凸板。
import { Euler, Matrix4, ShapeUtils, Vector2, Vector3 } from 'three';
import type { Point3 } from '../facetBuilder';
import { PartMesh, turn, type Look } from './partMesh';

/** 曲面：正對著它看，u 往右、v 往上（公尺）；朝外的方向是 ∂u × ∂v。 */
export type Surface = (u: number, v: number) => Point3;

/** 擺放：先轉（弧度，YXZ）再移到 [x, y, z]。 */
export const place = (at: Point3, turnX = 0, turnY = 0, turnZ = 0): Matrix4 =>
  new Matrix4().makeRotationFromEuler(new Euler(turnX, turnY, turnZ, 'YXZ')).setPosition(...at);

/** 倒角的方塊，中心在原點。每個角有三個頂點、各屬於一個面；斜邊的法線由兩面內插，看起來就是圓角。 */
export function bevelBox(size: Point3, bevel: number, surface: Look, open = 1): PartMesh {
  const mesh = new PartMesh();
  const axes = [0, 1, 2] as const;
  const sign = (corner: number, axis: number): number => ((corner >> axis) & 1) * 2 - 1;
  for (let corner = 0; corner < 8; corner += 1) {
    for (const face of axes) {
      const along = (axis: 0 | 1 | 2): number =>
        sign(corner, axis) * (size[axis] / 2 - (axis === face ? 0 : bevel));
      const toward = (axis: number): number => (axis === face ? sign(corner, axis) : 0);
      mesh.vertex([along(0), along(1), along(2)], [toward(0), toward(1), toward(2)], surface, open);
    }
    const [a, b, c] = [corner * 3, corner * 3 + 1, corner * 3 + 2];
    if (sign(corner, 0) * sign(corner, 1) * sign(corner, 2) > 0) {
      mesh.triangle(a, b, c);
    } else {
      mesh.triangle(a, c, b);
    }
  }
  for (const a of axes) {
    const [b, c] = [(a + 1) % 3, (a + 2) % 3];
    for (const [first, second] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      // 面 a 與面 b 之間的斜邊，沿著 c。
      const near = (first << a) | (second << b);
      const far = near | (1 << c);
      const [left, right] = first === second ? [a, b] : [b, a];
      mesh.quad(near * 3 + left, near * 3 + right, far * 3 + left, far * 3 + right);
    }
    for (const side of [0, 1]) {
      const base = side << a;
      const [left, right] = side === 1 ? [0, 1 << b] : [1 << b, 0];
      const up = 1 << c;
      mesh.quad((base | left) * 3 + a, (base | right) * 3 + a, (base | left | up) * 3 + a, (base | right | up) * 3 + a);
    }
  }
  return mesh;
}

/** 圓角矩形（超橢圓）的外框，逆時針；power 2 是橢圓，越大越方。 */
export function outline(halfWidth: number, halfHeight: number, power: number, count: number): (readonly [number, number])[] {
  const bend = (value: number): number => Math.sign(value) * Math.abs(value) ** (2 / power);
  return turn(count, Math.PI / count).map((angle) => [halfWidth * bend(Math.cos(angle)), halfHeight * bend(Math.sin(angle))]);
}

/** 封口：把一圈點蓋起來。要接近平面，凹的（椅墊兩側鼓起來的斷面）也行。 */
export function cap(mesh: PartMesh, ring: readonly Point3[], surface: Look, outward: Point3, open = 1): void {
  const ids = ring.map((point) => mesh.vertex(point, outward, surface, open));
  // 攤在正對著看的平面上切三角形，切出來的都是逆時針。
  const out = new Vector3(...outward);
  const right = (Math.abs(out.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)).cross(out);
  const up = out.clone().cross(right);
  const flat = ring.map((point) => new Vector3(...point)).map((point) => new Vector2(point.dot(right), point.dot(up)));
  for (const [a = 0, b = 0, c = 0] of ShapeUtils.triangulateShape(flat, [])) {
    mesh.triangle(ids[a] ?? 0, ids[b] ?? 0, ids[c] ?? 0);
  }
}

/** 軟墊：邊角都是圓的一塊，中心在原點；round 是邊緣的圓角，steps = [繞著 X 軸幾點, 兩端的圓角幾段]。 */
export function pillow(
  [w, h, d]: Point3,
  round: number,
  surface: Look,
  { steps = [14, 2], power = 3.4, open = 1 }: { readonly steps?: readonly [number, number]; readonly power?: number; readonly open?: number } = {},
): PartMesh {
  const mesh = new PartMesh();
  const [around, ends] = steps;
  const bends = Array.from({ length: ends + 1 }, (_, index) => (Math.PI / 2) * (index / ends));
  const stations = [
    ...bends.map((bend) => [-w / 2 + round * (1 - Math.sin(bend)), round * (1 - Math.cos(bend))] as const).reverse(),
    ...bends.map((bend) => [w / 2 - round * (1 - Math.sin(bend)), round * (1 - Math.cos(bend))] as const),
  ];
  // 由左端到右端；inset 是這一站的斷面往內縮多少。
  const rows = [...stations]
    .sort((a, b) => a[0] - b[0])
    .map(([x, inset]) => outline(d / 2 - inset, h / 2 - inset, power, around).map(([z, y]): Point3 => [x, y, z]));
  mesh.grid(rows, surface, { closed: true, open });
  const [left, right] = [rows[0], rows[rows.length - 1]];
  if (left !== undefined && right !== undefined) {
    cap(mesh, left, surface, [-1, 0, 0], open);
    cap(mesh, right, surface, [1, 0, 0], open);
  }
  return mesh;
}

/** 沿路徑的管子，兩端封口。across 給定時是扁的帶子：寬沿 across、厚是寬的 thin 倍。 */
export function tube(
  mesh: PartMesh,
  path: readonly Point3[],
  radius: number | ((step: number) => number),
  sides: number,
  surface: Look,
  { across, thin = 1, open = 1 }: { readonly across?: Point3; readonly thin?: number; readonly open?: number } = {},
): void {
  const points = path.map((point) => new Vector3(...point));
  const reference = new Vector3(...(across ?? [0.31, 0.2, 0.93]));
  const rings = points.map((point, index) => {
    const along = new Vector3().subVectors(points[index + 1] ?? point, points[index - 1] ?? point).normalize();
    const wide = reference.clone().addScaledVector(along, -reference.dot(along)).normalize();
    const deep = new Vector3().crossVectors(along, wide);
    const size = typeof radius === 'number' ? radius : radius(index);
    return turn(sides, Math.PI / sides).map((angle): Point3 => {
      const [a, b] = [size * Math.cos(angle), size * thin * Math.sin(angle)];
      return [
        point.x + wide.x * a + deep.x * b,
        point.y + wide.y * a + deep.y * b,
        point.z + wide.z * a + deep.z * b,
      ];
    });
  });
  mesh.grid(rings, surface, { closed: true, open });
  const ends = [
    [rings[0], points[0], points[1]],
    [rings[rings.length - 1], points[points.length - 1], points[points.length - 2]],
  ] as const;
  for (const [ring, end, before] of ends) {
    if (ring !== undefined && end !== undefined && before !== undefined) {
      const out = new Vector3().subVectors(end, before).normalize();
      cap(mesh, ring, surface, [out.x, out.y, out.z], open);
    }
  }
}

export interface TileOptions {
  /** 比曲面高多少、邊緣的倒角、側壁往下多深（預設剛好回到曲面）。 */
  readonly raise?: number;
  readonly bevel?: number;
  readonly skirt?: number;
  /** 沿 u、v 分幾段（曲面彎的時候才要多）。 */
  readonly steps?: readonly [number, number];
  readonly open?: number;
}

/** 貼在曲面上的一塊凸板（飾板、手套箱蓋、按鈕、出風口的框）：[u0, u1, v0, v1]。 */
export function tile(
  mesh: PartMesh,
  surface: Surface,
  [u0, u1, v0, v1]: readonly [number, number, number, number],
  finish: Look,
  { raise = 0.003, bevel = 0.0025, skirt = raise + 0.001, steps = [1, 1], open = 1 }: TileOptions = {},
): void {
  /** 一個方向上的格線：[位置, 高度]。側壁比倒角深的時候，外框多一圈。 */
  const lines = (from: number, to: number, count: number): (readonly [number, number])[] => {
    const inner = Array.from({ length: count + 1 }, (_, index) => {
      const at = from + bevel + ((to - from - 2 * bevel) * index) / count;
      return [at, raise] as const;
    });
    const rim = skirt > bevel + 0.0015 ? [[from, raise - bevel] as const] : [];
    const rimEnd = rim.length > 0 ? [[to, raise - bevel] as const] : [];
    return [[from, raise - skirt], ...rim, ...inner, ...rimEnd, [to, raise - skirt]];
  };
  const [us, vs] = [lines(u0, u1, steps[0]), lines(v0, v1, steps[1])];
  const probe = 0.002;
  const du = new Vector3();
  const dv = new Vector3();
  const normalAt = (u: number, v: number): Vector3 => {
    const [right, left, up, down] = [surface(u + probe, v), surface(u - probe, v), surface(u, v + probe), surface(u, v - probe)];
    du.set(right[0] - left[0], right[1] - left[1], right[2] - left[2]);
    dv.set(up[0] - down[0], up[1] - down[1], up[2] - down[2]);
    return new Vector3().crossVectors(du, dv).normalize();
  };
  const facing = normalAt((u0 + u1) / 2, (v0 + v1) / 2);
  // 不分段的小塊幾乎是平的，整塊用同一個方向。
  const flat = steps[0] * steps[1] === 1;
  const rows = vs.map(([v, hv]) =>
    us.map(([u, hu]): Point3 => {
      const [x, y, z] = surface(u, v);
      const normal = flat ? facing : normalAt(u, v);
      const height = Math.min(hu, hv);
      return [x + normal.x * height, y + normal.y * height, z + normal.z * height];
    }),
  );
  mesh.grid(rows, finish, { outward: [facing.x, facing.y, facing.z], open });
}

/** 沿曲線把轉角磨圓的折線：每個轉角 [a, b, 半徑]，頭尾的半徑不用。回傳固定數目的點，不同斷面才接得起來。 */
export function roundPath(corners: readonly (readonly [number, number, number])[], steps: number): (readonly [number, number])[] {
  return corners.flatMap(([a, b, radius], index): (readonly [number, number])[] => {
    const [before, after] = [corners[index - 1], corners[index + 1]];
    if (before === undefined || after === undefined) {
      return [[a, b]];
    }
    const arm = ([toA, toB]: readonly [number, number, number]): readonly [number, number] => {
      const length = Math.max(Math.hypot(toA - a, toB - b), 1e-6);
      const reach = Math.min(radius, 0.48 * length) / length;
      return [(toA - a) * reach, (toB - b) * reach];
    };
    const [from, to] = [arm(before), arm(after)];
    return Array.from({ length: steps + 1 }, (_, step) => {
      const t = step / steps;
      const [p, q] = [(1 - t) ** 2, t * t];
      return [a + from[0] * p + to[0] * q, b + from[1] * p + to[1] * q] as const;
    });
  });
}
