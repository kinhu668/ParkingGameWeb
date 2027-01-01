// 進度：解鎖規則（由星數推導）、`?unlock=all`、過關後星數取大／時間取小／挑戰取聯集。
import { describe, expect, test } from 'vitest';
import { EMPTY_SAVE, LEVELS_REVISION, SAVE_STORAGE_KEY, loadSave, parseSave, type SaveData } from '../src/core/save';
import { WORLDS, worldLevels } from '../src/level/levelCatalog';
import {
  STARS_TO_UNLOCK_NEXT,
  bestChallenges,
  bestPoints,
  bestStars,
  isUnlocked,
  isUnlockedIn,
  isWorldUnlocked,
  nextOpenLevelId,
  progressTotals,
  recordResult,
  starsToUnlockWorld,
  titleLevelId,
  worldStars,
} from '../src/level/progress';

const ORDER = ['a', 'b', 'c', 'd'];

function saveWith(levels: SaveData['levels']): SaveData {
  return { ...EMPTY_SAVE, levels };
}

describe('isUnlockedIn：一個世界裡的解鎖規則', () => {
  test('空的存檔：只有第 1 關解鎖', () => {
    expect(ORDER.map((id) => isUnlockedIn(ORDER, id, EMPTY_SAVE))).toEqual([
      true,
      false,
      false,
      false,
    ]);
  });

  test('第 n−1 關拿到至少 1 星，第 n 關才解鎖；不會連帶解鎖更後面的關', () => {
    expect(STARS_TO_UNLOCK_NEXT).toBe(1);
    const save = saveWith({ a: { stars: 1, bestTimeS: 50, challenges: [] } });
    expect(ORDER.map((id) => isUnlockedIn(ORDER, id, save))).toEqual([true, true, false, false]);
    const further = saveWith({ a: { stars: 1, bestTimeS: 50, challenges: [] }, b: { stars: 3, bestTimeS: 9, challenges: [] } });
    expect(ORDER.map((id) => isUnlockedIn(ORDER, id, further))).toEqual([true, true, true, false]);
  });

  test('只看前一關：後面的關有星、前一關沒有，還是鎖著', () => {
    const save = saveWith({ c: { stars: 3, bestTimeS: 9, challenges: [] } });
    expect(isUnlockedIn(ORDER, 'c', save)).toBe(false);
    expect(isUnlockedIn(ORDER, 'd', save)).toBe(true);
  });

  test('不在清單裡的 id 一律沒解鎖', () => {
    expect(isUnlockedIn(ORDER, 'zzz', EMPTY_SAVE)).toBe(false);
    expect(isUnlockedIn([], 'a', EMPTY_SAVE)).toBe(false);
  });
});

describe('isUnlocked：目錄裡的關卡', () => {
  const world1 = worldLevels(1).map((level) => level.id);
  const [first, second] = world1;

  test('第 1 世界至少有兩關（才測得到解鎖）', () => {
    expect(world1.length).toBeGreaterThanOrEqual(2);
    expect(first).toBe('w1_l01');
  });

  test('空的存檔：第 1 關解鎖，其餘都鎖著', () => {
    expect(world1.map((id) => isUnlocked(id, EMPTY_SAVE))).toEqual(
      world1.map((_, index) => index === 0),
    );
  });

  test('第 1 關過關後，目錄裡的下一關解鎖', () => {
    const save = recordResult(EMPTY_SAVE, first ?? '', { stars: 1, timeS: 55, points: 5000, challenges: [] });
    expect(isUnlocked(second ?? '', save)).toBe(true);
  });

  test('unlockAll：目錄裡每一關都算解鎖；不認得的 id 仍然不算', () => {
    expect(world1.every((id) => isUnlocked(id, EMPTY_SAVE, true))).toBe(true);
    expect(isUnlocked('w9_l99', EMPTY_SAVE, true)).toBe(false);
    expect(isUnlocked('w9_l99', EMPTY_SAVE)).toBe(false);
  });

  test('原型關（不在關卡選擇裡）不受進度影響', () => {
    expect(isUnlocked('prototype', EMPTY_SAVE)).toBe(true);
  });
});

