// 晚上的場地光：燈照到哪裡、被什麼擋住（render/lightBake.ts）。單位是英尺。
import { describe, expect, it } from 'vitest';
import { bakeLight, carBlock, wallBlock, type BakedLight, type LightBakeInput, type LightPanel } from '../src/render/lightBake';

const LAMP: LightPanel = { at: [0, 10, 0], facing: 'down', size: [1, 1], color: 0xffffff, strength: 1 };
const bake = (input: Partial<LightBakeInput>): BakedLight =>
  bakeLight({ lights: [LAMP], blocks: [], rooms: [], area: [-40, -40, 40, 40], height: 20, cellFt: 2, floorTexelFt: 0.5, ...input });

/** 地面上一點的照度（紅色）。 */
function floorAt({ floor, floorLow: [x0, z0], floorTexelFt }: BakedLight, x: number, z: number): number {
  return floor.data[4 * (Math.floor((x - x0) / floorTexelFt) + floor.size[0] * Math.floor((z - z0) / floorTexelFt))] ?? NaN;
}
/** 格子裡一點某個方向（+X、−X、+Y、−Y、+Z、−Z）收到的照度。 */
function cellAt({ texels: { data, size }, grids }: BakedLight, x: number, y: number, z: number, face: number, grid = 0): number {
  const found = grids[grid];
  if (found === undefined) {
    return NaN;
  }
  const [cx, cy, cz] = [x, y, z].map((at, axis) => Math.floor((at - (found.low[axis] ?? 0)) / found.cellFt));
  return data[4 * ((cx ?? 0) + size[0] * (found.firstRow + face * found.cells[1] + (cy ?? 0) + size[1] * (cz ?? 0)))] ?? NaN;
}

describe('一盞燈', () => {
  const baked = bake({});

  it('正下方 10 ft 的地面剛好是 strength；越遠越暗，左右對稱', () => {
    expect(floorAt(baked, 0.1, 0.1)).toBeCloseTo(1, 1);
    // 平方反比 × 燈的餘弦 × 地面的餘弦：10 ft 外是四分之一。
    expect(floorAt(baked, 10.1, 0.1)).toBeCloseTo(0.25, 1);
    expect(floorAt(baked, -10.1, 0.1)).toBeCloseTo(floorAt(baked, 10.1, 0.1), 2);
    expect(floorAt(baked, 0.1, 30)).toBeLessThan(0.03);
  });

  it('格子與地面圖是同一份光', () => {
    for (const x of [1, 7, 15]) {
      expect(cellAt(baked, x, 0.5, 1, 2) / floorAt(baked, x, 1)).toBeCloseTo(1, 0);
    }
  });

  it('只照亮朝著它的那一面：東邊的格子從西邊受光', () => {
    expect(cellAt(baked, 9, 3, 1, 1)).toBeGreaterThan(0.1);
    expect(cellAt(baked, 9, 3, 1, 0)).toBeLessThan(0.02);
  });

  it('朝下的燈照不到比它高的地方', () => {
    expect(cellAt(baked, 5, 15, 1, 1)).toBe(0);
  });

  it('照亮的地面反射一點光到上面，帶著燈的顏色', () => {
    const red = bake({ lights: [{ ...LAMP, color: 0xff0000, strength: 3 }] });
    const up = cellAt(red, 3, 5, 1, 3);
    expect(up).toBeGreaterThan(0.01);
    expect(up).toBeLessThan(0.3);
  });
});

it('近光燈照在低處：比燈高的地方只剩一點散光', () => {
  const beam: LightPanel = { at: [0, 2, 0], facing: 90, size: [1, 1], color: 0xffffff, strength: 3, focus: 14, lowBeam: true };
  const low = bake({ lights: [beam] });
  const high = bake({ lights: [{ ...beam, lowBeam: false }] });
  // 20 ft 外朝著燈的牆。
  expect(cellAt(low, 21, 1, 1, 1)).toBeCloseTo(cellAt(high, 21, 1, 1, 1), 5);
  expect(cellAt(low, 21, 7, 1, 1)).toBeLessThan(cellAt(high, 21, 7, 1, 1) * 0.15);
  expect(cellAt(low, 21, 7, 1, 1)).toBeGreaterThan(0);
});

