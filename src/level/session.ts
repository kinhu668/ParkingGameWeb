// 一局遊戲：車輛狀態 + 碰撞 + 計時 + 失敗條件 + 停車判定 + 評分 + 重來。不 import three、不碰 DOM。
// Session 是不可變的值；每一步回傳新的 Session。
import {
  COLLISION_RULES,
  FIXED_STEP_SECONDS,
  MOVE_RULES,
  PHYSICS_HZ,
  SLOPE_RULES,
} from '../core/gameConfig';
import { forward } from '../core/heading';
import { degToRad, ftToM, mToFt, mphToMps, mpsToMph, radToDeg } from '../core/units';
import { stepVehicle, type DriveInput, type VehicleState } from '../vehicle/bicycleModel';
import { obbsOverlap, vehicleHits, vehicleObb, vehicleWithin, type Obb, type Obstacle } from './collision';
import {
  angleErrorRad,
  backedOut,
  exitCrossed,
  isHoldComplete,
  nextHeldSteps,
  type ParkingSpot,
} from './parkingJudge';
import {
  UNLIMITED_RULES,
  failReason,
  starsFor,
  stepsToSeconds,
  type FailReason,
  type SessionRules,
  type Stars,
} from './scoring';
import { slopeAccelMps2, type Terrain } from './terrain';

/** 過關條件：park = 停進目標車位（對齊、停 1 秒）；exit = 車頭朝外、車身四個角全部開過出口線。 */
export type SessionGoal = 'park' | 'exit';

/** 一局的場景配置：要停的車位（或出口帶）、車的起始狀態，以及（選填）會撞到的東西與規則。 */
export interface SessionLayout {
  /** 過關條件；不填 = park。 */
  readonly goal?: SessionGoal;
  /** park：目標車位。exit：出口帶（heading 是開出去的方向，出口線是靠車那一邊的邊）。 */
  readonly spot: ParkingSpot;
  readonly startState: VehicleState;
  /**
   * 會擋車的東西：關卡的障礙物、四面邊界、基地的路緣與街上的東西。不填 = 沒有東西可撞。
   * 起點不能碰到任何一個（由關卡測試保證）；之後每一步都維持「車沒有碰到它們」。
   */
  readonly obstacles?: readonly Obstacle[];
  /** 時間上限、2 星門檻、碰撞上限。不填 = 不限時、不限碰撞次數。 */
  readonly rules?: SessionRules;
  /** 起點停在車位裡的關卡：那一格車位的矩形（「安全出車」看車身離開它之前有沒有碰撞）。 */
  readonly startStall?: Obb;
  /** 「幾把內完成」（few_moves 挑戰）的門檻：過關時的把數不超過它就拿到。不填 = 這一關沒有這項挑戰。 */
  readonly maxMoves?: number;
  /**
   * 坡上的路邊車位：停妥時前輪該打向哪一邊（curb_wheels 挑戰；1 = 右、−1 = 左）。
   * 車頭朝下坡打向路緣、朝上坡打離路緣，煞車鬆了車會被路緣擋住。不填 = 這一關沒有這項挑戰。
   */
  readonly curbSteer?: 1 | -1;
  /** 地形；不填 = 平地。只影響車速（重力沿車頭方向的分量），碰撞與判定都在平面圖上算。 */
  readonly terrain?: Terrain;
  /** 新手教學：不計時、不會失敗。drive = 還在練開車，停進車格也不算；park = 停好就算。 */
  readonly practice?: 'drive' | 'park';
}

/**
 * 一局的階段：
 * ready = 還沒有駕駛輸入、計時未開始；driving = 計時中；parked = 過關（停妥；exit 關是開過出口線）；failed = 失敗。
 * parked 與 failed 之後不再接受駕駛輸入，直到重來。
 */
export type SessionStatus = 'ready' | 'driving' | 'parked' | 'failed';

