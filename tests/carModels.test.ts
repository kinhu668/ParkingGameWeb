// 車款表：轎車就是 VehicleConfig 的那一台；其餘車款的佔地不超過轎車，關卡的路線才不會因為換車款而開不過。
import { describe, expect, test } from 'vitest';
import { ftToM, mToFt } from '../src/core/units';
import {
  CAR_MODEL_DIMS_FT,
  CAR_MODEL_IDS,
  CAR_MODEL_OUTLINES_FT,
  carModelDimsM,
  carModelMix,
  type CarModelId,
} from '../src/vehicle/carModels';
import { PLAYER_CARS } from '../src/vehicle/playerCars';
import { VEHICLE_CONFIG_SI, VEHICLE_CONFIG_US } from '../src/vehicle/vehicleConfig';
import { MIXED_CAR_MODEL_IDS } from './mixedCars';

const EVERYDAY = ['sedan', 'midsize', 'crossover', 'hatchback'] as const;
/** 第 4 世界擋路的大車。 */
const WORK_VEHICLES: readonly CarModelId[] = ['landscaper', 'flatbed', 'camper', 'van', 'surfer'];
/** 停在休息站的展示車：主角車的 id。 */
const SHOWN = ['liftback', 'softtop', 'gtcoupe', 'hothatch', 'turbosedan', 'boxersedan', 'keiroadster'] as const;
/** 日本當地的車：真車的長、車身寬、高、軸距（公尺，docs/web-japan-plan.md §3）；計程車的高含車頂燈。 */
const JAPANESE: Partial<Record<CarModelId, readonly [lengthM: number, bodyM: number, heightM: number, wheelbaseM: number]>> = {
  keiwagon: [3.395, 1.475, 1.79, 2.52],
  keitruck: [3.395, 1.475, 1.78, 1.905],
  jptaxi: [4.4, 1.695, 1.875, 2.75],
  boxvan: [4.695, 1.73, 1.89, 2.85],
  boxtruck: [6.1, 1.995, 2.97, 3.4],
  bubble: [2.995, 1.295, 1.36, 1.8],
  trike: [2.97, 1.295, 1.455, 1.95],
};

