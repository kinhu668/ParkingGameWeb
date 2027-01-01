// 疊在畫布上的 HTML HUD：車速（mph）、倒數計時、碰撞次數、檔位、角度誤差（exit 關是「開出去」與指向出口的箭頭）、
// 「車位在後方」的提示、簡要操作說明、
// 語言切換按鈕、關卡選擇按鈕、快速靜音鈕、目前鏡頭名稱、結算面板（results.ts）、暫停面板（pausePanel.ts）、設定頁（settingsPanel.ts）、
// 按鍵設定面板（controlsPanel.ts）。操作說明列的是目前的按鍵綁定，不寫死。
// 所有文字都走翻譯鍵；語言切換時就地更新，不重新載入頁面。
import type { GameCameraView } from '../core/cameraView';
import type { ControlAction, ControlBindings } from '../core/controls';
import type { TouchControlId } from '../core/touchLayout';
import { onLocaleChange, t, type TranslationKey } from '../core/i18n';
import { spotBehindHint } from '../core/spotHint';
import {
  targetPointer,
  targetScreenBearingRad,
  type TargetPointer,
  type TargetView,
} from '../core/targetPointer';
import { SLOPE_RULES } from '../core/gameConfig';
import { forward } from '../core/heading';
import { degToRad, mphPerSToMps2, mpsToMph, radToDeg } from '../core/units';
import type { HitWarning, HitWarningLook } from '../level/hitWarning';
import { alignedInSpot, angleErrorRad } from '../level/parkingJudge';
import { UNLIMITED_RULES, stepsToSeconds, type FailReason } from '../level/scoring';
import type { Session, SessionLayout } from '../level/session';
import { slopeAccelMps2 } from '../level/terrain';
import { TOWER_SIGN, towerWord, type TowerWord } from '../level/towerSign';
import type { Gear } from '../vehicle/gearbox';
import { createControlsPanel, keyText, keysText, type ControlsAccess } from './controlsPanel';
import { createUiBuilder } from './dom';
import { GEAR_LABELS, formatAngleDeg, formatCollisions, formatTime } from './format';
import { createPausePanel, muteLabelKey } from './pausePanel';
import {
  createResultsPanel,
  resultReadout,
  type ResultContext,
  type LevelActions,
} from './results';
import { createSettingsPanel, type AudioAccess, type SettingsAccess } from './settingsPanel';

// 這幾個函式搬到共用的檔案了；這裡照舊匯出，既有的呼叫端與測試不必改。
export { otherLocale } from './dom';
export { formatAngleDeg, formatCollisions } from './format';

/** 車速顯示到小數第幾位；停車判定門檻是 0.5 mph，整數不夠看。 */
const SPEED_DECIMALS = 1;

/** 剩餘時間低於這個秒數，倒數會變色提醒。 */
const LOW_TIME_SECONDS = 10;

/** 鏡頭名稱出現後多久完全淡出（毫秒），以及其中維持不透明的比例。 */
const CAMERA_LABEL_FADE_MS = 2600;
const CAMERA_LABEL_HOLD_FRACTION = 0.65;

/** 鏡頭模式 → 名稱的翻譯鍵；少列一個模式會編譯失敗。 */
const CAMERA_VIEW_LABELS: Readonly<Record<GameCameraView, TranslationKey>> = {
  chase_near: 'camera.chase_near',
  chase_far: 'camera.chase_far',
  hood: 'camera.hood',
  cockpit: 'camera.cockpit',
  top: 'camera.top',
};

/**
 * 操作說明的每一列：動作名稱 + 要列出哪些動作的鍵。
 * 一列有兩個動作（左右轉）時各列主要鍵；只有一個動作時列出它全部的鍵。
 */
