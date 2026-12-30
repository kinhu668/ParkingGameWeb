// 測試共用：用真正的物理開車。產生「沿直線開到車位中心附近停下」的逐步輸入，或照寫好的幾段路開。
import { FIXED_STEP_SECONDS, PHYSICS_HZ } from '../src/core/gameConfig';
import { ftToM } from '../src/core/units';
import type { ParkingSpot } from '../src/level/parkingJudge';
import { startSession, stepSession, type Session, type SessionLayout } from '../src/level/session';
import { stepVehicle, type DriveInput, type VehicleState } from '../src/vehicle/bicycleModel';
import { VEHICLE_CONFIG_SI } from '../src/vehicle/vehicleConfig';

export const IDLE: DriveInput = { throttle: 0, steer: 0 };

/** 找不到停下來的時機就放棄的步數上限（60 秒）。 */
const MAX_APPROACH_STEPS = 3600;

/**
 * 車已經對準車位中心（中心在車的行進直線上）時，回傳每一步的輸入：
 * 先踩油門（throttle = 1 前進、−1 倒車），離中心的距離不超過剎車的煞停距離後改踩剎車直到停下。
 * 停下的位置離車位中心不到一步的行進距離（最高速時約 0.44 ft）。
 */
export function inputsToStopAtSpotCenter(
  start: VehicleState,
  spot: ParkingSpot,
  throttle: 1 | -1,
): DriveInput[] {
  const inputs: DriveInput[] = [];
  let vehicle = start;
  let braking = false;
  for (let step = 0; step < MAX_APPROACH_STEPS; step += 1) {
    const remainingM = Math.hypot(spot.x - vehicle.x, spot.z - vehicle.z);
    const stoppingM = vehicle.speedMps ** 2 / (2 * VEHICLE_CONFIG_SI.brakeMps2);
    if (remainingM <= stoppingM) {
      braking = true;
    }
    if (braking && vehicle.speedMps === 0) {
      return inputs;
    }
    const input: DriveInput = braking ? { ...IDLE, brake: true } : { ...IDLE, throttle };
    inputs.push(input);
    vehicle = stepVehicle(vehicle, input, FIXED_STEP_SECONDS);
  }
  throw new Error('車沒有在步數上限內停下');
}

/** 照著幾段路開的時候，車速到這裡就放開油門（m/s，約 5 mph）。 */
const LEG_SPEED_MPS = 2.4;

/**
 * 從起點照著幾段路開，每一段停下來再換。一段 = 檔位（F 前進、R 倒車）＋方向盤（L、R 打到底，- 正中）＋幾英尺，
 * 例如 "R-12.5 FL8"。
 */
export function driveLegs(layout: SessionLayout, legs: string): Session {
  let session = startSession(layout);
  for (const leg of legs.split(' ')) {
    const throttle = leg.startsWith('F') ? 1 : -1;
    const steer = leg[1] === 'L' ? -1 : leg[1] === 'R' ? 1 : 0;
    // 車停著，先把方向盤轉好。
    for (let step = 0; step < PHYSICS_HZ; step += 1) {
      session = stepSession(session, { throttle: 0, steer, brake: true });
    }
    let leftM = ftToM(Number(leg.slice(2)));
    do {
      const speedMps = Math.abs(session.vehicle.speedMps);
      const brake = speedMps ** 2 / (2 * VEHICLE_CONFIG_SI.brakeMps2) + speedMps * FIXED_STEP_SECONDS >= leftM;
      session = stepSession(session, { throttle: brake || speedMps > LEG_SPEED_MPS ? 0 : throttle, steer, brake });
      leftM -= Math.abs(session.vehicle.speedMps) * FIXED_STEP_SECONDS;
    } while (session.vehicle.speedMps !== 0);
  }
  return session;
}
