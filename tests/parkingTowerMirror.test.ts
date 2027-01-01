// 停車塔盡頭的鏡子：從牆後面拍的那一張貼回鏡面，每一點都要對到真的反射過去的東西。
import { Group, Mesh, PerspectiveCamera, Plane, Scene, Vector3, type Camera, type Material, type WebGLRenderer } from 'three';
import { describe, expect, it } from 'vitest';
import { createParkingTower } from '../src/props/parkingTower';
import type { VehicleDetail } from '../src/render/quality';

/** 眼睛在 eye（塔自己的座標，公尺）看一眼鏡子；shot = 鏡子用來拍照的鏡頭，沒有拍就是 undefined。 */
function look(eye: Vector3, detail: VehicleDetail = 'high') {
  const tower = createParkingTower({ detail, lampsLit: true });
  tower.updateMatrixWorld(true);
  const mirror = tower.getObjectByName('parkingTower:steel') as Mesh;
  const shots: Camera[] = [];
  const renderer = {
    autoClear: false,
    shadowMap: { autoUpdate: true },
    getRenderTarget: () => null,
    setRenderTarget: () => undefined,
    render: (_: Scene, camera: Camera) => {
      camera.updateMatrixWorld();
      shots.push(camera);
    },
  };
  const viewer = new PerspectiveCamera();
  viewer.position.copy(eye);
  viewer.updateMatrixWorld();
  const scene = new Scene();
  mirror.onBeforeRender(renderer as unknown as WebGLRenderer, scene, viewer, mirror.geometry, mirror.material as Material, new Group());
  return { mirror, shot: shots[0], renderer, scene };
}

describe('停車塔的鏡子', () => {
  it.each([new Vector3(0, 1.2, 0), new Vector3(1.9, 1.7, -1), new Vector3(-0.6, 0.9, 9)])('眼睛在 %o：鏡面的每個角都對到反射過去的東西', (eye) => {
    const { mirror, shot, renderer, scene } = look(eye);
    if (shot === undefined) {
      throw new Error('沒有拍');
    }
    const [position, uv] = [mirror.geometry.getAttribute('position'), mirror.geometry.getAttribute('uv')];
    const corners = Array.from({ length: position.count }, (_, index) => new Vector3().fromBufferAttribute(position, index));
    const [a = eye, b = eye, c = eye] = corners;
    const { normal } = new Plane().setFromCoplanarPoints(a, b, c);
    corners.forEach((corner, index) => {
      const seen = corner.clone().add(corner.clone().sub(eye).reflect(normal)).project(shot);
      expect(seen.x / 2 + 0.5, `第 ${String(index)} 個角的 u`).toBeCloseTo(uv.getX(index), 5);
      expect(seen.y / 2 + 0.5, `第 ${String(index)} 個角的 v`).toBeCloseTo(uv.getY(index), 5);
      expect(Math.abs(seen.z)).toBeLessThan(1);
    });
    // 借用的設定都放回去。
    expect([renderer.autoClear, renderer.shadowMap.autoUpdate, scene.matrixWorldAutoUpdate, mirror.visible]).toEqual([false, true, true, true]);
  });

  it('離得太遠、站在牆後面、低畫質：不多畫', () => {
    expect(look(new Vector3(0, 1.5, 40)).shot).toBeUndefined();
    expect(look(new Vector3(0, 1.5, -6)).shot).toBeUndefined();
    expect(look(new Vector3(0, 1.2, 0), 'low').shot).toBeUndefined();
  });
});
