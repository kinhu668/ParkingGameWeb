// 水平對臥四門房車的板縫、窗框、燈的外框：照片上量的線，相鄰的板子共用同一條。只有右半邊。
import { flareEdge } from './boxersedanShape';
import type { Point } from './bucket';
import type { FlatKnot, Loop, Skin, SurfaceLine } from './panels';
import {
  acrossWay,
  cornerWay,
  FRONT_VIEW,
  SIDE_VIEW,
  TOP_VIEW,
  wallChart,
  wrapChart,
  type Chart,
  type SurfacePoint,
} from './surface';

/**
 * 側面捲到車頂，也繞過車尾的角：後軸後面的射線從中線像扇子一樣散開。
 * 扇子的中心往左偏一點點，車頂中線上的點才算在側面這一段。
 */
const TAIL_FAN = cornerWay(1, { xM: -1e-7, zM: 1.6 }, 0.8);
export const GIRTH = wrapChart(TAIL_FAN, 0.25, 0.6, 0.5);
export const TAIL_WALL = wallChart(TAIL_FAN, 0.5);
/**
 * 車頭捲到引擎蓋、行李廂蓋捲到尾板：左右各站的縱剖面。
 * 引擎蓋的軸放在進氣口的後面，從裡面往外看才看得到進氣口的正面。
 */
export const BONNET_WRAP = wrapChart(acrossWay(-1), 1.1, 0.5, 0.75);
export const BOOT_WRAP = wrapChart(acrossWay(1), 1.95, 0.85, 0.15);
/** 繞過車頭的角。 */
export const NOSE_WALL = wallChart(cornerWay(-1, { xM: 0.3, zM: -1.6 }, 0.6), 0.45);

/** 輪拱邊緣上的點 [z, y]，由前往後：前輪從保險桿的縫、後輪從車門下緣開始。 */
const FRONT_ARCH: readonly FlatKnot[] = [
  [-1.4784, 0.5988],
  [-1.4247, 0.6344],
  [-1.3063, 0.6798],
  [-1.2387, 0.6887],
  [-1.115, 0.668],
  [-0.9883, 0.6215],
  [-0.8995, 0.5257],
  [-0.8456, 0.3903],
];
const REAR_ARCH: readonly FlatKnot[] = [
  [0.943, 0.3893],
  [0.9709, 0.4605],
  [1.0118, 0.5257],
  [1.0617, 0.581],
  [1.1255, 0.6225],
  [1.1953, 0.6472],
  [1.2682, 0.6591],
  [1.3404, 0.6601],
  [1.4027, 0.6403],
];

/** 車門下緣（側裙的上緣）的高度。 */
const SILL_Y_M = 0.312;
/** 車內的襯在車門那裡到多低。 */
const LINING_LOW_M = 0.87;

export interface BoxersedanLines {
  readonly bonnet: Loop;
  readonly wing: Loop;
  readonly frontDoor: Loop;
  readonly rearDoor: Loop;
  /** 車頂；車頂兩側的黑色飾條沿著它和側面的縫。 */
  readonly roof: Loop;
  readonly drip: SurfaceLine;
  /** 側面的大框：A 柱、窗上緣、C 柱連著後葉子板，下面包到後輪拱與保險桿。 */
  readonly quarter: Loop;
  readonly lid: Loop;
  /** 前後門的黑色窗框，與框裡的玻璃。 */
  readonly frames: readonly [front: Loop, rear: Loop];
  readonly doorGlass: readonly [front: Loop, rear: Loop];
  readonly windscreen: Loop;
  readonly rearWindow: Loop;
  /** 前擋下緣和引擎蓋之間的黑色飾板。 */
  readonly cowl: Loop;
  readonly headlamp: Loop;
  readonly tailLamp: Loop;
  /** 前保險桿的上緣：水箱罩的角、頭燈下面、到輪拱；水箱罩的上緣是引擎蓋的前緣。 */
  readonly frontBumperTop: readonly SurfaceLine[];
  readonly grilleTop: SurfaceLine;
  /** 後保險桿的上緣：中線、尾燈下面、到輪拱。 */
  readonly rearBumperTop: readonly SurfaceLine[];
  /** 車內的襯的外緣：前後擋與車門。 */
  readonly lining: Loop;
}

