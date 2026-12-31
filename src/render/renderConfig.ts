// 畫面的可調數值：畫質級別、鏡頭、天空、燈光、陰影、霧、後製、地面、車位標線、路緣石與車擋、車輛外觀。
// 長度一律以英尺填寫，經 units.ts 換成公尺；顏色是 sRGB 十六進位。
import { degToRad, ftToM, mphToMps } from '../core/units';
import type { CarModelId } from '../vehicle/carModels';
import type { QualityLevel, QualitySettings } from './quality';

/** 算圖器。像素比上限與色調映射曲線跟著畫質級別走（QUALITY_PRESETS）。 */
export const RENDERER_CONFIG = {
  /** 曝光倍率。天空、太陽、補光的強度都是以 1 為準調的。 */
  toneMappingExposure: 1.0,
} as const;

/**
 * 各畫質級別的開關與數值（解析與自動選擇見 quality.ts）。
 * - low：直接畫到畫面上，沒有任何全螢幕濾鏡；天空貼圖烘得小、陰影貼圖小、像素比上限 1。
 * - medium：low 加上暈影，天空與陰影較細；仍然直接畫到畫面上，CPU 軟體算圖也跑得動。
 * - high：走高動態範圍的後製鏈：環境光遮蔽、泛光、色差、暈影、抖色，加上很輕的景深、動態模糊、鏡頭光暈。
 * - ultra：high 的全部再加強，另加 SMAA。對準高階顯示卡，只能由 `?quality=ultra` 開啟。
 * 景深、動態模糊、鏡頭光暈在手機、平板與 CPU 軟體算圖上一律關掉（quality.ts 的 resolveQuality；`?fx=on` 強制開、`?fx=off` 強制關）；
 * 晴、黃昏、雨後不管哪個級別都沒有景深與光暈（weatherPresets.ts 的 weatherQuality）。
 * 黃昏的色調分級併在色調映射裡，四個級別都有。
 * 車模（vehicleDetail）：low、medium 用較少的細分，high、ultra 用較多。
 * 材質庫（materials）：low 貼圖 128、沒有法線、只取樣最正對的一面；medium 256＋法線；high 512＋三面混合；ultra 1024。
 * 地面（ground）：low 的噪聲貼圖小、沒有潮濕反光；medium 加上潮濕反光；high、ultra 再加上法線（裂縫與顆粒的立體感）。
 * 倒影（ground.reflection）：有積水的天氣（雨、雷雨、雨後）把場景對地面鏡像、多畫一遍縮小的，濕地與積水映出車、燈與建築。
 * low 不畫（沒有潮濕著色器）；medium 畫得小、隔幀重畫、不拉長；high 半解析度、每幀；ultra 更大、取樣更多。
 * 手機、平板與 CPU 軟體算圖自動選到的級別不畫這一遍（quality.ts 的 resolveQuality），積水只映出天空。
 * 頭燈（headlights）：low 只有發光的燈殼；medium 在車頭前方的地上加一片光斑；high、ultra 再加不投影的真光源。
 * 輪胎痕（tireMarks）與粒子（particles）：low 只有少量輪胎痕、沒有粒子；級別越高，痕留得越久、灰塵與落葉越多。
 * 擺設（props）：級別越高，背景車、路燈、樹、建築越多；只有 high、ultra 有幾盞真的會照亮場景的路燈，
 * 其餘的燈（與 low、medium 的全部）只有自發光燈殼、光錐與地上的光暈。
 * 光柱（lightShafts）：有水氣的天氣（雨、雷雨、夜晚）每個級別都有路燈光錐與車頭燈光柱；low 的段數少、車頭只有一道、
 * 沒有霧氣流動的噪聲。乾淨的空氣（黃昏）裡 low 不畫光錐（props.lightCones）。
 * 晚上的場地光（siteLight）：每個級別都有、畫起來一樣快，low、medium 只是格子粗一點，載入時算得快。
 * 不在這張表裡、但也分級的：雨絲數（weatherPresets.ts 的 RAIN_CONFIG.maxStreaks，low 也有，數量少、每條較長較亮）、
 * 倒車輔助小畫面的成本（REVERSE_ASSIST_CONFIG.quality）。貼地的霧氣（高度霧）每個級別都一樣，不花額外的 draw call。
 */
export const QUALITY_PRESETS: Readonly<Record<QualityLevel, QualitySettings>> = {
  low: {
    level: 'low',
    materials: { textureSizePx: 128, normals: false, triplanarBlend: false, maxAnisotropy: 2 },
    tireMarks: { maxSegments: 60, lifetimeS: 6 },
    particles: { dust: 0, leaves: 0 },
    headlights: { groundPool: false, spotLights: 0 },
    lightShafts: { radialSegments: 12, headlightBeams: 1, noiseOctaves: 0, depthFade: false },
    siteLight: { cellFt: 3, floorTexelFt: 1 },
    maxPixelRatio: 1,
    toneMapping: 'agx',
    shadowMapSize: 1024,
    msaaSamples: 4,
    skyCubeSizePx: 256,
    ambientOcclusion: null,
    bloom: null,
    lens: null,
    smaa: false,
    depthOfField: null,
    motionBlur: null,
    lensFlare: null,
    ground: { textureSizePx: 512, maxAnisotropy: 2, normals: false, wetness: false, reflection: null },
    vehicleDetail: 'low',
    props: {
      parkedCars: 5,
      lampHeads: 4,
      realLights: 0,
      lightCones: false,
      pillars: 4,
      buildings: 5,
      trees: 5,
      bushes: 6,
      fencePostSpacingM: ftToM(20),
      detailFraction: 0.3,
      detailShadows: false,
      meshDetail: 'low',
    },
  },
  medium: {
    level: 'medium',
    materials: { textureSizePx: 256, normals: true, triplanarBlend: false, maxAnisotropy: 4 },
    tireMarks: { maxSegments: 160, lifetimeS: 10 },
    particles: { dust: 64, leaves: 36 },
    headlights: { groundPool: true, spotLights: 0 },
    lightShafts: { radialSegments: 20, headlightBeams: 2, noiseOctaves: 1, depthFade: false },
    siteLight: { cellFt: 3, floorTexelFt: 1 },
    maxPixelRatio: 1.5,
    toneMapping: 'agx',
    shadowMapSize: 2048,
    msaaSamples: 4,
    skyCubeSizePx: 512,
    ambientOcclusion: null,
    bloom: null,
    lens: { vignette: 0.24, chromaticAberration: 0 },
    smaa: false,
    depthOfField: null,
    motionBlur: null,
    lensFlare: null,
    ground: {
      textureSizePx: 1024,
      maxAnisotropy: 4,
      normals: false,
      wetness: true,
      reflection: { resolutionScale: 0.35, msaaSamples: 0, updateEveryFrames: 2, streakTaps: 1 },
    },
    vehicleDetail: 'low',
    props: {
      parkedCars: 10,
      lampHeads: 8,
      realLights: 0,
      lightCones: true,
      pillars: 8,
      buildings: 9,
      trees: 10,
      bushes: 14,
      fencePostSpacingM: ftToM(12),
      detailFraction: 0.6,
      detailShadows: false,
      meshDetail: 'low',
    },
  },
  high: {
    level: 'high',
    materials: { textureSizePx: 512, normals: true, triplanarBlend: true, maxAnisotropy: 8 },
    tireMarks: { maxSegments: 360, lifetimeS: 16 },
    particles: { dust: 110, leaves: 100 },
    headlights: { groundPool: true, spotLights: 1 },
    lightShafts: { radialSegments: 28, headlightBeams: 2, noiseOctaves: 2, depthFade: true },
    siteLight: { cellFt: 2, floorTexelFt: 0.5 },
    maxPixelRatio: 2,
    toneMapping: 'agx',
    shadowMapSize: 4096,
    msaaSamples: 4,
    skyCubeSizePx: 1024,
    ambientOcclusion: { radiusM: 0.6, samples: 12, denoiseSamples: 12, intensity: 0.85 },
    bloom: { strength: 0.18, radius: 0.5, threshold: 1.8 },
    lens: { vignette: 0.4, chromaticAberration: 0.0008 },
    smaa: false,
    depthOfField: { maxBlur: 0.006, resolutionScale: 0.5, taps: 8 },
    motionBlur: { shutter: 0.3, maxBlur: 0.007, taps: 6 },
    lensFlare: { streak: 0.05, ghosts: 0.04 },
    ground: {
      textureSizePx: 1024,
      maxAnisotropy: 8,
      normals: true,
      wetness: true,
      reflection: { resolutionScale: 0.5, msaaSamples: 4, updateEveryFrames: 1, streakTaps: 5 },
    },
    vehicleDetail: 'high',
    props: {
      parkedCars: 22,
      lampHeads: 15,
      realLights: 3,
      lightCones: true,
      pillars: 8,
      buildings: 14,
      trees: 20,
      bushes: 28,
      fencePostSpacingM: ftToM(8),
      detailFraction: 1,
      detailShadows: true,
      meshDetail: 'high',
    },
  },
  ultra: {
    level: 'ultra',
    materials: { textureSizePx: 1024, normals: true, triplanarBlend: true, maxAnisotropy: 16 },
    tireMarks: { maxSegments: 600, lifetimeS: 24 },
    particles: { dust: 160, leaves: 160 },
    headlights: { groundPool: true, spotLights: 2 },
    lightShafts: { radialSegments: 36, headlightBeams: 2, noiseOctaves: 2, depthFade: true },
    siteLight: { cellFt: 2, floorTexelFt: 0.5 },
    maxPixelRatio: 2,
    toneMapping: 'agx',
    shadowMapSize: 4096,
    msaaSamples: 4,
    skyCubeSizePx: 2048,
    ambientOcclusion: { radiusM: 0.75, samples: 24, denoiseSamples: 16, intensity: 1 },
    bloom: { strength: 0.24, radius: 0.6, threshold: 1.6 },
    lens: { vignette: 0.4, chromaticAberration: 0.0008 },
    smaa: true,
    depthOfField: { maxBlur: 0.008, resolutionScale: 0.5, taps: 12 },
    motionBlur: { shutter: 0.45, maxBlur: 0.011, taps: 8 },
    lensFlare: { streak: 0.07, ghosts: 0.06 },
    ground: {
      textureSizePx: 2048,
      maxAnisotropy: 16,
      normals: true,
      wetness: true,
      reflection: { resolutionScale: 0.75, msaaSamples: 0, updateEveryFrames: 1, streakTaps: 9 },
    },
    vehicleDetail: 'high',
    props: {
      parkedCars: 30,
      lampHeads: 19,
      realLights: 5,
      lightCones: true,
      pillars: 8,
      buildings: 18,
      trees: 28,
      bushes: 40,
      fencePostSpacingM: ftToM(8),
      detailFraction: 1,
      detailShadows: true,
      meshDetail: 'high',
    },
  },
};

/**
 * 展示台的色調分級（每種天氣各有自己的一套，見 weatherPresets.ts），接在 AgX 色調映射之後（數值在顯示線性空間，也就是轉 sRGB 之前）。
 * 併在色調映射的函式裡，所以直接畫到畫面上（low、medium）與走後製鏈（high、ultra）的顏色是同一套。
 */
export const TONE_LOOK_CONFIG = {
  /** 暗部加上的冷色（線性 RGB）；越暗加越多。 */
  shadowLift: { r: 0.0, g: 0.0025, b: 0.007 },
  /** 亮部乘上的暖色（線性 RGB 倍率）。 */
  highlightTint: { r: 1.0, g: 0.955, b: 0.88 },
  /** 飽和度（1 = 不變）。AgX 的畫面偏灰，補回來。 */
  saturation: 1.3,
  /** 對比：以 contrastPivot 為支點的冪次（1 = 不變）。 */
  contrast: 1.1,
  contrastPivot: 0.18,
} as const;

/**
 * 斜俯視跟隨鏡頭（`?cam=follow` 的定格與 `?bench` 用；一般遊戲的鏡頭見 GAME_CAMERA_CONFIG）。
 * 偏移是世界座標：鏡頭在目標點的上方、南邊（+Z），朝北看。
 */
export const CAMERA_CONFIG = {
  fovDeg: 40,
  nearM: ftToM(2),
  farM: ftToM(1500),
  offsetHeightM: ftToM(45),
  offsetBackM: ftToM(55),
  /** 跟隨平滑的時間常數（秒）；越大鏡頭越「拖」。 */
  followTimeConstantS: 0.25,
} as const;

