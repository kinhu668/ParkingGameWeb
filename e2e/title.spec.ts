// 標題畫面的 e2e：新玩家開始、老玩家繼續、不換頁就進關、太早按也算數、設定與畫質、選關來回、上一頁、手機放得下。
import type { Page } from '@playwright/test';
import { nextSnapshot } from './driving';
import { canvasStats, expect, LEVELS_REVISION, MIN_DISTINCT_COLORS, OUTPUT_DIR, SAVE_KEY, test } from './fixtures';

const READY = '#title[data-ready]';

/** 過了 1-1、1-2，上次玩到 1-3。 */
async function returning(page: Page): Promise<void> {
  await page.addInitScript(
    ([key, revision]) => {
      if (window.localStorage.getItem(key) === null) {
        const record = { stars: 2, bestTimeS: 40, points: 7000, challenges: [] };
        window.localStorage.setItem(key, JSON.stringify({ version: 1, levelsRevision: revision, levels: { w1_l01: record, w1_l02: record }, settings: {} }));
        window.localStorage.setItem('parkinggame.currentLevel', 'w1_l03');
      }
    },
    [SAVE_KEY, LEVELS_REVISION] as const,
  );
}

test('新玩家：名字、開始遊戲、沒有成績；按開始不換頁就進 1-1，上一頁回到標題', async ({ page }) => {
  await page.goto('/?lang=zh-TW&quality=low');
  await expect(page.locator('.title-name')).toHaveText('學會停車好棒棒');
  await expect(page).toHaveTitle('學會停車好棒棒');
  await expect(page.locator('#title-start')).toContainText('開始');
  await expect(page.locator('#title-start')).toContainText('1-1');
  await expect(page.locator('#title-stars')).toHaveCount(0);
  await page.locator(READY).waitFor();
  await expect.poll(async () => (await canvasStats(page)).distinctColors).toBeGreaterThan(MIN_DISTINCT_COLORS);

  // 還在標題：踩油門車不動，HUD 看不到。
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(600);
  await page.keyboard.up('KeyW');
  expect((await nextSnapshot(page)).speedMph).toBe(0);

  await page.evaluate(() => {
    document.documentElement.dataset.samePage = 'yes';
  });
  await page.locator('#title-start').click();
  await expect(page.locator('#title')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('data-same-page', 'yes');
  await expect(page).toHaveURL(/level=w1_l01/);
  await expect(page.locator('#hud')).not.toHaveAttribute('data-title', 'on');
  await page.keyboard.down('KeyW');
  await expect.poll(async () => (await nextSnapshot(page)).speedMph).toBeGreaterThan(0.3);
  await page.keyboard.up('KeyW');

  await page.goBack();
  await page.locator(READY).waitFor();
  await expect(page).not.toHaveURL(/level=/);
});

test('老玩家：繼續上次的關，看得到成績；場景還沒好就按 Enter，準備好自己進去、先看開場', async ({ page }) => {
  await returning(page);
  // 成績與按鈕在場景之前就有：標題出現之後才下載的（街景）先擋住。
  let release = (): void => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/*.js', async (route) => {
    if ((await page.locator('#title').count()) > 0) {
      await held;
    }
    await route.continue();
  });
  await page.goto('/?lang=en&quality=low&intro=on');
  await expect(page.locator('.title-name')).toHaveText('Parking Fun');
  await expect(page.locator('#title-start')).toContainText('1-3');
  await expect(page.locator('#title-stars')).toHaveText('★ 4 / 87');
  await expect(page.locator('#title-points')).toHaveText('14,000');
  await expect(page.locator('#title-cleared')).toHaveText('2 / 29');
  await page.keyboard.press('Enter');
  await expect(page.locator('#title-start')).toHaveAttribute('aria-busy', 'true');
  // 等的時候再按靜音、設定：靜音馬上有反應，開始也沒有被蓋掉。
  await page.locator('#title-mute').click();
  await expect(page.locator('#title-mute')).toHaveText('Unmute');
  await page.locator('#title-settings').click();
  await expect(page.locator('#title-start')).toHaveAttribute('aria-busy', 'true');
  release();
  await expect(page.locator('#title')).toHaveCount(0, { timeout: 20_000 });
  await expect(page).toHaveURL(/level=w1_l03/);
  await expect(page.locator('#intro')).toBeVisible();
  await expect(page.locator('#hud-mute')).toHaveAttribute('data-muted', 'true');
});

test('設定從標題打開；改畫質，關掉設定就換上新的；語言和靜音也記得', async ({ page }) => {
  await page.goto('/?intro=off');
  await page.locator(READY).waitFor();
  const html = page.locator('html');
  const other = (await html.getAttribute('data-quality')) === 'low' ? 'medium' : 'low';
  await page.locator('#title-mute').click();
  await expect(page.locator('#title-mute')).toHaveAttribute('data-muted', 'true');
  await page.locator('#title-language').click();
  await expect(page.locator('.title-name')).toHaveText('學會停車好棒棒');
  await page.locator('#title-settings').click();
  await expect(page.locator('#settings-panel')).toBeVisible();
  await expect(page.locator('#title')).toBeHidden();
  await page.locator(`#settings-quality-${other}`).click();
  await page.keyboard.press('Escape');
  await expect(html).toHaveAttribute('data-quality', other);
  await page.locator(READY).waitFor();
  await expect(page.locator('#title')).toBeVisible();
  await expect(page.locator('#title-mute')).toHaveAttribute('data-muted', 'true');
  await expect(page.locator('.title-name')).toHaveText('學會停車好棒棒');
});

test('選擇關卡不必等場景；關卡選擇有回標題的按鈕', async ({ page }) => {
  await returning(page);
  await page.goto('/?lang=zh-TW&quality=low');
  await page.locator('#title-levels').click();
  await expect(page.locator('#level-select')).toBeVisible();
  await expect(page).toHaveURL(/world=1/);
  await page.locator('#select-title').click();
  await expect(page.locator('#title')).toBeVisible();
  await expect(page).not.toHaveURL(/world=/);
});

for (const [name, width, height] of [['直立的手機', 375, 667], ['橫的手機', 667, 375], ['平板', 1024, 768]] as const) {
  for (const lang of ['zh-TW', 'en']) {
    test(`${name}、${lang}：每顆按鈕都在畫面裡、夠大、不重疊`, async ({ page }) => {
      await returning(page);
      await page.setViewportSize({ width, height });
      await page.goto(`/?lang=${lang}&quality=low`);
      await page.locator(READY).waitFor();
      const boxes = await page.locator('#title button, .title-name, .title-totals').evaluateAll((items) =>
        items.map((item) => {
          const { left, top, right, bottom } = item.getBoundingClientRect();
          return { button: item.tagName === 'BUTTON', left, top, right, bottom, cut: item.scrollWidth > item.clientWidth + 1 };
        }),
      );
      expect(boxes).toHaveLength(8);
      boxes.forEach((box, index) => {
        expect(box.left).toBeGreaterThanOrEqual(0);
        expect(box.top).toBeGreaterThanOrEqual(0);
        expect(box.right).toBeLessThanOrEqual(width);
        expect(box.bottom).toBeLessThanOrEqual(height);
        expect(box.cut).toBe(false);
        if (box.button) {
          expect(box.bottom - box.top).toBeGreaterThanOrEqual(36);
        }
        for (const other of boxes.slice(index + 1)) {
          expect(box.right <= other.left || other.right <= box.left || box.bottom <= other.top || other.bottom <= box.top).toBe(true);
        }
      });
      await page.screenshot({ path: `${OUTPUT_DIR}/title-${width}-${lang}.png` });
    });
  }
}
