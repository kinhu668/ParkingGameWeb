// 進入點：讀網址參數，決定畫質（?quality 或自動）與關卡（?level），
// 啟動標題畫面（沒有參數的首頁）／關卡選擇（?world）／一般遊戲（?level）／展示（?show）／固定鏡頭截圖（?cam）／
// 效能測試（?bench）其中一種。?cam、?bench 沒給 ?level 是原型關。
import type { PerspectiveCamera } from 'three';
import {
  DEFAULT_GAME_CAMERA_VIEW,
  isChaseView,
  nextGameCameraView,
  resolveInitialView,
  storeView,
  type GameCameraView,
} from './core/cameraView';
import { ambienceFor } from './audio/ambience';
import { browserAudioHost, createAudioEngine, type AudioSnapshot } from './audio/audioEngine';
import { MENU_TRACK, musicTrackFor } from './audio/music';
import {
  DIRECTOR_START,
  directSound,
  sensorSnapshot,
  type SensorSnapshot,
} from './audio/soundDirector';
import { loadBindings, saveBindings } from './core/controls';
import { loadCurrentLevel, storeCurrentLevel } from './core/currentLevel';
import { advanceFixedLoop } from './core/fixedLoop';
import { FIXED_STEP_SECONDS, PHYSICS_HZ } from './core/gameConfig';
import { detectLocale, getLocale, onLocaleChange, setLocale, t } from './core/i18n';
import { attachKeyboardInput } from './core/input';
import { mergePedalInputs } from './core/touchInput';
import { msToS } from './core/units';
import { resolveWeather } from './core/weather';
import {
  loadSave,
  savedAudio,
  updateSave,
  withAudio,
  withLocale,
  withQuality,
  withSwitch,
} from './core/save';
import {
  isTitleSearch,
  isTutorialSearch,
  navigationSearch,
  parseAssistOffParam,
  parseFxOffParam,
  parseIntroOffParam,
  parseLevelParam,
  parseShowAngles,
  parseTouchParam,
  parseUnlockAllParam,
  parseUrlMode,
  parseWorldParam,
  titleSearch,
  tutorialSearch,
  worldSearch,
  type CameraPreset,
} from './core/urlParams';
import {
  NO_ALARMS,
  alarmKinds,
  alarmSnapshots,
  lampMotionFor,
  lightbarSnapshots,
  silenceAlarms,
  stepAlarms,
  type AlarmSnapshot,
  type LightbarSnapshot,
} from './level/alarm';
import { challengeTimeS, sessionChallenges } from './level/challenges';
import { countedHits, softBump, type CountedHit, type SoftBump } from './level/hitEvents';
import { hitWarningLook, stepHitWarning, type HitWarning } from './level/hitWarning';
import {
  NO_SWAYS,
  stepSways,
  swayKick,
  swayScaleFor,
  swaySnapshots,
  swaysWhenHit,
  type SwayKick,
  type SwaySnapshot,
} from './level/hitSway';
import { DEMO_ROUTE_STEPS, demoVehicleAfterSteps } from './level/demoRoute';
import {
  LEVEL_IDS,
  entryWorld,
  levelById,
  resolveLevelRequest,
} from './level/levelCatalog';
import { vehicleOnRouteAt } from './level/levelRoutes';
import { PROTOTYPE_WORLD, type LevelDefinition } from './level/levelSchema';
import { angleErrorRad } from './level/parkingJudge';
import {
  bestChallenges,
  bestPoints,
  nextOpenLevelId,
  progressTotals,
  recordResult,
  titleLevelId,
} from './level/progress';
import { bakedSurfaces } from './materials/surfaceLibrary';
import { parMoves, sessionPoints, totalPoints } from './level/points';
import { PROTOTYPE_LEVEL } from './level/prototypeLayout';
import { rearClearanceFt } from './level/rearSensor';
import { SITE_BUILDING_IDS, loadSiteBuildings, type SiteBuildingId } from './props/siteBuildings';
import type { SpotGlowSnapshot } from './props/spotGlow';
import { stepsToSeconds } from './level/scoring';
import {
  restartSession,
  sessionSnapshot,
  startSession,
  stepSession,
  type SessionResult,
  type SessionSnapshot,
} from './level/session';
import {
  TUTORIAL_LEVEL_ID,
  TUTORIAL_START,
  stepTutorial,
  tutorialDrives,
  tutorialNext,
  tutorialRetry,
  tutorialShifts,
  tutorialStep,
  type TutorialState,
} from './level/tutorial';
import {
  createAdaptiveResolution,
  loadResolutionScale,
  storeResolutionScale,
} from './render/adaptiveResolution';
import { runBench } from './render/benchMode';
import { focusForGameView, focusForPreset } from './render/depthOfField';
import { createPresetCamera } from './render/followCamera';
import {
  cameraSnapshot,
  createGameCamera,
  targetView,
  type CameraSnapshot,
} from './render/gameCamera';
import { createIntroCamera, type IntroCamera, type IntroShot } from './render/introCamera';
import { chaseFarFor } from './render/siteCamera';
import { motionSubjectAt } from './render/motionBlur';
import { adaptsResolution, resolveQuality, savedQuality } from './render/quality';
import {
  createRenderContext,
  detectQualityHints,
  type RenderContext,
} from './render/renderContext';
import { createResultCamera } from './render/resultCamera';
import { createGameScene, type GameScene } from './render/scene';
import { runShowcase } from './render/showcase';
import { shearCamera } from './render/terrainView';
import { DEFAULT_TITLE_SHOT, createTitleCamera } from './render/titleCamera';
import { weatherPreset, weatherQuality } from './render/weatherPresets';
import { sitePlanOf } from './sites';
import { formatAngleDeg } from './ui/format';
import { createHud } from './ui/hud';
import { createIntroOverlay, type IntroOverlay } from './ui/introOverlay';
import { createLevelSelect, worldTabs } from './ui/levelSelect';
import { createUiBuilder } from './ui/dom';
import { showChoicesNotice } from './ui/notice';
import { createReverseAssist } from './ui/reverseAssist';
import type { ControlsAccess } from './ui/controlsPanel';
import './ui/style.css';
import { createTitleScreen, type TitleScreen } from './ui/titleScreen';
import { createTutorialOverlay, type TutorialOverlay } from './ui/tutorialOverlay';
import { createTouchControls, preventPageGestures } from './ui/touchControls';
import { interpolateVehiclePose, type VehiclePose } from './vehicle/bicycleModel';
import { carLightsFor } from './vehicle/carMesh';
import { PLAYER_CARS } from './vehicle/playerCars';
import {
  INITIAL_GEAR,
  NO_PEDAL_INPUT,
  driveInputForGear,
  gearForFrame,
  type Gear,
} from './vehicle/gearbox';

