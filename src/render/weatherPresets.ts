// 每種天氣的數值表：天空、太陽（夜晚是月亮）、霧、半球補光、地面的潮濕與積水、雨量、閃電（閃光＋電弧）、路燈開關、
// 空氣（貼地的霧氣與光柱的亮度）、倒車輔助小畫面的暗部增益。地下車庫的日光燈（garage）也是其中一筆。
// 雷雨以外的照 1-1 的做法調過（surroundings、weatherQuality）；雷雨現在沒有關卡用，只有 `?weather=storm` 看得到，還是原來的數值。展示台的光是 SKY_CONFIG／SUN_CONFIG／FOG_CONFIG／HEMISPHERE_LIGHT_CONFIG，不跟著這裡變。
// 只有「有沒有貼地霧氣」會換霧的著色器片段（render/heightFog.ts：雨、雷雨與晚上才換，其餘用 three 原本的）。
import type { Scene } from 'three';
import type { WeatherId } from '../core/weather';
import { ftToM } from '../core/units';
import type { SitePlan } from '../sites/sitePlan';
import type { BloomSettings, QualityLevel, QualitySettings } from './quality';
import {
  FOG_CONFIG,
  GROUND_CONFIG,
  SKY_CONFIG,
  SUN_CONFIG,
  TONE_LOOK_CONFIG,
} from './renderConfig';

/** 天空（three 的程序化 Sky）的參數；意義同 SKY_CONFIG。 */
export interface SkyPreset {
  readonly turbidity: number;
  readonly rayleigh: number;
  readonly mieCoefficient: number;
  readonly mieDirectionalG: number;
  readonly cloudCoverage: number;
  readonly cloudDensity: number;
  readonly cloudElevation: number;
  readonly cloudScale: number;
  /** 雲有細絲般的邊、背光的那一面比較暗；不給 = three 原本平滑的雲。 */
  readonly fineClouds?: boolean;
  /** 背景裡太陽（夜晚當月亮）圓盤的亮度倍率。 */
  readonly sunDiscIntensity: number;
  /** 天空亮度的倍率（穹頂）。 */
  readonly intensity: number;
  /** 環境光（反射＋補光）的倍率。 */
  readonly environmentIntensity: number;
  /**
   * 陰天的雲層：整片天空蓋上霧色的不透明度（0 = 沒有，只有地平線的霾；1 = 整片都是霧色）。
   * Preetham 天空畫不出陰天，用這一層把天空壓成灰的。
   */
  readonly overcast: number;
  /** 晚霞：地平線上面的一圈橘色，朝太陽的那一面最亮、也最高；不給 = 沒有。 */
  readonly afterglow?: AfterglowPreset;
}

/** 晚霞的顏色（朝太陽、背太陽）與最高到幾度。 */
export interface AfterglowPreset {
  readonly sunward: number;
  readonly opposite: number;
  readonly topDeg: number;
}

/** 主光：太陽，夜晚是月亮。方位用 heading 約定（0 = 北，順時針為正）。 */
export interface SunPreset {
  readonly color: number;
  readonly intensity: number;
  readonly azimuthDeg: number;
  readonly elevationDeg: number;
  /** 影子多深（0–1）；不給 = 1。下雨時光從整片天空來，影子很淡。 */
  readonly shadow?: number;
}

/** 霧與地平線的霾；意義同 FOG_CONFIG。 */
export interface FogPreset {
  readonly color: number;
  readonly nearM: number;
  readonly farM: number;
  /** 環境貼圖下半球的顏色（地面的反彈色）。 */
  readonly groundColor: number;
}

/** 半球補光；意義同 HEMISPHERE_LIGHT_CONFIG。 */
export interface HemispherePreset {
  readonly skyColor: number;
  readonly groundColor: number;
  readonly intensity: number;
}

/** 地面的潮濕與積水：潮濕噪聲超過門檻的地方才濕；門檻越低濕的面積越大。 */
export interface GroundWetnessPreset {
  readonly wetStart: number;
  readonly wetEnd: number;
  readonly wetDarken: number;
  readonly wetRoughness: number;
  readonly puddleStart: number;
  readonly puddleEnd: number;
  readonly puddleRoughness: number;
  /** 油漬的粗糙度：比柏油（GROUND_CONFIG.roughness）低就帶一點油光。 */
  readonly stainRoughness: number;
  /**
   * 沒有潮濕著色器的畫質級別（low）用的替代：整片地面的底色乘上 colorScale、粗糙度換成 roughness。
   * null = 不動（乾的天氣，以及黃昏）。
   */
  readonly fallback: { readonly colorScale: number; readonly roughness: number } | null;
  /**
   * 濕地與積水的倒影強度（0–1）：0 = 沒有（乾的天氣與黃昏：地面的著色器一個字都不變，也不多畫倒影那一遍）；
   * 大於 0 = 濕與積水的地方依 GROUND_REFLECTION_CONFIG 的反射率映出天空，畫質夠的級別再映出車、燈與建築。
   */
  readonly reflection: number;
  /**
   * 濕柏油上那層水膜的反光：正視、貼地看、倒影沿畫面拉多長，粒料一顆一顆的反光有多亮（畫得起的級別才有），
   * 積水的漣漪是平常的幾倍。不給 = GROUND_REFLECTION_CONFIG 的 wet*，沒有粒料的反光。
   */
  readonly film?: {
    readonly reflectance: number;
    readonly grazing: number;
    readonly streak: number;
    readonly glints: number;
    readonly ripples: number;
  };
}

