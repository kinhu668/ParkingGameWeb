// 地形：傾斜平面的高度、坡度向量，與重力沿車頭方向的分量。
import { describe, expect, test } from 'vitest';
import { SLOPE_RULES } from '../src/core/gameConfig';
import { degToRad, ftToM, mps2ToMphPerS } from '../src/core/units';
import { slopeAccelMps2, slopedPlane } from '../src/level/terrain';

/** 下坡朝東（+X）的 20% 坡。 */
const EAST_20 = slopedPlane(degToRad(90), 20);

/** 車頭朝 headingDeg 時的重力分量（mph/s）。 */
const accelMphPerS = (percent: number, headingDeg: number): number =>
  mps2ToMphPerS(slopeAccelMps2(slopedPlane(degToRad(90), percent), 3, 4, degToRad(headingDeg)));

describe('slopedPlane', () => {
  test('原點高度 0；沿下坡方向每走 100 降 20，橫著走高度不變', () => {
    expect(EAST_20.heightAt(0, 0)).toBeCloseTo(0, 12);
    expect(EAST_20.heightAt(100, 0)).toBeCloseTo(-20, 9);
    expect(EAST_20.heightAt(-50, 0)).toBeCloseTo(10, 9);
    expect(EAST_20.heightAt(0, 70)).toBeCloseTo(0, 9);
  });

  test.each([
    [0, 0, -1],
    [90, 1, 0],
    [180, 0, 1],
    [270, -1, 0],
  ])('downhill %d° 與車頭方向同一個約定：往 (%d, %d) 走會變低', (deg, x, z) => {
    expect(slopedPlane(degToRad(deg), 10).heightAt(x * 10, z * 10)).toBeCloseTo(-1, 9);
  });

  test('gradientAt 是 heightAt 的偏微分（指向上坡、長度是坡度）', () => {
    const plane = slopedPlane(degToRad(30), 15);
    const { x, z } = plane.gradientAt(5, 6);
    expect(plane.heightAt(6, 6) - plane.heightAt(5, 6)).toBeCloseTo(x, 9);
    expect(plane.heightAt(5, 7) - plane.heightAt(5, 6)).toBeCloseTo(z, 9);
    expect(Math.hypot(x, z)).toBeCloseTo(0.15, 12);
  });
});

describe('slopeAccelMps2', () => {
  test('車頭朝下坡是 g·sin(坡角)，朝上坡剛好相反，橫在坡上是 0', () => {
    const expected = ftToM(SLOPE_RULES.gravityFtPerS2) * Math.sin(Math.atan(0.2));
    expect(slopeAccelMps2(EAST_20, 0, 0, degToRad(90))).toBeCloseTo(expected, 9);
    expect(slopeAccelMps2(EAST_20, 0, 0, degToRad(270))).toBeCloseTo(-expected, 9);
    expect(slopeAccelMps2(EAST_20, 0, 0, 0)).toBeCloseTo(0, 9);
    expect(slopeAccelMps2(EAST_20, 0, 0, degToRad(30))).toBeCloseTo(expected / 2, 9);
  });

  test('計畫的手感表：20% 約 4.3 mph/s、25% 約 5.3 mph/s', () => {
    expect(accelMphPerS(20, 90)).toBeCloseTo(4.3, 1);
    expect(accelMphPerS(25, 90)).toBeCloseTo(5.3, 1);
  });
});
