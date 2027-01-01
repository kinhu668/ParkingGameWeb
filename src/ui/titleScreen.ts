// 標題畫面（docs/web-title-plan.md §4）：名字、開始／繼續、選擇關卡、設定、語言、靜音，回來的玩家還有成績。
// 名字和按鈕先出現，後面墊首頁的圖；場景好了圖才淡掉。太早按也可以：記著，準備好就做。
import { isTranslationKey, onLocaleChange, t } from '../core/i18n';
import { keyboardHintsEnabled } from '../core/touchInput';
import { levelNumber } from '../level/levelCatalog';
import type { LevelDefinition } from '../level/levelSchema';
import type { ProgressTotals } from '../level/progress';
import { createUiBuilder } from './dom';
import { formatPoints } from './format';

/** 一關最多幾顆星。 */
const LEVEL_STARS = 3;
/** 按了開始，標題多久淡完（style.css 的 .title 也是這個時間）。 */
const LEAVE_MS = 450;

/** 要等場景好了才做得到的事；太早按的記著，靜音鈕上的字先換。 */
export interface TitleActions {
  start(): void;
  tutorial(): void;
  openSettings(): void;
  toggleMute(): void;
}

export interface TitleScreen {
  /** 場景畫好第一幀了：圖淡掉；先前按過的按鈕現在做。 */
  ready(actions: TitleActions): void;
  /** 設定頁開著時讓開；靜音鈕跟著現況重畫。每幀呼叫。 */
  update(covered: boolean, muted: boolean): void;
  /** 按了開始：把標題最後一幀定格，淡掉之後拿走。要在畫完那一幀之後馬上呼叫。 */
  leave(frame: HTMLCanvasElement): void;
}

/**
 * @param level 按「開始」要進的關
 * @param totals 到目前為止的成績；一關都沒過就是新玩家
 * @param openTutorial 按「新手教學」要換頁的話怎麼做；undefined = 背景就是教學的場地，場景好了直接開始
 * @param openLevels 按「選擇關卡」要做的事（不必等場景）
 */