declare global {
  interface Window {
    /**
     * e2e 用的唯讀狀態，只在一般遊戲模式存在。只能讀、不能改遊戲；
     * 要操作車子一律送真實鍵盤事件。
     */
    __parkingGame?: {
      /** 這一局的關卡 id。 */
      readonly levelId: string;
      readonly snapshot: () => SessionSnapshot;
      /** 目標車位的發光標記：位置與大小（ft）、變綠了多少、不透明度、有沒有在畫。 */
      readonly spotGlow: () => SpotGlowSnapshot;
      /** 鏡頭目前的模式、位置、視角，以及車在畫面上的位置。 */
      readonly camera: () => CameraSnapshot;
      /** 音效：解鎖了沒、AudioContext 的狀態、音量、正在響的聲音、累計的嗶聲、悶響與雷聲、天氣的環境聲、背景音樂；倒車雷達量到的距離與節奏。 */
      readonly audio: () => AudioSnapshot & SensorSnapshot & { readonly lightningStrikes: number };
      /** 響著的車輛警報：障礙物索引、剩餘秒數、燈現在亮不亮。 */
      readonly alarms: () => AlarmSnapshot[];
      /** 每台救護車的燈條：障礙物索引、模式、三組燈現在亮不亮。 */
      readonly lightbars: () => LightbarSnapshot[];
      /** 被撞到、正在晃的車：障礙物索引與現在的幅度（1 = 滿格的一撞）。 */
      readonly sways: () => SwaySnapshot[];
      /** 那台車的模型現在比原位斜了幾度（讀的是畫出來的模型，不是晃動的狀態；在原位是 0）。 */
      readonly swayTiltDeg: (index: number) => number;
    };
  }
}

/** 沒有車在晃、這一幀也沒有車被撞（絕大多數的幀）：共用的空清單，不必每幀配置。 */
const NO_KICKS: readonly SwayKick[] = [];

/**
 * 記住鏡頭、存檔與按鍵綁定用的 localStorage；瀏覽器停用儲存時連讀 `window.localStorage` 都會丟例外，那就當作沒有。
 */
function browserStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

/** 記住「正在玩哪一關」用的 sessionStorage（這個分頁內有效）；停用儲存時當作沒有。 */
function browserSessionStorage(): Storage | undefined {
  try {
    return window.sessionStorage;
  } catch {
    return undefined;
  }
}

/** 換網址重新載入（場景還不能在頁內整個換掉）。 */
function openPage(search: string): void {
  window.location.assign(`${window.location.pathname}${search}`);
}

/** 進某一關要去的查詢字串：保留 `quality`、`lang`、`view` 等參數。 */
function levelSearch(levelId: string): string {
  return navigationSearch(window.location.search, levelId, getLocale(), levelById(levelId)?.world);
}

/** 換關。 */
function navigateToLevel(levelId: string): void {
  openPage(levelSearch(levelId));
}

/** 去關卡選擇，開在 world 的分頁（沒有這個世界就是第 1 世界）；網址本來就指定了世界的話，照網址的。 */
function navigateToSelect(world: number | undefined): void {
  const search = navigationSearch(window.location.search, undefined, getLocale());
  openPage(worldSearch(search, entryWorld(parseWorldParam(search), world)));
}

/**
 * 這一關的場景。天氣：`?weather=` 蓋過關卡 JSON 的 `weather`；`?fx=off` 不建立落葉、雨絲與閃電，也不做遮擋半透明。
 */
function createLevelScene(
  renderer: RenderContext['renderer'],
  quality: RenderContext['quality'],
  level: LevelDefinition,
): GameScene {
  const search = window.location.search;
  const gameScene = createGameScene(
    renderer,
    quality,
    level.layout.spot,
    level.layout.startState,
    level,
    resolveWeather(search, level),
    !parseFxOffParam(search),
    level.layout.terrain,
  );
  // 這一關烘了材質庫的哪些表面（只烘用到的）：寫在 <html data-surfaces>，方便除錯與 e2e 確認。
  document.documentElement.dataset.surfaces = bakedSurfaces(renderer).join(' ');
  // 濕地／積水的倒影怎麼做（none／sky／planar）：寫在 <html data-ground-mirror>，方便除錯與 e2e 確認。
  document.documentElement.dataset.groundMirror = gameScene.groundMirror;
  return gameScene;
}

/**
 * 一般遊戲：固定步長物理迴圈 + 算圖內插 + 鍵盤開車（按鍵可自訂）+ 碰撞／計時／停車判定 + 可切換的鏡頭 + HUD
 * + 標題畫面（有給 title 的話，按了開始才把車交給玩家）+ 暫停 + 過關寫存檔 + 倒車輔助層 + 檔位（一個鍵在 D↔R 之間切換，油門往目前檔位的方向推）+ 螢幕操作層（方向盤、踏板、切換檔位與鏡頭鍵；滑鼠或手指）。
 */
