// 燈光算出來的場地（props/siteLamps.ts、render/siteLight.ts）：亮著燈的車對得到真的車、算得出來、著色器裝得上也拆得掉。
import {
  Box3,
  Color,
  type DataTexture,
  Group,
  LineBasicMaterial,
  Matrix4,
  type Mesh,
  type MeshStandardMaterial,
  ShaderChunk,
  ShaderLib,
  Texture,
  UniformsUtils,
  Vector3,
  type ShaderMaterial,
  type WebGLProgramParametersWithUniforms,
  type WebGLRenderer,
} from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { forward } from '../src/core/heading';
import { degToRad, ftToM, mToFt } from '../src/core/units';
import { isNight } from '../src/core/weather';
import { LEVELS } from '../src/level/levelCatalog';
import { createGutterWater } from '../src/props/gutterWater';
import { SLAB_LIFT_FT } from '../src/props/paving';
import { SITE_BUILDING_IDS, lightOf, loadSiteBuildings } from '../src/props/siteBuildings';
import { createSiteGround } from '../src/props/siteGround';
import { blocksOf, createWallLampCones, litObject, siteLightInput, standingObjects } from '../src/props/siteLamps';
import { createSiteLayout } from '../src/props/siteLayout';
import { bakeLight, layOutLight, type BakedLight, type LightOpening } from '../src/render/lightBake';
import { DEFAULT_SHAFT_SETUP } from '../src/render/lightShaft';
import { QUALITY_LEVELS } from '../src/render/quality';
import { LOT_PROPS_CONFIG, QUALITY_PRESETS } from '../src/render/renderConfig';
import { installSiteLight, type SiteLight } from '../src/render/siteLight';
import { sitePlanOf } from '../src/sites';
import type { CarLights } from '../src/vehicle/carMesh';
import { clearAheadM } from '../src/vehicle/headlightReach';
import { carOf } from '../src/vehicle/playerCars';
import { SITE_LEVELS } from './siteLevels';

// 每一棟房子的程式在遊戲裡是玩到那一關才下載；測試先全部載好。
await loadSiteBuildings(SITE_BUILDING_IDS);

const LIT_LEVELS = LEVELS.flatMap((level) => {
  const site = sitePlanOf(level);
  return site?.light === undefined ? [] : [{ level, site, light: site.light, litCars: site.litCars ?? [] }];
});
type LitLevel = (typeof LIT_LEVELS)[number];

function inputOf({ level, site, light }: LitLevel, quality: (typeof QUALITY_LEVELS)[number]) {
  const { props, siteLight } = QUALITY_PRESETS[quality];
  const { parkedCars, lamps } = createSiteLayout(site, props);
  const ground = level.layout.terrain?.split?.ground;
  const floorFt = ground === undefined ? undefined : (x: number, z: number) => mToFt(ground.heightAt(ftToM(x), ftToM(z)));
  const objects = standingObjects(parkedCars, level.obstaclesFt, floorFt);
  return { objects, input: siteLightInput(site, light, objects, lamps, floorFt, siteLight) };
}
const DRY = { raining: false, daylight: false };
const RAINING = { raining: true, daylight: false };
function floorAt({ floor, floorLow: [x0, z0], floorTexelFt }: BakedLight, x: number, z: number): number {
  return floor.data[4 * (Math.floor((x - x0) / floorTexelFt) + floor.size[0] * Math.floor((z - z0) / floorTexelFt))] ?? NaN;
}

afterEach(() => {
  installSiteLight(undefined, DRY);
});

