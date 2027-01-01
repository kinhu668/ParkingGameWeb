// 日本的街：60 公分一塊的路緣石與側溝、斜下去的人行道、U 形的車格線、車輪擋、側溝蓋、導盲磚，與挖空的河道。不開 WebGL。
import { Box3, Group, Mesh, ShaderLib, Vector3, type BufferGeometry, type MeshStandardMaterial } from 'three';
import { describe, expect, test } from 'vitest';
import { DEFAULT_SEED } from '../src/core/gameConfig';
import { mToFt } from '../src/core/units';
import { WHEEL_STOP_FT } from '../src/level/obstacleOutlines';
import { createGround } from '../src/props/ground';
import { gutterLidParts, manholeParts, tactileParts, wheelStopParts } from '../src/props/japanStreet';
import { createRiver } from '../src/props/river';
import { createSiteGround } from '../src/props/siteGround';
import { QUALITY_PRESETS } from '../src/render/renderConfig';
import { MARKET } from '../src/sites/market';
import type { SitePlan } from '../src/sites/sitePlan';

/** 什麼都沒有的一塊地。 */
const EMPTY: SitePlan = {
  ...MARKET,
  street: null, curbs: [], blocks: [], beds: [], planters: [], walks: [], ramps: [], warningTiles: [], cornerFills: [], gutters: [], inlets: [], stripes: [], marks: [], posts: [],
  monument: null, bollards: [], furniture: [], trees: [], lamps: [], cars: [], hedges: [], buildings: [], treeLines: [], backdrops: [], groundCover: [], raised: [], japan: '東都',
};