/** `?cam=` 的固定鏡頭預設。`follow` 沿用 CAMERA_CONFIG，這裡是另外兩個。 */
export const FIXED_CAMERA_CONFIG = {
  /** `top`：車位正上方的高度；夠高才看得到示範路線左右繞出去的那一段。 */
  topHeightM: ftToM(150),
  /** `spot_low`：鏡頭相對車位中心的位置，以車位自己的方向為準。橫向負值 = 車位左側。 */
  spotLowLateralM: ftToM(-17),
  /** 沿車位 heading 往前的距離（鏡頭在車位前方，回頭看車頭）。 */
  spotLowAheadM: ftToM(15),
  spotLowHeightM: ftToM(4.5),
  /** 鏡頭看向車位中心上方這個高度（大約是車身腰線）。 */
  spotLowLookAtHeightM: ftToM(2),
} as const;

/**
 * 跟車鏡頭的遮擋半透明：擋在鏡頭與玩家車之間的擺設（路燈、樹、背景車、建築塊…）淡成半透明，不擋了再恢復。
 */
export const OCCLUSION_FADE_CONFIG = {
  /** 擋住時的不透明度：仍看得出是什麼東西，但看得到後面的車。 */
  opacity: 0.3,
  /** 從不透明淡到半透明（或淡回來）要多久（秒）。 */
  fadeSeconds: 0.2,
  /** 視線旁邊多寬以內算擋住（公尺）：視線是幾條細線，擺設的佔地往外擴這麼多再測。 */
  sightMarginM: ftToM(0.7),
  /** 鏡頭離擺設這麼近（公尺）也淡掉：近平面會把它切開，畫面上是一塊破掉的車頂或牆。 */
  cameraClearanceM: ftToM(1.5),
  /** 視線看向車身上的幾個點：左右、前後各縮進車身的這個比例，高度是車高的這個比例。 */
  targetInset: 0.8,
  targetHeightRatio: 0.6,
  /** 比這個高度矮的障礙物與方塊不淡（交通錐、推車、路緣、人行道擋不住車）。 */
  minHeightM: ftToM(3.45),
} as const;

/**
 * 一般遊戲的鏡頭（按 V 循環）。每個模式有自己的視角（fovDeg）與近平面（nearM）；
 * 貼在車上的兩個模式近平面要很近，否則會把眼前的引擎蓋、儀表板切掉。
 */
export const GAME_CAMERA_CONFIG = {
  farM: ftToM(1500),

  /** 車向前快過這個速度，跟車鏡頭的平滑朝向才追車頭；倒車快過這個速度則極慢地跟。其間（幾乎靜止）不動。 */
  headingFollowSpeedMps: mphToMps(1),
  /** 前進時平滑朝向追車頭的時間常數（秒）；轉彎時鏡頭會稍微落後。 */
  headingTimeConstantS: 0.35,
  /** 倒車時的時間常數（秒）：很慢，鏡頭留在車尾後方，不會甩到車頭前面。 */
  reverseHeadingTimeConstantS: 2,
  /** 跟車鏡頭位置與看向點的平滑時間常數（秒）。 */
  positionTimeConstantS: 0.14,
  lookAtTimeConstantS: 0.08,

  /**
   * 跟車鏡頭的避讓：實心的東西（樓、牆、停著的車、子母車…）擋在車與鏡頭之間，或鏡頭的位置落在它裡面／屋頂上時，
   * 鏡頭沿「車 → 鏡頭」這根桿子拉近；拉得太近（車快塞滿畫面）就把桿子往上抬，從車的後上方往下看，同時把視角拉寬。
   * 鏡頭永遠看向車，所以拉近、抬高之後俯仰自動跟著變，車留在畫面中央。
   */
  avoidance: {
    /** 鏡頭與擋塊之間至少留這麼多（公尺）：比遮擋半透明的 cameraClearanceM 略大，貼著牆時牆不會被淡掉。 */
    clearanceM: ftToM(1.6),
    /** 擋塊讓開之後，鏡頭一秒最多往回退這麼多公尺。 */
    returnMPerS: 12,
    /** 佔地面積小於這個的方塊不擋鏡頭（細桿、薄片：招牌柱、窗框、投遞箱），交給遮擋半透明。 */
    minFootprintM2: ftToM(1) * ftToM(10),
    /**
     * 先試小幅度抬高：桿子抬高不超過這個角度就能整根越過擋塊（停著的車、矮牆、子母車）的話，鏡頭留在原本的距離、
     * 只是高一點，不拉近。越不過去的（樓、巷子的高牆）才拉近。
     */
    clearLiftRad: degToRad(15),
    /**
     * 只有比這個矮的擋塊才用「抬高越過去」（車、子母車、7 ft 的矮牆）。更高的（樓、巷子的牆）一律拉近：
     * 越過屋簷從屋頂上往下看，畫面下半是屋頂，而且鏡頭會在「巷子裡」與「屋頂上」之間跳。
     */
    clearLiftMaxTopM: ftToM(9),
    /** 桿子最多抬到這個仰角（從水平往上）。 */
    maxElevationRad: degToRad(68),
    /** 找仰角時每次抬多少。 */
    elevationStepRad: degToRad(3),
    /**
     * 被擋住時車身的寬度最多佔畫面寬度的這個比例（以看向點的距離、squeezedFovDeg 來算）。直式的手機畫面很窄，
     * 鏡頭要離得比 tightDistanceM 更遠（＝抬得更高）才不會整個畫面都是車；橫式畫面用不到（tightDistanceM 比較大）。
     */
    maxCarWidthFraction: 0.5,
    /** 桿子短到「最近距離」的這個倍數以內，視角開始往 squeezedFovDeg 拉寬；短到最近距離就是 squeezedFovDeg。 */
    widenFromRatio: 1.6,
    /** 被擠到最近時的垂直視角：近看一台車要廣角才裝得下整台車和前面的路（與駕駛座的視角相同）。 */
    squeezedFovDeg: 72,
    /** 避讓的位移與視角的平滑時間常數（秒）；鏡頭不會因為平滑落後而穿進擋塊（每一幀最後再擋一次）。 */
    timeConstantS: 0.18,
  },

  /** 近距離跟車：鏡頭在車尾後方不遠、略高於車頂，看向車身上方。 */
  chaseNear: {
    fovDeg: 58,
    nearM: ftToM(1),
    /** 鏡頭離車尾（後保險桿）的水平距離。 */
    behindRearM: ftToM(11),
    heightM: ftToM(5.5),
    /** 看向車身中心上方這個高度。 */
    lookAtHeightM: ftToM(4),
    /** 被擋住時鏡頭離看向點至少這麼遠；不夠就抬高仰角換取距離（見 avoidance）。 */
    tightDistanceM: ftToM(12.5),
  },
  /** 遠距離跟車：較高較遠的斜俯視，看得到車四周的地面。 */
  chaseFar: {
    fovDeg: 45,
    nearM: ftToM(2),
    behindRearM: ftToM(30),
    heightM: ftToM(22),
    lookAtHeightM: ftToM(2),
    tightDistanceM: ftToM(13),
  },
  /** 引擎蓋：視點在引擎蓋中線上方，沿車頭向前略俯，畫面下方看得到引擎蓋與車頭。位置是每台車自己的（playerCars.ts）。 */
  hood: {
    fovDeg: 65,
    nearM: ftToM(0.25),
    pitchDownRad: degToRad(5),
  },
  /** 駕駛座：左側座位的眼睛位置，低於車頂、高於儀表板，在前擋後方。 */
  cockpit: {
    fovDeg: 72,
    nearM: ftToM(0.25),
    pitchDownRad: degToRad(3),
  },
  /** 俯視：車正上方垂直往下看，畫面上方是北（−Z），停車對位用。 */
  top: {
    fovDeg: 50,
    nearM: ftToM(2),
    heightM: ftToM(70),
  },
} as const;

/** 開場的空拍鏡頭（introFlight.ts）：停在車位前面 → 升高、退回去 → 降到車後面。 */
export const INTRO_FLIGHT_CONFIG = {
  /** 先在車位前面停多久（秒）。 */
  holdSeconds: 0.9,
  /** 第一眼：離車位中心多遠、多高，看著地上的車位。 */
  opening: { backM: ftToM(34), heightM: ftToM(14), lookYM: ftToM(2) },
  /** 第一眼的鏡頭底下有比這高的東西就往前挪，最近到這裡為止（再近車位就裝不進畫面）。 */
  openingOverM: ftToM(8),
  openingNearestM: ftToM(16),
  /** 停車塔裡的車位：從門口看進去，鏡頭要比門楣低。 */
  openingIndoorsM: ftToM(5),
  /** 路邊的車位：從車道這一側斜斜看向路緣，轉這麼多。 */
  curbsideTurnRad: degToRad(28),
  /** 飛到一段路的中間時的擺位；有 PerLength 的跟著這一段的長度加。 */
  cruise: {
    /** 平常：退到這一段的後面，斜斜往下看。 */
    behind: { backM: ftToM(14), backPerLength: 0.8, heightM: ftToM(18), heightPerLength: 0.35 },
    /** 車頭背對車位、鏡頭要轉半圈：從幾乎正上方看，像看地圖，轉的時候才不會甩。 */
    above: { backM: ftToM(12), heightM: ftToM(34), heightPerLength: 0.7 },
    maxHeightM: ftToM(75),
  },
  /** 兩個擺位之間要轉超過這麼多、直直飛又會離看著的點這麼近：繞著看的點轉，不走直線。 */
  wideTurnRad: degToRad(100),
  whipM: ftToM(28),
  /** 車頭與要去的方向差這麼多，開始／完全算是背對。 */
  turnedAway: { fromRad: degToRad(95), toRad: degToRad(130) },
  /** 飛行與轉向的平均速度，最短與最長的時間（不含停在車位前面的時間）。 */
  speedMps: ftToM(60),
  turnRadPerS: degToRad(60),
  minFlySeconds: 2.4,
  maxFlySeconds: 4,
  /** 有自己的第一眼的關：最長的時間多這麼多；途中在車位前面停多久（照平均速度算的，跟著飛行的時間一起縮放）。 */
  firstLookSeconds: 1,
  /** 第一眼是長鏡頭的關：開始飛以後再過這麼久，拉開成平常的視角。 */
  pullBackSeconds: 0.9,
  spotSeconds: 1.2,
  /** 最後這幾秒慢慢併進遊戲鏡頭（位置、方向與視角）。 */
  landSeconds: 1.4,
  /** 減少動態效果時不飛，停在車位前面這麼久。 */
  stillSeconds: 2,
  /** 一幀最多往前走這麼久：載入後的第一幀可能卡很久。 */
  maxStepSeconds: 0.1,
  /** 垂直視角；直式的畫面很窄，加寬到左右至少看得到 minWidthDeg。 */
  fovDeg: 50,
  minWidthDeg: 31,
  /** 「停在這裡」的標示指著車位中心上方這個高度。 */
  pinHeightM: ftToM(5),
  /** 曲線的控制點隔幾秒一個：越大越圓順。 */
  controlSeconds: 0.4,
  /** 比這高的（樓房）要繞過去；矮的（停著的車、圍牆）從上面飛過去。 */
  goAroundTopM: ftToM(9),
  /** 判斷要不要繞的那條線離地多高。 */
  sightHeightM: ftToM(5),
  /** 鏡頭離底下與旁邊的東西至少這麼遠。 */
  clearanceM: ftToM(3),
  /** 檢查底下有沒有東西：每隔幾分之幾個控制點看一次。 */
  checkStep: 0.1,
} as const;

/**
 * 倒車輔助層的四台鏡頭（左右後視鏡、倒後鏡頭、鳥瞰）與各畫質的成本。
 * 四個畫面各畫進一張小的離屏緩衝區，再貼到主畫面上；長寬比在 core/assistLayout.ts。
 */
export const REVERSE_ASSIST_CONFIG = {
  farM: ftToM(600),
  /** 左右後視鏡：鏡頭在鏡殼外緣的上方、鏡面後面一點，朝車尾看，略往外、略往下。畫面左右鏡像。 */
  mirror: {
    fovDeg: 42,
    nearM: 0.05,
    /** 比車寬的一半再往外多少。 */
    outboardM: 0.04,
    heightM: ftToM(3.25),
    /** 相對車身中心往車頭的距離（後視鏡在前擋下緣附近）。 */
    aheadM: ftToM(1.45),
    yawOutRad: degToRad(12),
    pitchDownRad: degToRad(7),
  },
  /** 倒後鏡頭：車尾中央、行李廂蓋的高度，廣角、往下俯。畫面左右鏡像（與真車的倒車顯影一樣）。 */
  rear: {
    fovDeg: 96,
    nearM: 0.05,
    /** 鏡頭在後保險桿後面多少。 */
    behindRearM: 0.03,
    heightM: ftToM(3),
    pitchDownRad: degToRad(32),
  },
  /** 鳥瞰：車正上方垂直往下的正交鏡頭，車頭朝畫面上方、車在正中央。 */
  bird: {
    heightM: 20,
    /** 畫面上下各看多遠（公尺）；左右依長寬比。 */
    halfDepthM: ftToM(19),
    /**
     * 離地這個高度以上的東西切掉不畫：燈頭、樹冠、雨遮不會蓋住車。
     * 剛好在餐車的車頂（10.12 ft，要看得到）與電影院樓板下的燈管（10.14 ft 起，不能蓋住車）之間。
     */
    clipAboveGroundM: ftToM(10.13),
  },
  /**
   * 各畫質的成本：緩衝區解析度的倍率、多重取樣數、每幀最多重畫幾個視口（其餘沿用上一張，輪流更新）。
   * low、medium 沒有顯示卡也要跑得動：解析度減半或每幀只重畫一半。主畫面自動降了解析度的手機每幀只重畫一個。
   */
  quality: {
    low: { resolutionScale: 0.5, msaaSamples: 0, viewsPerFrame: 2 },
    medium: { resolutionScale: 1, msaaSamples: 0, viewsPerFrame: 2 },
    high: { resolutionScale: 1, msaaSamples: 4, viewsPerFrame: 4 },
    ultra: { resolutionScale: 1, msaaSamples: 4, viewsPerFrame: 4 },
  },
} as const;

