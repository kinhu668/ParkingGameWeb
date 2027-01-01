// 加州各關的樹（src/props/lotTrees.ts）：有枝幹、有幾團葉子，長得不一樣，又不超出原本的樹冠範圍與速度預算。
import { InstancedMesh, Matrix4, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { ftToM } from '../src/core/units';
import { createSiteLayout, createSiteProps } from '../src/props/siteLayout';
import { createSitePlanting } from '../src/props/sitePlanting';
import { shapesOf } from '../src/props/lotTrees';
import { growTree, type TreeKind } from '../src/props/treeGrowth';
import { crownGeometry } from '../src/props/treeLeaves';
import { qualitySettings } from '../src/render/quality';
import { SITE_LEVELS } from './siteLevels';

const KINDS: readonly TreeKind[] = ['round', 'upright', 'oak'];
const SIZE = { radius: 7, height: 19, base: 0.29, girth: 0.26 };
const PLANTED = SITE_LEVELS.filter(({ plan }) => plan.trees.length > 0);
/** 以前一棵樹的三角形：兩團葉子（大樹五團）加樹幹。 */
const BEFORE = { high: { young: 4112, grown: 10112 }, low: { young: 832, grown: 1912 } } as const;

const trianglesOf = (mesh: InstancedMesh): number => (mesh.geometry.index?.count ?? 0) / 3;

/** 網格裡第 instance 個實例的頂點（世界座標，公尺）。 */
function pointsOf(mesh: InstancedMesh, instance: number): Vector3[] {
  const matrix = new Matrix4();
  mesh.getMatrixAt(instance, matrix);
  const at = mesh.geometry.getAttribute('position');
  return Array.from({ length: at.count }, (_, index) => new Vector3().fromBufferAttribute(at, index).applyMatrix4(matrix));
}

test('三種樹形都有人種', () => {
  expect(new Set(PLANTED.map(({ plan }) => plan.treeKind ?? 'round'))).toEqual(new Set(KINDS));
});

test.each(KINDS)('%s：同一個種子長出同一棵，換種子就不同；三到六根以上的枝，每一團葉子都有枝撐著', (kind) => {
  const tree = growTree(11, kind, SIZE);
  expect(growTree(11, kind, SIZE)).toEqual(tree);
  expect(growTree(12, kind, SIZE)).not.toEqual(tree);
  expect(tree.boughs.filter(({ order }) => order === 1).length).toBeGreaterThanOrEqual(3);
  expect(tree.masses.length).toBeGreaterThanOrEqual(10);
  for (const { center } of tree.masses) {
    expect(Math.min(...tree.boughs.filter(({ order }) => order < 3).map(({ points }) => points.at(-1)?.distanceTo(center) ?? Infinity))).toBeLessThan(0.01);
  }
  const wide = tree.masses.map((mass) => mass.wide);
  expect(Math.max(...wide) / Math.min(...wide)).toBeGreaterThan(1.25);
});

test.each(KINDS)('%s：枝條接在母枝上，往上長，越來越細', (kind) => {
  const { boughs } = growTree(5, kind, SIZE);
  for (const { order, points, radii } of boughs.slice(1)) {
    const start = points[0] ?? new Vector3();
    expect(Math.min(...boughs.filter((other) => other.order < order || order === 2).filter((other) => other.points !== points).flatMap((other) => other.points.map((point) => point.distanceTo(start))))).toBeLessThan(0.01);
    expect(radii.at(-1)).toBeLessThan(radii[0] ?? 0);
  }
  for (const { points } of boughs.filter(({ order }) => order === 1)) {
    expect(points.at(-1)?.y).toBeGreaterThan(points[0]?.y ?? 0);
  }
});

test('前一半的葉片平均分在每一團上（低細節的影子只畫前一半）', () => {
  const tree = growTree(3, 'round', SIZE);
  const at = crownGeometry(3, 'round', tree, { cards: 240, cardSize: 0.4 }).getAttribute('position');
  for (const { center, wide } of tree.masses) {
    const near = (from: number, to: number): number =>
      Array.from({ length: to - from }, (_, index) => new Vector3().fromBufferAttribute(at, from + index)).filter((point) => point.distanceTo(center) < wide).length;
    expect(near(0, at.count / 2)).toBeGreaterThan(0.25 * near(0, at.count));
  }
});

test('相鄰的樹挑不同的樣子', () => {
  const row = Array.from({ length: 9 }, (_, index) => ({ x: index * 10, z: 0 }));
  const picked = shapesOf(row, 3);
  expect(new Set(picked).size).toBe(3);
  picked.slice(1).forEach((shape, index) => expect(shape).not.toBe(picked[index]));
});

describe.each(['high', 'low'] as const)('%s', (quality) => {
  const { props } = qualitySettings(quality);

  test.each(PLANTED.map(({ id, plan }) => [id, plan] as const))('%s：葉子在原本的樹冠範圍裡，樹幹不比以前粗，三角形與網格數在預算以內', (_id, plan) => {
    const layout = createSiteLayout(plan, props);
    const meshes: InstancedMesh[] = [];
    createSiteProps(layout, props, false).traverse((object) => {
      if (object instanceof InstancedMesh && (object.name === 'foliage' || object.name === 'treeTrunks')) {
        meshes.push(object);
      }
    });
    // 以前近的兩個、外圍與天邊三個：全部不超過兩倍。
    expect(meshes.length + 3).toBeLessThanOrEqual(10);
    const grown = layout.trees.some(({ sizeY }) => sizeY > ftToM(32));
    const limbed = layout.trees.some((tree) => tree.limbed === true);
    const budget = BEFORE[props.meshDetail][grown ? 'grown' : 'young'] * (quality === 'high' ? 1.5 : 1);
    const seen = new Set<number>();
    for (const trunks of meshes.filter(({ name }) => name === 'treeTrunks')) {
      const foliage = meshes[meshes.indexOf(trunks) + 1];
      if (foliage === undefined) {
        throw new Error('樹幹後面要接著它的葉子');
      }
      expect(trianglesOf(trunks) + trianglesOf(foliage)).toBeLessThanOrEqual(budget);
      for (let instance = 0; instance < trunks.count; instance += 1) {
        const foot = new Vector3().setFromMatrixPosition(((matrix) => (trunks.getMatrixAt(instance, matrix), matrix))(new Matrix4()));
        const index = layout.trees.findIndex(({ x, z }) => Math.hypot(x - foot.x, z - foot.z) < 1e-4);
        const tree = layout.trees[index];
        if (tree === undefined) {
          throw new Error('沒有這棵樹');
        }
        seen.add(index);
        const away = ({ x, z }: Vector3): number => Math.hypot(x - tree.x, z - tree.z);
        const leaves = pointsOf(foliage, instance);
        const radius = tree.sizeX / 2;
        expect(Math.max(...leaves.map(away)) / radius).toBeLessThan(1.1);
        expect(Math.max(...leaves.map(away)) / radius).toBeGreaterThan(0.8);
        const heights = leaves.map(({ y }) => y / tree.sizeY);
        expect(Math.max(...heights)).toBeLessThan(0.98);
        expect(Math.max(...heights)).toBeGreaterThan(0.9);
        expect(Math.min(...heights)).toBeGreaterThan(limbed ? 0.49 : 0.28);
        const low = pointsOf(trunks, instance).filter(({ y }) => y > ftToM(0.4) && y < ftToM(2));
        expect(Math.max(...low.map(away))).toBeLessThan(ftToM(grown ? 1.5 : 0.55));
      }
    }
    expect(seen.size).toBe(layout.trees.length);
  });
});

test.each(['high', 'low'] as const)('%s：外圍的樹與天邊的樹林不比以前多三角形太多', (detail) => {
  const planting = createSitePlanting(PLANTED[0]?.plan ?? (() => { throw new Error('沒有關卡'); })(), detail, []);
  const triangles = (name: string): number => trianglesOf(planting.getObjectByName(name) as InstancedMesh);
  expect(triangles('backdropCrowns') + triangles('backdropTrunks')).toBeLessThanOrEqual(detail === 'high' ? 1.5 * 1352 : 532);
  expect(triangles('farWoods')).toBeLessThanOrEqual(detail === 'high' ? 600 : 180);
});
