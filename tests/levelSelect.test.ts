// 關卡選擇畫面不需要 DOM 就能驗證的部分：由關卡順序與存檔算出每張卡的內容。
import { describe, expect, test } from 'vitest';
import { EMPTY_SAVE } from '../src/core/save';
import { WORLDS, worldLevels } from '../src/level/levelCatalog';
import { recordResult } from '../src/level/progress';
import { levelCards, worldTabs } from '../src/ui/levelSelect';

describe('關卡選擇的卡片', () => {
  const levels = worldLevels(1);

  test('每一關一張卡，編號是它在這個世界的位置（不是 id 裡的數字）', () => {
    const cards = levelCards(levels, EMPTY_SAVE, false);
    expect(cards.map((card) => card.id)).toEqual(levels.map((level) => level.id));
    expect(cards.map((card) => card.number)).toEqual(levels.map((_, index) => index + 1));
    // 搬到第 2 世界的 w1_l05 是那裡的第 1 關。
    expect(levelCards(worldLevels(2), EMPTY_SAVE, false)[0]).toMatchObject({ number: 1, id: 'w1_l05' });
  });

  test('空的存檔：第 1 關可以點、其他的鎖著', () => {
    const cards = levelCards(levels, EMPTY_SAVE, false);
    expect(cards[0]).toEqual({
      number: 1,
      id: 'w1_l01',
      state: 'unlocked',
      nameKey: 'level.w1_l01.name',
      stars: 0,
      bestTimeS: undefined,
      points: undefined,
      current: false,
    });
    for (const card of cards.slice(1)) {
      expect(card.state, card.id).toBe('locked');
    }
  });

  test('第 1 關過關：卡片顯示星數與最佳時間，下一張解鎖', () => {
    const save = recordResult(EMPTY_SAVE, 'w1_l01', { stars: 2, timeS: 12.5, points: 5000, challenges: [] });
    const cards = levelCards(levels, save, false);
    expect(cards[0]).toMatchObject({ id: 'w1_l01', state: 'unlocked', stars: 2, bestTimeS: 12.5, points: 5000 });
    expect(cards[1]).toMatchObject({ state: 'unlocked', stars: 0, bestTimeS: undefined });
    expect(cards.slice(2).every((card) => card.state === 'locked')).toBe(true);
  });

  test('沒有「目前的關卡」（第一次來）：沒有任何一張標成目前', () => {
    expect(levelCards(levels, EMPTY_SAVE, false).some((card) => card.current)).toBe(false);
    expect(levelCards(levels, EMPTY_SAVE, true, undefined).some((card) => card.current)).toBe(false);
  });

  test('目前的關卡：只有那一張標成目前，解鎖狀態、星數、時間不受影響', () => {
    const save = recordResult(EMPTY_SAVE, 'w1_l01', { stars: 2, timeS: 12.5, points: 5000, challenges: [] });
    const plain = levelCards(levels, save, false);
    const marked = levelCards(levels, save, false, 'w1_l02');
    expect(marked.filter((card) => card.current).map((card) => card.id)).toEqual(['w1_l02']);
    expect(marked.map((card) => ({ ...card, current: false }))).toEqual(plain);
  });

  test('用 ?level= 直接進了還鎖著的關：那張卡仍然鎖著，但照樣標成目前', () => {
    const cards = levelCards(levels, EMPTY_SAVE, false, 'w1_l10');
    const card = cards.find((candidate) => candidate.id === 'w1_l10');
    expect(card).toMatchObject({ state: 'locked', current: true });
    expect(cards.filter((candidate) => candidate.current)).toHaveLength(1);
  });

  test('目前的關卡不在這個世界裡（原型關、別的世界、不認得的 id）：沒有任何一張標成目前', () => {
    for (const id of ['prototype', 'w2_l01', 'nope', '']) {
      expect(levelCards(levels, EMPTY_SAVE, true, id).some((card) => card.current), id).toBe(false);
    }
  });

  test('unlockAll：每一關都可以點', () => {
    expect(levelCards(levels, EMPTY_SAVE, true).every((card) => card.state === 'unlocked')).toBe(true);
  });
});

describe('世界分頁的內容', () => {
  /** 第 1 世界的前 count 關各拿 1 星。 */
  function oneStarEach(count: number) {
    return worldLevels(1)
      .slice(0, count)
      .reduce(
        (save, level) => recordResult(save, level.id, { stars: 1, timeS: 30, points: 5000, challenges: [] }),
        EMPTY_SAVE,
      );
  }

  test('五個分頁，依世界順序；名稱的翻譯鍵是 select.world1 … select.world5；每個世界每一關一張卡', () => {
    const tabs = worldTabs(EMPTY_SAVE, false);
    expect(tabs.map((tab) => tab.world)).toEqual(WORLDS);
    expect(tabs.map((tab) => tab.nameKey)).toEqual([
      'select.world1',
      'select.world2',
      'select.world3',
      'select.world4',
      'select.world5',
    ]);
    for (const tab of tabs) {
      expect(tab.cards).toEqual(levelCards(worldLevels(tab.world), EMPTY_SAVE, false));
    }
  });

  test('空的存檔：第 1、5 世界開著，第 2、3、4 世界各差 7、14、6 顆星', () => {
    expect(worldTabs(EMPTY_SAVE, false).map((tab) => tab.starsToUnlock)).toEqual([0, 7, 14, 6, 0]);
  });

  test('第 1 世界 6 顆星：第 4 世界解鎖，第 2 世界還差 1 顆；5 顆星：第 4 世界還差 1 顆', () => {
    expect(worldTabs(oneStarEach(6), false).map((tab) => tab.starsToUnlock)).toEqual([0, 1, 8, 0, 0]);
    expect(worldTabs(oneStarEach(5), false)[3]?.starsToUnlock).toBe(1);
  });

  test('unlockAll：每個世界、每一關都解鎖', () => {
    const tabs = worldTabs(EMPTY_SAVE, true);
    expect(tabs.map((tab) => tab.starsToUnlock)).toEqual([0, 0, 0, 0, 0]);
    expect(tabs.flatMap((tab) => tab.cards).every((card) => card.state === 'unlocked')).toBe(true);
  });

  test('目前的關卡：只有它所在的世界的那一張卡標成目前', () => {
    const tabs = worldTabs(EMPTY_SAVE, false, 'w1_l04');
    const current = tabs.flatMap((tab) => tab.cards.filter((card) => card.current).map((card) => card.id));
    expect(current).toEqual(['w1_l04']);
  });
});