/** `?show=` 展示台：深色背景、圓形地台、固定主光與 3/4 視角。 */
export const SHOWCASE_CONFIG = {
  backgroundColor: 0x1b1e23,
  /** 地台比車身與白色標線都暗，物件才跳得出來。 */
  floorColor: 0x3a3e45,
  floorRoughness: 0.9,
  floorRadiusM: ftToM(30),
  floorSegments: 96,
  /**
   * 從物件指向主光的方向：正前方偏右的上空。從鏡頭看過去車頂最亮、車頭次之、
   * 側面最暗但仍受光，三個面分得開；影子落在車後，不擋住物件。
   */
  directionToKeyLight: { x: 0.45, y: 1, z: -0.75 },
  /** 主光是中性偏暖的棚燈，不是遊戲裡低角度的橘色夕陽；反射與補光仍來自黃昏的環境貼圖。 */
  keyLightColor: 0xfff1df,
  keyLightIntensity: 3.4,
  /** 鏡頭方位：從物件正前方（本地 −Z）往右繞的角度。 */
  cameraAzimuthDeg: 38,
  /** 鏡頭仰角：從水平面往上的角度。 */
  cameraElevationDeg: 24,
  /**
   * 鏡頭距離 = 「包圍球剛好塞滿畫面」的距離 × 這個倍數。包圍球由包圍盒的對角線算出，
   * 對長條形的物件偏大，所以拉近一點讓物件佔滿畫面中央。
   */
  fitScale: 0.9,
} as const;

/** `?bench` 效能測試。跑多久由示範路線的長度決定。 */
export const BENCH_CONFIG = {
  /** 開頭略過的幀數（編譯著色器、上傳貼圖的那幾幀不算）。 */
  warmupFrames: 30,
  /** 時間到了但量到的幀數還不到這個數（幀率極低）就繼續跑，確保算得出統計。 */
  minMeasuredFrames: 10,
  /** 「1% low」取最慢的這個比例的幀。 */
  lowFraction: 0.01,
  /** FPS 與平均 draw calls 顯示到小數第幾位。 */
  decimals: 1,
} as const;

/**
 * 黃昏的天空（three 的程序化 Sky，Preetham 大氣散射＋雲）。
 * 天空在建立場景時烘成立方體貼圖當背景，再由它生成環境貼圖（PMREM）；之後每幀只是查貼圖。
 */
export const SKY_CONFIG = {
  /** 大氣混濁度：越大地平線附近越霧、越暖。 */
  turbidity: 3,
  /** 瑞利散射係數：越大天頂越藍、太陽附近越橘紅。 */
  rayleigh: 3,
  mieCoefficient: 0.003,
  /** 米氏散射的方向性：越接近 1，太陽周圍的光暈越集中。 */
  mieDirectionalG: 0.85,
  cloudCoverage: 0.42,
  cloudDensity: 0.5,
  cloudElevation: 0.5,
  cloudScale: 0.0002,
  /**
   * 背景裡太陽圓盤的亮度倍率。原始的圓盤亮到幾萬，泛光會整片炸白；壓到這個比例後仍是畫面最亮的東西。
   * 環境貼圖一律不畫圓盤（那個亮點會在粗糙反射裡變成雜斑），太陽的高光由 DirectionalLight 負責。
   */
  sunDiscIntensity: 0.004,
  /**
   * 天空亮度的倍率（Sky 算出來的數值對這個場景的曝光來說太亮）。
   * 穹頂與環境貼圖各自乘上自己的倍率；地平線的霾烘進貼圖時會先除回來，畫出來剛好是霧色。
   */
  intensity: 0.35,
  /** 環境光（反射＋補光）的倍率。 */
  environmentIntensity: 0.4,
  /** 環境貼圖來源的每面邊長（像素）；只給反射與補光用，不必大。 */
  environmentCubeSizePx: 256,
} as const;

/**
 * 霧與地平線的霾。霧把遠處的地面染成 color；天空貼圖在地平線上也疊了一圈同色的霾，
 * 往上漸淡到 hazeTopDeg，所以地面與天空的交界是同一個顏色，沒有硬邊。
 */
export const FOG_CONFIG = {
  /** 黃昏的暖灰霾。 */
  color: 0x958282,
  nearM: ftToM(120),
  farM: ftToM(700),
  /** 霾從地平線往上淡到完全透明的仰角。 */
  hazeTopDeg: 9,
  /** 地平線以下這個俯角之後，環境貼圖的下半球是地面反彈色（只影響反射與補光，畫面上被地面擋住）。 */
  groundFadeDeg: 12,
  /** 環境貼圖下半球的顏色：受黃昏光的柏油。 */
  groundColor: 0x3b3531,
} as const;

/** 半球補光：上方是黃昏偏冷的天空色、下方是地面的暖色反彈。大部分的補光來自環境貼圖，這裡只補一點。 */
export const HEMISPHERE_LIGHT_CONFIG = {
  skyColor: 0x9fb4e0,
  groundColor: 0x6b5244,
  intensity: 0.25,
} as const;

/** 太陽（DirectionalLight）與陰影。陰影貼圖的解析度跟著畫質級別走。 */
export const SUN_CONFIG = {
  /** 低角度的陽光穿過厚大氣，偏橘。 */
  color: 0xffb98a,
  intensity: 8,
  /**
   * 太陽的方位（heading 約定：0 = 北，順時針為正）與仰角。西北方、很低：
   * 車從起點朝北開，太陽在左前方，跟車鏡頭看得到它；影子又長又斜，落向東南（鏡頭這一側）。
   */
  azimuthDeg: -32,
  elevationDeg: 9,
  /** 光源離目標點的距離。 */
  distanceM: ftToM(160),
  /**
   * 陰影相機的半邊長（正方形）。展示台用這個；一般遊戲的陰影範圍是蓋住整塊場地的固定範圍
   * （shadowArea.ts），車開出場地才跟著車移動。
   */
  shadowHalfExtentM: ftToM(45),
  shadowNearM: ftToM(20),
  shadowFarM: ftToM(320),
  shadowBias: -0.0004,
  shadowNormalBias: 0.03,
  /** 陰影貼圖一個像素比這個值乘出來的還大時，法線偏移跟著放大（範圍大、貼圖小的級別才不會有條紋）。 */
  shadowNormalBiasTexels: 1.2,
  /**
   * 陰影貼圖的法線偏移超過「東西的高度 × 這個比例」時，這麼矮的東西（假車位的車擋）在貼圖裡畫不出影子，
   * 改由地面的著色器直接算（scene.ts 的 lotGroundEdgeBoxes）。
   */
  shadowBiasPerCasterHeight: 0.4,
  /** 場地的固定陰影範圍：路緣內緣往外多留這麼寬（圍欄、路緣外的路燈與樹），以及會投影的東西最高多高。 */
  lotShadowMarginM: ftToM(18),
  lotShadowMaxHeightM: ftToM(27),
  /** 陰影相機的近、遠平面在算出來的範圍之外各多留這麼多。 */
  lotShadowDepthMarginM: ftToM(10),
  /**
   * 會投影的東西（建築、巷子的高牆）最高算多高：只用來把陰影相機的近平面往太陽那邊推，
   * 比 lotShadowMaxHeightM 高的樓頂才不會被近平面切掉。不影響陰影範圍的寬高（解析度不變）。
   */
  lotShadowCasterHeightM: ftToM(70),
  /**
   * 建築的影子最長多長（props/shadowReach.ts）。黃昏的太陽很低，照實投影整塊場地都在樓的影子裡；
   * 建築在陰影貼圖裡被壓矮到「這個長度 × tan(仰角)」，影子只蓋到樓前這一段。
   * 晴天、雨天、夜晚的太陽（月亮）夠高，算出來的上限比樓還高，影子是照實的。
   */
  buildingShadowReachM: ftToM(60),
} as const;

/** 鏡頭效果與後製鏈裡不隨畫質級別改變的數值。 */
export const POST_CONFIG = {
  /** 暈影從離畫面中心多遠開始、到多遠壓到最暗（以畫面半高為 1；16:9 的角落大約是 2）。 */
  vignetteInner: 0.85,
  vignetteOuter: 2.1,
  /** 環境光遮蔽的降噪半徑（像素）。 */
  aoDenoiseRadiusPx: 8,
  /**
   * 景深（render/depthOfField.ts）。清楚的範圍與模糊的速度都以「對焦距離的幾倍」計：
   * sharpNear–sharpFar 倍之間是清楚的；往遠到 fullFar 倍最模糊；往近到 fullNear 倍最多模糊到 nearStrength。
   * 跟車鏡頭離車約 8–12 公尺：旁邊車位的車都在清楚的範圍裡，場地外的樓與遠處的路燈才開始柔。
   */
  depthOfField: {
    sharpNear: 0.45,
    sharpFar: 2,
    // 到 9 倍才最模糊：場地邊的樓（約 4–5 倍）只柔一點，招牌的字仍然讀得出來。
    fullNear: 0.12,
    fullFar: 9,
    nearStrength: 0.6,
    /** 對焦距離的下限（公尺）：鏡頭被牆擠到貼著車時，清楚的範圍不會縮到只剩車身。 */
    minFocusM: ftToM(20),
    /** 貼在車上的鏡頭（引擎蓋、駕駛座）對焦的距離：車前不遠處，遠處的樓略柔。 */
    onCarFocusM: ftToM(45),
  },
  /**
   * 動態模糊（render/motionBlur.ts）。位移以畫面高度為 1、每幀計。
   * 低於 startDisplacement 完全不拖（停車時的微調、方向盤的小修正都要清楚），到 fullDisplacement 才照快門拖滿；
   * 一幀就超過 cutDisplacement 的是鏡頭切換（按 V、重來），那一幀不拖。
   */
  motionBlur: {
    startDisplacement: 0.004,
    fullDisplacement: 0.012,
    cutDisplacement: 0.3,
    /** 玩家車周圍這個半徑（公尺）之內不拖影，到半徑的 subjectFeather 倍才完全照算。 */
    subjectRadiusM: ftToM(9),
    /** 那個球的球心離地多高（車身的一半高）。 */
    subjectHeightM: ftToM(2.3),
    subjectFeather: 1.6,
  },
  /**
   * 鏡頭光暈（render/lensFlare.ts）。光源只有太陽與路燈的燈頭，照它們在畫面上的位置畫。
   */
  lensFlare: {
    /** 光暈那一張緩衝區的大小（畫布的幾分之幾）。條紋與鬼影本來就是糊的。 */
    resolutionScale: 0.25,
    /** 條紋往左右各伸多長（畫面寬度為 1）、有多粗（畫面高度為 1）。 */
    streakHalfWidth: 0.22,
    streakHeight: 0.012,
    /** 條紋偏冷（橫向條紋是變形鏡頭的特徵，慣例是藍的）。 */
    streakTint: { r: 0.55, g: 0.75, b: 1 },
    /** 三個鬼影：離畫面中心的距離是光源的幾分之一（越大鬼影越靠近中心）、半徑（畫面高度為 1）與顏色。 */
    ghostScales: [1.6, 0.75, 2.6],
    ghostRadii: [0.05, 0.09, 0.03],
    ghostTints: [
      { r: 1, g: 0.75, b: 0.45 },
      { r: 0.45, g: 0.8, b: 0.6 },
      { r: 0.6, g: 0.55, b: 1 },
    ],
    /** 光源離畫面邊緣這麼近（畫面為 1）之內淡到 0。 */
    edgeFade: 0.08,
    /** 太陽當作這麼亮的光源（場景線性亮度；與燈殼同一個量級，條紋與鬼影的強度才能共用）。 */
    sunLuma: 6,
    /** 路燈的燈頭當作這麼亮的光源；一幀最多幾盞（取最近的）；這個距離之內全亮，再遠照距離反比變淡。 */
    lampLuma: 6,
    lampCount: 3,
    lampFullDistanceM: 14,
    /** 路燈的鬼影是太陽的幾成：夜裡的背景暗，幾盞燈各三個鬼影全亮會蓋過畫面。 */
    lampGhostGain: 0.3,
    /** 燈頭那個位置畫到的表面，距離不到燈頭的這個比例就算被擋住。 */
    lampDepthSlack: 0.96,
    /** 看太陽、燈頭有沒有被擋住時，在它四周多遠取樣（畫面高度為 1）。 */
    probeRadius: 0.012,
  },
  /**
   * 進泛光的亮度上限（場景線性亮度）：比它亮的像素當作這麼亮。高過每種天氣的門檻與燈殼的亮度，
   * 所以燈照常發光；被壓住的只有太陽在車漆、積水上的反光（可以到幾十）。
   */
  bloomMaxLuma: 8,
  /** `?cam` 定格前，要等後製鏈的非同步資源（SMAA 查表貼圖）最多這麼久（毫秒）；逾時就照常畫。 */
  readyTimeoutMs: 2000,
} as const;

