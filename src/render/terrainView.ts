// 斜坡關的畫面：場景與鏡頭先照平地算好，最後才搬到坡面上（docs/web-c3-plan.md §3）。
// - 剪切（shear）：每一點只加上那裡的地面高度。直立的東西仍然直立、x 與 z 不變，地面剛好變成坡面。
//   地面、標線、街景、特效與跟車／俯視鏡頭用它。
// - 就座（seat）：整個物件繞著腳下的地面點轉到與坡面垂直，形狀不變。玩家車、障礙物與固定在車上的鏡頭用它。
// - 直立（upright）：只抬到腳下地面的高度，不剪切也不傾斜。房子、樹、路燈、消防栓、垃圾桶用它。
// 剪切與直立只適用整關一個坡面（slopedPlane）；錯層的車庫（splitLevel）的靜態場景用 drape.ts。平地關卡不會呼叫這裡的任何一個函式。
import { Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3, type Camera, type Object3D } from 'three';
import { forward, right } from '../core/heading';
import type { Terrain } from '../level/terrain';
import type { VehiclePlacement } from '../vehicle/bicycleModel';
import { carOf } from '../vehicle/playerCars';

/** 平地上 (x, z) 附近的東西 → 坐在坡面上的位置與傾斜（世界座標）。 */
export type Seat = (x: number, z: number) => Matrix4;

const UP = new Vector3(0, 1, 0);

/** 平地 → 坡面的剪切：y 加上地面的高度。 */
export function shearMatrix(terrain: Terrain): Matrix4 {
  const { x, z } = terrain.gradientAt(0, 0);
  return new Matrix4().set(1, 0, 0, 0, x, 1, z, terrain.heightAt(0, 0), 0, 0, 1, 0, 0, 0, 0, 1);
}

export function seatOn(terrain: Terrain): Seat {
  return (x, z) => {
    const gradient = terrain.gradientAt(x, z);
    const normal = new Vector3(-gradient.x, 1, -gradient.z).normalize();
    return new Matrix4()
      .makeTranslation(x, terrain.heightAt(x, z), z)
      .multiply(new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(UP, normal)))
      .multiply(new Matrix4().makeTranslation(-x, 0, -z));
  };
}

/** 玩家車坐在地面上：俯仰與側傾由四個輪子各自腳下的高度決定，開上、開下坡道時才不會突然折一下。 */
export function seatVehicle(terrain: Terrain, pose: VehiclePlacement): Matrix4 {
  const { wheelbaseM, frontAxleM, rearAxleM, trackM } = carOf(pose);
  const ahead = forward(pose.headingRad);
  const side = right(pose.headingRad);
  const wheelY = (alongM: number, across: number): number =>
    terrain.heightAt(
      pose.x + ahead.x * alongM + (side.x * across * trackM) / 2,
      pose.z + ahead.z * alongM + (side.z * across * trackM) / 2,
    );
  const frontLeft = wheelY(frontAxleM, -1);
  const frontRight = wheelY(frontAxleM, 1);
  const rearLeft = wheelY(-rearAxleM, -1);
  const rearRight = wheelY(-rearAxleM, 1);
  const climb = (frontLeft + frontRight - rearLeft - rearRight) / (2 * wheelbaseM);
  const bank = (frontRight + rearRight - frontLeft - rearLeft) / (2 * trackM);
  // 車身中心的高度：在前後軸的連線上內插。
  const centerY =
    ((frontLeft + frontRight) * rearAxleM + (rearLeft + rearRight) * frontAxleM) / (2 * wheelbaseM);
  const normal = new Vector3(
    -(ahead.x * climb + side.x * bank),
    1,
    -(ahead.z * climb + side.z * bank),
  ).normalize();
  return new Matrix4()
    .makeTranslation(pose.x, centerY, pose.z)
    .multiply(new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(UP, normal)))
    .multiply(new Matrix4().makeTranslation(-pose.x, 0, -pose.z));
}

