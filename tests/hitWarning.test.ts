// 「撞到 +1」：計入碰撞才出現、顯示 0.8 秒、顯示中再計入只加數字不重彈、閃光安全、減少動態效果時不動。
import { describe, expect, test } from 'vitest';
import { FIXED_STEP_SECONDS, HIT_WARNING } from '../src/core/gameConfig';
import { obbFromFt } from '../src/level/collision';
import { countedHits } from '../src/level/hitEvents';
import { hitWarningLook, stepHitWarning, type HitWarning } from '../src/level/hitWarning';
import { PROTOTYPE_LAYOUT } from '../src/level/prototypeLayout';
import { startSession, stepSession } from '../src/level/session';

const FRAME_S = 1 / 60;

/** 一幀一幀往前走 seconds 秒（沒有新的碰撞）。 */
function wait(warning: HitWarning | null, seconds: number): HitWarning | null {
  let current = warning;
  for (let frame = 0; frame < Math.round(seconds / FRAME_S); frame += 1) {
    current = stepHitWarning(current, FRAME_S, 0);
  }
  return current;
}

describe('stepHitWarning', () => {
  test('數值：顯示 0.8 秒', () => {
    expect(HIT_WARNING.showSeconds).toBe(0.8);
    expect(HIT_WARNING.popSeconds + HIT_WARNING.fadeSeconds).toBeLessThan(HIT_WARNING.showSeconds);
  });

  test('沒有碰撞：一直不顯示', () => {
    expect(stepHitWarning(null, FRAME_S, 0)).toBeNull();
    expect(wait(null, 5)).toBeNull();
  });

  test('計入一次：馬上顯示 +1，0.8 秒後消失', () => {
    const shown = stepHitWarning(null, FRAME_S, 1);
    expect(shown).toEqual({ count: 1, ageS: 0 });
    expect(wait(shown, 0.75)?.count).toBe(1);
    expect(wait(shown, 0.85)).toBeNull();
  });

  test('同一幀計入兩個：+2', () => {
    expect(stepHitWarning(null, FRAME_S, 2)?.count).toBe(2);
  });

  test('顯示中又計入：數字加上去、重新停留，但不會回到一開始再彈一次', () => {
    const later = wait(stepHitWarning(null, FRAME_S, 1), 0.5);
    const again = stepHitWarning(later, FRAME_S, 1);
    expect(again).toEqual({ count: 2, ageS: HIT_WARNING.popSeconds });
    expect(hitWarningLook(again as HitWarning, true)).toEqual({ opacity: 1, scale: 1 });
    // 剛出現、還在彈的時候又計入：不會跳回去也不會往後跳。
    const early = stepHitWarning(stepHitWarning(null, FRAME_S, 1), FRAME_S, 1);
    expect(early?.count).toBe(2);
    expect(early?.ageS).toBeCloseTo(FRAME_S, 12);
  });

  test('消失之後再計入：從 +1 重新開始', () => {
    const gone = wait(stepHitWarning(null, FRAME_S, 1), 1);
    expect(stepHitWarning(gone, FRAME_S, 1)).toEqual({ count: 1, ageS: 0 });
  });

  test('模擬時間沒有前進（暫停）：停在原地', () => {
    const shown = wait(stepHitWarning(null, FRAME_S, 1), 0.3);
    expect(stepHitWarning(shown, 0, 0)).toEqual(shown);
  });
});

describe('hitWarningLook', () => {
  test('一出現就完全不透明、放大 1.5 倍；0.12 秒縮回原大小；最後 0.25 秒淡出', () => {
    expect(hitWarningLook({ count: 1, ageS: 0 }, true)).toEqual({ opacity: 1, scale: 1.5 });
    expect(hitWarningLook({ count: 1, ageS: 0.06 }, true).scale).toBeCloseTo(1.25, 9);
    expect(hitWarningLook({ count: 1, ageS: 0.3 }, true)).toEqual({ opacity: 1, scale: 1 });
    expect(hitWarningLook({ count: 1, ageS: 0.675 }, true).opacity).toBeCloseTo(0.5, 9);
    expect(hitWarningLook({ count: 1, ageS: 0.8 }, true).opacity).toBe(0);
  });

  test('減少動態效果：照樣顯示，但不放大也不淡出', () => {
    for (const ageS of [0, 0.06, 0.3, 0.7, 0.79]) {
      expect(hitWarningLook({ count: 1, ageS }, false)).toEqual({ opacity: 1, scale: 1 });
    }
  });

  test('閃光安全：就算每一幀都計入碰撞，任何 1 秒內明暗變化不超過 3 次', () => {
    // 最壞的情況：警告一開始淡出就又計入一次（每次都拉回全亮）。數「不透明度由降轉升」的次數。
    for (const everyFrames of [1, 7, 20, 40, 44, 47, 49, 60]) {
      let warning: HitWarning | null = null;
      const opacities: number[] = [];
      for (let frame = 0; frame < 600; frame += 1) {
        warning = stepHitWarning(warning, FRAME_S, frame % everyFrames === 0 ? 1 : 0);
        opacities.push(warning === null ? 0 : hitWarningLook(warning, true).opacity);
      }
      const risingFrames = opacities.flatMap((opacity, frame) =>
        frame > 0 && opacity > (opacities[frame - 1] ?? 0) ? [frame] : [],
      );
      for (const frame of risingFrames) {
        const withinOneSecond = risingFrames.filter((other) => other >= frame && other < frame + 60);
        expect(withinOneSecond.length).toBeLessThanOrEqual(3);
      }
    }
  });
});

describe('接上 countedHits：計入才出現，同一次接觸裡再撞不出現', () => {
  test('油門踩到底頂著牆 10 秒：只在第一下出現一次（+1），0.8 秒後消失，之後怎麼撞都不再出現', () => {
    const wall = obbFromFt({ centerXFt: 0, centerZFt: -9.5, widthFt: 20, lengthFt: 2, headingDeg: 0 });
    let session = startSession({ ...PROTOTYPE_LAYOUT, obstacles: [wall] });
    let warning: HitWarning | null = null;
    let appearances = 0;
    let shownSteps = 0;
    for (let step = 0; step < 600; step += 1) {
      const next = stepSession(session, { throttle: 1, steer: 0 });
      const before: HitWarning | null = warning;
      warning = stepHitWarning(before, FIXED_STEP_SECONDS, countedHits(session, next).length);
      session = next;
      if (warning !== null && before === null) {
        appearances += 1;
      }
      if (warning !== null) {
        shownSteps += 1;
        expect(warning.count).toBe(1);
      }
    }
    expect(session.collisions).toBe(1);
    expect(appearances).toBe(1);
    expect(shownSteps).toBeGreaterThanOrEqual(47);
    expect(shownSteps).toBeLessThanOrEqual(49);
  });
});