/**
 * 地面：一大片平面，柏油的細節在著色器裡用世界座標（xz）算，不會隨地面網格平移，也沒有可見的重複周期。
 * 噪聲來源是一張固定種子的四色版貼圖（R 顆粒、G 大片深淺、B 裂縫、A 斑塊），
 * 以幾個互不成整數比的周期與角度疊起來：每一層自己會重複，疊在一起就看不出周期。
 * 貼圖解析度、法線、潮濕反光跟著畫質級別走（QUALITY_PRESETS 的 ground）。
 */
export const GROUND_CONFIG = {
  /** 地面正方形邊長；要大於兩倍霧的遠端，邊緣才藏得住。地面跟著車走，車開不到邊緣。 */
  sizeM: ftToM(2400),
  roughness: 0.93,
  /** 柏油底色：曬了很多年，偏暖的深灰。 */
  baseColor: 0x4b4843,

  /**
   * 各層噪聲在世界座標上的周期與旋轉角度。周期彼此不成整數比、角度都不同，
   * 所以疊起來的圖樣在看得到的範圍（霧的遠端 700 ft）內不會重複。
   */
  layers: {
    /** 細顆粒（R）：貼近看得到的碎石與孔隙。 */
    fineGrain: { periodM: ftToM(13.7), angleDeg: 0 },
    /** 粗顆粒（R）：中距離看到的斑駁。 */
    coarseGrain: { periodM: ftToM(47.3), angleDeg: 27.3 },
    /** 大片深淺 A、B（G）：鋪面新舊不均。 */
    macroA: { periodM: ftToM(347), angleDeg: 61.7 },
    macroB: { periodM: ftToM(113), angleDeg: -38.9 },
    /** 裂縫（B）。 */
    cracks: { periodM: ftToM(43.9), angleDeg: 14.2 },
    /** 油漬與污斑（A）。 */
    stains: { periodM: ftToM(61.3), angleDeg: -53.3 },
    /** 油漬的拉絲（A）：周期是橫向的；著色器裡再沿車道方向（大致是 Z）拉長成細長條。 */
    stainStreaks: { periodM: ftToM(35.3), angleDeg: -8.3 },
    /** 潮濕與積水的分布（A）。 */
    wetness: { periodM: ftToM(187), angleDeg: 43.1 },
  },

  /** 顆粒造成的明暗幅度（線性亮度的比例）：細顆粒、粗顆粒。 */
  fineGrainContrast: 0.5,
  coarseGrainContrast: 0.62,
  /** 大片深淺的明暗幅度：A、B。 */
  macroAContrast: 0.26,
  macroBContrast: 0.2,
  /** 老舊、積塵的區塊乘上的顏色（偏暖偏淺）。 */
  dustTint: { r: 1.08, g: 1.04, b: 0.97 },
  /** 裂縫：出現的範圍（大片噪聲超過 start 才開始有、到 end 全有）、壓暗的比例、被大片噪聲扭曲的量（貼圖座標）。 */
  crackMaskStart: 0.5,
  crackMaskEnd: 0.66,
  crackDarken: 0.78,
  crackWarp: 0.035,
  /**
   * 油漬：不是圓團，而是「斑塊 + 拉絲 − 缺口」再過門檻的不規則形狀（超過 start 才開始有、到 end 最深）；
   * 乘上的顏色；油漬處的粗糙度（比乾柏油亮）。
   */
  stainStart: 0.74,
  stainEnd: 0.9,
  stainTint: { r: 0.45, g: 0.43, b: 0.42 },
  stainRoughness: 0.7,
  /** 取樣位置的扭曲：扭曲噪聲的頻率（油漬層貼圖座標的倍數）與扭曲量（貼圖座標）；邊緣因此彎彎曲曲。 */
  stainWarpScale: 3.7,
  stainWarp: 0.05,
  /**
   * 拉絲：條紋噪聲沿拉絲方向拉長的倍數（越大條紋越細長）、它在油漬形狀裡的權重，
   * 以及斑塊被條紋沿拉絲方向拖動的距離（公尺，最大到最小）：斑塊的邊緣因此被拖出一條條長短不一的尾巴。
   */
  stainStreakStretch: 6,
  stainStreakWeight: 0.24,
  stainSmearM: ftToM(16),
  /** 濺灑的缺口與小點：高頻噪聲的頻率倍數與權重（把斑塊邊緣咬出缺口、在旁邊留下零星小點）。 */
  stainSplatterScale: 2.9,
  stainSplatterWeight: 0.16,
  /** 兩層大片深淺各自調整油漬濃淡的幅度：哪幾處有油漬因此不照著油漬層自己的周期重複。 */
  stainMacroAWeight: 0.25,
  stainMacroBWeight: 0.2,
  /**
   * 漂移（公尺，最大到最小）：油漬層的取樣位置被最大的那一層噪聲（macroA，347 ft）往兩個方向推開。
   * 油漬層的周期只有 61.3 ft，不漂移的話大俯視看得出油漬成排；漂移之後同一塊油漬每隔一個周期
   * 落在不同的地方（差十幾英尺，比油漬本身大），就對不回去了。
   */
  stainDriftM: ftToM(140),
  /** 潮濕：分布噪聲超過 start 開始濕、到 end 全濕；濕的地方顏色變深、粗糙度降低。 */
  wetStart: 0.64,
  wetEnd: 0.84,
  wetDarken: 0.28,
  wetRoughness: 0.62,
  /** 小片積水：分布噪聲超過這兩個值之間形成水面邊緣；水面的粗糙度（不是鏡子）。 */
  puddleStart: 0.87,
  puddleEnd: 0.91,
  puddleRoughness: 0.2,
  /** 潮濕分布的取樣位置也跟著油漬的扭曲噪聲推開這麼多（貼圖座標），濕斑的邊緣才不是圓弧。 */
  wetWarp: 0.016,
  /** 法線用的高度（公尺）：細顆粒、粗顆粒的起伏，與裂縫的深度。 */
  fineGrainHeightM: 0.0011,
  coarseGrainHeightM: 0.004,
  crackDepthM: 0.006,
  /** 法線從這個距離開始淡出、到這個距離完全平坦（遠處的起伏小於一個像素，只會閃爍）。 */
  normalFadeStartM: ftToM(60),
  normalFadeEndM: ftToM(220),
} as const;

/**
 * 濕地／積水的倒影（render/groundReflection.ts 畫貼圖，props/groundShader.ts 取樣）。
 * 反射率是「美術用」的數值，比真的水（正視只有 2%）高得多：跟車鏡頭是從上往下看，照真實的數值幾乎看不到倒影。
 * 哪幾種天氣要有、多強：WeatherPreset.ground.reflection。
 */
export const GROUND_REFLECTION_CONFIG = {
  /** 鏡像鏡頭只畫離地這麼高以上的東西：貼地的標線、光斑、輪胎痕與埋進地面的底座不會畫進倒影。 */
  clipHeightM: 0.02,
  /**
   * 積水（平的水面）正視時的反射率、視線貼近地面時的上限，以及隨視線角度上升的指數。
   * 指數小：跟車鏡頭俯視的角度就看得到倒影；從正上方看（俯視鏡頭）仍然淡，不會整片泛白。
   * 上限不到 1：貼著地面看也還看得到一點底下的柏油，不是一整片鏡子。
   */
  puddleReflectance: 0.12,
  puddleGrazingReflectance: 0.9,
  puddleFresnelPower: 2,
  /** 濕柏油（一層水膜，底下是粗糙的顆粒）：同樣的三個數。指數大，俯視時幾乎只是變深，貼地看才亮。 */
  wetReflectance: 0.045,
  wetGrazingReflectance: 0.45,
  wetFresnelPower: 4,
  /** 積水的底色再壓暗這個比例（水越深，底下的柏油越看不清楚）。 */
  puddleDarken: 0.3,
  /**
   * 倒影有多糊：取倒影貼圖的第幾級 mip（0 = 最清楚）。濕柏油很糊；積水只糊一點點
   * （雨中的水面不是完美的鏡子，也順便蓋掉縮小的倒影貼圖的鋸齒）。
   */
  wetBlurLod: 2.6,
  puddleBlurLod: 0.7,
  /** 濕柏油上倒影沿畫面上下方向拉長的長度（佔畫面高度的比例）。 */
  wetStreakLength: 0.09,
  /** 濕柏油的顆粒把倒影推開的量（貼圖座標；上下方向是左右方向的 streakSkew 倍）。積水是平的，不推。 */
  grainDistortion: 0.012,
  streakSkew: 3,

  /**
   * 雨滴打在積水上的漣漪（下雨、`?fx=off` 沒開、而且級別有地面法線時才有）：世界座標上兩層大小不同的格子，
   * 每一格一個雨滴，落點與時間差由格子編號決定；一圈波紋從落點擴散出去、邊擴散邊消失，然後在同一格重來。
   */
  ripple: {
    /** 兩層格子的邊長（公尺）與每秒重來幾次；兩層不成整數比，看不出格子。 */
    cellsM: [0.9, 1.45],
    ratesHz: [1.1, 0.75],
    /** 波紋擴散到的最大半徑（佔格子邊長的比例；小於落點離格子邊的距離，波紋不會被格子切斷）。 */
    maxRadius: 0.3,
    /** 波紋的疏密（一格邊長裡有幾弧度的相位）與波包的寬度（越大越窄）。 */
    frequency: 62,
    sharpness: 16,
    /** 水面傾斜的幅度（斜率）：雨量 1（雷雨）時的值，雨天照雨量打折。 */
    slope: 0.3,
    /** 水面傾斜把倒影推開的量（貼圖座標 ÷ 斜率）。 */
    reflectionShift: 0.05,
    /**
     * 波紋沿視線方向往前傾與往後傾的兩側一亮一暗：反射率乘上 (1 + 這個值 × 沿視線方向的斜率)。
     * 少了這一項，只映著一片均勻天空的積水上看不出波紋。
     */
    contrast: 3,
    /** 離鏡頭這麼遠開始淡出、到這麼遠完全沒有（遠處的波紋小於一個像素，只會閃爍）。 */
    fadeStartM: ftToM(45),
    fadeEndM: ftToM(120),
  },
} as const;

/** 地面噪聲貼圖（CPU 產生，固定種子）各色版的參數。格數是「一張貼圖內」的格數，貼圖上下左右可無縫拼接。 */
export const GROUND_NOISE_CONFIG = {
  /** R 顆粒：每個像素的亂數幅度、中等斑駁的幅度與格數（以 0.5 為中心，0–1）。 */
  grainAmplitude: 0.24,
  mottleAmplitude: 0.2,
  mottleCells: 96,
  /** 淺色碎石與深色孔隙：出現機率與亮度偏移。 */
  stoneChance: 0.02,
  stoneBrighten: 0.42,
  pitChance: 0.015,
  pitDarken: 0.36,
  /** G 大片深淺：三個倍頻的格數與權重。 */
  patchCells: [4, 9, 19],
  patchWeights: [0.5, 0.3, 0.2],
  /** B 裂縫：Voronoi 格數、格點抖動（0–1）、裂縫半寬（佔貼圖邊長的比例）、座標扭曲量與扭曲噪聲格數。 */
  crackCells: 6,
  crackJitter: 0.85,
  crackHalfWidth: 0.0016,
  crackWarp: 0.02,
  crackWarpCells: 13,
  /** 裂縫不是整張網：斷續噪聲（格數）低於 start 的段落整段消失，到 end 才完整。 */
  crackBreakCells: 7,
  crackBreakStart: 0.5,
  crackBreakEnd: 0.68,
  /** A 斑塊：三個倍頻的格數與權重。 */
  blotchCells: [5, 13, 31],
  blotchWeights: [0.55, 0.3, 0.15],
} as const;

