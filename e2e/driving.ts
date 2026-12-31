// e2e 共用的開車方法：用真實鍵盤事件，閉迴路把車開進車位。
// driveIntoSpot：起點朝北（−Z）、車位在正前方而且與車同向的關卡（原型關）。
// driveRoute：要轉彎的關卡（第 1 世界、第 4 世界開出去的關），由「直線開到某個座標停下」與「原地把方向盤打到底、轉到某個車頭方向停下」兩種路段組成；
// 兩種路段都是閉迴路、停下來才換下一段，所以幀率多低都走同一條路。
// 車的狀態只透過 window.__parkingGame.snapshot() 讀取（唯讀）；操作一律送鍵盤事件。
import type { Page } from '@playwright/test';
import type { SessionSnapshot } from '../src/level/session';

/** 車身中心離車位中心（縱向）在這個距離內就放開油門、踩剎車；要比車位餘裕小。 */
const STOP_BAND_FT = 0.5;
/** 接近車位時的目標車速 = 剩餘距離 × 這個係數，再夾在下面兩個值之間：越近越慢。 */
const APPROACH_MPH_PER_FT = 0.4;
const MIN_APPROACH_MPH = 1.5;
const MAX_APPROACH_MPH = 10;
/** 比目標車速快超過這麼多就踩剎車，否則只放開油門滑行。 */
const OVERSPEED_MPH = 1;
/**
 * 整段駕駛的真實時間上限；軟體算圖幀率低也綽綽有餘。
 * 期限都用 performance.now()（單調時鐘）算：測試機被暫停、牆上時鐘往前跳的時候，Date.now() 會讓還在照路線開的車提早「逾時」。
 */
const DRIVE_DEADLINE_MS = 90_000;
/** 照路線開（driveRoute）的真實時間上限：路線比直線長，幀率低時遊戲時間走得比真實時間慢。 */
const ROUTE_DEADLINE_MS = 150_000;
/**
 * 由測試推進畫面幀時（driveRoute 的 next 不是 nextSnapshot）不看真實時間，看幀數：機器再慢也是同樣那幾幀，
 * 不該因為每一幀畫得久就「逾時」。每幀 1/15 秒（STEPPED_FRAME_MS），2250 幀 = 150 秒遊戲時間；最長的路線不到 700 幀。
 */
const ROUTE_MAX_STEPPED_FRAMES = 2250;

/** 油門（往目前檔位的方向推）與剎車：預設綁定的主要鍵 `/` 與 `.`。 */
const THROTTLE_KEY = 'Slash';
const BRAKE_KEY = 'Period';
const DRIVE_KEYS = [THROTTLE_KEY, BRAKE_KEY] as const;
type DriveKey = (typeof DRIVE_KEYS)[number];
/** 切換 D／R 檔：預設綁定的主要鍵（空白鍵）。 */
const GEAR_TOGGLE_KEY = 'Space';

/** 這一幀要掛的檔與要按住的鍵。 */
interface DrivePlan {
  readonly reverse: boolean;
  readonly keys: readonly DriveKey[];
}

/** 等遊戲畫完下一幀，再讀唯讀狀態：每幀最多判斷一次，不靠寫死的毫秒數。 */
export async function nextSnapshot(page: Page): Promise<SessionSnapshot> {
  return page.evaluate(
    () =>
      new Promise<SessionSnapshot>((resolve, reject) => {
        requestAnimationFrame(() => {
          const game = window.__parkingGame;
          if (game === undefined) {
            reject(new Error('window.__parkingGame 不存在'));
          } else {
            resolve(game.snapshot());
          }
        });
      }),
  );
}

/**
 * 依車的現況決定這一幀要掛的檔與要按住的鍵。
 * @param reverse 目前是不是 R 檔
 */
