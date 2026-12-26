// 坡街兩頭的遠景（docs/web-c3r-plan.md 第 5 步）：坡底與坡頂都是水平的，東西都在鏡頭的遠平面之內。
import { Box3, Mesh } from 'three';
import { describe, expect, test } from 'vitest';
import { forward } from '../src/core/heading';
import { ftToM, mToFt } from '../src/core/units';
import { createHillVista, hillEnds } from '../src/props/hillVista';
import { CAMERA_CONFIG } from '../src/render/renderConfig';
import { weatherPreset } from '../src/render/weatherPresets';
import { SITE_LEVELS } from './siteLevels';

describe.each(SITE_LEVELS.filter(({ plan }) => plan.hill !== undefined))('$id', ({ level, plan }) => {
  const { terrain } = level.layout;
  const { hill } = plan;
  const bounds = level.boundsFt;
  if (terrain === undefined || hill === undefined || bounds === undefined) {
    throw new Error('坡街沒有坡度或邊界');
  }
  const { foot, top } = hillEnds(hill, terrain);

  test('坡頂與坡底在相反的兩頭，高度就是坡面在那裡的高度', () => {
    expect(top.direction).toBe(-foot.direction);
    for (const end of [top, foot]) {
      expect(end.heightFt).toBeCloseTo(mToFt(terrain.heightAt(ftToM(end.startXFt), 0)), 9);
    }
    expect(top.heightFt).toBeGreaterThan(foot.heightFt + 20);
  });

  test.each(['low', 'high'] as const)('%s：座標都是有限值；從街的上坡端直直往下看，對岸最後一層山都在遠平面之內', (detail) => {
    const air = { color: 0xa9bfd6, farM: ftToM(1400) };
    const vista = createHillVista(hill, terrain, detail, air);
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

  const { x: startXM, headingRad } = level.layout.startState;
  test.runIf(forward(headingRad).x * foot.direction > 0)('車頭朝坡底：從起點看得到海灣，水邊被霾蓋掉不到一半', () => {
    const { nearM, farM, color } = weatherPreset(level.weather, hill.hazeScale).fog;
    const water = createHillVista(hill, terrain, 'low', { color, farM }).getObjectByName('bay');
    if (water === undefined) {
      throw new Error('沒有海灣');
    }
    const { min, max } = new Box3().setFromObject(water);
    const distanceM = Math.abs((foot.direction > 0 ? min.x : max.x) - startXM);
    expect((distanceM - nearM) / (farM - nearM)).toBeLessThan(0.5);
  });
});
