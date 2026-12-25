// 樣板關 1-1 的鏡頭：開場的遠距離跟車與過關鏡頭（docs/web-golden-plan.md §3）。
import { MathUtils } from 'three';
import type { GroundVector } from '../core/heading';
import { ftToM } from '../core/units';
import { isGoldenLevel } from '../level/goldenLevel';
import type { LevelDefinition } from '../level/levelSchema';
import type { ChaseRig } from './gameCamera';
import { GAME_CAMERA_CONFIG } from './renderConfig';
import type { ResultShot } from './resultCamera';

/** 開場的遠距離跟車：比一般的低而近、鏡頭長一點，看得到整排店面與天空，地面不再佔掉大半個畫面。 */
const ARRIVAL: ChaseRig = {
  fovDeg: 42,
  nearM: ftToM(2),
  behindRearM: ftToM(27),
  heightM: ftToM(14.5),
  lookAtHeightM: ftToM(6.5),
  tightDistanceM: ftToM(13),
};

/** 離車位 farM 以外是開場的擺位，nearM 以內完全換成一般的遠距離跟車（停車時要看得到車四周的地面）。 */
const APPROACH = { farM: ftToM(58), nearM: ftToM(30) };

/** 這一關的遠距離跟車鏡頭：開場低、靠近車位時慢慢升高；undefined = 一般的。 */
export function chaseFarFor(level: LevelDefinition): ((car: GroundVector) => ChaseRig) | undefined {
  if (!isGoldenLevel(level)) {
    return undefined;
  }
  const { spot } = level.layout;
  const parking = GAME_CAMERA_CONFIG.chaseFar;
  return (car) => {
    const distanceM = Math.hypot(car.x - spot.x, car.z - spot.z);
    const near = MathUtils.smoothstep(APPROACH.farM - distanceM, 0, APPROACH.farM - APPROACH.nearM);
    const mix = (key: keyof ChaseRig): number => MathUtils.lerp(ARRIVAL[key], parking[key], near);
    return {
      fovDeg: mix('fovDeg'),
      nearM: mix('nearM'),
      behindRearM: mix('behindRearM'),
      heightM: mix('heightM'),
      lookAtHeightM: mix('lookAtHeightM'),
      tightDistanceM: mix('tightDistanceM'),
    };
  };
}

/** 過關鏡頭：停在車位西南的綠帶上，店面的招牌在車的後面。 */
export const GOLDEN_RESULT_SHOT: ResultShot = {
  eyeFt: [-42, 9, 17],
  landscape: { carX: 0.24, carY: -0.3, fovDeg: 40 },
  portrait: { carX: 0, carY: 0.3, fovDeg: 62 },
};
