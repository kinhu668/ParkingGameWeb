// 組裝場景：依天氣的天空與環境光、霧、半球補光、太陽與陰影、地面、車位標線、路緣石與車擋、場地擺設、車。
import {
  Color,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  Scene,
  Vector3,
  type Object3D,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DEFAULT_SEED } from '../core/gameConfig';
import type { GroundVector } from '../core/heading';
import { degToRad } from '../core/units';
import { isNight, type WeatherId } from '../core/weather';
import { createLightning } from '../effects/lightning';
import { createLightningArcs } from '../effects/lightningArc';
import type { StrikeArea } from '../effects/lightningBolt';
import { createLitCars, createTailGlow } from '../effects/litCars';
import { createSceneEffects } from '../effects/sceneEffects';
import { createSwayMeshes } from '../effects/swayMeshes';
import { createVehicleBeacons } from '../effects/vehicleBeacons';
import { NO_ALARMS, type AlarmState, type LampMotion } from '../level/alarm';
import type { Sway } from '../level/hitSway';
import { INDOOR_ENVIRONMENT, type LevelGoal, type LevelMarkingFt } from '../level/levelSchema';
import type { ParkingSpot } from '../level/parkingJudge';
import type { PiecewiseSurface, Terrain } from '../level/terrain';
import {
  configureSurfaceLibrary,
  prepareSurfaceLibrary,
  setSurfaceWetness,
} from '../materials/surfaceLibrary';
import { surfacesUsedIn } from '../materials/surfaceMaterial';
import { createGround } from '../props/ground';
import { createExitMarking, createLevelMarkings } from '../props/groundMarkings';
import { groundEdgeShadows, groundMirrorMode, type GroundMirrorMode } from '../props/groundShader';
import {
  createCurbs,
  createWheelStop,
  curbInnerBounds,
  curbSegmentRects,
  edgeShadowBoxes,
  wheelStopFootprint,
  wheelStopShadowBoxes,
  type LocalRect,
} from '../props/lotEdges';
import {
  createLotLayout,
  spotLocalToWorld,
  type LotLayout,
  type PropPlacement,
} from '../props/lotLayout';
import type { GroundEdgeBox } from '../props/groundShader';
import type { BoundsFt } from '../level/collision';
import { ftToM, mToFt } from '../core/units';
import { createLotProps, lampHeadPosition } from '../props/lotProps';
import { buildingShadowMaxHeightM } from '../props/shadowReach';
import {
  createEnvironmentLayout,
  type EnvironmentLayout,
  type EnvironmentSource,
} from '../props/environmentLayout';
import { createEnvironment } from '../props/environments';
import { createGarageShell } from '../props/garageShell';
import {
  BOUNDS_STYLES,
  boundsVisualBoxesFt,
  createObstacleMeshes,
  type ObstacleSource,
} from '../props/obstacleMeshes';
import { CURB_HEIGHT_FT } from '../props/curbs';
import { createSite, raisedEdgesM, raisedRectsM } from '../props/site';
import { createGutterWater } from '../props/gutterWater';
import { blocksOf, createWallLampCones, siteLightInput, standingObjects } from '../props/siteLamps';
import { createHillVista, hillEnds } from '../props/hillVista';
import { createSpotGlow, type SpotGlowSnapshot } from '../props/spotGlow';
import { createSpotMarkings } from '../props/spotMarkings';
import { sitePlanOf } from '../sites';
import type { PointFt } from '../sites/sitePlan';
import type { VehiclePlacement, VehiclePose } from '../vehicle/bicycleModel';
import { createCarHeadlights } from '../vehicle/carHeadlights';
import {
  createRaisedPoolLight,
  raisedBoxAt,
  raisedBoxFromRect,
  type RaisedBox,
} from '../vehicle/headlightCurbs';
import {
  createCarMesh,
  setCarIndoorGlass,
  setCarHoodView,
  setCarInteriorView,
  setCarLights,
  updateCarMesh,
  type CarLights,
} from '../vehicle/carMesh';
import { clearAheadM } from '../vehicle/headlightReach';
import { carOf } from '../vehicle/playerCars';
import { usesHdrChain, type QualitySettings } from './quality';
import {
  CURB_CONFIG,
  GARAGE_CONFIG,
  HEADLIGHT_CONFIG,
  HEMISPHERE_LIGHT_CONFIG,
  LOT_PROPS_CONFIG,
  SKY_CONFIG,
  SUN_CONFIG,
  WHEEL_STOP_CONFIG,
  GROUND_CONFIG,
} from './renderConfig';
import {
  collectReflectionSkips,
  createGroundReflection,
  registerGroundReflection,
} from './groundReflection';
import { SKIP_GROUND_REFLECTION } from './groundReflectionFlag';
import { installHeightFog } from './heightFog';
import { installToneLook } from './renderer';
import { setSceneLamps, setSceneSun } from './lensFlare';
import { bakeLight, layOutLight, type Vec3 } from './lightBake';
import { createShaftDepth, setSceneShaftDepth, type ShaftSetup } from './lightShaft';
import { captureLocalReflection } from './localReflection';
import { collectCameraBlockers } from './cameraBlockers';
import { doWhileCompiling } from './compileTogether';
import { createOcclusionFade, type Point3, type SightBox } from './occlusionFade';
import { fitShadowBox, type ShadowBox } from './shadowArea';
import { installSiteLight } from './siteLight';
import { keepStaticShadow } from './staticShadow';
import {
  SUN_DIRECTION,
  createSkyEnvironment,
  directionToSun,
  setSkyDomeIntensity,
  tintSkyDome,
  type Direction3,
} from './sky';
import { drape, liftInstances } from './drape';
import { seatOn, seatVehicle, shearMatrix, standUpright, uprightGroup, viewHeightAt } from './terrainView';
import {
  LIGHTNING_CONFIG,
  RAIN_CONFIG,
  sunAzimuthDeg,
  setScenePost,
  weatherPreset,
  type HemispherePreset,
  type WeatherPreset,
} from './weatherPresets';

/** 閃電用自己的亂數序列（種子加上這個位移）。 */
const LIGHTNING_SEED_OFFSET = 0x1f3;

/** 斜坡關的街景裡維持直立的網格（其餘的貼著坡面剪切）。 */
export const UPRIGHT_PROPS: ReadonlySet<string> = new Set(['lampPosts', 'lampLenses', 'treeTrunks', 'foliage']);