const CONTROL_ROWS: readonly {
  /** 螢幕操作層上同一件事的控制項（新手教學框這一列用）。 */
  readonly control: TouchControlId;
  readonly actions: readonly ControlAction[];
  readonly label: TranslationKey;
}[] = [
  { control: 'gas', actions: ['throttle'], label: 'hud.controlThrottle' },
  { control: 'wheel', actions: ['steerLeft', 'steerRight'], label: 'hud.controlSteer' },
  { control: 'brake', actions: ['brake'], label: 'hud.controlBrake' },
  { control: 'gear', actions: ['gearToggle'], label: 'hud.controlGear' },
  { control: 'restart', actions: ['restart'], label: 'hud.controlRestart' },
  { control: 'camera', actions: ['toggleCamera'], label: 'hud.controlCamera' },
  { control: 'pause', actions: ['pause'], label: 'hud.controlPause' },
];

/** 操作說明某一列要畫的鍵帽：哪個動作的哪個鍵。 */
export function controlRowKeys(
  bindings: ControlBindings,
  actions: readonly ControlAction[],
): readonly { readonly action: ControlAction; readonly code: string }[] {
  const perAction = actions.length > 1 ? 1 : Infinity;
  return actions.flatMap((action) =>
    bindings[action].slice(0, perAction).map((code) => ({ action, code })),
  );
}

/** 這個鏡頭模式的名稱翻譯鍵。 */
export function cameraViewLabelKey(view: GameCameraView): TranslationKey {
  return CAMERA_VIEW_LABELS[view];
}

/** 車速文字：m/s 換成 mph 的絕對值（倒車也顯示正數），固定小數位。 */
export function formatSpeedMph(speedMps: number): string {
  return Math.abs(mpsToMph(speedMps)).toFixed(SPEED_DECIMALS);
}

/** HUD 每幀要顯示的內容（已經換成文字，方便比對有沒有變）。 */
export interface HudReadout {
  readonly speed: string;
  /** 倒數：剩餘時間 `m:ss.s`；還沒開始計時就是整個時間上限。 */
  readonly time: string;
  /** 剩餘時間是否偏低。 */
  readonly lowTime: boolean;
  readonly collisions: string;
  /** 車頭與車位的夾角；exit 關不看角度，是 null（那一格改顯示「開出去」）。 */
  readonly angle: string | null;
  /** 狀態面板：null = 不顯示（還在開）。 */
  readonly outcome: 'parked' | 'failed' | null;
  /** 停妥的星數；其他時候是 null。 */
  readonly stars: number | null;
  readonly failReason: FailReason | null;
}

/** 由一局的現況算出 HUD 要顯示的內容。 */
export function hudReadout(session: Session): HudReadout {
  const rules = session.layout.rules ?? UNLIMITED_RULES;
  const remainingS = stepsToSeconds(Math.max(rules.timeLimitSteps - session.elapsedSteps, 0));
  return {
    speed: formatSpeedMph(session.vehicle.speedMps),
    time: formatTime(remainingS),
    lowTime: remainingS < LOW_TIME_SECONDS,
    collisions: formatCollisions(session.collisions, rules.maxCollisions),
    angle:
      session.layout.goal === 'exit'
        ? null
        : formatAngleDeg(angleErrorRad(session.vehicle, session.layout.spot)),
    outcome: session.status === 'parked' || session.status === 'failed' ? session.status : null,
    stars: session.result?.stars ?? null,
    failReason: session.failReason,
  };
}

/** HUD 的坡度那一格。 */
export interface GradeReadout {
  /** 沿車頭方向的坡度：`↑ 18%` 上坡、`↓ 8%` 下坡、`0%` 車身橫在坡上。 */
  readonly text: string;
  /** 放開踏板會不會溜。 */
  readonly rolls: boolean;
}

