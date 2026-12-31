// 輕型敞篷車的後視鏡：花苞一樣的殼，往前收小，長在門前角一塊車身色的楔形腳上，中間有一道細縫。
import { Vector3, type Group, type Material } from 'three';
import { createMirrorPair } from './assemble';
import type { Bucket, Point } from './bucket';
import type { SurfaceLine } from './panels';
import { cap, loft } from './parts';
import { fairCurve } from './surface';

/** 殼的中軸（由鏡框往門裡彎的二次曲線）與沿途的半寬、半高：照兩張照片上的外形擬合的。 */
const AXIS = [
  new Vector3(0.7575, 0.8224, -0.3693),
  new Vector3(0.7393, 0.8236, -0.4426),
  new Vector3(0.6715, 0.7759, -0.4664),
] as const;
const halfWidth = fairCurve([[0, 0.0614], [0.25, 0.0648], [0.5, 0.0648], [0.75, 0.057], [1, 0.0456]], 0.2);
const halfHeight = fairCurve([[0, 0.0598], [0.25, 0.0597], [0.5, 0.0583], [0.75, 0.0519], [1, 0.041]], 0.2);
/** 鏡框那一面往後仰；鏡面沒有仰那麼多，沉在框裡。 */
const RIM_WAY = new Vector3(-0.018, 0.4026, 0.9152).normalize();
const GLASS_WAY = new Vector3(-0.1, 0.225, 0.97).normalize();
const GLASS_DEPTH_M = 0.016;
const UP = new Vector3(0, 1, 0);

/** 中軸上 s 那一圈（0 是鏡框、1 是接到腳的縫）：第 0 點朝車頭，往上繞一圈回到原點。sizeBy 是縮放，outM 是順著圈的正面往外推。 */
function ring(s: number, count: number, sizeBy = 1, outM = 0): Point[] {
  const [a, b, c] = AXIS;
  const at = a.clone().multiplyScalar((1 - s) ** 2).addScaledVector(b, 2 * s * (1 - s)).addScaledVector(c, s * s);
  const along = b.clone().sub(a).multiplyScalar(s - 1).addScaledVector(c.clone().sub(b), -s).normalize();
  const way = RIM_WAY.clone().lerp(along, Math.min(s / 0.35, 1)).normalize();
  const side = UP.clone().cross(way).normalize();
  const up = way.clone().cross(side);
  const power = 2.7 - 0.6 * s;
  return Array.from({ length: count + 1 }, (_, i) => {
    const angle = (2 * Math.PI * i) / count;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const reach = sizeBy / (Math.abs(cos) ** power + Math.abs(sin) ** power) ** (1 / power);
    return at
      .clone()
      .addScaledVector(side, reach * cos * halfWidth(s))
      .addScaledVector(up, reach * sin * halfHeight(s))
      .addScaledVector(way, outM)
      .toArray();
  });
}

const outward = ([x, y, z]: Point): Point => {
  const centre = AXIS[1];
  return [x - centre.x + 0.02, y - centre.y, z - centre.z];
};

/** 兩邊的殼與鏡面。 */
export function createKeiroadsterMirrors(shell: Material, fine: boolean): Group[] {
  const count = fine ? 32 : 12;
  const at: Point = AXIS[0].toArray();
  const local = (points: readonly Point[]): Point[] => points.map(([x, y, z]) => [x, y - at[1], z - at[2]]);
  const stations = fine ? [0.985, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1, 0] : [0.985, 0.7, 0.4, 0.15, 0];
  // 鏡框：外緣磨圓，往裡翻進去到鏡面後面。
  const rim = fine ? ([[0.985, 0.003], [0.95, 0.0045], [0.915, 0.003], [0.9, -0.003], [0.89, -0.036]] as const) : ([[0.9, 0.002], [0.9, 0.002], [0.89, -0.036]] as const);
  return createMirrorPair(at, shell, (parts) => {
    loft(parts.of('shell'), [...stations.map((s) => local(ring(s, count))), ...rim.map(([size, outM]) => local(ring(0, count, size, outM)))], ([x, y, z]) => outward([x, y + at[1], z + at[2]]));
    const side = UP.clone().cross(GLASS_WAY).normalize();
    const up = GLASS_WAY.clone().cross(side);
    const pane = Array.from({ length: count }, (_, i) => {
      const angle = (2 * Math.PI * i) / count;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const reach = 0.93 / (Math.abs(cos) ** 2.7 + Math.abs(sin) ** 2.7) ** (1 / 2.7);
      return { a: reach * cos * halfWidth(0), b: reach * sin * halfHeight(0), na: 0, nb: 0 };
    });
    cap(parts.of('glass'), { at: [at[0], -GLASS_DEPTH_M * RIM_WAY.y, -GLASS_DEPTH_M * RIM_WAY.z], a: side.toArray(), b: up.toArray() }, pane, true);
  });
}

/**
 * 楔形的腳：前面和翼子板齊平（gapEdge 是門縫，由上往下），往後鼓起來接到殼的縫。
 * 一整圈的管子，靠車身的那一半埋在門裡。
 */
export function buildMirrorFoot(paint: Bucket, dark: Bucket, gapEdge: SurfaceLine, fine: boolean): void {
  const count = fine ? 32 : 16;
  const rear = ring(1, count);
  const ahead = ring(0.9, count);
  const front = rear.map((_, i): { at: Vector3; way: Vector3 } => {
    const angle = (2 * Math.PI * i) / count;
    // 朝前的那一半沿著門縫由上到下；另一半往車裡沉。
    const share = (1 - Math.sin(angle)) / 2;
    const along = share * (gapEdge.length - 1);
    const [from, to] = [gapEdge[Math.floor(along)]!, gapEdge[Math.ceil(along)]!];
    const p = new Vector3(from.x, from.y, from.z).lerp(new Vector3(to.x, to.y, to.z), along % 1);
    const hidden = Math.max(-Math.cos(angle), 0);
    return {
      at: new Vector3(p.x - 0.05 * hidden, p.y - 0.01 * hidden, p.z + 0.002 + 0.02 * hidden),
      way: new Vector3(0.02, 0, 0.17),
    };
  });
  const steps = fine ? 10 : 6;
  const rows = Array.from({ length: steps + 1 }, (_, k) =>
    front.map(({ at, way }, i): Point => {
      const t = k / steps;
      const end = new Vector3(...rear[i]!);
      const arrive = new Vector3(...ahead[i]!).sub(end).multiplyScalar(6);
      const [h0, h1] = [2 * t ** 3 - 3 * t ** 2 + 1, t ** 3 - 2 * t ** 2 + t];
      return at
        .clone()
        .multiplyScalar(h0)
        .addScaledVector(way, h1)
        .addScaledVector(end, 1 - h0)
        .addScaledVector(arrive, t ** 3 - t ** 2)
        .toArray();
    }),
  );
  const facing = ([x, y]: Point): Point => [x - 0.62, y - 0.755, 0];
  loft(paint, rows, facing);
  // 縫裡一圈黑的，才不會從縫看穿到路面。
  loft(dark, [ring(1.02, count, 0.94), ring(0.96, count, 0.94)], facing);
}
