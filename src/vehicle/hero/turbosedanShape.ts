// 四門渦輪房車的車身曲面（F < 0 在裡面）。數值是用四張照片一起解出鏡頭位置後量的；z = 0 在車身長的正中間。
import { fairCurve, ramp, softMax, softMin, type Field } from './surface';

/** 側面兩條腰線之間的半寬（不含輪拱）。 */
const halfWidth = fairCurve(
  [
    [-2, 0.7697],
    [-1.6, 0.8045],
    [-1.1, 0.8309],
    [0.1, 0.8535],
    [1.3, 0.8507],
    [1.65, 0.8434],
    [1.9, 0.8265],
    [2.1, 0.7907],
  ],
  0.35,
);
/** 肩線：引擎蓋邊 → 窗台 → 行李廂邊。高度與離中線多遠。 */
const beltY = fairCurve(
  [
    [-1.95, 0.6793],
    [-1.65, 0.7816],
    [-1.3, 0.845],
    [-0.95, 0.8641],
    [-0.5, 0.8701],
    [0, 0.8889],
    [0.5, 0.9169],
    [1, 0.9404],
    [1.5, 0.9553],
    [2.05, 0.9637],
  ],
  0.3,
);
const beltX = fairCurve(
  [
    [-1.95, 0.7166],
    [-1.65, 0.7074],
    [-1.3, 0.7157],
    [-0.95, 0.7374],
    [-0.5, 0.7659],
    [0, 0.7821],
    [0.5, 0.7794],
    [1, 0.7634],
    [1.5, 0.7421],
    [2.05, 0.7184],
  ],
  0.3,
);
/** 肩線這道轉折多圓：車門上很利，到了前葉子板和後車柱腳是大圓弧。 */
const beltRound = fairCurve(
  [
    [-1.8, 0.13972],
    [-1.3, 0.09611],
    [-0.9, 0.05383],
    [-0.5, 0.01473],
    [0.9, 0.02935],
    [1.3, 0.11333],
    [1.7, 0.16388],
  ],
  0.2,
);
/** 上腰線（門把下緣）多圓；在前輪眉那一段摺線會消失。 */
const ridgeRound = fairCurve(
  [
    [-1.8, 0.04],
    [-1.6, 0.05],
    [-1.3, 0.12],
    [-1, 0.05],
    [-0.75, 0.02],
    [-0.5, 0.016],
    [1.5, 0.016],
    [2, 0.03],
  ],
  0.15,
);
/** 玻璃屋往上收多少。 */
const tumble = fairCurve(
  [
    [-0.6, 0.3154],
    [0, 0.3654],
    [0.6, 0.3753],
    [1.2, 0.3497],
    [1.8, 0.292],
  ],
  0.5,
);
/** 引擎蓋的中線、往兩側降多少。 */
const bonnet = fairCurve(
  [
    [-2.12, 0.6647],
    [-2, 0.7333],
    [-1.85, 0.7929],
    [-1.65, 0.8441],
    [-1.4, 0.8858],
    [-1.2, 0.9041],
    [-1, 0.9042],
    [-0.8, 0.8826],
  ],
  0.12,
);
const bonnetCrown = fairCurve(
  [
    [-2.1, 0.1582],
    [-1.5, 0.1248],
    [-0.9, 0.0618],
  ],
  0.6,
);
/** 車頂到後擋下緣的中線。 */
const roof = fairCurve(
  [
    [-0.3, 1.2935],
    [-0.1, 1.363],
    [0.15, 1.3983],
    [0.4, 1.4014],
    [0.65, 1.3953],
    [0.85, 1.3895],
    [1, 1.3743],
    [1.15, 1.3249],
    [1.3, 1.2405],
    [1.5, 1.1103],
    [1.7, 0.9759],
  ],
  0.12,
);
const roofCrown = fairCurve(
  [
    [-0.3, 0.1436],
    [0.4, 0.0934],
    [1, 0.114],
    [1.6, 0.1931],
  ],
  0.5,
);
/** 行李廂蓋的中線。 */
const deck = fairCurve(
  [
    [1.45, 1.0165],
    [1.65, 1.007],
    [1.85, 1.0025],
    [2.08, 1.006],
  ],
  0.3,
);
/** 頂面和側面交接的圓角寬。 */
const topRound = fairCurve(
  [
    [-2, 0.05336],
    [-1.5, 0.0747],
    [-0.95, 0.05916],
    [-0.5, 0.0603],
    [0, 0.09391],
    [0.8, 0.1172],
    [1.3, 0.09631],
    [1.7, 0.0743],
    [2.05, 0.0503],
  ],
  0.25,
);
/** 頭燈那一面：由下往上往後倒；俯視往兩側退多少（橫軸是 x²，中線才不會有折痕）。 */
const lampLean = fairCurve(
  [
    [0.5, -2.1324],
    [0.58, -2.097],
    [0.68, -2.052],
    [0.76, -2.0154],
  ],
  0.2,
);
const lampBow = fairCurve(
  [
    [0, 0.0081],
    [0.12, 0.0424],
    [0.27, 0.0734],
    [0.42, 0.0915],
    [0.56, 0.0974],
    [0.7, 0.0935],
  ],
  0.25,
);
/** 尾板：由下往上；俯視往兩側退多少。 */
export const tail = fairCurve(
  [
    [0.4, 2.0908],
    [0.64, 2.1501],
    [0.76, 2.1626],
    [0.88, 2.164],
    [0.96, 2.1595],
    [1.02, 2.1538],
  ],
  0.12,
);
export const tailBow = fairCurve(
  [
    [0, 0.0081],
    [0.12, 0.0309],
    [0.27, 0.0563],
    [0.42, 0.0782],
    [0.56, 0.0957],
    [0.7, 0.1108],
  ],
  0.25,
);
/** 前保險桿在側面的半寬、俯視往兩側退多少。 */
const frontBumperSide = fairCurve(
  [
    [-2.1, 0.8197],
    [-1.95, 0.824],
    [-1.8, 0.8372],
    [-1.65, 0.8592],
    [-1.5, 0.8904],
    [-1.3, 0.9465],
  ],
  0.2,
);
const frontBumperBow = fairCurve(
  [
    [0, -0.0074],
    [0.12, 0.0331],
    [0.27, 0.0661],
    [0.42, 0.0766],
    [0.56, 0.0627],
    [0.7, 0.0235],
  ],
  0.25,
);
/** 保險桿正面的側影：比最前（最後）的地方縮進去多少。 */
const frontBumperLean = fairCurve(
  [
    [0.18, 0.0696],
    [0.3, 0.0074],
    [0.42, -0.0127],
    [0.5, -0.0027],
    [0.58, 0.0263],
  ],
  0.12,
);
const rearBumperLean = fairCurve(
  [
    [0.2, 0.0583],
    [0.32, 0.0357],
    [0.44, 0.0155],
    [0.54, 0.001],
    [0.64, -0.0107],
  ],
  0.12,
);
/** 上腰線到肩線是一道往外鼓的弧：1 = 平的（摺線最利），0 = 和車門相切（沒有摺線）。 */
const shoulderFlat = fairCurve(
  [
    [-1.6, 0.9273],
    [-0.9, 0.3875],
    [0, 0.0265],
    [0.9, 0.1322],
    [1.8, 0.7805],
  ],
  0.8,
);
/** 下腰線以下往門檻收進去多少。 */
const tuck = fairCurve(
  [
    [0.15, 0.0407],
    [0.32, 0.0239],
    [0.46, 0.0085],
    [0.6, -0.0036],
    [0.72, -0.0036],
    [0.84, 0.0116],
  ],
  0.15,
);
/** 輪眉外緣離輪心多遠（橫軸是角度，車尾那側的水平線是 0，往上往前增加）：前輪是鈑金鼓出來的，後輪是外加一圈。 */
const frontReach = fairCurve(
  [
    [0, 0.4371],
    [0.8, 0.4515],
    [1.6, 0.4683],
    [2.3, 0.4802],
    [2.6, 0.4822],
    [3.2, 0.4676],
  ],
  0.4,
);
const flareReach = fairCurve(
  [
    [0, 0.652],
    [0.6, 0.493],
    [1.2, 0.4223],
    [1.7, 0.4209],
    [2.2, 0.4449],
    [2.8, 0.4676],
    [3.2, 0.4726],
  ],
  0.5,
);

