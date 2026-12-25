// 樣板關 1-1 基地上的擺設：鄰居停車場與街上的車、樹、燈桿。位置照基地平面圖排好，不用亂數
// （路緣、鋪面、標線在 marketLot.ts）。單位是英尺，輸出是公尺（EnvironmentLayout 的約定）。
import { degToRad, ftToM, mToFt } from '../core/units';
import type { PropsQualitySettings } from '../render/quality';
import { LOT_PROPS_CONFIG as LOT } from '../render/renderConfig';
import { carModelDimsM, type CarModelId } from '../vehicle/carModels';
import type { EnvironmentLayout } from './environmentLayout';
import type { ParkedCar, PropPlacement } from './lotLayout';
import { MARKET_FT, type PointFt } from './marketPlan';

function placed(at: PointFt, size: { readonly x: number; readonly y: number; readonly z: number }, headingDeg = 0, variant = 0): PropPlacement {
  return { x: ftToM(at.x), z: ftToM(at.z), y: 0, headingRad: degToRad(headingDeg), sizeX: size.x, sizeY: size.y, sizeZ: size.z, variant };
}

/** 停著的一台車。variant 決定車色。 */
function car(at: PointFt, headingDeg: number, model: CarModelId, variant: number): ParkedCar {
  const dims = carModelDimsM(model);
  return { ...placed(at, { x: dims.widthM, y: dims.heightM, z: dims.lengthM }, headingDeg, variant), model };
}

/** 日常車款輪著停；不是每一格都一樣滿。 */
const EVERYDAY: readonly CarModelId[] = ['midsize', 'crossover', 'hatchback', 'pickup', 'crossover', 'midsize', 'hatchback'];

const LANE_Z = 76.5;
const CURBSIDE_Z = 67;

/** 可以開的範圍在街上只到 x = ±30：兩頭各有一台等紅燈的車與一台路邊停的車，保險桿就在界線外 0.3 ft。每一級畫質都有。 */
function boundaryCars(): ParkedCar[] {
  const beside = (side: 1 | -1, z: number, model: CarModelId, variant: number): ParkedCar =>
    car({ x: side * (MARKET_FT.lotHalf + 0.3 + mToFt(carModelDimsM(model).lengthM) / 2), z }, 270, model, variant);
  return [
    beside(-1, LANE_Z, 'midsize', 0.12),
    beside(1, LANE_Z, 'crossover', 0.5),
    beside(-1, CURBSIDE_Z, 'pickup', 0.25),
    beside(1, CURBSIDE_Z, 'hatchback', 0.8),
  ];
}

/** 街上其他的車。 */
function streetCars(): ParkedCar[] {
  return [
    car({ x: -60, z: LANE_Z + 0.3 }, 270, 'crossover', 0.7),
    car({ x: 61, z: LANE_Z - 0.3 }, 270, 'pickup', 0.6),
    car({ x: 20, z: 95 }, 90, 'midsize', 0.2),
    car({ x: -34, z: 104.2 }, 90, 'pickup', 0.9),
    car({ x: 58, z: 104.3 }, 90, 'crossover', 0.05),
  ];
}

/** 左右兩塊停車場的四排，由近到遠：每一格空著（-）或停一台；r 是倒車停。 */
const NEIGHBOR_ROWS: readonly { readonly x: number; readonly noseDeg: number; readonly stalls: string }[] = [
  { x: -48, noseDeg: 90, stalls: 'cc-crccc-' },
  { x: 50, noseDeg: 270, stalls: 'crc-ccc--' },
  { x: -90, noseDeg: 270, stalls: 'c-ccrc---' },
  { x: 92, noseDeg: 90, stalls: '-cc-crc-c' },
];