export function createTitleScreen(
  level: LevelDefinition,
  totals: ProgressTotals,
  muted: boolean,
  openTutorial: (() => void) | undefined,
  openLevels: () => void,
): TitleScreen {
  const ui = createUiBuilder();
  const root = ui.element('main', 'title', document.body);
  root.id = 'title';
  const backdrop = ui.element('div', 'title-backdrop', root);
  ui.element('div', 'title-shade', root);

  let actions: TitleActions | undefined;
  let waitingFor: 'start' | 'tutorial' | 'openSettings' | undefined;
  let waitingMute = false;
  let leaving = false;
  let shownMuted = muted;
  const returning = totals.cleared > 0;

  function request(action: NonNullable<typeof waitingFor>): void {
    if (leaving) {
      return;
    }
    if (actions === undefined) {
      // 已經按了開始，再按設定也照樣開始。
      if (action !== 'openSettings' || waitingFor === undefined) {
        waitingFor = action;
      }
      renderTexts();
    } else {
      actions[action]();
    }
  }

  const corner = ui.element('div', 'title-corner', root);
  ui.languageButton('title-language', 'hud-panel hud-button', corner);
  const mute = ui.plainButton('title-mute', 'hud-panel hud-button', corner);
  mute.addEventListener('click', () => {
    if (actions === undefined) {
      waitingMute = !waitingMute;
      shownMuted = !shownMuted;
      renderMute();
    } else if (!leaving) {
      actions.toggleMute();
    }
  });

  const head = ui.element('header', 'title-head', root);
  ui.translatedElement('h1', 'title-name', head, 'app.name');
  // 中文介面的名字底下再寫一次英文名；英文介面的大字就是它（style.css）。
  const latin = ui.element('p', 'title-latin', head);
  latin.lang = 'en';
  latin.textContent = 'Parking Fun';

  const menu = ui.element('nav', 'title-menu', root);
  const start = ui.plainButton('title-start', 'panel-button panel-button-primary title-start', menu);
  const startLabel = ui.element('span', 'title-start-label', start);
  const startLevel = ui.element('span', 'title-start-level', start);
  start.addEventListener('click', () => {
    request('start');
  });
  const tutorial = ui.plainButton('title-tutorial', 'panel-button title-tutorial', menu);
  tutorial.addEventListener('click', () => {
    if (openTutorial === undefined) {
      request('tutorial');
    } else {
      openTutorial();
    }
  });
  const more = ui.element('div', 'title-more', menu);
  ui.button('title-levels', 'panel-button', more, 'title.levels', openLevels);
  ui.button('title-settings', 'panel-button', more, 'settings.title', () => {
    request('openSettings');
  });
  if (keyboardHintsEnabled(window.matchMedia('(pointer: coarse)').matches)) {
    ui.translatedElement('p', 'title-hint', menu, returning ? 'title.enterContinue' : 'title.enterStart');
  }

  if (returning) {
    const list = ui.element('dl', 'title-totals', menu);
    const total = (id: string, value: string, label: 'title.stars' | 'title.points' | 'title.cleared'): void => {
      const cell = ui.element('div', 'title-total', list);
      ui.translatedElement('dt', 'title-total-label', cell, label);
      const shown = ui.element('dd', 'title-total-value', cell);
      shown.id = id;
      shown.textContent = value;
    };
    total('title-stars', `★ ${totals.stars} / ${totals.levels * LEVEL_STARS}`, 'title.stars');
    total('title-points', formatPoints(totals.points), 'title.points');
    total('title-cleared', `${totals.cleared} / ${totals.levels}`, 'title.cleared');
  }

  function renderMute(): void {
    const text = t(shownMuted ? 'audio.unmute' : 'audio.mute');
    mute.textContent = text;
    mute.setAttribute('aria-label', text);
    mute.dataset.muted = String(shownMuted);
  }

  function renderTexts(): void {
    ui.refreshTexts();
    renderMute();
    const loading = waitingFor === 'start';
    start.setAttribute('aria-busy', String(loading));
    startLabel.textContent = t(loading ? 'title.loading' : returning ? 'title.continue' : 'title.start');
    tutorial.textContent = t(waitingFor === 'tutorial' ? 'title.loading' : 'title.tutorial');
    const name = isTranslationKey(level.nameKey) ? t(level.nameKey) : level.id;
    startLevel.textContent = `${levelNumber(level) ?? ''} ${name}`;
  }
  renderTexts();
  onLocaleChange(renderTexts);

  // 焦點在某一顆按鈕上時，Enter 是按那一顆。
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Enter' && !event.repeat && !root.hidden && !(event.target instanceof HTMLButtonElement)) {
      request('start');
    }
  };
  window.addEventListener('keydown', onKeyDown);

  return {
    ready(next) {
      actions = next;
      root.dataset.ready = 'true';
      const action = waitingFor;
      waitingFor = undefined;
      renderTexts();
      if (waitingMute) {
        next.toggleMute();
      }
      if (action !== undefined) {
        next[action]();
      }
    },
    update(covered, nowMuted) {
      if (covered !== root.hidden) {
        root.hidden = covered;
      }
      if (nowMuted !== shownMuted) {
        shownMuted = nowMuted;
        renderMute();
      }
    },
    leave(frame) {
      leaving = true;
      window.removeEventListener('keydown', onKeyDown);
      const still = document.createElement('canvas');
      still.width = frame.width;
      still.height = frame.height;
      still.getContext('2d')?.drawImage(frame, 0, 0);
      still.className = 'title-still';
      backdrop.replaceWith(still);
      root.dataset.leaving = 'true';
      window.setTimeout(() => {
        root.remove();
      }, LEAVE_MS);
    },
  };
}
