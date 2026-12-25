// 敞篷雙座跑車的車身曲面（F < 0 在裡面），到腰線為止；擋風玻璃是另一片曲面。
// 數值是用五張照片一起解出鏡頭位置後量的；z = 0 在車身長的正中間。
import { cast, fairCurve, ramp, SIDE_VIEW, softMax, softMin, type Curve, type Field } from './surface';

/** 節點的位置一排、數值一排。 */
function curve(at: readonly number[], value: readonly number[], calmM: number): Curve {
  return fairCurve(
    at.map((t, i) => [t, value[i]!] as const),
    calmM,
  );
}

/** 半寬最大的高度、那裡的半寬、往上往下收多快。 */
const WIDEST_Y_M = 0.678;
const halfWidth = curve(
  [-1.8, -1.45, -1.1, -0.75, -0.4, 0, 0.4, 0.75, 1.1, 1.4, 1.7, 1.95],
  [0.837, 0.851, 0.852, 0.837, 0.851, 0.861, 0.882, 0.859, 0.815, 0.832, 0.772, 0.781],
  0.2,
);
const tuck = curve([-1.4, -0.42, 0.7, 1.4], [0.218, 0.134, 0.462, 0.006], 0.4);
/** 翼子板與後葉子板上緣：離中線 0.6 m 處的高度，以及往外多翹或多降。 */
const ridge = curve(
  [-1.9, -1.6, -1.3, -1, -0.6, -0.2, 0.3, 0.75, 1.1, 1.4, 1.65, 1.9],
  [0.66, 0.738, 0.777, 0.804, 0.825, 0.873, 0.903, 0.901, 0.903, 0.934, 0.914, 0.965],
  0.15,
);
const ridgeLift = curve(
  [-1.7, -1, -0.3, 0.5, 1.2, 1.8],
  [-0.185, -0.198, 0.008, 0.031, -0.904, -0.371],
  0.3,
);
const RIDGE_X2 = 0.3568;
/** 引擎蓋、行李廂蓋的中線與左右的弧度。 */
const bonnet = curve(
  [-2.05, -1.95, -1.85, -1.6, -1.3, -1, -0.78, -0.62, -0.45, -0.3],
  [0.597, 0.626, 0.648, 0.717, 0.783, 0.836, 0.87, 0.892, 0.93, 0.942],
  0.07,
);
const bonnetCrown = curve([-1.9, -1.3, -0.6], [0.044, 0.084, 0.166], 0.4);
const boot = curve([1.2, 1.4, 1.6, 1.8, 1.95], [0.968, 0.948, 0.939, 0.971, 1.041], 0.1);
const bootCrown = curve([1.35, 1.65, 1.95], [0.075, 0.166, 0.303], 0.4);
/** 翼子板轉到側面的圓角寬度；蓋子的邊離中線多遠。 */
const shoulder = curve(
  [-1.9, -1.4, -0.7, 0, 0.7, 1.4, 1.9],
  [0.068, 0.587, 0.369, 0.31, 0.571, 0.685, 0.494],
  0.3,
);
const lidEdge = curve(
  [-1.9, -1.5, -1.1, -0.6, 0.3, 1.1, 1.5, 1.95],
  [0.343, 0.48, 0.564, 0.627, 0.652, 0.627, 0.57, 0.473],
  0.15,
);
/** 車身的底：比鈑金的下緣低一點，下緣才還是直立的。 */
const UNDER_Y_M = 0.16;
/** 蓋子只有這兩段；起點和終點在座艙的開口裡面，車身上看不到斷掉的地方。 */
const BONNET_END_Z_M = -0.2;
const BOOT_START_Z_M = 1.05;

/** 輪拱：前後輪的中心、開口的半徑、離地多高。 */
export const ARCH = { frontZM: -1.26, rearZM: 1.14, hubYM: 0.317, frontM: 0.374, rearM: 0.354 } as const;
/** 輪拱的邊是一圈直立的窄面，寬 LIP_M。以下的角度由輪子的正上方算起，往車尾是正的。 */
export const LIP_M = 0.02;
/** 窄面離中線多遠。前面的到保險桿側面就沒有了。 */
const frontLip = curve(
  [-1.57, -1.3, -1.1, -0.785, -0.35, 0, 0.35, 0.785, 1.22, 1.57, 1.85],
  [0.832, 0.8395, 0.8445, 0.853, 0.865, 0.862, 0.858, 0.854, 0.84, 0.829, 0.82],
  0.2,
);
const rearLip = curve(
  [-1.85, -1.57, -1.22, -0.785, -0.35, 0, 0.35, 0.9, 1.22, 1.57, 1.85],
  [0.839, 0.838, 0.861, 0.874, 0.8747, 0.872, 0.87, 0.873, 0.866, 0.853, 0.82],
  0.2,
);
/** 前後保險桿：側面的半寬、下半往內收多少（高度 → 收）。 */
const noseWidth = curve([-1.95, -1.7, -1.45], [0.792, 0.826, 0.926], 0.2);
const noseTuck = curve([0.161, 0.281, 0.411, 0.531], [0.0381, 0.011, -0.004, 0.0101], 0.08);
const tailWidth = curve([1.45, 1.7, 2], [0.899, 0.856, 0.762], 0.2);
const tailTuck = curve([0.211, 0.331, 0.461, 0.591], [0.0694, 0.0429, 0.0077, -0.0036], 0.08);
/** 側面往內收：後輪後面的，和車角上的（車角一直到凹溝都是直的，最下面才收）。 */
const tailSideTuck = curve([0.211, 0.331, 0.461, 0.591], [0.1013, 0.0533, 0.0508, -0.0028], 0.08);
const tailCornerTuck = curve(
  [0.211, 0.25, 0.275, 0.3, 0.34, 0.461, 0.591],
  [0.13, 0.1, 0.055, 0.007, -0.014, -0.002, 0],
  0.04,
);

