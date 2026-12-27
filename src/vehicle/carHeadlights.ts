// 玩家車頭燈照地：車頭前方地上的光斑（貼地的半透明面片）、不投影的真光源（SpotLight），
// 以及倒車時車尾後方的一小片冷白光。用哪幾樣跟著畫質級別走（QUALITY_PRESETS 的 headlights）。
// 全部用車的本地座標（車頭朝 −Z、右側 +X、地面 y = 0），掛在車的根節點底下，所以跟著車走、跟著車頭轉。
// 純視覺：沒有碰撞、不投影。只有遊戲場景掛上；展示台（?show=）的車沒有這些。
import {
  AdditiveBlending,
  BufferAttribute,
  Color,
  CustomBlending,
  Group,
  Mesh,
  MeshBasicMaterial,
  OneFactor,
  OneMinusDstColorFactor,
  PlaneGeometry,
  SpotLight,
  type BufferGeometry,
  type IUniform,
  type MeshBasicMaterialParameters,
} from 'three';
import { replaceOnce } from '../materials/shaderPatch';
import { SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import { SKIP_GROUND_REFLECTION } from '../render/groundReflectionFlag';
import {
  createShaftGeometry,
  createShaftMaterial,
  type ShaftSetup,
  type ShaftShape,
} from '../render/lightShaft';
import type { HeadlightQualitySettings } from '../render/quality';
import { HEADLIGHT_CONFIG as CONFIG } from '../render/renderConfig';
import { createLowBeamTexture } from './lowBeam';
import { PLAYER_CARS, type PlayerCar } from './playerCars';

export interface CarHeadlights {
  /** 掛到車的根節點底下。 */
  readonly root: Group;
  /** 倒車燈亮不亮：亮的時候車尾後方的地上才有光。 */
  setReversing(on: boolean): void;
  /** 前面多遠（公尺）有牆或前車：光到那裡為止。 */
  setReach(reachM: number): void;
}

/** 一片光斑的形狀（公尺）：從燈往外 lengthM 長、左右各 halfWidthM 寬，裡面一瓣或兩瓣。 */
export interface BeamShape {
  readonly lengthM: number;
  readonly halfWidthM: number;
  /** 每一瓣的中線離光斑中線多遠；0 = 只有一瓣。 */
  readonly lobeOffsetM: number;
  /** 每一瓣的寬度（高斯的 σ）：燈前與最遠處。 */
  readonly nearSpreadM: number;
  readonly farSpreadM: number;
  /** 離燈這麼遠才亮到最亮。 */
  readonly riseM: number;
  /** 往遠處變淡的冪次。 */
  readonly falloffExponent: number;
}

/** 光斑面片的格數（橫向、縱向）：亮度存在頂點上，格子夠細才看不出折線。 */
const POOL_COLUMNS = 28;
const POOL_ROWS = 32;
/** 光斑排在車位標線、輪胎痕這些貼地的半透明面片之後畫（都不寫深度，靠 renderOrder 決定先後）。 */
const POOL_RENDER_ORDER = 2;

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = Math.min(Math.max((value - edge0) / (edge1 - edge0), 0), 1);
  return t * t * (3 - 2 * t);
}

/**
 * 光斑在某一點的亮度（0–1）。
 * @param lateralM 離光斑中線多遠（左右對稱）
 * @param aheadM 離燈多遠（沿照射方向）
 * 燈的正下方是暗的，往前很快亮起來，再往遠處淡到 0；每一瓣離燈越遠越寬；四邊都剛好是 0，面片的邊緣看不出來。
 */
export function beamBrightness(shape: BeamShape, lateralM: number, aheadM: number): number {
  if (aheadM <= 0 || aheadM >= shape.lengthM || Math.abs(lateralM) >= shape.halfWidthM) {
    return 0;
  }
  const far = aheadM / shape.lengthM;
  const spreadM = shape.nearSpreadM + (shape.farSpreadM - shape.nearSpreadM) * far;
  const lobe = (centerM: number): number => Math.exp(-(((lateralM - centerM) / spreadM) ** 2));
  const across =
    shape.lobeOffsetM > 0
      ? Math.min(lobe(-shape.lobeOffsetM) + lobe(shape.lobeOffsetM), 1)
      : lobe(0);
  const along = smoothstep(0, shape.riseM, aheadM) * (1 - far) ** shape.falloffExponent;
  const edge = 1 - smoothstep(0.6, 1, Math.abs(lateralM) / shape.halfWidthM);
  return across * along * edge;
}

