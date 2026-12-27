// 灰盒子（暫時的）：4-3 的海。真的海面做好就整份換掉。
// 海在南邊，一直到天邊；座標是關卡的英尺（z 往南變大），網格是公尺。
import { Mesh, MeshStandardMaterial, PlaneGeometry, type IUniform } from 'three';
import { ftToM } from '../core/units';
import type { VehicleDetail } from '../render/quality';

/** 海往南、往兩邊畫到多遠（英尺）。 */
const REACH_FT = 3000;

/**
 * @param shoreZ 水邊在哪裡（英尺）
 * @param time 累積的時間（秒）；定格就停住
 */
export function createSea(shoreZ: number, detail: VehicleDetail, time: IUniform<number>): Mesh {
  void detail;
  void time;
  const sea = new Mesh(
    new PlaneGeometry(ftToM(2 * REACH_FT), ftToM(REACH_FT)).rotateX(-Math.PI / 2).translate(0, ftToM(0.12), ftToM(shoreZ + REACH_FT / 2)),
    new MeshStandardMaterial({ color: 0x2c6a83, roughness: 0.25 }),
  );
  sea.name = 'sea';
  return sea;
}
