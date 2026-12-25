// 第 2 世界（坡道路邊停車）的前幾關：關卡表、官方路線（零碰撞、3 星、N 秒內、輪子打向路緣、低幀率也過），
// 以及坡度該有的樣子（第 1 關不會溜，其餘的放開踏板就溜）。
import { describe, expect, test } from 'vitest';
import { PHYSICS_HZ } from '../src/core/gameConfig';
import { mToFt, radToDeg } from '../src/core/units';
import { runRoute } from '../src/level/autoDriver';
import { challengeTimeS, challengesForLayout, sessionChallenges } from '../src/level/challenges';
import { worldLevels } from '../src/level/levelCatalog';
import { routeForLevel } from '../src/level/levelRoutes';
import { stepsToSeconds } from '../src/level/scoring';
import { startSession, stepSession, type Session } from '../src/level/session';

/** 關卡表（docs/web-world2-plan.md）：id、沿起點車頭方向的坡度（%，正 = 上坡）、停車種類、前輪該打哪一邊。 */
const PLAN = [
  ['w2_l01', -8, 'parallel', 1],
  ['w2_l02', 18, 'parallel', -1],
  ['w2_l03', -20, 'bay', undefined],
  ['w2_l04', -22, 'parallel', 1],
] as const;

const WORLD_2 = worldLevels(2);
const CASES = WORLD_2.map((level) => [level.id, level] as const);

describe('第 2 世界的關卡表', () => {
  test('表涵蓋第 2 世界的每一關', () => {
    expect(WORLD_2.map((level) => level.id)).toEqual(PLAN.map(([id]) => id));
  });

  test.each(PLAN)('%s：坡度 %d%%、%s、前輪 %s', (id, percent, parking, curbSteer) => {
    const level = WORLD_2.find((candidate) => candidate.id === id);
    expect(level).toMatchObject({ environment: 'city_street', parking, goal: 'park' });
    // 起點車頭都朝東。
    expect(level?.startFt.headingDeg).toBe(90);
    expect((level?.layout.terrain?.gradientAt(0, 0).x ?? 0) * 100).toBeCloseTo(percent, 9);
    expect(level?.layout.curbSteer).toBe(curbSteer);
    expect(challengeTimeS(id)).toBe(Math.round(0.7 * (level?.targetTimeS ?? 0)));
  });
});

describe.each(CASES)('%s', (id, level) => {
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
  const where = `${session.status} (${mToFt(session.vehicle.x).toFixed(2)}, ${mToFt(session.vehicle.z).toFixed(2)}) ${radToDeg(session.vehicle.headingRad).toFixed(1)}° ${stepsToSeconds(session.elapsedSteps).toFixed(1)} s, ${session.collisions} hits`;

  test('官方路線停妥、0 碰撞、3 星，而且每一項挑戰都拿得到（垂直車位的車頭入庫與倒車入庫只能二選一）', () => {
    expect(session.status, where).toBe('parked');
    expect(session.collisions, where).toBe(0);
    expect(session.result?.stars, where).toBe(3);
    const earned = sessionChallenges(session, challengeTimeS(id));
    const possible = challengesForLayout(level.layout).filter((challenge) => challenge !== 'head_in');
    expect(earned, where).toEqual(possible);
  });

  test.each([2, 3])('每 %i 步決策一次（30／20 Hz）仍然 0 碰撞停妥', (decisionEverySteps) => {
    const slow = drive(decisionEverySteps);
    expect(slow.status).toBe('parked');
    expect(slow.collisions).toBe(0);
  });

  test('放開踏板：第 1 關停得住，其餘的溜；第一個輸入之前都不動', () => {
    let rolling = startSession(level.layout);
    const idle = (seconds: number): void => {
      for (let step = 0; step < seconds * PHYSICS_HZ; step += 1) {
        rolling = stepSession(rolling, { throttle: 0, steer: 0 });
      }
    };
    idle(2);
    expect(rolling.vehicle).toEqual(level.layout.startState);
    rolling = stepSession(rolling, { throttle: 0, steer: 0, brake: true });
    idle(2);
    const rolledFt = Math.abs(mToFt(rolling.vehicle.x - level.layout.startState.x));
    if (id === 'w2_l01') {
      expect(rolledFt).toBe(0);
    } else {
      expect(rolledFt).toBeGreaterThan(2);
    }
  });
});
