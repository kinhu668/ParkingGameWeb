// 玩家開的車：模型的共同介面、燈號、鏡頭切換時的調整，與每一幀的擺放。每台車的建模各自一個檔案。
// 建模約定：車頭朝本地 −Z、右側是本地 +X、輪胎著地點在 y = 0、原點在車身中心的地面投影。
// 外框（含後視鏡與輪胎）是 playerCars.ts 的長寬高；碰撞與停車判定用那裡的數值，不讀模型。
import { MeshPhysicalMaterial, MeshStandardMaterial, type Group, type Mesh } from 'three';
import { forward, headingToRotationY } from '../core/heading';
import { mphToMps } from '../core/units';
import type { VehicleDetail } from '../render/quality';
import { CAR_VISUAL_CONFIG as VISUAL } from '../render/renderConfig';
import type { DriveInput, VehiclePose } from './bicycleModel';
import type { Gear } from './gearbox';
import { createBoxersedan } from './hero/boxersedan';
import { createGtcoupe } from './hero/gtcoupe';
import { createHothatch } from './hero/hothatch';
import { createLiftback } from './hero/liftback';
import { createSofttop } from './hero/softtop';
import { createTurbosedan } from './hero/turbosedan';
import { PLAYER_CARS, type PlayerCarId } from './playerCars';
import { createSedanMesh } from './sedanMesh';

/** 燈號狀態。 */
export interface CarLights {
  /** 煞車燈（尾燈加亮）。 */
  readonly braking: boolean;
  /** 倒車燈。 */
  readonly reversing: boolean;
}

/** 車漆：底色、底漆的粗糙度與金屬感。 */
export interface CarPaint {
  readonly color: number;
  readonly roughness: number;
  readonly metalness: number;
}

export interface CarMesh {
  /** 整台車；位置與 rotation.y 由 updateCarMesh 設定。 */
  readonly root: Group;
  /** 兩個前輪的轉向樞軸（左、右）。 */
  readonly frontWheelPivots: readonly [Group, Group];
  /** 四個輪子的滾動軸（前左、前右、後左、後右）；rotation.x 隨行駛距離轉。 */
  readonly wheelSpinners: readonly Group[];
  /** 輪胎的半徑（公尺）：走多遠換算成轉多少。 */
  readonly wheelRadiusM: number;
  /** 方向盤；rotation.z 隨轉向角轉。 */
  readonly steeringWheel: Group;
  /** 烤漆車殼與它的車漆；雙色的車是引擎蓋與車頂的那一色。 */
  readonly body: Mesh;
  readonly paint: CarPaint;
  /** 前擋、側窗、後擋玻璃。駕駛座視角藏起來，視線不隔著一層深色玻璃。 */
  readonly glass: Mesh;
  /** 玻璃在戶外的粗糙度（室內比較霧，見 setCarIndoorGlass）。 */
  readonly glassRoughness: number;
  /** 尾燈與倒車燈的材質；亮度由 setCarLights 設定。 */
  readonly taillightMaterial: MeshStandardMaterial;
  readonly reverseLightMaterial: MeshStandardMaterial;
  /** 沒踩煞車時尾燈的亮度：開著大燈的天氣亮著，白天幾乎不亮。 */
  readonly tailGlow: number;
  /** 上一次擺放的位置，用來算輪子滾了多遠；還沒擺過是 undefined。 */
  lastPlacement: { readonly x: number; readonly z: number } | undefined;
}

/** 這一關的車長什麼樣子。 */
export interface CarLook {
  /** 漆色的名字（playerCars.ts 的 paints）。 */
  readonly paint: string;
  /** 開著大燈的天氣（黃昏、雨、夜、車庫）：跳燈升起來。 */
  readonly lampsOn: boolean;
}

/** 建一台車：細分程度（CAR_DETAIL_CONFIG）與外觀。 */
export type CarBuilder = (detail: VehicleDetail, look: CarLook) => CarMesh;

/** 每台車的建模函式。 */
const CAR_BUILDERS: Readonly<Record<PlayerCarId, CarBuilder>> = {
  sedan: createSedanMesh,
  liftback: createLiftback,
  softtop: createSofttop,
  gtcoupe: createGtcoupe,
  hothatch: createHothatch,
  turbosedan: createTurbosedan,
  boxersedan: createBoxersedan,
};

/** 建一台玩家開的車；look 不給 = 第一種漆色、大燈沒開。 */
export function createCarMesh(id: PlayerCarId, detail: VehicleDetail = 'high', look?: CarLook): CarMesh {
  return CAR_BUILDERS[id](detail, look ?? { paint: PLAYER_CARS[id].paints[0], lampsOn: false });
}

