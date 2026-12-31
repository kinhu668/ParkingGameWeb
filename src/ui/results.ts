// 結算面板：停妥（成功）或失敗後顯示。成功有星數與一排挑戰打鉤，失敗有原因；兩者都列出時間、碰撞、角度誤差，
// 有把數門檻的關再多一行「5 把／目標 4 把」，以及下一關／重來／關卡選擇的按鈕。掛在 HUD 的 `#hud-status` 裡；還在開的時候整塊隱藏。
import { onLocaleChange, t, type TranslationKey } from '../core/i18n';
import { challengesForLayout, sessionChallenges, type ChallengeId } from '../level/challenges';
import { angleErrorRad } from '../level/parkingJudge';
import { UNLIMITED_RULES, stepsToSeconds, type FailReason } from '../level/scoring';
import type { Session } from '../level/session';
import { fillTemplate, keysText } from './controlsPanel';
import type { UiBuilder } from './dom';
import { formatAngleDeg, formatCollisions, formatStars, formatTime } from './format';

/** 進下一關的鍵：主鍵盤與數字鍵盤的 Enter。 */
const NEXT_LEVEL_CODES: readonly string[] = ['Enter', 'NumpadEnter'];

/** 失敗原因 → 說明的翻譯鍵；少列一個原因會編譯失敗。 */
const FAIL_REASON_LABELS: Readonly<Record<FailReason, TranslationKey>> = {
  timeout: 'status.failTimeout',
  collisions: 'status.failCollisions',
};

/** 挑戰 → 名稱的翻譯鍵；少列一個挑戰會編譯失敗。「N 秒內」的文字裡有 `{seconds}`，「幾把內完成」的有 `{moves}`。 */
const CHALLENGE_LABELS: Readonly<Record<ChallengeId, TranslationKey>> = {
  time: 'challenge.time',
  no_collisions: 'challenge.noCollisions',
  centered: 'challenge.centered',
  head_in: 'challenge.headIn',
  back_in: 'challenge.backIn',
  clean_exit: 'challenge.cleanExit',
  few_moves: 'challenge.fewMoves',
  curb_wheels: 'challenge.curbWheels',
};

/**
 * 一項挑戰在結算畫面上的狀態：earned = 這一局拿到（實心的勾）；
 * best = 這一局沒拿到、但存檔裡以前拿過（較淡的勾）；none = 還沒拿過（空框）。
 */
export type ChallengeState = 'earned' | 'best' | 'none';

/** 狀態 → 給螢幕閱讀器與提示文字的說明。 */
const CHALLENGE_STATE_LABELS: Readonly<Record<ChallengeState, TranslationKey>> = {
  earned: 'challenge.stateEarned',
  best: 'challenge.stateBest',
  none: 'challenge.stateNone',
};

export interface ChallengeCheck {
  readonly id: ChallengeId;
  readonly state: ChallengeState;
}

/** 算挑戰要用到、但不在一局裡的資料。 */
export interface ChallengeContext {
  /** 這一關「N 秒內」的 N（秒）。 */
  readonly timeS: number;
  /** 存檔裡這一關曾經拿過的挑戰 id（讀當下的存檔）；原型關不存檔，永遠是空的。 */
  readonly best: () => readonly string[];
}

/** 結算面板要顯示的內容（數值已經換成文字）。 */
export interface ResultReadout {
  readonly outcome: 'parked' | 'failed';
  /** 停妥的星數；失敗是 null。 */
  readonly stars: number | null;
  /** 失敗原因；停妥是 null。 */
  readonly failReason: FailReason | null;
  /** 花掉的時間 `m:ss.s`：停妥是成績時間，失敗是到失敗那一步為止。 */
  readonly time: string;
  readonly collisions: string;
  /** 結束當下車頭與合法朝向的夾角（一般車位取較近的那個朝向）。開出去的關不看角度，是 null（不顯示那一列）。 */
  readonly angle: string | null;
  /** 這一關是不是「開出去」的關：標題用「成功脫困／脫困失敗」，不是「停車成功／停車失敗」。 */
  readonly exit: boolean;
  /** 這一局開了幾把與這一關的門檻（有沒有拿到都顯示）；沒有把數門檻的關是 null（不顯示那一行）。 */
  readonly moves: { readonly count: number; readonly target: number } | null;
  /** 這一關的挑戰（依顯示順序）與各自的狀態；失敗的一局沒有挑戰，是空的。 */
  readonly challenges: readonly ChallengeCheck[];
  /** 「N 秒內」的 N（秒），填進那一項的名稱。 */
  readonly challengeTimeS: number;
}

