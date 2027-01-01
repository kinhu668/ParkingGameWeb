// e2e 共用：每個測試自動收集 pageerror 與 console error，測試結束時必須一個都沒有；
// 另有讀 WebGL 畫布內容的 canvasStats（確認畫面不是空白、不是整片同一個顏色）。
// 每個 spec 都從這裡 import `test`／`expect`，不必各自重複掛監聽。
import { expect, test as base, type Page } from '@playwright/test';

type SaveModule = typeof import('../src/core/save');

/** 存檔在 localStorage 的鍵，與現在的關卡版次。規格檔不能把語系 JSON 帶進來，只拿得到型別：跟遊戲裡的不一樣，typecheck 就不會過。 */
export const SAVE_KEY: SaveModule['SAVE_STORAGE_KEY'] = 'parkinggame.save.v1';
export const LEVELS_REVISION: SaveModule['LEVELS_REVISION'] = 7;

/** 測試自己存的截圖放這裡（已在 .gitignore）。 */
export const OUTPUT_DIR = 'e2e/output';

export const test = base.extend<{ readonly pageProblems: readonly string[] }>({
  // 開場的空拍鏡頭預設關著：每個測試都從能開車的那一刻開始（換關時網址參數會跟著走）。
  // 要看開場的測試自己在網址寫 `intro=on`（intro.spec.ts）。
  page: async ({ page }, use) => {
    // 街景是玩到才下載的檔案，網頁載入完了遊戲還沒開始：等「載入中」拿掉才算開好。
    const started = async <T>(loaded: Promise<T>): Promise<T> => {
      const response = await loaded;
      await page.locator('#loading').waitFor({ state: 'detached' });
      return response;
    };
    const [goto, reload] = [page.goto.bind(page), page.reload.bind(page)];
    page.goto = (url, options) => started(goto(url.includes('intro=') ? url : `${url}${url.includes('?') ? '&' : '?'}intro=off`, options));
    page.reload = (options) => started(reload(options));
    await use(page);
  },
  pageProblems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('pageerror', (error) => {
        problems.push(`pageerror: ${error.message}`);
      });
      page.on('console', (message) => {
        // WebGL 用錯（例如把一張貼圖畫進它自己）只會是警告，畫面不一定看得出來。
        if (message.type() === 'error' || message.text().includes('GL_INVALID')) {
          problems.push(`console.${message.type()}: ${message.text()}`);
        }
      });

      await use(problems);

      expect(problems, '頁面不應該有 pageerror、console error 或 WebGL 錯誤').toEqual([]);
    },
    // auto：測試沒有明講要用這個 fixture 也會套用。
    { auto: true },
  ],
});

export { expect };

/** 結算畫面的挑戰列裡，狀態是 state 的挑戰 id（依顯示順序）。 */
export async function challengeIdsInState(
  page: Page,
  state: 'earned' | 'best' | 'none',
): Promise<string[]> {
  return page
    .locator(`#result-challenges [data-challenge][data-state="${state}"]`)
    .evaluateAll((items) => items.map((item) => item.getAttribute('data-challenge') ?? ''));
}

/** 結算畫面上的總分。 */
export async function shownPoints(page: Page): Promise<number> {
  return Number(await page.locator('#result-points').getAttribute('data-points'));
}

/** 畫布縮小成這個大小來統計顏色；夠看出「有沒有畫東西」，又不必搬整張圖。 */
export const PROBE_WIDTH = 160;
export const PROBE_HEIGHT = 90;
/** 佔最多像素的那個顏色不能超過這個比例；全黑、全白、只有天空都會接近 1。 */
export const MAX_DOMINANT_FRACTION = 0.8;
/** 至少要有這麼多種不同的顏色（每個色版量化成 16 階之後）。 */
export const MIN_DISTINCT_COLORS = 12;

export interface CanvasStats {
  /** 量化後不同顏色的數目。 */
  readonly distinctColors: number;
  /** 佔最多像素的顏色所佔的比例（0–1）。 */
  readonly dominantFraction: number;
  /** 縮小後的像素（每個色版量化成 16 階），用來比較兩個鏡頭的畫面是否不同。 */
  readonly signature: string;
}

/**
 * 讀 WebGL 畫布這一幀的內容。在 requestAnimationFrame 裡讀：遊戲的 frame 比這個回呼早登記，
 * 所以這時畫布上是剛畫好的這一幀（還沒被合成器清掉）。只看畫布，HUD 的面板不會混進統計。
 */
export async function canvasStats(page: Page): Promise<CanvasStats> {
  return page.evaluate(
    ({ width, height }) =>
      new Promise<CanvasStats>((resolve, reject) => {
        requestAnimationFrame(() => {
          const source = document.querySelector<HTMLCanvasElement>('#game-canvas');
          const context = document.createElement('canvas').getContext('2d');
          if (source === null || context === null) {
            reject(new Error('讀不到畫布'));
            return;
          }
          context.canvas.width = width;
          context.canvas.height = height;
          context.drawImage(source, 0, 0, width, height);
          const pixels = context.getImageData(0, 0, width, height).data;

          const counts = new Map<string, number>();
          const quantized: string[] = [];
          for (let offset = 0; offset < pixels.length; offset += 4) {
            const color = [0, 1, 2]
              .map((channel) => ((pixels[offset + channel] ?? 0) >> 4).toString(16))
              .join('');
            quantized.push(color);
            counts.set(color, (counts.get(color) ?? 0) + 1);
          }
          resolve({
            distinctColors: counts.size,
            dominantFraction: Math.max(...counts.values()) / (width * height),
            signature: quantized.join(''),
          });
        });
      }),
    { width: PROBE_WIDTH, height: PROBE_HEIGHT },
  );
}

/**
 * 統計一張截圖（PNG 的 base64）的顏色，量化方式與 canvasStats 相同。
 * 定格模式（?cam）只畫一次，之後畫布的內容已經交給合成器，讀不回來；所以改看截圖本身。
 */
export async function imageStats(page: Page, pngBase64: string): Promise<CanvasStats> {
  return page.evaluate(
    async ({ base64, width, height }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${base64}`;
      await image.decode();
      const context = document.createElement('canvas').getContext('2d');
      if (context === null) {
        throw new Error('建立不了 2D 畫布');
      }
      context.canvas.width = width;
      context.canvas.height = height;
      context.drawImage(image, 0, 0, width, height);
      const pixels = context.getImageData(0, 0, width, height).data;

      const counts = new Map<string, number>();
      const quantized: string[] = [];
      for (let offset = 0; offset < pixels.length; offset += 4) {
        const color = [0, 1, 2]
          .map((channel) => ((pixels[offset + channel] ?? 0) >> 4).toString(16))
          .join('');
        quantized.push(color);
        counts.set(color, (counts.get(color) ?? 0) + 1);
      }
      return {
        distinctColors: counts.size,
        dominantFraction: Math.max(...counts.values()) / (width * height),
        signature: quantized.join(''),
      };
    },
    { base64: pngBase64, width: PROBE_WIDTH, height: PROBE_HEIGHT },
  );
}
