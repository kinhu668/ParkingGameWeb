// 這一步計入的碰撞（警報與音效用）：索引、撞擊車速；同一次接觸裡再撞沒有事件；一步撞兩個出兩筆。
import { describe, expect, test } from 'vitest';
import { mphToMps, mToFt } from '../src/core/units';
import { obbFromFt, type Obb } from '../src/level/collision';
import { countedHits, type CountedHit } from '../src/level/hitEvents';
import { levelById } from '../src/level/levelCatalog';
import { PROTOTYPE_LAYOUT } from '../src/level/prototypeLayout';
import {
  CONTACT_CLEAR_STEPS,
  restartSession,
  startSession,
  stepSession,
  type Session,
  type SessionLayout,
} from '../src/level/session';
import type { DriveInput } from '../src/vehicle/bicycleModel';
import { IDLE } from './driveHelpers';

const FULL_THROTTLE: DriveInput = { ...IDLE, throttle: 1 };
const FULL_REVERSE: DriveInput = { ...IDLE, throttle: -1 };

/** 車身 15 ft 長：車頭朝北時前緣在中心前方 7.5 ft。 */
const HALF_CAR_FT = 7.5;

/** 英尺寫的碰撞盒（heading 0：寬沿 X、長沿 Z）；原型場景的起點在原點、車頭朝北（−Z）。 */
function blockFt(xFt: number, zFt: number, widthFt: number, lengthFt: number): Obb {
  return obbFromFt({ centerXFt: xFt, centerZFt: zFt, widthFt, lengthFt, headingDeg: 0 });
}

function layoutWith(obstacles: readonly Obb[], speedMph = 0): SessionLayout {
  return {
    spot: PROTOTYPE_LAYOUT.spot,
    startState: { ...PROTOTYPE_LAYOUT.startState, speedMps: mphToMps(speedMph) },
    obstacles,
  };
}

/** 同一個輸入一步一步跑，收集每一步計入的碰撞（連同發生在第幾步）。 */
function drive(
  session: Session,
  input: DriveInput,
  steps: number,
): { session: Session; events: (CountedHit & { step: number })[] } {
  let current = session;
  const events: (CountedHit & { step: number })[] = [];
  for (let step = 0; step < steps; step += 1) {
    const next = stepSession(current, input);
    events.push(...countedHits(current, next).map((hit) => ({ ...hit, step: next.stepCount })));
    current = next;
  }
  return { session: current, events };
}

