// 跑車的材質：車漆（可以上下雙色）、亮黑與霧黑的塑膠、玻璃、各種燈罩。每台車一組，一種材質一個網格。
import {
  Color,
  DoubleSide,
  MeshLambertMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Material,
} from 'three';
import { addStreetReflection } from '../../materials/carFinish';
import { extend, replaceOnce } from '../../materials/shaderPatch';
import { createSurfaceMaterial } from '../../materials/surfaceMaterial';
import { CAR_VISUAL_CONFIG as VISUAL } from '../../render/renderConfig';
import type { CarPaint } from '../carMesh';

/** 車上的東西照材質分；網格的名字是 body:<這裡的名字>。 */
export type HeroPart =
  | 'paint'
  /** 烤漆的飾條：雙色的車上也整條是上半的顏色。 */
  | 'accent'
  /** 亮黑的飾板。 */
  | 'gloss'
  /** 霧面的黑塑膠與膠條。 */
  | 'trim'
  /** 板縫、輪拱、車底：看進去就是黑的。 */
  | 'dark'
  | 'glass'
  | 'chrome'
  /** 透明的燈罩，以及燻黑的那一段。 */
  | 'lens'
  | 'smoke'
  | 'headlight'
  | 'taillight'
  | 'reverseLight'
  | 'indicator'
  | 'fog'
  | 'plate'
  /** 日本車牌貼圖的那一面（japanPlates.ts）。 */
  | 'plateFace'
  | 'headliner'
  | 'cabinTrim';

/** 雙色車漆的下半：顏色，以及分界線的高度（z = 0 處、往車尾每公尺升多少）。 */
export interface LowerPaint {
  readonly color: number;
  readonly topYM: number;
  readonly risePerM: number;
}

export type HeroMaterials = Readonly<Record<Exclude<HeroPart, 'plateFace'>, Material>> & {
  readonly taillight: MeshStandardMaterial;
  readonly reverseLight: MeshStandardMaterial;
};

/**
 * 車漆：洗得很乾淨的車，只有街道倒影，不加路塵（黑色的下半沾一點灰就像一塊一塊的污漬）。
 * 金屬漆才有亮片的貼圖，素色漆是平的；亮片的起伏收小，不然駕駛旁邊的後視鏡看起來像結了霜。
 * 上下兩色的分界在著色器裡畫：線是直的，跨過每一塊板子都對得齊，三角形不必為它切開。
 */
function createPaint(paint: CarPaint, lower?: LowerPaint): MeshStandardMaterial {
  const coat = {
    ...paint,
    clearcoat: VISUAL.clearcoat,
    clearcoatRoughness: GLOSS_ROUGHNESS,
  };
  const material =
    paint.metalness > 0
      ? createSurfaceMaterial('carPaint', { space: 'local', normalScale: 0.3, ...coat })
      : new MeshPhysicalMaterial(coat);
  addStreetReflection(material);
  addRadianceLimit(material);
  if (lower) {
    const { r, g, b } = new Color(lower.color);
    extend(material, `twoTone:${lower.color}:${lower.topYM}:${lower.risePerM}`, (shader) => {
      shader.fragmentShader = replaceOnce(
        shader.fragmentShader,
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
{
  float above = vCarPos.y - ${lower.topYM.toFixed(4)} - ${lower.risePerM.toFixed(4)} * vCarPos.z;
  float soft = 0.7 * fwidth( above );
  diffuseColor.rgb = mix( vec3( ${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)} ), diffuseColor.rgb, smoothstep( - soft, soft, above ) );
}`,
      );
    });
  }
  return material;
}

/**
 * 車上反光最強的東西也不能比這更亮：再亮會超過後製鏈半浮點緩衝區的上限，泛光把它抹成整片黑。
 * 有了這個上限，清漆與玻璃就能比別的車光滑，太陽的亮點才會又小又利，倒影也才清楚。
 */
const MAX_RADIANCE = 40;
export const GLOSS_ROUGHNESS = 0.04;

function addRadianceLimit(material: Material): void {
  extend(material, 'limit', (shader) => {
    shader.fragmentShader = replaceOnce(
      shader.fragmentShader,
      '#include <opaque_fragment>',
      `outgoingLight = min( outgoingLight, vec3( ${MAX_RADIANCE.toFixed(1)} ) );
#include <opaque_fragment>`,
    );
  });
}

/** 玻璃與燈罩：反光在表面上，不因為後面看得到東西就跟著變淡。 */
function addSurfaceReflection(material: Material): void {
  extend(material, 'clear', (shader) => {
    shader.fragmentShader = replaceOnce(
      shader.fragmentShader,
      '#include <opaque_fragment>',
      /* glsl */ `outgoingLight += totalSpecular * ( 1.0 / diffuseColor.a - 1.0 );
outgoingLight = min( outgoingLight, vec3( ${MAX_RADIANCE.toFixed(1)} / diffuseColor.a ) );
#include <opaque_fragment>`,
    );
  });
}

/**
 * 燈裡面的反光碗、反光稜：color 是沒亮時的顏色，glow 是亮的時候。
 * 反光只在外面那片燈罩上，這裡是霧的，顏色才深；亮的時候正對著看的地方最亮，斜的地方暗，才看得出深度。
 */
