// 設定頁（docs/web-title-plan.md §3）：畫面、聲音、駕駛、語言。掛在 `#settings-panel` 裡，平常隱藏；改了就存，沒有「儲存」鈕。
import type { GameCameraView } from '../core/cameraView';
import { GAME_CAMERA_VIEWS } from '../core/cameraView';
import { getLocale, LOCALES, setLocale, t, type TranslationKey } from '../core/i18n';
import { MAX_VOLUME, type AudioSettings } from '../core/save';
import { QUALITY_LEVELS, type QualityLevel } from '../render/quality';
import { fillTemplate } from './controlsPanel';
import type { UiBuilder } from './dom';

/** 音量、靜音與音樂的存取：HUD 的靜音鈕、暫停面板與設定頁用同一份。 */
export interface AudioAccess {
  current(): AudioSettings;
  /** 玩家改了音量或靜音：立刻套用並存起來。 */
  change(next: AudioSettings): void;
}

/** 其他設定的存取：set… 立刻套用（畫質與開場空拍是下一關）並存起來。 */
export interface SettingsAccess {
  /** 玩家選的畫質；undefined = 自動。 */
  quality(): QualityLevel | undefined;
  /** 這一頁現在用的畫質。 */
  readonly activeQuality: QualityLevel;
  setQuality(level: QualityLevel | undefined): void;
  /** 現在在標題畫面：改了畫質，設定頁一關就生效，不必等下一關。 */
  onTitle(): boolean;
  view(): GameCameraView;
  setView(view: GameCameraView): void;
  intro(): boolean;
  setIntro(on: boolean): void;
  assist(): boolean;
  setAssist(on: boolean): void;
}

/** 拉桿一格是多少音量。 */
const VOLUME_STEP = 5;

/** 拉桿拉到 volume 之後的設定：調高音量會順便取消靜音。 */
export function withVolume(audio: AudioSettings, volume: number): AudioSettings {
  return { ...audio, volume, muted: volume > audio.volume ? false : audio.muted };
}

/** 音量的讀數，例如 `70%`。 */
export function formatVolume(audio: AudioSettings): string {
  return `${audio.volume}%`;
}

/** 畫質下面那行小字：自動時說現在是哪一級；選的和現在用的不一樣，說什麼時候生效。 */
export function qualityNote(chosen: QualityLevel | undefined, active: QualityLevel, onTitle: boolean): string {
  return chosen === undefined
    ? fillTemplate(t('settings.qualityNow'), { level: t(`settings.quality.${active}`) })
    : chosen === active
      ? ''
      : t(onTitle ? 'settings.onDone' : 'settings.nextLevel');
}

export interface SettingsPanel {
  setVisible(visible: boolean): void;
  /** 設定或語言變了之後呼叫：照現況重畫（固定文字由 ui.refreshTexts 填）。 */
  refresh(): void;
}

/**
 * 在 root 裡建立設定頁（一開始隱藏）。
 * @param openControls 按「自訂按鍵」要做的事
 * @param close 按「完成」要做的事
 */