function drivePlan(snapshot: SessionSnapshot, spotCenterZFt: number, reverse: boolean): DrivePlan {
  // 車朝 −Z 開：正值 = 車位還在前方，負值 = 開過頭了。
  const aheadFt = snapshot.zFt - spotCenterZFt;
  if (Math.abs(aheadFt) <= STOP_BAND_FT) {
    return { reverse, keys: [BRAKE_KEY] };
  }

  // 開過頭了要倒回去：先切到 R 檔，油門才會往後推。
  const wantReverse = aheadFt < 0;
  // 朝車位方向的車速（mph）；過頭時是倒車的速度。
  const towardSpeedMph = aheadFt > 0 ? snapshot.speedMph : -snapshot.speedMph;
  const targetSpeedMph = Math.min(
    Math.max(Math.abs(aheadFt) * APPROACH_MPH_PER_FT, MIN_APPROACH_MPH),
    MAX_APPROACH_MPH,
  );

  if (towardSpeedMph > targetSpeedMph + OVERSPEED_MPH) {
    return { reverse: wantReverse, keys: [BRAKE_KEY] };
  }
  if (towardSpeedMph < targetSpeedMph) {
    return { reverse: wantReverse, keys: [THROTTLE_KEY] };
  }
  return { reverse: wantReverse, keys: [] };
}

/**
 * 閉迴路把車停進正前方的車位：每幀讀狀態 → 決定檔位與按鍵 → 只對有變化的鍵送 keydown／keyup。
 * 進場時必須是 D 檔（新的一局）。回傳時已停妥，所有鍵都已放開。
 * @param spotCenterZFt 車位中心的 z（ft）；車從起點朝 −Z 直線開過去
 */
export async function driveIntoSpot(page: Page, spotCenterZFt: number): Promise<SessionSnapshot> {
  const held = new Set<DriveKey>();
  async function hold(wanted: readonly DriveKey[]): Promise<void> {
    for (const key of DRIVE_KEYS) {
      if (wanted.includes(key) && !held.has(key)) {
        await page.keyboard.down(key);
        held.add(key);
      } else if (!wanted.includes(key) && held.has(key)) {
        await page.keyboard.up(key);
        held.delete(key);
      }
    }
  }

  const deadlineMs = performance.now() + DRIVE_DEADLINE_MS;
  let reverse = false;
  let snapshot = await nextSnapshot(page);
  while (!snapshot.parked) {
    if (performance.now() > deadlineMs) {
      await hold([]);
      throw new Error(`時間內沒有停妥，最後狀態：${JSON.stringify(snapshot)}`);
    }
    const plan = drivePlan(snapshot, spotCenterZFt, reverse);
    if (plan.reverse !== reverse) {
      await page.keyboard.press(GEAR_TOGGLE_KEY);
      reverse = plan.reverse;
    }
    await hold(plan.keys);
    snapshot = await nextSnapshot(page);
  }
  await hold([]);
  return snapshot;
}

/** 方向盤：預設綁定的主要鍵。 */
const STEER_LEFT_KEY = 'KeyA';
const STEER_RIGHT_KEY = 'KeyD';
type RouteKey = DriveKey | typeof STEER_LEFT_KEY | typeof STEER_RIGHT_KEY;
const ROUTE_KEYS: readonly RouteKey[] = [THROTTLE_KEY, BRAKE_KEY, STEER_LEFT_KEY, STEER_RIGHT_KEY];

/** 路段的終點在這個距離內就踩剎車（ft）；比 STOP_BAND_FT 小，因為停的位置會變成下一段的橫向誤差。 */
const LEG_STOP_BAND_FT = 0.25;
/** 路段接近終點時的最低車速（mph）：一幀走不到 LEG_STOP_BAND_FT。 */
const LEG_MIN_MPH = 1.2;
/** 弧線段：方向盤從回正打到底要 35° ÷ 90°/s ≈ 0.39 s；原地按住這麼久（遊戲時間）才起步，整段弧就是同一個半徑。 */
const STEER_LOCK_S = 0.6;
/** 弧線段結束後放開方向盤，等它回正（35° ÷ 120°/s ≈ 0.29 s）再走下一段。 */
const STEER_RETURN_S = 0.45;
/** 弧線段：離目標車頭方向在這個角度內就踩剎車。 */
const ARC_STOP_BAND_DEG = 1;
/** 弧線段的目標車速 = 剩餘角度 × 這個係數，夾在下面兩個值之間（打到底時 1 mph ≈ 6.5°/s）。 */
const ARC_MPH_PER_DEG = 0.1;
const ARC_MIN_MPH = 1.2;
const ARC_MAX_MPH = 3.5;

