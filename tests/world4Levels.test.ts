// 第 4 世界（窄位脫困）：關卡表、官方路線（零碰撞、把數 ≤ max_moves、N 秒內），
// 以及每一關「一把出不去」的掃描（比照 w1_l08 的做法，附拿掉擋路車的對照組）。
import { describe, expect, test } from 'vitest';
import { PHYSICS_HZ } from '../src/core/gameConfig';
import { headingDelta } from '../src/core/heading';
import { degToRad, ftToM, mToFt } from '../src/core/units';
import { runRoute } from '../src/level/autoDriver';
import { challengeTimeS, sessionChallenges } from '../src/level/challenges';
import { obbCorners, obbFromFt } from '../src/level/collision';
import { nextLevelId, worldLevels } from '../src/level/levelCatalog';
import { routeForLevel } from '../src/level/levelRoutes';
import { parseLevel, type LevelDefinition } from '../src/level/levelSchema';
import { parkingConditionsMet } from '../src/level/parkingJudge';
import { stepsToSeconds } from '../src/level/scoring';
import { startSession, stepSession, type Session } from '../src/level/session';

const RAW_FILES: Record<string, unknown> = import.meta.glob('../src/levels/w4_*.json', {
  import: 'default',
  eager: true,
});

/** 原始 JSON 的障礙物（對照組要拿掉其中幾個）。 */
interface RawLevel {
  readonly obstacles: readonly { readonly type: string; readonly model?: string; readonly pos: readonly number[] }[];
  readonly rows?: readonly object[];
}

function rawLevel(id: string): RawLevel {
  const raw = RAW_FILES[`../src/levels/${id}.json`];
  if (raw === undefined) {
    throw new Error(`沒有 ${id}.json`);
  }
  return raw as RawLevel;
}

/**
 * 關卡表（docs/web-x1-plan.md）：id、環境、天氣、目標、max_moves、目標時間、時間上限、碰撞上限、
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
  ['w4_l01', 'open_lot', 'clear', 'exit', 4, 45, 120, 5, true, ['parked_car']],
  ['w4_l02', 'warehouse_club', 'wet', 'exit', 3, 50, 130, 5, true, ['parked_car']],
  ['w4_l03', 'city_street', 'clear', 'exit', 4, 70, 160, 6, true, ['parked_car']],
  ['w4_l04', 'warehouse_club', 'clear', 'park', 4, 60, 150, 5, false, ['parked_car', 'railing']],
  ['w4_l05', 'city_street', 'dusk', 'exit', 4, 50, 130, 5, true, ['parked_car', 'delivery_van']],
  ['w4_l06', 'open_lot', 'night', 'exit', 4, 60, 150, 6, true, ['parked_car']],
  ['w4_l07', 'narrow_alley', 'rain', 'exit', 5, 75, 170, 6, false, ['wall', 'barrier', 'railing']],
  ['w4_l08', 'warehouse_club', 'storm', 'exit', 4, 60, 150, 6, true, ['parked_car']],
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

/** 一把（只往一個方向開、不換檔）：先直走 straightFt，方向盤固定在 steer 轉過 turnDeg 度，再回正一直開。 */
interface Sweep {
  /** 1 = 前進，−1 = 倒車。 */
  readonly gear: 1 | -1;
  readonly straightFt: number;
  readonly steer: number;
  readonly turnDeg: number;
}

const SWEEP_STRAIGHT_FT = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20];
const SWEEP_STEERS = [-1, -0.6, 0.6, 1];
const SWEEP_TURN_DEG = [30, 60, 90, 120, 150, 180];
/** 掃描時的車速上限（m/s，約 3.6 mph）與每一次嘗試的時間上限（秒）。 */
const SWEEP_SPEED_MPS = 1.6;
const SWEEP_SECONDS = 40;

/** 掃描的全部組合：前進、倒車各一次直線，加上每一種「直走 → 轉 → 回正」。 */
const SWEEPS: readonly Sweep[] = ([1, -1] as const).flatMap((gear) => [
  { gear, straightFt: 0, steer: 0, turnDeg: 0 },
  ...SWEEP_STRAIGHT_FT.flatMap((straightFt) =>
    SWEEP_STEERS.flatMap((steer) => SWEEP_TURN_DEG.map((turnDeg) => ({ gear, straightFt, steer, turnDeg }))),
  ),
]);

