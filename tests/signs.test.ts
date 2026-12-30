// 招牌：文字只來自 environmentSigns 的表；貼圖大小有上限；沒有 DOM 時退回素色的牌子。不開 WebGL。
import { InstancedMesh } from 'three';
import { describe, expect, test } from 'vitest';
import { signText } from '../src/level/environmentSigns';
import { COLORS } from '../src/props/otterbyMarketKit';
import { SIGN_STYLES, SIGN_TEXTURE_MAX_PX, createSignMesh, signTextureSize } from '../src/props/signs';

describe('招牌', () => {
  test('signText 只給表裡有的字', () => {
    expect(signText('post_office', 'MAIL')).toBe('MAIL');
    expect(() => signText('post_office', 'CART RETURN')).toThrow();
    expect(() => signText('open_lot', 'PARKING')).toThrow();
  });

  test('貼圖不超過 512 × 128', () => {
    for (const aspect of [0.5, 1, 2.5, 4, 6, 10, 20]) {
      const size = signTextureSize(aspect);
      expect(size.width).toBeLessThanOrEqual(SIGN_TEXTURE_MAX_PX.width);
      expect(size.height).toBeLessThanOrEqual(SIGN_TEXTURE_MAX_PX.height);
      expect(size.width / size.height).toBeCloseTo(aspect, 0);
    }
  });

  test('樣式的顏色都是 #rrggbb；沒有 DOM 時退回成一片底色的牌子，位置與大小不變', () => {
    for (const style of Object.values(SIGN_STYLES)) {
      expect(style.background).toMatch(/^#[0-9a-f]{6}$/);
      expect(style.color).toMatch(/^#[0-9a-f]{6}$/);
    }
    // 只有救護車的字樣是直接漆在車身上的（貼圖沒有底）；其他都是有底色的牌子。
    expect(
      Object.entries(SIGN_STYLES)
        .filter(([, style]) => 'painted' in style)
        .map(([id]) => id),
    ).toEqual(['ambulance']);
    const mesh = createSignMesh({
      text: 'MAIL', style: 'club', x: 1, y: 2, z: 3, facingRad: 0, widthM: 2, heightM: 1, glow: 0,
    });
    expect(mesh.position.toArray()).toEqual([1, 2, 3]);
    expect(mesh.userData.signText).toBe('MAIL');
    expect(mesh).not.toBeInstanceOf(InstancedMesh);
  });

  test("OTTERBY'S MARKET 的牌子跟屋頂上的店名同樣的紅字與米白底，用同樣的筆畫寫", () => {
    const css = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;
    expect(SIGN_STYLES.otterby).toEqual({ background: css(COLORS.white), color: css(COLORS.red), strokes: true });
  });
});
