// 坡上的車速（bicycleModel 的 slopeAccelMps2）與斜坡試作關上的溜車量測。
import { describe, expect, test } from 'vitest';
import { FIXED_STEP_SECONDS, PHYSICS_HZ } from '../src/core/gameConfig';
import { degToRad, mToFt, mphPerSToMps2, mphToMps, mpsToMph } from '../src/core/units';
import { obbFromFt } from '../src/level/collision';
import { resolveLevelRequest, LEVEL_IDS, levelById } from '../src/level/levelCatalog';
import { startSession, stepSession } from '../src/level/session';
import { SLOPE_TEST_LEVEL_ID, slopeTestLevel } from '../src/level/slopeTestLevel';
import { slopedPlane } from '../src/level/terrain';
import { stepVehicle, type DriveInput, type VehicleState } from '../src/vehicle/bicycleModel';

const NO_PEDALS: DriveInput = { throttle: 0, steer: 0 };
const BRAKE: DriveInput = { throttle: 0, steer: 0, brake: true };
const GAS: DriveInput = { throttle: 1, steer: 0 };

const DOWNHILL_DEG = 90;
const UPHILL_DEG = 270;

/** 空曠的坡面上從靜止開始，一直給同一個輸入；回傳沿車頭方向走的距離（ft）與車速（mph）。 */
function run(percent: number, headingDeg: number, input: DriveInput, seconds: number) {
  const startState: VehicleState = {
    x: 0,
    z: 0,
    headingRad: degToRad(headingDeg),
    speedMps: 0,
    steerRad: 0,
  };
  let session = startSession({
    spot: slopeTestLevel().layout.spot,
    startState,
    ...(percent === 0 ? {} : { terrain: slopedPlane(degToRad(DOWNHILL_DEG), percent) }),
  });
  // 第一個駕駛輸入之前車不會溜：先點一下剎車再開始量。
  session = stepSession(session, BRAKE);
  for (let step = 0; step < Math.round(seconds * PHYSICS_HZ); step += 1) {
    session = stepSession(session, input);
  }
  const eastFt = mToFt(session.vehicle.x);
  return {
    aheadFt: headingDeg === DOWNHILL_DEG ? eastFt : -eastFt,
    speedMph: mpsToMph(session.vehicle.speedMps),
  };
}

/** 一步之後的車速（m/s）。 */
const speedAfterStep = (speedMps: number, input: DriveInput, slopeAccel: number): number =>
  stepVehicle(
    { x: 0, z: 0, headingRad: 0, speedMps, steerRad: 0 },
    input,
    FIXED_STEP_SECONDS,
    slopeAccel,
  ).speedMps;

describe('stepVehicle 的 slopeAccelMps2', () => {
  const state: VehicleState = { x: 1, z: 2, headingRad: 0.3, speedMps: 3.7, steerRad: 0.2 };

  test.each([NO_PEDALS, BRAKE, GAS, { throttle: -1, steer: 1 } as const])(
    '0（與 -0）逐位元等於不給：%o',
    (input) => {
      const flat = stepVehicle(state, input, FIXED_STEP_SECONDS);
      expect(stepVehicle(state, input, FIXED_STEP_SECONDS, 0)).toEqual(flat);
      expect(stepVehicle(state, input, FIXED_STEP_SECONDS, -0)).toEqual(flat);
    },
  );

  test('很小的坡度與平地幾乎一樣：油門的淨加速度仍是 6 mph/s', () => {
    for (const input of [NO_PEDALS, BRAKE, GAS]) {
      for (const speed of [0, 2, -2]) {
        expect(speedAfterStep(speed, input, 1e-9)).toBeCloseTo(speedAfterStep(speed, input, 0), 8);
      }
    }
  });

  test('阻力與剎車只抵抗運動：會停在剛好 0，不會讓車反向', () => {
    const slow = 0.01;
    // 重力 2 mph/s 比滑行阻力 3 小：往上滑的車停住；剎車時再陡也停住。
    expect(speedAfterStep(slow, NO_PEDALS, mphPerSToMps2(-2))).toBe(0);
    expect(speedAfterStep(slow, BRAKE, mphPerSToMps2(-5.3))).toBe(0);
    expect(speedAfterStep(-slow, BRAKE, mphPerSToMps2(-5.3))).toBe(0);
  });

  test('溜車不會超過前進、倒車的最高車速', () => {
    expect(speedAfterStep(mphToMps(18), NO_PEDALS, mphPerSToMps2(5.3))).toBe(mphToMps(18));
    expect(speedAfterStep(mphToMps(-9), NO_PEDALS, mphPerSToMps2(-5.3))).toBe(mphToMps(-9));
  });
});

