// 投幣停車場的鎖板：車停好以後從地上慢慢掀起來，碰到車底就停（付了錢才會放下）。純視覺，不進碰撞。
import type { Object3D } from 'three';

/** 目標車格裡會動的那一片：原點是鉸鏈，平躺時往東（+X）伸出去。 */
export const LOCK_PLATE = 'coinLot:lockPlate';
/** 掀到這個角度時，板子的前緣剛好頂著車底（隔壁幾格的板子也是這個角度）。 */
export const LOCK_PLATE_UP_RAD = 0.32;
/** 停好以後過多久開始掀、掀多久。 */
const [WAIT_S, RISE_S] = [0.5, 1.6] as const;

/** 每個畫面幀呼叫；這一關沒有鎖板就什麼都不做。parked：這一局是不是已經停妥。 */
export function createLockPlate(root: Object3D): (parked: boolean, frameSeconds: number) => void {
  const plate = root.getObjectByName(LOCK_PLATE);
  let parkedS = 0;
  return (parked, frameSeconds) => {
    if (plate === undefined) {
      return;
    }
    parkedS = parked ? parkedS + frameSeconds : 0;
    plate.rotation.z = LOCK_PLATE_UP_RAD * Math.min(Math.max((parkedS - WAIT_S) / RISE_S, 0), 1);
  };
}
