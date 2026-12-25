// 雙門四驅跑車的車身曲面（F < 0 在裡面）。數值是用六張照片一起解出鏡頭位置後量的；z = 0 在車身長的正中間。
import { fairCurve, ramp, softMax, softMin, type Curve, type Field, type Knot } from './surface';

/** 左右對稱的俯視外形：中線上斜率是 0，才不會有一條折線。 */
function evenCurve(knots: readonly Knot[], calmM: number): Curve {
  const left = knots.slice(1).map(([x, z]): Knot => [-x, z]);
  return fairCurve([...left.reverse(), ...knots], calmM);
}

/** 車門那個面的半寬，前後延伸到車頭車尾。 */
const plan = fairCurve(
  [
    [-1.98, 0.8374],
    [-1.4, 0.8795],
    [-0.75, 0.8542],
    [-0.05, 0.8401],
    [0.65, 0.8554],
    [1.35, 0.8048],
    [2.1, 0.8189],
  ],
  0.3,
);
/** 輪拱鼓出來多少：前輪拱很淺，後輪拱從車門後緣開始。 */
const flare = fairCurve(
  [
    [-1.98, -0.0468],
    [-1.78, -0.015],
    [-1.58, 0.0252],
    [-1.34, 0.0344],
    [-1.14, 0.0209],
    [-0.97, 0.0089],
    [-0.84, -0.0026],
    [-0.69, -0.0001],
    [-0.34, 0],
    [0.06, 0],
    [0.46, -0.0001],
    [0.61, 0.0026],
    [0.76, 0.0266],
    [0.96, 0.0487],
    [1.21, 0.0725],
    [1.46, 0.0859],
    [1.7, 0.0455],
    [1.9, 0.0132],
    [2.1, 0.0001],
  ],
  0.12,
);
/** 輪拱上緣那道稜線的高度，和稜線那一段斜坡的一半高：前輪拱圓，後輪拱像一階。 */
const flareTop = fairCurve(
  [
    [-1.93, 0.6922],
    [-1.34, 0.7364],
    [-0.74, 0.737],
    [0.56, 0.7391],
    [0.89, 0.7566],
    [1.16, 0.7731],
    [1.56, 0.8019],
    [2.05, 0.8333],
  ],
  0.3,
);
const flareSoft = fairCurve(
  [
    [-1.93, 0.0906],
    [-0.94, 0.0806],
    [0.56, 0.0504],
    [1.26, 0.0423],
    [2.05, 0.0423],
  ],
  0.3,
);
/** 肩膀的高度：從門檻到車頂的斷面以這裡為準上下移動。 */
const shoulderY = fairCurve(
  [
    [-1.93, 0.7008],
    [-1.54, 0.7956],
    [-1.14, 0.8575],
    [-0.67, 0.8932],
    [-0.04, 0.908],
    [0.66, 0.9255],
    [1.36, 0.9364],
    [2.05, 0.9565],
  ],
  0.3,
);
/** 車側的斷面：離肩膀多高、收進去多少。一條弧從車門經過窗台一路到車頂，柱子和葉子板才接得順。 */
const sectionIn = fairCurve(
  [
    [-0.6, 0],
    [-0.4, 0.0001],
    [-0.29, 0.0007],
    [-0.24, 0.0039],
    [-0.19, 0.0084],
    [-0.135, 0.0173],
    [-0.085, 0.0322],
    [-0.04, 0.0517],
    [0, 0.0721],
    [0.05, 0.0978],
    [0.1, 0.1219],
    [0.2, 0.1688],
    [0.28, 0.2086],
    [0.34, 0.2358],
    [0.4, 0.2573],
  ],
  0.08,
);
/** 側面往門檻收進去多少，以及沿著車長收多少倍：前保險桿側面不收。 */
const sillIn = fairCurve(
  [
    [0.2, 0.093],
    [0.26, 0.046],
    [0.315, 0.0175],
    [0.37, 0.0076],
    [0.41, 0.0118],
    [0.455, 0.0177],
    [0.525, 0.0006],
    [0.7, 0.0002],
    [1.1, -0.0003],
  ],
  0.06,
);
const sillGain = fairCurve(
  [
    [-1.98, -0.4297],
    [-1.63, 0.1284],
    [-1.34, 0.6353],
    [-0.99, 1.1732],
    [-0.74, 1.5048],
    [0.56, 1.1948],
    [0.96, 0.7024],
    [1.65, 0.5528],
    [2.1, 1.3957],
  ],
  0.2,
);
/** 引擎蓋、（藏在車廂底下的）腰線、行李廂蓋的中線。 */
const lid = fairCurve(
  [
    [-2.25, 0.7447],
    [-2.13, 0.7631],
    [-1.99, 0.7908],
    [-1.83, 0.8303],
    [-1.62, 0.8802],
    [-1.39, 0.9135],
    [-1.15, 0.9359],
    [-0.94, 0.9651],
    [-0.64, 1.0087],
    [-0.24, 1.0284],
    [0.26, 0.9938],
    [0.86, 0.931],
    [1.36, 0.9873],
    [1.75, 1.0301],
    [1.95, 1.0075],
    [2.15, 0.986],
    [2.25, 0.9845],
  ],
  0.12,
);
/** 中線兩側低下去多少（乘 x²）。 */
const lidCrown = fairCurve(
  [
    [-2.23, 0.0087],
    [-1.54, 0.0457],
    [-0.84, 0.069],
    [0.46, 0.0436],
    [1.36, -0.0044],
    [2.25, -0.0042],
  ],
  0.3,
);
/** 引擎蓋兩道摺線：離中線多遠、外側多斜。 */
export const foldAt = fairCurve(
  [
    [-2.18, 0.4486],
    [-1.54, 0.5128],
    [-0.89, 0.5505],
  ],
  0.3,
);
const foldSlope = fairCurve(
  [
    [-2.23, 0.115],
    [-1.83, 0.1781],
    [-1.44, 0.1566],
    [-1.09, 0.0905],
    [-0.74, 0.0274],
    [-0.54, -0.0009],
    [0.06, -0.0001],
    [2.25, 0.0002],
  ],
  0.2,
);
/** 車頂的中線。 */
const roof = fairCurve(
  [
    [-0.44, 1.2989],
    [-0.24, 1.3139],
    [-0.04, 1.33],
    [0.16, 1.3463],
    [0.36, 1.3599],
    [0.56, 1.3568],
    [0.76, 1.3264],
    [0.91, 1.2902],
    [1.06, 1.247],
  ],
  0.15,
);
/** 前擋、後擋的中線：每個高度的 z。 */
const screen = fairCurve(
  [
    [0.91, -0.9779],
    [0.97, -0.8646],
    [1.06, -0.6976],
    [1.16, -0.5161],
    [1.26, -0.3389],
    [1.31, -0.2518],
    [1.41, -0.0806],
  ],
  0.15,
);
const rearScreen = fairCurve(
  [
    [0.91, 1.7886],
    [1.03, 1.5113],
    [1.11, 1.3737],
    [1.21, 1.1619],
    [1.31, 0.9392],
    [1.41, 0.7811],
  ],
  0.15,
);
/** 車頭的俯視外形：保險桿最凸的地方、頭燈和水箱罩。 */
const chinPlan = evenCurve(
  [
    [0, -2.2861],
    [0.16, -2.2771],
    [0.3, -2.2526],
    [0.4, -2.2253],
    [0.5, -2.1914],
    [0.6, -2.1527],
    [0.7, -2.1101],
    [0.8, -2.0638],
    [1, -1.9606],
  ],
  0.1,
);
const lampPlan = evenCurve(
  [
    [0, -2.2684],
    [0.16, -2.246],
    [0.3, -2.1992],
    [0.4, -2.1608],
    [0.5, -2.1219],
    [0.6, -2.0837],
    [0.7, -2.044],
    [0.8, -2.0002],
    [1, -1.8942],
  ],
  0.1,
);
/** 保險桿往下縫收進去的樣子；頭燈往上後仰多少。 */
const chinTuck = fairCurve(
  [
    [0.2, 0.1047],
    [0.25, 0.0752],
    [0.33, 0.041],
    [0.4, 0.022],
    [0.465, 0.0097],
    [0.525, -0.0001],
    [0.7, -0.0004],
  ],
  0.06,
);
const lampLean = fairCurve(
  [
    [0.2, 0],
    [0.4, 0.0001],
    [0.5, 0.0001],
    [0.585, -0.0004],
    [0.625, 0.0009],
    [0.665, 0.0051],
    [0.705, 0.0135],
    [0.74, 0.0251],
    [0.805, 0.0586],
    [0.905, 0.1441],
  ],
  0.08,
);
/** 車尾的俯視外形：保險桿、尾燈。 */
const heelPlan = evenCurve(
  [
    [0, 2.2821],
    [0.2, 2.2764],
    [0.4, 2.2581],
    [0.55, 2.2357],
    [0.7, 2.2083],
    [0.85, 2.1782],
    [1, 2.1467],
  ],
  0.12,
);
const tailPlan = evenCurve(
  [
    [0, 2.2113],
    [0.2, 2.2113],
    [0.4, 2.201],
    [0.55, 2.1794],
    [0.7, 2.1501],
    [0.85, 2.1211],
    [1, 2.0961],
  ],
  0.12,
);
/** 車尾由上往下的側影：保險桿往下收、尾板往上前傾。 */
const heelLean = fairCurve(
  [
    [0.26, 0.1578],
    [0.32, 0.0871],
    [0.38, 0.0368],
    [0.445, 0.0079],
    [0.505, 0.0005],
    [0.565, 0.0002],
    [0.7, -0.0003],
  ],
  0.06,
);
const tailLean = fairCurve(
  [
    [0.6, 0.0003],
    [0.705, -0.0002],
    [0.805, -0.0026],
    [0.865, -0.0012],
    [0.925, 0.0035],
    [0.975, 0.01],
    [1.035, 0.0216],
    [1.105, 0.0411],
  ],
  0.08,
);
/** 側面和引擎蓋、行李廂蓋交接的圓角寬。 */
const shoulder = fairCurve(
  [
    [-2.13, 0.0621],
    [-1.54, 0.2321],
    [-0.89, 0.1705],
    [-0.54, 0.109],
    [0.96, 0.1264],
    [1.56, 0.1522],
    [2.15, 0.1044],
  ],
  0.25,
);