/** 車現在這個方向的坡度；平地的關沒有，是 null。 */
export function gradeReadout(session: Session): GradeReadout | null {
  const { terrain } = session.layout;
  if (terrain === undefined) {
    return null;
  }
  const { x, z, headingRad } = session.vehicle;
  const ahead = forward(headingRad);
  const gradient = terrain.gradientAt(x, z);
  const percent = Math.round((gradient.x * ahead.x + gradient.z * ahead.z) * 100);
  const arrow = percent === 0 ? '' : percent > 0 ? '↑ ' : '↓ ';
  return {
    text: `${arrow}${Math.abs(percent)}%`,
    rolls:
      Math.abs(slopeAccelMps2(terrain, x, z, headingRad)) >
      mphPerSToMps2(SLOPE_RULES.holdingMphPerS),
  };
}

/** 車剛開到不能去的地方、被擋下來（Session.limitUntil）：要不要說「車不能開到那裡」。 */
export function limitHintVisible(session: Session): boolean {
  return session.status === 'driving' && session.stepCount < session.limitUntil;
}

/**
 * 坡上路邊停車的提示（停妥時方向盤要按住哪一邊）：車已經擺正在車位裡才顯示，
 * 太早顯示的話，還在倒車入位的人會跟著打錯邊。回傳前輪是不是已經打夠了；不顯示是 null。
 */
export function curbHint(session: Session): { readonly turned: boolean } | null {
  const { curbSteer, spot } = session.layout;
  if (
    curbSteer === undefined ||
    session.status !== 'driving' ||
    !alignedInSpot(session.vehicle, spot)
  ) {
    return null;
  }
  return {
    turned: session.vehicle.steerRad * curbSteer >= degToRad(SLOPE_RULES.curbMinSteerDeg),
  };
}

/** 停車塔的字幕燈現在說什麼：開到塔前面才在畫面上說出它的意思；不顯示是 null。shown：上一幀說的。 */
export function towerReadout(session: Session, shown: TowerWord | null): TowerWord | null {
  return session.status === 'driving' ? towerWord(session.vehicle, session.layout.spot, shown) : null;
}

/**
 * 「車位在後方」的提示要不要顯示：這一局還在進行、掛著前進檔，而且車位在車的後方（core/spotHint.ts）。
 * @param shown 上一幀有沒有在顯示（方位在門檻附近時維持原狀）
 */
export function spotHintVisible(session: Session, gear: Gear, shown: boolean): boolean {
  const running = session.status === 'ready' || session.status === 'driving';
  return running && gear === 'forward' && spotBehindHint(session.vehicle, session.layout.spot, shown);
}

/**
 * 車位方向指標要顯示什麼：這一局還在進行、掛著前進檔，而且車位離得遠或不在畫面裡才有（core/targetPointer.ts）；
 * 不顯示是 null。掛倒檔時不顯示：倒車輔助層的上排小畫面就在它的位置，而且已經在看後面了。
 * @param view 鏡頭的朝向與車位在畫面上的位置（render/gameCamera.ts 的 targetView）
 * @param shown 上一幀有沒有在顯示（在門檻附近時維持原狀）
 */
export function targetPointerReadout(
  session: Session,
  gear: Gear,
  view: TargetView,
  shown: boolean,
): TargetPointer | null {
  const running = session.status === 'ready' || session.status === 'driving';
  return running && gear === 'forward'
    ? targetPointer(session.vehicle, session.layout.spot, view, shown)
    : null;
}