/**
 * 車位標線：磨損過的漆。幾何仍是完整的矩形外框（外緣就是判定用的車位邊界），
 * 缺口、毛邊、褪色在著色器裡依車位本地座標算，所以每次畫出來都一樣。
 */
export const SPOT_MARKING_CONFIG = {
  /** 線寬（4 英吋）。線畫在車位邊界的內側，外緣就是邊界。 */
  lineWidthM: ftToM(1 / 3),
  /** 標線離地高度；夠高才不會與地面共面閃爍，又低到看不出浮起來。 */
  liftM: ftToM(0.03),
  /** 舊漆：不是全新的純白。 */
  color: 0xe4e2d6,
  roughness: 0.82,
  /** 漆面剝落的噪聲：最大一層的格子大小，往下兩層各縮小這個倍數。 */
  chipSizeM: ftToM(0.42),
  chipLacunarity: 3.1,
  /** 整段磨損的噪聲格子大小（沿線看到的一段一段深淺）。 */
  patchSizeM: ftToM(2.6),
  /** 基本磨損量（0 = 全新、1 = 全掉光）；整段磨損、線的邊緣、輪胎壓過處各自再加上的量。 */
  baseWear: 0.22,
  patchWear: 0.3,
  edgeWear: 0.26,
  tireWear: 0.34,
  /** 剝落邊緣的柔和度（噪聲值的範圍）；越小邊緣越銳利。 */
  chipSoftness: 0.05,
  /** 輪胎壓過的位置：車從車位後方進來，左右輪各在離中線這麼遠的地方壓過後緣的線。 */
  tireTrackOffsetM: ftToM(2.6),
  tireTrackHalfWidthM: ftToM(0.55),
  /** 褪色：漆面乘上的最暗比例（噪聲決定哪裡褪得多）。 */
  fadeMin: 0.62,
  /** 整體不透明度：舊漆薄，略透出底下的柏油。 */
  opacity: 0.94,
} as const;

/**
 * 地面標示（props/groundMarkings.ts）：exit 關出口帶上的出口線、EXIT 字、箭頭與帶子旁的 EXIT 牌。
 * 漆的顏色、粗糙度、離地高度沿用 SPOT_MARKING_CONFIG（同一種舊漆）。
 */
export const GROUND_MARKING_CONFIG = {
  /** 畫布上漆的顏色（貼圖乘上材質的舊漆色）。 */
  paintColor: '#ffffff',
  /** 貼圖的解析度：每英尺幾個像素，長的那一邊不超過 maxTexturePx。 */
  maxPxPerFt: 26,
  maxTexturePx: 512,
  /** 剝落的斑點：每這麼多平方像素一個，位置由固定的種子決定。 */
  pxPerChip: 150,
  chipSeed: 4107,
  exit: {
    /** 出口線的寬度（沿開出去的方向）。 */
    lineFt: 0.5,
    /** 字與箭頭的位置是照這個帶深排的（從出口線量起）；帶子比較淺就等比例縮短。 */
    fullDepthFt: 16,
    textFromFt: 2.2,
    textToFt: 6.8,
    textWidthFt: 8,
    arrowFromFt: 8.6,
    arrowToFt: 14.6,
    arrowWidthFt: 3.6,
    /** 字與箭頭最多佔帶寬的比例。 */
    maxWidthFraction: 0.7,
    /** 箭頭的頭佔全長的比例、桿子的寬度佔頭寬的比例。 */
    arrowHeadFraction: 0.42,
    arrowStemFraction: 0.3,
  },
  /** COMPACT 字四周留白佔標示大小的比例。 */
  compact: { margin: 0.06 },
  sign: {
    /** 桿子的粗細、牌子頂端的高度、牌面的寬高、底板的厚度。 */
    postFt: 0.25,
    topFt: 8.2,
    widthFt: 3.4,
    heightFt: 1.3,
    plateFt: 0.08,
    metalColor: 0x5b6066,
    /** 牌子的背面：沒有上漆的鋁板。 */
    backColor: 0xa9adb0,
    /** 黃昏與夜晚牌面自己亮的強度。 */
    glow: 0.5,
  },
} as const;

/**
 * 目標車位的發光標記（props/spotGlow.ts）：沿車位輪廓從地面升起的一圈低矮半透明光牆＋輪廓內側貼地的光暈。
 * 駕駛座視角很平，看不清地上的標線；這圈光讓玩家遠遠就知道目標在哪。每一關都有（含原型關）。
 * 它是玩法標記，不是環境效果：`?fx=off` 也顯示（只是不脈動）、低畫質也有、不吃霧、不靠光暈。
 */
export const SPOT_GLOW_CONFIG = {
  /** 琥珀色：與地面的白漆標線、車燈的白光都分得開；亮度不超過 1，不靠 bloom 也不會洗成白塊。 */
  color: 0xffab1a,
  /** 停妥後的顏色（綠）。 */
  parkedColor: 0x35e07a,
  /**
   * 光牆頂端離地的高度。必須比每一個鏡頭模式的鏡頭都低（引擎蓋 3.55 ft、駕駛座 3.8 ft）：
   * 鏡頭永遠在牆頂之上，不可能被標記包住或貼著牆面看（以前吊在空中的箭頭就是把遠距跟車的鏡頭包在裡面）。
   * 引擎蓋鏡頭更低的車（輕型小敞篷車 2.9 ft），牆頂降到那個鏡頭的近平面底下 belowHoodM（props/spotGlow.ts 的 glowHeightM）。
   */
  heightM: ftToM(3.2),
  belowHoodM: ftToM(0.05),
  /** 光牆與地面光暈的下緣離地多高：略高於車位標線，避免共面閃爍。 */
  liftM: ftToM(0.06),
  /** 比深度時當作離鏡頭近這麼多：車位的邊常常就貼著牆面，共面會閃。 */
  pullM: ftToM(0.1),
  /** 光牆貼地處的不透明度；往上照 (1 − 高度比例)^wallFalloff 淡到 0。 */
  wallOpacity: 0.85,
  wallFalloff: 1.7,
  /** 光牆沿高度切成幾層（頂點之間是直線內插，層數越多漸層越接近上面的曲線）。 */
  wallLayers: 6,
  /** 貼地光暈：從輪廓往車位中心多寬、輪廓上的不透明度（往內淡到 0）。 */
  groundBandM: ftToM(2.2),
  groundOpacity: 0.6,
  /** 脈動：整體不透明度在 1 − pulseDepth 與 1 之間來回，一個來回 pulsePeriodS 秒。 */
  pulseDepth: 0.3,
  pulsePeriodS: 1.8,
  /** 停妥後：這麼久之內由琥珀變綠，綠色共維持 greenHoldSeconds（含變色的時間），再用 fadeSeconds 淡到 0。 */
  greenSeconds: 0.2,
  greenHoldSeconds: 0.7,
  fadeSeconds: 0.8,
  /**
   * 遠處用的光幕：光牆只到腰的高度，離遠了只剩一條細線，被鄰車擋住就看不到。光幕從牆頂再往上延伸一段很淡的漸層，
   * 遠遠地、隔著鄰車的車頂也看得出目標在哪。它不是實心的東西：
   * - 最濃的地方（牆頂）也只有 opacity 這麼淡，往上照 (1 − 高度比例)^falloff 淡到 0；
   * - 離鏡頭 fadeNearM 以內完全不畫、到 fadeFarM 才是全濃：車開近了它自己消失，剩下原本的光牆；
   * - 鏡頭高過 cameraLowM 開始變淡、到 cameraHighM 完全不畫（見下面的說明）。
   * 所以鏡頭就算在光幕的範圍裡（遠距跟車的鏡頭會飛到車位上空），眼前也沒有東西。
   */
  veil: {
    heightM: ftToM(13),
    opacity: 0.11,
    falloff: 2,
    layers: 6,
    /** 每一面左右兩端各佔這一段比例的寬度淡到 0：夜晚從正面看時不像一塊矩形色板。 */
    edgeFade: 0.4,
    fadeNearM: ftToM(22),
    fadeFarM: ftToM(48),
    /**
     * 光幕是給貼近地面的鏡頭（駕駛座、引擎蓋、近距跟車）遠看用的。鏡頭高過 cameraLowM 開始變淡、到 cameraHighM 完全不畫：
     * 遠距跟車與俯視的鏡頭本來就看得到整個車位的光牆與地上的光暈，從上面看下去的光幕只是一大塊蓋住鄰車的色塊。
     */
    cameraLowM: ftToM(7),
    cameraHighM: ftToM(14),
  },
} as const;

/**
 * 停車場的路緣石：圍住場地的一圈低矮水泥邊。純視覺，沒有碰撞。
 * 範圍以車位自己的方向為準：左右對稱於車位中線，前緣在車位前緣之外，後緣在車位後方遠處（起點之後）。
 */
export const CURB_CONFIG = {
  /** 場地半寬（車位中線到左右路緣內側）。 */
  halfWidthM: ftToM(84),
  /** 車位前緣到前方路緣內側的距離。 */
  aheadOfSpotM: ftToM(4.5),
  /** 車位中心到後方路緣內側的距離；起點在車位後方 60 ft，還要留迴轉的空間。 */
  behindSpotM: ftToM(150),
  /** 路緣石的斷面：寬與高（各 6 英吋）。 */
  widthM: ftToM(0.5),
  heightM: ftToM(0.5),
  color: 0x9a968d,
  roughness: 0.9,
} as const;

/**
 * 車擋（輪擋）：車位盡頭的一條水泥塊。純視覺，沒有碰撞。
 * 放在車位前緣標線的外側：停車判定的車位矩形裡沒有它，車停到最前面也不會插進去。
 */
export const WHEEL_STOP_CONFIG = {
  /** 長（橫跨車位的方向）、底寬、頂寬、高。斷面是梯形。 */
  lengthM: ftToM(6),
  baseDepthM: ftToM(0.65),
  topDepthM: ftToM(0.4),
  heightM: ftToM(0.36),
  /** 車位前緣（標線外緣）到車擋最近那一面的距離。 */
  gapFromSpotM: ftToM(0.3),
  color: 0xb5ad94,
  roughness: 0.86,
} as const;

/**
 * 車輛外觀。整體長寬高與軸距來自 VehicleConfig（碰撞與停車判定用的矩形不變），這裡只放比例、細分與顏色。
 * 車殼是沿車長放樣的一張曲面（carBody.ts）；後視鏡最外緣剛好是車寬，所以鈑金每側比車寬內縮 mirrorOverhangM。
 */
