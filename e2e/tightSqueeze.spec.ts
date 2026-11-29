// 第 4 世界（窄位脫困）開出去的關的 e2e：w4_l06（夾在兩台大車中間）。
// HUD 沒有角度那一格，改成「目標：開出去」與指向出口的箭頭；用鍵盤把車從小車位開過出口線（e2e/driving.ts 的 W4_L06_EXIT），
// 結算是「成功脫困！」：沒有角度，有「N 把／目標 4 把」那一行與三項挑戰（N 秒內、零碰撞、4 把內完成）；紀錄寫進存檔。
// 兩側只有 1 ft 多，幀率很低時可能擦到一下：碰撞次數不寫死，星數與「零碰撞」跟著實際的次數對。
import { driveRoute, W4_L06_EXIT } from './driving';
import { challengeIdsInState, expect, OUTPUT_DIR, test } from './fixtures';

/** 存檔在 localStorage 的鍵（src/core/save.ts 的 SAVE_STORAGE_KEY）。 */
const SAVE_KEY = 'parkinggame.save.v1';
/** w4_l06 的 max_moves 與 max_collisions（src/levels/w4_l06.json）。 */
const TARGET_MOVES = 4;
const MAX_COLLISIONS = 6;
const URL = '/?level=w4_l06&lang=zh-TW&touch=off&quality=low';
/**
 * 開車時的畫面：軟體算圖在 1280×720 畫第 4 世界只有 2–3 FPS，車位兩側又只有 1 ft 多，照真實時間開一定擦撞。
 * 所以（1）視窗先縮小（約 9 FPS），過關後再放大回來截圖；（2）把 requestAnimationFrame 交給遊戲的時間換成固定的節拍：
 * 每畫一幀遊戲裡剛好過 1/30 秒（2 步物理），機器多慢都走同一條路（tests/e2eRoutes.test.ts 在物理模型上驗證同一條路線）。
 */
const DRIVE_VIEWPORT = { width: 480, height: 270 };
const FULL_VIEWPORT = { width: 1280, height: 720 };
const FRAME_MS = 1000 / 30;

test('w4_l06 開出去：HUD 是「開出去」沒有角度；過了出口線就過關，結算有把數、沒有角度，存檔記下拿到的挑戰', async ({
  page,
}) => {
  test.slow();
  // 同一個畫面幀裡的每個回呼（遊戲的、測試讀狀態的）拿到同一個時間。
  await page.addInitScript((frameMs) => {
    const real = window.requestAnimationFrame.bind(window);
    let lastRealMs: number | undefined;
    let virtualMs = 0;
    window.requestAnimationFrame = (callback) =>
      real((realMs) => {
        if (realMs !== lastRealMs) {
          lastRealMs = realMs;
          virtualMs += frameMs;
        }
        callback(virtualMs);
      });
  }, FRAME_MS);
  await page.goto(URL);
  await page.evaluate(() => {
    window.localStorage.clear();
  });
  await page.goto(URL);
  await expect(page.locator('#game-canvas')).toBeVisible();

  // HUD：第四格是「目標：開出去」＋指向出口的箭頭，沒有角度。
  await expect(page.locator('#hud-angle')).toHaveCount(0);
  await expect(page.locator('#hud-goal .hud-goal-text')).toHaveText('開出去');
  await expect(page.locator('#hud-goal .hud-target-arrow')).toBeVisible();
  await expect(page.locator('#hud-collisions')).toHaveText(`0 / ${MAX_COLLISIONS}`);
  await expect(page.locator('#hud-status')).toBeHidden();
  await page.screenshot({ path: `${OUTPUT_DIR}/x1-w4_l06-opening-zh.png` });

  await page.setViewportSize(DRIVE_VIEWPORT);
  const cleared = await driveRoute(page, W4_L06_EXIT);
  await page.setViewportSize(FULL_VIEWPORT);
  expect(cleared.status).toBe('parked');
  expect(cleared.collisions).toBeLessThanOrEqual(1);
  expect(cleared.moves).toBe(TARGET_MOVES);

  // 結算：標題、星數（過關 1、時間內 2、再加零碰撞 3）、沒有角度那一列。
  const result = page.locator('#hud-status');
  await expect(result).toHaveAttribute('data-status', 'parked');
  await expect(result.locator('.hud-status-title')).toHaveText('成功脫困！');
  await expect(page.locator('#result-stars')).toHaveAttribute('data-stars', cleared.collisions === 0 ? '3' : '2');
  await expect(page.locator('#result-time')).toHaveText(/^\d+:\d{2}\.\d$/);
  await expect(page.locator('#result-collisions')).toHaveText(`${cleared.collisions} / ${MAX_COLLISIONS}`);
  await expect(page.locator('#result-angle')).toBeHidden();

  // 把數那一行與挑戰：開出去的關只有三項，沒有車頭／倒車入庫、置中、安全出車。
  const moves = page.locator('#result-moves');
  await expect(moves).toBeVisible();
  await expect(moves).toHaveText(`${TARGET_MOVES} 把／目標 ${TARGET_MOVES} 把`);
  const row = page.locator('#result-challenges');
  const shown = await row
    .locator('[data-challenge]')
    .evaluateAll((items) => items.map((item) => item.getAttribute('data-challenge') ?? ''));
  expect(shown).toEqual(['time', 'no_collisions', 'few_moves']);
  await expect(row.locator('[data-challenge="few_moves"]')).toHaveText(`${TARGET_MOVES} 把內完成`);
  await expect(row.locator('[data-challenge="time"]')).toHaveText('42 秒內');
  const earned = cleared.collisions === 0 ? ['time', 'no_collisions', 'few_moves'] : ['time', 'few_moves'];
  expect(await challengeIdsInState(page, 'earned')).toEqual(earned);
  await page.screenshot({ path: `${OUTPUT_DIR}/x1-result-fewmoves-zh.png` });
  await page.screenshot({ path: `${OUTPUT_DIR}/x1-result-fewmoves-zh.jpg`, type: 'jpeg', quality: 90 });

  // 存檔：這一關的星數與拿到的挑戰（存檔版本沒有變）。
  const save = await page.evaluate((key) => {
    const text = window.localStorage.getItem(key);
    return text === null ? null : (JSON.parse(text) as unknown);
  }, SAVE_KEY);
  expect(save).toMatchObject({ version: 1, levels: { w4_l06: { stars: cleared.collisions === 0 ? 3 : 2 } } });
  const saved = (save as { levels: { w4_l06: { challenges: string[] } } }).levels.w4_l06.challenges;
  expect([...saved].sort()).toEqual([...earned].sort());

  // 英文的 HUD：同一格是 Drive out。
  await page.goto(URL.replace('zh-TW', 'en'));
  await expect(page.locator('#hud-goal .hud-goal-text')).toHaveText('Drive out');
});
