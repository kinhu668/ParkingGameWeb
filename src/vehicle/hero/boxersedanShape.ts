// 四門水平對臥房車的車身曲面（F < 0 在裡面）。數值是用四張照片一起解出鏡頭位置後量的；z = 0 在車身長的正中間。
import { fairCurve, ramp, softMax, softMin, type Curve, type Field, type Knot } from './surface';

/** 左右對稱的俯視外形：中線上斜率是 0，才不會有一條折線。 */
function evenCurve(knots: readonly Knot[], calmM: number): Curve {
  const left = knots.slice(1).map(([x, z]): Knot => [-x, z]);
  return fairCurve([...left.reverse(), ...knots], calmM);
}

/** 車門那個面的半寬，前後延伸到車頭車尾。 */
const plan = fairCurve(
  [
    [-2, 0.7294],
    [-1.7, 0.7529],
    [-1.25, 0.7776],
    [-0.8, 0.7824],
    [-0.3, 0.7919],
    [0.25, 0.8253],
    [0.8, 0.8381],
    [1.3, 0.8385],
    [1.7, 0.8269],
    [2.1, 0.7992],
  ],
  0.3,
);
/** 肩膀的高度：從門檻到車頂的斷面以這裡為準上下移動。 */
const shoulderY = fairCurve(
  [
    [-1.95, 0.8445],
    [-1.6, 1.0019],
    [-1.2, 1.0848],
    [-0.8, 1.0823],
    [-0.3, 1.0201],
    [0.25, 0.9617],
    [0.8, 0.95],
    [1.3, 0.9821],
    [1.7, 1.0259],
    [2.05, 1.0751],
  ],
  0.3,
);
/** 車側的斷面：離肩膀多高、收進去多少。一條弧從車門經過窗台一路到車頂，柱子和葉子板才接得順。 */
const sectionIn = fairCurve(
  [
    [-0.6, -0.0011],
    [-0.3, 0.0001],
    [-0.2, 0.0009],
    [-0.135, -0.0099],
    [-0.085, 0.0099],
    [-0.04, 0.0411],
    [0, 0.0709],
    [0.05, 0.1038],
    [0.1, 0.1309],
    [0.2, 0.1746],
    [0.28, 0.2135],
    [0.34, 0.2528],
    [0.415, 0.3177],
  ],
  0.07,
);
/** 前擋兩側的 A 柱腳再往內收一點。 */
const waist = fairCurve(
  [
    [-1.3, 0.1151],
    [-0.8, 0.0252],
    [-0.4, -0.0035],
    [0, 0],
    [0.6, 0],
    [1.4, 0],
    [2, 0],
  ],
  0.3,
);
/** 側面往門檻收進去多少，以及沿著車長收多少倍。 */
const sillIn = fairCurve(
  [
    [0.2, 0.1158],
    [0.26, 0.0899],
    [0.31, 0.066],
    [0.365, 0.0417],
    [0.405, 0.0257],
    [0.465, 0.0009],
    [0.525, 0.0007],
    [0.7, 0.0006],
    [1.1, -0.0021],
  ],
  0.06,
);
const sillGain = fairCurve(
  [
    [-2, 0.3978],
    [-1.65, 0.4978],
    [-1.3, 0.8001],
    [-0.9, 1.0003],
    [0, 0.9991],
    [0.9, 1.0035],
    [1.3, 0.7882],
    [1.7, 0.6069],
    [2.1, 0.7989],
  ],
  0.3,
);
/** 前輪拱鼓出來多少，以及鼓起來那一塊上緣的高度。 */
const flareFront = fairCurve(
  [
    [-2.05, -0.0001],
    [-1.85, 0.0055],
    [-1.6, 0.033],
    [-1.25, 0.079],
    [-1, 0.0647],
    [-0.85, 0.0394],
    [-0.7, 0.0133],
    [-0.5, 0],
    [-0.2, 0],
    [0.1, 0.0001],
  ],
  0.15,
);
export const flareTop = fairCurve(
  [
    [-1.95, 0.69],
    [-1.56, 0.706],
    [-1.36, 0.722],
    [-1.17, 0.731],
    [-1, 0.742],
    [-0.87, 0.785],
    [-0.6, 0.836],
  ],
  0.2,
);
/** 後輪眉的外緣離輪心多遠；角度 0 朝車尾、π/2 朝上、π 朝車頭。 */
const rearReach = fairCurve(
  [
    [0, 0.5601],
    [0.69, 0.4728],
    [1, 0.4481],
    [1.32, 0.4332],
    [1.64, 0.4228],
    [1.79, 0.4104],
    [2.065, 0.3874],
    [2.38, 0.3828],
    [2.7, 0.3792],
    [3.14, 0.375],
  ],
  0.12,
);
/** 引擎蓋、（藏在車廂底下的）腰線、行李廂蓋的中線。 */
const lid = fairCurve(
  [
    [-2.25, 0.5823],
    [-2.13, 0.6635],
    [-1.99, 0.7366],
    [-1.83, 0.7933],
    [-1.62, 0.8348],
    [-1.39, 0.865],
    [-1.15, 0.893],
    [-0.9, 0.9081],
    [-0.6, 0.8834],
    [-0.1, 0.8281],
    [0.5, 0.9063],
    [1.2, 0.9903],
    [1.6, 0.991],
    [1.85, 1.0002],
    [2.05, 1.03],
    [2.2, 1.0678],
  ],
  0.15,
);
/** 中線兩側低下去多少（乘 x²）。 */
const lidCrown = fairCurve(
  [
    [-2.2, -0.048],
    [-1.55, -0.0278],
    [-0.9, 0],
    [0.5, 0.019],
    [1.5, 0.0114],
    [2.2, 0.0114],
  ],
  0.3,
);
/** 引擎蓋兩道摺線：離中線多遠、外側多斜。 */
export const foldAt = fairCurve(
  [
    [-2.1, 0.429],
    [-1.6, 0.3663],
    [-1.1, 0.593],
  ],
  0.4,
);
const foldSlope = fairCurve(
  [
    [-2.2, 0.0709],
    [-1.8, 0.0864],
    [-1.4, 0.0662],
    [-1, 0.0279],
    [-0.6, 0.0001],
    [0, 0],
    [2.2, -0.0002],
  ],
  0.25,
);
/** 引擎蓋上的進氣口：頂面的高度、半寬。 */
const scoopTop = fairCurve(
  [
    [-1.62, 0.918],
    [-1.53, 0.938],
    [-1.44, 0.9475],
    [-1.36, 0.9517],
    [-1.25, 0.9515],
    [-1.12, 0.9319],
    [-1, 0.9011],
    [-0.9, 0.8694],
  ],
  0.08,
);
const scoopSide = fairCurve(
  [
    [-1.5, 0.2711],
    [-1.3, 0.2703],
    [-1.1, 0.2567],
    [-0.9, 0.2344],
  ],
  0.2,
);
/** 車頂的中線。 */
const roof = fairCurve(
  [
    [-0.44, 1.215],
    [-0.24, 1.3149],
    [-0.04, 1.367],
    [0.16, 1.3828],
    [0.36, 1.3861],
    [0.56, 1.3975],
    [0.76, 1.4057],
    [0.95, 1.3864],
    [1.12, 1.3418],
  ],
  0.15,
);
/** 前擋、後擋的中線：每個高度的 z。 */
const screen = fairCurve(
  [
    [0.84, -1.0397],
    [0.94, -0.8678],
    [1.04, -0.6956],
    [1.14, -0.5232],
    [1.24, -0.3513],
    [1.3, -0.2485],
    [1.39, -0.0951],
  ],
  0.15,
);
const rearScreen = fairCurve(
  [
    [0.89, 1.6143],
    [0.99, 1.5582],
    [1.09, 1.4793],
    [1.19, 1.3618],
    [1.29, 1.2152],
    [1.39, 1.0582],
  ],
  0.15,
);
/** 車頭的俯視外形：保險桿最凸的地方、頭燈和水箱罩。 */
const chinPlan = evenCurve(
  [
    [0, -2.2021],
    [0.16, -2.1946],
    [0.3, -2.1761],
    [0.4, -2.1532],
    [0.5, -2.1235],
    [0.6, -2.0921],
    [0.7, -2.063],
    [0.8, -2.0365],
    [1, -2.0053],
  ],
  0.12,
);
const lampPlan = evenCurve(
  [
    [0, -2.1507],
    [0.16, -2.1403],
    [0.3, -2.1154],
    [0.4, -2.0907],
    [0.5, -2.0616],
    [0.6, -2.0291],
    [0.7, -1.9934],
    [0.8, -1.9544],
    [1, -1.8639],
  ],
  0.12,
);
/** 保險桿往下收進去的樣子；頭燈往上後仰多少。 */
const chinTuck = fairCurve(
  [
    [0.18, 0.0572],
    [0.25, 0.0227],
    [0.33, 0.0013],
    [0.395, -0.004],
    [0.455, 0.0003],
    [0.525, -0.0001],
    [0.7, -0.0004],
  ],
  0.06,
);
const lampLean = fairCurve(
  [
    [0.2, -0.0003],
    [0.4, 0.001],
    [0.495, -0.0005],
    [0.565, 0.0232],
    [0.6, 0.0382],
    [0.635, 0.0542],
    [0.68, 0.0775],
    [0.73, 0.107],
    [0.79, 0.1466],
    [0.89, 0.2187],
  ],
  0.08,
);
/** 後保險桿：側面的半寬、俯視外形、往下收進去的側影。 */
const heelSide = fairCurve(
  [
    [1.4, 0.8643],
    [1.6, 0.8579],
    [1.8, 0.8355],
    [2, 0.8049],
    [2.2, 0.7697],
  ],
  0.2,
);
const heelPlan = evenCurve(
  [
    [0, 2.2179],
    [0.2, 2.2165],
    [0.4, 2.2023],
    [0.55, 2.1886],
    [0.7, 2.1774],
    [0.85, 2.1719],
    [1, 2.1742],
  ],
  0.12,
);
const heelLean = fairCurve(
  [
    [0.22, 0.1889],
    [0.3, 0.0865],
    [0.375, 0.032],
    [0.44, 0.0122],
    [0.5, 0.0156],
    [0.56, 0.0193],
    [0.7, -0.0018],
  ],
  0.06,
);
/** 尾板：俯視外形、往上前傾的側影。 */
const tailPlan = evenCurve(
  [
    [0, 2.1199],
    [0.2, 2.1181],
    [0.4, 2.1132],
    [0.55, 2.1145],
    [0.7, 2.1304],
    [0.8, 2.1453],
    [1, 2.1458],
  ],
  0.12,
);
const tailLean = fairCurve(
  [
    [0.6, 0],
    [0.7, 0.0012],
    [0.79, 0.0457],
    [0.84, 0.073],
    [0.89, 0.1033],
    [0.94, 0.1383],
    [0.99, 0.177],
    [1.09, 0.2572],
  ],
  0.08,
);
/** 側面和引擎蓋、行李廂蓋交接的圓角寬。 */
const shoulder = fairCurve(
  [
    [-2.13, 0.0785],
    [-1.7, 0.1597],
    [-1.2, 0.2001],
    [-0.8, 0.1198],
    [0.95, 0.0999],
    [1.5, 0.0899],
    [2.1, 0.0699],
  ],
  0.25,
);

