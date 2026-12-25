// 四門渦輪房車的板縫、窗框、燈的外框：照片上量的線，相鄰的板子共用同一條。只有右半邊。
import type { Point } from './bucket';
import type { FlatKnot, Loop, Skin, SurfaceLine } from './panels';
import {
  acrossWay,
  cornerWay,
  FRONT_VIEW,
  REAR_VIEW,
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
/** 車頭捲到引擎蓋、行李廂蓋捲到尾板：左右各站的縱剖面。 */
export const BONNET_WRAP = wrapChart(acrossWay(-1), 1.75, 0.5, 0.3);
export const BOOT_WRAP = wrapChart(acrossWay(1), 1.95, 0.85, 0.15);
/** 繞過車頭的角。 */
export const NOSE_WALL = wallChart(cornerWay(-1, { xM: 0.3, zM: -1.6 }, 0.6), 0.45);

/** 輪拱邊緣上的點 [z, y]：前輪、後輪都從車尾那一側過頂到車頭那一側。 */
const FRONT_ARCH: readonly FlatKnot[] = [
  [-0.912, 0.42],
  [-0.949, 0.493],
  [-1.034, 0.592],
  [-1.147, 0.652],
  [-1.266, 0.67],
  [-1.392, 0.655],
  [-1.501, 0.602],
];
const REAR_ARCH: readonly FlatKnot[] = [
  [1.297, 0.6163],
  [1.198, 0.6195],
  [1.108, 0.594],
  [1.032, 0.554],
  [0.973, 0.501],
  [0.927, 0.434],
  [0.901, 0.372],
];

export interface TurbosedanLines {
  readonly bonnet: Loop;
  readonly wing: Loop;
  readonly frontDoor: Loop;
  readonly rearDoor: Loop;
  /** 車頂；車頂兩側的黑色飾條沿著它和側面的縫。 */
  readonly roof: Loop;
  readonly drip: SurfaceLine;
  /** 側面的大框：A 柱、窗上緣、C 柱連著後葉子板，一直包到尾燈下面。 */
  readonly quarter: Loop;
  /** 行李廂蓋上半（到後唇的下緣），以及車牌凹槽下面那一條。 */
  readonly lid: Loop;
  readonly lidFoot: Loop;
  /** 凹槽的上緣與下緣，由中線往外；尾燈靠凹槽的那一邊，由上往下。 */
  readonly recessTop: SurfaceLine;
  readonly recessLow: SurfaceLine;
  readonly recessSide: SurfaceLine;
  /** 前後門的黑色窗框，與框裡的三塊玻璃。 */
  readonly frames: readonly [front: Loop, rear: Loop];
  readonly doorGlass: readonly [front: Loop, rear: Loop, quarter: Loop];
  readonly windscreen: Loop;
  readonly rearWindow: Loop;
  /** 前擋下緣和引擎蓋之間的黑色飾板。 */
  readonly cowl: Loop;
  /** 頭燈兩格：主燈、外側包到側面的方向燈。 */
  readonly headlamp: readonly [main: Loop, indicator: Loop];
  /** 葉子板上的尾燈，以及它靠外側的邊。 */
  readonly tailLamp: Loop;
  readonly tailLampOuter: SurfaceLine;
  /** 前保險桿的上緣（中線、頭燈下面、到輪拱）、後保險桿的上緣。 */
  readonly frontBumperTop: readonly SurfaceLine[];
  readonly rearBumperTop: readonly SurfaceLine[];
  /** 側裙的上緣，由前輪到後輪。 */
  readonly skirtTop: readonly SurfaceLine[];
  /** 車內的襯的外緣：前後擋、車頂、車窗下面一點點。 */
  readonly lining: Loop;
}

/** 車內的襯到多低：車門那一段藏在門板後面，後面到後窗台與椅墊底下。 */
const LINING_LOW_M = { door: 0.83, rear: 0.69 } as const;

/** 主燈和方向燈的分界在下緣離中線多遠。 */
const LAMP_SPLIT_M = 0.66;

export function turbosedanLines(skin: Skin): TurbosedanLines {
  const line = (
    chart: Chart,
    ...knots: readonly (FlatKnot | SurfacePoint)[]
  ): SurfaceLine => skin.trace(chart, knots);
  /** 照空間中的點（量到的位置）落在圖表上的地方。 */
  const near = (chart: Chart, ...points: readonly Point[]): FlatKnot[] =>
    points.map((p) => chart.flat(...p) as FlatKnot);

  // 頭燈的外框；引擎蓋的側縫接到主燈和方向燈的分界。
  const lampSplit = skin.spot(NOSE_WALL, ...near(NOSE_WALL, [0.669, 0.676, -1.894])[0]!);
  const lampInTop = skin.spot(FRONT_VIEW, 0.37, 0.674);
  const lampInLow = skin.spot(FRONT_VIEW, 0.356, 0.556);
  const lampOutLow = skin.spot(SIDE_VIEW, -1.72, 0.568);
  const lampTop = line(
    NOSE_WALL,
    lampInTop,
    ...near(NOSE_WALL, [0.479, 0.676, -1.97], [0.6, 0.677, -1.93]),
    lampSplit,
  );
  const lampOut = line(
    NOSE_WALL,
    lampSplit,
    ...near(NOSE_WALL, [0.707, 0.675, -1.856], [0.747, 0.671, -1.795], [0.771, 0.655, -1.753]),
    ...near(NOSE_WALL, [0.782, 0.615, -1.729]),
    lampOutLow,
  );
  const lampLow = line(
    NOSE_WALL,
    lampOutLow,
    ...near(NOSE_WALL, [0.766, 0.57, -1.794], [0.711, 0.568, -1.899]),
    ...near(NOSE_WALL, [LAMP_SPLIT_M, 0.566, -1.947], [0.59, 0.564, -1.989]),
    lampInLow,
  );
  const lampLowSplit = lampLow.reduce(
    (best, p, i) => (Math.abs(p.x - LAMP_SPLIT_M) < Math.abs(lampLow[best]!.x - LAMP_SPLIT_M) ? i : best),
    0,
  );
  const lampLowOuter = lampLow.slice(0, lampLowSplit + 1);
  const lampLowInner = lampLow.slice(lampLowSplit);
  const lampDivide = line(NOSE_WALL, lampSplit, ...near(NOSE_WALL, [0.663, 0.62, -1.924]), lampLowInner[0]!);
  const lampIn = line(FRONT_VIEW, lampInLow, lampInTop);

  // 引擎蓋。
  const noseCentre = skin.spot(FRONT_VIEW, 0, 0.676);
  const cowlCentre = skin.spot(TOP_VIEW, 0, -1.011);
  const cowlCorner = skin.spot(TOP_VIEW, 0.723, -0.876);
  const bonnetFront = line(FRONT_VIEW, noseCentre, [0.2, 0.677], lampInTop);
  const bonnetSide = line(
    TOP_VIEW,
    cowlCorner,
    [0.729, -1],
    [0.723, -1.19],
    [0.711, -1.47],
    [0.7, -1.67],
    [0.673, -1.825],
    lampSplit,
  );
  const cowlFront = line(TOP_VIEW, cowlCentre, [0.2, -0.994], [0.4, -0.954], [0.55, -0.912], [0.65, -0.888], cowlCorner);

  // 前擋、A 柱的底、車頂。
  const sailFoot = skin.spot(SIDE_VIEW, -0.718, 0.888);
  const pillarFoot = skin.spot(TOP_VIEW, 0.725, -0.796);
  const roofCorner = skin.spot(TOP_VIEW, 0.567, -0.172);
  const headerCentre = skin.spot(TOP_VIEW, 0, -0.231);
  const wingTop = line(TOP_VIEW, cowlCorner, pillarFoot);
  const pillarSeam = line(TOP_VIEW, sailFoot, [0.74, -0.758], pillarFoot);
  const screenSide = line(TOP_VIEW, pillarFoot, [0.709, -0.698], [0.67, -0.528], [0.606, -0.292], roofCorner);
  const header = line(TOP_VIEW, headerCentre, [0.32, -0.214], [0.48, -0.198], roofCorner);
  const rearCentre = skin.spot(TOP_VIEW, 0, 1.062);
  const rearCorner = skin.spot(TOP_VIEW, 0.556, 1.098);
  const drip = line(
    TOP_VIEW,
    roofCorner,
    [0.541, -0.075],
    [0.52, 0.15],
    [0.503, 0.45],
    [0.505, 0.68],
    [0.527, 0.9],
    rearCorner,
  );
  const rearTop = line(TOP_VIEW, rearCentre, [0.26, 1.06], [0.42, 1.07], rearCorner);

  // 前葉子板、車門。
  const doorFrontLow = skin.spot(SIDE_VIEW, -0.779, 0.301);
  const doorSplitTop = skin.spot(SIDE_VIEW, 0.291, 0.903);
  const doorSplitLow = skin.spot(SIDE_VIEW, 0.276, 0.309);
  const doorFront = line(
    SIDE_VIEW,
    sailFoot,
    [-0.755, 0.853],
    [-0.794, 0.807],
    [-0.819, 0.73],
    [-0.819, 0.58],
    [-0.804, 0.42],
    doorFrontLow,
  );
  const doorSplit = line(
    SIDE_VIEW,
    doorSplitTop,
    [0.28, 0.826],
    [0.273, 0.7],
    [0.269, 0.557],
    [0.273, 0.4],
    doorSplitLow,
  );
  const skirtHead = skin.spot(SIDE_VIEW, -0.906, 0.383);
  const skirtFront = line(SIDE_VIEW, doorFrontLow, [-0.814, 0.303], [-0.848, 0.353], [-0.872, 0.376], skirtHead);
  const frontSill = line(SIDE_VIEW, doorFrontLow, [-0.3, 0.3055], doorSplitLow);
  const flareFoot = skin.spot(SIDE_VIEW, 0.888, 0.3);
  const rearSill = line(SIDE_VIEW, doorSplitLow, [0.6, 0.31], [0.77, 0.308], flareFoot);
  const wingArchLow = skin.spot(SIDE_VIEW, -1.557, 0.548);
  const frontArch = line(SIDE_VIEW, skirtHead, ...FRONT_ARCH, wingArchLow);
  const bumperSeam = line(SIDE_VIEW, lampOutLow, [-1.65, 0.566], wingArchLow);

  // 側窗的黑框：上緣一路順到 A 柱腳的三角座。
  const sailTop = skin.spot(SIDE_VIEW, -0.519, 1.04);
  const sailRear = skin.spot(SIDE_VIEW, -0.553, 0.87);
  const beltRear = skin.spot(SIDE_VIEW, 1.235, 0.955);
  const splitTop = skin.spot(SIDE_VIEW, 0.352, 1.3365);
  const beltFrontLine = line(SIDE_VIEW, sailRear, [-0.366, 0.875], [-0.051, 0.887], doorSplitTop);
  const beltRearLine = line(SIDE_VIEW, doorSplitTop, [0.541, 0.917], [0.9, 0.937], beltRear);
  const frameSplit = line(SIDE_VIEW, doorSplitTop, splitTop);
  const frameTopFront = line(
    SIDE_VIEW,
    sailTop,
    [-0.407, 1.123],
    [-0.285, 1.195],
    [-0.128, 1.276],
    [0.05, 1.3155],
    splitTop,
  );
  const frameTopRear = line(
    SIDE_VIEW,
    splitTop,
    [0.626, 1.333],
    [0.8, 1.3215],
    [0.934, 1.286],
    [1.079, 1.197],
    [1.191, 1.097],
    [1.2335, 1],
    beltRear,
  );
  const sailFront = line(SIDE_VIEW, sailTop, [-0.62, 0.9635], sailFoot);
  const sailBack = line(SIDE_VIEW, sailTop, sailRear);

  // 後葉子板、尾燈、行李廂蓋。
  const archSplit = skin.spot(SIDE_VIEW, 1.2, 0.6195);
  const doorRear = line(
    SIDE_VIEW,
    beltRear,
    [1.2495, 0.913],
    [1.2465, 0.86],
    [1.239, 0.79],
    [1.224, 0.72],
    [1.207, 0.655],
    archSplit,
  );
  const bumperArch = skin.spot(SIDE_VIEW, 1.388, 0.5956);
  const rearArchFront = line(SIDE_VIEW, archSplit, ...REAR_ARCH.slice(2), flareFoot);
  const rearArchTop = line(SIDE_VIEW, bumperArch, REAR_ARCH[0]!, archSplit);
  const lidCorner = skin.spot(TOP_VIEW, 0.637, 1.546);
  const lidCentre = skin.spot(TOP_VIEW, 0, 1.652);
  const rearSide = line(TOP_VIEW, rearCorner, [0.582, 1.219], [0.614, 1.385], lidCorner);
  const lidFront = line(TOP_VIEW, lidCentre, [0.2, 1.636], [0.4, 1.594], [0.55, 1.556], lidCorner);
  const at = (...p: Point): SurfacePoint => skin.spot(GIRTH, ...near(GIRTH, p)[0]!);
  const lampPeak = at(0.597, 0.971, 2.071);
  const lampInner = at(0.453, 0.701, 2.112);
  const lidLow = at(0.419, 0.634, 2.112);
  const lidSide = line(
    TOP_VIEW,
    lidCorner,
    [0.65, 1.63],
    [0.654, 1.75],
    [0.649, 1.9],
    [0.63, 2.01],
    lampPeak,
  );
  const lampRear = line(
    GIRTH,
    lampPeak,
    ...near(GIRTH, [0.643, 0.967, 2.049], [0.686, 0.942, 2.029], [0.724, 0.903, 2.003]),
    ...near(GIRTH, [0.767, 0.841, 1.979], [0.79, 0.775, 1.967], [0.782, 0.734, 1.985]),
    ...near(GIRTH, [0.753, 0.7165, 2.02], [0.627, 0.7035, 2.08]),
    lampInner,
  );
  const lipCorner = at(0.554, 0.888, 2.1);
  const lampEdge = line(GIRTH, lampPeak, lipCorner);
  const recessSide = line(GIRTH, lipCorner, lampInner);
  const lidGap = line(GIRTH, lampInner, lidLow);
  const bumperLine = line(
    GIRTH,
    lidLow,
    ...near(GIRTH, [0.622, 0.636, 2.076], [0.781, 0.633, 2], [0.831, 0.63, 1.841]),
    ...near(GIRTH, [0.847, 0.627, 1.651], [0.862, 0.6225, 1.51]),
    bumperArch,
  );
  const tailCentre = skin.spot(TAIL_WALL, 0, 0.634);
  const lidBottom = line(TAIL_WALL, tailCentre, [0.25, 0.634], lidLow);
  const lipCentre = skin.spot(REAR_VIEW, 0, 0.896);
  const recessTop = line(REAR_VIEW, lipCentre, [0.12, 0.8955], [0.39, 0.892], lipCorner);
  const footCentre = skin.spot(REAR_VIEW, 0, 0.7005);
  const recessLow = line(REAR_VIEW, footCentre, lampInner);

  // 玻璃（看得到的邊）；前擋的下緣前面還有一條黑色的飾板。
  const glassLowCentre = skin.spot(TOP_VIEW, 0, -0.962);
  const glassLow = line(TOP_VIEW, glassLowCentre, [0.4, -0.905], [0.62, -0.842], pillarFoot);
  const window = (chart: Chart, round: number | readonly number[], ...sides: (readonly FlatKnot[])[]): Loop =>
    skin.loop(
      sides.map((side, i) => skin.trace(chart, [...side, sides[(i + 1) % sides.length]![0]!])),
      round,
    );

  const liningFront = skin.spot(SIDE_VIEW, -0.7, LINING_LOW_M.door);
  const liningRear = skin.spot(SIDE_VIEW, 1.59, LINING_LOW_M.rear);

  return {
    bonnet: skin.loop(
      [bonnetFront, lampTop, bonnetSide, cowlFront, line(TOP_VIEW, cowlCentre, noseCentre)],
      [0, 0.03, 0.012, 0.01, 0],
    ),
    wing: skin.loop(
      [wingTop, bonnetSide, lampOut, bumperSeam, frontArch, skirtFront, doorFront, pillarSeam],
      [0.004, 0.004, 0.006, 0.004, 0, 0, 0.004, 0.004],
    ),
    frontDoor: skin.loop(
      [sailFront, doorFront, frontSill, doorSplit, beltFrontLine, sailBack],
      [0.012, 0.01, 0.012, 0.012, 0.004, 0.004],
    ),
    rearDoor: skin.loop(
      [doorSplit, rearSill, rearArchFront, doorRear, beltRearLine],
      [0.004, 0.012, 0, 0, 0.004],
    ),
    roof: skin.loop([header, drip, rearTop, line(TOP_VIEW, rearCentre, headerCentre)], [0, 0.004, 0.02, 0]),
    drip,
    quarter: skin.loop(
      [
        pillarSeam,
        screenSide,
        drip,
        rearSide,
        lidSide,
        lampRear,
        lidGap,
        bumperLine,
        rearArchTop,
        doorRear,
        frameTopRear,
        frameTopFront,
        sailFront,
      ],
      [0.004, 0.004, 0, 0, 0, 0.004, 0.008, 0.008, 0.004, 0.004, 0.008, 0, 0],
    ),
    lid: skin.loop(
      [lidFront, lidSide, lampEdge, recessTop, line(BOOT_WRAP, lipCentre, lidCentre)],
      [0, 0.02, 0.008, 0.004, 0],
    ),
    lidFoot: skin.loop(
      [recessLow, lidGap, lidBottom, line(REAR_VIEW, tailCentre, footCentre)],
      [0, 0.002, 0.012, 0],
    ),
    recessTop,
    recessLow,
    recessSide,
    frames: [
      skin.loop([sailBack, frameTopFront, frameSplit, beltFrontLine], [0.004, 0.012, 0.006, 0.006]),
      skin.loop([frameSplit, frameTopRear, beltRearLine], [0.006, 0.006, 0.008]),
    ],
    doorGlass: [
      window(
        SIDE_VIEW,
        [0.012, 0.012, 0.03, 0.05, 0.02],
        [
          [-0.539, 0.88],
          [-0.37, 0.8855],
          [-0.05, 0.8985],
        ],
        [[0.231, 0.913]],
        [
          [0.319, 1.303],
          [0.2, 1.3],
          [0.002, 1.28],
          [-0.127, 1.255],
          [-0.265, 1.197],
          [-0.393, 1.1185],
        ],
        [[-0.504, 1.0345]],
      ),
      window(
        SIDE_VIEW,
        [0.012, 0.012, 0.016, 0.016],
        [
          [0.348, 0.918],
          [0.64, 0.933],
        ],
        [[0.924, 0.947]],
        [
          [0.963, 1.236],
          [0.884, 1.274],
          [0.79, 1.294],
          [0.595, 1.306],
        ],
        [
          [0.405, 1.307],
          [0.386, 1.185],
        ],
      ),
      window(
        SIDE_VIEW,
        [0.008, 0.028, 0.012],
        [
          [0.942, 0.951],
          [1.06, 0.957],
        ],
        [
          [1.182, 0.9635],
          [1.167, 1.044],
          [1.11, 1.111],
        ],
        [[0.988, 1.213]],
      ),
    ],
    windscreen: skin.loop(
      [glassLow, screenSide, header, line(TOP_VIEW, headerCentre, glassLowCentre)],
      [0, 0.03, 0.03, 0],
    ),
    rearWindow: skin.loop([rearTop, rearSide, lidFront, line(TOP_VIEW, lidCentre, rearCentre)], [0, 0.035, 0.02, 0]),
    cowl: skin.loop(
      [cowlFront, wingTop, glassLow, line(TOP_VIEW, glassLowCentre, cowlCentre)],
      0,
    ),
    headlamp: [
      skin.loop([lampTop, lampDivide, lampLowInner, lampIn], [0.012, 0.004, 0.006, 0.012]),
      skin.loop([lampOut, lampLowOuter, lampDivide], [0.004, 0.01, 0.006]),
    ],
    tailLamp: skin.loop([lampRear, lampEdge, recessSide], [0.01, 0.014, 0]),
    tailLampOuter: lampRear,
    frontBumperTop: [bonnetFront, lampIn, lampLowInner, lampLowOuter, bumperSeam],
    rearBumperTop: [lidBottom, bumperLine],
    skirtTop: [skirtFront, frontSill, rearSill],
    lining: skin.loop(
      [
        screenSide,
        header,
        line(TOP_VIEW, headerCentre, rearCentre),
        rearTop,
        rearSide,
        line(GIRTH, lidCorner, liningRear),
        line(SIDE_VIEW, liningRear, [0.72, LINING_LOW_M.rear]),
        line(SIDE_VIEW, [0.72, LINING_LOW_M.rear], [0.72, LINING_LOW_M.door]),
        line(SIDE_VIEW, [0.72, LINING_LOW_M.door], liningFront),
        line(SIDE_VIEW, liningFront, pillarFoot),
      ],
      0,
    ),
  };
}
