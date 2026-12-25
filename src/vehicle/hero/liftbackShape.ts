// 三門掀背車的車身曲面（F < 0 在裡面）。數值是用六張照片一起解出鏡頭位置後量的；z = 0 在車身長的正中間。
import { fairCurve, ramp, softMax, softMin, type Field } from './surface';

/** 半寬（腰線的高度）。 */
const halfWidth = fairCurve(
  [
    [-2.05, 0.672],
    [-1.822, 0.712],
    [-1.6, 0.745],
    [-1.27, 0.773],
    [-0.99, 0.787],
    [-0.74, 0.794],
    [0, 0.801],
    [0.59, 0.803],
    [0.88, 0.803],
    [1.36, 0.796],
    [1.6, 0.78],
    [1.88, 0.755],
    [2, 0.742],
  ],
  0.3,
);
/** 引擎蓋的中線。 */
const bonnet = fairCurve(
  [
    [-2.08, 0.615],
    [-2.04, 0.645],
    [-1.95, 0.703],
    [-1.87, 0.742],
    [-1.645, 0.803],
    [-1.28, 0.87],
    [-1.045, 0.904],
    [-0.8, 0.928],
    [-0.5, 0.94],
  ],
  0.09,
);
/** 車頂到後擋下緣的中線。 */
const roof = fairCurve(
  [
    [-0.25, 1.302],
    [-0.1, 1.318],
    [0.15, 1.332],
    [0.42, 1.332],
    [0.76, 1.315],
    [0.96, 1.278],
    [1.09, 1.238],
    [1.29, 1.168],
    [1.48, 1.093],
    [1.72, 0.997],
    [1.9, 0.924],
  ],
  0.14,
);
/** 尾板的後緣：由上往下。 */
const tail = fairCurve(
  [
    [0.4, 1.985],
    [0.58, 1.996],
    [0.66, 1.993],
    [0.76, 1.985],
    [0.8, 1.976],
    [0.86, 1.958],
    [0.92, 1.934],
    [0.96, 1.914],
    [1, 1.892],
  ],
  0.06,
);
/** 玻璃屋在窗台高度的半寬、往上收多少、窗台線隨引擎蓋往前降多少。 */
const waist = fairCurve(
  [
    [-2, 0.655],
    [-1.6, 0.7],
    [-1.2, 0.717],
    [-0.63, 0.727],
    [-0.1, 0.738],
    [0.47, 0.745],
    [1, 0.742],
    [1.55, 0.731],
    [2, 0.715],
  ],
  0.25,
);
const tumble = fairCurve(
  [
    [-2, 0.5],
    [-0.7, 0.43],
    [-0.1, 0.45],
    [0.5, 0.49],
    [1, 0.47],
    [1.6, 0.44],
    [2, 0.42],
  ],
  0.4,
);
/** 側面和頂面交接的圓角寬。 */
const shoulder = fairCurve(
  [
    [-2.05, 0.05],
    [-1.6, 0.08],
    [-0.95, 0.09],
    [-0.55, 0.045],
    [-0.15, 0.06],
    [0.5, 0.075],
    [1.55, 0.075],
    [1.8, 0.1],
    [1.95, 0.1],
  ],
  0.15,
);

const BELT_M = 0.862;

/** 側面腰線的高度：往車尾微微上揚。 */
export function creaseY(zM: number): number {
  return 0.609 + 0.008 * zM;
}

/** 輪拱的中心：[軸的 z, 高度]；輪弧外圈的半徑。 */
export const ARCHES = [
  [-1.268, 0.29],
  [1.131, 0.29],
] as const;
export const ARCH_FOLD_M = 0.392;
/** 腰線下面的鈑金往外凸一階：凸多少、在多高的範圍內斜出去。 */
const SHELF_M = 0.007;
const SHELF_RISE_M = 0.03;

/** 離腰線多高；腰線遇到輪拱就從外圈繞過去。 */
function overCrease(y: number, z: number): number {
  const [arch, hubY] = ARCHES[z < 0 ? 0 : 1];
  return softMin(y - creaseY(z), Math.hypot(z - arch, y - hubY) - ARCH_FOLD_M, 0.08);
}

/** 腰線那一階的幾條等高線（側面的 [z, y]）：三角形沿著它們排。 */
export function creaseLines(fromZM: number, toZM: number): (readonly [number, number])[][] {
  const steps = Math.ceil((toZM - fromZM) / 0.04);
  return [0, 0.22, 0.41, 0.59, 0.78, 1].map((share) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const z = fromZM + ((toZM - fromZM) * i) / steps;
      let [low, high] = [creaseY(z) - 0.02, creaseY(z) + 0.15];
      for (let k = 0; k < 20; k += 1) {
        const middle = (low + high) / 2;
        [low, high] = overCrease(middle, z) < share * SHELF_RISE_M ? [middle, high] : [low, middle];
      }
      return [z, low] as const;
    }),
  );
}

/** 側面：腰線以下收進門檻、以上慢慢內傾，過了窗台接上側窗的斜度。 */
function flank(x: number, y: number, z: number): number {
  const up = y - creaseY(z);
  const under = Math.max(0, -0.1 - up);
  const lower =
    x -
    halfWidth(z) +
    softMax(0.075 * up + 0.2 * up * up * Math.sign(up), 0.9 * under * under, 0.008) +
    SHELF_M * ramp(overCrease(y, z) / SHELF_RISE_M);
  const above = y - BELT_M + Math.max(bonnet(-0.7) - bonnet(Math.min(z, -0.7)), 0);
  const s = above / 0.404;
  const upper = (x - waist(z) + tumble(z) * above - 0.032 * s * (1 - s)) * 0.91;
  return softMax(lower, upper, 0.035);
}

