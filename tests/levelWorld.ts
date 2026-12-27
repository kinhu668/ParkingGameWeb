// 測試共用：不開 WebGL，把一關「立在場地上的東西」照 createGameScene 的組法組出來
// （原型關是路緣＋停車場擺設，其餘是環境模組；再加關卡的障礙物與邊界），並提供打視線用的實心網格。
// 地面、天空、車位標線、特效不在裡面：它們擋不住鏡頭。
import { Group, Mesh, Raycaster, type Material, type Object3D, type Vector3 } from 'three';
import { DEFAULT_SEED } from '../src/core/gameConfig';
import type { LevelDefinition } from '../src/level/levelSchema';
import type { Terrain } from '../src/level/terrain';
import { createEnvironmentLayout } from '../src/props/environmentLayout';
import { createEnvironment } from '../src/props/environments';
import { createCurbs, createWheelStop } from '../src/props/lotEdges';
import { createLotLayout } from '../src/props/lotLayout';
import { createLotProps } from '../src/props/lotProps';
import { createObstacleMeshes } from '../src/props/obstacleMeshes';
import { occludersOf, type Occluder } from '../src/props/occluders';
import { createSite } from '../src/props/site';
import { usesHdrChain, type QualitySettings } from '../src/render/quality';
import { sitePlanOf } from '../src/sites';

/** 錯層的車庫：建築照真的高度做，鏡頭與車要站到自己那一層上。其餘的關，場景是照平地組的（下面），當成平地測。 */
export function decksOf({ layout: { terrain } }: LevelDefinition): Terrain | undefined {
  return terrain?.split === undefined ? undefined : terrain;
}

/** 這一關的擺設、環境、障礙物與邊界（世界矩陣已更新）。斜坡關是還沒搬到坡面上的樣子（鏡頭的避讓在平地上算）。 */
export function buildLevelWorld(level: LevelDefinition, quality: QualitySettings): Group {
  const world = new Group();
  const { spot, startState } = level.layout;
  const environment = createEnvironmentLayout(level, quality.props);
  if (environment === undefined) {
    world.add(createCurbs(spot), createWheelStop(spot));
    world.add(
      createLotProps(
        spot,
        createLotLayout(spot, startState, DEFAULT_SEED, quality.props),
        quality.props,
        usesHdrChain(quality),
      ),
    );
  } else {
    const props = createEnvironment(spot, environment, quality.props, usesHdrChain(quality));
    world.add(props);
    const site = sitePlanOf(level);
    if (site !== undefined) {
      const { trees = [], lamps = [] } = environment.lot ?? {};
      world.add(...createSite(site, quality.props.meshDetail, props, [...trees, ...lamps], false, undefined, level.layout.terrain));
    }
  }
  world.add(createObstacleMeshes(level, quality.props.meshDetail));
  world.updateMatrixWorld(true);
  return world;
}

function firstMaterial(mesh: Mesh): Material | undefined {
  return Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
}

/**
 * root 底下看不穿的網格：不透明、會寫深度的。光錐、光暈、玻璃這些半透明的東西不算擋住視線。
 */
export function solidMeshes(root: Object3D): Mesh[] {
  const meshes: Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof Mesh) {
      const material = firstMaterial(object);
      if (material !== undefined && !material.transparent && material.depthWrite) {
        meshes.push(object);
      }
    }
  });
  return meshes;
}

/** 車開得到它底下的屋頂與樓上（Occluder.roof）的網格：跟車時擋到車就整個看穿，俯視一直看穿。 */
export function roofMeshes(root: Object3D): ReadonlySet<Object3D> {
  return meshesOf(root, ({ roof }) => roof === true);
}

/** 擋到跟車鏡頭時會淡掉、鏡頭不讓位的網格：屋頂、柱子、燈桿與樹。 */
export function fadingMeshes(root: Object3D): ReadonlySet<Object3D> {
  return meshesOf(root, ({ passable }) => passable === true);
}

/** 登記過的擺設（occluders.ts）裡，符合條件的那些用到的網格。 */
function meshesOf(root: Object3D, wanted: (occluder: Occluder) => boolean): ReadonlySet<Object3D> {
  const found = new Set<Object3D>();
  root.traverse((object) => {
    for (const occluder of occludersOf(object).filter(wanted)) {
      for (const mesh of [...(occluder.meshes ?? []), ...occluder.parts.map((part) => part.mesh)]) {
        found.add(mesh);
      }
    }
  });
  return found;
}

/** 路燈（含掛在燈桿上的監視器）與樹：擋到時只淡不擋（細桿、樹冠），視線穿過它們不算「被場景擋住」。 */
export const PASSABLE_MESHES: ReadonlySet<string> = new Set([
  'lampPosts',
  'lampLenses',
  'cameras',
  'treeTrunks',
  'foliage',
  'foliageDepth',
]);

const raycaster = new Raycaster();

/**
 * from 與 to 之間有沒有被 meshes 擋住（回傳擋住的網格名稱）。兩個方向各打一次：Raycaster 與算圖一樣只算正面，
 * 鏡頭在實心方塊裡面時，從鏡頭打出去只碰得到背面（不算），從另一頭打回來才碰得到正面。
 */
export function blockedBetween(from: Vector3, to: Vector3, meshes: Mesh[]): string | undefined {
  const direction = to.clone().sub(from);
  const distance = direction.length();
  direction.normalize();
  raycaster.far = distance;
  raycaster.set(from, direction);
  const hit = raycaster.intersectObjects(meshes, false)[0];
  if (hit !== undefined) {
    return hit.object.name;
  }
  raycaster.set(to, direction.clone().negate());
  return raycaster.intersectObjects(meshes, false)[0]?.object.name;
}