/** 一段路。reverse = 掛 R 檔走這一段。 */
export type RouteLeg =
  /** 直線開到車身中心的 x 或 z（ft）等於 stopAtFt 的地方停下；最後一段停下後踩著剎車等判定。 */
  | { readonly kind: 'straight'; readonly axis: 'x' | 'z'; readonly stopAtFt: number; readonly reverse?: boolean }
  /** 原地把方向盤往 steer 打到底，再開到車頭方向等於 untilHeadingDeg 停下，放開方向盤等它回正。 */
  | { readonly kind: 'arc'; readonly steer: 'left' | 'right'; readonly untilHeadingDeg: number; readonly reverse?: boolean }
  /** 踩著剎車、按住方向盤等停妥（坡上把輪子打向路緣）；只能是最後一段。 */
  | { readonly kind: 'hold'; readonly steer: 'left' | 'right' };

/** 這一幀要掛的檔與要按住的鍵。 */
export interface RoutePlan {
  readonly reverse: boolean;
  readonly keys: readonly RouteKey[];
}

/** 朝目標車速開：太快踩剎車、不夠快踩油門、差不多就滑行。 */
function speedKeys(speedMph: number, targetMph: number): readonly DriveKey[] {
  if (speedMph > targetMph + OVERSPEED_MPH) {
    return [BRAKE_KEY];
  }
  return speedMph < targetMph ? [THROTTLE_KEY] : [];
}

/**
 * 路線的閉迴路規劃：每一幀給它車的現況，回傳這一幀要掛的檔與要按住的鍵；全部走完回傳 null。
 * 純邏輯、不碰頁面（tests/e2eRoutes.test.ts 用同一份邏輯在物理模型上驗證路線）。
 *
 * 幾何（給寫路線的人）：方向盤打到底時後軸中心的轉彎半徑 R = 軸距 ÷ tan 35°，車身中心在後軸前方 rearAxleM（src/vehicle/playerCars.ts，每台車不同）。
 * 路線是照那一關的車寫的：換了車（軸距不同）就要重寫。
 */
export function createRoutePlanner(
  legs: readonly RouteLeg[],
): (snapshot: SessionSnapshot) => RoutePlan | null {
  let index = 0;
  let phase: 'start' | 'lock' | 'move' | 'settle' = 'start';
  let phaseStartS = 0;
  let direction = 1;

  return (snapshot) => {
    for (;;) {
      const leg = legs[index];
      if (leg === undefined) {
        return null;
      }
      if (leg.kind === 'hold') {
        return { reverse: false, keys: [leg.steer === 'left' ? STEER_LEFT_KEY : STEER_RIGHT_KEY, BRAKE_KEY] };
      }
      const reverse = leg.reverse === true;
      const speedMph = Math.abs(snapshot.speedMph);

      if (leg.kind === 'straight') {
        const coordinateFt = leg.axis === 'x' ? snapshot.xFt : snapshot.zFt;
        if (phase === 'start') {
          direction = leg.stopAtFt >= coordinateFt ? 1 : -1;
          phase = 'move';
        }
        const remainingFt = (leg.stopAtFt - coordinateFt) * direction;
        if (remainingFt > LEG_STOP_BAND_FT) {
          const targetMph = Math.min(
            Math.max(remainingFt * APPROACH_MPH_PER_FT, LEG_MIN_MPH),
            MAX_APPROACH_MPH,
          );
          return { reverse, keys: speedKeys(speedMph, targetMph) };
        }
        if (speedMph > 0 || index === legs.length - 1) {
          return { reverse, keys: [BRAKE_KEY] };
        }
        index += 1;
        phase = 'start';
        continue;
      }

      const steerKey = leg.steer === 'left' ? STEER_LEFT_KEY : STEER_RIGHT_KEY;
      if (phase === 'start') {
        phase = 'lock';
        phaseStartS = snapshot.elapsedS;
      }
      if (phase === 'lock') {
        if (snapshot.elapsedS - phaseStartS < STEER_LOCK_S) {
          return { reverse, keys: [steerKey, BRAKE_KEY] };
        }
        phase = 'move';
      }
      if (phase === 'move') {
        // 車頭方向順時針為正：前進右打、倒車左打都讓它增加。
        const turnSign = (leg.steer === 'right' ? 1 : -1) * (reverse ? -1 : 1);
        const remainingDeg =
          ((((leg.untilHeadingDeg - snapshot.headingDeg) * turnSign + 180) % 360) + 360) % 360 - 180;
        if (remainingDeg > ARC_STOP_BAND_DEG) {
          const targetMph = Math.min(Math.max(remainingDeg * ARC_MPH_PER_DEG, ARC_MIN_MPH), ARC_MAX_MPH);
          return { reverse, keys: [steerKey, ...speedKeys(speedMph, targetMph)] };
        }
        if (speedMph > 0) {
          return { reverse, keys: [steerKey, BRAKE_KEY] };
        }
        phase = 'settle';
        phaseStartS = snapshot.elapsedS;
      }
      if (snapshot.elapsedS - phaseStartS < STEER_RETURN_S) {
        return { reverse, keys: [BRAKE_KEY] };
      }
      index += 1;
      phase = 'start';
    }
  };
}

