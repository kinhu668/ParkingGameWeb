// 規格的轎車（原型關與測試用）：放樣的曲面車殼（carBody.ts）與併進去的配件（carFittings.ts：保險桿、燈組、車牌、門縫）、
// 內裝（carInterior.ts）、輪子（carWheel.ts）、後視鏡、雨刷、輪拱內襯，以及頭燈／尾燈／倒車燈／方向燈的材質。
// 外框（含後視鏡與輪胎）剛好是 VehicleConfig 的長寬高。
import {
  BoxGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  type BufferGeometry,
  type Material,
} from 'three';
import { addLensFlutes, addPaintFinish, addStreetReflection } from '../materials/carFinish';
import { createSurfaceMaterial } from '../materials/surfaceMaterial';
import type { VehicleDetail } from '../render/quality';
import { CAR_DETAIL_CONFIG, CAR_VISUAL_CONFIG as VISUAL } from '../render/renderConfig';
import { BODY_LAYOUT, bodyTopHeightM, type BodyPart } from './carBody';
import {
  DOOR_MIRROR_SIZE_M,
  createBeamGeometry,
  createBodyGeometries,
  createDoorMirrorShellGeometry,
  doorMirrorCenter,
} from './carFittings';
import { createCarInterior } from './carInterior';
import type { CarMesh, CarPaint } from './carMesh';
import type { PlayerCar } from './playerCars';
import { createBrakeDiscGeometry, createRimGeometry, createTireGeometry } from './carWheel';
import { VEHICLE_CONFIG_SI } from './vehicleConfig';

const PAINT: CarPaint = {
  color: VISUAL.bodyColor,
  roughness: VISUAL.bodyRoughness,
  metalness: VISUAL.bodyMetalness,
};

/** 輪胎貼圖繞一圈重複幾次（一次有 4 道人字溝）。 */
const TIRE_PATTERN_REPEATS = 6;
const HALF_WHEELBASE_M = VEHICLE_CONFIG_SI.wheelbaseM / 2;

function shadowMesh(geometry: BufferGeometry, material: Material): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** 輪胎的材質：胎面的人字溝與胎壁的稜線、凸字繞著輪軸鋪（材質庫的 tire，圓柱座標）。 */
function createTireMaterial(): MeshStandardMaterial {
  return createSurfaceMaterial('tire', {
    space: 'radial',
    color: VISUAL.tireColor,
    roughness: VISUAL.tireRoughness,
    radial: [TIRE_PATTERN_REPEATS, VISUAL.wheelWidthM / 2, VISUAL.rimRadiusM, VISUAL.wheelRadiusM],
  });
}

/** 輪圈的材質：拋光的合金（材質庫的 chrome，用輪圈的顏色與粗糙度）。 */
function createRimMaterial(): MeshStandardMaterial {
  return createSurfaceMaterial('chrome', {
    space: 'local',
    color: VISUAL.rimColor,
    roughness: VISUAL.rimRoughness,
    metalness: VISUAL.rimMetalness,
  });
}

/** 燈殼材質：color 是沒亮時的顏色，glowColor 是發光的顏色。 */
function lamp(color: number, glowColor: number, intensity: number): MeshStandardMaterial {
  const material = new MeshStandardMaterial({
    color,
    emissive: glowColor,
    emissiveIntensity: intensity,
    roughness: 0.2,
  });
  addLensFlutes(material);
  return material;
}

/**
 * 車外後視鏡：往前收小的流線形鏡殼（烤漆）、朝後的黑色鏡框與鏡面、接到車門的支臂。
 * 從駕駛座看過去是「黑框裡一面鏡子」，不是一顆浮著的色塊。
 * 鏡殼最外側剛好在車寬的一半，所以整台車的外框寬度等於 VehicleConfig 的車寬。
 */
function createMirror(side: number, paint: Material, trim: Material, mirrorGlass: Material): Group {
  const { shell: shellM, arm: armM } = DOOR_MIRROR_SIZE_M;
  const mirror = new Group();
  mirror.name = 'doorMirror';
  mirror.position.set(...doorMirrorCenter(side));
  mirror.add(shadowMesh(createDoorMirrorShellGeometry(side), paint));
  // 鏡框比鏡殼小一圈（讓出鏡殼的圓角）、貼在朝後的那一面；鏡面再比鏡框小一圈。
  const frame = shadowMesh(new BoxGeometry(shellM.x - 0.028, shellM.y - 0.028, 0.012), trim);
  frame.name = 'doorMirror:frame';
  frame.position.z = shellM.z / 2;
  const face = new Mesh(new PlaneGeometry(shellM.x - 0.05, shellM.y - 0.05), mirrorGlass);
  face.name = 'doorMirror:glass';
  face.position.z = shellM.z / 2 + 0.007;
  const arm = shadowMesh(new BoxGeometry(armM.x, armM.y, armM.z), trim);
  arm.position.set(-side * 0.12, -0.035, 0);
  mirror.add(frame, face, arm);
  return mirror;
}

