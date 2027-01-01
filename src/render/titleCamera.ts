// 標題畫面的鏡頭：在玩家車子的斜後方、離地不高，車在畫面的右邊（直式在中間），左邊留給名字和按鈕；很慢地左右移動。
// 用自己的一台相機，遊戲鏡頭的狀態不動。
import { PerspectiveCamera } from 'three';
import { forward } from '../core/heading';
import { degToRad, ftToM, radToDeg } from '../core/units';
import type { SessionLayout } from '../level/session';
import type { TitleShot } from '../sites/sitePlan';
import { shearCamera } from './terrainView';

/** 沒有另外指定的關用這個角度。 */
export const DEFAULT_TITLE_SHOT: TitleShot = { turnDeg: 32, backFt: 22, heightFt: 4.2 };

/** 車在畫面上的位置（−1…1，右、上為正），與視角：橫式至少這麼高、這麼寬（平板比較方，看寬的），直式看寬的。 */
const LANDSCAPE = { carX: 0.33, carY: -0.2, fovDeg: 42, widthDeg: 69 };
const PORTRAIT = { carX: 0, carY: 0.02, widthDeg: 46 };
/** 看向車身這個高度（公尺）。 */
const CAR_CENTER_M = 0.65;
/** 左右各擺幾度、來回一趟幾秒。 */
const SWAY_DEG = 4;
const SWAY_SECONDS = 40;

export interface TitleCamera {
  /** 往前走一幀；aspect 是畫面的長寬比。 */
  advance(dtSeconds: number, aspect: number): PerspectiveCamera;
}

/**
 * @param still 減少動態效果：不移動
 */
export function createTitleCamera(
  { startState, terrain }: SessionLayout,
  shot: TitleShot,
  near: number,
  far: number,
  still: boolean,
): TitleCamera {
  const camera = new PerspectiveCamera(LANDSCAPE.fovDeg, 1, Math.min(near, 0.2), far);
  let elapsed = 0;

  return {
    advance(dtSeconds, aspect) {
      if (!still) {
        elapsed += dtSeconds;
      }
      const sway = SWAY_DEG * Math.sin((2 * Math.PI * elapsed) / SWAY_SECONDS);
      const back = forward(startState.headingRad + Math.PI + degToRad(shot.turnDeg + sway));
      const backM = ftToM(shot.backFt);
      camera.position.set(startState.x + back.x * backM, ftToM(shot.heightFt), startState.z + back.z * backM);
      camera.lookAt(startState.x, CAR_CENTER_M, startState.z);

      const portrait = aspect < 1;
      const { carX, carY } = portrait ? PORTRAIT : LANDSCAPE;
      const halfHeightFor = (widthDeg: number): number => Math.tan(degToRad(widthDeg) / 2) / aspect;
      const halfHeight = portrait
        ? halfHeightFor(PORTRAIT.widthDeg)
        : Math.max(Math.tan(degToRad(LANDSCAPE.fovDeg) / 2), halfHeightFor(LANDSCAPE.widthDeg));
      // 先對準車，再把視線轉開：車往右、往下移到要的位置。
      camera.rotateY(Math.atan(carX * halfHeight * aspect));
      camera.rotateX(-Math.atan(carY * halfHeight));
      if (terrain !== undefined) {
        shearCamera(camera, terrain, backM);
      }
      camera.fov = radToDeg(2 * Math.atan(halfHeight));
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      return camera;
    },
  };
}
