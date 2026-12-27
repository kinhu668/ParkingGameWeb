// 錯層的車庫（docs/web-rollout-plan.md §10）：上下兩層與坡道的高度、關卡格式的檢查、車與鏡頭在坡道上的連續性、折起來的幾何。
import { BoxGeometry, PerspectiveCamera, PlaneGeometry, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { PHYSICS_HZ } from '../src/core/gameConfig';
import { degToRad, ftToM, mToFt, radToDeg } from '../src/core/units';
import { runRoute } from '../src/level/autoDriver';
import { LEVELS } from '../src/level/levelCatalog';
import { routeForLevel } from '../src/level/levelRoutes';
import { parseLevel, type LevelDefinition } from '../src/level/levelSchema';
import { startSession, stepSession } from '../src/level/session';
import { rampSlope, splitLevel } from '../src/level/terrain';
import { drape } from '../src/render/drape';
import { seatVehicle, shearCamera } from '../src/render/terrainView';

/** 上半層在北邊（z ≤ 0），高 4 m；兩條寬 10 m 的坡道，一條沒有緩和段、一條頭尾各 5 m。 */
const PLAIN = { minX: -5, maxX: 5, minZ: -10, maxZ: 10, easeM: 0 };
const EASED = { minX: 20, maxX: 30, minZ: 0, maxZ: 25, easeM: 5 };
const TERRAIN = splitLevel(4, 0, [PLAIN, EASED]);

describe('上下兩層與坡道的高度', () => {
  test('分界以北是上半層、以南是 0；坡道自己從 0 爬到頂，兩旁是落差', () => {
    expect([12, 10, 5, 0, -5, -10, -12].map((z) => TERRAIN.heightAt(0, z))).toEqual([0, 0, 1, 2, 3, 4, 4]);
    expect([-30, 6, 40].map((x) => TERRAIN.heightAt(x, -0.01))).toEqual([4, 4, 4]);
    expect([-30, 6, 40].map((x) => TERRAIN.heightAt(x, 0.01))).toEqual([0, 0, 0]);
    expect(TERRAIN.gradientAt(0, 0)).toEqual({ x: 0, z: -0.2 });
    for (const [x, z] of [[0, 12], [0, -12], [6, -5], [6, 5]] as const) {
      expect(TERRAIN.gradientAt(x, z)).toEqual({ x: 0, z: 0 });
    }
  });

  test('緩和段是一半的坡度；高度處處連續，坡度就是高度的變化', () => {
    expect(rampSlope(EASED, 4)).toBeCloseTo(0.2, 9);
    expect([24, 22, 12, 3, 1].map((z) => TERRAIN.gradientAt(25, z).z)).toEqual([-0.1, -0.1, -0.2, -0.1, -0.1]);
    expect(TERRAIN.heightAt(25, 20)).toBeCloseTo(0.5, 9);
    expect(TERRAIN.heightAt(25, 5)).toBeCloseTo(3.5, 9);
    for (const x of [0, 25]) {
      for (let z = 30; z > -15; z -= 0.01) {
        const climb = TERRAIN.heightAt(x, z - 0.01) - TERRAIN.heightAt(x, z);
        expect(climb).toBeGreaterThanOrEqual(-1e-9);
        expect(climb).toBeLessThan(0.01 * 0.2 + 1e-9);
      }
    }
  });
});

/** 一座小小的錯層車庫：分界在 z = 0，坡道 12 × 36 ft、升 5 ft、頭尾各 8 ft 的緩和段。 */
const GARAGE = {
  id: 'garage',
  name_key: 'level.garage.name',
  world: 3,
  environment: 'parking_garage',
  weather: 'night',
  vehicle: 'hothatch',
  time_limit: 90,
  target_time: 40,
  max_collisions: 5,
  parking: 'bay',
  head_in_heading: 0,
  bounds: { min: [-30, -60], max: [30, 60] },
  split: { edge: 0, rise: 5, ramps: [{ pos: [0, 0, 0], size: [12, 36], ease: 8 }] },
  start: { pos: [0, 0, 40], heading: 0 },
  target: { pos: [0, 0, -45], heading: 0, size: [9, 18] },
  obstacles: [
    { type: 'wall', pos: [-6.35, 0, 0], heading: 0, size: [0.7, 36] },
    { type: 'wall', pos: [6.35, 0, 0], heading: 0, size: [0.7, 36] },
    { type: 'wall', pos: [-18, 0, -0.35], heading: 0, size: [24, 0.7] },
    { type: 'wall', pos: [18, 0, 0.35], heading: 0, size: [24, 0.7] },
  ],
};

describe('關卡格式的 split', () => {
  const broken = (change: Partial<Record<keyof typeof GARAGE | 'grade' | 'markings', unknown>>): (() => LevelDefinition) => () =>
    parseLevel({ ...GARAGE, ...change }, 'test.json');
  const ramp = (change: Record<string, unknown>): Partial<Record<'split', unknown>> => ({
    split: { ...GARAGE.split, ramps: [{ ...GARAGE.split.ramps[0], ...change }] },
  });

  test('牆擋住全部落差的收得下；少任何一段、或離落差太遠都不收', () => {
    expect(broken({})().layout.terrain?.split?.ramps).toHaveLength(1);
    GARAGE.obstacles.forEach((wall, index) => {
      expect(broken({ obstacles: GARAGE.obstacles.filter((other) => other !== wall) }), String(index)).toThrow(/沒有牆擋住/);
      const [x = 0, , z = 0] = wall.pos;
      const away = index < 2 ? [x + Math.sign(x), 0, z] : [x, 0, z + Math.sign(z)];
      expect(broken({ obstacles: GARAGE.obstacles.map((other) => (other === wall ? { ...wall, pos: away } : other)) }), String(index)).toThrow(/沒有牆擋住/);
    });
  });

  test('起點、目標、停著的東西不能在坡道上或跨過落差；坡道要整條在 bounds 裡', () => {
    expect(broken({ start: { pos: [0, 0, 10], heading: 0 } })).toThrow(/起點/);
    expect(broken({ target: { pos: [18, 0, -4], heading: 0, size: [9, 18] } })).toThrow(/目標車位/);
    expect(broken({ obstacles: [...GARAGE.obstacles, { type: 'cone', pos: [0, 0, 0] }] })).toThrow(/平的地方/);
    expect(broken({ bounds: { min: [-30, -60], max: [30, 15] }, start: { pos: [-20, 0, 6], heading: 90 } })).toThrow(/bounds/);
  });

  test('坡道要碰到分界、最陡 25%、緩和段不超過一半；只用在車庫，不能和 grade、markings 一起', () => {
    expect(broken(ramp({ pos: [0, 0, 30] }))).toThrow(/分界/);
    expect(broken(ramp({ size: [12, 27] }))).toThrow(/25%/);
    expect(broken(ramp({ ease: 19 }))).toThrow(/一半/);
    expect(broken({ split: { ...GARAGE.split, ramps: [] } })).toThrow(/至少要有一條/);
    expect(broken({ environment: 'city_street' })).toThrow(/parking_garage/);
    expect(broken({ split: undefined, grade: { downhill: 0, percent: 5 } })).toThrow(/parking_garage|split/);
    expect(broken({ markings: [] })).toThrow(/markings/);
  });
});

const SPLIT_LEVELS = LEVELS.flatMap((level) => {
  const { terrain } = level.layout;
  return terrain?.split === undefined ? [] : [{ level, terrain, split: terrain.split }];
});

describe.each(SPLIT_LEVELS.map((entry) => [entry.level.id, entry] as const))('%s 的官方路線', (id, { level, terrain, split }) => {
  const route = routeForLevel(id);
  if (route === undefined) {
    throw new Error(`${id} 沒有官方路線`);
  }
  // 每 0.1 秒一個姿態。
  const poses = Array.from(
    { length: Math.min(300, level.timeLimitS * 10) },
    (_, index) => runRoute(level.layout, route, { maxSteps: 1 + (index * PHYSICS_HZ) / 10 }).vehicle,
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
    expect(Math.max(...states.map((state) => state.tiltDeg))).toBeGreaterThan(1.5);
  });

  test('開得到的地方，地坪與鏡頭的基準同高', () => {
    for (const { x, z } of poses) {
      expect(split.overhead.heightAt(x, z)).toBeCloseTo(split.ground.heightAt(x, z), 9);
    }
  });
});

test('坡道上放開踏板會溜，踩住煞車不動', () => {
  const { layout } = parseLevel(GARAGE, 'test.json');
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