declare global {
  interface Window {
    /** 測試推進畫面幀用的（installSteppedFrames 裝上；型別與 e2e/feedback.spec.ts 的同名宣告相同）。 */
    __frames?: { frozen: boolean; step: (frames: number, frameMs: number) => void };
  }
}

/**
 * 由測試推進畫面幀的規格檔（e2e/tightSqueeze.spec.ts、e2e/garage.spec.ts、e2e/collision.spec.ts）的節拍：每一幀遊戲裡跑 4 步物理（1/15 秒），再多 1 微秒。
 * 剛好 1000/15 ms 的話，遊戲累加器的餘數卡在 0 附近，浮點誤差會讓某一幀只跑 3 步、之後某一幀補成 5 步；
 * 這些幀落在路線的哪裡，要看定住之前已經跑了幾幀（看機器快慢）。w4_l06 兩側只有 1 ft 多，大約一成的起點會擦到一下。
 * 多出來的 1 微秒讓餘數永遠是正的：每一幀都剛好 4 步（要一萬六千多幀才會多跑一步；
 * 這個幀數從載入頁面或上一次重新開始算起，定住之前跑的幀也算在內），
 * 和 tests/e2eRoutes.test.ts 在物理模型上驗證的「每幀 4 步」是同一條路。
 */
export const STEPPED_FRAME_MS = 1000 / 15 + 0.001;

/**
 * 遊戲的每一幀都從這裡發動（要在 page.goto 之前呼叫）：沒定住時瀏覽器每畫一幀就跑一幀（遊戲時間固定走 frameMs），
 * 定住（window.__frames.frozen = true）之後只有測試叫 step 才跑。機器多慢、多忙，照路線開的車都走同一條路。
 */
export async function installSteppedFrames(page: Page, frameMs: number): Promise<void> {
  await page.addInitScript((frameMs) => {
    const real = window.requestAnimationFrame.bind(window);
    let waiting: FrameRequestCallback[] = [];
    let nowMs = 0;
    const frames = {
      frozen: false,
      step(count: number, stepMs: number): void {
        for (let frame = 0; frame < count; frame += 1) {
          nowMs += stepMs;
          const callbacks = waiting;
          waiting = [];
          for (const callback of callbacks) {
            callback(nowMs);
          }
        }
      },
    };
    window.__frames = frames;
    window.requestAnimationFrame = (callback) => {
      waiting.push(callback);
      return 0;
    };
    const tick = (): void => {
      if (!frames.frozen) {
        frames.step(1, frameMs);
      }
      real(tick);
    };
    real(tick);
  }, frameMs);
}

/** 定住或放開遊戲的畫面幀（installSteppedFrames 裝的 window.__frames）。定住時遊戲不算圖，頁面上的斷言、點擊、截圖不必排在它後面。 */
export async function setFrozen(page: Page, frozen: boolean): Promise<void> {
  await page.evaluate((frozen) => {
    if (window.__frames === undefined) {
      throw new Error('window.__frames 不存在');
    }
    window.__frames.frozen = frozen;
  }, frozen);
}

/** 照路線開車時的視窗（軟體算圖也畫得快）與平常的視窗（playwright.config.ts）。 */
const DRIVE_VIEWPORT = { width: 480, height: 270 };
const FULL_VIEWPORT = { width: 1280, height: 720 };

