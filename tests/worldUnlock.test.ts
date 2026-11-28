// 世界解鎖：「編號比它小的世界累計的星數」達到門檻才解鎖；世界鎖著時裡面的關也都鎖著。
// 真的目錄現在只有第 1 世界有關卡，測不到「跨世界累計」，所以這個檔用一份假的目錄
// （第 1、2 世界各 10 關，第 3、4 世界各 2 關）；用真目錄的部分在 tests/progress.test.ts。
import { describe, expect, test, vi } from 'vitest';
import { EMPTY_SAVE, type SaveData, type SavedStars } from '../src/core/save';
import {
  WORLD_UNLOCK_TOTAL_STARS,
  isUnlocked,
  isWorldUnlocked,
  starsToUnlockWorld,
  worldStars,
} from '../src/level/progress';

vi.mock('../src/level/levelCatalog', () => {
  const ids = (world: number, count: number): { id: string; world: number }[] =>
    Array.from({ length: count }, (_, index) => ({
      id: `w${world}_l${String(index + 1).padStart(2, '0')}`,
      world,
    }));
  const levels = [...ids(1, 10), ...ids(2, 10), ...ids(3, 2), ...ids(4, 2)];
  return {
    levelById: (id: string) => levels.find((level) => level.id === id),
    worldLevels: (world: number) => levels.filter((level) => level.world === world),
  };
});

/** 存檔：每個 id 拿到對應的星數。 */
function saveWithStars(stars: Readonly<Record<string, SavedStars>>): SaveData {
  return {
    ...EMPTY_SAVE,
    levels: Object.fromEntries(
      Object.entries(stars).map(([id, count]) => [id, { stars: count, bestTimeS: 30, challenges: [] }]),
    ),
  };
}

/** 某個世界的前 count 關各拿 stars 顆星。 */
function firstLevels(world: number, count: number, stars: SavedStars): Record<string, SavedStars> {
  return Object.fromEntries(
    Array.from({ length: count }, (_, index) => [
      `w${world}_l${String(index + 1).padStart(2, '0')}`,
      stars,
    ]),
  );
}