interface Corner {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

function cornersOf(geometry: BufferGeometry, scale = 1): Corner[] {
  const at = geometry.getAttribute('position');
  return Array.from({ length: at.count }, (_, index) => ({ x: at.getX(index) * scale, y: at.getY(index) * scale, z: at.getZ(index) * scale }));
}

/** 基地裡的一個網格，每一個頂點換成英尺。 */
function ground(plan: Partial<SitePlan>, name: string): Corner[] {
  const mesh = createSiteGround({ ...EMPTY, ...plan }, 'high', new Group()).getObjectByName(name);
  return mesh instanceof Mesh ? cornersOf(mesh.geometry as BufferGeometry, mToFt(1)) : [];
}

const range = (values: readonly number[]): readonly [number, number] => [Math.min(...values), Math.max(...values)];

test('人行道的小磚：只鋪在人行道與街角上，路緣與沒要求的基地都沒有', () => {
  const plan = { curbs: [{ paint: 'plain', points: [{ x: -30, z: 10 }, { x: 30, z: 10 }] }], walks: [{ rect: [-30, 2, 30, 9] }] } as const;
  const paving = (pavers?: true): Mesh<BufferGeometry, MeshStandardMaterial> =>
    createSiteGround({ ...EMPTY, ...plan, ...(pavers === undefined ? {} : { pavers }) }, 'low', new Group()).getObjectByName('sitePavement') as never;
  expect(paving().geometry.getAttribute('paver')).toBeUndefined();
  const { geometry, material } = paving(true);
  const paver = geometry.getAttribute('paver');
  cornersOf(geometry, mToFt(1)).forEach(({ z }, index) => expect(paver.getX(index)).toBe(z < 9.2 ? 1 : 0));
  const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
  material.onBeforeCompile(shader as never, undefined as never);
  expect(shader.vertexShader).toContain('attribute float paver;');
  expect(shader.fragmentShader).toContain('vPaver.z > 0.5');
});

describe('路緣', () => {
  const kerb = { paint: 'plain', points: [{ x: -30, z: 10 }, { x: 30, z: 10 }] } as const;
  /** 縫的位置：正面底下一排頂點裡，靠得很近的兩個的中間。 */
  const joints = (corners: readonly Corner[]): number[] => {
    const xs = [...new Set(corners.filter(({ y, z }) => y < 1e-6 && Math.abs(z - 10) < 1e-3).map(({ x }) => Number(x.toFixed(3))))].sort((a, b) => a - b);
    return xs.slice(1).flatMap((x, index) => (x - (xs[index] ?? x) < 0.1 ? [(x + (xs[index] ?? x)) / 2] : []));
  };

  test('一塊 60 公分；太遠的那一段不畫縫；不是日本的還是 10 ft', () => {
    const near = joints(ground({ curbs: [kerb] }, 'sitePavement'));
    expect(near.length).toBe(29);
    for (const [index, x] of near.slice(1).entries()) {
      expect(x - (near[index] ?? NaN)).toBeCloseTo(2, 2);
    }
    expect(joints(ground({ curbs: [{ ...kerb, far: true }] }, 'sitePavement'))).toEqual([]);
    const { japan: _, ...elsewhere } = EMPTY;
    const plain = createSiteGround({ ...elsewhere, curbs: [kerb] }, 'high', new Group()).getObjectByName('sitePavement') as Mesh<BufferGeometry>;
    expect(joints(cornersOf(plain.geometry, mToFt(1))).length).toBe(5);
  });

  test('側溝與路緣連在一起，伸到車道上多寬照資料，貼著地', () => {
    // 往東走，車道在右手邊（南）。
    const [north, south] = range(ground({ curbs: [{ ...kerb, gutterFt: 1.15 }] }, 'sitePavement').map(({ z }) => z));
    expect(south).toBeCloseTo(11.15, 3);
    expect(north).toBeCloseTo(9.5, 3);
    expect(Math.max(...ground({ curbs: [{ ...kerb, gutterFt: 1.15 }] }, 'sitePavement').filter(({ z }) => z > 10.1).map(({ y }) => y))).toBeLessThan(0.02);
  });
});

test('斜的人行道從一頭的高度均勻降到另一頭', () => {
  const walk = ground({ walks: [{ rect: [0, 0, 2.5, 8], heights: [0.5, 0.02, 0.5, 0.02] }] }, 'sitePavement').filter(({ y }) => y > 0.001);
  for (const { x, y } of walk) {
    expect(y).toBeCloseTo(0.5 - (0.48 * x) / 2.5, 3);
  }
  expect(range(walk.map(({ y }) => y))[0]).toBeCloseTo(0.02, 3);
});

test('U 形的雙線：兩條線之間是真的半圓', () => {
  const points = [{ x: -0.5, z: 0 }, { x: -0.5, z: 10, radius: 0.5 }, { x: 0.5, z: 10, radius: 0.5 }, { x: 0.5, z: 0 }];
  const line = ground({ curvedLines: [{ points, width: 0.33, color: 'white' }] }, 'sitePaint');
  const bend = line.filter(({ z }) => z > 9.5 + 1e-3);
  expect(bend.length).toBeGreaterThan(40);
  for (const { x, z } of bend) {
    expect(Math.abs(Math.hypot(x, z - 9.5) - 0.5)).toBeCloseTo(0.165, 3);
  }
});

describe('車輪擋', () => {
  const plan: SitePlan = { ...EMPTY, wheelStops: [{ x: 5, z: -3, headingDeg: 0 }, { x: 20, z: 8, headingDeg: 90 }] };
  const boxes = (part: 'concrete' | 'tape'): Box3[] => wheelStopParts(plan, part).map((geometry) => new Box3().setFromPoints(cornersOf(geometry).map(({ x, y, z }) => new Vector3(x, y, z))));

  test('大小與碰撞用的一樣，橫在車頭前面', () => {
    const [first, second] = [new Box3(), new Box3()];
    for (const box of [...boxes('concrete'), ...boxes('tape')]) {
      (box.min.x < 10 ? first : second).union(box);
    }
    const size = new Vector3();
    expect(first.getSize(size).toArray().map((side) => Number(side.toFixed(3)))).toEqual([WHEEL_STOP_FT.length, WHEEL_STOP_FT.height, WHEEL_STOP_FT.depth]);
    expect(second.getSize(size).toArray().map((side) => Number(side.toFixed(3)))).toEqual([WHEEL_STOP_FT.depth, WHEEL_STOP_FT.height, WHEEL_STOP_FT.length]);
    expect(first.getCenter(size).toArray().map((at) => Number(at.toFixed(3)))).toEqual([5, WHEEL_STOP_FT.height / 2, -3]);
  });

  test('兩端是黃色的反光片，中間是水泥，頭尾相接', () => {
    expect(boxes('concrete').length).toBe(2);
    expect(boxes('tape').length).toBe(4);
    const [middle] = boxes('concrete');
    const [west] = boxes('tape');
    expect(west?.max.x).toBeCloseTo(middle?.min.x ?? NaN, 6);
  });

  test('每一面都朝外', () => {
    for (const geometry of [...wheelStopParts(plan, 'concrete'), ...wheelStopParts(plan, 'tape')]) {
      const normals = geometry.getAttribute('normal');
      expect(Array.from({ length: normals.count }, (_, index) => normals.getY(index)).every((up) => up >= -1e-6)).toBe(true);
    }
  });
});

test('側溝蓋：60 公分一塊，輪子壓得過去', () => {
  for (const [line, axis] of [[[-10, 9.34, 10, 9.34], 'x'], [[9.34, -10, 9.34, 10], 'z']] as const) {
    const [walls, ditch, ...lids] = gutterLidParts({ ...EMPTY, gutterLids: [{ line }] });
    expect(lids.length).toBe(10);
    const edges = lids.map((lid) => range(cornersOf(lid).map((corner) => corner[axis])));
    expect((edges[1]?.[0] ?? NaN) - (edges[0]?.[0] ?? NaN)).toBeCloseTo(1.97, 6);
    expect((edges[1]?.[0] ?? NaN) - (edges[0]?.[1] ?? NaN)).toBeCloseTo(0.09, 6);
    for (const part of [walls, ditch, ...lids]) {
      expect(range(cornersOf(part as BufferGeometry).map(({ y }) => y))[1]).toBeLessThan(0.05);
    }
  }
});

test('人孔蓋：直徑 60 公分，比路面高不到 1 公分', () => {
  const parts = manholeParts({ ...EMPTY, manholes: [{ x: 5, z: 7 }] });
  const corners = parts.flatMap((part) => cornersOf(part));
  expect(Math.max(...corners.map(({ x, z }) => Math.hypot(x - 5, z - 7)))).toBeLessThan(1.2);
  expect(range(corners.map(({ y }) => y))[1]).toBeLessThan(0.033);
});

test('導盲磚：凸起的長條順著長的那一邊；低畫質只有黃色的磚', () => {
  for (const [rect, axis] of [[[0, 0, 1, 20], 'z'], [[0, 0, 20, 1], 'x']] as const) {
    const [strip, ...bars] = tactileParts({ ...EMPTY, tactile: [rect] }, 'high');
    expect(strip).toBeDefined();
    expect(bars.length).toBe(4 * 20);
    for (const bar of bars) {
      const [from, to] = range(cornersOf(bar).map((corner) => corner[axis]));
      expect(to - from).toBeGreaterThan(0.8);
    }
    expect(tactileParts({ ...EMPTY, tactile: [rect] }, 'low').length).toBe(1);
  }
});

describe('河', () => {
  const plan = { x0: 14.2, x1: 56.4, dropFt: 7.9 } as const;

  test('地面在兩岸之間是空的，其他地方照舊', () => {
    const quality = { ...QUALITY_PRESETS.low.ground, textureSizePx: 32 };
    const make = (river?: typeof plan): Mesh => createGround(DEFAULT_SEED, quality, 1, undefined, undefined, undefined, undefined, river);
    const xs = cornersOf(make(plan).geometry as BufferGeometry, mToFt(1)).map(({ x }) => x);
    expect(xs.filter((x) => x > 14.21 && x < 56.39)).toEqual([]);
    expect(xs.some((x) => Math.abs(x - 14.2) < 1e-3) && xs.some((x) => Math.abs(x - 56.4) < 1e-3)).toBe(true);
    const [west, east] = range(xs);
    const [plainWest, plainEast] = range(cornersOf(make().geometry as BufferGeometry, mToFt(1)).map(({ x }) => x));
    expect([west, east]).toEqual([plainWest, plainEast]);
  });

  test.each([['low', true], ['high', true], ['low', false], ['high', false]] as const)('%s、落櫻 %s：水面剛好填滿兩岸之間，著色器接得進 three 的原始碼', (detail, petals) => {
    const river = createRiver(plan, petals, detail, { value: 0 });
    const corners = cornersOf(river.geometry as BufferGeometry, mToFt(1));
    expect(range(corners.map(({ x }) => x)).map((x) => Number(x.toFixed(3)))).toEqual([14.2, 56.4]);
    expect(corners.every(({ y }) => Math.abs(y + 7.9) < 1e-3)).toBe(true);
    const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
    (river.material as MeshStandardMaterial).onBeforeCompile(shader as never, undefined as never);
    expect(shader.fragmentShader).toContain('petalCover( drift, raft( drift ) )');
    expect(shader.fragmentShader.includes('#define RIVER_PETALS')).toBe(petals);
    expect(shader.fragmentShader.includes('#define RIVER_HIGH')).toBe(detail === 'high');
    expect(Object.keys(shader.uniforms)).toEqual(['time']);
    // 有花瓣與沒有的是兩支程式，快取不能混用。
    const keyOf = (withPetals: boolean): string => (createRiver(plan, withPetals, detail, { value: 0 }).material as MeshStandardMaterial).customProgramCacheKey();
    expect(keyOf(true)).not.toBe(keyOf(false));
  });
});
