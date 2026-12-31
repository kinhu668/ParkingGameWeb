// 每一台跑車各自的視角：駕駛座、引擎蓋、左右後視鏡與倒後鏡頭的位置照 playerCars.ts，每台不同，
// 這裡確認看出去的地方沒有被自己的車擋住。規格的房車在 gameCamera.test.ts、reverseAssist.test.ts。
import { Mesh, Raycaster, Vector3, type Camera, type Intersection } from 'three';
import { describe, expect, test } from 'vitest';
import { degToRad, ftToM } from '../src/core/units';
import { createGameCamera } from '../src/render/gameCamera';
import { createAssistCameras, placeAssistCameras } from '../src/render/reverseAssistViews';
import type { VehiclePose } from '../src/vehicle/bicycleModel';
import { createCarMesh, setCarInteriorView, updateCarMesh, type CarMesh } from '../src/vehicle/carMesh';
import { PLAYER_CAR_IDS, PLAYER_CARS } from '../src/vehicle/playerCars';

const CARS = PLAYER_CAR_IDS.filter((id) => id !== 'sedan');
const DETAILS = ['high', 'low'] as const;

/** 車朝北時，從正前方往右 azimuthDeg、往上 elevationDeg 的方向。 */
function lookDirection(azimuthDeg: number, elevationDeg: number): Vector3 {
  const azimuthRad = degToRad(azimuthDeg);
  const elevationRad = degToRad(elevationDeg);
  return new Vector3(
    Math.sin(azimuthRad) * Math.cos(elevationRad),
    Math.sin(elevationRad),
    -Math.cos(azimuthRad) * Math.cos(elevationRad),
  );
}

/** 看得到的網格裡，從 origin 沿 direction 第一個打到的面（與算圖一樣只算正面）。 */
function firstHit(car: CarMesh, origin: Vector3, direction: Vector3): Intersection | undefined {
  const meshes: Mesh[] = [];
  car.root.traverseVisible((object) => {
    if (object instanceof Mesh) {
      meshes.push(object);
    }
  });
  return new Raycaster(origin, direction.clone().normalize()).intersectObjects(meshes, false)[0];
}

function viewDirection(camera: Camera): Vector3 {
  return camera.getWorldDirection(new Vector3());
}

describe.each(CARS)('%s', (id) => {
  describe.each(DETAILS)('細分 %s', (detail) => {
    const pose: VehiclePose = { x: 0, z: 0, headingRad: 0, steerRad: 0, car: PLAYER_CARS[id] };
    const car = createCarMesh(id, detail);
    updateCarMesh(car, pose);
    car.root.updateMatrixWorld(true);

    /** 駕駛座：玻璃藏起來（與遊戲裡切到這個鏡頭時相同）。 */
    function fromSeat<T>(look: (eye: Vector3, nearM: number) => T): T {
      const { camera } = createGameCamera('cockpit', pose);
      setCarInteriorView(car, true);
      try {
        return look(camera.position, camera.near);
      } finally {
        setCarInteriorView(car, false);
      }
    }

    test('駕駛座：正前方左右各 15°、水平到往上 10° 沒有東西擋', () => {
      fromSeat((eye) => {
        for (const azimuthDeg of [-15, -8, 0, 8, 15]) {
          for (const elevationDeg of [0, 5, 10]) {
            const hit = firstHit(car, eye, lookDirection(azimuthDeg, elevationDeg));
            expect(hit?.object.name, `${azimuthDeg}°、往上 ${elevationDeg}°`).toBeUndefined();
          }
        }
      });
    });

    test('駕駛座：四周沒有貼臉的東西', () => {
      fromSeat((eye, nearM) => {
        for (let azimuthDeg = -180; azimuthDeg < 180; azimuthDeg += 15) {
          for (const elevationDeg of [-60, -45, -30, -15, 0, 15, 30, 60]) {
            const hit = firstHit(car, eye, lookDirection(azimuthDeg, elevationDeg));
            expect(
              hit?.distance ?? Infinity,
              `${azimuthDeg}°、${elevationDeg}°：${hit?.object.name}`,
            ).toBeGreaterThan(2 * nearM);
          }
        }
      });
    });

    test('駕駛座：水平線下 3° 以內沒有東西，再往下看得到一截引擎蓋，然後是方向盤與儀表板', () => {
      fromSeat((eye) => {
        const seen = (azimuthDeg: number, elevationDeg: number): string | undefined =>
          firstHit(car, eye, lookDirection(azimuthDeg, elevationDeg))?.object.name;
        const hood: number[] = [];
        for (let downDeg = 0; downDeg <= 16; downDeg += 0.25) {
          for (const azimuthDeg of [-8, 0, 8, 16]) {
            const name = seen(azimuthDeg, -downDeg);
            if (downDeg <= 3) {
              expect(name, `${azimuthDeg}°、往下 ${downDeg}°`).toBeUndefined();
            }
            if (name === car.body.name) {
              hood.push(downDeg);
            }
          }
        }
        expect(hood.length).toBeGreaterThan(0);
        const dashboard = firstHit(car, eye, lookDirection(0, -32));
        expect(dashboard?.object.name).toMatch(/^(cabin|steeringWheel)/);
        expect(dashboard?.distance).toBeLessThan(ftToM(4));
      });
    });

    test('引擎蓋鏡頭：上方與視線上沒有東西，正下方不遠就是引擎蓋的烤漆', () => {
      const { camera } = createGameCamera('hood', pose);
      const eye = camera.position;
      expect(firstHit(car, eye, new Vector3(0, 1, 0))?.object.name).toBeUndefined();
      for (const azimuthDeg of [-40, -20, 0, 20, 40]) {
        expect(firstHit(car, eye, lookDirection(azimuthDeg, 0))?.object.name).toBeUndefined();
      }
      const below = firstHit(car, eye, new Vector3(0, -1, 0));
      expect(below?.object.name).toBe(car.body.name);
      expect(below?.distance).toBeGreaterThan(camera.near);
      expect(below?.distance).toBeLessThan(ftToM(1.5));
    });

    test('後視鏡與倒後鏡頭：畫面中央看得到車後面，不是自己的車', () => {
      const cameras = createAssistCameras();
      placeAssistCameras(cameras, pose);
      for (const view of ['mirrorLeft', 'mirrorRight', 'rear'] as const) {
        const camera = cameras[view];
        const hit = firstHit(car, camera.position, viewDirection(camera));
        expect(hit?.object.name, view).toBeUndefined();
      }
    });
  });
});
