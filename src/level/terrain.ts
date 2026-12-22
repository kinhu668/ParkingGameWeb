// 地形：每一點的高度與坡度。純函式，不 import three、不碰 DOM。
// 物理與判定仍然在平面圖（x、z）上算；坡度只加一個沿車頭方向的重力分量，並決定畫面上的高度與俯仰。
import { SLOPE_RULES } from '../core/gameConfig';
import { forward, type GroundVector } from '../core/heading';
import { ftToM } from '../core/units';

export interface Terrain {
  /** (x, z) 的地面高度（公尺）。 */
  heightAt(x: number, z: number): number;
  /** (x, z) 的坡度向量（高度對 x、z 的偏微分）：指向上坡，長度是坡度（0.2 = 20%）。 */
  gradientAt(x: number, z: number): GroundVector;
}

const GRAVITY_MPS2 = ftToM(SLOPE_RULES.gravityFtPerS2);

/**
 * 一整片傾斜的平面；原點的高度是 0。
 * @param downhillRad 下坡的方向（與車頭方向同一個約定）
 * @param percent 坡度（%）：水平每走 100 降多少
 */
export function slopedPlane(downhillRad: number, percent: number): Terrain {
  const downhill = forward(downhillRad);
  const gradient: GroundVector = {
    x: (-downhill.x * percent) / 100,
    z: (-downhill.z * percent) / 100,
  };
  return {
    heightAt: (x, z) => gradient.x * x + gradient.z * z,
    gradientAt: () => gradient,
  };
}

/** 車在 (x, z)、車頭朝 headingRad 時，重力沿車頭方向的加速度（m/s²）；車頭朝下坡是正的。 */
export function slopeAccelMps2(
  terrain: Terrain,
  x: number,
  z: number,
  headingRad: number,
): number {
  const gradient = terrain.gradientAt(x, z);
  const ahead = forward(headingRad);
  const along = gradient.x * ahead.x + gradient.z * ahead.z;
  return (-GRAVITY_MPS2 * along) / Math.sqrt(1 + gradient.x ** 2 + gradient.z ** 2);
}
