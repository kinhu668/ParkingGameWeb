// 關卡選擇畫面：上面一排世界分頁，下面是選到的那個世界每一關一張卡，每張有編號、名稱、星數、最高分、最佳時間；
// 還沒解鎖的顯示鎖頭、不能點。點已解鎖的卡由呼叫端換網址進關。
// 還沒解鎖的世界一樣可以打開分頁：卡片上方寫還差幾顆星，裡面的關都鎖著。
import { isTranslationKey, onLocaleChange, t, type TranslationKey } from '../core/i18n';
import { levelRecord, type SaveData } from '../core/save';
import { WORLDS, worldLevels } from '../level/levelCatalog';
import type { LevelDefinition } from '../level/levelSchema';
import { isUnlocked, isWorldUnlocked, starsToUnlockWorld } from '../level/progress';
import { createUiBuilder, type UiBuilder } from './dom';
import { formatPoints, formatStars, formatTime } from './format';

/** 一張卡的狀態：unlocked = 可以點；locked = 還不能點（前一關還沒過，或它的世界還沒解鎖）。 */
export type LevelCardState = 'unlocked' | 'locked';

/** 一張卡要顯示的內容（純資料）。 */
export interface LevelCardView {
  /** 這個世界的第幾關（從 1 開始）。 */
  readonly number: number;
  readonly id: string;
  readonly state: LevelCardState;
  /** 關卡名稱的翻譯鍵；鍵不在翻譯檔裡是 undefined（改顯示 id）。 */
  readonly nameKey: TranslationKey | undefined;
  /** 最佳星數；沒過關是 0。 */
  readonly stars: number;
  /** 最佳時間（秒）；沒過關是 undefined。 */
  readonly bestTimeS: number | undefined;
  /** 最高分；沒過關、或是加計分之前過的關是 undefined。 */
  readonly points: number | undefined;
  /** 這個分頁正在玩／剛離開的那一關（還鎖著也照標：可能是用 `?level=` 直接進去的）。 */
  readonly current: boolean;
}

/**
 * 由一個世界的關卡（照關卡順序）與存檔算出每張卡的內容。
 * @param unlockAll `?unlock=all`：每一關都可以點
 * @param currentLevelId 這個分頁正在玩／剛離開的關卡 id；第一次來是 undefined（沒有任何一張標成「目前」）
 */
export function levelCards(
  levels: readonly LevelDefinition[],
  save: SaveData,
  unlockAll: boolean,
  currentLevelId?: string,
): readonly LevelCardView[] {
  return levels.map(({ id, nameKey }, index) => {
    const record = levelRecord(save, id);
    return {
      number: index + 1,
      id,
      state: isUnlocked(id, save, unlockAll) ? 'unlocked' : 'locked',
      nameKey: isTranslationKey(nameKey) ? nameKey : undefined,
      stars: record?.stars ?? 0,
      bestTimeS: record?.bestTimeS,
      points: record?.points,
      current: id === currentLevelId,
    };
  });
}

/** 一個世界分頁要顯示的內容（純資料）。 */
export interface WorldTabView {
  /** 世界編號（從 1 開始）。 */
  readonly world: number;
  /** 世界名稱的翻譯鍵（`select.world<編號>`）；翻譯檔裡沒有就是 undefined（分頁上只有「第 N 世界」）。 */
  readonly nameKey: TranslationKey | undefined;
  /** 還差幾顆星才解鎖這個世界；0 = 已經解鎖。 */
  readonly starsToUnlock: number;
  /** 這個世界每一關的卡，照關卡順序。 */
  readonly cards: readonly LevelCardView[];
}

/**
 * 每個世界分頁的內容，依分頁順序（levelCatalog.WORLDS）。
 * @param unlockAll `?unlock=all`：每個世界、每一關都算解鎖
 * @param currentLevelId 這個分頁正在玩／剛離開的關卡 id（那張卡標成「目前」，在哪個世界都一樣）
 */
export function worldTabs(
  save: SaveData,
  unlockAll: boolean,
  currentLevelId?: string,
): readonly WorldTabView[] {
  return WORLDS.map((world) => {
    const nameKey = `select.world${world}`;
    return {
      world,
      nameKey: isTranslationKey(nameKey) ? nameKey : undefined,
      starsToUnlock: isWorldUnlocked(world, save, unlockAll) ? 0 : starsToUnlockWorld(world, save),
      cards: levelCards(worldLevels(world), save, unlockAll, currentLevelId),
    };
  });
}

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