export function boxersedanLines(skin: Skin): BoxersedanLines {
  const line = (chart: Chart, ...knots: readonly (FlatKnot | SurfacePoint)[]): SurfaceLine =>
    skin.trace(chart, knots);
  /** 照空間中的點（量到的位置）落在圖表上的地方。 */
  const near = (chart: Chart, ...points: readonly Point[]): FlatKnot[] =>
    points.map((p) => chart.flat(...p) as FlatKnot);
  const at = (chart: Chart, ...p: Point): SurfacePoint => skin.spot(chart, ...near(chart, p)[0]!);

  // 頭燈：上緣的內段接引擎蓋、外段與側邊接葉子板、下緣接保險桿；下緣靠中間有一個圓的鼓包。
  const lampInTop = skin.spot(FRONT_VIEW, 0.409, 0.65);
  const lampSplit = at(NOSE_WALL, 0.652, 0.742, -1.853);
  const lampOutLow = at(NOSE_WALL, 0.729, 0.571, -1.883);
  const lampNotch = at(NOSE_WALL, 0.535, 0.5685, -2.047);
  const lampTop = line(
    NOSE_WALL,
    lampInTop,
    ...near(NOSE_WALL, [0.415, 0.6605, -2.0345], [0.4215, 0.67, -2.0253], [0.4314, 0.6801, -2.0129]),
    ...near(NOSE_WALL, [0.4422, 0.6875, -2.0015], [0.491, 0.707, -1.964]),
    ...near(NOSE_WALL, [0.544, 0.7225, -1.931], [0.597, 0.734, -1.894]),
    lampSplit,
  );
  const lampOut = line(
    NOSE_WALL,
    lampSplit,
    ...near(NOSE_WALL, [0.686, 0.742, -1.829], [0.707, 0.727, -1.816], [0.7195, 0.69, -1.826]),
    ...near(NOSE_WALL, [0.725, 0.63, -1.854]),
    lampOutLow,
  );
  const lampLow = line(NOSE_WALL, lampOutLow, ...near(NOSE_WALL, [0.64, 0.57, -1.994]), lampNotch);
  const lampRound = line(
    NOSE_WALL,
    lampNotch,
    ...near(NOSE_WALL, [0.511, 0.5585, -2.063], [0.485, 0.5565, -2.073], [0.458, 0.564, -2.073]),
    ...near(NOSE_WALL, [0.432, 0.5835, -2.068], [0.415, 0.612, -2.058]),
    lampInTop,
  );

  // 引擎蓋：前緣是水箱罩的上緣。
  const noseCentre = skin.spot(FRONT_VIEW, 0, 0.671);
  const grilleEnd = skin.spot(FRONT_VIEW, 0.318, 0.64);
  const cowlCentre = skin.spot(TOP_VIEW, 0, -1.005);
  const cowlCorner = skin.spot(TOP_VIEW, 0.705, -0.9);
  const grilleTop = line(
    FRONT_VIEW,
    noseCentre,
    [0.13, 0.6705],
    [0.21, 0.669],
    [0.26, 0.6655],
    [0.293, 0.6565],
    grilleEnd,
  );
  const bonnetFront = line(FRONT_VIEW, grilleEnd, [0.362, 0.6475], lampInTop);
  const bonnetSide = line(
    TOP_VIEW,
    cowlCorner,
    [0.7125, -1.03],
    [0.7075, -1.22],
    [0.6965, -1.42],
    [0.6835, -1.6],
    [0.6685, -1.73],
    lampSplit,
  );
  const cowlFront = line(TOP_VIEW, cowlCentre, [0.2, -1], [0.4, -0.982], [0.55, -0.953], cowlCorner);

  // 前擋、A 柱的底、車頂與兩側的溝。
  const sailFoot = skin.spot(SIDE_VIEW, -0.712, 0.886);
  const pillarFoot = skin.spot(TOP_VIEW, 0.706, -0.835);
  const roofCorner = skin.spot(TOP_VIEW, 0.527, -0.188);
  const headerCentre = skin.spot(TOP_VIEW, 0, -0.203);
  const rearCentre = skin.spot(TOP_VIEW, 0, 1.126);
  const rearCorner = skin.spot(TOP_VIEW, 0.54, 1.062);
  const wingTop = line(TOP_VIEW, cowlCorner, pillarFoot);
  const pillarSeam = line(TOP_VIEW, sailFoot, [0.735, -0.777], pillarFoot);
  const screenSide = line(
    TOP_VIEW,
    pillarFoot,
    [0.6865, -0.724],
    [0.651, -0.56],
    [0.606, -0.383],
    [0.566, -0.253],
    roofCorner,
  );
  const header = line(TOP_VIEW, headerCentre, [0.21, -0.199], [0.4, -0.193], roofCorner);
  const drip = line(
    TOP_VIEW,
    roofCorner,
    [0.503, -0.12],
    [0.487, 0.04],
    [0.4725, 0.27],
    [0.4685, 0.46],
    [0.474, 0.66],
    [0.4935, 0.86],
    [0.516, 0.995],
    rearCorner,
  );
  const rearTop = line(TOP_VIEW, rearCentre, [0.2, 1.117], [0.35, 1.1], [0.46, 1.082], rearCorner);

  // 前葉子板、車門。
  const doorFrontLow = skin.spot(SIDE_VIEW, -0.735, SILL_Y_M);
  const doorSplitTop = skin.spot(SIDE_VIEW, 0.307, 0.9245);
  const doorSplitLow = skin.spot(SIDE_VIEW, 0.272, SILL_Y_M);
  const doorFront = line(
    SIDE_VIEW,
    sailFoot,
    [-0.741, 0.831],
    [-0.7535, 0.766],
    [-0.763, 0.68],
    [-0.7655, 0.57],
    [-0.757, 0.45],
    doorFrontLow,
  );
  const doorSplit = line(
    SIDE_VIEW,
    doorSplitTop,
    [0.287, 0.866],
    [0.276, 0.79],
    [0.268, 0.68],
    [0.2625, 0.56],
    [0.2595, 0.44],
    doorSplitLow,
  );
  const wingFoot = skin.spot(SIDE_VIEW, -0.836, SILL_Y_M);
  const wingArch = skin.spot(SIDE_VIEW, -1.512, 0.5645);
  const wingSill = line(SIDE_VIEW, wingFoot, doorFrontLow);
  const frontSill = line(SIDE_VIEW, doorFrontLow, doorSplitLow);
  const frontArch = line(SIDE_VIEW, wingArch, ...FRONT_ARCH, wingFoot);
  const bumperSeam = line(
    NOSE_WALL,
    lampOutLow,
    ...near(NOSE_WALL, [0.753, 0.57, -1.804], [0.78, 0.5665, -1.667]),
    wingArch,
  );

  // 後門的後緣順著輪眉的外緣繞下來；輪眉是葉子板的。
  const flareFoot = skin.spot(SIDE_VIEW, 0.928, SILL_Y_M);
  const doorRearLow = skin.spot(SIDE_VIEW, flareEdge(3.125, -0.002)[0], SILL_Y_M);
  const rearSill = line(SIDE_VIEW, doorSplitLow, doorRearLow);
  const flareEnd = line(SIDE_VIEW, doorRearLow, flareFoot);
  const beltRear = skin.spot(SIDE_VIEW, 1.212, 0.9655);
  const flareTurn = skin.spot(SIDE_VIEW, 1.1525, 0.716);
  const doorRear = line(
    SIDE_VIEW,
    beltRear,
    [1.2075, 0.9],
    [1.203, 0.83],
    [1.1885, 0.765],
    flareTurn,
  );
  const doorFlare = line(
    SIDE_VIEW,
    flareTurn,
    ...[2.03, 2.2, 2.4, 2.65, 2.9].map((angle) => flareEdge(angle, -0.002)),
    doorRearLow,
  );

  // 側窗的黑框：上緣一路順到 A 柱腳。
  const splitTop = skin.spot(SIDE_VIEW, 0.385, 1.336);
  const beltFront = line(SIDE_VIEW, sailFoot, [-0.42, 0.894], [-0.05, 0.9095], doorSplitTop);
  const beltBack = line(SIDE_VIEW, doorSplitTop, [0.7, 0.9425], beltRear);
  const frameSplit = line(SIDE_VIEW, doorSplitTop, splitTop);
  const frameTopFront = line(
    SIDE_VIEW,
    splitTop,
    [0.125, 1.324],
    [0, 1.3085],
    [-0.14, 1.27],
    [-0.235, 1.2335],
    [-0.365, 1.161],
    [-0.48, 1.0885],
    [-0.606, 1.013],
    [-0.692, 0.945],
    sailFoot,
  );
  const frameTopRear = line(
    SIDE_VIEW,
    splitTop,
    [0.6, 1.3345],
    [0.735, 1.3255],
    [0.83, 1.31],
    [0.912, 1.281],
    [0.995, 1.214],
    [1.09, 1.106],
    [1.178, 1.0035],
    beltRear,
  );

  // 後葉子板、行李廂蓋、尾燈。
  const lidCorner = skin.spot(TOP_VIEW, 0.668, 1.548);
  const lidCentre = skin.spot(TOP_VIEW, 0, 1.588);
  const lampPeak = at(GIRTH, 0.613, 0.888, 2.048);
  const lampInner = at(GIRTH, 0.4145, 0.667, 2.104);
  const lampCorner = at(GIRTH, 0.7765, 0.692, 1.957);
  const lidLow = at(TAIL_WALL, 0.352, 0.6285, 2.106);
  const tailCentre = skin.spot(TAIL_WALL, 0, 0.627);
  const rearSide = line(
    TOP_VIEW,
    rearCorner,
    [0.577, 1.156],
    [0.607, 1.267],
    [0.635, 1.382],
    lidCorner,
  );
  const lidFront = line(TOP_VIEW, lidCentre, [0.3, 1.585], [0.52, 1.573], lidCorner);
  const lidSide = line(
    TOP_VIEW,
    lidCorner,
    [0.6675, 1.68],
    [0.6605, 1.82],
    [0.6485, 1.93],
    [0.6325, 1.998],
    lampPeak,
  );
  const lampIn = line(
    GIRTH,
    lampPeak,
    ...near(GIRTH, [0.552, 0.872, 2.069], [0.52, 0.858, 2.077], [0.495, 0.838, 2.084]),
    ...near(GIRTH, [0.475, 0.808, 2.092], [0.4545, 0.768, 2.099], [0.435, 0.725, 2.103]),
    lampInner,
  );
  const lampOuter = line(
    GIRTH,
    lampPeak,
    ...near(GIRTH, [0.666, 0.9, 2.029], [0.714, 0.909, 1.989], [0.745, 0.913, 1.94]),
    ...near(GIRTH, [0.766, 0.901, 1.905], [0.782, 0.872, 1.885], [0.792, 0.835, 1.885]),
    ...near(GIRTH, [0.7945, 0.8, 1.898], [0.792, 0.755, 1.915], [0.785, 0.718, 1.936]),
    lampCorner,
  );
  const lampFoot = line(
    GIRTH,
    lampCorner,
    ...near(GIRTH, [0.761, 0.681, 1.99], [0.735, 0.6745, 2.022], [0.64, 0.673, 2.081]),
    ...near(GIRTH, [0.556, 0.672, 2.098], [0.513, 0.6615, 2.1015], [0.468, 0.6675, 2.1035]),
    lampInner,
  );
  const lidGap = line(
    TAIL_WALL,
    lampInner,
    ...near(TAIL_WALL, [0.4055, 0.6515, 2.104], [0.387, 0.637, 2.105]),
    lidLow,
  );
  const lidBottom = line(TAIL_WALL, tailCentre, [0.2, 0.6275], lidLow);
  const bumperArch = skin.spot(SIDE_VIEW, 1.455, 0.6145);
  const bumperLine = line(
    GIRTH,
    lampCorner,
    ...near(GIRTH, [0.786, 0.667, 1.932], [0.796, 0.653, 1.896], [0.812, 0.648, 1.82]),
    ...near(GIRTH, [0.8235, 0.641, 1.707], [0.846, 0.634, 1.573]),
    bumperArch,
  );
  const rearArch = line(SIDE_VIEW, flareFoot, ...REAR_ARCH, bumperArch);

  // 玻璃（看得到的邊）；前擋的下緣前面還有一條黑色的飾板。
  const glassLowCentre = skin.spot(TOP_VIEW, 0, -0.915);
  const glassLow = line(TOP_VIEW, glassLowCentre, [0.3, -0.897], [0.52, -0.868], pillarFoot);
  const window = (round: readonly number[], ...sides: (readonly FlatKnot[])[]): Loop =>
    skin.loop(
      sides.map((side, i) => skin.trace(SIDE_VIEW, [...side, sides[(i + 1) % sides.length]![0]!])),
      round,
    );

  const liningFront = skin.spot(SIDE_VIEW, -0.7, LINING_LOW_M);
  const liningRear = skin.spot(SIDE_VIEW, 1.5, LINING_LOW_M);

  return {
    bonnet: skin.loop(
      [grilleTop, bonnetFront, lampTop, bonnetSide, cowlFront, line(TOP_VIEW, cowlCentre, noseCentre)],
      [0, 0.012, 0.006, 0.01, 0.01, 0],
    ),
    wing: skin.loop(
      [wingTop, bonnetSide, lampOut, bumperSeam, frontArch, wingSill, doorFront, pillarSeam],
      [0.004, 0.004, 0.004, 0.008, 0.004, 0, 0.004, 0.004],
    ),
    frontDoor: skin.loop([doorFront, frontSill, doorSplit, beltFront], [0.004, 0.02, 0.02, 0.006]),
    rearDoor: skin.loop(
      [doorSplit, rearSill, doorFlare, doorRear, beltBack],
      [0.006, 0.02, 0.008, 0.01, 0.006],
    ),
    roof: skin.loop(
      [header, drip, rearTop, line(TOP_VIEW, rearCentre, headerCentre)],
      [0, 0.02, 0.02, 0],
    ),
    drip,
    quarter: skin.loop(
      [
        pillarSeam,
        screenSide,
        drip,
        rearSide,
        lidSide,
        lampOuter,
        bumperLine,
        rearArch,
        flareEnd,
        doorFlare,
        doorRear,
        frameTopRear,
        frameTopFront,
      ],
      [0.004, 0.004, 0, 0, 0, 0.006, 0.006, 0.004, 0, 0, 0.01, 0.006, 0],
    ),
    lid: skin.loop(
      [lidFront, lidSide, lampIn, lidGap, lidBottom, line(BOOT_WRAP, tailCentre, lidCentre)],
      [0, 0.03, 0.006, 0, 0, 0],
    ),
    frames: [
      skin.loop([beltFront, frameSplit, frameTopFront], [0.004, 0.006, 0.006]),
      skin.loop([beltBack, frameTopRear, frameSplit], [0.006, 0.006, 0.006]),
    ],
    doorGlass: [
      window(
        [0.012, 0.012, 0.03, 0.02],
        [
          [-0.418, 0.914],
          [-0.1, 0.928],
        ],
        [
          [0.285, 0.943],
          [0.325, 1.12],
        ],
        [
          [0.362, 1.297],
          [0.2, 1.2935],
          [0.045, 1.276],
          [-0.088, 1.2445],
          [-0.2, 1.197],
          [-0.31, 1.13],
        ],
        [[-0.418, 1.036]],
      ),
      window(
        [0.012, 0.012, 0.05, 0.02],
        [[0.392, 0.9495]],
        [
          [1.078, 0.979],
          [1.063, 1.058],
          [1.033, 1.122],
          [0.992, 1.176],
        ],
        [
          [0.93, 1.233],
          [0.855, 1.275],
          [0.72, 1.2965],
          [0.56, 1.3035],
        ],
        [
          [0.428, 1.3035],
          [0.414, 1.17],
        ],
      ),
    ],
    windscreen: skin.loop(
      [glassLow, screenSide, header, line(TOP_VIEW, headerCentre, glassLowCentre)],
      [0, 0.03, 0.03, 0],
    ),
    rearWindow: skin.loop(
      [rearTop, rearSide, lidFront, line(TOP_VIEW, lidCentre, rearCentre)],
      [0, 0.056, 0.04, 0],
    ),
    cowl: skin.loop([cowlFront, wingTop, glassLow, line(TOP_VIEW, glassLowCentre, cowlCentre)], 0),
    headlamp: skin.loop([lampTop, lampOut, lampLow, lampRound], [0.006, 0, 0.012, 0.004]),
    tailLamp: skin.loop([lampIn, lampOuter, lampFoot], [0, 0.008, 0.006]),
    frontBumperTop: [bonnetFront, lampRound, lampLow, bumperSeam],
    grilleTop,
    rearBumperTop: [lidBottom, lidGap, lampFoot, bumperLine],
    lining: skin.loop(
      [
        screenSide,
        header,
        line(TOP_VIEW, headerCentre, rearCentre),
        rearTop,
        rearSide,
        line(GIRTH, lidCorner, liningRear),
        line(SIDE_VIEW, liningRear, liningFront),
        line(SIDE_VIEW, liningFront, pillarFoot),
      ],
      0,
    ),
  };
}