export interface GameScene {
  readonly scene: Scene;
  /**
   * 跟車鏡頭要避開的擋塊（樓、牆、停著的車、障礙物、巷子兩旁的建築；世界座標）。交給 createGameCamera。
   */
  readonly cameraBlockers: readonly SightBox[];
  /**
   * 每個畫面幀呼叫：把車擺到算圖姿態，並讓地面跟著車走（車開出場地時陰影範圍也跟著走）。
   * @param frameSeconds 距離上一幀多久（輪胎痕、灰塵、落葉用）；定格截圖不傳，這些效果停在起始狀態。
   */
  update(pose: VehiclePose, frameSeconds?: number): void;
  /** 駕駛座視角開關：開啟時藏起玻璃（車殼、頂篷、內裝保留）。 */
  setInteriorView(enabled: boolean): void;
  /** 引擎蓋視角開關：開啟時收斂烤漆的掠射反光（夕陽不把引擎蓋洗白）。 */
  setHoodView(enabled: boolean): void;
  /** 燈號：煞車燈、倒車燈。 */
  setLights(lights: CarLights): void;
  /**
   * 遮擋半透明：把擋在鏡頭與車之間的擺設（路燈、樹、背景車、建築塊…）淡成半透明，不擋了再淡回來；
   * 車開得到它底下的屋頂整個看穿。每個畫面幀、鏡頭就位之後呼叫。`?fx=off` 時只有屋頂會。
   * @param cameraPosition 鏡頭位置（世界座標）
   * @param enabled 這個鏡頭模式要不要做（只有跟車鏡頭要；'passable' = 車這些實心的不淡）；false 時已經淡掉的會淡回來
   * @param frameSeconds 距離上一幀多久
   * @param fromAbove 從正上方往下看的鏡頭：屋頂一直看穿
   */
  fadeOccluders(
    cameraPosition: Point3,
    pose: VehiclePose,
    enabled: boolean | 'passable',
    frameSeconds: number,
    fromAbove?: boolean,
  ): void;
  /**
   * 用「倒車輔助層的小畫面該看到的場景」跑 draw（跑完恢復）：
   * - 沒有遮擋淡出：那些鏡頭不是跟車鏡頭，看到的鄰車與燈柱不該是半透明的（淡掉的擺設暫時放回不透明）。
   * - 沒有車輪揚起的灰塵：它就在後視鏡的視線上，會把整個小畫面蓋成一片白霧（見 SceneEffects.drawWithoutDust）。
   * - 沒有目標車位的發光標記：後視鏡、倒後鏡頭與鳥瞰是看路與看標線用的，不蓋一層光（見 SpotGlow.drawHidden）。
   * - 濕地的倒影退回只映天空：倒影貼圖是照主鏡頭畫的，別的鏡頭取不到對的位置（見 GroundReflection.drawWithout）。
   * 倒車燈與車尾的光斑照常畫。
   * @param fromAbove 鳥瞰：屋頂看穿，才看得到底下的車
   */
  drawAssistViews(draw: () => void, fromAbove: boolean): void;
  /**
   * 定格截圖用：把天氣的時間（閃電的時間表）直接擺到 timeSeconds。只能往前；`?cam=…&t=2` 的雷雨因此正好是第一道閃電
   * （閃光＋電弧）。雨絲、落葉、光柱裡的霧氣不受影響（定格時停在時間 0）。沒有閃電的天氣什麼都不做。
   */
  showWeatherAt(timeSeconds: number): void;
  /**
   * 定格截圖用：雨絲改以 (x, z)（鏡頭的位置）為中心，而不是車。鏡頭離車很遠的定格（車位旁的低角度、車位正上方的俯視）
   * 才看得到雨。下一次 update 又回到跟著車。
   */
  centerRainOn(x: number, z: number): void;
  /**
   * 目前畫的是第幾道閃電的電弧（0 = 第一道）；沒有在閃、沒有閃電的天氣、`?fx=off` 都是 undefined。唯讀；e2e 與除錯用。
   */
  lightningStrike(): number | undefined;
  /** 到目前為止打過幾道閃電（雷聲用：多了一道就是剛開始閃）。沒有閃電的天氣、`?fx=off` 都是 0。 */
  lightningStrikes(): number;
  /**
   * 目標車位的發光標記的顯示狀態走一幀：停妥後變綠再淡出、重來後回來。
   * 每個畫面幀呼叫。沒呼叫過（定格截圖、關卡選擇的背景）就是琥珀色、完全顯示。
   * @param parked 這一局是不是已經停妥（session.parked）
   * @param frameSeconds 距離上一幀多久
   */
  updateSpotGlow(parked: boolean, frameSeconds: number): void;
  /**
   * 車輛的警報燈與救護車的燈條照警報狀態亮或暗。每個畫面幀呼叫。
   * 沒呼叫過（定格截圖）就是相位 0：沒有警報，救護車的燈條只有左組亮。
   */
  updateBeacons(alarms: AlarmState, motion: LampMotion): void;
  /**
   * 被撞到的車晃動（純視覺）：正在晃的車擺到現在的姿勢，停了的放回原位。每個畫面幀、updateBeacons 之前呼叫
   * （亮著的警報燈跟著車身走）。`?fx=off` 不晃，什麼都不做。
   */
  updateSways(sways: readonly Sway[]): void;
  /** 那台車的模型現在比原位斜了幾度（唯讀；e2e 用。讀的是畫出來的模型的矩陣；在原位、`?fx=off` 都是 0）。 */
  swayTiltDeg(index: number): number;
  /** 發光標記目前的位置、大小、顏色與不透明度（唯讀；e2e 與除錯用）。 */
  spotGlow(): SpotGlowSnapshot;
  /**
   * 這個場景的濕地／積水倒影怎麼做：none（乾的天氣、沒有潮濕著色器的級別）、sky（只映天空）、
   * planar（多畫一遍鏡像的場景，映出車、燈與建築）。唯讀；e2e 與除錯用。
   */
  readonly groundMirror: GroundMirrorMode;
}

/** 場景的燈光：半球補光 + 會投影的太陽。 */
export interface SceneLights {
  readonly sun: DirectionalLight;
  /**
   * 讓太陽照向 (x, z)（groundYM 是那裡的地面高度，不給 = 0）：光線方向不變，陰影貼圖的範圍跟著移到這一點附近。
   * 回傳範圍有沒有移動。
   */
  aimAt(x: number, z: number, groundYM?: number): boolean;
  /** 半球補光的強度乘上 scale（閃電的閃光用；1 = 原本的強度）。 */
  scaleFill(scale: number): void;
}

/** 主光的顏色與強度。 */
export interface KeyLight {
  readonly color: number;
  readonly intensity: number;
}

/** 沒有指定陰影範圍時用的：以目標點為中心的正方形。 */
const DEFAULT_SHADOW_BOX: ShadowBox = {
  targetX: 0,
  targetZ: 0,
  left: -SUN_CONFIG.shadowHalfExtentM,
  right: SUN_CONFIG.shadowHalfExtentM,
  bottom: -SUN_CONFIG.shadowHalfExtentM,
  top: SUN_CONFIG.shadowHalfExtentM,
  near: SUN_CONFIG.shadowNearM,
  far: SUN_CONFIG.shadowFarM,
};

/**
 * 陰影的法線偏移：範圍越大、貼圖越小，一個像素蓋的地面越大，偏移要跟著放大才不會有條紋。
 * @param widthM 陰影範圍的寬（公尺）
 * @param mapSizePx 陰影貼圖的邊長（像素）
 */
export function shadowNormalBias(widthM: number, mapSizePx: number): number {
  return Math.max(
    SUN_CONFIG.shadowNormalBias,
    (widthM / mapSizePx) * SUN_CONFIG.shadowNormalBiasTexels,
  );
}

function createSun(keyLight: KeyLight, shadowMapSize: number, box: ShadowBox): DirectionalLight {
  const sun = new DirectionalLight(keyLight.color, keyLight.intensity);
  // 地下室沒有太陽：影子也不用畫。
  sun.visible = keyLight.intensity > 0;
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowMapSize, shadowMapSize);
  sun.shadow.camera.left = box.left;
  sun.shadow.camera.right = box.right;
  sun.shadow.camera.top = box.top;
  sun.shadow.camera.bottom = box.bottom;
  sun.shadow.camera.near = box.near;
  sun.shadow.camera.far = box.far;
  sun.shadow.bias = SUN_CONFIG.shadowBias;
  sun.shadow.normalBias = shadowNormalBias(box.right - box.left, shadowMapSize);
  return sun;
}

/**
 * 場地的陰影範圍：蓋住路緣圍成的整塊場地（加上路緣外的圍欄、路燈與樹）。
 * 範圍是固定的，所以遠處的路緣與擺設都有影子，車移動時影子的邊緣也不會跟著抖。
 * @param sunDirection 太陽的方向；不給 = 黃昏的太陽
 */
