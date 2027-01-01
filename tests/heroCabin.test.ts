// 八台跑車的車艙：貼著車身給的形狀、駕駛的眼睛看出去不被擋住、儀表板與後視鏡在該在的地方、幾何乾淨、面數在預算內。
// 不開 WebGL。車艙的形狀是照片量的大概值，不是真的車身。
import {
  Box3,
  MeshStandardMaterial,
  PerspectiveCamera,
  Raycaster,
  Vector3,
  type BufferGeometry,
  type Intersection,
  type Mesh,
} from 'three';
import { describe, expect, test } from 'vitest';
import { degToRad, radToDeg } from '../src/core/units';
import { GAME_CAMERA_CONFIG } from '../src/render/renderConfig';
import { CABIN_STYLES, createCabin, type CabinShape } from '../src/vehicle/hero/cabin';
import { isTwoSeater } from '../src/vehicle/hero/cabinTypes';
import { PLAYER_CARS, japaneseCar } from '../src/vehicle/playerCars';
import { compiled, expectCleanGeometry, expectSameGeometry, meshNamed, meshesOf, triangleCount } from './heroPartsHelpers';

type HeroId = keyof typeof CABIN_STYLES;
type Spot = readonly [zM: number, yM: number];

/** 前擋下緣、前擋上緣、後擋上緣、窗台與地板的高度、窗台那麼高的地方的半寬。前擋往兩側彎，車頂中間高、往後先高起來。 */
function shapeOf(cowl: Spot, header: Spot, rear: Spot, sillYM: number, floorYM: number, halfM: number): CabinShape {
  const at = ([zM, yM]: Spot) => ({ zM, yM });
  return {
    cowl: at(cowl),
    header: at(header),
    rear: at(rear),
    sillYM,
    floorYM,
    halfWidthM: (y, z) => {
      // 窗戶往上收、車頭與車尾略窄、地板旁邊的門檻也略窄。
      const side =
        halfM -
        0.45 * Math.max(y - sillYM, 0) -
        0.07 * Math.max(-z - 0.25, 0) -
        0.03 * Math.max(z - 0.6, 0) -
        0.12 * Math.max(floorYM + 0.2 - y, 0);
      if (y < cowl[1]) {
        return side;
      }
      const screenZ = cowl[0] + ((y - cowl[1]) * (header[0] - cowl[0])) / (header[1] - cowl[1]);
      const roofY = header[1] + 0.02 + 0.5 * Math.min(Math.max(z - header[0], 0), 0.12);
      const across = (room: number, bend: number): number => Math.sqrt(Math.max(room, 0) / bend) - 0.05;
      return Math.min(side, across(z - screenZ + 0.035, 0.2), across(roofY - y, 0.12));
    },
  };
}

const SHAPES: Readonly<Record<HeroId, CabinShape>> = {
  liftback: shapeOf([-0.72, 0.9], [-0.15, 1.25], [0.9, 1.25], 0.86, 0.24, 0.74),
  softtop: shapeOf([-0.34, 0.875], [0.08, 1.215], [0.86, 1.2], 0.855, 0.19, 0.735),
  gtcoupe: shapeOf([-0.85, 0.945], [-0.26, 1.31], [0.8, 1.31], 0.925, 0.2, 0.775),
  hothatch: shapeOf([-0.8, 0.935], [-0.12, 1.305], [1.15, 1.31], 0.9, 0.2, 0.75),
  turbosedan: shapeOf([-0.87, 0.965], [-0.21, 1.345], [0.875, 1.345], 0.935, 0.21, 0.76),
  boxersedan: shapeOf([-0.79, 0.955], [-0.16, 1.345], [0.99, 1.345], 0.925, 0.21, 0.76),
  keiroadster: shapeOf([-0.76, 0.79], [-0.115, 1.125], [0.62, 1.1], 0.75, 0.21, 0.61),
  rotary: shapeOf([-0.745, 0.845], [-0.074, 1.157], [0.815, 1.167], 0.838, 0.225, 0.67),
};
const HEROES = Object.keys(SHAPES) as HeroId[];
const CASES = HEROES.flatMap((id) =>
  (['high', 'low'] as const).flatMap((detail) => [
    [id, detail, '左駕', PLAYER_CARS[id]] as const,
    [id, detail, '右駕', japaneseCar(PLAYER_CARS[id], '東都')] as const,
  ]),
);
/** 整個車艙的三角形上限。 */
const MAX_TRIANGLES = { high: 30_000, low: 5_500 } as const;
/** 內裝離車身給的內側面至少多遠；門頂與前擋底下的溝反過來往外伸到窗框底下。 */
const SKIN_GAP_M = 0.01;
const LEDGE_M = 0.033;