/**
 * 空氣：貼地的霧氣（高度霧，render/heightFog.ts）與光在空氣裡散射出來的程度（光柱，render/lightShaft.ts）。
 * 雨、雷雨、晚上才有；晴天、黃昏、雨後的空氣是乾淨的（只有原本那一層很淡的遠霧）。
 */
export interface AirPreset {
  /** 貼地霧氣在地面的濃度（每公尺的消光量）；0 = 沒有，霧就是原本的線性遠霧，一個像素都不變。 */
  readonly mistDensityPerM: number;
  /** 霧氣濃度每升高這麼多就剩下 1/e：越小越貼地。 */
  readonly mistHeightM: number;
  /** 路燈光錐的亮度倍率（1 = 黃昏的亮度）。雨裡散射強，光錐比乾的夜晚明顯。 */
  readonly lampShaft: number;
  /** 頭燈光柱的亮度倍率；0 = 不畫（乾淨的空氣裡看不到車燈的光柱）。 */
  readonly headlightShaft: number;
}

/** 倒車輔助層小畫面（後視鏡、倒後鏡頭、鳥瞰）的暗部增益：夜裡把暗處抬亮，白天不動。只影響小畫面，不影響主畫面。 */
export interface AssistViewPreset {
  /** 最暗處的亮度乘上這個倍數（場景線性亮度，色調映射之前）；1 = 不動。 */
  readonly darkGain: number;
  /** 抬亮後的暗部最多到這個亮度；比它亮的地方（路燈、車燈、受光的牆）維持原樣。 */
  readonly kneeLuma: number;
}

/**
 * 色調分級，接在 AgX 色調映射之後（數值在顯示線性空間）；意義同 TONE_LOOK_CONFIG。
 * 併在色調映射的函式裡（renderer.ts），每個畫質級別都有、不花額外的全螢幕濾鏡。
 */
export interface ToneLookPreset {
  /** 暗部加上的顏色（線性 RGB）；越暗加越多。 */
  readonly shadowLift: { readonly r: number; readonly g: number; readonly b: number };
  /** 亮部乘上的顏色（線性 RGB 倍率）。 */
  readonly highlightTint: { readonly r: number; readonly g: number; readonly b: number };
  /** 飽和度（1 = 不變）。 */
  readonly saturation: number;
  /** 對比：以 contrastPivot 為支點的冪次（1 = 不變）。 */
  readonly contrast: number;
  readonly contrastPivot: number;
}

/**
 * 後製與路燈在這種天氣的倍率。泛光的門檻是場景線性亮度：有太陽的天氣，受光的淺色車漆本身就有 1–3，
 * 門檻要拉高到它之上，只留燈殼、太陽的反光；沒有太陽的天氣（雨、雷雨、夜晚）維持級別原本的門檻。
 */
export interface PostPreset {
  /** 泛光門檻的倍率（乘在畫質級別的 bloom.threshold 上）。 */
  readonly bloomThresholdScale: number;
  /** 泛光強度的倍率（乘在畫質級別的 bloom.strength 上）。 */
  readonly bloomStrengthScale: number;
  /** 路燈真光源（SpotLight）與地上光暈的亮度倍率：黃昏還有太陽，路燈再全亮會把燈下的淺色車照到過曝。 */
  readonly lampLightScale: number;
  /** 路燈燈頭的鏡頭光暈有多強（render/lensFlare.ts）。有太陽的天氣是 0：只有太陽起光暈。 */
  readonly lampFlare: number;
  /** 太陽自己的鏡頭光暈有多強（0 = 沒有：陰天、夜晚看不到太陽）。 */
  readonly sunFlare: number;
}

/** 四周的反光：站在場地裡拍一次真的店面、樹與地面當環境光（render/localReflection.ts），陰影裡的補光就來自它們。 */
export interface SurroundingsPreset {
  /** 拍的時候天空的顏色先乘上這個（線性 RGB）：藍色收一點，陰影裡才不會藍得像打了色光。 */
  readonly skyTint: readonly [number, number, number];
  /** 半球補光剩下的比例。 */
  readonly fill: number;
}

/** 一種天氣的全部數值。 */
export interface WeatherPreset {
  readonly sky: SkyPreset;
  readonly sun: SunPreset;
  readonly fog: FogPreset;
  readonly hemisphere: HemispherePreset;
  readonly ground: GroundWetnessPreset;
  /** 雨量：雨絲數 = 這個畫質級別的上限 × 這個比例；0 = 不下雨。下雨時不揚灰塵、不飄落葉。 */
  readonly rain: number;
  /** 下雪（effects/snow.ts）；不給 = 沒有。也不揚灰塵、不飄落葉。 */
  readonly snow?: true;
  /** 有沒有閃電（閃光＋電弧）。 */
  readonly lightning: boolean;
  /** 路燈亮不亮（白天不亮）。 */
  readonly lampsOn: boolean;
  /** 建築、金屬、人行道（材質庫的表面）有多濕（0 乾、1 正在下大雨）：顏色變深、反光變亮、雨痕更明顯。 */
  readonly surfaceWetness: number;
  /** 貼地霧氣與光柱。 */
  readonly air: AirPreset;
  /** 倒車輔助層小畫面的暗部增益。 */
  readonly assistView: AssistViewPreset;
  /** 泛光與路燈亮度的倍率。 */
  readonly post: PostPreset;
  /** 這種天氣的色調分級。 */
  readonly look: ToneLookPreset;
  /** 目標車位發光標記的濃度：白天淡一點，看得到底下的柏油與標線。 */
  readonly spotGlow: number;
  /** null = 還沒照 1-1 調過的天氣：環境光只有天空，後製也照畫質級別原本的（weatherQuality）。 */
  readonly surroundings: SurroundingsPreset | null;
}