/** 車頂、前擋、後擋往兩側彎多少（乘 x²）；後擋越高彎得越多。 */
const ROOF_CROWN = 0.0766;
const SCREEN_BOW = 0.2068;
const SCREEN_BOW_UP = -0.0398;
const REAR_BOW = -0.043;
const REAR_BOW_UP = 1.2115;
/** 水箱罩那一段後仰的程度是頭燈的幾成。 */
const GRILLE_LEAN = -0.1387;
/** 圓角寬：頭燈繞到側面的轉角、後保險桿的轉角。 */
const LAMP_CORNER_M = 0.3309;
const HEEL_CORNER_M = 0.2913;

/** 輪心：後輪眉繞著它。 */
const REAR_HUB = { zM: 1.2771, yM: 0.3063 } as const;
/** 後輪眉凸出多少、外緣那一階多寬。 */
const REAR_FLARE_M = 0.0245;
const FLARE_STEP_M = 0.034;

/** 後輪眉外緣那一階上的點 [z, y]：insideM 是從外緣往輪心退多少。 */
export function flareEdge(angle: number, insideM: number): readonly [number, number] {
  const reach = rearReach(angle) - insideM;
  return [REAR_HUB.zM + reach * Math.cos(angle), REAR_HUB.yM + reach * Math.sin(angle)];
}

