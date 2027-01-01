// 第 5 世界（日本，docs/web-japan-plan.md）：關卡表、官方路線（零碰撞、把數 = max_moves、N 秒內），
// 以及要倒車的四關「一把停不進去」的掃描（附拿掉擋路東西的對照組）。
import { describe, expect, test } from 'vitest';
import { PHYSICS_HZ } from '../src/core/gameConfig';
import { degToRad } from '../src/core/units';
import { runRoute } from '../src/level/autoDriver';
import { challengeTimeS, sessionChallenges } from '../src/level/challenges';
import { levelById, nextLevelId, worldLevels } from '../src/level/levelCatalog';
import { routeForLevel } from '../src/level/levelRoutes';
import { parseLevel } from '../src/level/levelSchema';
import { stepsToSeconds } from '../src/level/scoring';
import type { Session } from '../src/level/session';
import { SNOWY_CARS } from '../src/props/onsenStreetside';
import { cleanSweeps } from './sweeps';

const RAW_FILES: Record<string, unknown> = import.meta.glob('../src/levels/w5_*.json', { import: 'default', eager: true });
interface RawLevel {
  readonly obstacles: readonly { readonly type: string; readonly model?: string; readonly pos: readonly number[] }[];
}

/** id、環境、天氣、停法、車頭朝裡開進去的方向、max_moves、目標時間、時間上限、官方路線用幾把。 */
const PLAN = [
  ['w5_l01', 'open_lot', 'clear', 'bay', 0, 1, 42, 120, 1],
  ['w5_l02', 'city_street', 'clear', 'parallel', undefined, 3, 46, 130, 3],
  ['w5_l03', 'city_street', 'dusk', 'bay', 0, 2, 50, 150, 2],
  ['w5_l04', 'city_street', 'rain_night', 'bay', 270, 2, 55, 160, 2],
  ['w5_l05', 'city_street', 'snow_night', 'bay', 180, 4, 55, 160, 2],
  ['w5_l06', 'city_street', 'clear', 'bay', 270, 3, 40, 130, 1],
  ['w5_l07', 'open_lot', 'night', 'bay', 240, 3, 45, 140, 2],
] as const;

const WORLD_5 = worldLevels(5);
const CASES = WORLD_5.map((level) => [level.id, level] as const);

describe('第 5 世界的關卡表', () => {
  test('表涵蓋第 5 世界的每一關，一關接一關', () => {
    expect(PLAN.map(([id]) => id)).toEqual(WORLD_5.map(({ id }) => id));
    WORLD_5.forEach(({ id }, index) => expect(nextLevelId(id)).toBe(WORLD_5[index + 1]?.id));
  });

  test.each(PLAN)('%s：%s、%s、%s', (id, environment, weather, parking, headInHeadingDeg, maxMoves, targetTimeS, timeLimitS) => {
    const level = WORLD_5.find((candidate) => candidate.id === id);
    expect(level).toMatchObject({ environment, weather, goal: 'park', parking, maxMoves, targetTimeS, timeLimitS, maxCollisions: 4 });
    expect(level?.spotFt.headInHeadingDeg).toBe(headInHeadingDeg);
    // 「N 秒內」的 N = round(0.7 × 目標時間)。
    expect(challengeTimeS(id)).toBe(Math.round(0.7 * targetTimeS));
  });

  test('相鄰兩關不開同一款車，也不同色', () => {
    WORLD_5.slice(1).forEach(({ vehicle, paint }, index) => {
      expect([vehicle, paint]).not.toContain(WORLD_5[index]?.vehicle);
      expect([vehicle, paint]).not.toContain(WORLD_5[index]?.paint);
    });
  });
});

/** 街的走向、中線、半寬（英尺），與街上有幾台車（連玩家的）。5-2、5-5、5-6、5-7 是往北的單行道：右邊的邊當作中線。 */
const STREETS: Readonly<Record<string, readonly [along: 'x' | 'z', center: number, half: number, cars: number]>> = {
  w5_l01: ['x', 65.32, 13, 1],
  w5_l02: ['z', 7.4, 22, 8],
  w5_l03: ['x', 0, 9.85, 3],
  w5_l04: ['z', 52.95, 22.95, 10],
  w5_l05: ['z', -2.79, 12, 1],
  w5_l06: ['z', 44.69, 18, 1],
  w5_l07: ['z', 7.38, 8, 1],
};