describe('nextOpenLevelId：過關後「下一關」去哪裡', () => {
  const ids = (world: number): readonly string[] => worldLevels(world).map((level) => level.id);
  const lastOf = (world: number): string => ids(world).at(-1) ?? '';

  /** 這幾關各拿 stars 顆星的存檔。 */
  function passed(levelIds: readonly string[], stars: 1 | 3): SaveData {
    return saveWith(Object.fromEntries(levelIds.map((id) => [id, { stars, bestTimeS: 30, challenges: [] }])));
  }

  test('同一個世界裡就是下一關，不看存檔（過了這一關它就開了）', () => {
    for (const world of WORLDS) {
      for (const [index, id] of ids(world).slice(0, -1).entries()) {
        expect(nextOpenLevelId(id, EMPTY_SAVE), id).toBe(ids(world)[index + 1]);
      }
    }
  });

  test('一個世界的最後一關：接到下一個世界的第 1 關', () => {
    const save = passed(WORLDS.flatMap(ids), 3);
    for (const world of WORLDS.slice(0, -1)) {
      expect(nextOpenLevelId(lastOf(world), save), `第 ${world} 世界`).toBe(ids(world + 1)[0]);
    }
  });

  test('下一個世界還鎖著：跳到後面第一個開著的世界', () => {
    // 第 1 世界六關各 1 星：第 2 世界（7 顆）還鎖著，第 4 世界（6 顆）開了。
    expect(nextOpenLevelId(lastOf(1), passed(ids(1), 1))).toBe(ids(4)[0]);
    // 剛拿到的星正好打開第 2 世界。
    expect(nextOpenLevelId(lastOf(1), passed(ids(1), 3))).toBe(ids(2)[0]);
    // ?unlock=all：每個世界都開著。
    expect(nextOpenLevelId(lastOf(1), EMPTY_SAVE, true)).toBe(ids(2)[0]);
  });

  test('最後一個世界也玩完了：回頭找第一個還沒過的關；全部都過了就從第 1 關再來', () => {
    const last = lastOf(5);
    expect(nextOpenLevelId(last, passed(ids(5), 1))).toBe(ids(1)[0]);
    expect(nextOpenLevelId(last, passed([...ids(1).slice(0, 2), ...ids(5)], 1))).toBe(ids(1)[2]);
    expect(nextOpenLevelId(last, passed(WORLDS.flatMap(ids), 1))).toBe(ids(1)[0]);
  });

  test('原型關與不認得的 id 沒有下一關', () => {
    expect(nextOpenLevelId('prototype', EMPTY_SAVE, true)).toBeUndefined();
    expect(nextOpenLevelId('w9_l99', EMPTY_SAVE, true)).toBeUndefined();
  });
});

describe('標題畫面', () => {
  const cleared = (...ids: string[]): SaveData =>
    saveWith(Object.fromEntries(ids.map((id) => [id, { stars: 2, bestTimeS: 40, points: 7000, challenges: [] }])));

  test('第一次來：第 1 關', () => {
    expect(titleLevelId(EMPTY_SAVE, undefined)).toBe('w1_l01');
  });

  test('上次那一關還沒過就是它；過了就是它的下一關', () => {
    expect(titleLevelId(cleared('w1_l01'), 'w1_l02')).toBe('w1_l02');
    expect(titleLevelId(cleared('w1_l01', 'w1_l02'), 'w1_l02')).toBe('w1_l03');
    expect(titleLevelId(EMPTY_SAVE, 'w5_l01')).toBe('w5_l01');
  });

  test('沒有上次、上次的關不認得或還鎖著：第一個開著又沒過的關', () => {
    for (const last of [undefined, 'nowhere', 'w1_l10']) {
      expect(titleLevelId(cleared('w1_l01', 'w1_l02'), last)).toBe('w1_l03');
    }
  });

  test('全部過了：上次那一關後面還有就接著，沒有就回第 1 關', () => {
    const ids = WORLDS.flatMap(worldLevels).map(({ id }) => id);
    expect(titleLevelId(cleared(...ids), undefined)).toBe('w1_l01');
    expect(titleLevelId(cleared(...ids), 'w1_l02')).toBe('w1_l03');
    expect(titleLevelId(cleared(...ids), ids.at(-1))).toBe('w1_l01');
  });

  test('成績加總：沒有分數的舊紀錄算 0 分，不在目錄裡的關不算', () => {
    const levels = WORLDS.flatMap(worldLevels).length;
    expect(progressTotals(EMPTY_SAVE)).toEqual({ cleared: 0, levels, stars: 0, points: 0 });
    const save = saveWith({
      ...cleared('w1_l01').levels,
      w5_l01: { stars: 3, bestTimeS: 50, challenges: [] },
      gone: { stars: 3, bestTimeS: 50, points: 9000, challenges: [] },
    });
    expect(progressTotals(save)).toEqual({ cleared: 2, levels, stars: 5, points: 7000 });
  });
});

