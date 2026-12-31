// 倒車雷達量的距離：正後方的牆、斜放的車、旁邊與前面的東西不算、與碰撞判定是同一把尺。
import { describe, expect, test } from 'vitest';
import { forward } from '../src/core/heading';
import { scaled } from '../src/core/outline';
import { createRng } from '../src/core/rng';
import { degToRad, ftToM, mToFt } from '../src/core/units';
import { boundsWallsFt, obbCorners, obbFromFt, obstacleOf, shapeOf, vehicleHits, type Obb, type Obstacle } from '../src/level/collision';
import { REAR_SENSOR_SIDE_MARGIN_FT, rearClearanceFt } from '../src/level/rearSensor';
import type { VehicleState } from '../src/vehicle/bicycleModel';
import { PLAYER_CARS } from '../src/vehicle/playerCars';

/** 轎車的車身：不含後視鏡寬 5.54 ft，長 15 ft，四個角是圓的。 */
const HALF_WIDTH_FT = 2.77;
const HALF_LENGTH_FT = 7.5;

function box(xFt: number, zFt: number, widthFt: number, lengthFt: number, headingDeg = 0): Obb {
  return obbFromFt({ centerXFt: xFt, centerZFt: zFt, widthFt, lengthFt, headingDeg });
}

/** 車頭朝北（−Z）時車尾在中心南邊 7.5 ft。 */
function vehicleAt(xFt: number, zFt: number, headingDeg = 0): VehicleState {
  return { x: ftToM(xFt), z: ftToM(zFt), headingRad: degToRad(headingDeg), speedMps: 0, steerRad: 0 };
}

/** 沿車尾方向直直退 distanceFt 之後的車。 */
function backedUp(vehicle: VehicleState, distanceFt: number): VehicleState {
  const ahead = forward(vehicle.headingRad);
  return {
    ...vehicle,
    x: vehicle.x - ahead.x * ftToM(distanceFt),
    z: vehicle.z - ahead.z * ftToM(distanceFt),
  };
}

/** 真的往後退，每 0.05 ft 看一次，退多遠會撞到；60 ft 以內都沒有是 Infinity。 */
function backingFt(vehicle: VehicleState, obstacle: Obstacle): number {
  for (let distanceFt = 0; distanceFt < 60; distanceFt += 0.05) {
    if (vehicleHits(backedUp(vehicle, distanceFt), [obstacle]).length > 0) {
      return distanceFt;
    }
  }
  return Number.POSITIVE_INFINITY;
}