/** 跟車鏡頭與避讓的基準高度：斜坡關就是地面；錯層的車庫用處處連續的那一個，鏡頭越過高低落差時不會跳。 */
export function viewHeightAt(terrain: Terrain, x: number, z: number): number {
  return (terrain.split?.overhead ?? terrain).heightAt(x, z);
}

/**
 * 剪切的反矩陣：掛在剪切那一組底下、但本身要維持水平垂直的東西乘上它，兩者抵消。
 */
export function unshearMatrix(terrain: Terrain): Matrix4 {
  return shearMatrix(terrain).invert();
}

/** 用世界的高度擺好、本身水平垂直的東西（房子、街上的設備、遠景）：掛在剪切那一組底下的時候用這一層包起來。 */
export function uprightGroup(terrain: Terrain, objects: readonly Object3D[]): Group {
  const group = new Group();
  group.name = 'upright';
  group.matrixAutoUpdate = false;
  group.matrix.copy(unshearMatrix(terrain));
  return group.add(...objects);
}

/**
 * 直立站在坡面上：抬到腳下的高度。底部有寬度的東西下沉一點，下坡那一側才不會懸空。
 * @param halfWidthM 底部的半徑
 */
export function standOn(terrain: Terrain, x: number, z: number, halfWidthM: number): Matrix4 {
  const { x: gradientX, z: gradientZ } = terrain.gradientAt(x, z);
  const sinkM = halfWidthM * Math.hypot(gradientX, gradientZ);
  return new Matrix4().makeTranslation(0, terrain.heightAt(x, z) - sinkM, 0);
}

/**
 * root（掛在剪切那一組底下、照平地擺好的）裡叫這些名字的網格：每一個都改成直立的，原點仍然在同一個地面點上。
 * 剪切的反矩陣掛在網格上，不放進實例矩陣（three 的實例法線不支援剪切，光影會歪）。
 * 要在 root 底下的東西都沒有自己的位移時用（環境的佈局就是世界座標）。
 */
export function standUpright(root: Object3D, names: ReadonlySet<string>, terrain: Terrain): void {
  const unshear = unshearMatrix(terrain);
  const lifted = (matrix: Matrix4): Matrix4 => {
    const foot = new Vector3().setFromMatrixPosition(matrix);
    return matrix.premultiply(standOn(terrain, foot.x, foot.z, 0));
  };
  const matrix = new Matrix4();
  root.traverse((object) => {
    if (!names.has(object.name) || !(object instanceof Mesh)) {
      return;
    }
    object.matrixAutoUpdate = false;
    if (object instanceof InstancedMesh) {
      for (let index = 0; index < object.count; index += 1) {
        object.getMatrixAt(index, matrix);
        object.setMatrixAt(index, lifted(matrix));
      }
      object.instanceMatrix.needsUpdate = true;
      object.matrix.copy(unshear);
    } else {
      object.updateMatrix();
      lifted(object.matrix).premultiply(unshear);
    }
  });
}

/**
 * 照平地擺好的鏡頭搬到坡面上：離地高度不變、看著同一個東西，畫面不會跟著地面歪一邊。
 * @param aheadM 看著的東西離鏡頭多遠（公尺）：錯層的車庫裡鏡頭與車可能在不同的高度；整關一個坡面時多遠都一樣
 */
export function shearCamera(camera: Camera, terrain: Terrain, aheadM = 1): void {
  const { position } = camera;
  // 剪切把直線變成直線：視線上的一點也加上它那裡的地面高度，就是新的視線。
  const ahead = new Vector3(0, 0, -aheadM).applyQuaternion(camera.quaternion).add(position);
  position.y += viewHeightAt(terrain, position.x, position.z);
  camera.lookAt(ahead.x, ahead.y + viewHeightAt(terrain, ahead.x, ahead.z), ahead.z);
}

/** 照平地擺好的、固定在車上的鏡頭跟著車身一起傾斜。 */
export function seatCamera(camera: Camera, seat: Matrix4): void {
  camera.position.applyMatrix4(seat);
  camera.quaternion.premultiply(new Quaternion().setFromRotationMatrix(seat));
}
