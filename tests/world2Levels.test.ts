// 第 2 世界的坡道關：關卡表、官方路線（零碰撞、3 星、N 秒內、輪子打向路緣、低幀率也過），
// 以及坡度該有的樣子（第 1 關不會溜，其餘的放開踏板就溜）。
import { describe, expect, test } from 'vitest';
import { PHYSICS_HZ } from '../src/core/gameConfig';
import { degToRad, ftToM, mToFt, radToDeg } from '../src/core/units';
import { runRoute } from '../src/level/autoDriver';
import { challengeTimeS, challengesForLayout, sessionChallenges } from '../src/level/challenges';
import { worldLevels } from '../src/level/levelCatalog';
import { routeForLevel } from '../src/level/levelRoutes';
import { stepsToSeconds } from '../src/level/scoring';
import { startSession, stepSession, type Session } from '../src/level/session';
import { createVehicleBeacons } from '../src/effects/vehicleBeacons';
import { parseRoute } from '../src/level/levelRoutes';
import { createEnvironmentLayout } from '../src/props/environmentLayout';
import { createObstacleMeshes } from '../src/props/obstacleMeshes';
import { resolveQuality } from '../src/render/quality';
import { seatOn } from '../src/render/terrainView';
import { curbHint, gradeReadout } from '../src/ui/hud';

/** 關卡表（docs/web-world2-plan.md）：id、沿起點車頭方向的坡度（%，正 = 上坡）、停車種類、前輪該打哪一邊。 */
const PLAN = [
  ['w2_l01', -8, 'parallel', 1],
  ['w2_l03', -20, 'bay', undefined],
  ['w2_l02', 18, 'parallel', -1],
  ['w2_l04', -22, 'parallel', 1],
] as const;

/** 平地的那兩關（郵局、市區）在 tests/levelSolvable.test.ts。 */
const WORLD_2 = worldLevels(2).filter((level) => level.layout.terrain !== undefined);
const CASES = WORLD_2.map((level) => [level.id, level] as const);