describe('世界解鎖的門檻', () => {
  test('門檻：第 2 世界 12、第 3 世界 18、第 4 世界 10；第 1 世界沒有門檻', () => {
    expect(WORLD_UNLOCK_TOTAL_STARS).toEqual({ 2: 12, 3: 18, 4: 10 });
  });

  test('worldStars：這個世界各關最佳星數的總和；別的世界與目錄裡沒有的 id 不算', () => {
    const save = saveWithStars({ w1_l01: 3, w1_l02: 2, w2_l01: 1, w1_l99: 3, nope: 3 });
    expect(worldStars(save, 1)).toBe(5);
    expect(worldStars(save, 2)).toBe(1);
    expect(worldStars(save, 3)).toBe(0);
    expect(worldStars(EMPTY_SAVE, 1)).toBe(0);
  });

  test('空的存檔：第 1 世界開著，其餘各差門檻那麼多顆', () => {
    expect([1, 2, 3, 4].map((world) => starsToUnlockWorld(world, EMPTY_SAVE))).toEqual([0, 12, 18, 10]);
    expect([1, 2, 3, 4].map((world) => isWorldUnlocked(world, EMPTY_SAVE))).toEqual([
      true,
      false,
      false,
      false,
    ]);
  });

  test('沒有門檻的世界（原型關的世界 0、沒列的編號）一律開著', () => {
    expect(starsToUnlockWorld(0, EMPTY_SAVE)).toBe(0);
    expect(isWorldUnlocked(0, EMPTY_SAVE)).toBe(true);
    expect(isWorldUnlocked(5, EMPTY_SAVE)).toBe(true);
  });

  test('第 1 世界每關 1 星全過（10 顆）：第 4 世界解鎖，第 2 世界還差 2 顆、第 3 世界還差 8 顆', () => {
    const save = saveWithStars(firstLevels(1, 10, 1));
    expect(starsToUnlockWorld(4, save)).toBe(0);
    expect(isWorldUnlocked(4, save)).toBe(true);
    expect(starsToUnlockWorld(2, save)).toBe(2);
    expect(starsToUnlockWorld(3, save)).toBe(8);
  });

  test('剛好差 1 顆還是鎖著；到門檻就解鎖，超過也不會變成負的', () => {
    // 9 顆：3 關 3 星。
    const nine = saveWithStars(firstLevels(1, 3, 3));
    expect(starsToUnlockWorld(4, nine)).toBe(1);
    expect(isWorldUnlocked(4, nine)).toBe(false);
    // 12 顆：4 關 3 星。
    const twelve = saveWithStars(firstLevels(1, 4, 3));
    expect(starsToUnlockWorld(2, twelve)).toBe(0);
    expect(isWorldUnlocked(2, twelve)).toBe(true);
    expect(starsToUnlockWorld(4, twelve)).toBe(0);
    expect(isWorldUnlocked(3, twelve)).toBe(false);
  });

  test('累計的是「編號比它小的所有世界」：第 3 世界算第 1、2 世界，第 4 世界算第 1–3 世界', () => {
    // 第 1 世界 12 顆 + 第 2 世界 5 顆 = 17：第 3 世界差 1 顆。
    const seventeen = saveWithStars({ ...firstLevels(1, 4, 3), ...firstLevels(2, 5, 1) });
    expect(starsToUnlockWorld(3, seventeen)).toBe(1);
    const eighteen = saveWithStars({ ...firstLevels(1, 4, 3), ...firstLevels(2, 6, 1) });
    expect(starsToUnlockWorld(3, eighteen)).toBe(0);
    // 第 1 世界 3 顆 + 第 2 世界 3 顆 + 第 3 世界 4 顆 = 10：第 4 世界解鎖。
    const spread = saveWithStars({ w1_l01: 3, w2_l01: 3, w3_l01: 2, w3_l02: 2 });
    expect(starsToUnlockWorld(4, spread)).toBe(0);
  });

  test('自己與後面的世界拿到的星不算：第 4 世界的星不會解鎖第 2 世界或它自己', () => {
    const save = saveWithStars({ w4_l01: 3, w4_l02: 3, w2_l01: 3, w2_l02: 3, w2_l03: 3, w2_l04: 3 });
    expect(starsToUnlockWorld(2, save)).toBe(12);
    // 第 4 世界只算到第 1–3 世界的 12 顆（第 2 世界那 4 關）。
    expect(starsToUnlockWorld(4, save)).toBe(0);
    expect(starsToUnlockWorld(4, saveWithStars({ w4_l01: 3, w4_l02: 3 }))).toBe(10);
  });

  test('unlockAll：每個世界都算解鎖', () => {
    expect([1, 2, 3, 4].every((world) => isWorldUnlocked(world, EMPTY_SAVE, true))).toBe(true);
  });
});

describe('isUnlocked：世界鎖著時裡面的關都鎖著', () => {
  test('世界還沒解鎖：連它的第 1 關也鎖著', () => {
    expect(isUnlocked('w4_l01', EMPTY_SAVE)).toBe(false);
    expect(isUnlocked('w4_l01', saveWithStars(firstLevels(1, 3, 3)))).toBe(false);
    expect(isUnlocked('w2_l01', saveWithStars(firstLevels(1, 10, 1)))).toBe(false);
  });

  test('世界解鎖後：第 1 關可以點，第 2 關照舊要前一關 1 星', () => {
    const ten = saveWithStars(firstLevels(1, 10, 1));
    expect(isUnlocked('w4_l01', ten)).toBe(true);
    expect(isUnlocked('w4_l02', ten)).toBe(false);
    expect(isUnlocked('w4_l02', saveWithStars({ ...firstLevels(1, 10, 1), w4_l01: 1 }))).toBe(true);
  });

  test('前一關有星但世界鎖著（例如用 ?level= 直接進去玩過）：還是鎖著', () => {
    expect(isUnlocked('w4_l02', saveWithStars({ w4_l01: 3 }))).toBe(false);
  });

  test('第 1 世界不受影響：第 1 關開著、其餘看前一關', () => {
    expect(isUnlocked('w1_l01', EMPTY_SAVE)).toBe(true);
    expect(isUnlocked('w1_l02', EMPTY_SAVE)).toBe(false);
    expect(isUnlocked('w1_l02', saveWithStars({ w1_l01: 1 }))).toBe(true);
  });

  test('unlockAll：鎖著的世界裡的關也都可以點；目錄裡沒有的 id 仍然不算', () => {
    expect(isUnlocked('w4_l02', EMPTY_SAVE, true)).toBe(true);
    expect(isUnlocked('w2_l10', EMPTY_SAVE, true)).toBe(true);
    expect(isUnlocked('w4_l09', EMPTY_SAVE, true)).toBe(false);
  });
});
