// 目標車位看得到、或有指標（關卡重做時的兩個決定）：
// 1. 開場：每一關 × 每個遊戲鏡頭 × 橫式／直式——發光標記有一部分在畫面裡、沒被實心的東西擋住，
//    不然 HUD 有指標（車位方向指標，或「車位在後方」的提示）。
// 2. 沿參考路線開一趟（平地各關與四座車庫）：每半秒檢查一次，「看得到發光標記、或有車位方向指標」一路成立
//    （離車位中心 12 ft 內、車已經在車位上或正要進去時除外；倒車時指標收起、倒車輔助層接手，也除外）。
// 3. 橫式畫面的四個行車鏡頭下，參考路線轉完第一個彎之後 1 秒內，發光標記已經進過畫面（沒有彎的關是開場不久就看得到；
//    w1_l08、w3_l01 的車位在房子裡，從街上看到的是門口與指標：停妥前至少 3 秒看得到標記）。
// 分成幾個檔案跑（targetVisibility*.test.ts）：一個檔案只用得到一個核心。
// 不開 WebGL：場景照 createGameScene 的組法在 Node 裡組出來（tests/levelWorld.ts），視線用真的網格打 Raycaster。
import { Vector3, type Mesh, type PerspectiveCamera } from 'three';
import { describe, expect, test } from 'vitest';
import { GAME_CAMERA_VIEWS, isChaseView, type GameCameraView } from '../src/core/cameraView';
import { FIXED_STEP_SECONDS, TARGET_POINTER_RULES } from '../src/core/gameConfig';
import { forward, headingDelta, right, type GroundVector } from '../src/core/heading';
import { ftToM, radToDeg } from '../src/core/units';
import { INITIAL_DRIVER_STATE, autoDrive } from '../src/level/autoDriver';
import { LEVELS, worldLevels } from '../src/level/levelCatalog';
import { routeForLevel } from '../src/level/levelRoutes';
import type { LevelDefinition } from '../src/level/levelSchema';
import type { ParkingSpot } from '../src/level/parkingJudge';
import type { Terrain } from '../src/level/terrain';
import { startSession, stepSession } from '../src/level/session';
import { collectCameraBlockers } from '../src/render/cameraBlockers';
import { createGameCamera, targetView, type GameCamera } from '../src/render/gameCamera';
import { chaseFarFor } from '../src/render/siteCamera';
import type { SightBox } from '../src/render/occlusionFade';
import { QUALITY_PRESETS, SPOT_GLOW_CONFIG } from '../src/render/renderConfig';
import { spotHintVisible, targetPointerReadout } from '../src/ui/hud';
import type { Gear } from '../src/vehicle/gearbox';
import { PASSABLE_MESHES, blockedBetween, buildLevelWorld, decksOf, roofMeshes, solidMeshes } from './levelWorld';

const ASPECTS = [
  ['橫式 16:9', 16 / 9],
  ['直式 412×892', 412 / 892],
] as const;

/** 取樣點離畫面邊緣至少留這麼多（NDC）：貼著邊的一小角不算看得到。 */
const FRAME_LIMIT = 0.97;
/** 至少要有這麼多個取樣點看得到才算（單獨一條視線從車縫穿過去不算）。 */
const MIN_SAMPLES = 2;

/** 車位輪廓上的取樣點（每邊 5 個），高度 y。 */
function outlinePoints(spot: ParkingSpot, y: number): Vector3[] {
  const ahead = forward(spot.headingRad);
  const side = right(spot.headingRad);
  const points: Vector3[] = [];
  const at = (across: number, along: number): void => {
    points.push(
      new Vector3(
        spot.x + (ahead.x * along * spot.lengthM) / 2 + (side.x * across * spot.widthM) / 2,
        y,
        spot.z + (ahead.z * along * spot.lengthM) / 2 + (side.z * across * spot.widthM) / 2,
      ),
    );
  };
  for (const f of [-1, -0.5, 0, 0.5, 1]) {
    at(f, -1);
    at(f, 1);
    at(-1, f);
    at(1, f);
  }
  return points;
}

