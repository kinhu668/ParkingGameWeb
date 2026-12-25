// 第 2 世界（坡道）的 e2e：w2_l02 放開剎車往後溜、踩住就停；w2_l01 照路線路邊停車，
// 進車位時提示方向盤要往哪邊，按住再停妥就拿到「輪子打向路緣」。
// 遊戲的時間由測試一幀一幀推進（tests/e2eRoutes.test.ts 在物理模型上驗證同一條路線）。
import type { Page } from '@playwright/test';
import {
  driveRoute,
  installSteppedFrames,
  nextSnapshot,
  stepFrame,
  STEPPED_FRAME_MS,
  W2_L01_PARALLEL,
} from './driving';
import { expect, OUTPUT_DIR, test } from './fixtures';

const DRIVE_VIEWPORT = { width: 480, height: 270 };
const FULL_VIEWPORT = { width: 1280, height: 720 };
/** 2 秒的遊戲時間（每幀 1/15 秒）。 */
const TWO_SECONDS_FRAMES = 30;

async function open(page: Page, levelId: string): Promise<void> {
  await installSteppedFrames(page, STEPPED_FRAME_MS);
  await page.setViewportSize(DRIVE_VIEWPORT);
  await page.goto(`/?level=${levelId}&lang=zh-TW&touch=off&quality=low`);
  await nextSnapshot(page);
  await freeze(page, true);
}

async function freeze(page: Page, frozen: boolean): Promise<void> {
  await page.evaluate((value) => {
    if (window.__frames !== undefined) {
      window.__frames.frozen = value;
    }
  }, frozen);
}

test('w2_l02：第一個輸入之前不動，放開剎車往後溜，踩住就停', async ({ page }) => {
  await open(page, 'w2_l02');
  const run = async (frames: number) => {
    let snapshot = await stepFrame(page, STEPPED_FRAME_MS);
    for (let frame = 1; frame < frames; frame += 1) {
      snapshot = await stepFrame(page, STEPPED_FRAME_MS);
    }
    return snapshot;
  };
  const waiting = await run(TWO_SECONDS_FRAMES);
  expect(waiting).toMatchObject({ xFt: -50, status: 'ready', elapsedS: 0 });
  await expect(page.locator('#hud-grade')).toHaveText('↑ 18%');
  await expect(page.locator('#hud-grade')).toHaveAttribute('data-rolls', 'true');

  await page.keyboard.down('Period');
  await run(2);
  await page.keyboard.up('Period');
  const rolled = await run(TWO_SECONDS_FRAMES);
  expect(rolled.xFt).toBeLessThan(-52);
  expect(rolled.speedMph).toBeLessThan(-1);

  await page.keyboard.down('Period');
  const stopped = await run(10);
  expect(stopped.speedMph).toBeCloseTo(0, 9);
  expect((await run(TWO_SECONDS_FRAMES)).xFt).toBe(stopped.xFt);
  await page.keyboard.up('Period');
});

test('w2_l01：路邊停車，照提示按住方向盤停妥，拿到「輪子打向路緣」', async ({ page }) => {
  test.slow();
  await open(page, 'w2_l01');
  await expect(page.locator('#hud-grade')).toHaveText('↓ 8%');
  await expect(page.locator('#hud-grade')).toHaveAttribute('data-rolls', 'false');
  const hint = page.locator('#hud-curb-hint');
  await expect(hint).toBeHidden();
  let hintSeen = false;
  const parked = await driveRoute(page, W2_L01_PARALLEL, async (target) => {
    const snapshot = await stepFrame(target, STEPPED_FRAME_MS);
    if (!hintSeen && snapshot.status === 'driving' && (await hint.isVisible())) {
      hintSeen = true;
      await expect(hint).toHaveText('停妥時按住方向盤往右 ▶');
      await expect(hint).toHaveAttribute('data-turned', 'false');
      await page.setViewportSize(FULL_VIEWPORT);
      await page.screenshot({ path: `${OUTPUT_DIR}/w2-l01-curb-hint-zh.png` });
      await page.setViewportSize(DRIVE_VIEWPORT);
    }
    return snapshot;
  });
  expect(hintSeen).toBe(true);
  expect(parked).toMatchObject({ status: 'parked', collisions: 0 });
  await freeze(page, false);
  await page.setViewportSize(FULL_VIEWPORT);
  await nextSnapshot(page);
  await expect(hint).toBeHidden();
  await expect(page.locator('#hud-status')).toHaveAttribute('data-status', 'parked');
  await expect(page.locator('[data-challenge="curb_wheels"]')).toHaveAttribute('data-state', 'earned');
  await page.screenshot({ path: `${OUTPUT_DIR}/w2-l01-result-zh.png` });
});

for (const { size: viewport, lang } of [
  { width: 602, height: 340 },
  { width: 667, height: 375 },
  { width: 740, height: 360 },
  { width: 915, height: 412 },
  { width: 360, height: 740 },
].flatMap((size) => (['en', 'zh-TW'] as const).map((lang) => ({ size, lang })))) {
  test(`手機 ${viewport.width}×${viewport.height}（${lang}，靜音中）：五格行車資訊、右上角的鈕、右後視鏡互不重疊`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto(`/?level=w2_l02&lang=${lang}&touch=on&quality=low`);
    await nextSnapshot(page);
    // 靜音中的字最長（Unmute／取消靜音）。
    await page.locator('#hud-mute').click();
    await expect(page.locator('#hud-mute')).toHaveAttribute('data-muted', 'true');
    await page.locator('#touch-gear').click();
    await expect(page.locator('#hud-gear')).toHaveAttribute('data-gear', 'reverse');
    const stats = await page.locator('.hud-stats').boundingBox();
    const speed = await page.locator('.hud-speed').boundingBox();
    if (stats === null || speed === null) {
      throw new Error('找不到行車資訊');
    }
    expect(stats.x).toBeGreaterThanOrEqual(0);
    expect(stats.x + stats.width).toBeLessThanOrEqual(viewport.width);
    const beside = stats.x >= speed.x + speed.width;
    const below = stats.y >= speed.y + speed.height;
    expect(beside || below, JSON.stringify({ stats, speed })).toBe(true);
    // 右上角的三顆鈕不壓到行車資訊，也不蓋住倒車輔助的右後視鏡。
    const mirror = await page.locator('#assist-mirror-right').boundingBox();
    const buttons = await page.locator('.hud-corner .hud-button').all();
    expect(buttons).toHaveLength(3);
    for (const button of buttons) {
      const box = await button.boundingBox();
      for (const other of [mirror, stats]) {
        if (box === null || other === null) {
          throw new Error('找不到按鈕或後視鏡');
        }
        const apart =
          box.x >= other.x + other.width ||
          other.x >= box.x + box.width ||
          box.y >= other.y + other.height ||
          other.y >= box.y + box.height;
        expect(apart, JSON.stringify({ box, other })).toBe(true);
        expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
      }
    }
    const cells = await page.locator('.hud-stat').evaluateAll((items) =>
      items.map((item) => item.getBoundingClientRect()).map(({ left, right }) => ({ left, right })),
    );
    cells.slice(1).forEach((cell, index) => {
      expect(cell.left).toBeGreaterThanOrEqual(cells[index]?.right ?? 0);
    });
  });
}
