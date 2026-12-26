// 斜坡街道的維多利亞式排屋（docs/web-c3-plan.md §9）：擺放、階梯狀的高度、地基，以及幾何真的是水平的。
import { InstancedMesh, Mesh, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { degToRad, ftToM, mToFt } from '../src/core/units';
import { slopeTestLevel } from '../src/level/slopeTestLevel';
import { slopedPlane } from '../src/level/terrain';
import { createEnvironmentLayout, SIDEWALK_FT, SIDEWALK_HEIGHT_FT } from '../src/props/environmentLayout';
import { createHillStreet, lotMatrix } from '../src/props/hillStreet';
import { victorianLotParts } from '../src/props/victorianHouse';
import { hillEnds } from '../src/props/hillVista';
import { LOT_DEPTH_FT, streetSpan, victorianLots, type VictorianLot } from '../src/props/victorianRow';
import { clearFraction, collectCameraBlockers } from '../src/render/cameraBlockers';
import { qualitySettings } from '../src/render/quality';

const GRADES = [12, 20, 25] as const;

function streetAt(grade: number) {
  const level = slopeTestLevel(grade);
  const { terrain } = level.layout;
  const bounds = level.boundsFt;
  if (terrain === undefined || bounds === undefined) {
    throw new Error('試作關沒有坡度或邊界');
  }
  const lots = victorianLots(bounds, level.startFt.xFt, terrain, 7);
  const groundFt = (x: number, z: number): number => mToFt(terrain.heightAt(ftToM(x), ftToM(z)));
  const row = (facingDeg: number): VictorianLot[] =>
    lots.filter((lot) => lot.facingDeg === facingDeg).sort((a, b) => a.xFt - b.xFt);
  return { level, terrain, bounds, lots, groundFt, north: row(180), south: row(0), bottom: row(270) };
}

describe.each(GRADES)('%i%% 的坡', (grade) => {
  const { terrain, bounds, lots, groundFt, north, south, bottom, level } = streetAt(grade);

  test('同一個種子永遠是同一條街，換種子就不同', () => {
    const again = victorianLots(bounds, level.startFt.xFt, terrain, 7);
    expect(again).toEqual(lots);
    expect(victorianLots(bounds, level.startFt.xFt, terrain, 8)).not.toEqual(lots);
  });

  test('兩側的房子一棟比一棟低，落差就是坡度 × 間距', () => {
    for (const row of [north, south]) {
      expect(row.length).toBeGreaterThanOrEqual(12);
      for (let index = 1; index < row.length; index += 1) {
        const [upper, lower] = [row[index - 1], row[index]];
        if (upper === undefined || lower === undefined) {
          throw new Error('少一塊地');
        }
        // 前一塊的上坡端到後一塊的上坡端，剛好是前一塊的寬度；兩塊地相接、不重疊。
        expect(upper.baseFt - lower.baseFt).toBeCloseTo((upper.widthFt * grade) / 100, 6);
        expect(lower.xFt - upper.xFt).toBeCloseTo((upper.widthFt + lower.widthFt) / 2, 6);
      }
    }
  });

  test('平台比正面的路面高，地基比地底下最低的地面深；都在人行道外面', () => {
    for (const lot of [...north, ...south]) {
      const away = lot.facingDeg === 180 ? -1 : 1;
      for (const across of [-0.5, 0, 0.5]) {
        const x = lot.xFt + across * lot.widthFt;
        for (const back of [0, LOT_DEPTH_FT]) {
          expect(lot.footFt).toBeLessThan(groundFt(x, lot.zFt + away * back));
        }
        expect(lot.baseFt - SIDEWALK_HEIGHT_FT - groundFt(x, lot.zFt)).toBeGreaterThan(0.49);
      }
      const outside = lot.facingDeg === 180 ? bounds.minZFt - lot.zFt : lot.zFt - bounds.maxZFt;
      expect(outside).toBeCloseTo(SIDEWALK_FT, 9);
    }
  });

  test('坡底的一排在同一個高度；中間留路', () => {
    const { foot } = hillEnds(streetSpan(bounds), terrain);
    expect(foot.direction).toBe(1);
    expect(foot.heightFt).toBeLessThan(groundFt(bounds.maxXFt, 0));
    expect(bottom.length).toBeGreaterThanOrEqual(4);
    for (const lot of bottom) {
      expect(lot.baseFt).toBeCloseTo(foot.heightFt + 0.5, 9);
      expect(lot.xFt).toBeGreaterThan(foot.startXFt);
      expect(Math.abs(lot.zFt) - lot.widthFt / 2).toBeGreaterThan(20);
    }
  });

  test('石階最底下那一階的踏面比人行道高不到一階，底部埋在地下', () => {
    const lot = north[5];
    if (lot === undefined) {
      throw new Error('少一塊地');
    }
    // 石階是石頭零件裡正面（−Z 端）離人行道最近的：從最低的一階往上找。
    const parts = victorianLotParts(lot, 'high').stone.map((geometry) => {
      geometry.computeBoundingBox();
      return geometry.boundingBox;
    });
    const steps = parts.filter((box) => box !== null && Math.abs(box.max.x - box.min.x - 5) < 1e-6);
    expect(steps.length).toBeGreaterThanOrEqual(6);
    const lowest = Math.min(...steps.map((box) => box?.max.y ?? NaN));
    const first = steps[0];
    // 本地 +X 在北側是世界的 −X；踏面兩端底下的人行道頂面，最高的那一端也要在踏面下面。
    const walk = [first?.min.x ?? NaN, first?.max.x ?? NaN].map(
      (x) => groundFt(lot.xFt - x, lot.zFt) + SIDEWALK_HEIGHT_FT - lot.baseFt,
    );
    expect(lowest - Math.max(...walk)).toBeGreaterThan(0);
    expect(lowest - Math.max(...walk)).toBeLessThan(0.7);
    for (const step of steps) {
      expect(step?.min.y).toBeCloseTo(lot.footFt - lot.baseFt, 5);
    }
  });
});

test('相鄰的房子不同色；三種屋頂都有；花園只在南側正對起點', () => {
  const { north, south, bottom, level } = streetAt(12);
  for (const row of [north, south]) {
    row.slice(1).forEach((lot, index) => {
      expect(lot.palette).not.toBe(row[index]?.palette);
    });
  }
  expect(new Set([...north, ...south].map((lot) => lot.roof))).toEqual(new Set(['gable', 'turret', 'cornice']));
  const gardens = south.filter((lot) => lot.kind === 'garden');
  expect(gardens.length).toBeGreaterThanOrEqual(2);
  for (const garden of gardens) {
    expect(Math.abs(garden.xFt - level.startFt.xFt)).toBeLessThan(34);
  }
  expect([...north, ...bottom].every((lot) => lot.kind === 'house')).toBe(true);
  // 挨著花園的側牆看得到：只有那兩面與整排的兩端開窗。
  expect(south.filter((lot) => lot.kind === 'house').flatMap((lot) => lot.openSides)).toHaveLength(4);
});

test('坡往反方向時，坡底也換到另一頭，那一排仍然面向上坡', () => {
  const { bounds } = streetAt(12);
  const terrain = slopedPlane(degToRad(270), 12);
  const { foot } = hillEnds(streetSpan(bounds), terrain);
  expect(foot.direction).toBe(-1);
  expect(foot.startXFt).toBeLessThan(bounds.minXFt);
  const bottom = victorianLots(bounds, 0, terrain, 7).filter((lot) => lot.facingDeg === 90);
  expect(bottom.length).toBeGreaterThanOrEqual(4);
});

test('房子本身的幾何是水平垂直的：轉到世界座標之後樓層的橫帶沒有斜度，正面不超出這塊地', () => {
  const { north } = streetAt(20);
  for (const lot of north) {
    const matrix = lotMatrix(lot);
    const up = new Vector3().setFromMatrixColumn(matrix, 1).normalize();
    expect(up.y).toBeCloseTo(1, 12);
    const { painted, fine, stone, glass } = victorianLotParts(lot, 'low');
    for (const geometry of [...painted, ...fine, ...stone, ...glass]) {
      geometry.computeBoundingBox();
      const box = geometry.boundingBox;
      expect(box?.min.z).toBeGreaterThanOrEqual(-0.2);
      expect(box?.max.z).toBeLessThanOrEqual(LOT_DEPTH_FT + 0.1);
      expect(Math.max(-(box?.min.x ?? NaN), box?.max.x ?? NaN)).toBeLessThan(lot.widthFt / 2 + 1.5);
    }
  }
});

test('整組最多 22 個 draw call；低面數 11.3 萬、高面數 23 萬個三角形以內，其中 4 萬個以內畫進陰影貼圖', () => {
  const { terrain, bounds, level } = streetAt(20);
  for (const [detail, limit] of [['low', 113_000], ['high', 230_000]] as const) {
    let meshes = 0;
    let triangles = 0;
    let shadowTriangles = 0;
    createHillStreet(bounds, level.startFt.xFt, terrain, detail).traverse((object) => {
      if (object instanceof Mesh) {
        meshes += 1;
        const count = ((object.geometry.getIndex()?.count ?? NaN) / 3) * (object instanceof InstancedMesh ? object.count : 1);
        triangles += count;
        shadowTriangles += object.castShadow ? count : 0;
        for (const value of object.geometry.getAttribute('position').array) {
          expect(Number.isFinite(value)).toBe(true);
        }
      }
    });
    expect(meshes).toBeLessThanOrEqual(22);
    expect(triangles).toBeLessThan(limit);
    expect(shadowTriangles).toBeLessThan(40_000);
  }
});

test('跟車鏡頭的擋塊包住門廊與凸窗：鏡頭往房子退，停在它們的前緣之前', () => {
  const { terrain, bounds, north, level } = streetAt(20);
  const blockers = collectCameraBlockers(createHillStreet(bounds, level.startFt.xFt, terrain, 'low'));
  const at = (lot: VictorianLot, back: number) => ({
    x: ftToM(lot.xFt),
    y: ftToM(15),
    z: ftToM(lot.zFt - back),
  });
  for (const lot of north) {
    const reached = 30 * clearFraction(at(lot, -5), at(lot, 25), blockers, 0) - 5;
    expect(reached).toBeCloseTo(8, 3);
  }
});

test('斜坡的街道沒有店面與公園；同一關 0% 仍然是平地的街道', () => {
  const props = qualitySettings('medium').props;
  const sloped = createEnvironmentLayout(slopeTestLevel(12), props);
  const flat = createEnvironmentLayout(slopeTestLevel(0), props);
  expect(sloped?.lot.windows).toEqual([]);
  expect(sloped?.signs.map((sign) => sign.text)).toEqual(['OAK ST', '2 HR PARKING']);
  expect(flat?.lot.windows.length).toBeGreaterThan(0);
  expect(flat?.lot.stallLines).toEqual(sloped?.lot.stallLines);
});
