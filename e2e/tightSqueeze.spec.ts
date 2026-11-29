// 第 4 世界（窄位脫困）開出去的關的 e2e：w4_l06（夾在兩台大車中間）。
// HUD 沒有角度那一格，改成「目標：開出去」與指向出口的箭頭；用鍵盤把車從小車位開過出口線（e2e/driving.ts 的 W4_L06_EXIT），
// 結算是「成功脫困！」：沒有角度，有「N 把／目標 4 把」那一行與三項挑戰（N 秒內、零碰撞、4 把內完成）；紀錄寫進存檔。
// 開車時遊戲的時間走固定的節拍，而且由測試一幀一幀推進（見 FRAME_MS），機器多慢都走同一條路：零碰撞、3 顆星寫死在斷言裡。
import type { Page } from '@playwright/test';
import type { SessionSnapshot } from '../src/level/session';
import { driveRoute, nextSnapshot, W4_L06_EXIT } from './driving';
import { challengeIdsInState, expect, OUTPUT_DIR, test } from './fixtures';

declare global {
  interface Window {
    /** 測試推進畫面幀用的（下面的 addInitScript 裝上；型別與 e2e/feedback.spec.ts 的同名宣告相同）。 */
    __frames?: { frozen: boolean; step: (frames: number, frameMs: number) => void };
  }
}

/** 存檔在 localStorage 的鍵（src/core/save.ts 的 SAVE_STORAGE_KEY）。 */
const SAVE_KEY = 'parkinggame.save.v1';
/** w4_l06 的 max_moves 與 max_collisions（src/levels/w4_l06.json）。 */
const TARGET_MOVES = 4;
const MAX_COLLISIONS = 6;
const URL = '/?level=w4_l06&lang=zh-TW&touch=off&quality=low';
/**
 * 開車時的畫面：軟體算圖在 1280×720 畫第 4 世界只有 2–3 FPS，車位兩側又只有 1 ft 多，照真實時間開一定擦撞。所以：
 * （1）視窗先縮小（約 9 FPS），過關後再放大回來截圖；
 * （2）遊戲的時間不看真實時間：requestAnimationFrame 換成固定的節拍，每一幀遊戲裡剛好過 1/15 秒（4 步物理）；
 * （3）開車那一段把畫面定住，由測試推進：送完按鍵 → 跑一幀 → 讀狀態。按鍵不會晚一兩幀才生效，機器多慢、多忙都走同一條路
 * （tests/e2eRoutes.test.ts 在物理模型上驗證同一條路線、同一個節拍：零碰撞、4 把、約 300 幀）。
 */
const DRIVE_VIEWPORT = { width: 480, height: 270 };
const FULL_VIEWPORT = { width: 1280, height: 720 };
const FRAME_MS = 1000 / 15;

/** 定住的畫面往前走一幀再讀狀態：測試剛送出的按鍵一定趕在這一幀之前。 */
async function stepFrame(page: Page): Promise<SessionSnapshot> {
  return page.evaluate((frameMs) => {
    const game = window.__parkingGame;
    if (window.__frames === undefined || game === undefined) {
      throw new Error('window.__frames 或 window.__parkingGame 不存在');
    }
    window.__frames.step(1, frameMs);
    return game.snapshot();
  }, FRAME_MS);
}

test('w4_l06 開出去：HUD 是「開出去」沒有角度；過了出口線就過關，結算有把數、沒有角度，存檔記下拿到的挑戰', async ({
  page,
}) => {
  test.slow();
  // 遊戲的每一幀都從這裡發動：沒定住時瀏覽器每畫一幀就跑一幀（遊戲時間固定走 FRAME_MS），定住之後只有測試叫 step 才跑。
  await page.addInitScript((frameMs) => {
    const real = window.requestAnimationFrame.bind(window);
    let waiting: FrameRequestCallback[] = [];
    let nowMs = 0;
    const frames = {
      frozen: false,
      step(count: number, stepMs: number): void {
        for (let frame = 0; frame < count; frame += 1) {
          nowMs += stepMs;
          const callbacks = waiting;
          waiting = [];
          for (const callback of callbacks) {
            callback(nowMs);
          }
        }
      },
    };
    window.__frames = frames;
    window.requestAnimationFrame = (callback) => {
      waiting.push(callback);
      return 0;
    };
    const tick = (): void => {
      if (!frames.frozen) {
        frames.step(1, frameMs);
      }
      real(tick);
    };
    real(tick);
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
  await page.evaluate(() => {
    if (window.__frames !== undefined) {
      window.__frames.frozen = true;
    }
  });
  const cleared = await driveRoute(page, W4_L06_EXIT, stepFrame);
  await page.evaluate(() => {
    if (window.__frames !== undefined) {
      window.__frames.frozen = false;
    }
  });
  // 放大回來之後等遊戲照新的大小畫完一幀，再看結算、截圖。
  await page.setViewportSize(FULL_VIEWPORT);
  await nextSnapshot(page);
  expect(cleared.status).toBe('parked');
  expect(cleared.collisions).toBe(0);
  expect(cleared.moves).toBe(TARGET_MOVES);

  // 結算：標題、星數（過關 1、時間內 2、再加零碰撞 3）、沒有角度那一列。
  const result = page.locator('#hud-status');
  await expect(result).toHaveAttribute('data-status', 'parked');
  await expect(result.locator('.hud-status-title')).toHaveText('成功脫困！');
  await expect(page.locator('#result-stars')).toHaveAttribute('data-stars', '3');
  await expect(page.locator('#result-time')).toHaveText(/^\d+:\d{2}\.\d$/);
  await expect(page.locator('#result-collisions')).toHaveText(`0 / ${MAX_COLLISIONS}`);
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
  expect(await challengeIdsInState(page, 'earned')).toEqual(shown);
  await page.screenshot({ path: `${OUTPUT_DIR}/x1-result-fewmoves-zh.png` });
  await page.screenshot({ path: `${OUTPUT_DIR}/x1-result-fewmoves-zh.jpg`, type: 'jpeg', quality: 90 });

  // 存檔：這一關的星數與拿到的挑戰（存檔版本沒有變）。
  const save = await page.evaluate((key) => {
    const text = window.localStorage.getItem(key);
    return text === null ? null : (JSON.parse(text) as unknown);
  }, SAVE_KEY);
  expect(save).toMatchObject({ version: 1, levels: { w4_l06: { stars: 3 } } });
  const saved = (save as { levels: { w4_l06: { challenges: string[] } } }).levels.w4_l06.challenges;
  expect([...saved].sort()).toEqual([...shown].sort());

  // 英文的 HUD：同一格是 Drive out。
  await page.goto(URL.replace('zh-TW', 'en'));
  await expect(page.locator('#hud-goal .hud-goal-text')).toHaveText('Drive out');
});