/**
 * 雨刷：兩支靜止的雨刷停在前擋下緣（刷片貼著玻璃橫放、刷臂從集水槽伸上來）。
 * 駕駛座看得到它們在儀表板前方，但低於視線，不擋路。
 */
function createWipers(material: Material): Group {
  const wipers = new Group();
  wipers.name = 'wipers';
  const bladeZM = BODY_LAYOUT.windshieldBaseZM + 0.085;
  const pivotZM = BODY_LAYOUT.windshieldBaseZM + 0.01;
  /** 玻璃（或集水槽）表面上方一點點。 */
  const above = (xM: number, zM: number): readonly [number, number, number] => [
    xM,
    bodyTopHeightM(zM, xM) + 0.014,
    zM,
  ];
  // 左駕：刷臂的軸在左邊與中間，刷片朝右躺。
  for (const [fromXM, toXM] of [
    [-0.56, -0.04],
    [0.06, 0.58],
  ] as const) {
    const blade = new Mesh(
      createBeamGeometry(above(fromXM, bladeZM), above(toXM, bladeZM + 0.03), 0.014),
      material,
    );
    blade.name = 'wiper:blade';
    const middleXM = (fromXM + toXM) / 2;
    const arm = new Mesh(
      createBeamGeometry(above(fromXM + 0.03, pivotZM), above(middleXM, bladeZM + 0.015), 0.01),
      material,
    );
    arm.name = 'wiper:arm';
    wipers.add(blade, arm);
  }
  return wipers;
}

