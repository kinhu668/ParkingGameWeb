// 有葉子的樹與灌木：貼圖可重現、遠處不變稀，樹冠大致填滿單位球。
import { Box3, type BufferAttribute, EqualDepth, Group, InstancedMesh, LessEqualDepth, Matrix4, type MeshBasicMaterial, type MeshStandardMaterial, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { createRng } from '../src/core/rng';
import {
  createBranchedTrunk,
  createLeafCluster,
  createLeafMaterial,
  createShrub,
  createShrubCluster,
  createTreeCrown,
  finishLeaves,
  leanCrownShadow,
  leafMipmaps,
} from '../src/props/foliage';
import { occluderBox, registerOccluders } from '../src/props/occluders';
import { createSiteLayout, createSiteProps } from '../src/props/siteLayout';
import { AMBIENT_OCCLUSION_MATERIAL } from '../src/render/ambientOcclusionFlag';
import { createOcclusionFade } from '../src/render/occlusionFade';
import { qualitySettings } from '../src/render/quality';
import { SITE_LEVELS } from './siteLevels';

test('葉子貼圖每次都一樣；縮小之後過門檻的面積不變（遠處的樹不會變稀）', () => {
  const levels = leafMipmaps(128);
  expect(leafMipmaps(128)).toEqual(levels);
  const covered = levels.map(({ data }) => {
    const alpha = data.filter((_, index) => index % 4 === 3);
    return alpha.filter((value) => value >= 128).length / alpha.length;
  });
  expect(covered[0]).toBeGreaterThan(0.25);
  expect(covered[0]).toBeLessThan(0.75);
  for (const share of covered.slice(1, 5)) {
    expect(Math.abs(share - (covered[0] ?? 0))).toBeLessThan(0.06);
  }
});

test.each(['low', 'high'] as const)('%s：樹冠大致填滿半徑 1 的球，三角形在上限以內', (detail) => {
  const crown = createTreeCrown(detail);
  crown.computeBoundingSphere();
  expect(crown.boundingSphere?.radius).toBeGreaterThan(0.85);
  expect(crown.boundingSphere?.radius).toBeLessThan(1.35);
  expect((crown.index?.count ?? 0) / 3).toBeLessThanOrEqual(detail === 'low' ? 360 : 2000);
});

test('同一個種子長出同一叢，換種子就不同', () => {
  const at = (seed: number) =>
    [...createLeafCluster(createRng(seed), { cards: 8, cardSize: 0.5, clumps: 1 }).getAttribute('position').array];
  expect(at(3)).toEqual(at(3));
  expect(at(3)).not.toEqual(at(4));
});

test('灌木：同一個種子長出同一叢，大致填滿半徑 1 的球；越裡面的葉子越暗', () => {
  const shrub = createShrubCluster(createRng(5), 200, 0.36);
  const position = shrub.getAttribute('position');
  expect([...createShrubCluster(createRng(5), 200, 0.36).getAttribute('position').array]).toEqual([...position.array]);
  const color = shrub.getAttribute('color');
  const lights: { readonly outward: number; readonly light: number }[] = [];
  for (let index = 0; index < position.count; index += 1) {
    lights.push({ outward: Math.hypot(position.getX(index), position.getY(index), position.getZ(index)), light: color.getY(index) });
  }
  lights.sort((a, b) => a.outward - b.outward);
  expect(lights.at(-1)?.outward).toBeGreaterThan(0.95);
  expect(lights.at(-1)?.outward).toBeLessThan(1.35);
  const mean = (part: typeof lights): number => part.reduce((sum, { light }) => sum + light, 0) / part.length;
  const half = lights.length / 2;
  expect(mean(lights.slice(0, half))).toBeLessThan(0.8 * mean(lights.slice(half)));
});

test('高細節的灌木裡面墊著一層葉片：從哪個方向往縫裡看都有葉子，而且不黑', () => {
  const [position, color] = (['position', 'color'] as const).map((name) => createShrub('high').getAttribute(name));
  const core: Vector3[] = [];
  for (let first = 0; first < (position?.count ?? 0); first += 4) {
    const middle = [0, 1, 2, 3].reduce((sum, corner) => sum.add(new Vector3().fromBufferAttribute(position as BufferAttribute, first + corner)), new Vector3()).divideScalar(4);
    if (middle.length() < 0.55) {
      core.push(middle.normalize());
      expect(color?.getY(first)).toBeGreaterThan(0.5);
    }
  }
  for (let y = -0.35; y <= 1; y += 0.15) {
    for (let around = 0; around < 6.28; around += 0.4) {
      const flat = Math.sqrt(1 - y * y);
      const toward = new Vector3(Math.cos(around) * flat, y, Math.sin(around) * flat);
      expect(Math.max(...core.map((middle) => middle.dot(toward))), `${y} ${around}`).toBeGreaterThan(Math.cos((33 * Math.PI) / 180));
    }
  }
});

test('樹幹：高 1，主幹在桿身半徑附近，枝條往樹冠裡伸', () => {
  const at = createBranchedTrunk(0.5).getAttribute('position');
  const points = Array.from({ length: at.count }, (_, index) => new Vector3().fromBufferAttribute(at, index));
  expect(Math.min(...points.map(({ y }) => y))).toBeCloseTo(0, 6);
  expect(Math.max(...points.map(({ y }) => y))).toBeGreaterThan(1.3);
  const low = points.filter(({ y }) => y < 0.6).map(({ x, z }) => Math.hypot(x, z));
  expect(Math.max(...low)).toBeLessThan(1);
});

test('每一關的樹：一根樹幹配兩團有葉子的樹冠，登記在遮擋淡出裡；環境光遮蔽那一遍用自己會挖洞的材質', () => {
  const plan = SITE_LEVELS.find(({ id }) => id === 'w2_l03')?.plan;
  if (plan === undefined) {
    throw new Error('沒有 w2_l03');
  }
  const { props } = qualitySettings('high');
  const layout = createSiteLayout(plan, props);
  const environment = createSiteProps(layout, props, false);
  const foliage = environment.getObjectByName('foliage');
  const trunks = environment.getObjectByName('treeTrunks');
  if (!(foliage instanceof InstancedMesh) || !(trunks instanceof InstancedMesh)) {
    throw new Error('沒有樹');
  }
  expect(trunks.count).toBe(layout.trees.length);
  expect(foliage.count).toBe(2 * trunks.count);
  expect((foliage.material as MeshStandardMaterial).alphaTest).toBeGreaterThan(0);
  const occlusion = foliage.userData[AMBIENT_OCCLUSION_MATERIAL] as MeshBasicMaterial;
  expect(occlusion.alphaTest).toBe((foliage.material as MeshStandardMaterial).alphaTest);
  expect(occlusion.map).toBe((foliage.material as MeshStandardMaterial).map);
  expect(occlusion.allowOverride).toBe(false);
  expect(createOcclusionFade(environment).count).toBeGreaterThanOrEqual(trunks.count);
});

test('低細節的樹影只畫一半的葉片，畫完就還原；每一團葉子都還有影子', () => {
  const crowns = new InstancedMesh(createTreeCrown('low'), createLeafMaterial(), 1);
  const { geometry } = crowns;
  const all = geometry.index?.count ?? 0;
  leanCrownShadow(crowns);
  // three 只在畫陰影貼圖的前後呼叫這兩個；引數用不到。
  const shadowPass = [undefined, crowns, undefined, undefined, geometry, undefined, null] as unknown as Parameters<InstancedMesh['onBeforeShadow']>;
  crowns.onBeforeShadow(...shadowPass);
  expect(geometry.drawRange).toEqual({ start: 0, count: all / 2 });
  crowns.onAfterShadow(...shadowPass);
  expect(geometry.drawRange).toEqual({ start: 0, count: Infinity });

  const at = geometry.getAttribute('position');
  const box = (from: number, to: number): Box3 =>
    new Box3().setFromPoints(Array.from({ length: to - from }, (_, index) => new Vector3().fromBufferAttribute(at, from + index)));
  const half = box(0, at.count / 2);
  const whole = box(0, at.count);
  for (const axis of ['x', 'y', 'z'] as const) {
    expect(half.max[axis] - half.min[axis]).toBeGreaterThan(0.9 * (whole.max[axis] - whole.min[axis]));
  }
});

test('分兩遍畫的葉子：先寫深度再上色，兩遍共用實例的矩陣；淡掉的那一棵改用自己寫深度的替身', () => {
  const leaves = createLeafMaterial(undefined, true);
  const crowns = new InstancedMesh(createTreeCrown('low'), leaves, 1);
  crowns.setMatrixAt(0, new Matrix4().makeTranslation(0, 1, 5));
  finishLeaves(crowns);
  const pass = crowns.children[0] as InstancedMesh;
  expect(pass.renderOrder).toBeLessThan(crowns.renderOrder);
  expect(pass.instanceMatrix).toBe(crowns.instanceMatrix);
  expect((pass.material as MeshBasicMaterial).colorWrite).toBe(false);
  expect([leaves.depthFunc, leaves.depthWrite]).toEqual([EqualDepth, false]);

  const root = new Group().add(crowns);
  registerOccluders(root, [{ boxes: [occluderBox({ x: 0, y: 1, z: 5 }, { x: 2, y: 2, z: 2 })], parts: [{ mesh: crowns, index: 0 }] }]);
  createOcclusionFade(root).update({ x: 0, y: 1, z: 9 }, { x: 0, z: 0, headingRad: 0, steerRad: 0 }, true, 1 / 60);
  const standIn = crowns.children[1] as InstancedMesh;
  const { depthFunc, depthWrite, transparent } = standIn.material as MeshStandardMaterial;
  expect([depthFunc, depthWrite, transparent]).toEqual([LessEqualDepth, true, true]);
});
