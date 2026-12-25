// 世界分頁 e2e（批次 C1，docs/web-c1-plan.md）：選關畫面標題下面一排四個世界分頁（tablist／tab／tabpanel）。
// 點、手指點、鍵盤（Tab 走到選到的分頁，←／→ 切換並繞回，Home／End）都能切；卡片區一次只放選到的那個世界的 10 張卡。
// 世界解鎖看「編號比它小的世界累計的星數」（2: 12、3: 18、4: 10）；還鎖著的分頁打得開，卡片上方寫還差幾顆星。
// 進場的分頁：有效的 ?world= ＞ 剛離開的那一關所在的世界 ＞ 第 1 世界；切分頁時網址的 world 跟著換。
//
// 第 2 世界有 4 關、第 3 世界有 6 關、第 4 世界有 8 關，其餘的格子是「即將推出」。
// 「從某一關回來」用第 1 世界與第 4 世界的關各驗一次。
// 這裡沒有任何牆上時鐘的期限：全部用 expect 的輪詢等畫面。
import type { Locator, Page } from '@playwright/test';
import { expect, OUTPUT_DIR, test } from './fixtures';

/** 存檔在 localStorage 的鍵（src/core/save.ts 的 SAVE_STORAGE_KEY）。 */
const SAVE_KEY = 'parkinggame.save.v1';
/** 現在的關卡版次（src/core/save.ts 的 LEVELS_REVISION）。 */
const LEVELS_REVISION = 2;
/** 世界分頁，依顯示順序（src/level/levelCatalog.ts 的 WORLDS）。 */
const WORLDS = [1, 2, 3, 4] as const;
/** 一個世界的格子數。 */
const CARD_COUNT = 10;
/** 第 3 世界做好的關數（w3_l01–w3_l06，室內車庫）；其餘的格子是「即將推出」。 */
const WORLD_3_LEVELS = 6;
/** 第 2 世界做好的關數（w2_l01–w2_l04）；其餘的格子是「即將推出」。 */
const WORLD_2_LEVELS = 4;
/** 第 4 世界做好的關數（w4_l01–w4_l08）；其餘的格子是「即將推出」。 */
const WORLD_4_LEVELS = 8;
/** 交付用 JPG 的品質：這個畫面大半是壓暗的背景，80 只有 73／88 KB；92 才落在要求的 100–250 KB。 */
const DELIVERY_JPEG_QUALITY = 92;
const WORLD_NAMES = {
  'zh-TW': ['停車場入門', '路邊停車', '立體停車場', '窄位脫困'],
  en: ['Parking Lot Basics', 'Street Parking', 'The Garage', 'Tight Squeeze'],
} as const;

function tab(page: Page, world: number): Locator {
  return page.locator(`.select-tab[data-world="${world}"]`);
}

function panel(page: Page): Locator {
  return page.getByRole('tabpanel');
}

/** 卡片上方「再拿 N 顆星解鎖」那一行（世界已解鎖時沒有）。 */
function worldNote(page: Page): Locator {
  return page.locator('.select-world-note');
}

/** 現在顯示的是第 world 個世界：只有它的分頁是選到的（也是唯一的 Tab 停駐點），卡片區是它的 10 張卡。 */
async function expectWorldShown(page: Page, world: number): Promise<void> {
  for (const other of WORLDS) {
    await expect(tab(page, other)).toHaveAttribute('aria-selected', String(other === world));
    await expect(tab(page, other)).toHaveAttribute('tabindex', other === world ? '0' : '-1');
  }
  await expect(panel(page)).toHaveAttribute('data-world', String(world));
  await expect(panel(page)).toHaveAttribute('aria-labelledby', `select-tab-${world}`);
  await expect(panel(page).locator('.level-card')).toHaveCount(CARD_COUNT);
}

/**
 * 等網址上的 world 參數是 expected（null = 沒有這個參數）。
 * 切分頁是用 history.replaceState 改網址，Playwright 這一頭晚一點才知道，所以用輪詢。
 */
async function expectWorldParam(page: Page, expected: string | null): Promise<void> {
  await expect.poll(() => new URL(page.url()).searchParams.get('world')).toBe(expected);
}