describe.each(LIT_LEVELS.map((entry) => [entry.level.id, entry] as const))('%s 的燈光', (_, entry) => {
  it('每一台亮著燈的車都是一台真的車', () => {
    const { objects } = inputOf(entry, 'ultra');
    for (const car of entry.litCars) {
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

  it.runIf(entry.level.environment === 'parking_garage')('停在目標車位裡，車頭朝裡或朝外，頭燈的光都停在車庫裡面', () => {
    const { level, light } = entry;
    const { centerXFt, centerZFt, headingDeg } = level.spotFt;
    const { blocks } = inputOf(entry, 'high').input;
    const [x0, z0, x1, z1] = light.area;
    const car = carOf(level.layout.startState);
    for (const turned of [0, 180]) {
      const headingRad = degToRad(headingDeg + turned);
      const ahead = forward(headingRad);
      const reachFt = mToFt(car.lengthM / 2 + clearAheadM(blocks, { x: ftToM(centerXFt), z: ftToM(centerZFt), headingRad }, car, level.layout.terrain));
      const [x, z] = [centerXFt + ahead.x * reachFt, centerZFt + ahead.z * reachFt];
      expect(x > x0 - 1 && x < x1 + 1 && z > z0 - 1 && z < z1 + 1, `${String(turned)}°: ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(true);
    }
  });

  it.runIf(entry.light.indoor !== undefined)('室內的光只到牆的裡面：四面外牆的外側都在範圍外面，照的是外面的光', () => {
    const [x0, z0, x1, z1] = entry.light.area;
    const walls = entry.site.buildings
      .flatMap((building) => lightOf(building)?.solids ?? [])
      .filter((wall) => wall.x0 <= x1 && wall.x1 >= x0 && wall.back <= z1 && wall.front >= z0);
    const beyond = [
      x0 - Math.min(...walls.map((wall) => wall.x0)),
      Math.max(...walls.map((wall) => wall.x1)) - x1,
      z0 - Math.min(...walls.map((wall) => wall.back)),
      Math.max(...walls.map((wall) => wall.front)) - z1,
    ];
    expect(Math.min(...beyond), beyond.join(', ')).toBeGreaterThanOrEqual(0.5);
  });

  it.runIf(isNight(entry.level.weather))('目標車位亮著，比起點前面的路亮', () => {
    const { startFt, spotFt } = entry.level;
    for (const quality of ['low', 'ultra'] as const) {
      const baked = bakeLight(inputOf(entry, quality).input);
      expect(floorAt(baked, spotFt.centerXFt, spotFt.centerZFt)).toBeGreaterThan(0.8);
      expect(floorAt(baked, spotFt.centerXFt, spotFt.centerZFt)).toBeGreaterThan(floorAt(baked, startFt.xFt, startFt.zFt));
    }
  });
});

const SLOPES = SITE_LEVELS.filter(({ level: { layout: { terrain } } }) => terrain !== undefined && terrain.split === undefined);
it.each(SLOPES)('$id（坡街）：跟在每一台停著的車後面，頭燈的光都停在那台車上', ({ level, plan }) => {
  const car = carOf(level.layout.startState);
  const cars = standingObjects(createSiteLayout(plan, QUALITY_PRESETS.high.props).parkedCars, level.obstaclesFt, undefined).filter(({ model }) => model !== undefined);
  expect(cars.length).toBeGreaterThan(10);
  const blocks = cars.flatMap(blocksOf);
  for (const { x, z, headingDeg, length } of cars) {
    const headingRad = degToRad(headingDeg);
    const [ahead, behindFt] = [forward(headingRad), length / 2 + 6 + mToFt(car.lengthM) / 2];
    const pose = { x: ftToM(x - ahead.x * behindFt), z: ftToM(z - ahead.z * behindFt), headingRad };
    expect(mToFt(clearAheadM(blocks, pose, car, level.layout.terrain)), `${String(x)}, ${String(z)}`).toBeLessThan(7);
  }
});

it('後巷牆上與電線桿上的小燈各有一個光錐，從燈到地面；電影院樓下一排一排的燈管沒有', () => {
  const conesOf = (id: string) =>
    LIT_LEVELS.filter(({ level }) => level.id === id).flatMap(({ site }) => createWallLampCones(site, true, DEFAULT_SHAFT_SETUP, undefined));
  const cones = conesOf('w1_l08');
  expect(cones.length).toBeGreaterThanOrEqual(5);
  for (const cone of cones) {
    cone.geometry.computeBoundingBox();
    expect(cone.position.y + (cone.geometry.boundingBox?.min.y ?? 0)).toBeCloseTo(0, 5);
    expect(cone.position.y).toBeGreaterThan(2);
  }
  expect(conesOf('w1_l10')).toHaveLength(0);
});

it('直接加到畫面上的光錐：頂樓的燈跟停車場的路燈一樣橘；後巷倉庫那盞偏綠的照自己的顏色', () => {
  const tints = (id: string) =>
    LIT_LEVELS.filter(({ level }) => level.id === id)
      .flatMap(({ site }) => createWallLampCones(site, false, DEFAULT_SHAFT_SETUP, undefined))
      .map((cone) => (cone.material as ShaderMaterial).uniforms['shaftColor']?.value as Color);
  const orange = new Color(LOT_PROPS_CONFIG.lampConeDirectColor);
  const rooftop = tints('w3_l06');
  expect(rooftop.length).toBeGreaterThanOrEqual(6);
  for (const { r, g } of rooftop) {
    expect(g / r).toBeCloseTo(orange.g / orange.r, 5);
  }
  expect(tints('w1_l08').some(({ r, g }) => g > r)).toBe(true);
});

it('水溝裡的水：每條溝一條，比溝窄、只浮在水泥上面一點點；倒影是地面的那一張', () => {
  const reflection = { texture: { value: new Texture() }, matrix: { value: new Matrix4() }, up: { value: new Vector3(0, 1, 0) }, strength: { value: 1 } };
  const water = createGutterWater([{ line: [0, -100, 0, 92], width: 2 }, { line: [10, 5, 30, 5] }], reflection, { value: 0 }, false);
  water.geometry.computeBoundingBox();
  const { min, max } = water.geometry.boundingBox ?? new Box3();
  expect([min.x, max.x, min.z, max.z].map((value) => Math.round(mToFt(value) * 10) / 10)).toEqual([-1, 30, -100, 92]);
  expect(mToFt(max.y)).toBeCloseTo(mToFt(min.y), 6);
  expect(mToFt(max.y)).toBeGreaterThan(SLAB_LIFT_FT);
  expect(mToFt(max.y)).toBeLessThan(0.03);
  const { uniforms, defines, fragmentShader } = water.material as ShaderMaterial;
  expect(uniforms.reflection).toBe(reflection.texture);
  expect(defines).toEqual({});
  // 沒有後製的級別直接畫到畫面上：要自己換成螢幕的顏色，不然水是黑的。
  expect(fragmentShader).toMatch(/<tonemapping_fragment>\s+#include <colorspace_fragment>/);
});

it('斜坡上沿著路緣流的水：流的方向寫在頂點上，急流的波紋與白沫', () => {
  const reflection = { texture: { value: new Texture() }, matrix: { value: new Matrix4() }, up: { value: new Vector3(0, 1, 0) }, strength: { value: 1 } };
  const water = createGutterWater([{ line: [92, 18, -300, 18] }], reflection, { value: 0 }, true);
  const along = water.geometry.getAttribute('along');
  expect(new Set(Array.from({ length: along.count }, (_, index) => [along.getX(index), along.getY(index), along.getZ(index)].map((value) => Math.round(value)).join()))).toEqual(new Set(['-1,0,0']));
  expect((water.material as ShaderMaterial).defines).toEqual({ STEEP: '' });
});

it('下雨的水泥地：映出地面的那一張倒影；沒有倒影貼圖或沒下雨就是原本的材質', () => {
  const plan = LIT_LEVELS.find(({ level }) => level.id === 'w1_l08')?.site;
  if (plan === undefined) {
    throw new Error('沒有 w1_l08 的場地');
  }
  const reflection = { texture: { value: new Texture() }, matrix: { value: new Matrix4() }, up: { value: new Vector3(0, 1, 0) }, strength: { value: 1 } };
  const compiled = (rain?: { reflection: typeof reflection | undefined }): { key: string; uniforms: Record<string, unknown>; fragment: string } => {
    const { material } = createSiteGround(plan, 'low', new Group(), rain).getObjectByName('sitePavement') as Mesh;
    const pavement = material as MeshStandardMaterial;
    const shader = { ...ShaderLib.physical, uniforms: {} as Record<string, unknown> };
    pavement.onBeforeCompile(shader as unknown as WebGLProgramParametersWithUniforms, undefined as unknown as WebGLRenderer);
    return { key: pavement.customProgramCacheKey(), uniforms: shader.uniforms, fragment: shader.fragmentShader };
  };
  const wet = compiled({ reflection });
  expect(wet.uniforms.wetReflection).toBe(reflection.texture);
  expect(wet.fragment).toContain('textureGrad( wetReflection');
  const dry = compiled();
  expect(wet.key).not.toBe(dry.key);
  expect(dry.fragment).not.toContain('wetReflection');
  expect(compiled({ reflection: undefined }).key).toBe(dry.key);
});

describe('著色器', () => {
  it('先掛上空的貼圖，光算好之後才裝進去', () => {
    const [entry] = LIT_LEVELS;
    if (entry === undefined) {
      throw new Error('沒有燈光算出來的場地');
    }
    const { input } = inputOf(entry, 'low');
    const baked = layOutLight(input);
    const light = installSiteLight(baked, DRY);
    const brightest = (table: string): number => {
      const { data } = (light.uniforms[table]?.value as DataTexture).image as { data: Uint16Array };
      return data.reduce((most, value) => Math.max(most, value), 0);
    };
    expect([brightest('siteCells'), brightest('siteFloor')]).toEqual([0, 0]);
    bakeLight(input, baked);
    light.upload();
    expect(brightest('siteCells')).toBeGreaterThan(0);
    expect(brightest('siteFloor')).toBeGreaterThan(0);
  });

  it('雨的線段照它那裡的光決定多亮：查同一份光，加在畫面上', () => {
    const [entry] = LIT_LEVELS;
    if (entry === undefined) {
      throw new Error('沒有燈光算出來的場地');
    }
    const light = installSiteLight(bakeLight(inputOf(entry, 'low').input), RAINING);
    const rain = new LineBasicMaterial();
    light.lightRain(rain);
    const shader = { ...ShaderLib.basic, uniforms: {} as Record<string, unknown> };
    rain.onBeforeCompile(shader as unknown as WebGLProgramParametersWithUniforms, undefined as unknown as WebGLRenderer);
    expect(shader.uniforms.siteCells).toBe(light.uniforms.siteCells);
    expect(shader.vertexShader).toContain('vRainLight = siteRainLight(');
    expect(shader.fragmentShader).toContain('vRainLight');
    expect(rain.toneMapped).toBe(false);
  });

  it('three 替每個材質複製一份 uniform 時，光的資料表還是同一張貼圖：不會多一個材質就整張重傳一次', () => {
    const [entry] = LIT_LEVELS;
    if (entry === undefined) {
      throw new Error('沒有燈光算出來的場地');
    }
    const light = installSiteLight(bakeLight(inputOf(entry, 'low').input), DRY);
    const own = UniformsUtils.clone(ShaderLib.physical.uniforms);
    for (const table of ['siteCells', 'siteFloor']) {
      expect(own[table], table).not.toBe(light.uniforms[table]);
      expect(own[table]?.value, table).toBe(light.uniforms[table]?.value);
    }
  });

  it('裝上之後查表，拆掉就是 three 原本的片段', () => {
    const [entry] = LIT_LEVELS;
    const stock = { pars: ShaderChunk.lights_pars_begin, maps: ShaderChunk.lights_fragment_maps };
    if (entry === undefined) {
      throw new Error('沒有燈光算出來的場地');
    }
    const light = installSiteLight(bakeLight(inputOf(entry, 'low').input), RAINING);
    expect(ShaderChunk.lights_pars_begin).toContain('mat2x3 siteLight(');
    expect(ShaderChunk.lights_pars_begin).not.toContain('SITE_INDOOR');
    expect(ShaderChunk.lights_pars_begin).toContain('#define SITE_RAIN');
    expect(ShaderChunk.lights_fragment_maps).toContain('mat2x3 siteLit = siteOpen * siteLight(');
    expect(ShaderChunk.lights_fragment_maps).toContain('#ifdef CAR_CABIN');
    light.moveCar({ x: 3, z: 6, headingRad: Math.PI / 2 }, 1.5, 1.8, 4);
    const car = light.uniforms.siteCar?.value as Float32Array;
    expect([...car.slice(0, 6), car[9] ?? NaN].map((value) => Math.round(value * 10) / 10)).toEqual([9.8, 19.7, 0, 1, 3, 6.6, 4.9]);
    // 車尾的燈：平常一點紅，踩煞車紅得多；倒車再加上白光。
    const rear = (lights: CarLights): number[] => {
      light.setRearLamps(lights);
      return [...car.slice(6, 9)];
    };
    const [idleRed = 0, idleGreen = 0] = rear({ braking: false, reversing: false });
    const [brakeRed = 0, brakeGreen = 0] = rear({ braking: true, reversing: false });
    const [, reverseGreen = 0] = rear({ braking: false, reversing: true });
    expect(idleRed).toBeGreaterThan(idleGreen * 5);
    expect(brakeRed).toBeGreaterThan(idleRed * 3);
    expect(reverseGreen).toBeGreaterThan(brakeGreen * 5);
    installSiteLight(undefined, RAINING);
    expect(ShaderChunk.lights_pars_begin).toBe(stock.pars);
    expect(ShaderChunk.lights_fragment_maps).toBe(stock.maps);
  });

  it('場地是房子的裡面：裡面用算的光，外面照原本的，在開口外面換過去；裡面的四周大家共用一張', () => {
    const baked = bakeLight({
      lights: [],
      blocks: [],
      rooms: [],
      area: [-20, -30, 20, 30],
      height: 10,
      indoor: [{ line: [-6, 30, 6, 30], out: [0, 1] }],
      cellFt: 2,
      floorTexelFt: 1,
    });
    const light = installSiteLight(baked, { ...DRY, indoorMapAt: [0, 5, 10] });
    const { lights_pars_begin: lookup, lights_fragment_maps: use } = ShaderChunk;
    expect(lookup).toContain('#define SITE_INDOOR\n');
    expect(lookup).toContain('clamp( at.xz, vec2( -6.0000000, 30.000000 ), vec2( 6.0000000, 30.000000 ) )');
    expect(lookup).toContain('uniform samplerCube siteIndoorMap;');
    expect(lookup).toContain('- vec3( 0.0000000, 5.0000000, 10.000000 );');
    expect(use).toContain('irradiance *= 1.0 - siteShare;');
    const own = UniformsUtils.clone(ShaderLib.physical.uniforms).siteIndoorMap?.value as Texture;
    expect(own).toBe(light.uniforms.siteIndoorMap?.value);
    // 拍好的那一張接上之後，每個材質手上的都是它。
    const handles = new Map<unknown, { __webglTexture?: string }>([[own, {}]]);
    const captured = new Texture();
    handles.set(captured, { __webglTexture: 'captured' });
    light.showIndoors({ properties: { get: (texture: unknown) => handles.get(texture) } } as unknown as WebGLRenderer, captured);
    expect(handles.get(own)?.__webglTexture).toBe('captured');
  });

  it('厚牆上的門：光只照到門的正前方，門關下來就收掉；沒有說牆多厚的開口跟原本一樣', () => {
    const through = (opening: Partial<LightOpening>): SiteLight =>
      installSiteLight(
        bakeLight({
          lights: [],
          blocks: [],
          rooms: [],
          area: [-20, -30, 20, 30],
          height: 10,
          indoor: [{ line: [-6, 30, 6, 30], out: [0, 1], ...opening }],
          cellFt: 2,
          floorTexelFt: 1,
        }),
        DRY,
      );
    through({});
    expect(ShaderChunk.lights_pars_begin).not.toContain('siteCar[ 10 ]');
    const light = through({ wallFt: 1 });
    expect(ShaderChunk.lights_pars_begin).toContain('siteCar[ 10 ]');
    const door = (): number => (light.uniforms.siteCar?.value as Float32Array)[10] ?? NaN;
    expect(door()).toBe(1);
    light.setDoor(0);
    expect(door()).toBeGreaterThan(0);
    expect(door()).toBeLessThan(0.2);
    light.setDoor(1);
    expect(door()).toBe(1);
  });
});
