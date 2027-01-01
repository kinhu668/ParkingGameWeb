// 開場的空拍鏡頭（docs/web-intro-plan.md）：進關先看到車位、「停在這裡」與關卡名稱，再飛回車後面，HUD 才出現。
// 點一下或按任意鍵跳過，那一下不算操作；重來不再播。飛的路線在 tests/introCamera.test.ts 測。
// 畫面一開始就定住，由測試一幀一幀推進，機器快慢都一樣。
import type { Page } from '@playwright/test';
import type { SessionSnapshot } from '../src/level/session';
import { STEPPED_FRAME_MS, installSteppedFrames, stepFrame } from './driving';
import { expect, test } from './fixtures';

const FRAMES_PER_SECOND = 15;

async function openFrozen(page: Page, query: string): Promise<SessionSnapshot> {
  await installSteppedFrames(page, STEPPED_FRAME_MS);
  await page.addInitScript(() => {
    if (window.__frames !== undefined) {
      window.__frames.frozen = true;
    }
  });
  await page.goto(`/?${query}&quality=low&intro=on`);
  return stepFrame(page, STEPPED_FRAME_MS);
}

/** 往前走幾秒遊戲時間。 */
async function play(page: Page, seconds: number): Promise<SessionSnapshot> {
  await page.evaluate(({ frames, frameMs }) => window.__frames?.step(frames, frameMs), {
    frames: Math.round(seconds * FRAMES_PER_SECOND) - 1,
    frameMs: STEPPED_FRAME_MS,
  });
  return stepFrame(page, STEPPED_FRAME_MS);
}

const hudOpacity = (page: Page): Promise<string> =>
  page.locator('#hud').evaluate((hud) => getComputedStyle(hud).opacity);

/** 按鈕的正中央：開場的字蓋在它上面，不能直接用 Playwright 的點擊。 */
const centerOf = (page: Page, selector: string): Promise<{ x: number; y: number }> =>
  page.locator(selector).evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x: x + width / 2, y: y + height / 2 };
  });