/** 乾淨的空氣：沒有貼地霧氣、沒有頭燈光柱；路燈光錐是基準亮度。 */
const CLEAR_AIR: AirPreset = { mistDensityPerM: 0, mistHeightM: 1, lampShaft: 1, headlightShaft: 0 };

/** 白天與黃昏：小畫面不必抬亮。 */
const NO_ASSIST_GAIN: AssistViewPreset = { darkGain: 1, kneeLuma: 0.3 };

/** 沒有太陽的天氣（雨、雷雨、夜晚）：泛光照畫質級別的數值，路燈全亮。 */
const LAMP_LIT_POST: PostPreset = {
  bloomThresholdScale: 1,
  bloomStrengthScale: 1,
  lampLightScale: 1,
  lampFlare: 1,
  sunFlare: 0,
};

/** 白天（晴天、雨後）：門檻拉到受太陽光的白車漆之上，只有太陽在車漆、積水上的反光會發光；路燈本來就不亮。 */
const DAYLIGHT_POST: PostPreset = {
  bloomThresholdScale: 2.5,
  bloomStrengthScale: 0.8,
  lampLightScale: 1,
  lampFlare: 0,
  sunFlare: 1,
};

/** 白天（晴天）：比黃昏中性，亮部只留一點暖色，暗部不染色，飽和度低一點、對比高一點。 */
const DAYLIGHT_LOOK: ToneLookPreset = {
  shadowLift: { r: 0, g: 0, b: 0 },
  highlightTint: { r: 1, g: 0.975, b: 0.93 },
  saturation: 1.16,
  contrast: 1.16,
  contrastPivot: TONE_LOOK_CONFIG.contrastPivot,
};

/**
 * 雨與雷雨：顏色淡一點、暗部抬一點灰藍（雨幕裡沒有純黑），亮部不染暖色，對比放軟。
 * 幅度要小：飽和度再低，車位的琥珀色標記與車漆就褪成一片灰，畫面發悶。
 */
const RAIN_LOOK: ToneLookPreset = {
  shadowLift: { r: 0.002, g: 0.004, b: 0.008 },
  highlightTint: { r: 0.985, g: 0.99, b: 1.0 },
  saturation: 1.18,
  contrast: 1.07,
  contrastPivot: TONE_LOOK_CONFIG.contrastPivot,
};

/** 黃昏：太陽很低、金黃，影子長；天空從地平線的蜜桃色往上變成淡藍，陰影裡靠天光補得到細節；路燈剛亮。 */
const DUSK: WeatherPreset = {
  sky: {
    ...SKY_CONFIG,
    turbidity: 2,
    rayleigh: 2.2,
    // 太陽四周的光暈收得很小：太陽在畫面裡時不會洗白半片天。
    mieCoefficient: 0.0012,
    mieDirectionalG: 0.955,
    cloudCoverage: 0.45,
    fineClouds: true,
    sunDiscIntensity: 0.002,
    environmentIntensity: 0.6,
    overcast: 0,
  },
  sun: { color: 0xffb37c, intensity: 4.4, azimuthDeg: SUN_CONFIG.azimuthDeg, elevationDeg: 12 },
  fog: { ...FOG_CONFIG, color: 0xd0a790 },
  hemisphere: { skyColor: 0xc4c2cc, groundColor: 0x8a705c, intensity: 0.45 },
  // 油漬不帶油光：迎著低太陽看，帶油光的會比旁邊的柏油亮，變成一塊淺色的斑。
  ground: { ...GROUND_CONFIG, stainRoughness: GROUND_CONFIG.roughness, fallback: null, reflection: 0 },
  rain: 0,
  lightning: false,
  lampsOn: true,
  surfaceWetness: 0,
  air: CLEAR_AIR,
  assistView: NO_ASSIST_GAIN,
  // 門檻放在受光的白車漆與燈殼（HDR 亮度約 4.6）之間；路燈只開一半。
  post: {
    bloomThresholdScale: 2,
    bloomStrengthScale: 0.9,
    lampLightScale: 0.5,
    lampFlare: 0,
    sunFlare: 1,
  },
  look: {
    shadowLift: { r: 0, g: 0.001, b: 0.003 },
    highlightTint: { r: 1, g: 0.965, b: 0.9 },
    saturation: 1.16,
    contrast: 1.12,
    contrastPivot: TONE_LOOK_CONFIG.contrastPivot,
  },
  spotGlow: 0.75,
  // 天光比畫面上看到的天空亮：陰影裡的柏油才不會黑成一片。
  surroundings: { skyTint: [1.95, 1.8, 1.55], fill: 0.3 },
};

/** 黃昏的晚霞：太陽那一面橘色，對面是粉的。 */
const AFTERGLOW: AfterglowPreset = { sunward: 0xff9a46, opposite: 0xf59f80, topDeg: 40 };