export const CAR_VISUAL_CONFIG = {
  /** 車身底部離地高度。 */
  groundClearanceM: ftToM(0.65),
  /** 前擋下緣處的腰線（引擎蓋後緣）比車底高多少。 */
  lowerBodyHeightM: ftToM(2.0),
  /** 後視鏡凸出鈑金的量；鈑金半寬 = 車寬/2 − 這個值。 */
  mirrorOverhangM: ftToM(0.25),
  /** 車頭、車尾比車身中段收窄的比例（俯視的梭形）。 */
  planTaper: 0.09,
  /** 兩個輪拱之間，車門下半部（腰線以下）往內收多少；輪拱那一段不收，葉子板因此比車門鼓出來。 */
  sideTuckM: ftToM(0.11),
  /** 車門下半部從輪拱邊緣開始，隔多長才收到底。 */
  sideTuckBlendM: ftToM(1.1),
  /** 引擎蓋與後行李廂長度；兩者不等長，從上方看得出車頭車尾。 */
  hoodLengthM: ftToM(4.6),
  trunkLengthM: ftToM(2.3),
  /** 引擎蓋往車頭下降的量、行李廂比引擎蓋後緣高的量、行李廂往車尾下降的量。 */
  noseDropM: ftToM(0.34),
  deckRiseM: ftToM(0.2),
  tailDropM: ftToM(0.12),
  /** 前擋與後擋玻璃頂端往車艙中心收的距離（斜度）。 */
  windshieldRakeM: ftToM(2.45),
  rearWindowRakeM: ftToM(2.3),
  /** 車頂與引擎蓋中線比兩側高出的弧度。 */
  crownM: ftToM(0.09),
  /** 車頂鈑金的最高點比車高低這麼多：留給貼在車頂上的天窗玻璃與接縫；整台車最高的是天線的頂端，剛好等於車高。 */
  roofFittingAllowanceM: 0.006,
  /** 車艙底部比鈑金側面每側內縮（肩線）。 */
  shoulderInsetM: ftToM(0.25),
  /** 車艙頂部比底部每側再內縮（側窗內傾）。 */
  tumblehomeM: ftToM(0.38),
  /** 車頂邊梁的圓角半徑；A 柱、C 柱就是這一圈，寬度也由它決定。 */
  roofRailM: ftToM(0.15),
  /** B 柱前後寬度的一半，以及它在車頂前緣後方多遠。 */
  pillarHalfWidthM: ftToM(0.14),
  bPillarBehindHeaderM: ftToM(1.45),
  /** 車頭、車尾端面收邊的深度，以及超橢圓指數（越大越方；3–4 是圓角明顯的鈑金轉角，6 以上幾乎是平的端面）。 */
  noseDepthM: ftToM(0.75),
  tailDepthM: ftToM(0.65),
  endExponent: 3.6,
  /** 車殼的端面比車長每端內縮這麼多；凸出來補滿車長的是保險桿（與前車牌）。 */
  bodyEndInsetM: ftToM(0.11),

  wheelRadiusM: ftToM(1.1),
  wheelWidthM: ftToM(0.75),
  rimRadiusM: ftToM(0.72),
  /** 輪拱比輪胎大多少，以及輪胎側面比鈑金內縮多少。 */
  archGapM: ftToM(0.2),
  wheelTuckM: ftToM(0.06),
  /** 胎紋：溝深與胎肩花塊的凹凸。 */
  treadDepthM: ftToM(0.035),
  rimSpokes: 5,

  /** 儀表板：頂面比腰線高多少、前後深度、離前擋下緣多遠。 */
  dashboardHeightM: ftToM(0.1),
  dashboardLengthM: ftToM(1.5),
  dashboardInsetM: ftToM(0.08),
  /** 方向盤：半徑、往前傾的角度、轉向角放大成方向盤轉角的倍率。 */
  steeringWheelRadiusM: ftToM(0.58),
  steeringWheelTiltRad: degToRad(24),
  steeringRatio: 8,
  /**
   * 車內後視鏡。鏡殼中心在前擋上緣前方 aheadOfHeaderM、比該處的玻璃低 belowGlassM（貼著玻璃內側掛著）；
   * 離駕駛的眼睛夠遠，整面鏡子才在駕駛座畫面的右上方、不被畫面邊緣切掉。
   * yawRad：鏡面轉向駕駛的角度；tiltRad：往下俯的角度；rimM、bezelM：鍍鉻邊與黑色鏡框的寬度。
   */
  rearViewMirror: {
    sizeM: { x: 0.22, y: 0.07, z: 0.03 },
    aheadOfHeaderM: 0.1,
    belowGlassM: 0.07,
    yawRad: 0.3,
    tiltRad: 0.1,
    rimM: 0.006,
    bezelM: 0.008,
    /** 支桿的粗細，以及頂端的底座在前擋上緣前方多遠（越靠前，從駕駛座看支桿越短）。 */
    stemM: 0.016,
    mountAheadOfHeaderM: 0.03,
  },

  bodyColor: 0x1f63b3,
  bodyRoughness: 0.32,
  bodyMetalness: 0.4,
  clearcoat: 1,
  /**
   * 車上最光滑的表面（清漆、玻璃、鏡面）的粗糙度。不能再低：太陽在太光滑的表面上的高光會超過
   * 後製鏈半浮點緩衝區的上限，變成無限大，經過泛光後整個畫面變黑（引擎蓋視角最容易遇到）。
   */
  minGlossRoughness: 0.12,
  /**
   * 引擎蓋鏡頭專用的烤漆（等於鏡頭前加一片偏光鏡）：視線貼著引擎蓋，平常的烤漆在這個角度幾乎整片是
   * 天空的掠射反光，看不出車色。只在 `view=hood` 套用：金屬感與底漆反光降低（漫射的車色變多），
   * 清漆只留淡淡一層倒影；其他鏡頭與展示台不受影響。
   */
  hoodViewPaint: { metalness: 0.1, specularIntensity: 0.25, clearcoat: 0.3 },
  glassColor: 0x0d1820,
  glassOpacity: 0.48,
  /** 黑色飾條、底盤、輪拱內襯。 */
  trimColor: 0x15171a,
  trimRoughness: 0.7,
  /** 頂篷與柱內飾：淺色，再加一點自發光，背光時也不會一團黑。 */
  headlinerColor: 0x9a9388,
  headlinerEmissiveIntensity: 0.16,
  /** 門板與地板。 */
  cabinTrimColor: 0x3a3d42,
  cabinTrimEmissiveIntensity: 0.08,
  dashboardColor: 0x30353c,
  dashboardRoughness: 0.85,
  dashAccentColor: 0x8d949c,
  seatColor: 0x4a4038,
  /** 錶框與中控螢幕的光：螢幕比錶框暗。 */
  gaugeColor: 0x9fd4f2,
  gaugeEmissiveIntensity: 0.55,
  screenColor: 0x2b4d68,
  screenEmissiveIntensity: 0.5,
  tireColor: 0x17181a,
  tireRoughness: 0.92,
  rimColor: 0xc4c9cf,
  rimRoughness: 0.28,
  rimMetalness: 0.9,
  mirrorGlassColor: 0xdfe6ee,
  /** 鍍鉻飾件（水箱罩橫條、燈框、門把）。 */
  chromeColor: 0xc9ced4,
  chromeRoughness: 0.22,
  /** 車牌底色與字的顏色（字用黑飾條的材質）。 */
  plateColor: 0xeeece4,
  plateRoughness: 0.6,
  headlightColor: 0xfff3d0,
  headlightEmissiveIntensity: 2.3,
  taillightColor: 0xe01218,
  /** 尾燈平常的亮度，以及踩煞車時的亮度。 */
  taillightEmissiveIntensity: 0.9,
  brakeLightEmissiveIntensity: 4,
  /** 方向燈（琥珀色的燈罩，不閃）：顏色，以及讓它在陰影裡仍看得出是燈罩的一點自發光。 */
  indicatorColor: 0xf0871a,
  indicatorEmissiveIntensity: 0.35,
  /** 倒車燈：沒亮時的燈殼顏色、亮起來的顏色與亮度。 */
  reverseLightOffColor: 0x8d939c,
  reverseLightColor: 0xf4f6ff,
  reverseLightEmissiveIntensity: 3,
} as const;

/**
 * 車模的細分（QUALITY_PRESETS 的 vehicleDetail）。
 * stationStepM：車殼沿車長的取樣間距；archSegments：每個輪拱的段數；
 * endScales：車頭、車尾收圓時各圈的縮放比例（由外到內，最後一定是 0）；wheelSegments：輪胎一圈的段數（偶數）。
 */
export const CAR_DETAIL_CONFIG = {
  low: {
    stationStepM: 0.34,
    archSegments: 6,
    endScales: [0.975, 0.92, 0.8, 0.45, 0],
    wheelSegments: 20,
  },
  high: {
    stationStepM: 0.12,
    archSegments: 20,
    endScales: [0.992, 0.97, 0.94, 0.9, 0.84, 0.72, 0.4, 0],
    wheelSegments: 56,
  },
} as const;

/**
 * 場景擺設：路緣圍成的場地裡與場地外的純視覺物件（沒有碰撞、不進停車判定）。
 * 位置都以車位自己的方向為準（車位本地座標：+X 右、−Z 車位前方）；數量跟著畫質級別走（QUALITY_PRESETS 的 props）。
 * 假車位與目標車位同寬同長，沿前方路緣一列（A 列，目標車位在其中）、場地中段背靠背兩列（B 列）、後方路緣一列（C 列）；
 * 車位中線兩側留一條直通的通道，起點就在通道上。
 */
export const LOT_PROPS_CONFIG = {
  /** 禁區：起點到車位的通路，中線左右各這麼寬以內不放任何擺設（車寬 6 ft 的一半 + 6 ft）。 */
  corridorHalfWidthM: ftToM(9),
  /** 通路禁區往起點後方、車位前緣之外各延伸多遠。 */
  corridorBehindStartM: ftToM(14),
  corridorPastSpotM: ftToM(2),
  /** 目標車位矩形四周再留這麼寬。 */
  spotMarginM: ftToM(1.5),
  /** `?cam=spot_low` 的鏡頭前方（視線左右各 cameraClearHalfAngleRad 以內）這個半徑內不放擺設，免得擋住鏡頭。 */
  cameraClearRadiusM: ftToM(12),
  cameraClearHalfAngleRad: degToRad(50),

  /** 中央通道的半寬，以車位寬為單位：最靠近通道的假車位從這裡開始。 */
  aisleHalfWidthStalls: 1.5,
  /** B 列（背靠背兩列）的中線在車位中心後方多遠。 */
  islandBehindSpotM: ftToM(73),

  /** 背景車：左右、前後的隨機偏移，與停歪的角度上限。 */
  carJitterLateralM: ftToM(0.45),
  carJitterLengthwiseM: ftToM(0.7),
  carJitterHeadingRad: degToRad(2.5),
  /** 車頭朝外（倒車入庫）的比例。 */
  carReversedChance: 0.22,
  /** 背景車的車色（不含玩家車的藍）。 */
  carColors: [0xd9dadc, 0xa9adb3, 0x1c1d20, 0x4a4d52, 0x8e1a1c, 0x2f4a3a, 0xb9a98a, 0x6a2a22, 0xe8e4da],
  carRoughness: 0.36,
  /** 敞篷車看得到的座椅與內裝（皮革的棕色）。 */
  carUpholsteryColor: 0x5a3e2b,
  carMetalness: 0.45,
  /** 停放的車：隔著兩層深色玻璃看到的街景剩多少。 */
  carGlassTintColor: 0x8a9794,

  /** 路燈：桿高、桿半徑、燈臂長、燈殼大小（寬、厚、長）。 */
  lampHeightM: ftToM(22),
  lampPoleRadiusM: ftToM(0.3),
  lampArmLengthM: ftToM(6),
  lampHeadSizeM: { x: ftToM(1.5), y: ftToM(0.45), z: ftToM(3) },
  lampColor: 0x2c2f33,
  /** 路緣外的路燈離路緣內側多遠。 */
  lampOutsideCurbM: ftToM(2.5),
  /**
   * 燈殼底下的發光面：暖黃。走後製鏈的級別要亮過黃昏的泛光門檻（那個門檻在受夕陽的白車漆之上），
   * 燈才是畫面裡會發光的東西；直接畫到畫面上的級別沒有泛光，維持原本的亮度。
   */
  lampGlowColor: 0xffd49a,
  lampGlowIntensity: { hdr: 6.5, direct: 3.2 },
  /** 光錐（render/lightShaft.ts 的光柱）：頂端與地面的半徑；亮度沿光軸的分布見 lampCone。 */
  lampConeTopRadiusM: ftToM(0.8),
  lampConeBottomRadiusM: ftToM(13),
  lampConeColor: 0xffc98a,
  /** 光錐沿光軸的亮度：燈頭下方很快亮起來，往地面淡到 0；越張越稀（半徑的這個冪次）。 */
  lampCone: { riseFraction: 0.03, falloffExponent: 1, spreadExponent: 0.25 },
  /**
   * 光錐與光暈是加色混合。走後製鏈的級別加在色調映射之前（場景亮度），直接畫到畫面上的級別加在色調映射之後
   * （顯示亮度，同樣的數值看起來亮得多），所以兩邊各有自己的亮度。
   * 光錐的數值是黃昏（乾淨的空氣）的亮度；雨、雷雨、夜晚再乘上天氣的倍率（WeatherPreset.air.lampShaft）。
   */
  lampConeBrightness: { hdr: 0.12, direct: 0.035 },
  /** 直接加到畫面上的光錐要更橘：疊在灰色的天空上才不會變成冷白色。 */
  lampConeDirectColor: 0xffa85c,
  /** 地上的光暈（沒有真光源的燈才畫）：半徑與中心的亮度。 */
  lampPoolRadiusM: ftToM(14),
  lampPoolBrightness: { hdr: 0.32, direct: 0.085 },
  /** 真光源（SpotLight）：強度（燭光）、照射距離、半角、邊緣柔化。 */
  lampLightIntensity: 150,
  lampLightDistanceM: ftToM(75),
  lampLightAngleRad: degToRad(58),
  lampLightPenumbra: 0.85,

  /** 混凝土柱與柱頂的橫梁。 */
  pillarSizeM: { x: ftToM(1.6), y: ftToM(11), z: ftToM(1.6) },
  beamThicknessM: ftToM(1.1),
  concreteColor: 0x8f8b84,
  concreteRoughness: 0.92,

  /** 圍欄：離路緣內側的距離、立柱與橫桿的尺寸、橫桿的高度。 */
  fenceOutsideCurbM: ftToM(4),
  fencePostSizeM: { x: ftToM(0.3), y: ftToM(3.9), z: ftToM(0.3) },
  fenceRailThicknessM: ftToM(0.16),
  fenceRailHeightsM: [ftToM(1.7), ftToM(3.4)],
  fenceColor: 0x4b4f55,

  /** 背景建築：樓層高、窗的寬高與間距、亮著的窗的比例與顏色。 */
  buildingFloorHeightM: ftToM(11),
  buildingWindowSizeM: { x: ftToM(6.5), y: ftToM(4.6) },
  buildingWindowSpacingM: ftToM(11),
  buildingWindowLitChance: 0.36,
  buildingWindowLitColor: { r: 1.25, g: 0.9, b: 0.5 },
  buildingWindowDarkColor: { r: 0.045, g: 0.055, b: 0.075 },
  buildingColors: [0x6f6a66, 0x7d766c, 0x5b6068, 0x8a8178, 0x676e74, 0x756a62],
  buildingRoughness: 0.95,
  /** 太陽方位左右這個角度內不放會擋住太陽的建築（建築不投影，擋住太陽場地卻還亮著會穿幫）。 */
  buildingSunGapDeg: 15,

  /** 樹幹。葉色在 props/foliage.ts。 */
  trunkColor: 0x4a3a2c,

  /** 假車位的標線（沒有磨損著色器，顏色比目標車位的漆暗一點）。 */
  stallLineColor: 0xbdbbb0,
  stallLineHeightM: ftToM(0.02),

  /** 垃圾桶、交通錐、標誌、排水孔蓋的顏色。 */
  binColor: 0x2f4f3f,
  binLidColor: 0x25282c,
  /** 垃圾桶投入口（黑的開口）。 */
  binSlotColor: 0x0b0c0d,
  trafficConeColor: 0xe2571c,
  trafficConeStripeColor: 0xe9e6dc,
  trafficConeBaseColor: 0x1b1c1e,
  signPoleColor: 0x8b9096,
  signPlateColor: 0x1d4fa8,
  signMarkColor: 0xe9e9e4,
  drainColor: 0x26282b,

  /** 監視器（掛在路燈桿上）：離地高度與各部分的顏色。 */
  cameraMountHeightM: ftToM(13.5),
  cameraBracketColor: 0x3a3d42,
  cameraBodyColor: 0xd9dbd6,
  cameraLensColor: 0x101216,
} as const;

