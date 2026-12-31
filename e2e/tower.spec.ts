// 第 5 世界的 e2e：w5_l06 開進機械停車塔。後牆的字幕燈跟著車說話，畫面同時寫出意思；停妥以後結算馬上出來，不等門和鐵板。
// 遊戲的時間由測試一幀一幀推進（tests/e2eRoutes.test.ts 在物理模型上驗證同一條路線）。
import { driveSteppedRoute, installSteppedFrames, nextSnapshot, STEPPED_FRAME_MS, W5_L06_HEAD_IN } from './driving';
import { expect, OUTPUT_DIR, test } from './fixtures';

declare global {
  interface Window {
    /** 這個測試記下的：畫面上依序說過哪些話。 */
    __towerSaid?: string[];
  }
}

test('w5_l06 開進停車塔：燈先說「前進」、到了說「停車」，零碰撞停妥', async ({ page }) => {
  test.slow();
  await installSteppedFrames(page, STEPPED_FRAME_MS);
  await page.goto('/?level=w5_l06&lang=zh-TW&touch=off&quality=low');
  await nextSnapshot(page);
  const tower = page.locator('#hud-tower');
  // 還在巷子裡：燈看不到車，畫面上也沒有字。
  await expect(tower).toBeHidden();
  await page.evaluate(() => {
    const panel = document.querySelector<HTMLElement>('#hud-tower');
    const said: string[] = [];
    window.__towerSaid = said;
    if (panel !== null) {
      new MutationObserver(() => {
        if (!panel.hidden && panel.innerText !== said.at(-1)) {
          said.push(panel.innerText);
        }
      }).observe(panel, { attributes: true, childList: true, subtree: true, characterData: true });
    }
  });

  const parked = await driveSteppedRoute(page, W5_L06_HEAD_IN);
  expect(parked).toMatchObject({ status: 'parked', collisions: 0 });
  await expect(page.locator('#result-stars')).toHaveAttribute('data-stars', '3');
  const said = await page.evaluate(() => window.__towerSaid ?? []);
  expect(said[0]).toMatch(/前進\s*往前開/);
  expect(said.at(-1)).toMatch(/停車\s*位置對了，停住/);
  await page.screenshot({ path: `${OUTPUT_DIR}/w5-l06-parked-zh.png` });
});
