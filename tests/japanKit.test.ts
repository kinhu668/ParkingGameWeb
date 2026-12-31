// 日本世界共用的小東西（src/props/japanKit.ts）：燈籠的字與室外機的風扇朝哪邊。
import { Vector3, type BufferGeometry } from 'three';
import { describe, expect, test } from 'vitest';
import { lantern, lanternPaint, outdoorUnit } from '../src/props/japanKit';
import type { SignFace } from '../src/props/japanSigns';
import { createParts } from '../src/props/storefrontKit';

const FACINGS = [[180, 0, 1], [90, 1, 0], [0, 0, -1], [270, -1, 0]] as const;
const corners = (geometry: BufferGeometry | undefined): { at: Vector3; normal: Vector3; u: number }[] => {
  const { position, normal, uv } = geometry?.attributes ?? {};
  return Array.from({ length: position?.count ?? 0 }, (_, index) => ({
    at: new Vector3(position?.getX(index), position?.getY(index), position?.getZ(index)),
    normal: new Vector3(normal?.getX(index), normal?.getY(index), normal?.getZ(index)),
    u: uv?.getX(index) ?? NaN,
  }));
};

describe.each(['low', 'high'] as const)('細節 %s', (detail) => {
  test.each(FACINGS)('燈籠：第一個字畫的地方朝 %i 度，紙面朝外，整顆在掛鉤底下', (facingDeg, x, z) => {
    const [parts, faces] = [createParts(), [] as SignFace[]];
    lantern(parts, faces, [3, 10, -2], { radius: 0.6, height: 1.5, paint: lanternPaint('めし', '#d8321f', '#fff4d8'), glow: 1.5, facingDeg }, detail);
    const paper = corners(faces[0]?.shape);
    const front = paper.filter(({ u }) => Math.abs(u - 0.25) < 0.01);
    expect(front.length).toBeGreaterThan(5);
    for (const { at, normal } of front) {
      expect(normal.x * x + normal.z * z).toBeGreaterThan(0.6);
      expect((at.x - 3) * x + (at.z + 2) * z).toBeGreaterThan(0.3);
    }
    for (const { at, normal } of paper) {
      expect(normal.x * (at.x - 3) + normal.z * (at.z + 2)).toBeGreaterThan(0);
      expect(at.y).toBeLessThan(10);
    }
    expect(parts.enamel).toHaveLength(3);
  });

  test.each(FACINGS)('室外機：風扇朝 %i 度，背面貼著給的那一點', (facingDeg, x, z) => {
    const parts = createParts();
    outdoorUnit(parts, [0, 4, 0], facingDeg, detail);
    const fan = corners(parts.matte[0]);
    expect(fan.every(({ normal }) => normal.x * x + normal.z * z > 0.99)).toBe(true);
    const out = [...parts.metal, ...parts.matte].flatMap(corners).map(({ at }) => at.x * x + at.z * z);
    expect(Math.min(...out)).toBeGreaterThan(-0.1);
    expect(Math.max(...out)).toBeLessThan(1.5);
  });
});
