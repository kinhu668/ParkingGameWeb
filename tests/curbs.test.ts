// 路緣：轉角是真的圓弧、法線平滑、高度沿路變化、鋪面朝上。
import { Vector2, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { curbProfile, fillOutline, insetLine, sweepProfile } from '../src/props/curbs';
import { roundedCorners, sampleAt, traceCurb, type CurbPoint } from '../src/sites/curbPath';

/** 逆時針（從上面看）走一圈的長方形：內側是高的那一側。 */
const ISLAND: readonly CurbPoint[] = [
  { x: 4, z: 8.5, radius: 3 },
  { x: 4, z: -8.5, radius: 3 },
  { x: -4, z: -8.5, radius: 3 },
  { x: -4, z: 8.5, radius: 3 },
];

function triangleNormals(geometry: BufferGeometry): { up: number; area: number }[] {
  const at = geometry.getAttribute('position');
  const index = geometry.getIndex();
  const triangles: { up: number; area: number }[] = [];
  for (let offset = 0; offset < (index?.count ?? 0); offset += 3) {
    const [a, b, c] = [0, 1, 2].map((corner) => index?.getX(offset + corner) ?? 0) as [number, number, number];
    const edge = (from: number, to: number): [number, number, number] => [
      at.getX(to) - at.getX(from),
      at.getY(to) - at.getY(from),
      at.getZ(to) - at.getZ(from),
    ];
    const [ux, uy, uz] = edge(a, b);
    const [vx, vy, vz] = edge(a, c);
    const cross = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx] as const;
    const length = Math.hypot(...cross);
    triangles.push({ up: length === 0 ? 0 : cross[1] / length, area: length / 2 });
  }
  return triangles;
}

describe('traceCurb：路線', () => {
  it('轉角上的每一點都離圓心一個半徑，相鄰兩段最多轉 7.5 度', () => {
    const samples = traceCurb(ISLAND, { closed: true });
    const corner = samples.filter(({ x, z }) => x > 1 + 1e-9 && z < -5.5 - 1e-9);
    expect(corner.length).toBeGreaterThan(10);
    for (const { x, z, inX, inZ } of corner) {
      expect(Math.hypot(x - 1, z + 5.5)).toBeCloseTo(3, 9);
      // 高的那一側朝圓心。
      expect(inX).toBeCloseTo((1 - x) / 3, 9);
      expect(inZ).toBeCloseTo((-5.5 - z) / 3, 9);
    }
    samples.slice(1).forEach((sample, index) => {
      const previous = samples[index];
      const turn = previous === undefined ? 1 : previous.inX * sample.inX + previous.inZ * sample.inZ;
      expect(turn).toBeGreaterThan(Math.cos((7.6 * Math.PI) / 180));
    });
  });

  it('外框就是給的長方形，一圈的長度是直線加四段四分之一圓', () => {
    const samples = traceCurb(ISLAND, { closed: true, arcStepDeg: 1 });
    expect(Math.max(...samples.map(({ x }) => x))).toBeCloseTo(4, 9);
    expect(Math.min(...samples.map(({ z }) => z))).toBeCloseTo(-8.5, 9);
    expect(samples.at(-1)?.along).toBeCloseTo(2 * (8 + 17) - 8 * 3 + 2 * Math.PI * 3, 2);
    expect(samples.at(-1)?.x).toBeCloseTo(samples[0]?.x ?? NaN, 9);
  });

  it('往左轉與往右轉都通過切點，高的那一側一直在左手邊', () => {
    // 往東走，再往北（左轉）、往東（右轉）。
    const samples = traceCurb([{ x: 0, z: 0 }, { x: 10, z: 0, radius: 2 }, { x: 10, z: -10, radius: 2 }, { x: 20, z: -10 }]);
    const [first] = samples;
    expect(first?.inX).toBeCloseTo(0, 9);
    expect(first?.inZ).toBeCloseTo(-1, 9);
    const north = sampleAt(samples, 8 + Math.PI + 3);
    expect(north.x).toBeCloseTo(10, 1);
    expect(north.inX).toBeCloseTo(-1, 6);
    expect(samples.at(-1)).toMatchObject({ x: 20, z: -10 });
    expect(samples.at(-1)?.inZ).toBeCloseTo(-1, 9);
  });

  it('高度在兩點之間均勻變化（車道開口）', () => {
    const samples = traceCurb([{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 16, z: 0, height: 0 }, { x: 30, z: 0, height: 0 }]);
    expect(sampleAt(samples, 5).height).toBeCloseTo(0.5, 9);
    expect(sampleAt(samples, 13).height).toBeCloseTo(0.25, 9);
    expect(sampleAt(samples, 20).height).toBe(0);
  });

  it('磨圓的轉角：圓弧上的點就是路緣走的那條線，扇形的尖端在高的那一側', () => {
    // 往北走、右轉往東（內凹）、左轉往北、左轉往西、再左轉往南。
    const line: CurbPoint[] = [
      { x: 0, z: 20 },
      { x: 0, z: 0, radius: 3 },
      { x: 10, z: 0, radius: 2 },
      { x: 10, z: -20, radius: 4 },
      { x: -20, z: -20, radius: 4 },
      { x: -20, z: 20 },
    ];
    const samples = traceCurb(line);
    const corners = roundedCorners(line);
    expect(corners.map(({ apex }) => [Math.round(apex.x * 1e9) / 1e9, Math.round(apex.z * 1e9) / 1e9])).toEqual([[0, 0], [8, -2], [6, -16], [-16, -16]]);
    for (const { corner, rim } of corners) {
      expect(rim).toHaveLength(13);
      for (const { x, z } of rim) {
        expect(Math.min(...samples.map((sample) => Math.hypot(sample.x - x, sample.z - z)))).toBeLessThan(1e-9);
        expect(Math.hypot(x - corner.x, z - corner.z)).toBeLessThanOrEqual((corner.radius ?? 0) + 1e-9);
      }
    }
  });

  it('伸縮縫等分整圈，縫是暗的；轉彎沒給半徑就丟錯誤', () => {
    const samples = traceCurb(ISLAND, { closed: true, jointFt: 10 });
    const dark = samples.filter(({ shade }) => shade < 0.5);
    const length = samples.at(-1)?.along ?? 0;
    expect(dark).toHaveLength(2 * Math.round(length / 10));
    // 縫與縫之間各是一次澆的：深淺不只一種，但都接近原色。
    const poured = new Set(samples.filter(({ shade }) => shade > 0.5).map(({ shade }) => shade));
    expect(poured.size).toBeGreaterThan(2);
    expect(Math.min(...poured)).toBeGreaterThan(0.9);
    // 深淺只在重疊的兩個截面之間換掉，一段裡面不漸層（漸層的細條在遠處會變成黑點）。
    samples.slice(1).forEach((sample, index) => {
      const before = samples[index];
      if (before !== undefined && sample.along > before.along) {
        expect(sample.shade).toBe(before.shade);
      }
    });
    expect(() => traceCurb([{ x: 0, z: 0 }, { x: 5, z: 0 }, { x: 5, z: 5 }])).toThrow('半徑');
  });

  it('半徑 0 是直角：往內平移之後，兩邊離原來的線都是同樣的距離', () => {
    const square = [{ x: 4, z: 4 }, { x: 4, z: -4 }, { x: -4, z: -4 }, { x: -4, z: 4 }].map((point) => ({ ...point, radius: 0 }));
    const inner = insetLine(traceCurb(square, { closed: true }), 1);
    for (const point of inner) {
      expect(Math.max(Math.abs(point.x), Math.abs(point.y))).toBeCloseTo(3, 9);
    }
    expect(inner.some((point) => Math.abs(point.x) > 2.999 && Math.abs(point.y) > 2.999)).toBe(true);
  });
});

