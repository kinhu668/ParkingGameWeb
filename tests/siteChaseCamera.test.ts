// 跟車鏡頭不會被基地的建築擋住：店面、雨棚、籬笆擋在中間時不會變半透明，鏡頭要自己讓開（建築登記的擋塊）。
// 屋頂、樓上與柱子擋到車就看穿或淡掉（occlusionFade.test.ts），不算；車轉 6° 就又看得到的那種一閃而過也不算。
// 每一關開得到的地方每 4 ft 一點、每點八個方向，兩種跟車鏡頭直接就位，看車身中心與四角；再照官方路線開一趟，
// 窄的東西（掛牌、燈桿）會從 4 ft 的格子中間溜過去。不開 WebGL。
import { Box3, BufferGeometry, InstancedMesh, Mesh, Vector3, type PerspectiveCamera } from 'three';
import { describe, expect, test } from 'vitest';
import { FIXED_STEP_SECONDS } from '../src/core/gameConfig';
import { forward, right } from '../src/core/heading';
import { degToRad, ftToM, mToFt, radToDeg } from '../src/core/units';
import { INITIAL_DRIVER_STATE, autoDrive } from '../src/level/autoDriver';
import { vehicleHits } from '../src/level/collision';
import { routeForLevel } from '../src/level/levelRoutes';
import type { LevelDefinition } from '../src/level/levelSchema';
import { startSession, stepSession } from '../src/level/session';
import { createSiteBuilding } from '../src/props/siteBuildings';
import { collectCameraBlockers } from '../src/render/cameraBlockers';
import { createGameCamera } from '../src/render/gameCamera';
import { QUALITY_PRESETS } from '../src/render/renderConfig';
import { chaseFarFor } from '../src/render/siteCamera';
import type { VehiclePose } from '../src/vehicle/bicycleModel';
import { carOf } from '../src/vehicle/playerCars';
import { blockedBetween, buildLevelWorld, decksOf, fadingMeshes, solidMeshes } from './levelWorld';
import { reachOf } from './reach';
import { SITE_LEVELS } from './siteLevels';

const STEP_FT = 4;
const HEADINGS = 8;
/** 照路線開的時候，每幾步（1/60 秒）看一次。 */
const LOOK_EVERY_STEPS = 6;
const LANDSCAPE = 16 / 9;
const CELL_M = ftToM(12);
/** 車身中心與往內縮一點的四角：往前、往右各佔半個車身的幾成。 */
const POINTS = [[0, 0], [0.8, 0.8], [0.8, -0.8], [-0.8, 0.8], [-0.8, -0.8]] as const;

/**
 * 網格照位置切成 CELL_M 見方的小塊，每一塊帶著自己的範圍：山壁與停車塔有幾萬個三角形，視線碰不到的不必一個一個算。
 */
function cellsOf(mesh: Mesh): { mesh: Mesh; box: Box3 }[] {
  const index = mesh.geometry.getIndex();
  if (mesh instanceof InstancedMesh || index === null) {
    return [{ mesh, box: new Box3().setFromObject(mesh) }];
  }
  const position = mesh.geometry.getAttribute('position');
  const cells = new Map<string, number[]>();
  for (let at = 0; at < index.count; at += 3) {
    const triangle = [index.getX(at), index.getX(at + 1), index.getX(at + 2)];
    const corners = triangle.map((vertex) => new Vector3().fromBufferAttribute(position, vertex));
    const cell = new Box3().setFromPoints(corners).getCenter(new Vector3()).divideScalar(CELL_M).floor().toArray().join();
    cells.set(cell, [...(cells.get(cell) ?? []), ...triangle]);
  }
  return [...cells.values()].map((triangles) => {
    const part = new Mesh(new BufferGeometry().setAttribute('position', position).setIndex(triangles), mesh.material);
    part.name = mesh.name;
    part.matrixWorld.copy(mesh.matrixWorld);
    const corners = triangles.map((vertex) => new Vector3().fromBufferAttribute(position, vertex).applyMatrix4(mesh.matrixWorld));
    return { mesh: part, box: new Box3().setFromPoints(corners) };
  });
}

/** 車停得下的位置：開得到、沒壓到障礙物（車頭車尾可以懸在路緣上面）。 */
function posesOf(level: LevelDefinition): VehiclePose[] {
  const { minXFt, maxXFt, minZFt, maxZFt } = level.boundsFt ?? { minXFt: 0, maxXFt: 0, minZFt: 0, maxZFt: 0 };
  const reach = reachOf(level);
  const obstacles = level.layout.obstacles ?? [];
  const poses: VehiclePose[] = [];
  for (let xFt = minXFt; xFt < maxXFt; xFt += STEP_FT) {
    for (let zFt = minZFt; zFt < maxZFt; zFt += STEP_FT) {
      if (!reach.within(xFt, zFt, 1)) {
        continue;
      }
      for (let turn = 0; turn < HEADINGS; turn += 1) {
        const pose = { ...level.layout.startState, x: ftToM(xFt), z: ftToM(zFt), headingRad: (turn / HEADINGS) * 2 * Math.PI };
        if (vehicleHits(pose, obstacles).length === 0) {
          poses.push(pose);
        }
      }
    }
  }
  return poses;
}

