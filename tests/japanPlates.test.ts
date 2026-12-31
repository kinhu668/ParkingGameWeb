// 日本的車牌（src/vehicle/japanPlates.ts）：哪種車掛哪種牌、同一關不重複、玩家與停著的車都換上，加州的車照舊。
import { Mesh, type BufferGeometry } from 'three';
import { describe, expect, test } from 'vitest';
import { createParkedCars } from '../src/props/parkedCars';
import { createCarMesh } from '../src/vehicle/carMesh';
import { CAR_MODEL_IDS, carModelDimsM, type CarModelId } from '../src/vehicle/carModels';
import { drawPlates, japanPlateBoxes, parkedPlates, playerPlate } from '../src/vehicle/japanPlates';
import { createCarModelParts } from '../src/vehicle/carModelParts';
import { PLAYER_CARS } from '../src/vehicle/playerCars';
import { TRUCK_LIVERY, truckLivery } from '../src/vehicle/truckLivery';
import { SITE_LEVELS } from './siteLevels';

/** 真的在用的地名裡，和編的比較像的幾個：不能撞到。 */
const REAL_REGIONS = ['品川', '富士山', '静岡', '沼津', '伊豆', '横浜', '湘南', '足立', '練馬', '江東', '東京'];
const carsOf = (models: readonly CarModelId[]): Parameters<typeof createParkedCars>[0] =>
  models.map((model, index) => ({ x: 6 * index, y: 0, z: 0, headingRad: 0, variant: 0.2, model }));
const platesOf = (cars: ReturnType<typeof createParkedCars>): Mesh => cars.getObjectByName('parkedCars:plateText') as Mesh;
const sizeOf = (geometry: BufferGeometry): number[] => {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  return [max.x - min.x, max.y - min.y, max.z - min.z];
};

