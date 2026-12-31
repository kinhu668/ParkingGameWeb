// 雪堤（障礙物類型 snow_bank）：車身頂到就停住、一聲悶響，不算碰撞也不說「車不能開到那裡」；倒車雷達會叫。
import { describe, expect, test } from 'vitest';
import { ftToM, mToFt, mphToMps } from '../src/core/units';
import { vehicleHits, type Obstacle } from '../src/level/collision';
import { softBump, type SoftBump } from '../src/level/hitEvents';
import { parseLevel } from '../src/level/levelSchema';
import { rearClearanceFt } from '../src/level/rearSensor';
import { startSession, stepSession, type Session } from '../src/level/session';
import { limitHintVisible } from '../src/ui/hud';
import type { DriveInput } from '../src/vehicle/bicycleModel';
import { IDLE } from './driveHelpers';

const LEVEL = {
  id: 'snow_test', name_key: 'level.w1_l01.name', world: 0, environment: 'open_lot', vehicle: 'softtop', time_limit: 60, target_time: 30, max_collisions: 3,
  start: { pos: [0, 0, 0], heading: 0 }, goal: 'exit', target: { pos: [0, 0, 200], heading: 180, size: [10, 10] },
  obstacles: [{ type: 'snow_bank', pos: [0, 0, -30], size: [40, 4] }],
} as const;
const { layout } = parseLevel(LEVEL, 'snow_test.json');
const [snow] = layout.obstacles as readonly [Obstacle];

const drive = (from: Session, input: Partial<DriveInput>, steps: number): { readonly session: Session; readonly bumps: readonly SoftBump[] } => {
  let session = from;
  const bumps: SoftBump[] = [];
  for (let step = 0; step < steps; step += 1) {
    const before = session;
    session = stepSession(session, { ...IDLE, ...input });
    bumps.push(...[softBump(before, session)].filter((bump) => bump !== null));
  }
  return { session, bumps };
};

describe('雪堤', () => {
  test('油門踩到底開進去：車身碰到才停，不計次、不說「車不能開到那裡」，只響一聲', () => {
    const { session, bumps } = drive(startSession(layout), { throttle: 1 }, 600);
    expect(session.vehicle.speedMps).toBe(0);
    // 雪堤的邊在 z = −28 ft；車頭（車長的一半）貼在它前面一步以內。
    const gapFt = 28 + mToFt(session.vehicle.z) - 13.57 / 2;
    expect(gapFt).toBeGreaterThanOrEqual(0);
    expect(gapFt).toBeLessThan(0.3);
    expect(session.collisions).toBe(0);
    expect(limitHintVisible(session)).toBe(false);
    expect(bumps).toEqual([{ on: 'snow', speedMps: expect.any(Number) as number }]);
    expect(bumps[0]?.speedMps).toBeGreaterThan(mphToMps(4));
  });

  test('停住之後倒得出來，煞車的距離跟別的地方一樣', () => {
    const stuck = drive(startSession(layout), { throttle: 1 }, 600).session;
    const { session } = drive(stuck, { throttle: -1 }, 120);
    expect(session.vehicle.z).toBeGreaterThan(stuck.vehicle.z + ftToM(4));
    expect(session.status).toBe('driving');
  });

  test('同一步也碰到牆，算碰撞', () => {
    const start = { ...layout.startState, speedMps: mphToMps(5) };
    const near = { ...layout, startState: { ...start, z: ftToM(-21.1) }, obstacles: [snow, { x: 0, z: ftToM(-29), halfWidthM: 3, halfLengthM: ftToM(1), headingRad: 0 }] };
    const { session, bumps } = drive(startSession(near), { throttle: 1 }, 30);
    expect(session.collisions).toBe(1);
    expect(bumps).toEqual([]);
  });

  test('倒車雷達量得到它，量到的距離跟碰到的地方一致', () => {
    const vehicle = { ...layout.startState, z: ftToM(-50) };
    const clearanceFt = rearClearanceFt(vehicle, [snow]);
    expect(clearanceFt).toBeGreaterThan(5);
    expect(vehicleHits({ ...vehicle, z: vehicle.z + ftToM(clearanceFt - 0.01) }, [snow])).toEqual([]);
    expect(vehicleHits({ ...vehicle, z: vehicle.z + ftToM(clearanceFt + 0.01) }, [snow])).toEqual([0]);
  });

  test('關卡一定要給大小', () => {
    expect(() => parseLevel({ ...LEVEL, obstacles: [{ type: 'snow_bank', pos: [0, 0, -30] }] }, 'snow_test.json')).toThrow('snow_bank 沒有預設大小');
  });
});
