// 個別關卡的太陽方位（店面朝南的停車場從西南照過來、郵局前的大街是早上的太陽）。不開 WebGL：只測方位與影子的方向。
import { describe, expect, test } from 'vitest';
import { forward } from '../src/core/heading';
import { degToRad } from '../src/core/units';
import { WEATHER_IDS } from '../src/core/weather';
import { LEVELS, levelById } from '../src/level/levelCatalog';
import { directionToSun } from '../src/render/sky';
import {
  LEVEL_SUN_AZIMUTH_DEG,
  WEATHER_PRESETS,
  sunAzimuthDeg,
} from '../src/render/weatherPresets';
import { SITE_LEVELS } from './siteLevels';

/** 有基地資料、而且有太陽的關；晚上的（1-5、1-6）是月光，照天氣的預設，地下室什麼都沒有。 */
const SUNLIT_SITES = SITE_LEVELS.filter(({ level }) => !['night', 'rain_night', 'snow_night', 'garage'].includes(level.weather));

describe('個別關卡的太陽方位 sunAzimuthDeg', () => {
  test('白天有基地的關有覆寫；其餘關卡與原型關都是這種天氣的預設', () => {
    expect(Object.keys(LEVEL_SUN_AZIMUTH_DEG).sort()).toEqual(SUNLIT_SITES.map(({ id }) => id).sort());
    for (const weather of WEATHER_IDS) {
      const preset = WEATHER_PRESETS[weather].sun.azimuthDeg;
      expect(sunAzimuthDeg(weather)).toBe(preset);
      expect(sunAzimuthDeg(weather, 'prototype')).toBe(preset);
      for (const level of LEVELS) {
        if (!(level.id in LEVEL_SUN_AZIMUTH_DEG)) {
          expect(sunAzimuthDeg(weather, level.id), level.id).toBe(preset);
        }
      }
    }
  });

  test.each(SUNLIT_SITES.filter(({ level }) => level.world === 1).map(({ id, level }) => [id, level.weather] as const))(
    '%s（店面朝南）：太陽從西南來，正面斜斜地照得到，影子往東北',
    (id, weather) => {
      const toSun = forward(degToRad(sunAzimuthDeg(weather, id)));
      expect(toSun.z).toBeGreaterThan(0.35);
      expect(toSun.z).toBeLessThan(0.8);
      expect(toSun.x).toBeLessThan(-0.6);
    },
  );

  test('w3_l04（車庫）：太陽幾乎在正南，天窗的陽光落在同一條車道上', () => {
    const toSun = forward(degToRad(sunAzimuthDeg('clear', 'w3_l04')));
    expect(toSun.z).toBeGreaterThan(0.97);
  });

  test('w1_l05（往西開）：早上的太陽在車的左後方，北側的店面斜斜地照得到', () => {
    const level = levelById('w1_l05');
    const toSun = forward(degToRad(sunAzimuthDeg('clear', 'w1_l05')));
    const ahead = forward(degToRad(level?.startFt.headingDeg ?? 0));
    expect(toSun.x * ahead.x + toSun.z * ahead.z).toBeLessThan(-0.8);
    expect(toSun.z).toBeGreaterThan(0.3);
    expect(toSun.z).toBeLessThan(0.8);
  });

  test('w2_l01（往東下坡）：下午的太陽在車的右後方，左邊那一排房子照得到，右邊房子的影子不到車道的中線', () => {
    const toSun = directionToSun(degToRad(sunAzimuthDeg('clear', 'w2_l01')), degToRad(WEATHER_PRESETS.clear.sun.elevationDeg));
    expect(toSun.x).toBeLessThan(-0.6);
    expect(toSun.z).toBeGreaterThan(0.35);
    // 房子正面在 z = 34，連屋簷大約 35 ft 高；右邊的車道從中線到路邊停的車（z = 11）。
    expect(34 - (35 * toSun.z) / toSun.y).toBeGreaterThan(8);
  });

  test.each([
    ['w4_l01', '超市的玻璃朝南', { x: 0, z: 1 }, 0.7],
    ['w4_l02', '溫室的正面朝南', { x: 0, z: 1 }, 0.7],
    ['w4_l03', '山壁上的房子朝南，太陽貼著海面從西邊來', { x: 0, z: 1 }, 0.1],
    ['w4_l04', '量販店的側牆朝東', { x: 1, z: 0 }, 0.9],
    ['w4_l07', '速食店朝停車場的那一面', { x: 0, z: 1 }, 0.85],
    ['w5_l01', '便利商店的正面與後面的富士山', { x: 0, z: 1 }, 0.6],
    ['w5_l02', '櫻花朝起點的那一面', { x: 0, z: 1 }, 0.95],
    ['w5_l06', '停車塔朝街的那一面', { x: 1, z: 0 }, 0.25],
  ] as const)('%s：%s，照得到太陽', (id, _what, facing, least) => {
    const toSun = forward(degToRad(LEVEL_SUN_AZIMUTH_DEG[id] ?? NaN));
    expect(toSun.x * facing.x + toSun.z * facing.z).toBeGreaterThan(least);
  });

  test('w4_l05（往東開）：夕陽在街的盡頭，從車尾後面照過來', () => {
    const toSun = forward(degToRad(LEVEL_SUN_AZIMUTH_DEG.w4_l05 ?? NaN));
    const ahead = forward(degToRad(levelById('w4_l05')?.startFt.headingDeg ?? NaN));
    expect(toSun.x * ahead.x + toSun.z * ahead.z).toBeLessThan(-0.95);
  });

  test('w5_l03（往西開）：夕陽在街的盡頭，在車頭正前方', () => {
    const toSun = forward(degToRad(LEVEL_SUN_AZIMUTH_DEG.w5_l03 ?? NaN));
    const ahead = forward(degToRad(levelById('w5_l03')?.startFt.headingDeg ?? NaN));
    expect(toSun.x * ahead.x + toSun.z * ahead.z).toBeGreaterThan(0.99);
  });

  test('`?weather=` 換了天氣，方位的覆寫仍然適用（樓的位置沒變）', () => {
    for (const weather of WEATHER_IDS) {
      expect(sunAzimuthDeg(weather, 'w1_l03')).toBe(LEVEL_SUN_AZIMUTH_DEG.w1_l03);
      expect(sunAzimuthDeg(weather, 'w1_l05')).toBe(LEVEL_SUN_AZIMUTH_DEG.w1_l05);
    }
  });

  test('覆寫只動方位：仰角不變，太陽仍在地平線上方同一個高度', () => {
    for (const [levelId, weather] of [['w1_l03', 'clear'], ['w1_l05', 'clear']] as const) {
      const elevationRad = degToRad(WEATHER_PRESETS[weather].sun.elevationDeg);
      const base = directionToSun(degToRad(WEATHER_PRESETS[weather].sun.azimuthDeg), elevationRad);
      const moved = directionToSun(degToRad(sunAzimuthDeg(weather, levelId)), elevationRad);
      expect(moved.y).toBeCloseTo(base.y, 12);
      expect(Math.hypot(moved.x, moved.y, moved.z)).toBeCloseTo(1, 12);
    }
  });
});
