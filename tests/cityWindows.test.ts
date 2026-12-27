// 夜晚城市的材質（src/materials/cityWindows.ts）：一面牆湊成整數格、窗洞不超出自己那一格；每一種幾何都帶著著色器要讀的資料
// （少一個，整座城市就合併不成一個網格）；只有 high 算房間裡面。不開 WebGL。
import { PlaneGeometry, type BufferGeometry } from 'three';
import { describe, expect, test } from 'vitest';
import { bare, createCityMaterial, shining, windowed, type CityLights, type Windows } from '../src/materials/cityWindows';
import { glslFloat } from '../src/materials/shaderPatch';

const SASH: Windows = { kind: 'home', cell: [6.4, 10.4], pane: [3.2, 6], sill: 2.3, reveal: 0.55, split: [1, 2], room: 2, lit: 0.42 };
const RIBBON: Windows = { kind: 'office', cell: [5, 12.2], pane: [5, 6], sill: 3, reveal: 0.35, split: [1, 1], room: 4, lit: 0.36 };
const LIGHTS: CityLights = { moon: { x: 0.6, y: 0.8, z: 0 }, neon: [[-4, 4, 10, 14, -20, 9]], deck: [-44, 26, 24, 0], street: -48, lamps: [[0, 0], [30, -12.5]] };

const facade = (windows: Windows, wide: number, high: number): BufferGeometry => windowed(new PlaneGeometry(wide, high), wide, high, windows, 'brick', 7);

/** 一格的寬與高、窗洞的寬與高。 */
function gridOf(geometry: BufferGeometry): readonly [across: number, storey: number, glassWide: number, glassHigh: number] {
  const grid = geometry.getAttribute('grid');
  return [grid.getX(0), grid.getY(0), grid.getZ(0), grid.getW(0)];
}

describe('夜晚城市的窗', () => {
  test.each([
    [30, 25],
    [4, 6],
    [61.7, 48.3],
  ])('%d × %d ft 的牆：整數格剛好鋪滿，窗洞留在格子裡', (wide, high) => {
    const geometry = facade(SASH, wide, high);
    const uv = Array.from(geometry.getAttribute('uv').array);
    const columns = Math.max(...uv.filter((_, index) => index % 2 === 0));
    const rows = Math.max(...uv.filter((_, index) => index % 2 === 1));
    const [across, storey, glassWide, glassHigh] = gridOf(geometry);
    expect([columns % 1, rows % 1]).toEqual([0, 0]);
    expect(across * columns).toBeCloseTo(wide, 3);
    expect(storey * rows).toBeCloseTo(high, 3);
    expect(glassWide).toBeLessThan(across);
    expect(SASH.sill + glassHigh).toBeLessThan(storey);
  });

  test('帶狀窗一格接著一格，中間沒有牆', () => {
    const [across, , glassWide] = gridOf(facade(RIBBON, 57, 70));
    expect(glassWide).toBe(across);
  });

  test('每一種幾何都帶著頂點著色器要讀的資料', () => {
    const { vertexShader } = createCityMaterial('low', LIGHTS);
    const names = [...vertexShader.matchAll(/attribute vec4 (\w+);/g)].map(([, name = '']) => name);
    expect(names).toHaveLength(3);
    for (const geometry of [bare(new PlaneGeometry()), shining(new PlaneGeometry()), facade(SASH, 30, 25)]) {
      for (const name of names) {
        expect(geometry.getAttribute(name).itemSize, name).toBe(4);
        expect(geometry.getAttribute(name).count, name).toBe(geometry.getAttribute('position').count);
      }
    }
  });

  test('只有 high 算房間裡面；每一盞燈都寫進著色器，明暗與色彩空間照遊戲的設定', () => {
    expect(createCityMaterial('high', LIGHTS).defines).toHaveProperty('ROOMS');
    expect(createCityMaterial('low', LIGHTS).defines).not.toHaveProperty('ROOMS');
    const { fragmentShader } = createCityMaterial('low', LIGHTS);
    for (const words of ['vec2 LAMPS[ 2 ]', `vec2( ${glslFloat(30)}, ${glslFloat(-12.5)} )`, 'vec4 NEON[ 1 ]', '#include <tonemapping_fragment>', '#include <colorspace_fragment>']) {
      expect(fragmentShader).toContain(words);
    }
  });
});