/** 車頂、前擋、後擋往兩側彎多少（乘 x²）。 */
const ROOF_CROWN = 0.0618;
const SCREEN_BOW = 0.3103;
const REAR_BOW = 0.3727;
/** 水箱罩後仰的程度是頭燈的幾成。 */
const GRILLE_LEAN = 0.6632;
/** 前後保險桿的檯面：外緣的高度、往車身裡升高的斜度。 */
const CHIN_TOP_M = 0.5624;
const CHIN_RISE = 0.6669;
const HEEL_TOP_M = 0.6365;
const HEEL_RISE = 0.744;
/** 圓角寬：保險桿與頭燈的轉角、車尾的轉角；引擎蓋前緣、行李廂蓋後緣；車頂邊、窗柱。 */
const CHIN_CORNER_M = 0.2;
const LAMP_CORNER_M = 0.25;
const TAIL_CORNER_M = 0.19;
const BONNET_EDGE_M = 0.2101;
const BOOT_EDGE_M = 0.1717;
const ROOF_EDGE_M = 0.12;
const PILLAR_M = 0.06;

/** 側面腰線的高度；線以下的鈑金凸出來一點點。 */
export function creaseY(zM: number): number {
  return 0.533 + 0.006 * zM;
}
const LEDGE_M = 0.006;