interface Glow {
  /** 光牆：貼地最濃的那一段（0.5 ft 與 1.5 ft 高）。 */
  readonly wall: Vector3[];
  /** 光幕：牆頂以上、比車頂高的那一段（5.5 ft 與 8 ft 高）。 */
  readonly veil: Vector3[];
  /** 車位的地面多高。 */
  readonly floorM: number;
}

function glowOf(spot: ParkingSpot, floorM: number): Glow {
  const at = (...heightsFt: number[]): Vector3[] => heightsFt.flatMap((height) => outlinePoints(spot, floorM + ftToM(height)));
  return { wall: at(0.5, 1.5), veil: at(5.5, 8), floorM };
}

/** points 裡有幾個在畫面裡、而且鏡頭到它之間沒有實心的東西。 */
function seenCount(camera: PerspectiveCamera, points: Vector3[], meshes: Mesh[]): number {
  let count = 0;
  for (const point of points) {
    if (point.clone().applyMatrix4(camera.matrixWorldInverse).z > -camera.near) {
      continue;
    }
    const screen = point.clone().project(camera);
    if (Math.abs(screen.x) > FRAME_LIMIT || Math.abs(screen.y) > FRAME_LIMIT) {
      continue;
    }
    if (blockedBetween(camera.position, point, meshes) === undefined) {
      count += 1;
    }
  }
  return count;
}

/**
 * 光幕對這台鏡頭有沒有至少一半的濃度：鏡頭夠低（高的鏡頭不畫光幕）、離車位夠遠（近了光幕自己消失）。
 * 門檻取 renderConfig 裡兩段漸變的中點。
 */
function veilActive(camera: PerspectiveCamera, spot: ParkingSpot, floorM: number): boolean {
  const { veil } = SPOT_GLOW_CONFIG;
  const distanceM = Math.hypot(camera.position.x - spot.x, camera.position.z - spot.z);
  return (
    camera.position.y - floorM <= (veil.cameraLowM + veil.cameraHighM) / 2 &&
    distanceM >= (veil.fadeNearM + veil.fadeFarM) / 2
  );
}

/** 發光標記（光牆，或這台鏡頭畫得出來的光幕）有沒有在畫面裡、沒被擋住。 */
function glowSeen(camera: PerspectiveCamera, spot: ParkingSpot, glow: Glow, meshes: Mesh[]): boolean {
  camera.updateMatrixWorld(true);
  camera.updateProjectionMatrix();
  const wall = seenCount(camera, glow.wall, meshes);
  if (wall >= MIN_SAMPLES) {
    return true;
  }
  return veilActive(camera, spot, glow.floorM) && wall + seenCount(camera, glow.veil, meshes) >= MIN_SAMPLES;
}

interface World {
  /**
   * 擋得住視線的網格。路燈與樹只淡不擋，不算；屋頂與樓上在俯視一直看穿，跟車鏡頭在它擋到車的時候整個看穿
   * （occlusionFade.ts），那時候也不算。
   */
  readonly hardMeshes: (view: GameCameraView, camera: PerspectiveCamera, car: GroundVector) => Mesh[];
  readonly blockers: readonly SightBox[];
  readonly glow: Glow;
  readonly decks: Terrain | undefined;
}