/**
 * 停放車輛每一款的配色表：[車色, 第二車色]（sRGB）。第二車色用在條紋之類的 accent 分區，沒有那個分區的車款用不到。
 * 轎車沿用原本的背景車車色（不含玩家車的藍）。
 */
export const PARKED_CAR_PAINTS: Readonly<Record<CarModelId, readonly (readonly [number, number])[]>> = {
  sedan: LOT_PROPS_CONFIG.carColors.map((color) => [color, color] as const),
  rally: [
    [0x1747b5, 0xd8dbe0],
    [0xe9eaec, 0x1747b5],
    [0xb81d24, 0xe9eaec],
    [0x23262b, 0xc9a23a],
    [0x8f969e, 0x1b1d20],
  ],
  widebody: [
    [0xf2b705, 0x111214],
    [0x2a2d33, 0xd23a1a],
    [0xd9480f, 0x111214],
    [0xe9eaec, 0x111214],
    [0x3b2a6e, 0x111214],
  ],
  fastback: [
    [0xedeae0, 0x1f4fa8],
    [0x9c1b1b, 0xf1efe8],
    [0x12301f, 0xc9a23a],
    [0x141518, 0xc9a23a],
    [0x1d3f9a, 0xf1efe8],
  ],
  roadster: [
    [0xf7c400, 0x15171a],
    [0xb3161b, 0x15171a],
    [0x0f3d2a, 0xb9a98a],
    [0xcfd3d8, 0x7a1f1f],
    [0x1a3a6b, 0xd8dbe0],
  ],
  // 全尺寸休旅車：都是深色，第一組是黑。
  suv: [
    [0x0b0c0e, 0x0b0c0e],
    [0x24272c, 0x24272c],
    [0x101c36, 0x101c36],
    [0x15281d, 0x15281d],
    [0x3a1218, 0x3a1218],
    [0x35322c, 0x35322c],
  ],
  // 多功能休旅車：淺色為主，第一組是銀。
  minivan: [
    [0xc3c7cc, 0xc3c7cc],
    [0xecebe6, 0xecebe6],
    [0xb9ad9a, 0xb9ad9a],
    [0x8fa0b3, 0x8fa0b3],
    [0x5b6068, 0x5b6068],
    [0x5e1b24, 0x5e1b24],
  ],
  // 家用房車與皮卡：路上最常見的顏色，白、銀、灰、黑佔多數，沒有鮮豔的跑車色。
  midsize: [
    [0xb4b8bc, 0xb4b8bc],
    [0xe6e7e8, 0xe6e7e8],
    [0x111214, 0x111214],
    [0x6b7076, 0x6b7076],
    [0x1c2838, 0x1c2838],
    [0x3a3e43, 0x3a3e43],
    [0xb0a48f, 0xb0a48f],
  ],
  pickup: [
    [0xe3e1da, 0xe3e1da],
    [0x3b3f45, 0x3b3f45],
    [0x131416, 0x131416],
    [0xe7e8e9, 0xe7e8e9],
    [0xaeb2b6, 0xaeb2b6],
    [0x5c1519, 0x5c1519],
    [0x1d2a3d, 0x1d2a3d],
  ],
  // 跨界休旅車與小掀背：美國路上最常見的車色（白、銀、灰、黑為主，加上暗藍、暗紅、灰綠）。
  crossover: [
    [0xeceded, 0xeceded],
    [0xb4b8bc, 0xb4b8bc],
    [0x6d7278, 0x6d7278],
    [0x2f3237, 0x2f3237],
    [0x0f1012, 0x0f1012],
    [0x1b2c47, 0x1b2c47],
    [0x561419, 0x561419],
  ],
  hatchback: [
    [0xbdc1c5, 0xbdc1c5],
    [0xe9e8e3, 0xe9e8e3],
    [0x5a5f66, 0x5a5f66],
    [0x121315, 0x121315],
    [0x20344f, 0x20344f],
    [0x611a1c, 0x611a1c],
    [0x59624f, 0x59624f],
  ],
  // 工程貨車與露營車：第二車色是車門上的字與腰線。4-2 用的是造景公司的第三組（綠）、送土的第四組（白）。
  landscaper: [
    [0x2f5d43, 0xe0dac6],
    [0xdedbd1, 0x2f5d43],
    [0x2a563c, 0xe0dac6],
    [0x33506b, 0xe0dac6],
  ],
  flatbed: [
    [0xd6d3c9, 0x7a4a28],
    [0x8f9aa1, 0x24313a],
    [0x2b3f5c, 0xe0ddd4],
    [0xdcd9cf, 0x6b3c1f],
  ],
  camper: [
    [0x30363c, 0xc2552c],
    [0x93a79a, 0xe4dfd2],
    [0xe2dccd, 0xb8622f],
    [0xcfc6b2, 0x2f6f73],
  ],
  van: [
    [0xe3dfd4, 0x0f6b5c],
    [0xcfd2d4, 0x8a2f3a],
    [0x2b3d4f, 0xe2ddcf],
    [0xe2d8c0, 0x27405e],
  ],
  // 衝浪客的老休旅車：第二車色是車頂那塊亮面的長板（車側的木紋板每台一樣，在模型裡）。
  surfer: [
    [0x5f8aa8, 0xe0c074],
    [0x8fae9c, 0x2fa39f],
    [0xddd5c0, 0xcf6a3a],
    [0xa84a30, 0x2c628c],
  ],
  // 日本當地的車。輕型車是柔和的雙色調，輕型卡車幾乎都是白的，計程車是深藍；第二車色是車門上的字、貨箱上的腰帶。
  keiwagon: [
    [0xe1e5e8, 0xe1e5e8],
    [0x7fa9bd, 0xe1e5e8],
    [0x15171a, 0x15171a],
    [0xd3c7aa, 0xe1e5e8],
    [0xc2a09a, 0xe1e5e8],
    [0x9db08c, 0xe1e5e8],
    [0x4b5058, 0x4b5058],
  ],
  keitruck: [
    [0xf1f1ec, 0x2f5d43],
    [0xe7e9e8, 0x27405e],
    [0xece7db, 0x27405e],
    [0x9fb0bd, 0xe9ebec],
  ],
  // 第二車色是車頂燈的白殼：關卡指定的車色都要列在這裡，不然燈殼會跟著車色走。
  jptaxi: [
    [0x10131f, 0xdcdcd4],
    [0xd99e1a, 0xdcdcd4],
    [0x1f4a3a, 0xdcdcd4],
    [0xe1e5e8, 0xdcdcd4],
  ],
  // 第二車色是車頭、車尾的亮黑飾板。
  boxvan: [
    [0xe1e5e8, 0x0e1012],
    [0x15171a, 0x0e1012],
    [0x3b1822, 0x0e1012],
    [0x8d9297, 0x0e1012],
    [0x1c2740, 0x0e1012],
  ],
  boxtruck: [
    // 便利商店的靛藍腰帶（字在 vehicle/truckLivery.ts）；底下的朱紅線在模型裡。
    [0xf3f3ef, 0x1f2d68],
    [0xe9ebec, 0x1f2d68],
    [0xf0ede4, 0x1f2d68],
    [0xe2e5e7, 0x1f2d68],
  ],
  bubble: [
    [0xa42a1e, 0xe9dfc4],
    [0xe6dcc0, 0xe6dcc0],
    [0x9dbccb, 0xe9dfc4],
    [0xa3c9b4, 0xe9dfc4],
  ],
  trike: [
    [0xc2d5b3, 0xd9b83f],
    [0xe6dcc0, 0xd9b83f],
    [0x9fbac8, 0xe9dfc4],
    [0xb88a3e, 0xe9dfc4],
  ],
  // 展示車：主角車自己的漆色（vehicle/hero/ 的 PAINTS，順序也一樣）；第二車色只有雙色的三門掀背有，是黑色的下半。
  show_liftback: [
    [0xeceae4, 0x0c0d0f],
    [0x900610, 0x0c0d0f],
  ],
  show_softtop: [
    [0xe0a800, 0xe0a800],
    [0x900610, 0x900610],
    [0x9a9da1, 0x9a9da1],
  ],
  show_gtcoupe: [
    [0x0a2f8c, 0x0a2f8c],
    [0x2a1238, 0x2a1238],
    [0xb5b9bb, 0xb5b9bb],
  ],
  show_hothatch: [
    [0xeceae4, 0xeceae4],
    [0xe0a90c, 0xe0a90c],
    [0x0b0c0e, 0x0b0c0e],
  ],
  show_turbosedan: [
    [0x900610, 0x900610],
    [0xeceae4, 0xeceae4],
    [0x0f3f9e, 0x0f3f9e],
  ],
  show_boxersedan: [
    [0x0b2f9e, 0x0b2f9e],
    [0xeceae4, 0xeceae4],
  ],
  show_keiroadster: [
    [0xe8ad00, 0xe8ad00],
    [0x900610, 0x900610],
    [0x9a9da1, 0x9a9da1],
  ],
};

/**
 * 玩家車頭燈照地（carHeadlights.ts）：地上的光斑（貼地的半透明面片）與不投影的真光源。
 * 用哪幾樣跟著畫質級別走（QUALITY_PRESETS 的 headlights）。位置都是車的本地座標：車頭朝 −Z、右側 +X。
 */
