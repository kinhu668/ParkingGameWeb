// 樣板關 1-1 的畫面數值（docs/web-golden-plan.md §3）：晴天的光、柏油、後製先只用在這一關。
// 使用者同意之後併回 weatherPresets.ts 與 renderConfig.ts 各自的位置，這個檔就拿掉。
import { MathUtils } from 'three';
import type { GroundVector } from '../core/heading';
import { ftToM } from '../core/units';
import { isGoldenLevel } from '../level/goldenLevel';
import type { LevelDefinition } from '../level/levelSchema';
import type { GroundLook } from '../props/ground';
import type { CarPaint } from '../vehicle/carMesh';
import type { ChaseRig } from './gameCamera';
import type { QualitySettings } from './quality';
import { GAME_CAMERA_CONFIG } from './renderConfig';
import type { ResultShot } from './resultCamera';
import { WEATHER_PRESETS, type WeatherPreset } from './weatherPresets';

const { clear } = WEATHER_PRESETS;

/** 晴天：太陽強而暖、天光弱而中性，陰影裡的補光交給實際拍下來的四周（localReflection.ts）。 */
export const GOLDEN_CLEAR: WeatherPreset = {
  ...clear,
  sky: { ...clear.sky, environmentIntensity: 0.26 },
  sun: { ...clear.sun, color: 0xffe9c6, intensity: 4.7, elevationDeg: 36 },
  hemisphere: { skyColor: 0xe6e4e0, groundColor: 0x8d7f6c, intensity: 0.36 },
  look: {
    ...clear.look,
    shadowLift: { r: 0, g: 0, b: 0 },
    highlightTint: { r: 1, g: 0.975, b: 0.93 },
    saturation: 1.16,
    contrast: 1.16,
  },
};

/** 曬了很多年的柏油：偏暖的深灰，龜裂分三種大小（只有畫得起的級別有）。 */
export const GOLDEN_GROUND: GroundLook = { baseColor: 0x4b4843, aged: true };

/** 拍四周當環境光時天空的顏色：藍色收一點，陰影裡才不會藍得像打了色光。 */
export const GOLDEN_SKY_BOUNCE = [1.1, 1, 0.74] as const;

/** 玩家的車：深一點的金屬藍，映得出天空與四周；白天鮮豔的淺藍看起來像塑膠。 */
export const GOLDEN_CAR_PAINT: CarPaint = { color: 0x15406f, roughness: 0.26, metalness: 0.65 };

/** 目標車位的發光標記在白天淡一點，看得到底下的柏油與標線。 */
export const GOLDEN_GLOW_STRENGTH = 0.6;

/** 開場的遠距離跟車：比一般的低而近、鏡頭長一點，看得到整排店面與天空，地面不再佔掉大半個畫面。 */
const ARRIVAL: ChaseRig = {
  fovDeg: 42,
  nearM: ftToM(2),
  behindRearM: ftToM(27),
  heightM: ftToM(14.5),
  lookAtHeightM: ftToM(6.5),
  tightDistanceM: ftToM(13),
};

/** 離車位 farM 以外是開場的擺位，nearM 以內完全換成一般的遠距離跟車（停車時要看得到車四周的地面）。 */
const APPROACH = { farM: ftToM(58), nearM: ftToM(30) };

/** 這一關的遠距離跟車鏡頭：開場低、靠近車位時慢慢升高；undefined = 一般的。 */
export function chaseFarFor(level: LevelDefinition): ((car: GroundVector) => ChaseRig) | undefined {
  if (!isGoldenLevel(level)) {
    return undefined;
  }
  const { spot } = level.layout;
  const parking = GAME_CAMERA_CONFIG.chaseFar;
  return (car) => {
    const distanceM = Math.hypot(car.x - spot.x, car.z - spot.z);
    const near = MathUtils.smoothstep(APPROACH.farM - distanceM, 0, APPROACH.farM - APPROACH.nearM);
    const mix = (key: keyof ChaseRig): number => MathUtils.lerp(ARRIVAL[key], parking[key], near);
    return {
      fovDeg: mix('fovDeg'),
      nearM: mix('nearM'),
      behindRearM: mix('behindRearM'),
      heightM: mix('heightM'),
      lookAtHeightM: mix('lookAtHeightM'),
      tightDistanceM: mix('tightDistanceM'),
    };
  };
}

/** 過關鏡頭：停在車位西南的綠帶上，店面的招牌在車的後面。 */
export const GOLDEN_RESULT_SHOT: ResultShot = {
  eyeFt: [-42, 9, 17],
  landscape: { carX: 0.24, carY: -0.3, fovDeg: 40 },
  portrait: { carX: 0, carY: 0.3, fovDeg: 62 },
};

/** 後製收斂：不要彩邊、鬼影與景深（葉子與遠處的車要銳利），暈影減輕，接觸陰影縮到真的貼著的地方；綠樹、乾淨的柏油上沒有枯葉與揚塵。 */
export function goldenQuality(quality: QualitySettings): QualitySettings {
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