/** 門檻放在噪聲值域（0–1）之外：整片都不濕。 */
const DRY_GROUND: GroundWetnessPreset = {
  ...DUSK.ground,
  stainRoughness: GROUND_CONFIG.stainRoughness,
  wetStart: 2,
  wetEnd: 3,
  puddleStart: 2,
  puddleEnd: 3,
};

/** 下雨中的地面：全面潮濕，低窪處成片積水。 */
const RAINY_GROUND: GroundWetnessPreset = {
  wetStart: -0.3,
  wetEnd: 0.05,
  wetDarken: 0.42,
  wetRoughness: 0.42,
  puddleStart: 0.46,
  puddleEnd: 0.56,
  puddleRoughness: 0.08,
  stainRoughness: GROUND_CONFIG.stainRoughness,
  fallback: { colorScale: 0.62, roughness: 0.45 },
  reflection: 1,
};

/** 陰雨的天空：整片灰雲，看不到太陽圓盤。 */
const RAIN_SKY: SkyPreset = {
  ...SKY_CONFIG,
  turbidity: 10,
  rayleigh: 1,
  cloudCoverage: 0.9,
  cloudDensity: 0.8,
  sunDiscIntensity: 0,
  intensity: 0.2,
  environmentIntensity: 0.3,
  overcast: 0.94,
};

/** 夜晚偏冷：暗部往藍抬多一點，亮部不染暖色（路燈本身已經是暖的），對比略高讓燈下與暗處分得開。 */
const NIGHT_LOOK: ToneLookPreset = {
  shadowLift: { r: 0.0, g: 0.003, b: 0.011 },
  highlightTint: { r: 0.985, g: 0.99, b: 1.0 },
  saturation: 1.25,
  contrast: 1.14,
  contrastPivot: TONE_LOOK_CONFIG.contrastPivot,
};

/** 雨夜：暗部是中性的黑（沒有月光的藍），亮的地方才跳得出來。 */
const RAIN_NIGHT_LOOK: ToneLookPreset = {
  shadowLift: { r: 0.0012, g: 0.0016, b: 0.0026 },
  highlightTint: { r: 1, g: 0.985, b: 0.96 },
  saturation: 1.14,
  contrast: 1.1,
  contrastPivot: TONE_LOOK_CONFIG.contrastPivot,
};

