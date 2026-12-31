// 車擺在某個位置會碰到什麼：車道口最低的那個角壓得過去；撞不到的佈景車，車擠不進去。
import { expect, test } from 'vitest';
import { scaled } from '../src/core/outline';
import { degToRad, ftToM } from '../src/core/units';
import { obstacleOf, place, shapeOf, vehicleHits } from '../src/level/collision';
import { levelById } from '../src/level/levelCatalog';
import type { LevelDefinition } from '../src/level/levelSchema';
import type { VehicleState } from '../src/vehicle/bicycleModel';
import { CAR_MODEL_OUTLINES_FT } from '../src/vehicle/carModels';
import { SITE_LEVELS } from './siteLevels';

const placedAt = (xFt: number, zFt: number, headingDeg: number) => ({ x: ftToM(xFt), z: ftToM(zFt), headingRad: degToRad(headingDeg) });
const carAt = ({ layout }: LevelDefinition, xFt: number, zFt: number, headingDeg: number): VehicleState => ({ ...layout.startState, ...placedAt(xFt, zFt, headingDeg) });

test('4-2 倒車出車道口，輪胎壓到人行道最低的那個角：不擋', () => {
  const level = levelById('w4_l02');
  if (level === undefined) {
    throw new Error('沒有 w4_l02');
  }
  expect(vehicleHits(carAt(level, -63.99, -3.86, 108.78), level.layout.obstacles ?? [])).toEqual([]);
});

test.each(SITE_LEVELS)('$id：撞不到的佈景車，車擠不進去', ({ level, plan }) => {
  const { boundsFt, layout } = level;
  if (boundsFt === undefined) {
    throw new Error(`${level.id} 沒有 bounds`);
  }
  // 每 1 ft、每 10 度擺一次：壓得到這台車、別的都沒碰到，就是擠得進去（要標 always）。
  const fits = plan.cars.filter(({ always }) => always !== true).filter(({ x, z, headingDeg, model }) => {
    const shown = obstacleOf(CAR_MODEL_OUTLINES_FT[model].map((outline) => shapeOf(place(scaled(outline, ftToM(1)), placedAt(x, z, headingDeg)))));
    for (let atX = Math.max(boundsFt.minXFt, x - 18); atX <= Math.min(boundsFt.maxXFt, x + 18); atX += 1) {
      for (let atZ = Math.max(boundsFt.minZFt, z - 18); atZ <= Math.min(boundsFt.maxZFt, z + 18); atZ += 1) {
        for (let turn = 0; turn < 360; turn += 10) {
          const car = carAt(level, atX, atZ, turn);
          if (vehicleHits(car, [shown]).length > 0 && vehicleHits(car, layout.obstacles ?? []).length === 0) {
            return true;
          }
        }
      }
    }
    return false;
  });
  expect(fits).toEqual([]);
});