/**
 * 駕駛座視角開關：開啟時藏起玻璃（雙面的，從車裡看也是一層深色），視線才清楚；車殼、頂篷、柱子、儀表板都留著，
 * 所以畫面上方是頂篷、兩側是 A 柱、下方是儀表板與引擎蓋。關閉就恢復外觀。玻璃本來就不投影，車影不變。
 */
export function setCarInteriorView(car: CarMesh, enabled: boolean): void {
  car.glass.visible = !enabled;
}

/** 室內的玻璃：主光是代替整片日光燈的一盞平行光，照在光滑的後擋上會變成一顆刺眼的白點；霧一點、反光弱一點就只剩一片柔光。 */
const INDOOR_GLASS_ROUGHNESS = 0.4;

/** 室內（車庫）開關：開啟時玻璃換成較粗的 INDOOR_GLASS_ROUGHNESS（頂燈不會在後窗上打出一顆亮斑），關閉就恢復戶外的光滑玻璃。只改數值，不必重新編譯著色器。 */
export function setCarIndoorGlass(car: CarMesh, enabled: boolean): void {
  const glass = car.glass.material;
  if (glass instanceof MeshStandardMaterial) {
    glass.roughness = enabled ? INDOOR_GLASS_ROUGHNESS : car.glassRoughness;
  }
}

/**
 * 引擎蓋視角開關：開啟時烤漆換成 hoodViewPaint 的數值（掠射反光收斂，看得出車色與摺線），關閉就恢復。
 * 只改材質的數值、不換材質也不增減功能（清漆始終開著），所以切換鏡頭不必重新編譯著色器。
 */
export function setCarHoodView(car: CarMesh, enabled: boolean): void {
  const paint = car.body.material;
  if (!(paint instanceof MeshPhysicalMaterial)) {
    return;
  }
  const hood = VISUAL.hoodViewPaint;
  paint.metalness = enabled ? hood.metalness : car.paint.metalness;
  paint.specularIntensity = enabled ? hood.specularIntensity : 1;
  paint.clearcoat = enabled ? hood.clearcoat : VISUAL.clearcoat;
}

/** 比這慢不算往反方向滑：頂著東西踩油門時，車每一步都被彈回一點點，煞車燈不跟著閃。 */
const ROLLING_BACK_MPS = mphToMps(0.5);

/**
 * 由駕駛輸入、車速與檔位決定燈號（與 bicycleModel 的車速規則一致，但不影響物理）：
 * 剎車、或油門與行進方向相反（正在煞車）→ 煞車燈；掛著 R 檔 → 倒車燈（停著沒踩油門也亮）。
 */
export function carLightsFor(input: DriveInput, speedMps: number, gear: Gear): CarLights {
  return {
    braking: input.brake === true || speedMps * input.throttle < -ROLLING_BACK_MPS,
    reversing: gear === 'reverse',
  };
}

/** 套用燈號：煞車時尾燈加亮，倒車時倒車燈亮。 */
export function setCarLights(car: CarMesh, lights: CarLights): void {
  car.taillightMaterial.emissiveIntensity = lights.braking
    ? VISUAL.brakeLightEmissiveIntensity
    : car.tailGlow;
  car.reverseLightMaterial.emissiveIntensity = lights.reversing
    ? VISUAL.reverseLightEmissiveIntensity
    : 0;
}

/** 把模型擺到指定姿態：車身位置與朝向、前輪與方向盤的轉向角；輪子依這次與上次位置的距離滾動。 */
export function updateCarMesh(car: CarMesh, pose: VehiclePose): void {
  // 沿車頭方向走了多遠（倒車為負）。輪子頂端往前走 = 繞 +X 軸負轉。
  if (car.lastPlacement !== undefined) {
    const ahead = forward(pose.headingRad);
    const traveledM =
      (pose.x - car.lastPlacement.x) * ahead.x + (pose.z - car.lastPlacement.z) * ahead.z;
    const rollRad = -traveledM / car.wheelRadiusM;
    for (const spinner of car.wheelSpinners) {
      spinner.rotation.x = (spinner.rotation.x + rollRad) % (2 * Math.PI);
    }
  }
  car.lastPlacement = { x: pose.x, z: pose.z };

  car.root.position.set(pose.x, 0, pose.z);
  car.root.rotation.y = headingToRotationY(pose.headingRad);
  const steerRotationY = headingToRotationY(pose.steerRad);
  for (const pivot of car.frontWheelPivots) {
    pivot.rotation.y = steerRotationY;
  }
  // 從駕駛看過去，向右打是順時針 = 繞朝向駕駛的軸負轉。
  car.steeringWheel.rotation.z = -pose.steerRad * VISUAL.steeringRatio;
}
