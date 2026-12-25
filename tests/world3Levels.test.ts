// 第 3 世界（立體停車場，室內：前 4 關是平面，第 5、6 關有上下兩層與坡道）：關卡表、官方路線（零碰撞、3 星、N 秒內、低幀率也過），
// 室內關共同的規矩（車庫環境配室內的光、有到頂的邊界、走道 14–20 ft、起點後面留得下近距離跟車鏡頭），
// 以及各關「一把停不進去」的掃描（比照第 4 世界，附拿掉擋路東西的對照組）。
import { describe, expect, test } from 'vitest';
import { PHYSICS_HZ } from '../src/core/gameConfig';
import { mToFt } from '../src/core/units';
import { runRoute } from '../src/level/autoDriver';
import { challengeTimeS, sessionChallenges } from '../src/level/challenges';
import { nextLevelId, worldLevels } from '../src/level/levelCatalog';
import { routeForLevel } from '../src/level/levelRoutes';
import { parseLevel, type LevelDefinition } from '../src/level/levelSchema';
import { stepsToSeconds } from '../src/level/scoring';
import type { Session } from '../src/level/session';
import { GAME_CAMERA_CONFIG } from '../src/render/renderConfig';
import { VEHICLE_CONFIG_SI } from '../src/vehicle/vehicleConfig';
import { cleanSweeps } from './sweeps';

/**
 * 關卡表（docs/web-c2-plan.md）：id、目標時間、時間上限、碰撞上限、這一關少不了的障礙物類型。
 * 環境一律是 parking_garage、天氣一律是 garage、目標是停進去。
 */
