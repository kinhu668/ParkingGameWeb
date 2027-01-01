// 暫停面板的靜音鈕上寫什麼，以及音效的翻譯鍵兩種語言都有。
import { expect, test } from 'vitest';
import en from '../src/locale/en.json';
import zhTW from '../src/locale/zh-TW.json';
import { muteLabelKey } from '../src/ui/pausePanel';

test('靜音鈕寫的是按下去會做的事：沒靜音時是「靜音」，靜音中是「取消靜音」', () => {
  expect(muteLabelKey({ volume: 70, muted: false, music: true })).toBe('audio.mute');
  expect(muteLabelKey({ volume: 70, muted: true, music: true })).toBe('audio.unmute');
  expect(zhTW['audio.mute']).toBe('靜音');
  expect(zhTW['audio.unmute']).toBe('取消靜音');
  expect(en['audio.mute']).toBe('Mute');
  expect(en['audio.unmute']).toBe('Unmute');
});

test('音效的翻譯鍵兩種語言都有、都不是空的，而且兩種語言的字不一樣', () => {
  const keys = ['audio.volume', 'audio.mute', 'audio.unmute', 'audio.silentHint'] as const;
  for (const key of keys) {
    expect(zhTW[key], key).toMatch(/\S/);
    expect(en[key], key).toMatch(/\S/);
    expect(zhTW[key], key).not.toBe(en[key]);
  }
  expect(Object.keys(en).filter((key) => key.startsWith('audio.'))).toEqual([...keys]);
  expect(Object.keys(zhTW).filter((key) => key.startsWith('audio.'))).toEqual([...keys]);
});
