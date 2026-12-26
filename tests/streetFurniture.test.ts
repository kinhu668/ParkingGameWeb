// 街上的設備：每一種的大小、腳踩在地上、頂點沒有壞值、兩種細節的三角形數量；燈亮不亮只差顏色；工地的坑真的看得到。不開 WebGL。
import { Box3, Mesh, MeshBasicMaterial, Vector3, type BufferAttribute, type Group } from 'three';
import { describe, expect, test } from 'vitest';
import { mToFt } from '../src/core/units';
import { createStreetFurniture, FURNITURE_KINDS, type FurnitureKind } from '../src/props/streetFurniture';
import { DRAW_ORDER } from '../src/render/drawOrder';

interface Limits {
  /** 本地座標的範圍（英尺；正面朝 +Z）。 */
  readonly x: readonly [number, number];
  readonly z: readonly [number, number];
  readonly top: number;
  /** 三角形的上限：low、high。 */
  readonly triangles: readonly [number, number];
}

const LIMITS: Readonly<Record<FurnitureKind, Limits>> = {
  meter: { x: [-0.3, 0.3], z: [-0.3, 0.3], top: 4.95, triangles: [120, 420] },
  hydrant: { x: [-0.75, 0.75], z: [-0.75, 0.75], top: 2.6, triangles: [1200, 1200] },
  mailbox: { x: [-0.9, 0.9], z: [-0.9, 0.95], top: 4.3, triangles: [200, 900] },
  bench: { x: [-3, 3], z: [-1, 1], top: 2.8, triangles: [260, 950] },
  litterBin: { x: [-1, 1], z: [-1, 1], top: 3.6, triangles: [200, 800] },
  newsBoxes: { x: [-2.5, 2.5], z: [-0.7, 0.8], top: 4, triangles: [200, 900] },
  bikeRack: { x: [-3, 3], z: [-1, 1], top: 3.6, triangles: [700, 2600] },
  cafeTable: { x: [-2.6, 2.6], z: [-1.2, 1.2], top: 8.3, triangles: [280, 1200] },
  signal: { x: [-15.5, 2.2], z: [-1, 1.8], top: 27.5, triangles: [700, 3000] },
  signalPost: { x: [-1, 2], z: [-1, 1.1], top: 13.7, triangles: [450, 1800] },
  utilityPole: { x: [-4, 4], z: [-1, 2.3], top: 38, triangles: [450, 2150] },
  // z 4.4 是路緣：後面的土堆在人行道上。
  roadWork: { x: [-4, 4.4], z: [-5.6, 9.5], top: 5.3, triangles: [900, 5100] },
  roadWorkSign: { x: [-2, 2], z: [-1.5, 1.5], top: 6.55, triangles: [360, 1000] },
  fullSign: { x: [-4.5, 4.5], z: [-0.45, 0.4], top: 3.6, triangles: [400, 1600] },
  fallenBranch: { x: [-7.5, 7.5], z: [-2.6, 2.6], top: 3, triangles: [950, 5000] },
};

/** 擺的位置決定變化（有沒有陽傘、變壓器）：同一種多擺幾個地方。 */
const PLACES = [0, 7.3, 14.1, 40.2, 77.7, 103.4].map((x) => ({ x, z: 0 }));

const meshesOf = (group: Group): Mesh[] => group.children.filter((child): child is Mesh => child instanceof Mesh);
const trianglesOf = (group: Group): number => meshesOf(group).reduce((sum, { geometry }) => sum + (geometry.index?.count ?? 0) / 3, 0);
const positionsOf = (group: Group): BufferAttribute[] => meshesOf(group).map(({ geometry }) => geometry.getAttribute('position') as BufferAttribute);

/** 正面朝 +Z 擺一件，腳下高 foot；頂點換回以它的腳為原點的英尺。 */
function place(kind: FurnitureKind, detail: 'low' | 'high', { x, z }: { readonly x: number; readonly z: number }, foot = 0) {
  const group = createStreetFurniture([{ kind, x, z, headingDeg: 180 }], { detail, lampsLit: false }, () => foot);
  const points = positionsOf(group).flatMap((position) => Array.from({ length: position.count }, (_, index) => new Vector3().fromBufferAttribute(position, index).multiplyScalar(mToFt(1)).sub(new Vector3(x, 0, z))));
  return { group, points, box: new Box3().setFromPoints(points) };
}

describe.each(FURNITURE_KINDS.map((kind) => [kind, LIMITS[kind]] as const))('%s', (kind, limits) => {
  test.each(['low', 'high'] as const)('%s 的大小、腳下與三角形數量', (detail) => {
    for (const spot of PLACES) {
      const { group, points, box } = place(kind, detail, spot);
      expect(points.every((point) => Number.isFinite(point.x + point.y + point.z))).toBe(true);
      expect(box.min.x).toBeGreaterThan(limits.x[0] - 0.02);
      expect(box.max.x).toBeLessThan(limits.x[1] + 0.02);
      expect(box.min.z).toBeGreaterThan(limits.z[0] - 0.02);
      expect(box.max.z).toBeLessThan(limits.z[1] + 0.02);
      expect(box.max.y).toBeLessThan(limits.top + 0.02);
      // 低於地面的只有工地的坑，而且都在坑口底下。
      const sunk = points.filter((point) => point.y < -0.01);
      expect(kind === 'roadWork' || sunk.length === 0).toBe(true);
      expect(sunk.every((point) => Math.abs(point.x) < 3.8 && Math.abs(point.z) < 2.3 && point.y > -3.7)).toBe(true);
      expect(trianglesOf(group)).toBeLessThanOrEqual(limits.triangles[detail === 'low' ? 0 : 1]);
    }
  });

  test('燈亮不亮只差顏色', () => {
    const [day, night] = [false, true].map((lampsLit) => positionsOf(createStreetFurniture([{ kind, x: 0, z: 0, headingDeg: 180 }], { detail: 'low', lampsLit }, () => 0)));
    expect(night?.map((position) => position.array)).toEqual(day?.map((position) => position.array));
  });
});

test('懸臂號誌：車道上方 15 ft 以下沒有東西', () => {
  const { points } = place('signal', 'high', { x: 0, z: 0 });
  expect(Math.min(...points.filter((point) => point.x < -2.2).map((point) => point.y))).toBeGreaterThan(15);
});

test('工地的洞口只寫深度，排在坑之後、鋪面與路面之前', () => {
  const { group } = place('roadWork', 'low', { x: 0, z: 0 });
  const opening = group.getObjectByName('streetFurniture:openings') as Mesh;
  expect((opening.material as MeshBasicMaterial).colorWrite).toBe(false);
  expect(opening.renderOrder).toBeGreaterThan(Math.max(0, ...group.children.filter((child) => child !== opening).map((child) => child.renderOrder)));
  expect(opening.renderOrder).toBeLessThan(Math.min(DRAW_ORDER.paving, DRAW_ORDER.ground));
});
