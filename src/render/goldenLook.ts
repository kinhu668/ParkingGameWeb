// 樣板關 1-1 的畫面數值（docs/web-golden-plan.md §3）：晴天的光、柏油、後製先只用在這一關。
// 使用者同意之後併回 weatherPresets.ts 與 renderConfig.ts 各自的位置，這個檔就拿掉。
import { ftToM } from '../core/units';
import { isGoldenLevel } from '../level/goldenLevel';
import type { GroundLook } from '../props/ground';
import type { ChaseRig } from './gameCamera';
import type { QualitySettings } from './quality';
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

/** 遠距離跟車：比一般的低而近、鏡頭長一點，開場就看得到整排店面，地面不再佔掉大半個畫面。 */
const GOLDEN_CHASE_FAR: ChaseRig = {
  fovDeg: 42,
  nearM: ftToM(2),
  behindRearM: ftToM(27),
  heightM: ftToM(14.5),
  lookAtHeightM: ftToM(5),
  tightDistanceM: ftToM(13),
};

/** 這一關的遠距離跟車鏡頭；undefined = 一般的。 */
export function chaseFarFor(level: { readonly id: string }): ChaseRig | undefined {
  return isGoldenLevel(level) ? GOLDEN_CHASE_FAR : undefined;
}

/** 過關鏡頭：停在車位西南的綠帶上，店面的招牌在車的後面。 */
export const GOLDEN_RESULT_SHOT: ResultShot = {
  eyeFt: [-42, 9, 17],
  landscape: { carX: 0.24, carY: -0.3, fovDeg: 40 },
  portrait: { carX: 0, carY: 0.3, fovDeg: 62 },
};

/** 後製收斂：不要彩邊、鬼影與景深（葉子與遠處的車要銳利），暈影減輕，接觸陰影縮到真的貼著的地方。 */
export function goldenQuality(quality: QualitySettings): QualitySettings {
  const { lens, ambientOcclusion } = quality;
  return {
    ...quality,
    lens: lens === null ? null : { vignette: 0.22, chromaticAberration: 0 },
    lensFlare: null,
    ambientOcclusion:
      ambientOcclusion === null
        ? null
        : { ...ambientOcclusion, radiusM: 0.45, intensity: 0.9, denoiseSamples: Math.max(ambientOcclusion.denoiseSamples, 16) },
    depthOfField: null,
  };
}
