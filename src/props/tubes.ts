// 順著一串點走的圓管：霓虹管、電線管、扶手、車架；還有立體字每一筆的中心線（霓虹管走的路）。單位是英尺。
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { tinted } from './lotProps';
import type { Point } from './partShapes';

/** 用頂點、法線與三角形組成網格；這些零件都不貼圖，貼圖座標是 0。 */
export function meshOf(positions: readonly number[], normals: readonly number[], indices: number[], color: number): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.setIndex(indices);
  return tinted(geometry, color);
}

/** 一串點上第 index 點的方向；頭尾只看一邊。 */
export function directionAt(points: readonly Vector3[], index: number, closed: boolean): Vector3 {
  const count = points.length;
  const at = (k: number): Vector3 => points[closed ? (k + count) % count : Math.min(Math.max(k, 0), count - 1)] ?? new Vector3();
  return at(index + 1).clone().sub(at(index - 1)).normalize();
}

/**
 * 順著一串點走的圓管；截面的方向一段一段往前帶，轉彎時不會扭。
 * @param ends 兩端封起來、開著（看不到裡面的地方，省三角形），或頭尾相接成一圈
 */
export function pipe(points: readonly Point[], radius: number, color: number, sides: number, ends: 'capped' | 'open' | 'joined' = 'capped'): BufferGeometry {
  const path = points.map((point) => new Vector3(...point));
  const closed = ends === 'joined';
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const rings: Vector3[][] = [];
  const addRing = (index: number, normalOf: (outward: Vector3) => Vector3): number => {
    const first = positions.length / 3;
    for (const outward of rings[index] ?? []) {
      positions.push(...(path[index] ?? new Vector3()).clone().addScaledVector(outward, radius).toArray());
      normals.push(...normalOf(outward).toArray());
    }
    return first;
  };
  let across = new Vector3(0, 0, 1);
  for (let index = 0; index < path.length; index += 1) {
    const along = directionAt(path, index, closed);
    if (index === 0 && Math.abs(along.z) > 0.9) {
      across = new Vector3(0, 1, 0);
    }
    across = across.clone().addScaledVector(along, -across.dot(along)).normalize();
    const up = along.clone().cross(across);
    rings.push(
      Array.from({ length: sides }, (_, side) => {
        const angle = (side / sides) * Math.PI * 2;
        return across.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle));
      }),
    );
    addRing(index, (outward) => outward);
  }
  for (let index = 0; index < (closed ? path.length : path.length - 1); index += 1) {
    const [a, b] = [index * sides, ((index + 1) % path.length) * sides];
    for (let side = 0; side < sides; side += 1) {
      const next = (side + 1) % sides;
      indices.push(a + side, a + next, b + next, a + side, b + next, b + side);
    }
  }
  for (const [index, sign] of ends === 'capped' ? ([[0, -1], [path.length - 1, 1]] as const) : []) {
    const out = directionAt(path, index, false).multiplyScalar(sign);
    const first = addRing(index, () => out);
    for (let side = 1; side + 1 < sides; side += 1) {
      indices.push(first, first + side + (sign < 0 ? 1 : 0), first + side + (sign < 0 ? 0 : 1));
    }
  }
  return meshOf(positions, normals, indices, color);
}

/** 一筆的中心線；closed 是頭尾相接的一圈（O）。 */
interface Stroke {
  readonly points: Vector3[];
  readonly closed: boolean;
}

/** 立體字每一筆的中心線：正面的一片片四邊形，左右兩邊的中點連起來就是；兩端離筆畫的邊 inset。 */
export function strokesOf(letters: BufferGeometry, inset: number): Stroke[] {
  const positions = letters.getAttribute('position');
  const normals = letters.getAttribute('normal');
  const middle = (a: number, b: number): Vector3 => new Vector3().fromBufferAttribute(positions, a).add(new Vector3().fromBufferAttribute(positions, b)).multiplyScalar(0.5);
  const strokes: Vector3[][] = [];
  for (let corner = 0; corner < positions.count; corner += 4) {
    if (normals.getZ(corner) > 0.9) {
      const [from, to] = [middle(corner, corner + 3), middle(corner + 1, corner + 2)];
      const last = strokes[strokes.length - 1];
      if (last?.[last.length - 1]?.distanceTo(from) === 0) {
        last.push(to);
      } else {
        strokes.push([from, to]);
      }
    }
  }
  const pulled = (end: Vector3, towards: Vector3): Vector3 => end.clone().add(towards.clone().sub(end).setLength(inset));
  return strokes.map((stroke) => {
    const [first, last] = [stroke[0] ?? new Vector3(), stroke[stroke.length - 1] ?? new Vector3()];
    if (first.distanceTo(last) < 0.01) {
      return { points: stroke.slice(1), closed: true };
    }
    return { points: [pulled(first, stroke[1] ?? last), ...stroke.slice(1, -1), pulled(last, stroke[stroke.length - 2] ?? first)], closed: false };
  });
}