export function lotShadowBox(spot: ParkingSpot, sunDirection: Direction3 = SUN_DIRECTION): ShadowBox {
  const inner = curbInnerBounds(spot);
  const margin = SUN_CONFIG.lotShadowMarginM;
  const corners = [
    spotLocalToWorld(spot, inner.minX - margin, inner.minZ - margin),
    spotLocalToWorld(spot, inner.maxX + margin, inner.minZ - margin),
    spotLocalToWorld(spot, inner.maxX + margin, inner.maxZ + margin),
    spotLocalToWorld(spot, inner.minX - margin, inner.maxZ + margin),
  ];
  return fitShadowBox(
    sunDirection,
    corners,
    SUN_CONFIG.lotShadowMaxHeightM,
    SUN_CONFIG.distanceM,
    SUN_CONFIG.lotShadowDepthMarginM,
    SUN_CONFIG.lotShadowCasterHeightM,
  );
}

/** bounds 四個角的世界座標（公尺），往外多留 marginM。 */
function boundsCorners(bounds: BoundsFt, marginM: number): GroundVector[] {
  const minX = ftToM(bounds.minXFt) - marginM;
  const maxX = ftToM(bounds.maxXFt) + marginM;
  const minZ = ftToM(bounds.minZFt) - marginM;
  const maxZ = ftToM(bounds.maxZFt) + marginM;
  return [
    { x: minX, z: minZ },
    { x: maxX, z: minZ },
    { x: maxX, z: maxZ },
    { x: minX, z: maxZ },
  ];
}

/** 有邊界的關卡的陰影範圍：蓋住整個可行駛範圍，加上邊界外的路燈、樹與背景車。terrain 不給 = 平地。 */
export function boundsShadowBox(
  bounds: BoundsFt,
  sunDirection: Direction3 = SUN_DIRECTION,
  terrain?: Terrain,
): ShadowBox {
  const corners = boundsCorners(bounds, SUN_CONFIG.lotShadowMarginM);
  // 目標點是場地的正中央；斜坡關的四個角比它高或低。
  const middleY =
    terrain?.heightAt(
      ftToM((bounds.minXFt + bounds.maxXFt) / 2),
      ftToM((bounds.minZFt + bounds.maxZFt) / 2),
    ) ?? 0;
  return fitShadowBox(
    sunDirection,
    terrain === undefined
      ? corners
      : corners.map(({ x, z }) => ({ x, z, y: terrain.heightAt(x, z) - middleY })),
    SUN_CONFIG.lotShadowMaxHeightM,
    SUN_CONFIG.distanceM,
    SUN_CONFIG.lotShadowDepthMarginM,
    SUN_CONFIG.lotShadowCasterHeightM,
  );
}

/**
 * 原型關的地面著色器要直接算影子的箱子：路緣石與目標車位的車擋；陰影貼圖太粗、畫不出車擋影子的畫質級別
 * （low、medium）再加上假車位的車擋。貼圖夠細的級別（high、ultra）假車擋的影子照舊由貼圖來，著色器不多算。
 * @param wheelStops 假車位的車擋（createLotLayout 的 wheelStops）
 * @param normalBiasM 這個級別、這個陰影範圍的法線偏移（shadowNormalBias）
 */
export function lotGroundEdgeBoxes(
  spot: ParkingSpot,
  wheelStops: readonly PropPlacement[],
  normalBiasM: number,
): readonly GroundEdgeBox[] {
  const boxes = edgeShadowBoxes(spot);
  return normalBiasM > WHEEL_STOP_CONFIG.heightM * SUN_CONFIG.shadowBiasPerCasterHeight
    ? [...boxes, ...wheelStopShadowBoxes(wheelStops)]
    : boxes;
}

/** 邊界的矮路緣落在地面上的影子（由地面著色器直接算）；高牆（巷子）不算，回傳空的。 */
function boundsEdgeBoxes(bounds: BoundsFt, level: ObstacleSource): GroundEdgeBox[] {
  const site = sitePlanOf(level);
  if (site !== undefined) {
    return raisedRectsM(site).map((rect) => ({ ...rect, heightM: ftToM(CURB_HEIGHT_FT) }));
  }
  const style = BOUNDS_STYLES[level.environment ?? 'open_lot'];
  if (style.heightFt > 2) {
    return [];
  }
  return boundsVisualBoxesFt(bounds, style.depthFt).map((box) => ({
    minX: ftToM(box.centerXFt - box.widthFt / 2),
    maxX: ftToM(box.centerXFt + box.widthFt / 2),
    minZ: ftToM(box.centerZFt - box.lengthFt / 2),
    maxZ: ftToM(box.centerZFt + box.lengthFt / 2),
    heightM: ftToM(style.heightFt),
  }));
}

/**
 * 場地的外框（世界座標、與座標軸平行，公尺）：有邊界的關卡是可行駛範圍，原型關是路緣圍成的場地。
 */
export function drivableRect(
  spot: ParkingSpot,
  bounds: BoundsFt | undefined,
): { readonly minX: number; readonly maxX: number; readonly minZ: number; readonly maxZ: number } {
  const inner = curbInnerBounds(spot);
  const corners =
    bounds === undefined
      ? [
          spotLocalToWorld(spot, inner.minX, inner.minZ),
          spotLocalToWorld(spot, inner.maxX, inner.minZ),
          spotLocalToWorld(spot, inner.maxX, inner.maxZ),
          spotLocalToWorld(spot, inner.minX, inner.maxZ),
        ]
      : boundsCorners(bounds, 0);
  return {
    minX: Math.min(...corners.map((corner) => corner.x)),
    maxX: Math.max(...corners.map((corner) => corner.x)),
    minZ: Math.min(...corners.map((corner) => corner.z)),
    maxZ: Math.max(...corners.map((corner) => corner.z)),
  };
}

/** 閃電落點用的場地：車位的位置與朝向，電弧落在場地外框的外面（effects/lightningBolt.ts）。 */
export function lightningStrikeArea(spot: ParkingSpot, bounds: BoundsFt | undefined): StrikeArea {
  return { spotX: spot.x, spotZ: spot.z, spotHeadingRad: spot.headingRad, ...drivableRect(spot, bounds) };
}

/**
 * 場景裡會擋住貼地光斑的矮東西（世界座標）：原型關的路緣石與車擋、假車位的車擋；有邊界的關卡的矮路緣／人行道路緣、
 * 環境裡貼地的矮方塊（人行道）。比 HEADLIGHT_CONFIG.raisedSurfaces.maxHeightM 高的不算。
 */
