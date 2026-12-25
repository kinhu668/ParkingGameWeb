// 三門掀背車的車身曲面（F < 0 在裡面）。數值是用三張照片一起解出鏡頭位置後量的；z = 0 在車長的正中間。
import { fairCurve, ramp, softMax, softMin, type Curve, type Field, type Knot } from './surface';

/** 左右對稱的俯視外形：中線上斜率是 0，才不會有一條折線。 */
function evenCurve(knots: readonly Knot[], calmM: number): Curve {
  const left = knots.slice(1).map(([x, z]): Knot => [-x, z]);
  return fairCurve([...left.reverse(), ...knots], calmM);
}

/** 車門那個面的半寬，前後延伸到車頭車尾。 */
const plan = fairCurve(
  [
    [-2, 0.7957],
    [-1.4, 0.8263],
    [-0.75, 0.831],
    [-0.05, 0.8298],
    [0.65, 0.8301],
    [1.35, 0.817],
    [1.75, 0.8023],
    [2.1, 0.7802],
  ],
  0.3,
);
/** 車身上半開始往車內倒的高度。 */
const waistY = fairCurve(
  [
    [-1.95, 0.6426],
    [-1.6, 0.6797],
    [-1.2, 0.7192],
    [-0.65, 0.7656],
    [-0.25, 0.7895],
    [0.2, 0.8068],
    [0.65, 0.8167],
    [1.15, 0.8236],
    [1.6, 0.8321],
    [2, 0.8445],
  ],
  0.3,
);
/** 從頭燈一路到尾燈的那道腰線：上面的面倒向車內，線底下一道窄窄的陰影。 */
export const creaseY = fairCurve(
  [
    [-1.95, 0.6426],
    [-1.6, 0.6797],
    [-1.2, 0.7192],
    [-0.75, 0.7552],
    [-0.4, 0.7755],
    [0, 0.7925],
    [0.3, 0.8078],
    [0.55, 0.8166],
    [0.85, 0.8274],
    [1.1, 0.8352],
    [1.3, 0.8395],
    [1.6, 0.845],
    [2, 0.853],
  ],
  0.3,
);
/** 腰線有多圓：到頭燈、尾燈旁邊慢慢淡掉。 */
const creaseEdge = fairCurve(
  [
    [-1.95, 0.0986],
    [-1.45, 0.0494],
    [-1.1, 0.024],
    [-0.7, 0.016],
    [-0.2, 0.011],
    [0.3, 0.01],
    [1.05, 0.012],
    [1.35, 0.034],
    [1.7, 0.1317],
    [2, 0.182],
  ],
  0.2,
);
/** 腰線下面那道陰影：往裡深多少、斜面多高、往下多遠淡掉。 */
const SHADE = { deepM: 0.0035, faceM: 0.006, fadeM: 0.06 } as const;
/** 上下兩個面各往對方靠一半，才會剛好在腰線上相交：往上、往下多遠才回到原來的面。 */
const MEET_ABOVE_M = 0.1;
const MEET_BELOW_M = 0.2;
/** 腰線以上收進去多少：肩膀、側窗、一路到車頂邊幾乎是同一個斜面。 */
const houseIn = fairCurve(
  [
    [-0.2, -0.1083],
    [-0.1, -0.0528],
    [0, 0.0024],
    [0.08, 0.0463],
    [0.16, 0.0893],
    [0.25, 0.1356],
    [0.35, 0.1847],
    [0.45, 0.2323],
    [0.55, 0.2792],
    [0.65, 0.3253],
  ],
  0.15,
);
/** 側面往門檻收進去多少，以及沿著車長收多少倍。 */
const sillIn = fairCurve(
  [
    [0.2, 0.0511],
    [0.26, 0.0224],
    [0.32, 0.0041],
    [0.38, -0.003],
    [0.45, -0.0012],
    [0.55, 0.0004],
    [0.65, -0.0028],
    [0.75, -0.0039],
    [0.85, -0.0062],
    [1.1, -0.0135],
  ],
  0.08,
);
const sillGain = fairCurve(
  [
    [-2, 0.4082],
    [-1.35, 0.447],
    [-0.75, 0.6485],
    [0.55, 1.3498],
    [1.45, 1.6603],
    [2.1, 1.6443],
  ],
  0.3,
);
/** 引擎蓋的中線（往後藏進車廂底下），兩側低下去多少（乘 x²）。 */
const lid = fairCurve(
  [
    [-2.25, 0.3849],
    [-2.05, 0.5894],
    [-1.94, 0.6636],
    [-1.86, 0.704],
    [-1.76, 0.7407],
    [-1.6, 0.78],
    [-1.4, 0.8165],
    [-1.15, 0.8572],
    [-0.95, 0.8799],
    [-0.7, 0.9105],
    [-0.35, 0.9556],
    [0.35, 0.9553],
  ],
  0.12,
);
const lidCrown = fairCurve(
  [
    [-2.05, 0.0484],
    [-1.55, 0.0688],
    [-0.85, 0.0761],
    [0.35, 0.0467],
  ],
  0.3,
);
/** 引擎蓋中間高起來的一塊：邊線離中線多遠、外面低多少。 */
const foldAt = fairCurve(
  [
    [-2.01, 0.2961],
    [-1.915, 0.3685],
    [-1.86, 0.4181],
    [-1.8, 0.4705],
    [-1.735, 0.5164],
    [-1.66, 0.5508],
    [-1.56, 0.5789],
    [-1.46, 0.6028],
    [-1.31, 0.6298],
    [-1.11, 0.6524],
    [-0.91, 0.6645],
  ],
  0.12,
);
const foldDrop = fairCurve(
  [
    [-2.01, 0.0101],
    [-1.76, 0.0131],
    [-1.46, 0.0131],
    [-1.16, 0.0091],
    [-0.96, 0.0031],
    [-0.86, 0],
    [-0.56, 0],
  ],
  0.15,
);
/** 車頂的中線。 */
const roof = fairCurve(
  [
    [-0.35, 1.3009],
    [-0.15, 1.3135],
    [0.05, 1.329],
    [0.25, 1.345],
    [0.45, 1.3568],
    [0.65, 1.3607],
    [0.85, 1.3571],
    [1.05, 1.3486],
    [1.25, 1.3382],
    [1.5, 1.3216],
  ],
  0.2,
);
/** 前擋的中線：每個高度的 z。 */
const screen = fairCurve(
  [
    [0.81, -1.0806],
    [0.89, -0.9455],
    [0.99, -0.7653],
    [1.09, -0.5728],
    [1.19, -0.3678],
    [1.29, -0.1492],
    [1.37, 0.0361],
  ],
  0.15,
);
/** 車尾的中線側影：尾門往上轉進後擋玻璃，是一整面；往兩側彎多少（乘 x²）。 */
const hatch = fairCurve(
  [
    [0.45, 1.9484],
    [0.6, 1.9646],
    [0.7, 1.9869],
    [0.8, 2.0032],
    [0.87, 1.996],
    [0.92, 1.9756],
    [0.96, 1.9481],
    [1.01, 1.8995],
    [1.09, 1.7921],
    [1.17, 1.6538],
    [1.25, 1.5028],
    [1.33, 1.338],
  ],
  0.07,
);
const hatchBow = fairCurve(
  [
    [0.6, 0.1262],
    [0.8, 0.1604],
    [0.93, 0.1974],
    [1.06, 0.2458],
    [1.31, 0.3696],
  ],
  0.12,
);
/** 車頭的俯視外形：保險桿最凸的地方、頭燈和水箱罩。 */
const chinPlan = evenCurve(
  [
    [0, -2.0767],
    [0.2, -2.0719],
    [0.36, -2.0521],
    [0.5, -2.0091],
    [0.62, -1.9477],
    [0.72, -1.8777],
    [0.82, -1.7906],
    [1, -1.5905],
  ],
  0.12,
);
const lampPlan = evenCurve(
  [
    [0, -1.9447],
    [0.2, -1.9481],
    [0.36, -1.9428],
    [0.46, -1.923],
    [0.56, -1.882],
    [0.66, -1.8126],
    [0.76, -1.7097],
    [0.86, -1.5702],
    [1, -1.3131],
  ],
  0.12,
);
/** 保險桿往下縫收進去的樣子；頭燈、水箱罩往上後仰多少。 */
const chinTuck = fairCurve(
  [
    [0.18, 0.0918],
    [0.24, 0.0533],
    [0.3, 0.0254],
    [0.36, 0.0094],
    [0.42, -0.0004],
    [0.5, 0.0002],
    [0.7, 0],
  ],
  0.06,
);
const lampLean = fairCurve(
  [
    [0.2, 0.0001],
    [0.4, -0.0004],
    [0.5, 0.0002],
    [0.555, 0.0121],
    [0.605, 0.0366],
    [0.655, 0.0756],
    [0.705, 0.132],
    [0.755, 0.2084],
    [0.86, 0.4365],
  ],
  0.07,
);
/** 後保險桿的俯視外形，往下縫收進去的樣子。 */
const heelPlan = evenCurve(
  [
    [0, 2.0912],
    [0.2, 2.0821],
    [0.4, 2.0555],
    [0.55, 2.0256],
    [0.7, 1.9883],
    [0.82, 1.9536],
    [1, 1.8939],
  ],
  0.12,
);
const heelLean = fairCurve(
  [
    [0.2, 0.1159],
    [0.28, 0.0563],
    [0.35, 0.0234],
    [0.42, 0.0071],
    [0.48, -0.0002],
    [0.56, 0.0002],
    [0.7, -0.0001],
  ],
  0.06,
);
/** 葉子板和引擎蓋交接的圓角寬。 */
const shoulder = fairCurve(
  [
    [-2.05, 0.1256],
    [-1.55, 0.1586],
    [-0.95, 0.1154],
    [-0.55, 0.0746],
    [0.35, 0.0766],
  ],
  0.25,
);

