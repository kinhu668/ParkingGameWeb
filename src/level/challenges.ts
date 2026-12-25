// 過關挑戰：結算畫面星星下面那一排打鉤。純函式，不 import three、不碰 DOM。
// 由停妥當下的狀態判定（車姿、車位、成績時間、碰撞次數），加上這一局出車時的碰撞次數；失敗的一局沒有挑戰。
import { SLOPE_RULES } from '../core/gameConfig';
import { forward, right } from '../core/heading';
import { degToRad, ftToM } from '../core/units';
import type { VehicleState } from '../vehicle/bicycleModel';
import { parkFacing, type ParkingSpot } from './parkingJudge';
import { secondsToSteps } from './scoring';
import type { Session, SessionGoal, SessionLayout } from './session';

/** 挑戰的 id（也是存檔裡的字串），依顯示順序。 */
export const CHALLENGE_IDS = [
  'time',
  'no_collisions',
  'centered',
  'head_in',
  'back_in',
  'clean_exit',
  'few_moves',
  'curb_wheels',
] as const;

export type ChallengeId = (typeof CHALLENGE_IDS)[number];

/** 每一個停進去的關都有的挑戰。 */
const COMMON_CHALLENGES: readonly ChallengeId[] = ['time', 'no_collisions', 'centered'];

/**
 * 開出去的關的挑戰：沒有車位，所以沒有停正置中、車頭入庫、倒車入庫；
 * 「安全出車」與零碰撞幾乎是同一件事，也不給。
 */
const EXIT_CHALLENGES: readonly ChallengeId[] = ['time', 'no_collisions'];

/** 「停正置中」：車中心離車位中心的橫向、縱向偏移各自不超過這個值（含邊界）。 */
export const CENTERED_MAX_OFFSET_FT = 0.5;

/** 吸收浮點誤差用的長度容差：剛好 0.5 ft 的偏移不會因為最後一個位元被判成沒過。 */
const LENGTH_EPSILON_M = 1e-9;

/**
 * 「N 秒內」的 N（整秒）。N = round(0.70 × target_time)，一律比 2 星的目標時間緊；
 * 每一關的官方路線（含判定的 1 秒）都在 N 以內，由 tests/challenges.test.ts 把關。
 * 原型關沒有官方路線，用直線開進去的時間量。
 */
const CHALLENGE_TIME_S: ReadonlyMap<string, number> = new Map([
  ['prototype', 21],
  // 斜坡試作關（不在目錄裡）。
  ['c3_slope', 45],
  ['w1_l01', 13],
  ['w1_l02', 24],
  ['w1_l03', 25],
  ['w1_l04', 27],
  ['w1_l05', 17],
  ['w1_l06', 29],
  ['w1_l07', 36],
  ['w1_l08', 32],
  ['w1_l09', 28],
  ['w1_l10', 38],
  ['w2_l01', 28],
  ['w2_l02', 31],
  ['w2_l03', 31],
  ['w2_l04', 39],
  ['w3_l01', 21],
  ['w3_l02', 35],
  ['w3_l03', 42],
  ['w3_l04', 42],
  ['w3_l05', 28],
  ['w3_l06', 35],
  ['w4_l01', 31],
  ['w4_l02', 35],
  ['w4_l03', 49],
  ['w4_l04', 42],
  ['w4_l05', 35],
  ['w4_l06', 42],
  ['w4_l07', 53],
  ['w4_l08', 42],
]);

/** 這一關「N 秒內」的 N（秒）。目錄裡的每一關都有（由測試把關）；沒有就是資料漏了，直接丟錯。 */
export function challengeTimeS(levelId: string): number {
  const seconds = CHALLENGE_TIME_S.get(levelId);
  if (seconds === undefined) {
    throw new Error(`${levelId} 沒有「N 秒內」的門檻`);
  }
  return seconds;
}

/**
 * 這一關有哪些挑戰（顯示順序）。一般車位有車頭入庫／倒車入庫，路邊平行停車只接受單一朝向所以沒有；
 * 起點停在車位裡的關卡多一項「安全出車」。開出去的關只有 EXIT_CHALLENGES。
 * 有把數門檻（`maxMoves`）的關，不論哪一種，多一項「幾把內完成」；坡上的路邊車位（`curbSteer`）最後多一項「輪子打向路緣」。
 */
export function challengesForLayout(layout: {
  readonly goal?: SessionGoal;
  readonly spot: ParkingSpot;
  readonly startStall?: SessionLayout['startStall'];
  readonly maxMoves?: number;
  readonly curbSteer?: SessionLayout['curbSteer'];
}): readonly ChallengeId[] {
  const moves: readonly ChallengeId[] = layout.maxMoves === undefined ? [] : ['few_moves'];
  if (layout.goal === 'exit') {
    return [...EXIT_CHALLENGES, ...moves];
  }
  const facing: readonly ChallengeId[] = layout.spot.headInHeadingRad === null ? [] : ['head_in', 'back_in'];
  const exit: readonly ChallengeId[] = layout.startStall === undefined ? [] : ['clean_exit'];
  const curb: readonly ChallengeId[] = layout.curbSteer === undefined ? [] : ['curb_wheels'];
  return [...COMMON_CHALLENGES, ...facing, ...exit, ...moves, ...curb];
}