/**
 * 把「第 1 世界前幾關各拿幾顆星」寫成存檔，再開 url（選關畫面）。頁面要已經開在遊戲的網域上。
 * @param stars 第 1、2、3… 關的星數（1–3）；空陣列 = 清掉存檔
 */
async function openWithStars(page: Page, stars: readonly number[], url: string): Promise<void> {
  const levels = Object.fromEntries(
    stars.map((count, index) => [
      `w1_l${String(index + 1).padStart(2, '0')}`,
      { stars: count, bestTimeS: 30 + index, challenges: [] },
    ]),
  );
  const save = { version: 1, levelsRevision: LEVELS_REVISION, levels, settings: {} };
  await page.evaluate(
    ({ key, text }) => {
      if (text === null) {
        window.localStorage.removeItem(key);
      } else {
        window.localStorage.setItem(key, text);
      }
    },
    { key: SAVE_KEY, text: stars.length === 0 ? null : JSON.stringify(save) },
  );
  await page.goto(url);
  await expect(page.locator('#level-select')).toBeVisible();
}

/** 進一關再按 HUD 的「關卡選擇」回來（網址其餘的參數照留）。 */
async function visitLevelAndReturn(page: Page, url: string, levelId: string): Promise<void> {
  await page.goto(url);
  await expect(page.locator('html')).toHaveAttribute('data-level', levelId);
  await page.locator('#hud-level-select').click();
  await expect(page.locator('#level-select')).toBeVisible();
}

interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox();
  if (box === null) {
    throw new Error('量不到位置（元素不在畫面上）');
  }
  return box;
}

function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** inner 整個在 outer 裡面（容許半個像素的小數誤差）。 */
function inside(inner: Box, outer: Box): boolean {
  const slack = 0.5;
  return (
    inner.x >= outer.x - slack &&
    inner.y >= outer.y - slack &&
    inner.x + inner.width <= outer.x + outer.width + slack &&
    inner.y + inner.height <= outer.y + outer.height + slack
  );
}

/**
 * 分頁列的版面：四個分頁都在畫面裡、彼此不重疊、沒碰到語言按鈕，世界名稱與「第 N 世界」都在自己的分頁裡（沒被切掉），
 * 分頁列在卡片的上面。回傳四個分頁的位置（依世界順序）。
 */
async function expectTabsLaidOut(page: Page, viewportWidth: number): Promise<readonly Box[]> {
  const tabBoxes: Box[] = [];
  for (const world of WORLDS) {
    const tabBox = await boxOf(tab(page, world));
    expect(tabBox.x, `第 ${world} 個分頁的左緣`).toBeGreaterThanOrEqual(0);
    expect(tabBox.x + tabBox.width, `第 ${world} 個分頁的右緣`).toBeLessThanOrEqual(viewportWidth);
    expect(tabBox.y, `第 ${world} 個分頁的上緣`).toBeGreaterThanOrEqual(0);
    for (const part of ['.select-tab-number-text', '.select-tab-name']) {
      expect(inside(await boxOf(tab(page, world).locator(part)), tabBox), `第 ${world} 個分頁的 ${part}`).toBe(
        true,
      );
    }
    tabBoxes.push(tabBox);
  }
  const languageBox = await boxOf(page.locator('#select-language'));
  const firstCardBox = await boxOf(page.locator('.level-card').first());
  for (const [index, tabBox] of tabBoxes.entries()) {
    expect(overlaps(tabBox, languageBox), `第 ${index + 1} 個分頁碰到語言按鈕`).toBe(false);
    expect(tabBox.y + tabBox.height, `第 ${index + 1} 個分頁在卡片上面`).toBeLessThanOrEqual(firstCardBox.y);
    for (const other of tabBoxes.slice(index + 1)) {
      expect(overlaps(tabBox, other), `第 ${index + 1} 個分頁與後面的分頁重疊`).toBe(false);
    }
  }
  return tabBoxes;
}