export const WEATHER_PRESETS: Readonly<Record<WeatherId, WeatherPreset>> = {
  // 晴天：強而暖的下午太陽、弱而中性的天光、藍天、細絲般的雲、遠而淡的霧、乾地、路燈不亮。
  clear: {
    sky: {
      ...SKY_CONFIG,
      turbidity: 2,
      rayleigh: 1.1,
      cloudCoverage: 0.22,
      fineClouds: true,
      sunDiscIntensity: 0.002,
      intensity: 0.3,
      environmentIntensity: 0.26,
      overcast: 0,
    },
    sun: { color: 0xffe9c6, intensity: 4.7, azimuthDeg: -38, elevationDeg: 36 },
    fog: { color: 0xa9bfd6, nearM: ftToM(260), farM: ftToM(1400), groundColor: 0x4a4744 },
    hemisphere: { skyColor: 0xe6e4e0, groundColor: 0x8d7f6c, intensity: 0.36 },
    ground: DRY_GROUND,
    rain: 0,
    lightning: false,
    lampsOn: false,
    surfaceWetness: 0,
    air: CLEAR_AIR,
    assistView: NO_ASSIST_GAIN,
    post: DAYLIGHT_POST,
    look: DAYLIGHT_LOOK,
    spotGlow: 0.6,
    surroundings: { skyTint: [1.1, 1, 0.74], fill: 0.25 },
  },
  dusk: DUSK,
  // 雨天：灰雲蓋滿、太陽很弱偏冷、近而灰的霧、全面潮濕＋積水、雨絲、路燈亮。
  rain: {
    sky: RAIN_SKY,
    sun: { color: 0xc3ccd8, intensity: 0.9, azimuthDeg: -32, elevationDeg: 40, shadow: 0.3 },
    fog: { color: 0x838a90, nearM: ftToM(80), farM: ftToM(460), groundColor: 0x30343a },
    hemisphere: { skyColor: 0xa9b6c6, groundColor: 0x4c4f55, intensity: 0.75 },
    ground: { ...RAINY_GROUND, fallback: { colorScale: 0.45, roughness: 0.3 }, film: { reflectance: 0.05, grazing: 0.85, streak: 0.18, glints: 4, ripples: 3 } },
    rain: 0.6,
    lightning: false,
    lampsOn: true,
    surfaceWetness: 0.85,
    // 雨幕：貼地一層水氣，路燈與車燈在雨裡打出看得見的光柱。
    air: { mistDensityPerM: 0.009, mistHeightM: ftToM(13), lampShaft: 3.1, headlightShaft: 1.2 },
    assistView: { darkGain: 1.5, kneeLuma: 0.3 },
    post: LAMP_LIT_POST,
    look: { ...RAIN_LOOK, contrast: 1.16 },
    spotGlow: 0.75,
    surroundings: { skyTint: [1.05, 1.02, 0.98], fill: 0.4 },
  },
  // 雨後：雲散了一半、斜而暖的太陽、大片潮濕的柏油與積水（映出天空、車與店面）、路燈不亮。
  wet: {
    sky: {
      ...SKY_CONFIG,
      turbidity: 2.5,
      rayleigh: 1.5,
      mieCoefficient: 0.0015,
      mieDirectionalG: 0.94,
      cloudCoverage: 0.68,
      cloudDensity: 0.85,
      fineClouds: true,
      sunDiscIntensity: 0.003,
      intensity: 0.3,
      environmentIntensity: 0.42,
      overcast: 0.05,
    },
    sun: { color: 0xffdcae, intensity: 4.6, azimuthDeg: -32, elevationDeg: 24 },
    fog: { color: 0xa8b0b6, nearM: ftToM(160), farM: ftToM(850), groundColor: 0x3a3b3d },
    hemisphere: { skyColor: 0xb7c8e2, groundColor: 0x5d5850, intensity: 0.4 },
    ground: {
      wetStart: 0.05,
      wetEnd: 0.35,
      wetDarken: 0.45,
      wetRoughness: 0.28,
      puddleStart: 0.47,
      puddleEnd: 0.55,
      puddleRoughness: 0.05,
      stainRoughness: GROUND_CONFIG.stainRoughness,
      fallback: { colorScale: 0.74, roughness: 0.78 },
      reflection: 1,
    },
    rain: 0,
    lightning: false,
    lampsOn: false,
    surfaceWetness: 0.8,
    air: CLEAR_AIR,
    assistView: NO_ASSIST_GAIN,
    post: DAYLIGHT_POST,
    look: { ...DAYLIGHT_LOOK, contrast: 1.14 },
    spotGlow: 0.6,
    surroundings: { skyTint: [1.1, 1.02, 0.86], fill: 0.3 },
  },
  // 雷雨：比雨天更暗、霧更近、雨更密，加上閃光。
  storm: {
    sky: { ...RAIN_SKY, intensity: 0.11, environmentIntensity: 0.17, overcast: 0.93 },
    sun: { color: 0xaab4c4, intensity: 0.4, azimuthDeg: -32, elevationDeg: 40 },
    fog: { color: 0x474e58, nearM: ftToM(35), farM: ftToM(240), groundColor: 0x1e2126 },
    hemisphere: { skyColor: 0x8794a8, groundColor: 0x33363c, intensity: 0.5 },
    ground: RAINY_GROUND,
    rain: 1,
    lightning: true,
    lampsOn: true,
    surfaceWetness: 1,
    // 比雨天更濃、更厚的水氣；光柱最明顯。
    air: { mistDensityPerM: 0.03, mistHeightM: ftToM(16), lampShaft: 3.6, headlightShaft: 1.4 },
    assistView: { darkGain: 2.6, kneeLuma: 0.3 },
    post: LAMP_LIT_POST,
    // 比雨天再淡一點：整張畫面靠路燈與閃電的顏色撐。
    look: { ...RAIN_LOOK, saturation: 1.12 },
    spotGlow: 1,
    surroundings: null,
  },
  // 夜晚：很暗的天空（白天的天空壓到很暗）、冷色的弱月光、深藍的近霧、乾地；路燈與車頭燈是主要光源。
  night: {
    sky: {
      ...SKY_CONFIG,
      turbidity: 2,
      rayleigh: 1.4,
      cloudCoverage: 0.2,
      sunDiscIntensity: 0.012,
      intensity: 0.012,
      environmentIntensity: 0.02,
      overcast: 0,
    },
    sun: { color: 0x8ea6e8, intensity: 0.55, azimuthDeg: 40, elevationDeg: 38 },
    fog: { color: 0x0b1020, nearM: ftToM(70), farM: ftToM(420), groundColor: 0x07090f },
    hemisphere: { skyColor: 0x3a4a78, groundColor: 0x14141c, intensity: 0.32 },
    // 油漬不比柏油亮：迎面的大燈斜斜照過來，才不會變成一條一條淺色的帶子。
    ground: { ...DRY_GROUND, stainRoughness: GROUND_CONFIG.roughness },
    rain: 0,
    lightning: false,
    lampsOn: true,
    surfaceWetness: 0,
    // 乾的夜晚：只有薄薄一層夜霧；光柱看得到，但比雨裡淡。
    air: { mistDensityPerM: 0.007, mistHeightM: ftToM(10), lampShaft: 2.8, headlightShaft: 0.8 },
    assistView: { darkGain: 5, kneeLuma: 0.24 },
    post: LAMP_LIT_POST,
    look: NIGHT_LOOK,
    spotGlow: 0.6,
    surroundings: { skyTint: [1, 1, 1], fill: 0.7 },
  },
  // 下雨的夜晚：雲蓋滿、幾乎沒有月光，全面潮濕＋積水；路燈、招牌與車燈在雨裡打出光，也映在路面上。
  rain_night: {
    sky: { ...RAIN_SKY, intensity: 0.012, environmentIntensity: 0.03, overcast: 0.95 },
    sun: { color: 0x9aa6bc, intensity: 0.12, azimuthDeg: -32, elevationDeg: 48 },
    // 低雲映著城市的光：天邊是灰的，不是黑的。
    fog: { color: 0x23282e, nearM: ftToM(50), farM: ftToM(360), groundColor: 0x0a0b0f },
    hemisphere: { skyColor: 0x3c4660, groundColor: 0x16161a, intensity: 0.3 },
    ground: { ...RAINY_GROUND, film: { reflectance: 0.06, grazing: 0.85, streak: 0.2, glints: 18, ripples: 4 } },
    rain: 0.6,
    lightning: false,
    lampsOn: true,
    surfaceWetness: 0.9,
    air: { mistDensityPerM: 0.018, mistHeightM: ftToM(12), lampShaft: 3.6, headlightShaft: 1.3 },
    assistView: { darkGain: 5, kneeLuma: 0.24 },
    post: LAMP_LIT_POST,
    look: RAIN_NIGHT_LOOK,
    spotGlow: 0.6,
    surroundings: { skyTint: [1, 1, 1], fill: 0.7 },
  },
  // 下雪的夜晚：低雲與地上的雪把燈光散開，暗處比雨夜亮、偏藍；融雪的水讓路面一直是濕的，但沒有雨滴的漣漪。
  snow_night: {
    sky: { ...RAIN_SKY, intensity: 0.03, environmentIntensity: 0.05, overcast: 0.95 },
    // 雪雲遮著月亮：很淡，影子看不出邊。
    sun: { color: 0x9db4e6, intensity: 0.12, azimuthDeg: 215, elevationDeg: 50 },
    fog: { color: 0x27303f, nearM: ftToM(60), farM: ftToM(560), groundColor: 0x10141c },
    hemisphere: { skyColor: 0x5b6c94, groundColor: 0x2b3040, intensity: 0.5 },
    ground: { ...RAINY_GROUND, film: { reflectance: 0.045, grazing: 0.6, streak: 0.25, glints: 6, ripples: 0 } },
    rain: 0,
    snow: true,
    lightning: false,
    lampsOn: true,
    surfaceWetness: 0.7,
    air: { mistDensityPerM: 0.01, mistHeightM: ftToM(12), lampShaft: 1.6, headlightShaft: 0.9 },
    assistView: { darkGain: 5, kneeLuma: 0.24 },
    post: LAMP_LIT_POST,
    look: NIGHT_LOOK,
    spotGlow: 0.6,
    surroundings: { skyTint: [1, 1, 1], fill: 0.7 },
  },
  // 地下室：四面都是牆，沒有天空（整片都是霧色：黑的）也沒有太陽。燈光只有自己的日光燈，是算出來的（render/siteLight.ts）。
  garage: {
    sky: { ...SKY_CONFIG, sunDiscIntensity: 0, intensity: 1, environmentIntensity: 1, overcast: 1 },
    sun: { color: 0xffffff, intensity: 0, azimuthDeg: 0, elevationDeg: 80 },
    fog: { color: 0x000000, nearM: ftToM(120), farM: ftToM(500), groundColor: 0x000000 },
    hemisphere: { skyColor: 0xffffff, groundColor: 0xffffff, intensity: 0 },
    ground: DRY_GROUND,
    rain: 0,
    lightning: false,
    lampsOn: true,
    surfaceWetness: 0,
    air: CLEAR_AIR,
    assistView: { darkGain: 1.6, kneeLuma: 0.3 },
    post: { ...LAMP_LIT_POST, lampFlare: 0 },
    // 日光燈下偏冷、略帶綠：暗部往青灰抬一點，亮部不染暖色。
    look: {
      shadowLift: { r: 0.002, g: 0.005, b: 0.006 },
      highlightTint: { r: 0.98, g: 1.0, b: 0.99 },
      saturation: 1.12,
      contrast: 1.08,
      contrastPivot: TONE_LOOK_CONFIG.contrastPivot,
    },
    spotGlow: 0.6,
    surroundings: { skyTint: [1, 1, 1], fill: 0 },
  },
};