/** 過關那一刻的狀態。 */
export interface ChallengeInput {
  /** 過關條件；不填 = park。 */
  readonly goal?: SessionGoal;
  /** 目標車位；開出去的關是出口帶。 */
  readonly spot: ParkingSpot;
  /** 停妥的車姿。 */
  readonly vehicle: Pick<VehicleState, 'x' | 'z' | 'headingRad' | 'steerRad'>;
  /** 成績時間（步），含判定的 1 秒。 */
  readonly timeSteps: number;
  readonly collisions: number;
  /** 這一關「N 秒內」的 N（秒）。 */
  readonly challengeTimeS: number;
  /** 起始車位的矩形；起點不在車位裡的關卡沒有（也就沒有「安全出車」）。 */
  readonly startStall?: SessionLayout['startStall'];
  /** 車身完全離開起始車位之前的碰撞次數。 */
  readonly exitCollisions: number;
  /** 這一局開了幾把。 */
  readonly moves: number;
  /** 「幾把內完成」的門檻；這一關沒有這項挑戰就不填。 */
  readonly maxMoves?: number;
  /** 停妥時前輪該打向哪一邊；這一關沒有「輪子打向路緣」就不填。 */
  readonly curbSteer?: SessionLayout['curbSteer'];
}

/** 車中心在車位本地座標的偏移（橫向、縱向）是否都在 CENTERED_MAX_OFFSET_FT 以內。 */
function isCentered(vehicle: Pick<VehicleState, 'x' | 'z'>, spot: ParkingSpot): boolean {
  const spotRight = right(spot.headingRad);
  const spotForward = forward(spot.headingRad);
  const dx = vehicle.x - spot.x;
  const dz = vehicle.z - spot.z;
  const maxOffsetM = ftToM(CENTERED_MAX_OFFSET_FT) + LENGTH_EPSILON_M;
  return (
    Math.abs(dx * spotRight.x + dz * spotRight.z) <= maxOffsetM &&
    Math.abs(dx * spotForward.x + dz * spotForward.z) <= maxOffsetM
  );
}

/**
 * 這一局拿到哪些挑戰（依顯示順序）。只在停妥之後呼叫。
 * 時間剛好等於 N 秒算過；車頭入庫與倒車入庫看停妥的車頭朝向，同一局只會有一個；
 * 「安全出車」= 車身完全離開起始車位之前沒有碰撞；「幾把內完成」= 把數不超過這一關的門檻（剛好等於算過）；「輪子打向路緣」看停妥那一刻的前輪轉角。
 */
export function earnedChallenges(input: ChallengeInput): readonly ChallengeId[] {
  const { spot, vehicle } = input;
  const facing = parkFacing(vehicle, spot);
  const earned: Readonly<Record<ChallengeId, boolean>> = {
    time: input.timeSteps <= secondsToSteps(input.challengeTimeS),
    no_collisions: input.collisions === 0,
    centered: isCentered(vehicle, spot),
    head_in: facing === 'head_in',
    back_in: facing === 'back_in',
    clean_exit: input.exitCollisions === 0,
    few_moves: input.maxMoves !== undefined && input.moves <= input.maxMoves,
    curb_wheels:
      input.curbSteer !== undefined &&
      vehicle.steerRad * input.curbSteer >= degToRad(SLOPE_RULES.curbMinSteerDeg),
  };
  return challengesForLayout(input).filter((id) => earned[id]);
}

/** 停妥的一局拿到哪些挑戰（結算畫面與存檔用同一份）；還沒停妥或失敗是空的。 */
export function sessionChallenges(session: Session, timeS: number): readonly ChallengeId[] {
  const { result } = session;
  if (result === null) {
    return [];
  }
  return earnedChallenges({
    ...(session.layout.goal === undefined ? {} : { goal: session.layout.goal }),
    spot: session.layout.spot,
    vehicle: session.vehicle,
    timeSteps: result.timeSteps,
    collisions: result.collisions,
    challengeTimeS: timeS,
    ...(session.layout.startStall === undefined ? {} : { startStall: session.layout.startStall }),
    exitCollisions: session.exitCollisions,
    moves: session.moves,
    ...(session.layout.maxMoves === undefined ? {} : { maxMoves: session.layout.maxMoves }),
    ...(session.layout.curbSteer === undefined ? {} : { curbSteer: session.layout.curbSteer }),
  });
}
