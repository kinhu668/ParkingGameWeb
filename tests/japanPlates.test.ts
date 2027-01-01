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
  test.each(['midsize', 'hatchback'] as const)('停在日本的 %s：沒有美國車牌的框，雨刷左右相反，其他一樣', (model) => {
    const [here, there] = [true, false].map((japan) => createCarModelParts(model, 'high', japan).body);
    const count = (body: typeof here, part: 'trim' | 'paint'): number => body!.get(part)!.getIndex()!.count;
    expect(count(there, 'trim') - count(here, 'trim')).toBe(2 * 6);
    expect(count(here, 'paint')).toBe(count(there, 'paint'));
    /** 雨刷：飾條裡車頂以下、前擋前面那一帶，左右的重心。 */
    const lean = (body: typeof here): number => {
      const at = body!.get('trim')!.getAttribute('position');
      const wipers = Array.from({ length: at.count }, (_, i) => [at.getX(i), at.getY(i), at.getZ(i)] as const).filter(([x, y, z]) => Math.abs(x) < 0.66 && y > 0.85 && z < -0.8);
      return wipers.reduce((sum, [x]) => sum + x, 0) / wipers.length;
    };
    expect(Math.abs(lean(there))).toBeGreaterThan(0.01);
    expect(lean(here)).toBeCloseTo(-lean(there), 2);
  });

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
    expect(regions).toHaveLength(7);
    expect(new Set(regions).size).toBe(7);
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
      // 展示車的牌子照主角車貼：兩個平面，仰角跟著車身，貼在牌框的外面。
      const { body, plateFaces } = createCarModelParts(model, 'low');
      const plates = plateFaces ?? japanPlateBoxes(body.get('plate')!);
      expect(plateFaces !== undefined, model).toBe(model.startsWith('show_'));
      expect(plates.getAttribute('position').count, model).toBe(plateFaces === undefined ? 48 : 8);
      const [width, , length] = sizeOf(plates);
      expect(Math.abs(length! - sizeOf(body.get('plate')!)[2]!), model).toBeLessThan(plateFaces === undefined ? 1e-5 : 0.03);
      expect(width, model).toBeGreaterThan(0.329);
    }
    const models: CarModelId[] = ['midsize', 'jptaxi'];
    const [here, there] = [createParkedCars(carsOf(models), 'low', undefined, 0, '東都'), createParkedCars(carsOf(models), 'low')];
    expect(platesOf(here).geometry.getAttribute('position').count).toBe(2 * 48);
    expect(platesOf(here).geometry.getAttribute('uv')).toBeDefined();
    expect(platesOf(there).geometry.getAttribute('uv')).toBeUndefined();
    const bodyVertices = (cars: ReturnType<typeof createParkedCars>): number =>
      (cars.getObjectByName('parkedCars:midsize:rest') as Mesh).geometry.getAttribute('position').count;
    // 兩塊牌面，加上美國車牌的兩個框。
    expect(bodyVertices(there) - bodyVertices(here)).toBe(48 + 8);
  });

  test('展示車的牌子：前後各一塊，朝外，貼圖不是反的；掛的牌和主角車同一種', () => {
    for (const model of CAR_MODEL_IDS.filter((each) => each.startsWith('show_'))) {
      const [at, normal, uv] = ['position', 'normal', 'uv'].map((name) => createCarModelParts(model, 'high').plateFaces!.getAttribute(name));
      for (const first of [0, 4]) {
        const facing = Math.sign(normal!.getZ(first));
        expect(facing * at!.getZ(first), model).toBeGreaterThan(0);
        // 站在牌子前面看，字的開頭（u = 0）在左邊：車頭那塊的左邊是 +X，車尾的是 −X；頂邊是 v = 1。
        expect([uv!.getX(first), uv!.getX(first + 1), uv!.getY(first + 1), uv!.getY(first + 2)], model).toEqual([0, 1, 0, 1]);
        expect((at!.getX(first + 1) - at!.getX(first)) * facing, model).toBeCloseTo(0.331, 2);
        expect(at!.getY(first + 2) - at!.getY(first + 1), model).toBeGreaterThan(0.1);
      }
    }
    const [kei, boxer, coupe] = parkedPlates(['show_keiroadster', 'show_boxersedan', 'show_gtcoupe'], 0, '東都');
    expect(kei).toMatchObject({ kind: 'kei', classNumber: playerPlate('keiroadster', '東都').classNumber });
    expect(boxer).toMatchObject({ kind: 'private', classNumber: playerPlate('boxersedan', '東都').classNumber });
    expect(coupe).toMatchObject({ kind: 'private', classNumber: '300' });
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