test('進關：先看到車位、關卡名稱與怎麼跳過，HUD 收著；播完 HUD 出現，車沒動、計時還沒開始', async ({ page }) => {
  const start = await openFrozen(page, 'level=w1_l01&lang=zh-TW');
  await expect(page.locator('#intro')).toContainText('1-1');
  await expect(page.locator('#intro')).toContainText('第一格');
  await expect(page.locator('#intro')).toContainText('點一下或按任意鍵跳過');
  await expect(page.locator('#intro-pin')).toHaveText('停在這裡');
  await expect(page.locator('#intro-pin')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#intro-pin')).toHaveCSS('opacity', '1');
  // 藏著的 HUD 一個像素都不改（不到螢幕的半階），但不是 0：0 的話要等到交車那一刻才第一次畫，會頓一下。
  const hidden = Number(await hudOpacity(page));
  expect(hidden).toBeGreaterThan(0);
  expect(hidden).toBeLessThan(0.5 / 255);

  const end = await play(page, 4.5);
  await expect(page.locator('#intro')).toHaveCount(0);
  expect(await hudOpacity(page)).toBe('1');
  expect(end).toMatchObject({ status: 'ready', elapsedS: 0, xFt: start.xFt, zFt: start.zFt });
});

test('按鍵跳過：那個鍵不算操作，之後才照常作用；重來不再播', async ({ page }) => {
  await openFrozen(page, 'level=w1_l01&lang=zh-TW');
  await page.keyboard.press('Space');
  await expect(page.locator('#intro')).toHaveCount(0);
  await stepFrame(page, STEPPED_FRAME_MS);
  await expect(page.locator('#hud-gear')).toHaveAttribute('data-gear', 'forward');

  await page.keyboard.press('Space');
  await stepFrame(page, STEPPED_FRAME_MS);
  await expect(page.locator('#hud-gear')).toHaveAttribute('data-gear', 'reverse');

  await page.locator('#touch-restart').click();
  await stepFrame(page, STEPPED_FRAME_MS);
  await expect(page.locator('#hud-gear')).toHaveAttribute('data-gear', 'forward');
  await expect(page.locator('#intro')).toHaveCount(0);
});

test('HUD 一淡入，按鍵就是操作：開場還沒播完，空白鍵換到倒車檔', async ({ page }) => {
  await openFrozen(page, 'level=w1_l01&lang=zh-TW');
  await play(page, 3.8);
  await page.keyboard.press('Space');
  await stepFrame(page, STEPPED_FRAME_MS);
  await expect(page.locator('#intro')).toHaveCount(1);
  await expect(page.locator('#hud-gear')).toHaveAttribute('data-gear', 'reverse');
});

test('按住油門跳過：車馬上走', async ({ page }) => {
  await openFrozen(page, 'level=w1_l01&lang=zh-TW');
  await page.keyboard.down('Slash');
  expect(await play(page, 0.5)).toMatchObject({ status: 'driving' });
  expect((await stepFrame(page, STEPPED_FRAME_MS)).speedMph).toBeGreaterThan(1);
});

test('從駕駛座視角進關：一樣從車外看車位，播完回到駕駛座', async ({ page }) => {
  await openFrozen(page, 'level=w1_l01&lang=zh-TW&view=cockpit');
  await expect(page.locator('#intro-pin')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#intro-pin')).toHaveCSS('opacity', '1');
  await play(page, 4.5);
  await expect(page.locator('#hud-camera')).toHaveAttribute('data-view', 'cockpit');
  expect(await page.evaluate(() => window.__parkingGame?.camera().view)).toBe('cockpit');
});

test('減少動態效果：鏡頭不飛，停在車位前面兩秒就開始', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openFrozen(page, 'level=w1_l01&lang=zh-TW');
  const pin = page.locator('#intro-pin');
  const before = await pin.boundingBox();
  await play(page, 1.8);
  expect(await pin.boundingBox()).toEqual(before);
  await play(page, 0.3);
  await expect(page.locator('#intro')).toHaveCount(0);
});

test.describe('直拿的手機', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('開出去的關、英文：字都在畫面裡；點一下跳過，不會按到底下的按鈕', async ({ page }) => {
    await openFrozen(page, 'level=w4_l07&lang=en');
    await expect(page.locator('#intro-pin')).toHaveText('Drive out here, nose first');
    for (const text of [page.locator('.intro-title'), page.locator('#intro-pin'), page.getByText('Tap to skip')]) {
      await expect(text).toBeInViewport({ ratio: 1 });
      await expect(text).toHaveCSS('opacity', '1');
    }

    // 語言按鈕就在這一點底下。
    const { x, y } = await centerOf(page, '#hud-language');
    await page.touchscreen.tap(x, y);
    await expect(page.locator('#intro')).toHaveCount(0);
    expect(await hudOpacity(page)).toBe('1');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('日本的關、英文：開場寫出日文路牌的意思，字都在畫面裡', async ({ page }) => {
    await openFrozen(page, 'level=w5_l01&lang=en');
    await expect(page.locator('.intro-signs')).toHaveText('左側通行Japan drives on the left前向き駐車Park nose-in, facing the store');
    for (const text of [page.locator('.intro-signs'), page.locator('.intro-title'), page.getByText('Tap to skip')]) {
      await expect(text).toBeInViewport({ ratio: 1 });
    }
  });

  test('先看整條街的關：看不到車位的時候沒有標示；出現的時候整個都在畫面裡，不會被邊緣切掉', async ({ page }) => {
    await openFrozen(page, 'level=w5_l05&lang=zh-TW');
    await expect(page.locator('#intro-pin')).toHaveCSS('opacity', '0');
    const shown = await page.evaluate((frameMs) => {
      const whole: boolean[] = [];
      for (let pin = document.querySelector<HTMLElement>('#intro-pin'); pin !== null; pin = document.querySelector<HTMLElement>('#intro-pin')) {
        if (pin.style.opacity === '1') {
          const { left, right, top, bottom } = pin.getBoundingClientRect();
          whole.push(left >= 0 && right <= window.innerWidth && top >= 0 && bottom <= window.innerHeight);
        }
        window.__frames?.step(1, frameMs);
      }
      return whole;
    }, STEPPED_FRAME_MS);
    expect(shown.length).toBeGreaterThan(FRAMES_PER_SECOND);
    expect(shown).not.toContain(false);
  });

  test('HUD 一淡入就能用：開場還沒播完，手指按住油門車就走', async ({ page }) => {
    await openFrozen(page, 'level=w1_l01&lang=zh-TW');
    await play(page, 3.8);
    await expect(page.locator('#intro')).toHaveCount(1);
    const session = await page.context().newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [await centerOf(page, '#touch-gas')],
    });
    expect(await play(page, 1)).toMatchObject({ status: 'driving' });
    await expect(page.locator('#intro')).toHaveCount(0);
  });

  test('開場快播完時換鏡頭：馬上換過去，不會又跳回來', async ({ page }) => {
    await openFrozen(page, 'level=w1_l01&lang=zh-TW');
    await play(page, 3.8);
    await page.locator('#touch-camera').tap();
    await expect(page.locator('#intro')).toHaveCount(0);
    await play(page, 1);
    await expect(page.locator('#hud-camera')).toHaveAttribute('data-view', 'hood');
  });
});