function flank(x: number, y: number, z: number): number {
  const ledge =
    LEDGE_M *
    ramp((creaseY(z) - y) / 0.02 + 0.5) *
    ramp((z + 0.94) / 0.25) *
    ramp((0.91 - z) / 0.25);
  const arch = flare(z) * ramp((flareTop(z) - y) / (2 * flareSoft(z)) + 0.5);
  return x - plan(z) - arch - ledge + sectionIn(y - shoulderY(z)) + sillIn(y) * sillGain(z);
}

/** 車頭：頭燈和水箱罩在後，保險桿像一塊檯面從下面伸出來；兩者底下一起往內收。 */
function nose(x: number, y: number, z: number): number {
  const tuck = chinTuck(y) * (1 + 0.6 * x * x);
  const lean = GRILLE_LEAN + (1 - GRILLE_LEAN) * ramp((x - 0.3) / 0.16);
  const upper = lampPlan(x) + tuck + lampLean(y) * lean - z;
  const lower = chinPlan(x) + tuck - z;
  const shelf = (y - CHIN_TOP_M + CHIN_RISE * lower) * 0.86;
  return softMin(upper, softMax(lower, shelf, 0.05), 0.03);
}

/** 車尾：尾燈那一面在前，保險桿的檯面在下。 */
function tail(x: number, y: number, z: number): number {
  const tuck = heelLean(y);
  const upper = z - tailPlan(x) + tailLean(y) + tuck;
  const lower = z - heelPlan(x) + tuck;
  const shelf = (y - HEEL_TOP_M + HEEL_RISE * lower) * 0.95;
  return softMin(upper, softMax(lower, shelf, 0.035), 0.04);
}

