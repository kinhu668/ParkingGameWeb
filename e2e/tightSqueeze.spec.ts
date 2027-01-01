// 第 4 世界（窄位脫困）開出去的關的 e2e：w4_l06（夾在兩台大車中間）。
// HUD 沒有角度那一格，改成「目標：開出去」與指向出口的箭頭；用鍵盤把車從小車位開過出口線（e2e/driving.ts 的 W4_L06_EXIT），
// 結算是「成功脫困！」：沒有角度，有「N 把／目標 4 把」那一行與三項挑戰（N 秒內、零碰撞、4 把內完成）；紀錄寫進存檔。
// w4_l02（窄道出庫）：倒車上街不算開出去，畫面上要說一聲。
// 開車時遊戲的時間走固定的節拍，而且由測試一幀一幀推進（見 e2e/driving.ts 的 STEPPED_FRAME_MS），機器多慢都走同一條路：零碰撞、3 顆星寫死在斷言裡。
import {
  driveSteppedRoute,
  installSteppedFrames,
  STEPPED_FRAME_MS,
  W4_L02_BACK_OUT,
  W4_L06_EXIT,
} from './driving';
import { challengeIdsInState, expect, OUTPUT_DIR, SAVE_KEY, test } from './fixtures';

/** w4_l06 的 max_moves 與 max_collisions（src/levels/w4_l06.json）。 */
const TARGET_MOVES = 4;
const MAX_COLLISIONS = 6;
const URL = '/?level=w4_l06&lang=zh-TW&touch=off&quality=low';

test('w4_l06 開出去：HUD 是「開出去」沒有角度；過了出口線就過關，結算有把數、沒有角度，存檔記下拿到的挑戰', async ({
  page,
}) => {
  test.slow();
  await installSteppedFrames(page, STEPPED_FRAME_MS);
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

  const cleared = await driveSteppedRoute(page, W4_L06_EXIT);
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

  // 分數：各項相加就是總分；沒有置中那一列，把數與零碰撞滿分。
  await expect(page.locator('#result-center')).toBeHidden();
  await expect(page.locator('.result-row[data-item="moves"]')).toHaveAttribute('data-points', '1500');
  await expect(page.locator('.result-row[data-item="hits"]')).toHaveAttribute('data-points', '1500');
  const items = await page.locator('.result-row:visible').evaluateAll((rows) => rows.map((row) => Number(row.getAttribute('data-points'))));
  expect(items).toHaveLength(4);
  await expect(page.locator('#result-points')).toHaveAttribute('data-points', String(items.reduce((total, each) => total + each, 0)));

  // 把數那一行與挑戰：開出去的關只有三項，沒有車頭／倒車入庫、置中、安全出車。
  const moves = page.locator('#result-moves');
  await expect(moves).toBeVisible();
  await expect(moves).toHaveText(`${TARGET_MOVES}（目標 ${TARGET_MOVES}）`);
  const row = page.locator('#result-challenges');
  const shown = await row
    .locator('[data-challenge]')
    .evaluateAll((items) => items.map((item) => item.getAttribute('data-challenge') ?? ''));
  expect(shown).toEqual(['time', 'no_collisions', 'few_moves']);
  await expect(row.locator('[data-challenge="few_moves"]')).toHaveText(`${TARGET_MOVES} 把內完成`);
  await expect(row.locator('[data-challenge="time"]')).toHaveText('39 秒內');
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

test('w4_l02 倒車上街：不算開出去，畫面說要開回來；整台車回到出口線裡面，提示就收起來', async ({ page }) => {
  test.slow();
  await installSteppedFrames(page, STEPPED_FRAME_MS);
  await page.goto(URL.replace('w4_l06', 'w4_l02'));
  const hint = page.locator('#hud-exit-hint');
  await expect(page.locator('#hud-goal')).toBeVisible();
  await expect(hint).toBeHidden();

  const street = await driveSteppedRoute(page, W4_L02_BACK_OUT, (snapshot) => snapshot.xFt < -44);
  expect(street.status).toBe('driving');
  expect(street.collisions).toBe(0);
  await expect(hint).toBeVisible();
  await expect(hint).toHaveText('倒著出去不算：先開回來，車頭朝外再出去');
  await page.screenshot({ path: `${OUTPUT_DIR}/x1-w4_l02-backed-out-zh.png` });

  // 倒車停下、換回 D 檔往裡面開：出口線在 x = −35，車尾過線時車身中心在 x ≈ −27.5。
  await page.keyboard.press('Space');
  const back = await driveSteppedRoute(page, [{ kind: 'straight', axis: 'x', stopAtFt: -20 }], (snapshot) => snapshot.xFt > -26);
  expect(back.status).toBe('driving');
  await expect(hint).toBeHidden();
});
