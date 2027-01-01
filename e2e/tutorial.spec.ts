// 新手教學的 e2e：從標題一路做完再進第一關、不留成績；自己改過的鍵；中途離開；每一步卡片都不擋到它說明的東西（電腦、手機直橫、兩種語言）。
// 畫面定住由測試推進（driving.ts 的 installSteppedFrames），機器多慢都走同一條路。
import type { Page } from '@playwright/test';
import type { TutorialStepId } from '../src/level/tutorial';
import { driveRoute, installSteppedFrames, setFrozen, stepFrame, STEPPED_FRAME_MS, W1_L01_HEAD_IN, type RouteLeg } from './driving';
import { expect, OUTPUT_DIR, SAVE_KEY, test } from './fixtures';

const FRAMES_PER_S = 15;

async function frames(page: Page, count: number): Promise<void> {
  for (let frame = 0; frame < count; frame += 1) {
    await stepFrame(page, STEPPED_FRAME_MS);
  }
}

/** 按住 keys，直到教學走到 step。 */
async function holdUntil(page: Page, keys: readonly string[], step: TutorialStepId | 'finished'): Promise<void> {
  for (const key of keys) {
    await page.keyboard.down(key);
  }
  const tutorial = page.locator('#tutorial');
  for (let frame = 0; frame < 12 * FRAMES_PER_S && (await tutorial.getAttribute('data-step')) !== step; frame += 1) {
    await frames(page, 1);
  }
  for (const key of keys) {
    await page.keyboard.up(key);
  }
  await expect(tutorial).toHaveAttribute('data-step', step);
}

/**
 * 用鍵盤（預設的備用鍵）把前九步做完；每到一步（倒車是每個階段）呼叫 onStep。做完停在第十步。
 */
async function practise(page: Page, onStep: (name: string) => Promise<void> = async () => undefined): Promise<void> {
  const tutorial = page.locator('#tutorial');
  for (const step of ['stats', 'speed', 'target', 'buttons'] as const) {
    await expect(tutorial).toHaveAttribute('data-step', step);
    await onStep(step);
    await page.keyboard.press('Enter');
    await frames(page, 1);
  }
  await onStep('gas');
  await holdUntil(page, ['KeyW'], 'brake');
  await onStep('brake');
  await holdUntil(page, ['KeyS'], 'steer');
  await onStep('steer');
  await page.keyboard.down('KeyA');
  await frames(page, FRAMES_PER_S);
  await page.keyboard.up('KeyA');
  await holdUntil(page, ['KeyD'], 'reverse');
  await onStep('reverse-shift');
  await page.keyboard.press('KeyR');
  await frames(page, 3);
  await onStep('reverse-back');
  await page.keyboard.down('KeyW');
  await frames(page, FRAMES_PER_S * 1.5);
  await page.keyboard.up('KeyW');
  await page.keyboard.down('KeyS');
  await frames(page, FRAMES_PER_S);
  await page.keyboard.up('KeyS');
  await onStep('reverse-forward');
  await page.keyboard.press('KeyR');
  await holdUntil(page, [], 'camera');
  await onStep('camera');
  await page.keyboard.press('KeyV');
  await holdUntil(page, [], 'park');
  await onStep('park');
}

/** 照路線開。教學不計時，路線要的時鐘由測試數幀。 */
async function driveUntimed(page: Page, legs: readonly RouteLeg[], until?: () => Promise<boolean>): Promise<void> {
  let driven = 0;
  let done = false;
  await driveRoute(
    page,
    legs,
    async (target) => {
      driven += 1;
      const snapshot = await stepFrame(target, STEPPED_FRAME_MS);
      done = until !== undefined && (await until());
      return { ...snapshot, elapsedS: driven / FRAMES_PER_S };
    },
    (snapshot) => done || snapshot.parked,
  );
}

/** 轉彎沒轉完就開進格子：車停在裡面，歪十幾度。 */
const CROOKED: readonly RouteLeg[] = [
  { kind: 'straight', axis: 'z', stopAtFt: -2 },
  { kind: 'arc', steer: 'left', untilHeadingDeg: 284 },
  { kind: 'straight', axis: 'x', stopAtFt: -19 },
];

async function openTutorial(page: Page, lang: string): Promise<void> {
  await installSteppedFrames(page, STEPPED_FRAME_MS);
  await page.goto(`/?tutorial&lang=${lang}&quality=low`);
  await page.locator('#tutorial').waitFor();
  await setFrozen(page, true);
  await frames(page, 1);
}

