// 把一台跑車的零件裝起來：每種材質一個網格，加上輪子、車艙、後視鏡。
import { Group, Matrix4, Mesh, MeshStandardMaterial, type Material } from 'three';
import type { VehicleDetail } from '../../render/quality';
import { CAR_VISUAL_CONFIG as VISUAL } from '../../render/renderConfig';
import type { CarMesh, CarPaint } from '../carMesh';
import { playerPlateMesh } from '../japanPlates';
import type { PlayerCar } from '../playerCars';
import { Buckets, type Point } from './bucket';
import { createCabin, type CabinShape, type CabinStyle } from './cabin';
import type { HeroMaterials, HeroPart } from './finish';
import { shadowMesh } from './partMesh';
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
    if (part === 'plateFace') {
      root.add(playerPlateMesh(geometry, car));
      continue;
    }
    const mesh = shadowMesh(`body:${part}`, geometry, materials[part]);
    mesh.castShadow = !SHADOWLESS.includes(part);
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
    taillightMaterial: materials.taillight,
    tailGlow: materials.taillight.emissiveIntensity,
    reverseLightMaterial: materials.reverseLight,
    lastPlacement: undefined,
  };
}

/** 兩邊的後視鏡，各自一個群組：build 做右邊的殼與鏡面（x 是車身的，高度與前後從 at 算起），左邊鏡射。 */
export function createMirrorPair(
  at: Point,
  shell: Material,
  build: (parts: Buckets<'shell' | 'glass'>) => void,
): Group[] {
  const glass = new MeshStandardMaterial({
    color: VISUAL.mirrorGlassColor,
    roughness: VISUAL.minGlossRoughness,
    metalness: 1,
  });
  return [-1, 1].map((side) => {
    const parts = new Buckets<'shell' | 'glass'>();
    const placement = new Matrix4()
      .makeScale(side, 1, 1)
      .multiply(new Matrix4().makeTranslation(-at[0], 0, 0));
    parts.moved(placement, () => build(parts));
    const built = parts.build();
    const face = new Mesh(built.get('glass')!, glass);
    face.name = 'doorMirror:glass';
    const mirror = new Group();
    mirror.name = 'doorMirror';
    mirror.position.set(side * at[0], at[1], at[2]);
    mirror.add(shadowMesh('doorMirror:frame', built.get('shell')!, shell), face);
    return mirror;
  });
}
