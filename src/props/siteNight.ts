// 晚上的場地要算的光（render/lightBake.ts 的輸入）：建築自己列的燈與牆、路燈、亮著的車燈；擋光的還有停著的車。
import { Mesh } from 'three';
import { ftToM, mToFt, radToDeg } from '../core/units';
import { SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import { carBlock, wallBlock, type LightBakeInput, type LightBlock, type LightPanel } from '../render/lightBake';
import { createShaftGeometry, createShaftMaterial, type ShaftSetup } from '../render/lightShaft';
import { LOT_PROPS_CONFIG as LOT } from '../render/renderConfig';
import type { LitCar, NightPlan, SitePlan } from '../sites/sitePlan';
import { CAR_MODEL_DIMS_FT, type CarModelId } from '../vehicle/carModels';
import type { ParkedCar, PropPlacement } from './lotLayout';
import { lampHeadPosition } from './lotProps';
import type { ObstacleSource } from './obstacleMeshes';
import { nightOf } from './siteBuildings';

/** 路燈：正下方地面的照度大約是 strength 的五分之一（22 ft 高）。 */
const LAMP: Pick<LightPanel, 'facing' | 'size' | 'color' | 'strength'> = { facing: 'down', size: [1.2, 1.2], color: LOT.lampGlowColor, strength: 7 };
/** 近光燈、尾燈（踩煞車時亮得多）。 */
const HEADLIGHT = { color: 0xfff0dc, strength: 5, focus: 14, lowBeam: true };
const TAILLIGHT = { color: 0xff1c10, driving: 0.12, braking: 0.7 };
/** 不是車款表裡的車、又高得會擋光的東西。 */
const OBSTACLE_HEIGHT_FT: Partial<Record<ObstacleSource['obstaclesFt'][number]['type'], number>> = { delivery_van: 9, dumpster: 4.6, trash_bin: 3.6 };

/** 停在場地裡的東西（英尺）。 */
export interface NightObject {
  readonly x: number;
  readonly z: number;
  readonly headingDeg: number;
  readonly width: number;
  readonly length: number;
  readonly height: number;
  readonly model?: CarModelId | undefined;
}

/** 佈景的車（這個畫質畫出來的）與關卡的障礙物。 */
export function nightObjects(parkedCars: readonly ParkedCar[], obstacles: ObstacleSource['obstaclesFt']): NightObject[] {
  return [
    ...parkedCars.map((car) => ({
      x: mToFt(car.x),
      z: mToFt(car.z),
      headingDeg: radToDeg(car.headingRad),
      width: mToFt(car.sizeX),
      length: mToFt(car.sizeZ),
      height: mToFt(car.sizeY),
      model: car.model,
    })),
    ...obstacles.flatMap(({ type, centerXFt: x, centerZFt: z, headingDeg, widthFt: width, lengthFt: length, model }) => {
      const height = model === undefined ? OBSTACLE_HEIGHT_FT[type] : CAR_MODEL_DIMS_FT[model].heightFt;
      return height === undefined ? [] : [{ x, z, headingDeg, width, length, height, model }];
    }),
  ];
}

/** 擋光的盒子。車：離地的車身，加上短一半的座艙；別的就是一個盒子。 */
export function blocksOf({ x, z, headingDeg, width, length, height, model }: NightObject): LightBlock[] {
  if (model === undefined) {
    return [carBlock(x, z, headingDeg, width, length, 0, height)];
  }
  return [
    carBlock(x, z, headingDeg, width - 0.5, length - 0.4, 0.8, height * 0.62),
    carBlock(x, z, headingDeg, width - 1.4, length * 0.5, 0.8, height),
  ];
}

/** 開著的車：兩個大燈往前、兩個尾燈往後。閃黃燈的車照出去的光很少，不算。 */
function carLights({ x, z, headingDeg, width, length }: NightObject, lights: LitCar['lights']): LightPanel[] {
  if (lights === 'hazard') {
    return [];
  }
  const heading = (headingDeg * Math.PI) / 180;
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  return [-1, 1].flatMap((side) => {
    const across = side * (width / 2 - 1);
    const lamp = (ahead: number, height: number): LightPanel['at'] => [x + across * cos + ahead * sin, height, z + across * sin - ahead * cos];
    return [
      { at: lamp(length / 2 + 0.1, 2.2), facing: headingDeg, size: [0.8, 0.5], ...HEADLIGHT } as const,
      { at: lamp(-length / 2 - 0.1, 2.8), facing: headingDeg + 180, size: [1.2, 0.5], color: TAILLIGHT.color, strength: TAILLIGHT[lights] } as const,
    ];
  });
}

/** 亮著燈的那一台：位置對得上的車；這個畫質沒畫出來就沒有。 */
export const litObject = (objects: readonly NightObject[], { x, z }: LitCar): NightObject | undefined =>
  objects.find((object) => Math.hypot(object.x - x, object.z - z) < 0.5);

/** 建築的牆上、桿子上一小盞往下照的燈，在空氣裡打出的光錐（一整排的燈管、招牌底下那種一大片的沒有）。 */
export function createWallLampCones({ buildings }: SitePlan, hdr: boolean, { air, quality, depth }: ShaftSetup): Mesh[] {
  const lamps = buildings
    .flatMap((building) => nightOf(building)?.lights ?? [])
    .filter(({ facing, size }) => facing === 'down' && Math.max(...size) <= 2);
  return lamps.map(({ at: [x, y, z], color }) => {
    const lengthM = ftToM(y);
    // 張開的角度與停車場的路燈一樣。
    const farRadiusM = (LOT.lampConeBottomRadiusM * lengthM) / LOT.lampHeightM;
    const shape = { nearRadiusM: ftToM(0.4), farRadiusM, lengthM, ...LOT.lampCone };
    const cone = new Mesh(
      createShaftGeometry(shape, quality.radialSegments),
      createShaftMaterial(shape, color, hdr ? LOT.lampConeBrightness.hdr : LOT.lampConeBrightness.direct, air, quality, depth),
    );
    cone.name = 'wallLampCone';
    cone.position.set(ftToM(x), lengthM, ftToM(z));
    cone.userData[SKIP_AMBIENT_OCCLUSION] = true;
    return cone;
  });
}

export function nightLightInput(
  { buildings }: SitePlan,
  { area, height, brightness, litCars }: NightPlan,
  objects: readonly NightObject[],
  lamps: readonly PropPlacement[],
  cells: Pick<LightBakeInput, 'cellFt' | 'floorTexelFt'>,
): LightBakeInput {
  const nights = buildings.flatMap((building) => nightOf(building) ?? []);
  const lights: readonly LightPanel[] = [
    ...nights.flatMap((night) => night.lights),
    ...lamps.map(lampHeadPosition).map(({ x, y, z }) => ({ ...LAMP, at: [mToFt(x), mToFt(y), mToFt(z)] as const })),
    ...litCars.flatMap((car) => {
      const object = litObject(objects, car);
      return object === undefined ? [] : carLights(object, car.lights);
    }),
  ];
  return {
    lights: lights.map((light) => ({ ...light, strength: light.strength * brightness })),
    blocks: [...nights.flatMap(({ solids }) => solids.map(wallBlock)), ...objects.flatMap(blocksOf)],
    rooms: nights.flatMap(({ rooms }) => rooms ?? []),
    area,
    height,
    ...cells,
  };
}