test('從標題進去：十步做完、停好，再開始第一關；沒有成績、不留紀錄', async ({ page }) => {
  await installSteppedFrames(page, STEPPED_FRAME_MS);
  await page.goto('/?lang=zh-TW&quality=low&intro=on');
  await page.locator('#title[data-ready]').waitFor();
  await page.evaluate(() => {
    document.documentElement.dataset.samePage = 'yes';
  });
  await page.locator('#title-tutorial').click();
  await page.locator('#tutorial').waitFor();
  await expect(page).toHaveURL(/tutorial=1/);
  await setFrozen(page, true);

  // 認識畫面：踩油門、換檔都沒有用，也按不到別的鈕。
  await page.keyboard.down('KeyW');
  await page.keyboard.press('KeyR');
  await frames(page, FRAMES_PER_S);
  await page.keyboard.up('KeyW');
  expect((await stepFrame(page, STEPPED_FRAME_MS)).speedMph).toBe(0);
  await expect(page.locator('#hud-gear')).toHaveAttribute('data-gear', 'forward');

  await page.setViewportSize({ width: 480, height: 270 });
  await practise(page);

  // 重來：車回起點，還在第十步。照示範的路線停進去。
  await page.keyboard.press('KeyT');
  await driveUntimed(page, W1_L01_HEAD_IN);
  await holdUntil(page, [], 'finished');
  await page.setViewportSize({ width: 1280, height: 720 });
  await frames(page, 1);
  await expect(page.locator('.tutorial-title')).toHaveText('你會停車了！');
  await expect(page.locator('#hud-status')).toBeHidden();
  expect((await stepFrame(page, STEPPED_FRAME_MS)).elapsedS).toBe(0);
  await page.screenshot({ path: `${OUTPUT_DIR}/tutorial-finished.png` });
  const kept = await page.evaluate((key) => [window.localStorage.getItem(key), window.localStorage.getItem('parkinggame.cameraView')], SAVE_KEY);
  expect(kept).toEqual([null, null]);

  await page.locator('#tutorial-next').click();
  await frames(page, 2);
  await expect(page.locator('#tutorial')).toHaveCount(0);
  await expect(page).toHaveURL(/level=w1_l01/);
  await expect(page).not.toHaveURL(/tutorial/);
  await expect(page.locator('html')).toHaveAttribute('data-same-page', 'yes');
  await expect(page.locator('#intro')).toHaveCount(1);
  // 真的在玩第一關了：踩油門開始倒數。
  await page.keyboard.down('KeyW');
  await frames(page, FRAMES_PER_S);
  await page.keyboard.up('KeyW');
  const level = await stepFrame(page, STEPPED_FRAME_MS);
  expect(level.elapsedS).toBeGreaterThan(0);
  expect(level.zFt).toBeLessThan(55);
});

test('撞到只提醒；自己改過的鍵寫在卡片上；離開回到標題，不留紀錄', async ({ page }) => {
  await openTutorial(page, 'zh-TW');
  for (let step = 0; step < 4; step += 1) {
    await page.keyboard.press('Enter');
    await frames(page, 1);
  }
  const title = page.locator('.tutorial-title');
  await expect(title.locator('.hud-key')).toHaveText(['/', 'W']);

  // 在教學裡從鍵帽把油門改成 G：卡片馬上跟著換。
  await page.locator('[data-action="throttle"]').first().click();
  await page.keyboard.press('KeyG');
  await frames(page, 1);
  await expect(title.locator('.hud-key').first()).toHaveText('G');

  await page.setViewportSize({ width: 480, height: 270 });
  await page.keyboard.down('KeyG');
  while ((await stepFrame(page, STEPPED_FRAME_MS)).zFt > 40) {
    // 先直開過路口，再右轉去碰那排停著的車。
  }
  await page.keyboard.down('KeyD');
  await frames(page, 4 * FRAMES_PER_S);
  await page.keyboard.up('KeyD');
  await page.keyboard.up('KeyG');
  await frames(page, 1);
  await expect(page.locator('.tutorial-note')).toHaveText('撞到了，這裡不算');
  expect((await stepFrame(page, STEPPED_FRAME_MS)).status).toBe('driving');

  await setFrozen(page, false);
  await page.locator('#tutorial-leave').click();
  await page.locator('#title[data-ready]').waitFor();
  await expect(page).not.toHaveURL(/tutorial|level=/);
  await expect(page.locator('#title-start')).toContainText('開始');
  await expect(page.locator('#title-stars')).toHaveCount(0);
});

test('老玩家的標題背景是別的關：按新手教學換頁到第一關的場地，進度不變', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('parkinggame.currentLevel', 'w1_l03');
  });
  await page.goto('/?lang=en&quality=low');
  await page.locator('#title-tutorial').click();
  await page.locator('#tutorial').waitFor();
  await expect(page).toHaveURL(/tutorial=1/);
  await expect(page.locator('html')).toHaveAttribute('data-level', 'w1_l01');
  await expect(page.locator('#tutorial')).toHaveAttribute('data-step', 'stats');
  // 上次玩到哪一關不變。
  expect(await page.evaluate(() => window.localStorage.getItem('parkinggame.currentLevel'))).toBe('w1_l03');
});

