// 廂型車的板縫、窗框、燈的外框：四張照片上量的點，縮到車款表的長寬。相鄰的板子共用同一條線。只有右半邊。
import type { FlatKnot, Loop, SurfaceLine } from '../hero/panels';
import { acrossWay, cornerWay, FRONT_VIEW, REAR_VIEW, SIDE_VIEW, TOP_VIEW, wallChart, wrapChart, type Chart, type SurfacePoint } from '../hero/surface';
import { ARCH_M, AXLE_M, WHEEL } from './minivanShape';
import type { StreetSkin } from './skin';

/** 側面捲到車頂，也繞過車尾的角。扇子的中心偏左一點點，中線上的點才算在側面這一段。 */
const TAIL_FAN = cornerWay(1, { xM: -1e-7, zM: 1.6 }, 0.8);
export const GIRTH = wrapChart(TAIL_FAN, 0.25, 0.6, 0.5);
export const TAIL_WALL = wallChart(TAIL_FAN, 0.5);
export const NOSE_WALL = wallChart(cornerWay(-1, { xM: 0.4, zM: -1.72 }, 0.6), 0.5);
/** 車頭捲到引擎蓋；尾門從下緣一路捲到車頂。 */
export const HOOD_WRAP = wrapChart(acrossWay(-1), 1.9, 0.5, 0.35);
export const GATE_WRAP = wrapChart(acrossWay(1), 1.6, 0.9, 0.5);

type Spot = readonly [x: number, y: number, z: number];

export interface MinivanLines {
  readonly hood: Loop;
  readonly fender: Loop;
  readonly frontDoor: Loop;
  readonly slidingDoor: Loop;
  readonly rocker: Loop;
  readonly roof: Loop;
  /** A 柱、車頂邊、D 柱：一整條烤漆，被黑色的窗帶和下半車身隔開。 */
  readonly canopy: Loop;
  readonly quarter: Loop;
  readonly gate: Loop;
  readonly rearBumper: Loop;
  readonly valance: Loop;
  readonly frontBumper: Loop;
  readonly chin: Loop;
  readonly windscreen: Loop;
  readonly rearWindow: Loop;
  readonly cowl: Loop;
  /** 側窗的整個框，與裡面的四片玻璃。 */
  readonly daylight: Loop;
  readonly panes: readonly Loop[];
  /** 窗台的飾條，由車頭往車尾；最後一段橫過尾門到中線。 */
  readonly sills: readonly SurfaceLine[];
  readonly headlamp: Loop;
  /** 頭燈的上緣由裡往外、下緣由外往裡：燈都在線的左手邊。 */
  readonly lampTop: SurfaceLine;
  readonly lampLow: SurfaceLine;
  readonly grille: Loop;
  readonly intake: Loop;
  readonly fogPocket: Loop;
  readonly tailLamps: readonly [outer: Loop, inner: Loop];
  /** 尾燈上緣的紅色光條沿著它走：外側、內側。 */
  readonly tailTops: readonly [outer: SurfaceLine, inner: SurfaceLine];
  /** D 柱與尾門之間的縫，由車頂往下到窗台。 */
  readonly gateSide: SurfaceLine;
  /** 保險桿與門檻的最下緣：從這裡接到車底。 */
  readonly hems: readonly SurfaceLine[];
  /** 前、後輪拱的邊，由車尾往車頭。 */
  readonly arches: readonly SurfaceLine[];
}

/** 輪拱的邊在高度 y 的地方是哪個角度（車尾那一側）。 */
const archAngle = (y: number): number => Math.asin((y - WHEEL.radiusM) / ARCH_M);