/** 鎖頭圖示（內嵌 SVG；不靠表情符號字型，每台機器畫出來都一樣）。 */
function lockIcon(className: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  const shackle = document.createElementNS(SVG_NAMESPACE, 'path');
  shackle.setAttribute('d', 'M7.5 11V8a4.5 4.5 0 0 1 9 0v3');
  shackle.setAttribute('fill', 'none');
  shackle.setAttribute('stroke', 'currentColor');
  shackle.setAttribute('stroke-width', '2');
  const body = document.createElementNS(SVG_NAMESPACE, 'rect');
  body.setAttribute('x', '5');
  body.setAttribute('y', '11');
  body.setAttribute('width', '14');
  body.setAttribute('height', '10');
  body.setAttribute('rx', '2');
  body.setAttribute('fill', 'currentColor');
  svg.append(shackle, body);
  return svg;
}

/** 「再拿 {stars} 顆星解鎖」的翻譯鍵：英文的 1 顆要用單數，所以 1 顆另有一句。 */
function worldLockedKey(starsToUnlock: number): TranslationKey {
  return starsToUnlock === 1 ? 'select.worldLockedOne' : 'select.worldLocked';
}

/** 把一個世界的卡片建在 grid 裡。世界還鎖著時，鎖著的卡只有鎖頭（「前一關拿到 1 顆星」不是它鎖著的原因）。 */
function addCards(
  ui: UiBuilder,
  grid: HTMLElement,
  view: WorldTabView,
  onPick: (levelId: string) => void,
): void {
  for (const card of view.cards) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'hud-panel level-card';
    button.dataset.state = card.state;
    button.disabled = card.state !== 'unlocked';
    grid.append(button);

    ui.element('span', 'level-card-number', button).textContent = String(card.number);

    button.dataset.level = card.id;
    button.dataset.stars = String(card.stars);
    if (card.current) {
      button.dataset.current = 'true';
      button.setAttribute('aria-current', 'true');
      ui.translatedElement('span', 'level-card-badge', button, 'select.current');
    }
    if (card.nameKey === undefined) {
      ui.element('span', 'level-card-name', button).textContent = card.id;
    } else {
      ui.translatedElement('span', 'level-card-name', button, card.nameKey);
    }

    if (card.state === 'locked') {
      button.append(lockIcon('level-card-lock'));
      if (view.starsToUnlock === 0) {
        ui.translatedElement('span', 'level-card-note', button, 'select.locked');
      }
      continue;
    }

    ui.element('span', 'level-card-stars', button).textContent = formatStars(card.stars);
    const points = ui.element('span', 'level-card-best', button);
    ui.translatedElement('span', 'level-card-best-label', points, 'select.bestPoints');
    ui.element('span', 'level-card-best-value level-card-points', points).textContent =
      card.points === undefined ? '—' : formatPoints(card.points);
    const time = ui.element('span', 'level-card-best', button);
    ui.translatedElement('span', 'level-card-best-label', time, 'select.bestTime');
    // 沒過關的時間顯示成 –:––.–。
    ui.element('span', 'level-card-best-value level-card-time-value', time).textContent = formatTime(
      card.bestTimeS ?? Number.NaN,
    );
    button.addEventListener('click', () => {
      onPick(card.id);
    });
  }
}

/**
 * 在 parent 裡建立關卡選擇畫面（`#level-select`），並訂閱語言切換。
 *
 * 世界分頁：`.select-tabs`（`role="tablist"`）裡每個世界一個 `.select-tab`（`role="tab"`，有 `data-world` 與 `data-locked`）；
 * 選到的那個 `aria-selected="true"`。點分頁就切換；鍵盤照 ARIA tabs 的慣例：Tab 鍵走到選到的分頁，
 * ←／→ 切到前一個／下一個世界（到頭繞回去；按住不放只算一次），Home／End 跳到第一個／最後一個，再按 Tab 進卡片。
 * 卡片區 `#select-panel`（`role="tabpanel"`，`data-world`）一次只放選到的那個世界；
 * 世界還沒解鎖時，卡片上方多一行 `.select-world-note`（還差幾顆星）。
 * 這個世界沒有可以點的卡時，卡片區自己是 Tab 的停駐點（鍵盤與螢幕報讀才到得了那一塊）。
 *
 * 每張卡是 `.level-card`，有 `data-state`、`data-level`（關卡 id）與 `data-stars`。
 * 正在玩／剛離開的那一關多一個 `data-current="true"`、亮色外框與右上角的「目前」標籤（`.level-card-badge`）。
 * @param initialWorld 一進來顯示的世界（不在 worlds 裡就顯示第一個）
 * @param onTitle 按「標題畫面」要做的事
 * @param onPick 點了已解鎖的卡；參數是關卡 id
 * @param onWorldChange 玩家切到另一個世界的分頁；參數是世界編號（一進來顯示的那個不會通知）
 */
