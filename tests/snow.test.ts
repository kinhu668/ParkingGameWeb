// 雪夜飄的雪（effects/snow.ts）：數量跟著畫質、釘在世界座標上、貼著鏡頭的不畫、燈下比較亮。不開 WebGL。
import { ShaderMaterial, type InstancedBufferGeometry, type Mesh } from 'three';
import { expect, test } from 'vitest';
import { createSnow } from '../src/effects/snow';
import { QUALITY_LEVELS } from '../src/render/quality';
import type { SiteLight } from '../src/render/siteLight';

const flakes = (snow: Mesh) => (snow.geometry as InstancedBufferGeometry).getAttribute('flake');
const materialOf = (snow: Mesh): ShaderMaterial => snow.material as ShaderMaterial;

test('每個畫質都有，級別越高越多；每一片都在方塊裡，同一個種子每次都一樣', () => {
  const counts = QUALITY_LEVELS.map((level) => flakes(createSnow(level, 1, { value: 0 }, undefined)).count);
  expect(counts[0]).toBeGreaterThan(500);
  expect(counts).toEqual([...counts].sort((a, b) => a - b));
  expect(new Set(counts).size).toBe(counts.length);
  const places = flakes(createSnow('high', 1, { value: 0 }, undefined)).array;
  expect(places.every((value) => value >= 0 && value < 1)).toBe(true);
  expect(flakes(createSnow('high', 1, { value: 0 }, undefined)).array).toEqual(places);
});

test('時間接的是場景的那一個；離鏡頭 2 公尺以內的不畫', () => {
  const time = { value: 0 };
  const { uniforms, vertexShader, depthWrite } = materialOf(createSnow('low', 1, time, undefined));
  expect(uniforms['time']).toBe(time);
  expect(vertexShader).toContain('smoothstep( 2.0000000, 4.5000000, away )');
  expect(depthWrite).toBe(false);
});

test('有燈光算出來的場地，雪照它那裡的光決定多亮；沒有就整片一樣亮', () => {
  const light = { uniforms: { siteCells: { value: null } }, dropLight: 'vec3 siteRainLight( vec3 at ) { return at; }' } as unknown as SiteLight;
  const lit = materialOf(createSnow('low', 1, { value: 0 }, light));
  expect(lit.uniforms['siteCells']).toBe(light.uniforms['siteCells']);
  expect(lit.vertexShader).toContain(light.dropLight);
  expect(lit.vertexShader).toContain('siteRainLight( at *');
  expect(materialOf(createSnow('low', 1, { value: 0 }, undefined)).vertexShader).not.toContain('siteRainLight');
});