describe('車款表', () => {
  test('轎車排第一，新車款加在最後面', () => {
    expect(CAR_MODEL_IDS).toEqual([
      'sedan',
      'rally',
      'widebody',
      'fastback',
      'roadster',
      'suv',
      'minivan',
      'midsize',
      'pickup',
      'crossover',
      'hatchback',
      'landscaper',
      'flatbed',
      'camper',
      'van',
      'surfer',
      'keiwagon',
      'keitruck',
      'jptaxi',
      'boxvan',
      'boxtruck',
      'bubble',
      'trike',
      'show_liftback',
      'show_softtop',
      'show_gtcoupe',
      'show_hothatch',
      'show_turbosedan',
      'show_boxersedan',
      'show_keiroadster',
    ]);
  });

  test('隨機配車只抽這八款：四款日常車、四款跑車（清單一變，每一關沒指定車款的停放車都會換款）', () => {
    expect([...MIXED_CAR_MODEL_IDS].sort()).toEqual([...EVERYDAY, 'rally', 'widebody', 'fastback', 'roadster'].sort());
  });

  test('轎車的尺寸就是玩家車的 VehicleConfig', () => {
    expect(CAR_MODEL_DIMS_FT.sedan).toEqual({
      lengthFt: VEHICLE_CONFIG_US.lengthFt,
      widthFt: VEHICLE_CONFIG_US.widthFt,
      heightFt: VEHICLE_CONFIG_US.heightFt,
      wheelbaseFt: VEHICLE_CONFIG_US.wheelbaseFt,
    });
    expect(carModelDimsM('sedan')).toEqual({
      lengthM: VEHICLE_CONFIG_SI.lengthM,
      widthM: VEHICLE_CONFIG_SI.widthM,
      heightM: VEHICLE_CONFIG_SI.heightM,
      wheelbaseM: VEHICLE_CONFIG_SI.wheelbaseM,
      axlesZM: [-VEHICLE_CONFIG_SI.wheelbaseM / 2, VEHICLE_CONFIG_SI.wheelbaseM / 2],
    });
  });

  test.each(MIXED_CAR_MODEL_IDS)('%s：佔地不超過轎車，比例像一台車', (model) => {
    const dims = CAR_MODEL_DIMS_FT[model];
    expect(dims.lengthFt).toBeLessThanOrEqual(VEHICLE_CONFIG_US.lengthFt);
    expect(dims.widthFt).toBeLessThanOrEqual(VEHICLE_CONFIG_US.widthFt);
    expect(dims.lengthFt).toBeGreaterThanOrEqual(12);
    expect(dims.widthFt).toBeGreaterThanOrEqual(5.5);
    expect(dims.heightFt).toBeGreaterThan(3.8);
    expect(dims.heightFt).toBeLessThan(5.6);
    // 軸距佔車長的五到七成：前後懸都留得下輪拱。
    expect(dims.wheelbaseFt / dims.lengthFt).toBeGreaterThan(0.5);
    expect(dims.wheelbaseFt / dims.lengthFt).toBeLessThan(0.7);
    expect(carModelDimsM(model).lengthM).toBeCloseTo(ftToM(dims.lengthFt), 12);
  });

  test.each(SHOWN)('show_%s：大小、軸距、從上面看的外形就是主角車的，外形另外加上後視鏡', (id) => {
    const { lengthM, widthM, heightM, wheelbaseM, frontAxleM, rearAxleM, bodyM } = PLAYER_CARS[id];
    const dims = carModelDimsM(`show_${id}`);
    for (const [shown, own] of [[dims.lengthM, lengthM], [dims.widthM, widthM], [dims.heightM, heightM], [dims.wheelbaseM, wheelbaseM], [dims.axlesZM[0], -frontAxleM], [dims.axlesZM[1], rearAxleM]] as const) {
      expect(shown).toBeCloseTo(own, 9);
    }
    const [body, mirrors, ...others] = CAR_MODEL_OUTLINES_FT[`show_${id}`];
    expect(others).toEqual([]);
    expect(body?.map(([across, along]) => [ftToM(across), ftToM(along)].map((value) => value.toFixed(6)))).toEqual(bodyM.map((point) => point.map((value) => value.toFixed(6))));
    // 鏡子兩邊剛好到車寬，前後 0.4–0.8 ft。
    const [across, along] = [0, 1].map((axis) => (mirrors ?? []).map((point) => point[axis] ?? NaN));
    expect(Math.max(...across!)).toBeCloseTo(mToFt(widthM) / 2, 9);
    expect(Math.min(...across!)).toBeCloseTo(-mToFt(widthM) / 2, 9);
    expect(Math.max(...along!) - Math.min(...along!)).toBeGreaterThan(0.4);
    expect(Math.max(...along!) - Math.min(...along!)).toBeLessThan(0.8);
  });

  test.each(CAR_MODEL_IDS.filter((model) => !MIXED_CAR_MODEL_IDS.includes(model) && !WORK_VEHICLES.includes(model) && !model.startsWith('show_') && JAPANESE[model] === undefined))(
    '%s：只由關卡指定的車款比轎車高，大小與比例像一台車',
    (model) => {
      const dims = CAR_MODEL_DIMS_FT[model];
      expect(dims.lengthFt).toBeGreaterThanOrEqual(13);
      expect(dims.widthFt).toBeGreaterThanOrEqual(5.5);
      expect(dims.heightFt).toBeGreaterThan(VEHICLE_CONFIG_US.heightFt);
      expect(dims.lengthFt).toBeLessThanOrEqual(18);
      expect(dims.widthFt).toBeLessThanOrEqual(7);
      expect(dims.heightFt).toBeLessThan(6.6);
      expect(dims.wheelbaseFt / dims.lengthFt).toBeGreaterThan(0.5);
      expect(dims.wheelbaseFt / dims.lengthFt).toBeLessThan(0.7);
      expect(carModelDimsM(model).lengthM).toBeCloseTo(ftToM(dims.lengthFt), 12);
    },
  );

  test.each(WORK_VEHICLES)('%s：貨車、露營車、載著長板的休旅車，前懸比後懸短，車軸在車子底下', (model) => {
    const { lengthFt, widthFt, heightFt, wheelbaseFt, axleShiftFt = 0 } = CAR_MODEL_DIMS_FT[model];
    expect(lengthFt).toBeGreaterThan(18);
    expect(lengthFt).toBeLessThanOrEqual(20);
    expect(widthFt).toBeGreaterThan(6.5);
    expect(widthFt).toBeLessThanOrEqual(7);
    expect(heightFt).toBeGreaterThan(6.6);
    expect(heightFt).toBeLessThan(10);
    expect(wheelbaseFt / lengthFt).toBeGreaterThan(0.5);
    expect(axleShiftFt).toBeLessThan(0);
    const [front, rear] = carModelDimsM(model).axlesZM.map(mToFt) as [number, number];
    expect(rear - front).toBeCloseTo(wheelbaseFt, 9);
    // 前懸 2.5–4 ft：平頭的貨車、短車頭的廂型車、老休旅車都在這裡面。
    expect(front + lengthFt / 2).toBeGreaterThan(2.5);
    expect(front + lengthFt / 2).toBeLessThan(4);
  });

  test.each(Object.entries(JAPANESE) as [CarModelId, readonly [number, number, number, number]][])(
    '%s：長、高、軸距是真車的（差不到 1 公分），寬是車身再加兩邊的後視鏡',
    (model, [lengthM, bodyM, heightM, wheelbaseM]) => {
      const dims = carModelDimsM(model);
      expect(Math.abs(dims.lengthM - lengthM)).toBeLessThan(0.01);
      expect(Math.abs(dims.heightM - heightM)).toBeLessThan(0.01);
      expect(Math.abs(dims.wheelbaseM - wheelbaseM)).toBeLessThan(0.01);
      expect(dims.widthM - bodyM).toBeGreaterThan(0.05);
      expect(dims.widthM - bodyM).toBeLessThan(0.25);
      // 兩根車軸都在車子底下；三輪貨車的單一前輪緊接在船頭尖後面。
      expect(dims.axlesZM[0]).toBeGreaterThan(-dims.lengthM / 2 + (model === 'trike' ? 0.32 : 0.4));
      expect(dims.axlesZM[1]).toBeLessThan(dims.lengthM / 2 - 0.4);
    },
  );

  // 家用房車（midsize）與轎車同樣的長寬，其餘的大車都比轎車長、寬。
  test.each(['suv', 'minivan', 'midsize', 'pickup'] as const)('%s：佔地不比轎車小', (model) => {
    const dims = CAR_MODEL_DIMS_FT[model];
    expect(dims.lengthFt).toBeGreaterThanOrEqual(VEHICLE_CONFIG_US.lengthFt);
    expect(dims.widthFt).toBeGreaterThanOrEqual(VEHICLE_CONFIG_US.widthFt);
  });

  test('每一款車的尺寸彼此不同（不是同一台車換皮）', () => {
    const footprints = CAR_MODEL_IDS.map((model) => {
      const dims = CAR_MODEL_DIMS_FT[model];
      return `${dims.lengthFt}x${dims.widthFt}x${dims.heightFt}x${dims.wheelbaseFt}`;
    });
    expect(new Set(footprints).size).toBe(CAR_MODEL_IDS.length);
  });
});

