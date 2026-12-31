// 河面與足湯的熱氣（effects/steam.ts）：從場地說的地方冒出來、數量跟著畫質、燈下比較亮。不開 WebGL。
import type { InstancedBufferGeometry, Mesh, ShaderMaterial } from 'three';
import { expect, test } from 'vitest';
import { ftToM } from '../src/core/units';
import { createSteam } from '../src/effects/steam';
import type { SiteLight } from '../src/render/siteLight';
import { ONSEN_STREET } from '../src/sites/onsenStreet';

const plan = ONSEN_STREET.steam ?? [];
const time = { value: 0 };
const sources = (steam: Mesh) => (steam.geometry as InstancedBufferGeometry).getAttribute('source');

test('每一團都從場地說的那幾塊冒出來；手機畫的少一半以上', () => {
  const high = sources(createSteam(plan, 'high', 1, time, undefined));
  expect(high.count).toBe(plan.reduce((sum, { puffs }) => sum + puffs, 0));
  expect(sources(createSteam(plan, 'medium', 1, time, undefined)).count).toBeLessThanOrEqual(high.count / 2);
  for (let index = 0; index < high.count; index += 1) {
    const [x, y, z] = [high.getX(index), high.getY(index), high.getZ(index)];
    const from = plan.some(
      ({ rect: [x0, z0, x1, z1], heightFt }) =>
        x >= ftToM(x0) && x <= ftToM(x1) && z >= ftToM(z0) && z <= ftToM(z1) && Math.abs(y - ftToM(heightFt)) < 1e-6,
    );
    expect(from).toBe(true);
  }
});

test('時間接的是場景的那一個；有燈光算出來的場地，熱氣照它那裡的光決定多亮', () => {
  const light = { uniforms: { siteCells: { value: null } }, dropLight: 'vec3 siteRainLight( vec3 at ) { return at; }' } as unknown as SiteLight;
  const lit = createSteam(plan, 'low', 1, time, light).material as ShaderMaterial;
  expect(lit.uniforms['time']).toBe(time);
  expect(lit.uniforms['siteCells']).toBe(light.uniforms['siteCells']);
  expect(lit.vertexShader).toContain('siteRainLight( at *');
  expect((createSteam(plan, 'low', 1, time, undefined).material as ShaderMaterial).vertexShader).not.toContain('siteRainLight');
});