export function raisedBoxesOf(
  spot: ParkingSpot,
  lotLayout: LotLayout | undefined,
  environmentLayout: EnvironmentLayout | undefined,
  level: ObstacleSource | undefined,
): RaisedBox[] {
  const maxHeightM = HEADLIGHT_CONFIG.raisedSurfaces.maxHeightM;
  const boxes: RaisedBox[] = [];
  /** 車位本地座標的矩形（原型關的路緣、車擋）。 */
  const localRect = (rect: LocalRect, heightM: number): RaisedBox => {
    const center = spotLocalToWorld(spot, (rect.minX + rect.maxX) / 2, (rect.minZ + rect.maxZ) / 2);
    return raisedBoxAt(
      center.x,
      center.z,
      spot.headingRad,
      rect.maxX - rect.minX,
      rect.maxZ - rect.minZ,
      heightM,
    );
  };
  if (lotLayout !== undefined) {
    for (const rect of curbSegmentRects(spot)) {
      boxes.push(localRect(rect, CURB_CONFIG.heightM));
    }
    boxes.push(localRect(wheelStopFootprint(spot), WHEEL_STOP_CONFIG.heightM));
    for (const stop of lotLayout.wheelStops) {
      const center = spotLocalToWorld(spot, stop.x, stop.z);
      boxes.push(
        raisedBoxAt(center.x, center.z, spot.headingRad + stop.headingRad, stop.sizeX, stop.sizeZ, stop.sizeY),
      );
    }
  }
  if (environmentLayout !== undefined) {
    // 環境的佈局已經是世界座標。
    for (const stop of environmentLayout.lot.wheelStops) {
      boxes.push(raisedBoxAt(stop.x, stop.z, stop.headingRad, stop.sizeX, stop.sizeZ, stop.sizeY));
    }
    for (const slab of environmentLayout.slabs) {
      if (slab.kind === 'solid' && slab.minY <= 0 && slab.maxY > 0 && slab.maxY <= maxHeightM) {
        boxes.push(raisedBoxFromRect(slab, slab.maxY));
      }
    }
  }
  const site = sitePlanOf(level);
  if (site !== undefined) {
    return raisedRectsM(site).map((rect) => raisedBoxFromRect(rect, rect.topM));
  }
  const bounds = level?.boundsFt;
  if (bounds !== undefined && level !== undefined) {
    const style = BOUNDS_STYLES[level.environment ?? 'open_lot'];
    if (ftToM(style.heightFt) <= maxHeightM) {
      for (const box of boundsVisualBoxesFt(bounds, style.depthFt)) {
        boxes.push(
          raisedBoxFromRect(
            {
              minX: ftToM(box.centerXFt - box.widthFt / 2),
              maxX: ftToM(box.centerXFt + box.widthFt / 2),
              minZ: ftToM(box.centerZFt - box.lengthFt / 2),
              maxZ: ftToM(box.centerZFt + box.lengthFt / 2),
            },
            ftToM(style.heightFt),
          ),
        );
      }
    }
  }
  return boxes;
}

/**
 * 把環境貼圖（反射＋補光）設到 scene 上，回傳整組天空（穹頂要不要加進場景由呼叫端決定）。
 * 遊戲場景與展示台共用同一套做法；展示台不給天氣（＝黃昏），也不用天空當背景。
 * @param weather 這種天氣的天空、霧色與太陽方向；不給 = 黃昏
 */
export function addSkyEnvironment(
  scene: Scene,
  renderer: WebGLRenderer,
  quality: QualitySettings,
  weather?: Pick<WeatherPreset, 'sky' | 'fog'> & { readonly sunDirection: Direction3 },
): ReturnType<typeof createSkyEnvironment> {
  const sky =
    weather === undefined
      ? createSkyEnvironment(renderer, quality)
      : createSkyEnvironment(renderer, quality, weather.sky, weather.fog, weather.sunDirection);
  scene.environment = sky.environment;
  scene.environmentIntensity =
    weather === undefined ? SKY_CONFIG.environmentIntensity : weather.sky.environmentIntensity;
  return sky;
}

/**
 * 把半球補光與會投影的主光加進 scene，一開始照向原點。遊戲場景與展示台共用同一組燈具。
 * @param directionToSun 從被照的點指向太陽的方向（不必是單位長）
 * @param quality 畫質設定（決定陰影貼圖的解析度）
 * @param keyLight 主光的顏色與強度；不給就是遊戲場景的夕陽
 * @param shadowBox 陰影相機的範圍；不給就是以目標點為中心的正方形
 * @param hemisphere 半球補光的顏色與強度；不給就是黃昏的
 */
export function addLights(
  scene: Scene,
  directionToSun: Direction3,
  quality: QualitySettings,
  keyLight: KeyLight = SUN_CONFIG,
  shadowBox: ShadowBox = DEFAULT_SHADOW_BOX,
  hemisphere: HemispherePreset = HEMISPHERE_LIGHT_CONFIG,
): SceneLights {
  const fill = new HemisphereLight(
    hemisphere.skyColor,
    hemisphere.groundColor,
    hemisphere.intensity,
  );
  scene.add(fill);

  // 太陽照向 sun.target；兩者一起平移，光線方向不變，陰影貼圖的解析度都用在目標點附近。
  const sun = createSun(keyLight, quality.shadowMapSize, shadowBox);
  const sunOffset = new Vector3(directionToSun.x, directionToSun.y, directionToSun.z).setLength(
    SUN_CONFIG.distanceM,
  );
  scene.add(sun, sun.target);

  const aimAt = (x: number, z: number, groundYM = 0): boolean => {
    const { position } = sun.target;
    const moved = position.x !== x || position.y !== groundYM || position.z !== z;
    position.set(x, groundYM, z);
    sun.position.copy(position).add(sunOffset);
    return moved;
  };
  aimAt(shadowBox.targetX, shadowBox.targetZ);
  return {
    sun,
    aimAt,
    scaleFill(scale) {
      fill.intensity = hemisphere.intensity * scale;
    },
  };
}

const drawingCamera = new Vector3();

/** 車庫四周的牆（實例化的方塊）合成一個網格，沿著 surface 抬高。 */
function drapedWalls(walls: InstancedMesh, surface: PiecewiseSurface): Mesh {
  const matrix = new Matrix4();
  const color = new Color();
  const parts = Array.from({ length: walls.count }, (_, index) => {
    walls.getMatrixAt(index, matrix);
    walls.getColorAt(index, color);
    const part = walls.geometry.clone().applyMatrix4(matrix);
    const tint = part.getAttribute('color');
    for (let vertex = 0; vertex < tint.count; vertex += 1) {
      tint.setXYZ(vertex, color.r, color.g, color.b);
    }
    return drape(part, surface);
  });
  const mesh = new Mesh(mergeGeometries(parts), walls.material);
  mesh.name = walls.name;
  mesh.castShadow = walls.castShadow;
  mesh.receiveShadow = walls.receiveShadow;
  return mesh;
}

/**
 * 室內車庫的天花板（roof：天花板與吊在上面的樑、燈管、管線）跟著「正在畫的那個鏡頭」：鏡頭在天花板底下才畫
 * （近距離跟車、引擎蓋、駕駛座、後視鏡與倒後鏡頭的小畫面），高過天花板的看到的是剖面（遠距離跟車、俯視、
 * 倒車輔助的鳥瞰小畫面、定格的俯視鏡頭；跟車鏡頭被避障抬過牆頭時也是）。柱子與牆永遠畫。
 * 每一次 render 之前由場景自己決定，所以同一幀裡的主畫面與小畫面各看各的。
 * @param terrain 錯層的車庫：天花板跟著抬高；不給 = 平的
 */
export function cutRoofAboveCeiling(scene: Scene, roof: Object3D, terrain?: Terrain): void {
  const ceilingM = ftToM(GARAGE_CONFIG.ceilingFt);
  scene.onBeforeRender = (_renderer, _scene, camera) => {
    const { x, y, z } = drawingCamera.setFromMatrixPosition(camera.matrixWorld);
    roof.visible = y < ceilingM + (terrain === undefined ? 0 : viewHeightAt(terrain, x, z));
  };
}

/**
 * @param renderer 用來烘天空貼圖，並查這張顯示卡支援的各向異性過濾等級
 * @param quality 畫質設定
 * @param spot 要畫標線的車位
 * @param start 車的起點，以及是哪一台車；起點到車位的通路上不放擺設
 * @param level 關卡的障礙物、邊界與環境；不給就只有原型關的停車場
 * @param weather 天氣（core/weather.ts 的 resolveWeather）；不給 = 黃昏
 * @param ambientFx 會自己動的環境效果（落葉、雨絲、閃電）與跟車鏡頭的遮擋半透明要不要有；`?fx=off` 傳 false
 * @param terrain 斜坡關（整關一個坡面）或錯層車庫的地形；不給 = 平地
 */
