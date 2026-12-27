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

/** 連接上下兩層的坡道：一塊往北（−Z）爬升的矩形（公尺）。頭尾各 easeM 長的緩和段只有一半的坡度。 */
export interface Ramp {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly easeM: number;
}

/** 錯層的車庫：edgeZ 那條線以北是上半層，以南是下半層（高度 0）；坡道跨過那條線，兩旁是高低落差。 */
export interface SplitLevel {
  readonly riseM: number;
  readonly edgeZ: number;
  readonly ramps: readonly [Ramp, ...Ramp[]];
  readonly ground: PiecewiseSurface;
  /** 跟車鏡頭的基準，處處連續：每一個 x 都跟著第一條坡道斜上去。開得到車的地方與地坪相同。 */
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

/** 坡道中間那一段（最陡）的坡度：0.2 = 20%。 */
export function rampSlope({ minZ, maxZ, easeM }: Ramp, riseM: number): number {
  return riseM / (maxZ - minZ - easeM);
}

/** 坡道的縱剖面：z 那裡的高度與坡度。坡道以南是 0，以北是 riseM。 */
function rampProfile(ramp: Ramp, riseM: number): (z: number) => { readonly height: number; readonly slope: number } {
  const slope = rampSlope(ramp, riseM);
  const lengthM = ramp.maxZ - ramp.minZ;
  return (z) => {
    const climbed = ramp.maxZ - z;
    if (climbed <= 0 || climbed >= lengthM) {
      return { height: climbed <= 0 ? 0 : riseM, slope: 0 };
    }
    if (climbed < ramp.easeM) {
      return { height: (slope / 2) * climbed, slope: slope / 2 };
    }
    return climbed < lengthM - ramp.easeM
      ? { height: slope * (climbed - ramp.easeM / 2), slope }
      : { height: riseM - (slope / 2) * (lengthM - climbed), slope: slope / 2 };
  };
}

/** 幾條坡道連起來的上下兩層；下半層的高度是 0。每一條坡道都要碰到 edgeZ。 */
export function splitLevel(riseM: number, edgeZ: number, ramps: SplitLevel['ramps']): Terrain {
  const profiles = ramps.map((ramp) => ({ ...ramp, at: rampProfile(ramp, riseM) }));
  const along = rampProfile(ramps[0], riseM);
  const folds = ({ minZ, maxZ, easeM }: Ramp): number[] => [minZ, minZ + easeM, maxZ - easeM, maxZ];
  const uphill = (slope: number): GroundVector => (slope === 0 ? FLAT : { x: 0, z: -slope });
  const rampAt = (x: number, z: number): (typeof profiles)[number] | undefined =>
    profiles.find(({ minX, maxX, minZ, maxZ }) => x >= minX && x <= maxX && z > minZ && z < maxZ);
  const ground: PiecewiseSurface = {
    cutsX: [...new Set(ramps.flatMap(({ minX, maxX }) => [minX, maxX]))],
    cutsZ: [...new Set([edgeZ, ...ramps.flatMap(folds)])],
    heightAt: (x, z) => rampAt(x, z)?.at(z).height ?? (z <= edgeZ ? riseM : 0),
    gradientAt: (x, z) => uphill(rampAt(x, z)?.at(z).slope ?? 0),
  };
  const overhead: PiecewiseSurface = {
    cutsX: [],
    cutsZ: [...new Set(folds(ramps[0]))],
    heightAt: (_x, z) => along(z).height,
    gradientAt: (_x, z) => uphill(along(z).slope),
  };
  return {
    heightAt: ground.heightAt,
    gradientAt: ground.gradientAt,
    split: { riseM, edgeZ, ramps, ground, overhead },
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
