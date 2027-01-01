// 計分（docs/web-title-plan.md §2）：過關的一局拿幾分，滿分 10,000。純函式，不 import three、不碰 DOM。
// 分數和星星是兩回事：星星的規則在 scoring.ts，解鎖只看星星。
import { mToFt, radToDeg } from '../core/units';
import type { LevelDefinition } from './levelSchema';
import { angleErrorRad, spotOffset } from './parkingJudge';
import { secondsToSteps } from './scoring';
import type { Session } from './session';

export type PointsId = 'finish' | 'time' | 'straight' | 'centered' | 'moves' | 'hits';

/** 一項的分數；各項加起來就是總分。 */
export interface PointsItem {
  readonly id: PointsId;
  readonly earned: number;
  readonly max: number;
}

/** 一局最多幾分。 */
export const MAX_POINTS = 10_000;

/** 每一項最多幾分。開出去的關沒有車格，擺正與置中的分數給其他四項。 */
const PARK_MAX = { finish: 2000, time: 3000, straight: 1500, centered: 1500, moves: 1000, hits: 1000 };
const EXIT_MAX = { finish: 3000, time: 4000, straight: 0, centered: 0, moves: 1500, hits: 1500 };

/** 每一項四捨五入到這麼多分。 */
const ROUND_TO = 10;

/** 擺正：歪這麼多度以內滿分、到這麼多度是 0 分。 */
const STRAIGHT_DEG = { full: 1, zero: 8 };
/** 置中：離正中間這麼多英寸以內滿分、到這麼多英寸是 0 分。 */
const CENTERED_IN = { full: 3, zero: 24 };
/** 時間：2 星目標時間的幾倍是 0 分。 */
const ZERO_TIME_FACTOR = 2;
/** 每多開一把、每碰到一次，扣掉那一項的幾成。 */
const PER_EXTRA_MOVE = 0.25;
const PER_HIT = 0.5;

const INCHES_PER_FOOT = 12;

/**
 * 沒有「幾把內完成」挑戰的關，開幾把以內是滿分：官方路線的把數（由 tests/points.test.ts 把關）。
 * 有那項挑戰的關用挑戰的門檻（`max_moves`），兩邊才不會說不一樣的話。
 */
const PAR_MOVES: ReadonlyMap<string, number> = new Map([
  ['prototype', 1],
  ['w1_l01', 1],
  ['w1_l02', 1],
  ['w1_l03', 2],
  ['w1_l04', 1],
  ['w1_l05', 1],
  ['w1_l08', 1],
  ['w1_l09', 3],
  ['w1_l10', 2],
  ['w2_l01', 2],
  ['w2_l03', 2],
  ['w2_l04', 3],
  ['w3_l01', 1],
  ['w3_l03', 2],
  ['w3_l04', 2],
  ['w3_l06', 3],
]);

/** 這一關開幾把以內是滿分。目錄裡的每一關都有（由測試把關）；沒有就是資料漏了，直接丟錯。 */
export function parMoves({ id, maxMoves }: Pick<LevelDefinition, 'id' | 'maxMoves'>): number {
  const moves = maxMoves ?? PAR_MOVES.get(id);
  if (moves === undefined) {
    throw new Error(`${id} 沒有把數的門檻`);
  }
  return moves;
}

/** value 在 full 以內是 1，到 zero 是 0，中間均勻往下。 */
function falling(value: number, full: number, zero: number): number {
  return Math.min(Math.max(1 - (value - full) / (zero - full), 0), 1);
}

/** 離正中間幾英寸。路邊平行停車只看左右：車格比車長很多，停前一點、後一點都算對。 */
export function offCenterIn({ vehicle, layout: { spot } }: Session): number {
  const { sideM, alongM } = spotOffset(vehicle, spot);
  return mToFt(spot.headInHeadingRad === null ? Math.abs(sideM) : Math.hypot(sideM, alongM)) * INCHES_PER_FOOT;
}

/**
 * 過關的一局每一項拿幾分（依顯示順序）；還沒過關或失敗是空的。
 * @param fullTimeS 「N 秒內」挑戰的 N：這麼快就是時間滿分
 * @param par 開幾把以內是滿分（parMoves）
 */
export function sessionPoints(session: Session, fullTimeS: number, par: number): readonly PointsItem[] {
  const { result, layout } = session;
  if (result === null) {
    return [];
  }
  const exit = layout.goal === 'exit';
  const max = exit ? EXIT_MAX : PARK_MAX;
  const zeroSteps = (layout.rules?.targetSteps ?? Infinity) * ZERO_TIME_FACTOR;
  const item = (id: PointsId, share: number): PointsItem => ({
    id,
    earned: Math.round((max[id] * share) / ROUND_TO) * ROUND_TO,
    max: max[id],
  });
  return [
    item('finish', 1),
    item('time', falling(result.timeSteps, secondsToSteps(fullTimeS), zeroSteps)),
    ...(exit
      ? []
      : [
          item('straight', falling(radToDeg(angleErrorRad(session.vehicle, layout.spot)), STRAIGHT_DEG.full, STRAIGHT_DEG.zero)),
          item('centered', falling(offCenterIn(session), CENTERED_IN.full, CENTERED_IN.zero)),
        ]),
    item('moves', Math.max(1 - Math.max(session.moves - par, 0) * PER_EXTRA_MOVE, 0)),
    item('hits', Math.max(1 - result.collisions * PER_HIT, 0)),
  ];
}

/** 各項加起來的總分。 */
export function totalPoints(items: readonly PointsItem[]): number {
  return items.reduce((total, { earned }) => total + earned, 0);
}