export function createLevelSelect(
  parent: HTMLElement,
  worlds: readonly WorldTabView[],
  initialWorld: number,
  onTitle: () => void,
  onPick: (levelId: string) => void,
  onWorldChange: (world: number) => void,
): void {
  const ui = createUiBuilder();
  const root = ui.element('div', 'level-select', parent);
  root.id = 'level-select';

  const corner = ui.element('div', 'select-corner', root);
  ui.button('select-title', 'hud-panel hud-button', corner, 'title.back', onTitle);
  ui.languageButton('select-language', 'hud-panel hud-button', corner);

  const inner = ui.element('main', 'select-inner', root);
  ui.translatedElement('h1', 'select-title', inner, 'select.title');
  const tabList = ui.element('div', 'select-tabs', inner);
  tabList.setAttribute('role', 'tablist');
  const panel = ui.element('div', 'select-panel', inner);
  panel.id = 'select-panel';
  panel.setAttribute('role', 'tabpanel');

  const tabs = worlds.map((view) => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.id = `select-tab-${view.world}`;
    tab.className = 'hud-panel select-tab';
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    tab.dataset.world = String(view.world);
    tab.dataset.locked = String(view.starsToUnlock > 0);
    tabList.append(tab);

    const number = ui.element('span', 'select-tab-number', tab);
    ui.translatedElement('span', 'select-tab-number-text', number, 'select.worldNumber', (text) =>
      text.replace('{number}', String(view.world)),
    );
    if (view.nameKey !== undefined) {
      ui.translatedElement('span', 'select-tab-name', tab, view.nameKey);
    }
    if (view.starsToUnlock > 0) {
      number.append(lockIcon('select-tab-lock'));
      // 畫面上只有鎖頭；螢幕報讀唸得到「再拿 N 顆星解鎖」。
      ui.translatedElement('span', 'select-tab-note', tab, worldLockedKey(view.starsToUnlock), (text) =>
        text.replace('{stars}', String(view.starsToUnlock)),
      );
    }
    tab.addEventListener('click', () => {
      select(view);
    });
    return tab;
  });

  // 卡片區的文字用自己的一份（切分頁就整份換掉），語言切換時與外框的那一份一起重填。
  let panelUi = createUiBuilder();
  let shown: WorldTabView | undefined;

  function show(view: WorldTabView): void {
    shown = view;
    for (const [index, tab] of tabs.entries()) {
      const selected = worlds[index] === view;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    }
    panel.setAttribute('aria-labelledby', `select-tab-${view.world}`);
    panel.dataset.world = String(view.world);
    if (view.cards.some((card) => card.state === 'unlocked')) {
      panel.removeAttribute('tabindex');
    } else {
      panel.tabIndex = 0;
    }
    panel.replaceChildren();
    panelUi = createUiBuilder();
    if (view.starsToUnlock > 0) {
      panelUi.translatedElement('p', 'select-world-note', panel, worldLockedKey(view.starsToUnlock), (text) =>
        text.replace('{stars}', String(view.starsToUnlock)),
      );
    }
    addCards(panelUi, panelUi.element('div', 'select-grid', panel), view, onPick);
    panelUi.refreshTexts();
  }

  function select(view: WorldTabView): void {
    if (view === shown) {
      return;
    }
    show(view);
    onWorldChange(view.world);
  }

  tabList.addEventListener('keydown', (event) => {
    // 組合鍵不是給分頁的（Alt＋←／→ 是瀏覽器的上一頁／下一頁）。
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    const index = shown === undefined ? 0 : worlds.indexOf(shown);
    const last = worlds.length - 1;
    const targets: Readonly<Record<string, number>> = {
      ArrowLeft: index === 0 ? last : index - 1,
      ArrowRight: index === last ? 0 : index + 1,
      Home: 0,
      End: last,
    };
    const target = Object.hasOwn(targets, event.key) ? targets[event.key] : undefined;
    const view = target === undefined ? undefined : worlds[target];
    if (target === undefined || view === undefined) {
      return;
    }
    event.preventDefault();
    // 按住不放只算一次：每切一次就改一次網址，Safari 在 30 秒內改超過 100 次會丟例外。
    if (event.repeat) {
      return;
    }
    select(view);
    tabs[target]?.focus();
  });

  function refreshTexts(): void {
    tabList.setAttribute('aria-label', t('select.worlds'));
    ui.refreshTexts();
    panelUi.refreshTexts();
  }

  const first = worlds.find((view) => view.world === initialWorld) ?? worlds[0];
  if (first !== undefined) {
    show(first);
  }
  refreshTexts();
  onLocaleChange(refreshTexts);
}