describe('sweepProfile、fillOutline：幾何', () => {
  it('路緣的法線是單位長，頂面朝上、正面朝外；所有三角形的正面都朝外', () => {
    const samples = traceCurb(ISLAND, { closed: true, jointFt: 10 });
    const curb = sweepProfile(samples, curbProfile(0xffffff));
    const position = curb.getAttribute('position');
    const normal = curb.getAttribute('normal');
    const index = curb.getIndex();
    for (let vertex = 0; vertex < normal.count; vertex += 1) {
      expect(Math.hypot(normal.getX(vertex), normal.getY(vertex), normal.getZ(vertex))).toBeCloseTo(1, 5);
    }
    for (let offset = 0; offset < (index?.count ?? 0); offset += 3) {
      const [a = 0, b = 0, c = 0] = [0, 1, 2].map((corner) => index?.getX(offset + corner));
      const u = [position.getX(b) - position.getX(a), position.getY(b) - position.getY(a), position.getZ(b) - position.getZ(a)] as const;
      const v = [position.getX(c) - position.getX(a), position.getY(c) - position.getY(a), position.getZ(c) - position.getZ(a)] as const;
      const face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]] as const;
      const facing = face[0] * normal.getX(a) + face[1] * normal.getY(a) + face[2] * normal.getZ(a);
      expect(facing).toBeGreaterThanOrEqual(-1e-9);
    }
    curb.computeBoundingBox();
    expect(curb.boundingBox?.max.x).toBeCloseTo(4, 6);
    expect(curb.boundingBox?.max.y).toBeCloseTo(0.5, 6);
    expect(curb.boundingBox?.min.z).toBeCloseTo(-8.5, 6);
  });

  it('填滿的鋪面朝上、面積正確，不管外框是順時針還是逆時針', () => {
    const inside = insetLine(traceCurb(ISLAND, { closed: true, arcStepDeg: 2 }), 0.5);
    for (const outline of [inside, [...inside].reverse()]) {
      const triangles = triangleNormals(fillOutline(outline, 0.4, 0xffffff));
      expect(triangles.every(({ up, area }) => area < 1e-9 || up > 0.99)).toBe(true);
      const area = triangles.reduce((sum, triangle) => sum + triangle.area, 0);
      expect(area).toBeCloseTo(7 * 16 - (4 - Math.PI) * 2.5 * 2.5, 1);
    }
    expect(fillOutline([new Vector2(0, 0), new Vector2(1, 0), new Vector2(1, 1)], 0, 0xff0000).getAttribute('color').getX(0)).toBe(1);
  });
});