/** 過關那一刻的成績。 */
export interface SessionResult {
  readonly stars: Stars;
  /** 成績時間（步）：從第一次駕駛輸入到過關成立的那一步（停進去的關含判定的 1 秒）。 */
  readonly timeSteps: number;
  readonly collisions: number;
  /** 停妥當下車頭與車位 heading 的夾角（弧度，絕對值）；exit 關不評角度，是 null。 */
  readonly angleErrorRad: number | null;
}

export interface Session {
  readonly layout: SessionLayout;
  /** 最新一步的車輛狀態。 */
  readonly vehicle: VehicleState;
  /** 判定條件已連續成立的物理步數。 */
  readonly heldSteps: number;
  /** exit 關：倒著開過了出口線，還沒整台開回來。這時候怎麼過線都不算。 */
  readonly backedOut: boolean;
  /** 已停妥。一旦成立就維持到重來為止。與 status === 'parked' 同義。 */
  readonly parked: boolean;
  readonly status: SessionStatus;
  /** 這一局已經跑了幾個物理步（不論有沒有開始計時）；「同一次接觸」用它當時鐘。 */
  readonly stepCount: number;
  /** 計時：第一次非空的駕駛輸入那一步算第 1 步，之後每步加 1；停妥或失敗後不再增加。 */
  readonly elapsedSteps: number;
  /** 已計入的碰撞次數。 */
  readonly collisions: number;
  /**
   * 每個障礙物（與 layout.obstacles 同索引）「同一次接觸」的期限：stepCount 到這個值之前再撞到它不計次。
   * 計次的那一步設成 stepCount + CONTACT_CLEAR_STEPS；之後車只要還貼著它（撞到、或離它不到
   * COLLISION_RULES.contactClearFt），期限就一直往後延。沒撞過是 0。
   */
  readonly contactUntil: readonly number[];
  /** 車開到界線（Obstacle.limit）被擋下來：stepCount 到這個值之前，畫面說「車不能開到那裡」。 */
  readonly limitUntil: number;
  /**
   * 車身還壓在起始車位上（「安全出車」還沒結束）。車身完全離開那一格之後變成 false，不會再變回來；
   * 起點不在車位裡的關卡一直是 false。
   */
  readonly inStartStall: boolean;
  /** 車身完全離開起始車位之前計入的碰撞次數。 */
  readonly exitCollisions: number;
  /** 已經開了幾把：車往同一個方向（前進或倒車）連續開的一段算一把。過關或失敗後不再增加。 */
  readonly moves: number;
  /** 目前這一把的方向：1 = 前進、−1 = 倒車；還沒開出第一把是 0。 */
  readonly moveDirection: number;
  /** 車往「目前這一把的反方向」累計開了多遠（公尺）；滿 MOVE_RULES.minTravelFt 就算新的一把並歸零。 */
  readonly counterTravelM: number;
  /** 失敗原因；沒有失敗是 null。 */
  readonly failReason: FailReason | null;
  /** 停妥的成績；還沒停妥是 null。 */
  readonly result: SessionResult | null;
}

/** 車要離開撞過的物件連續這麼多步，再撞才會再計一次（1 秒 @ 60 Hz = 60 步）。 */
export const CONTACT_CLEAR_STEPS = Math.round(COLLISION_RULES.contactClearSeconds * PHYSICS_HZ);

/** 離物件不到這個距離（公尺）就還算貼著。 */
const CONTACT_CLEAR_M = ftToM(COLLISION_RULES.contactClearFt);

/** 被界線擋下來之後，「車不能開到那裡」留多久。 */
const LIMIT_HINT_STEPS = Math.round(COLLISION_RULES.limitHintSeconds * PHYSICS_HZ);

/** 反彈車速（絕對值）的上限。 */
const MAX_BOUNCE_SPEED_MPS = mphToMps(COLLISION_RULES.maxBounceSpeedMph);

/** 反方向累計開了這麼遠（公尺）才算新的一把。 */
const MOVE_MIN_TRAVEL_M = ftToM(MOVE_RULES.minTravelFt);

const NO_OBSTACLES: readonly Obstacle[] = [];

/** 這一步有沒有駕駛輸入（油門、倒車、方向盤、剎車任一個）。計時從第一次有輸入的那一步開始。 */
export function hasDriveInput(input: DriveInput): boolean {
  return input.throttle !== 0 || input.steer !== 0 || input.brake === true;
}

