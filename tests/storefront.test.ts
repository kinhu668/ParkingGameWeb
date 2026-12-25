// 停車場盡頭的一排店面（src/props/storefront.ts）：佔的範圍、法線、招牌的字、繪製數與三角形數、鏡頭的擋塊。
// 這裡沒有 DOM，跑得起來就代表招牌與貼圖都不靠 canvas。
import { Mesh, Vector3 } from 'three';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { mToFt } from '../src/core/units';
import { signText, signTextsFor } from '../src/level/environmentSigns';
import { cameraBlockerBoxesOf } from '../src/props/occluders';
import { createStorefrontRow } from '../src/props/storefront';

vi.mock('../src/level/environmentSigns', async (importOriginal) => {
  const original = await importOriginal<typeof import('../src/level/environmentSigns')>();
  return { ...original, signText: vi.fn(original.signText) };
});

const MAX_DRAW_CALLS = 16;
const MAX_TRIANGLES = { low: 12_000, high: 45_000 } as const;
/** 浮點數的誤差（英尺）。 */
const SLACK_FT = 0.001;

interface Corner {
  readonly mesh: string;
  /** 英尺，店面的本地座標。 */
  readonly position: Vector3;
  readonly normal: Vector3;
}

function meshesOf(row: ReturnType<typeof createStorefrontRow>): Mesh[] {
  return row.children.filter((child): child is Mesh => child instanceof Mesh);
}

/** 真的有畫出來的三角形（索引沒用到的頂點不算），每三個角一組。 */
function cornersOf(row: ReturnType<typeof createStorefrontRow>): Corner[] {
  return meshesOf(row).flatMap(({ name, geometry }) => {
    const positions = geometry.getAttribute('position');
    const normals = geometry.getAttribute('normal');
    return Array.from(geometry.getIndex()?.array ?? [], (vertex) => ({
      mesh: name,
      position: new Vector3().fromBufferAttribute(positions, vertex).multiplyScalar(mToFt(1)),
      normal: new Vector3().fromBufferAttribute(normals, vertex),
    }));
  });
}

describe.each(['low', 'high'] as const)('細節 %s', (detail) => {
  const row = createStorefrontRow({ detail, lampsLit: false });
  const corners = cornersOf(row);
  const outside = corners.filter(({ position }) => position.z > SLACK_FT);

  test('整排在 207 ft 寬、正面往後 45 ft 之內，最高的門面大約 26 ft', () => {
    const xs = corners.map(({ position }) => position.x);
    const ys = corners.map(({ position }) => position.y);
    expect(xs.reduce((a, b) => Math.min(a, b))).toBeCloseTo(-103.5, 2);
    expect(xs.reduce((a, b) => Math.max(a, b))).toBeCloseTo(103.5, 2);
    expect(corners.every(({ position }) => position.z >= -45 - SLACK_FT)).toBe(true);
    expect(ys.reduce((a, b) => Math.min(a, b))).toBeGreaterThan(-0.2);
    expect(ys.reduce((a, b) => Math.max(a, b))).toBeCloseTo(26, 1);
  });

  test('超出正面的只有 9 ft 以上的雨遮（6 ft 內）與招牌的字（1 ft 內），以及走道上靠牆 3 ft 內的東西', () => {
    expect(outside.length).toBeGreaterThan(0);
    for (const { mesh, position } of outside) {
      const reach = position.y < 9 ? 3 : mesh === 'storefront:letters' ? 1 : 6;
      expect(position.z, `${mesh} (${position.x.toFixed(1)}, ${position.y.toFixed(1)})`).toBeLessThanOrEqual(reach + SLACK_FT);
    }
  });

  test('走道是關卡自己鋪的：正面以外貼著地的水平面都只是小東西的底座', () => {
    for (let first = 0; first < corners.length; first += 3) {
      const triangle = corners.slice(first, first + 3);
      const flat = triangle.every(({ position, normal }) => position.y < 0.2 && normal.y > 0.9);
      if (flat && triangle.some(({ position }) => position.z > SLACK_FT)) {
        const xs = triangle.map(({ position }) => position.x);
        expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(2);
      }
    }
  });

  test('座標是有限的數字，法線的長度是 1', () => {
    for (const { mesh, position, normal } of corners) {
      expect(Number.isFinite(position.x + position.y + position.z), mesh).toBe(true);
      expect(Math.abs(normal.length() - 1), mesh).toBeLessThan(0.001);
    }
  });

  test('繪製數與三角形數在預算內；實心的東西投影也受影，玻璃不擋光', () => {
    const meshes = meshesOf(row);
    expect(meshes.length).toBe(row.children.length);
    expect(meshes.length).toBeLessThanOrEqual(MAX_DRAW_CALLS);
    expect(corners.length / 3).toBeLessThanOrEqual(MAX_TRIANGLES[detail]);
    for (const { name, castShadow, receiveShadow } of meshes) {
      const solid = !['storefront:inside', 'storefront:glass', 'storefront:stains'].includes(name);
      expect(castShadow, name).toBe(solid);
      expect(receiveShadow, name).toBe(solid || name === 'storefront:stains');
    }
  });

  test('開燈只換顏色與材質，形狀不變', () => {
    const lit = createStorefrontRow({ detail, lampsLit: true });
    expect(meshesOf(lit).map(({ geometry }) => geometry.getAttribute('position').array)).toEqual(
      meshesOf(row).map(({ geometry }) => geometry.getAttribute('position').array),
    );
  });
});

describe('招牌與鏡頭', () => {
  beforeEach(() => {
    vi.mocked(signText).mockClear();
  });

  test('招牌的字全部來自空地的招牌表，每一塊用一次', () => {
    createStorefrontRow({ detail: 'low', lampsLit: false });
    const calls = vi.mocked(signText).mock.calls;
    expect(calls.every(([environment]) => environment === 'open_lot')).toBe(true);
    const texts = calls.map(([, text]) => text);
    expect(texts).toHaveLength(5);
    expect(new Set(texts).size).toBe(texts.length);
    expect(texts.every((text) => signTextsFor('open_lot').includes(text))).toBe(true);
  });

  test('三棟各登記一塊擋鏡頭的方塊，前緣就是正面、左右相接', () => {
    const boxes = cameraBlockerBoxesOf(createStorefrontRow({ detail: 'low', lampsLit: false })).map((matrix) => {
      const [low, high] = [new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5)].map((corner) =>
        corner.applyMatrix4(matrix).multiplyScalar(mToFt(1)).toArray().map((value) => Math.round(value * 10) / 10 + 0),
      );
      return { low, high };
    });
    expect(boxes).toEqual([
      { low: [-103.5, 0, -45], high: [-34.5, 19, 0] },
      { low: [-34.5, 0, -45], high: [34.5, 21, 0] },
      { low: [34.5, 0, -45], high: [103.5, 17.5, 0] },
    ]);
  });
});