test('四個世界分頁：點與鍵盤都能切換，卡片區、網址與語言跟著換', async ({ page }) => {
  await page.goto('/?lang=zh-TW');
  await expect(page.locator('#level-select')).toBeVisible();

  // 一排四個分頁，依序；第一次來顯示第 1 世界，網址沒有被改。
  await expect(page.getByRole('tablist')).toHaveAccessibleName('世界');
  await expect(page.getByRole('tab')).toHaveCount(WORLDS.length);
  await expect(page.locator('.select-tab-name')).toHaveText([...WORLD_NAMES['zh-TW']]);
  await expect(page.locator('.select-tab-number-text')).toHaveText(WORLDS.map((world) => `第 ${world} 世界`));
  await expectWorldShown(page, 1);
  await expectWorldParam(page, null);

  // 空的存檔：第 1 世界開著（沒有鎖頭、卡片上方沒有那一行），第 1 關可以點；其餘三個世界鎖著。
  await expect(tab(page, 1)).toHaveAttribute('data-locked', 'false');
  await expect(tab(page, 1).locator('.select-tab-lock')).toHaveCount(0);
  await expect(tab(page, 1)).toHaveAccessibleName('第 1 世界 停車場入門');
  await expect(worldNote(page)).toHaveCount(0);
  await expect(page.locator('.level-card[data-level="w1_l01"]')).toBeEnabled();
  for (const world of [2, 3, 4]) {
    await expect(tab(page, world)).toHaveAttribute('data-locked', 'true');
    await expect(tab(page, world).locator('.select-tab-lock')).toBeVisible();
  }
  // 螢幕報讀唸到的分頁名稱：第幾世界、世界名稱、還差幾顆星。
  await expect(tab(page, 2)).toHaveAccessibleName('第 2 世界 路邊停車 再拿 12 顆星解鎖');

  // 點第 2 個分頁：還鎖著也打得開。卡片上方寫還差幾顆星，做好的 4 關上鎖、其餘「即將推出」，都不能點；網址的 world 跟著換，lang 還在。
  await tab(page, 2).click();
  await expectWorldShown(page, 2);
  await expect(worldNote(page)).toHaveText('再拿 12 顆星解鎖');
  await expect(worldNote(page)).toBeVisible();
  await expect(page.locator('.level-card[data-state="soon"]')).toHaveCount(CARD_COUNT - WORLD_2_LEVELS);
  await expect(page.locator('.level-card[data-state="locked"]')).toHaveCount(WORLD_2_LEVELS);
  await expect(page.locator('.level-card:disabled')).toHaveCount(CARD_COUNT);
  await expect(page.locator('.level-card-name').last()).toHaveText('即將推出');
  await expectWorldParam(page, '2');
  expect(new URL(page.url()).searchParams.get('lang')).toBe('zh-TW');

  // 鍵盤：→ 到下一個世界（焦點跟著走），到最後一個再按就繞回第 1 個；← 反方向；Home／End 跳到頭尾。
  await expect(tab(page, 2)).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expectWorldShown(page, 3);
  await expect(tab(page, 3)).toBeFocused();
  await expect(worldNote(page)).toHaveText('再拿 18 顆星解鎖');
  await expectWorldParam(page, '3');
  await page.keyboard.press('ArrowRight');
  await expectWorldShown(page, 4);
  await expect(tab(page, 4)).toBeFocused();
  await expect(worldNote(page)).toHaveText('再拿 10 顆星解鎖');
  await page.keyboard.press('ArrowRight');
  await expectWorldShown(page, 1);
  await expect(tab(page, 1)).toBeFocused();
  await expect(worldNote(page)).toHaveCount(0);
  await expect(page.locator('.level-card[data-level]')).toHaveCount(CARD_COUNT);
  await expectWorldParam(page, '1');
  await page.keyboard.press('ArrowLeft');
  await expectWorldShown(page, 4);
  await expect(tab(page, 4)).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expectWorldShown(page, 3);
  await page.keyboard.press('Home');
  await expectWorldShown(page, 1);
  await expect(tab(page, 1)).toBeFocused();
  await page.keyboard.press('End');
  await expectWorldShown(page, 4);
  await expect(tab(page, 4)).toBeFocused();
  await expectWorldParam(page, '4');

  // 切語言：留在同一個分頁，分頁與那一行都換成英文。
  await page.locator('#select-language').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expectWorldShown(page, 4);
  await expect(page.getByRole('tablist')).toHaveAccessibleName('Worlds');
  await expect(page.locator('.select-tab-name')).toHaveText([...WORLD_NAMES.en]);
  await expect(page.locator('.select-tab-number-text')).toHaveText(WORLDS.map((world) => `World ${world}`));
  await expect(worldNote(page)).toHaveText('Earn 10 more stars to unlock');
  // 第 4 世界還鎖著：做好的 8 關都上鎖、不能點，後 2 格即將推出。
  await expect(page.locator('.level-card-name').first()).toHaveText('Just a Little Back');
  await expect(page.locator('.level-card-name').last()).toHaveText('Coming soon');
  await expect(page.locator('.level-card[data-state="locked"]')).toHaveCount(WORLD_4_LEVELS);
  await expect(page.locator('.level-card:disabled')).toHaveCount(CARD_COUNT);
  await expect(tab(page, 4)).toHaveAccessibleName('World 4 Tight Squeeze Earn 10 more stars to unlock');
  await expect(tab(page, 1)).toHaveAccessibleName('World 1 Parking Lot Basics');
});