describe('世界解鎖（真的目錄；跨世界累計在 tests/worldUnlock.test.ts）', () => {
  const world1 = worldLevels(1).map((level) => level.id);

  /** 第 1 世界的前 count 關各拿 stars 顆星。 */
  function world1Save(count: number, stars: 1 | 2 | 3): SaveData {
    return world1
      .slice(0, count)
      .reduce((save, id) => recordResult(save, id, { stars, timeS: 30, points: 5000, challenges: [] }), EMPTY_SAVE);
  }

  test('空的存檔：第 1 世界開著；第 2、3、4 世界各差 7、14、6 顆', () => {
    expect([1, 2, 3, 4, 5].map((world) => starsToUnlockWorld(world, EMPTY_SAVE))).toEqual([0, 7, 14, 6, 0]);
    expect(isWorldUnlocked(1, EMPTY_SAVE)).toBe(true);
    expect(isWorldUnlocked(4, EMPTY_SAVE)).toBe(false);
  });

  test('第 1 世界的前六關各 1 星（6 顆）：第 4 世界解鎖，第 2 世界還差 1 顆', () => {
    const save = world1Save(6, 1);
    expect(worldStars(save, 1)).toBe(6);
    expect(isWorldUnlocked(4, save)).toBe(true);
    expect(starsToUnlockWorld(2, save)).toBe(1);
    expect(starsToUnlockWorld(3, save)).toBe(8);
  });

  test('第 1 世界每關都 3 星：五個世界都解鎖', () => {
    const save = world1Save(world1.length, 3);
    expect(worldStars(save, 1)).toBe(world1.length * 3);
    expect([1, 2, 3, 4, 5].every((world) => isWorldUnlocked(world, save))).toBe(true);
  });

  test('過過的關一直開著：前一關沒有星、世界還鎖著也一樣；它後面的關照規則', () => {
    const [first, second] = worldLevels(2).map((level) => level.id);
    const last = world1.at(-1);
    if (first === undefined || second === undefined || last === undefined) {
      expect.fail('世界裡的關不夠');
    }
    const save = [last, second].reduce((earlier, id) => recordResult(earlier, id, { stars: 1, timeS: 30, points: 5000, challenges: [] }), EMPTY_SAVE);
    expect(isWorldUnlocked(2, save)).toBe(false);
    expect(world1.filter((id) => isUnlocked(id, save))).toEqual([world1[0], last]);
    expect(worldLevels(2).filter(({ id }) => isUnlocked(id, save)).map(({ id }) => id)).toEqual([second]);
  });

  test('unlockAll：不看星數，每個世界都解鎖', () => {
    expect([1, 2, 3, 4, 5].every((world) => isWorldUnlocked(world, EMPTY_SAVE, true))).toBe(true);
  });

  test('第 1 世界的解鎖不受世界門檻影響：舊存檔讀進來，各關的狀態與以前相同', () => {
    const save = world1Save(3, 2);
    expect(world1.map((id) => isUnlocked(id, save))).toEqual(world1.map((_, index) => index <= 3));
  });
});

describe('recordResult：星數取大、時間取小、挑戰取聯集', () => {
  test('第一次過關：照成績記下來', () => {
    const save = recordResult(EMPTY_SAVE, 'w1_l01', { stars: 2, timeS: 14.5, points: 5000, challenges: [] });
    expect(save.levels).toEqual({ w1_l01: { stars: 2, bestTimeS: 14.5, points: 5000, challenges: [] } });
    expect(bestStars(save, 'w1_l01')).toBe(2);
    expect(bestStars(save, 'w1_l03')).toBe(0);
  });

  test('比較差的成績不會蓋掉比較好的', () => {
    const best = recordResult(EMPTY_SAVE, 'w1_l01', { stars: 3, timeS: 8, points: 5000, challenges: [] });
    expect(recordResult(best, 'w1_l01', { stars: 1, timeS: 40, points: 4000, challenges: [] }).levels).toEqual(best.levels);
  });

  test('星數、時間與分數各自取最好的：慢但 3 星 + 快但 1 星 → 3 星、快的時間、較高的分數', () => {
    const slowClean = recordResult(EMPTY_SAVE, 'w1_l01', { stars: 3, timeS: 14, points: 9000, challenges: [] });
    const fastMessy = recordResult(slowClean, 'w1_l01', { stars: 1, timeS: 9, points: 5000, challenges: [] });
    expect(fastMessy.levels).toEqual({ w1_l01: { stars: 3, bestTimeS: 9, points: 9000, challenges: [] } });
    // 順序反過來結果相同。
    const reversed = recordResult(
      recordResult(EMPTY_SAVE, 'w1_l01', { stars: 1, timeS: 9, points: 5000, challenges: [] }),
      'w1_l01',
      { stars: 3, timeS: 14, points: 9000, challenges: [] },
    );
    expect(reversed.levels).toEqual(fastMessy.levels);
  });

  test('不改傳進來的存檔，也不動其他關與設定', () => {
    const before: SaveData = {
      version: 1,
      levelsRevision: LEVELS_REVISION,
      levels: { w1_l03: { stars: 2, bestTimeS: 20, challenges: [] } },
      settings: { locale: 'en' },
    };
    const after = recordResult(before, 'w1_l01', { stars: 1, timeS: 30, points: 5000, challenges: [] });
    expect(before.levels).toEqual({ w1_l03: { stars: 2, bestTimeS: 20, challenges: [] } });
    expect(after).toEqual({
      version: 1,
      levelsRevision: LEVELS_REVISION,
      levels: { w1_l03: { stars: 2, bestTimeS: 20, challenges: [] }, w1_l01: { stars: 1, bestTimeS: 30, points: 5000, challenges: [] } },
      settings: { locale: 'en' },
    });
  });

  test('寫出去的存檔讀得回來（JSON 來回一趟）', () => {
    const save = recordResult(EMPTY_SAVE, 'w1_l01', { stars: 3, timeS: 326 / 60, points: 5000, challenges: [] });
    const items = new Map([[SAVE_STORAGE_KEY, JSON.stringify(save)]]);
    expect(loadSave({ getItem: (key) => items.get(key) ?? null, setItem: () => undefined })).toEqual(
      save,
    );
  });
});

