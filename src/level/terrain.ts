// 地形：每一點的高度與坡度。純函式，不 import three、不碰 DOM。
// 物理與判定仍然在平面圖（x、z）上算；坡度只加一個沿車頭方向的重力分量，並決定畫面上的高度與俯仰。
import { SLOPE_RULES } from '../core/gameConfig';
import { forward, type GroundVector } from '../core/heading';
import { ftToM } from '../core/units';

export interface Surface {
  /** (x, z) 的地面高度（公尺）。 */
  heightAt(x: number, z: number): number;
  /** (x, z) 的坡度向量（高度對 x、z 的偏微分）：指向上坡，長度是坡度（0.2 = 20%）。 */
  gradientAt(x: number, z: number): GroundVector;
}

export interface Terrain extends Surface {
  /** 有的是錯層的車庫（splitLevel）；沒有的是整關一片斜面。 */
  readonly split?: SplitLevel;
}

/** 由幾塊平面拼成的高度：沿 cutsX、cutsZ（公尺）切開之後，每一塊裡面都是一個平面。 */
export interface PiecewiseSurface extends Surface {
  readonly cutsX: readonly number[];
  readonly cutsZ: readonly number[];
}

/** 連接上下兩層的坡道：一塊沿 Z 爬升的矩形（公尺）。 */
export interface Ramp {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly riseM: number;
  /** 往哪邊爬：−1 = 往 −Z（heading 0），1 = 往 +Z（heading 180）。 */
  readonly up: 1 | -1;
}

/**
 * 錯層的車庫：坡道頂那條線以外整片是上半層，其餘（含坡道兩旁）是下半層。
 */
export interface SplitLevel {
  readonly ramp: Ramp;
  /** 地坪：坡道兩側與坡道頂那條線上有高低落差。 */
  readonly ground: PiecewiseSurface;
  /** 天花板抬高多少，也是跟車鏡頭的基準：與坡道同一段一起斜上去，處處連續。開得到車的地方與地坪相同。 */
  readonly overhead: PiecewiseSurface;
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

const FLAT: GroundVector = { x: 0, z: 0 };

/** 一條坡道連起來的上下兩層；下半層的高度是 0。 */
export function splitLevel(ramp: Ramp): Terrain {
  const { minX, maxX, minZ, maxZ, riseM, up } = ramp;
  const lengthM = maxZ - minZ;
  const bottomZ = up < 0 ? maxZ : minZ;
  const slope: GroundVector = { x: 0, z: (up * riseM) / lengthM };
  /** 沿坡道走了多少：0 = 坡道底，1 = 坡道頂。 */
  const climbed = (z: number): number => ((z - bottomZ) * up) / lengthM;
  const onRamp = (x: number, z: number): boolean =>
    x >= minX && x <= maxX && climbed(z) > 0 && climbed(z) < 1;
  const overhead: PiecewiseSurface = {
    cutsX: [],
    cutsZ: [minZ, maxZ],
    heightAt: (_x, z) => riseM * Math.min(Math.max(climbed(z), 0), 1),
    gradientAt: (_x, z) => (climbed(z) > 0 && climbed(z) < 1 ? slope : FLAT),
  };
  const ground: PiecewiseSurface = {
    cutsX: [minX, maxX],
    cutsZ: [minZ, maxZ],
    heightAt: (x, z) => (climbed(z) >= 1 ? riseM : onRamp(x, z) ? riseM * climbed(z) : 0),
    gradientAt: (x, z) => (onRamp(x, z) ? slope : FLAT),
  };
  return {
    heightAt: ground.heightAt,
    gradientAt: ground.gradientAt,
    split: { ramp, ground, overhead },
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
