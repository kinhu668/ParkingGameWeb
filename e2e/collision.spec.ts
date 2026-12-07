// 碰撞的 e2e：在 w1_l03 用真實鍵盤事件從起始車位直線倒車，去撞走道對面停著的車，確認車被擋住、HUD 碰撞數 +1；
// 一直頂著不放只算那一次；開走、隔 1 秒再回來撞才再算，超過上限 → 失敗面板；按重來鍵（T）全部歸零。
// 第二個測試由測試推進畫面幀：計入的那一幀畫面中央出現「撞到 +1」（英文 HIT +1），頂著 10 秒不再出現。
// 車的狀態只透過 window.__parkingGame.snapshot() 讀取（唯讀）。
import type { Page } from '@playwright/test';
import type { SessionSnapshot } from '../src/level/session';
import { installSteppedFrames, stepFrame, STEPPED_FRAME_MS } from './driving';
import { expect, OUTPUT_DIR, test } from './fixtures';

// w1_l03（src/levels/w1_l03.json）：起點 (−18, 21) ft、車頭朝南（heading 180）停在南排的車位裡，兩側的車各隔 3 ft。
// 正後方隔著 24 ft 的走道是北排的一台車（車位中心 z = −21；車長看車款，13–15 ft，車頭最南到 z = −13.5）。
// 直線倒 27 ft 左右車尾就頂到它：車身中心最北大約到 z = −6；這裡用 −8 當每一幀都不可越過的線。
const START_Z_FT = 21;
const NORTHMOST_CENTER_Z_FT = -8;
const MAX_COLLISIONS = 4;
/** 整段的真實時間上限；軟體算圖幀率低也綽綽有餘。 */
const DEADLINE_MS = 60_000;
const POSITION_TOLERANCE_FT = 0.01;

/** 等遊戲畫完下一幀，再讀唯讀狀態。 */
async function nextSnapshot(page: Page): Promise<SessionSnapshot> {
  return page.evaluate(
    () =>
      new Promise<SessionSnapshot>((resolve, reject) => {
        requestAnimationFrame(() => {
          const game = window.__parkingGame;
          if (game === undefined) {
            reject(new Error('window.__parkingGame 不存在'));
          } else {
            resolve(game.snapshot());
          }
        });
      }),
  );
}

/** 每幀讀狀態直到條件成立；途中每一幀車都不能穿過對面那台車。 */
async function watchUntil(
  page: Page,
  done: (snapshot: SessionSnapshot) => boolean,
): Promise<SessionSnapshot> {
  const deadlineMs = performance.now() + DEADLINE_MS;
  let snapshot = await nextSnapshot(page);
  while (!done(snapshot)) {
    if (performance.now() > deadlineMs) {
      throw new Error(`時間內條件沒有成立，最後狀態：${JSON.stringify(snapshot)}`);
    }
    expect(snapshot.zFt).toBeGreaterThanOrEqual(NORTHMOST_CENTER_Z_FT - POSITION_TOLERANCE_FT);
    snapshot = await nextSnapshot(page);
  }
  return snapshot;
}

