// 計入碰撞時畫面中央的「撞到 +1」：什麼時候顯示、顯示多久、多大多亮。不 import three、不碰 DOM。
// 吃的是模擬時間（跑了幾步），所以暫停時停住，撞到那一幀畫面卡一下也不會整段被跳過。
import { HIT_WARNING } from '../core/gameConfig';

/** 正在顯示的警告；沒有在顯示是 null。 */
export interface HitWarning {
  /** 這一次顯示期間一共計入了幾次（顯示「+N」）。 */
  readonly count: number;
  /** 已經顯示了多久（秒）。 */
  readonly ageS: number;
}

/**
 * 過了 dtS 秒、這段時間新計入 newHits 次碰撞之後的警告。
 * 新的一次：從頭顯示。顯示中又計入：數字加上去、回到「剛彈完」的時間點重新停留（不再彈一次、也不會提早消失）。
 * 沒有新的：時間往前走，滿 showSeconds 就消失。
 */
export function stepHitWarning(
  warning: HitWarning | null,
  dtS: number,
  newHits: number,
): HitWarning | null {
  const aged = warning === null ? null : { count: warning.count, ageS: warning.ageS + dtS };
  const current = aged !== null && aged.ageS < HIT_WARNING.showSeconds ? aged : null;
  if (newHits <= 0) {
    return current;
  }
  return current === null
    ? { count: newHits, ageS: 0 }
    : { count: current.count + newHits, ageS: Math.min(current.ageS, HIT_WARNING.popSeconds) };
}

/** 警告現在的樣子：不透明度（0–1）與放大倍率。 */
export interface HitWarningLook {
  readonly opacity: number;
  readonly scale: number;
}

/**
 * @param animate false = 系統要求減少動態效果：不放大、不淡出，整段時間照原大小顯示然後直接消失
 */
export function hitWarningLook(warning: HitWarning, animate: boolean): HitWarningLook {
  if (!animate) {
    return { opacity: 1, scale: 1 };
  }
  const pop = Math.max(1 - warning.ageS / HIT_WARNING.popSeconds, 0);
  const left = HIT_WARNING.showSeconds - warning.ageS;
  return {
    opacity: Math.min(Math.max(left / HIT_WARNING.fadeSeconds, 0), 1),
    scale: 1 + (HIT_WARNING.popScale - 1) * pop,
  };
}