test('只用鍵盤：Tab 走到選到的分頁（整排只停一次），再按 Tab 進卡片，Enter 進關', async ({ page }) => {
  await page.goto('/?lang=en');
  await expect(page.locator('#level-select')).toBeVisible();

  // 焦點順序：語言按鈕 → 選到的分頁 → 第 1 張卡。
  await page.keyboard.press('Tab');
  await expect(page.locator('#select-language')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(tab(page, 1)).toBeFocused();
  // 組合鍵不是給分頁的：Alt＋→（瀏覽器的下一頁）不會切世界。
  await page.keyboard.press('Alt+ArrowRight');
  await expectWorldShown(page, 1);
  await expectWorldParam(page, null);
  await page.keyboard.press('Tab');
  await expect(page.locator('.level-card[data-level="w1_l01"]')).toBeFocused();

  // 往回一步是分頁列；按住 → 不放（自動重複）只切一次，到第 2 世界。
  await page.keyboard.press('Shift+Tab');
  await expect(tab(page, 1)).toBeFocused();
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('ArrowRight');
  await page.keyboard.up('ArrowRight');
  await expectWorldShown(page, 2);
  await expect(tab(page, 2)).toBeFocused();
  // 第 2 世界還鎖著，沒有可以點的卡：再按 Tab 停在卡片區本身（報讀讀得到「還差幾顆星」），Shift+Tab 回分頁。
  await page.keyboard.press('Tab');
  await expect(panel(page)).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(tab(page, 2)).toBeFocused();
  // ← 回第 1 世界：有可以點的卡，卡片區自己不是停駐點，再按 Tab 進第 1 張卡。
  await page.keyboard.press('ArrowLeft');
  await expectWorldShown(page, 1);
  await expect(panel(page)).not.toHaveAttribute('tabindex');
  await page.keyboard.press('Tab');
  await expect(page.locator('.level-card[data-level="w1_l01"]')).toBeFocused();

  // Enter 進關；world 參數（剛才切分頁時寫上的）跟著帶進去，回來還是第 1 世界、那張卡標成目前。
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('data-level', 'w1_l01');
  await expectWorldParam(page, '1');
  await page.locator('#hud-level-select').click();
  await expect(page.locator('#level-select')).toBeVisible();
  await expectWorldShown(page, 1);
  await expect(page.locator('.level-card[data-current="true"]')).toHaveAttribute('data-level', 'w1_l01');
});

test('第 4 世界的關回到選關畫面：開在第 4 個分頁，那張卡標成目前（網址沒有 world）', async ({ page }) => {
  test.slow();
  await page.goto('/?lang=zh-TW');
  // 第 1 世界 12 顆星：第 4 世界（10 顆）已經解鎖，第 1 關能點，第 2 關要等第 1 關拿到星。
  await openWithStars(page, [3, 3, 3, 3], '/?lang=zh-TW');
  await tab(page, 4).click();
  await expectWorldShown(page, 4);
  const first = page.locator('.level-card[data-level="w4_l01"]');
  await expect(first).toHaveAttribute('data-state', 'unlocked');
  await expect(first).toBeEnabled();
  await expect(first.locator('.level-card-name')).toHaveText('退一點就好');
  await expect(page.locator('.level-card[data-level="w4_l02"]')).toHaveAttribute('data-state', 'locked');
  await expect(page.locator('.level-card[data-state="soon"]')).toHaveCount(CARD_COUNT - WORLD_4_LEVELS);

  // 直接開第 4 世界的關（網址沒有 world）再按 HUD 的「關卡選擇」回來。
  await visitLevelAndReturn(page, '/?level=w4_l01&lang=zh-TW', 'w4_l01');
  await expectWorldParam(page, null);
  await expectWorldShown(page, 4);
  const current = page.locator('.level-card[data-current="true"]');
  await expect(current).toHaveCount(1);
  await expect(current).toHaveAttribute('data-level', 'w4_l01');
  await expect(current.locator('.level-card-badge')).toHaveText('目前');

  // 切到第 1 世界：那裡沒有目前的關。
  await tab(page, 1).click();
  await expectWorldShown(page, 1);
  await expect(current).toHaveCount(0);
});

test('世界解鎖看之前所有世界累計的星數：第 4 世界 10 顆、第 2 世界 12 顆、第 3 世界 18 顆；?unlock=all 全開但不寫存檔', async ({
  page,
}) => {
  test.slow();
  await page.goto('/?lang=en');

  // 每一列：第 1 世界前幾關的星數 → 第 2、3、4 世界各還差幾顆（0 = 解鎖）。
  const cases: readonly { readonly stars: readonly number[]; readonly missing: Readonly<Record<number, number>> }[] = [
    { stars: [3, 2], missing: { 2: 7, 3: 13, 4: 5 } },
    { stars: [3, 3, 3], missing: { 2: 3, 3: 9, 4: 1 } },
    { stars: [3, 3, 3, 1], missing: { 2: 2, 3: 8, 4: 0 } },
    { stars: [3, 3, 3, 3], missing: { 2: 0, 3: 6, 4: 0 } },
    { stars: [3, 3, 3, 3, 3, 3], missing: { 2: 0, 3: 0, 4: 0 } },
  ];
  for (const { stars, missing } of cases) {
    const total = stars.reduce((sum, count) => sum + count, 0);
    await openWithStars(page, stars, '/?lang=en');

    // 第 1 世界照舊：存檔的星數都在，下一關解鎖，再下一關鎖著並寫著原因。
    await expectWorldShown(page, 1);
    await expect(tab(page, 1)).toHaveAttribute('data-locked', 'false');
    for (const [index, count] of stars.entries()) {
      await expect(page.locator('.level-card[data-level]').nth(index)).toHaveAttribute('data-stars', String(count));
    }
    await expect(page.locator('.level-card[data-level]').nth(stars.length)).toHaveAttribute('data-state', 'unlocked');
    const stillLocked = page.locator('.level-card[data-level]').nth(stars.length + 1);
    await expect(stillLocked).toHaveAttribute('data-state', 'locked');
    await expect(stillLocked.locator('.level-card-note')).toHaveText('Earn a star on the previous level to unlock');

    for (const world of [2, 3, 4]) {
      const needed = missing[world] ?? 0;
      const sentence = needed === 1 ? 'Earn 1 more star to unlock' : `Earn ${needed} more stars to unlock`;
      const label = `${total} 顆星時的第 ${world} 世界`;
      await tab(page, world).click();
      await expectWorldShown(page, world);
      await expect(tab(page, world), label).toHaveAttribute('data-locked', String(needed > 0));
      await expect(tab(page, world).locator('.select-tab-lock'), label).toHaveCount(needed > 0 ? 1 : 0);
      if (needed > 0) {
        await expect(worldNote(page), label).toHaveText(sentence);
        await expect(tab(page, world), label).toHaveAccessibleName(
          `World ${world} ${WORLD_NAMES.en[world - 1]} ${sentence}`,
        );
      } else {
        await expect(worldNote(page), label).toHaveCount(0);
        await expect(tab(page, world), label).toHaveAccessibleName(`World ${world} ${WORLD_NAMES.en[world - 1]}`);
      }
      // 第 2 世界有 4 關、第 3 世界有 6 關、第 4 世界有 8 關：世界還鎖著時做好的都上鎖；解鎖後第 1 關能點，後面的照「上一關拿到星」的規則鎖著。
      const built = world === 4 ? WORLD_4_LEVELS : world === 3 ? WORLD_3_LEVELS : WORLD_2_LEVELS;
      await expect(page.locator('.level-card[data-state="soon"]'), label).toHaveCount(CARD_COUNT - built);
      if (built > 0) {
        await expect(page.locator('.level-card[data-state="unlocked"]'), label).toHaveCount(needed > 0 ? 0 : 1);
        await expect(page.locator('.level-card[data-state="locked"]'), label).toHaveCount(
          needed > 0 ? built : built - 1,
        );
        await expect(page.locator(`.level-card[data-level="w${world}_l01"]`), label).toHaveAttribute(
          'data-state',
          needed > 0 ? 'locked' : 'unlocked',
        );
      }
    }
  }

  // 差 1 顆的那一句，中文也對（英文是單數的另一句）。
  await openWithStars(page, [3, 3, 3], '/?lang=zh-TW&world=4');
  await expectWorldShown(page, 4);
  await expect(worldNote(page)).toHaveText('再拿 1 顆星解鎖');

  // ?unlock=all：空的存檔也每個世界都開著；切分頁後 unlock=all 還在網址上；存檔沒有被寫入。
  await openWithStars(page, [], '/?lang=en&unlock=all');
  for (const world of WORLDS) {
    await expect(tab(page, world)).toHaveAttribute('data-locked', 'false');
  }
  await expect(page.locator('.select-tab-lock')).toHaveCount(0);
  await expect(page.locator('.level-card[data-state="unlocked"]')).toHaveCount(CARD_COUNT);
  await tab(page, 3).click();
  await expectWorldShown(page, 3);
  await expect(worldNote(page)).toHaveCount(0);
  await expectWorldParam(page, '3');
  expect(new URL(page.url()).searchParams.get('unlock')).toBe('all');
  expect(await page.evaluate((key) => window.localStorage.getItem(key), SAVE_KEY)).toBeNull();
});

test('第 3 世界的關回到選關畫面：開在第 3 個分頁，6 關做好、4 格即將推出，那張卡標成目前', async ({ page }) => {
  test.slow();
  await page.goto('/?lang=zh-TW');
  // 第 1 世界 18 顆星：第 3 世界解鎖，第 1 關能點，第 2 關要等第 1 關拿到星。
  await openWithStars(page, [3, 3, 3, 3, 3, 3], '/?lang=zh-TW');
  await tab(page, 3).click();
  await expectWorldShown(page, 3);
  await expect(tab(page, 3)).toHaveAccessibleName('第 3 世界 立體停車場');
  const first = page.locator('.level-card[data-level="w3_l01"]');
  await expect(first).toHaveAttribute('data-state', 'unlocked');
  await expect(first).toBeEnabled();
  await expect(page.locator('.level-card[data-level] .level-card-name')).toHaveText([
    '進場',
    '小車位',
    '死路',
    '柱子後面',
    '上半層',
    '坡道口',
  ]);
  await expect(page.locator('.level-card[data-state="locked"]')).toHaveCount(WORLD_3_LEVELS - 1);
  await expect(page.locator('.level-card[data-state="soon"]')).toHaveCount(CARD_COUNT - WORLD_3_LEVELS);

  // 直接開第 3 世界的關（網址沒有 world）再按 HUD 的「關卡選擇」回來。
  await visitLevelAndReturn(page, '/?level=w3_l01&lang=zh-TW', 'w3_l01');
  await expectWorldParam(page, null);
  await expectWorldShown(page, 3);
  const current = page.locator('.level-card[data-current="true"]');
  await expect(current).toHaveCount(1);
  await expect(current).toHaveAttribute('data-level', 'w3_l01');
  await expect(current.locator('.level-card-badge')).toHaveText('目前');
});

test('?world=N 開在那一頁，無效的值當作沒給；重新整理留在同一頁；從關卡回來開在那一關的世界，?world= 優先', async ({
  page,
}) => {
  test.slow();
  const current = page.locator('.level-card[data-current="true"]');

  // 有效的 ?world=：開在那一頁，網址不動。
  await page.goto('/?lang=en&world=3');
  await expectWorldShown(page, 3);
  await expect(worldNote(page)).toHaveText('Earn 18 more stars to unlock');
  await expectWorldParam(page, '3');

  // 沒有這個世界、不是數字：第 1 世界。
  for (const value of ['5', 'abc']) {
    await page.goto(`/?lang=en&world=${value}`);
    await expectWorldShown(page, 1);
    await expectWorldParam(page, value);
  }

  // 切到第 2 個分頁後重新整理：還在第 2 個分頁。
  await tab(page, 2).click();
  await expectWorldShown(page, 2);
  await expectWorldParam(page, '2');
  await page.reload();
  await expectWorldShown(page, 2);

  // 剛才看的是第 2 世界；直接開第 1 世界的關（網址沒有 world）再回來：開在那一關的世界，那張卡標成目前。
  await visitLevelAndReturn(page, '/?level=w1_l03&lang=en', 'w1_l03');
  await expectWorldParam(page, null);
  await expectWorldShown(page, 1);
  await expect(current).toHaveCount(1);
  await expect(current).toHaveAttribute('data-level', 'w1_l03');
  await expect(current.locator('.level-card-badge')).toHaveText('Current');

  // 網址帶著有效的 world：它優先。第 4 世界的卡片裡沒有目前的關；切回第 1 世界，標籤還在那張卡上。
  await visitLevelAndReturn(page, '/?level=w1_l03&lang=en&world=4', 'w1_l03');
  await expectWorldParam(page, '4');
  await expectWorldShown(page, 4);
  await expect(current).toHaveCount(0);
  await tab(page, 1).click();
  await expectWorldShown(page, 1);
  await expect(current).toHaveAttribute('data-level', 'w1_l03');
  await expect(current.locator('.level-card-badge')).toBeVisible();

  // 從第 1 世界的卡片進關（網址這時是 world=1）再回來：還是第 1 世界。
  await page.locator('.level-card[data-level="w1_l01"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-level', 'w1_l01');
  await expectWorldParam(page, '1');
  await page.locator('#hud-level-select').click();
  await expect(page.locator('#level-select')).toBeVisible();
  await expectWorldShown(page, 1);
  await expect(current).toHaveAttribute('data-level', 'w1_l01');
});

test('桌機（1280×720，zh-TW）：四個分頁排一列；第 1 世界有星數與「目前」標籤', async ({ page }) => {
  await page.goto('/?lang=zh-TW');
  await openWithStars(page, [3, 2, 3], '/?lang=zh-TW');
  await visitLevelAndReturn(page, '/?level=w1_l04&lang=zh-TW', 'w1_l04');
  await expectWorldShown(page, 1);

  const tabBoxes = await expectTabsLaidOut(page, 1280);
  // 一列四個：上緣都一樣高，由左到右。
  for (const [index, tabBox] of tabBoxes.entries()) {
    expect(tabBox.y).toBe(tabBoxes[0]?.y);
    expect(tabBox.x).toBeGreaterThanOrEqual((tabBoxes[index - 1]?.x ?? -1) + (tabBoxes[index - 1]?.width ?? 0));
  }
  const current = page.locator('.level-card[data-current="true"]');
  await expect(current).toHaveAttribute('data-level', 'w1_l04');
  await expect(current.locator('.level-card-badge')).toHaveText('目前');
  // 8 顆星：第 4 世界還差 2 顆。
  await expect(tab(page, 4)).toHaveAccessibleName('第 4 世界 窄位脫困 再拿 2 顆星解鎖');
  await page.screenshot({ path: `${OUTPUT_DIR}/worlds-desktop-zh.png` });
  await page.screenshot({ path: `${OUTPUT_DIR}/worlds-desktop-zh.jpg`, type: 'jpeg', quality: DELIVERY_JPEG_QUALITY });
});

test.describe('手機直式（412×892）', () => {
  test.use({ viewport: { width: 412, height: 892 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });

  test('四個分頁排成 2 × 2：都在畫面裡、不重疊、沒碰到語言按鈕與「目前」標籤；手指點分頁會切換', async ({
    page,
  }) => {
    await page.goto('/?lang=en');
    await openWithStars(page, [3, 2, 3], '/?lang=en');
    // 第 2 關在右上角那一格，離分頁列最近。
    await visitLevelAndReturn(page, '/?level=w1_l02&lang=en', 'w1_l02');
    await expectWorldShown(page, 1);

    for (const locale of ['en', 'zh-TW'] as const) {
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expect(page.locator('.select-tab-name')).toHaveText([...WORLD_NAMES[locale]]);
      const tabBoxes = await expectTabsLaidOut(page, 412);
      const [first, second, third, fourth] = tabBoxes;
      if (!first || !second || !third || !fourth) {
        throw new Error('分頁不到四個');
      }
      // 2 × 2：1、2 在上排，3、4 在下排，左右對齊。
      expect(second.y).toBe(first.y);
      expect(second.x).toBeGreaterThan(first.x + first.width);
      expect(third.y).toBeGreaterThan(first.y + first.height);
      expect(third.x).toBe(first.x);
      expect(fourth.y).toBe(third.y);
      expect(fourth.x).toBe(second.x);
      // 「目前」標籤在自己的卡片裡，沒碰到任何分頁。
      const badgeBox = await boxOf(page.locator('.level-card[data-current="true"] .level-card-badge'));
      for (const tabBox of tabBoxes) {
        expect(overlaps(badgeBox, tabBox)).toBe(false);
      }
      await page.screenshot({ path: `${OUTPUT_DIR}/worlds-phone-world1-${locale}.png` });
      if (locale === 'en') {
        await page.locator('#select-language').tap();
      }
    }
    await page.locator('#select-language').tap();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');

    // 手指點還鎖著的第 2 世界：打得開，那一行在畫面裡、在分頁列與卡片之間。
    await tab(page, 2).tap();
    await expectWorldShown(page, 2);
    await expect(worldNote(page)).toHaveText('Earn 4 more stars to unlock');
    const tabBoxes = await expectTabsLaidOut(page, 412);
    const noteBox = await boxOf(worldNote(page));
    expect(noteBox.x).toBeGreaterThanOrEqual(0);
    expect(noteBox.x + noteBox.width).toBeLessThanOrEqual(412);
    for (const tabBox of tabBoxes) {
      expect(noteBox.y).toBeGreaterThanOrEqual(tabBox.y + tabBox.height);
    }
    expect(noteBox.y + noteBox.height).toBeLessThanOrEqual((await boxOf(page.locator('.level-card').first())).y);
    await page.screenshot({ path: `${OUTPUT_DIR}/worlds-phone-locked-en.png` });
    await page.screenshot({ path: `${OUTPUT_DIR}/worlds-phone-locked-en.jpg`, type: 'jpeg', quality: DELIVERY_JPEG_QUALITY });

    // 第 4 世界差 2 顆；點回第 1 世界，卡片與標籤都回來。
    await tab(page, 4).tap();
    await expectWorldShown(page, 4);
    await expect(worldNote(page)).toHaveText('Earn 2 more stars to unlock');
    await tab(page, 1).tap();
    await expectWorldShown(page, 1);
    await expect(page.locator('.level-card[data-current="true"]')).toHaveAttribute('data-level', 'w1_l02');
  });
});

test.describe('手機橫式（892×412）', () => {
  test.use({ viewport: { width: 892, height: 412 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });

  test('四個分頁排一列：都在畫面裡、不重疊、沒碰到語言按鈕，兩種語言都放得下', async ({ page }) => {
    await page.goto('/?lang=en&world=4');
    await expectWorldShown(page, 4);

    for (const locale of ['en', 'zh-TW'] as const) {
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expect(page.locator('.select-tab-name')).toHaveText([...WORLD_NAMES[locale]]);
      const tabBoxes = await expectTabsLaidOut(page, 892);
      for (const tabBox of tabBoxes) {
        expect(tabBox.y).toBe(tabBoxes[0]?.y);
        // 整排分頁不必捲動就看得到。
        expect(tabBox.y + tabBox.height).toBeLessThanOrEqual(412);
      }
      await expect(worldNote(page)).toBeVisible();
      await page.screenshot({ path: `${OUTPUT_DIR}/worlds-landscape-locked-${locale}.png` });
      if (locale === 'en') {
        await page.locator('#select-language').tap();
      }
    }
  });
});