/** 輪弧外面那一圈斜面：輪心在哪裡、從輪心算起的外緣、每公尺鼓出來多少。 */
const WHEEL_ARCHES = {
  front: { zM: -1.2162, reachM: 0.4259, swell: 0.16 },
  rear: { zM: 1.4051, reachM: 0.42, swell: 0.27 },
} as const;
const HUB_Y_M = 0.2826;
/** 車頂、前擋往兩側彎多少（乘 x²）。 */
const ROOF_CROWN = 0.0864;
const SCREEN_BOW = 0.4784;
/** 水箱罩後仰的程度是頭燈的幾成。 */
const GRILLE_LEAN = 0.4375;
/** 前後保險桿的檯面：外緣的高度、往車身裡升高的斜度。 */
const CHIN_TOP_M = 0.5036;
const CHIN_RISE = 0.2896;
const HEEL_TOP_M = 0.5813;
const HEEL_RISE = 0.3273;
/** 圓角寬：前後保險桿的轉角、頭燈與尾燈的轉角；引擎蓋前緣；車頂邊、前柱、後柱。 */
const CHIN_CORNER_M = 0.22;
const LAMP_CORNER_M = 0.2;
const HEEL_CORNER_M = 0.2;
const TAIL_CORNER_M = 0.3244;
const BONNET_EDGE_M = 0.026;
const ROOF_EDGE_M = 0.1287;
const FRONT_PILLAR_M = 0.06;
const REAR_PILLAR_M = 0.3301;

