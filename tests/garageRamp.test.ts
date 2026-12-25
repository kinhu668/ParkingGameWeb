// 錯層車庫坡道的模型：矮牆的外框等於碰撞盒、每一片都朝外、三角形數量有上限。
import { Vector3, type BufferGeometry } from 'three';
import { describe, expect, test } from 'vitest';
import { ftToM, mToFt } from '../src/core/units';
import type { Ramp } from '../src/level/terrain';
import { createGarageParapetGeometry, rampSurfaceMarks, rampWalls } from '../src/props/garageRamp';

const BOUNDS = { minXFt: -27, maxXFt: 27, minZFt: -52, maxZFt: 52 };
const rampUp = (up: 1 | -1): Ramp => ({
  minX: ftToM(-6.2),
  maxX: ftToM(6.2),
  minZ: ftToM(-14),
  maxZ: ftToM(14),
  riseM: ftToM(5),
  up,
});

function triangles(parts: readonly BufferGeometry[]): number {
  return parts.reduce((sum, part) => sum + (part.index ?? part.getAttribute('position')).count / 3, 0);
}

test('矮牆的外框剛好 0.7 × 10 ft，高度不會被當成鏡頭的擋塊', () => {
  const geometry = createGarageParapetGeometry();
  geometry.computeBoundingBox();
  const size = geometry.boundingBox?.getSize(new Vector3()) ?? new Vector3();
  expect(mToFt(size.x)).toBeCloseTo(0.7, 4);
  expect(mToFt(size.z)).toBeCloseTo(10, 4);
  expect(geometry.boundingBox?.min.y).toBe(0);
  expect(mToFt(size.y)).toBeGreaterThan(2.9);
  expect(mToFt(size.y)).toBeLessThan(3.45);
  expect(triangles([geometry])).toBeLessThan(400);
});

describe.each([1, -1] as const)('往 %i 爬的坡道', (up) => {
  test('坡道面的每一片都朝上，不超出坡道', () => {
    const parts = rampSurfaceMarks(rampUp(up));
    expect(triangles(parts)).toBeLessThan(600);
    for (const part of parts) {
      expect(part.getAttribute('normal').getY(0)).toBeCloseTo(1, 6);
      part.computeBoundingBox();
      expect(part.boundingBox?.min.z).toBeGreaterThanOrEqual(-14.001);
      expect(part.boundingBox?.max.z).toBeLessThanOrEqual(14.001);
    }
  });

  test('側牆與擋土牆朝下半層、不高過上半層的地坪，沒有壞掉的法線', () => {
    const parts = rampWalls(rampUp(up), BOUNDS, 1);
    expect(triangles(parts)).toBeLessThan(900);
    for (const part of parts) {
      expect(part.index).toBeNull();
      const [position, normal] = [part.getAttribute('position'), part.getAttribute('normal')];
      for (let index = 0; index < position.count; index += 1) {
        expect(position.getY(index)).toBeLessThanOrEqual(5.001);
        expect(Math.hypot(normal.getX(index), normal.getY(index), normal.getZ(index))).toBeCloseTo(1, 5);
      }
      // 擋土牆（坡道兩旁、坡道頂那一線上）的正面朝坡道底。
      if (Math.abs(position.getX(0)) > 6.4 && Math.abs(position.getX(0)) < 26.9 && Math.abs(normal.getZ(0)) > 0.5) {
        expect(Math.sign(normal.getZ(0))).toBe(-up);
      }
    }
  });
});