/** 車頭朝 −Z，從正前方往右 azimuthDeg、往上 elevationDeg 的方向。 */
function lookDirection(azimuthDeg: number, elevationDeg: number): Vector3 {
  const [azimuth, elevation] = [degToRad(azimuthDeg), degToRad(elevationDeg)];
  return new Vector3(
    Math.sin(azimuth) * Math.cos(elevation),
    Math.sin(elevation),
    -Math.cos(azimuth) * Math.cos(elevation),
  );
}

function firstHit(meshes: Mesh[], origin: Vector3, direction: Vector3): Intersection | undefined {
  return new Raycaster(origin, direction.clone().normalize()).intersectObjects(meshes, false)[0];
}

/** 網格的每個頂點（世界座標）。 */
function worldPoints({ geometry, matrixWorld }: Mesh): Vector3[] {
  const position = (geometry as BufferGeometry).getAttribute('position');
  return Array.from({ length: position.count }, (_, index) =>
    new Vector3().fromBufferAttribute(position, index).applyMatrix4(matrixWorld),
  );
}

describe.each(CASES)('%s 的車艙（%s，%s）', (id, detail, _side, car) => {
  const shape = SHAPES[id];
  const eye = new Vector3(car.eyeM[0], car.eyeM[1], -car.eyeM[2]);
  const { root, steeringWheel } = createCabin(car, shape, CABIN_STYLES[id], detail, false);
  const meshes = meshesOf(root);

  test('零件的名字與順序固定；方向盤在駕駛正前方，軸朝著駕駛', () => {
    expect(root.children.map(({ name }) => name).filter((name) => name !== '')).toEqual([
      'cabin:dashboard',
      'cabin:seats',
      'cabin:doors',
      'cabin:floor',
      'cabin:gauges',
      'rearViewMirror',
    ]);
    expect(root.getObjectByName('steeringWheel')).toBe(steeringWheel);
    const center = steeringWheel.getWorldPosition(new Vector3());
    expect(center.x).toBeCloseTo(eye.x, 6);
    expect(center.z).toBeLessThan(eye.z - 0.3);
    // 本地 +Z 朝駕駛：rotation.z 為正是逆時針、往左打。
    const axis = new Vector3(0, 0, 1).transformDirection(steeringWheel.matrixWorld);
    expect(axis.dot(eye.clone().sub(center).normalize())).toBeGreaterThan(0.6);
  });

  test('全部在車身裡面：離車門內側至少 1 公分（只有門頂與前擋底下的溝伸到窗框底下），不穿過地板、前擋與車頂', () => {
    const { cowl, sillYM } = shape;
    let [widest, ledge, lowest, front] = [-Infinity, -Infinity, Infinity, Infinity];
    for (const mesh of meshes) {
      for (const { x, y, z } of worldPoints(mesh)) {
        const out = Math.abs(x) - shape.halfWidthM(y, z);
        // 溝跟著前擋的下緣彎，在儀表板前緣的前面；兩端比門頂略低。
        const inTrough = mesh.name === 'cabin:dashboard' && z - 0.17 * x * x < cowl.zM + 0.015 && y > cowl.yM - 0.08;
        if (Math.abs(y - sillYM) < 0.007 || inTrough) {
          ledge = Math.max(ledge, out);
        } else {
          widest = Math.max(widest, out);
        }
        lowest = Math.min(lowest, y - shape.floorYM);
        front = Math.min(front, z - cowl.zM);
      }
    }
    expect(widest).toBeLessThan(1e-6 - SKIN_GAP_M);
    expect(ledge).toBeCloseTo(LEDGE_M, 3);
    expect(lowest).toBeGreaterThan(-0.02);
    expect(front).toBeGreaterThan(-0.055);
  });

  test('正前方左右 15°、水平到往上 10° 看得出去；往下先看到引擎蓋，內裝都在前擋的下框底下', () => {
    const { cowl } = shape;
    for (const azimuth of [-15, -8, 0, 8, 15]) {
      const cowlDown = Math.atan2((eye.y - cowl.yM) * Math.cos(degToRad(azimuth)), eye.z - cowl.zM);
      for (const elevation of [10, 5, 0, -4, 0.7 - radToDeg(cowlDown)]) {
        expect(firstHit(meshes, eye, lookDirection(azimuth, elevation))).toBeUndefined();
      }
    }
    const wheel = new Box3().setFromObject(steeringWheel, true);
    expect(radToDeg(Math.atan2(eye.y - wheel.max.y, eye.z - wheel.min.z))).toBeGreaterThan(12);
  });

  test('眼睛四周 15 公分內沒有東西', () => {
    for (let azimuth = -180; azimuth < 180; azimuth += 15) {
      for (let elevation = -75; elevation <= 75; elevation += 15) {
        const hit = firstHit(meshes, eye, lookDirection(azimuth, elevation));
        expect(hit?.distance ?? Infinity).toBeGreaterThan(0.15);
      }
    }
  });

  test('往下 30° 是儀表板；從方向盤的圈裡看得到大半個錶面', () => {
    // 往中線那一邊看得多一點，往車門那一邊很快就是門板。窄的輕型車坐得離中線近，再轉就越過中控台了。
    const toMiddle = id === 'keiroadster' ? 27 : 35;
    for (const azimuth of [-20, -10, 0, 10, 20, -toMiddle * Math.sign(eye.x)]) {
      const hit = firstHit(meshes, eye, lookDirection(azimuth, -30));
      expect(['cabin:dashboard', 'cabin:gauges', 'steeringWheel:rim']).toContain(hit?.object.name);
      expect(hit?.distance).toBeLessThan(1.2);
    }
    // 錶面上的刻度、數字、指針各取一些點，看有幾成沒被方向盤遮住。
    const ink = worldPoints(meshNamed(root, 'cabin:gauges'));
    const spots = ink.filter((_, index) => index % Math.ceil(ink.length / 80) === 0);
    const seen = spots.filter((spot) => {
      const hit = firstHit(meshes, eye, spot.clone().sub(eye));
      return (hit?.distance ?? Infinity) > spot.distanceTo(eye) - 0.005;
    });
    expect(seen.length / spots.length).toBeGreaterThan(0.5);
  });

  test('地板、門板、防火牆接得起來：往下看不到車外', () => {
    for (let azimuth = -90; azimuth <= 90; azimuth += 10) {
      for (const elevation of [-35, -50, -65, -80]) {
        expect(firstHit(meshes, eye, lookDirection(azimuth, elevation))).toBeDefined();
      }
    }
  });

  test('後視鏡整面在畫面上方靠中線的那一邊，不擋路面，鏡面對著駕駛', () => {
    const toMiddle = -Math.sign(eye.x);
    const { fovDeg, pitchDownRad } = GAME_CAMERA_CONFIG.cockpit;
    const camera = new PerspectiveCamera(fovDeg, 16 / 9, 0.05, 100);
    camera.position.copy(eye);
    camera.lookAt(eye.clone().add(lookDirection(0, -radToDeg(pitchDownRad))));
    camera.updateMatrixWorld(true);
    const points = worldPoints(meshNamed(root, 'rearViewMirror:housing')).map((point) => point.project(camera));
    const [xs, ys] = [points.map(({ x }) => toMiddle * x), points.map(({ y }) => y)];
    expect(Math.max(...xs)).toBeLessThan(0.94);
    expect(Math.max(...ys)).toBeLessThan(0.94);
    expect(Math.min(...xs)).toBeGreaterThan(0.3);
    expect(Math.min(...ys)).toBeGreaterThan(0.15);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0.2);
    const glass = meshNamed(root, 'rearViewMirror:glass');
    for (const [x, y] of [[0, 0], [-0.08, -0.018], [0.08, -0.018], [-0.08, 0.018], [0.08, 0.018]] as const) {
      const target = new Vector3(x, y, 0).applyMatrix4(glass.matrixWorld);
      expect(firstHit(meshes, eye, target.sub(eye))?.object.name).toBe('rearViewMirror:glass');
    }
  });

  test('幾何乾淨、每次做出來都一樣、面數在預算內', () => {
    for (const { geometry } of meshes) {
      expectCleanGeometry(geometry);
    }
    expectSameGeometry(root, createCabin(car, shape, CABIN_STYLES[id], detail, false).root);
    expect(triangleCount(root)).toBeLessThanOrEqual(MAX_TRIANGLES[detail]);
  });
});