/** 門檻上那道凹線的高度（車門的下緣就在這裡）與它離中線多遠。 */
export const sillValley = curve(
  [-0.86, -0.74, -0.62, -0.45, -0.1, 0.25, 0.6, 0.85],
  [0.167, 0.232, 0.288, 0.293, 0.297, 0.309, 0.326, 0.342],
  0.07,
);
const sillWidth = curve([-0.85, -0.4, 0.1, 0.5, 0.65, 0.8], [0.802, 0.796, 0.805, 0.811, 0.809, 0.8], 0.2);

/** 引擎蓋、行李廂蓋與葉子板的交線離中線多遠：板縫就在這條凹線上。 */
export function lidSeamX(z: number): number {
  const [middle, crown] =
    z < 0 ? [bonnet(z), bonnetCrown(z)] : [boot(z), bootCrown(z)];
  return Math.sqrt((middle - ridge(z) - RIDGE_X2 * ridgeLift(z)) / (crown - ridgeLift(z)));
}

/** 車身的上半：葉子板、蓋子、車頭與車尾板。 */
export const upperBody: Field = (x, y, z) => {
  const front = z < 0;
  const q = x * x;
  const lean = y - WIDEST_Y_M;
  const side = x - halfWidth(z) + tuck(z) * lean * lean;
  let end: number;
  if (front) {
    // 0.51 m 以下直直下去，藏在保險桿裡面。
    const back = 0.144 * softMax(y - 0.511, 0, 0.05);
    end = (-z - 2.0517 + (0.716 - 0.305 * q) * q + back) / Math.hypot(1, 0.144);
  } else {
    const rise = y - 0.831;
    end = z - 1.9919 + 1.129 * rise * rise + 0.011 * q;
  }
  const wall = softMax(side, end, front ? 0.62 : 0.6);
  let top = y - ridge(z) + ridgeLift(z) * (q - RIDGE_X2);
  if (z < BONNET_END_Z_M || z > BOOT_START_Z_M) {
    const lid = front ? y - bonnet(z) + bonnetCrown(z) * q : y - boot(z) + bootCrown(z) * q;
    top = softMin(top, lid, 0.006);
  }
  // 蓋子的邊緣與葉子板的肩膀圓得不一樣，出了縫 10 cm 內換過去。
  const lidRound = front ? 0.185 : 0.498;
  const round = lidRound + (shoulder(z) - lidRound) * ramp((x - lidEdge(z)) / 0.1);
  return softMax(softMax(wall, top, round), UNDER_Y_M - y, 0.02);
};

