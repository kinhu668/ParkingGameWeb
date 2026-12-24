// 斜坡街道兩頭的遠景（docs/web-c3r-plan.md 第 5 步）：坡底與坡頂都是水平的，東西都在鏡頭的遠平面之內。
import { Mesh, MeshBasicMaterial } from 'three';
import { describe, expect, test } from 'vitest';
import { ftToM, mToFt } from '../src/core/units';
import { slopeTestLevel } from '../src/level/slopeTestLevel';
import { createHillVista } from '../src/props/hillVista';
import { hillFoot, hillTop } from '../src/props/victorianRow';
import { CAMERA_CONFIG } from '../src/render/renderConfig';

describe.each([12, 20, 25])('%i%% 的坡', (grade) => {
  const level = slopeTestLevel(grade);
  const { terrain } = level.layout;
  const bounds = level.boundsFt;
  if (terrain === undefined || bounds === undefined) {
    throw new Error('試作關沒有坡度或邊界');
  }
  const foot = hillFoot(bounds, terrain);
  const top = hillTop(bounds, terrain);

  test('坡頂與坡底在相反的兩頭，高度就是坡面在那裡的高度', () => {
    expect(top.direction).toBe(-foot.direction);
    for (const end of [top, foot]) {
      expect(end.heightFt).toBeCloseTo(mToFt(terrain.heightAt(ftToM(end.startXFt), 0)), 9);
    }
    expect(top.heightFt).toBeGreaterThan(foot.heightFt + 30);
  });

  test.each(['low', 'high'] as const)('%s：座標都是有限值；從街的上坡端直直往下看，對岸最後一層山都在遠平面之內', (detail) => {
    const air = { color: 0xa9bfd6, farM: ftToM(1400) };
    const vista = createHillVista(bounds, terrain, detail, air, new MeshBasicMaterial());
    const far = vista.getObjectByName('farShore');
    if (!(far instanceof Mesh)) {
      throw new Error('沒有對岸');
    }
    const position = far.geometry.getAttribute('position');
    const haze = far.geometry.getAttribute('haze');
    const uphillEnd = foot.direction > 0 ? bounds.minXFt : bounds.maxXFt;
    for (let index = 0; index < position.count; index += 1) {
      expect(Math.abs(position.getX(index) - ftToM(uphillEnd))).toBeLessThan(CAMERA_CONFIG.farM);
      expect(haze.getX(index)).toBeGreaterThan(0);
      expect(haze.getX(index)).toBeLessThan(1);
      expect(Number.isFinite(position.getY(index))).toBe(true);
    }
  });
});
