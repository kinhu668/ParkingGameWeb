// 新手教學的十步與「做到了沒」（docs/web-title-plan.md §4）。純邏輯，不 import three、不碰 DOM；怎麼畫在 ui/tutorialOverlay.ts。
// 前四步認識畫面，按「下一步」；接下來動手開開看，做到了停一下再自動往下；最後停一次車。
import type { GameCameraView } from '../core/cameraView';
import { forward } from '../core/heading';
import { degToRad, ftToM, mphToMps } from '../core/units';
import type { VehicleState } from '../vehicle/bicycleModel';
import type { Gear } from '../vehicle/gearbox';

/** 教學用的場地與車：第一關。 */
export const TUTORIAL_LEVEL_ID = 'w1_l01';

export const TUTORIAL_STEPS = [
  'stats',
  'speed',
  'target',
  'buttons',
  'gas',
  'brake',
  'steer',
  'reverse',
  'camera',
  'park',
] as const;

export type TutorialStepId = (typeof TUTORIAL_STEPS)[number];

export type TutorialSection = 'look' | 'drive' | 'park';

/** 往前開、倒車各要開多遠（英尺）。 */
const GAS_FT = 6;
const REVERSE_FT = 4;
/** 慢到這樣算停下來。 */
const STOPPED_MPH = 0.3;
/** 前輪轉過這麼多度，才算往那一邊打過。 */
const STEERED_DEG = 12;
/** 做到了，打勾停這麼久再往下一步。 */
const DONE_SECONDS = 1;

/** 這一步做到哪裡。倒車那一步有三個階段：換到 R、往後退、換回 D；其他步只有階段 0。 */
export interface TutorialState {
  /** 第幾步（0 起算）；等於步數就是全部做完。 */
  readonly step: number;
  readonly phase: number;
  /** 往這一步要的方向開了多遠（公尺）。 */
  readonly travelM: number;
  /** 往左、往右打過沒有。 */
  readonly left: boolean;
  readonly right: boolean;
  /** 這一步開始時的鏡頭；還沒看過是 null。 */
  readonly view: GameCameraView | null;
  /** 做到了之後過了幾秒；還沒做到是 null。 */
  readonly doneS: number | null;
}

/** 這一幀的車與玩家的操作。 */
export interface TutorialFrame {
  readonly dtS: number;
  /** 上一幀與這一幀的車。 */
  readonly before: VehicleState;
  readonly vehicle: VehicleState;
  readonly braking: boolean;
  readonly gear: Gear;
  readonly view: GameCameraView;
  /** 已經停好（session.parked）。 */
  readonly parked: boolean;
}

export const TUTORIAL_START: TutorialState = atStep(0);

function atStep(step: number): TutorialState {
  return { step, phase: 0, travelM: 0, left: false, right: false, view: null, doneS: null };
}

/** 現在是哪一步；全部做完是 undefined。 */
export function tutorialStep(state: TutorialState): TutorialStepId | undefined {
  return TUTORIAL_STEPS[state.step];
}

export function tutorialSection(step: TutorialStepId): TutorialSection {
  const index = TUTORIAL_STEPS.indexOf(step);
  return index < TUTORIAL_STEPS.indexOf('gas') ? 'look' : step === 'park' ? 'park' : 'drive';
}

/** 認識畫面的時候車不會動；之後才把踏板交給玩家。 */
export function tutorialDrives(state: TutorialState): boolean {
  const step = tutorialStep(state);
  return step !== undefined && tutorialSection(step) !== 'look';
}

/** 認識畫面的步：按了「下一步」。 */
export function tutorialNext(state: TutorialState): TutorialState {
  return tutorialDrives(state) || tutorialStep(state) === undefined ? state : atStep(state.step + 1);
}

/** 重來：車回到起點，只重做這一步。 */
export function tutorialRetry(state: TutorialState): TutorialState {
  return atStep(state.step);
}

/** 每一幀：看這一步做到了沒。 */
export function stepTutorial(state: TutorialState, frame: TutorialFrame): TutorialState {
  if (!tutorialDrives(state)) {
    return state;
  }
  if (state.doneS !== null) {
    const doneS = state.doneS + frame.dtS;
    return doneS >= DONE_SECONDS ? atStep(state.step + 1) : { ...state, doneS };
  }
  const done: TutorialState = { ...state, doneS: 0 };
  const { vehicle, before } = frame;
  const ahead = forward(vehicle.headingRad);
  const forwardM = (vehicle.x - before.x) * ahead.x + (vehicle.z - before.z) * ahead.z;
  switch (tutorialStep(state)) {
    case 'gas': {
      const travelM = state.travelM + Math.max(forwardM, 0);
      return travelM >= ftToM(GAS_FT) ? done : { ...state, travelM };
    }
    case 'brake':
      return frame.braking && Math.abs(vehicle.speedMps) < mphToMps(STOPPED_MPH) ? done : state;
    case 'steer': {
      const left = state.left || vehicle.steerRad < -degToRad(STEERED_DEG);
      const right = state.right || vehicle.steerRad > degToRad(STEERED_DEG);
      return left && right ? { ...done, left, right } : { ...state, left, right };
    }
    case 'reverse': {
      if (state.phase === 2) {
        return frame.gear === 'forward' ? done : state;
      }
      if (frame.gear === 'forward') {
        return { ...state, phase: 0 };
      }
      const travelM = state.travelM + Math.max(-forwardM, 0);
      return { ...state, travelM, phase: travelM >= ftToM(REVERSE_FT) ? 2 : 1 };
    }
    case 'camera':
      return state.view === null || state.view === frame.view ? { ...state, view: frame.view } : done;
    case 'park':
      return frame.parked ? done : state;
    default:
      return state;
  }
}