function worldOf(level: LevelDefinition): World {
  const root = buildLevelWorld(level, QUALITY_PRESETS.medium);
  const hard = solidMeshes(root).filter((mesh) => !PASSABLE_MESHES.has(mesh.name));
  const overhead = roofMeshes(root);
  const roofs = hard.filter((mesh) => overhead.has(mesh));
  const underRoofs = hard.filter((mesh) => !overhead.has(mesh));
  const { spot } = level.layout;
  const decks = decksOf(level);
  const hidesCar = ({ position }: PerspectiveCamera, { x, z }: GroundVector): boolean =>
    blockedBetween(position, new Vector3(x, (decks?.heightAt(x, z) ?? 0) + ftToM(4), z), roofs) !== undefined;
  return {
    hardMeshes: (view, camera, car) => (view === 'top' || (isChaseView(view) && hidesCar(camera, car)) ? underRoofs : hard),
    blockers: collectCameraBlockers(root),
    glow: glowOf(spot, decks?.heightAt(spot.x, spot.z) ?? 0),
    decks,
  };
}

function cameraAtStart(
  view: GameCameraView,
  level: LevelDefinition,
  world: World,
  aspect: number,
): GameCamera {
  const game = createGameCamera(view, level.layout.startState, world.blockers, world.decks, chaseFarFor(level));
  game.camera.aspect = aspect;
  game.camera.updateProjectionMatrix();
  game.snapTo(level.layout.startState);
  return game;
}

/** 地面上一個矩形（出口帶或地面標示）裡的取樣點：橫向 3 格 × 縱向 5 格，貼地。 */
function footprintPoints(center: { x: number; z: number }, headingRad: number, widthM: number, lengthM: number): Vector3[] {
  const ahead = forward(headingRad);
  const side = right(headingRad);
  const points: Vector3[] = [];
  for (const across of [-0.4, 0, 0.4]) {
    for (const along of [-0.4, -0.2, 0, 0.2, 0.4]) {
      points.push(
        new Vector3(
          center.x + ahead.x * along * lengthM + side.x * across * widthM,
          0.02,
          center.z + ahead.z * along * lengthM + side.z * across * widthM,
        ),
      );
    }
  }
  return points;
}

/** 出口箭頭要有這麼多比例的取樣點在畫面裡、沒被擋住，才算「看得到往哪裡出去」。 */
const EXIT_ARROW_SEEN_FRACTION = 0.5;

interface RouteLog {
  /** 參考路線轉完第一個彎（車頭方向離起點超過 80°）的時間；沒有這樣的彎是 null。 */
  readonly firstTurnS: number | null;
  /** 發光標記第一次進畫面的時間；整趟都沒有（或沒有要記）是 null。 */
  readonly firstSeenS: number | null;
  /** 停妥的時間。 */
  readonly parkedS: number;
  /** 既看不到發光標記、也沒有車位方向指標的時刻（秒）。 */
  readonly unmarkedS: number[];
  readonly parked: boolean;
}

const CHECK_EVERY_STEPS = 30;
const FIRST_TURN_DEG = 80;

/**
 * 沿參考路線開一趟，鏡頭跟著走；每半秒檢查一次發光標記與指標。
 * @param trackFirstSeen 要不要記發光標記第一次進畫面的時間（打視線很花時間：不記的時候，有指標的時刻就不打了）
 */
