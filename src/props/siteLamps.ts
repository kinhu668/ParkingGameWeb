// 場地要算的光（render/lightBake.ts 的輸入）：建築自己列的燈與牆、路燈、亮著的車燈；擋光的還有停著的車。
import { Mesh } from 'three';
import { ftToM, mToFt, radToDeg } from '../core/units';
import { SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import { carBlock, wallBlock, type LightBakeInput, type LightBlock, type LightOpening, type LightPanel } from '../render/lightBake';
import { createShaftGeometry, createShaftMaterial, type ShaftSetup } from '../render/lightShaft';
import { LOT_PROPS_CONFIG as LOT } from '../render/renderConfig';
import type { LitCar, LightPlan, SitePlan } from '../sites/sitePlan';
import { CAR_MODEL_DIMS_FT, type CarModelId } from '../vehicle/carModels';
import type { ParkedCar, PropPlacement } from './lotLayout';
import { lampHeadPosition } from './lotProps';
import type { ObstacleSource } from './obstacleMeshes';
import { lightOf } from './siteBuildings';

/** 路燈：正下方地面的照度大約是 strength 的五分之一（22 ft 高）。 */
const LAMP: Pick<LightPanel, 'facing' | 'size' | 'color' | 'strength'> = { facing: 'down', size: [1.2, 1.2], color: LOT.lampGlowColor, strength: 7 };
/** 近光燈、尾燈（踩煞車時亮得多）。 */
const HEADLIGHT = { color: 0xfff0dc, strength: 5, focus: 14, lowBeam: true };
const TAILLIGHT = { color: 0xff1c10, driving: 0.12, braking: 0.7 };
/** 白天的天空。 */
const SKY_COLOR = 0xdfe9ff;
/** 不是車款表裡的車、又高得會擋光的東西。 */
const OBSTACLE_HEIGHT_FT: Partial<Record<ObstacleSource['obstaclesFt'][number]['type'], number>> = { delivery_van: 9, dumpster: 4.6, trash_bin: 3.6 };
/** 整台一樣高的車款：擋光的是一整個盒子。 */
const BOXY_MODELS: ReadonlySet<CarModelId> = new Set<CarModelId>(['camper', 'van']);

/** 停在場地裡的東西（英尺）；ground 是腳下的地面多高。 */
export interface StandingObject {
  readonly x: number;
  readonly z: number;
  readonly ground: number;
  readonly headingDeg: number;
  readonly width: number;
  readonly length: number;
  readonly height: number;
  readonly model?: CarModelId | undefined;
}

/** 佈景的車（這個畫質畫出來的）與關卡的障礙物。 */
export function standingObjects(
  parkedCars: readonly ParkedCar[],
  obstacles: ObstacleSource['obstaclesFt'],
  floorFt: LightBakeInput['floorFt'],
): StandingObject[] {
  const objects = [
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
  return objects.map((object) => ({ ...object, ground: floorFt?.(object.x, object.z) ?? 0 }));
}

/** 擋光的盒子。車：離地的車身，加上短一半的座艙；別的就是一個盒子。 */
export function blocksOf({ x, z, ground, headingDeg, width, length, height, model }: StandingObject): LightBlock[] {
  if (model === undefined || BOXY_MODELS.has(model)) {
    return [carBlock(x, z, headingDeg, width, length, ground, ground + height)];
  }
  return [
    carBlock(x, z, headingDeg, width - 0.5, length - 0.4, ground + 0.8, ground + height * 0.62),
    carBlock(x, z, headingDeg, width - 1.4, length * 0.5, ground + 0.8, ground + height),
  ];
}

/** 開著的車：兩個大燈往前、兩個尾燈往後。閃黃燈的車照出去的光很少，不算。 */
function carLights({ x, z, ground, headingDeg, width, length }: StandingObject, lights: LitCar['lights']): LightPanel[] {
  if (lights === 'hazard') {
    return [];
  }
  const heading = (headingDeg * Math.PI) / 180;
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  return [-1, 1].flatMap((side) => {
    const across = side * (width / 2 - 1);
    const lamp = (ahead: number, height: number): LightPanel['at'] => [x + across * cos + ahead * sin, ground + height, z + across * sin - ahead * cos];
    return [
      { at: lamp(length / 2 + 0.1, 2.2), facing: headingDeg, size: [0.8, 0.5], ...HEADLIGHT } as const,
      { at: lamp(-length / 2 - 0.1, 2.8), facing: headingDeg + 180, size: [1.2, 0.5], color: TAILLIGHT.color, strength: TAILLIGHT[lights] } as const,
    ];
  });
}

/** 亮著燈的那一台：位置對得上的車；這個畫質沒畫出來就沒有。 */
export const litObject = (objects: readonly StandingObject[], { x, z }: LitCar): StandingObject | undefined =>
  objects.find((object) => Math.hypot(object.x - x, object.z - z) < 0.5);

/** 直接加到畫面上的光錐：暖色的燈（紅色是滿的）跟停車場的路燈一樣要更橘，不然疊在藍色的夜空上會變成冷色。 */
const directConeColor = (color: number): number => (color >= 0xff0000 ? LOT.lampConeDirectColor : color);

/** 建築的牆上、桿子上一小盞往下照的燈，在空氣裡打出的光錐（一整排的燈管、招牌底下那種一大片的沒有）。 */
export function createWallLampCones(
  { buildings, light }: SitePlan,
  hdr: boolean,
  { air, quality, depth }: ShaftSetup,
  floorFt: LightBakeInput['floorFt'],
): Mesh[] {
  const lamps = buildings
    .flatMap((building) => lightOf(building)?.lights ?? [])
    .filter(({ facing, size }) => facing === 'down' && Math.max(...size) <= 2);
  const haze = light?.lampHaze ?? 1;
  return lamps.map(({ at: [x, y, z], color }) => {
    const lengthM = ftToM(y - (floorFt?.(x, z) ?? 0));
    // 張開的角度與停車場的路燈一樣。
    const farRadiusM = (LOT.lampConeBottomRadiusM * lengthM) / LOT.lampHeightM;
    const shape = { nearRadiusM: ftToM(0.4), farRadiusM, lengthM, ...LOT.lampCone };
    const cone = new Mesh(
      createShaftGeometry(shape, quality.radialSegments),
      hdr
        ? createShaftMaterial(shape, color, LOT.lampConeBrightness.hdr * haze, air, quality, depth)
        : createShaftMaterial(shape, directConeColor(color), LOT.lampConeBrightness.direct * haze, air, quality, depth),
    );
    cone.name = 'wallLampCone';
    cone.position.set(ftToM(x), ftToM(y), ftToM(z));
    cone.userData[SKIP_AMBIENT_OCCLUSION] = true;
    return cone;
  });
}

/** 開口外面的天空：開口裡面一點點，一片往屋裡照的光。 */
function skyPanels({ line: [x0, z0, x1, z1], out, sky }: LightOpening): LightPanel[] {
  if (sky === undefined) {
    return [];
  }
  const { base, top, strength } = sky;
  return [
    {
      at: [(x0 + x1) / 2 - out[0] * 0.2, (base + top) / 2, (z0 + z1) / 2 - out[1] * 0.2],
      facing: radToDeg(Math.atan2(-out[0], out[1])),
      size: [Math.hypot(x1 - x0, z1 - z0), top - base],
      color: SKY_COLOR,
      strength,
    },
  ];
}

export function siteLightInput(
  { buildings, litCars = [] }: SitePlan,
  { area, height, brightness, indoor }: LightPlan,
  objects: readonly StandingObject[],
  lamps: readonly PropPlacement[],
  floorFt: LightBakeInput['floorFt'],
  cells: Pick<LightBakeInput, 'cellFt' | 'floorTexelFt'>,
): LightBakeInput {
  const buildingLights = buildings.flatMap((building) => lightOf(building) ?? []);
  const lights: readonly LightPanel[] = [
    ...buildingLights.flatMap(({ lights }) => lights),
    ...(indoor?.openings ?? []).flatMap(skyPanels),
    ...lamps.map(lampHeadPosition).map((head) => {
      const [x, y, z] = [mToFt(head.x), mToFt(head.y), mToFt(head.z)];
      return { ...LAMP, at: [x, y + (floorFt?.(x, z) ?? 0), z] as const };
    }),
    ...litCars.flatMap((car) => {
      const object = litObject(objects, car);
      // 範圍外（街的對面）的車只亮燈罩，不照地面。
      const reached = car.x > area[0] && car.z > area[1] && car.x < area[2] && car.z < area[3];
      return object === undefined || !reached ? [] : carLights(object, car.lights);
    }),
  ];
  return {
    lights: lights.map((light) => ({ ...light, strength: light.strength * brightness })),
    blocks: [...buildingLights.flatMap(({ solids }) => solids.map(wallBlock)), ...objects.flatMap(blocksOf)],
    rooms: buildingLights.flatMap(({ rooms }) => rooms ?? []),
    area,
    height,
    indoor: indoor?.openings,
    floorFt,
    ...cells,
  };
}
