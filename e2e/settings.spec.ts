// 設定頁的 e2e：從暫停面板打開、改了立刻生效並存起來、重新整理還在、網址參數優先、按鍵設定回得來、手機放得下。
import type { Page } from '@playwright/test';
import { nextSnapshot } from './driving';
import { expect, OUTPUT_DIR, SAVE_KEY, test } from './fixtures';

async function openSettings(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await expect(page.locator('#hud-pause')).toBeVisible();
  await page.locator('#pause-settings').click();
  await expect(page.locator('#settings-panel')).toBeVisible();
  await expect(page.locator('#hud-pause')).toBeHidden();
}

async function savedSettings(page: Page): Promise<unknown> {
  const text = await page.evaluate((key) => window.localStorage.getItem(key), SAVE_KEY);
  return (JSON.parse(text ?? '{}') as { settings?: unknown }).settings;
}

test('每一項改了就存、重新整理還在；Esc 一層一層收起來', async ({ page }) => {
  test.slow();
  await page.goto('/?level=w1_l01&intro=off');
  const html = page.locator('html');
  await nextSnapshot(page);
  await expect(html).toHaveAttribute('data-quality-source', 'auto');
  const active = (await html.getAttribute('data-quality')) ?? '';
  await openSettings(page);
  await expect(page.locator('#settings-quality-auto')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#settings-quality-note')).not.toHaveText('');

  // 畫質：下一關才生效，這一局不變。
  await page.locator('#settings-quality-low').click();
  await expect(page.locator('#settings-quality-low')).toHaveAttribute('aria-pressed', 'true');
  await expect(html).toHaveAttribute('data-quality', active);
  // 鏡頭：立刻換。
  await page.locator('#settings-camera-top').click();
  await expect(page.locator('#hud-camera')).toHaveAttribute('data-view', 'top');
  await page.locator('#settings-intro').click();
  await page.locator('#settings-assist').click();
  await expect(page.locator('#settings-assist')).toHaveAttribute('aria-checked', 'false');
  // 語言：立刻換，設定頁留著。
  await page.locator('#settings-language-zh-TW').click();
  await expect(page.locator('.settings-title')).toHaveText('設定');
  await page.locator('#settings-language-en').click();
  await expect(page.locator('.settings-title')).toHaveText('Settings');
  expect(await savedSettings(page)).toEqual({ locale: 'en', quality: 'low', intro: false, assist: false });

  // 按鍵設定蓋在上面；Esc 先收它、再收設定頁、再繼續。
  await page.locator('#settings-controls').click();
  await expect(page.locator('#controls-panel')).toBeVisible();
  await expect(page.locator('#settings-panel')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.locator('#controls-panel')).toBeHidden();
  await expect(page.locator('#settings-panel')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#settings-panel')).toBeHidden();
  await expect(page.locator('#hud-pause')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#hud-pause')).toBeHidden();

  // 倒車輔助關著：掛倒檔也不出現。
  await page.keyboard.press('KeyR');
  await expect(page.locator('#hud-gear')).toHaveAttribute('data-gear', 'reverse');
  await nextSnapshot(page);
  await expect(page.locator('#reverse-assist')).toHaveAttribute('data-visible', 'false');

  // 換一關（網址沒有 intro=off）：空拍不播、畫質是選的那一級、鏡頭也記得。
  await page.goto('/?level=w1_l02');
  await nextSnapshot(page);
  await expect(html).toHaveAttribute('data-quality', 'low');
  await expect(html).toHaveAttribute('data-quality-source', 'saved');
  await expect(page.locator('#hud-camera')).toHaveAttribute('data-view', 'top');
  await expect(page.locator('#hud-speed')).toBeVisible();

  // 網址參數優先，不改存檔。
  await page.goto('/?level=w1_l02&quality=medium');
  await nextSnapshot(page);
  await expect(html).toHaveAttribute('data-quality', 'medium');
  expect(await savedSettings(page)).toMatchObject({ quality: 'low' });
});

for (const [name, width, height] of [
  ['直拿', 390, 844],
  ['橫拿', 844, 390],
] as const) {
  test(`手機${name}：每個控制項都在面板寬度裡、至少 44 px 高，「完成」一直看得到`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/?level=w1_l01&intro=off&quality=low&lang=en');
    await nextSnapshot(page);
    await openSettings(page);
    const panel = page.locator('.settings-panel');
    expect(await panel.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
    const controls = page.locator('.settings-option:visible, .settings-switch:visible, .settings-slider:visible');
    for (const box of await controls.evaluateAll((items) => items.map((item) => item.getBoundingClientRect().toJSON() as DOMRect))) {
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(width);
    }
    await panel.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
    await expect(page.locator('#settings-language-en')).toBeInViewport();
    await expect(page.locator('#settings-done')).toBeInViewport();
    await page.screenshot({ path: `${OUTPUT_DIR}/settings-${width}.png` });
    await page.locator('#settings-done').click();
    await expect(page.locator('#hud-pause')).toBeVisible();
  });
}
