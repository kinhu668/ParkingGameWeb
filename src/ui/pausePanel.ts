// 暫停面板（預設 Esc）：繼續／重來／關卡選擇／設定／靜音。掛在 HUD 的 `#hud-pause` 裡，平常隱藏。
import { t, type TranslationKey } from '../core/i18n';
import type { AudioSettings } from '../core/save';
import { fillTemplate } from './controlsPanel';
import type { UiBuilder } from './dom';
import type { LevelActions } from './results';
import type { AudioAccess } from './settingsPanel';

/** 靜音鈕上的字：寫的是「按下去會做的事」（還沒靜音時是「靜音」）。 */
export function muteLabelKey(audio: AudioSettings): TranslationKey {
  return audio.muted ? 'audio.unmute' : 'audio.mute';
}

export interface PausePanel {
  /** 顯示或收起面板。 */
  setVisible(visible: boolean): void;
  /** 靜音或語言變了之後呼叫：靜音鈕照現況重畫。 */
  refreshAudio(): void;
}

/**
 * 在 root 裡建立暫停面板（一開始隱藏）。文字由 ui.refreshTexts 填。
 * @param resume 按「繼續」要做的事
 * @param openSettings 按「設定」要做的事
 * @param pauseKeys 目前綁在「暫停」上的鍵（提示文字用）
 * @param audio 音量與靜音的存取（改了之後由擁有者呼叫 refreshAudio）
 */
export function createPausePanel(
  ui: UiBuilder,
  root: HTMLElement,
  actions: LevelActions,
  resume: () => void,
  openSettings: () => void,
  pauseKeys: () => string,
  audio: AudioAccess,
): PausePanel {
  const overlay = ui.element('div', 'hud-status hud-pause', root);
  overlay.id = 'hud-pause';
  overlay.setAttribute('role', 'dialog');
  overlay.hidden = true;
  const panel = ui.element('div', 'hud-panel hud-status-panel', overlay);
  ui.translatedElement('div', 'hud-status-title', panel, 'pause.title');
  const buttons = ui.element('div', 'panel-actions', panel);
  ui.button('pause-resume', 'panel-button panel-button-primary', buttons, 'pause.resume', resume);
  ui.button('pause-retry', 'panel-button', buttons, 'result.retry', actions.restart);
  ui.button('pause-select', 'panel-button', buttons, 'result.levelSelect', actions.levelSelect);
  const more = ui.element('div', 'panel-actions', panel);
  ui.button('pause-settings', 'panel-button', more, 'settings.title', openSettings);
  const mute = ui.plainButton('pause-mute', 'panel-button', more);
  mute.addEventListener('click', () => {
    const current = audio.current();
    audio.change({ ...current, muted: !current.muted });
  });
  ui.translatedElement('div', 'hud-status-hint', panel, 'pause.hint', (text) =>
    fillTemplate(text, { key: pauseKeys() }),
  );

  return {
    setVisible(visible: boolean): void {
      overlay.hidden = !visible;
    },
    refreshAudio(): void {
      const text = t(muteLabelKey(audio.current()));
      mute.textContent = text;
      mute.setAttribute('aria-label', text);
    },
  };
}
