// 皮卡的曲面（F < 0 在裡面）：車頭朝 −Z、右側 +X、公尺。車室（含引擎蓋）、貨斗、前後保險桿各是一個曲面；
// 車室與貨斗共用同一片側面，光影才會跨過中間那道縫一路接過去。比例照三張照片解出來的點，再縮到車款表的長寬高。
import { evenCurve, fairCurve, ramp, softMax, softMin, type Field } from '../hero/surface';

export const AXLE_M = 1.76784;
export const WHEEL = { radiusM: 0.4, widthM: 0.265, rimRadiusM: 0.262 } as const;
/** 輪拱的鈑金邊離輪心多遠。 */
export const ARCH_M = 0.465;
/** 車室的後壁與貨斗的前緣，中間是看得到的縫。 */
export const BED_FRONT_M = 1.087;
/** 車門下面那道稜：下半截往外站出一公分。 */
export const CREASE_Y_M = 0.692;
/** 門把上面那道肩線。 */
export const SHOULDER_Y_M = 1.165;
/** 貨斗側板的頂。 */
export const RAIL_Y_M = 1.352;

const wide = fairCurve([[-2.5, 0.9], [-1.77, 0.932], [-1, 0.94], [0, 0.944], [1, 0.944], [1.77, 0.942], [2.65, 0.93]], 0.5);
/** 引擎蓋邊 → 窗台：高度（前門的窗台往前掉下去一階）、離中線多遠、那道凹折多圓。 */
const beltY = fairCurve([[-2.6, 1.06], [-2.2, 1.13], [-1.7, 1.18], [-1.2, 1.203], [-0.7, 1.206], [-0.35, 1.222], [0, 1.25], [0.4, 1.262], [1.1, 1.275]], 0.25);
const beltX = fairCurve([[-2.6, 0.8], [-1.8, 0.83], [-1.2, 0.868], [0, 0.872], [1.1, 0.868]], 0.35);
const beltRound = fairCurve([[-2, 0.09], [-1.3, 0.08], [-0.9, 0.03], [1, 0.03]], 0.2);
/** 引擎蓋、車頂的中線。 */
const hood = fairCurve([[-2.68, 1.05], [-2.6, 1.1], [-2.48, 1.142], [-2.2, 1.18], [-1.8, 1.218], [-1.4, 1.245], [-1.1, 1.26]], 0.12);
const roof = fairCurve([[-0.8, 1.79], [-0.5, 1.84], [-0.2, 1.864], [0.2, 1.874], [0.6, 1.868], [0.9, 1.852], [1.1, 1.838]], 0.25);
/** 車頭那一面（水箱罩、頭燈）的側影；俯視往兩側退多少。 */
const nose = fairCurve([[0.6, -2.63], [0.72, -2.652], [0.85, -2.662], [0.97, -2.655], [1.06, -2.63], [1.14, -2.59]], 0.1);
const noseBow = evenCurve([[0, 0], [0.3, 0.006], [0.5, 0.024], [0.7, 0.07], [0.8, 0.12], [0.9, 0.2]], 0.12);
/** 車室的後壁：後窗往前倒一點。 */
const cabBack = fairCurve([[0.5, 1.05], [1.2, 1.05], [1.35, 1.043], [1.6, 1.012], [1.85, 0.965]], 0.12);
/** 尾門：上緣是一道小鴨尾，底下凹進去，再一道折線。 */
const gate = fairCurve([[0.75, 2.612], [1, 2.622], [1.15, 2.624], [1.37, 2.62]], 0.3);
const gateBow = evenCurve([[0, 0], [0.4, 0.005], [0.7, 0.024], [0.8, 0.042], [0.9, 0.075]], 0.12);

/** 尾門上壓出來的形狀：上緣凹進去那一條的高度、下面梯形凹面的上緣與下緣（中線、兩側）。 */
export const GATE = { lipY: 1.318, scoopY: 1.21, pressY: 1.061, footY: 0.975, innerX: 0.5, outerX: 0.585, edgeX: 0.68 } as const;

/** 梯形凹面的上緣在離中線 x 的地方多高：中間平、兩側斜下去。 */
export const pressTop = (x: number): number => GATE.pressY - (GATE.pressY - GATE.footY) * ramp((x - GATE.innerX + 0.02) / (GATE.outerX - GATE.innerX + 0.04));

