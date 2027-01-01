// 開場空拍時疊在畫面上的字：關卡編號與名稱、日文路牌的意思、指著車位的標示、怎麼跳過。這時候 HUD 收起來。
// 點一下畫面或按任意鍵就跳過；按的是油門的話車馬上就走。
import { isTranslationKey, t, type TranslationKey } from '../core/i18n';
import { keyboardHintsEnabled } from '../core/touchInput';
import { worldLevels } from '../level/levelCatalog';
import type { LevelDefinition } from '../level/levelSchema';
import type { IntroShot } from '../render/introCamera';
import { createUiBuilder } from './dom';

/**
 * 開場時 HUD 的不透明度：不到螢幕的半階（1/255 的一半），一個像素都不會變，但不是 0。0 的話瀏覽器根本不畫，
 * 等到車交給玩家的那一刻才第一次畫，會頓 0.1 秒以上；這樣在開頭鏡頭還停著的時候就畫好了。
 */
const HUD_HIDDEN = 0.001;

/** 標示的下緣離它指著的那一點多高。 */
const PIN_ARROW_PX = 12;

/** 日本的關：路牌上寫的字，和它的意思；第一關先說日本靠左走。 */
const SIGNS: Readonly<Record<string, readonly (readonly [text: string, meaning: TranslationKey])[]>> = {
  w5_l01: [
    ['左側通行', 'sign.keepLeft'],
    ['前向き駐車', 'sign.noseIn'],
  ],
  w5_l02: [
    ['60分', 'sign.sixtyMinutes'],
    ['一方通行', 'sign.oneWay'],
  ],
  w5_l03: [['専用駐車場', 'sign.private']],
  w5_l04: [
    ['空', 'sign.free'],
    ['満', 'sign.full'],
  ],
  w5_l05: [
    ['バック駐車', 'sign.backIn'],
    ['この先 歩行者専用', 'sign.pedestrians'],
  ],
  w5_l06: [['一方通行', 'sign.oneWay']],
  w5_l07: [['小型車', 'sign.smallCars']],
};

export interface IntroOverlay {
  /** 每一幀：標示跟著車位走；落地的前半字淡掉，後半 HUD 淡入，同時開始能操作。 */
  update(shot: IntroShot): void;
  /** 播完或跳過：收掉，HUD 回來。 */
  remove(): void;
}

export function createIntroOverlay(
  hud: HTMLElement,
  level: LevelDefinition,
  skip: () => void,
): IntroOverlay {
  const ui = createUiBuilder();
  const root = ui.element('div', 'intro', document.body);
  root.id = 'intro';

  const title = ui.element('div', 'intro-title', root);
  const number = worldLevels(level.world).findIndex(({ id }) => id === level.id) + 1;
  // 坡度測試關不在關卡清單裡，沒有編號。
  if (number > 0) {
    ui.element('span', 'intro-number', title).textContent = `${level.world}-${number}`;
  }
  ui.element('span', 'intro-name', title).textContent = isTranslationKey(level.nameKey)
    ? t(level.nameKey)
    : level.id;

  const signs = SIGNS[level.id];
  if (signs !== undefined) {
    const list = ui.element('div', 'intro-signs', root);
    for (const [text, meaning] of signs) {
      const row = ui.element('div', 'intro-pair', list);
      const plate = ui.element('span', 'intro-sign', row);
      plate.lang = 'ja';
      plate.textContent = text;
      ui.translatedElement('span', 'intro-meaning', row, meaning);
    }
  }

  const pin = ui.translatedElement(
    'div',
    'intro-pin',
    root,
    level.layout.goal === 'exit' ? 'intro.exitHere' : 'intro.parkHere',
  );
  pin.id = 'intro-pin';

  const keyboard = keyboardHintsEnabled(window.matchMedia('(pointer: coarse)').matches);
  ui.translatedElement('div', 'intro-skip', root, keyboard ? 'intro.skip' : 'intro.skipTap');
  ui.refreshTexts();

  const onKeyDown = (event: KeyboardEvent): void => {
    // 帶修飾鍵的是瀏覽器快捷鍵，不算。
    if (!event.ctrlKey && !event.metaKey && !event.altKey) {
      skip();
    }
  };
  window.addEventListener('keydown', onKeyDown);
  // 等整個點擊結束才收掉：太早收，手指放開的那一下會按到底下的 HUD 按鈕。
  root.addEventListener('click', skip);
  hud.style.opacity = String(HUD_HIDDEN);

  /** 整個標示都在畫面裡：只剩半塊看不懂在說什麼。它在車位的正上方，底下有一個小箭頭（style.css 的 .intro-pin）。 */
  function pinFits({ x, y }: NonNullable<IntroShot['spotScreen']>): boolean {
    const sideGap = ((1 - Math.abs(x)) / 2) * root.clientWidth;
    const topGap = ((1 - y) / 2) * root.clientHeight;
    return sideGap > pin.offsetWidth / 2 && topGap > pin.offsetHeight + PIN_ARROW_PX;
  }

  return {
    update({ spotScreen, landed }) {
      root.style.opacity = String(1 - 2 * landed);
      hud.style.opacity = String(Math.max(2 * landed - 1, HUD_HIDDEN));
      if (landed > 0.5) {
        // 看得到 HUD 了：從現在起手指與按鍵都是操作，不是跳過。
        root.style.pointerEvents = 'none';
        window.removeEventListener('keydown', onKeyDown);
      }
      pin.style.opacity = spotScreen !== null && pinFits(spotScreen) ? '1' : '0';
      if (spotScreen !== null) {
        pin.style.left = `${(spotScreen.x + 1) * 50}%`;
        pin.style.top = `${(1 - spotScreen.y) * 50}%`;
      }
    },
    remove() {
      window.removeEventListener('keydown', onKeyDown);
      root.remove();
      hud.style.opacity = '';
    },
  };
}
