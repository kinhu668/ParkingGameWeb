// 有基地的關，開場的遠距離跟車（docs/web-golden-plan.md §3）。過關鏡頭在基地資料裡（SitePlan.resultShot）。
import { MathUtils } from 'three';
import { forward, type GroundVector } from '../core/heading';
import { ftToM, mToFt } from '../core/units';
import type { LevelDefinition } from '../level/levelSchema';
import { sitePlanOf } from '../sites';
import type { RectFt } from '../sites/sitePlan';
import type { VehiclePlacement } from '../vehicle/bicycleModel';
import { carOf } from '../vehicle/playerCars';
import type { ChaseRig } from './gameCamera';
import { GAME_CAMERA_CONFIG } from './renderConfig';

/** 開場的遠距離跟車：比一般的低而近、鏡頭長一點，看得到整排建築與天空，地面不再佔掉大半個畫面。 */
const ARRIVAL: ChaseRig = {
  fovDeg: 42,
  nearM: ftToM(2),
  behindRearM: ftToM(27),
  heightM: ftToM(14.5),
  lookAtHeightM: ftToM(6.5),
  tightDistanceM: ftToM(13),
};

/** 日本的關全程放低、放平（直立的手機除外，見 chaseFarFor）：升高的話，屋頂後面的富士山、櫻花與樓上的招牌都在畫面外面。 */
const JAPAN: ChaseRig = { ...ARRIVAL, fovDeg: 50, behindRearM: ftToM(26), heightM: ftToM(13), lookAtHeightM: ftToM(6) };

/** 開進 SitePlan.tightView 裡面時收近、放低一點。 */
const TIGHT: ChaseRig = { ...JAPAN, behindRearM: ftToM(15), heightM: ftToM(11) };
/** 開進 SitePlan.lowView（停車塔）裡面時降到門楣底下，從門口看得到裡面的車。 */
const LOW: ChaseRig = { ...JAPAN, behindRearM: ftToM(20), heightM: ftToM(5.5), lookAtHeightM: ftToM(4) };
/** 離那一塊這麼遠開始慢慢換過去（公尺）。 */
const INSIDE_FROM_M = ftToM(14);

/** 離車位 farM 以外是開場的擺位，nearM 以內完全換成一般的遠距離跟車（停車時要看得到車四周的地面）。起點比 farM 近的關，兩段等比例縮短。 */
const APPROACH = { farM: ftToM(58), nearM: ftToM(30) };

/** 兩個擺位之間：share 0 是 from，1 是 to。 */
function between(from: ChaseRig, to: ChaseRig, share: number): ChaseRig {
  const mix = (key: keyof ChaseRig): number => MathUtils.lerp(from[key], to[key], share);
  return {
    fovDeg: mix('fovDeg'),
    nearM: mix('nearM'),
    behindRearM: mix('behindRearM'),
    heightM: mix('heightM'),
    lookAtHeightM: mix('lookAtHeightM'),
    tightDistanceM: mix('tightDistanceM'),
  };
}

/** 離這一塊多遠（公尺）；在裡面是 0。 */
function awayM(car: GroundVector, [x0, z0, x1, z1]: RectFt): number {
  const [x, z] = [mToFt(car.x), mToFt(car.z)];
  return ftToM(Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)));
}

/** 鏡頭在哪裡：車尾後面。 */
function lensBehind(car: VehiclePlacement): GroundVector {
  const ahead = forward(car.headingRad);
  const backM = carOf(car).lengthM / 2 + JAPAN.behindRearM;
  return { x: car.x - ahead.x * backM, z: car.z - ahead.z * backM };
}

/** 這一關的遠距離跟車鏡頭：開場低、靠近車位時慢慢升高；undefined = 一般的。 */
export function chaseFarFor(level: LevelDefinition): ((car: VehiclePlacement, aspect: number) => ChaseRig) | undefined {
  const site = sitePlanOf(level);
  if (site === undefined) {
    return undefined;
  }
  const { spot, startState } = level.layout;
  const parking = GAME_CAMERA_CONFIG.chaseFar;
  const farM = Math.min(APPROACH.farM, Math.hypot(startState.x - spot.x, startState.z - spot.z));
  const nearM = (farM * APPROACH.nearM) / APPROACH.farM;
  const arrived = (car: GroundVector): number =>
    MathUtils.smoothstep(farM - Math.hypot(car.x - spot.x, car.z - spot.z), 0, farM - nearM);
  if (site.japan === undefined) {
    return (car) => between(ARRIVAL, parking, arrived(car));
  }
  const { tightView, lowView } = site;
  const inside = (car: GroundVector, area: RectFt | undefined): number => (area === undefined ? 0 : 1 - MathUtils.smoothstep(awayM(car, area), 0, INSIDE_FROM_M));
  return (car, aspect) => {
    // 直立的手機，下面三分之一是方向盤與踏板：靠近車位時一樣要升高，不然車位藏在按鈕後面。停車塔的門很矮，只能放低。
    const open = aspect < 1 && lowView === undefined ? between(JAPAN, parking, arrived(car)) : JAPAN;
    // 倒車進停車塔的時候，鏡頭比車先進門：一樣要先低下來。
    const low = Math.max(inside(car, lowView), inside(lensBehind(car), lowView));
    return between(between(open, TIGHT, inside(car, tightView)), LOW, low);
  };
}
