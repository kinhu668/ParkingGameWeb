// 新手教學的規則：十步依序做得完、不做就不會過、重來只重做這一步；練習模式不計時、不會失敗、停進去要等最後一步才算。
import { describe, expect, test } from 'vitest';
import { FIXED_STEP_SECONDS, PHYSICS_HZ } from '../src/core/gameConfig';
import { mToFt } from '../src/core/units';
import { INITIAL_DRIVER_STATE, autoDrive } from '../src/level/autoDriver';
import { levelById } from '../src/level/levelCatalog';
import { routeForLevel } from '../src/level/levelRoutes';
import { startSession, stepSession, type Session, type SessionLayout } from '../src/level/session';
import {
  TUTORIAL_LEVEL_ID,
  TUTORIAL_START,
  TUTORIAL_STEPS,
  stepTutorial,
  tutorialDrives,
  tutorialNext,
  tutorialRetry,
  tutorialStep,
  type TutorialState,
} from '../src/level/tutorial';
import type { DriveInput } from '../src/vehicle/bicycleModel';
import type { Gear } from '../src/vehicle/gearbox';

const LEVEL = levelById(TUTORIAL_LEVEL_ID);
if (LEVEL === undefined) {
  throw new Error('找不到教學的關卡');
}
const LAYOUT: SessionLayout = LEVEL.layout;
const IDLE: DriveInput = { throttle: 0, steer: 0 };

/** 從第 id 步開始的一局，跟遊戲一樣一幀一步。 */
function lesson(id: (typeof TUTORIAL_STEPS)[number]) {
  let state: TutorialState = { ...TUTORIAL_START, step: TUTORIAL_STEPS.indexOf(id) };
  let session: Session = startSession({ ...LAYOUT, practice: id === 'park' ? 'park' : 'drive' });
  return {
    run(seconds: number, input: DriveInput, gear: Gear = 'forward', view: 'chase_far' | 'top' = 'chase_far'): TutorialState {
      for (let step = 0; step < seconds * PHYSICS_HZ; step += 1) {
        const before = session.vehicle;
        session = stepSession(session, input);
        state = stepTutorial(state, {
          dtS: FIXED_STEP_SECONDS,
          before,
          vehicle: session.vehicle,
          braking: input.brake === true,
          gear,
          view,
          spotM: Math.hypot(session.vehicle.x - LAYOUT.spot.x, session.vehicle.z - LAYOUT.spot.z),
          holding: session.heldSteps > 0,
          parked: session.parked,
        });
      }
      return state;
    },
    session: () => session,
    retry: () => {
      state = tutorialRetry(state);
      session = startSession(session.layout);
    },
  };
}

test('認識畫面的四步：車不能動，按下一步才往下', () => {
  let state = TUTORIAL_START;
  for (const id of ['stats', 'speed', 'target', 'buttons'] as const) {
    expect(tutorialStep(state)).toBe(id);
    expect(tutorialDrives(state)).toBe(false);
    state = tutorialNext(state);
  }
  expect(tutorialStep(state)).toBe('gas');
  expect(tutorialDrives(state)).toBe(true);
  // 動手的步不能按下一步跳過去。
  expect(tutorialNext(state)).toBe(state);
});

test('油門：往前開一點才算，做到了打勾停一下再到剎車', () => {
  const run = lesson('gas');
  expect(run.run(2, IDLE).doneS).toBeNull();
  expect(run.run(0.5, { throttle: -1, steer: 0 }, 'reverse').doneS).toBeNull();
  let seconds = 0;
  while (run.run(0.1, { throttle: 1, steer: 0 }).doneS === null && seconds < 10) {
    seconds += 0.1;
  }
  expect(seconds).toBeLessThan(5);
  expect(tutorialStep(run.run(1.1, IDLE))).toBe('brake');
});

test('剎車：要踩著剎車停下來；光是滑行停住不算，本來就停著踩一下也算', () => {
  const run = lesson('brake');
  run.run(2, { throttle: 1, steer: 0 });
  expect(run.run(0.1, { throttle: 0, steer: 0, brake: true }).doneS).toBeNull();
  expect(run.run(3, { throttle: 0, steer: 0, brake: true }).step).toBe(TUTORIAL_STEPS.indexOf('steer'));
  const still = lesson('brake');
  expect(still.run(2, IDLE).doneS).toBeNull();
  expect(still.run(0.1, { throttle: 0, steer: 0, brake: true }).doneS).not.toBeNull();
});

test('方向盤：左右都打過才算，不必開車', () => {
  const run = lesson('steer');
  expect(run.run(1.5, { throttle: 0, steer: -1 })).toMatchObject({ left: true, right: false, doneS: null });
  expect(tutorialStep(run.run(3, { throttle: 0, steer: 1 }))).toBe('reverse');
});