export const HEADLIGHT_CONFIG = {
  /** 暖白。 */
  color: 0xffe2b0,

  /** 光斑離地高度：比車位標線與輪胎痕高一點，不會共面閃爍。 */
  poolLiftM: ftToM(0.07),
  /** 車頭前方的光斑：兩盞燈各一瓣，離車越遠越寬、越淡。 */
  frontPool: {
    lengthM: ftToM(40),
    halfWidthM: ftToM(11),
    /** 兩瓣的中線離車身中線多遠。 */
    lobeOffsetM: ftToM(2.0),
    /** 每一瓣的寬度（高斯的 σ）：車頭處與最遠處。 */
    nearSpreadM: ftToM(1.1),
    farSpreadM: ftToM(6),
    /** 從車頭往前這麼遠才亮到最亮（燈在保險桿上，正下方照不到）。 */
    riseM: ftToM(3.5),
    /** 往遠處變淡的冪次；越大遠處越快變暗。 */
    falloffExponent: 1.4,
  },
  /**
   * 光斑最亮處的亮度（怎麼加上去見 carHeadlights.ts 的 poolBlending）。走後製鏈的級別加在色調映射之前（場景亮度），直接畫到畫面上的級別加在
   * 色調映射之後（顯示亮度，同樣的數值看起來亮得多），所以兩邊各有自己的亮度。
   */
  poolBrightness: { hdr: 0.55, direct: 0.2 },
  /** 有真光源時光斑只是補一點形狀，亮度乘上這個比例。 */
  poolWithLightScale: 0.5,

  /** 倒車燈在車尾後方地上的一小片冷白光：只有一瓣，比頭燈淡很多。 */
  reversePool: {
    lengthM: ftToM(11),
    halfWidthM: ftToM(5.5),
    lobeOffsetM: 0,
    nearSpreadM: ftToM(1.8),
    farSpreadM: ftToM(3.2),
    riseM: ftToM(2),
    falloffExponent: 1.5,
  },
  reverseColor: 0xe9efff,
  reverseBrightness: { hdr: 0.16, direct: 0.06 },

  /**
   * 真光源（SpotLight，不投影）：全部加起來的強度（燭光；兩盞時各一半）、照射距離、光錐的半角（包得住配光就好）、
   * 邊緣柔化、隨距離衰減的冪次（低於物理的 2：車燈的配光本來就把光往遠處送，近處才不會有一團過亮的熱點）。
   */
  lightIntensity: 26,
  lightDistanceM: ftToM(80),
  /** 前面有牆或前車：光過了它多遠才全暗（three 的光越接近這個距離越暗，牆本身要照得亮）；比 lightFullM 近就照比例調暗，不會照成一團白；光慢多少秒跟上。 */
  lightPastWallM: ftToM(6),
  lightFullM: ftToM(24),
  reachSeconds: 0.15,
  lightAngleRad: degToRad(38),
  lightPenumbra: 0.3,
  lightDecay: 0.5,
  /** 光源比燈殼高（低角度掠射只照得亮車頭前面一小塊），並在車頭前緣之前這麼遠，光錐裡沒有自己的車身。 */
  lightHeightM: ftToM(3.4),
  lightAheadOfNoseM: ftToM(0.3),
  /**
   * 近光燈的配光（vehicle/lowBeam.ts）：光軸是水平的，哪裡亮由這些角度決定。截止線以上幾乎沒有光，
   * 所以不會越過籬笆照到後面的房子（這盞燈不投影，擋不住）。
   */
  lowBeam: {
    textureSize: 256,
    /** 截止線比燈的水平線高多少：左半邊、右半邊，中間在這個角度內斜上去；上下各這麼寬是漸層。 */
    cutoffLeftDeg: -1,
    cutoffRightDeg: 0.6,
    kinkDeg: 5,
    cutoffSoftnessDeg: 1.1,
    /** 左右方向：中間一束加兩側鋪開的光（高斯的 σ）。 */
    centerShare: 0.55,
    centerSpreadDeg: 11,
    wideSpreadDeg: 22,
    /** 截止線往下，越靠近車頭越暗。 */
    downSpreadDeg: 20,
    /** 截止線以上的散光。 */
    strayLight: 0.04,
    straySpreadDeg: 9,
  },

  /**
   * 光斑打在路緣上（vehicle/headlightCurbs.ts）：路緣石、車擋、人行道比貼地的光斑高，會把光斑切掉；
   * 在它們的頂面與朝著車的立面補上同樣亮度的貼片。
   */
  raisedSurfaces: {
    /** 比這個高度矮的東西才補（再高的是牆，車燈照牆是另一回事；有真光源的級別由 SpotLight 照）。 */
    maxHeightM: ftToM(1.5),
    /** 貼片的格子大小：亮度存在頂點上，格子要與貼地光斑的格子（約 0.8 ft）差不多細，才跟得上兩瓣光的形狀。 */
    cellM: ftToM(0.8),
    /** 貼片比路緣的面高出（立面是往外）多少，不共面。 */
    liftM: ftToM(0.02),
    /** 貼片數的上限（緩衝區的大小）；整片光斑都落在人行道上也夠用。 */
    maxPatches: 3600,
  },

  /**
   * 光柱（render/lightShaft.ts）：有水氣的天氣（雨、雷雨、夜晚）裡，頭燈在空氣中打出來的那道光。
   * 從燈殼的高度往前、略往下；兩道（low 是車頭中央一道寬的）。亮度再乘上天氣的倍率
   * （WeatherPreset.air.headlightShaft；0 = 乾淨的空氣，不建立）。
   */
  shaft: {
    /** 光源端在車頭前緣之前多遠；高度與左右的位置是這台車燈殼的。 */
    aheadOfNoseM: ftToM(0.1),
    /** 光軸往下俯的角度：光柱的下緣在車頭前方十幾英尺碰到地面，接上地上的光斑。 */
    pitchDownRad: degToRad(2.5),
    /** 一道光柱的形狀：燈殼處與最遠處的半徑、長度、沿光軸的亮度。 */
    beam: {
      nearRadiusM: ftToM(0.45),
      farRadiusM: ftToM(4.6),
      lengthM: ftToM(36),
      riseFraction: 0.03,
      falloffExponent: 1.6,
      spreadExponent: 0.5,
    },
    /** 只有一道時（low）：光源端與遠端都放寬成這個倍數，蓋住兩盞燈。 */
    singleBeamWidthScale: 1.7,
    /** 最亮處加到畫面上的量（走後製鏈／直接畫到畫面上），還要乘上天氣的倍率。 */
    brightness: { hdr: 0.3, direct: 0.075 },
  },
} as const;

/**
 * 光柱（render/lightShaft.ts）共用的數值：路燈的光錐與車頭燈的光柱都用同一個著色器。
 */
export const LIGHT_SHAFT_CONFIG = {
  /** 圓錐沿光軸切成幾段（頂點只用來定形狀，亮度是每個像素算的，不必多）。 */
  heightSegments: 2,
  /** 邊緣的柔和度：亮度 ∝（弦長 ÷ 這一處的直徑）的這個冪次。1 = 照實（邊緣收得很急）；越大邊緣越柔。 */
  edgeExponent: 2.2,
  /** 順著光軸看（俯視路燈、從車後看頭燈）弦長比直徑長得多；亮度最多算到「橫著看正中間」的這個倍數，不洗白。 */
  maxThickness: 1.25,
  /**
   * 光柱的表面離鏡頭這麼近以內完全不畫、到這麼遠才是全亮：鏡頭穿進光柱的瞬間不會整片跳掉，
   * 貼在鏡頭旁邊的那一盞（近看只是一大片沒有形狀的亮面）也跟著淡。
   */
  cameraFadeNearM: ftToM(1.5),
  cameraFadeFarM: ftToM(34),
  /** 前面這麼近就有牆或前車：光柱短得只剩一小截，整道淡掉；遠到第二個值才是全亮。 */
  reachFadeM: [ftToM(6), ftToM(20)],
  /** 遠處的光柱被線性遠霧吃掉的比例（1 = 到霧的遠端完全看不見）。 */
  fogFade: 0.85,
  /** 霧氣流動的噪聲：亮度上下的幅度（0–1）、一格的大小、流動的速度（世界座標，公尺／秒）。 */
  noiseAmount: 0.3,
  noiseCellM: ftToM(4.5),
  noiseDriftMps: { x: 0.35, y: -0.5, z: 0.15 },
  /** 視線與圓錐斜面幾乎平行時，二次式退化；係數的絕對值小於這個值就當成平行。 */
  parallelEpsilon: 1e-5,
} as const;

/**
 * 倒車輪胎痕（effects/tireMarks.ts）：只在倒車時，沿左右後輪的軌跡留下一段一段貼地的深色痕。
 * 純視覺，沒有碰撞；段數上限與壽命跟著畫質級別走（QUALITY_PRESETS 的 tireMarks）。
 */
export const TIRE_MARK_CONFIG = {
  /** 痕寬：略小於胎寬（0.75 ft）。 */
  widthM: ftToM(0.55),
  /** 後輪每走這麼遠留下一段。 */
  segmentLengthM: ftToM(0.9),
  /** 離地高度：比地面高一點、比假車位與目標車位的標線（0.02、0.03 ft）低，痕穿過標線時被標線蓋住。 */
  liftM: ftToM(0.012),
  /** 橡膠的深灰，以及剛留下時的不透明度（克制：比標線的對比低得多）。 */
  color: 0x0c0c0d,
  opacity: 0.4,
  /** 壽命過了這個比例之後開始淡出，到壽命結束完全消失。 */
  fadeStartFraction: 0.5,
  /** 一次更新裡沿車頭方向倒退超過這麼遠才算在倒車（濾掉浮點誤差）。 */
  minReverseStepM: 1e-5,
  /** 一次更新的位移超過這麼遠當作瞬移（重來），不留痕。 */
  teleportStepM: ftToM(6.5),
} as const;

/**
 * 灰塵與落葉（effects/dust.ts、effects/leaves.ts）。純視覺，數量跟著畫質級別走（QUALITY_PRESETS 的 particles）。
 * 落葉避開起點到車位的通路、目標車位與 `?cam=spot_low` 的鏡頭前方（與場地擺設同一份禁區）。
 */
export const PARTICLE_CONFIG = {
  /** 弱風吹去的方向（heading 約定：0 = 北，順時針為正）。 */
  windHeadingDeg: 118,

  leaf: {
    /** 葉片長度的範圍。 */
    minSizeM: ftToM(0.6),
    maxSizeM: ftToM(0.95),
    /** 黃昏下的枯葉色。 */
    colors: [0xb5651d, 0xc9922e, 0x8a4b23, 0x9c8a3a, 0xa3441e],
    roughness: 0.85,
    /** 一片葉子從落下到被吹走的一輪有多久（秒）。 */
    minCycleS: 32,
    maxCycleS: 58,
    /** 一輪裡：開頭這個比例在落下，結尾這個比例被風捲走；中間分成幾次「停著 → 被吹一小段」。 */
    fallFraction: 0.1,
    blowFraction: 0.08,
    minHops: 2,
    maxHops: 4,
    /** 每一小段裡停在地上的比例。 */
    restFraction: 0.72,
    /** 從多高落下、飄落時左右擺動的幅度。 */
    fallHeightM: ftToM(7),
    swayM: ftToM(0.6),
    /** 被吹一小段：順風走多遠、離地多高。 */
    minHopLengthM: ftToM(3),
    maxHopLengthM: ftToM(7),
    hopHeightM: ftToM(0.7),
    /** 最後被風捲走：順風走多遠、升到多高（同時縮小到消失）。 */
    blowLengthM: ftToM(9),
    blowHeightM: ftToM(4),
    /** 停在地上時離地多高（不與地面共面）、葉面傾斜多少。 */
    restLiftM: ftToM(0.05),
    restTiltRad: degToRad(7),
    /** 離路緣內側至少這麼遠。 */
    curbMarginM: ftToM(2),
  },

  dust: {
    /**
     * 受黃昏光的塵土色（比柏油亮、偏暖，在陰影裡的地面上也分得出來），以及一顆粒子最濃時的不透明度：
     * 單顆仍是半透明的薄霧，幾顆疊在後輪旁才是一團看得出來的揚塵，蓋不住標線。
     */
    color: 0xcfbfa3,
    opacity: 0.34,
    /** 粒子的直徑：剛揚起與消失前。 */
    startSizeM: ftToM(1.3),
    endSizeM: ftToM(3.8),
    /** 壽命（秒）的範圍。 */
    minLifetimeS: 1.1,
    maxLifetimeS: 2.0,
    /** 車速低於這個值不揚塵。 */
    minSpeedMps: mphToMps(0.6),
    /** 每走 1 公尺揚起的粒子數 = 粒子上限 × 這個比例（上限小的級別揚得少，粒子不會還沒淡掉就被蓋掉）。 */
    emitPerMeterPerCapacity: 0.07,
    /** 起步（車速低於 launchSpeedMps）時多揚幾倍；方向盤打到底時再多幾倍。 */
    launchBoost: 2.2,
    launchSpeedMps: mphToMps(5),
    steerBoost: 1.2,
    /** 揚起的位置：後輪著地點附近，離地這麼高以內、前後左右這麼遠以內。 */
    spawnHeightM: ftToM(0.5),
    spawnSpreadM: ftToM(0.7),
    /** 初速：往上、往外側、往車行進的反方向（最後一項是車速的比例，有上限）。 */
    riseSpeedMps: 0.45,
    outwardSpeedMps: 0.6,
    trailSpeedFraction: 0.18,
    maxTrailSpeedMps: 0.9,
    /** 速度每秒剩下的比例（空氣阻力）。 */
    dragPerSecond: 0.25,
    /** 貼圖（程式裡畫的柔邊圓點）的邊長。 */
    spriteSizePx: 32,
    /** 一次更新的位移超過這麼遠當作瞬移，不揚塵。 */
    teleportStepM: ftToM(6.5),
  },
} as const;
