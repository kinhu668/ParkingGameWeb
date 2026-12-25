// 錯層的車庫（docs/web-c4-plan.md）：分區的高度、關卡格式的檢查、車與鏡頭在坡道上的連續性、折起來的幾何。
import { BoxGeometry, PerspectiveCamera, PlaneGeometry, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { PHYSICS_HZ } from '../src/core/gameConfig';
import { degToRad, ftToM, mToFt, radToDeg } from '../src/core/units';
import { runRoute } from '../src/level/autoDriver';
import { levelById } from '../src/level/levelCatalog';
import { routeForLevel } from '../src/level/levelRoutes';
import { parseLevel, type LevelDefinition } from '../src/level/levelSchema';
import { startSession, stepSession } from '../src/level/session';
import { splitLevel, type SplitLevel, type Terrain } from '../src/level/terrain';
import { drape } from '../src/render/drape';
import { seatVehicle, shearCamera } from '../src/render/terrainView';

const FILES: Record<string, unknown> = import.meta.glob('../src/levels/w3_l0[156].json', {
  import: 'default',
  eager: true,
});

interface RawLevel {
  readonly obstacles: readonly { readonly type: string; readonly pos: readonly number[] }[];
  readonly ramp?: Readonly<Record<string, unknown>>;
  readonly [field: string]: unknown;
}

function raw(id: string): RawLevel {
  return FILES[`../src/levels/${id}.json`] as RawLevel;
}

function level(id: string): LevelDefinition {
  const found = levelById(id);
  if (found === undefined) {
    throw new Error(`沒有 ${id}`);
  }
  return found;
}

function splitOf(id: string): { terrain: Terrain; split: SplitLevel } {
  const { terrain } = level(id).layout;
  if (terrain?.split === undefined) {
    throw new Error(`${id} 應該有上下兩層`);
  }
  return { terrain, split: terrain.split };
}

/** 寬 10 m、長 20 m、升 4 m 的坡道，往 −Z 爬。 */
const TERRAIN = splitLevel({ minX: -5, maxX: 5, minZ: -10, maxZ: 10, riseM: 4, up: -1 });

describe('分區的高度', () => {
  test('下半層 0、坡道線性爬升、坡道頂以外整片是上半層；坡道兩旁是下半層', () => {
    expect([12, 10, 5, 0, -5].map((z) => TERRAIN.heightAt(0, z))).toEqual([0, 0, 1, 2, 3]);
    expect([0, 30, -30].map((x) => TERRAIN.heightAt(x, -10.01))).toEqual([4, 4, 4]);
    expect(TERRAIN.heightAt(6, -5)).toBe(0);
    expect(TERRAIN.gradientAt(0, 0)).toEqual({ x: 0, z: -0.2 });
    for (const [x, z] of [[0, 12], [0, -12], [6, 0]] as const) {
      expect(TERRAIN.gradientAt(x, z)).toEqual({ x: 0, z: 0 });
    }
  });

  test('往 +Z 爬的坡道是鏡像', () => {
    const south = splitLevel({ minX: -5, maxX: 5, minZ: -10, maxZ: 10, riseM: 4, up: 1 });
    for (const z of [-12, -7, 0, 3, 11]) {
      expect(south.heightAt(0, z)).toBeCloseTo(TERRAIN.heightAt(0, -z), 9);
    }
  });
});

describe('關卡格式', () => {
  const broken = (id: string, change: Partial<RawLevel>): (() => LevelDefinition) => () =>
    parseLevel({ ...raw(id), ...change }, 'test.json');

  test.each(['w3_l05', 'w3_l06'])('%s：少任何一段矮牆都不收', (id) => {
    const { obstacles } = raw(id);
    const parapets = obstacles.filter((obstacle) => obstacle.type === 'garage_parapet');
    expect(parapets).toHaveLength(4);
    for (const parapet of parapets) {
      expect(broken(id, { obstacles: obstacles.filter((obstacle) => obstacle !== parapet) })).toThrow(/garage_parapet/);
    }
  });

  test('矮牆站在低的那一側（坡道外側、擋土牆腳下）不收；坡道超出 bounds 不收', () => {
    const { obstacles } = raw('w3_l05');
    const moved = (from: readonly number[], to: readonly number[]): RawLevel['obstacles'] =>
      obstacles.map((obstacle) =>
        obstacle.type === 'garage_parapet' && obstacle.pos.every((value, index) => value === from[index])
          ? { ...obstacle, pos: to }
          : obstacle,
      );
    expect(broken('w3_l05', { obstacles: moved([5.85, 0, 0], [7, 0, 0]) })).toThrow(/garage_parapet/);
    expect(broken('w3_l05', { obstacles: moved([16.25, 0, -14.35], [16.25, 0, -13.2]) })).toThrow(/garage_parapet/);
    expect(broken('w3_l05', { bounds: { min: [-27, -61], max: [27, 10] } })).toThrow(/bounds/);
  });

  test('起點、目標、障礙物不能在坡道上或跨過落差', () => {
    expect(broken('w3_l05', { start: { pos: [0, 0, 10], heading: 0 } })).toThrow(/起點/);
    expect(broken('w3_l05', { target: { pos: [-18, 0, -14], heading: 270, size: [9, 18] } })).toThrow(/目標車位/);
    expect(
      broken('w3_l05', { obstacles: [...raw('w3_l05').obstacles, { type: 'cone', pos: [0, 0, 0] }] }),
    ).toThrow(/平的地方/);
  });

  test('只能沿南北向、坡度不超過 25%、只用在車庫；車庫不能用 grade，坡道關還不能有 markings', () => {
    const { ramp } = raw('w3_l05');
    expect(broken('w3_l05', { ramp: { ...ramp, heading: 90 } })).toThrow(/0 或 180/);
    expect(broken('w3_l05', { ramp: { ...ramp, rise: 7.1 } })).toThrow(/25%/);
    expect(broken('w3_l05', { environment: 'city_street', weather: 'clear' })).toThrow(/parking_garage/);
    expect(broken('w3_l01', { grade: { downhill: 0, percent: 5 } })).toThrow(/parking_garage/);
    expect(broken('w3_l05', { markings: [] })).toThrow(/markings/);
  });
});

describe.each(['w3_l05', 'w3_l06'])('%s 的官方路線', (id) => {
  const { terrain, split } = splitOf(id);
  const { layout, timeLimitS } = level(id);
  const route = routeForLevel(id);
  if (route === undefined) {
    throw new Error(`${id} 沒有官方路線`);
  }
  // 每 0.1 秒一個姿態。
  const poses = Array.from(
    { length: Math.min(200, timeLimitS * 10) },
    (_, index) => runRoute(layout, route, { maxSteps: 1 + (index * PHYSICS_HZ) / 10 }).vehicle,
  );

  test('車身的高度與俯仰連續：每 0.1 秒變化不到 0.3 ft、4°；真的開到坡道上', () => {
    const states = poses.map((pose) => {
      const seat = seatVehicle(terrain, pose);
      const center = new Vector3(pose.x, 0, pose.z).applyMatrix4(seat);
      const up = new Vector3(0, 1, 0).transformDirection(seat);
      return { yFt: mToFt(center.y), tiltDeg: radToDeg(Math.acos(Math.min(up.y, 1))) };
    });
    states.slice(1).forEach((state, index) => {
      const before = states[index] ?? state;
      expect(Math.abs(state.yFt - before.yFt)).toBeLessThan(0.3);
      expect(Math.abs(state.tiltDeg - before.tiltDeg)).toBeLessThan(4);
    });
    expect(Math.max(...states.map((state) => state.tiltDeg))).toBeGreaterThan(4);
  });

  test('開得到的地方，地坪與鏡頭的基準同高', () => {
    for (const { x, z } of poses) {
      expect(split.overhead.heightAt(x, z)).toBeCloseTo(split.ground.heightAt(x, z), 9);
    }
  });
});

test('坡道上放開踏板會溜，踩住煞車不動', () => {
  const { layout } = level('w3_l05');
  const roll = (brake: boolean): number => {
    let session = startSession({ ...layout, startState: { ...layout.startState, x: 0, z: 0 } });
    // 點一下油門開始計時，之後放開。
    session = stepSession(session, { throttle: 1, steer: 0, brake });
    for (let step = 0; step < 2 * PHYSICS_HZ; step += 1) {
      session = stepSession(session, { throttle: 0, steer: 0, brake });
    }
    return mToFt(session.vehicle.z);
  };
  expect(roll(false)).toBeGreaterThan(1);
  expect(Math.abs(roll(true))).toBeLessThan(0.1);
});

test('車在上半層、鏡頭還在下半層：車仍然在畫面正中央', () => {
  const camera = new PerspectiveCamera(50, 1.6, 0.1, 100);
  camera.position.set(0, 2, 12);
  camera.lookAt(0, 0.7, -12);
  shearCamera(camera, TERRAIN, 24);
  camera.updateMatrixWorld();
  const seen = new Vector3(0, 4 + 0.7, -12).project(camera);
  expect(Math.hypot(seen.x, seen.y)).toBeLessThan(0.02);
});

describe('drape', () => {
  const split = TERRAIN.split;
  if (split === undefined) {
    throw new Error('應該有上下兩層');
  }

  test('跨過坡道的地板：每個頂點都在地坪上，面積（平面投影）不變，法線朝上', () => {
    const floor = drape(new PlaneGeometry(40, 60).rotateX(-Math.PI / 2), split.ground);
    const position = floor.getAttribute('position');
    const normal = floor.getAttribute('normal');
    let area = 0;
    const heights = new Set<number>();
    for (let first = 0; first < position.count; first += 3) {
      const [a, b, c] = [0, 1, 2].map((corner) => new Vector3().fromBufferAttribute(position, first + corner)) as [
        Vector3,
        Vector3,
        Vector3,
      ];
      area += Math.abs((b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)) / 2;
      const center = a.clone().add(b).add(c).divideScalar(3);
      expect(center.y).toBeCloseTo(split.ground.heightAt(center.x, center.z), 4);
      heights.add(Math.round(center.y * 100));
      const facing = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      const shaded = new Vector3().fromBufferAttribute(normal, first);
      expect(facing.dot(shaded)).toBeCloseTo(1, 4);
    }
    expect(area).toBeCloseTo(40 * 60, 2);
    expect(heights.has(0) && heights.has(400)).toBe(true);
  });

  test('單位是英尺的長條：兩端在各自的那一層，全部屬性都留著', () => {
    const feet = ftToM(1);
    const beam = drape(new BoxGeometry(1, 1, 120).translate(0, 8, 0), split.overhead, feet);
    expect(Object.keys(beam.attributes).sort()).toEqual(['normal', 'position', 'uv']);
    beam.computeBoundingBox();
    expect(beam.boundingBox?.min.y).toBeCloseTo(7.5, 3);
    expect(beam.boundingBox?.max.y).toBeCloseTo(8.5 + mToFt(4), 3);
  });
});

test('車頭朝旁邊橫在坡道上：車身側傾，俯仰是 0', () => {
  const seat = seatVehicle(TERRAIN, { x: 0, z: 0, headingRad: degToRad(90) });
  const ahead = new Vector3(1, 0, 0).transformDirection(seat);
  const side = new Vector3(0, 0, 1).transformDirection(seat);
  expect(ahead.y).toBeCloseTo(0, 6);
  expect(side.y).toBeCloseTo(-0.2 / Math.hypot(1, 0.2), 4);
});
