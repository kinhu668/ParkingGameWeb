// 這一步計入了哪些碰撞：比較相鄰兩步的 Session，不改 Session 的形狀。不 import three、不碰 DOM。
// 警報與音效（純表現層）靠它知道「剛剛撞到的是哪一個」。
import { FIXED_STEP_SECONDS } from '../core/gameConfig';
import { mphToMps } from '../core/units';
import { vehicleWithin, type Obstacle } from './collision';
import { CONTACT_CLEAR_STEPS, type Session } from './session';

/** 一筆計入的碰撞。 */
export interface CountedHit {
  /**
   * 撞到的東西在 `layout.obstacles` 裡的索引：小於關卡的 `obstaclesFt.length` 是關卡的障礙物
   * （JSON 的障礙物加 `rows` 展開的停放車），其餘是基地的路緣與街上的東西。
   */
  readonly index: number;
  /** 撞上去那一刻的車速（m/s，絕對值）：撞之前那一步的車速。 */
  readonly impactSpeedMps: number;
}

const NO_HITS: readonly CountedHit[] = [];

/**
 * 從 previous 走一步到 next，這一步計入的碰撞。
 * 計次的那一步，`stepSession` 把那個物件的 `contactUntil` 設成 stepCount + CONTACT_CLEAR_STEPS，
 * 而且只有「上一次接觸已經結束」（previous 的期限不超過這一步）才會計次；
 * 同一次接觸裡再撞、或只是貼著把期限往後延，previous 的期限都還沒到，所以沒有事件。
 * previous 與 next 必須是同一局相鄰的兩步（重來前後不要拿來比）。
 */
export function countedHits(previous: Session, next: Session): readonly CountedHit[] {
  if (next.collisions === previous.collisions) {
    return NO_HITS;
  }
  const impactSpeedMps = Math.abs(previous.vehicle.speedMps);
  return next.contactUntil.flatMap((until, index) =>
    until === next.stepCount + CONTACT_CLEAR_STEPS &&
    next.stepCount >= (previous.contactUntil[index] ?? 0)
      ? [{ index, impactSpeedMps }]
      : [],
  );
}

/** 頂到不算碰撞的東西而停住的那一下。 */
export interface SoftBump {
  readonly on: NonNullable<Obstacle['soft']>;
  /** 頂上去的車速（m/s，絕對值）。 */
  readonly speedMps: number;
}

/**
 * 比這個還慢就不出聲：煞車最後一步剩下的車速、停住之後還踩著油門又往前貼上去的那一下，都在這以下。
 */
const QUIET_BUMP_MPS = mphToMps(2);

/**
 * 這一步頂到車輪擋或雪堤的那一下；沒有頂到、或輕到不必出聲是 null。
 * 車在一步之內停住，又不是撞到東西、開到界線或這一局剛結束，就是頂到它們。停在上一步的位置，離頂到的東西不到一步。
 */
export function softBump(previous: Session, next: Session): SoftBump | null {
  const speedMps = Math.abs(previous.vehicle.speedMps);
  const bumped =
    speedMps > QUIET_BUMP_MPS &&
    next.vehicle.speedMps === 0 &&
    next.status === 'driving' &&
    next.collisions === previous.collisions &&
    next.limitUntil === previous.limitUntil;
  if (!bumped) {
    return null;
  }
  const stepM = 2 * speedMps * FIXED_STEP_SECONDS;
  const inSnow = next.layout.obstacles?.some((obstacle) => obstacle.soft === 'snow' && vehicleWithin(next.vehicle, obstacle, stepM));
  return { on: inSnow === true ? 'snow' : 'wheelStop', speedMps };
}
