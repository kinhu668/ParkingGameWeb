// 「一把」的掃描（第 3、第 4 世界的關卡測試共用）：只往一個方向開、不換檔，直線或「直走 → 轉一個弧 → 回正」，
// 每一種組合用物理模型開一次，看有沒有零碰撞過關。關卡的招牌動作（一把出不去、車頭一把進不去）靠它釘住。
import { PHYSICS_HZ } from '../src/core/gameConfig';
import { headingDelta } from '../src/core/heading';
import { degToRad, mToFt } from '../src/core/units';
import type { LevelDefinition } from '../src/level/levelSchema';
import { parkingConditionsMet } from '../src/level/parkingJudge';
import { startSession, stepSession } from '../src/level/session';

/** 一把（只往一個方向開、不換檔）：先直走 straightFt，方向盤固定在 steer 轉過 turnDeg 度，再回正一直開。 */
export interface Sweep {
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

/** 掃描的全部組合：前進、倒車各一次直線，加上每一種「直走 → 轉 → 回正」；目標離起點遠的關自己給直走的距離。 */
function sweeps(straightsFt: readonly number[]): readonly Sweep[] {
  return ([1, -1] as const).flatMap((gear) => [
    { gear, straightFt: 0, steer: 0, turnDeg: 0 },
    ...straightsFt.flatMap((straightFt) =>
      SWEEP_STEERS.flatMap((steer) => SWEEP_TURN_DEG.map((turnDeg) => ({ gear, straightFt, steer, turnDeg }))),
    ),
  ]);
}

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

export function cleanSweeps(
  level: LevelDefinition,
  straightsFt: readonly number[] = SWEEP_STRAIGHT_FT,
): readonly Sweep[] {
  return sweeps(straightsFt).filter((sweep) => sweepClears(level, sweep));
}