test('w1_l03：倒車撞到對面的車會被擋住並計數，超過上限失敗，按 T 重來歸零', async ({ page }) => {
  await page.goto('/?level=w1_l03&lang=zh-TW&view=top');

  const status = page.locator('#hud-status');
  const collisions = page.locator('#hud-collisions');
  const gear = page.locator('#hud-gear');

  // 進場：倒數是整個時間上限、還沒有碰撞、前進檔、沒有狀態面板。
  await expect(page.locator('#hud-time')).toHaveText('1:40.0');
  await expect(collisions).toHaveText(`0 / ${MAX_COLLISIONS}`);
  await expect(gear).toHaveAttribute('data-gear', 'forward');
  await expect(status).toBeHidden();
  const atStart = await nextSnapshot(page);
  expect(atStart.status).toBe('ready');
  expect(atStart.elapsedS).toBe(0);
  await page.screenshot({ path: `${OUTPUT_DIR}/collision-start.png` });

  // 切到 R 檔再按住油門倒車：倒出車位、穿過走道，車尾撞到對面那台車。
  await page.keyboard.press('KeyR');
  await expect(gear).toHaveAttribute('data-gear', 'reverse');
  await page.keyboard.down('KeyW');
  const firstHit = await watchUntil(page, (snapshot) => snapshot.collisions >= 1);
  expect(firstHit.status).toBe('driving');
  expect(firstHit.elapsedS).toBeGreaterThan(0);
  // 真的往北倒了（倒過整條走道），而且停在那台車之前。
  expect(firstHit.zFt).toBeLessThan(START_Z_FT - 20);
  expect(firstHit.zFt).toBeGreaterThanOrEqual(NORTHMOST_CENTER_Z_FT - POSITION_TOLERANCE_FT);
  await expect(collisions).toHaveText(new RegExp(`^[1-${MAX_COLLISIONS}] / ${MAX_COLLISIONS}$`));
  await expect(gear).toHaveAttribute('data-gear', 'reverse');
  await page.screenshot({ path: `${OUTPUT_DIR}/collision-first-hit.png` });

  // 繼續頂著 3 秒（遊戲時間）：同一台車只算那一次。
  const held = await watchUntil(page, (snapshot) => snapshot.elapsedS > firstHit.elapsedS + 3);
  expect(held.collisions).toBe(1);
  expect(held.status).toBe('driving');
  await page.keyboard.up('KeyW');

  // 往前開走 5 ft 以上、隔 1 秒多再倒回去撞：每一趟再算一次，超過上限就失敗。
  for (let count = 2; count <= MAX_COLLISIONS + 1; count += 1) {
    await page.keyboard.press('KeyR');
    await expect(gear).toHaveAttribute('data-gear', 'forward');
    await page.keyboard.down('KeyW');
    await watchUntil(page, (snapshot) => snapshot.zFt > firstHit.zFt + 5);
    await page.keyboard.up('KeyW');
    const away = await nextSnapshot(page);
    await watchUntil(page, (snapshot) => snapshot.elapsedS > away.elapsedS + 1.3);
    await page.keyboard.press('KeyR');
    await expect(gear).toHaveAttribute('data-gear', 'reverse');
    await page.keyboard.down('KeyW');
    const again = await watchUntil(page, (snapshot) => snapshot.collisions >= count);
    expect(again.collisions).toBe(count);
  }
  const failed = await watchUntil(page, (snapshot) => snapshot.status === 'failed');
  await page.keyboard.up('KeyW');
  expect(failed.collisions).toBe(MAX_COLLISIONS + 1);
  expect(failed.failReason).toBe('collisions');
  expect(failed.parked).toBe(false);
  expect(failed.speedMph).toBe(0);
  expect(failed.zFt).toBeGreaterThanOrEqual(NORTHMOST_CENTER_Z_FT - POSITION_TOLERANCE_FT);
  await expect(status).toBeVisible();
  await expect(status).toHaveAttribute('data-status', 'failed');
  await expect(status.locator('.hud-status-title')).toHaveText('停車失敗');
  await expect(page.locator('#hud-status-detail')).toHaveText('碰撞太多次');
  // 失敗的結算沒有挑戰那一排（挑戰只在過關時算）；時間、碰撞那幾欄照常顯示。
  await expect(page.locator('#result-challenges')).toBeHidden();
  await expect(page.locator('#result-time')).toBeVisible();
  await expect(collisions).toHaveText(`${MAX_COLLISIONS + 1} / ${MAX_COLLISIONS}`);
  await page.screenshot({ path: `${OUTPUT_DIR}/collision-failed.png` });

  // 失敗後踩油門不會動。
  await page.keyboard.down('KeyW');
  await nextSnapshot(page);
  await nextSnapshot(page);
  const stillFailed = await nextSnapshot(page);
  await page.keyboard.up('KeyW');
  expect(stillFailed.zFt).toBe(failed.zFt);
  expect(stillFailed.status).toBe('failed');

  // 按 T（重來的備用鍵；R 是切換 D／R 檔）：面板消失，車回起點，計時與碰撞歸零，檔位回到 D。
  await page.keyboard.press('KeyT');
  await expect(status).toBeHidden();
  await expect(collisions).toHaveText(`0 / ${MAX_COLLISIONS}`);
  await expect(page.locator('#hud-time')).toHaveText('1:40.0');
  await expect(gear).toHaveAttribute('data-gear', 'forward');
  const afterRestart = await nextSnapshot(page);
  expect(afterRestart.status).toBe('ready');
  expect(afterRestart.collisions).toBe(0);
  expect(afterRestart.elapsedS).toBe(0);
  expect(Math.abs(afterRestart.zFt - START_Z_FT)).toBeLessThan(POSITION_TOLERANCE_FT);
});

