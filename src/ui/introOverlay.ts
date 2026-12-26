// 開場空拍時疊在畫面上的字：關卡編號與名稱、指著車位的標示、怎麼跳過。這時候 HUD 收起來。
// 點一下畫面或按任意鍵就跳過；按的是油門的話車馬上就走。
import { isTranslationKey, t } from '../core/i18n';
import { keyboardHintsEnabled } from '../core/touchInput';
import { worldLevels } from '../level/levelCatalog';
import type { LevelDefinition } from '../level/levelSchema';
import type { IntroShot } from '../render/introCamera';
import { createUiBuilder } from './dom';

export interface IntroOverlay {
  /** 每一幀：標示跟著車位走；快到車的時候整層淡掉。 */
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
  // 原型關不在任何世界裡，沒有編號。
  if (number > 0) {
    ui.element('span', 'intro-number', title).textContent = `${level.world}-${number}`;
  }
  ui.element('span', 'intro-name', title).textContent = isTranslationKey(level.nameKey)
    ? t(level.nameKey)
    : level.id;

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
  hud.style.visibility = 'hidden';

  return {
    update({ spotScreen, landed }) {
      root.style.opacity = String(1 - landed);
      pin.hidden = spotScreen === null;
      if (spotScreen !== null) {
        pin.style.left = `${(spotScreen.x + 1) * 50}%`;
        pin.style.top = `${(1 - spotScreen.y) * 50}%`;
      }
    },
    remove() {
      window.removeEventListener('keydown', onKeyDown);
      root.remove();
      hud.style.visibility = '';
    },
  };
}
