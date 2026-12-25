// 自動調整解析度：跑得動不降、慢了逐級降、順了慢慢升、降了沒用就恢復。
import { describe, expect, test } from 'vitest';
import {
  ADAPTIVE_RESOLUTION_CONFIG as CONFIG,
  createAdaptiveResolution,
  RESOLUTION_SCALES,
} from '../src/render/adaptiveResolution';
import { adaptsResolution } from '../src/render/quality';

/** 一台「一幀 = 固定成本 + 像素成本 × 倍率²」的裝置跑 seconds 秒；回傳每一幀的倍率與最後一幀多久。 */
function run(device: (scale: number) => number, seconds: number): { scales: number[]; frameS: number } {
  const resolution = createAdaptiveResolution();
  const scales: number[] = [];
  let scale = 1;
  let frameS = 0;
  for (let elapsed = 0; elapsed < seconds; elapsed += frameS) {
    frameS = device(scale);
    scale = resolution.frame(frameS);
    scales.push(scale);
  }
  return { scales, frameS };
}

const last = (values: readonly number[]): number | undefined => values[values.length - 1];
/** 倍率換了幾次。 */
const changes = (scales: readonly number[]): number =>
  scales.filter((scale, index) => index > 0 && scale !== scales[index - 1]).length;

describe('自動調整解析度', () => {
  test('跑得動的裝置一直是全解析度；偶爾卡一下也不降', () => {
    expect(new Set(run(() => 1 / 60, 30).scales)).toEqual(new Set([1]));
    let frame = 0;
    const hiccups = (): number => (frame++ % 30 === 0 ? 0.12 : 1 / 60);
    expect(new Set(run(hiccups, 30).scales)).toEqual(new Set([1]));
  });

  test('畫不動的裝置幾秒內降到跑得順的那一級，然後留在那裡', () => {
    const device = (scale: number): number => 0.004 + 0.028 * scale * scale;
    const { scales, frameS } = run(device, 8);
    expect(last(scales)).toBe(0.7);
    expect(frameS).toBeLessThan(CONFIG.slowFrameS);
    expect(changes(scales)).toBe(2);
  });

  test('升回去又變慢就等更久才再試：不會一直換來換去', () => {
    const device = (scale: number): number => 0.004 + 0.028 * scale * scale;
    // 5 分鐘內試升的次數：10、20、40、80 秒…（每次一升一降）。
    expect(changes(run(device, 300).scales)).toBeLessThanOrEqual(2 + 2 * 5);
  });

  test('只慢了一陣子（例如倒車的小畫面）：順了之後升回全解析度', () => {
    const resolution = createAdaptiveResolution();
    for (let elapsed = 0; elapsed < 3; elapsed += 0.025) {
      resolution.frame(0.025);
    }
    expect(resolution.frame(1 / 60)).toBeLessThan(1);
    let scale = 0;
    for (let elapsed = 0; elapsed < 60; elapsed += 1 / 60) {
      scale = resolution.frame(1 / 60);
    }
    expect(scale).toBe(1);
  });

  test('降到底也沒變快（省電模式鎖 30 fps）：恢復全解析度，不再調', () => {
    const { scales } = run(() => 1 / 30, 60);
    expect(Math.min(...scales)).toBe(RESOLUTION_SCALES[RESOLUTION_SCALES.length - 1]);
    expect(last(scales)).toBe(1);
    expect(changes(scales)).toBe(RESOLUTION_SCALES.length);
  });

  test('降解析度有用、之後才變慢（開始倒車）：留在最低解析度，不會誤判成沒用而恢復', () => {
    const resolution = createAdaptiveResolution();
    let scale = 1;
    const play = (seconds: number, device: () => number): void => {
      for (let elapsed = 0; elapsed < seconds; elapsed += device()) {
        scale = resolution.frame(device());
      }
    };
    play(8, () => (scale > 0.6 ? 0.022 : 0.019));
    expect(scale).toBe(0.55);
    play(8, () => 0.024);
    expect(scale).toBe(0.55);
  });

  test('分頁切走再回來的那一幀不算', () => {
    const resolution = createAdaptiveResolution();
    for (let round = 0; round < 40; round += 1) {
      for (let frame = 0; frame < 30; frame += 1) {
        resolution.frame(1 / 60);
      }
      expect(resolution.frame(5)).toBe(1);
    }
  });
});

describe('哪些裝置會自動調整', () => {
  const PHONE = { rendererName: 'Adreno (TM) 740', coarsePointer: true };

  test('只有自動選畫質的手機與平板', () => {
    expect(adaptsResolution('?level=w1_l01', PHONE)).toBe(true);
    expect(adaptsResolution('', { ...PHONE, coarsePointer: false })).toBe(false);
    expect(adaptsResolution('', { ...PHONE, rendererName: 'SwiftShader' })).toBe(false);
  });

  test('指定了畫質、或 ?fx=off（每次畫面要相同）就不調', () => {
    expect(adaptsResolution('?quality=medium', PHONE)).toBe(false);
    expect(adaptsResolution('?fx=off', PHONE)).toBe(false);
  });
});