/** 這一把有沒有零碰撞過關（開出去的關 = 四個角過線；停進去的關 = 停妥）。撞到任何東西就算失敗。 */
function sweepClears(level: LevelDefinition, sweep: Sweep): boolean {
  const { startState, spot } = level.layout;
  let session = startSession(level.layout);
  let turnedRad = 0;
  for (
    let step = 0;
    step < SWEEP_SECONDS * PHYSICS_HZ && session.status !== 'parked' && session.status !== 'failed' && session.collisions === 0;
    step += 1
  ) {
    const { vehicle } = session;
    const travelledFt = mToFt(Math.hypot(vehicle.x - startState.x, vehicle.z - startState.z));
    const turning = travelledFt >= sweep.straightFt && turnedRad < degToRad(sweep.turnDeg);
    // 停進去的關：四個角一進到格子裡、角度也在容許值內就踩煞車（只差還沒停住）。
    const atSpot = level.goal === 'park' && parkingConditionsMet({ ...vehicle, speedMps: 0 }, spot);
    session = stepSession(session, {
      throttle: !atSpot && Math.abs(vehicle.speedMps) < SWEEP_SPEED_MPS ? sweep.gear : 0,
      steer: turning ? sweep.steer : 0,
      brake: atSpot,
    });
    turnedRad += Math.abs(headingDelta(vehicle.headingRad, session.vehicle.headingRad));
  }
  return session.status === 'parked' && session.collisions === 0;
}

function cleanSweeps(level: LevelDefinition): readonly Sweep[] {
  return SWEEPS.filter((sweep) => sweepClears(level, sweep));
}

/**
 * 對照組：同一關拿掉擋路的東西（keep 回傳 false 的障礙物）。
 * 擋路的是車排裡的車（不在 obstacles 裡）時，emptyStalls 給每一排在對照組裡空著的格子。
 * 擋路的是整條巷子的牆時，拿掉之後車會繞到原本是牆的地方：widerExit 把出口帶換成夠寬的一條。
 */
function without(
  id: string,
  keep: (obstacle: RawLevel['obstacles'][number]) => boolean,
  emptyStalls?: readonly (readonly number[])[],
  widerExit?: object,
): LevelDefinition {
  const raw = rawLevel(id);
  const rows = emptyStalls === undefined ? {} : { rows: raw.rows?.map((row, index) => ({ ...row, empty: emptyStalls[index] })) };
  const target = widerExit === undefined ? {} : { target: widerExit };
  return parseLevel({ ...raw, obstacles: raw.obstacles.filter(keep), ...rows, ...target }, `${id}（對照組）`);
}

describe('一把出不去：只往一個方向開（直線、或直走再轉一個弧再回正），每一種都會撞到東西或過不了線', () => {
  /** 每一關的對照組拿掉什麼：拿掉之後同一套掃描找得到零碰撞的一把（掃描本身沒有把解漏掉）。 */
  const CONTROLS: readonly (readonly [
    string,
    string,
    (obstacle: RawLevel['obstacles'][number]) => boolean,
    (readonly (readonly number[])[] | undefined)?,
    object?,
  ])[] = [
    ['w4_l01', '走道上那台違停的大休旅', (obstacle) => obstacle.model !== 'suv'],
    ['w4_l02', '對面車尾凸出來的三台大車', (obstacle) => (obstacle.pos[2] ?? 0) > 0],
    ['w4_l03', '路上並排違停的兩台車', (obstacle) => obstacle.model === undefined],
    ['w4_l04', '消防通道上的 MPV、鄰格的大休旅與車位旁的欄杆', () => false],
    ['w4_l05', '並排的貨車與前面兩格的車', (obstacle) => obstacle.type !== 'delivery_van', [[2, 3, 4]]],
    ['w4_l06', '兩邊的大休旅與對面車頭凸出來的 MPV', (obstacle) => obstacle.model === undefined],
    [
      'w4_l07',
      '巷子的牆、中間的分隔護欄與欄杆，出口帶放寬到迴轉得過來',
      () => false,
      undefined,
      { pos: [16, 0, 42], heading: 180, size: [40, 20] },
    ],
    ['w4_l08', '走道上那台大休旅與歪停的 MPV', (obstacle) => obstacle.model === undefined],
  ];

  test('對照組的表涵蓋第 4 世界的每一關', () => {
    expect(CONTROLS.map(([id]) => id)).toEqual(WORLD_4.map((level) => level.id));
  });

  test.each(CASES)('%s：沒有任何一把能零碰撞過關', (_id, level) => {
    expect(cleanSweeps(level)).toEqual([]);
  });

  for (const [id, what, keep, emptyStalls, widerExit] of CONTROLS) {
    test(`${id} 的對照組（拿掉${what}）：一把就出得去`, () => {
      expect(cleanSweeps(without(id, keep, emptyStalls, widerExit)).length).toBeGreaterThan(0);
    });
  }
});