function flare(y: number, z: number): number {
  const { zM, reachM, swell } = z < 0 ? WHEEL_ARCHES.front : WHEEL_ARCHES.rear;
  // 輪弧裡面不再往外長；往下到輪心附近就收平，不跟門檻、保險桿下緣打架。
  const away = Math.max(Math.hypot(z - zM, y - HUB_Y_M), 0.33);
  return swell * softMax(0, reachM - away, 0.04) * ramp((y - 0.36) / 0.24);
}

function flank(x: number, y: number, z: number): number {
  const wide = x - plan(z);
  const above = y - creaseY(z);
  const crisp = ramp((z + 1.45) / 0.45) * ramp((1.7 - z) / 0.4);
  const meet = 0.5 * crisp * (0.008 + houseIn(creaseY(z) - waistY(z)));
  const { deepM, faceM, fadeM } = SHADE;
  // 陰影往車頭淡得早一點：前葉子板上的腰線是柔的。
  const shade =
    crisp *
    ramp((z + 1.3) / 0.9) *
    deepM *
    ramp(-above / faceM) *
    (1 - ramp((-above - faceM) / fadeM));
  const side =
    wide -
    flare(y, z) +
    sillIn(y) * sillGain(z) +
    shade +
    meet * (1 - ramp(-above / MEET_BELOW_M));
  const house =
    (wide + 0.008 + houseIn(y - waistY(z)) - meet * (1 - ramp(above / MEET_ABOVE_M))) * 0.85;
  return softMax(side, house, creaseEdge(z));
}