describe('影子', () => {
  it('柱子後面是暗的，旁邊不受影響', () => {
    const open = bake({});
    const baked = bake({ blocks: [carBlock(8, 0, 0, 2, 2, 0, 12)] });
    expect(floorAt(baked, 14, 0.1)).toBe(0);
    expect(floorAt(baked, 5, 0.1)).toBeCloseTo(floorAt(open, 5, 0.1), 5);
    expect(floorAt(baked, 14, 8)).toBeCloseTo(floorAt(open, 14, 8), 5);
  });

  it('矮的東西影子只有一段：車後面不遠就亮回來', () => {
    const baked = bake({ blocks: [carBlock(8, 0, 0, 4, 10, 0, 4)] });
    expect(floorAt(baked, 11.5, 0.1)).toBe(0);
    expect(floorAt(baked, 20, 0.1)).toBeGreaterThan(0);
  });

  it('車轉了，影子跟著轉', () => {
    const along = bake({ blocks: [carBlock(12, 0, 0, 4, 16, 0, 9)] });
    const across = bake({ blocks: [carBlock(12, 0, 90, 4, 16, 0, 9)] });
    expect(floorAt(along, 16, 10)).toBe(0);
    expect(floorAt(across, 16, 10)).toBeGreaterThan(0);
  });

  it('燈越長，影子的邊緣越軟', () => {
    const penumbra = (size: readonly [number, number]): number => {
      const baked = bake({ lights: [{ ...LAMP, size }], blocks: [carBlock(8, 0, 0, 2, 2, 0, 5)] });
      const open = bake({ lights: [{ ...LAMP, size }] });
      return Array.from({ length: 40 }, (_, index) => index / 4 - 5 + 0.1)
        .map((z) => floorAt(baked, 12, z) / floorAt(open, 12, z))
        .filter((share) => share > 0.05 && share < 0.95).length;
    };
    expect(penumbra([1, 8])).toBeGreaterThan(penumbra([0.5, 0.5]));
  });

  it('比燈高的盒子不影響地面，掛在牆上的燈不會被自己的牆擋住', () => {
    const open = bake({});
    expect(floorAt(bake({ blocks: [carBlock(0, 0, 0, 30, 30, 10.5, 14)] }), 5, 5)).toBeCloseTo(floorAt(open, 5, 5), 5);
    const sign: LightPanel = { at: [0, 8, 0], facing: 90, size: [6, 3], color: 0xffffff, strength: 1 };
    const wall = carBlock(-1, 0, 0, 1.9, 40, 0, 20);
    expect(floorAt(bake({ lights: [sign], blocks: [wall] }), 6, 0)).toBeCloseTo(floorAt(bake({ lights: [sign] }), 6, 0), 5);
    expect(floorAt(bake({ lights: [sign], blocks: [wall] }), -6, 0)).toBe(0);
  });
});

describe('牆很薄的房間', () => {
  const room = { x0: 10, x1: 30, back: -10, front: 10, top: 9 };
  const walls = [
    { x0: 9.5, x1: 30.5, back: -10.5, front: -10, top: 10 },
    { x0: 9.5, x1: 30.5, back: 10, front: 10.5, top: 10 },
    { x0: 30, x1: 30.5, back: -10.5, front: 10.5, top: 10 },
    // 西邊的牆只到門的上緣：門開著。
    { x0: 9.5, x1: 10, back: -10.5, front: 10.5, base: 7, top: 10 },
    { x0: 9.5, x1: 30.5, back: -10.5, front: 10.5, base: 9, top: 10 },
  ];
  const baked = bake({
    lights: [{ at: [20, 8.7, 0], facing: 'down', size: [4, 1], color: 0xffffff, strength: 1.5, focus: 0.5 }],
    blocks: walls.map(wallBlock),
    rooms: [room],
  });

  it('裡面亮，光只從門出去', () => {
    expect(floorAt(baked, 20, 0)).toBeGreaterThan(1);
    expect(floorAt(baked, 4, 0)).toBeGreaterThan(0.05);
    expect(floorAt(baked, 20, 14)).toBe(0);
    expect(cellAt(baked, 20, 3, 13, 5)).toBeLessThan(0.02);
  });

  it('裡面自己有一份比較細的格子，每一面都有來回反射的光', () => {
    expect(baked.grids).toHaveLength(2);
    for (let face = 0; face < 6; face += 1) {
      expect(cellAt(baked, 29.5, 4, 9.5, face, 1)).toBeGreaterThan(0.05);
    }
  });
});