describe('countedHits：這一步計入的碰撞', () => {
  test('沒撞到的每一步都沒有事件', () => {
    const { session, events } = drive(startSession(layoutWith([])), FULL_THROTTLE, 120);
    expect(session.collisions).toBe(0);
    expect(events).toEqual([]);
  });

  test('撞到的那一步出一筆：索引是 layout.obstacles 的索引，車速是撞之前那一步的車速', () => {
    // 第 0 個在很遠的地方，前方的牆是第 1 個。
    const layout = layoutWith(
      [blockFt(200, 200, 2, 2), blockFt(0, -(HALF_CAR_FT + 0.05) - 1, 20, 2)],
      5,
    );
    const before = startSession(layout);
    const after = stepSession(before, IDLE);
    expect(after.collisions).toBe(1);
    const hits = countedHits(before, after);
    expect(hits).toHaveLength(1);
    expect(hits[0]?.index).toBe(1);
    expect(hits[0]?.impactSpeedMps).toBeCloseTo(mphToMps(5), 9);
  });

  test('倒車撞到：車速仍是絕對值', () => {
    const layout = layoutWith([blockFt(0, HALF_CAR_FT + 0.05 + 1, 20, 2)], -4);
    const before = startSession(layout);
    const hits = countedHits(before, stepSession(before, IDLE));
    expect(hits).toHaveLength(1);
    expect(hits[0]?.impactSpeedMps).toBeCloseTo(mphToMps(4), 9);
  });

  test('一直頂著同一面牆：只有第一下出一筆，之後再撞多少下都沒有事件', () => {
    const layout = layoutWith([blockFt(0, -(HALF_CAR_FT + 0.2) - 1, 20, 2)]);
    const { session, events } = drive(startSession(layout), FULL_THROTTLE, 600);
    expect(session.collisions).toBe(1);
    expect(events).toHaveLength(1);
    expect(events[0]?.index).toBe(0);
  });

  test('倒車離開、停滿 1 秒再撞回去：再出一筆', () => {
    const layout = layoutWith([blockFt(0, -(HALF_CAR_FT + 0.2) - 1, 20, 2)]);
    const first = drive(startSession(layout), FULL_THROTTLE, 40);
    const away = drive(first.session, FULL_REVERSE, 60);
    const waited = drive(away.session, { ...IDLE, brake: true }, CONTACT_CLEAR_STEPS);
    const second = drive(waited.session, FULL_THROTTLE, 300);
    expect([first, away, waited, second].map((leg) => leg.events.length)).toEqual([1, 0, 0, 1]);
    expect(second.session.collisions).toBe(2);
  });

  test('同一步壓到兩個物件：兩筆，車速相同', () => {
    const layout = layoutWith([
      blockFt(-2, -(HALF_CAR_FT + 1) - 0.5, 1, 1),
      blockFt(2, -(HALF_CAR_FT + 1) - 0.5, 1, 1),
    ]);
    const { session, events } = drive(startSession(layout), FULL_THROTTLE, 120);
    const first = events.filter((event) => event.step === events[0]?.step);
    expect(first.map((event) => event.index)).toEqual([0, 1]);
    expect(first[0]?.impactSpeedMps).toBe(first[1]?.impactSpeedMps);
    expect(first[0]?.impactSpeedMps).toBeGreaterThan(0);
    expect(events).toHaveLength(session.collisions);
  });

  test('不同物件各出各的：與前面的牆的接觸還沒結束，倒車撞到後面的牆仍有事件', () => {
    const layout = layoutWith([
      blockFt(0, -(HALF_CAR_FT + 0.2) - 1, 20, 2),
      blockFt(0, HALF_CAR_FT + 0.2 + 1, 20, 2),
    ]);
    const front = drive(startSession(layout), FULL_THROTTLE, 40);
    expect(front.events.map((event) => event.index)).toEqual([0]);
    const rear = drive(front.session, FULL_REVERSE, 25);
    expect(rear.events.map((event) => event.index)).toEqual([1]);
    expect(rear.events[0]?.step ?? 0).toBeLessThan(rear.session.contactUntil[0] ?? 0);
  });

  test('這一局結束之後（失敗）不再有事件', () => {
    // 前後各一面牆，上限 1 次：撞了前面再倒車撞後面就失敗。
    const layout: SessionLayout = {
      ...layoutWith([
        blockFt(0, -(HALF_CAR_FT + 0.2) - 1, 20, 2),
        blockFt(0, HALF_CAR_FT + 0.2 + 1, 20, 2),
      ]),
      rules: { timeLimitSteps: 100000, targetSteps: 1000, maxCollisions: 1 },
    };
    const front = drive(startSession(layout), FULL_THROTTLE, 40);
    const { session, events } = drive(front.session, FULL_REVERSE, 200);
    expect(session.status).toBe('failed');
    expect([...front.events, ...events]).toHaveLength(2);
    expect(countedHits(session, stepSession(session, FULL_REVERSE))).toEqual([]);
  });

  test('同一個 Session 比自己、重來後的新局：沒有事件', () => {
    const layout = layoutWith([blockFt(0, -(HALF_CAR_FT + 0.05) - 1, 20, 2)], 5);
    const hit = stepSession(startSession(layout), IDLE);
    expect(countedHits(hit, hit)).toEqual([]);
    const fresh = restartSession(hit);
    expect(countedHits(fresh, fresh)).toEqual([]);
  });

  test('真實關卡：索引小於 obstaclesFt.length 的是關卡障礙物，其餘是邊界與基地的東西', () => {
    const level = levelById('w1_l09');
    if (level === undefined) {
      throw new Error('找不到 w1_l09');
    }
    // 起點正前方是停車場入口的「客滿」牌子（基地的東西）：直直往前開，第一筆事件就是它。
    const { events } = drive(startSession(level.layout), FULL_THROTTLE, 600);
    const index = events[0]?.index ?? -1;
    expect(index).toBeGreaterThanOrEqual(level.obstaclesFt.length + 4);
    const sign = level.layout.obstacles?.[index];
    expect(mToFt(sign?.x ?? NaN)).toBeCloseTo(-60, 0);
    expect(mToFt(sign?.z ?? NaN)).toBeCloseTo(30.4, 0);
  });

  test('真實關卡（w1_l01）：油門踩到底頂著場邊的路緣 10 秒以上，只計 1 次', () => {
    const level = levelById('w1_l01');
    if (level === undefined) {
      throw new Error('找不到 w1_l01');
    }
    // 起點車頭朝北、正前方沒有車：一路開到北邊的路緣（邊界牆），之後油門不放，總共 30 秒。
    const steps = 1800;
    const { session, events } = drive(startSession(level.layout), FULL_THROTTLE, steps);
    expect(events).toHaveLength(1);
    expect(events[0]?.index).toBeGreaterThanOrEqual(level.obstaclesFt.length);
    // 撞上路緣之後還頂了 10 秒以上（600 步）。
    expect(steps - (events[0]?.step ?? steps)).toBeGreaterThanOrEqual(600);
    expect(session.collisions).toBe(1);
    expect(session.status).toBe('driving');
  });
});
