// 第 4 世界（窄位脫困）：關卡表、官方路線（零碰撞、把數 ≤ max_moves、N 秒內），
// 以及每一關「一把出不去」的掃描（附拿掉擋路車的對照組）。
import { describe, expect, test } from 'vitest';
import { PHYSICS_HZ } from '../src/core/gameConfig';
import { ftToM } from '../src/core/units';
import { runRoute } from '../src/level/autoDriver';
import { challengeTimeS, sessionChallenges } from '../src/level/challenges';
import { obbCorners, obbFromFt } from '../src/level/collision';
import { nextLevelId, worldLevels } from '../src/level/levelCatalog';
import { routeForLevel } from '../src/level/levelRoutes';
import { parseLevel } from '../src/level/levelSchema';
import { exitCrossed } from '../src/level/parkingJudge';
import { stepsToSeconds } from '../src/level/scoring';
import type { Session } from '../src/level/session';
import { driveLegs } from './driveHelpers';
import { cleanSweeps } from './sweeps';

const RAW_FILES: Record<string, unknown> = import.meta.glob('../src/levels/w4_*.json', {
  import: 'default',
  eager: true,
});

/** 原始 JSON 裡對照組會改的欄位。 */
interface RawLevel {
  readonly obstacles: readonly { readonly type: string; readonly model?: string; readonly pos: readonly number[] }[];
  readonly start: { readonly pos: readonly number[]; readonly heading: number };
}

function rawLevel(id: string): RawLevel {
  const raw = RAW_FILES[`../src/levels/${id}.json`];
  if (raw === undefined) {
    throw new Error(`沒有 ${id}.json`);
  }
  return raw as RawLevel;
}

/**
 * 關卡表（docs/web-rollout-plan.md §11）：id、環境、天氣、目標、max_moves、目標時間、時間上限、碰撞上限、
 * 起點是不是停在車位裡、這一關少不了的障礙物類型。
 */
const PLAN: readonly (readonly [
  string,
  string,
  string,
  'park' | 'exit',
  number,
  number,
  number,
  number,
  boolean,
  readonly string[],
])[] = [
  ['w4_l01', 'open_lot', 'clear', 'exit', 4, 50, 130, 5, true, ['parked_car', 'cart_corral']],
  ['w4_l02', 'open_lot', 'wet', 'exit', 3, 45, 130, 5, true, ['parked_car', 'pallet']],
  ['w4_l03', 'open_lot', 'clear', 'exit', 4, 60, 160, 6, true, ['parked_car']],
  ['w4_l04', 'warehouse_club', 'clear', 'park', 4, 60, 150, 5, false, ['parked_car', 'pallet', 'bollard']],
  ['w4_l05', 'city_street', 'dusk', 'exit', 3, 55, 150, 5, false, ['parked_car']],
  ['w4_l06', 'open_lot', 'night', 'exit', 4, 55, 150, 6, true, ['parked_car']],
  ['w4_l07', 'open_lot', 'rain', 'exit', 5, 70, 170, 6, false, ['parked_car', 'lamp_island']],
];

const WORLD_4 = worldLevels(4);
const CASES = WORLD_4.map((level) => [level.id, level] as const);