/** 定住的畫面往前走一幀再讀狀態：測試剛送出的按鍵一定趕在這一幀之前。 */
export async function stepFrame(page: Page, frameMs: number): Promise<SessionSnapshot> {
  return page.evaluate((frameMs) => {
    const game = window.__parkingGame;
    if (window.__frames === undefined || game === undefined) {
      throw new Error('window.__frames 或 window.__parkingGame 不存在');
    }
    window.__frames.step(1, frameMs);
    return game.snapshot();
  }, frameMs);
}

/**
 * w1_l01（src/levels/w1_l01.json）：起點 (4, 55) ft 朝北，車位中心 (−21, −8) ft 在西側那一排、車位口朝東。
 * 車是 liftback（R = 11.24 ft，車身中心在後軸前方 3.67 ft）。
 * 車頭入庫：往北開到車身中心 z = −0.3（後軸在 z ≈ −8 + R），左打到底轉 90° 後車身中心在 (−10.9, −8) 朝西，直線開進去。
 */
export const W1_L01_HEAD_IN: readonly RouteLeg[] = [
  { kind: 'straight', axis: 'z', stopAtFt: -0.3 },
  { kind: 'arc', steer: 'left', untilHeadingDeg: 270 },
  { kind: 'straight', axis: 'x', stopAtFt: -21 },
];

/**
 * w1_l01 倒車入庫：往北開過車位，到車身中心 z = −23.2（後軸在 z = −19.53，比 −8 − R 再往前 0.3 ft：停下來時弧還沒走滿 90°），
 * 掛 R 檔左打到底倒 90°（車尾甩向西邊），車身中心在 (−3.6, −8)、車頭朝東，直線倒進去。
 */
export const W1_L01_BACK_IN: readonly RouteLeg[] = [
  { kind: 'straight', axis: 'z', stopAtFt: -23.2 },
  { kind: 'arc', steer: 'left', untilHeadingDeg: 90, reverse: true },
  { kind: 'straight', axis: 'x', stopAtFt: -21, reverse: true },
];

/** w1_l01 開上人行道：起點就在車道口，倒一點、右打到底往前轉朝東，車頭開上旁邊降下來的人行道。車不能去那裡，會被擋住。 */
export const W1_L01_ONTO_WALK: readonly RouteLeg[] = [
  { kind: 'straight', axis: 'z', stopAtFt: 68, reverse: true },
  { kind: 'arc', steer: 'right', untilHeadingDeg: 90 },
  { kind: 'straight', axis: 'x', stopAtFt: 40 },
];

/**
 * w1_l03（src/levels/w1_l03.json）：起點車頭朝南停在南排的車位裡 (−18, 21) ft，兩側都有車；目標是北排的空位 (27, −21) ft。
 * 車是 boxersedan（R = 11.83 ft，車身中心在後軸前方 4.19 ft）。整條路都掛 R 檔：直退 11.1 ft，
 * 左打到底倒到車頭朝西（車身中心 (−10.4, −6.1)），沿走道直退到 x = 11.15（後軸在目標車位中線以西 R），
 * 右打到底倒到車頭朝南，直退進車位。停妥是倒車入庫，出車位時沒有碰撞（安全出車）。
 */
export const W1_L03_BACK_OUT_AND_IN: readonly RouteLeg[] = [
  { kind: 'straight', axis: 'z', stopAtFt: 9.9, reverse: true },
  { kind: 'arc', steer: 'left', untilHeadingDeg: 270, reverse: true },
  { kind: 'straight', axis: 'x', stopAtFt: 11.15, reverse: true },
  { kind: 'arc', steer: 'right', untilHeadingDeg: 180, reverse: true },
  { kind: 'straight', axis: 'z', stopAtFt: -21, reverse: true },
];

/**
 * w2_l01（src/levels/w2_l01.json，8% 下坡的路邊平行位）：起點 (−88, 5.5) ft 朝東，車位中心 (18, 15) ft、路緣在右邊。
 * 車是 softtop（R = 11.24 ft）。先往左讓開挖馬路的交通錐，過了再往右靠一點、開過車位；掛 R 檔右打到底倒 45°，斜著直退到 z = 9.1，
 * 再左打到底倒回朝東（中間那一段直退把低幀率累積的誤差收掉）；停住後按住方向盤往右，前輪打向路緣。
 */