describe('車款組合（carModelMix）', () => {
  test('同一個 key 永遠是同一串；台數變多，前面幾台不變', () => {
    const mix = carModelMix('w1_l10', 23);
    expect(mix).toHaveLength(23);
    expect(carModelMix('w1_l10', 23)).toEqual(mix);
    expect(carModelMix('w1_l10', 4)).toEqual(mix.slice(0, 4));
    expect(carModelMix('w1_l10', 0)).toEqual([]);
  });

  test('不同的 key 是不同的順序', () => {
    const keys = ['w1_l03', 'w1_l04', 'w1_l05', 'w1_l10', 'w1_l08', 'w1_l09', 'w1_l03:lot', 'lot:1'];
    const mixes = new Set(keys.map((key) => carModelMix(key, 10).join(',')));
    expect(mixes.size).toBeGreaterThanOrEqual(keys.length - 1);
  });

  test.each(['w1_l03', 'w1_l08:lot', 'lot:20261110', ''])(
    '「%s」：每五台是四款日常車各一台、加一台跑車（四款輪流），相鄰兩台不同款',
    (key) => {
      const mix = carModelMix(key, 60);
      const sports: CarModelId[] = [];
      for (let start = 0; start < mix.length; start += 5) {
        const round = mix.slice(start, start + 5);
        for (const model of EVERYDAY) {
          expect(round.filter((each) => each === model)).toHaveLength(1);
        }
        sports.push(...round.filter((model) => !EVERYDAY.some((each) => each === model)));
      }
      expect(sports).toHaveLength(12);
      expect(new Set(sports.slice(0, 4)).size).toBe(4);
      mix.forEach((model, index) => {
        expect(model).not.toBe(mix[index + 1]);
      });
    },
  );
});