function gateDent(x: number, y: number): number {
  const scoop = 0.026 * ramp((GATE.edgeX - x) / 0.22) * ramp((GATE.lipY - y) / 0.05) * ramp((y - GATE.scoopY) / 0.03 + 0.5) * (0.35 + 0.65 * ramp((GATE.lipY - y) / 0.09));
  const press = 0.026 * ramp((pressTop(x) - y) / 0.026 + 0.5);
  return scoop + press;
}

/** 門板：微微外鼓，稜線以下站出去，最底下往裡收。 */
function door(x: number, y: number, z: number): number {
  const above = softMax(y - 0.98, 0, 0.2);
  const below = softMax(0.98 - y, 0, 0.2);
  const step = 0.014 * ramp((CREASE_Y_M - y) / 0.02 + 0.5) * ramp((z + 2.3) / 0.15);
  const tuck = 0.034 * ramp((0.56 - y) / 0.11);
  const away = Math.hypot(z - Math.sign(z) * AXLE_M, y - WHEEL.radiusM);
  const bulge = 0.02 * ramp((0.72 - away) / 0.17);
  return x - wide(z) + 0.2 * above * above + 0.12 * below * below - step + tuck - bulge;
}

function flank(x: number, y: number, z: number): number {
  const belt = beltY(z);
  const inset = beltX(z);
  const above = softMax(y - belt, 0, beltRound(z));
  const under = above - (y - belt);
  const slope = (wide(z) - 0.007 - inset) / Math.max(belt - SHOULDER_Y_M, 0.045);
  const shoulder = (x - inset - slope * under + 0.35 * above + 0.05 * above * above) * 0.8;
  return softMax(door(x, y, z), shoulder, 0.024 + 0.07 * ramp((-z - 1.05) / 0.5));
}

/** 前擋：在中線 1.8 m 高的地方的 z、往上多斜。 */
const SCREEN = { zM: -0.6, yM: 1.8, slope: 0.68 } as const;

/** 引擎蓋中間隆起來的那一塊，兩側的稜在離中線多遠。 */
export const domeX = (z: number): number => 0.46 + 0.1 * (z + 1.4);

function tops(x: number, y: number, z: number): number {
  const xx = x * x;
  const cabin = y - roof(z) + 0.115 * xx;
  if (z > -0.1) {
    return cabin;
  }
  const screen = (y - SCREEN.yM - (z - SCREEN.zM) * SCREEN.slope + 0.17 * xx) * 0.83;
  const dome = 0.022 * ramp((domeX(z) - x) / 0.06 + 0.5) * ramp((z + 2.62) / 0.3);
  return softMin(y - hood(z) + 0.06 * xx - dome, softMax(screen, cabin, 0.08), 0.02);
}

export const cabField: Field = (x, y, z) => {
  const end = z < 0 ? (nose(y) + noseBow(x) - z) * 0.97 : z - cabBack(y);
  const around = softMax(flank(x, y, z), end, z < 0 ? 0.11 : 0.12);
  return softMax(around, tops(x, y, z), z < -1 ? 0.05 : 0.11);
};

export const bedField: Field = (x, y, z) => {
  const side = softMax(door(x, y, z), x - wide(z) + 0.007 + 0.1 * (y - SHOULDER_Y_M), 0.024);
  const tail = z - gate(y) + gateBow(x) + gateDent(x, y);
  return softMax(softMax(side, tail, 0.11), BED_FRONT_M - z, 0.03);
};

/** 保險桿的俯視：中線在哪裡、往兩側退多少、到車側的半寬。 */
const frontBow = evenCurve([[0, 0], [0.3, 0.003], [0.55, 0.02], [0.67, 0.038], [0.76, 0.072], [0.86, 0.15], [0.92, 0.25]], 0.1);
const rearBow = evenCurve([[0, 0], [0.5, 0.008], [0.7, 0.016], [0.82, 0.042], [0.92, 0.1]], 0.12);
const face = fairCurve([[0.46, -2.728], [0.56, -2.7405], [0.62, -2.7405], [0.69, -2.73]], 0.1);

export const frontBumperField: Field = (x, y, z) => softMax(x - 0.945 - 0.026 * ramp((z + 2.4) / 0.25), (face(y) + frontBow(x) - z) * 0.95, 0.1);
/** 前保險桿下面的黑色下巴：往後縮，越低越後面。 */
export const chinField: Field = (x, y, z) => frontBumperField(x + 0.03, 0.58, z - 0.04 - 0.25 * Math.max(0.47 - y, 0));
export const rearBumperField: Field = (x, y, z) => softMax(x - 0.955, (z - 2.7415 + rearBow(x) + 0.5 * (y - 0.6) ** 2) * 0.97, 0.1);
