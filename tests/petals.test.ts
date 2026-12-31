// 5-2 的花瓣：散在地上的（materials/petalLitter.ts）與飄下來的（effects/petals.ts）。不開 WebGL。
import { MeshStandardMaterial, ShaderLib, type Material } from 'three';
import { expect, test } from 'vitest';
import { ftToM } from '../src/core/units';
import { createPetals } from '../src/effects/petals';
import { addPetalLitter } from '../src/materials/petalLitter';
import { CURB_HEIGHT_FT } from '../src/sites/curbPath';
import { sitePlanOf } from '../src/sites';

const RIVERSIDE = sitePlanOf({ id: 'w5_l02' })!;

function compiled(material: Material) {
  const shader = { uniforms: {} as Record<string, unknown>, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
  material.onBeforeCompile(shader as never, undefined as never);
  return shader;
}

test('只有種櫻花的那一關有花瓣飄下來', () => {
  expect(createPetals(sitePlanOf({ id: 'w5_l01' })!, 'high', 1, { value: 0 })).toBeUndefined();
  const count = (detail: 'low' | 'high'): number => createPetals(RIVERSIDE, detail, 1, { value: 0 })!.geometry.getAttribute('landing').count;
  expect(count('low')).toBeGreaterThan(200);
  expect(count('high')).toBeGreaterThan(2 * count('low'));
});

test('每一片都落在路面、人行道或水面上，不會停在半空中；時間接的是場景的那一個', () => {
  const time = { value: 0 };
  const { geometry, material } = createPetals(RIVERSIDE, 'high', 1, time)!;
  const landing = geometry.getAttribute('landing');
  const { x0, x1, dropFt } = RIVERSIDE.river!;
  const grounds = new Set<string>();
  for (let index = 0; index < landing.count; index += 1) {
    const [x, y] = [landing.getX(index), landing.getY(index) - 0.015];
    const ground = x > ftToM(x0) && x < ftToM(x1) ? 'water' : y > 0.05 ? 'walk' : 'road';
    expect(y).toBeCloseTo(ftToM({ water: -dropFt, walk: CURB_HEIGHT_FT, road: 0 }[ground]), 5);
    grounds.add(ground);
  }
  expect(grounds).toEqual(new Set(['water', 'walk', 'road']));
  expect(compiled(material as Material).uniforms['time']).toBe(time);
});

test.each(['low', 'high'] as const)('%s：散在地上的花瓣接得進 three 的著色器，每一條路緣與牆腳都算到', (detail) => {
  const material = new MeshStandardMaterial();
  addPetalLitter(material, RIVERSIDE.petals!.along, detail);
  const { fragmentShader } = compiled(material);
  for (const x of RIVERSIDE.petals!.along) {
    expect(fragmentShader).toContain(`abs( p.x - ${x.toPrecision(8)} )`);
  }
  expect(fragmentShader.includes('share * share')).toBe(detail === 'high');
});
