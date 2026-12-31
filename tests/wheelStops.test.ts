// 日本停車場的車輪擋（SitePlan.wheelStops）：輪胎頂到就停住，放開踏板要算停妥；旁邊停著的車，輪胎都在輪擋前面，沒有壓上去的。
import { describe, expect, test } from 'vitest';
import { forward } from '../src/core/heading';
import { degToRad, ftToM } from '../src/core/units';
import { obbsOverlap, type Obb } from '../src/level/collision';
import { softBump, type SoftBump } from '../src/level/hitEvents';
import { LEVELS } from '../src/level/levelCatalog';
import { WHEEL_STOP_FT } from '../src/level/obstacleOutlines';
import { startSession, stepSession, type Session } from '../src/level/session';
import { sitePlanOf } from '../src/sites';
import { createCarModelParts } from '../src/vehicle/carModelParts';

const CASES = LEVELS.flatMap((level) => {
  const stops = sitePlanOf(level)?.wheelStops ?? [];
  return stops.length === 0 ? [] : [[level.id, level, stops] as const];
});

const RELEASED = { throttle: 0, steer: 0, brake: false } as const;

describe.each(CASES)('%s 的車輪擋', (_id, level, stops) => {
  const { spotFt, layout, obstaclesFt } = level;

  // 差幾度的時候只有一個輪子頂到。
  test.each([
    ['車頭朝裡開進去', 1, 0], ['車頭朝裡，歪 2°', 1, 2], ['倒車進去', -1, 0], ['倒車，歪 2°', -1, -2],
  ] as const)('%s，一直踩到車子停住，放開就停妥', (_name, throttle, offDeg) => {
    const inDeg = (spotFt.headInHeadingDeg ?? 0) + offDeg;
    const into = forward(degToRad(inDeg));
    const start = { ...layout.startState, x: ftToM(spotFt.centerXFt - 16 * into.x), z: ftToM(spotFt.centerZFt - 16 * into.z), headingRad: degToRad(inDeg + (throttle > 0 ? 0 : 180)) };
    let session: Session = startSession({ ...layout, startState: start });
    const bumps: SoftBump[] = [];
    const drive = (steps: number, input: Parameters<typeof stepSession>[1]): void => {
      for (let step = 0; step < steps; step += 1) {
        const before = session;
        session = stepSession(session, input);
        const bump = softBump(before, session);
        if (bump !== null) {
          bumps.push(bump);
        }
      }
    };
    drive(8 * 60, { ...RELEASED, throttle });
    expect(session.vehicle.speedMps).toBe(0);
    // 頂到的那一下響一聲，一直踩著不會再響。
    expect(bumps).toEqual([{ on: 'wheelStop', speedMps: expect.any(Number) as number }]);
    drive(2 * 60, RELEASED);
    expect(session.status).toBe('parked');
    expect(session.collisions).toBe(0);
  });

  test('停著的車，輪胎沒有壓在輪擋上', () => {
    const blocks = stops.map(({ x, z, headingDeg }): Obb => ({
      x: ftToM(x), z: ftToM(z), headingRad: degToRad(headingDeg),
      halfWidthM: ftToM(WHEEL_STOP_FT.length / 2), halfLengthM: ftToM(WHEEL_STOP_FT.depth / 2),
    }));
    for (const { model, centerXFt, centerZFt, headingDeg } of obstaclesFt) {
      if (model === undefined) {
        continue;
      }
      const { radiusM, widthM, centers } = createCarModelParts(model, 'low').wheel;
      // 輪胎在輪擋的高度，前後各伸到離輪心這麼遠。
      const reachM = Math.sqrt(radiusM ** 2 - (radiusM - ftToM(WHEEL_STOP_FT.height)) ** 2);
      const [headingRad, ahead] = [degToRad(headingDeg), forward(degToRad(headingDeg))];
      for (const [side, , back] of centers) {
        for (const x of [side, -side]) {
          const tire: Obb = {
            x: ftToM(centerXFt) - ahead.z * x - ahead.x * back, z: ftToM(centerZFt) + ahead.x * x - ahead.z * back,
            headingRad, halfWidthM: widthM / 2, halfLengthM: reachM,
          };
          expect(blocks.some((block) => obbsOverlap(tire, block)), `${model} (${centerXFt}, ${centerZFt})`).toBe(false);
        }
      }
    }
  });
});
