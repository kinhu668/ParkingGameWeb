// 基地上的擺設（siteLayout.ts）：建得出網格、每一類一個 draw call、監視器掛在燈桿上。
// 車、樹、燈擺在哪裡、有幾個在 sites.test.ts。不開 WebGL。
import { InstancedMesh } from 'three';
import { describe, expect, test, vi } from 'vitest';
import { ftToM } from '../src/core/units';
import { createCameraGeometry } from '../src/props/lotProps';
import { createSiteLayout, createSiteProps } from '../src/props/siteLayout';
import { LOT_PROPS_CONFIG, QUALITY_PRESETS } from '../src/render/renderConfig';
import { SITE_LEVELS } from './siteLevels';

describe.each(SITE_LEVELS)('$id 的擺設', ({ plan }) => {
  test.each(['low', 'ultra'] as const)('%s：建得出網格，three 沒有印出錯誤；燈、監視器、樹都是 InstancedMesh，數目對', (quality) => {
    const { props } = QUALITY_PRESETS[quality];
    const layout = createSiteLayout(plan, props);
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const group = createSiteProps(layout, props, true);
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
    for (const [name, count] of [['lampPosts', layout.lamps.length], ['cameras', layout.cameras.length], ['treeTrunks', layout.trees.length]] as const) {
      // 樹有幾個樣子，各一個網格：同名的加起來。
      const meshes = group.getObjectsByProperty('name', name);
      expect(meshes.reduce((sum, mesh) => sum + (mesh instanceof InstancedMesh ? mesh.count : 0), 0), name).toBe(count);
    }
    for (const camera of layout.cameras) {
      expect(layout.lamps.find(({ x, z }) => x === camera.x && z === camera.z)?.headingRad).toBe(camera.headingRad);
    }
  });
});

test('監視器：掛在燈桿上（比車頂高、比燈頭低），往燈臂的方向伸出去一小段', () => {
  const geometry = createCameraGeometry();
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  expect(box?.min.y).toBeGreaterThan(ftToM(10));
  expect(box?.max.y).toBeLessThan(LOT_PROPS_CONFIG.lampHeightM);
  expect(box?.min.z).toBeLessThan(-ftToM(1.5));
  expect(box?.min.z).toBeGreaterThan(-ftToM(4));
  expect(Math.max(Math.abs(box?.min.x ?? 0), Math.abs(box?.max.x ?? 0))).toBeLessThan(ftToM(1));
  expect(geometry.getAttribute('color')).toBeDefined();
});
