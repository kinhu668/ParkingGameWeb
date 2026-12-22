// 斜坡關的畫面：場景與鏡頭先照平地算好，最後才搬到坡面上（docs/web-c3-plan.md §3）。
// - 剪切（shear）：每一點只加上那裡的地面高度。直立的東西仍然直立、x 與 z 不變，地面剛好變成坡面。
//   地面、標線、街景、特效與跟車／俯視鏡頭用它。
// - 就座（seat）：整個物件繞著腳下的地面點轉到與坡面垂直，形狀不變。玩家車、障礙物與固定在車上的鏡頭用它。
// 只適用整關一個坡面（slopedPlane）；平地關卡不會呼叫這裡的任何一個函式。
import { Matrix4, Quaternion, Vector3, type Camera } from 'three';
import type { Terrain } from '../level/terrain';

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

/** 照平地擺好的鏡頭搬到坡面上：離地高度不變、看著同一個東西，畫面不會跟著地面歪一邊。 */
export function shearCamera(camera: Camera, terrain: Terrain): void {
  const { position } = camera;
  // 剪切把直線變成直線：視線上的一點也加上它那裡的地面高度，就是新的視線。
  const ahead = new Vector3(0, 0, -1).applyQuaternion(camera.quaternion).add(position);
  position.y += terrain.heightAt(position.x, position.z);
  camera.lookAt(ahead.x, ahead.y + terrain.heightAt(ahead.x, ahead.z), ahead.z);
}

/** 照平地擺好的、固定在車上的鏡頭跟著車身一起傾斜。 */
export function seatCamera(camera: Camera, seat: Matrix4): void {
  camera.position.applyMatrix4(seat);
  camera.quaternion.premultiply(new Quaternion().setFromRotationMatrix(seat));
}