/** 停妥的一局：這個車位的每一項挑戰是這一局拿到、以前拿過，還是都沒有。失敗的一局是空的。 */
function challengeChecks(session: Session, context: ChallengeContext): readonly ChallengeCheck[] {
  if (session.result === null) {
    return [];
  }
  const earned = sessionChallenges(session, context.timeS);
  const best = context.best();
  return challengesForLayout(session.layout).map((id) => ({
    id,
    state: earned.includes(id) ? 'earned' : best.includes(id) ? 'best' : 'none',
  }));
}

/** 由一局的現況算出結算內容；還沒結束（ready、driving）回傳 null。 */
export function resultReadout(session: Session, challenges: ChallengeContext): ResultReadout | null {
  if (session.status !== 'parked' && session.status !== 'failed') {
    return null;
  }
  const rules = session.layout.rules ?? UNLIMITED_RULES;
  const { result } = session;
  const exit = session.layout.goal === 'exit';
  const { maxMoves } = session.layout;
  return {
    outcome: session.status,
    stars: result?.stars ?? null,
    failReason: session.failReason,
    challenges: challengeChecks(session, challenges),
    challengeTimeS: challenges.timeS,
    time: formatTime(stepsToSeconds(result?.timeSteps ?? session.elapsedSteps)),
    collisions: formatCollisions(result?.collisions ?? session.collisions, rules.maxCollisions),
    angle: exit
      ? null
      : formatAngleDeg(result?.angleErrorRad ?? angleErrorRad(session.vehicle, session.layout.spot)),
    exit,
    moves: maxMoves === undefined ? null : { count: session.moves, target: maxMoves },
  };
}

/** 結算與暫停面板上的按鈕要做的事；怎麼做（頁內重來、換網址）由 main.ts 決定。 */
export interface LevelActions {
  /** 重來：留在這一頁，車回起點。 */
  readonly restart: () => void;
  /** 回關卡選擇。 */
  readonly levelSelect: () => void;
  /** 直接進下一關（這個世界玩完了就接到下一個世界）；原型關沒有下一關，是 undefined，不顯示按鈕。 */
  readonly nextLevel: (() => void) | undefined;
}

export interface ResultsPanel {
  /** 顯示這份結算；null = 收起來。內容沒變也可以重複呼叫。 */
  show(readout: ResultReadout | null): void;
}

/**
 * 在 root 裡建立結算面板（一開始隱藏），並訂閱語言切換。
 * `#hud-status[data-status]` 是 parked 或 failed；成功時 `#result-stars[data-stars]` 是星數，
 * `#result-challenges` 裡每一項 `[data-challenge]` 的 `data-state` 是 earned、best 或 none。
 * @param restartCodes 目前綁在「重來」上的鍵
 */