describe.each(SITE_LEVELS)('$id', ({ level, plan }) => {
  const blockers = collectCameraBlockers(buildLevelWorld(level, QUALITY_PRESETS.low));
  const buildings = plan.buildings.flatMap((site) => {
    const building = createSiteBuilding(site, { detail: 'low', lampsLit: false });
    building.updateMatrixWorld(true);
    const fading = fadingMeshes(building);
    return solidMeshes(building)
      .filter((mesh) => !fading.has(mesh))
      .flatMap(cellsOf);
  });
  const poses = posesOf(level);
  // 斜坡的關照平地算；錯層的車庫，建築照真的高度做，連地形一起算。
  const decks = decksOf(level);

  /** 鏡頭與 point 之間有沒有建築。近平面以內的不會畫出來；範圍碰不到這條視線的不必細算。 */
  const behind = ({ position, near }: PerspectiveCamera, point: Vector3): boolean => {
    const from = position.clone().lerp(point, near / position.distanceTo(point));
    const span = new Box3().setFromPoints([from, point]);
    const between = buildings.filter(({ box }) => box.intersectsBox(span)).map(({ mesh }) => mesh);
    return blockedBetween(from, point, between) !== undefined;
  };
  /** 往上 4 吋的那一點也被擋住才算：細的扶手剛好壓在一個點上，整台車還是看得到。 */
  const covered = (camera: PerspectiveCamera, point: Vector3): boolean =>
    behind(camera, point) && behind(camera, point.clone().setY(point.y + ftToM(1 / 3)));

  /** 五個點裡有三個以上看不到：車在哪裡。 */
  const hiddenAt = (camera: PerspectiveCamera, pose: VehiclePose): string[] => {
    const [ahead, side, { lengthM, bodyWidthM, heightM }] = [forward(pose.headingRad), right(pose.headingRad), carOf(pose)];
    const lost = POINTS.filter(([along, across]) => {
      const [a, b] = [(along * lengthM) / 2, (across * bodyWidthM) / 2];
      const [x, z] = [pose.x + ahead.x * a + side.x * b, pose.z + ahead.z * a + side.z * b];
      return covered(camera, new Vector3(x, heightM * 0.6 + (decks?.heightAt(x, z) ?? 0), z));
    });
    return lost.length < 3 ? [] : [`(${mToFt(pose.x).toFixed(0)}, ${mToFt(pose.z).toFixed(0)}) 朝 ${radToDeg(pose.headingRad).toFixed(0)}°`];
  };
  const cameraAt = (view: 'chase_near' | 'chase_far', pose: VehiclePose) => {
    const game = createGameCamera(view, pose, blockers, decks, chaseFarFor(level));
    game.camera.aspect = LANDSCAPE;
    game.snapTo(pose);
    return game;
  };

  test.each(['chase_near', 'chase_far'] as const)('%s：開得到的地方，車都沒有被建築擋住', (view) => {
    // 地下室的走道很短，也有三百多個。
    expect(poses.length).toBeGreaterThan(300);
    // 剛好躲在一根柱子後面、車轉 6° 就看得到的不算。
    const lostAt = (pose: VehiclePose): string[] => hiddenAt(cameraAt(view, pose).camera, pose);
    const lost = poses.filter((pose) => [0, -6, 6].every((turnDeg) => lostAt({ ...pose, headingRad: pose.headingRad + degToRad(turnDeg) }).length > 0));
    expect(lost.flatMap(lostAt)).toEqual([]);
  });

  test.each(['chase_near', 'chase_far'] as const)('%s：照官方路線開一趟，車也都沒有被建築擋住', (view) => {
    const route = routeForLevel(level.id);
    if (route === undefined) {
      throw new Error(`${level.id} 沒有參考路線`);
    }
    const game = cameraAt(view, level.layout.startState);
    let session = startSession(level.layout);
    let driver = INITIAL_DRIVER_STATE;
    const hidden: string[] = [];
    for (let step = 0; session.status !== 'parked' && session.status !== 'failed'; step += 1) {
      const decision = autoDrive(route, driver, session.vehicle);
      driver = decision.state;
      session = stepSession(session, decision.input);
      game.update(session.vehicle, session.vehicle.speedMps, FIXED_STEP_SECONDS);
      if (step % LOOK_EVERY_STEPS === 0) {
        hidden.push(...hiddenAt(game.camera, session.vehicle));
      }
    }
    expect(session.status).toBe('parked');
    expect(hidden).toEqual([]);
  });
});
