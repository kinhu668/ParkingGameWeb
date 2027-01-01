// 模型零件的共用形狀：盒、圓柱、橫躺的圓柱、細桿、球，都帶頂點顏色。
// 單位是英尺；assemble 把整個模型合成一個幾何並換成公尺。本地 X = 橫向、−Z = 前方（與車的模型相同）。
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng';
import { ftToM } from '../core/units';
import { tinted } from './lotProps';

// ── 零件（單位：英尺；最後整個模型一起換成公尺）──────────────────────────

/** 盒子：寬（X）、高、長（Z），中心在 (x, z)、底面在 y。 */
export function box(
  width: number,
  height: number,
  length: number,
  x: number,
  y: number,
  z: number,
  color: number,
): BufferGeometry {
  return tinted(new BoxGeometry(width, height, length).translate(x, y + height / 2, z), color);
}

/** 盒子，用兩端的座標給。 */
export function block(
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  color: number,
): BufferGeometry {
  return box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, y0, (z0 + z1) / 2, color);
}

/** BoxGeometry 六個面的索引順序（每面 6 個索引）；front 是 +Z。 */
const BOX_FACES = ['right', 'left', 'up', 'down', 'front', 'back'] as const;
export type BoxFace = (typeof BOX_FACES)[number];

/** 盒子（box、block、bar）只留列出來的面：貼著牆的、埋在別的東西裡的面不必畫。bar 的兩端是 front 與 back。 */
export function only(geometry: BufferGeometry, ...kept: readonly BoxFace[]): BufferGeometry {
  const index = geometry.getIndex();
  return index === null
    ? geometry
    : geometry.setIndex(
        kept.flatMap((face) => Array.from({ length: 6 }, (_, corner) => index.getX(BOX_FACES.indexOf(face) * 6 + corner))),
      );
}

/** 直立的圓柱（可以上下不同半徑），底面在 y。 */
export function cylinder(
  topRadius: number,
  bottomRadius: number,
  height: number,
  x: number,
  y: number,
  z: number,
  color: number,
  segments = 12,
): BufferGeometry {
  return tinted(
    new CylinderGeometry(topRadius, bottomRadius, height, segments).translate(x, y + height / 2, z),
    color,
  );
}

/** 橫躺的圓柱（軸沿 X）：輪子、郵筒的圓頂。中心在 (x, y, z)。 */
export function roller(radius: number, width: number, x: number, y: number, z: number, color: number): BufferGeometry {
  return tinted(
    new CylinderGeometry(radius, radius, width, 12).rotateZ(Math.PI / 2).translate(x, y, z),
    color,
  );
}

export type Point = readonly [number, number, number];

/** 細桿：從 from 到 to 的一根方桿。 */
export function bar(from: Point, to: Point, thickness: number, color: number): BufferGeometry {
  const start = new Vector3(...from);
  const end = new Vector3(...to);
  const direction = end.clone().sub(start);
  const geometry = new BoxGeometry(thickness, thickness, direction.length());
  geometry.applyQuaternion(
    new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), direction.normalize()),
  );
  const middle = start.add(end).multiplyScalar(0.5);
  return tinted(geometry.translate(middle.x, middle.y, middle.z), color);
}

/**
 * 兩點之間的圓桿，兩端可以不一樣粗。
 * @param spare 兩頭各多出多少、不畫端面：彎起來的手腳，關節才不會裂開
 */
export function rod(from: Point, to: Point, startRadius: number, endRadius: number, color: number, sides: number, spare = 0): BufferGeometry {
  const [start, end] = [new Vector3(...from), new Vector3(...to)];
  const axis = end.clone().sub(start);
  const geometry = new CylinderGeometry(endRadius, startRadius, axis.length() + 2 * spare, sides, 1, spare > 0).applyQuaternion(
    new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), axis.normalize()),
  );
  const middle = start.add(end).multiplyScalar(0.5);
  return tinted(geometry.translate(middle.x, middle.y, middle.z), color);
}