/** 光斑的面片：躺在 y = 0、從 z = 0 往 −Z 伸出去，亮度存在頂點顏色裡。 */
function createBeamGeometry(shape: BeamShape): BufferGeometry {
  const geometry = new PlaneGeometry(2 * shape.halfWidthM, shape.lengthM, POOL_COLUMNS, POOL_ROWS)
    .rotateX(-Math.PI / 2)
    .translate(0, 0, -shape.lengthM / 2);
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  for (let index = 0; index < position.count; index += 1) {
    const brightness = beamBrightness(shape, position.getX(index), -position.getZ(index));
    colors.set([brightness, brightness, brightness], index * 3);
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  return geometry;
}

/**
 * 光怎麼加到地上：走後製鏈的是場景亮度，照實相加；直接畫到畫面上的是顯示亮度，底下越亮加得越少（色調映射會做的事），
 * 不然白天的路面會照成一片沙色。
 */
export const poolBlending = (hdr: boolean): MeshBasicMaterialParameters =>
  hdr ? { blending: AdditiveBlending } : { blending: CustomBlending, blendSrc: OneMinusDstColorFactor, blendDst: OneFactor };

/** 一片貼地的光：不寫深度、不投影不收影、不參與環境光遮蔽。 */
function createPool(name: string, shape: BeamShape, color: number, brightness: number, hdr: boolean): Mesh<BufferGeometry, MeshBasicMaterial> {
  const pool = new Mesh(
    createBeamGeometry(shape),
    // 不做色調映射：直接畫到畫面上時，色調映射會把「沒有光」的邊緣也抬成一圈看得見的顏色。
    new MeshBasicMaterial({
      color: new Color(color).multiplyScalar(brightness),
      vertexColors: true,
      transparent: true,
      ...poolBlending(hdr),
      depthWrite: false,
      fog: false,
      toneMapped: false,
    }),
  );
  pool.name = name;
  pool.renderOrder = POOL_RENDER_ORDER;
  pool.userData[SKIP_AMBIENT_OCCLUSION] = true;
  // 貼地的光斑：鏡像之後還在原地，不必畫進倒影。
  pool.userData[SKIP_GROUND_REFLECTION] = true;
  return pool;
}

/** 光斑只到 reach 那麼遠（與光柱同一個 uniform）。 */
function stopPoolAt(material: MeshBasicMaterial, reach: IUniform<number>): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms['poolReach'] = reach;
    shader.vertexShader = replaceOnce(`varying float vAhead;\n${shader.vertexShader}`, '#include <begin_vertex>', '#include <begin_vertex>\n  vAhead = - position.z;');
    shader.fragmentShader = replaceOnce(
      `uniform float poolReach;\nvarying float vAhead;\n${shader.fragmentShader}`,
      '#include <color_fragment>',
      '#include <color_fragment>\n  diffuseColor.rgb *= 1.0 - smoothstep( 0.9 * poolReach, poolReach, vAhead );',
    );
  };
}

/** 一道光柱的形狀；只有一道時（low）整道放寬，蓋住兩盞燈。 */
export function headlightShaftShape(beams: number): ShaftShape {
  const widthScale = beams === 1 ? CONFIG.shaft.singleBeamWidthScale : 1;
  return {
    ...CONFIG.shaft.beam,
    nearRadiusM: CONFIG.shaft.beam.nearRadiusM * widthScale,
    farRadiusM: CONFIG.shaft.beam.farRadiusM * widthScale,
  };
}

/**
 * 頭燈在空氣裡打出來的光柱（有水氣的天氣才有）：從燈殼的高度往車頭前方、略往下的圓錐，一個網格一道。
 * 每個畫質級別都有（low 也是；它沒有地上的光斑，光柱是唯一看得出頭燈在照的東西）。
 */
function createHeadlightShafts(car: PlayerCar, hdr: boolean, shafts: ShaftSetup, reach: IUniform<number>): Mesh[] {
  const beams = Math.min(Math.max(Math.round(shafts.quality.headlightBeams), 0), 2);
  if (beams === 0 || shafts.air.strength <= 0) {
    return [];
  }
  const shape = headlightShaftShape(beams);
  const geometry = createShaftGeometry(shape, shafts.quality.radialSegments);
  const material = createShaftMaterial(
    shape,
    CONFIG.color,
    hdr ? CONFIG.shaft.brightness.hdr : CONFIG.shaft.brightness.direct,
    shafts.air,
    shafts.quality,
    shafts.depth,
    reach,
  );
  const lateralOffsets = beams === 2 ? [-car.lampOffsetM, car.lampOffsetM] : [0];
  return lateralOffsets.map((lateralM) => {
    const shaft = new Mesh(geometry, material);
    shaft.name = 'headlightShaft';
    shaft.position.set(lateralM, car.lampHeightM, -car.lengthM / 2 - CONFIG.shaft.aheadOfNoseM);
    // 光柱的幾何沿本地 −Y；轉成朝車頭（−Z）、再往下俯 pitchDownRad。
    shaft.rotation.x = Math.PI / 2 - CONFIG.shaft.pitchDownRad;
    shaft.renderOrder = POOL_RENDER_ORDER;
    shaft.userData[SKIP_AMBIENT_OCCLUSION] = true;
    return shaft;
  });
}