describe('第 4 世界的關卡表', () => {
  test('表涵蓋第 4 世界的每一關，依關卡順序；同一個世界裡一關接一關', () => {
    expect(PLAN.map(([id]) => id)).toEqual(WORLD_4.map((level) => level.id));
    WORLD_4.forEach((level, index) => {
      expect(nextLevelId(level.id)).toBe(WORLD_4[index + 1]?.id);
    });
  });

  test.each(PLAN)(
    '%s：%s、%s，目標 %s，%i 把，%i／%i 秒，碰撞上限 %i',
    (id, environment, weather, goal, maxMoves, targetTimeS, timeLimitS, maxCollisions, parked, obstacleTypes) => {
      const level = WORLD_4.find((candidate) => candidate.id === id);
      expect(level).toMatchObject({ environment, weather, goal, maxMoves, targetTimeS, timeLimitS, maxCollisions });
      expect(level?.layout.startStall !== undefined).toBe(parked);
      const types = new Set<string>(level?.obstaclesFt.map((obstacle) => obstacle.type));
      for (const type of obstacleTypes) {
        expect(types.has(type), `${id} 應該有 ${type}`).toBe(true);
      }
      // 「N 秒內」的 N = round(0.7 × 目標時間)。
      expect(challengeTimeS(id)).toBe(Math.round(0.7 * targetTimeS));
    },
  );

  test.each(CASES)('%s：碰撞上限 5–6 次（太窄也不會變成背路線）；開出去的關沒有停車種類', (_id, level) => {
    expect(level.maxCollisions).toBeGreaterThanOrEqual(5);
    expect(level.maxCollisions).toBeLessThanOrEqual(6);
    expect(level.parking === undefined).toBe(level.goal === 'exit');
  });

  test.each(CASES.filter(([, level]) => level.goal === 'exit'))(
    '%s：出口帶整個在邊界裡，出口線比車寬得多，帶子夠深（整台車過線時還在帶子裡）',
    (_id, level) => {
      const bounds = level.boundsFt;
      expect(bounds).toBeDefined();
      if (bounds === undefined) {
        return;
      }
      const slack = ftToM(0.01);
      for (const corner of obbCorners(obbFromFt({ ...level.spotFt, headingDeg: level.spotFt.headingDeg ?? 0 }))) {
        expect(corner.x).toBeGreaterThanOrEqual(ftToM(bounds.minXFt) - slack);
        expect(corner.x).toBeLessThanOrEqual(ftToM(bounds.maxXFt) + slack);
        expect(corner.z).toBeGreaterThanOrEqual(ftToM(bounds.minZFt) - slack);
        expect(corner.z).toBeLessThanOrEqual(ftToM(bounds.maxZFt) + slack);
      }
      expect(level.spotFt.widthFt).toBeGreaterThanOrEqual(10);
      expect(level.spotFt.lengthFt).toBeGreaterThanOrEqual(16);
    },
  );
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

  test('過關、0 碰撞、3 星', () => {
    expect(session.status).toBe('parked');
    expect(session.collisions).toBe(0);
    expect(session.result?.stars).toBe(3);
  });

  test('把數不超過 max_moves，時間在「N 秒內」的 N 以內：三項挑戰（N 秒內、零碰撞、幾把內）都拿得到', () => {
    expect(session.moves).toBeLessThanOrEqual(level.maxMoves ?? 0);
    expect(timeS).toBeLessThanOrEqual(challengeTimeS(id));
    const earned = sessionChallenges(session, challengeTimeS(id));
    for (const challenge of ['time', 'no_collisions', 'few_moves'] as const) {
      expect(earned, challenge).toContain(challenge);
    }
  });

  test('max_moves 就是官方路線的把數（不多給）', () => {
    expect(session.moves).toBe(level.maxMoves);
  });

  test('20 Hz 決策（低幀率）仍然過關', () => {
    expect(drive(3).status).toBe('parked');
  });
});

describe('倒著開到街上、再轉成車頭朝外：不算開出去', () => {
  /** 每一段都零碰撞，把數也在上限以內；4-3 這一條只倒車一把。 */
  const BACKWARDS: readonly (readonly [id: string, legs: string])[] = [
    ['w4_l01', 'RL3.8 RR4.5 F-8.3 RL16.5 R-30 RR14.3 R-26.3 RL17.3'],
    ['w4_l02', 'F-9.8 FR18.8 R-84 RR18.8'],
    ['w4_l03', 'F-0.8 RR10.5 RL6.8 R-5.3 RR14.3 R-36 RR5.3 RL23.3'],
    ['w4_l07', 'F-23.3 FL3.8 F-6.8 FR1.5 RL15 RR12.8 R-68 RR20 F-8'],
  ];

  test.each(BACKWARDS)('%s', (id, legs) => {
    const level = WORLD_4.find((candidate) => candidate.id === id);
    if (level === undefined) {
      throw new Error(`沒有 ${id}`);
    }
    const { layout } = level;
    const session = driveLegs(layout, legs);
    // 停在街上，車頭朝外：只看現在的位置就像是開出去了。
    expect(exitCrossed(session.vehicle, layout.spot)).toBe(true);
    expect(session.collisions).toBe(0);
    expect(session.moves).toBeLessThanOrEqual(level.maxMoves ?? 0);
    expect(session.status).toBe('driving');
    expect(session.backedOut).toBe(true);
  });
});

