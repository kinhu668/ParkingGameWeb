// 斜坡關的畫面：剪切與就座的矩陣、五個遊戲鏡頭與倒車輔助的鏡頭、障礙物的模型都貼著同一個坡面。
import { InstancedMesh, Matrix4, Mesh, PerspectiveCamera, Raycaster, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { GAME_CAMERA_VIEWS } from '../src/core/cameraView';
import { degToRad, ftToM } from '../src/core/units';
import { parseLevel } from '../src/level/levelSchema';
import { slopedPlane } from '../src/level/terrain';
import { createEnvironment } from '../src/props/environments';
import { createEnvironmentLayout } from '../src/props/environmentLayout';
import { createObstacleMeshes } from '../src/props/obstacleMeshes';
import { cameraSnapshot, createGameCamera, targetView } from '../src/render/gameCamera';
import { createAssistCameras, placeAssistCameras } from '../src/render/reverseAssistViews';
import { qualitySettings } from '../src/render/quality';
import { UPRIGHT_PROPS } from '../src/render/scene';
import { seatOn, shearCamera, shearMatrix, standUpright } from '../src/render/terrainView';
import { collectCameraBlockers } from '../src/render/cameraBlockers';
import { pointInBox } from '../src/render/occlusionFade';
import bayHill from '../src/levels/w2_l01.json';
import { buildLevelWorld } from './levelWorld';
import { SITE_LEVELS } from './siteLevels';

const TERRAIN = slopedPlane(degToRad(60), 20);
const POSE = { x: 7, z: -4, headingRad: degToRad(25), steerRad: 0 };

/** 點到坡面的垂直高度差（公尺）。 */
const above = (point: Vector3): number => point.y - TERRAIN.heightAt(point.x, point.z);

describe('矩陣', () => {
  test('剪切：x、z 不變，y 加上那裡的地面高度', () => {
    const point = new Vector3(12, 3, -8).applyMatrix4(shearMatrix(TERRAIN));
    expect(point.x).toBeCloseTo(12, 12);
    expect(point.z).toBeCloseTo(-8, 12);
    expect(above(point)).toBeCloseTo(3, 9);
  });

  test('就座：腳下的點落在地面上，四周的地面點也都在坡面上，形狀不變', () => {
    const seat = seatOn(TERRAIN)(7, -4);
    const foot = new Vector3(7, 0, -4).applyMatrix4(seat);
    expect([foot.x, foot.z]).toEqual([expect.closeTo(7, 9), expect.closeTo(-4, 9)]);
    for (const [x, z] of [[7, -4], [9, -4], [7, 1], [4, -9]] as const) {
      expect(above(new Vector3(x, 0, z).applyMatrix4(seat))).toBeCloseTo(0, 9);
    }
    expect(seat.determinant()).toBeCloseTo(1, 9);
  });

  test('剪切鏡頭：離地高度不變，原本看著的地面點還在畫面正中央', () => {
    const camera = new PerspectiveCamera(50, 1.6, 0.1, 500);
    camera.position.set(3, 6, 10);
    camera.lookAt(1, 0, -5);
    shearCamera(camera, TERRAIN);
    camera.updateMatrixWorld(true);
    expect(above(camera.position)).toBeCloseTo(6, 9);
    const seen = new Vector3(1, TERRAIN.heightAt(1, -5), -5).project(camera);
    expect(seen.x).toBeCloseTo(0, 6);
    expect(seen.y).toBeCloseTo(0, 6);
  });
});

describe('鏡頭', () => {
  test.each(GAME_CAMERA_VIEWS)('%s：離坡面的高度與平地上相同，車與車位在畫面上的位置也差不多', (view) => {
    const flat = createGameCamera(view, POSE);
    const sloped = createGameCamera(view, POSE, [], TERRAIN);
    const expected = cameraSnapshot(flat, POSE);
    const actual = cameraSnapshot(sloped, POSE);
    // 固定在車上的鏡頭是垂直於坡面量高度，鉛直量會多一點點（20% 坡是 2%）。
    expect(actual.yFt / expected.yFt).toBeGreaterThan(0.999);
    expect(actual.yFt / expected.yFt).toBeLessThan(1.021);
    if (expected.carScreen !== null && Math.abs(expected.carScreen.x) < 1) {
      expect(actual.carScreen?.x).toBeCloseTo(expected.carScreen.x, 1);
      expect(actual.carScreen?.y).toBeCloseTo(expected.carScreen.y, 1);
    }
    const spot = { x: 12, z: -18 };
    expect(targetView(sloped, spot).yawRad).toBeCloseTo(targetView(flat, spot).yawRad, 1);
  });

  test('倒車輔助：車身座標的地面點投影到與平地相同的位置（引導線不必改）', () => {
    const flat = createAssistCameras();
    const sloped = createAssistCameras();
    placeAssistCameras(flat, POSE);
    placeAssistCameras(sloped, POSE, TERRAIN);
    const ground = new Vector3(5, 0, 3);
    const seated = ground.clone().applyMatrix4(seatOn(TERRAIN)(POSE.x, POSE.z));
    for (const id of ['bird', 'rear', 'mirrorLeft', 'mirrorRight'] as const) {
      const expected = ground.clone().project(flat[id]);
      const actual = seated.clone().project(sloped[id]);
      expect(actual.x).toBeCloseTo(expected.x, 6);
      expect(actual.y).toBeCloseTo(expected.y, 6);
    }
  });
});

test('坡上的障礙物：車與交通錐垂直於坡面，消防栓與垃圾桶直立，底部都不懸空', () => {
  const obstacles = [
    { type: 'parked_car', pos: [-39, 0, 10], heading: 90 },
    { type: 'parked_car', pos: [-10, 0, -11.4], heading: 270 },
    { type: 'cone', pos: [8, 0, -12.5] },
    { type: 'fire_hydrant', pos: [30, 0, 12.7] },
    { type: 'trash_bin', pos: [-28, 0, -13] },
  ];
  const level = parseLevel({ ...bayHill, grade: { downhill: 90, percent: 20 }, obstacles }, 'slope');
  const { terrain } = level.layout;
  if (terrain === undefined) {
    throw new Error('沒有坡度');
  }
  const { x: gradientX, z: gradientZ } = terrain.gradientAt(0, 0);
  const normal = new Vector3(-gradientX, 1, -gradientZ).normalize();
  const group = createObstacleMeshes(level, 'low', terrain);
  const matrix = new Matrix4();
  const upright: string[] = [];
  let seen = 0;
  group.traverse((object) => {
    const indices = object.userData.obstacleIndices as readonly number[] | undefined;
    if (!(object instanceof InstancedMesh) || indices === undefined) {
      return;
    }
    indices.forEach((index, instance) => {
      object.getMatrixAt(instance, matrix);
      const obstacle = level.obstaclesFt[index];
      const x = ftToM(obstacle?.centerXFt ?? NaN);
      const z = ftToM(obstacle?.centerZFt ?? NaN);
      const up = new Vector3().setFromMatrixColumn(matrix, 1);
      // 模型的原點在佔地中心附近的地面上。
      const origin = new Vector3().setFromMatrixPosition(matrix);
      if (obstacle?.type === 'fire_hydrant' || obstacle?.type === 'trash_bin') {
        expect(up.angleTo(new Vector3(0, 1, 0))).toBeCloseTo(0, 6);
        // 下坡那一側剛好碰到地面：中心沉下去半個寬度 × 坡度。
        expect(origin.y - terrain.heightAt(x, z)).toBeCloseTo((-ftToM(obstacle.widthFt) / 2) * 0.2, 6);
        upright.push(obstacle.type);
      } else {
        expect(up.angleTo(normal)).toBeCloseTo(0, 5);
        expect(origin.y - terrain.heightAt(origin.x, origin.z)).toBeCloseTo(0, 6);
      }
      expect(Math.hypot(origin.x - x, origin.z - z)).toBeLessThan(0.5);
      seen += 1;
    });
  });
  expect(seen).toBeGreaterThanOrEqual(level.obstaclesFt.length);
  expect(upright.sort()).toEqual(['fire_hydrant', 'trash_bin']);
});

describe.each(SITE_LEVELS.filter(({ plan }) => plan.hill !== undefined))('坡上的街 $id', ({ level, plan }) => {
  const { terrain, spot } = level.layout;
  if (terrain === undefined) {
    throw new Error(`${level.id} 沒有坡度`);
  }
  const quality = qualitySettings('medium');
  // 還沒搬到坡面上的樣子；搬上去就是乘上剪切。
  const world = buildLevelWorld(level, quality);
  const sheared = shearMatrix(terrain);

  test('房子與街上的設備站得直，腳在自己那裡的人行道上', () => {
    const feet: (readonly [string, number])[] = [];
    world.traverse((object) => {
      if (object.parent?.name === 'upright') {
        const matrix = new Matrix4().multiplyMatrices(sheared, object.matrixWorld);
        expect(new Vector3().setFromMatrixColumn(matrix, 1).angleTo(new Vector3(0, 1, 0)), object.name).toBeCloseTo(0, 6);
        expect(Math.abs(new Vector3().setFromMatrixColumn(matrix, 0).y), object.name).toBeLessThan(1e-9);
        const foot = new Vector3().setFromMatrixPosition(matrix);
        feet.push([object.name, foot.y - terrain.heightAt(foot.x, foot.z)]);
      }
    });
    expect(feet.length).toBeGreaterThan(plan.buildings.length);
    for (const [name, heightM] of feet.filter((each) => each[0] !== 'streetFurniture')) {
      expect(heightM, name).toBeCloseTo(ftToM(0.5), 6);
    }
    // 街上的設備合成幾個網格，看每一件附近的頂點：最低的碰到人行道，最高的露出來。
    const points: Vector3[] = [];
    for (const { geometry } of (world.getObjectByName('upright')?.getObjectByName('streetFurniture')?.children ?? []) as Mesh[]) {
      const position = geometry.getAttribute('position');
      for (let index = 0; index < position.count; index += 1) {
        points.push(new Vector3().fromBufferAttribute(position, index));
      }
    }
    const standing = plan.furniture.filter(({ kind }) => kind !== 'fallenBranch' && kind !== 'roadWork');
    expect(standing.length).toBeGreaterThan(5);
    for (const { kind, x, z } of standing) {
      const walk = terrain.heightAt(ftToM(x), ftToM(z)) + ftToM(0.5);
      const heights = points.filter((point) => Math.hypot(point.x - ftToM(x), point.z - ftToM(z)) < ftToM(2.6)).map((point) => point.y - walk);
      expect(Math.min(...heights), `${kind} (${x}, ${z}) 懸空`).toBeLessThan(ftToM(0.12));
      expect(Math.max(...heights), `${kind} (${x}, ${z}) 埋在土裡`).toBeGreaterThan(ftToM(-0.05));
    }
  });

  test('擋鏡頭的方塊照平地算：每一棟離自己門口的地面 8 ft 高的地方都在方塊裡，街上沒有', () => {
    const blockers = collectCameraBlockers(world);
    const blocked = (x: number, z: number): boolean => blockers.some((box) => pointInBox({ x: ftToM(x), y: ftToM(8), z: ftToM(z) }, box));
    // 公園只有矮牆，沒有東西擋鏡頭。
    for (const { x, z, turned } of plan.buildings.filter(({ id }) => id !== 'rainPark')) {
      const behind = turned === true ? 4 : -4;
      const hits = Array.from({ length: 17 }, (_, index) => blocked(x - 80 + index * 10, z + behind)).filter(Boolean).length;
      // 樓梯花園那一塊沒有房子。
      expect(hits).toBeGreaterThan(12);
      expect(blocked(x, z - behind)).toBe(false);
    }
  });

  test('電線接在房子的正面，中途不穿過房子；桿子之間的線離路面 18 ft 以上', () => {
    const houses = plan.buildings.flatMap(({ id }) => world.getObjectByName(id) ?? []);
    const ground = (x: number, z: number): number => terrain.heightAt(ftToM(x), ftToM(z)) + ftToM(0.5);
    const at = (x: number, up: number, z: number): Vector3 => new Vector3(ftToM(x), ground(x, z) + ftToM(up), ftToM(z)).applyMatrix4(sheared.clone().invert());
    const drops = plan.furniture.flatMap(({ x, z, drops: walls = [] }) => walls.map((wall) => ({ pole: at(x, 32.4, z), wall: at(...wall) })));
    expect(drops.length).toBeGreaterThan(2);
    for (const { pole, wall } of drops) {
      const along = wall.clone().sub(pole);
      const ray = new Raycaster(pole, along.clone().normalize(), 0, along.length() + ftToM(1));
      const [hit] = ray.intersectObjects(houses, true);
      expect(hit, JSON.stringify(wall)).toBeDefined();
      expect(Math.abs((hit?.distance ?? Infinity) - along.length()), JSON.stringify(wall)).toBeLessThan(ftToM(1));
    }
    const wires = world.getObjectByName('upright')?.getObjectByName('streetFurniture:wires') as Mesh;
    const position = wires.geometry.getAttribute('position');
    for (let index = 0; index < position.count; index += 1) {
      const point = new Vector3().fromBufferAttribute(position, index);
      expect(point.y - terrain.heightAt(point.x, point.z)).toBeGreaterThan(ftToM(18));
    }
  });

  const layout = createEnvironmentLayout(level, quality.props);
  if (layout === undefined) {
    throw new Error(`${level.id} 沒有環境`);
  }

  test('樹與路燈：世界矩陣只有平移、轉向與縮放，樹幹與燈桿的根在地面上', () => {
    const environment = createEnvironment(spot, layout, quality.props, false);
    standUpright(environment, UPRIGHT_PROPS, terrain);
    environment.updateMatrixWorld(true);
    const checked = new Set<string>();
    environment.traverse((object) => {
      if (!(object instanceof InstancedMesh) || !UPRIGHT_PROPS.has(object.name)) {
        return;
      }
      const local = new Matrix4();
      for (let index = 0; index < object.count; index += 1) {
        object.getMatrixAt(index, local);
        // three 的實例法線不支援剪切：反矩陣要在網格上，實例矩陣只有平移、轉向與縮放。
        expect(new Vector3().setFromMatrixColumn(local, 0).y).toBeCloseTo(0, 6);
        const matrix = new Matrix4().multiplyMatrices(sheared, object.matrixWorld).multiply(local);
        const [x, y, z] = [0, 1, 2].map((column) => new Vector3().setFromMatrixColumn(matrix, column).normalize());
        expect(y?.y).toBeCloseTo(1, 7);
        expect(x?.y).toBeCloseTo(0, 7);
        expect(z?.y).toBeCloseTo(0, 7);
        if (object.name === 'treeTrunks' || object.name === 'lampPosts') {
          const foot = new Vector3().setFromMatrixPosition(matrix);
          expect(foot.y - terrain.heightAt(foot.x, foot.z)).toBeCloseTo(0, 6);
        }
      }
      checked.add(object.name);
    });
    expect(checked).toEqual(UPRIGHT_PROPS);
  });

  test('背景的車四輪貼著坡面', () => {
    const { x: gradientX, z: gradientZ } = terrain.gradientAt(0, 0);
    const normal = new Vector3(-gradientX, 1, -gradientZ).normalize();
    const cars = createEnvironment(spot, layout, quality.props, false, false, Infinity, undefined, 1, seatOn(terrain)).getObjectByName('parkedCars');
    let seen = 0;
    cars?.traverse((object) => {
      if (object instanceof InstancedMesh) {
        const matrix = new Matrix4();
        for (let index = 0; index < object.count; index += 1) {
          object.getMatrixAt(index, matrix);
          expect(new Vector3().setFromMatrixColumn(matrix, 1).angleTo(normal)).toBeLessThan(1e-3);
          seen += 1;
        }
      }
    });
    expect(seen).toBeGreaterThan(5);
  });
});