function driveRoute(
  level: LevelDefinition,
  world: World,
  view: GameCameraView,
  aspect: number,
  trackFirstSeen: boolean,
): RouteLog {
  const route = routeForLevel(level.id);
  if (route === undefined) {
    throw new Error(`${level.id} 沒有參考路線`);
  }
  const { spot } = level.layout;
  const start = level.layout.startState;
  const game = cameraAtStart(view, level, world, aspect);
  let session = startSession(level.layout);
  let driver = INITIAL_DRIVER_STATE;
  let pointerShown = false;
  // 檔位照參考路線的油門：倒車的時候是 R 檔（指標收起、倒車輔助層接手看後面），那一段不要求有標記。
  let gear: Gear = 'forward';
  let firstTurnS: number | null = null;
  let firstSeenS: number | null = null;
  const unmarkedS: number[] = [];

  const check = (seconds: number): void => {
    const { vehicle } = session;
    const onTheSpot =
      Math.hypot(spot.x - vehicle.x, spot.z - vehicle.z) < TARGET_POINTER_RULES.minDistanceM;
    const needsMark = gear === 'forward' && !pointerShown && !onTheSpot;
    if (!needsMark && !(trackFirstSeen && firstSeenS === null)) {
      return;
    }
    const seen = glowSeen(game.camera, spot, world.glow, world.hardMeshes(view, game.camera, vehicle));
    if (seen && firstSeenS === null) {
      firstSeenS = seconds;
    }
    if (!seen && needsMark) {
      unmarkedS.push(seconds);
    }
  };

  pointerShown = targetPointerReadout(session, gear, targetView(game, spot), pointerShown) !== null;
  check(0);
  let steps = 0;
  while (session.status !== 'parked' && session.status !== 'failed') {
    const decision = autoDrive(route, driver, session.vehicle);
    driver = decision.state;
    session = stepSession(session, decision.input);
    const pose = session.vehicle;
    game.update(pose, pose.speedMps, FIXED_STEP_SECONDS);
    steps += 1;
    if (decision.input.throttle !== 0) {
      gear = decision.input.throttle < 0 ? 'reverse' : 'forward';
    }
    pointerShown =
      targetPointerReadout(session, gear, targetView(game, spot), pointerShown) !== null;
    const seconds = steps * FIXED_STEP_SECONDS;
    const turnedDeg = Math.abs(radToDeg(headingDelta(start.headingRad, pose.headingRad)));
    if (firstTurnS === null && turnedDeg >= FIRST_TURN_DEG) {
      firstTurnS = seconds;
    }
    if (steps % CHECK_EVERY_STEPS === 0 && session.status === 'driving') {
      check(seconds);
    }
  }
  return { firstTurnS, firstSeenS, parkedS: steps * FIXED_STEP_SECONDS, unmarkedS, parked: session.status === 'parked' };
}

/** 轉完第一個彎之後多久之內要看過發光標記（秒）。 */
const SEEN_WITHIN_S = 1;
/** 沒有 80° 以上的彎的關：開場之後多久之內要看過發光標記（秒）。w1_l05 的前面一開始有一台貨車擋著。 */
const NO_TURN: ReadonlyMap<string, number> = new Map([['w1_l05', 2]]);
/** 從外面開進房子裡才停的關（自己家的車庫、市區停車場）：從街上看不進去，進了門才看得到標記；離停妥至少還有這麼多秒。 */
const INDOOR_SPOTS = { ids: ['w1_l08', 'w3_l01'], seenBeforeParkedS: 3 };