test('有車頂的車：兩片遮陽板在前座的前上方，中間空著', () => {
  for (const id of HEROES.filter((hero) => !CABIN_STYLES[hero].open)) {
    const { eyeM } = PLAYER_CARS[id];
    const { header } = SHAPES[id];
    const { root } = createCabin(PLAYER_CARS[id], SHAPES[id], CABIN_STYLES[id], 'high', false);
    root.updateMatrixWorld(true);
    const eye = new Vector3(eyeM[0], eyeM[1], -eyeM[2]);
    const visorAt = (x: number): Intersection | undefined =>
      firstHit([meshNamed(root, 'cabin:floor')], eye, new Vector3(x, header.yM - 0.004, header.zM + 0.105).sub(eye));
    expect([eye.x, -eye.x].map((x) => visorAt(x) !== undefined)).toEqual([true, true]);
    expect([-0.06, 0, 0.06].map((x) => visorAt(x) !== undefined)).toEqual([false, false, false]);
  }
});

test('兩人座的只有前座，其他車的後座在後輪前面、不碰到輪胎', () => {
  for (const id of HEROES) {
    const car = PLAYER_CARS[id];
    const { root } = createCabin(car, SHAPES[id], CABIN_STYLES[id], 'high', false);
    root.updateMatrixWorld(true);
    const seats = new Box3().setFromObject(meshNamed(root, 'cabin:seats'), true);
    const behindEye = seats.max.z + car.eyeM[2];
    if (isTwoSeater(CABIN_STYLES[id])) {
      expect(behindEye).toBeLessThan(0.45);
    } else {
      expect(behindEye).toBeGreaterThan(0.6);
    }
    // 輪胎往車裡 4 公分以內的地方不放東西。
    const inner = (car.trackM - car.tireWidthM) / 2 - 0.04;
    for (const mesh of meshesOf(root)) {
      const intruding = worldPoints(mesh).filter(
        ({ x, y, z }) => Math.abs(x) > inner && Math.hypot(y - car.tireRadiusM, z - car.rearAxleM) < car.tireRadiusM + 0.03,
      );
      expect(intruding).toEqual([]);
    }
  }
});

test('開大燈的天氣錶面更亮、內裝照到一點街燈，白天沒有；著色器插得進這一版 three', () => {
  for (const id of HEROES) {
    const lightOf = (lampsOn: boolean, name: string, uniform: 'uPartGlow' | 'uPartNight'): number => {
      const { root } = createCabin(PLAYER_CARS[id], SHAPES[id], CABIN_STYLES[id], 'low', lampsOn);
      const { material } = meshNamed(root, name);
      if (!(material instanceof MeshStandardMaterial)) {
        throw new Error(`${name} 的材質不對`);
      }
      return compiled(material).uniforms[uniform]?.value as number;
    };
    expect(lightOf(true, 'cabin:gauges', 'uPartGlow')).toBeGreaterThan(lightOf(false, 'cabin:gauges', 'uPartGlow'));
    expect(lightOf(true, 'cabin:gauges', 'uPartGlow')).toBeLessThan(1);
    expect(lightOf(true, 'cabin:dashboard', 'uPartGlow')).toBe(0);
    expect(lightOf(true, 'cabin:dashboard', 'uPartNight')).toBeGreaterThan(0);
    expect(lightOf(false, 'cabin:dashboard', 'uPartNight')).toBe(0);
  }
});
