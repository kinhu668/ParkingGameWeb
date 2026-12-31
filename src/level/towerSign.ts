// 機械停車塔後牆的字幕燈說什麼。純函式，不 import three：燈（effects/parkingTower.ts）與畫面上的翻譯（ui/hud.ts）都看它。
import { forward, right } from '../core/heading';
import { carOf } from '../vehicle/playerCars';
import type { VehiclePlacement } from '../vehicle/bicycleModel';
import { alignedInSpot, parkFacing, type ParkingSpot } from './parkingJudge';

export const TOWER_WORDS = ['forward', 'stop', 'back', 'left', 'right'] as const;
export type TowerWord = (typeof TOWER_WORDS)[number];

const [GREEN, RED, AMBER] = ['#58ff8c', '#ff4b38', '#ffb545'] as const;
/** 燈上的字與顏色。日文的招牌不翻譯，意思在語系檔 `tower.*`。 */
export const TOWER_SIGN: Readonly<Record<TowerWord, { readonly text: string; readonly color: string }>> = {
  forward: { text: '前進', color: GREEN },
  stop: { text: '停車', color: RED },
  back: { text: '後退', color: AMBER },
  left: { text: '← 左へ', color: AMBER },
  right: { text: '右へ →', color: AMBER },
};

/** 先進去的那一頭偏離鐵板的中線超過第一個數（公尺）就叫人靠另一邊：再偏一點，輪胎就壓到鐵板的邊了。回到第二個數以內才不說。 */
const [OFF_CENTER_M, CENTERED_M] = [0.15, 0.08] as const;
/** 塔的門離鐵板的邊多遠（公尺）：進了門才量得到左右。 */
const DOOR_M = 1.3;
/** 車身的中心離鐵板的中心這麼近（公尺），燈才看得到車：開進塔前面的空地了。 */
const SEEN_M = 7.8;

/**
 * 前後左右都是駕駛的：車頭先進去，還沒到是「前進」；倒車進去，還沒到是「後退」。位置對了就是「停車」。
 * 車還在街上是 null，燈上亮著「前進」。
 * @param shown 現在亮著哪一句（在門檻附近時維持原狀，不會一閃一閃）
 */
export function towerWord(vehicle: VehiclePlacement, spot: ParkingSpot, shown: TowerWord | null): TowerWord | null {
  if (alignedInSpot(vehicle, spot)) {
    return 'stop';
  }
  const axisRad = (spot.headInHeadingRad ?? spot.headingRad) + (parkFacing(vehicle, spot) === 'back_in' ? Math.PI : 0);
  const [ahead, toRight, nose] = [forward(axisRad), right(axisRad), forward(vehicle.headingRad)];
  const toGoM = (spot.x - vehicle.x) * ahead.x + (spot.z - vehicle.z) * ahead.z;
  if (Math.abs(toGoM) > SEEN_M) {
    return null;
  }
  const reachM = (Math.sign(toGoM) * carOf(vehicle).lengthM) / 2;
  const leading = { x: vehicle.x + nose.x * reachM - spot.x, z: vehicle.z + nose.z * reachM - spot.z };
  const offM = leading.x * toRight.x + leading.z * toRight.z;
  const inside = Math.abs(leading.x * ahead.x + leading.z * ahead.z) < spot.lengthM / 2 + DOOR_M;
  const aside = offM > 0 ? 'left' : 'right';
  if (inside && Math.abs(offM) > (shown === aside ? CENTERED_M : OFF_CENTER_M)) {
    return aside;
  }
  return toGoM > 0 ? 'forward' : 'back';
}
