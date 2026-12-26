import { Vector3, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import type { Point } from '../src/props/partShapes';
import { lettering } from '../src/props/signLetters';
import { pipe, strokesOf } from '../src/props/tubes';

const triangles = (geometry: BufferGeometry): number => (geometry.getIndex()?.count ?? 0) / 3;

/** 每個三角形的繞向和它的頂點法線同一邊：管子從外面看得到。 */
function facesOutward(geometry: BufferGeometry): boolean {
  const [positions, normals, index] = [geometry.getAttribute('position'), geometry.getAttribute('normal'), geometry.getIndex()];
  const at = (corner: number): Vector3 => new Vector3().fromBufferAttribute(positions, index?.getX(corner) ?? 0);
  return Array.from({ length: triangles(geometry) }, (_, triangle) => {
    const [a, b, c] = [at(triangle * 3), at(triangle * 3 + 1), at(triangle * 3 + 2)];
    const facing = b.clone().sub(a).cross(c.clone().sub(a));
    const normal = [0, 1, 2].reduce((sum, corner) => sum.add(new Vector3().fromBufferAttribute(normals, index?.getX(triangle * 3 + corner) ?? 0)), new Vector3());
    return facing.dot(normal) > 0;
  }).every(Boolean);
}

const PATHS: Readonly<Record<string, readonly Point[]>> = {
  沿著X: [[0, 0, 0], [4, 0, 0]],
  直立: [[0, 0, 0], [0, 4, 0]],
  沿著Z: [[0, 0, 0], [0, 0, 4]],
  反著Z: [[0, 0, 4], [0, 0, 0]],
  三個方向的彎: [[0, 0, 0], [2, 0, 0], [2, 3, 0], [2, 3, 2], [0, 3, 2]],
};

describe('圓管', () => {
  it.each(Object.entries(PATHS))('%s：每一點離中心線都是半徑，面朝外', (_name, path) => {
    const tube = pipe(path, 0.2, 0xffffff, 6);
    const positions = tube.getAttribute('position');
    path.forEach((center, ring) => {
      for (let side = 0; side < 6; side += 1) {
        expect(new Vector3().fromBufferAttribute(positions, ring * 6 + side).distanceTo(new Vector3(...center))).toBeCloseTo(0.2, 5);
      }
    });
    expect(facesOutward(tube)).toBe(true);
  });

  it('兩端：封起來多兩片，開著的不多，頭尾相接的多一節', () => {
    const square: readonly Point[] = [[0, 0, 0], [2, 0, 0], [2, 2, 0], [0, 2, 0]];
    expect(triangles(pipe(square, 0.1, 0xffffff, 4, 'open'))).toBe(3 * 4 * 2);
    expect(triangles(pipe(square, 0.1, 0xffffff, 4))).toBe(3 * 4 * 2 + 2 * 2);
    expect(triangles(pipe(square, 0.1, 0xffffff, 4, 'joined'))).toBe(4 * 4 * 2);
    expect(facesOutward(pipe(square, 0.1, 0xffffff, 4, 'joined'))).toBe(true);
  });
});

describe('立體字的中心線', () => {
  it('O 是一圈，L 是一筆，中心線都在字裡面', () => {
    const strokes = (text: string): ReturnType<typeof strokesOf> => strokesOf(lettering(text, { x: 0, y: 0, z: 0, height: 1, depth: 0.1, color: 0xffffff }, 'high'), 0.08);
    expect(strokes('O').map(({ closed }) => closed)).toEqual([true]);
    const straight = strokes('L');
    expect(straight.every(({ closed }) => !closed)).toBe(true);
    for (const { y } of straight.flatMap(({ points }) => points)) {
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(1);
    }
  });
});
