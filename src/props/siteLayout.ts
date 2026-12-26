// 基地上的擺設：鄰居停車場與街上的車、樹、燈桿。位置來自基地資料（src/sites/），依畫質取前幾個；
// 路緣、鋪面、標線在 siteGround.ts。輸出是公尺（EnvironmentLayout 的約定）。
import { degToRad, ftToM } from '../core/units';
import type { PropsQualitySettings } from '../render/quality';
import { LOT_PROPS_CONFIG as LOT } from '../render/renderConfig';
import type { PointFt, SitePlan } from '../sites/sitePlan';
import { carModelDimsM } from '../vehicle/carModels';
import type { EnvironmentLayout } from './environmentLayout';
import type { PropPlacement } from './lotLayout';

function placed(at: PointFt, size: { readonly x: number; readonly y: number; readonly z: number }, headingDeg: number, variant = 0): PropPlacement {
  return { x: ftToM(at.x), z: ftToM(at.z), y: 0, headingRad: degToRad(headingDeg), sizeX: size.x, sizeY: size.y, sizeZ: size.z, variant };
}

export function createSiteLayout(plan: SitePlan, props: PropsQualitySettings): EnvironmentLayout {
  const lampSize = { x: 2 * LOT.lampPoleRadiusM, y: LOT.lampHeightM, z: 2 * LOT.lampPoleRadiusM };
  const lamps = plan.lamps.slice(0, props.lampHeads).map((lamp) => placed(lamp, lampSize, lamp.headingDeg));
  return {
    lot: {
      parkedCars: plan.cars.slice(0, props.parkedCars).map((car) => {
        const { widthM, heightM, lengthM } = carModelDimsM(car.model);
        return { ...placed(car, { x: widthM, y: heightM, z: lengthM }, car.headingDeg, car.variant), model: car.model };
      }),
      trees: plan.trees.filter(({ pit }, index) => pit === true || index < props.trees).map((tree, index) => ({
        ...placed(tree, { x: ftToM(tree.crown), y: ftToM(tree.height), z: ftToM(tree.crown) }, index * 73, (index * 0.618) % 1),
        limbed: tree.pit === true,
      })),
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
      // 停車場最前面的兩根燈桿上各掛一台監視器；街燈上沒有。
      cameras: lamps
        .slice(0, plan.street === null ? 0 : 2)
        .map((lamp) => ({ ...lamp, sizeX: ftToM(0.7), sizeY: ftToM(1), sizeZ: ftToM(1.8) })),
      payStations: [],
    },
    slabs: [],
    signs: [],
    poleSigns: [],
  };
}
