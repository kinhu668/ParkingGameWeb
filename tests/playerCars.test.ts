// 每一關開不同的車：尺寸表說得通，而且物理、碰撞、鏡頭、感應器真的照這台車的尺寸算。
import { Matrix4, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { FIXED_STEP_SECONDS } from '../src/core/gameConfig';
import { forward, headingDelta, right } from '../src/core/heading';
import type { Outline } from '../src/core/outline';
import { degToRad, ftToM, mToFt } from '../src/core/units';
import { rearWheelContacts } from '../src/effects/tireMarks';
import { vehicleHits, vehicleObb, type Obb } from '../src/level/collision';
import { parkingSpotFromFt } from '../src/level/parkingJudge';
import { rearClearanceFt } from '../src/level/rearSensor';
import { startSession, stepSession, type SessionLayout } from '../src/level/session';
import type { Terrain } from '../src/level/terrain';
import { createGameCamera } from '../src/render/gameCamera';
import { seatVehicle } from '../src/render/terrainView';
import {
  interpolateVehiclePose,
  stepVehicle,
  vehicleCorners,
  type VehicleState,
} from '../src/vehicle/bicycleModel';
import { PLAYER_CARS, PLAYER_CAR_IDS, carOf, type PlayerCar } from '../src/vehicle/playerCars';
import { VEHICLE_CONFIG_SI } from '../src/vehicle/vehicleConfig';

const SPORTS_CARS = PLAYER_CAR_IDS.filter((id) => id !== 'sedan');

function stateOf(car: PlayerCar, values: Partial<VehicleState> = {}): VehicleState {
  return { x: 0, z: 0, headingRad: 0, speedMps: 0, steerRad: 0, car, ...values };
}

function wall(xFt: number, zFt: number, widthFt: number, lengthFt: number): Obb {
  return {
    x: ftToM(xFt),
    z: ftToM(zFt),
    halfWidthM: ftToM(widthFt) / 2,
    halfLengthM: ftToM(lengthFt) / 2,
    headingRad: 0,
  };
}

describe('尺寸表', () => {
  test('沒寫哪一台 = 規格的轎車；它的尺寸就是規格 §4 的數值，前後懸對稱', () => {
    const car = carOf({});
    expect(car).toBe(PLAYER_CARS.sedan);
    expect(car.lengthM).toBe(VEHICLE_CONFIG_SI.lengthM);
    expect(car.widthM).toBe(VEHICLE_CONFIG_SI.widthM);
    expect(car.heightM).toBe(VEHICLE_CONFIG_SI.heightM);
    expect(car.wheelbaseM).toBe(VEHICLE_CONFIG_SI.wheelbaseM);
    expect(car.frontAxleM).toBe(car.rearAxleM);
  });

  test.each(SPORTS_CARS)('%s 不比規格的轎車大（路寬、淨空、鏡頭擺位都還成立）', (id) => {
    const car = PLAYER_CARS[id];
    expect(car.lengthM).toBeLessThanOrEqual(VEHICLE_CONFIG_SI.lengthM);
    expect(car.widthM).toBeLessThanOrEqual(VEHICLE_CONFIG_SI.widthM);
    expect(car.heightM).toBeLessThanOrEqual(VEHICLE_CONFIG_SI.heightM);
    expect(car.wheelbaseM).toBeLessThan(VEHICLE_CONFIG_SI.wheelbaseM);
  });

  test.each(PLAYER_CAR_IDS)('%s 的數字互相說得通', (id) => {
    const car = PLAYER_CARS[id];
    expect(car.id).toBe(id);
    expect(car.frontAxleM + car.rearAxleM).toBeCloseTo(car.wheelbaseM, 12);
    // 前後輪都在車身的長度裡，輪胎的外側不超出車身。
    expect(car.frontAxleM + car.tireRadiusM).toBeLessThan(car.lengthM / 2);
    expect(car.rearAxleM + car.tireRadiusM).toBeLessThan(car.lengthM / 2);
    expect(car.trackM + car.tireWidthM).toBeLessThanOrEqual(car.bodyWidthM);
    expect(car.rimRadiusM).toBeLessThan(car.tireRadiusM);
    // 碰撞外形比含後視鏡的車寬窄。
    expect(car.bodyWidthM).toBeLessThan(car.widthM);
    // 駕駛坐在左邊、車頂底下；引擎蓋鏡頭在中線上、眼睛前方、車頭之內。
    const [eyeRight, eyeUp, eyeAhead] = car.eyeM;
    const [hoodRight, hoodUp, hoodAhead] = car.hoodEyeM;
    expect(eyeRight).toBeLessThan(0);
    expect(eyeUp).toBeLessThan(car.heightM - ftToM(0.4));
    expect(hoodRight).toBe(0);
    expect(hoodUp).toBeLessThan(car.heightM);
    expect(hoodAhead).toBeGreaterThan(eyeAhead);
    expect(hoodAhead).toBeLessThan(car.lengthM / 2);
    expect(car.lampOffsetM).toBeLessThan(car.bodyWidthM / 2);
    expect(new Set(car.paints).size).toBe(car.paints.length);
  });
});

describe.each(PLAYER_CAR_IDS)('%s 開起來', (id) => {
  const car = PLAYER_CARS[id];

  test('方向盤打到底：後軸的迴轉半徑 = 這台車的軸距 ÷ tan 35°', () => {
    const steerRad = VEHICLE_CONFIG_SI.maxSteerRad;
    const speedMps = 2;
    const axleOf = (state: VehicleState) => {
      const ahead = forward(state.headingRad);
      return { x: state.x - ahead.x * car.rearAxleM, z: state.z - ahead.z * car.rearAxleM };
    };
    let state = stateOf(car, { speedMps, steerRad });
    const start = axleOf(state);
    const side = right(0);
    const radiusM = car.wheelbaseM / Math.tan(steerRad);
    const center = { x: start.x + side.x * radiusM, z: start.z + side.z * radiusM };
    let turnedRad = 0;
    while (turnedRad < Math.PI) {
      const next = { ...stepVehicle(state, { throttle: 0, steer: 1 }, FIXED_STEP_SECONDS), speedMps };
      turnedRad += headingDelta(state.headingRad, next.headingRad);
      state = next;
      const axle = axleOf(state);
      expect(Math.hypot(axle.x - center.x, axle.z - center.z) / radiusM).toBeCloseTo(1, 2);
    }
  });

  test('開車、撞牆反彈、算圖內插之後還是同一台車', () => {
    const layout: SessionLayout = {
      spot: parkingSpotFromFt({
        centerXFt: 100,
        centerZFt: 100,
        widthFt: 9,
        lengthFt: 18,
        headingDeg: 0,
        angleToleranceDeg: 8,
      }),
      startState: stateOf(car),
      obstacles: [wall(0, -14, 20, 2)],
    };
    let session = startSession(layout);
    let previous = session;
    while (session.collisions === 0) {
      previous = session;
      session = stepSession(session, { throttle: 1, steer: 0 });
    }
    expect(session.vehicle.car).toBe(car);
    expect(interpolateVehiclePose(previous.vehicle, session.vehicle, 0.5).car).toBe(car);
    // 車頭停在牆前：看起來碰到才算碰到。
    const gapFt = 13 - mToFt(-session.vehicle.z + car.lengthM / 2);
    expect(gapFt).toBeGreaterThanOrEqual(0);
    expect(gapFt).toBeLessThan(0.4);
  });

  test('停車判定看含後視鏡的外框，碰撞看車身', () => {
    const state = stateOf(car, { x: 3, z: -4, headingRad: degToRad(30) });
    const [frontLeft, frontRight, , rearLeft] = vehicleCorners(state);
    expect(Math.hypot(frontLeft.x - frontRight.x, frontLeft.z - frontRight.z)).toBeCloseTo(car.widthM, 9);
    expect(Math.hypot(frontLeft.x - rearLeft.x, frontLeft.z - rearLeft.z)).toBeCloseTo(car.lengthM, 9);
    const body = vehicleObb(state);
    expect(body.halfWidthM * 2).toBeCloseTo(car.bodyWidthM, 9);
    expect(body.halfLengthM * 2).toBeCloseTo(car.lengthM, 9);
    const besideFt = mToFt(car.bodyWidthM) / 2;
    expect(vehicleHits(stateOf(car), [wall(besideFt + 1.01, 0, 2, 30)])).toEqual([]);
    expect(vehicleHits(stateOf(car), [wall(besideFt + 0.99, 0, 2, 30)])).toEqual([0]);
  });

  test('輪胎的外形不隨方向盤轉：打滿時最多比畫出來的前輪早 0.3 ft 碰到路緣，打直時最多晚 0.2 ft；後輪剛剛好', () => {
    const [half, reach] = [mToFt(car.tireWidthM) / 2, Math.sqrt(mToFt(car.tireRadiusM) ** 2 - (mToFt(car.tireRadiusM) - 0.5) ** 2)];
    const drawn: Outline = [[-half, reach], [half, reach], [half, -reach], [-half, -reach]];
    /** 往 towardRad 那個方向，外形從輪胎中心伸出去多遠；輪胎先轉 steerRad。 */
    const extentFt = (outline: Outline, towardRad: number, steerRad = 0): number =>
      Math.max(...outline.map(([x, y]) => x * Math.cos(towardRad + steerRad) + y * Math.sin(towardRad + steerRad)));
    const sides = [-car.trackM / 2, car.trackM / 2];
    const centers = [...sides.map((x) => [x, car.frontAxleM] as const), ...sides.map((x) => [x, -car.rearAxleM] as const)];
    car.tiresM.forEach((tire, index) => {
      const [x, y] = centers[index] ?? [NaN, NaN];
      const outline = tire.map(([right, ahead]) => [mToFt(right - x), mToFt(ahead - y)] as const);
      const isFront = index < 2;
      for (let toward = 0; toward < 360; toward += 5) {
        for (let steer = isFront ? -35 : 0; steer <= (isFront ? 35 : 0); steer += 5) {
          const early = extentFt(outline, degToRad(toward)) - extentFt(drawn, degToRad(toward), degToRad(steer));
          expect(early).toBeLessThan(isFront ? 0.3 : 1e-9);
          expect(early).toBeGreaterThan(!isFront ? -1e-9 : steer === 0 ? -0.21 : -0.5);
        }
      }
    });
  });

  test('倒車感應器從這台車的車尾量起；輪胎痕從後輪底下畫', () => {
    const rearFt = mToFt(car.lengthM) / 2;
    expect(rearClearanceFt(stateOf(car), [wall(0, rearFt + 5 + 1, 40, 2)])).toBeCloseTo(5, 1);
    const { left, right: rightWheel } = rearWheelContacts(stateOf(car));
    expect(rightWheel.x - left.x).toBeCloseTo(car.trackM, 9);
    expect(left.z).toBeCloseTo(car.rearAxleM, 9);
  });

  test('前輪在坡上、後輪還在平地：四個輪子都貼地，車身不浮不陷', () => {
    // x 方向是平的，z < 0（車頭那一邊）每前進 1 m 升高 0.1 m。
    const heightAt = (_x: number, z: number): number => Math.max(-z, 0) * 0.1;
    const terrain = { heightAt } as unknown as Terrain;
    const pose = stateOf(car);
    const seat: Matrix4 = seatVehicle(terrain, pose);
    for (const alongM of [car.frontAxleM, -car.rearAxleM]) {
      for (const acrossM of [-car.trackM / 2, car.trackM / 2]) {
        const wheel = new Vector3(acrossM, 0, -alongM).applyMatrix4(seat);
        expect(wheel.y).toBeCloseTo(heightAt(wheel.x, wheel.z), 2);
      }
    }
  });

  test('駕駛座與引擎蓋鏡頭在這台車自己的位置', () => {
    const pose = stateOf(car, { x: 5, z: 6 });
    for (const [view, [rightM, upM, aheadM]] of [
      ['cockpit', car.eyeM],
      ['hood', car.hoodEyeM],
    ] as const) {
      const { position } = createGameCamera(view, pose).camera;
      expect(position.x - pose.x).toBeCloseTo(rightM, 9);
      expect(position.y).toBeCloseTo(upM, 9);
      expect(pose.z - position.z).toBeCloseTo(aheadM, 9);
    }
  });
});
