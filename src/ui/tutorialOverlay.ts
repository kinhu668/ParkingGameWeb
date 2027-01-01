// 新手教學的說明卡與黃框（docs/web-title-plan.md §4）。認識畫面時把黃框以外壓暗，卡片上有「下一步」；動手時畫面是亮的，做到就自動往下。
// 有鍵盤的裝置寫玩家自己的按鍵，手機寫按鈕在哪裡。做到了沒在 level/tutorial.ts。
import type { ControlAction, ControlBindings } from '../core/controls';
import { onLocaleChange, t, type TranslationKey } from '../core/i18n';
import { keyboardHintsEnabled } from '../core/touchInput';
import type { TouchControlId } from '../core/touchLayout';
import { TUTORIAL_STEPS, tutorialSection, tutorialStep, type TutorialSection, type TutorialState } from '../level/tutorial';
import { keyText } from './controlsPanel';
import { createUiBuilder } from './dom';

/** 黃框離它框住的東西多遠；圓角多大（style.css 的 .tutorial-frame 也是這個數字）。 */
const FRAME_GAP_PX = 5;
const FRAME_RADIUS_PX = 14;

const SECTION_LABELS: Readonly<Record<TutorialSection, TranslationKey>> = {
  look: 'tutorial.look',
  drive: 'tutorial.drive',
  park: 'tutorial.parkOnce',
};

/** 一步（或倒車那一步的一個階段）的說明。 */
interface Lesson {
  readonly title: TranslationKey;
  /** 手機上的說法；沒有就跟 title 一樣。 */
  readonly touchTitle?: TranslationKey;
  readonly detail?: TranslationKey;
  /** 名稱＋說明，一行一項。 */
  readonly rows?: readonly (readonly [name: TranslationKey, text: TranslationKey])[];
  /** 黃框框住哪些 HUD 元件（選擇器）。 */
  readonly frames?: readonly string[];
  /** 黃框框住哪些控制項；螢幕操作層關著時框操作說明的那一列。 */
  readonly controls?: readonly TouchControlId[];
}

const reverseLessons = (assist: boolean): readonly Lesson[] => [
  { title: 'tutorial.shiftKeys', touchTitle: 'tutorial.shiftTouch', controls: ['gear'] },
  {
    title: 'tutorial.backKeys',
    touchTitle: 'tutorial.backTouch',
    detail: assist ? 'tutorial.backDetail' : 'tutorial.backDetailPlain',
    controls: ['gas'],
  },
  { title: 'tutorial.forwardKeys', touchTitle: 'tutorial.forwardTouch', controls: ['gear'] },
];

const FINISHED: Lesson = { title: 'tutorial.finish', detail: 'tutorial.finishDetail' };

/** @param assist 倒車輔助開著：畫面上有後視鏡和倒車鏡頭 */
function lessonOf(state: TutorialState, assist: boolean): Lesson {
  switch (tutorialStep(state)) {
    case 'stats':
      return {
        title: 'tutorial.stats',
        rows: [
          ['hud.time', 'tutorial.statsTime'],
          ['hud.collisions', 'tutorial.statsHits'],
          ['hud.gear', 'tutorial.statsGear'],
          ['hud.angle', 'tutorial.statsAngle'],
        ],
        frames: ['.hud-stats'],
      };
    case 'speed':
      return { title: 'tutorial.speed', detail: 'tutorial.speedDetail', frames: ['.hud-speed'] };
    case 'target':
      return { title: 'tutorial.target', detail: 'tutorial.targetDetail', frames: ['#hud-target-pointer'] };
    case 'buttons':
      return {
        title: 'tutorial.buttons',
        rows: [
          ['touch.pause', 'tutorial.buttonsPause'],
          ['touch.restart', 'tutorial.buttonsRestart'],
          ['audio.mute', 'tutorial.buttonsMute'],
          ['result.levelSelect', 'tutorial.buttonsLevels'],
        ],
        frames: ['#hud-mute', '#hud-level-select'],
        controls: ['pause', 'restart'],
      };
    case 'gas':
      return { title: 'tutorial.gasKeys', touchTitle: 'tutorial.gasTouch', controls: ['gas'] };
    case 'brake':
      return { title: 'tutorial.brakeKeys', touchTitle: 'tutorial.brakeTouch', controls: ['brake'] };
    case 'steer':
      return { title: 'tutorial.steerKeys', touchTitle: 'tutorial.steerTouch', controls: ['wheel'] };
    case 'reverse':
      return reverseLessons(assist)[state.phase] ?? FINISHED;
    case 'camera':
      return {
        title: 'tutorial.cameraKeys',
        touchTitle: 'tutorial.cameraTouch',
        detail: 'tutorial.cameraDetail',
        controls: ['camera'],
      };
    case 'park':
      return state.phase === 1
        ? { title: 'tutorial.parkFix', touchTitle: 'tutorial.parkFixTouch', detail: 'tutorial.parkFixDetail' }
        : { title: 'tutorial.park', detail: 'tutorial.parkDetail' };
    case undefined:
      return FINISHED;
  }
}

