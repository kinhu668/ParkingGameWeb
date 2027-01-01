// 結算面板：停妥（成功）或失敗後顯示。成功有星數、總分、每一項拿幾分與一排挑戰打鉤，失敗有原因；
// 兩者都列出時間、角度誤差、把數與碰撞，以及下一關／重來／關卡選擇的按鈕。掛在 HUD 的 `#hud-status` 裡；還在開的時候整塊隱藏。
import { onLocaleChange, t, type TranslationKey } from '../core/i18n';
import { challengesForLayout, sessionChallenges, type ChallengeId } from '../level/challenges';
import { angleErrorRad } from '../level/parkingJudge';
import { MAX_POINTS, offCenterIn, sessionPoints, totalPoints, type PointsId, type PointsItem } from '../level/points';
import { UNLIMITED_RULES, stepsToSeconds, type FailReason } from '../level/scoring';
import type { Session } from '../level/session';
import { fillTemplate, keysText } from './controlsPanel';
import type { UiBuilder } from './dom';
import { formatAngleDeg, formatCollisions, formatPoints, formatStars, formatTime } from './format';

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

/** 每一項分數的名稱與數字的 id，依顯示順序。 */
const ITEMS: readonly { readonly id: PointsId; readonly label: TranslationKey; readonly valueId: string }[] = [
  { id: 'finish', label: 'result.finish', valueId: 'result-finish' },
  { id: 'time', label: 'result.time', valueId: 'result-time' },
  { id: 'straight', label: 'result.angle', valueId: 'result-angle' },
  { id: 'centered', label: 'result.centered', valueId: 'result-center' },
  { id: 'moves', label: 'result.moves', valueId: 'result-moves' },
  { id: 'hits', label: 'result.collisions', valueId: 'result-collisions' },
];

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

/** 算挑戰與分數要用到、但不在一局裡的資料。 */
export interface ResultContext {
  /** 這一關「N 秒內」的 N（秒）；這麼快也是時間的滿分。 */
  readonly timeS: number;
  /** 存檔裡這一關曾經拿過的挑戰 id（讀當下的存檔）；原型關不存檔，永遠是空的。 */
  readonly best: () => readonly string[];
  /** 這一關開幾把以內是滿分。 */
  readonly parMoves: number;
  /** 這一局之前的最高分；沒有分數的紀錄是 undefined。 */
  readonly previousPoints: () => number | undefined;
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
  /** 車中心離車位中心幾英寸（整數）；開出去的關與失敗的一局是 null（不顯示那一列）。 */
  readonly offCenter: number | null;
  /** 這一局開了幾把與滿分的門檻。 */
  readonly moves: { readonly count: number; readonly target: number };
  /** 每一項拿幾分；失敗的一局沒有分數，是空的。 */
  readonly points: readonly PointsItem[];
  /** 這一局之前的最高分；沒有就是 undefined。 */
  readonly previousPoints: number | undefined;
  /** 這一關的挑戰（依顯示順序）與各自的狀態；失敗的一局沒有挑戰，是空的。 */
  readonly challenges: readonly ChallengeCheck[];
  /** 「N 秒內」的 N（秒），填進那一項的名稱。 */
  readonly challengeTimeS: number;
}