/**
 * @param settings 這個畫質級別的頭燈做法
 * @param hdr 這個級別是不是走高動態範圍的後製鏈（決定光斑的亮度）
 * @param shafts 光柱所在的空氣與畫質做法；不給（或空氣的亮度倍率是 0）= 不建立光柱
 * @param poolScale 車頭前方光斑亮度的倍率（室內車庫的淺色地坪上要淡一些）；0 = 沒開大燈，只有倒車燈的光
 * @param car 裝在哪一台車上（車長、燈殼的位置）
 */
export function createCarHeadlights(
  settings: HeadlightQualitySettings,
  hdr: boolean,
  shafts?: ShaftSetup,
  poolScale = 1,
  car: PlayerCar = PLAYER_CARS.sedan,
): CarHeadlights {
  const root = new Group();
  root.name = 'headlights';
  const lit = poolScale > 0;
  const spotLights = lit ? Math.min(Math.max(Math.round(settings.spotLights), 0), 2) : 0;
  const reach = { value: CONFIG.lightDistanceM };
  if (shafts !== undefined) {
    for (const shaft of createHeadlightShafts(car, hdr, shafts, reach)) {
      root.add(shaft);
    }
  }

  let reversePool: Mesh | undefined;
  if (settings.groundPool) {
    if (lit) {
      const front = (hdr ? CONFIG.poolBrightness.hdr : CONFIG.poolBrightness.direct) * poolScale;
      const headlightPool = createPool(
        'headlightPool',
        CONFIG.frontPool,
        CONFIG.color,
        spotLights > 0 ? front * CONFIG.poolWithLightScale : front,
        hdr,
      );
      stopPoolAt(headlightPool.material, reach);
      headlightPool.position.set(0, CONFIG.poolLiftM, -car.lengthM / 2);
      root.add(headlightPool);
    }

    // 倒車燈的光：同一種面片轉半圈，從車尾往後（+Z）伸出去；平常藏著。
    reversePool = createPool(
      'reversePool',
      CONFIG.reversePool,
      CONFIG.reverseColor,
      hdr ? CONFIG.reverseBrightness.hdr : CONFIG.reverseBrightness.direct,
      hdr,
    );
    reversePool.position.set(0, CONFIG.poolLiftM, car.lengthM / 2);
    reversePool.rotation.y = Math.PI;
    reversePool.visible = false;
    root.add(reversePool);
  }

  // 真光源：一盞在車頭中央，兩盞就左右各一。不投影。光源與瞄準點都是車的子物件，車轉向時光跟著轉。
  const lateralOffsets =
    spotLights === 2 ? [-car.lampOffsetM, car.lampOffsetM] : spotLights === 1 ? [0] : [];
  const pattern = spotLights > 0 ? createLowBeamTexture(CONFIG.lightAngleRad) : null;
  const lights = lateralOffsets.map((lateralM) => {
    const light = new SpotLight(
      CONFIG.color,
      CONFIG.lightIntensity / lateralOffsets.length,
      CONFIG.lightDistanceM,
      CONFIG.lightAngleRad,
      CONFIG.lightPenumbra,
      CONFIG.lightDecay,
    );
    light.name = 'headlightSpot';
    light.castShadow = false;
    light.map = pattern;
    // three 只在這台相機的範圍裡套光形；近平面預設 0.5 m，更近的牆會照成一整個光錐。
    light.shadow.camera.near = 0.01;
    const noseZM = -car.lengthM / 2 - CONFIG.lightAheadOfNoseM;
    light.position.set(lateralM, CONFIG.lightHeightM, noseZM);
    light.target.position.set(lateralM, CONFIG.lightHeightM, noseZM - 1);
    root.add(light, light.target);
    return light;
  });

  return {
    root,
    setReach(reachM) {
      reach.value = reachM;
      for (const light of lights) {
        light.distance = Math.min(reachM + CONFIG.lightPastWallM, CONFIG.lightDistanceM);
        light.intensity = (CONFIG.lightIntensity / lights.length) * Math.min(reachM / CONFIG.lightFullM, 1);
      }
    },
    setReversing(on) {
      if (reversePool !== undefined) {
        reversePool.visible = on;
      }
    },
  };
}