/** 開新的一局：車在起始狀態、判定進度為 0、未停妥、計時未開始、碰撞 0 次。 */
export function startSession(layout: SessionLayout): Session {
  return {
    layout,
    vehicle: layout.startState,
    heldSteps: 0,
    backedOut: false,
    parked: false,
    status: 'ready',
    stepCount: 0,
    elapsedSteps: 0,
    collisions: 0,
    contactUntil: (layout.obstacles ?? NO_OBSTACLES).map(() => 0),
    limitUntil: 0,
    inStartStall: layout.startStall !== undefined,
    exitCollisions: 0,
    moves: 0,
    moveDirection: 0,
    counterTravelM: 0,
    failReason: null,
    result: null,
  };
}

/** 重來：同一個配置重新開一局。 */
export function restartSession(session: Session): Session {
  return startSession(session.layout);
}

/**
 * 撞到之後的車：位置與車頭退回上一步（上一步沒有重疊，所以不會卡進去、也穿不過去），
 * 車速 = −撞上去的車速 × 反彈係數，夾在上限內。方向盤照這一步的結果，不退回。
 */
function bounceBack(previous: VehicleState, moved: VehicleState): VehicleState {
  const bounceMps = -moved.speedMps * COLLISION_RULES.restitution;
  return {
    ...previous,
    speedMps: Math.min(Math.max(bounceMps, -MAX_BOUNCE_SPEED_MPS), MAX_BOUNCE_SPEED_MPS),
    steerRad: moved.steerRad,
  };
}

/** 開到界線、頂到車輪擋或雪堤的車：停在上一步的位置，不反彈、不算碰撞。 */
function stopAt(previous: VehicleState, moved: VehicleState): VehicleState {
  return { ...previous, speedMps: 0, steerRad: moved.steerRad };
}

/**
 * 這一步之後的把數。看車這一步實際的位移（撞到退回上一步的那一步是 0）沿車頭方向是往前還是往後：
 * 與目前這一把同向就不變；反向（或還沒有第一把）就把距離累加起來，滿 MOVE_MIN_TRAVEL_M 才算新的一把。
 * 累加值在算成新的一把之前不歸零：連續很多次不到門檻的小抖動也會加總成一把。
 */
function countMoves(
  session: Session,
  vehicle: VehicleState,
): Pick<Session, 'moves' | 'moveDirection' | 'counterTravelM'> {
  const ahead = forward(vehicle.headingRad);
  const travelM =
    (vehicle.x - session.vehicle.x) * ahead.x + (vehicle.z - session.vehicle.z) * ahead.z;
  const direction = Math.sign(travelM);
  const { moves, moveDirection } = session;
  if (direction === 0 || direction === moveDirection) {
    return { moves, moveDirection, counterTravelM: session.counterTravelM };
  }
  const counterTravelM = session.counterTravelM + Math.abs(travelM);
  return counterTravelM < MOVE_MIN_TRAVEL_M
    ? { moves, moveDirection, counterTravelM }
    : { moves: moves + 1, moveDirection: direction, counterTravelM: 0 };
}

/** 「輪子打向路緣」要的前輪轉角。 */
const CURB_MIN_STEER_RAD = degToRad(SLOPE_RULES.curbMinSteerDeg);

/**
 * 有「輪子打向路緣」的關：玩家正把方向盤往對的那一邊轉、還沒打夠。這時判定的 1 秒暫停（不歸零），
 * 在 1 秒內開始轉就來得及；放開方向盤自己回正不算。
 */
function turningToCurb(session: Session, input: DriveInput, vehicle: VehicleState): boolean {
  const { curbSteer } = session.layout;
  return (
    curbSteer !== undefined &&
    input.steer !== 0 &&
    (vehicle.steerRad - session.vehicle.steerRad) * curbSteer > 0 &&
    vehicle.steerRad * curbSteer < CURB_MIN_STEER_RAD
  );
}

