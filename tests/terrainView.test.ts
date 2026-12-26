// 斜坡關的畫面：剪切與就座的矩陣、五個遊戲鏡頭與倒車輔助的鏡頭、障礙物的模型都貼著同一個坡面。
import { InstancedMesh, Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { GAME_CAMERA_VIEWS } from '../src/core/cameraView';
import { degToRad, ftToM } from '../src/core/units';
import { slopeTestLevel } from '../src/level/slopeTestLevel';
import { slopedPlane } from '../src/level/terrain';
import { createEnvironment } from '../src/props/environments';
import { createEnvironmentLayout } from '../src/props/environmentLayout';
import { createHillStreet } from '../src/props/hillStreet';
import { createObstacleMeshes } from '../src/props/obstacleMeshes';
import { cameraSnapshot, createGameCamera, targetView } from '../src/render/gameCamera';
import { createAssistCameras, placeAssistCameras } from '../src/render/reverseAssistViews';
import { qualitySettings } from '../src/render/quality';
import { UPRIGHT_PROPS } from '../src/render/scene';
import { seatOn, shearCamera, shearMatrix, standUpright } from '../src/render/terrainView';
import { collectCameraBlockers } from '../src/render/cameraBlockers';
import { pointInBox } from '../src/render/occlusionFade';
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

test('試作關的障礙物：車與交通錐垂直於坡面，消防栓與垃圾桶直立，底部都不懸空', () => {
  const level = slopeTestLevel(20);
  const { terrain } = level.layout;
  if (terrain === undefined) {
    throw new Error('試作關沒有坡度');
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
      const gap = origin.y - terrain.heightAt(origin.x, origin.z);
      if (obstacle?.type === 'fire_hydrant' || obstacle?.type === 'trash_bin') {
        expect(up.angleTo(new Vector3(0, 1, 0))).toBeCloseTo(0, 6);
        // 下坡那一側剛好碰到地面：中心沉下去半個寬度 × 坡度。
        expect(gap).toBeCloseTo((-ftToM(obstacle.widthFt) / 2) * 0.2, 6);
        upright.push(obstacle.type);
      } else {
        expect(up.angleTo(normal)).toBeCloseTo(0, 5);
        expect(gap).toBeCloseTo(0, 6);
      }
      expect(Math.hypot(origin.x - x, origin.z - z)).toBeLessThan(0.5);
      seen += 1;
    });
  });
  expect(seen).toBeGreaterThanOrEqual(level.obstaclesFt.length);
  expect(upright.sort()).toEqual(['fire_hydrant', 'trash_bin']);
});

test('街景剪切之後：樹、路燈、牌子與房子的世界矩陣只有平移、轉向與縮放，樹幹的根在地面上', () => {
  const level = slopeTestLevel(20);
  const { terrain, spot } = level.layout;
  const props = qualitySettings('medium').props;
  const layout = createEnvironmentLayout(level, props);
  if (terrain === undefined || layout === undefined || level.boundsFt === undefined) {
    throw new Error('試作關沒有坡度或邊界');
  }
  const environment = createEnvironment(spot, layout, props, false);
  standUpright(environment, UPRIGHT_PROPS, terrain);
  const street = createHillStreet(level.boundsFt, level.startFt.xFt, terrain, 'low');
  const sheared = new Matrix4().copy(shearMatrix(terrain));
  const checked: string[] = [];
  for (const root of [environment, street]) {
    root.updateMatrixWorld(true);
    root.traverse((object) => {
      const local = new Matrix4();
      const matrices: Matrix4[] = [];
      if (object instanceof InstancedMesh && UPRIGHT_PROPS.has(object.name)) {
        // three 的實例法線不支援剪切：反矩陣要在網格上，實例矩陣只有平移、轉向與縮放。
        object.getMatrixAt(0, local);
        expect(new Vector3().setFromMatrixColumn(local, 0).y).toBeCloseTo(0, 6);
        for (let index = 0; index < object.count; index += 1) {
          object.getMatrixAt(index, local);
          matrices.push(new Matrix4().multiplyMatrices(object.matrixWorld, local));
        }
      } else if (object.name === 'sign' || object.name.startsWith('victorian:')) {
        matrices.push(object.matrixWorld.clone());
      }
      for (const matrix of matrices) {
        const world = new Matrix4().multiplyMatrices(sheared, matrix);
        const [x, y, z] = [0, 1, 2].map((column) => new Vector3().setFromMatrixColumn(world, column).normalize());
        expect(y?.y).toBeCloseTo(1, 7);
        expect(x?.y).toBeCloseTo(0, 7);
        expect(z?.y).toBeCloseTo(0, 7);
        if (object.name === 'treeTrunks' || object.name === 'lampPosts') {
          const foot = new Vector3().setFromMatrixPosition(world);
          expect(foot.y - terrain.heightAt(foot.x, foot.z)).toBeCloseTo(0, 6);
        }
        checked.push(object.name);
      }
    });
  }
  expect(new Set(checked)).toEqual(
    new Set([
      'lampPosts',
      'lampLenses',
      'cameras',
      'treeTrunks',
      'foliage',
      'sign',
      'victorian:painted',
      'victorian:fine',
      'victorian:stone',
      'victorian:roof',
      'victorian:glass',
      'victorian:stains',
      'victorian:leaves',
    ]),
  );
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

  test('背景的車四輪貼著坡面', () => {
    const layout = createEnvironmentLayout(level, quality.props);
    if (layout === undefined) {
      throw new Error(`${level.id} 沒有環境`);
    }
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