describe('一把出不去：只往一個方向開（直線、或直走再轉一個弧再回正），每一種都會撞到東西或過不了線', () => {
  type Obstacle = RawLevel['obstacles'][number];
  /** 起點掉頭：同一格，但是一開始就把車頭朝外停。 */
  const noseOut = ({ start }: RawLevel): object => ({ start: { ...start, heading: (start.heading + 180) % 360 } });
  /** 對照組：把關卡改成什麼樣子，同一套掃描就找得到零碰撞的一把（掃描本身沒有把解漏掉）。straightsFt 是先直走的距離。 */
  const CONTROLS: readonly {
    readonly id: string;
    readonly what: string;
    readonly change: (raw: RawLevel) => object;
    readonly keep: (obstacle: Obstacle) => boolean;
    readonly straightsFt?: readonly number[];
  }[] = [
    {
      id: 'w4_l01',
      what: '車頭朝外停、後面沒有那台大休旅、出口就在走道上',
      change: (raw) => ({ ...noseOut(raw), target: { pos: [-20, 0, 30], heading: 270, size: [20, 20] } }),
      keep: ({ model, pos }) => model !== 'suv' || pos[2] !== 32.2,
    },
    {
      id: 'w4_l02',
      what: '走道上沒有棧板、旁邊沒有造景公司的貨車',
      change: () => ({}),
      keep: ({ type, model }) => type !== 'pallet' && model !== 'landscaper',
    },
    {
      id: 'w4_l03',
      what: '車頭朝外停、走道上沒有衝浪客的車',
      change: noseOut,
      keep: ({ model }) => model !== 'surfer',
    },
    {
      id: 'w4_l04',
      what: '車道上與車位旁邊都沒有東西，起點靠左',
      change: () => ({ start: { pos: [10, 0, 78], heading: 0 } }),
      keep: ({ type, pos }) => type === 'wall' || (type === 'lamp_island' && pos[2] !== -10.5),
      straightsFt: [66, 67, 68, 68.5, 69, 69.5, 70, 71],
    },
    {
      id: 'w4_l05',
      what: '前面沒有戶外用餐區與併排的貨車，出口就是旁邊的車道',
      change: () => ({ target: { pos: [34, 0, 0], heading: 90, size: [24, 16] } }),
      keep: ({ type, pos }) => type === 'lamp_island' && Math.abs(pos[2] ?? 0) === 25,
    },
    {
      id: 'w4_l06',
      what: '車頭朝外停、對面沒有露營車',
      change: noseOut,
      keep: ({ model }) => model !== 'camper',
    },
    {
      id: 'w4_l07',
      what: '店這一側的路緣退到迴轉得過來',
      // 路緣畫在這一關的基地裡：換一個沒有基地的名字，就沒有路緣。
      change: () => ({ id: 'no_curbs', target: { pos: [-18, 0, 40], heading: 180, size: [24, 20] } }),
      keep: ({ type, model }) => type !== 'lamp_island' && model !== 'minivan',
    },
  ];

  test('對照組的表涵蓋第 4 世界的每一關', () => {
    expect(CONTROLS.map(({ id }) => id)).toEqual(WORLD_4.map((level) => level.id));
  });

  test.each(CASES)('%s：沒有任何一把能零碰撞過關', (id, level) => {
    expect(cleanSweeps(level, CONTROLS.find((control) => control.id === id)?.straightsFt)).toEqual([]);
  });

  test.each(CONTROLS)('$id 的對照組（$what）：一把就出得去', ({ id, change, keep, straightsFt }) => {
    const raw = rawLevel(id);
    const { rows: _rows, ...level } = { ...raw, ...change(raw) } as Record<string, unknown>;
    const control = parseLevel({ ...level, start: { ...(level.start as object), parked: false }, obstacles: raw.obstacles.filter(keep) }, `${id}（對照組）`);
    expect(cleanSweeps(control, straightsFt).length).toBeGreaterThan(0);
  });
});