/** @param detail 細分程度（CAR_DETAIL_CONFIG）：low 面數少，high 輪拱與輪胎較圓。外框尺寸兩者相同。 */
export function createSedanMesh(_car: PlayerCar, detail: VehicleDetail): CarMesh {
  // 車身的材質來自材質庫，用物件座標取樣（紋路跟著車走）。
  // 烤漆：清漆底下有金屬片（法線各自歪一點，近看有細碎的反光），清漆層本身是平滑的。
  const paint = createSurfaceMaterial('carPaint', {
    space: 'local',
    ...PAINT,
    clearcoat: VISUAL.clearcoat,
    clearcoatRoughness: VISUAL.minGlossRoughness,
  });
  addPaintFinish(paint, false);
  // 玻璃雙面、不寫深度：隔著它還看得到車艙，也不會擋掉後面的另一片玻璃；從車裡往外看同樣隔著一層。
  const glass = createSurfaceMaterial('glass', {
    space: 'local',
    color: VISUAL.glassColor,
    roughness: VISUAL.minGlossRoughness,
    parameters: {
      transparent: true,
      opacity: VISUAL.glassOpacity,
      depthWrite: false,
      side: DoubleSide,
    },
  });
  addStreetReflection(glass);
  const trim = createSurfaceMaterial('plastic', {
    space: 'local',
    color: VISUAL.trimColor,
    roughness: VISUAL.trimRoughness,
  });
  const headliner = new MeshStandardMaterial({
    color: VISUAL.headlinerColor,
    emissive: VISUAL.headlinerColor,
    emissiveIntensity: VISUAL.headlinerEmissiveIntensity,
    roughness: 1,
  });
  const cabinTrim = new MeshStandardMaterial({
    color: VISUAL.cabinTrimColor,
    emissive: VISUAL.cabinTrimColor,
    emissiveIntensity: VISUAL.cabinTrimEmissiveIntensity,
    roughness: 0.9,
  });
  const taillightMaterial = lamp(
    VISUAL.taillightColor,
    VISUAL.taillightColor,
    VISUAL.taillightEmissiveIntensity,
  );
  const reverseLightMaterial = lamp(VISUAL.reverseLightOffColor, VISUAL.reverseLightColor, 0);
  const chrome = createSurfaceMaterial('chrome', {
    space: 'local',
    color: VISUAL.chromeColor,
    roughness: VISUAL.chromeRoughness,
    metalness: 1,
  });
  addStreetReflection(chrome);
  const plate = new MeshStandardMaterial({
    color: VISUAL.plateColor,
    roughness: VISUAL.plateRoughness,
  });
  const bodyMaterials: Readonly<Record<BodyPart, Material>> = {
    paint,
    glass,
    trim,
    headlight: lamp(VISUAL.headlightColor, VISUAL.headlightColor, VISUAL.headlightEmissiveIntensity),
    taillight: taillightMaterial,
    reverseLight: reverseLightMaterial,
    indicator: lamp(VISUAL.indicatorColor, VISUAL.indicatorColor, VISUAL.indicatorEmissiveIntensity),
    chrome,
    plate,
    headliner,
    cabinTrim,
  };

  const root = new Group();

  // 車殼：每個材質分區一個網格。玻璃不投影，陽光才照得進車艙。
  const bodyMeshes = new Map<BodyPart, Mesh>();
  for (const [part, geometry] of createBodyGeometries(detail)) {
    const mesh = shadowMesh(geometry, bodyMaterials[part]);
    mesh.castShadow = part !== 'glass';
    mesh.name = `body:${part}`;
    bodyMeshes.set(part, mesh);
    root.add(mesh);
  }
  const body = bodyMeshes.get('paint');
  const glassMesh = bodyMeshes.get('glass');
  if (body === undefined || glassMesh === undefined) {
    throw new Error('車殼缺少烤漆或玻璃分區');
  }

  const mirrorGlass = new MeshStandardMaterial({
    color: VISUAL.mirrorGlassColor,
    roughness: VISUAL.minGlossRoughness,
    metalness: 1,
  });
  const interior = createCarInterior(mirrorGlass, detail);
  root.add(interior.root);

  root.add(createMirror(-1, paint, trim, mirrorGlass), createMirror(1, paint, trim, mirrorGlass));
  root.add(createWipers(trim));

  // 輪子：樞軸（轉向，繞 Y）→ 滾動軸（繞 X）→ 輪胎、輪圈、煞車盤。幾何的外側面朝 +X，左側轉半圈。
  const { wheelSegments } = CAR_DETAIL_CONFIG[detail];
  const tireGeometry = createTireGeometry(wheelSegments);
  const rimGeometry = createRimGeometry(wheelSegments);
  const discGeometry = createBrakeDiscGeometry(wheelSegments);
  const tire = createTireMaterial();
  const rim = createRimMaterial();
  const wheelXM = BODY_LAYOUT.halfWidthM - VISUAL.wheelTuckM - VISUAL.wheelWidthM / 2;
  const wheelSpinners: Group[] = [];
  const createWheel = (side: number, zM: number): Group => {
    const pivot = new Group();
    pivot.position.set(side * wheelXM, VISUAL.wheelRadiusM, zM);
    const spinner = new Group();
    const outward = new Group();
    outward.rotation.y = side < 0 ? Math.PI : 0;
    outward.add(
      shadowMesh(tireGeometry, tire),
      shadowMesh(rimGeometry, rim),
      shadowMesh(discGeometry, trim),
    );
    spinner.add(outward);
    pivot.add(spinner);
    root.add(pivot);
    wheelSpinners.push(spinner);
    return pivot;
  };
  // 前軸在車身中心前方（−Z）半個軸距，後軸在後方（+Z）。
  const frontLeft = createWheel(-1, -HALF_WHEELBASE_M);
  const frontRight = createWheel(1, -HALF_WHEELBASE_M);
  createWheel(-1, HALF_WHEELBASE_M);
  createWheel(1, HALF_WHEELBASE_M);

  // 輪拱內襯：兩輪之間的半圓筒，略小於車殼底部的輪拱；從輪胎與輪拱的縫看進去是黑的，不會穿到另一側。
  const linerGeometry = new CylinderGeometry(
    BODY_LAYOUT.archRadiusM - 0.012,
    BODY_LAYOUT.archRadiusM - 0.012,
    2 * (wheelXM - VISUAL.wheelWidthM / 2 - 0.02),
    wheelSegments / 2,
    1,
    false,
    0,
    Math.PI,
  ).rotateZ(Math.PI / 2);
  for (const axleZM of [-HALF_WHEELBASE_M, HALF_WHEELBASE_M]) {
    const liner = shadowMesh(linerGeometry, trim);
    liner.position.set(0, VISUAL.wheelRadiusM, axleZM);
    root.add(liner);
  }

  return {
    root,
    frontWheelPivots: [frontLeft, frontRight],
    wheelSpinners,
    wheelRadiusM: VISUAL.wheelRadiusM,
    steeringWheel: interior.steeringWheel,
    body,
    paint: PAINT,
    glass: glassMesh,
    taillightMaterial,
    tailGlow: VISUAL.taillightEmissiveIntensity,
    reverseLightMaterial,
    lastPlacement: undefined,
  };
}