function runGame(
  { renderer, quality, pipeline, adaptive }: RenderContext,
  level: LevelDefinition,
  title?: TitleScreen,
  startsWithTutorial = false,
): void {
  const { layout } = level;
  const hudRoot = document.querySelector<HTMLElement>('#hud');
  if (hudRoot === null) {
    throw new Error('找不到 #hud');
  }

  const gameScene = createLevelScene(renderer, quality, level);
  // 按鍵綁定：讀存檔（壞檔會被丟掉並回到預設）；玩家在按鍵設定裡改了就立刻生效並存起來。
  const storage = browserStorage();
  /** 這一關「N 秒內」挑戰的 N（秒）。 */
  const levelChallengeTimeS = challengeTimeS(level.id);
  const levelParMoves = parMoves(level);
  let bindings = loadBindings(storage);
  const input = attachKeyboardInput(window, () => bindings);

  // 面板上的按鈕：重來留在這一頁（下一幀處理，與按重來鍵同一條路），其餘換網址。
  let restartRequested = false;
  let paused = false;
  // 按鍵綁定的存取：HUD（操作說明、按鍵設定面板）與螢幕操作層（鍵帽）用同一份。
  // 不論在哪裡改的鍵，套用後三個地方一起重畫。
  const controlsAccess: ControlsAccess = {
    current: () => bindings,
    apply: (next) => {
      bindings = next;
      saveBindings(storage, next);
      hud.refreshBindings();
      touch.refreshKeys();
    },
    captureNextKey: input.captureNextKey,
    // 從操作說明開啟按鍵設定：這一局還在進行就先暫停，改完鍵回到暫停面板。
    hold: () => {
      if (session.status === 'ready' || session.status === 'driving') {
        setPaused(true);
      }
    },
  };
  // 音效（純表現層，不影響判定）：第一個手勢才出聲；分頁切到背景就停住。
  // 音量與靜音：HUD 的靜音鈕或暫停面板改了就立刻套用並存起來。
  let audioSettings = savedAudio(loadSave(storage));
  /** 倒車輔助開著沒有（設定頁）；關掉立刻收起來。 */
  let assistOn = loadSave(storage).settings.assist !== false;
  // 天氣的環境聲（雨、雷雨、雨後的滴水）與背景音樂（白天的、夜晚的）跟著這一場實際用的天氣（`?weather=` 蓋過關卡的）。
  const weather = resolveWeather(window.location.search, level);
  const audio = createAudioEngine(
    browserAudioHost(window),
    audioSettings,
    ambienceFor(weather),
    musicTrackFor(weather),
  );
  document.addEventListener('visibilitychange', () => {
    audio.setHidden(document.hidden);
  });
  const site = sitePlanOf(level);
  const hud = createHud(
    hudRoot,
    {
      restart: () => {
        restartRequested = true;
      },
      levelSelect: () => {
        navigateToSelect(level.world);
      },
      nextLevel:
        level.world === PROTOTYPE_WORLD
          ? undefined
          : () => {
              // 按的時候才算：這一局的星數已經寫進存檔，可能正好打開下一個世界。
              const unlockAll = parseUnlockAllParam(window.location.search);
              const next = nextOpenLevelId(level.id, loadSave(storage), unlockAll);
              if (next === undefined) {
                navigateToSelect(level.world);
              } else {
                navigateToLevel(next);
              }
            },
    },
    () => {
      setPaused(false);
    },
    controlsAccess,
    {
      timeS: levelChallengeTimeS,
      // 原型關不存檔，只顯示這一局的打鉤。
      best: () =>
        level.world === PROTOTYPE_WORLD ? [] : bestChallenges(loadSave(storage), level.id),
      parMoves: levelParMoves,
      previousPoints: () => previousPoints,
    },
    {
      current: () => audioSettings,
      change: (next) => {
        audioSettings = next;
        audio.setAudio(next);
        updateSave(storage, (save) => withAudio(save, next));
      },
    },
    {
      quality: () => savedQuality(loadSave(storage).settings.quality),
      activeQuality: quality.level,
      setQuality: (level) => {
        updateSave(storage, (save) => withQuality(save, level));
      },
      onTitle: () => onTitle,
      view: () => (intro === undefined ? gameCamera.view() : startView),
      setView: changeCamera,
      intro: () => loadSave(storage).settings.intro !== false,
      setIntro: (on) => {
        updateSave(storage, (save) => withSwitch(save, 'intro', on));
      },
      assist: () => assistOn,
      setAssist: (on) => {
        assistOn = on;
        updateSave(storage, (save) => withSwitch(save, 'assist', on));
      },
    },
    level.layout,
    site?.towerSign,
  );
  function setPaused(next: boolean): void {
    paused = next;
    hud.setPaused(next);
  }

  // 進場的鏡頭：?view= > 上次存的 > 預設。
  // 鏡頭一建立就在起點、已經避開這一關的擋塊（樓、牆、停著的車…），第一幀就是對的位置。
  const gameCamera = createGameCamera(
    resolveInitialView(window.location.search, storage),
    layout.startState,
    gameScene.cameraBlockers,
    layout.terrain,
    chaseFarFor(level),
  );
  // 避讓的擺位看畫面的長寬比（直式的手機要離得更遠）：先把長寬比設好再就位，第一幀就是對的。
  pipeline.fit(gameCamera.camera);
  gameCamera.snapTo(layout.startState);

  /** 換鏡頭，HUD 顯示名稱。 */
  function showCamera(view: GameCameraView): void {
    if (intro !== undefined) {
      endIntro();
    }
    gameCamera.setView(view);
    hud.showCameraView(view);
  }

  /** 換鏡頭並記住選擇。 */
  function changeCamera(view: GameCameraView): void {
    showCamera(view);
    storeView(storage, view);
  }

  /** 換到循環順序的下一個鏡頭（切換鏡頭鍵與螢幕上的「鏡頭」鍵）；教學裡試按的不記。 */
  function cycleCamera(): void {
    if (intro !== undefined) {
      endIntro();
    }
    (tutorial === undefined ? changeCamera : showCamera)(nextGameCameraView(gameCamera.view()));
  }

  // 螢幕操作層（方向盤、剎車、油門、切換檔位、暫停、重來、鏡頭）：預設顯示，手機用手指、桌面用滑鼠；`?touch=off` 才隱藏。
  // 暫停、重來、切換鏡頭走與鍵盤、面板按鈕相同的路；暫停後用暫停面板上的按鈕繼續。
  const touch = createTouchControls(
    hudRoot,
    parseTouchParam(window.location.search),
    {
      pause: () => {
        if (session.status === 'ready' || session.status === 'driving') {
          setPaused(true);
        }
      },
      restart: () => {
        restartRequested = true;
      },
      camera: cycleCamera,
    },
    controlsAccess,
  );

  // 倒車輔助層（左右後視鏡、鳥瞰、倒後鏡頭）：預設開；`?assist=off`、`?fx=off` 不建立。
  // 四個小畫面用沒有遮擋淡出的場景畫（跟車鏡頭的主畫面才淡）。
  const reverseAssist = parseAssistOffParam(window.location.search)
    ? undefined
    : createReverseAssist(
        PLAYER_CARS[level.vehicle],
        renderer,
        quality,
        hudRoot,
        gameScene.drawAssistViews,
        // 夜晚、雷雨的小畫面把暗處抬亮（主畫面的曝光不變）。
        weatherPreset(resolveWeather(window.location.search, level)).assistView,
        layout.terrain,
      );

  // 內插需要相鄰兩步的車輛狀態：previousVehicle = 上一步、session.vehicle = 最新一步。
  let session = startSession(layout);
  /** 檔位：開局與重來都是 D，只有切換檔位（鍵盤或觸控層）會改它。 */
  let gear: Gear = INITIAL_GEAR;
  let previousVehicle = session.vehicle;
  let accumulatorSeconds = 0;
  /** 上一幀車的算圖姿態（還沒畫過就是起點）；鏡頭快照用。 */
  let shownPose: VehiclePose = layout.startState;
  let lastFrameMs: number | undefined;
  /** 自動調整解析度（手機與平板）；從上一關調到的倍率開始。 */
  let resolutionScale = adaptive ? loadResolutionScale(browserSessionStorage()) : 1;
  const resolution = adaptive ? createAdaptiveResolution(resolutionScale) : undefined;
  /** 已經寫進存檔的那一次成績；同一次停妥只寫一次，重來後再過關會是新的成績。 */
  let savedResult: SessionResult | null = null;
  /** 剛過關的這一局之前的最高分。 */
  let previousPoints: number | undefined;

  /** 每個障礙物被撞到的反應（與 `level.obstaclesFt` 同索引；基地的路緣、牌子不在裡面）。 */
  const reactions = alarmKinds(level.obstaclesFt);
  const fxOff = parseFxOffParam(window.location.search);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lampMotion = lampMotionFor(fxOff, reducedMotion);
  let alarms = NO_ALARMS;
  /** 被撞的車晃多大（純畫面）：`?fx=off` 不晃，減少動態效果時只輕輕一點。 */
  const swayScale = swayScaleFor(fxOff, reducedMotion);
  let sways = NO_SWAYS;
  /** 畫面中央的「撞到 +N」；減少動態效果時照樣顯示，只是不放大、不淡出。 */
  let hitWarning: HitWarning | null = null;
  let director = DIRECTOR_START;
  /** 過關後鏡頭移到車的斜前方，結算面板讓到旁邊（有基地資料的關）。 */
  const resultCamera = site === undefined ? undefined : createResultCamera(site.resultShot, level.layout.terrain, site.parkedLook);
  if (resultCamera !== undefined) {
    hudRoot.dataset.results = 'side';
  }

  // 開場的空拍鏡頭：先讓玩家看到要停在哪裡，再飛回車後面。車踩著剎車等第一個輸入、計時也還沒開始，
  // 所以只要換鏡頭。`?intro=off` 或設定頁關掉就不播；重來不再播。
  let startView = gameCamera.view();
  let intro: { readonly camera: IntroCamera; readonly overlay: IntroOverlay } | undefined;
  /** 把車交給玩家：網頁打開就呼叫，有標題畫面的話是按了開始的時候。 */
  const begin = (): void => {
    // 回關卡選擇時那張卡要標成「目前」（選卡、下一關、`?level=` 直接進來都算）；下次打開標題畫面從這一關繼續。
    storeCurrentLevel(browserSessionStorage(), level.id);
    storeCurrentLevel(storage, level.id);
    startView = gameCamera.view();
    if (parseIntroOffParam(window.location.search) || loadSave(storage).settings.intro === false) {
      hud.showCameraView(startView);
      return;
    }
    if (!isChaseView(startView)) {
      // 車內、引擎蓋與俯視不在車後面：先飛到遠的跟車鏡頭，再切過去。
      gameCamera.setView('chase_far');
    }
    intro = {
      camera: createIntroCamera(level, gameCamera.camera, gameScene.cameraBlockers, reducedMotion),
      overlay: createIntroOverlay(hudRoot, level, endIntro),
    };
  };

  /** 新手教學：做到哪一步、說明卡、這一步撞到過沒有。 */
  let tutorial: { state: TutorialState; readonly overlay: TutorialOverlay; bumped: boolean } | undefined;
  const beginTutorial = (): void => {
    session = startSession({ ...layout, practice: 'drive' });
    showCamera(DEFAULT_GAME_CAMERA_VIEW);
    tutorial = {
      state: TUTORIAL_START,
      bumped: false,
      overlay: createTutorialOverlay(hudRoot, () => bindings, () => assistOn && reverseAssist !== undefined, {
        next: () => {
          if (tutorial !== undefined) {
            tutorial.state = tutorialNext(tutorial.state);
          }
        },
        leave: () => {
          openPage(titleSearch(window.location.search, getLocale()));
        },
        startLevel: () => {
          if (qualityChanged()) {
            openPage(levelSearch(level.id));
            return;
          }
          tutorial?.overlay.remove();
          tutorial = undefined;
          session = startSession(layout);
          restartRequested = true;
          window.history.pushState(null, '', `${window.location.pathname}${levelSearch(level.id)}`);
          // 空拍要接上起點的鏡頭：先就位。
          gameCamera.setView(resolveInitialView(window.location.search, storage));
          gameCamera.snapTo(layout.startState);
          begin();
        },
      }),
    };
  };

  // 標題畫面：同一個場景、另一個鏡頭；車踩著剎車，HUD 藏著（style.css），按了開始才換成開場的空拍。
  let onTitle = title !== undefined;
  let startRequested: 'level' | 'tutorial' | undefined;
  const titleCamera = createTitleCamera(
    layout,
    site?.titleShot ?? DEFAULT_TITLE_SHOT,
    gameCamera.camera.near,
    gameCamera.camera.far,
    reducedMotion,
  );
  if (onTitle) {
    hudRoot.dataset.title = 'on';
  } else if (startsWithTutorial) {
    beginTutorial();
  } else {
    begin();
  }

  /** 在標題畫面改了畫質：設定頁關掉就重新打開這一頁，才用得到新的級別（網址指定畫質的話不會變）。 */
  function qualityChanged(): boolean {
    const { settings } = resolveQuality(
      window.location.search,
      qualityHints,
      savedQuality(loadSave(storage).settings.quality),
    );
    return settings.level !== resolvedQuality.settings.level;
  }

  /** 標題的這一幀畫好之後。 */
  const afterTitleFrame = (screen: TitleScreen, firstFrame: boolean): void => {
    if (firstFrame) {
      screen.ready({
        start: () => {
          startRequested = 'level';
        },
        tutorial: () => {
          startRequested = 'tutorial';
        },
        openSettings: hud.openSettings,
        toggleMute: hud.toggleMute,
      });
    }
    const menuOpen = hud.menuOpen();
    screen.update(menuOpen, audioSettings.muted);
    if (!menuOpen && qualityChanged()) {
      window.location.reload();
    }
    if (startRequested !== undefined) {
      const taught = startRequested === 'tutorial';
      onTitle = false;
      delete hudRoot.dataset.title;
      // 網址跟著換成這一關（不重新載入）：重新整理留在這一關，上一頁回到標題。
      const search = taught ? tutorialSearch(window.location.search, getLocale()) : levelSearch(level.id);
      window.history.pushState(null, '', `${window.location.pathname}${search}`);
      screen.leave(renderer.domElement);
      if (taught) {
        beginTutorial();
      } else {
        begin();
      }
    }
  };

  /** 開場播完或玩家跳過：回到玩家的鏡頭，HUD 出現。 */
  function endIntro(): void {
    intro?.overlay.remove();
    intro = undefined;
    // 拿來跳過的那個鍵不算操作：按空白鍵跳過不會順便換到倒車檔。
    input.consumeRestart();
    input.consumePause();
    input.consumeToggleCamera();
    input.consumeGearToggles();
    gameCamera.setView(startView);
    hud.showCameraView(startView);
  }

  window.__parkingGame = Object.freeze({
    levelId: level.id,
    snapshot: () => sessionSnapshot(session),
    spotGlow: () => gameScene.spotGlow(),
    camera: () => cameraSnapshot(gameCamera, shownPose),
    audio: () => ({
      ...audio.snapshot(),
      ...sensorSnapshot(director),
      // 場景到上一幀為止打過幾道閃電（雷聲跟著它排；`thunders` 只算解鎖之後的）。
      lightningStrikes: director.lightningStrikes,
    }),
    alarms: () => alarmSnapshots(alarms, lampMotion),
    lightbars: () => lightbarSnapshots(alarms, reactions, lampMotion),
    sways: () => swaySnapshots(sways),
    swayTiltDeg: (index: number) => gameScene.swayTiltDeg(index),
  });

  function frame(nowMs: number): void {
    // 第一幀沒有「上一幀」，經過時間算 0。
    const firstFrame = lastFrameMs === undefined;
    const frameSeconds = lastFrameMs === undefined ? 0 : Math.max(msToS(nowMs - lastFrameMs), 0);
    lastFrameMs = nowMs;

    // 設定頁或按鍵設定開著、或還在標題畫面：遊戲鍵都不作用（免得試鍵時把這一局重來或換了檔），只有暫停鍵會收起最上面那一層。
    if (onTitle || hud.menuOpen()) {
      input.consumeRestart();
      input.consumeToggleCamera();
      input.consumeGearToggles();
      touch.consumeGearToggles();
      if (input.consumePause()) {
        hud.closeMenu();
      }
    }

    // 重來：車回起點、判定／計時／碰撞歸零、檔位回到 D 檔，成功或失敗的面板消失（hud.update 會看到新的一局）。
    // 按鍵與面板上的「重來」按鈕走同一條路；暫停中重來會順便解除暫停。
    // 重來之前按的切換檔位不帶進新的一局：鍵盤重來由 input 依按鍵先後丟掉；面板與觸控層的按鈕不知道先後，這裡一律丟掉。
    const restarted = input.consumeRestart() || restartRequested;
    if (restarted) {
      if (restartRequested) {
        input.consumeGearToggles();
      }
      touch.consumeGearToggles();
      restartRequested = false;
      session = restartSession(session);
      if (tutorial !== undefined) {
        tutorial.state = tutorialRetry(tutorial.state);
        tutorial.bumped = false;
      }
      previousVehicle = session.vehicle;
      accumulatorSeconds = 0;
      gameCamera.snapTo(session.vehicle);
      setPaused(false);
      reverseAssist?.reset();
    }

    // 暫停／繼續。已經停妥或失敗就沒有東西可以暫停（結算面板上已經有同樣的按鈕）。
    const running = session.status === 'ready' || session.status === 'driving';
    if (input.consumePause() && running) {
      setPaused(!paused);
    }

    // 檔位：重來先回到 D 檔；切換檔位（鍵盤或觸控層）按一下就在 D↔R 之間換，不必先停車。暫停中或這一局已經結束時不換檔。
    gear = gearForFrame(gear, {
      restarted,
      toggles: input.consumeGearToggles() + touch.consumeGearToggles(),
      canShift: running && !paused && (tutorial === undefined || tutorialShifts(tutorial.state)),
    });

    // 切換鏡頭（鍵盤；螢幕上的「鏡頭」鍵在按下去的當下就切了）。過關鏡頭時不切：看不到換成哪一個。
    if (input.consumeToggleCamera() && (resultCamera === undefined || session.status !== 'parked')) {
      cycleCamera();
    }

    // 暫停時時間不前進：不跑物理（計時也跟著停）、特效不動；畫面照畫，鏡頭仍可切換。
    // 點了螢幕上的鍵帽、正在等玩家按新的鍵時也一樣先停住，免得車自己滑走、計時白白流掉。
    const held = paused || touch.listening();
    const simSeconds = held ? 0 : frameSeconds;
    const loop = advanceFixedLoop(accumulatorSeconds, simSeconds);
    accumulatorSeconds = loop.accumulatorSeconds;
    // 鍵盤與觸控層的踏板合在一起，再套上檔位：油門往目前檔位的方向推（D 向前、R 向後），剎車只剎車。
    // 教學還在認識畫面的時候，車不能開。
    const looking = tutorial !== undefined && !tutorialDrives(tutorial.state);
    const pedals = held || onTitle || looking ? NO_PEDAL_INPUT : mergePedalInputs(input.pedalInput(), touch.pedalInput());
    const driveInput = driveInputForGear(pedals, gear);
    /** 這一幀計入的碰撞（警報與悶響用）。 */
    const hits: CountedHit[] = [];
    /** 這一幀頂到車輪擋或雪堤的那一下。 */
    let bump: SoftBump | null = null;
    const frameStart = session.vehicle;
    /** 這一幀被撞到的車各自挨的那一推（撞到牆、錐這些不會晃的就沒有）。 */
    let kicks: SwayKick[] | undefined;
    for (let step = 0; step < loop.steps; step += 1) {
      previousVehicle = session.vehicle;
      const before = session;
      session = stepSession(session, driveInput);
      bump = softBump(before, session) ?? bump;
      for (const hit of countedHits(before, session)) {
        hits.push(hit);
        const struck = level.obstaclesFt[hit.index];
        const box = layout.obstacles?.[hit.index];
        if (swayScale > 0 && struck !== undefined && box !== undefined && swaysWhenHit(struck.type)) {
          (kicks ??= []).push(swayKick(hit.index, before.vehicle, box, swayScale));
        }
      }
    }
    if (tutorial !== undefined) {
      const { step } = tutorial.state;
      tutorial.state = stepTutorial(tutorial.state, {
        dtS: loop.steps * FIXED_STEP_SECONDS,
        before: frameStart,
        vehicle: session.vehicle,
        braking: pedals.brake,
        gear,
        view: gameCamera.view(),
        spotM: Math.hypot(session.vehicle.x - layout.spot.x, session.vehicle.z - layout.spot.z),
        holding: session.heldSteps > 0,
        parked: session.parked,
      });
      if (tutorial.state.step !== step) {
        tutorial.bumped = false;
      }
      tutorial.bumped ||= hits.length > 0;
      if (tutorialStep(tutorial.state) === 'park' && session.layout.practice === 'drive') {
        session = { ...session, layout: { ...session.layout, practice: 'park' } };
        // 試過別的鏡頭之後回到預設的，新手才看得到車和車位。
        showCamera(DEFAULT_GAME_CAMERA_VIEW);
      }
    }
    // 警報、聲音與被撞的車的晃動吃的是模擬時間（跑了幾步），所以暫停時停在當下，分頁切回來也不會一次跳很多。
    const steppedSeconds = loop.steps * FIXED_STEP_SECONDS;
    // 晃動與車走同一個時鐘：撞到的那一幀之後畫面卡一下（第一次撞要編譯警報燈的著色器），晃動也不會被跳過。
    // 重來就全部回到原位。
    sways = stepSways(restarted ? NO_SWAYS : sways, steppedSeconds, kicks ?? NO_KICKS);
    hitWarning = stepHitWarning(restarted ? null : hitWarning, steppedSeconds, hits.length);
    hud.showHitWarning(
      hitWarning,
      hitWarning === null ? null : hitWarningLook(hitWarning, !reducedMotion),
    );
    const stillRunning = session.status === 'ready' || session.status === 'driving';
    alarms = stepAlarms(
      restarted ? NO_ALARMS : alarms,
      steppedSeconds,
      hits.map((hit) => hit.index),
      reactions,
    );
    if (!stillRunning) {
      // 停妥或失敗：警報全停（聲音 0.8 秒淡出）、燈熄。
      alarms = silenceAlarms(alarms);
    }
    const sound = directSound(director, {
      dtS: steppedSeconds,
      restarted,
      running: stillRunning,
      gear,
      // 倒車雷達：只有 R 檔才量車尾後面的距離。
      rearDistanceFt:
        stillRunning && gear === 'reverse'
          ? rearClearanceFt(session.vehicle, layout.obstacles ?? [])
          : Number.POSITIVE_INFINITY,
      hits,
      bump,
      alarms,
      inTower: site?.towerSign === true && session.parked,
      lightningStrikes: gameScene.lightningStrikes(),
    });
    director = sound.state;
    audio.setHeld(held);
    audio.run(sound.commands);

    // 剛停妥：把成績併進存檔（星數取大、時間取小、分數取大、挑戰取聯集）。原型關不存。
    // 之前的最高分先記下來：結算畫面（下面的 hud.update）要說這一局比它多幾分。
    const { result } = session;
    if (result !== null && result !== savedResult && tutorial === undefined) {
      savedResult = result;
      if (level.world !== PROTOTYPE_WORLD) {
        const challenges = sessionChallenges(session, levelChallengeTimeS);
        previousPoints = bestPoints(loadSave(storage), level.id);
        updateSave(storage, (save) =>
          recordResult(save, level.id, {
            stars: result.stars,
            timeS: stepsToSeconds(result.timeSteps),
            points: totalPoints(sessionPoints(session, levelChallengeTimeS, levelParMoves)),
            challenges,
          }),
        );
      }
    }

    const pose = interpolateVehiclePose(previousVehicle, session.vehicle, loop.alpha);
    shownPose = pose;
    gameScene.update(pose, simSeconds);
    gameCamera.update(pose, session.vehicle.speedMps, frameSeconds);
    let introShot: IntroShot | null = null;
    if (intro !== undefined) {
      // 這時候不是用遊戲鏡頭畫：手機轉了方向，它的長寬比也要跟著變，飛到的時候才接得上。
      pipeline.fit(gameCamera.camera);
      introShot = intro.camera.advance(frameSeconds);
      if (introShot === null) {
        endIntro();
      } else {
        intro.overlay.update(introShot);
        gameScene.centerRainOn(introShot.camera.position.x, introShot.camera.position.z);
      }
    }
    let titleShot: PerspectiveCamera | undefined;
    if (onTitle) {
      pipeline.fit(gameCamera.camera);
      titleShot = titleCamera.advance(frameSeconds, gameCamera.camera.aspect);
      gameScene.centerRainOn(titleShot.position.x, titleShot.position.z);
    }
    /** 鏡頭看著的東西：玩家的車，開場時是空拍鏡頭對著的地方。 */
    const subject: VehiclePose = introShot === null ? pose : { ...pose, ...introShot.focus };
    const view = gameCamera.view();
    const camera =
      titleShot ??
      introShot?.camera ??
      resultCamera?.update(
        gameCamera.camera,
        session.status === 'parked',
        pose,
        frameSeconds,
        reducedMotion || !isChaseView(view),
      ) ??
      gameCamera.camera;
    const fromOutside = camera !== gameCamera.camera || isChaseView(view);
    // 駕駛座視角要藏起玻璃，其他模式恢復。
    gameScene.setInteriorView(!fromOutside && view === 'cockpit');
    // 引擎蓋視角收斂烤漆的掠射反光，其他模式恢復。
    gameScene.setHoodView(!fromOutside && view === 'hood');
    gameScene.setLights(carLightsFor(driveInput, session.vehicle.speedMps, gear));
    // 跟車與過關鏡頭：擋在鏡頭與車之間的擺設淡成半透明（暫停時也照真實時間淡，鏡頭仍可切換）。
    // 第一幀就淡完，才不會先看到屋頂、再看它消失。開場的空拍要看清楚車位旁邊停著什麼車，車不淡。
    gameScene.fadeOccluders(
      camera.position,
      // 停車塔的車位在屋裡，開場看穿路邊的東西也看不到它：只看有沒有擋住車，鳥居才不會閃一下。
      site?.lowView === undefined ? subject : pose,
      // 標題的角度都挑過，沒有東西擋著車。
      fromOutside && !onTitle && (introShot === null || 'passable'),
      firstFrame ? Infinity : frameSeconds,
      !fromOutside && view === 'top',
    );
    // 目標車位的發光標記：停妥後變綠再淡出，重來後回來（暫停時也照真實時間走）。
    gameScene.updateSpotGlow(session.parked, frameSeconds);
    // 被撞的車晃動；它亮著的警報燈跟著車身走，所以排在燈之前。
    gameScene.updateSways(sways);
    // 警報燈與救護車的燈條：與聲音讀同一份狀態，所以聲光同相、暫停時一起停。
    gameScene.updateBeacons(alarms, lampMotion);
    // 景深對焦在玩家車上（俯視不做），鏡頭移動時有很輕的動態模糊；沒開這兩項的畫質級別不算這些。
    const eye = camera.position;
    const groundYM = gameCamera.groundYM(subject.x, subject.z);
    if (resolution !== undefined) {
      // 標題與空拍鏡頭看到的東西跟開車時不一樣多，不拿它們來量。
      const scale = introShot === null && !onTitle ? resolution.frame(frameSeconds) : resolutionScale;
      pipeline.setResolutionScale(scale);
      if (scale !== resolutionScale) {
        resolutionScale = scale;
        storeResolutionScale(browserSessionStorage(), scale);
      }
    }
    pipeline.render(
      gameScene.scene,
      camera,
      quality.depthOfField === null && quality.motionBlur === null
        ? undefined
        : {
            focus: focusForGameView(
              view,
              Math.hypot(eye.x - subject.x, eye.y - groundYM, eye.z - subject.z),
            ),
            motion: motionSubjectAt(subject.x, subject.z, groundYM),
          },
    );
    if (onTitle && title !== undefined) {
      afterTitleFrame(title, firstFrame);
    }
    hud.update(session, gear, targetView(gameCamera, session.layout.spot));
    if (tutorial !== undefined) {
      tutorial.overlay.update(
        tutorial.state,
        tutorial.bumped,
        formatAngleDeg(angleErrorRad(session.vehicle, layout.spot)),
        paused || hud.menuOpen(),
      );
    }
    // 觸控層只在能開車的時候顯示：暫停、結算、按鍵設定開著時收起來，不擋面板上的按鈕。
    touch.update(
      {
        driving:
          (session.status === 'ready' || session.status === 'driving') &&
          !paused &&
          !onTitle &&
          !hud.menuOpen(),
        gear,
      },
      frameSeconds,
    );
    // 倒車輔助層疊在剛畫好的主畫面上；看的是 HUD 顯示的同一個檔位。
    reverseAssist?.frame(
      gameScene.scene,
      pose,
      {
        reverseGear: gear === 'reverse',
        speedMps: session.vehicle.speedMps,
        running: assistOn && (session.status === 'ready' || session.status === 'driving'),
      },
      frameSeconds,
    );

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

/**
 * 固定鏡頭截圖：同步跑 round(t × 60) 步物理（不等真實時間），
 * 用指定鏡頭畫一幀後定格，並在 `<body>` 設 `data-shot-ready="true"`。沒有 HUD、不接鍵盤。
 * 有參考路線的關卡（第 1 世界）沿參考路線跑，很大的 t = 停在車位裡；原型關沿示範路線跑；
 * 兩者都沒有的關卡不論 t 是多少都定格在起點。
 */
function runCameraShot(
  { renderer, quality, pipeline }: RenderContext,
  level: LevelDefinition,
  preset: CameraPreset,
  timeSeconds: number,
): void {
  const { spot, startState, terrain } = level.layout;
  // 示範路線結束後車已停住，再跑也不會變；超過的時間夾在路線長度，免得很大的 t 把分頁卡死。
  const demoSteps =
    level.id === PROTOTYPE_LEVEL.id
      ? Math.min(Math.round(timeSeconds * PHYSICS_HZ), DEMO_ROUTE_STEPS)
      : 0;
  const vehicle =
    vehicleOnRouteAt(level, timeSeconds) ?? demoVehicleAfterSteps(startState, demoSteps);

  const gameScene = createLevelScene(renderer, quality, level);
  gameScene.update(vehicle);
  // 閃電照同一個 t 走：雷雨的 `t=2` 正好是第一道（閃光＋電弧）；其他特效仍停在時間 0。
  gameScene.showWeatherAt(timeSeconds);
  // 這一張定格裡畫的是第幾道閃電的電弧（沒有在閃是 none）：寫在 <html data-lightning>，方便除錯與 e2e 確認。
  document.documentElement.dataset.lightning = String(gameScene.lightningStrike() ?? 'none');
  const camera = createPresetCamera(preset, vehicle.x, vehicle.z, spot);
  if (terrain !== undefined) {
    const { x, z } = camera.position;
    shearCamera(camera, terrain, Math.max(Math.hypot(vehicle.x - x, vehicle.z - z), 1));
  }
  if (preset !== 'spot_low') {
    // 從上面看的兩個鏡頭：屋頂立刻拿掉（時間給無限長，一次淡完）。
    gameScene.fadeOccluders(camera.position, vehicle, false, Infinity, true);
  }
  // 雨絲平常跟著車；定格的鏡頭可能離車很遠（車位旁、車位正上方），改成以鏡頭為中心才看得到雨。
  gameScene.centerRainOn(camera.position.x, camera.position.z);

  const lens = {
    focus: focusForPreset(
      preset,
      Math.hypot(
        camera.position.x - vehicle.x,
        camera.position.y - (terrain?.heightAt(vehicle.x, vehicle.z) ?? 0),
        camera.position.z - vehicle.z,
      ),
    ),
  };
  const draw = (): void => {
    pipeline.render(gameScene.scene, camera, lens);
  };
  // 第一次畫：著色器在這裡同步編譯完，畫布上已經是經過整條後製鏈的一幀。
  draw();
  // 畫面是定格的，但視窗大小變了要用同一個狀態重畫，否則舊的一幀會被拉伸。
  window.addEventListener('resize', draw);
  // 後製鏈若有非同步載入的資源（SMAA 的查表貼圖），第一幀還沒有它的效果；
  // 等它載入後重畫一次再標記定格完成，截圖才是完整的後製結果、也才能重現。
  void pipeline.ready.then(() => {
    draw();
    document.body.dataset.shotReady = 'true';
  });
}

/**
 * 標題畫面（首頁）：背景就是按「開始」要進的那一關，所以按了不必換頁。名字和按鈕先畫出來，再開始蓋場景。
 */
function runTitle(target: HTMLCanvasElement): void {
  const storage = browserStorage();
  const save = loadSave(storage);
  const level = levelById(titleLevelId(save, loadCurrentLevel(storage)));
  if (level === undefined) {
    throw new Error('找不到標題畫面的關卡');
  }
  document.documentElement.dataset.level = level.id;
  const title = createTitleScreen(
    level,
    progressTotals(save),
    savedAudio(save).muted,
    level.id === TUTORIAL_LEVEL_ID
      ? undefined
      : () => {
          openPage(tutorialSearch(window.location.search, getLocale()));
        },
    () => {
      navigateToSelect(level.world);
    },
  );
  dropLoadingText();
  // 蓋場景會占住整個分頁：等標題真的畫上螢幕了才開始。
  requestAnimationFrame(() => {
    setTimeout(() => {
      startWithBuildings(buildingsOf(level), () => {
        runGame(pageRenderContext(target, level), level, title);
      });
    });
  });
}

/**
 * 關卡選擇：世界分頁與選到的那個世界的關卡卡片。背景是一張先算好的圖（ui/home.jpg），不建場景，打開就有。
 * 點已解鎖的卡就換網址進關。`?unlock=all` 讓每個世界、每一關都可以點，但不寫入存檔；`?world=N` 開在第 N 個世界。
 */
function runLevelSelect(): void {
  // 這個畫面只有背景音樂（沒有音效、沒有環境聲）：一樣第一個手勢才建立、才開始下載；分頁切到背景就停住。
  // 進關是換頁，音樂在那一頁的第一個手勢之後重新開始。
  const audio = createAudioEngine(
    browserAudioHost(window),
    savedAudio(loadSave(browserStorage())),
    null,
    MENU_TRACK,
  );
  document.addEventListener('visibilitychange', () => {
    audio.setHidden(document.hidden);
  });

  // 一進來顯示哪個世界：有效的 ?world= ＞ 剛離開的那一關所在的世界 ＞ 第 1 世界。
  const currentLevelId = loadCurrentLevel(browserSessionStorage());
  const currentWorld = currentLevelId === undefined ? undefined : levelById(currentLevelId)?.world;
  createLevelSelect(
    document.body,
    worldTabs(loadSave(browserStorage()), parseUnlockAllParam(window.location.search), currentLevelId),
    entryWorld(parseWorldParam(window.location.search), currentWorld),
    () => {
      openPage(titleSearch(window.location.search, getLocale()));
    },
    navigateToLevel,
    (world) => {
      // 網址跟著分頁走（不重新載入）：重新整理會留在這一頁，進關再回來也還是這個世界。
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${worldSearch(window.location.search, world)}`,
      );
    },
  );
}

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas');
if (canvas === null) {
  throw new Error('找不到 #game-canvas');
}
// 手機上不讓整頁被拖著捲動或雙指縮放（每種模式都適用；可以捲動的面板照常捲）。
preventPageGestures(document);

// 語言：?lang= 優先，其次是存檔裡上次用語言按鈕選的，否則跟隨瀏覽器；<html lang> 隨語言切換同步。
// 每種模式都適用。之後每次切換（只有按語言按鈕會切換）都寫進存檔；?lang= 本身不寫。
function syncDocumentLanguage(): void {
  document.documentElement.lang = getLocale();
  document.title = t('app.name');
}
setLocale(
  detectLocale(
    window.location.search,
    navigator.language,
    loadSave(browserStorage()).settings.locale,
  ),
);
syncDocumentLanguage();
onLocaleChange(() => {
  syncDocumentLanguage();
  updateSave(browserStorage(), (save) => withLocale(save, getLocale()));
});

// 畫質：有效的 ?quality= 優先，其次是設定頁選的，否則依裝置自動選。只在這裡讀一次網址；每種模式都用同一份設定。
// 決議結果寫在 <html data-quality>，方便除錯與 e2e 確認。
const qualityHints = detectQualityHints();
const resolvedQuality = resolveQuality(
  window.location.search,
  qualityHints,
  savedQuality(loadSave(browserStorage()).settings.quality),
);
document.documentElement.dataset.quality = resolvedQuality.settings.level;
document.documentElement.dataset.qualitySource = resolvedQuality.source;
const mode = parseUrlMode(window.location.search);

/** 算圖環境：要畫場景的模式才建立。換關是換頁，所以整頁只會畫一關；展示台不給關卡。 */
function pageRenderContext(target: HTMLCanvasElement, level?: LevelDefinition): RenderContext {
  const { search } = window.location;
  const { settings } = resolvedQuality;
  return createRenderContext(
    target,
    level === undefined ? settings : weatherQuality(settings, resolveWeather(search, level)),
    adaptsResolution(search, qualityHints),
  );
}

/** 畫面準備好了，下一幀就畫：拿掉 index.html 的「載入中」。 */
function dropLoadingText(): void {
  document.querySelector('#loading')?.remove();
}

/** 這一關要下載哪些房子。 */
function buildingsOf(level: LevelDefinition): readonly SiteBuildingId[] {
  return sitePlanOf(level)?.buildings.map(({ id }) => id) ?? [];
}

/** 房子下載了這麼久還沒到，就先說一聲。 */
const DOWNLOAD_PATIENCE_MS = 20_000;

/**
 * 要用的房子下載好了才開始。沒下載到（斷線、剛好換了新版）或等太久，就說一聲，給一顆重新整理的按鈕；
 * 只是慢的話照樣等，到了就開始。
 */
function startWithBuildings(ids: readonly SiteBuildingId[], start: () => void): void {
  let notice: HTMLElement | undefined;
  const say = (): void => {
    if (notice !== undefined) {
      return;
    }
    notice = showChoicesNotice('download-notice', t('download.unfinished'), []);
    const ui = createUiBuilder();
    ui.button('notice-reload', 'hud-panel hud-button', notice, 'download.reload', () => {
      window.location.reload();
    });
    ui.refreshTexts();
    dropLoadingText();
  };
  const patience = window.setTimeout(say, DOWNLOAD_PATIENCE_MS);
  loadSiteBuildings(ids).then(() => {
    window.clearTimeout(patience);
    notice?.remove();
    start();
    dropLoadingText();
  }, say);
}

/**
 * 需要關卡的模式（一般遊戲、?cam、?bench）共用：`?level=<id>` 指定關卡，沒給就進原型關
 * （一般遊戲沒給 `?level=` 不會走到這裡，那是標題畫面或關卡選擇）。
 * `?level=` 直接進關，不檢查有沒有解鎖（e2e、截圖、人類驗收用）。
 * 目錄裡沒有的 id 不悄悄換成別關：不啟動，在畫面上列出可用的 id。
 * 決議結果寫在 <html data-level>，方便除錯與 e2e 確認。
 */
function startWithLevel(
  run: (level: LevelDefinition) => void,
  levelId: string | undefined = parseLevelParam(window.location.search),
): void {
  const request = resolveLevelRequest(levelId);
  if (request.kind === 'unknown') {
    // 舊書籤可能指著已經拿掉的關卡：給一顆回關卡選擇的按鈕。
    const notice = showChoicesNotice('level-notice', t('level.unknown'), LEVEL_IDS);
    const ui = createUiBuilder();
    ui.button('notice-levels', 'hud-panel hud-button', notice, 'result.levelSelect', () => {
      navigateToSelect(undefined);
    });
    ui.refreshTexts();
    dropLoadingText();
    return;
  }
  const { level } = request;
  document.documentElement.dataset.level = level.id;
  startWithBuildings(buildingsOf(level), () => {
    run(level);
  });
}

switch (mode.kind) {
  case 'show':
    startWithBuildings(SITE_BUILDING_IDS, () => {
      runShowcase(pageRenderContext(canvas), mode.id, parseShowAngles(window.location.search));
    });
    break;
  case 'cam':
    startWithLevel((level) => {
      runCameraShot(pageRenderContext(canvas, level), level, mode.preset, mode.timeSeconds);
    });
    break;
  case 'bench':
    startWithLevel((level) => {
      runBench(pageRenderContext(canvas, level), level);
    });
    break;
  case 'game':
    // 從標題或教學開始一關時只換網址、不換頁：上一頁、下一頁都要重新打開那個網址的畫面。
    window.addEventListener('popstate', () => {
      window.location.reload();
    });
    if (isTutorialSearch(window.location.search)) {
      startWithLevel((level) => {
        runGame(pageRenderContext(canvas, level), level, undefined, true);
      }, TUTORIAL_LEVEL_ID);
    } else if (isTitleSearch(window.location.search)) {
      runTitle(canvas);
    } else if (parseLevelParam(window.location.search) === undefined) {
      runLevelSelect();
      dropLoadingText();
    } else {
      startWithLevel((level) => {
        runGame(pageRenderContext(canvas, level), level);
      });
    }
    break;
}