/**
 * 跑一個物理步。順序固定（計畫 5.2）：
 * 更新車 → 碰撞（退回上一步並反彈、計次）→ 計時 → 失敗判斷 → 停車判定（exit 關是過線判定）→ 評分。
 * 已停妥或已失敗之後不再接受駕駛輸入，車留在原地，直到重來。
 */
export function stepSession(session: Session, input: DriveInput): Session {
  if (session.status === 'parked' || session.status === 'failed') {
    return session;
  }
  const { layout } = session;
  const rules = layout.rules ?? UNLIMITED_RULES;
  const stepCount = session.stepCount + 1;

  // 更新車，再看新的位置有沒有壓到障礙物或邊界。
  const { x, z, headingRad } = session.vehicle;
  const slopeAccel =
    layout.terrain === undefined ? 0 : slopeAccelMps2(layout.terrain, x, z, headingRad);
  // 等第一個駕駛輸入的時候踩著剎車：計時還沒開始，停在坡上的車也不溜走（平地上本來就不動）。
  const waiting = session.status === 'ready' && !hasDriveInput(input);
  const moved = stepVehicle(
    session.vehicle,
    waiting ? { ...input, brake: true } : input,
    FIXED_STEP_SECONDS,
    slopeAccel,
  );
  const obstacles = layout.obstacles ?? NO_OBSTACLES;
  const touched = vehicleHits(moved, obstacles);
  const hits = touched.filter((index) => obstacles[index]?.limit !== true);
  const limited = hits.length === 0 && touched.length > 0;
  const vehicle = hits.length > 0 ? bounceBack(session.vehicle, moved) : limited ? stopAt(session.vehicle, moved) : moved;
  const outOfBounds = limited && touched.some((index) => obstacles[index]?.soft === undefined);
  const limitUntil = outOfBounds ? stepCount + LIMIT_HINT_STEPS : session.limitUntil;
  // 同時壓到的每個物件各計各的；還在同一次接觸裡的（一直頂著、彈開又碰回去）不重複計。
  const counted = hits.filter((index) => stepCount >= (session.contactUntil[index] ?? 0));
  const collisions = session.collisions + counted.length;
  // 車身還壓在起始車位上時撞到的，另外記一筆（「安全出車」）。
  const exitCollisions = session.exitCollisions + (session.inStartStall ? counted.length : 0);
  // 剛計次的開始一次接觸；接觸還沒結束的，車只要還貼著它就把期限往後延。都沒有就沿用原來的陣列。
  let contactUntil = session.contactUntil;
  if (counted.length > 0 || contactUntil.some((until) => stepCount < until)) {
    contactUntil = contactUntil.map((until, index) => {
      const obstacle = obstacles[index];
      const touching =
        counted.includes(index) ||
        (stepCount < until &&
          obstacle !== undefined &&
          vehicleWithin(vehicle, obstacle, CONTACT_CLEAR_M));
      return touching ? stepCount + CONTACT_CLEAR_STEPS : until;
    });
  }

  // 車身完全離開起始車位（與那一格不再重疊）之後，出車就結束了。
  const inStartStall =
    session.inStartStall &&
    layout.startStall !== undefined &&
    obbsOverlap(vehicleObb(vehicle), layout.startStall);

  const moveCount = countMoves(session, vehicle);

  // 計時：第一次有駕駛輸入的那一步開始算，之後不論有沒有輸入都繼續。
  const driving = session.status === 'driving' || hasDriveInput(input);
  const elapsedSteps = driving && layout.practice === undefined ? session.elapsedSteps + 1 : 0;

  // 失敗判斷在停車判定之前：同一步既超時又停妥算失敗。失敗後車停住。
  const failed = layout.practice === undefined ? failReason({ elapsedSteps, collisions, rules }) : null;
  if (failed !== null) {
    return {
      layout,
      vehicle: { ...vehicle, speedMps: 0 },
      heldSteps: 0,
      backedOut: session.backedOut,
      parked: false,
      status: 'failed',
      stepCount,
      elapsedSteps,
      collisions,
      contactUntil,
      limitUntil,
      inStartStall,
      exitCollisions,
      ...moveCount,
      failReason: failed,
      result: null,
    };
  }

  // exit 關：車頭朝外、四個角過線的那一步就過關，沒有「連續成立」這回事；倒著出去的要先開回來。
  const exiting = layout.goal === 'exit';
  const backwards = exiting && backedOut(vehicle, layout.spot, session.backedOut);
  const nextHeld = exiting || layout.practice === 'drive' ? 0 : nextHeldSteps(session.heldSteps, vehicle, layout.spot);
  const heldSteps = turningToCurb(session, input, vehicle)
    ? Math.min(nextHeld, session.heldSteps)
    : nextHeld;
  if (exiting ? !backwards && exitCrossed(vehicle, layout.spot) : isHoldComplete(heldSteps)) {
    const errorRad = exiting ? null : angleErrorRad(vehicle, layout.spot);
    return {
      layout,
      // 成立的那一步車速不是 0（停車是低於門檻的蠕行，exit 關是開著過線）；歸零，車停在那裡。
      vehicle: { ...vehicle, speedMps: 0 },
      heldSteps,
      backedOut: false,
      parked: true,
      status: 'parked',
      stepCount,
      elapsedSteps,
      collisions,
      contactUntil,
      limitUntil,
      inStartStall,
      exitCollisions,
      ...moveCount,
      failReason: null,
      result: {
        stars: starsFor({
          timeSteps: elapsedSteps,
          targetSteps: rules.targetSteps,
          collisions,
          angleErrorRad: errorRad,
        }),
        timeSteps: elapsedSteps,
        collisions,
        angleErrorRad: errorRad,
      },
    };
  }
  return {
    layout,
    vehicle,
    heldSteps,
    backedOut: backwards,
    parked: false,
    status: driving ? 'driving' : 'ready',
    stepCount,
    elapsedSteps,
    collisions,
    contactUntil,
    limitUntil,
    inStartStall,
    exitCollisions,
    ...moveCount,
    failReason: null,
    result: null,
  };
}