/** 車門下面那道腰線的高度；線以下的鈑金凸出來一點點。 */
export function creaseY(zM: number): number {
  return 0.5316 + 0.0178 * zM;
}
const LEDGE_M = 0.006;

/** 上面的腰線：從前門一路到尾燈，經過兩支門把。線以上慢慢往內收。 */
export const ridgeY = fairCurve(
  [
    [-1.4, 0.7114],
    [-0.77, 0.753],
    [-0.15, 0.7807],
    [0.35, 0.7985],
    [0.75, 0.7652],
    [1.1, 0.7542],
    [1.5, 0.7669],
    [1.9, 0.7808],
  ],
  0.2,
);

function flank(x: number, y: number, z: number): number {
  const ledge =
    LEDGE_M *
    ramp((creaseY(z) - y) / 0.02 + 0.5) *
    ramp((z + 0.9) / 0.2) *
    ramp((0.945 - z) / 0.2);
  const up = y - ridgeY(z);
  const ridge = 0.16 * (softMax(0, up, 0.025) - softMax(0, up - 0.1, 0.1)) * ramp((z + 1) / 0.25);
  const high = y - shoulderY(z);
  return (
    x -
    plan(z) -
    flare(y, z) -
    ledge +
    ridge +
    sectionIn(high) +
    waist(z) * ramp((high + 0.1) / 0.14) +
    sillIn(y) * sillGain(z)
  );
}