export interface Hud {
  /**
   * 每幀呼叫；顯示的文字有變才動 DOM。
   * 停妥或失敗時顯示結算面板（星數或原因、時間、碰撞、角度誤差、按鈕），重來後收起來。
   * @param session 這一局的現況
   * @param gear 目前的檔位（main.ts 每幀算好）
   * @param view 鏡頭的朝向與車位在畫面上的位置（車位方向指標用）
   */
  update(session: Session, gear: Gear, view: TargetView): void;
  /**
   * 顯示目前的鏡頭名稱（進場與每次切換時呼叫）：短暫出現後淡出。
   * 淡出只是看不見，`#hud-camera` 的文字與 `data-view` 一直留著。
   */
  showCameraView(view: GameCameraView): void;
  /**
   * 畫面中央的「撞到 +N」（計入碰撞時 main.ts 算好要不要顯示、多大多亮）；null = 不顯示。
   * 只是疊在畫面上的字，不擋任何操作。
   */
  showHitWarning(warning: HitWarning | null, look: HitWarningLook | null): void;
  /** 顯示或收起暫停面板；解除暫停時設定頁與按鍵設定也一併收起。 */
  setPaused(paused: boolean): void;
  /** 設定頁或按鍵設定面板是不是開著；開著的時候遊戲鍵不作用。 */
  menuOpen(): boolean;
  /** 從標題畫面打開設定頁。 */
  openSettings(): void;
  /** 靜音鈕按一下。 */
  toggleMute(): void;
  /** 收起最上面那一層（按鍵設定 → 設定頁 → 暫停面板）。 */
  closeMenu(): void;
  /** 按鍵綁定變了之後呼叫：操作說明、面板上的提示與按鍵設定面板照新的綁定重畫。 */
  refreshBindings(): void;
}

/**
 * 在 root 裡建立 HUD，並訂閱語言切換。
 * @param actions 結算與暫停面板、關卡選擇按鈕要做的事
 * @param resume 暫停面板按「繼續」要做的事
 * @param controls 按鍵綁定的存取（操作說明、提示文字、按鍵設定面板都用它）
 * @param challenges 這一關「N 秒內」的門檻與存檔裡拿過的挑戰（結算的打鉤用）
 * @param audio 音量與靜音的存取（右上角的靜音鈕、暫停面板與設定頁共用）
 * @param settings 設定頁其他項目的存取
 * @param layout 這一關的配置：exit 關沒有角度那一格，提示與指標說的是「出口」；有坡的關多一格坡度
 * @param towerSign 這一關有停車塔的字幕燈（SitePlan.towerSign）
 */