/** 給 e2e 讀的狀態快照，對外一律美制單位與度。 */
export interface SessionSnapshot {
  /** 車身中心的世界座標（ft）。 */
  readonly xFt: number;
  readonly zFt: number;
  /** 車頭方向（度），0 朝 −Z、順時針為正，範圍 [0, 360)。 */
  readonly headingDeg: number;
  /** 車速（mph），前進為正、倒車為負。 */
  readonly speedMph: number;
  /** 是否已停妥（成功）。 */
  readonly parked: boolean;
  /** 一局的階段。 */
  readonly status: SessionStatus;
  /** 開始計時後經過的秒數；還沒有駕駛輸入是 0。 */
  readonly elapsedS: number;
  /** 已計入的碰撞次數。 */
  readonly collisions: number;
  /** 車頭與車位 heading 的夾角（度，絕對值）；exit 關是與開出去方向的夾角（不影響成績）。 */
  readonly angleErrorDeg: number;
  /** 停妥後的星數（1–3）；還沒停妥是 null。 */
  readonly stars: Stars | null;
  /** 失敗原因；沒有失敗是 null。 */
  readonly failReason: FailReason | null;
  /** 已經開了幾把（前進與倒車各算一把，原地抖一下不算）。 */
  readonly moves: number;
}

/** 把一局的現況換成對外單位的快照。每次回傳新物件，改它不會影響遊戲。 */
export function sessionSnapshot(session: Session): SessionSnapshot {
  return {
    xFt: mToFt(session.vehicle.x),
    zFt: mToFt(session.vehicle.z),
    headingDeg: radToDeg(session.vehicle.headingRad),
    speedMph: mpsToMph(session.vehicle.speedMps),
    parked: session.parked,
    status: session.status,
    elapsedS: stepsToSeconds(session.elapsedSteps),
    collisions: session.collisions,
    angleErrorDeg: radToDeg(angleErrorRad(session.vehicle, session.layout.spot)),
    stars: session.result?.stars ?? null,
    failReason: session.failReason,
    moves: session.moves,
  };
}
