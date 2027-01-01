// 開場的空拍鏡頭（docs/web-intro-plan.md）：照 introFlight.ts 排好的路線擺自己的一台相機，最後剛好停在遊戲鏡頭的位置，
// 換回去時畫面不會跳。遊戲鏡頭的狀態不動。
import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import { headingFromDirection, type GroundVector } from '../core/heading';
import { degToRad, radToDeg } from '../core/units';
import { routeForLevel } from '../level/levelRoutes';
import type { LevelDefinition } from '../level/levelSchema';
import { sitePlanOf } from '../sites';
import { blockerTopM, clearFraction } from './cameraBlockers';
import { droneGround, planIntroFlight, type DroneRig } from './introFlight';
import type { SightBox } from './occlusionFade';
import { INTRO_FLIGHT_CONFIG as CONFIG } from './renderConfig';
import { viewHeightAt } from './terrainView';

/** 開場的一幀。 */
export interface IntroShot {
  readonly camera: PerspectiveCamera;
  /** 鏡頭看著的地方，當成那裡停了一台車：對焦與「擋住視線的東西淡掉」都照它算。 */
  readonly focus: GroundVector & { readonly headingRad: number };
  /** 車位上方在畫面上的位置（−1…1，右、上為正）；不在畫面裡、或被樓房擋住是 null。 */
  readonly spotScreen: { readonly x: number; readonly y: number } | null;
  /** 併進遊戲鏡頭多少了（0–1）：開場的字跟著淡掉。 */
  readonly landed: number;
}

export interface IntroCamera {
  /** 往前走一幀，把相機擺好；播完了是 null。 */
  advance(dtSeconds: number): IntroShot | null;
}

/**
 * @param arrival 最後要接上的遊戲鏡頭：已經擺在起點的車後面，長寬比也設好了
 * @param blockers 鏡頭不能進去的東西
 * @param still 減少動態效果：不飛，停在車位前面給玩家看
 */
export function createIntroCamera(
  { id, layout }: LevelDefinition,
  arrival: PerspectiveCamera,
  blockers: readonly SightBox[],
  still: boolean,
): IntroCamera {
  const { startState, spot, terrain } = layout;
  const groundYM = ({ x, z }: GroundVector): number =>
    terrain === undefined ? 0 : viewHeightAt(terrain, x, z);

  /** 遊戲鏡頭的擺位，換算回平地。 */
  function arrivalRig(): DroneRig {
    const eye = arrival.position;
    const ahead = arrival.getWorldDirection(new Vector3());
    const backM = Math.hypot(startState.x - eye.x, startState.z - eye.z);
    const lookAt = ahead.multiplyScalar(backM / Math.hypot(ahead.x, ahead.z)).add(eye);
    return {
      x: lookAt.x,
      z: lookAt.z,
      lookYM: lookAt.y - groundYM(lookAt),
      yawRad: headingFromDirection(lookAt.x - eye.x, lookAt.z - eye.z),
      backM,
      heightM: eye.y - groundYM(eye),
    };
  }

  const route = (routeForLevel(id)?.segments ?? []).flatMap((segment) =>
    segment.kind === 'path' ? segment.points : [],
  );
  const { firstLook: siteLook, lowView } = sitePlanOf({ id }) ?? {};
  // 不飛的時候只看車位。
  const firstLook = still ? undefined : siteLook;
  const flight = planIntroFlight(layout, [startState, ...route, spot], arrivalRig(), blockers, {
    ...(firstLook === undefined ? {} : { firstLook }),
    ...(lowView === undefined ? {} : { lowView }),
  });
  const seconds = still ? CONFIG.stillSeconds : flight.seconds;
  const camera = new PerspectiveCamera(CONFIG.fovDeg, arrival.aspect, arrival.near, arrival.far);
  const spotTop = new Vector3(spot.x, groundYM(spot) + CONFIG.pinHeightM, spot.z);
  const onScreen = new Vector3();
  const tall = blockers.filter((box) => blockerTopM(box) > CONFIG.goAroundTopM);

  /** 車位在樓房後面：標示會貼在別人的店面上。擋塊是平地上的，鏡頭也換算回平地。 */
  function behindBuilding({ x, y, z }: Vector3): boolean {
    return clearFraction({ x, y: y - groundYM({ x, z }), z }, { x: spot.x, y: CONFIG.pinHeightM, z: spot.z }, tall, 0) < 1;
  }
  let elapsed = 0;

  return {
    advance(dtSeconds) {
      // 載入後的第一幀可能卡很久：一次最多走一小步，開頭才不會被跳過去。
      elapsed += Math.min(dtSeconds, CONFIG.maxStepSeconds);
      if (elapsed >= seconds) {
        return null;
      }
      const rig = flight.at(still ? 0 : elapsed);
      const eye = droneGround(rig);
      camera.position.set(eye.x, groundYM(eye) + rig.heightM, eye.z);
      camera.lookAt(rig.x, groundYM(rig) + rig.lookYM, rig.z);

      const landed = still ? 0 : MathUtils.smoothstep(elapsed, seconds - CONFIG.landSeconds, seconds);
      camera.position.lerp(arrival.position, landed);
      camera.quaternion.slerp(arrival.quaternion, landed);
      // 直式的畫面很窄：視角加寬到左右至少看得到 minWidthDeg。
      const halfWidth = Math.tan(degToRad(CONFIG.minWidthDeg) / 2);
      // 第一眼是長鏡頭的關：一邊看一邊慢慢拉開，飛走的時候已經是平常的視角。
      const pulledBack = MathUtils.smoothstep(elapsed, 0, CONFIG.holdSeconds + CONFIG.pullBackSeconds);
      const lensDeg = MathUtils.lerp(firstLook?.fovDeg ?? CONFIG.fovDeg, CONFIG.fovDeg, pulledBack);
      const fovDeg = Math.max(lensDeg, radToDeg(2 * Math.atan(halfWidth / camera.aspect)));
      camera.fov = MathUtils.lerp(fovDeg, arrival.fov, landed);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();

      const { x, y, z } = onScreen.copy(spotTop).project(camera);
      return {
        camera,
        focus: { x: rig.x, z: rig.z, headingRad: rig.yawRad },
        spotScreen: z < 1 && Math.abs(x) < 1 && Math.abs(y) < 1 && !behindBuilding(camera.position) ? { x, y } : null,
        landed,
      };
    },
  };
}