/** 輪拱往外鼓多少：前面是一整塊，後面是繞著輪拱的一圈。 */
function flare(y: number, z: number): number {
  if (z < 0) {
    // 葉子板上緣的檯面又窄又清楚，到車門的縫之前散開。
    const ledge = 0.06 + 0.09 * ramp((z + 1.03) / 0.15);
    return flareFront(z) * ramp((-0.5 - z) / 0.25) * ramp((flareTop(z) - y) / ledge + 0.5);
  }
  const back = z - REAR_HUB.zM;
  const up = y - REAR_HUB.yM;
  const angle = Math.PI / 2 - Math.atan2(back, up);
  const outside = rearReach(angle) - Math.hypot(back, up);
  // 往車尾跑進保險桿以後慢慢散掉。
  const above = angle < 1 ? ramp((angle - 0.5) / 0.3) : 1;
  return REAR_FLARE_M * above * ramp(outside / FLARE_STEP_M);
}

/** 車頭：頭燈和水箱罩在後，保險桿像一塊檯面從下面伸出來；兩者底下一起往內收。 */
function nose(x: number, y: number, z: number): number {
  const tuck = chinTuck(y) * (1 + 0.5775 * x * x);
  const lean = GRILLE_LEAN + (1 - GRILLE_LEAN) * ramp((x - 0.2446) / 0.265);
  const upper = lampPlan(x) + tuck + lampLean(y) * lean - z;
  const lower = chinPlan(x) + tuck - z;
  const shelf = (y - 0.4941 + 1.2 * lower) * 0.64;
  return softMin(upper, softMax(lower, shelf, 0.055), 0.04);
}

/** 後保險桿：比尾板凸出一階，檯面從中間繞到側面，接上後輪眉。 */
function heel(x: number, y: number, z: number): number {
  // 往下收進去的只有車尾；繞到側面以後幾乎直直地往下，接到包角。
  const straight = 0.65 * ramp((2.1 - z) / 0.25);
  const lean = heelLean(y + straight * softMax(0, 0.43 - y, 0.03));
  const face = softMax(x - heelSide(z), z - heelPlan(x), HEEL_CORNER_M) + lean;
  const shelf = (y - 0.58 - 0.0571 * x * x + 0.4 * softMax(face, -0.1, 0.01)) * 0.93;
  return Math.max(softMax(face, shelf, 0.03), HEEL_FROM_M - z);
}
/** 後保險桿從輪拱裡面開始，接縫藏在輪子後面。 */
const HEEL_FROM_M = 1.3444;

/** 引擎蓋上的進氣口：上緣磨圓、往車頭開口的一塊；開口的上緣比下緣往前伸，中間伸得最多。 */
function scoop(x: number, y: number, z: number): number {
  const top = y - scoopTop(z) + 0.1141 * x * x;
  const side = (x - scoopSide(z) + 0.5 * (y - 0.8696)) * 0.89;
  const face = (-1.4884 - (0.62 - 5 * x * x) * (y - 0.8646) - z) * 0.85;
  return softMax(softMax(top, side, 0.05), face, 0.016);
}

export const boxersedanField: Field = (x, y, z) => {
  const front = z < 0;
  const xx = x * x;
  // 離車頭車尾還遠的地方不用算兩端。
  const end =
    Math.abs(z) < 1.45
      ? -1
      : front
        ? nose(x, y, z)
        : z - tailPlan(x) + tailLean(y) + heelLean(y);
  const corner = front ? 0.22 + (LAMP_CORNER_M - 0.22) * ramp((y - 0.494) / 0.15) : 0.5;
  const fold = foldSlope(z) * softMax(0, x - foldAt(z), 0.035);
  const plate = (y - lid(z) + lidCrown(z) * xx + fold) * 0.95;
  const deck = z > -0.85 || z < -1.6 ? plate : softMin(plate, scoop(x, y, z), 0.015);
  const above = y - 0.9387;
  const pane = front
    ? (screen(y) + (SCREEN_BOW + SCREEN_BOW_UP * above) * xx - z) * 0.54
    : (z - rearScreen(y) + (REAR_BOW + REAR_BOW_UP * above) * xx) * 0.6;
  const cabin = softMax(y - roof(z) + ROOF_CROWN * xx, pane, 0.05);
  // 圓角寬：下面是引擎蓋、行李廂蓋的肩膀，上面是窗柱，再上去是車頂邊。
  const edge = front ? 0.12 : 0.06;
  const low = edge + (shoulder(z) - edge) * ramp((x - 0.43) / 0.265);
  const high = 0.05 + 0.07 * ramp((y - 1.166) / 0.12);
  const round = low + (high - low) * ramp((y - 0.968) / 0.1);
  const shell = softMax(softMax(flank(x, y, z), end, corner), softMin(deck, cabin, 0.04), round);
  return z < HEEL_FROM_M ? shell : softMin(shell, heel(x, y, z), 0.02);
};