/** 引擎蓋上那道摺線離中線多遠。 */
export function bonnetFoldX(zM: number): number {
  return 0.347 - 0.104 * (zM + 0.988);
}

/** 引擎蓋往兩側降多少：中間平、兩道淺淺的摺線以外才斜下去；摺線到跳燈前面淡掉。 */
function bonnetCrown(x: number, z: number): number {
  const creased = 0.045 * x * x + softMax(0, 0.035 * (x - bonnetFoldX(z)), 0.0006);
  const fade = ramp((z + 1.95) / 0.3);
  return 0.07 * x * x * (1 - fade) + creased * fade;
}

export const liftbackField: Field = (x, y, z) => {
  const side = flank(x, y, z);
  const xx = x * x;
  let top: number;
  if (z < 0.2) {
    const screen = (y - 0.9 - (z + 0.762 - 0.195 * xx) * 0.652) * 0.84;
    const cabin = softMax(screen, y - roof(z) + 0.11 * xx, 0.05);
    top = softMin(y - bonnet(z) + bonnetCrown(x, z), cabin, 0.02);
  } else {
    top = y - roof(z) + 0.11 * xx;
    if (z > 1.3) {
      top = softMin(top, y - 0.988 + 0.17 * (z - 1.784) + 0.09 * xx, 0.03);
    }
  }
  const end =
    z < 0 ? -2.045 + 0.1 * xx + 0.27 * (y - 0.585) - z : z - tail(y) + 0.035 * xx;
  return softMax(softMax(side, end, 0.16), top, shoulder(z));
};

/** 前後保險桿在側面的半寬。 */
const frontBumperSide = fairCurve(
  [
    [-2.1, 0.716],
    [-1.96, 0.73],
    [-1.88, 0.738],
    [-1.77, 0.754],
    [-1.54, 0.796],
    [-1.4, 0.812],
  ],
  0.15,
);
const rearBumperSide = fairCurve(
  [
    [1.3, 0.807],
    [1.45, 0.806],
    [1.7, 0.798],
    [1.9, 0.784],
    [2.1, 0.764],
  ],
  0.15,
);
/** 下半截往車底收進去多少：車頭、車尾從 0.45 m 高開始，車尾收得比較急。 */
const frontLean = (yM: number): number => 0.118 * ramp((0.45 - yM) / 0.2);
const rearLean = (yM: number): number => 0.11 * ramp((0.45 - yM) / 0.165);

/** 後保險桿往車頭微微下斜。 */
export const REAR_BUMPER_RISE = 0.027;
/** 保險桿靠輪拱的那一端跟著輪弧隆起：高多少、在多寬的範圍內升上去。 */
const ARCH_LIP_M = 0.0095;
const ARCH_LIP_RISE_M = 0.034;

/**
 * 保險桿的一截：俯視的外框（最前、最後剛好是車長的一半）加上往下收的側影、斜的頂面。
 * proudM 比外框再凸多少，topYM 是頂面碰到正面的高度，slope 是頂面多斜，roundM 是那道稜有多圓。
 */
function bumper(
  towards: 1 | -1,
  halfLengthM: number,
  proudM: number,
  topYM: number,
  slope: number,
  roundM: number,
): Field {
  const front = towards < 0;
  const side = front ? frontBumperSide : rearBumperSide;
  const lean = front ? frontLean : rearLean;
  const crown = front ? 0.05 : 0.035;
  const corner = front ? 0.26 : 0.37;
  const rise = front ? 0 : REAR_BUMPER_RISE;
  const [arch, hubY] = ARCHES[front ? 0 : 1];
  return (x, y, z) => {
    const up = y - rise * (z - halfLengthM);
    const under = lean(up);
    const lip = (ARCH_FOLD_M - Math.hypot(z - arch, y - hubY)) / ARCH_LIP_RISE_M;
    const face =
      softMax(
        x - side(z) + 0.5 * under,
        towards * z - halfLengthM + crown * x * x + under,
        corner,
      ) -
      proudM -
      ARCH_LIP_M * ramp(lip);
    return softMax(face, up - topYM + slope * face, roundM);
  };
}

type BumperPart = 'frontLedge' | 'frontStrip' | 'frontCover' | 'rearStrip' | 'rearCover';

/** 前保險桿上面的膠條、同色的飾帶、下面的黑色本體；後保險桿的飾帶、本體。 */
export function liftbackBumpers(halfLengthM: number): Readonly<Record<BumperPart, Field>> {
  return {
    frontLedge: bumper(-1, halfLengthM, 0, 0.572, 0.18, 0.022),
    frontStrip: bumper(-1, halfLengthM, -0.005, 0.7, 0, 0.02),
    frontCover: bumper(-1, halfLengthM, -0.008, 0.7, 0, 0.02),
    rearStrip: bumper(1, halfLengthM, 0, 0.545, 0.13, 0.03),
    rearCover: bumper(1, halfLengthM, -0.005, 0.7, 0, 0.02),
  };
}