test('進了教學再重新整理，上一頁還是回得到標題', async ({ page }) => {
  await page.goto('/?lang=zh-TW&quality=low');
  await page.locator('#title[data-ready]').waitFor();
  await page.locator('#title-tutorial').click();
  await page.locator('#tutorial').waitFor();
  await page.reload();
  await page.locator('#tutorial').waitFor();
  await page.goBack();
  await page.locator('#title[data-ready]').waitFor();
  await expect(page.locator('#tutorial')).toHaveCount(0);
});

/** 每一步：卡片在畫面裡、不壓到黃框、也不壓到還看得到的鈕與小窗；字放得下、鈕點得到。 */
async function checkCard(page: Page, name: string, sizes: readonly { width: number; height: number }[], lang: string): Promise<void> {
  for (const size of sizes) {
    await page.setViewportSize(size);
    await frames(page, 2);
    const where = `${name} ${size.width}×${size.height} ${lang}`;
    const report = await page.evaluate(() => {
      const box = (element: Element): { left: number; top: number; right: number; bottom: number } => {
        const { left, top, right, bottom } = element.getBoundingClientRect();
        return { left, top, right, bottom };
      };
      const cardElement = document.querySelector('.tutorial-card');
      if (cardElement === null) {
        throw new Error('沒有卡片');
      }
      const card = box(cardElement);
      const looking = document.querySelector<HTMLElement>('#hud')?.dataset.tutorial === 'look';
      // 認識畫面時其他東西是暗的，只有黃框裡的要看得到。
      const others = looking
        ? '.tutorial-frame'
        : '.tutorial-frame, .hud-speed, .hud-corner > *, #hud-target-pointer, .assist[data-visible="true"] .assist-view, #touch-wheel, #touch-brake, #touch-gas, #touch-gear, #touch-pause, #touch-restart, #touch-camera';
      const covered = [...document.querySelectorAll(others)]
        .filter((element) => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden')
        .map((element) => ({ name: element.id || element.className, ...box(element) }))
        .filter((other) => other.left < card.right - 0.5 && other.right > card.left + 0.5 && other.top < card.bottom - 0.5 && other.bottom > card.top + 0.5)
        .map((other) => other.name);
      const unreachable = [...cardElement.querySelectorAll('button')]
        .filter((button) => button.getClientRects().length > 0)
        .filter((button) => {
          const { left, top, width, height } = button.getBoundingClientRect();
          return height < 40 || document.elementFromPoint(left + width / 2, top + height / 2) !== button;
        })
        .map((button) => button.id);
      const spilled = [cardElement, ...cardElement.querySelectorAll('*')]
        .filter((element) => element.clientWidth > 0 && element.scrollWidth > element.clientWidth + 1)
        .map((element) => element.className || element.id);
      return {
        inside: card.left >= 0 && card.top >= 0 && card.right <= window.innerWidth && card.bottom <= window.innerHeight,
        frames: document.querySelectorAll('.tutorial-frame').length,
        covered,
        unreachable,
        spilled,
      };
    });
    expect(report, where).toMatchObject({ inside: true, covered: [], unreachable: [], spilled: [] });
    if (name !== 'park') {
      expect(report.frames, where).toBeGreaterThan(0);
    }
  }
  await page.setViewportSize({ width: 320, height: 480 });
}

const PHONES = [
  { width: 390, height: 844 },
  { width: 360, height: 640 },
  { width: 844, height: 390 },
  { width: 667, height: 375 },
];

for (const lang of ['zh-TW', 'en']) {
  test(`電腦（${lang}）：每一步的卡片都不擋到說明的東西`, async ({ page }) => {
    await openTutorial(page, lang);
    await practise(page, (name) => checkCard(page, name, [{ width: 1280, height: 720 }, { width: 1024, height: 768 }], lang));
  });

  test.describe(`手機（${lang}）`, () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

    test('每一步的卡片都不擋到說明的東西，寫的是按鈕在哪裡', async ({ page }) => {
      await openTutorial(page, lang);
      await practise(page, async (name) => {
        await checkCard(page, name, PHONES, lang);
        await expect(page.locator('.tutorial-card .hud-key')).toHaveCount(0);
      });

      // 停歪了：說怎麼修，也看得到歪幾度。
      await page.keyboard.press('KeyT');
      const title = page.locator('.tutorial-title');
      const before = await title.textContent();
      await driveUntimed(page, CROOKED, async () => (await title.textContent()) !== before);
      await expect(title).toContainText(lang === 'en' ? 'shift to R' : '換 R');
      await expect(page.locator('.tutorial-count')).toHaveText(/ 1\d\.\d°$/);
      await checkCard(page, 'park', PHONES, lang);
      await page.setViewportSize({ width: 390, height: 844 });
      await frames(page, 2);
      await page.screenshot({ path: `${OUTPUT_DIR}/tutorial-crooked-${lang}.png` });
    });
  });
}