/**
 * 個別關卡的太陽方位（heading 約定：0 = 北 = −Z，順時針為正）。只蓋掉方位，仰角、顏色、強度仍是這種天氣的。
 * `?weather=` 換了天氣也照用（樓的位置沒變）。
 * - w1_l01、w1_l02（店面朝南）：235° = 西南，斜斜照亮店面，車與樹的影子往右前方拉長。
 * - w1_l03（餐館朝南，黃昏）：247° = 西南西，貼著正面掃過去，照亮露台與西側的牆。
 * - w1_l04（量販店朝南，雨後）：238° = 西南西，照亮店面與招牌；太陽在背後，濕地不會整片反光。
 * - w1_l05（郵局前的大街，早上）：112° = 東南東，在往西開的車的左後方，斜斜照亮郵局那一排店面；停著的車的影子往路緣那邊拉。
 * - w2_l01（往東下坡，下午）：240° = 西南西，在車的右後方，照亮左邊那一排房子；右邊房子的影子一階一階的，只蓋到路邊停的車，車道是亮的。
 * - w2_l03（往西下坡，黃昏）：252° = 西南西，太陽在街的盡頭偏左，貼著路面照過來，掃過北側的公寓與一整排車頂。
 * - w2_l04（往東上坡，下大雨）：205° = 南南西，隔著雲的光從公園那一側來，北側木屋的正面是亮的。
 * - w3_l01（市中心的停車場，早上）：118° = 東南東，斜斜照進車庫的門，也越過防火巷照進停車那半層的東邊。
 * - w3_l04（磚造車庫，中午前後）：188° = 正南偏西，從天窗與大門照進來，一塊一塊落在走道上。
 * - w4_l01（社區超市，早上）：142° = 東南，斜斜照進弧形屋頂底下的整面玻璃；車的影子往左前方。
 * - w4_l02（園藝中心，雨剛停）：222° = 西南，照亮花架與兩棟溫室的正面。
 * - w4_l03（海灘，下午）：262° = 正西偏南，貼著海面過來，沙灘、浪頭與山壁上的房子都是側光。
 * - w4_l04（量販店側面，早上）：108° = 東南東，正對著店的側牆。
 * - w4_l05（餐廳街，黃昏）：284° = 西北西，在街的盡頭，從車尾後面沿著街照過來。
 * - w4_l07（得來速，下雨）：205° = 南南西，隔著雲的光照在店朝停車場的那一面。
 * - w5_l01（便利商店，清晨）：128° = 東南，照亮店面與後面的富士山。
 * - w5_l02（櫻花河岸，近中午）：172° = 正南，從背後照過來，花是亮的，樹影落在路上。
 * - w5_l03（昭和商店街，傍晚）：272° = 正西，太陽就在街的盡頭。
 * - w5_l06（機械停車塔，早上）：163° = 南南東，順著小巷照進來，照亮塔的正面。
 */
