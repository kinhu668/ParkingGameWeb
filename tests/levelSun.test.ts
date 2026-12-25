// 個別關卡的太陽方位（大賣場 w1_l03、郵局 w1_l05 的樓影要落在場地上）。不開 WebGL：只測方位與影子的方向。
import { describe, expect, test } from 'vitest';
import { forward } from '../src/core/heading';
import { degToRad } from '../src/core/units';
import { WEATHER_IDS } from '../src/core/weather';
import { LEVELS, levelById } from '../src/level/levelCatalog';
import { facingSide } from '../src/props/environmentLayout';
import { directionToSun } from '../src/render/sky';
import {
  LEVEL_SUN_AZIMUTH_DEG,
  WEATHER_PRESETS,
  sunAzimuthDeg,
} from '../src/render/weatherPresets';

/** bounds 的某一邊往場地裡面的方向（世界座標 x、z）。 */
const INWARD = {
  n: { x: 0, z: 1 },
  s: { x: 0, z: -1 },
  w: { x: 1, z: 0 },
  e: { x: -1, z: 0 },
} as const;

/** 影子在地面上的方向（單位向量）：太陽的反方向。 */
function shadowDirection(azimuthDeg: number): { x: number; z: number } {
  const toSun = forward(degToRad(azimuthDeg));
  return { x: -toSun.x, z: -toSun.z };
}

/** 主建築的影子有多少是朝場地裡面落的（1 = 正對場地、0 = 沿著牆、負的 = 落在樓後面）。 */
function shadowIntoLot(levelId: string, weather: (typeof WEATHER_IDS)[number]): number {
  const level = levelById(levelId);
  if (level === undefined) {
    throw new Error(`找不到 ${levelId}`);
  }
  // 主建築在車頭起始朝向的那一邊（environmentLayout 的規則）。
  const inward = INWARD[facingSide(level.startFt.headingDeg)];
  const shadow = shadowDirection(sunAzimuthDeg(weather, levelId));
  return shadow.x * inward.x + shadow.z * inward.z;
}

describe('個別關卡的太陽方位 sunAzimuthDeg', () => {
  test('只有 w1_l01、w1_l03、w1_l05 有覆寫，斜坡另外指定；其餘關卡與原型關都是這種天氣的預設', () => {
    expect(Object.keys(LEVEL_SUN_AZIMUTH_DEG).sort()).toEqual(['w1_l01', 'w1_l03', 'w1_l05']);
    expect(sunAzimuthDeg('clear', 'c3_slope')).toBe(WEATHER_PRESETS.clear.sun.azimuthDeg);
    expect(sunAzimuthDeg('clear', 'c3_slope', true)).toBe(232);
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

  test('w1_l01（店面朝南）：太陽從西南來，正面斜斜地照得到，影子往東北', () => {
    const toSun = forward(degToRad(sunAzimuthDeg('clear', 'w1_l01')));
    expect(toSun.z).toBeGreaterThan(0.4);
    expect(toSun.z).toBeLessThan(0.8);
    expect(toSun.x).toBeLessThan(-0.6);
  });

  test('w1_l03（樓在南邊）：預設的晴天影子落在樓後面；覆寫後朝北落進場地，而且是斜的', () => {
    const level = levelById('w1_l03');
    expect(facingSide(level?.startFt.headingDeg ?? 0)).toBe('s');
    const preset = shadowDirection(WEATHER_PRESETS.clear.sun.azimuthDeg);
    expect(preset.z).toBeGreaterThan(0);
    expect(shadowIntoLot('w1_l03', 'clear')).toBeGreaterThan(0.85);
    const shadow = shadowDirection(sunAzimuthDeg('clear', 'w1_l03'));
    expect(shadow.z).toBeLessThan(-0.85);
    // 不是正對著牆：影子斜斜地掃進場地（橫向分量 0.2–0.5）。
    expect(Math.abs(shadow.x)).toBeGreaterThan(0.2);
    expect(Math.abs(shadow.x)).toBeLessThan(0.5);
  });

  test('w1_l05（樓在東邊）：預設的晴天影子落在樓後面；覆寫後朝西落進場地', () => {
    const level = levelById('w1_l05');
    expect(facingSide(level?.startFt.headingDeg ?? 0)).toBe('e');
    const preset = shadowDirection(WEATHER_PRESETS.clear.sun.azimuthDeg);
    expect(-preset.x).toBeLessThan(0.7);
    expect(shadowIntoLot('w1_l05', 'clear')).toBeGreaterThan(0.9);
    expect(shadowDirection(sunAzimuthDeg('clear', 'w1_l05')).x).toBeLessThan(-0.9);
    // 不在正東：起點的車頭朝東，太陽偏到樓的一側，不會正好壓在樓頂上把整個畫面洗白。
    expect(Math.abs(sunAzimuthDeg('clear', 'w1_l05') - 90)).toBeGreaterThanOrEqual(15);
  });

  test('`?weather=` 換了天氣，這兩關的方位覆寫仍然適用（樓的位置沒變）', () => {
    for (const weather of WEATHER_IDS) {
      expect(sunAzimuthDeg(weather, 'w1_l03')).toBe(LEVEL_SUN_AZIMUTH_DEG.w1_l03);
      expect(sunAzimuthDeg(weather, 'w1_l05')).toBe(LEVEL_SUN_AZIMUTH_DEG.w1_l05);
      expect(shadowIntoLot('w1_l03', weather), weather).toBeGreaterThan(0.85);
      expect(shadowIntoLot('w1_l05', weather), weather).toBeGreaterThan(0.9);
    }
  });

  test('沒被連坐：w1_l04（樓在北邊）在晴天仍用預設方位，影子照舊落進場地', () => {
    expect(sunAzimuthDeg('clear', 'w1_l04')).toBe(WEATHER_PRESETS.clear.sun.azimuthDeg);
    expect(shadowIntoLot('w1_l04', 'clear')).toBeGreaterThan(0.7);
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
