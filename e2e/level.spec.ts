// `?level=<id>` 的 e2e：指定關卡進得去、車頭方向對；沒給時 ?cam、?bench 是原型關、一般遊戲是關卡選擇；
// 不認得的 id 有明確的提示。
// 車的狀態只透過 window.__parkingGame 讀取（唯讀）；操作一律送鍵盤事件。
import type { Page } from '@playwright/test';
import { LEVEL_ORDER } from '../src/level/levelOrder';
import type { SessionSnapshot } from '../src/level/session';
import {
  canvasStats,
  expect,
  MAX_DOMINANT_FRACTION,
  MIN_DISTINCT_COLORS,
  OUTPUT_DIR,
  test,
} from './fixtures';

/** ?cam 畫完定格的那一幀後在 <body> 設的旗標。 */
const SHOT_READY = 'body[data-shot-ready="true"]';
/** 位置與角度比對的容許誤差（ft、度）。 */
const TOLERANCE = 0.01;
/** w1_l05 的起點（ft、度）：在往西的車道上，heading 270 = 朝 −X；前面那台併排停的送貨車還有 20 ft。 */
const W1_L05_START = { xFt: 58, zFt: -6.5, headingDeg: 270 };
/** 按住 W 之後車至少要往前（−X）走這麼遠才算數。 */
const MIN_ADVANCE_FT = 3;
/** 等車開出去的真實時間上限；軟體算圖幀率低也綽綽有餘。 */
const DRIVE_DEADLINE_MS = 30_000;

interface GameState {
  readonly levelId: string;
  readonly snapshot: SessionSnapshot;
}

/** 等遊戲畫完下一幀，再讀唯讀狀態。 */
async function nextState(page: Page): Promise<GameState> {
  return page.evaluate(
    () =>
      new Promise<GameState>((resolve, reject) => {
        requestAnimationFrame(() => {
          const game = window.__parkingGame;
          if (game === undefined) {
            reject(new Error('window.__parkingGame 不存在'));
          } else {
            resolve({ levelId: game.levelId, snapshot: game.snapshot() });
          }
        });
      }),
  );
}

test('?level=w1_l05：車在起點、車頭朝 −X（heading 270），按 W 沿車頭方向前進', async ({ page }) => {
  await page.goto('/?level=w1_l05&view=top&lang=zh-TW');

  await expect(page.locator('html')).toHaveAttribute('data-level', 'w1_l05');
  await expect(page.locator('#level-notice')).toHaveCount(0);
  await expect(page.locator('#hud-speed')).toHaveText('0.0');

  const atStart = await nextState(page);
  expect(atStart.levelId).toBe('w1_l05');
  expect(atStart.snapshot.parked).toBe(false);
  expect(Math.abs(atStart.snapshot.xFt - W1_L05_START.xFt)).toBeLessThan(TOLERANCE);
  expect(Math.abs(atStart.snapshot.zFt - W1_L05_START.zFt)).toBeLessThan(TOLERANCE);
  expect(Math.abs(atStart.snapshot.headingDeg - W1_L05_START.headingDeg)).toBeLessThan(TOLERANCE);

  const stats = await canvasStats(page);
  expect(stats.distinctColors).toBeGreaterThanOrEqual(MIN_DISTINCT_COLORS);
  expect(stats.dominantFraction).toBeLessThan(MAX_DOMINANT_FRACTION);
  await page.screenshot({ path: `${OUTPUT_DIR}/level-w1_l05-top.png` });

  // 只踩油門、不轉向：車沿車頭方向走。heading 270 → x 變小，z 不動。
  await page.keyboard.down('KeyW');
  const deadlineMs = performance.now() + DRIVE_DEADLINE_MS;
  let state = await nextState(page);
  while (state.snapshot.xFt > W1_L05_START.xFt - MIN_ADVANCE_FT) {
    if (performance.now() > deadlineMs) {
      throw new Error(`車沒有往 −X 前進，最後狀態：${JSON.stringify(state.snapshot)}`);
    }
    state = await nextState(page);
  }
  await page.keyboard.up('KeyW');

  expect(state.snapshot.speedMph).toBeGreaterThan(0);
  expect(Math.abs(state.snapshot.zFt - W1_L05_START.zFt)).toBeLessThan(TOLERANCE);
  expect(Math.abs(state.snapshot.headingDeg - W1_L05_START.headingDeg)).toBeLessThan(TOLERANCE);
});