export const gtcoupeField: Field = (x, y, z) => {
  const front = z < 0;
  const xx = x * x;
  // 離車頭車尾還遠的地方不用算兩端。
  const end = Math.abs(z) < 1.45 ? -1 : front ? nose(x, y, z) : tail(x, y, z);
  const corner = front
    ? CHIN_CORNER_M + (LAMP_CORNER_M - CHIN_CORNER_M) * ramp((y - 0.5) / 0.2)
    : TAIL_CORNER_M;
  const fold = foldSlope(z) * softMax(0, x - foldAt(z), 0.022);
  const deck = (y - lid(z) + lidCrown(z) * xx + fold) * 0.95;
  const pane = front
    ? (screen(y) + SCREEN_BOW * xx - z) * 0.43
    : (z - rearScreen(y) + REAR_BOW * xx) * 0.4;
  const cabin = softMax(y - roof(z) + ROOF_CROWN * xx, pane, 0.05);
  // 圓角寬：下面是引擎蓋、行李廂蓋的肩膀，上面是窗柱，再上去是車頂邊。
  const edge = front ? BONNET_EDGE_M : BOOT_EDGE_M;
  const low = edge + (shoulder(z) - edge) * ramp((x - 0.42) / 0.26);
  const high = PILLAR_M + (ROOF_EDGE_M - PILLAR_M) * ramp((y - 1.155) / 0.12);
  const round = low + (high - low) * ramp((y - 0.965) / 0.1);
  return softMax(softMax(flank(x, y, z), end, corner), softMin(deck, cabin, 0.04), round);
};

/** 側裙最寬的那道稜：離中線多遠；高度整條一樣。 */
const skirtAt = fairCurve(
  [
    [-1.1, 0.859],
    [-0.9, 0.856],
    [-0.6, 0.853],
    [-0.3, 0.849],
    [0, 0.848],
    [0.3, 0.851],
    [0.6, 0.861],
    [0.8, 0.869],
    [1.1, 0.872],
  ],
  0.15,
);
export const SKIRT_Y_M = 0.262;
const SKIRT_LOW_M = 0.2095;

/**
 * 門檻的側裙：從門縫往外斜出來，照得到天空；過了最寬的稜再往下收回去。
 * 到前後輪拱時上面那一片轉成直的，下面收得少。和車門之間差一階，所以門檻用自己的曲面。
 */
export const gtcoupeSillField: Field = (x, y, z) => {
  const out = x - skirtAt(z);
  const face = 0.07 + 0.26 * ramp((z + 0.82) / 0.1) * ramp((0.9 - z) / 0.4);
  const under = 1 - 0.45 * ramp((Math.abs(z + 0.05) - 0.45) / 0.35);
  const top = 0.95 * (out + face * (y - SKIRT_Y_M));
  const low = 0.75 * (out - under * (y - SKIRT_Y_M));
  const skirt = softMax(softMax(top, low, 0.014), SKIRT_LOW_M - y, 0.012);
  return softMin(gtcoupeField(x, y, z), skirt, 0.012);
};

/** 門把後面手指伸進去的碗：中心、半寬、多深。 */
export const HANDLE_BOWL = { zM: 0.397, yM: 0.81, halfZM: 0.092, halfYM: 0.036, deepM: 0.017 } as const;

/** 門板：曲面加上那個碗。 */
export const gtcoupeDoorField: Field = (x, y, z) => {
  const { zM, yM, halfZM, halfYM, deepM } = HANDLE_BOWL;
  const reach = ((z - zM) / halfZM) ** 2 + ((y - yM) / halfYM) ** 2;
  return gtcoupeField(x, y, z) + (reach < 1 ? deepM * ramp(1.35 * (1 - reach)) : 0);
};

/** 行李廂蓋上那道橫的摺線：線下面縮進去一點，往下、往兩側慢慢回到原來的面。 */
export const LID_FOLD = { yM: 0.9015, edgeM: 0.008, deepM: 0.003, lowYM: 0.79, halfM: 0.34 } as const;

export const gtcoupeLidField: Field = (x, y, z) => {
  const field = gtcoupeField(x, y, z);
  const { yM, edgeM, deepM, lowYM, halfM } = LID_FOLD;
  if (z < 1.9 || y > yM || y < lowYM || x > halfM) {
    return field;
  }
  const inside = ramp((yM - y) / edgeM) * ramp((y - lowYM) / (yM - lowYM)) * ramp((halfM - x) / 0.07);
  return field + deepM * inside;
};
