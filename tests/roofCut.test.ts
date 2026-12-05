// 室內車庫的天花板跟著「正在畫的那個鏡頭」：鏡頭在天花板底下才畫，高過天花板的看到的是剖面。
// 用真的遊戲鏡頭（五個模式）與倒車輔助的四台鏡頭，照 WebGLRenderer.render 的做法在畫之前呼叫場景的 onBeforeRender。
import { Group, Scene, type Camera } from 'three';
import { describe, expect, test } from 'vitest';
import type { AssistViewId } from '../src/core/assistLayout';
import { GAME_CAMERA_VIEWS, type GameCameraView } from '../src/core/cameraView';
import { ftToM } from '../src/core/units';
import { createGameCamera } from '../src/render/gameCamera';
import { GARAGE_CONFIG } from '../src/render/renderConfig';
import { createAssistCameras, placeAssistCameras } from '../src/render/reverseAssistViews';
import { cutRoofAboveCeiling } from '../src/render/scene';
import type { VehiclePose } from '../src/vehicle/bicycleModel';

const POSE: VehiclePose = { x: 3, z: -8, headingRad: 0.4, steerRad: 0 };

/** 一個有天花板的場景；回傳的函式 = 用這台鏡頭畫一次之前，天花板畫不畫。 */
function garageScene(): (camera: Camera) => boolean {
  const scene = new Scene();
  const roof = new Group();
  scene.add(roof);
  cutRoofAboveCeiling(scene, roof);
  return (camera) => {
    camera.updateMatrixWorld(true);
    // WebGLRenderer.render 更新完鏡頭的矩陣就呼叫它；這條規則只看鏡頭。
    scene.onBeforeRender(
      undefined as never,
      scene,
      camera,
      undefined as never,
      undefined as never,
      undefined as never,
    );
    return roof.visible;
  };
}

function roofDrawnFor(camera: Camera): boolean {
  return garageScene()(camera);
}

describe('室內車庫的天花板：鏡頭高過它就不畫', () => {
  const EXPECTED: Readonly<Record<GameCameraView, boolean>> = {
    chase_near: true,
    chase_far: false,
    hood: true,
    cockpit: true,
    top: false,
  };

  test.each(GAME_CAMERA_VIEWS)('遊戲鏡頭 %s', (view) => {
    const gameCamera = createGameCamera(view, POSE);
    expect(roofDrawnFor(gameCamera.camera)).toBe(EXPECTED[view]);
  });

  test('被避障抬過牆頭的跟車鏡頭也照高度算', () => {
    const gameCamera = createGameCamera('chase_near', POSE);
    gameCamera.camera.position.y = ftToM(GARAGE_CONFIG.ceilingFt + 0.5);
    expect(roofDrawnFor(gameCamera.camera)).toBe(false);
    gameCamera.camera.position.y = ftToM(GARAGE_CONFIG.ceilingFt - 0.5);
    expect(roofDrawnFor(gameCamera.camera)).toBe(true);
  });

  test('倒車輔助：鳥瞰看剖面，倒後鏡頭與兩面後視鏡看得到天花板', () => {
    const cameras = createAssistCameras();
    placeAssistCameras(cameras, POSE);
    const drawn: Record<AssistViewId, boolean> = {
      bird: roofDrawnFor(cameras.bird),
      rear: roofDrawnFor(cameras.rear),
      mirrorLeft: roofDrawnFor(cameras.mirrorLeft),
      mirrorRight: roofDrawnFor(cameras.mirrorRight),
    };
    expect(drawn).toEqual({ bird: false, rear: true, mirrorLeft: true, mirrorRight: true });
  });

  test('同一個場景換鏡頭畫，天花板跟著換（主畫面與小畫面各看各的）', () => {
    const draw = garageScene();
    const far = createGameCamera('chase_far', POSE).camera;
    const near = createGameCamera('chase_near', POSE).camera;
    expect([draw(far), draw(near), draw(far)]).toEqual([false, true, false]);
  });
});