test.each(CASES)('%s：街上的每一台車都靠左，停在路邊的也一樣', (id, { startFt, obstaclesFt }) => {
  const [along, center, half, cars] = STREETS[id] ?? ['x', 0, 0, 0];
  const parked = obstaclesFt.filter(({ type }) => type === 'parked_car').map(({ centerXFt: xFt, centerZFt: zFt, headingDeg }) => ({ xFt, zFt, headingDeg }));
  const onStreet = [startFt, ...parked]
    .map(({ xFt, zFt, headingDeg }) => ({ across: (along === 'x' ? zFt : xFt) - center, at: `(${xFt}, ${zFt})`, headingDeg }))
    .filter(({ across }) => Math.abs(across) < half);
  expect(onStreet).toHaveLength(cars);
  for (const { across, at, headingDeg } of onStreet) {
    // 車的右手邊：朝北（0°）是 +x，朝東（90°）是 +z。
    const right = along === 'x' ? Math.sin(degToRad(headingDeg)) : Math.cos(degToRad(headingDeg));
    expect(-across * right, `${at} 朝 ${headingDeg}°`).toBeGreaterThan(0);
  }
});

describe.each(CASES)('%s 的官方路線', (id, level) => {
  const drive = (decisionEverySteps: number): Session => {
    const route = routeForLevel(id);
    if (route === undefined) {
      throw new Error(`${id} 沒有官方路線`);
    }
    return runRoute(level.layout, route, { maxSteps: Math.round(level.timeLimitS * PHYSICS_HZ) + PHYSICS_HZ, decisionEverySteps });
  };
  const session = drive(1);

  test('過關、0 碰撞、3 星；把數不超過 max_moves，三項挑戰都拿得到', () => {
    expect(session.status).toBe('parked');
    expect(session.collisions).toBe(0);
    expect(session.result?.stars).toBe(3);
    expect(session.moves).toBe(PLAN.find(([each]) => each === id)?.[8]);
    expect(session.moves).toBeLessThanOrEqual(level.maxMoves ?? 0);
    expect(stepsToSeconds(session.result?.timeSteps ?? Infinity)).toBeLessThanOrEqual(challengeTimeS(id));
    expect(sessionChallenges(session, challengeTimeS(id))).toEqual(expect.arrayContaining(['time', 'no_collisions', 'few_moves']));
  });

  test('20 Hz 決策（低幀率）仍然過關', () => {
    expect(drive(3).status).toBe('parked');
  });
});

test('5-5：車頂積著雪的兩台車，就是關卡裡停著的那兩台', () => {
  const parked = levelById('w5_l05')?.obstaclesFt.filter(({ type }) => type === 'parked_car') ?? [];
  expect(parked.map(({ model, centerXFt, centerZFt, headingDeg }) => [model, centerXFt, centerZFt, headingDeg])).toEqual(
    SNOWY_CARS.map(({ model, at, heading }) => [model, ...at, heading]),
  );
});

describe('一把停不進去：只往一個方向開（直線、或直走再轉一個弧再回正），每一種都會撞到東西或停不正', () => {
  type Obstacle = RawLevel['obstacles'][number];
  /** 對照組：把擋路的拿掉，同一套掃描就找得到零碰撞的一把（掃描本身沒有把解漏掉）。 */
  const CONTROLS: readonly { readonly id: string; readonly what: string; readonly change: object; readonly keep: (obstacle: Obstacle) => boolean }[] = [
    { id: 'w5_l02', what: '車格就在正前方', change: { start: { pos: [-9.84, 0, 60], heading: 0 } }, keep: ({ type }) => type !== 'parked_car' },
    { id: 'w5_l03', what: '車已經背對著車位', change: { start: { pos: [0, 0, 2], heading: 180 } }, keep: () => true },
    { id: 'w5_l04', what: '車已經在場內背對著車格', change: { start: { pos: [6, 0, 1.7], heading: 90 } }, keep: () => true },
    { id: 'w5_l07', what: '兩排的跑車都開走了，車頭對著車格', change: { start: { pos: [5.98, 0, -13], heading: 240 } }, keep: ({ type }) => type !== 'parked_car' },
  ];

  // 5-1 本來就是一把；5-5 過橋以後直接開進車格、5-6 直直開進塔裡，也都是一把。
  test.each(CASES.filter(([id]) => !['w5_l01', 'w5_l05', 'w5_l06'].includes(id)))('%s：沒有任何一把能零碰撞過關', (_id, level) => {
    expect(cleanSweeps(level)).toEqual([]);
  });

  test.each(CONTROLS)('$id 的對照組（$what）：一把就停得進去', ({ id, change, keep }) => {
    const raw = RAW_FILES[`../src/levels/${id}.json`] as RawLevel;
    const control = parseLevel({ ...raw, ...change, obstacles: raw.obstacles.filter(keep) }, `${id}（對照組）`);
    expect(cleanSweeps(control).length).toBeGreaterThan(0);
  });
});
