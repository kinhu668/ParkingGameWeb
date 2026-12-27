// 第 3 世界（立體停車場，室內：前 4 關是平面，第 5、6 關有上下兩層與坡道）：關卡表、官方路線（零碰撞、3 星、N 秒內、低幀率也過），
// 室內關共同的規矩（車庫環境配室內的光、有到頂的邊界、走道 14–20 ft、起點後面留得下近距離跟車鏡頭），
// 各關「一把停不進去」的掃描在 world3OneSweep*.test.ts。
import { describe, expect, test } from 'vitest';
import { PHYSICS_HZ } from '../src/core/gameConfig';
import { mToFt } from '../src/core/units';
import { runRoute } from '../src/level/autoDriver';
import { challengeTimeS, sessionChallenges } from '../src/level/challenges';
import { nextLevelId, worldLevels } from '../src/level/levelCatalog';
import { routeForLevel } from '../src/level/levelRoutes';
import { stepsToSeconds } from '../src/level/scoring';
import type { Session } from '../src/level/session';
import { GAME_CAMERA_CONFIG } from '../src/render/renderConfig';
import { VEHICLE_CONFIG_SI } from '../src/vehicle/vehicleConfig';

/**
 * 關卡表（docs/web-c2-plan.md）：id、目標時間、時間上限、碰撞上限、這一關少不了的障礙物類型。
 * 環境一律是 parking_garage、天氣一律是 garage、目標是停進去。
 */
const PLAN: readonly (readonly [string, number, number, number, readonly string[]])[] = [
  ['w3_l01', 30, 100, 5, ['clearance_post', 'surf_suv', 'garage_column', 'wall', 'parked_car']],
  ['w3_l05', 40, 130, 5, ['garage_column', 'garage_parapet', 'parked_car']],
  ['w3_l04', 60, 180, 5, ['garage_column', 'wall', 'parked_car']],
  ['w3_l02', 50, 150, 5, ['garage_column', 'parked_car']],
  ['w3_l03', 60, 180, 5, ['garage_column', 'wall', 'parked_car']],
  ['w3_l06', 50, 150, 5, ['garage_column', 'garage_parapet', 'parked_car']],
];

const WORLD_3 = worldLevels(3);
const CASES = WORLD_3.map((level) => [level.id, level] as const);

describe('第 3 世界的關卡表', () => {
  test('表涵蓋第 3 世界的每一關，依關卡順序；同一個世界裡一關接一關', () => {
    expect(PLAN.map(([id]) => id)).toEqual(WORLD_3.map((level) => level.id));
    WORLD_3.forEach((level, index) => {
      expect(nextLevelId(level.id)).toBe(WORLD_3[index + 1]?.id);
    });
  });

  test.each(PLAN)('%s：目標 %i 秒、上限 %i 秒、碰撞上限 %i', (id, targetTimeS, timeLimitS, maxCollisions, obstacleTypes) => {
    const level = WORLD_3.find((candidate) => candidate.id === id);
    expect(level).toMatchObject({
      environment: 'parking_garage',
      weather: 'garage',
      goal: 'park',
      targetTimeS,
      timeLimitS,
      maxCollisions,
    });
    const types = new Set<string>(level?.obstaclesFt.map((obstacle) => obstacle.type));
    for (const type of obstacleTypes) {
      expect(types.has(type), `${id} 應該有 ${type}`).toBe(true);
    }
    // 「N 秒內」的 N = round(0.7 × 目標時間)。
    expect(challengeTimeS(id)).toBe(Math.round(0.7 * targetTimeS));
  });

  test.each(CASES)('%s：起點後面到牆之間放得下近距離跟車鏡頭（開場不會被抬過天花板）', (_id, level) => {
    const bounds = level.boundsFt;
    expect(bounds).toBeDefined();
    if (bounds === undefined) {
      return;
    }
    const { startState } = level.layout;
    // 沿車尾方向走到邊界的距離。
    const behindX = -Math.sin(startState.headingRad);
    const behindZ = Math.cos(startState.headingRad);
    const xFt = mToFt(startState.x);
    const zFt = mToFt(startState.z);
    const reach = [
      behindX > 1e-6 ? (bounds.maxXFt - xFt) / behindX : Infinity,
      behindX < -1e-6 ? (bounds.minXFt - xFt) / behindX : Infinity,
      behindZ > 1e-6 ? (bounds.maxZFt - zFt) / behindZ : Infinity,
      behindZ < -1e-6 ? (bounds.minZFt - zFt) / behindZ : Infinity,
    ];
    // 鏡頭在車尾後面 behindRearM；再留 2 ft，鏡頭才不會貼著牆。
    const cameraBehindFt = mToFt(VEHICLE_CONFIG_SI.lengthM / 2 + GAME_CAMERA_CONFIG.chaseNear.behindRearM);
    expect(Math.min(...reach)).toBeGreaterThanOrEqual(cameraBehindFt + 2);
  });
});

describe.each(CASES)('%s 的官方路線', (id, level) => {
  function drive(decisionEverySteps: number): Session {
    const route = routeForLevel(id);
    if (route === undefined) {
      throw new Error(`${id} 沒有官方路線`);
    }
    return runRoute(level.layout, route, {
      maxSteps: Math.round(level.timeLimitS * PHYSICS_HZ) + PHYSICS_HZ,
      decisionEverySteps,
    });
  }
  const session = drive(1);
  const timeS = session.result === null ? Infinity : stepsToSeconds(session.result.timeSteps);

  test('停妥、0 碰撞、3 星', () => {
    expect(session.status).toBe('parked');
    expect(session.collisions).toBe(0);
    expect(session.result?.stars).toBe(3);
  });

  test('時間在「N 秒內」的 N 以內：N 秒內與零碰撞兩項挑戰都拿得到', () => {
    expect(timeS).toBeLessThanOrEqual(challengeTimeS(id));
    const earned = sessionChallenges(session, challengeTimeS(id));
    for (const challenge of ['time', 'no_collisions'] as const) {
      expect(earned, challenge).toContain(challenge);
    }
  });

  test.each([2, 3])('每 %i 步決策一次（30／20 Hz，低幀率）仍然 0 碰撞停妥', (decisionEverySteps) => {
    const slow = drive(decisionEverySteps);
    expect(slow.status).toBe('parked');
    expect(slow.collisions).toBe(0);
  });
});