/** 左右停車場的車；一格一格往北數，每一格先近的那兩排，低畫質只留得下幾台時兩邊都有。 */
function neighborCars(rows: typeof NEIGHBOR_ROWS): ParkedCar[] {
  return Array.from({ length: 9 }, (_, stall) => stall).flatMap((stall) =>
    rows.flatMap(({ x, noseDeg, stalls }) => {
      const mark = stalls[stall];
      if (mark === '-') {
        return [];
      }
      const turn = NEIGHBOR_ROWS.findIndex((row) => row.x === x) * 5 + stall;
      // 沒有人停得完全在正中間。
      const nudge = ((turn * 0.618) % 1) - 0.5;
      return [
        car(
          { x: x + nudge * 1.2, z: 28 - 9 * stall + nudge * 0.7 },
          noseDeg + (mark === 'r' ? 180 : 0) + nudge * 2,
          EVERYDAY[turn % EVERYDAY.length] ?? 'midsize',
          (turn * 0.381966 + 0.2) % 1,
        ),
      ];
    }),
  );
}

/**
 * 樹：樹冠直徑、樹高。都種在路緣後面的花圃裡；最近的排前面（低畫質只取前幾棵）。
 * 目標車位旁邊的綠帶空出一段，過關鏡頭（goldenLook.ts）從那裡看得到車與店面。
 */
const TREES: readonly (PointFt & { readonly crown: number; readonly height: number })[] = [
  { x: -34.5, z: 26, crown: 14, height: 19 },
  { x: -34.5, z: -30, crown: 15, height: 20 },
  { x: 38.5, z: -16, crown: 13, height: 18 },
  { x: -34.5, z: -46, crown: 14, height: 18 },
  { x: 38.5, z: 14, crown: 13, height: 17 },
  { x: 38.5, z: -44, crown: 13, height: 18 },
  { x: 26, z: 39, crown: 11, height: 16 },
  { x: -47, z: 44, crown: 14, height: 18 },
  { x: -105, z: 0, crown: 17, height: 22 },
  { x: 107, z: -10, crown: 17, height: 21 },
  { x: -90, z: 44, crown: 13, height: 17 },
  { x: 94, z: 44, crown: 14, height: 19 },
];

const LAMPS: readonly (PointFt & { readonly headingDeg: number })[] = [
  { x: -34.5, z: -10, headingDeg: 90 },
  { x: 38.5, z: -1, headingDeg: 270 },
  { x: -22, z: 45, headingDeg: 45 },
  { x: -105, z: -24, headingDeg: 90 },
  { x: 107, z: 14, headingDeg: 270 },
];

export function createMarketLayout(props: PropsQualitySettings): EnvironmentLayout {
  const lampSize = { x: 2 * LOT.lampPoleRadiusM, y: LOT.lampHeightM, z: 2 * LOT.lampPoleRadiusM };
  const lamps = LAMPS.slice(0, props.lampHeads).map((lamp) => placed(lamp, lampSize, lamp.headingDeg));
  return {
    lot: {
      parkedCars: [
        ...boundaryCars(),
        ...neighborCars(NEIGHBOR_ROWS.slice(0, 2)),
        ...streetCars(),
        ...neighborCars(NEIGHBOR_ROWS.slice(2)),
      ].slice(0, props.parkedCars),
      trees: TREES.slice(0, props.trees).map((tree, index) =>
        placed(tree, { x: ftToM(tree.crown), y: ftToM(tree.height), z: ftToM(tree.crown) }, index * 73, (index * 0.618) % 1),
      ),
      lamps,
      pillars: [],
      beams: [],
      buildings: [],
      windows: [],
      fencePosts: [],
      fenceRails: [],
      bushes: [],
      stallLines: [],
      wheelStops: [],
      bins: [],
      trafficCones: [],
      signs: [],
      drains: [],
      // 停車場之間的兩根燈桿上各掛一台監視器。
      cameras: lamps
        .slice(0, 2)
        .map((lamp) => ({ ...lamp, sizeX: ftToM(0.7), sizeY: ftToM(1), sizeZ: ftToM(1.8) })),
      payStations: [],
    },
    slabs: [],
    signs: [],
    poleSigns: [],
  };
}