describe('rearClearanceFt：車尾到正後方最近的東西', () => {
  test('正後方一面牆：距離是車尾到牆面的淨空', () => {
    // 車尾在 z = 7.5；牆 1 ft 厚、中心在 z = 13，近的那一面在 z = 12.5。
    expect(rearClearanceFt(vehicleAt(0, 0), [box(0, 13, 40, 1)])).toBeCloseTo(5, 9);
    expect(rearClearanceFt(vehicleAt(0, 0), [box(0, 8.5, 40, 1)])).toBeCloseTo(0.5, 9);
  });

  test('後面什麼都沒有是 Infinity；沒有任何碰撞盒也是', () => {
    expect(rearClearanceFt(vehicleAt(0, 0), [])).toBe(Number.POSITIVE_INFINITY);
    expect(rearClearanceFt(vehicleAt(0, 0), [box(30, 30, 4, 4)])).toBe(Number.POSITIVE_INFINITY);
  });

  test('車頭前面的東西不算', () => {
    expect(rearClearanceFt(vehicleAt(0, 0), [box(0, -12, 40, 1)])).toBe(Number.POSITIVE_INFINITY);
    // 前面很近、後面很遠：量到的是後面那一個。
    expect(rearClearanceFt(vehicleAt(0, 0), [box(0, -8.5, 40, 1), box(0, 30, 40, 1)])).toBeCloseTo(22, 9);
  });

  test('旁邊的東西不算：隔壁車位的車離車身 1.5 ft，雷達不叫', () => {
    const neighbours = [box(-7.5, 2, 6, 15), box(7.5, 2, 6, 15)];
    expect(rearClearanceFt(vehicleAt(0, 0), neighbours)).toBe(Number.POSITIVE_INFINITY);
    // 車尾後方、比車身寬出去 1 ft 的柱子也不算。
    expect(rearClearanceFt(vehicleAt(0, 0), [box(HALF_WIDTH_FT + 2, 12, 2, 2)])).toBe(
      Number.POSITIVE_INFINITY,
    );
  });

  test('差一點點就擦到車尾角的東西算在後面（帶子比車身每邊寬一點）', () => {
    // 柱子的內緣離車身側面 0.1 ft：在帶子裡。車尾的角是圓的，所以比正後方的 3 ft 再遠一點。
    const post = box(HALF_WIDTH_FT + 0.1 + 0.5, 11, 1, 1);
    expect(rearClearanceFt(vehicleAt(0, 0), [post])).toBeGreaterThan(3);
    expect(rearClearanceFt(vehicleAt(0, 0), [post])).toBeLessThan(3.5);
    // 內緣離車身側面超過那個餘裕：不算。
    const clear = box(HALF_WIDTH_FT + REAR_SENSOR_SIDE_MARGIN_FT + 0.01 + 0.5, 11, 1, 1);
    expect(rearClearanceFt(vehicleAt(0, 0), [clear])).toBe(Number.POSITIVE_INFINITY);
  });

  test('好幾個東西取最近的；小東西（交通錐）夾在中間也量得到', () => {
    const cone = box(1, 10, 1, 1);
    expect(rearClearanceFt(vehicleAt(0, 0), [box(0, 20, 40, 1), cone, box(0, 30, 6, 15)])).toBeCloseTo(
      2,
      9,
    );
  });

  test('斜放在後面的車：量到它最靠近車尾的那個角', () => {
    const vehicle = vehicleAt(0, 0);
    const parked = box(1, 20, 6, 15, 30);
    const nearestCornerW = Math.min(
      ...obbCorners(parked)
        .filter((corner) => Math.abs(mToFt(corner.x)) <= HALF_WIDTH_FT)
        .map((corner) => mToFt(corner.z) - HALF_LENGTH_FT),
    );
    expect(rearClearanceFt(vehicle, [parked])).toBeCloseTo(nearestCornerW, 9);
  });

  test('斜的長牆橫過車尾後方：先碰到的是車尾的一個角', () => {
    const wall = box(0, 16, 60, 1, 20);
    const clearance = rearClearanceFt(vehicleAt(0, 0), [wall]);
    // 牆面的中心線過 (0, 16)、往一邊斜 20°：車尾的角比正後方近。
    expect(clearance).toBeLessThan(16 - HALF_LENGTH_FT - 0.5);
    // 帶子比車身每邊寬一點，斜的東西會早 0.1 ft 左右。
    expect(backingFt(vehicleAt(0, 0), wall) - clearance).toBeGreaterThanOrEqual(0);
    expect(backingFt(vehicleAt(0, 0), wall) - clearance).toBeLessThan(0.15);
  });

  test('車朝任何方向、東西怎麼擺：雷達說多遠，每邊寬 3 吋的車真的往後退就是多遠碰到；說沒有就一路都碰不到', () => {
    const { sedan } = PLAYER_CARS;
    const car = { ...sedan, bodyM: scaled(sedan.bodyM, 1 + (2 * ftToM(REAR_SENSOR_SIDE_MARGIN_FT)) / sedan.bodyWidthM, 1), bodyRadiusM: sedan.bodyRadiusM + 1 };
    const random = createRng(0xb15);
    let behind = 0;
    for (let round = 0; round < 600; round += 1) {
      const vehicle = vehicleAt(random() * 40 - 20, random() * 40 - 20, random() * 360);
      const obstacle = box(random() * 80 - 40, random() * 80 - 40, 1 + random() * 12, 1 + random() * 20, random() * 360);
      // 與車身重疊的擺法在遊戲裡不會出現（撞到就被退回上一步）。
      if (vehicleHits({ ...vehicle, car }, [obstacle]).length > 0) {
        continue;
      }
      const clearance = rearClearanceFt(vehicle, [obstacle]);
      const backing = backingFt({ ...vehicle, car }, obstacle);
      if (backing === Number.POSITIVE_INFINITY) {
        // 只退 60 ft。
        expect(clearance).toBeGreaterThan(59.9);
        continue;
      }
      // 0.05 ft 是退的一步。
      expect(clearance).toBeGreaterThan(backing - 0.051);
      expect(clearance).toBeLessThan(backing + 0.001);
      behind += 1;
    }
    expect(behind).toBeGreaterThan(40);
  });

  test('後面有好幾樣東西：說的是最近的那一樣，跟它們排在第幾個沒有關係', () => {
    const random = createRng(0xb16);
    for (let round = 0; round < 400; round += 1) {
      const vehicle = vehicleAt(0, 0, 360 * random());
      const things = Array.from({ length: 6 }, () => box(60 * random() - 30, 60 * random() - 30, 0.5 + 25 * random(), 0.5 + 25 * random(), 360 * random()));
      expect(rearClearanceFt(vehicle, things)).toBe(Math.min(...things.map((thing) => rearClearanceFt(vehicle, [thing]))));
    }
  });

  test('路緣量到後輪：保險桿懸得過去，所以比量到車尾遠', () => {
    const curb: Obstacle = obstacleOf([{ ...shapeOf([{ x: ftToM(-10), z: ftToM(12) }, { x: ftToM(10), z: ftToM(12) }]), low: true }]);
    const clearance = rearClearanceFt(vehicleAt(0, 0), [curb]);
    expect(clearance).toBeGreaterThan(12 - HALF_LENGTH_FT + 1);
    expect(vehicleHits(vehicleAt(0, clearance - 0.01), [curb])).toEqual([]);
    expect(vehicleHits(vehicleAt(0, clearance + 0.01), [curb])).toEqual([0]);
  });

  test('車不能去的地方的界線不是東西，雷達不叫', () => {
    expect(rearClearanceFt(vehicleAt(0, 0), [{ ...box(0, 13, 40, 1), limit: true }])).toBe(Number.POSITIVE_INFINITY);
  });

  test('與碰撞判定同一把尺：退到差一點點不會撞，再多退一點就撞到', () => {
    const random = createRng(0x5e50);
    let checked = 0;
    for (let round = 0; round < 200; round += 1) {
      const vehicle = vehicleAt(random() * 20 - 10, random() * 20 - 10, random() * 360);
      const ahead = forward(vehicle.headingRad);
      // 擺在車尾後方 3–25 ft、左右不超出車身的方塊：最近的點一定在車身的寬度裡。
      const behindFt = HALF_LENGTH_FT + 3 + random() * 22;
      const obstacle: Obb = {
        x: vehicle.x - ahead.x * ftToM(behindFt),
        z: vehicle.z - ahead.z * ftToM(behindFt),
        halfWidthM: ftToM(0.5 + random() * 2),
        halfLengthM: ftToM(0.5 + random() * 2),
        headingRad: vehicle.headingRad,
      };
      const clearance = rearClearanceFt(vehicle, [obstacle]);
      expect(Number.isFinite(clearance)).toBe(true);
      expect(vehicleHits(backedUp(vehicle, clearance - 0.01), [obstacle])).toEqual([]);
      expect(vehicleHits(backedUp(vehicle, clearance + 0.01), [obstacle])).toEqual([0]);
      checked += 1;
    }
    expect(checked).toBe(200);
  });

  test('貼著後面的東西是 0，不會是負的', () => {
    expect(rearClearanceFt(vehicleAt(0, 0), [box(0, HALF_LENGTH_FT + 0.5, 40, 1)])).toBeCloseTo(0, 9);
  });

  test('邊界牆也量得到：場地 100 × 100 ft，車在正中央朝北，車尾離南牆 42.5 ft', () => {
    const walls = boundsWallsFt({ minXFt: -50, minZFt: -50, maxXFt: 50, maxZFt: 50 }).map(obbFromFt);
    expect(rearClearanceFt(vehicleAt(0, 0), walls)).toBeCloseTo(42.5, 9);
    // 車頭朝東（+X）：車尾對著西牆。
    expect(rearClearanceFt(vehicleAt(10, 0, 90), walls)).toBeCloseTo(60 - HALF_LENGTH_FT, 9);
    // 斜 45°：車尾對著西南角，量到的是比較近的那一面牆。
    const diagonal = rearClearanceFt(vehicleAt(0, 0, 45), walls);
    expect(diagonal).toBeGreaterThan(50);
    expect(diagonal).toBeLessThan(50 * Math.SQRT2 - HALF_LENGTH_FT + 0.01);
  });
});