export const LEVEL_SUN_AZIMUTH_DEG: Readonly<Record<string, number>> = {
  w1_l01: 235,
  w1_l02: 235,
  w1_l03: 247,
  w1_l04: 238,
  w1_l05: 112,
  w2_l01: 240,
  w2_l03: 252,
  w2_l04: 205,
  w3_l01: 118,
  w3_l04: 188,
  w4_l01: 142,
  w4_l02: 222,
  w4_l03: 262,
  w4_l04: 108,
  w4_l05: 284,
  w4_l07: 205,
  w5_l01: 128,
  w5_l02: 172,
  w5_l03: 272,
  w5_l06: 163,
};

/** 這一關、這種天氣的太陽方位（度）：關卡有覆寫就用覆寫的，否則是天氣預設的。 */
export function sunAzimuthDeg(weather: WeatherId, levelId?: string): number {
  const override = levelId === undefined ? undefined : LEVEL_SUN_AZIMUTH_DEG[levelId];
  return override ?? WEATHER_PRESETS[weather].sun.azimuthDeg;
}

/** 這種天氣的數值；hazeScale：霾退遠幾倍，afterglow：天邊有晚霞（都在 SitePlan 裡）。 */
export function weatherPreset(weather: WeatherId, { hazeScale = 1, afterglow }: Pick<SitePlan, 'hazeScale' | 'afterglow'> = {}): WeatherPreset {
  const preset = WEATHER_PRESETS[weather];
  const { fog, sky } = preset;
  return { ...preset, sky: afterglow ? { ...sky, afterglow: AFTERGLOW } : sky, fog: { ...fog, nearM: fog.nearM * hazeScale, farM: fog.farM * hazeScale } };
}

/**
 * 這種天氣實際用的畫質設定。照 1-1 調過的天氣後製收斂：不要彩邊、鬼影與景深（葉子與遠處的車要銳利），暈影減輕，
 * 接觸陰影縮到真的貼著的地方；綠樹、乾淨的柏油上沒有枯葉與揚塵。其餘的天氣照級別原本的。
 */
export function weatherQuality(quality: QualitySettings, weather: WeatherId): QualitySettings {
  if (WEATHER_PRESETS[weather].surroundings === null) {
    return quality;
  }
  const { lens, ambientOcclusion } = quality;
  return {
    ...quality,
    lens: lens === null ? null : { vignette: 0.22, chromaticAberration: 0 },
    lensFlare: null,
    particles: { dust: 0, leaves: 0 },
    ambientOcclusion:
      ambientOcclusion === null
        ? null
        : { ...ambientOcclusion, radiusM: 0.45, intensity: 0.9, denoiseSamples: Math.max(ambientOcclusion.denoiseSamples, 16) },
    depthOfField: null,
  };
}

const SCENE_POST = new WeakMap<Scene, PostPreset>();

/** 登記這個場景的天氣要用的後製倍率（scene.ts 建場景時呼叫）；畫這個場景時 framePipeline 會照著調泛光。 */
export function setScenePost(scene: Scene, post: PostPreset): void {
  SCENE_POST.set(scene, post);
}

/** 這個場景登記的後製倍率；沒登記（展示台）就是 undefined，泛光照畫質級別原本的數值。 */
export function scenePostOf(scene: Scene): PostPreset | undefined {
  return SCENE_POST.get(scene);
}

/** 這個畫質級別的泛光在這種天氣實際用的數值：門檻與強度各乘上天氣的倍率，半徑不變。 */
export function weatherBloom(bloom: BloomSettings, post: PostPreset): BloomSettings {
  return {
    strength: bloom.strength * post.bloomStrengthScale,
    radius: bloom.radius,
    threshold: bloom.threshold * post.bloomThresholdScale,
  };
}

/**
 * 雨絲：一個跟著車走的長方體裡的短線段，一個 draw call。每個畫質級別都有；low 的數量少，
 * 所以每一條畫得長一點、亮一點（lowStreak），一眼看得出在下雨，又不拖慢低階裝置。
 */
export const RAIN_CONFIG = {
  /** 各畫質級別的雨絲數上限（實際數量 = 上限 × 這種天氣的雨量）。 */
  maxStreaks: { low: 560, medium: 900, high: 1800, ultra: 3000 } satisfies Record<QualityLevel, number>,
  /** low 的雨絲：長度是一般的這個倍數、不透明度換成這個值（數量比 medium 少，靠每一條更醒目補回來）。 */
  lowStreak: { lengthScale: 1.5, opacity: 0.6 },
  /** 雨絲所在的長方體：以車為中心的水平邊長與高度。 */
  boxSizeM: ftToM(110),
  boxHeightM: ftToM(42),
  /** 落下的速度與一條雨絲的長度。 */
  fallSpeedMps: 13,
  streakLengthM: ftToM(2.6),
  /** 風把雨吹斜：水平速度（世界座標）。 */
  windXMps: 2.6,
  windZMps: 1.1,
  color: 0xc9d6e6,
  opacity: 0.34,
} as const;