describe('recordResult：挑戰是歷次過關的聯集', () => {
  test('第一次過關：記下這一次拿到的', () => {
    const save = recordResult(EMPTY_SAVE, 'w1_l01', {
      stars: 3,
      timeS: 8,
      points: 5000,
      challenges: ['time', 'no_collisions', 'head_in'],
    });
    expect(bestChallenges(save, 'w1_l01')).toEqual(['time', 'no_collisions', 'head_in']);
    expect(bestChallenges(save, 'w1_l02')).toEqual([]);
    expect(bestChallenges(EMPTY_SAVE, 'w1_l01')).toEqual([]);
  });

  test('車頭入庫一次、倒車入庫一次 → 兩個都有；先前拿過的不會因為這一次沒拿到而消失', () => {
    const headIn = recordResult(EMPTY_SAVE, 'w1_l01', {
      stars: 3,
      timeS: 8,
      points: 5000,
      challenges: ['time', 'no_collisions', 'head_in'],
    });
    const backIn = recordResult(headIn, 'w1_l01', {
      stars: 1,
      timeS: 40,
      points: 5000,
      challenges: ['back_in', 'no_collisions'],
    });
    expect(backIn.levels).toEqual({
      w1_l01: {
        // 星數與時間仍是比較好的那一次。
        stars: 3,
        bestTimeS: 8,
        points: 5000,
        challenges: ['time', 'no_collisions', 'head_in', 'back_in'],
      },
    });
    // 什麼都沒拿到的一次不會清掉任何東西。
    const nothing = recordResult(backIn, 'w1_l01', { stars: 1, timeS: 50, points: 5000, challenges: [] });
    expect(nothing.levels).toEqual(backIn.levels);
  });

  test('舊存檔（紀錄沒有 challenges）讀進來是空的，過關後併進這一次的；不認得的 id 留著', () => {
    const old = parseSave({
      version: 1,
      levelsRevision: LEVELS_REVISION,
      levels: { w1_l01: { stars: 2, bestTimeS: 12 }, w1_l02: { stars: 1, bestTimeS: 30, challenges: ['someday_new'] } },
      settings: {},
    });
    expect(old).toBeDefined();
    const save = old ?? EMPTY_SAVE;
    expect(bestChallenges(save, 'w1_l01')).toEqual([]);
    // 加計分之前存的紀錄沒有分數，重玩一次才有。
    expect(bestPoints(save, 'w1_l01')).toBeUndefined();
    expect(recordResult(save, 'w1_l01', { stars: 1, timeS: 20, points: 5000, challenges: ['centered'] }).levels.w1_l01).toEqual({
      stars: 2,
      bestTimeS: 12,
      points: 5000,
      challenges: ['centered'],
    });
    expect(
      bestChallenges(recordResult(save, 'w1_l02', { stars: 1, timeS: 31, points: 5000, challenges: ['time'] }), 'w1_l02'),
    ).toEqual(['someday_new', 'time']);
  });

  test('不改傳進來的存檔', () => {
    const before = recordResult(EMPTY_SAVE, 'w1_l01', { stars: 1, timeS: 9, points: 5000, challenges: ['time'] });
    const snapshot = JSON.stringify(before);
    recordResult(before, 'w1_l01', { stars: 1, timeS: 9, points: 5000, challenges: ['centered'] });
    expect(JSON.stringify(before)).toBe(snapshot);
  });
});
