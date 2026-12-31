// 圓頂小車（1960 年前後的國民小車）的車身曲面：一顆蛋（引擎蓋、車艙、車尾）、左右各一條從頭燈拖到尾燈的葉子板、
// 一圈圍住底盤的下圍，三塊圓滑地融在一起。曲面是一個函數的零位面，鈑金上任何一點的位置與法線都從這裡算，沒有接縫。
// 輪廓與斷面的控制點是照實車的照片量的。座標：公尺、車頭朝 −Z、右側 +X、地面 y = 0；左右對稱。
import { Vector3 } from 'three';
import { flowing, melt } from './carBubbleNet';
import type { Knots } from './carShell';

/** 斷面的圓方程度：power 2 是橢圓，越大越方；crown 是方的斷面中間還留多少拱度。 */
const spread = (share: number, power: number, crown: number): number => crown * share ** 2 + (1 - crown) * share ** power;

/** 蛋的側面輪廓 [z, 高度]，從車頭下緣繞過引擎蓋、擋風玻璃、車頂、後窗到車尾下緣。 */
const PROFILE: Knots = [
  [-1.419, 0.3], [-1.445, 0.38], [-1.443, 0.46], [-1.411, 0.55], [-1.343, 0.65], [-1.222, 0.75], [-1.06, 0.843], [-0.846, 0.91], [-0.667, 0.953],
  [-0.475, 1.126], [-0.25, 1.283], [-0.051, 1.345], [0.12, 1.3594], [0.348, 1.335], [0.602, 1.269], [0.816, 1.18],
  [1.03, 1.04], [1.178, 0.88], [1.281, 0.75], [1.343, 0.65], [1.384, 0.55], [1.414, 0.45], [1.422, 0.37], [1.405, 0.3],
];
const EGG = { centerYM: 0.45, halfLengthM: 1.45, halfHeightM: 0.9, crown: 0.02 };
const reachAt = flowing(
  PROFILE.map(([zM, yM]) => {
    const [ahead, up] = [-zM / EGG.halfLengthM, (yM - EGG.centerYM) / EGG.halfHeightM];
    return [turnOf(ahead, up), Math.hypot(ahead, up)];
  }),
);
/** 沿車長：蛋最寬的地方的半寬、斷面的圓方程度。 */
const eggHalfWidthAt = flowing([[-1.45, 0.539], [-1, 0.563], [-0.6, 0.587], [-0.2, 0.572], [0.3, 0.58], [0.8, 0.583], [1.15, 0.56], [1.45, 0.526]]);
const eggPowerAt = flowing([[-1.4, 3.4], [-0.95, 2.15], [-0.55, 4.2], [-0.2, 4.9], [0.3, 4.2], [0.8, 5.8], [1.35, 2.2]]);

/** 側面看，從蛋的中心往車頭是 0、往上是 90 度、往車尾是 180 度。 */
function turnOf(ahead: number, up: number): number {
  const angle = Math.atan2(up, ahead);
  return angle < -Math.PI / 2 ? angle + 2 * Math.PI : angle;
}

function egg(x: number, y: number, z: number): number {
  const [ahead, up] = [-z / EGG.halfLengthM, (y - EGG.centerYM) / EGG.halfHeightM];
  const power = eggPowerAt(z);
  const reach = Math.hypot(ahead, up) / reachAt(turnOf(ahead, up));
  return ((reach ** power + spread(x / eggHalfWidthAt(z), power, EGG.crown)) ** (1 / power) - 1) * 0.5;
}

/** 葉子板：上緣的稜線、外緣、半寬沿車長怎麼變；從 frontZM 往前、rearZM 往後收圓。 */
const FENDER = { centerYM: 0.549, power: 2.55, crown: 0.31, frontZM: -0.996, frontM: 0.388, rearZM: 0.944, rearM: 0.337, roundness: 2.18 };
const crestAt = flowing([
  [-1.15, 0.767], [-1, 0.783], [-0.8, 0.79], [-0.55, 0.775], [-0.3, 0.748], [0, 0.705], [0.3, 0.685], [0.55, 0.678], [0.8, 0.682], [1, 0.688], [1.15, 0.685],
]);
const outerAt = flowing([[-1, 0.63], [-0.5, 0.617], [0, 0.61], [0.5, 0.608], [0.9, 0.606]]);
const fenderHalfWidthAt = flowing([[-1, 0.18], [-0.5, 0.13], [0, 0.165], [0.5, 0.175], [0.9, 0.205]]);

function fender(x: number, y: number, z: number): number {
  const { centerYM, power, crown, frontZM, frontM, rearZM, rearM, roundness } = FENDER;
  const at = Math.min(Math.max(z, frontZM), rearZM);
  const halfM = fenderHalfWidthAt(at);
  const across = Math.abs(x - outerAt(at) + halfM) / halfM;
  const up = Math.abs(y - centerYM) / (crestAt(at) - centerYM);
  const past = z < 0 ? (at - z) / frontM : (z - at) / rearM;
  const section = (spread(across, power, crown) + spread(up, power, crown)) ** (1 / power);
  return ((section ** roundness + past ** roundness) ** (1 / roundness) - 1) * 0.2;
}

/** 下圍：俯視是車頭車尾收圓的長方形，在 bellyYM 最寬；上緣往車裡收，被蛋與葉子板蓋住，下緣捲進車底。 */
const SKIRT = { halfWidthM: 0.592, frontZM: -0.956, frontM: 0.4, rearZM: 1.008, rearM: 0.34, corner: 4.2, bellyYM: 0.4, upM: 0.3, downM: 0.16, edge: 2.7 };

function skirt(x: number, y: number, z: number): number {
  const { halfWidthM, frontZM, frontM, rearZM, rearM, corner, bellyYM, upM, downM, edge } = SKIRT;
  const past = z < 0 ? Math.max(frontZM - z, 0) / frontM : Math.max(z - rearZM, 0) / rearM;
  const plan = ((x / halfWidthM) ** corner + past ** corner) ** (1 / corner);
  const off = y > bellyYM ? (y - bellyYM) / upM : (bellyYM - y) / downM;
  return ((plan ** edge + off ** edge) ** (1 / edge) - 1) * 0.4;
}

/** 三塊相接的地方融多寬。 */
const BLEND_M = 0.13;

/** 車身外面是正的、裡面是負的，鈑金上是 0；大小約略是離鈑金多遠。 */
function skinField(x: number, y: number, z: number): number {
  const side = Math.abs(x);
  return melt(melt(egg(side, y, z), skirt(side, y, z), BLEND_M), fender(side, y, z), BLEND_M);
}

const PROBE_M = 0.0015;

/** 鈑金上（或附近）一點的法線，朝車外。 */
export function skinNormal({ x, y, z }: Vector3): Vector3 {
  return new Vector3(
    skinField(x + PROBE_M, y, z) - skinField(x - PROBE_M, y, z),
    skinField(x, y + PROBE_M, z) - skinField(x, y - PROBE_M, z),
    skinField(x, y, z + PROBE_M) - skinField(x, y, z - PROBE_M),
  ).normalize();
}

/** 從車外的 from 沿著 toward（單位長）看過去，碰到鈑金的那一點。 */
export function skinPoint(from: Vector3, toward: Vector3): Vector3 {
  const at = from.clone();
  for (let step = 0; step < 80; step += 1) {
    const awayM = skinField(at.x, at.y, at.z);
    at.addScaledVector(toward, 0.95 * awayM);
    if (Math.abs(awayM) < 1e-5) {
      break;
    }
  }
  return at;
}