/** 一條下垂的電線或鋼索：三角形截面的細管。 */
export function cable(from: Vector3, to: Vector3, radius: number, sag: number, segments: number): BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const along = to.clone().sub(from).normalize();
  const side = along.clone().cross(new Vector3(0, 1, 0)).normalize();
  const up = side.clone().cross(along);
  for (let index = 0; index <= segments; index += 1) {
    const t = index / segments;
    const center = from.clone().lerp(to, t);
    center.y -= 4 * sag * t * (1 - t);
    for (let corner = 0; corner < 3; corner += 1) {
      const angle = (corner / 3) * 2 * Math.PI;
      const point = center.clone().addScaledVector(side, Math.cos(angle) * radius).addScaledVector(up, Math.sin(angle) * radius);
      positions.push(point.x, point.y, point.z);
      if (index < segments) {
        const a = index * 3 + corner;
        const b = index * 3 + ((corner + 1) % 3);
        indices.push(a, a + 3, b, b, a + 3, b + 3);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** 凸多邊形（x, z）從 y0 拉到 y1 的柱體，每一面的法線是平的。 */
export function prism(outline: readonly (readonly [number, number])[], y0: number, y1: number, color: number): BufferGeometry {
  const middleX = outline.reduce((sum, [x]) => sum + x, 0) / outline.length;
  const middleZ = outline.reduce((sum, [, z]) => sum + z, 0) / outline.length;
  const faces: Vector3[][] = outline.map(([x, z], index) => {
    const [nextX, nextZ] = outline[(index + 1) % outline.length] ?? [x, z];
    return [new Vector3(x, y0, z), new Vector3(nextX, y0, nextZ), new Vector3(nextX, y1, nextZ), new Vector3(x, y1, z)];
  });
  faces.push(
    outline.map(([x, z]) => new Vector3(x, y0, z)),
    outline.map(([x, z]) => new Vector3(x, y1, z)),
  );
  return polygons(faces, color, new Vector3(middleX, (y0 + y1) / 2, middleZ));
}

/** 一組凸多邊形面（color 可以每一面不同）。給 inside 時每一面都朝離開它的方向；不給就照頂點的順序（逆時針是正面）。 */
export function polygons(
  faces: readonly (readonly Vector3[])[],
  color: number | readonly number[],
  inside?: Vector3,
): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const paint = new Color();
  for (const [faceIndex, face] of faces.entries()) {
    const [a, b, c] = face;
    if (a === undefined || b === undefined || c === undefined) {
      continue;
    }
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    const flipped = inside !== undefined && normal.dot(a.clone().sub(inside)) < 0;
    if (flipped) {
      normal.negate();
    }
    const first = positions.length / 3;
    paint.setHex(typeof color === 'number' ? color : (color[faceIndex] ?? 0xffffff));
    for (const point of face) {
      positions.push(point.x, point.y, point.z);
      normals.push(normal.x, normal.y, normal.z);
      colors.push(paint.r, paint.g, paint.b);
    }
    for (let index = 1; index + 1 < face.length; index += 1) {
      indices.push(first, first + (flipped ? index + 1 : index), first + (flipped ? index : index + 1));
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  geometry.setIndex(indices);
  return geometry;
}

/** 東西向的拱橋：兩端的 x，與橋面在哪裡多高。 */
export interface Arch {
  readonly west: number;
  readonly east: number;
  readonly deckAt: (x: number) => number;
}

export type ArchFace = 'up' | 'down' | 'front' | 'back';

/** 順著拱走的一條方料：在 z0–z1，底面離橋面 low、頂面離橋面 top；只做 faces 那幾面，每一段每一面問一次顏色。 */
export function arched(
  { west, east, deckAt }: Arch,
  [z0, z1]: readonly [number, number],
  [low, top]: readonly [number, number],
  segments: number,
  color: () => number,
  faces: readonly ArchFace[],
): BufferGeometry {
  const at = (index: number, lift: number, z: number): Vector3 => {
    const x = west + ((east - west) * index) / segments;
    return new Vector3(x, deckAt(x) + lift, z);
  };
  const [shapes, colors]: [Vector3[][], number[]] = [[], []];
  for (let a = 0; a < segments; a += 1) {
    const b = a + 1;
    const sides = {
      up: [at(a, top, z1), at(b, top, z1), at(b, top, z0), at(a, top, z0)],
      down: [at(a, low, z0), at(b, low, z0), at(b, low, z1), at(a, low, z1)],
      front: [at(a, low, z1), at(b, low, z1), at(b, top, z1), at(a, top, z1)],
      back: [at(b, low, z0), at(a, low, z0), at(a, top, z0), at(b, top, z0)],
    };
    for (const face of faces) {
      shapes.push(sides[face]);
      colors.push(color());
    }
  }
  return polygons(shapes, colors);
}

/** 朝上的一片地面，跟著南北向的折線起伏；points 是 z 與高度，從南往北。 */
export function strip(x0: number, x1: number, points: readonly (readonly [z: number, y: number])[], color: number): BufferGeometry {
  return polygons(
    points.slice(1).map(([z, y], index) => {
      const [southZ, southY] = points[index] ?? [z, y];
      return [new Vector3(x0, southY, southZ), new Vector3(x1, southY, southZ), new Vector3(x1, y, z), new Vector3(x0, y, z)];
    }),
    color,
  );
}

/**
 * 從 y 往下流的幾道水痕：牆面座標（−Z 朝外），上緣最深、往下淡掉。長短與位置由 seed 決定。
 * @param out 離牆面多遠（要在雨淋板的下緣外面）
 */
export function drips(width: number, y: number, count: number, reach: number, out: number, seed: number): BufferGeometry {
  const rng = createRng(seed);
  const positions = new Float32Array(count * 12);
  const normals = new Float32Array(count * 12);
  const colors = new Float32Array(count * 16);
  const indices: number[] = [];
  for (let drip = 0; drip < count; drip += 1) {
    const x = (rng() - 0.5) * width;
    const half = 0.08 + 0.22 * rng();
    const bottom = y - reach * (0.3 + 0.7 * rng());
    const strength = 0.18 + 0.27 * rng();
    // 順序：右下、左下、左上、右上（從外面看是逆時針）。
    [[x + half * 0.5, bottom, 0], [x - half * 0.5, bottom, 0], [x - half, y, strength], [x + half, y, strength]].forEach(
      ([px = 0, py = 0, alpha = 0], corner) => {
        const vertex = drip * 4 + corner;
        positions.set([px, py, -out], vertex * 3);
        normals.set([0, 0, -1], vertex * 3);
        colors.set([1, 1, 1, alpha], vertex * 4);
      },
    );
    const first = drip * 4;
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(normals, 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 4));
  geometry.setIndex(indices);
  return geometry;
}

/** 顏色乘上明暗。 */
export function shade(color: number, scale: number): number {
  const channel = (shift: number): number => Math.min(255, Math.round(((color >> shift) & 255) * scale)) << shift;
  return channel(16) | channel(8) | channel(0);
}

/** 兩個顏色之間。 */
export const mixed = (from: number, to: number, t: number): number => new Color(from).lerp(new Color(to), t).getHex();

/** 球（灌木）。 */
export function blob(radius: number, x: number, y: number, z: number, color: number): BufferGeometry {
  return tinted(new SphereGeometry(radius, 8, 6).translate(x, y, z), color);
}

export function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

/** 英尺的零件合成一個公尺的幾何。 */
export function assemble(parts: readonly BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries([...parts]);
  const scale = ftToM(1);
  return merged.scale(scale, scale, scale);
}