/** 「撞到 +N」現在的樣子（讀 DOM；不透明度與放大倍率是 hud.ts 每幀寫進 style 的）。 */
interface WarningState {
  readonly hidden: boolean;
  readonly text: string;
  readonly opacity: string;
  readonly transform: string;
  readonly pointerEvents: string;
}

async function warningState(page: Page): Promise<WarningState> {
  return page.locator('#hud-hit-warning').evaluate((element) => {
    const warning = element as HTMLElement;
    return {
      hidden: warning.hidden === true,
      text: warning.textContent ?? '',
      opacity: warning.style.opacity,
      transform: warning.style.transform,
      pointerEvents: getComputedStyle(warning).pointerEvents,
    };
  });
}

/** 由測試推進畫面幀（每幀 1/15 秒遊戲時間）：定住畫面，R 檔踩住油門倒車，回傳計入第一次碰撞的那一幀。 */
async function reverseUntilHit(page: Page, url: string): Promise<SessionSnapshot> {
  await installSteppedFrames(page, STEPPED_FRAME_MS);
  await page.goto(url);
  await expect(page.locator('#hud-collisions')).toHaveText(`0 / ${MAX_COLLISIONS}`);
  await page.evaluate(() => {
    if (window.__frames !== undefined) {
      window.__frames.frozen = true;
    }
  });
  expect((await warningState(page)).hidden).toBe(true);
  await page.keyboard.press('KeyR');
  await page.keyboard.down('KeyW');
  for (let frame = 0; frame < 400; frame += 1) {
    const snapshot = await stepFrame(page, STEPPED_FRAME_MS);
    if (snapshot.collisions > 0) {
      return snapshot;
    }
    // 還沒計入碰撞：警告不能出現。
    expect((await warningState(page)).hidden).toBe(true);
  }
  throw new Error('400 幀內沒有撞到');
}

