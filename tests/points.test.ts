// 計分：每一項的滿分、扣法與 0 分的邊界，路邊停車與開出去的關的差別，以及每一關的官方路線都拿得到高分。
import { describe, expect, test } from 'vitest';
import { PHYSICS_HZ } from '../src/core/gameConfig';
import { degToRad, ftToM } from '../src/core/units';
import { runRoute } from '../src/level/autoDriver';
import { challengeTimeS } from '../src/level/challenges';
import { WORLDS, worldLevels } from '../src/level/levelCatalog';
import { routeForLevel } from '../src/level/levelRoutes';
import { MAX_POINTS, offCenterIn, parMoves, sessionPoints, totalPoints, type PointsId } from '../src/level/points';
import { PROTOTYPE_LEVEL } from '../src/level/prototypeLayout';
import { secondsToSteps } from '../src/level/scoring';
import { startSession, type Session } from '../src/level/session';

const { layout } = PROTOTYPE_LEVEL;
const { spot } = layout;

interface Finish {
  readonly timeS?: number;
  readonly angleDeg?: number;
  readonly sideIn?: number;
  readonly alongIn?: number;
  readonly moves?: number;
  readonly collisions?: number;
  readonly kind?: 'bay' | 'curbside' | 'exit';
}

/** 一局過關的樣子：滿分時間 20 秒、2 星目標 30 秒（0 分是 60 秒），滿分 2 把。車位朝 0°（右手邊是 +x、往前是 −z）。 */
function finish({ timeS = 20, angleDeg = 0, sideIn = 0, alongIn = 0, moves = 2, collisions = 0, kind = 'bay' }: Finish): Session {
  const headingRad = 0;
  return {
    ...startSession({
      ...layout,
      spot: { ...spot, headingRad, headInHeadingRad: kind === 'curbside' ? null : headingRad },
      ...(kind === 'exit' ? { goal: 'exit' as const } : {}),
      rules: { timeLimitSteps: secondsToSteps(300), targetSteps: secondsToSteps(30), maxCollisions: 5 },
    }),
    vehicle: {
      ...layout.startState,
      x: spot.x + ftToM(sideIn / 12),
      z: spot.z - ftToM(alongIn / 12),
      headingRad: degToRad(angleDeg),
    },
    status: 'parked',
    moves,
    result: { stars: 1, timeSteps: secondsToSteps(timeS), collisions, angleErrorRad: degToRad(angleDeg) },
  };
}

const points = (how: Finish) => sessionPoints(finish(how), 20, 2);
const earned = (how: Finish, id: PointsId) => points(how).find((item) => item.id === id)?.earned;

test('還沒過關的一局沒有分數', () => {
  expect(sessionPoints(startSession(layout), 20, 2)).toEqual([]);
  expect(totalPoints([])).toBe(0);
});

test.each(['bay', 'curbside', 'exit'] as const)('%s：每一項都滿分，加起來剛好 10,000', (kind) => {
  const items = points({ kind });
  expect(items.every((item) => item.earned === item.max)).toBe(true);
  expect(totalPoints(items)).toBe(MAX_POINTS);
  expect(items.map(({ id }) => id)).toEqual(
    kind === 'exit' ? ['finish', 'time', 'moves', 'hits'] : ['finish', 'time', 'straight', 'centered', 'moves', 'hits'],
  );
});

test.each<[PointsId, Finish, number]>([
  ['time', { timeS: 5 }, 3000],
  ['time', { timeS: 40 }, 1500],
  ['time', { timeS: 60 }, 0],
  ['time', { timeS: 200 }, 0],
  ['straight', { angleDeg: 1 }, 1500],
  ['straight', { angleDeg: -4.5 }, 750],
  ['straight', { angleDeg: 8 }, 0],
  // 倒車入庫（車頭反過來）一樣算正。
  ['straight', { angleDeg: 180 }, 1500],
  ['centered', { sideIn: 3 }, 1500],
  ['centered', { sideIn: -13.5 }, 750],
  ['centered', { alongIn: 24 }, 0],
  ['moves', { moves: 1 }, 1000],
  ['moves', { moves: 3 }, 750],
  ['moves', { moves: 9 }, 0],
  ['hits', { collisions: 1 }, 500],
  ['hits', { collisions: 3 }, 0],
  ['time', { kind: 'exit', timeS: 40 }, 2000],
  ['moves', { kind: 'exit', moves: 4 }, 750],
  ['hits', { kind: 'exit', collisions: 1 }, 750],
])('%s %o 拿 %i 分', (id, how, expected) => {
  expect(earned(how, id)).toBe(expected);
});

test('路邊停車的置中只看左右，不看前後；一般車格兩個方向都看', () => {
  expect(earned({ kind: 'curbside', alongIn: 30 }, 'centered')).toBe(1500);
  expect(earned({ kind: 'curbside', sideIn: 13.5, alongIn: 30 }, 'centered')).toBe(750);
  expect(offCenterIn(finish({ sideIn: 3, alongIn: 4 }))).toBeCloseTo(5, 9);
});

test('每一項都是 10 分的倍數', () => {
  for (const item of points({ timeS: 33.3, angleDeg: 2.7, sideIn: 7.1 })) {
    expect(item.earned % 10).toBe(0);
  }
});

const LEVELS = WORLDS.flatMap(worldLevels).map((level) => [level.id, level] as const);

describe.each(LEVELS)('%s', (id, level) => {
  test('官方路線拿 9,500 分以上；沒有把數挑戰的關，門檻就是官方路線的把數', () => {
    const route = routeForLevel(id);
    if (route === undefined) {
      throw new Error(`${id} 沒有官方路線`);
    }
    const session = runRoute(level.layout, route, {
      maxSteps: Math.round(level.timeLimitS * PHYSICS_HZ),
      decisionEverySteps: 1,
    });
    expect(totalPoints(sessionPoints(session, challengeTimeS(id), parMoves(level)))).toBeGreaterThanOrEqual(9500);
    expect(parMoves(level)).toBe(level.maxMoves ?? session.moves);
  });
});

test('原型關也有把數的門檻；不認得的關直接丟錯', () => {
  expect(parMoves(PROTOTYPE_LEVEL)).toBe(1);
  expect(() => parMoves({ id: 'nope' })).toThrow('nope');
});
