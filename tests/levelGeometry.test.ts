// 每一關的幾何：起點不壓到任何障礙物或邊界（碰撞「車永遠不與障礙物重疊」的不變量從這裡開始）、
// 目標車位在 bounds 內、不與障礙物重疊、比車身大。
import { describe, expect, test } from 'vitest';
import { mToFt } from '../src/core/units';
import {
  BOUNDS_WALL_THICKNESS_FT,
  obbCorners,
  obbFromFt,
  obbsOverlap,
  shapesOf,
  vehicleHits,
  vehicleObb,
  type Obb,
} from '../src/level/collision';
import { LEVELS } from '../src/level/levelCatalog';
import type { LevelDefinition } from '../src/level/levelSchema';
import { BUILDING_OUTLINES_FT } from '../src/level/obstacleOutlines';
import { rulesFromLevel } from '../src/level/scoring';
import { sitePlanOf } from '../src/sites';
import { VEHICLE_CONFIG_US } from '../src/vehicle/vehicleConfig';

/** 車位至少要比車身大這麼多，否則停不進去；小車位只有 16 ft 長。日本的路邊車格只有 2 m 寬，輕型車左右各剩 19 公分。 */
const MIN_SPOT_MARGIN_FT = { width: 1.5, kerbsideJapan: 1.25, length: 1 };

const CASES: readonly (readonly [string, LevelDefinition])[] = LEVELS.map(
  (level) => [level.id, level] as const,
);

/** 目標車位的矩形。 */
function spotObb(level: LevelDefinition): Obb {
  const { spot } = level.layout;
  return {
    x: spot.x,
    z: spot.z,
    halfWidthM: spot.widthM / 2,
    halfLengthM: spot.lengthM / 2,
    headingRad: spot.headingRad,
  };
}

describe.each(CASES)('%s 的幾何', (_id, level) => {
  const obstacles = level.layout.obstacles ?? [];
  const wallCount = level.boundsFt === undefined ? 0 : 4;

  test('會擋車的東西依序是 JSON 的障礙物、四面邊界、基地的路緣與街上的東西、車輪擋與鐵板的擋邊；規則由秒換成步', () => {
    const rest = obstacles.slice(level.obstaclesFt.length);
    const plan = sitePlanOf(level);
    // 邊界與車輪擋只是停住，不算碰撞；沒有基地資料的關，邊界就是牆。
    const stops = (plan?.wheelStops?.length ?? 0) + (plan?.buildings ?? []).reduce((sum, { id }) => sum + (BUILDING_OUTLINES_FT[id]?.stops?.length ?? 0), 0);
    const firstStop = rest.length - stops;
    expect(rest.map(({ limit }) => limit === true)).toEqual(rest.map((_, index) => plan !== undefined && (index < wallCount || index >= firstStop)));
    level.obstaclesFt.forEach(({ type, centerXFt, centerZFt, widthFt, lengthFt }, index) => {
      const obstacle = obstacles[index];
      // 花圃的框只是車不能去的地方，雪堤頂到也不算碰撞；牆連在一起的併成一個；其他的，外框與 JSON 寫的一樣。
      expect(obstacle?.limit === true, `第 ${index} 個`).toBe(type === 'lamp_island' || type === 'snow_bank');
      if (type !== 'lamp_island' && type !== 'wall' && type !== 'garage_column') {
        expect(mToFt(obstacle?.x ?? NaN)).toBeCloseTo(centerXFt, 9);
        expect(mToFt(obstacle?.z ?? NaN)).toBeCloseTo(centerZFt, 9);
        expect(mToFt(obstacle?.halfWidthM ?? NaN)).toBeCloseTo(widthFt / 2, 9);
        expect(mToFt(obstacle?.halfLengthM ?? NaN)).toBeCloseTo(lengthFt / 2, 9);
      }
    });
    expect(level.layout.rules).toEqual(
      rulesFromLevel(level.timeLimitS, level.targetTimeS, level.maxCollisions),
    );
  });

  test('起點不壓到任何障礙物或邊界', () => {
    expect(vehicleHits(level.layout.startState, obstacles)).toEqual([]);
  });

  test('起點的車身四角都在 bounds 內', () => {
    const { boundsFt } = level;
    if (boundsFt === undefined) {
      return;
    }
    for (const corner of obbCorners(vehicleObb(level.layout.startState))) {
      expect(mToFt(corner.x)).toBeGreaterThanOrEqual(boundsFt.minXFt);
      expect(mToFt(corner.x)).toBeLessThanOrEqual(boundsFt.maxXFt);
      expect(mToFt(corner.z)).toBeGreaterThanOrEqual(boundsFt.minZFt);
      expect(mToFt(corner.z)).toBeLessThanOrEqual(boundsFt.maxZFt);
    }
  });

  test('頭尾碰在一起的路緣算同一條：沿著它擦過去只計一次', () => {
    const curbs = obstacles.filter(({ limit }) => limit !== true).map((obstacle) => shapesOf(obstacle).flatMap(({ points, low }) => (low === true ? points : [])));
    curbs.forEach((curb, index) => {
      for (const other of curbs.slice(index + 1)) {
        expect(curb.filter((a) => other.some((b) => Math.hypot(a.x - b.x, a.z - b.z) < 0.01))).toEqual([]);
      }
    });
  });

  test('車停在車位正中央碰不到任何東西，四角都在 bounds 內', () => {
    const spot = spotObb(level);
    expect(vehicleHits({ ...level.layout.startState, x: spot.x, z: spot.z, headingRad: spot.headingRad }, obstacles)).toEqual([]);
    // 別的車、牆與柱子不能佔到車位的框裡。
    level.obstaclesFt.forEach((obstacle, index) => {
      expect(obbsOverlap(spot, obbFromFt(obstacle)), `碰撞盒 ${index}`).toBe(false);
    });
    const { boundsFt } = level;
    if (boundsFt !== undefined) {
      for (const corner of obbCorners(spot)) {
        expect(mToFt(corner.x)).toBeGreaterThanOrEqual(boundsFt.minXFt - 1e-9);
        expect(mToFt(corner.x)).toBeLessThanOrEqual(boundsFt.maxXFt + 1e-9);
        expect(mToFt(corner.z)).toBeGreaterThanOrEqual(boundsFt.minZFt - 1e-9);
        expect(mToFt(corner.z)).toBeLessThanOrEqual(boundsFt.maxZFt + 1e-9);
      }
    }
  });

  test('車位比這一關的車大：寬至少 1.5 ft（日本的路邊車格 1.25 ft）、長至少 1 ft', () => {
    const { halfWidthM, halfLengthM } = vehicleObb(level.layout.startState);
    const { width, kerbsideJapan, length } = MIN_SPOT_MARGIN_FT;
    expect(level.spotFt.widthFt - mToFt(halfWidthM * 2)).toBeGreaterThanOrEqual(level.id === 'w5_l02' ? kerbsideJapan : width);
    expect(level.spotFt.lengthFt - mToFt(halfLengthM * 2)).toBeGreaterThanOrEqual(length);
  });

  test('bounds 至少放得下一台車迴轉（比邊界厚度大得多）', () => {
    const { boundsFt } = level;
    if (boundsFt === undefined) {
      return;
    }
    expect(boundsFt.maxXFt - boundsFt.minXFt).toBeGreaterThan(VEHICLE_CONFIG_US.lengthFt + BOUNDS_WALL_THICKNESS_FT);
    expect(boundsFt.maxZFt - boundsFt.minZFt).toBeGreaterThan(VEHICLE_CONFIG_US.lengthFt + BOUNDS_WALL_THICKNESS_FT);
  });
});