const FRONT_AXLE_M = -1.266;
const REAR_AXLE_M = 1.2425;
const HUB_M = 0.31;

/** 下腰線、上腰線（門把下緣）的高度：往車尾微微上揚。 */
export const creaseY = fairCurve(
  [
    [-0.9, 0.5584],
    [0, 0.5783],
    [0.9, 0.5937],
  ],
  1,
);
export const ridgeY = fairCurve(
  [
    [-1.7, 0.6805],
    [-1.3, 0.7019],
    [-0.8, 0.7291],
    [0, 0.7684],
    [1, 0.8023],
    [1.9, 0.8143],
  ],
  0.5,
);

const FLARE_X_M = 0.8742;
const FLARE_FULL_M = 0.372;
const REAR_FLARE_M = 0.0168;
const SHELF_M = 0.005;

/** 後輪眉外緣往裡 insideM 的一點（側面座標）；angle 同 flareReach。 */
export function flareEdge(angle: number, insideM: number): readonly [z: number, y: number] {
  const reach = flareReach(angle) - insideM;
  return [REAR_AXLE_M + reach * Math.cos(angle), HUB_M + reach * Math.sin(angle)];
}

/** 前輪眉的坡上的一點（側面座標）；share 0 是外緣、1 是坡頂；angle 同 frontReach。 */
export function frontFlareEdge(angle: number, share: number): readonly [z: number, y: number] {
  const reach = frontReach(angle);
  const away = reach - share * (reach - FLARE_FULL_M);
  return [FRONT_AXLE_M + away * Math.cos(angle), HUB_M + away * Math.sin(angle)];
}

