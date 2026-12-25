// 把一台跑車的零件裝起來：每種材質一個網格，加上輪子、車艙、後視鏡。
import { DoubleSide, Group, Mesh, type Material } from 'three';
import type { VehicleDetail } from '../../render/quality';
import type { CarMesh, CarPaint } from '../carMesh';
import type { PlayerCar } from '../playerCars';
import type { Buckets } from './bucket';
import { createCabin, type CabinShape, type CabinStyle } from './cabin';
import { GLOSS_ROUGHNESS, type HeroMaterials, type HeroPart } from './finish';
import { createHeroWheels, type RimStyleId } from './wheels';

/** 車身裡面的樣子：鋁圈的款式、車艙的樣子與它要貼著的形狀、大燈有沒有開（夜裡錶面會亮）。 */
export interface Interior {
  readonly rim: RimStyleId;
  readonly cabin: CabinStyle;
  readonly shape: CabinShape;
  readonly lampsOn: boolean;
}

/** 透明的東西不投影，陽光才照得進車艙；燈裡面、車牌的影子也看不到，省下來。 */
const SHADOWLESS: readonly HeroPart[] = [
  'glass',
  'lens',
  'smoke',
  'headlight',
  'taillight',
  'reverseLight',
  'indicator',
  'fog',
  'plate',
];

export function assembleHero(
  car: PlayerCar,
  detail: VehicleDetail,
  paint: CarPaint,
  materials: HeroMaterials,
  body: Buckets<HeroPart>,
  mirrors: readonly Group[],
  { rim, cabin: style, shape, lampsOn }: Interior,
): CarMesh {
  const root = new Group();
  const meshes = new Map<HeroPart, Mesh>();
  for (const [part, geometry] of body.build()) {
    const mesh = shadowMesh(geometry, materials[part]);
    mesh.castShadow = !SHADOWLESS.includes(part);
    mesh.name = `body:${part}`;
    meshes.set(part, mesh);
    root.add(mesh);
  }
  const painted = meshes.get('paint');
  const glass = meshes.get('glass');
  if (!painted || !glass) {
    throw new Error(`${car.id} 缺少烤漆或玻璃`);
  }
  const wheels = createHeroWheels(car, rim, detail);
  const cabin = createCabin(car, shape, style, detail, lampsOn);
  root.add(...mirrors, wheels.root, cabin.root);
  return {
    root,
    frontWheelPivots: wheels.pivots,
    wheelSpinners: wheels.spinners,
    wheelRadiusM: car.tireRadiusM,
    steeringWheel: cabin.steeringWheel,
    body: painted,
    paint,
    glass,
    glassRoughness: GLOSS_ROUGHNESS,
    taillightMaterial: materials.taillight,
    tailGlow: materials.taillight.emissiveIntensity,
    reverseLightMaterial: materials.reverseLight,
    lastPlacement: undefined,
  };
}

/** 鈑金是一片一片的薄殼、車底又是空的：影子要兩面都投，陽光才不會穿過保險桿照在車底下。 */
export function shadowMesh(geometry: Mesh['geometry'], material: Material): Mesh {
  material.shadowSide = DoubleSide;
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