export interface TutorialActions {
  next(): void;
  leave(): void;
  startLevel(): void;
}

export interface TutorialOverlay {
  /**
   * 每一幀：卡片跟著進度換，黃框跟著它框住的東西走。
   * @param bumped 這一步撞到過
   * @param angle 現在的角度誤差：停車那一步寫在卡片上（手機的卡片蓋著行車資訊）
   * @param covered 暫停或設定頁開著：收起來
   */
  update(state: TutorialState, bumped: boolean, angle: string, covered: boolean): void;
  remove(): void;
}

/**
 * @param bindings 現在的按鍵（玩家可能改過，教到一半也可能改）
 * @param assist 倒車輔助現在開著沒有
 */
export function createTutorialOverlay(
  hud: HTMLElement,
  bindings: () => ControlBindings,
  assist: () => boolean,
  actions: TutorialActions,
): TutorialOverlay {
  const keyboard = keyboardHintsEnabled(window.matchMedia('(pointer: coarse)').matches);
  const ui = createUiBuilder();
  const root = ui.element('div', 'tutorial', hud);
  root.id = 'tutorial';
  const dim = ui.element('div', 'tutorial-dim', root);
  const frames = ui.element('div', 'tutorial-frames', root);
  const card = ui.element('section', 'hud-panel tutorial-card', root);
  card.setAttribute('aria-live', 'polite');
  const section = ui.element('span', 'tutorial-section', card);
  const count = ui.element('span', 'tutorial-count', card);
  const title = ui.element('h2', 'tutorial-title', card);
  const body = ui.element('div', 'tutorial-body', card);
  const leave = ui.plainButton('tutorial-leave', 'panel-button', card);
  leave.addEventListener('click', actions.leave);
  const note = ui.element('span', 'tutorial-note', card);
  const primary = ui.plainButton('tutorial-next', 'panel-button panel-button-primary', card);
  let finished = false;
  primary.addEventListener('click', () => {
    if (finished) {
      actions.startLevel();
    } else {
      actions.next();
    }
  });

  let drawn: { readonly state: TutorialState; readonly bumped: boolean; readonly bindings: ControlBindings } | undefined;
  /** 現在框住的元件。 */
  let framed: readonly Element[] = [];
  let drawnFrames = '';
  onLocaleChange(() => {
    drawn = undefined;
  });

  // Enter 就是卡片上的主要按鈕；焦點在某一顆按鈕上時是按那一顆。
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Enter' && !event.repeat && !root.hidden && !primary.hidden && !(event.target instanceof HTMLButtonElement)) {
      primary.click();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  /** 一句話；`{動作}` 換成那個動作的鍵帽：最多兩個鍵，一句裡有好幾個動作就各寫主要鍵。 */
  function sentence(key: TranslationKey): readonly (string | HTMLElement)[] {
    const parts = t(key).split(/\{(\w+)\}/);
    const perAction = parts.length > 3 ? 1 : 2;
    return parts.map((part, index) => {
        if (index % 2 === 0) {
          return part;
        }
        const keys = document.createElement('span');
        keys.className = 'tutorial-keys';
        bindings()[part as ControlAction].slice(0, perAction).forEach((code, slot) => {
          const cap = document.createElement('kbd');
          cap.className = 'hud-key';
          cap.textContent = keyText(code);
          keys.append(...(slot === 0 ? [cap] : [` ${t('tutorial.or')} `, cap]));
        });
        return keys;
      });
  }

  /** 要框的控制項：螢幕操作層開著框那顆鈕，關著框操作說明裡的那一列。 */
  function controlElement(id: TouchControlId): Element | null {
    return hud.querySelector(hud.dataset.touch === 'on' ? `#touch-${id}` : `[data-control='${id}']`);
  }

  function draw(state: TutorialState, bumped: boolean): void {
    const step = tutorialStep(state);
    const part = step === undefined ? undefined : tutorialSection(step);
    const lesson = lessonOf(state, assist());
    finished = step === undefined;
    hud.dataset.tutorial = part ?? 'finished';
    root.dataset.step = step ?? 'finished';
    root.dataset.done = String(state.doneS !== null);
    section.textContent = t(part === undefined ? 'tutorial.finished' : SECTION_LABELS[part]);
    count.textContent = finished ? '' : `${state.step + 1} / ${TUTORIAL_STEPS.length}`;
    title.replaceChildren(...sentence(keyboard ? lesson.title : (lesson.touchTitle ?? lesson.title)));
    body.replaceChildren();
    if (lesson.detail !== undefined) {
      ui.element('p', 'tutorial-detail', body).textContent = t(lesson.detail);
    }
    if (lesson.rows !== undefined) {
      const list = ui.element('dl', 'tutorial-rows', body);
      for (const [name, text] of lesson.rows) {
        ui.element('dt', 'tutorial-row-name', list).textContent = t(name);
        ui.element('dd', 'tutorial-row-text', list).textContent = t(text);
      }
    }
    leave.textContent = t(finished ? 'tutorial.toTitle' : 'tutorial.leave');
    primary.hidden = part === 'drive' || part === 'park';
    primary.textContent = t(finished ? 'tutorial.startLevel' : 'tutorial.next');
    note.hidden = !primary.hidden;
    const noteKey = state.doneS !== null ? 'tutorial.done' : bumped ? 'tutorial.hit' : 'tutorial.auto';
    note.textContent = t(noteKey);
    card.dataset.note = String(!note.hidden && noteKey !== 'tutorial.auto');
    framed = [
      ...(lesson.frames ?? []).map((selector) => hud.querySelector(selector)),
      ...(lesson.controls ?? []).map(controlElement),
    ].filter((element) => element !== null);
  }

  /** 黃框跟著框住的東西（畫面大小、語言、小窗都會移動它）；壓暗的那一層在同樣的位置挖洞。 */
  function placeFrames(): void {
    const boxes = framed
      .map((element) => element.getBoundingClientRect())
      .filter((box) => box.width > 0)
      .map((box) => ({
        x: Math.round(box.x - FRAME_GAP_PX),
        y: Math.round(box.y - FRAME_GAP_PX),
        width: Math.round(box.width + 2 * FRAME_GAP_PX),
        height: Math.round(box.height + 2 * FRAME_GAP_PX),
      }));
    const next = JSON.stringify([boxes, window.innerWidth, window.innerHeight]);
    if (next === drawnFrames) {
      return;
    }
    drawnFrames = next;
    frames.replaceChildren(
      ...boxes.map((box) => {
        const frame = document.createElement('div');
        frame.className = 'tutorial-frame';
        frame.style.cssText = `left:${box.x}px;top:${box.y}px;width:${box.width}px;height:${box.height}px`;
        return frame;
      }),
    );
    const r = FRAME_RADIUS_PX;
    const corner = (dx: number, dy: number): string => `a${r} ${r} 0 0 1 ${dx} ${dy}`;
    const holes = boxes
      .map(
        ({ x, y, width, height }) =>
          `M${x + r} ${y}h${width - 2 * r}${corner(r, r)}v${height - 2 * r}${corner(-r, r)}` +
          `h${2 * r - width}${corner(-r, -r)}v${2 * r - height}${corner(r, -r)}z`,
      )
      .join('');
    dim.style.clipPath = `path(evenodd, 'M0 0H${window.innerWidth}V${window.innerHeight}H0z${holes}')`;
  }

  return {
    update(state, bumped, angle, covered) {
      if (covered !== root.hidden) {
        root.hidden = covered;
      }
      if (covered) {
        return;
      }
      const now = bindings();
      if (
        drawn?.state.step !== state.step ||
        drawn.state.phase !== state.phase ||
        (drawn.state.doneS === null) !== (state.doneS === null) ||
        drawn.bumped !== bumped ||
        drawn.bindings !== now
      ) {
        drawn = { state, bumped, bindings: now };
        draw(state, bumped);
      }
      if (tutorialStep(state) === 'park') {
        const text = `${t('hud.angle')} ${angle}`;
        if (text !== count.textContent) {
          count.textContent = text;
        }
      }
      placeFrames();
    },
    remove() {
      window.removeEventListener('keydown', onKeyDown);
      delete hud.dataset.tutorial;
      root.remove();
    },
  };
}
