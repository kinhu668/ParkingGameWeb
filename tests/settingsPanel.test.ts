// 設定頁的純函式：拉桿與靜音、讀數、畫質的小字；翻譯鍵兩種語言都有。
import { afterEach, describe, expect, test } from 'vitest';
import { setLocale } from '../src/core/i18n';
import { DEFAULT_AUDIO } from '../src/core/save';
import en from '../src/locale/en.json';
import zhTW from '../src/locale/zh-TW.json';
import { formatVolume, qualityNote, withVolume } from '../src/ui/settingsPanel';

afterEach(() => {
  setLocale('zh-TW');
});

describe('音量', () => {
  test('調高順便取消靜音，調低不會；音樂開關不動', () => {
    const muted = { volume: 40, muted: true, music: false };
    expect(withVolume(muted, 50)).toEqual({ volume: 50, muted: false, music: false });
    expect(withVolume(muted, 30)).toEqual({ volume: 30, muted: true, music: false });
    expect(muted.volume).toBe(40);
  });

  test('讀數是百分比', () => {
    expect(formatVolume(DEFAULT_AUDIO)).toBe('70%');
  });
});

test('畫質下面的小字：自動說現在是哪一級，和現在用的不同說什麼時候生效，相同就不說', () => {
  setLocale('zh-TW');
  expect(qualityNote(undefined, 'high', false)).toBe('現在是：高');
  expect(qualityNote('ultra', 'high', false)).toBe('下一關才生效');
  expect(qualityNote('ultra', 'high', true)).toBe('按「完成」後生效');
  expect(qualityNote('high', 'high', false)).toBe('');
  setLocale('en');
  expect(qualityNote(undefined, 'medium', false)).toBe('Now: Medium');
});

test('設定頁的文字兩種語言都有、都不是空的', () => {
  const keys = (texts: object): string[] => Object.keys(texts).filter((key) => key.startsWith('settings.'));
  expect(keys(en)).toEqual(keys(zhTW));
  expect(keys(zhTW).length).toBeGreaterThan(20);
  for (const texts of [en, zhTW]) {
    expect(Object.entries(texts).filter(([key, text]) => key.startsWith('settings.') && text.trim() === '')).toEqual([]);
  }
});