describe('日本的車牌', () => {
  test('輕型車黃牌、計程車與貨運綠牌、其他白牌', () => {
    const kinds = parkedPlates(['keiwagon', 'keitruck', 'jptaxi', 'boxtruck', 'midsize'], 0, '東都').map(({ kind }) => kind);
    expect(kinds).toEqual(['kei', 'kei', 'business', 'business', 'private']);
    expect(playerPlate('keiroadster', '東都').kind).toBe('kei');
    expect(playerPlate('gtcoupe', '東都')).toMatchObject({ kind: 'private', region: '東都', classNumber: '300' });
  });

  test('同一關分兩批建的車、玩家的車，號碼都不一樣；每次都是同一組', () => {
    const models = Array.from({ length: 30 }, () => 'midsize' as const);
    const [first, second] = [parkedPlates(models, 0, '東都'), parkedPlates(models, 30, '東都')];
    const serials = [...first, ...second, playerPlate('liftback', '東都')].map(({ serial }) => serial);
    expect(new Set(serials).size).toBe(61);
    expect(Math.min(...serials)).toBeGreaterThanOrEqual(1);
    expect(Math.max(...serials)).toBeLessThanOrEqual(9999);
    expect(parkedPlates(models, 30, '東都')).toEqual(second);
  });

  test('地名是編的，每個日本的場地一個', () => {
    const regions = SITE_LEVELS.flatMap(({ plan }) => plan.japan ?? []);
    expect(regions).toHaveLength(4);
    expect(new Set(regions).size).toBe(4);
    for (const region of regions) {
      expect(REAL_REGIONS).not.toContain(region);
    }
  });

  test('每塊牌子貼自己的那一格', () => {
    const { on } = drawPlates(parkedPlates(['midsize', 'jptaxi', 'keiwagon'], 0, '東都'));
    const blanks = createCarModelParts('midsize', 'low').body.get('plate')!;
    const cells = [0, 1, 2].map((index) => {
      const uv = on(japanPlateBoxes(blanks), index).getAttribute('uv');
      const [us, vs] = [0, 1].map((axis) => Array.from({ length: uv.count }, (_, i) => uv.array[2 * i + axis] ?? NaN));
      return [Math.min(...us!), Math.max(...us!), Math.min(...vs!), Math.max(...vs!)].map((value) => value.toFixed(3)).join();
    });
    expect(new Set(cells).size).toBe(3);
  });

  test('送貨卡車的店名貼在車身兩側與車尾，不超出車身；其他車沒有', () => {
    const lettering = truckLivery((shape) => shape);
    const [width, height, length] = sizeOf(lettering);
    const dims = carModelDimsM('boxtruck');
    expect(TRUCK_LIVERY).toHaveLength(2);
    expect(width).toBeLessThan(dims.widthM);
    expect(height).toBeLessThan(0.65);
    expect(length).toBeLessThan(dims.lengthM);
    const counts = (['boxtruck', 'boxvan'] as const).map((model) => platesOf(createParkedCars(carsOf([model]), 'low', undefined, 0, '東都')).geometry.getAttribute('position').count);
    expect(counts).toEqual([48 + lettering.getAttribute('position').count, 48]);
  });

  test('停著的車：前後各一塊 33 × 16.5 公分，位置和加州的一樣；原本的牌面不畫', () => {
    for (const model of CAR_MODEL_IDS) {
      const blanks = createCarModelParts(model, 'low').body.get('plate')!;
      const boxes = japanPlateBoxes(blanks);
      expect(boxes.getAttribute('position').count, model).toBe(48);
      const [width, , length] = sizeOf(boxes);
      expect(length, model).toBeCloseTo(sizeOf(blanks)[2]!, 5);
      expect(width, model).toBeGreaterThan(0.329);
    }
    const models: CarModelId[] = ['midsize', 'jptaxi'];
    const [here, there] = [createParkedCars(carsOf(models), 'low', undefined, 0, '東都'), createParkedCars(carsOf(models), 'low')];
    expect(platesOf(here).geometry.getAttribute('position').count).toBe(2 * 48);
    expect(platesOf(here).geometry.getAttribute('uv')).toBeDefined();
    expect(platesOf(there).geometry.getAttribute('uv')).toBeUndefined();
    const bodyVertices = (cars: ReturnType<typeof createParkedCars>): number =>
      (cars.getObjectByName('parkedCars:midsize:rest') as Mesh).geometry.getAttribute('position').count;
    expect(bodyVertices(there) - bodyVertices(here)).toBe(48);
  });

  test('玩家的車：在日本才有貼圖的牌面，前後各一塊，朝外', () => {
    for (const id of ['liftback', 'boxersedan', 'gtcoupe', 'keiroadster'] as const) {
      const paint = PLAYER_CARS[id].paints[0];
      const [here, there] = ['東都', undefined].map((japan) => createCarMesh(id, 'low', { paint, lampsOn: false, japan }).root.getObjectByName('body:plateFace'));
      expect(there, id).toBeUndefined();
      const { geometry } = here as Mesh;
      expect(geometry.getAttribute('position').count, id).toBe(8);
      const [normals, positions] = [geometry.getAttribute('normal'), geometry.getAttribute('position')];
      for (let vertex = 0; vertex < 8; vertex += 1) {
        expect(normals.getZ(vertex) * positions.getZ(vertex), id).toBeGreaterThan(0);
      }
    }
  });

  test('豆腐店的字：只有在日本的熊貓車，左右兩邊的門上，從外面看不是反的', () => {
    const lettering = (paint: string, japan?: string): Mesh | undefined =>
      createCarMesh('liftback', 'low', { paint, lampsOn: false, japan }).root.getObjectByName('body:lettering') as Mesh | undefined;
    expect(lettering('panda')).toBeUndefined();
    expect(lettering('red', '夕陽')).toBeUndefined();
    const { geometry } = lettering('panda', '夕陽')!;
    const [at, normal, uv] = [geometry.getAttribute('position'), geometry.getAttribute('normal'), geometry.getAttribute('uv')];
    // 第一個字的那一頭（u 最小）：右邊的門在車尾，左邊的在車頭。
    const first = Math.min(...Array.from({ length: uv.count }, (_, i) => uv.getX(i)));
    const starts = Array.from({ length: at.count }, (_, i) => i).filter((i) => uv.getX(i) === first);
    expect(new Set(starts.map((i) => Math.sign(at.getX(i))))).toEqual(new Set([-1, 1]));
    for (const i of starts) {
      expect(Math.sign(at.getZ(i))).toBe(Math.sign(at.getX(i)));
      expect(normal.getX(i) * at.getX(i)).toBeGreaterThan(0);
    }
  });
});