const PLAN: readonly (readonly [string, number, number, number, readonly string[]])[] = [
  ['w3_l01', 30, 100, 5, ['clearance_post', 'surf_suv', 'garage_column', 'wall', 'parked_car']],
  ['w3_l05', 40, 130, 5, ['garage_column', 'garage_parapet', 'parked_car']],
  ['w3_l04', 60, 180, 5, ['garage_column', 'wall', 'parked_car']],
  ['w3_l02', 50, 150, 5, ['garage_column', 'parked_car']],
  ['w3_l03', 60, 180, 5, ['garage_column', 'parked_car']],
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

const RAW_FILES: Record<string, unknown> = import.meta.glob('../src/levels/w3_*.json', {
  import: 'default',
  eager: true,
});

interface RawObstacle {
  readonly type: string;
  readonly pos: readonly [number, number, number];
  readonly model?: string;
}

interface RawLevel {
  readonly start: { readonly pos: readonly [number, number, number]; readonly heading: number };
  readonly bounds: { readonly min: readonly [number, number]; readonly max: readonly [number, number] };
  readonly obstacles: readonly RawObstacle[];
}

/** 對照組：同一關改掉擋路的東西。 */
function control(id: string, change: (raw: RawLevel) => RawLevel): LevelDefinition {
  return parseLevel(change(RAW_FILES[`../src/levels/${id}.json`] as RawLevel), `${id}（對照組）`);
}

describe('一把停不進去：只往一個方向開（直線、或直走再轉一個弧再回正），每一種都會撞到東西或停不進格子', () => {
  /** w3_l02：轉得進去的直走距離只有 1 ft 多寬，每 1 ft 掃一次。 */
  const SIDE_BAY_STRAIGHTS_FT = Array.from({ length: 31 }, (_, index) => index);

  /** w3_l03 的目標在起點前方 50 ft 的死路盡頭：直走的距離要掃到那裡。 */
  const DEAD_END_STRAIGHTS_FT = Array.from({ length: 31 }, (_, index) => 20 + index);

  /** w3_l04 的目標在起點前方 38 ft 的轉角。 */
  const CORNER_STRAIGHTS_FT = Array.from({ length: 31 }, (_, index) => 10 + index);

  /** w3_l05 的目標在上半層，起點前方 70 ft。 */
  const UPPER_DECK_STRAIGHTS_FT = Array.from({ length: 31 }, (_, index) => 45 + index);

  /** w3_l06 的目標在起點前方 16 ft，正對坡道口。 */
  const RAMP_MOUTH_STRAIGHTS_FT = Array.from({ length: 31 }, (_, index) => index);

  /** w3_l03 從走道左側（離目標最遠的一側）進場。 */
  const wideApproach = (raw: RawLevel): RawLevel => ({
    ...raw,
    start: { ...raw.start, pos: [-raw.start.pos[0], raw.start.pos[1], raw.start.pos[2]] },
  });

  /** 每一關的對照組改掉什麼：改掉之後同一套掃描找得到零碰撞的一把（掃描本身沒有把解漏掉）。 */
  const CONTROLS: readonly (readonly [string, string, (raw: RawLevel) => RawLevel, (readonly number[])?])[] = [
    // 18 ft 走道旁的小車位：車頭一把轉進去，外側的車頭角一定掃到塞在隔壁小車位裡的大休旅。
    [
      'w3_l02',
      '拿掉隔壁小車位裡的大休旅',
      (raw) => ({ ...raw, obstacles: raw.obstacles.filter((obstacle) => obstacle.model !== 'suv') }),
      SIDE_BAY_STRAIGHTS_FT,
    ],
    // 死路盡頭貼著底牆的車位：車頭一把轉進去，外側的車頭角會多甩出去幾英尺，一定掃到底牆。
    // 對照組從走道的另一側進場（轉彎的空間最大），底牆再往後退 6 ft。
    [
      'w3_l03',
      '從走道左側進場、底牆往後退 6 ft',
      (raw) => ({ ...wideApproach(raw), bounds: { ...raw.bounds, min: [raw.bounds.min[0], raw.bounds.min[1] - 6] } }),
      DEAD_END_STRAIGHTS_FT,
    ],
    // 轉角的車位：車頭一把轉進去，外側的車頭角一定掃到立在入口外側那一角的柱子。
    [
      'w3_l04',
      '拿掉入口那一角的柱子',
      (raw) => ({ ...raw, obstacles: raw.obstacles.filter((obstacle) => obstacle.pos[0] !== 20) }),
      CORNER_STRAIGHTS_FT,
    ],
    // 坡道在起點的左前方：直走會撞上坡道旁的矮牆，要先靠過去對正才上得了坡。
    [
      'w3_l05',
      '起點就對正坡道',
      (raw) => ({ ...raw, start: { ...raw.start, pos: [0, 0, raw.start.pos[2]] } }),
      UPPER_DECK_STRAIGHTS_FT,
    ],
    // 坡道口對面的車位：14 ft 的走道太窄，車頭一把轉進去一定掃到入口那一角的柱子；要借坡道調頭。
    [
      'w3_l06',
      '拿掉入口那一角的柱子',
      (raw) => ({ ...raw, obstacles: raw.obstacles.filter((obstacle) => obstacle.pos[0] !== 5.5) }),
      RAMP_MOUTH_STRAIGHTS_FT,
    ],
  ];

  for (const [id, what, change, straightsFt] of CONTROLS) {
    test(`${id}：沒有任何一把能零碰撞停妥`, () => {
      const level = WORLD_3.find((candidate) => candidate.id === id);
      expect(level).toBeDefined();
      expect(level === undefined ? [] : cleanSweeps(level, straightsFt)).toEqual([]);
    });

    test(`${id} 的對照組（${what}）：一把就停得進去`, () => {
      expect(cleanSweeps(control(id, change), straightsFt).length).toBeGreaterThan(0);
    });
  }

  test('w3_l03 就算先靠到走道左側再轉（底牆還在）：還是沒有任何一把能停妥', () => {
    expect(cleanSweeps(control('w3_l03', wideApproach), DEAD_END_STRAIGHTS_FT)).toEqual([]);
  });
});
