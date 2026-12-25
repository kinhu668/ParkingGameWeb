// 有葉子的樹冠（docs/web-c3r-plan.md 第 1 步）：貼圖可重現、遠處不變稀，樹冠的大小與實心樹冠相同。
import { BoxGeometry, EqualDepth, Group, InstancedMesh, LessEqualDepth, Matrix4, MeshBasicMaterial, type MeshStandardMaterial } from 'three';
import { expect, test } from 'vitest';
import { createRng } from '../src/core/rng';
import {
  addLeafDepthPass,
  createLeafCanopy,
  createLeafCluster,
  createLeafMaterial,
  createShrubCluster,
  dressTrees,
  leafMipmaps,
} from '../src/props/foliage';
import { createLotProps } from '../src/props/lotProps';
import { createEnvironmentLayout } from '../src/props/environmentLayout';
import { occluderBox, registerOccluders } from '../src/props/occluders';
import { AMBIENT_OCCLUSION_GEOMETRY } from '../src/render/ambientOcclusionFlag';
import { createOcclusionFade } from '../src/render/occlusionFade';
import { qualitySettings } from '../src/render/quality';
import { slopeTestLevel } from '../src/level/slopeTestLevel';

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
  const canopy = createLeafCanopy(detail);
  canopy.computeBoundingSphere();
  expect(canopy.boundingSphere?.radius).toBeGreaterThan(0.85);
  expect(canopy.boundingSphere?.radius).toBeLessThan(1.35);
  expect((canopy.index?.count ?? 0) / 3).toBeLessThanOrEqual(detail === 'low' ? 200 : 1200);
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

test('換成有葉子的樹：實例的數量與位置不變，仍然登記在遮擋淡出裡；別的實例不動', () => {
  const level = slopeTestLevel(20);
  const { props } = qualitySettings('high');
  const layout = createEnvironmentLayout(level, props);
  if (layout === undefined) {
    throw new Error('沒有環境');
  }
  const environment = new Group().add(createLotProps({ ...level.layout.spot, x: 0, z: 0, headingRad: 0 }, layout.lot, props, false));
  const other = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 1);
  environment.add(other);
  const box = other.geometry;
  const foliage = environment.getObjectByName('foliage');
  if (!(foliage instanceof InstancedMesh)) {
    throw new Error('沒有樹冠');
  }
  const before = [...foliage.instanceMatrix.array];
  const solid = foliage.geometry;
  const { count } = createOcclusionFade(environment);
  dressTrees(environment, 'high');
  expect([...foliage.instanceMatrix.array]).toEqual(before);
  expect(foliage.geometry).not.toBe(solid);
  // 環境光遮蔽那一遍改畫原本的實心樹冠。
  expect(foliage.userData[AMBIENT_OCCLUSION_GEOMETRY]).toBe(solid);
  expect(createOcclusionFade(environment).count).toBe(count);
  expect(other.geometry).toBe(box);
});

test('分兩遍畫的葉子：先寫深度再上色，兩遍共用實例的矩陣；淡掉的那一棵改用自己寫深度的替身', () => {
  const leaves = createLeafMaterial(undefined, true);
  const crowns = new InstancedMesh(createLeafCanopy('low'), leaves, 1);
  crowns.setMatrixAt(0, new Matrix4().makeTranslation(0, 1, 5));
  crowns.renderOrder = 2;
  addLeafDepthPass(crowns, leaves);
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