/** 輪眉加在整片側面上（flank < 0 在裡面）。 */
function flared(flank: number, x: number, y: number, z: number): number {
  const front = z < 0;
  const dz = z - (front ? FRONT_AXLE_M : REAR_AXLE_M);
  const dy = y - HUB_M;
  const away = Math.hypot(dz, dy);
  // 角度的斷點放在正下方（車底），看不到。
  const angle = Math.PI / 2 - Math.atan2(dz, dy);
  if (!front) return flank - REAR_FLARE_M * ramp((flareReach(angle) - away) / 0.04);
  // 前輪眉的外面是一片直立的平面，不管葉子板往車頭收了多少；從外緣慢慢長到輪拱邊才全高。
  const face = x - FLARE_X_M + 0.1 * (y - 0.6) ** 2;
  const reach = frontReach(angle);
  return flank + (face - flank) * ramp((reach - away) / (reach - FLARE_FULL_M));
}

/** 側面：兩條腰線之間接近垂直，以下收進門檻，以上斜到肩線，再接側窗與車柱。 */
function flank(x: number, y: number, z: number): number {
  const wide = halfWidth(z);
  // 下腰線只在兩個輪眉之間。
  const shelf =
    SHELF_M * ramp((creaseY(z) - y) / 0.025) * ramp((z + 0.88) / 0.06) * ramp((0.93 - z) / 0.06);
  const door = x - wide + tuck(y) - shelf;
  const lean = tumble(z);
  const above = y - beltY(z);
  const tall = Math.max(beltY(z) - ridgeY(z), 0.03);
  const inset = wide - tuck(ridgeY(z)) - beltX(z);
  const below = softMin(above, 0, beltRound(z));
  const down = -below / tall;
  const past = Math.max(down - 1, 0);
  const full = (1 - shoulderFlat(z)) * inset * (down * (1 - down) + past * past);
  const upper = Math.max(above, 0);
  const shoulder =
    x - beltX(z) + lean * above + (inset / tall - lean) * below - full + 0.3 * upper * upper;
  return flared(softMax(door, shoulder * 0.9, ridgeRound(z)), x, y, z);
}

/** 引擎蓋中間隆起一塊，兩側的摺線從水箱罩往擋風玻璃收，到玻璃前面就平了。 */
const bulgeRise = fairCurve(
  [
    [-2.05, 0.0195],
    [-1.6, 0.025],
    [-1.1, 0.0042],
  ],
  0.6,
);
const bulge = (z: number): number => softMax(bulgeRise(z), 0, 0.004);
export const bulgeX = fairCurve(
  [
    [-2.1, 0.3411],
    [-1.6, 0.4492],
    [-1, 0.5304],
  ],
  0.6,
);

/** 擋風玻璃那一面在 1.342 m 高的地方離車身中心多遠。 */
const SCREEN_M = 0.297;
/** 摺線以外的引擎蓋往葉子板多降一些。 */
const BONNET_FALL = -0.5062;

