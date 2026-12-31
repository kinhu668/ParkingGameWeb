// 輕型卡車駕駛室的形狀：尺寸量自兩張實車照片（解出相機位置再反投影）。單位是公尺，車頭朝 −Z、右側 +X。
import type { Place } from './carModelKit';
import { createCabPlaces } from './carKeitruckShell';
import { smoothstep, spline } from './carShell';

/** 前輪拱的圓心與半徑。 */
export const ARCH = { z: -0.852, y: 0.3, radiusM: 0.3 } as const;
/** 喇叭口外緣的半徑。 */
export const FLARE_M = 0.424;
/** 車門上半縮進去的那道台階：下面的鈑金順著輪拱排，上面的一排一排往上疊。 */
export const LEDGE_V = 0.922;
/** 車頂圓角收完的高度。 */
export const TOP_V = 1.6745;
/** 後壁的 z；四周的鈑金再往後多包一圈。 */
export const BACK_Z = -0.308;

/** 車頂往後抬，中間比兩邊高。 */
const lift = (x: number, v: number, z: number): number => smoothstep((v - 1.25) / 0.35) * (0.07 * (z + 1.04) + 0.016 * (1 - (x / 0.64) ** 2));

/** 半寬：保險桿上緣一道斜邊，再上去是車門。斜邊的折線前後各放一點，稜線才利。 */
const LOWER_X = [[0.3, 0.7195], [0.35, 0.7215], [0.5, 0.7255], [0.588, 0.7275], [0.598, 0.726], [0.648, 0.7165], [0.654, 0.7165], [0.666, 0.7235]] as const;
const UPPER_X = [
  [1.04, 0.7145], [1.1, 0.711], [1.185, 0.7], [1.394, 0.687], [1.535, 0.675], [1.585, 0.6665], [1.613, 0.6585], [1.635, 0.648],
  [1.652, 0.635], [1.664, 0.6175], [1.671, 0.596], [TOP_V, 0.57], [1.6765, 0.53],
] as const;
const halfX = spline([...LOWER_X, [LEDGE_V, 0.7245], [0.924, 0.7244], [0.932, 0.7165], ...UPPER_X]);
/** 輪拱喇叭口外緣的 x：保險桿的斜邊到這裡為止。 */
const flareX = spline([[0.3, 0.7365], [0.6, 0.737], [0.74, 0.733]]);

export const CAB = createCabPlaces(
  {
    frontZ: spline([
      [0.335, -1.664], [0.35, -1.6745], [0.39, -1.679], [0.5, -1.685], [0.588, -1.6895], [0.598, -1.687], [0.648, -1.6625], [0.654, -1.661], [0.666, -1.669],
      [0.7, -1.679], [0.74, -1.678], [0.8, -1.6685], [0.947, -1.663], [0.967, -1.656], [1.04, -1.637], [1.06, -1.628], [1.075, -1.611], [1.09, -1.582], [1.1, -1.562],
      [1.394, -1.378], [1.6, -1.249], [1.628, -1.23], [1.645, -1.213], [1.658, -1.187], [1.667, -1.15], [TOP_V, -1.1], [1.6765, -1.05],
    ]),
    sideZ: spline([[0.335, -1.33], [0.947, -1.33], [1.04, -1.275], [1.1, -1.212], [1.394, -1.027], [1.628, -0.88], [TOP_V, -0.8]]),
    noseX: spline([...LOWER_X, [0.86, 0.7225], ...UPPER_X]),
    halfX,
    // 輪拱的喇叭口：外緣一道斜邊，裡緣往內捲；輪子後面的門檻下半截再凸出來一點。
    bulge: (z, v) => {
      const awayM = Math.hypot(z - ARCH.z, v - ARCH.y);
      const sillM = z > ARCH.z ? 0.01 * (1 - smoothstep((v - 0.43) / 0.012)) : 0;
      const flare = 1 - smoothstep((awayM - 0.402) / (FLARE_M - 0.402));
      return sillM * (1 - flare) + (flareX(v) - halfX(v)) * flare - 0.005 * (1 - smoothstep((awayM - ARCH.radiusM) / 0.008));
    },
    lift,
    inside: [0, 1, -0.85],
  },
  0.8,
);

/** 車頭與車門的分界：門縫就在這條線上。 */
export const joinZ = spline([[0.93, -1.445], [1, -1.432], [1.06, -1.388], [1.1, -1.345], [1.394, -1.157], [1.628, -1.009], [TOP_V, -0.955]]);
export const joinU = (v: number): number => CAB.uAtZ(joinZ(v), v);
/** 側面的後緣：貨斗以上往後包，蓋住貨斗的前緣。 */
export const rearZ = spline([[0.3, -0.375], [0.43, -0.29], [0.47, -0.292], [0.64, -0.322], [0.955, -0.322], [1, -0.292], [1.06, -0.272], [TOP_V, -0.265]]);

export const onRoof = CAB.roof(TOP_V);
/** 後壁：u 是 x、v 是高度。 */
export const onBack: Place = (x, v, proudM) => [x, v + lift(x, v, BACK_Z), BACK_Z + proudM];