/** 車頭：頭燈和水箱罩在後，保險桿從下面圓圓地鼓出來；兩者底下一起往內收。 */
function nose(x: number, y: number, z: number): number {
  const tuck = chinTuck(y) * (1 + 0.6 * x * x);
  const lean = lampLean(y) * (GRILLE_LEAN + (1 - GRILLE_LEAN) * ramp((x - 0.3) / 0.2));
  const upper = (lampPlan(x) + tuck + lean - z) * 0.85;
  const lower = chinPlan(x) + tuck - z;
  const shelf = (y - CHIN_TOP_M + CHIN_RISE * lower) * 0.86;
  return softMin(upper, softMax(lower, shelf, 0.06), 0.03);
}

/** 車尾：尾門連著後擋玻璃在前，保險桿的檯面在下。 */
function tail(x: number, y: number, z: number): number {
  const tuck = heelLean(y);
  // 玻璃躺得比較平，乘小一點，兩段到曲面的距離才差不多。
  const upper = (z - hatch(y) + hatchBow(y) * x * x + tuck) * (1 - 0.45 * ramp((y - 0.83) / 0.2));
  const lower = z - heelPlan(x) + tuck;
  const shelf = (y - HEEL_TOP_M + HEEL_RISE * lower) * 0.9;
  return softMin(upper, softMax(lower, shelf, 0.045), 0.03);
}

function rearBody(x: number, y: number, z: number): number {
  const corner = HEEL_CORNER_M + (TAIL_CORNER_M - HEEL_CORNER_M) * ramp((y - 0.5) / 0.2);
  const round = corner + (REAR_PILLAR_M - corner) * ramp((y - 0.85) / 0.16);
  return softMax(flank(x, y, z), tail(x, y, z), round);
}

function frontBody(x: number, y: number, z: number): number {
  const corner = CHIN_CORNER_M + (LAMP_CORNER_M - CHIN_CORNER_M) * ramp((y - 0.5) / 0.2);
  // 離車頭還遠的地方不用算車頭。
  const side = z > -0.95 ? flank(x, y, z) : softMax(flank(x, y, z), nose(x, y, z), corner);
  const step = foldDrop(z) * ramp((x - foldAt(z)) / 0.12 + 0.5);
  const deck = (y - lid(z) + lidCrown(z) * x * x + step) * 0.95;
  const pane = (screen(y) + SCREEN_BOW * x * x - z) * 0.43;
  // 圓角寬：下面是引擎蓋的肩膀，上面是前柱。
  const low = BONNET_EDGE_M + (shoulder(z) - BONNET_EDGE_M) * ramp((x - 0.42) / 0.26);
  const round = low + (FRONT_PILLAR_M - low) * ramp((y - 0.91) / 0.1);
  return softMax(side, softMin(deck, pane, 0.03), round);
}

export const hothatchField: Field = (x, y, z) => {
  const top = y - roof(z) + ROOF_CROWN * x * x;
  return softMax(z < 0.49 ? frontBody(x, y, z) : rearBody(x, y, z), top, ROOF_EDGE_M);
};
