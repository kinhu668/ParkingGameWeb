// 第 3 世界（室內車庫）的 e2e：w3_l01 進場。用鍵盤照 e2e/driving.ts 的 W3_L01_HEAD_IN 車頭入庫，
// 遊戲的時間由測試一幀一幀推進（每幀剛好 4 步物理，見 STEPPED_FRAME_MS；tests/e2eRoutes.test.ts 在物理模型上驗證同一條路線、同一個節拍）。
// 室內不吃 ?weather=：網址帶 rain 照樣是車庫。過關後 3 顆星、零碰撞，紀錄寫進存檔（存檔版本沒有變）。
import {
  driveRoute,
  installSteppedFrames,
  nextSnapshot,
  stepFrame,
  STEPPED_FRAME_MS,
  W3_L01_HEAD_IN,
} from './driving';
import { canvasStats, expect, MAX_DOMINANT_FRACTION, MIN_DISTINCT_COLORS, OUTPUT_DIR, test } from './fixtures';

/** 存檔在 localStorage 的鍵（src/core/save.ts 的 SAVE_STORAGE_KEY）。 */
const SAVE_KEY = 'parkinggame.save.v1';
const URL = '/?level=w3_l01&lang=zh-TW&touch=off&quality=low&weather=rain';
const DRIVE_VIEWPORT = { width: 480, height: 270 };
const FULL_VIEWPORT = { width: 1280, height: 720 };

test('w3_l01 進場：室內車庫畫得出來，照路線車頭入庫，3 顆星、零碰撞，存檔記下來', async ({ page }) => {
  test.slow();
  await installSteppedFrames(page, STEPPED_FRAME_MS);
  await page.goto(URL);
  await page.evaluate(() => {
    window.localStorage.clear();
  });
  await page.goto(URL);
  await expect(page.locator('#game-canvas')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-level', 'w3_l01');
  await nextSnapshot(page);
  const stats = await canvasStats(page);
  expect(stats.distinctColors).toBeGreaterThanOrEqual(MIN_DISTINCT_COLORS);
  expect(stats.dominantFraction).toBeLessThan(MAX_DOMINANT_FRACTION);
  await page.screenshot({ path: `${OUTPUT_DIR}/c2-w3_l01-opening-zh.png` });

  await page.setViewportSize(DRIVE_VIEWPORT);
  await page.evaluate(() => {
    if (window.__frames !== undefined) {
      window.__frames.frozen = true;
    }
  });
  const parked = await driveRoute(page, W3_L01_HEAD_IN, (target) => stepFrame(target, STEPPED_FRAME_MS));
  await page.evaluate(() => {
    if (window.__frames !== undefined) {
      window.__frames.frozen = false;
    }
  });
  await page.setViewportSize(FULL_VIEWPORT);
  await nextSnapshot(page);
  expect(parked.status).toBe('parked');
  expect(parked.collisions).toBe(0);

  await expect(page.locator('#hud-status')).toHaveAttribute('data-status', 'parked');
  await expect(page.locator('#result-stars')).toHaveAttribute('data-stars', '3');
  await page.screenshot({ path: `${OUTPUT_DIR}/c2-w3_l01-result-zh.png` });

  const save = await page.evaluate((key) => {
    const text = window.localStorage.getItem(key);
    return text === null ? null : (JSON.parse(text) as unknown);
  }, SAVE_KEY);
  expect(save).toMatchObject({ version: 1, levels: { w3_l01: { stars: 3 } } });
});
