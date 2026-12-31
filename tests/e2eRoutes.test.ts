// e2e 用鍵盤照路線開車（e2e/driving.ts 的 driveRoute）：這裡用同一份規劃邏輯在物理模型上跑，
// 確認第 1 關的車頭入庫與倒車入庫、第 3 關的倒車出庫再倒車入庫，在各種幀率下都停得進去、不碰到任何東西；
// 還有第 4 世界 w4_l06 開出去的那一條，在各種幀率下都過得了出口線；第 5 世界（日本）的七關靠左走也停得進去。
// e2e 一次要幾十秒；路線或關卡改了，先在這裡知道。
import { describe, expect, it } from 'vitest';
import {
  W1_L01_BACK_IN,
  W1_L01_HEAD_IN,
  W1_L01_ONTO_WALK,
  W1_L03_BACK_OUT_AND_IN,
  W2_L01_PARALLEL,
  W3_L01_HEAD_IN,
  W3_L06_RAMP_MOUTH,
  STEPPED_FRAME_MS,
  W4_L06_EXIT,
  createRoutePlanner,
  type RouteLeg,
} from '../e2e/driving';
import { advanceFixedLoop } from '../src/core/fixedLoop';
import { PHYSICS_HZ } from '../src/core/gameConfig';
import { msToS } from '../src/core/units';
import { challengeTimeS, sessionChallenges } from '../src/level/challenges';
import { levelById } from '../src/level/levelCatalog';
import { sessionSnapshot, startSession, stepSession, type Session } from '../src/level/session';
import { driveInputForGear } from '../src/vehicle/gearbox';

/** 模擬的真實時間上限（秒）。 */
const MAX_SECONDS = 120;
/** 這裡不看「N 秒內」那一項：隨便給一個門檻。 */
const CHALLENGE_TIME_S = 1;

/**
 * 照路線開到停妥或失敗。
 * @param stepsPerFrame 每一個畫面幀跑幾步物理（60 Hz）：1 = 60 FPS、15 = 4 FPS；按鍵在一幀裡不變
 */
function drive(levelId: string, legs: readonly RouteLeg[], stepsPerFrame: number): Session {
  const level = levelById(levelId);
  if (level === undefined) {
    throw new Error(`沒有 ${levelId}`);
  }
  const plan = createRoutePlanner(legs);
  let session = startSession(level.layout);
  for (let frame = 0; frame < (MAX_SECONDS * PHYSICS_HZ) / stepsPerFrame; frame += 1) {
    if (session.status === 'parked' || session.status === 'failed') {
      break;
    }
    const step = plan(sessionSnapshot(session));
    if (step === null) {
      break;
    }
    const input = driveInputForGear(
      {
        gas: step.keys.includes('Slash'),
        brake: step.keys.includes('Period'),
        steer: (step.keys.includes('KeyD') ? 1 : 0) - (step.keys.includes('KeyA') ? 1 : 0),
      },
      step.reverse ? 'reverse' : 'forward',
    );
    for (let index = 0; index < stepsPerFrame; index += 1) {
      session = stepSession(session, input);
    }
  }
  return session;
}

const to = (axis: 'x' | 'z', stopAtFt: number, reverse = false): RouteLeg => ({ kind: 'straight', axis, stopAtFt, reverse });
const arc = (steer: 'left' | 'right', untilHeadingDeg: number, reverse = false): RouteLeg => ({ kind: 'arc', steer, untilHeadingDeg, reverse });
/** 日本的七關：左轉進便利商店；開過頭再往左後方倒進車格；從對面切進店旁邊的空位；左轉進停車場、倒進去；
 * 過橋進旅館的院子、開過頭再倒進去；左轉開進停車塔；開過頭再往左後方倒進斜的車格。 */
const JAPAN: readonly (readonly [string, readonly RouteLeg[]])[] = [
  ['w5_l01', [to('x', -46), arc('left', 50), to('x', -2.9), arc('left', 0), to('z', 8.2)]],
  ['w5_l02', [to('z', -19), arc('left', 40, true), to('x', -4.9, true), arc('right', 0, true), to('z', 0)]],
  ['w5_l03', [to('x', 10), arc('right', 298), arc('left', 230), arc('right', 180, true), to('z', -18.8, true)]],
  ['w5_l04', [to('z', 29.1), arc('left', 270), to('x', 12.4), arc('right', 0), to('z', -15.1), arc('left', 90, true), to('x', -10.2, true)]],
  ['w5_l05', [to('z', 9.4), arc('right', 90), to('x', 52.7), arc('left', 45), arc('right', 0, true), to('z', 19.4, true)]],
  ['w5_l06', [to('z', 7.5), arc('left', 270), to('x', 0)]],
  ['w5_l07', [to('z', -20.6), arc('left', 59, true), to('x', -16.5, true)]],
];