describe('第 2 世界的坡道關', () => {
  test('表涵蓋每一個坡道關，依關卡順序', () => {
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

const MEDIUM = resolveQuality('?quality=medium', { rendererName: undefined }).settings;

const mustFind = (id: string) => {
  const level = WORLD_2.find((candidate) => candidate.id === id);
  if (level === undefined) {
    throw new Error(`沒有 ${id}`);
  }
  return level;
};

describe('坡道關的畫面資料', () => {
  test('HUD 的坡度：跟著車頭方向變，會溜的時候才標出來', () => {
    const session = startSession(mustFind('w2_l03').layout);
    const facing = (headingDeg: number) =>
      gradeReadout({
        ...session,
        vehicle: { ...session.vehicle, headingRad: degToRad(headingDeg) },
      });
    expect(facing(90)).toEqual({ text: '↓ 20%', rolls: true });
    expect(facing(270)).toEqual({ text: '↑ 20%', rolls: true });
    expect(facing(180)).toEqual({ text: '0%', rolls: false });
    expect(gradeReadout(startSession(mustFind('w2_l01').layout))).toEqual({ text: '↓ 8%', rolls: false });
  });

  test.each(['w2_l01', 'w2_l02', 'w2_l04'])('%s：官方路線上，輪子提示只在車擺正在車位裡之後出現', (id) => {
    const level = mustFind(id);
    const route = routeForLevel(id);
    if (route === undefined) {
      throw new Error(`${id} 沒有官方路線`);
    }
    let seen = 0;
    let turned = 0;
    for (let steps = 60; steps < 20 * PHYSICS_HZ; steps += 6) {
      const session = runRoute(level.layout, route, { maxSteps: steps });
      const hint = curbHint(session);
      if (hint !== null) {
        seen += 1;
        turned += hint.turned ? 1 : 0;
        const errorDeg = Math.abs(radToDeg(session.vehicle.headingRad) - 90);
        expect(errorDeg).toBeLessThanOrEqual(level.spotFt.angleToleranceDeg ?? 0);
      }
    }
    expect(seen).toBeGreaterThan(5);
    expect(turned).toBeGreaterThan(0);
  });

  test('w2_l03 是垂直車位：路邊停車的線不會畫過目標車位與停著的車', () => {
    const level = mustFind('w2_l03');
    const layout = createEnvironmentLayout(level, MEDIUM.props);
    const long = (layout?.slabs ?? []).filter(
      (slab) =>
        slab.kind === 'flat' &&
        slab.maxX - slab.minX > ftToM(40) &&
        slab.minZ > ftToM(13.5) &&
        slab.maxZ < ftToM(31.5),
    );
    expect(layout?.slabs.length).toBeGreaterThan(10);
    expect(long).toEqual([]);
  });

  test('w2_l03 救護車照在地上的光貼著坡面', () => {
    const level = mustFind('w2_l03');
    const { terrain } = level.layout;
    if (terrain === undefined) {
      throw new Error('應該有坡');
    }
    const beacons = createVehicleBeacons(
      createObstacleMeshes(level, 'low', terrain),
      MEDIUM.headlights,
      false,
      true,
      seatOn(terrain),
    );
    const pools = beacons.root.children.filter((child) => child.name === 'lightbarPool');
    expect(pools).toHaveLength(2);
    for (const { position } of pools) {
      const aboveFt = mToFt(position.y - terrain.heightAt(position.x, position.z));
      expect(Math.abs(aboveFt)).toBeLessThan(0.2);
    }
  });

  test('路線的 final_steer 只能在 −1 到 1 之間', () => {
    const segments = [{ type: 'arc', gear: 'forward', steer: 0, distance_ft: 3, speed_mph: 2 }];
    expect(parseRoute({ level: 'x', segments, final_steer: -1 }, 'x').route.finalSteer).toBe(-1);
    expect(() => parseRoute({ level: 'x', segments, final_steer: 1.1 }, 'x')).toThrow(/final_steer/);
  });
});

describe('停妥判定：方向盤正往對的那一邊轉的時候暫停', () => {
  const LEVEL = mustFind('w2_l01');
  /** 停在車位正中央、方向盤還打在 startSteerDeg；等 waitS 秒之後才開始按住 steer。回傳停妥時的一局與花的秒數。 */
  function park(startSteerDeg: number, waitS: number, idleSteer: number, steer: number) {
    const { spot, startState } = LEVEL.layout;
    let session = startSession({
      ...LEVEL.layout,
      startState: {
        ...startState,
        x: spot.x,
        z: spot.z,
        headingRad: spot.headingRad,
        speedMps: 0,
        steerRad: degToRad(startSteerDeg),
      },
    });
    let steps = 0;
    for (; session.status !== 'parked' && steps < 5 * PHYSICS_HZ; steps += 1) {
      const late = steps >= Math.round(waitS * PHYSICS_HZ);
      session = stepSession(session, { throttle: 0, steer: late ? steer : idleSteer, brake: true });
    }
    return {
      seconds: steps / PHYSICS_HZ,
      earned: sessionChallenges(session, 28).includes('curb_wheels'),
    };
  }

  test('反方向打到底的人，最後 0.05 秒才開始轉也來得及', () => {
    const { seconds, earned } = park(-35, 0.95, -1, 1);
    expect(earned).toBe(true);
    // 0.95 秒＋從 −35° 轉到 20°（90°/s，約 0.61 秒）＋剩下的 0.05 秒。
    expect(seconds).toBeCloseTo(1.61, 1);
  });

  test('不打方向盤、放開回正、往反方向打：照樣 1 秒停妥，沒有勾', () => {
    expect(park(0, 9, 0, 0)).toEqual({ seconds: 1, earned: false });
    expect(park(-35, 9, 0, 0)).toEqual({ seconds: 1, earned: false });
    expect(park(0, 0, 0, -1)).toEqual({ seconds: 1, earned: false });
  });

  test('只打一點點就停住：計時接著走，不會卡住', () => {
    const { seconds, earned } = park(0, 0, 0, 0.3);
    expect(earned).toBe(false);
    expect(seconds).toBeLessThan(1.2);
  });
});