test('倒車：換到 R、往後退、換回 D，三段都要；退到一半換回 D 就回到第一段', () => {
  const run = lesson('reverse');
  expect(run.run(0.5, IDLE)).toMatchObject({ phase: 0, doneS: null });
  expect(run.run(0.5, IDLE, 'reverse').phase).toBe(1);
  expect(run.run(0.2, IDLE).phase).toBe(0);
  expect(run.run(1.5, { throttle: -1, steer: 0 }, 'reverse').phase).toBe(2);
  expect(mToFt(run.session().vehicle.z)).toBeGreaterThan(55);
  expect(run.session().collisions).toBe(0);
  expect(tutorialStep(run.run(1.2, IDLE))).toBe('camera');
});

test('鏡頭：換成別的才算；從別的鏡頭開始也一樣', () => {
  const run = lesson('camera');
  expect(run.run(1, IDLE).doneS).toBeNull();
  expect(tutorialStep(run.run(1.2, IDLE, 'forward', 'top'))).toBe('park');

  const other = lesson('steer');
  other.run(1, { throttle: 0, steer: -1 }, 'forward', 'top');
  other.run(3, { throttle: 0, steer: 1 }, 'forward', 'top');
  other.run(2, { throttle: -1, steer: 0 }, 'reverse', 'top');
  expect(tutorialStep(other.run(1.2, IDLE, 'forward', 'top'))).toBe('camera');
  expect(other.run(1, IDLE, 'forward', 'top').doneS).toBeNull();
  expect(tutorialStep(other.run(1.2, IDLE, 'forward', 'chase_far'))).toBe('park');
});

test('重來：車回到起點，只重做這一步', () => {
  const run = lesson('reverse');
  run.run(3, { throttle: -1, steer: 0 }, 'reverse');
  run.retry();
  expect(run.run(0.1, IDLE)).toMatchObject({ step: TUTORIAL_STEPS.indexOf('reverse'), phase: 0, travelM: 0 });
});

test('停車：停歪了會說，退出去或擺正了就不說', () => {
  const at: TutorialState = { ...TUTORIAL_START, step: TUTORIAL_STEPS.indexOf('park') };
  const still = startSession(LAYOUT).vehicle;
  const frame = { dtS: FIXED_STEP_SECONDS, before: still, vehicle: still, braking: true, gear: 'forward', view: 'chase_far', spotM: 1, holding: false, parked: false } as const;
  expect(stepTutorial(at, { ...frame, spotM: 15 }).phase).toBe(0);
  expect(stepTutorial(at, { ...frame, vehicle: { ...still, speedMps: 1 } }).phase).toBe(0);
  expect(stepTutorial(at, { ...frame, holding: true }).phase).toBe(0);
  const crooked = stepTutorial(at, frame);
  expect(crooked.phase).toBe(1);
  expect(stepTutorial(crooked, { ...frame, spotM: 5, vehicle: { ...still, speedMps: 1 } }).phase).toBe(1);
  expect(stepTutorial(crooked, { ...frame, spotM: 8 }).phase).toBe(0);
  expect(stepTutorial(crooked, { ...frame, holding: true }).phase).toBe(0);
  expect(stepTutorial(crooked, { ...frame, parked: true }).doneS).toBe(0);
});

describe('練習模式', () => {
  /** 照示範路線開進車格。 */
  function demo(practice: 'drive' | 'park'): Session {
    const route = routeForLevel(TUTORIAL_LEVEL_ID);
    if (route === undefined) {
      throw new Error('沒有示範路線');
    }
    let session = startSession({ ...LAYOUT, practice });
    let driver = INITIAL_DRIVER_STATE;
    for (let step = 0; step < 60 * PHYSICS_HZ && !session.parked; step += 1) {
      const next = autoDrive(route, driver, session.vehicle);
      driver = next.state;
      session = stepSession(session, next.input);
    }
    return session;
  }

  test('停進車格：最後一步才算，不計時', () => {
    expect(demo('drive')).toMatchObject({ parked: false, heldSteps: 0, elapsedSteps: 0 });
    expect(demo('park')).toMatchObject({ parked: true, elapsedSteps: 0 });
  });

  test('開再久、撞再多次都不會失敗；撞到還是會擋住、會算次數', () => {
    let session = startSession({ ...LAYOUT, practice: 'drive' });
    for (let step = 0; step < 200 * PHYSICS_HZ; step += 1) {
      session = stepSession(session, { throttle: step % 240 < 180 ? 1 : -1, steer: 0.4 });
    }
    expect(session.status).toBe('driving');
    expect(session.elapsedSteps).toBe(0);
    expect(session.collisions).toBeGreaterThan(LAYOUT.rules?.maxCollisions ?? Infinity);
  });
});