export function createHud(
  root: HTMLElement,
  actions: LevelActions,
  resume: () => void,
  controls: ControlsAccess,
  challenges: ResultContext,
  audio: AudioAccess,
  settings: SettingsAccess,
  layout: SessionLayout,
  towerSign = false,
): Hud {
  const ui = createUiBuilder();
  const { element, translatedElement } = ui;

  // 車速
  const speedPanel = element('div', 'hud-panel hud-speed', root);
  translatedElement('span', 'hud-speed-label', speedPanel, 'hud.speed');
  const speedValue = element('span', 'hud-speed-value', speedPanel);
  speedValue.id = 'hud-speed';
  translatedElement('span', 'hud-speed-unit', speedPanel, 'hud.speedUnit');

  // 行車資訊：上方置中一排。倒數、碰撞次數、檔位、角度誤差。
  const exiting = layout.goal === 'exit';
  const statsPanel = element('div', 'hud-panel hud-stats', root);
  function stat(id: string, label: TranslationKey): HTMLElement {
    const cell = element('div', 'hud-stat', statsPanel);
    translatedElement('span', 'hud-stat-label', cell, label);
    const value = element('span', 'hud-stat-value', cell);
    value.id = id;
    return value;
  }
  const timeValue = stat('hud-time', 'hud.time');
  const collisionsValue = stat('hud-collisions', 'hud.collisions');
  const gearValue = stat('hud-gear', 'hud.gear');
  // exit 關不看角度：第四格是「目標：開出去」，前面的箭頭一直指向出口（倒車時也在）。
  const angleValue = exiting ? null : stat('hud-angle', 'hud.angle');
  const goalValue = exiting ? stat('hud-goal', 'hud.goal') : null;
  const goalArrow = goalValue === null ? null : element('span', 'hud-target-arrow', goalValue);
  if (goalValue !== null) {
    goalValue.classList.add('hud-goal');
    translatedElement('span', 'hud-goal-text', goalValue, 'hud.driveOut');
  }
  let goalArrowDeg: number | undefined;
  const gradeValue = layout.terrain === undefined ? null : stat('hud-grade', 'hud.grade');

  // 坡上路邊停車：車擺正在車位裡就提示停妥時方向盤要按住哪一邊；打夠了變綠。
  const curbPanel =
    layout.curbSteer === undefined
      ? null
      : translatedElement(
          'div',
          'hud-panel hud-tip',
          root,
          layout.curbSteer === 1 ? 'hud.curbRight' : 'hud.curbLeft',
        );
  if (curbPanel !== null) {
    curbPanel.id = 'hud-curb-hint';
    curbPanel.setAttribute('role', 'status');
    curbPanel.hidden = true;
  }

  // exit 關：倒著過了出口線不算，說一聲要開回來、車頭朝外再出去。
  const nosePanel = exiting ? translatedElement('div', 'hud-panel hud-tip', root, 'hud.exitNoseFirst') : null;
  if (nosePanel !== null) {
    nosePanel.id = 'hud-exit-hint';
    nosePanel.setAttribute('role', 'status');
    nosePanel.hidden = true;
  }

  // 停車塔的字幕燈是日文：左邊是燈上的字，右邊是意思。
  const towerPanel = towerSign ? element('div', 'hud-panel hud-tip hud-tower', root) : null;
  const towerLamp = towerPanel === null ? null : element('span', 'hud-tower-word', towerPanel);
  const towerMeaning = towerPanel === null ? null : element('span', 'hud-tower-meaning', towerPanel);
  let towerShown: TowerWord | null = null;
  function renderTower(): void {
    if (towerPanel !== null && towerLamp !== null && towerMeaning !== null) {
      towerPanel.hidden = towerShown === null;
      if (towerShown !== null) {
        towerPanel.dataset.word = towerShown;
        towerLamp.textContent = TOWER_SIGN[towerShown].text;
        towerLamp.style.color = TOWER_SIGN[towerShown].color;
        towerMeaning.textContent = t(`tower.${towerShown}`);
      }
    }
  }
  if (towerPanel !== null && towerLamp !== null) {
    towerPanel.id = 'hud-tower';
    towerPanel.setAttribute('role', 'status');
    towerLamp.lang = 'ja';
  }

  // 開到不能去的地方：說一聲就收掉。與上面三個同一個位置，這時候先說這個。
  const limitPanel = translatedElement('div', 'hud-panel hud-tip', root, 'hud.limit');
  limitPanel.id = 'hud-limit-hint';
  limitPanel.setAttribute('role', 'status');
  limitPanel.hidden = true;

  // 「車位在後方」：行車資訊下面一行低調的提示。車位在車後方、掛著前進檔（朝前看不到車位）時才顯示；
  // 掛倒檔時倒車輔助層已經在看後面了，不顯示。
  const spotHint = translatedElement(
    'div',
    'hud-panel hud-spot-hint',
    root,
    exiting ? 'hud.exitBehind' : 'hud.spotBehind',
  );
  spotHint.id = 'hud-spot-hint';
  spotHint.setAttribute('role', 'status');
  spotHint.hidden = true;
  let spotHintShown = false;

  // 車位方向指標：提示的下面。箭頭指向車位、旁邊是距離；車位離得遠（隔著幾排車）或不在畫面裡才顯示。
  const pointer = element('div', 'hud-panel hud-target-pointer', root);
  pointer.id = 'hud-target-pointer';
  pointer.hidden = true;
  const pointerArrow = element('span', 'hud-target-arrow', pointer);
  translatedElement(
    'span',
    'hud-target-label',
    pointer,
    exiting ? 'hud.exitPointer' : 'hud.targetPointer',
  );
  // 距離：數字＋單位（單位走語系表，跟時速的單位一樣）。
  const pointerDistance = element('span', 'hud-target-distance', pointer);
  pointerDistance.id = 'hud-target-distance';
  const pointerDistanceValue = element('span', 'hud-target-distance-value', pointerDistance);
  pointerDistance.append(' ');
  translatedElement('span', 'hud-target-distance-unit', pointerDistance, 'hud.distanceUnit');
  let pointerShown: TargetPointer | null = null;

  // 「撞到 +1」：畫面正中央的紅色大字，計入碰撞時短暫出現。放在車位方向指標之後：
  // 指標要緊接在「車位在後方」提示的後面，樣式才會讓它往下讓一行。
  const hitWarning = element('div', 'hud-hit-warning', root);
  hitWarning.id = 'hud-hit-warning';
  hitWarning.setAttribute('role', 'status');
  hitWarning.hidden = true;
  let hitWarningCount = 0;
  function renderHitWarning(): void {
    hitWarning.textContent = t('hud.hitWarning').replace('{count}', String(hitWarningCount));
  }

  // 右上角：語言按鈕（顯示「會切到的語言」的名稱），下面是回關卡選擇的按鈕與快速靜音鈕
  // （手機在公共場合突然響起警報時要能一下關掉）。
  const cornerButtons = element('div', 'hud-corner', root);
  ui.languageButton('hud-language', 'hud-panel hud-button', cornerButtons);
  ui.button(
    'hud-level-select',
    'hud-panel hud-button',
    cornerButtons,
    'result.levelSelect',
    actions.levelSelect,
  );
  const muteButton = ui.plainButton('hud-mute', 'hud-panel hud-button', cornerButtons);
  /** 音量或靜音改了：套用、存檔，靜音鈕、暫停面板與設定頁一起重畫。 */
  const audioAccess: AudioAccess = {
    current: audio.current,
    change(next): void {
      audio.change(next);
      renderAudio();
    },
  };
  function toggleMute(): void {
    const current = audio.current();
    audioAccess.change({ ...current, muted: !current.muted });
  }
  muteButton.addEventListener('click', toggleMute);

  // 操作說明：每列的鍵帽照目前的綁定畫（renderKeys），下面是進入按鍵設定的按鈕。
  const controlsPanel = element('div', 'hud-panel hud-controls', root);
  translatedElement('div', 'hud-controls-title', controlsPanel, 'hud.controls');
  const controlsList = element('dl', 'hud-controls-list', controlsPanel);
  const controlRows = CONTROL_ROWS.map((row) => {
    const caps = element('dt', 'hud-controls-keys', controlsList);
    caps.dataset.control = row.control;
    translatedElement('dd', 'hud-controls-action', controlsList, row.label);
    return { caps, actions: row.actions };
  });
  ui.button('hud-controls-edit', 'hud-controls-edit', controlsPanel, 'hud.controlsEdit', () => {
    controls.hold();
    keysPanel.open();
  });

  // 鏡頭名稱：下方置中。還沒呼叫 showCameraView 之前是空的。
  const cameraLabel = element('div', 'hud-panel hud-camera', root);
  cameraLabel.id = 'hud-camera';
  cameraLabel.setAttribute('role', 'status');
  let shownView: GameCameraView | undefined;
  let cameraLabelFade: Animation | undefined;

  // 結算面板（停妥或失敗才顯示）、暫停面板，從暫停面板打開的設定頁，再從設定頁打開的按鍵設定面板。一次只顯示一層。
  let paused = false;
  let settingsOpen = false;
  const results = createResultsPanel(ui, root, actions, () => controls.current().restart);
  const pausePanel = createPausePanel(
    ui,
    root,
    actions,
    resume,
    openSettings,
    () => keysText(controls.current().pause),
    audioAccess,
  );
  const settingsPanel = createSettingsPanel(
    ui,
    root,
    settings,
    audioAccess,
    () => {
      keysPanel.open();
    },
    closeSettings,
  );
  const keysPanel = createControlsPanel(ui, root, controls, renderTexts, syncPanels);

  /** 上面那一層開著時，下面的先讓開，關掉後再回來。 */
  function syncPanels(): void {
    const covered = keysPanel.isOpen();
    pausePanel.setVisible(paused && !settingsOpen && !covered);
    settingsPanel.setVisible(settingsOpen && !covered);
  }

  function openSettings(): void {
    settingsOpen = true;
    syncPanels();
  }

  function closeSettings(): void {
    settingsOpen = false;
    syncPanels();
  }

  let shown: HudReadout | undefined;
  let shownGear: Gear = 'forward';

  /** 檔位：字母 + 名稱（名稱跟著語言變）。 */
  function renderGear(): void {
    const label = GEAR_LABELS[shownGear];
    gearValue.dataset.gear = shownGear;
    gearValue.textContent = `${label.letter} ${t(label.key)}`;
  }

  /** 操作說明的鍵帽：照目前的綁定重畫（綁定或語言變了都要）。 */
  function renderKeys(): void {
    const bindings = controls.current();
    for (const row of controlRows) {
      row.caps.replaceChildren();
      for (const { action, code } of controlRowKeys(bindings, row.actions)) {
        const cap = element('kbd', 'hud-key', row.caps);
        cap.dataset.action = action;
        cap.textContent = keyText(code);
      }
    }
  }

  /** 靜音鈕上的字是「按下去會做的事」，跟著靜音狀態與語言變；`data-muted` 是現在的狀態。 */
  function renderAudio(): void {
    const current = audio.current();
    const label = t(muteLabelKey(current));
    muteButton.textContent = label;
    muteButton.setAttribute('aria-label', label);
    muteButton.dataset.muted = String(current.muted);
    pausePanel.refreshAudio();
    settingsPanel.refresh();
  }

  function renderTexts(): void {
    ui.refreshTexts();
    renderGear();
    renderKeys();
    renderAudio();
    keysPanel.refresh();
    renderTower();
    if (hitWarningCount > 0) {
      renderHitWarning();
    }
    if (shownView !== undefined) {
      cameraLabel.textContent = t(cameraViewLabelKey(shownView));
    }
  }

  renderTexts();
  onLocaleChange(renderTexts);

  return {
    update(session: Session, gear: Gear, view: TargetView): void {
      const next = hudReadout(session);
      const previous = shown;
      shown = next;
      if (next.speed !== previous?.speed) {
        speedValue.textContent = next.speed;
      }
      if (next.time !== previous?.time) {
        timeValue.textContent = next.time;
      }
      if (next.lowTime !== previous?.lowTime) {
        timeValue.dataset.low = String(next.lowTime);
      }
      if (next.collisions !== previous?.collisions) {
        collisionsValue.textContent = next.collisions;
      }
      if (angleValue !== null && next.angle !== previous?.angle) {
        angleValue.textContent = next.angle;
      }
      if (goalValue !== null && goalArrow !== null) {
        // 轉到整數度，理由與下面的車位方向指標相同。
        const degrees = Math.round(
          radToDeg(targetScreenBearingRad(session.vehicle, session.layout.spot, view)),
        );
        if (degrees !== goalArrowDeg) {
          goalArrowDeg = degrees;
          goalArrow.style.transform = `rotate(${degrees}deg)`;
          goalValue.dataset.angle = String(degrees);
        }
      }
      const grade = gradeReadout(session);
      if (gradeValue !== null && grade !== null) {
        if (grade.text !== gradeValue.textContent) {
          gradeValue.textContent = grade.text;
        }
        const rolls = String(grade.rolls);
        if (rolls !== gradeValue.dataset.rolls) {
          gradeValue.dataset.rolls = rolls;
        }
      }
      const limited = limitHintVisible(session);
      if (limited === limitPanel.hidden) {
        limitPanel.hidden = !limited;
      }
      if (curbPanel !== null) {
        const curb = curbHint(session);
        const hidden = curb === null || limited;
        if (hidden !== curbPanel.hidden) {
          curbPanel.hidden = hidden;
        }
        const turned = String(curb?.turned ?? false);
        if (turned !== curbPanel.dataset.turned) {
          curbPanel.dataset.turned = turned;
        }
      }
      if (nosePanel !== null) {
        const hidden = !session.backedOut || session.status !== 'driving' || limited;
        if (hidden !== nosePanel.hidden) {
          nosePanel.hidden = hidden;
        }
      }
      const towerNow = towerSign && !limited ? towerReadout(session, towerShown) : null;
      if (towerNow !== towerShown) {
        towerShown = towerNow;
        renderTower();
      }
      const hintNow = spotHintVisible(session, gear, spotHintShown);
      if (hintNow !== spotHintShown) {
        spotHintShown = hintNow;
        spotHint.hidden = !hintNow;
      }
      const pointerNow = targetPointerReadout(session, gear, view, pointerShown !== null);
      if ((pointerNow === null) !== (pointerShown === null)) {
        pointer.hidden = pointerNow === null;
      }
      if (pointerNow !== null) {
        // 箭頭轉到整數度：鏡頭微微晃動時不用每一幀都改樣式。
        const degrees = Math.round(radToDeg(pointerNow.angleRad));
        if (pointerShown === null || degrees !== Math.round(radToDeg(pointerShown.angleRad))) {
          pointerArrow.style.transform = `rotate(${degrees}deg)`;
          pointer.dataset.angle = String(degrees);
        }
        if (pointerNow.distanceFt !== pointerShown?.distanceFt) {
          pointerDistanceValue.textContent = String(pointerNow.distanceFt);
        }
      }
      pointerShown = pointerNow;
      if (gear !== shownGear) {
        shownGear = gear;
        renderGear();
      }
      if (
        next.outcome !== previous?.outcome ||
        next.stars !== previous.stars ||
        next.failReason !== previous.failReason
      ) {
        results.show(resultReadout(session, challenges));
      }
    },
    showHitWarning(warning: HitWarning | null, look: HitWarningLook | null): void {
      const count = warning?.count ?? 0;
      if (count !== hitWarningCount) {
        hitWarningCount = count;
        hitWarning.hidden = count === 0 || paused;
        hitWarning.dataset.count = String(count);
        if (count > 0) {
          renderHitWarning();
        }
      }
      if (look !== null) {
        hitWarning.style.opacity = String(Number(look.opacity.toFixed(2)));
        hitWarning.style.transform = `translate(-50%, -50%) scale(${Number(look.scale.toFixed(3))})`;
      }
    },
    setPaused(next: boolean): void {
      paused = next;
      // 暫停時模擬時間不走，「撞到 +N」會停在畫面上：暫停期間先收起來，繼續之後把剩下的時間播完。
      hitWarning.hidden = hitWarningCount === 0 || next;
      if (!next) {
        settingsOpen = false;
        keysPanel.close();
      }
      syncPanels();
    },
    menuOpen: () => settingsOpen || keysPanel.isOpen(),
    openSettings,
    toggleMute,
    closeMenu(): void {
      if (keysPanel.isOpen()) {
        keysPanel.close();
      } else {
        closeSettings();
      }
    },
    refreshBindings: renderTexts,
    showCameraView(view: GameCameraView): void {
      shownView = view;
      cameraLabel.dataset.view = view;
      cameraLabel.textContent = t(cameraViewLabelKey(view));
      settingsPanel.refresh();
      // 重新從不透明開始：先停掉上一次還沒跑完的淡出。
      cameraLabelFade?.cancel();
      cameraLabelFade = cameraLabel.animate(
        [{ opacity: 1 }, { opacity: 1, offset: CAMERA_LABEL_HOLD_FRACTION }, { opacity: 0 }],
        { duration: CAMERA_LABEL_FADE_MS, fill: 'forwards' },
      );
    },
  };
}
