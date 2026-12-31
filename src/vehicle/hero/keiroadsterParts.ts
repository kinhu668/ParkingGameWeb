// 輕型敞篷車自己的工具：從車身裡的一點往外看的圖表、保險桿的口子往車裡挖的四壁。
import { Vector3 } from 'three';
import type { Bucket, Point } from './bucket';
import { HALF_GAP_M, type FlatKnot, type Loop, type Skin } from './panels';
import type { Chart } from './surface';

/**
 * 從車身裡的一點（eye，在中線上）往四面看出去的圖表：引擎蓋連著兩邊的翼子板是一整塊，
 * 車頭、上面、側面都要大致正對著射線。平面座標在 axis 方向 reachM 遠的平面上，中線才還是一條直線。
 */
export function domeChart(eye: Point, axis: Point, reachM: number): Chart {
  const ahead = new Vector3(...axis).normalize();
  const right = new Vector3(0, 1, 0).cross(ahead).normalize();
  const up = ahead.clone().cross(right);
  const way = new Vector3();
  return {
    reachM,
    ray: (u, v, out) => {
      out.set(eye);
      way
        .copy(ahead)
        .addScaledVector(right, u / reachM)
        .addScaledVector(up, v / reachM)
        .normalize()
        .toArray(out, 3);
    },
    flat: (x, y, z) => {
      way.set(x - eye[0], y - eye[1], z - eye[2]);
      const far = way.dot(ahead) / reachM;
      return [way.dot(right) / far, way.dot(up) / far];
    },
  };
}

/**
 * 保險桿的口子往車裡挖：四壁從鈑金折邊的尾端（fromM 深、退半條縫）到 floor 那片面，
 * 口子上的 (x, y) 到了底變成 shrink(x, y)：下緣往上斜、兩端往裡斜。傳回底的那一圈，裡面的東西照著它放。
 */
export function tunnel(
  wall: Bucket,
  opening: Loop,
  fromM: number,
  floor: Skin,
  view: Chart,
  shrink: (x: number, y: number) => FlatKnot,
): Loop {
  const rim = opening.map(({ at, inX, inY, inZ }): Point => [
    at.x - inX * HALF_GAP_M - at.nx * fromM,
    at.y - inY * HALF_GAP_M - at.ny * fromM,
    at.z - inZ * HALF_GAP_M - at.nz * fromM,
  ]);
  const back = opening.map((edge) => ({ ...edge, at: floor.spot(view, ...shrink(edge.at.x, edge.at.y)) }));
  rim.forEach((from, i) => {
    const next = (i + 1) % rim.length;
    const to = rim[next]!;
    if (from[0] > 1e-6 || to[0] > 1e-6) {
      const [near, far] = [back[i]!.at, back[next]!.at];
      wall.flat(from, to, [far.x, far.y, far.z], [near.x, near.y, near.z]);
    }
  });
  return back;
}