export function minivanLines(skin: StreetSkin): MinivanLines {
  const line = (chart: Chart, ...knots: readonly (FlatKnot | SurfacePoint)[]): SurfaceLine => skin.trace(chart, knots);
  const at = (chart: Chart, p: Spot): SurfacePoint => skin.spot(chart, ...(skin.near(chart, p)[0] as [number, number]));
  const via = (chart: Chart, from: SurfacePoint, points: readonly Spot[], to: SurfacePoint): SurfaceLine => line(chart, from, ...skin.near(chart, ...points), to);

  // 輪拱：分成幾段，各歸各的板子。
  const [front, rear] = [[-AXLE_M, WHEEL.radiusM], [AXLE_M, WHEEL.radiusM]] as const;
  const [rocks, seamFront, seamRear, low] = [archAngle(0.302), Math.PI - archAngle(0.672), archAngle(0.668), archAngle(0.262)];
  const frontArch = skin.arch(SIDE_VIEW, front, ARCH_M, rocks, seamFront);
  const noseArch = skin.arch(SIDE_VIEW, front, ARCH_M, seamFront, Math.PI - low);
  const rearArch = skin.arch(SIDE_VIEW, rear, ARCH_M, seamRear, Math.PI - rocks);
  const tailArch = skin.arch(SIDE_VIEW, rear, ARCH_M, low, seamRear);

  // 前門、滑門與門檻。
  const tip = skin.spot(SIDE_VIEW, -1.219, 1.026);
  const doorFrontTop = skin.spot(SIDE_VIEW, -1.05, 1.03);
  const doorFrontLow = skin.spot(SIDE_VIEW, -1.043, 0.308);
  const splitTop = skin.spot(SIDE_VIEW, 0.047, 1.108);
  const splitLow = skin.spot(SIDE_VIEW, 0.075, 0.32);
  const doorRearTop = skin.spot(SIDE_VIEW, 1.31, 1.109);
  const doorRearLow = skin.spot(SIDE_VIEW, 1.055, 0.33);
  const doorFront = line(SIDE_VIEW, doorFrontTop, [-1.072, 0.9], [-1.062, 0.75], [-1.052, 0.55], [-1.055, 0.4], doorFrontLow);
  const doorSplit = line(SIDE_VIEW, splitTop, [0.07, 1], [0.036, 0.85], [0.022, 0.66], [0.04, 0.48], splitLow);
  const doorRear = line(SIDE_VIEW, doorRearTop, [1.297, 0.995], [1.25, 0.86], [1.205, 0.74], [1.125, 0.6], [1.072, 0.47], doorRearLow);
  const sillFront = line(SIDE_VIEW, frontArch[0]!, doorFrontLow);
  const sillDoor = line(SIDE_VIEW, doorFrontLow, splitLow);
  const sillSliding = line(SIDE_VIEW, splitLow, doorRearLow);
  const sillRear = line(SIDE_VIEW, doorRearLow, rearArch.at(-1)!);
  const rockerFront = skin.spot(SIDE_VIEW, -AXLE_M + 0.364, 0.2);
  const rockerRear = skin.spot(SIDE_VIEW, AXLE_M - 0.364, 0.205);
  const rockerLow = line(SIDE_VIEW, rockerRear, rockerFront);

  // 尾門的縫：車頂後緣 → D 柱 → 窗台 → 尾燈中間 → 保險桿。
  const roofRear = skin.spot(TOP_VIEW, 0, 1.99);
  const roofRearCorner = skin.spot(TOP_VIEW, 0.565, 2.02);
  const pillarEnd = at(GIRTH, [0.687, 1.25, 2.294]);
  const gateBelt = at(GIRTH, [0.692, 1.144, 2.356]);
  const lampSplit = at(GIRTH, [0.67, 1.07, 2.392]);
  const lampSplitLow = at(GIRTH, [0.664, 0.878, 2.402]);
  const gatePillar = via(GIRTH, roofRearCorner, [[0.612, 1.545, 2.09], [0.65, 1.415, 2.183]], pillarEnd);
  const gateBand = line(GIRTH, pillarEnd, gateBelt);
  const gateShoulder = line(GIRTH, gateBelt, lampSplit);

  // 側窗的框：滑門上拱起來再降下去；上緣到車尾彎下來，把 D 柱和下半車身隔開。
  const sillA = line(SIDE_VIEW, tip, doorFrontTop);
  const sillB = line(SIDE_VIEW, doorFrontTop, [-0.85, 1.042], [-0.6, 1.067], [-0.25, 1.09], splitTop);
  const sillC = line(SIDE_VIEW, splitTop, [0.3, 1.128], [0.54, 1.145], [0.76, 1.149], [0.94, 1.137], [1.12, 1.115], doorRearTop);
  const sillD = line(GIRTH, doorRearTop, skin.spot(SIDE_VIEW, 1.65, 1.122), skin.spot(SIDE_VIEW, 2.05, 1.136), gateBelt);
  const daylightTop = via(GIRTH, pillarEnd, [[0.765, 1.25, 2.21], [0.768, 1.268, 2.135], [0.752, 1.345, 2.005], [0.735, 1.415, 1.86], [0.715, 1.48, 1.69], [0.7, 1.524, 1.47], [0.697, 1.54, 1.2], [0.7, 1.546, 0.65], [0.695, 1.537, 0.09], [0.694, 1.519, -0.12], [0.702, 1.475, -0.345], [0.719, 1.41, -0.535], [0.745, 1.315, -0.745], [0.782, 1.176, -1.002], [0.806, 1.085, -1.138]], tip);

  // 前擋與車頂。
  const cowlCorner = skin.spot(TOP_VIEW, 0.738, -1.315);
  const pillarFoot = skin.spot(TOP_VIEW, 0.708, -1.24);
  const roofCorner = skin.spot(TOP_VIEW, 0.606, -0.45);
  const cowlCentre = skin.spot(TOP_VIEW, 0, -1.6);
  const glassCentre = skin.spot(TOP_VIEW, 0, -1.55);
  const headerCentre = skin.spot(TOP_VIEW, 0, -0.535);
  const cowlFront = line(TOP_VIEW, cowlCentre, [0.3, -1.57], [0.56, -1.478], cowlCorner);
  const glassLow = line(TOP_VIEW, glassCentre, [0.3, -1.52], [0.56, -1.415], pillarFoot);
  const wingTop = line(TOP_VIEW, cowlCorner, pillarFoot);
  const pillarSeam = line(TOP_VIEW, tip, pillarFoot);
  const screenSide = line(TOP_VIEW, pillarFoot, [0.703, -1.1], [0.673, -0.82], roofCorner);
  const header = line(TOP_VIEW, headerCentre, [0.35, -0.505], roofCorner);
  const drip = line(TOP_VIEW, roofCorner, [0.604, 0], [0.606, 0.8], [0.6, 1.5], roofRearCorner);
  const roofBack = line(TOP_VIEW, roofRear, [0.3, 1.997], roofRearCorner);

  // 尾燈一組兩塊，尾門的縫從中間穿過；後保險桿接在燈的下面。
  const lampTip = at(GIRTH, [0.842, 1.046, 2.05]);
  const lampLow = at(GIRTH, [0.85, 0.926, 2.265]);
  const innerTop = at(GATE_WRAP, [0.425, 1.066, 2.44]);
  const innerTip = at(GATE_WRAP, [0.365, 1.01, 2.455]);
  const innerLow = at(GATE_WRAP, [0.45, 0.864, 2.447]);
  const gateCentre = skin.spot(REAR_VIEW, 0, 0.582);
  const gateLow = skin.spot(REAR_VIEW, 0.535, 0.581);
  const beltCentre = skin.spot(REAR_VIEW, 0, 1.15);
  const gateSill = via(GATE_WRAP, gateBelt, [[0.5, 1.147, 2.405], [0.25, 1.15, 2.42]], beltCentre);
  const lampTopOuter = via(GIRTH, lampTip, [[0.829, 1.062, 2.145], [0.79, 1.071, 2.29]], lampSplit);
  const lampUnder = via(GIRTH, lampTip, [[0.856, 0.985, 2.13]], lampLow);
  const lampLowOuter = via(GIRTH, lampLow, [[0.765, 0.893, 2.36]], lampSplitLow);
  const lampDivide = line(GATE_WRAP, lampSplit, lampSplitLow);
  const lampTopInner = line(GATE_WRAP, lampSplit, innerTop);
  const lampEdge = line(GATE_WRAP, innerTop, innerTip);
  const lampEdgeLow = line(GATE_WRAP, innerTip, innerLow);
  const lampLowInner = line(GATE_WRAP, innerLow, lampSplitLow);
  const gateGap = via(GATE_WRAP, lampSplitLow, [[0.64, 0.787, 2.407], [0.6, 0.66, 2.436]], gateLow);
  const gateBottom = line(REAR_VIEW, gateCentre, gateLow);
  const bumperSeam = via(GIRTH, tailArch.at(-1)!, [[0.896, 0.7, 2.03], [0.887, 0.735, 2.205], [0.872, 0.81, 2.25]], lampLow);
  const bumperHeel = at(TAIL_WALL, [0.882, 0.298, 2.15]);
  const bumperFoot = line(TAIL_WALL, tailArch[0]!, bumperHeel);
  const bumperCentre = skin.spot(REAR_VIEW, 0, 0.33);
  const bumperLow = via(TAIL_WALL, bumperCentre, [[0.3, 0.328, 2.5], [0.56, 0.32, 2.48], [0.8, 0.308, 2.38]], bumperHeel);
  const floorCentre = skin.spot(REAR_VIEW, 0, 0.235);
  const valanceLow = via(TAIL_WALL, floorCentre, [[0.4, 0.237, 2.46], [0.75, 0.262, 2.38]], bumperHeel);

  // 車頭：六角形的水箱罩，兩側接著往後掃的頭燈；燈的尾端剛好是引擎蓋、葉子板的交會處。
  const noseCentre = skin.spot(FRONT_VIEW, 0, 0.836);
  const lampInTop = skin.spot(FRONT_VIEW, 0.475, 0.832);
  const lampInLow = skin.spot(FRONT_VIEW, 0.43, 0.648);
  const eyeTip = at(NOSE_WALL, [0.803, 0.876, -2.045]);
  const eyeSeam = at(NOSE_WALL, [0.806, 0.786, -2.175]);
  const hoodFront = line(FRONT_VIEW, noseCentre, [0.28, 0.835], lampInTop);
  const eyeTop = via(NOSE_WALL, lampInTop, [[0.582, 0.847, -2.31], [0.69, 0.861, -2.23], [0.76, 0.869, -2.15]], eyeTip);
  const eyeRear = line(NOSE_WALL, eyeTip, eyeSeam);
  const eyeLow = via(NOSE_WALL, eyeSeam, [[0.761, 0.75, -2.247], [0.686, 0.726, -2.317], [0.606, 0.705, -2.374], [0.52, 0.682, -2.42]], lampInLow);
  const hoodSide = line(TOP_VIEW, cowlCorner, [0.777, -1.57], [0.802, -1.83], eyeTip);
  const noseSeam = via(NOSE_WALL, eyeSeam, [[0.852, 0.728, -2.165], [0.884, 0.684, -2.1], [0.9, 0.674, -1.95]], frontArch.at(-1)!);
  const grilleEnd = line(FRONT_VIEW, lampInTop, lampInLow);
  const grilleSide = line(FRONT_VIEW, lampInLow, [0.35, 0.596]);
  const grilleCentre = skin.spot(FRONT_VIEW, 0, 0.59);
  const grilleLow = line(FRONT_VIEW, grilleCentre, grilleSide.at(-1)!);
  // 前保險桿的下緣，底下是一道黑唇，到輪拱收成尖的。
  const noseFoot = skin.spot(FRONT_VIEW, 0, 0.262);
  const chinFoot = skin.spot(FRONT_VIEW, 0, 0.21);
  const noseLow = via(NOSE_WALL, noseFoot, [[0.45, 0.262, -2.478], [0.72, 0.258, -2.41], [0.86, 0.258, -2.25]], noseArch.at(-1)!);
  const chinLow = via(NOSE_WALL, chinFoot, [[0.45, 0.212, -2.478], [0.72, 0.216, -2.41], [0.86, 0.226, -2.25]], noseArch.at(-1)!);
  const poly = (chart: Chart, round: number | readonly number[], ...corners: readonly FlatKnot[]): Loop => skin.polygon(chart, corners, round);

  const window = (round: number | readonly number[], ...sides: (readonly FlatKnot[])[]): Loop =>
    skin.loop(sides.map((side, i) => skin.trace(SIDE_VIEW, [...side, sides[(i + 1) % sides.length]![0]!])), round);

  return {
    hood: skin.loop([hoodFront, eyeTop, hoodSide, cowlFront, line(TOP_VIEW, cowlCentre, noseCentre)], [0, 0.01, 0.02, 0.01, 0]),
    fender: skin.loop([wingTop, hoodSide, eyeRear, noseSeam, frontArch, sillFront, doorFront, sillA, pillarSeam], [0.004, 0.006, 0.006, 0.006, 0.006, 0.004, 0.004, 0.004, 0.004]),
    frontDoor: skin.loop([doorFront, sillDoor, doorSplit, sillB], [0.006, 0.02, 0.02, 0.004]),
    slidingDoor: skin.loop([doorSplit, sillSliding, doorRear, sillC], [0.004, 0.02, 0.03, 0.006]),
    rocker: skin.loop([sillFront, sillDoor, sillSliding, sillRear, line(SIDE_VIEW, rearArch.at(-1)!, rockerRear), rockerLow, line(SIDE_VIEW, rockerFront, frontArch[0]!)], 0),
    roof: skin.loop([header, drip, roofBack, line(TOP_VIEW, roofRear, headerCentre)], [0, 0.01, 0.02, 0]),
    canopy: skin.loop([pillarSeam, screenSide, drip, gatePillar, daylightTop], [0.004, 0.004, 0, 0.01, 0.01]),
    quarter: skin.loop([doorRear, sillD, gateShoulder, lampTopOuter, lampUnder, bumperSeam, rearArch, sillRear], [0.01, 0.006, 0.004, 0.006, 0.014, 0.008, 0, 0.004]),
    gate: skin.loop([gateSill, gateShoulder, lampTopInner, lampEdge, lampEdgeLow, lampLowInner, gateGap, gateBottom, line(GATE_WRAP, gateCentre, beltCentre)], [0, 0.006, 0.006, 0.02, 0.012, 0.02, 0.006, 0.05, 0]),
    rearBumper: skin.loop([bumperSeam, lampLowOuter, gateGap, gateBottom, line(REAR_VIEW, gateCentre, bumperCentre), bumperLow, bumperFoot, tailArch], [0.006, 0.01, 0.004, 0.05, 0, 0, 0, 0.006]),
    valance: skin.loop([bumperLow, valanceLow, line(REAR_VIEW, floorCentre, bumperCentre)], 0),
    frontBumper: skin.loop([grilleLow, grilleSide, eyeLow, noseSeam, noseArch, noseLow, line(FRONT_VIEW, noseFoot, grilleCentre)], [0, 0.03, 0, 0.006, 0, 0.006, 0]),
    chin: skin.loop([noseLow, chinLow, line(FRONT_VIEW, chinFoot, noseFoot)], 0),
    windscreen: skin.loop([glassLow, screenSide, header, line(TOP_VIEW, headerCentre, glassCentre)], [0, 0.04, 0.05, 0]),
    rearWindow: skin.loop([roofBack, gatePillar, gateBand, gateSill, line(GATE_WRAP, beltCentre, roofRear)], [0, 0.02, 0, 0.02, 0]),
    cowl: skin.loop([cowlFront, wingTop, glassLow, line(TOP_VIEW, glassCentre, cowlCentre)], 0),
    daylight: skin.loop([sillA, sillB, sillC, sillD, gateBand, daylightTop], [0.02, 0, 0, 0, 0.006, 0.006]),
    panes: [
      window(0.01, [[-1.075, 1.05]], [[-0.935, 1.055]], [[-0.885, 1.2]], [[-0.975, 1.145]]),
      window([0.01, 0.01, 0.02, 0.03], [[-0.895, 1.06], [-0.6, 1.087]], [[-0.055, 1.122]], [[-0.03, 1.495], [-0.15, 1.488], [-0.35, 1.445], [-0.54, 1.38], [-0.7, 1.307]], [[-0.845, 1.212]]),
      window([0.01, 0.012, 0.03, 0.03], [[0.19, 1.142], [0.54, 1.165], [0.76, 1.169], [0.94, 1.157]], [[1.09, 1.142]], [[1.105, 1.512], [0.65, 1.519]], [[0.195, 1.511]]),
      window([0.012, 0.025, 0.03], [[1.305, 1.168], [1.65, 1.176]], [[2.12, 1.188], [2.02, 1.303], [1.87, 1.385], [1.69, 1.453], [1.47, 1.5]], [[1.315, 1.511]]),
    ],
    sills: [sillA, sillB, sillC, sillD, gateSill],
    headlamp: skin.loop([eyeTop, eyeRear, eyeLow, grilleEnd], [0.012, 0.008, 0.02, 0.012]),
    lampTop: eyeTop,
    lampLow: eyeLow,
    grille: skin.loop([hoodFront, grilleEnd, grilleSide, grilleLow, line(FRONT_VIEW, grilleCentre, noseCentre)], [0, 0.008, 0, 0.03, 0]),
    intake: poly(NOSE_WALL, [0, 0.03, 0.025, 0], ...skin.near(NOSE_WALL, [0, 0.318, -2.5], [0.475, 0.32, -2.48], [0.37, 0.424, -2.5], [0, 0.424, -2.5])),
    fogPocket: poly(NOSE_WALL, [0.02, 0.03, 0.025, 0.02], ...skin.near(NOSE_WALL, [0.66, 0.35, -2.44], [0.862, 0.344, -2.32], [0.848, 0.53, -2.34], [0.535, 0.497, -2.475])),
    tailLamps: [
      skin.loop([lampTopOuter, lampDivide, lampLowOuter, lampUnder], [0.014, 0.008, 0.008, 0.02]),
      skin.loop([lampTopInner, lampEdge, lampEdgeLow, lampLowInner, lampDivide], [0.008, 0.02, 0.012, 0.02, 0.008]),
    ],
    tailTops: [lampTopOuter, lampTopInner],
    gateSide: [...gatePillar, ...gateBand.slice(1)],
    hems: [chinLow, rockerLow, valanceLow, bumperFoot],
    arches: [[...frontArch, ...noseArch.slice(1)], [...tailArch, ...rearArch.slice(1)]],
  };
}