function roofs(x: number, y: number, z: number): number {
  const xx = x * x;
  const cabin = y - roof(z) + roofCrown(z) * xx;
  if (z < 0.2) {
    const screen = (y - 1.342 - (z + SCREEN_M) * 0.622 + 0.24 * xx) * 0.85;
    const outer = Math.max(x - bulgeX(z), 0);
    const lid =
      y -
      bonnet(z) +
      bonnetCrown(z) * xx +
      BONNET_FALL * outer * outer +
      bulge(z) * ramp((x - bulgeX(z)) / 0.022 + 0.5);
    return softMin(lid, softMax(screen, cabin, 0.06), 0.02);
  }
  return z < 1.2 ? cabin : softMin(cabin, y - deck(z) + (0.07 * z - 0.086) * xx, 0.04);
}

/** 俯視是圓角方盒的一截保險桿，頂面和正面的那道稜是圓的。 */
const FRONT_CORNER_M = 0.517;
const REAR_CORNER_M = 0.2815;
const REAR_BUMPER_CORNER_M = 0.232;
/** 後保險桿比車身凸出一圈；肩線，和它上面那道斜面接到車身的高度。 */
const LEDGE_M = 0.0306;
const REAR_EDGE_M = 0.5989;
const REAR_FOOT_M = 0.634;
/** 前保險桿正面在中線上的位置；再往前的是另外裝上去的下唇。 */
const NOSE_M = 2.1533;
/** 前保險桿的肩線：中間低、兩側高（到葉子板那裡和頭燈下緣同高）。 */
const EDGE_M = 0.4894;
const EDGE_RISE = 0.085;
const LAMP_FOOT_M = 0.566;
const SHELF_DEPTH_M = 0.07;
/** 前、後保險桿俯視的外框，整圈再往裡縮 insideM（前保險桿的側面縮得少一點）。下唇也照這個外框做。 */
export function frontPlan(x: number, z: number, insideM: number): number {
  return softMax(
    x - frontBumperSide(z) + 0.6 * insideM,
    frontBumperBow(x * x) - NOSE_M + insideM - z,
    FRONT_CORNER_M,
  );
}
export function rearPlan(x: number, z: number, insideM: number): number {
  const behind = z - tail(REAR_FOOT_M) + tailBow(x * x);
  return softMax(x - halfWidth(z), behind, REAR_BUMPER_CORNER_M) - LEDGE_M + insideM;
}
const frontBumper: Field = (x, y, z) => {
  const face = frontPlan(x, z, frontBumperLean(y));
  // 肩線後面是一塊斜斜的平台，接到頭燈下緣（再裡面埋在車身裡）。
  const edge = EDGE_M + EDGE_RISE * x * x;
  const top = y - edge - (LAMP_FOOT_M - edge) * Math.min(-face / SHELF_DEPTH_M, 1);
  // 往後只到輪拱裡，不要從車門底下透出來。
  return Math.max(softMax(face, top * 0.85, 0.025), z - FRONT_AXLE_M);
};
const rearBumper: Field = (x, y, z) => {
  const face = rearPlan(x, z, rearBumperLean(y));
  const top = y - REAR_EDGE_M - (REAR_FOOT_M - REAR_EDGE_M) * Math.min(-face / 0.04, 1);
  return Math.max(softMax(face, top * 0.8, 0.03), REAR_AXLE_M - z);
};
/** 水箱罩那一塊比兩側的頭燈往前凸：頭燈內緣到稜線是一塊斜面，稜線越往下越靠中間。 */
const SNOUT_M = 0.0332;
const SNOUT_FOOT_M = 0.505;
function snout(x: number, y: number): number {
  const inside = 0.36 - 0.1 * (0.66 - y) - x;
  return softMin(softMax(inside * 0.8, 0, 0.008), SNOUT_M, 0.008);
}

/** 頭燈、水箱罩（z < 0）和尾板；在保險桿後面收進去，才不會從下面露出來。 */
function ends(x: number, y: number, z: number): number {
  const xx = x * x;
  return z < 0
    ? lampLean(y) + lampBow(xx) - snout(x, y) + 2.5 * softMax(SNOUT_FOOT_M - y, 0, 0.02) - z
    : z - tail(y) + tailBow(xx) + softMax(0.5 - y, 0, 0.05);
}

export const turbosedanField: Field = (x, y, z) => {
  const corner = z < 0 ? FRONT_CORNER_M : REAR_CORNER_M;
  const around = softMax(flank(x, y, z), ends(x, y, z), corner);
  const shell = softMax(around, roofs(x, y, z), topRound(z));
  return z < 0
    ? softMin(shell, frontBumper(x, y, z), 0.015)
    : softMin(shell, rearBumper(x, y, z), 0.012);
};