export function createSettingsPanel(
  ui: UiBuilder,
  root: HTMLElement,
  settings: SettingsAccess,
  audio: AudioAccess,
  openControls: () => void,
  close: () => void,
): SettingsPanel {
  const overlay = ui.element('div', 'hud-status settings-overlay', root);
  overlay.id = 'settings-panel';
  overlay.setAttribute('role', 'dialog');
  overlay.hidden = true;
  const panel = ui.element('div', 'hud-panel settings-panel', overlay);
  const head = ui.element('div', 'settings-head', panel);
  ui.translatedElement('div', 'settings-title', head, 'settings.title');
  ui.button('settings-done', 'panel-button panel-button-primary', head, 'controls.done', close);
  const columns = ui.element('div', 'settings-columns', panel);

  /** 每個控制項照現況重畫自己。 */
  const renders: (() => void)[] = [];

  function group(column: HTMLElement, title: TranslationKey): HTMLElement {
    const created = ui.element('section', 'settings-group', column);
    ui.translatedElement('h3', 'settings-group-title', created, title);
    return created;
  }

  /** 一列：左邊名稱（下面可以有一行小字），右邊的控制項由呼叫端接在回傳的元素後面。 */
  function row(parent: HTMLElement, label: TranslationKey, note?: TranslationKey): { row: HTMLElement; name: HTMLElement } {
    const created = ui.element('div', 'settings-row', parent);
    const name = ui.element('div', 'settings-name', created);
    ui.translatedElement('span', 'settings-label', name, label);
    if (note !== undefined) {
      ui.translatedElement('span', 'settings-note', name, note);
    }
    return { row: created, name };
  }

  /** 幾個選一個。 */
  function choice<T extends string>(
    parent: HTMLElement,
    id: string,
    label: TranslationKey,
    options: readonly { readonly value: T; readonly label: TranslationKey }[],
    current: () => T,
    choose: (value: T) => void,
  ): void {
    const segment = ui.element('div', 'settings-segment', parent);
    segment.id = id;
    segment.setAttribute('role', 'group');
    const buttons = options.map((option) => {
      const button = ui.button(`${id}-${option.value}`, 'settings-option', segment, option.label, () => {
        choose(option.value);
        refresh();
      });
      return { value: option.value, button };
    });
    renders.push(() => {
      segment.setAttribute('aria-label', t(label));
      for (const { value, button } of buttons) {
        button.setAttribute('aria-pressed', String(value === current()));
      }
    });
  }

  /** 開關。 */
  function toggle(parent: HTMLElement, id: string, label: TranslationKey, on: () => boolean, change: (on: boolean) => void): void {
    const button = ui.plainButton(id, 'settings-switch', parent);
    button.setAttribute('role', 'switch');
    button.addEventListener('click', () => {
      change(!on());
      refresh();
    });
    renders.push(() => {
      button.setAttribute('aria-label', t(label));
      button.setAttribute('aria-checked', String(on()));
    });
  }

  const left = ui.element('div', 'settings-column', columns);
  const right = ui.element('div', 'settings-column', columns);

  const picture = group(left, 'settings.picture');
  const quality = row(picture, 'settings.quality');
  const note = ui.element('span', 'settings-note', quality.name);
  note.id = 'settings-quality-note';
  choice(
    quality.row,
    'settings-quality',
    'settings.quality',
    (['auto', ...QUALITY_LEVELS] as const).map((value) => ({ value, label: `settings.quality.${value}` as const })),
    () => settings.quality() ?? 'auto',
    (value) => {
      settings.setQuality(value === 'auto' ? undefined : value);
    },
  );
  renders.push(() => {
    note.textContent = qualityNote(settings.quality(), settings.activeQuality, settings.onTitle());
  });
  // 不支援全螢幕的瀏覽器（例如 iPhone）沒有這一列。
  if (document.fullscreenEnabled) {
    toggle(
      row(picture, 'settings.fullscreen', 'settings.fullscreenNote').row,
      'settings-fullscreen',
      'settings.fullscreen',
      () => document.fullscreenElement !== null,
      (on) => {
        // 瀏覽器不答應就維持原樣；真的變了會送 fullscreenchange，那時才重畫。
        void (on ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => undefined);
      },
    );
    document.addEventListener('fullscreenchange', refresh);
  }

  const sound = group(left, 'settings.sound');
  const volume = ui.element('div', 'settings-volume', row(sound, 'audio.volume').row);
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.id = 'settings-volume';
  slider.className = 'settings-slider';
  slider.min = '0';
  slider.max = String(MAX_VOLUME);
  slider.step = String(VOLUME_STEP);
  volume.append(slider);
  const readout = ui.element('span', 'settings-volume-value', volume);
  slider.addEventListener('input', () => {
    audio.change(withVolume(audio.current(), Number(slider.value)));
  });
  // 方向鍵是開車的鍵（core/input.ts 一律 preventDefault）：拉桿有焦點時留給拉桿。
  slider.addEventListener('keydown', (event) => {
    if (event.code.startsWith('Arrow')) {
      event.stopPropagation();
    }
  });
  renders.push(() => {
    const current = audio.current();
    slider.value = String(current.volume);
    slider.style.setProperty('--filled', formatVolume(current));
    slider.setAttribute('aria-label', t('audio.volume'));
    readout.textContent = formatVolume(current);
    readout.dataset.muted = String(current.muted);
  });
  toggle(
    row(sound, 'settings.music').row,
    'settings-music',
    'settings.music',
    () => audio.current().music,
    (music) => {
      audio.change({ ...audio.current(), music });
    },
  );
  // 手機側邊的靜音開關會讓網頁沒有聲音：只在觸控裝置顯示（樣式看 `#hud[data-keys]`）。
  ui.translatedElement('div', 'settings-silent', sound, 'audio.silentHint');

  const driving = group(right, 'settings.driving');
  choice(
    row(driving, 'settings.camera').row,
    'settings-camera',
    'settings.camera',
    GAME_CAMERA_VIEWS.map((value) => ({ value, label: `settings.camera.${value}` as const })),
    settings.view,
    settings.setView,
  );
  toggle(row(driving, 'settings.intro', 'settings.introNote').row, 'settings-intro', 'settings.intro', settings.intro, settings.setIntro);
  toggle(row(driving, 'settings.assist', 'settings.assistNote').row, 'settings-assist', 'settings.assist', settings.assist, settings.setAssist);
  const keys = row(driving, 'settings.keys').row;
  keys.classList.add('settings-keys');
  ui.button('settings-controls', 'panel-button', keys, 'hud.controlsEdit', openControls);

  choice(
    row(group(right, 'settings.language'), 'settings.languageLabel').row,
    'settings-language',
    'settings.language',
    LOCALES.map((value) => ({ value, label: `settings.language.${value}` as const })),
    getLocale,
    setLocale,
  );

  /** 收著的時候不讀設定：HUD 比鏡頭先建立，打開時才一定讀得到。 */
  function refresh(): void {
    if (overlay.hidden) {
      return;
    }
    for (const render of renders) {
      render();
    }
  }

  return {
    setVisible(visible): void {
      overlay.hidden = !visible;
      refresh();
    },
    refresh,
  };
}