test('沒給 level：一般遊戲是關卡選擇；?cam、?bench 是原型關（heading 0）', async ({ page }) => {
  const html = page.locator('html');

  // 一般遊戲沒給 level：關卡選擇畫面，沒有決議出關卡，也沒有遊戲狀態與 HUD。
  await page.goto('/?world=&lang=zh-TW');
  await expect(page.locator('#level-select')).toBeVisible();
  await expect(html).not.toHaveAttribute('data-level');
  expect(await page.evaluate(() => window.__parkingGame === undefined)).toBe(true);
  await expect(page.locator('#hud')).toBeEmpty();
  // 背景是一張圖，不建場景（畫布還是預設的大小）；「載入中」拿掉了。
  expect(await page.evaluate(() => document.querySelector<HTMLCanvasElement>('#game-canvas')?.width)).toBe(300);
  await expect(page.locator('#loading')).toHaveCount(0);

  // 原型關要明講 level=prototype。
  await page.goto('/?level=prototype&lang=zh-TW');
  await expect(html).toHaveAttribute('data-level', 'prototype');
  const { levelId, snapshot } = await nextState(page);
  expect(levelId).toBe('prototype');
  // 車在起點、朝北、靜止；還沒有駕駛輸入，所以計時未開始、碰撞 0 次、沒有成績也沒有失敗。
  expect(snapshot).toEqual({
    xFt: 0,
    zFt: 0,
    headingDeg: 0,
    speedMph: 0,
    parked: false,
    status: 'ready',
    elapsedS: 0,
    collisions: 0,
    moves: 0,
    angleErrorDeg: 0,
    stars: null,
    failReason: null,
  });

  // ?cam：沒給 level 與明講 level=prototype 是同一張圖。
  await page.goto('/?cam=top&t=2');
  await expect(page.locator(SHOT_READY)).toBeAttached();
  await expect(html).toHaveAttribute('data-level', 'prototype');
  const implicit = (await page.screenshot()).toString('base64');
  await page.goto('/?cam=top&t=2&level=prototype');
  await expect(page.locator(SHOT_READY)).toBeAttached();
  const explicit = (await page.screenshot()).toString('base64');
  expect(explicit === implicit, '有沒有寫 level=prototype 必須是同一張圖').toBe(true);

  // ?bench：一啟動就決定關卡，不必等它跑完。
  await page.goto('/?bench');
  await expect(page.locator('#bench-result')).toBeVisible();
  await expect(html).toHaveAttribute('data-level', 'prototype');
});

test('?cam 可以指定關卡：w1_l03 沿參考路線跑到 t 的定格', async ({ page }) => {
  await page.goto('/?cam=top&t=2&level=w1_l03');
  await expect(page.locator(SHOT_READY)).toBeAttached();
  await expect(page.locator('html')).toHaveAttribute('data-level', 'w1_l03');
  await page.screenshot({ path: `${OUTPUT_DIR}/level-w1_l03-cam-top.png` });
});

test('不認得的 level：不啟動遊戲，畫面列出可用的關卡 id', async ({ page }) => {
  await page.goto('/?level=w9_l99&lang=zh-TW');

  const notice = page.locator('#level-notice');
  await expect(notice).toBeVisible();
  await expect(notice).toContainText('找不到這個關卡');
  await expect(notice.locator('code')).toHaveText(Object.values(LEVEL_ORDER).flat());
  // 沒有悄悄退回原型關：沒有決議出關卡，也沒有遊戲狀態與 HUD。
  await expect(page.locator('html')).not.toHaveAttribute('data-level');
  expect(await page.evaluate(() => window.__parkingGame === undefined)).toBe(true);
  await expect(page.locator('#hud')).toBeEmpty();
  // 舊書籤指著拿掉的關卡：按得回關卡選擇。
  await notice.locator('#notice-levels').click();
  await expect(page.locator('#level-select')).toBeVisible();

  // ?cam、?bench 帶不認得的 level 也一樣。
  await page.goto('/?cam=top&t=2&level=w9_l99&lang=en');
  await expect(notice).toContainText('Unknown level');
  await expect(page.locator(SHOT_READY)).toHaveCount(0);
});

test('街景沒有下載到：畫面說一聲，按「重新整理」就能玩', async ({ context }) => {
  // 自己開一頁：抓不到檔案時瀏覽器會在 console 留一行錯誤，這裡是故意的。
  const page = await context.newPage();
  await page.route('**/storefront-*.js', (route) => route.abort());
  await page.goto('/?level=w1_l01&lang=zh-TW&intro=off');

  const notice = page.locator('#download-notice');
  await expect(notice).toContainText('遊戲還沒有下載完');
  await expect(page.locator('#loading')).toHaveCount(0);
  expect(await page.evaluate(() => window.__parkingGame === undefined)).toBe(true);

  await page.unrouteAll();
  await notice.locator('#notice-reload').click();
  await page.waitForFunction(() => window.__parkingGame !== undefined);
  await expect(notice).toHaveCount(0);
});

test('街景下載了 20 秒還沒到：畫面說一聲，到了就照樣開始', async ({ context }) => {
  const page = await context.newPage();
  await page.clock.install();
  let arrive = (): void => undefined;
  const asked = new Promise<void>((resolve) => {
    void page.route('**/storefront-*.js', async (route) => {
      resolve();
      await new Promise<void>((answer) => {
        arrive = answer;
      });
      await route.continue();
    });
  });
  // 這一頁的 goto 不等「載入中」不見：這裡就是要看它還在的時候。
  await page.goto('/?level=w1_l01&lang=zh-TW&intro=off', { waitUntil: 'commit' });
  await asked;
  await page.clock.fastForward(19_000);
  const notice = page.locator('#download-notice');
  await expect(notice).toHaveCount(0);
  await expect(page.locator('#loading')).toBeVisible();
  await page.clock.fastForward(2_000);
  await expect(notice).toContainText('遊戲還沒有下載完');
  await expect(page.locator('#loading')).toHaveCount(0);

  arrive();
  await page.waitForFunction(() => window.__parkingGame !== undefined);
  await expect(notice).toHaveCount(0);
});