export const W2_L01_PARALLEL: readonly RouteLeg[] = [
  { kind: 'arc', steer: 'left', untilHeadingDeg: 54 },
  { kind: 'arc', steer: 'right', untilHeadingDeg: 90 },
  { kind: 'straight', axis: 'x', stopAtFt: -24 },
  { kind: 'arc', steer: 'right', untilHeadingDeg: 116 },
  { kind: 'arc', steer: 'left', untilHeadingDeg: 90 },
  { kind: 'straight', axis: 'x', stopAtFt: 39 },
  { kind: 'arc', steer: 'right', untilHeadingDeg: 45, reverse: true },
  { kind: 'straight', axis: 'z', stopAtFt: 9.1, reverse: true },
  { kind: 'arc', steer: 'left', untilHeadingDeg: 90, reverse: true },
  { kind: 'hold', steer: 'right' },
];

/**
 * w3_l06（src/levels/w3_l06.json，錯層的車庫）：起點 (−34, −27) ft 朝東，車位中心 (0, −45) ft、正對坡道口。
 * 開過坡道口，右打到底把車尾倒進坡道、車頭轉到朝北，直退到坡道中間，再上坡開進車位。
 */
export const W3_L06_RAMP_MOUTH: readonly RouteLeg[] = [
  { kind: 'straight', axis: 'x', stopAtFt: 17.1 },
  { kind: 'arc', steer: 'right', untilHeadingDeg: 0, reverse: true },
  { kind: 'straight', axis: 'z', stopAtFt: -6, reverse: true },
  { kind: 'straight', axis: 'z', stopAtFt: -45 },
];

/**
 * w3_l01（src/levels/w3_l01.json，市區停車場）：起點在街上 (50, 115.5) ft 朝西，車位中心 (−22, −14.5) ft 在上面那半層的西側、車位口朝東。
 * 車是 softtop（R = 11.24 ft，車身中心在後軸前方 3.74 ft）。開到車道口右打到底轉朝北，過柵欄、上 14% 的坡道，
 * 到車身中心 z = −7（後軸在 z ≈ −14.5 + R）左打到底轉 90°，直線開進去。
 */
export const W3_L01_HEAD_IN: readonly RouteLeg[] = [
  { kind: 'straight', axis: 'x', stopAtFt: 15 },
  { kind: 'arc', steer: 'right', untilHeadingDeg: 0 },
  { kind: 'straight', axis: 'z', stopAtFt: -7 },
  { kind: 'arc', steer: 'left', untilHeadingDeg: 270 },
  { kind: 'straight', axis: 'x', stopAtFt: -22 },
];

/**
 * w4_l06（src/levels/w4_l06.json，開出去的關）：起點車頭朝北停在 8 ft 寬的小車位裡 (0, 8.6) ft，兩側各一台大車、
 * 對面一台露營車凸進走道；出口在走道西端的車道。車是 turbosedan（R = 11.8 ft）：直退到車身中心 z = 25.5，右打到底倒一點（車頭往西甩），
 * 左打到底往前一點、右打到底再倒一點，最後左打到底前進轉到朝西，沿走道開過出口線（過線就過關，不必停）。倒、進、倒、進，一共 4 把。
 * 離兩側的車最近不到半呎：每一種幀率都不會碰到東西（tests/e2eRoutes.test.ts）。
 */
export const W4_L06_EXIT: readonly RouteLeg[] = [
  { kind: 'straight', axis: 'z', stopAtFt: 25.5, reverse: true },
  { kind: 'arc', steer: 'right', untilHeadingDeg: 349, reverse: true },
  { kind: 'arc', steer: 'left', untilHeadingDeg: 339 },
  { kind: 'arc', steer: 'right', untilHeadingDeg: 331, reverse: true },
  { kind: 'arc', steer: 'left', untilHeadingDeg: 270 },
  { kind: 'straight', axis: 'x', stopAtFt: -86 },
];

/**
 * w4_l02（src/levels/w4_l02.json，開出去的關）：起點車頭朝北停在車位裡 (0, 9.4) ft，出口在西邊。車頭開進車道右轉朝東，
 * 再一路倒車上街：出口線在 x = −35，整台車過線時車身中心在 x ≈ −42.5。這樣不算開出去。
 */
export const W4_L02_BACK_OUT: readonly RouteLeg[] = [
  { kind: 'straight', axis: 'z', stopAtFt: -0.4 },
  { kind: 'arc', steer: 'right', untilHeadingDeg: 90 },
  { kind: 'straight', axis: 'x', stopAtFt: -46, reverse: true },
];

