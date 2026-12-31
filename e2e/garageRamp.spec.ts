// 錯層的車庫（w3_l06）：照路線把車尾倒進坡道、上坡開進車位；坡度只在坡道上出現，倒車輔助在坡道上照常。
// 遊戲的時間由測試一幀一幀推進（tests/e2eRoutes.test.ts 在物理模型上驗證同一條路線）。
import { driveRoute, installSteppedFrames, nextSnapshot, stepFrame, STEPPED_FRAME_MS, W3_L06_RAMP_MOUTH } from './driving';
import { expect, OUTPUT_DIR, test } from './fixtures';

const DRIVE_VIEWPORT = { width: 480, height: 270 };

test('w3_l06：借坡道調頭停妥，零碰撞；它是第 3 世界的最後一關，「下一關」直接接到下一個開著的世界', async ({ page }) => {
  test.slow();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await installSteppedFrames(page, STEPPED_FRAME_MS);
  await page.setViewportSize(DRIVE_VIEWPORT);
  await page.goto('/?level=w3_l06&lang=zh-TW&touch=off&quality=low');
  await nextSnapshot(page);
  await page.evaluate(() => {
    if (window.__frames !== undefined) {
      window.__frames.frozen = true;
    }
  });
  const grade = page.locator('#hud-grade');
  await expect(grade).toHaveText('0%');
  let climbed = false;
  const parked = await driveRoute(page, W3_L06_RAMP_MOUTH, async (target) => {
    const snapshot = await stepFrame(target, STEPPED_FRAME_MS);
    if (!climbed && (await grade.textContent()) === '↑ 18%') {
      climbed = true;
      await expect(grade).toHaveAttribute('data-rolls', 'true');
      await expect(page.locator('#reverse-assist')).toHaveAttribute('data-visible', 'true');
      await page.screenshot({ path: `${OUTPUT_DIR}/w3-l06-ramp-zh.png` });
    }
    return snapshot;
  });
  expect(climbed).toBe(true);
  expect(parked).toMatchObject({ status: 'parked', collisions: 0 });
  await expect(grade).toHaveText('0%');

  // 只有這一關的星：第 4 世界（6 顆）還鎖著，接到一開始就開著的第 5 世界，不必回關卡選擇再點。
  await page.locator('#result-next').click();
  await expect(page.locator('html')).toHaveAttribute('data-level', 'w5_l01');
  expect(errors).toEqual([]);
});
