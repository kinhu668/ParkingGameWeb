// 第 1、2、5 世界的 e2e：每關開一張俯視定格（沒有 console error、畫面不是空白），截圖存 e2e/output/ 供自審；
// `?cam=…&level=…&t=…` 沿參考路線跑（t = 0 在起點、很大的 t 停在車位裡、同一個網址可重現）；
// 關卡選擇：第 1 世界每一關一張卡。
import type { Page } from '@playwright/test';
import { LEVEL_ORDER } from '../src/level/levelOrder';
import {
  expect,
  imageStats,
  MAX_DOMINANT_FRACTION,
  MIN_DISTINCT_COLORS,
  OUTPUT_DIR,
  PROBE_HEIGHT,
  PROBE_WIDTH,
  test,
} from './fixtures';

/** ?cam 畫完定格的那一幀後在 <body> 設的旗標。 */
const SHOT_READY = 'body[data-shot-ready="true"]';

const WORLD_1_IDS = LEVEL_ORDER[1] ?? [];

/** 很大的 t：參考路線早就跑完，車停在車位裡。 */
const PARKED_T = 999;

/** 開一個定格網址，等畫完，回傳截圖（base64）。fileName 有給就存檔。 */
async function shot(page: Page, url: string, fileName?: string): Promise<string> {
  await page.goto(url);
  await expect(page.locator(SHOT_READY)).toBeAttached();
  const png = await page.screenshot(
    fileName === undefined ? {} : { path: `${OUTPUT_DIR}/${fileName}` },
  );
  return png.toString('base64');
}

for (const id of [...WORLD_1_IDS, ...(LEVEL_ORDER[2] ?? []), ...(LEVEL_ORDER[5] ?? [])]) {
  test(`${id}：俯視定格畫得出來，起點與停妥是兩張不同的圖`, async ({ page }) => {
    const atStart = await shot(page, `/?level=${id}&cam=top&t=0`, `levels-${id}-top-start.png`);
    await expect(page.locator('html')).toHaveAttribute('data-level', id);
    const stats = await imageStats(page, atStart);
    expect(stats.distinctColors).toBeGreaterThanOrEqual(MIN_DISTINCT_COLORS);
    expect(stats.dominantFraction).toBeLessThan(MAX_DOMINANT_FRACTION);

    // 很大的 t：車沿參考路線開進車位，畫面與起點不同。
    const parked = await shot(page, `/?level=${id}&cam=top&t=${PARKED_T}`, `levels-${id}-top-parked.png`);
    expect(parked === atStart, '停妥的定格不應該與起點相同').toBe(false);
  });
}

/** 縮小後的畫面正中央 5 × 5 格的紅減藍（每個色版 0–15）。 */
async function redOverBlueAtCenter(page: Page, pngBase64: string): Promise<number> {
  const { signature } = await imageStats(page, pngBase64);
  let sum = 0;
  for (let y = -2; y <= 2; y += 1) {
    for (let x = -2; x <= 2; x += 1) {
      const at = 3 * (PROBE_WIDTH * (PROBE_HEIGHT / 2 + y) + PROBE_WIDTH / 2 + x);
      sum += parseInt(signature.charAt(at), 16) - parseInt(signature.charAt(at + 2), 16);
    }
  }
  return sum / 25;
}

test('停在屋頂下面（1-5 的車庫、1-6 的樓下）：俯視把屋頂與樓上看穿，畫面正中央是車漆', async ({ page }) => {
  const parkedAt = (id: string): Promise<string> => shot(page, `/?level=${id}&cam=top&t=${PARKED_T}`);
  // 藍色的車、黃色的車；屋頂與柏油都是灰的。
  expect(await redOverBlueAtCenter(page, await parkedAt('w1_l08'))).toBeLessThan(-2);
  expect(await redOverBlueAtCenter(page, await parkedAt('w1_l10'))).toBeGreaterThan(2);
});

test('?cam&level&t 可重現：同一個網址重開，截圖逐位元組相同；跟車鏡頭跟著車走', async ({ page }) => {
  const url = '/?level=w1_l03&cam=top&t=9';
  const first = await shot(page, url);
  const second = await shot(page, url);
  expect(second === first, '兩次截圖必須完全相同').toBe(true);

  // 跟車鏡頭對準車：路線中途與停妥時車在不同的地方，畫面不同。
  const midway = await shot(page, '/?level=w1_l03&cam=follow&t=9', 'levels-w1_l03-follow-t9.png');
  const parked = await shot(page, `/?level=w1_l03&cam=follow&t=${PARKED_T}`, 'levels-w1_l03-follow-parked.png');
  expect(parked === midway).toBe(false);
});

test('關卡選擇：每一關一張卡，編號照順序；兩種語言都有名稱', async ({ page }) => {
  await page.goto('/?world=&lang=en&unlock=all');
  const cards = page.locator('.level-card');
  await expect(cards).toHaveCount(WORLD_1_IDS.length);
  await expect(page.locator('.level-card-number')).toHaveText(WORLD_1_IDS.map((_, index) => String(index + 1)));
  for (const [index, id] of WORLD_1_IDS.entries()) {
    await expect(cards.nth(index)).toHaveAttribute('data-level', id);
    await expect(cards.nth(index)).toHaveAttribute('data-state', 'unlocked');
  }
  const englishNames = await page.locator('.level-card-name').allTextContents();
  expect(englishNames).toHaveLength(WORLD_1_IDS.length);
  for (const name of englishNames) {
    // 有翻譯的名稱，不是退回顯示 id。
    expect(name).not.toMatch(/^w1_l\d\d$/);
    expect(name).toMatch(/^[\x20-\x7e]+$/);
  }
  await page.screenshot({ path: `${OUTPUT_DIR}/levels-select-en.png` });

  // 沒有 unlock=all、沒有存檔：第 1 關可點，其餘是鎖頭。
  await page.goto('/?world=&lang=zh-TW');
  await expect(page.locator('.level-card[data-state="unlocked"]')).toHaveCount(1);
  await expect(page.locator('.level-card[data-state="locked"]')).toHaveCount(WORLD_1_IDS.length - 1);
  await expect(page.locator('.level-card-lock')).toHaveCount(WORLD_1_IDS.length - 1);
  const chineseNames = await page.locator('.level-card-name').allTextContents();
  for (const name of chineseNames) {
    expect(name).toMatch(/[一-鿿]/);
  }
  await page.screenshot({ path: `${OUTPUT_DIR}/levels-select-zh.png` });
});