/** 開場看得到車位，開出去的關看得到出口（檔頭的 1）。 */
export function targetAtStart(): void {
  describe.each(LEVELS.map((level) => [level.id, level] as const))('%s 開場', (_id, level) => {
    const world = worldOf(level);
    const { spot } = level.layout;

    describe.each(ASPECTS)('%s', (_label, aspect) => {
      test.each(GAME_CAMERA_VIEWS)('%s：看得到車位的發光標記，不然 HUD 有指標', (view) => {
        const game = cameraAtStart(view, level, world, aspect);
        const session = startSession(level.layout);
        const seen = glowSeen(game.camera, spot, world.glow, world.hardMeshes(view, game.camera, level.layout.startState));
        const pointer = targetPointerReadout(session, 'forward', targetView(game, spot), false) !== null;
        const hint = spotHintVisible(session, 'forward', false);
        expect(seen || pointer || hint).toBe(true);
      });
    });
  });

  // 開出去的關（第 4 世界）：出口常常在車的後方或側面，往前看的鏡頭照不到出口帶。
  // 所以每一關在起點附近的地上另外漆一個出口箭頭（markings 的 exit_arrow：EXIT 字＋指向出口的箭頭），
  // 預設鏡頭（遠距離跟車）與俯視開場就看得到它（或出口帶本身）；其餘鏡頭靠 HUD 的出口方向（上面那一組測試）。
  describe.each(
    worldLevels(4)
      .filter((level) => level.goal === 'exit')
      .map((level) => [level.id, level] as const),
  )('%s 開場（開出去的關）', (_id, level) => {
    const world = worldOf(level);
    const { spot } = level.layout;
    const arrows = level.markingsFt
      .filter((marking) => marking.type === 'exit_arrow')
      .map((marking) =>
        footprintPoints(
          { x: ftToM(marking.centerXFt), z: ftToM(marking.centerZFt) },
          (marking.headingDeg * Math.PI) / 180,
          ftToM(marking.widthFt),
          ftToM(marking.lengthFt),
        ),
      );
    const band = footprintPoints(spot, spot.headingRad, spot.widthM, spot.lengthM);

    test('地上的出口箭頭都指向出口帶（與開出去的方向差不到 90°，而且箭頭前方就是出口線那一側）', () => {
      for (const marking of level.markingsFt.filter((candidate) => candidate.type === 'exit_arrow')) {
        const headingRad = (marking.headingDeg * Math.PI) / 180;
        const ahead = forward(headingRad);
        const toBand = { x: spot.x - ftToM(marking.centerXFt), z: spot.z - ftToM(marking.centerZFt) };
        expect(ahead.x * toBand.x + ahead.z * toBand.z).toBeGreaterThan(0);
        expect(Math.abs(radToDeg(headingDelta(headingRad, spot.headingRad)))).toBeLessThanOrEqual(90);
      }
    });

    describe.each(ASPECTS)('%s', (_label, aspect) => {
      test.each(['chase_far', 'top'] as const)('%s：地上看得到出口帶或一個出口箭頭（一半以上在畫面裡、沒被擋住）', (view) => {
        const { camera } = cameraAtStart(view, level, world, aspect);
        camera.updateMatrixWorld(true);
        camera.updateProjectionMatrix();
        const meshes = world.hardMeshes(view, camera, level.layout.startState);
        const fractions = [band, ...arrows].map((points) => seenCount(camera, points, meshes) / points.length);
        expect(Math.max(...fractions)).toBeGreaterThanOrEqual(EXIT_ARROW_SEEN_FRACTION);
      });
    });
  });
}

/** 沿這幾關的參考路線開一趟（檔頭的 2、3）。 */
export function targetAlongRoute(levels: readonly LevelDefinition[]): void {
  describe.each(levels.map((level) => [level.id, level] as const))(
    '%s 沿參考路線',
    (id, level) => {
      const world = worldOf(level);

      describe.each(ASPECTS)('%s', (label, aspect) => {
        test.each(GAME_CAMERA_VIEWS)('%s：一路上看得到發光標記，不然有車位方向指標', (view) => {
          // 「第一個彎之後就看得到」只要求橫式畫面的行車鏡頭：俯視只看得到車四周 33 ft，直式畫面左右很窄，靠指標。
          const mustSeeEarly = label.startsWith('橫式') && view !== 'top';
          const log = driveRoute(level, world, view, aspect, mustSeeEarly);
          expect(log.parked).toBe(true);
          expect(log.unmarkedS).toEqual([]);
          // 第一個彎的定義沒有落空：只有這幾關沒有 80° 以上的彎。
          expect(log.firstTurnS === null).toBe(NO_TURN.has(id));
          if (mustSeeEarly) {
            const afterTurnS = log.firstTurnS === null ? (NO_TURN.get(id) ?? 0) : log.firstTurnS + SEEN_WITHIN_S;
            const deadlineS = INDOOR_SPOTS.ids.includes(id) ? log.parkedS - INDOOR_SPOTS.seenBeforeParkedS : afterTurnS;
            expect(log.firstSeenS ?? Infinity).toBeLessThanOrEqual(deadlineS);
          }
        });
      });
    },
  );
}