describe('從靜止溜車', () => {
  const GRADES = [0, 8, 12, 13, 14, 15, 18, 20, 25];

  // 量測表（docs/web-c3-plan.md §6；撐得住 14% 之後重量過）：坡度、放開踏板 2 秒與 5 秒溜多遠（ft）、5 秒時的車速（mph）。
  // 車頭朝上坡時往後溜的數字相同（25% 到 4 秒左右碰到倒車的最高車速 9 mph 為止）。
  test.each([
    [15, 0.75, 4.65, 1.27],
    [18, 2.61, 16.28, 4.43],
    [20, 3.85, 23.93, 6.51],
    [25, 6.86, 42.66, 11.6],
  ])('%d%%：2 秒溜 %d ft、5 秒溜 %d ft、%d mph', (percent, after2Ft, after5Ft, mphAt5) => {
    expect(run(percent, DOWNHILL_DEG, NO_PEDALS, 2).aheadFt).toBeCloseTo(after2Ft, 2);
    const later = run(percent, DOWNHILL_DEG, NO_PEDALS, 5);
    expect(later.aheadFt).toBeCloseTo(after5Ft, 2);
    expect(later.speedMph).toBeCloseTo(mphAt5, 2);
  });

  test.each([0, 8, 12, 13, 14])('%d%%：完全不動', (percent) => {
    expect(run(percent, DOWNHILL_DEG, NO_PEDALS, 5)).toEqual({ aheadFt: 0, speedMph: 0 });
  });

  test.each([
    [20, 1.3],
    [25, 2.3],
  ])('%d%%：每秒加快約 %d mph；車頭朝上坡就往後溜一樣快', (percent, mphPerS) => {
    const down = run(percent, DOWNHILL_DEG, NO_PEDALS, 2);
    const up = run(percent, UPHILL_DEG, NO_PEDALS, 2);
    expect(down.speedMph / 2).toBeCloseTo(mphPerS, 1);
    expect(up.speedMph).toBeCloseTo(-down.speedMph, 9);
    expect(up.aheadFt).toBeCloseTo(-down.aheadFt, 9);
  });

  test.each(GRADES)('%d%%：踩著剎車一動也不動', (percent) => {
    for (const headingDeg of [DOWNHILL_DEG, UPHILL_DEG]) {
      const { aheadFt, speedMph } = run(percent, headingDeg, BRAKE, 5);
      expect(Math.abs(aheadFt)).toBe(0);
      expect(Math.abs(speedMph)).toBe(0);
    }
  });

  test.each([
    [20, 1.7],
    [25, 0.68],
  ])('%d%% 上坡全油門：從靜止起步，每秒只加快約 %d mph', (percent, mphPerS) => {
    const up = run(percent, UPHILL_DEG, GAS, 2);
    expect(up.speedMph / 2).toBeCloseTo(mphPerS, 1);
  });
});

describe('溜車頂著障礙物', () => {
  test('放開踏板溜到停著的車上：只計一次碰撞，之後一直頂著也不再計', () => {
    let session = startSession({
      spot: slopeTestLevel().layout.spot,
      startState: { x: 0, z: 0, headingRad: degToRad(DOWNHILL_DEG), speedMps: 0, steerRad: 0 },
      terrain: slopedPlane(degToRad(DOWNHILL_DEG), 20),
      obstacles: [
        obbFromFt({ centerXFt: 20, centerZFt: 0, headingDeg: 90, widthFt: 6, lengthFt: 15 }),
      ],
    });
    session = stepSession(session, BRAKE);
    for (let step = 0; step < 30 * PHYSICS_HZ; step += 1) {
      session = stepSession(session, NO_PEDALS);
    }
    expect(session.collisions).toBe(1);
    // 停在障礙物前面，沒有被彈走也沒有穿過去。
    expect(mToFt(session.vehicle.x)).toBeGreaterThan(4);
    expect(mToFt(session.vehicle.x)).toBeLessThanOrEqual(5);
  });
});

describe('斜坡試作關', () => {
  test('只能用網址進去：不在關卡目錄裡，坡度可以指定', () => {
    expect(LEVEL_IDS).not.toContain(SLOPE_TEST_LEVEL_ID);
    expect(levelById(SLOPE_TEST_LEVEL_ID)).toBeUndefined();
    const request = resolveLevelRequest(SLOPE_TEST_LEVEL_ID, 20);
    expect(request.kind).toBe('level');
    if (request.kind === 'level') {
      expect(request.level.id).toBe(SLOPE_TEST_LEVEL_ID);
      expect(request.level.layout.terrain?.heightAt(100, 0)).toBeCloseTo(-20, 9);
    }
    expect(slopeTestLevel().layout.terrain?.heightAt(100, 0)).toBeCloseTo(-12, 9);
    expect(slopeTestLevel(0).layout.terrain).toBeUndefined();
  });

  test('20%：放開踏板往下坡溜，踩剎車停住', () => {
    let session = startSession(slopeTestLevel(20).layout);
    const startX = session.vehicle.x;
    for (let step = 0; step < 2 * PHYSICS_HZ; step += 1) {
      session = stepSession(session, NO_PEDALS);
    }
    // 還沒有駕駛輸入：車停著、計時沒開始。
    expect(session.vehicle.x).toBe(startX);
    expect(session).toMatchObject({ status: 'ready', elapsedSteps: 0 });
    session = stepSession(session, BRAKE);
    for (let step = 0; step < 2 * PHYSICS_HZ; step += 1) {
      session = stepSession(session, NO_PEDALS);
    }
    expect(mToFt(session.vehicle.x - startX)).toBeGreaterThan(3);
    for (let step = 0; step < PHYSICS_HZ; step += 1) {
      session = stepSession(session, BRAKE);
    }
    expect(session.vehicle.speedMps).toBe(0);
    expect(session.collisions).toBe(0);
  });
});