describe('e2e 的鍵盤路線', () => {
  const routes: readonly (readonly [string, string, readonly RouteLeg[], 'head_in' | 'back_in'])[] = [
    ['w1_l01 車頭入庫', 'w1_l01', W1_L01_HEAD_IN, 'head_in'],
    ['w1_l01 倒車入庫', 'w1_l01', W1_L01_BACK_IN, 'back_in'],
    ['w1_l03 倒車出庫再倒車入庫', 'w1_l03', W1_L03_BACK_OUT_AND_IN, 'back_in'],
    ['w3_l01 車頭入庫（從街上開進車庫、上坡道）', 'w3_l01', W3_L01_HEAD_IN, 'head_in'],
  ];
  // 60、30、15（由測試推進畫面幀的 e2e 的節拍）、10、6、4 FPS。
  const framesSteps = [1, 2, 4, 6, 10, 15] as const;

  for (const [name, levelId, legs, challenge] of routes) {
    it.each(framesSteps)(`${name}：每幀 %i 步物理都停妥、零碰撞，拿到對應的挑戰`, (stepsPerFrame) => {
      const session = drive(levelId, legs, stepsPerFrame);
      expect(session.status).toBe('parked');
      expect(session.collisions).toBe(0);
      const earned = sessionChallenges(session, CHALLENGE_TIME_S);
      expect(earned).toContain(challenge);
      expect(earned).not.toContain(challenge === 'head_in' ? 'back_in' : 'head_in');
      // 起點停在車位裡的關才有「安全出車」，而且這條路線要拿得到。
      expect(earned.includes('clean_exit')).toBe(levelId === 'w1_l03');
    });
  }

  it.each(framesSteps)('w1_l01 開上人行道：每幀 %i 步物理都被擋在那裡、零碰撞', (stepsPerFrame) => {
    const session = drive('w1_l01', W1_L01_ONTO_WALK, stepsPerFrame);
    expect(session.limitUntil).toBeGreaterThan(0);
    expect(session.collisions).toBe(0);
  });

  it.each(framesSteps)('w2_l01 坡上路邊停車：每幀 %i 步物理都停妥、零碰撞、輪子打向路緣', (stepsPerFrame) => {
    const session = drive('w2_l01', W2_L01_PARALLEL, stepsPerFrame);
    expect(session.status).toBe('parked');
    expect(session.collisions).toBe(0);
    expect(sessionChallenges(session, CHALLENGE_TIME_S)).toContain('curb_wheels');
  });

  it.each(framesSteps)('w3_l06 借坡道調頭：每幀 %i 步物理都停妥、零碰撞', (stepsPerFrame) => {
    const session = drive('w3_l06', W3_L06_RAMP_MOUTH, stepsPerFrame);
    expect(session.status).toBe('parked');
    expect(session.collisions).toBe(0);
  });

  it.each(JAPAN.flatMap(([levelId, legs]) => framesSteps.map((steps) => [levelId, steps, legs] as const)))('%s 靠左走：每幀 %i 步物理都停妥、零碰撞', (levelId, stepsPerFrame, legs) => {
    const session = drive(levelId, legs, stepsPerFrame);
    expect(session.status).toBe('parked');
    expect(session.collisions).toBe(0);
  });

  // 開出去的關（w4_l06）兩側只有 1 ft 多：每種幀率都零碰撞開得出去、剛好 4 把（拿到「幾把內完成」）、趕得上「N 秒內」。
  // 4 步是 e2e 的節拍（e2e/driving.ts 的 STEPPED_FRAME_MS），e2e/tightSqueeze.spec.ts 斷言零碰撞、三項挑戰全拿。
  it.each([...framesSteps, 4])('w4_l06 開出去：每幀 %i 步物理都過關、4 把、時間內', (stepsPerFrame) => {
    const session = drive('w4_l06', W4_L06_EXIT, stepsPerFrame);
    expect(session.status).toBe('parked');
    expect(session.moves).toBe(4);
    expect(session.collisions).toBe(0);
    const earned = sessionChallenges(session, challengeTimeS('w4_l06'));
    expect(earned).toEqual(expect.arrayContaining(['few_moves', 'time', 'no_collisions']));
  });

  // 上面「每幀 4 步」的結果要搬得到瀏覽器裡，靠的是這件事：時鐘照 installSteppedFrames 的方式往前走，
  // 遊戲的累加器（src/main.ts 每一幀的算法）每一幀都剛好給 4 步，路線從第幾幀開始開都一樣。
  // 400 秒的遊戲時間，比任何一條路線都長。
  it('由測試推進畫面幀的節拍：每一幀都剛好 4 步物理', () => {
    const oddFrames: string[] = [];
    let nowMs = 0;
    let lastFrameMs: number | undefined;
    let accumulatorSeconds = 0;
    for (let frame = 0; frame < 6000; frame += 1) {
      nowMs += STEPPED_FRAME_MS;
      const frameSeconds = lastFrameMs === undefined ? 0 : msToS(nowMs - lastFrameMs);
      lastFrameMs = nowMs;
      const loop = advanceFixedLoop(accumulatorSeconds, frameSeconds);
      accumulatorSeconds = loop.accumulatorSeconds;
      // 第一幀沒有「上一幀」，經過時間是 0。
      if (loop.steps !== (frame === 0 ? 0 : 4)) {
        oddFrames.push(`第 ${frame} 幀 ${loop.steps} 步`);
      }
    }
    expect(oddFrames).toEqual([]);
  });
});