/** 保險桿正面（含側面），以及上緣那道斜面。 */
const noseFace: Field = (x, y, z) => {
  const q = x * x;
  const tucked = noseTuck(y);
  return softMax(
    x - noseWidth(z) + 0.5 * tucked,
    -z - 2.06 + (0.444 - 0.284 * q) * q + tucked,
    0.6,
  );
};
/** 車尾保險桿下面一道橫的凹溝。上緣是一道稜：中間沿著車牌凹槽的下緣和斜角，往外到車角就沒有了。 */
const hollowTop = curve(
  [0, 0.1, 0.165, 0.2, 0.24, 0.31, 0.4, 0.53, 0.62, 0.68, 0.73, 0.78],
  [0.365, 0.365, 0.368, 0.398, 0.414, 0.418, 0.414, 0.404, 0.38, 0.35, 0.3, 0.24],
  0.03,
);
/** 溝的下緣又回到外面來：中間是兩支排氣管之間的橫片，兩旁是排氣管上面的拱，再往外是保險桿的下緣。 */
const hollowLow = curve(
  [0, 0.1, 0.2, 0.27, 0.32, 0.38, 0.45, 0.52, 0.575, 0.65, 0.75, 0.8],
  [0.29, 0.289, 0.287, 0.286, 0.292, 0.311, 0.322, 0.307, 0.279, 0.262, 0.25, 0.24],
  0.04,
);
/** 下緣比保險桿原來的面往裡多少：排氣管的拱沒有退，橫片和車角退兩三公分。 */
const hollowBack = curve(
  [0, 0.1, 0.2, 0.27, 0.34, 0.41, 0.5, 0.58, 0.69, 0.78],
  [0.031, 0.031, 0.031, 0.028, 0.012, 0.001, 0, 0.003, 0.024, 0.034],
  0.04,
);
const tailFace: Field = (x, y, z) => {
  const q = x * x;
  const height = Math.max(hollowTop(x) - hollowLow(x), 0.02);
  const share = 1 - softMax(1 - softMax(hollowTop(x) - y, 0, 0.03) / height, 0, 0.3);
  const sideTuck = tailSideTuck(y) + (tailCornerTuck(y) - tailSideTuck(y)) * ramp((z - 1.55) / 0.35);
  return softMax(
    x - tailWidth(z) + sideTuck,
    z - 2.0665 + (0.166 + 0.189 * q) * q + tailTuck(y) + (1.1 * height * (1 - share) + hollowBack(x)) * share,
    0.08,
  );
};
/** 正負號在凹溝的上緣變。 */
export const hollowEdge: Field = (x, y) => hollowTop(x) - y;

/** 保險桿上緣的斜面。車頭的在燈底下才寬；往中間變陡，貼著車頭往上收。再往車身裡就是平的，不會從引擎蓋冒出來。 */
function shelf(x: number, y: number, face: number, front: boolean): number {
  const q = x * x;
  const edge = front ? 0.4911 + (-0.0028 + 0.0825 * q) * q : 0.6089 + (-0.0606 - 0.0157 * q) * q;
  const slope = front ? 1.5 - 0.885 * ramp((x - 0.22) / 0.24) : 0.538;
  return (y - edge + Math.max(slope * face, -0.07)) / Math.hypot(1, slope);
}

export const bumperBody: Field = (x, y, z) => {
  const front = z < 0;
  const face = front ? noseFace(x, y, z) : tailFace(x, y, z);
  const rounded = softMax(face, shelf(x, y, face, front), front ? 0.0447 : 0.0714);
  return softMax(rounded, (front ? UNDER_Y_M : 0.21) - y, 0.04);
};

/** 正負號在保險桿和上面車身的凹線變。 */
export const bumperValley: Field = (x, y, z) => {
  const at = withoutArch(x, y, z);
  return upperBody(at, y, z) - bumperBody(at, y, z);
};

/** 正負號在保險桿正面與上緣斜面交接的地方變。 */
export const shelfEdge: Field = (x, y, z) => {
  const at = withoutArch(x, y, z);
  const face = z < 0 ? noseFace(at, y, z) : tailFace(at, y, z);
  return shelf(at, y, face, z < 0) - face;
};

/** 門板的下緣往內折到凹線。 */
function doorFold(x: number, y: number, z: number): number {
  return (sillValley(z) - y + x - sillWidth(z)) * Math.SQRT1_2;
}
/** 凹線下面的門檻，下緣再往內圓進去；往上只伸到凹線上面 5 cm，藏在門板裡。 */
function sill(x: number, y: number, z: number): number {
  const below = sillValley(z) - y;
  return Math.max(softMax(x - sillWidth(z) - 0.0163 * below, UNDER_Y_M - y, 0.03), -below - 0.05);
}
/** 正負號在門檻的凹線變。 */
export const sillCrease: Field = (x, y, z) => {
  const at = withoutArch(x, y, z);
  return doorFold(at, y, z) - at + sillWidth(z);
};

/** 沒有輪拱的車身。 */
function plainBody(x: number, y: number, z: number): number {
  const end = Math.abs(z);
  const upper = upperBody(x, y, z);
  if (end > 1.35) {
    // 車頭中間兩片幾乎相切，慢慢換過去；車尾是一道俐落的凹線。
    return softMin(upper, bumperBody(x, y, z), z < 0 ? 0.012 : 0.004);
  }
  return end < 1.1
    ? softMin(softMax(upper, doorFold(x, y, z), 0.02), sill(x, y, z), 0.004)
    : upper;
}

const archAt = (z: number): readonly [axleZM: number, radiusM: number] =>
  z < 0 ? [ARCH.frontZM, ARCH.frontM] : [ARCH.rearZM, ARCH.rearM];

