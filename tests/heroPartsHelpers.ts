// 跑車的輪子與車艙的測試共用的小工具。
import { Mesh, ShaderLib, Vector3, type BufferGeometry, type Material, type Object3D } from 'three';
import { expect } from 'vitest';

/** 底下所有的網格（世界矩陣已更新）。 */
export function meshesOf(root: Object3D): Mesh[] {
  const meshes: Mesh[] = [];
  root.updateMatrixWorld(true);
  root.traverse((object) => {
    if (object instanceof Mesh) {
      meshes.push(object);
    }
  });
  return meshes;
}

export function meshNamed(root: Object3D, name: string): Mesh {
  const mesh = root.getObjectByName(name);
  if (!(mesh instanceof Mesh)) {
    throw new Error(`沒有 ${name}`);
  }
  return mesh;
}

export function triangleCount(root: Object3D): number {
  return meshesOf(root).reduce((sum, { geometry }) => sum + (geometry.getIndex()?.count ?? 0) / 3, 0);
}

/** 位置是有限的數字、法線是單位長、索引在範圍內、三角形的正面朝著法線（反過來的從外面看是破洞）。 */
export function expectCleanGeometry(geometry: BufferGeometry): void {
  const [position, normal] = [geometry.getAttribute('position'), geometry.getAttribute('normal')];
  expect(position.count).toBeGreaterThan(0);
  expect(normal.count).toBe(position.count);
  expect(Array.from(position.array).every(Number.isFinite)).toBe(true);
  let worst = 0;
  for (let vertex = 0; vertex < normal.count; vertex += 1) {
    const length = Math.hypot(normal.getX(vertex), normal.getY(vertex), normal.getZ(vertex));
    worst = Math.max(worst, Math.abs(length - 1));
  }
  expect(worst).toBeLessThan(1e-3);
  const index = Array.from(geometry.getIndex()?.array ?? []);
  expect(index.length).toBeGreaterThan(0);
  expect(index.every((vertex) => vertex >= 0 && vertex < position.count)).toBe(true);
  let turnedM2 = 0;
  for (let at = 0; at < index.length; at += 3) {
    const corners = index.slice(at, at + 3);
    const [a, b, c] = corners.map((vertex) => new Vector3().fromBufferAttribute(position, vertex));
    if (a === undefined || b === undefined || c === undefined) {
      throw new Error('索引不是三的倍數');
    }
    const face = b.sub(a).cross(c.sub(a));
    const facing = corners.reduce((sum, vertex) => sum + face.dot(new Vector3().fromBufferAttribute(normal, vertex)), 0);
    turnedM2 += facing < 0 ? face.length() / 2 : 0;
  }
  // 5 mm² 以內看不出來。
  expect(turnedM2).toBeLessThan(5e-6);
}

/** 兩次做出來的東西每個頂點都一樣。 */
export function expectSameGeometry(first: Object3D, second: Object3D): void {
  const [a, b] = [meshesOf(first), meshesOf(second)];
  expect(b.map(({ name }) => name)).toEqual(a.map(({ name }) => name));
  a.forEach(({ geometry }, index) => {
    const other = b[index]?.geometry.getAttribute('position').array ?? [];
    const own = geometry.getAttribute('position').array;
    expect(other.length).toBe(own.length);
    expect(own.every((value, at) => value === other[at])).toBe(true);
  });
}

/** 把材質改過的著色器做出來；插入點對不上這一版 three 就會丟錯。 */
export function compiled(material: Material): {
  readonly vertexShader: string;
  readonly fragmentShader: string;
  readonly uniforms: Readonly<Record<string, { readonly value: unknown }>>;
} {
  const { vertexShader, fragmentShader } = ShaderLib.physical;
  const shader = { vertexShader, fragmentShader, uniforms: {}, defines: {} };
  material.onBeforeCompile(shader as never, undefined as never);
  return shader;
}
