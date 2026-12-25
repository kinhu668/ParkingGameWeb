// 有基地資料的關（1-1）的過關畫面：從駕駛座停好，鏡頭切到車外（結算面板靠邊）。切換鏡頭鍵這時不作用；
// 桌面、手機直向與橫向，面板和每一個按鈕都整個在畫面裡。
import { STEPPED_FRAME_MS, W1_L01_HEAD_IN, driveSteppedRoute, installSteppedFrames } from './driving';
import { expect, test } from './fixtures';

const SCREENS = [
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
];

test('1-1 停好：切換鏡頭鍵不作用；三種畫面大小，結算面板與按鈕都在畫面裡', async ({ page }) => {
  await installSteppedFrames(page, STEPPED_FRAME_MS);
  await page.goto('/?level=w1_l01&quality=low&view=cockpit&touch=off&lang=en');
  await driveSteppedRoute(page, W1_L01_HEAD_IN);
  const panel = page.locator('#hud-status');
  await expect(panel).toHaveAttribute('data-status', 'parked');

  const storedView = (): Promise<string | null> => page.evaluate(() => localStorage.getItem('parkinggame.cameraView'));
  const before = await storedView();
  await page.keyboard.press('v');
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  expect(await storedView()).toBe(before);

  for (const size of SCREENS) {
    await page.setViewportSize(size);
    const buttons = await panel.getByRole('button').all();
    expect(buttons.length).toBeGreaterThanOrEqual(2);
    for (const item of [panel.locator('.hud-status-panel'), ...buttons]) {
      await expect(item).toBeInViewport({ ratio: 1 });
    }
  }
});
