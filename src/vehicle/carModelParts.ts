// 停放車輛用的車款幾何：每一款車給出「靜態車身（依材質分區）＋一顆輪子＋車牌上的字」，
// 由 props/parkedCars.ts 整批實例化。玩家車（carMesh.ts）不走這裡。
// 建模約定與玩家車相同：車頭朝本地 −Z、右側 +X、輪胎著地點 y = 0、原點在車身中心的地面投影。
// 外框（含後視鏡、保險桿、尾翼、輪胎）剛好是 carModels.ts 的長寬高——關卡裡停著的車佔多大，也是那組數字。
import type { BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { CAR_VISUAL_CONFIG as VISUAL } from '../render/renderConfig';
import { BODY_LAYOUT } from './carBody';
import { createBoxtruckParts } from './carBoxtruck';
import { createBoxvanParts } from './carBoxvan';
import { createBubbleParts } from './carBubble';
import { createCamperParts } from './carCamper';
import { createCrossoverParts } from './carCrossover';
import { createFastbackParts } from './carFastback';
import { createFlatbedParts } from './carFlatbed';
import { createHatchbackParts } from './carHatchback';
import { createJptaxiParts } from './carJptaxi';
import { createKeitruckParts } from './carKeitruck';
import { createKeiwagonParts } from './carKeiwagon';
import { createLandscaperParts } from './carLandscaper';
import { createMidsizeParts } from './carMidsize';
import { createMinivanParts } from './carMinivan';
import { createPickupParts } from './carPickup';
import { createBodyGeometries, createPlateTextGeometry } from './carFittings';
import type { CarModelId } from './carModels';
import {
  createRimGeometry,
  createTireGeometry,
  PARKED_WHEEL_SEGMENTS,
} from './carWheel';
import { createRallyParts } from './carRally';
import { createRoadsterParts } from './carRoadster';
import { createSurferParts } from './carSurfer';
import { createSuvParts } from './carSuv';
import { createTrikeParts } from './carTrike';
import { createVanParts } from './carVan';
import { createWidebodyParts } from './carWidebody';
import type { Point3 } from './facetBuilder';
import { createShowCarParts } from './showCars';
import { VEHICLE_CONFIG_SI } from './vehicleConfig';

/**
 * 停放車輛的材質分區。paint、accent 的顏色每台車各自決定（accent：條紋之類的第二個車色，沒有就不給）；
 * glass 不透明（看不進車艙）；windscreen 是敞篷的展示車透明的擋風玻璃；upholstery 是敞篷車看得到的座椅與內裝；cargo 是車上載的東西、路邊車的亮黑與板縫，顏色在自己的頂點上（color 屬性）。
 * 展示車的零件連粗糙度與金屬度也在自己的頂點上（gloss 屬性，showCars.ts）。
 */
export const CAR_MODEL_PARTS = [
  'paint',
  'accent',
  'glass',
  'windscreen',
  'trim',
  'chrome',
  'headlight',
  'taillight',
  'reverseLight',
  'indicator',
  'plate',
  'upholstery',
  'cargo',
] as const;

export type CarModelPart = (typeof CAR_MODEL_PARTS)[number];

/** 一顆輪子：幾何的外側面朝 +X、輪軸在原點；左側的輪子轉半圈。 */
export interface CarModelWheel {
  readonly radiusM: number;
  readonly widthM: number;
  readonly rimRadiusM: number;
  /** 輪圈的顏色（sRGB）；不給 = 幾何自己的頂點顏色。 */
  readonly rimColor?: number;
  readonly tire: BufferGeometry;
  readonly rim: BufferGeometry;
  /** 右前輪、右後輪的輪心（車的本地座標）；左側鏡射。x = 0 的在中線上，只有一個（三輪貨車的前輪）。 */
  readonly centers: readonly [Point3, Point3];
}

export interface CarModelParts {
  /** 靜態車身（含保險桿、燈組、空的牌面、後視鏡、尾翼…），不含輪子與車牌上的字。沒有用到的分區不出現。 */
  readonly body: ReadonlyMap<CarModelPart, BufferGeometry>;
  readonly wheel: CarModelWheel;
  /** 前後兩塊車牌上的字（車的本地座標，只有位置與法線、有索引）。 */
  readonly plateText: (text: string) => BufferGeometry;
  /** 日本的牌子貼在哪裡：每塊四個頂點、有貼圖座標，仰角跟著車身。不給 = 照 plate 分區做直立的牌子。 */
  readonly plateFaces?: BufferGeometry;
}

/** 轎車：玩家車的車殼併入後視鏡、拿掉車牌上的字與車艙內襯。 */
function createSedanParts(detail: VehicleDetail): CarModelParts {
  const body = new Map<CarModelPart, BufferGeometry>();
  for (const [part, geometry] of createBodyGeometries(detail, { plateText: false, mirrors: true })) {
    if (part !== 'headliner' && part !== 'cabinTrim') {
      body.set(part, geometry);
    }
  }
  const segments = PARKED_WHEEL_SEGMENTS[detail];
  const wheelXM = BODY_LAYOUT.halfWidthM - VISUAL.wheelTuckM - VISUAL.wheelWidthM / 2;
  const halfWheelbaseM = VEHICLE_CONFIG_SI.wheelbaseM / 2;
  return {
    body,
    wheel: {
      radiusM: VISUAL.wheelRadiusM,
      widthM: VISUAL.wheelWidthM,
      rimRadiusM: VISUAL.rimRadiusM,
      rimColor: VISUAL.rimColor,
      tire: createTireGeometry(segments, false),
      rim: createRimGeometry(segments),
      centers: [
        [wheelXM, VISUAL.wheelRadiusM, -halfWheelbaseM],
        [wheelXM, VISUAL.wheelRadiusM, halfWheelbaseM],
      ],
    },
    plateText: createPlateTextGeometry,
  };
}

const BUILDERS: Readonly<Record<CarModelId, (detail: VehicleDetail, japan: boolean) => CarModelParts>> = {
  sedan: createSedanParts,
  rally: createRallyParts,
  widebody: createWidebodyParts,
  fastback: createFastbackParts,
  roadster: createRoadsterParts,
  suv: createSuvParts,
  minivan: createMinivanParts,
  midsize: createMidsizeParts,
  pickup: createPickupParts,
  crossover: createCrossoverParts,
  hatchback: createHatchbackParts,
  landscaper: createLandscaperParts,
  flatbed: createFlatbedParts,
  camper: createCamperParts,
  van: createVanParts,
  surfer: createSurferParts,
  keiwagon: createKeiwagonParts,
  keitruck: createKeitruckParts,
  jptaxi: createJptaxiParts,
  boxvan: createBoxvanParts,
  boxtruck: createBoxtruckParts,
  bubble: createBubbleParts,
  trike: createTrikeParts,
  show_liftback: (detail) => createShowCarParts('liftback', detail),
  show_softtop: (detail) => createShowCarParts('softtop', detail),
  show_gtcoupe: (detail) => createShowCarParts('gtcoupe', detail),
  show_hothatch: (detail) => createShowCarParts('hothatch', detail),
  show_turbosedan: (detail) => createShowCarParts('turbosedan', detail),
  show_boxersedan: (detail) => createShowCarParts('boxersedan', detail),
  show_keiroadster: (detail) => createShowCarParts('keiroadster', detail),
};

/**
 * 建立一款車的停放用幾何。每次呼叫都是新的幾何。
 * @param detail low：車殼、輪胎、輪圈的面數都比 high 少。
 * @param japan 停在日本的路邊車：雨刷照右駕，沒有美國車牌的框。
 */
export function createCarModelParts(model: CarModelId, detail: VehicleDetail, japan = false): CarModelParts {
  return BUILDERS[model](detail, japan);
}