/** w5_l06（src/levels/w5_l06.json，機械停車塔）：起點在單行的巷子裡朝北，左打到底轉朝西，直線開上塔裡的鐵板 (0, 0)。 */
export const W5_L06_HEAD_IN: readonly RouteLeg[] = [
  { kind: 'straight', axis: 'z', stopAtFt: 7.5 },
  { kind: 'arc', steer: 'left', untilHeadingDeg: 270 },
  { kind: 'straight', axis: 'x', stopAtFt: 0 },
];

/**
 * 照路線把車開到停妥，機器多慢、多忙都走同一條路（要先 installSteppedFrames）。
 * 軟體算圖畫 1280×720 的關卡只有 1–3 FPS，照真實時間開，按鍵晚一幀就擦撞。所以開車那一段視窗縮小、畫面定住，由測試推進：
 * 送完按鍵 → 跑一幀（剛好 4 步物理）→ 讀狀態；tests/e2eRoutes.test.ts 在物理模型上驗證同一條路線、同一個節拍。
 * 停妥之後視窗放大回來、照原來的大小重畫過，畫面恢復自己跑。
 */
export async function driveSteppedRoute(
  page: Page,
  legs: readonly RouteLeg[],
  until?: (snapshot: SessionSnapshot) => boolean,
): Promise<SessionSnapshot> {
  await page.setViewportSize(DRIVE_VIEWPORT);
  await setFrozen(page, true);
  const parked = await driveRoute(page, legs, (target) => stepFrame(target, STEPPED_FRAME_MS), until);
  await page.setViewportSize(FULL_VIEWPORT);
  await setFrozen(page, false);
  await nextSnapshot(page);
  return parked;
}

/**
 * 照路線把車開到停妥（開出去的關是開過出口線）：每幀讀狀態 → 規劃 → 只對有變化的鍵送 keydown／keyup；換檔都在停住的時候。
 * 進場時必須是 D 檔（新的一局）。回傳時已停妥，所有鍵都已放開；這一局失敗、路線走完或超過時間還沒停妥就丟例外。
 * 「超過時間」：照真實時間跑的（預設的 nextSnapshot）是 ROUTE_DEADLINE_MS；由測試推進畫面幀的是 ROUTE_MAX_STEPPED_FRAMES 幀。
 * @param next 等下一幀並讀狀態的方法；由測試自己推進畫面幀的規格檔（e2e/tightSqueeze.spec.ts、e2e/garage.spec.ts、e2e/levelFlow.spec.ts）換成「跑一幀再讀」
 * @param until 開到什麼時候為止；預設是停妥
 */
export async function driveRoute(
  page: Page,
  legs: readonly RouteLeg[],
  next: (page: Page) => Promise<SessionSnapshot> = nextSnapshot,
  until: (snapshot: SessionSnapshot) => boolean = (snapshot) => snapshot.parked,
): Promise<SessionSnapshot> {
  const plan = createRoutePlanner(legs);
  const held = new Set<RouteKey>();
  async function hold(wanted: readonly RouteKey[]): Promise<void> {
    for (const key of ROUTE_KEYS) {
      if (wanted.includes(key) && !held.has(key)) {
        await page.keyboard.down(key);
        held.add(key);
      } else if (!wanted.includes(key) && held.has(key)) {
        await page.keyboard.up(key);
        held.delete(key);
      }
    }
  }

  const stepped = next !== nextSnapshot;
  const deadlineMs = performance.now() + ROUTE_DEADLINE_MS;
  let frames = 0;
  let reverse = false;
  let snapshot = await next(page);
  while (!until(snapshot)) {
    const step = plan(snapshot);
    const outOfTime = stepped ? frames >= ROUTE_MAX_STEPPED_FRAMES : performance.now() > deadlineMs;
    if (step === null || snapshot.status === 'failed' || outOfTime) {
      await hold([]);
      throw new Error(`沒有開到，最後狀態：${JSON.stringify(snapshot)}`);
    }
    if (step.reverse !== reverse) {
      await page.keyboard.press(GEAR_TOGGLE_KEY);
      reverse = step.reverse;
    }
    await hold(step.keys);
    snapshot = await next(page);
    frames += 1;
  }
  await hold([]);
  return snapshot;
}