export function createResultsPanel(
  ui: UiBuilder,
  root: HTMLElement,
  actions: LevelActions,
  restartCodes: () => readonly string[],
): ResultsPanel {
  const overlay = ui.element('div', 'hud-status', root);
  overlay.id = 'hud-status';
  overlay.setAttribute('role', 'status');
  overlay.hidden = true;
  const panel = ui.element('div', 'hud-panel hud-status-panel', overlay);
  const title = ui.element('div', 'hud-status-title', panel);
  // 標題下面那一行：成功時是星數、失敗時是原因。
  const detail = ui.element('div', 'hud-status-detail', panel);
  detail.id = 'hud-status-detail';
  const starsText = document.createElement('span');
  starsText.id = 'result-stars';

  // 挑戰打鉤：星星下面一排，只有成功時顯示。
  const challengeList = ui.element('ul', 'result-challenges', panel);
  challengeList.id = 'result-challenges';
  // 樣式拿掉了項目符號，有些瀏覽器會連清單的語意一起拿掉；明確標回來。
  challengeList.setAttribute('role', 'list');

  // 時間、碰撞、角度誤差。
  const rows = ui.element('dl', 'result-rows', panel);
  function row(id: string, label: TranslationKey): { label: HTMLElement; value: HTMLElement } {
    const labelElement = ui.translatedElement('dt', 'result-label', rows, label);
    const value = ui.element('dd', 'result-value', rows);
    value.id = id;
    return { label: labelElement, value };
  }
  const timeValue = row('result-time', 'result.time').value;
  const collisionsValue = row('result-collisions', 'result.collisions').value;
  const angleRow = row('result-angle', 'result.angle');
  // 把數：數字下面自己一行（「5 把／目標 4 把」比其他數字長，排在同一排手機上放不下）。
  const movesLine = ui.element('div', 'result-moves', panel);
  movesLine.id = 'result-moves';

  // 按鈕：下一關只在過關而且真的有下一關時出現。
  const buttons = ui.element('div', 'panel-actions', panel);
  const { nextLevel } = actions;
  const nextButton =
    nextLevel === undefined
      ? undefined
      : ui.button('result-next', 'panel-button panel-button-primary', buttons, 'result.next', nextLevel);
  ui.button('result-retry', 'panel-button', buttons, 'result.retry', actions.restart);
  ui.button('result-select', 'panel-button', buttons, 'result.levelSelect', actions.levelSelect);
  const nextHint =
    nextButton === undefined
      ? undefined
      : ui.translatedElement('div', 'hud-status-hint', panel, 'result.nextHint');
  ui.translatedElement('div', 'hud-status-hint', panel, 'status.restartHint', (text) =>
    fillTemplate(text, { key: keysText(restartCodes()) }),
  );

  let shown: ResultReadout | null = null;

  // 過關後按 Enter 就進下一關，不必拿滑鼠。用 Tab 走到某顆按鈕上時，Enter 是那顆按鈕的；
  // 玩家把 Enter 綁給「重來」時照他的意思。帶修飾鍵的是瀏覽器快捷鍵，按住不放的也不算。
  window.addEventListener('keydown', (event) => {
    if (
      shown?.outcome === 'parked' &&
      NEXT_LEVEL_CODES.includes(event.code) &&
      !restartCodes().includes(event.code) &&
      !(event.target instanceof HTMLButtonElement) &&
      !(event.repeat || event.ctrlKey || event.metaKey || event.altKey)
    ) {
      nextLevel?.();
    }
  });

  /**
   * 一項挑戰：勾選框（樣式看 data-state）＋ 名稱。
   * 勾選框是一張有替代文字的圖（狀態的說明），螢幕閱讀器會唸「狀態、名稱」；滑鼠停在上面也看得到說明。
   */
  function challengeItem(check: ChallengeCheck, seconds: number): HTMLElement {
    const item = document.createElement('li');
    item.className = 'result-challenge';
    item.dataset.challenge = check.id;
    item.dataset.state = check.state;
    const state = t(CHALLENGE_STATE_LABELS[check.state]);
    item.title = state;
    const box = document.createElement('span');
    box.className = 'result-check';
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', state);
    const text = document.createElement('span');
    text.textContent = fillTemplate(t(CHALLENGE_LABELS[check.id]), {
      seconds: String(seconds),
      moves: String(shown?.moves?.target ?? ''),
    });
    item.append(box, text);
    return item;
  }

  function render(): void {
    overlay.hidden = shown === null;
    if (shown === null) {
      delete overlay.dataset.status;
      delete detail.dataset.stars;
      return;
    }
    overlay.dataset.status = shown.outcome;
    const { challenges, challengeTimeS } = shown;
    challengeList.hidden = challenges.length === 0;
    challengeList.setAttribute('aria-label', t('result.challenges'));
    challengeList.replaceChildren(...challenges.map((check) => challengeItem(check, challengeTimeS)));
    if (shown.outcome === 'parked') {
      const stars = shown.stars ?? 0;
      title.textContent = t(shown.exit ? 'status.exited' : 'status.parked');
      starsText.textContent = formatStars(stars);
      starsText.dataset.stars = String(stars);
      detail.replaceChildren(starsText);
      detail.dataset.stars = String(stars);
    } else {
      title.textContent = t(shown.exit ? 'status.exitFailed' : 'status.failed');
      detail.textContent = shown.failReason === null ? '' : t(FAIL_REASON_LABELS[shown.failReason]);
      delete detail.dataset.stars;
    }
    timeValue.textContent = shown.time;
    collisionsValue.textContent = shown.collisions;
    // 開出去的關沒有角度：那一列（名稱與數值）整個收起來。
    angleRow.label.hidden = shown.angle === null;
    angleRow.value.hidden = shown.angle === null;
    angleRow.value.textContent = shown.angle ?? '';
    const { moves } = shown;
    movesLine.hidden = moves === null;
    if (moves === null) {
      movesLine.textContent = '';
    } else {
      movesLine.textContent = fillTemplate(t(moves.count === 1 ? 'result.movesOne' : 'result.moves'), {
        moves: String(moves.count),
        target: String(moves.target),
      });
      movesLine.dataset.moves = String(moves.count);
      movesLine.dataset.target = String(moves.target);
    }
    if (nextButton !== undefined && nextHint !== undefined) {
      nextButton.hidden = shown.outcome !== 'parked';
      nextHint.hidden = nextButton.hidden || restartCodes().includes('Enter');
    }
  }

  onLocaleChange(render);

  return {
    show(readout: ResultReadout | null): void {
      shown = readout;
      render();
    },
  };
}
