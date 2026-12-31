// 過關鏡頭：停妥之後鏡頭從遊戲的位置移到車的斜前方，看得到停好的車與後面的建築；車不在畫面正中央，
// 旁邊留給結算面板（橫式在左、直式在下）。用自己的一台相機，遊戲鏡頭的狀態不動，重來就回到原處。
import { PerspectiveCamera } from 'three';
import { degToRad, ftToM } from '../core/units';
import type { Terrain } from '../level/terrain';
import { shearCamera } from './terrainView';

/** 車在畫面上的位置（−1…1，右、上為正）與垂直視角。 */
interface Framing {
  readonly carX: number;
  readonly carY: number;
  readonly fovDeg: number;
}

export interface ResultShot {
  /** 鏡頭的位置：東、離地高、南（英尺）。 */
  readonly eyeFt: readonly [number, number, number];
  readonly landscape: Framing;
  readonly portrait: Framing;
}

/** 移過去要多久（秒）。 */
const MOVE_SECONDS = 1.6;
/** 要轉超過這麼多就直接切：遊戲鏡頭在車的另一邊（倒車停好的時候），慢慢轉的話畫面會歪向一邊，車也不在畫面裡。 */
const MAX_TURN_RAD = degToRad(135);
/** 看向車身這個高度（公尺）。 */
const CAR_CENTER_M = 0.7;
/** 有「第一眼」的關，停妥後先看它多久（秒），再直接切到過關的畫面。 */
export const FIRST_SECONDS = 2.6;

export interface ResultCamera {
  /**
   * 遊戲鏡頭這一幀擺好之後呼叫；回傳這一幀要用哪一台相機畫（還沒停妥就是遊戲鏡頭那一台）。
   * @param parked 這一局停妥了沒有；false 立刻回到遊戲鏡頭
   * @param car 停好的車的位置（公尺）
   * @param cut 不移動，直接切過去：減少動態效果，或本來不是跟車鏡頭（從車上移會穿過車身，從正上方移畫面會歪）。只看停妥的那一幀
   */
  update(
    game: PerspectiveCamera,
    parked: boolean,
    car: { readonly x: number; readonly z: number },
    dtSeconds: number,
    cut: boolean,
  ): PerspectiveCamera;
}

/**
 * @param terrain 斜坡關：擺位照平地寫，最後才搬到坡面上（遊戲鏡頭給的時候已經在坡面上）
 * @param first 停妥後先看的第一眼（SitePlan.parkedLook）
 */
export function createResultCamera(shot: ResultShot, terrain?: Terrain, first?: ResultShot): ResultCamera {
  const camera = new PerspectiveCamera();
  let elapsed = 0;

  return {
    update(game, parked, car, dtSeconds, cut) {
      if (!parked) {
        elapsed = 0;
        return game;
      }
      const { eyeFt, landscape, portrait } = first !== undefined && elapsed < FIRST_SECONDS ? first : shot;
      const { carX, carY, fovDeg } = game.aspect < 1 ? portrait : landscape;
      const [x, y, z] = eyeFt;
      camera.position.set(ftToM(x), ftToM(y), ftToM(z));
      camera.lookAt(car.x, CAR_CENTER_M, car.z);
      // 先對準車，再把視線轉開：車往右、往上移到要的位置。
      const halfHeight = Math.tan(degToRad(fovDeg) / 2);
      camera.rotateY(Math.atan(carX * halfHeight * game.aspect));
      camera.rotateX(-Math.atan(carY * halfHeight));
      if (terrain !== undefined) {
        shearCamera(camera, terrain, Math.hypot(car.x - camera.position.x, car.z - camera.position.z));
      }
      if (elapsed === 0 && first === undefined && (cut || camera.quaternion.angleTo(game.quaternion) > MAX_TURN_RAD)) {
        elapsed = MOVE_SECONDS;
      }
      elapsed += dtSeconds;
      const along = first === undefined ? Math.min(elapsed / MOVE_SECONDS, 1) : 1;
      const eased = along * along * (3 - 2 * along);
      camera.position.lerp(game.position, 1 - eased);
      camera.quaternion.slerp(game.quaternion, 1 - eased);
      camera.fov = game.fov + (fovDeg - game.fov) * eased;
      camera.aspect = game.aspect;
      // 貼著地拍的時候，畫面下緣的地面就在鏡頭前面一點點。
      camera.near = Math.min(game.near, ftToM(eyeFt[1]));
      camera.far = game.far;
      camera.updateProjectionMatrix();
      return camera;
    },
  };
}