test('計入碰撞的那一幀畫面中央出現「撞到 +1」，約 0.8 秒後消失；頂著同一台車 10 秒不再計、也不再出現', async ({ page }) => {
  test.slow();
  const hit = await reverseUntilHit(page, '/?level=w1_l03&lang=zh-TW&view=top&touch=off&quality=low');
  expect(hit.collisions).toBe(1);
  const shown = await warningState(page);
  expect(shown).toEqual({
    hidden: false,
    text: '撞到 +1',
    opacity: '1',
    // 剛出現：放大 1.5 倍（之後 0.12 秒縮回原大小）。
    transform: 'translate(-50%, -50%) scale(1.5)',
    pointerEvents: 'none',
  });
  await expect(page.locator('#hud-collisions')).toHaveText(`1 / ${MAX_COLLISIONS}`);
  await page.screenshot({ path: `${OUTPUT_DIR}/c21-hit-warning-zh.png` });
  // 警告在畫面正中央那一直行、上半部。
  const box = await page.locator('#hud-hit-warning').boundingBox();
  expect(Math.abs((box?.x ?? 0) + (box?.width ?? 0) / 2 - 640)).toBeLessThan(2);
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThan(400);
  expect(box?.height ?? 0).toBeGreaterThan(60);

  // 油門不放，再頂 150 幀（10 秒遊戲時間）：碰撞數一直是 1；警告只在最前面 0.8 秒（12 幀上下）看得到，之後不再出現。
  let visibleFrames = 1;
  let goneAtFrame = -1;
  for (let frame = 1; frame <= 150; frame += 1) {
    const snapshot = await stepFrame(page, STEPPED_FRAME_MS);
    expect(snapshot.collisions).toBe(1);
    expect(snapshot.status).toBe('driving');
    const warning = await warningState(page);
    if (!warning.hidden) {
      expect(goneAtFrame).toBe(-1);
      expect(warning.text).toBe('撞到 +1');
      visibleFrames += 1;
    } else if (goneAtFrame < 0) {
      goneAtFrame = frame;
    }
  }
  await page.keyboard.up('KeyW');
  // 0.8 秒是 12 幀；計時是一步一步加的浮點數，剛好落在邊界上，多留一幀也算對。
  expect([12, 13]).toContain(visibleFrames);
  expect(goneAtFrame).toBe(visibleFrames);
  await expect(page.locator('#hud-collisions')).toHaveText(`1 / ${MAX_COLLISIONS}`);

  // 警告不擋操作：顯示中照樣可以換檔。再撞一次（開走、等 1 秒多、倒回來）它又出現。
  await page.keyboard.press('KeyR');
  await page.keyboard.down('KeyW');
  for (let frame = 0; frame < 12; frame += 1) {
    await stepFrame(page, STEPPED_FRAME_MS);
  }
  await page.keyboard.up('KeyW');
  for (let frame = 0; frame < 30; frame += 1) {
    await stepFrame(page, STEPPED_FRAME_MS);
  }
  await page.keyboard.press('KeyR');
  await page.keyboard.down('KeyW');
  let second = await stepFrame(page, STEPPED_FRAME_MS);
  for (let frame = 0; frame < 200 && second.collisions < 2; frame += 1) {
    expect((await warningState(page)).hidden).toBe(true);
    second = await stepFrame(page, STEPPED_FRAME_MS);
  }
  expect(second.collisions).toBe(2);
  expect(await warningState(page)).toMatchObject({ hidden: false, text: '撞到 +1' });
  // 顯示中暫停：模擬時間停住，警告先收起來（不會整段暫停都掛在畫面上）；繼續之後把剩下的時間播完。
  await page.keyboard.up('KeyW');
  await page.keyboard.press('Escape');
  await stepFrame(page, STEPPED_FRAME_MS);
  await expect(page.locator('#hud-pause')).toBeVisible();
  expect((await warningState(page)).hidden).toBe(true);
  await page.keyboard.press('Escape');
  await stepFrame(page, STEPPED_FRAME_MS);
  await expect(page.locator('#hud-pause')).toBeHidden();
  expect(await warningState(page)).toMatchObject({ hidden: false, text: '撞到 +1' });
  // 顯示中按 T 重來：警告跟著收掉。
  await page.keyboard.press('KeyT');
  const restarted = await stepFrame(page, STEPPED_FRAME_MS);
  expect(restarted.collisions).toBe(0);
  expect((await warningState(page)).hidden).toBe(true);
});

test('英文是 HIT +1；系統要求減少動態效果時照樣顯示，但不放大、不淡出', async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const hit = await reverseUntilHit(page, '/?level=w1_l03&lang=en&view=top&touch=off&quality=low');
  expect(hit.collisions).toBe(1);
  await page.screenshot({ path: `${OUTPUT_DIR}/c21-hit-warning-en.png` });
  // 0.8 秒 = 12 幀：每一幀都是原大小、完全不透明，然後直接消失。
  for (let frame = 0; frame < 12; frame += 1) {
    expect(await warningState(page)).toEqual({
      hidden: false,
      text: 'HIT +1',
      opacity: '1',
      transform: 'translate(-50%, -50%) scale(1)',
      pointerEvents: 'none',
    });
    await stepFrame(page, STEPPED_FRAME_MS);
  }
  // 第 13 幀可能還在（0.8 秒落在浮點數的邊界上），第 14 幀一定不在了。
  await stepFrame(page, STEPPED_FRAME_MS);
  await page.keyboard.up('KeyW');
  expect((await warningState(page)).hidden).toBe(true);
});