export function createGameScene(
  renderer: WebGLRenderer,
  quality: QualitySettings,
  spot: ParkingSpot,
  start: VehiclePlacement,
  level?: ObstacleSource &
    EnvironmentSource & {
      readonly id?: string;
      readonly paint: string;
      readonly goal?: LevelGoal;
      readonly markingsFt?: readonly LevelMarkingFt[];
    },
  weather: WeatherId = 'dusk',
  ambientFx = true,
  terrain?: Terrain,
): GameScene {
  // 這種天氣的全部數值；太陽（夜晚是月亮）的方向與天空裡的圓盤位置是同一個向量。
  const site = sitePlanOf(level);
  const preset = weatherPreset(weather, site?.hazeScale);
  const split = terrain?.split;
  const sunDirection = directionToSun(
    // 少數關卡的太陽方位另外指定（樓的影子才落得到場地上）；其餘是這種天氣的預設。
    degToRad(sunAzimuthDeg(weather, level?.id)),
    degToRad(preset.sun.elevationDeg),
  );

  // 材質庫：建築、擺設、車身的程序化 PBR 貼圖用 GPU 烘（同一個算圖器每種表面只烘一次）。
  // 這裡先只設定著色器的細節（建立材質時要用），一張都不烘；場景建好後再烘這一關實際用到的表面（見下面）。
  // 建築與金屬的潮濕程度跟著天氣（地面另有自己的潮濕分布）。
  configureSurfaceLibrary(quality.materials);
  setSurfaceWetness(preset.surfaceWetness);

  // 貼地的霧氣（高度霧）：有水氣的天氣（雨、雷雨、夜晚）才有；要在任何材質編譯之前掛進 three。
  installHeightFog(preset.air);
  // 這種天氣的色調分級：同樣要在任何材質編譯之前換好。
  installToneLook(preset.look);
  // 光柱（路燈的光錐、車頭燈的光柱）：亮度跟著天氣，霧氣流動的時間全場景共用一個。
  const shaftTime = { value: 0 };
  // 場景的深度（high、ultra）：framePipeline 每幀填，光柱被車與樓擋住的那一段才切得掉。
  // 這種天氣有光柱（路燈亮著，或空氣裡有水氣、車頭燈照得出光束）才需要場景的深度。
  const hasShafts = preset.lampsOn || preset.air.headlightShaft > 0;
  const shaftDepth = quality.lightShafts.depthFade && hasShafts ? createShaftDepth() : undefined;
  const shaftAir = (strength: number): ShaftSetup => ({
    air: { strength, fogNearM: preset.fog.nearM, fogFarM: preset.fog.farM, time: shaftTime },
    quality: quality.lightShafts,
    depth: shaftDepth,
  });

  const scene = new Scene();
  // 泛光的門檻與強度跟著天氣：畫這個場景時管線會照著調。
  setScenePost(scene, preset.post);
  if (preset.post.sunFlare > 0) {
    setSceneSun(scene, { direction: sunDirection, color: preset.sun.color });
  }
  if (shaftDepth !== undefined) {
    setSceneShaftDepth(scene, shaftDepth);
  }
  const skyDome = addSkyEnvironment(scene, renderer, quality, { ...preset, sunDirection }).dome;
  scene.add(skyDome);
  // 霧色與天空貼圖在地平線那一圈的霾同色，遠處的地面融進天空，沒有硬邊。
  const fog = new Fog(preset.fog.color, preset.fog.nearM, preset.fog.farM);
  scene.fog = fog;

  // 斜坡關：貼著地面的東西（地面、標線、街景、特效）全部掛在這一組底下，照平地擺好之後整組剪切成坡面（最後面）；
  // 車與障礙物不剪切，各自坐到坡面上。平地關直接加進場景；錯層的車庫也是，靜態的東西一樣一樣抬到所在的那一層。
  const onGround = terrain === undefined || split !== undefined ? scene : new Group();
  const seat = terrain === undefined ? undefined : seatOn(terrain);

  // 有邊界的關卡：四周是環境模組畫的（大賣場、郵局、街道、窄巷…），陰影範圍與地面影子跟著 bounds 走。
  // 沒有邊界的（原型關）：原本那座停車場，一樣東西都不變。
  const bounds = level?.boundsFt;
  const environmentLayout =
    level === undefined ? undefined : createEnvironmentLayout(level, quality.props);
  /** 地面多高（英尺）：錯層的車庫才有。 */
  const floorFt = split === undefined ? undefined : (x: number, z: number) => mToFt(split.ground.heightAt(ftToM(x), ftToM(z)));
  const objects =
    level === undefined || environmentLayout === undefined
      ? []
      : standingObjects(environmentLayout.lot.parkedCars, level.obstaclesFt, floorFt);
  // 場地的燈光：每一盞燈照到哪裡先算好，掛進著色器（同樣要在任何材質編譯之前）。要算一秒左右，等編譯的時候才算。
  // 街上的燈天黑才亮，車庫裡面的白天也亮著。
  const lightInput =
    site?.light === undefined || environmentLayout === undefined || !(preset.lampsOn || site.light.indoor !== undefined)
      ? undefined
      : siteLightInput(site, site.light, objects, preset.lampsOn ? environmentLayout.lot.lamps : [], floorFt, quality.siteLight);
  /** 擋得住頭燈的東西：車與障礙物；燈光算出來的場地還有建築的牆。 */
  const headlightBlocks = lightInput?.blocks ?? objects.flatMap(blocksOf);
  const baked = lightInput === undefined ? undefined : layOutLight(lightInput);
  // 四周要拍一張當環境光的畫質；車庫裡面另外一張。
  const capturesSurroundings = preset.surroundings !== null && usesHdrChain(quality);
  /** 站在 (x, z) 拍四周的位置（英尺）：離地 1.5 m。 */
  const eyeAt = ({ x, z }: PointFt): Vec3 => [x, mToFt((terrain?.heightAt(ftToM(x), ftToM(z)) ?? 0) + 1.5), z];
  const indoors = capturesSurroundings ? site?.light?.indoor?.reflectionAt : undefined;
  const indoorMapAt = indoors === undefined ? undefined : eyeAt(indoors);
  const siteLight = installSiteLight(baked, { raining: preset.rain > 0, indoorMapAt });
  if (lightInput !== undefined) {
    doWhileCompiling(scene, () => {
      bakeLight(lightInput, baked);
      siteLight?.upload();
    });
  }
  // 建築的影子長度有上限：太陽很低時樓的影子不會拉過整個場地（props/shadowReach.ts）。
  const buildingShadowHeightM = buildingShadowMaxHeightM(sunDirection);

  // 陰影範圍固定蓋住整塊場地。
  const shadowBox =
    bounds === undefined
      ? lotShadowBox(spot, sunDirection)
      : boundsShadowBox(site?.shadow ?? bounds, sunDirection, terrain);
  const lights = addLights(
    scene,
    sunDirection,
    quality,
    preset.sun,
    shadowBox,
    preset.hemisphere,
  );
  // 車開出這個範圍（世界座標的外框）才讓陰影範圍跟著車移動。
  const { minX: lotMinX, maxX: lotMaxX, minZ: lotMinZ, maxZ: lotMaxZ } = drivableRect(spot, bounds);

  // 原型關的停車場擺設（固定種子）；有環境模組的關卡不用。
  const lotLayout =
    environmentLayout === undefined
      ? createLotLayout(spot, start, DEFAULT_SEED, quality.props)
      : undefined;
  // 濕地／積水的倒影：有積水的天氣、而且這個級別有開，才多畫一遍鏡像的場景（平面反射）；否則積水只映天空。
  // 斜坡關的鏡子跟著坡面傾斜；錯層的車庫地面不是一片平面，積水只映天空。
  const mirrorMode = groundMirrorMode(quality.ground, preset.ground.reflection);
  const groundMirror = split !== undefined && mirrorMode === 'planar' ? 'sky' : mirrorMode;
  const reflection =
    groundMirror === 'planar' && quality.ground.reflection !== null
      ? createGroundReflection(renderer, quality.ground.reflection, terrain?.gradientAt(0, 0))
      : undefined;
  // 雨滴打在積水上的漣漪：正在下雨而且會動的環境效果開著才有；時間每幀往前走（定格截圖停在 0）。
  const rippleTime = { value: 0 };
  // 室內車庫：沒有戶外那一大片柏油，地坪、天花板、樑與燈管是車庫的外殼（props/garageShell.ts）。
  const garage =
    level?.environment === INDOOR_ENVIRONMENT && bounds !== undefined && site === undefined
      ? createGarageShell({ ...level, boundsFt: bounds }, quality.props, usesHdrChain(quality))
      : undefined;
  if (garage !== undefined) {
    scene.add(garage.root);
    cutRoofAboveCeiling(scene, garage.roof, terrain);
  }
  const ground = garage !== undefined || site?.outdoors === false ? undefined : createGround(
    DEFAULT_SEED,
    quality.ground,
    renderer.capabilities.getMaxAnisotropy(),
    // 路緣石與車擋又矮又長，低角度的太陽下陰影貼圖畫不完整；它們落在地面上的影子由地面著色器直接算。
    bounds === undefined || level === undefined
      ? groundEdgeShadows(
          spot,
          spot.headingRad,
          sunDirection,
          lotGroundEdgeBoxes(
            spot,
            lotLayout?.wheelStops ?? [],
            shadowNormalBias(shadowBox.right - shadowBox.left, quality.shadowMapSize),
          ),
        )
      : groundEdgeShadows({ x: 0, z: 0 }, 0, sunDirection, boundsEdgeBoxes(bounds, level)),
    preset.ground,
    {
      reflection: reflection?.uniforms,
      // 環境貼圖與天空穹頂是同一張天空、倍率不同：只映天空的積水照穹頂的亮度映。
      skyScale: preset.sky.intensity / preset.sky.environmentIntensity,
      ripples: ambientFx && preset.rain > 0 ? { rain: preset.rain, time: rippleTime } : undefined,
    },
    terrain?.gradientAt(0, 0),
  );
  if (ground !== undefined) {
    onGround.add(ground);
  }
  const streams = [...(site?.gutters ?? []), ...(site?.runoff ?? [])];
  if (streams.length > 0 && reflection !== undefined && preset.rain > 0) {
    onGround.add(createGutterWater(streams, reflection.uniforms, rippleTime, terrain !== undefined));
  }
  // 斜坡關：坡面只到坡頂為止，再過去是水平的橫街（props/hillVista.ts）；地面的邊緣停在那裡，不跟著車走。
  const top = terrain === undefined || site?.hill === undefined ? undefined : hillEnds(site.hill, terrain).top;
  const groundX = (carX: number): number =>
    top === undefined ? carX : ftToM(top.startXFt) - (top.direction * GROUND_CONFIG.sizeM) / 2;

  // 亮著的路燈登記給鏡頭光暈（有太陽的天氣只有太陽起光暈）。佈局裡燈的座標是 props 這個物件的本地座標。
  const registerFlareLamps = (props: Object3D, lamps: readonly PropPlacement[]): void => {
    if (!preset.lampsOn || preset.post.lampFlare <= 0) {
      return;
    }
    props.updateMatrixWorld();
    setSceneLamps(scene, {
      heads: lamps.map((lamp) => {
        const head = lampHeadPosition(lamp);
        const position = new Vector3(head.x, head.y, head.z).applyMatrix4(props.matrixWorld);
        position.y += terrain?.heightAt(position.x, position.z) ?? 0;
        return position;
      }),
      color: LOT_PROPS_CONFIG.lampGlowColor,
    });
  };

  // 目標車位的標線與發光標記：錯層的車庫裡整組在目標那一層。
  const targetDeck = new Group();
  targetDeck.position.y = split?.ground.heightAt(spot.x, spot.z) ?? 0;
  onGround.add(targetDeck);

  // 標線貼在地面上：鏡像之後還在原地，不畫進倒影。
  // exit 關的 spot 是出口帶：不畫車位的外框，畫出口線、EXIT 字、箭頭與一面牌子（漆面自己標了不進倒影）。
  if (level?.goal === 'exit') {
    targetDeck.add(createExitMarking(spot, preset.lampsOn));
  } else {
    const spotMarkings = createSpotMarkings(spot);
    spotMarkings.userData[SKIP_GROUND_REFLECTION] = true;
    targetDeck.add(spotMarkings);
  }
  if (level?.markingsFt !== undefined && level.markingsFt.length > 0) {
    onGround.add(createLevelMarkings(level.markingsFt, preset.lampsOn));
  }
  if (lotLayout !== undefined) {
    // 路緣石與車擋只是擺設：沒有碰撞，也不進停車判定。
    onGround.add(createCurbs(spot), createWheelStop(spot));
    // 場地擺設（路燈、柱子、建築、圍欄、樹、背景車、小細節）同樣只是擺設：固定種子、全部用 InstancedMesh。
    const lotProps = createLotProps(
      spot,
      lotLayout,
      quality.props,
      usesHdrChain(quality),
      preset.lampsOn,
      'classic',
      buildingShadowHeightM,
      shaftAir(preset.air.lampShaft),
      preset.post.lampLightScale,
    );
    onGround.add(lotProps);
    registerFlareLamps(lotProps, lotLayout.lamps);
  } else if (environmentLayout !== undefined) {
    // bounds 外面的建築、招牌、背景車、路燈…；bounds 裡面沒有穿得過去的東西。
    const environment = createEnvironment(
      spot,
      environmentLayout,
      quality.props,
      usesHdrChain(quality),
      preset.lampsOn,
      // 上限是照平地的高度算的，坡上不適用。
      terrain === undefined ? buildingShadowHeightM : Infinity,
      shaftAir(preset.air.lampShaft),
      siteLight === undefined ? preset.post.lampLightScale : 0,
      split === undefined ? seat : undefined,
    );
    onGround.add(environment);
    if (site !== undefined) {
      const { trees, lamps } = environmentLayout.lot;
      const { meshDetail } = quality.props;
      const rain = preset.rain > 0 ? { reflection: reflection?.uniforms } : undefined;
      onGround.add(...createSite(site, meshDetail, environment, [...trees, ...lamps], preset.lampsOn, rain, terrain));
      if (terrain !== undefined && site.hill !== undefined) {
        onGround.add(uprightGroup(terrain, [createHillVista(site.hill, terrain, meshDetail, preset.fog)]));
      }
    }
    if (split !== undefined) {
      liftInstances(environment, split.ground);
    } else if (terrain !== undefined) {
      standUpright(environment, UPRIGHT_PROPS, terrain);
      // 背景車已經各自坐在坡面上，不能再跟著剪切。
      const parkedCars = environment.getObjectByName('parkedCars');
      if (parkedCars !== undefined) {
        scene.add(parkedCars);
      }
    }
    registerFlareLamps(environment, environmentLayout.lot.lamps);
  }

  // 關卡的障礙物與邊界：這些才有碰撞。模型的佔地就是碰撞盒。
  // 警報燈與救護車的燈條疊在這些模型上（純視覺）；一開始是相位 0（定格截圖每次都一樣）。
  const obstacles =
    level === undefined ? undefined : createObstacleMeshes(level, quality.props.meshDetail, terrain);
  const beacons =
    obstacles === undefined
      ? undefined
      : createVehicleBeacons(
          obstacles,
          quality.headlights,
          usesHdrChain(quality),
          preset.lampsOn,
          seat,
        );
  if (obstacles !== undefined && beacons !== undefined) {
    beacons.update(NO_ALARMS, 'frozen');
    scene.add(obstacles, beacons.root);
    // 邊界的路緣是整條街長的方塊，跟街景一起剪切才會貼著坡面。
    // 錯層的車庫：四周的牆跟著天花板抬高（牆腳由車庫的外殼補）。
    const boundsMesh = obstacles.getObjectByName('bounds');
    if (split !== undefined && boundsMesh instanceof InstancedMesh) {
      obstacles.remove(boundsMesh);
      obstacles.add(drapedWalls(boundsMesh, split.overhead));
    } else if (terrain !== undefined && boundsMesh !== undefined) {
      onGround.add(boundsMesh);
    }
  }

  // 晚上的場地：亮著燈的車、牆上與桿子上的燈在空氣裡打出的光錐。
  const litCars =
    site?.light === undefined || !preset.lampsOn
      ? undefined
      : createLitCars(site.light.litCars, scene, usesHdrChain(quality), shaftAir(preset.air.headlightShaft));
  if (site !== undefined && litCars !== undefined) {
    scene.add(litCars.root, ...createWallLampCones(site, usesHdrChain(quality), shaftAir(preset.air.lampShaft), floorFt));
  }

  // 目標車位的發光標記：每一關都有（原型關沒有環境模組，所以不能掛在 createEnvironment 裡）。
  // 它是玩法標記，`?fx=off` 也顯示，只是不脈動。加在遮擋半透明收集擺設之前也沒關係：它沒有登記。
  const glow = createSpotGlow(spot, ambientFx, preset.spotGlow);
  targetDeck.add(glow.root, glow.veil);

  const car = createCarMesh(
    carOf(start).id,
    quality.vehicleDetail,
    level && { paint: level.paint, lampsOn: preset.lampsOn },
  );
  setCarIndoorGlass(car, garage !== undefined);
  // 斜坡關的車多包一層：外層每幀把車坐到坡面上，裡面照平地的姿態擺。
  const carSeat = terrain === undefined ? undefined : new Group();
  if (carSeat === undefined) {
    scene.add(car.root);
  } else {
    carSeat.matrixAutoUpdate = false;
    scene.add(carSeat.add(car.root));
  }
  // 頭燈照地：掛在車底下，跟著車走、跟著車頭轉。只有遊戲場景的車有，展示台的沒有。
  // 晴天與雨後的白天不開大燈，車頭前方沒有光。
  const headlightPoolScale = !preset.lampsOn ? 0 : garage === undefined ? 1 : GARAGE_CONFIG.headlightPoolScale;
  const headlights = createCarHeadlights(
    quality.headlights,
    usesHdrChain(quality),
    shaftAir(preset.air.headlightShaft),
    headlightPoolScale,
    carOf(start),
  );
  car.root.add(headlights.root);
  let headlightReachM: number = HEADLIGHT_CONFIG.lightDistanceM;
  // 天黑時尾燈周圍有一圈紅暈。
  const tailGlow = isNight(weather) ? createTailGlow(car, usesHdrChain(quality)) : undefined;
  if (tailGlow !== undefined) {
    car.root.add(tailGlow.root);
  }

  // 光斑打在路緣上：路緣石、車擋、人行道比貼地的光斑高，在它們的頂面與立面補上同樣的光（世界座標，不掛在車上）。
  // 斜坡關不做：貼片的位置是照平地的光斑算的。
  const raisedPool =
    terrain === undefined
      ? createRaisedPoolLight(
          raisedBoxesOf(spot, lotLayout, environmentLayout, level),
          quality.headlights,
          usesHdrChain(quality),
          headlightPoolScale,
          site === undefined ? undefined : raisedEdgesM(site, mToFt(HEADLIGHT_CONFIG.raisedSurfaces.cellM)),
        )
      : undefined;
  if (raisedPool !== undefined) {
    scene.add(raisedPool.mesh);
  }
  let reversingLit = false;

  // 倒車輪胎痕、灰塵、落葉、雨絲：純視覺的小效果，數量跟著畫質級別走。下雨時不揚灰塵、不飄落葉；
  // 室內車庫的環氧地坪上也沒有灰塵與落葉。
  const dusty = preset.rain === 0 && level?.environment !== INDOOR_ENVIRONMENT;
  const effects = createSceneEffects(quality, spot, start, DEFAULT_SEED, {
    // 只在光裡看得到的雨，大半是看不見的：多下幾倍，燈下才夠密。
    rainStreaks: ambientFx ? RAIN_CONFIG.maxStreaks[quality.level] * preset.rain * (siteLight === undefined ? 1 : 4) : 0,
    rainLight: siteLight,
    sparseRain: quality.level === 'low',
    leaves: ambientFx && dusty,
    dust: dusty,
    ...(split === undefined ? {} : { heightAt: split.ground.heightAt }),
  });
  // 輪胎痕貼地，雨絲、灰塵、落葉很細：縮小畫進倒影只是雜訊，整組都不畫。
  effects.root.userData[SKIP_GROUND_REFLECTION] = true;
  onGround.add(effects.root);

  // 閃電：依固定的時間表，短暫提高補光、環境光與天空，霧色往閃光色靠；同時在場地外面的天空畫出電弧。
  // 定格截圖的時間由 showWeatherAt 指定（`?cam=…&t=2` 正好是第一道）；沒指定就是時間 0，「沒有在閃」。
  const lightning =
    ambientFx && preset.lightning ? createLightning(DEFAULT_SEED + LIGHTNING_SEED_OFFSET) : undefined;
  const arcs =
    lightning === undefined
      ? undefined
      : createLightningArcs(
          DEFAULT_SEED + LIGHTNING_SEED_OFFSET,
          lightningStrikeArea(spot, bounds),
          usesHdrChain(quality),
          preset.fog,
        );
  if (arcs !== undefined) {
    scene.add(arcs.root);
  }
  const fogBaseColor = new Color(preset.fog.color);
  const flashColor = new Color(LIGHTNING_CONFIG.flashColor);
  let weatherSeconds = 0;
  let shownFlash = 0;
  /** 把閃電擺到目前的累積時間：閃光強度變了才動燈光；電弧跟著同一個強度。 */
  const showLightning = (): void => {
    if (lightning === undefined) {
      return;
    }
    const flash = lightning.flashAt(weatherSeconds);
    if (flash !== shownFlash) {
      shownFlash = flash;
      applyFlash(flash);
    }
    arcs?.show(lightning.strikeIndex(), flash);
  };
  const applyFlash = (flash: number): void => {
    lights.scaleFill(1 + LIGHTNING_CONFIG.hemisphereBoost * flash);
    scene.environmentIntensity =
      preset.sky.environmentIntensity * (1 + LIGHTNING_CONFIG.environmentBoost * flash);
    setSkyDomeIntensity(skyDome, preset.sky.intensity * (1 + LIGHTNING_CONFIG.skyBoost * flash));
    fog.color.copy(fogBaseColor).lerp(flashColor, LIGHTNING_CONFIG.fogBlend * flash);
  };

  // 遮擋半透明：擺設都就位了才收集（佔地方塊要換成世界座標）。玩家車沒有登記，不會被淡掉。
  // 斜坡關這時還沒剪切：方塊留在平地的座標，之後拿搬回平地的鏡頭位置去比。
  if (onGround !== scene) {
    scene.add(onGround);
  }
  const occlusion = createOcclusionFade(scene, !ambientFx);
  const staticShadow = keepStaticShadow(scene, lights.sun, carSeat ?? car.root);
  // 被撞的車晃動：實例的矩陣經過遮擋半透明改（正淡著的車動的是替身）。`?fx=off` 不晃，也就不建立。
  const swayMeshes =
    !ambientFx || obstacles === undefined || level === undefined
      ? undefined
      : createSwayMeshes(obstacles, level, occlusion, (index, matrix) => {
          beacons?.move(index, matrix);
          litCars?.move(index, matrix);
          staticShadow.redraw();
        }, terrain);

  // 場景裡的東西都建好了：只烘這一關實際用到的表面（每一關大約用到庫的一半到三分之二）。
  // 要在第一次畫之前；沒烘的表面維持中性貼圖，之後才出現的庫材質頂多是沒有紋路的底色。
  prepareSurfaceLibrary(renderer, quality.materials, surfacesUsedIn(scene));

  // 倒影那一遍不畫地面自己，也不畫貼地的標記、光斑與細小的粒子（各自標了 SKIP_GROUND_REFLECTION）。
  // 登記之後，framePipeline 每一幀畫主畫面之前會先畫倒影。
  if (reflection !== undefined) {
    reflection.exclude([...(ground === undefined ? [] : [ground]), ...collectReflectionSkips(scene)]);
    registerGroundReflection(scene, reflection);
  }

  // 跟車鏡頭的擋塊：與遮擋半透明讀同一份登記，但 `?fx=off` 也要有（鏡頭不該因為關了特效就跑進牆裡）。
  const cameraBlockers = collectCameraBlockers(scene);

  if (terrain !== undefined && split === undefined) {
    onGround.matrixAutoUpdate = false;
    onGround.matrix.copy(shearMatrix(terrain));
    onGround.matrixWorldNeedsUpdate = true;
  }

  // 全部就位之後，站在場地中間拍一次四周當環境光（車的倒影、陰影裡的補光），半球補光只留一點。
  if (preset.surroundings !== null && capturesSurroundings) {
    tintSkyDome(skyDome, preset.surroundings.skyTint);
    // 閃的燈（救護車、警報）不拍：剛好亮著的那一瞬間會變成一直都在的紅光。
    const passing = [car.root, targetDeck, effects.root, ...(beacons === undefined ? [] : [beacons.root])];
    const captureAt = ([x, y, z]: Vec3): Texture =>
      captureLocalReflection(renderer, scene, { x: ftToM(x), y: ftToM(y), z: ftToM(z) }, passing);
    const middle = { x: mToFt((start.x + spot.x) / 2), z: mToFt((start.z + spot.z) / 2) };
    scene.environment = captureAt(eyeAt(site?.light?.reflectionAt ?? middle));
    scene.environmentIntensity = 1;
    if (indoorMapAt !== undefined) {
      siteLight?.showIndoors(renderer, captureAt(indoorMapAt));
    }
    // 拍的時候目標那一層（出口標誌）藏著，存下來的靜物影子裡沒有它：重存一次。
    staticShadow.redraw();
    tintSkyDome(skyDome);
    lights.scaleFill(preset.surroundings.fill);
  }

  return {
    scene,
    cameraBlockers,
    fadeOccluders(cameraPosition, pose, enabled, frameSeconds, fromAbove) {
      const { x, y, z } = cameraPosition;
      occlusion.update(
        terrain === undefined ? cameraPosition : { x, y: y - viewHeightAt(terrain, x, z), z },
        pose,
        enabled,
        frameSeconds,
        fromAbove,
      );
    },
    drawAssistViews(draw, fromAbove) {
      // 小畫面用的是別的鏡頭：地面不取主鏡頭的倒影貼圖（退回只映天空）。
      const drawViews = (): void => {
        if (reflection === undefined) {
          draw();
        } else {
          reflection.drawWithout(draw);
        }
      };
      glow.drawHidden(() => {
        effects.drawWithoutDust(() => {
          occlusion.drawUnfaded(drawViews, fromAbove);
        });
      });
    },
    showWeatherAt(timeSeconds) {
      weatherSeconds = Math.max(weatherSeconds, timeSeconds);
      showLightning();
    },
    centerRainOn(x, z) {
      effects.centerRainOn(x, z);
    },
    lightningStrike() {
      const shown = arcs?.shown();
      return shown !== undefined && shown.visible ? shown.strikeIndex : undefined;
    },
    lightningStrikes: () => (lightning === undefined ? 0 : lightning.strikeIndex() + 1),
    updateSpotGlow(parked, frameSeconds) {
      glow.show(parked, frameSeconds);
    },
    spotGlow: () => glow.snapshot(),
    updateBeacons(alarms, motion) {
      beacons?.update(alarms, motion);
    },
    updateSways(sways) {
      swayMeshes?.update(sways);
    },
    swayTiltDeg: (index) => swayMeshes?.tiltDeg(index) ?? 0,
    groundMirror,
    update(pose, frameSeconds = 0) {
      updateCarMesh(car, pose);
      if (carSeat !== undefined && terrain !== undefined) {
        carSeat.matrix.copy(seatVehicle(terrain, pose));
        carSeat.matrixWorldNeedsUpdate = true;
      }
      raisedPool?.update(pose, reversingLit);
      const groundM = terrain?.heightAt(pose.x, pose.z) ?? 0;
      siteLight?.moveCar(pose, groundM, carOf(start).widthM, carOf(start).lengthM);
      // 頭燈照到前面的車或牆為止。光慢一點點跟上，開過前車的車角時才不會一跳一跳；定格（0 秒）直接到位。
      const follow = frameSeconds === 0 ? 1 : 1 - Math.exp(-frameSeconds / HEADLIGHT_CONFIG.reachSeconds);
      headlightReachM += (clearAheadM(headlightBlocks, pose, carOf(start), groundM) - headlightReachM) * follow;
      headlights.setReach(headlightReachM);
      effects.update(pose, frameSeconds);
      // 光柱裡的霧氣流動：`?fx=off` 不走時間（光柱照樣畫，只是靜止的）。
      if (ambientFx) {
        shaftTime.value += frameSeconds;
        rippleTime.value += frameSeconds;
        litCars?.update(shaftTime.value);
      }
      glow.advance(frameSeconds);
      weatherSeconds += frameSeconds;
      showLightning();

      // 車在場地裡時陰影範圍不動；開出去多遠，範圍就跟著平移多遠。
      // 先算「開出去多遠」再加：在場地裡剛好是 0，沒有捨入誤差，靜物的影子才不會白白重畫。
      const sunX = shadowBox.targetX + (pose.x - Math.min(Math.max(pose.x, lotMinX), lotMaxX));
      const sunZ = shadowBox.targetZ + (pose.z - Math.min(Math.max(pose.z, lotMinZ), lotMaxZ));
      if (lights.aimAt(sunX, sunZ, terrain?.heightAt(sunX, sunZ))) {
        staticShadow.redraw();
      }

      // 地面跟著車走，車怎麼開都開不到邊緣。柏油的紋路是著色器用世界座標算的，
      // 網格平移時紋路留在原地，不會跟著滑動或跳格。
      if (ground !== undefined) {
        ground.position.x = groundX(pose.x);
        ground.position.z = pose.z;
      }
    },
    setInteriorView(enabled) {
      setCarInteriorView(car, enabled);
    },
    setHoodView(enabled) {
      setCarHoodView(car, enabled);
    },
    setLights(lights) {
      setCarLights(car, lights);
      tailGlow?.show(lights.braking);
      if (siteLight !== undefined) {
        // 晚上的場地：車尾的光與別的燈一樣，照在地上、路緣與牆上。
        siteLight.setRearLamps(lights);
        return;
      }
      headlights.setReversing(lights.reversing);
      // 路緣上的倒車燈光：下一次 update 重填貼片時才看得到（每幀都會 update）。
      reversingLit = lights.reversing;
    },
  };
}