export function createLamp(color: number, glow: number, intensity: number): MeshStandardMaterial {
  const material = new MeshStandardMaterial({
    color,
    emissive: glow,
    emissiveIntensity: intensity,
    roughness: 1,
    envMapIntensity: 0,
  });
  extend(material, 'lampDepth', (shader) => {
    shader.fragmentShader = replaceOnce(
      shader.fragmentShader,
      '#include <emissivemap_fragment>',
      /* glsl */ `#include <emissivemap_fragment>
float facing = max( dot( normal, normalize( vViewPosition ) ), 0.0 );
totalEmissiveRadiance *= 0.3 + 0.7 * facing * facing;`,
    );
  });
  return material;
}

/** 燈罩本身的顏色：沒開燈時是深的寶石紅與琥珀色；尾燈只剩一點點透出來的光。 */
const TAILLIGHT_COLOR = 0x78070c;
export const INDICATOR_COLOR = 0xcf6a08;
const TAILLIGHT_OFF_INTENSITY = 0.04;

/** 看得到裡面的車窗。沒有指紋與灰塵的貼圖：車庫的頂燈照上去會變成一團白煙。 */
export function createWindowGlass(): MeshStandardMaterial {
  const glass = new MeshStandardMaterial({
    color: VISUAL.glassColor,
    roughness: GLOSS_ROUGHNESS,
    transparent: true,
    opacity: VISUAL.glassOpacity,
    depthWrite: false,
    side: DoubleSide,
  });
  addStreetReflection(glass);
  addSurfaceReflection(glass);
  return glass;
}

/** @param lampsOn 大燈開著：燈泡與反光碗發光，尾燈微亮；關著的時候每一種燈都要像沒通電 */
export function createHeroMaterials(
  paint: CarPaint,
  lampsOn: boolean,
  lower?: LowerPaint,
): HeroMaterials {
  const gloss = new MeshStandardMaterial({ color: 0x060708, roughness: GLOSS_ROUGHNESS });
  const chrome = createSurfaceMaterial('chrome', {
    space: 'local',
    color: VISUAL.chromeColor,
    roughness: VISUAL.chromeRoughness,
    metalness: 1,
  });
  const lens = new MeshStandardMaterial({
    color: 0x101214,
    roughness: GLOSS_ROUGHNESS,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
  });
  for (const material of [gloss, chrome, lens]) {
    addStreetReflection(material);
  }
  addSurfaceReflection(lens);
  addRadianceLimit(gloss);
  const materials = {
    paint: createPaint(paint, lower),
    accent: createPaint(paint),
    gloss,
    // 半霧面的黑塑膠與膠條：咬花細到幾步外看不見，庫裡塑膠的貼圖只會在陽光下變成一塊一塊的污漬。
    trim: new MeshStandardMaterial({ color: VISUAL.trimColor, roughness: 0.75 }),
    // 沒有高光：板縫裡照到天空也要是黑的。
    dark: new MeshLambertMaterial({ color: 0x050506 }),
    glass: createWindowGlass(),
    chrome,
    lens,
    smoke: new MeshLambertMaterial({
      color: 0x030303,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    }),
    headlight: createLamp(
      VISUAL.headlightColor,
      VISUAL.headlightColor,
      lampsOn ? VISUAL.headlightEmissiveIntensity : 0,
    ),
    taillight: createLamp(
      TAILLIGHT_COLOR,
      VISUAL.taillightColor,
      lampsOn ? VISUAL.taillightEmissiveIntensity : TAILLIGHT_OFF_INTENSITY,
    ),
    reverseLight: createLamp(VISUAL.reverseLightOffColor, VISUAL.reverseLightColor, 0),
    indicator: createLamp(
      INDICATOR_COLOR,
      VISUAL.indicatorColor,
      lampsOn ? VISUAL.indicatorEmissiveIntensity : 0,
    ),
    fog: createLamp(0xe8c21c, 0xe8c21c, lampsOn ? 0.5 : 0),
    plate: new MeshStandardMaterial({ color: VISUAL.plateColor, roughness: VISUAL.plateRoughness }),
    headliner: new MeshStandardMaterial({
      color: VISUAL.headlinerColor,
      emissive: VISUAL.headlinerColor,
      emissiveIntensity: VISUAL.headlinerEmissiveIntensity,
      roughness: 1,
    }),
    cabinTrim: new MeshStandardMaterial({
      color: VISUAL.cabinTrimColor,
      emissive: VISUAL.cabinTrimColor,
      emissiveIntensity: VISUAL.cabinTrimEmissiveIntensity,
      roughness: 0.9,
    }),
  };
  // 晚上的場地光（render/siteLight.ts）認得這個記號：車艙裡比外面暗。
  for (const inside of [materials.headliner, materials.cabinTrim]) {
    inside.defines = { ...inside.defines, CAR_CABIN: '' };
  }
  // 鈑金是一片一片的薄殼、車底又是空的：影子要兩面都投，陽光才不會穿過保險桿照在車底下。
  for (const material of Object.values(materials)) {
    material.shadowSide = DoubleSide;
  }
  return materials;
}