/** 停妥的一局：這個車位的每一項挑戰是這一局拿到、以前拿過，還是都沒有。失敗的一局是空的。 */
function challengeChecks(session: Session, context: ResultContext): readonly ChallengeCheck[] {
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
export function resultReadout(session: Session, context: ResultContext): ResultReadout | null {
  // 新手教學沒有成績：停好了由說明卡接手。
  if (session.layout.practice !== undefined || (session.status !== 'parked' && session.status !== 'failed')) {
    return null;
  }
  const rules = session.layout.rules ?? UNLIMITED_RULES;
  const { result } = session;
  const exit = session.layout.goal === 'exit';
  return {
    outcome: session.status,
    stars: result?.stars ?? null,
    failReason: session.failReason,
    challenges: challengeChecks(session, context),
    challengeTimeS: context.timeS,
    time: formatTime(stepsToSeconds(result?.timeSteps ?? session.elapsedSteps)),
    collisions: formatCollisions(result?.collisions ?? session.collisions, rules.maxCollisions),
    angle: exit
      ? null
      : formatAngleDeg(result?.angleErrorRad ?? angleErrorRad(session.vehicle, session.layout.spot)),
    exit,
    offCenter: exit || result === null ? null : Math.round(offCenterIn(session)),
    moves: { count: session.moves, target: context.parMoves },
    points: sessionPoints(session, context.timeS, context.parMoves),
    previousPoints: context.previousPoints(),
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
 * `#result-points[data-points]` 是總分，`.result-row[data-item]` 每一項一列（`data-points` 是那一項的分數），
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

  // 總分與最高分：只有成功時顯示。
  const scoreLine = ui.element('div', 'result-score', panel);
  const scoreValue = ui.element('span', 'result-points', scoreLine);
  scoreValue.id = 'result-points';
  ui.translatedElement('span', 'result-points-max', scoreLine, 'result.pointsMax', (text) =>
    fillTemplate(text, { max: formatPoints(MAX_POINTS) }),
  );
  const record = ui.element('div', 'result-record', panel);
  record.id = 'result-record';

  // 每一項一列：名稱、這一局的數字、長條、幾分。失敗的一局只有名稱與數字。
  const rows = ui.element('dl', 'result-rows', panel);
  const itemRows = ITEMS.map(({ id, label, valueId }) => {
    const row = ui.element('div', 'result-row', rows);
    row.dataset.item = id;
    ui.translatedElement('dt', 'result-label', row, label);
    const value = ui.element('dd', 'result-value', row);
    value.id = valueId;
    const bar = ui.element('dd', 'result-bar', row);
    bar.setAttribute('aria-hidden', 'true');
    return { id, row, value, fill: ui.element('span', 'result-bar-fill', bar), earned: ui.element('dd', 'result-earned', row) };
  });

  // 挑戰打鉤：數字下面一排，只有成功時顯示。
  const challengeList = ui.element('ul', 'result-challenges', panel);
  challengeList.id = 'result-challenges';
  // 樣式拿掉了項目符號，有些瀏覽器會連清單的語意一起拿掉；明確標回來。
  challengeList.setAttribute('role', 'list');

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
      moves: String(shown?.moves.target ?? ''),
    });
    item.append(box, text);
    return item;
  }

  /** 總分，下面一行是「新紀錄」與多了幾分，或是還沒打破的最高分。 */
  function renderScore({ outcome, points, previousPoints: previous }: ResultReadout): void {
    const total = totalPoints(points);
    scoreLine.hidden = outcome !== 'parked';
    record.hidden = scoreLine.hidden;
    scoreValue.textContent = formatPoints(total);
    scoreValue.dataset.points = String(total);
    const isBest = previous === undefined || total > previous;
    record.dataset.best = String(isBest);
    const badge = document.createElement('span');
    badge.className = 'result-new';
    badge.textContent = t('result.newBest');
    const note =
      previous === undefined
        ? ''
        : isBest
          ? fillTemplate(t('result.gained'), { points: formatPoints(total - previous) })
          : fillTemplate(t('result.best'), { points: formatPoints(previous) });
    record.replaceChildren(...(isBest ? [badge, note] : [note]));
  }

  /** 每一項：這一局的數字與分數。沒有數字也沒有分數的項目（開出去的關沒有角度）整列收起來。 */
  function renderItems({ time, angle, offCenter, moves, collisions, points }: ResultReadout): void {
    const values: Readonly<Record<PointsId, string | null>> = {
      finish: '',
      time,
      straight: angle,
      centered: offCenter === null ? null : fillTemplate(t('result.inches'), { inches: String(offCenter) }),
      moves: fillTemplate(t('result.movesValue'), { moves: String(moves.count), target: String(moves.target) }),
      hits: collisions,
    };
    for (const { id, row, value, fill, earned } of itemRows) {
      const item = points.find((each) => each.id === id);
      row.hidden = values[id] === null || (id === 'finish' && item === undefined);
      value.textContent = values[id];
      fill.style.width = `${item === undefined ? 0 : (item.earned / item.max) * 100}%`;
      earned.textContent = item === undefined ? '' : formatPoints(item.earned);
      row.dataset.points = String(item?.earned ?? '');
    }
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
    renderScore(shown);
    renderItems(shown);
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
