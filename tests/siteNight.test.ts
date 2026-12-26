// 晚上有燈的場地（props/siteNight.ts、render/siteLight.ts）：亮著燈的車對得到真的車、算得出來、著色器裝得上也拆得掉。
import { ShaderChunk } from 'three';
import { afterAll, describe, expect, it } from 'vitest';
import { LEVELS } from '../src/level/levelCatalog';
import { createEnvironmentLayout } from '../src/props/environmentLayout';
import { litObject, nightLightInput, nightObjects } from '../src/props/siteNight';
import { bakeLight, type BakedLight } from '../src/render/lightBake';
import { QUALITY_LEVELS } from '../src/render/quality';
import { QUALITY_PRESETS } from '../src/render/renderConfig';
import { installSiteLight } from '../src/render/siteLight';
import { sitePlanOf } from '../src/sites';

const NIGHT_LEVELS = LEVELS.flatMap((level) => {
  const site = sitePlanOf(level);
  return site?.night === undefined ? [] : [{ level, site, night: site.night }];
});
type NightLevel = (typeof NIGHT_LEVELS)[number];

function inputOf({ level, site, night }: NightLevel, quality: (typeof QUALITY_LEVELS)[number]) {
  const { props, siteLight } = QUALITY_PRESETS[quality];
  const lot = createEnvironmentLayout(level, props)?.lot;
  const objects = nightObjects(lot?.parkedCars ?? [], level.obstaclesFt);
  return { objects, input: nightLightInput(site, night, objects, lot?.lamps ?? [], siteLight) };
}
function floorAt({ floor, floorLow: [x0, z0], floorTexelFt }: BakedLight, x: number, z: number): number {
  return floor.data[4 * (Math.floor((x - x0) / floorTexelFt) + floor.size[0] * Math.floor((z - z0) / floorTexelFt))] ?? NaN;
}

afterAll(() => {
  installSiteLight(undefined);
});

describe.each(NIGHT_LEVELS.map((entry) => [entry.level.id, entry] as const))('%s 的夜晚', (_, entry) => {
  it('每一台亮著燈的車都是一台真的車', () => {
    const { objects } = inputOf(entry, 'ultra');
    for (const car of entry.night.litCars) {
      expect(litObject(objects, car), `${String(car.x)}, ${String(car.z)}`).toBeDefined();
    }
  });

  it('燈都在要算的範圍裡；格子放得進貼圖（WebGL2 保證 256）', () => {
    const { input } = inputOf(entry, 'ultra');
    const [x0, z0, x1, z1] = input.area;
    for (const { at } of input.lights) {
      expect(at[0] > x0 && at[0] < x1 && at[1] > 0 && at[1] < input.height && at[2] > z0 && at[2] < z1, String(at)).toBe(true);
    }
    expect(Math.max(...bakeLight({ ...input, floorTexelFt: 4 }).texels.size)).toBeLessThanOrEqual(256);
  });

  it('目標車位亮著，比起點前面的路亮', () => {
    const { startFt, spotFt } = entry.level;
    for (const quality of ['low', 'ultra'] as const) {
      const baked = bakeLight(inputOf(entry, quality).input);
      expect(floorAt(baked, spotFt.centerXFt, spotFt.centerZFt)).toBeGreaterThan(0.8);
      expect(floorAt(baked, spotFt.centerXFt, spotFt.centerZFt)).toBeGreaterThan(floorAt(baked, startFt.xFt, startFt.zFt));
    }
  });
});

describe('著色器', () => {
  it('裝上之後查表，拆掉就是 three 原本的片段', () => {
    const [entry] = NIGHT_LEVELS;
    const stock = { pars: ShaderChunk.lights_pars_begin, maps: ShaderChunk.lights_fragment_maps };
    if (entry === undefined) {
      throw new Error('沒有晚上的場地');
    }
    const light = installSiteLight(bakeLight(inputOf(entry, 'low').input));
    expect(ShaderChunk.lights_pars_begin).toContain('vec3 siteLight(');
    expect(ShaderChunk.lights_fragment_maps).toContain('iblIrradiance = siteLight(');
    light.moveCar({ x: 3, z: 6, headingRad: Math.PI / 2 }, 1.8, 4);
    expect([...(light.uniforms.siteCar?.value as Float32Array)].map((value) => Math.round(value * 10) / 10)).toEqual([9.8, 19.7, 0, 1, 3, 6.6]);
    installSiteLight(undefined);
    expect(ShaderChunk.lights_pars_begin).toBe(stock.pars);
    expect(ShaderChunk.lights_fragment_maps).toBe(stock.maps);
  });
});