/** 閃電：時間表、閃光曲線，以及看得見的電弧（effects/lightningBolt.ts、effects/lightningArc.ts）的數值。 */
export const LIGHTNING_CONFIG = {
  /** 第一道閃電的時間（秒）；固定，方便截圖。 */
  firstStrikeS: 2,
  /** 兩道之間的間隔範圍（秒）；下限不低於 3 秒（光敏感考量）。 */
  minGapS: 4,
  maxGapS: 11,
  /** 一道閃電是兩下閃光：第二下在這麼久之後、亮度是第一下的這個比例。 */
  secondPulseDelayS: 0.16,
  secondPulseScale: 0.6,
  /** 一下閃光淡掉的時間常數（秒）與整道閃電的長度（之後當作 0）。 */
  decayS: 0.09,
  durationS: 0.7,
  /** 閃光最亮時：半球補光與環境光各乘上（1 + 這個值）；霧色與天空往 flashColor 靠這個比例。
   * 幅度要看得出「打雷了」，但不能把整張畫面洗成一片白（後製鏈的泛光在 high／ultra 會再放大這個提升）。 */
  hemisphereBoost: 1.0,
  environmentBoost: 1.1,
  fogBlend: 0.12,
  skyBoost: 0.7,
  flashColor: 0xb9c6e6,

  /**
   * 電弧：每一道閃電有一條主電弧與一條次電弧，從雲底打到場地外面的地上，閃光期間看得見、跟著閃光亮與淡。
   * 形狀與落點只由種子與「第幾道」決定。落點以車位為準：從車位中心沿某個方位走出場地邊界，再往外 extra 那麼遠；
   * 電弧越往上越往場地外面斜，所以不會從場地（玩家）上空穿過。
   */
  arc: {
    /**
     * 第一道（t = firstStrikeS，截圖用）主電弧的方位：相對車位的朝向、順時針（0 = 車位前方、90 = 右方）。
     * 148° 是車位的右後方：`?cam=spot_low` 的鏡頭正朝這個方向看，俯視鏡頭（`?cam=top`）也拍得到落點。
     */
    firstBearingDeg: 148,
    /** 之後每一道的方位比前一道多轉這麼多（黃金角：不會老是打在同一側），再加上 ± jitter 的亂數。 */
    turnDeg: 137.5,
    bearingJitterDeg: 14,
    /** 次電弧的方位 = 主電弧的方位 + 這個角度（大致在場地的另一側）。 */
    secondaryBearingDeg: 180,
    /** 落點在場地邊界之外多遠：主電弧與次電弧各自的範圍。 */
    mainExtraM: { min: ftToM(30), max: ftToM(48) },
    secondaryExtraM: { min: ftToM(20), max: ftToM(34) },
    /** 整條電弧（含半空中的折線與分岔）離場地外框至少這麼遠：折線的亂數偏移把點推進來時，再把它推出去。 */
    keepOutMarginM: ftToM(12),
    /** 雲底的高度範圍，以及電弧頂端比落點更往場地外面多遠、左右偏多遠（最大）。 */
    cloudHeightM: { min: ftToM(380), max: ftToM(470) },
    leanOutM: { min: ftToM(60), max: ftToM(150) },
    leanSideM: ftToM(70),
    /** 折線：對半細分幾次（主電弧 2^n 段）、第一次偏移的幅度（佔全長的比例）、每細分一次幅度剩多少。 */
    subdivisions: 6,
    jitterFraction: 0.06,
    roughness: 0.62,
    /** 分岔：幾條（最少、最多）、從主電弧的哪一段分出去（由上往下的比例）、長度（佔主電弧的比例）、細分次數。 */
    branches: { min: 3, max: 5 },
    branchFrom: { min: 0.12, max: 0.72 },
    branchLength: { min: 0.1, max: 0.24 },
    branchSubdivisions: 4,
    /** 面片的寬度（含外圍的光暈；中間最亮的芯只佔 coreFraction）與各部分的亮度比例。 */
    mainWidthM: ftToM(5),
    secondaryScale: 0.7,
    branchScale: 0.5,
    coreFraction: 0.12,
    /** 芯與光暈在閃光最亮時加到畫面上的量：走後製鏈（場景亮度，芯超過泛光門檻）／直接畫到畫面上（顯示亮度）。 */
    coreBrightness: { hdr: 9, direct: 1.25 },
    haloBrightness: { hdr: 0.5, direct: 0.07 },
    /** 離鏡頭這麼近以內的電弧完全不畫、到這麼遠才全亮：電弧不可能塞住鏡頭。 */
    cameraFadeNearM: ftToM(25),
    cameraFadeFarM: ftToM(60),
    /** 遠處的電弧被霧吃掉的比例（它自己會發光，不會完全消失）。 */
    fogFade: 0.45,
    /** 落點地上的一圈閃光：半徑、離地高度（高過人行道）、最亮處的亮度。 */
    groundGlowRadiusM: ftToM(24),
    groundGlowLiftM: ftToM(0.6),
    groundGlowBrightness: { hdr: 1.2, direct: 0.4 },
  },
} as const;
