// 自動調整解析度：跑得動不降、慢了逐級降、順了慢慢升、降了沒用就恢復。
import { describe, expect, test } from 'vitest';
import {
  ADAPTIVE_RESOLUTION_CONFIG as CONFIG,
  createAdaptiveResolution,
  loadResolutionScale,
  storeResolutionScale,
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

  test('省電模式鎖 30 fps：降到底比過一次就留在全解析度，之後很久才再試', () => {
    const { scales } = run(() => 1 / 30, 600);
    expect(Math.min(...scales)).toBe(0.55);
    expect(last(scales)).toBe(1);
    expect(scales.filter((scale) => scale < 1).length / scales.length).toBeLessThan(0.05);
  });

  /** 成本會隨時間改變的裝置；回傳每一幀的 [時間, 倍率]。 */
  function play(
    device: (scale: number, atS: number) => number,
    seconds: number,
    startScale?: number,
  ): [number, number][] {
    const resolution = createAdaptiveResolution(startScale);
    const log: [number, number][] = [];
    let scale = startScale ?? 1;
    for (let atS = 0; atS < seconds; ) {
      const frameS = device(scale, atS);
      atS += frameS;
      scale = resolution.frame(frameS);
      log.push([atS, scale]);
    }
    return log;
  }
  /** 畫面更新率 60 Hz、排隊等垂直同步的裝置。 */
  const vsync = (frameS: number): number => Math.ceil(frameS * 60 - 1e-6) / 60;

  test.each([
    ['沒有垂直同步', (s: number) => s],
    ['垂直同步', vsync],
  ])('任何時候開始倒車（多 14 ms、8 秒），結束後都不會留在慢的全解析度（%s）', (_, present) => {
    for (let startS = 0; startS < 60; startS += 1) {
      const heavy = (atS: number): number => (atS >= startS && atS < startS + 8 ? 0.014 : 0);
      const log = play((scale, atS) => present(0.004 + 0.017 * scale * scale + heavy(atS)), 150);
      const settled = log.filter(([atS]) => atS > startS + 14);
      const atFull = settled.filter(([, scale]) => scale === 1).length / settled.length;
      expect(atFull, `第 ${startS} 秒開始`).toBeLessThan(0.15);
    }
  });

  test('玩到一半才鎖 30 fps：不會一直留在最低解析度', () => {
    const log = play((scale, atS) => Math.max(0.004 + 0.017 * scale * scale, atS > 60 ? 1 / 30 : 1 / 60), 300);
    const capped = log.filter(([atS]) => atS > 80);
    expect(capped.filter(([, scale]) => scale === 1).length / capped.length).toBeGreaterThan(0.9);
  });

  test('最低解析度仍然慢、但比全解析度快很多：留在最低', () => {
    const log = play((scale) => 0.015 + 0.03 * scale * scale, 300);
    const low = log.filter(([atS, scale]) => atS > 10 && scale === 0.55);
    expect(low.length / log.length).toBeGreaterThan(0.9);
  });

  test('慢到每一幀都超過 0.25 秒也會降', () => {
    expect(play((scale) => 0.02 + 0.3 * scale * scale, 30).some(([, scale]) => scale === 0.55)).toBe(true);
  });

  test('下一關從上一關調到的倍率開始；讀不到或不認得就從全解析度開始', () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => void values.set(key, value),
    };
    expect(loadResolutionScale(storage)).toBe(1);
    expect(loadResolutionScale(undefined)).toBe(1);
    storeResolutionScale(storage, 0.7);
    expect(createAdaptiveResolution(loadResolutionScale(storage)).frame(1 / 60)).toBe(0.7);
    expect(createAdaptiveResolution(NaN).frame(1 / 60)).toBe(1);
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