/** 輪拱旁邊的車身要鼓出多少，才剛好在窄面的外緣接上窄面（角度 → 公尺）：量那裡原來的車身還差多少。 */
function archPush(z: number, lip: Curve, shareAt: Curve): Curve {
  const [axleZ, radius] = archAt(z);
  const ray = new Float64Array(6);
  const knots = Array.from({ length: 75 }, (_, i) => {
    const angle = -1.85 + i * 0.05;
    const away = radius + LIP_M;
    SIDE_VIEW.ray(axleZ + away * Math.sin(angle), ARCH.hubYM + away * Math.cos(angle), ray);
    const x = ray[0]! + ray[3]! * cast(plainBody, ray, SIDE_VIEW.reachM);
    return [angle, (lip(angle) - x) * shareAt(angle)] as const;
  });
  return fairCurve(knots, 0.02);
}
// 前保險桿的側面本來就順，那裡不鼓。
const frontPush = archPush(-1, frontLip, (angle) => ramp((angle + 1.2) / 0.2));
const rearPush = archPush(1, rearLip, () => 1);

/** 離輪拱的窄面多遠（在窄面裡是負的），以及在輪子的哪個方向。 */
function fromArch(y: number, z: number): readonly [beyondM: number, angle: number] {
  const [axleZ, radius] = archAt(z);
  const [along, up] = [z - axleZ, y - ARCH.hubYM];
  return [Math.hypot(along, up) - radius - LIP_M, Math.atan2(along, up)];
}

/** 輪拱旁邊鼓出來的車身：同一點在沒有輪拱的車身上離中線多遠。往外幾公分內回到原來的面。 */
function withoutArch(x: number, y: number, z: number): number {
  const [beyond, angle] = fromArch(y, z);
  const near = softMax(1 - beyond / (z < 0 ? 0.07 : 0.13), 0, 0.5);
  return near === 0 ? x : x - near * (z < 0 ? frontPush(angle) : rearPush(angle));
}

/** 整個車身（右半邊）：輪拱旁邊鼓出來，到開口的邊上再被直立的窄面切平。 */
export const softtopField: Field = (x, y, z) => {
  const body = plainBody(withoutArch(x, y, z), y, z);
  const [beyond, angle] = fromArch(y, z);
  const lip = z < 0 ? frontLip(angle) : rearLip(angle);
  return softMax(body, x - lip - Math.max(beyond, 0), 0.004);
};

/** 擋風玻璃的外表面：往後躺，左右兩邊往後彎，越低彎得越多。 */
export function windscreenZ(x: number, y: number): number {
  const rise = y - 0.896;
  return -0.578 + 1.66 * rise + (0.636 - 1.06 * rise) * x * x;
}
/** 同一片面寫成場（前面是外面）；乘上斜度，沉多深才是公尺。 */
export const windscreenField: Field = (x, y, z) => 0.516 * (windscreenZ(x, y) - z);

/** 座艙開口的邊（右半邊，貼在車身上）：由擋風玻璃框的腳沿著門頂往後，繞到中線；[x, z]。 */
export const RIM: readonly (readonly [number, number])[] = [
  [0.728, -0.302],
  [0.727, -0.02],
  [0.733, 0.2],
  [0.731, 0.45],
  [0.728, 0.7],
  [0.724, 0.85],
  [0.707, 1.02],
  [0.638, 1.188],
  [0.495, 1.295],
  [0.32, 1.331],
  [0.155, 1.348],
  [0, 1.353],
];

/**
 * 擋風玻璃框，由上緣的中線往下到車身裡。front 是前緣，貼在玻璃面上（[x, y]）；
 * rear 是後緣（[x, y, z]）：兩條線之間就是框的外側面。
 */
export const FRAME = {
  front: [
    [0, 1.2414],
    [0.219, 1.2365],
    [0.378, 1.2255],
    [0.463, 1.207],
    [0.523, 1.174],
    [0.5515, 1.136],
    [0.576, 1.076],
    [0.6, 1.011],
    [0.63, 0.941],
    [0.668, 0.866],
    [0.7, 0.81],
  ],
  rear: [
    [0, 1.2394, 0.078],
    [0.219, 1.2345, 0.082],
    [0.398, 1.2215, 0.09],
    [0.508, 1.204, 0.098],
    [0.575, 1.173, 0.085],
    [0.605, 1.131, 0.045],
    [0.629, 1.071, -0.034],
    [0.651, 1.011, -0.108],
    [0.685, 0.941, -0.183],
    [0.73, 0.866, -0.25],
    [0.745, 0.79, -0.285],
  ],
} as const;

/** 座椅後面的防滾圈（右邊那個）：外緣是超橢圓的拱（頂點、半寬、拱高、次方），往後倒一點；管子的斷面是橢圓（拱面上、前後的半徑）。 */
export const HOOP = {
  xM: 0.348,
  topYM: 1.13,
  topZM: 0.886,
  halfWidthM: 0.152,
  riseM: 0.162,
  power: 1.76,
  leanRad: 0.0345,
  tubeM: [0.0373, 0.054],
} as const;
