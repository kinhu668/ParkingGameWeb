// 中型房車的板縫、窗框、燈的外框：後半段是照片上量的點，車頭自己畫。相鄰的板子共用同一條線。只有右半邊。
import type { FlatKnot, Loop, SurfaceLine } from '../hero/panels';
import { acrossWay, cornerWay, FRONT_VIEW, REAR_VIEW, SIDE_VIEW, TOP_VIEW, wallChart, wrapChart, type Chart, type SurfacePoint } from '../hero/surface';
import { ARCH_M, AXLE_M, WHEEL } from './midsizeShape';
import type { StreetSkin } from './skin';

/** 側面捲到車頂，也繞過車尾的角。扇子的中心偏左一點點，中線上的點才算在側面這一段。 */
const TAIL_FAN = cornerWay(1, { xM: -1e-7, zM: 1.5 }, 0.8);
export const GIRTH = wrapChart(TAIL_FAN, 0.25, 0.6, 0.5);
export const TAIL_WALL = wallChart(TAIL_FAN, 0.5);
export const NOSE_WALL = wallChart(cornerWay(-1, { xM: 0.3, zM: -1.55 }, 0.6), 0.5);
/** 車頭捲到引擎蓋、行李廂蓋捲到尾板。 */
export const HOOD_WRAP = wrapChart(acrossWay(-1), 1.8, 0.5, 0.35);
export const LID_WRAP = wrapChart(acrossWay(1), 2, 0.9, 0.15);

type Spot = readonly [x: number, y: number, z: number];

export interface MidsizeLines {
  readonly hood: Loop;
  readonly fender: Loop;
  readonly frontDoor: Loop;
  readonly rearDoor: Loop;
  readonly rocker: Loop;
  readonly roof: Loop;
  readonly quarter: Loop;
  readonly lid: Loop;
  readonly plateRecess: Loop;
  readonly rearBumper: Loop;
  readonly diffuser: Loop;
  readonly frontBumper: Loop;
  readonly chin: Loop;
  readonly windscreen: Loop;
  readonly rearWindow: Loop;
  readonly cowl: Loop;
  /** 側窗的整個框，與裡面的三片玻璃。 */
  readonly daylight: Loop;
  readonly panes: readonly Loop[];
  readonly headlamp: Loop;
  readonly lampTop: SurfaceLine;
  readonly grille: Loop;
  readonly intake: Loop;
  readonly slit: Loop;
  readonly tailLamps: readonly [outer: Loop, inner: Loop];
  /** 尾燈上緣的紅色光條沿著它走：外側、內側。 */
  readonly tailTops: readonly [outer: SurfaceLine, inner: SurfaceLine];
  /** 保險桿與門檻的最下緣：從這裡接到車底。 */
  readonly hems: readonly SurfaceLine[];
  /** 前、後輪拱的邊，由車尾往車頭。 */
  readonly arches: readonly SurfaceLine[];
}

/** 輪拱的邊在高度 y 的地方是哪個角度（車尾那一側）。 */
const archAngle = (y: number): number => Math.asin((y - WHEEL.radiusM) / ARCH_M);

export function midsizeLines(skin: StreetSkin): MidsizeLines {
  const line = (chart: Chart, ...knots: readonly (FlatKnot | SurfacePoint)[]): SurfaceLine => skin.trace(chart, knots);
  const at = (chart: Chart, p: Spot): SurfacePoint => skin.spot(chart, ...(skin.near(chart, p)[0] as [number, number]));
  const via = (chart: Chart, from: SurfacePoint, points: readonly Spot[], to: SurfacePoint): SurfaceLine => line(chart, from, ...skin.near(chart, ...points), to);

  // 輪拱：分成幾段，各歸各的板子。
  const [front, rear] = [[-AXLE_M, WHEEL.radiusM], [AXLE_M, WHEEL.radiusM]] as const;
  const [rocks, seamFront, seamRear, low] = [archAngle(0.285), Math.PI - archAngle(0.6), archAngle(0.6), archAngle(0.235)];
  const frontArch = skin.arch(SIDE_VIEW, front, ARCH_M, rocks, seamFront);
  const noseArch = skin.arch(SIDE_VIEW, front, ARCH_M, seamFront, Math.PI - low);
  const rearArch = skin.arch(SIDE_VIEW, rear, ARCH_M, seamRear, Math.PI - rocks);
  const tailArch = skin.arch(SIDE_VIEW, rear, ARCH_M, low, seamRear);

  // 車門與門檻。
  const sailFoot = skin.spot(SIDE_VIEW, -0.855, 0.965);
  const doorFrontLow = skin.spot(SIDE_VIEW, -0.857, 0.274);
  const splitTop = skin.spot(SIDE_VIEW, 0.28, 0.977);
  const splitLow = skin.spot(SIDE_VIEW, 0.308, 0.294);
  const doorRearLow = skin.spot(SIDE_VIEW, 0.91, 0.302);
  const doorRearTop = skin.spot(SIDE_VIEW, 1.274, 1.078);
  const doorFront = line(SIDE_VIEW, sailFoot, [-0.975, 0.86], [-0.962, 0.78], [-0.962, 0.668], [-0.94, 0.48], [-0.9, 0.35], doorFrontLow);
  const doorSplit = line(SIDE_VIEW, splitTop, [0.252, 0.893], [0.243, 0.8], [0.23, 0.65], [0.245, 0.5], splitLow);
  const doorRear = line(SIDE_VIEW, doorRearTop, [1.302, 1], [1.32, 0.915], [1.277, 0.834], [1.15, 0.7], [1.038, 0.539], [0.968, 0.388], doorRearLow);
  const sillFront = line(SIDE_VIEW, frontArch[0]!, doorFrontLow);
  const sillDoor = line(SIDE_VIEW, doorFrontLow, [-0.3, 0.279], splitLow);
  const sillRearDoor = line(SIDE_VIEW, splitLow, doorRearLow);
  const sillRear = line(SIDE_VIEW, doorRearLow, rearArch.at(-1)!);
  const rockerFront = skin.spot(SIDE_VIEW, -AXLE_M + 0.345, 0.196);
  const rockerRear = skin.spot(SIDE_VIEW, AXLE_M - 0.345, 0.205);
  const rockerLow = line(SIDE_VIEW, rockerRear, rockerFront);

  // 側窗的框：上緣與車頂平行，前後收成尖角。
  const tip = skin.spot(SIDE_VIEW, -0.755, 0.985);
  const daylightLow = line(SIDE_VIEW, tip, [-0.6, 0.957], [-0.24, 0.958], splitTop);
  const daylightLowRear = line(SIDE_VIEW, splitTop, [0.65, 0.995], [0.995, 1.016], [1.158, 1.048], doorRearTop);
  const daylightTop = line(SIDE_VIEW, doorRearTop, [1.282, 1.118], [1.21, 1.194], [1.056, 1.285], [0.93, 1.338], [0.68, 1.369], [0.34, 1.377], [0.027, 1.355], [-0.225, 1.3], [-0.5, 1.165], tip);

  // 前擋、車頂、後擋。
  const cowlCorner = skin.spot(TOP_VIEW, 0.712, -0.9);
  const pillarFoot = skin.spot(TOP_VIEW, 0.69, -0.85);
  const roofCorner = skin.spot(TOP_VIEW, 0.515, -0.315);
  const cowlCentre = skin.spot(TOP_VIEW, 0, -1.06);
  const glassCentre = skin.spot(TOP_VIEW, 0, -1);
  const headerCentre = skin.spot(TOP_VIEW, 0, -0.36);
  const rearCentre = skin.spot(TOP_VIEW, 0, 1.235);
  const rearCorner = skin.spot(TOP_VIEW, 0.545, 1.31);
  const lidCentre = skin.spot(TOP_VIEW, 0, 1.872);
  const lidCorner = skin.spot(TOP_VIEW, 0.557, 1.853);
  const cowlFront = line(TOP_VIEW, cowlCentre, [0.3, -1.04], [0.56, -0.97], cowlCorner);
  const glassLow = line(TOP_VIEW, glassCentre, [0.3, -0.98], [0.56, -0.91], pillarFoot);
  const wingTop = line(TOP_VIEW, cowlCorner, pillarFoot);
  const pillarSeam = line(TOP_VIEW, sailFoot, pillarFoot);
  const screenSide = line(TOP_VIEW, pillarFoot, [0.632, -0.7], [0.57, -0.5], roofCorner);
  const header = line(TOP_VIEW, headerCentre, [0.3, -0.345], roofCorner);
  const drip = line(TOP_VIEW, roofCorner, [0.505, 0], [0.5, 0.5], [0.515, 1], rearCorner);
  const rearTop = line(TOP_VIEW, rearCentre, [0.3, 1.252], [0.46, 1.282], rearCorner);
  const rearSide = line(TOP_VIEW, rearCorner, [0.585, 1.4], [0.6, 1.55], [0.595, 1.72], lidCorner);
  const lidFront = line(TOP_VIEW, lidCentre, [0.3, 1.868], lidCorner);

  // 尾燈一組兩塊，行李廂蓋的縫從中間穿過；後保險桿接在燈的下面。
  const lampTip = at(GIRTH, [0.83, 0.907, 1.8]);
  const lampSplit = at(GIRTH, [0.568, 0.943, 2.15]);
  const lampLow = at(GIRTH, [0.7, 0.793, 2.047]);
  const lampSplitLow = at(GIRTH, [0.48, 0.808, 2.188]);
  const innerTip = at(LID_WRAP, [0.272, 0.9, 2.23]);
  const innerLow = at(LID_WRAP, [0.37, 0.821, 2.233]);
  const tailCentre = skin.spot(REAR_VIEW, 0, 0.647);
  const lidLow = skin.spot(REAR_VIEW, 0.36, 0.655);
  const lidSide = via(GIRTH, lidCorner, [[0.66, 1.036, 1.955], [0.668, 1.012, 2.016], [0.62, 0.984, 2.1]], lampSplit);
  const lampTopOuter = via(GIRTH, lampTip, [[0.782, 0.942, 1.858], [0.712, 0.95, 2.016]], lampSplit);
  const lampUnder = via(GIRTH, lampTip, [[0.8, 0.858, 1.92]], lampLow);
  const lampLowOuter = line(GIRTH, lampLow, lampSplitLow);
  const lampDivide = line(LID_WRAP, lampSplit, lampSplitLow);
  const lampTopInner = via(LID_WRAP, lampSplit, [[0.39, 0.938, 2.238]], innerTip);
  const lampEdge = line(LID_WRAP, innerTip, innerLow);
  const lampLowInner = line(LID_WRAP, innerLow, lampSplitLow);
  const lidGap = via(LID_WRAP, lampSplitLow, [[0.45, 0.735, 2.213], [0.41, 0.677, 2.24]], lidLow);
  const lidBottom = line(REAR_VIEW, tailCentre, [0.2, 0.649], lidLow);
  const bumperSeam = via(GIRTH, tailArch.at(-1)!, [[0.85, 0.606, 1.82], [0.834, 0.627, 1.965], [0.805, 0.69, 2.02]], lampLow);
  const bumperHeel = at(GIRTH, [0.81, 0.262, 1.94]);
  const bumperFoot = line(GIRTH, tailArch[0]!, bumperHeel);
  const notch = skin.spot(TAIL_WALL, ...(skin.near(TAIL_WALL, [0.535, 0.447, 2.235])[0] as [number, number]));
  const notchLow = at(TAIL_WALL, [0.545, 0.428, 2.232]);
  const black = via(TAIL_WALL, bumperHeel, [[0.78, 0.365, 2.085], [0.692, 0.443, 2.175]], notch);
  const blackStep = line(TAIL_WALL, notch, notchLow);
  const blackCentre = skin.spot(REAR_VIEW, 0, 0.424);
  const blackTop = line(REAR_VIEW, notchLow, [0.3, 0.424], blackCentre);
  const floorCentre = skin.spot(REAR_VIEW, 0, 0.225);
  const diffuserLow = via(TAIL_WALL, floorCentre, [[0.35, 0.227, 2.24], [0.66, 0.24, 2.14]], bumperHeel);

  // 車頭：水箱罩的細縫和頭燈連成一條；葉子板接在燈的尾端。
  const noseCentre = skin.spot(FRONT_VIEW, 0, 0.716);
  const lampInTop = skin.spot(FRONT_VIEW, 0.47, 0.722);
  const lampInLow = skin.spot(FRONT_VIEW, 0.45, 0.65);
  const hoodCorner = at(NOSE_WALL, [0.68, 0.789, -1.95]);
  const eyeTip = at(NOSE_WALL, [0.815, 0.842, -1.68]);
  const eyeSeam = at(NOSE_WALL, [0.833, 0.79, -1.79]);
  const hoodFront = line(FRONT_VIEW, noseCentre, [0.25, 0.716], lampInTop);
  const eyeTopInner = via(NOSE_WALL, lampInTop, [[0.56, 0.744, -2.08], [0.62, 0.765, -2.03]], hoodCorner);
  const eyeTopOuter = via(NOSE_WALL, hoodCorner, [[0.757, 0.817, -1.82]], eyeTip);
  const eyeRear = line(NOSE_WALL, eyeTip, eyeSeam);
  const eyeLow = via(NOSE_WALL, eyeSeam, [[0.8, 0.72, -1.94], [0.7, 0.677, -2.05], [0.58, 0.657, -2.13]], lampInLow);
  const hoodSide = line(TOP_VIEW, cowlCorner, [0.708, -1.2], [0.705, -1.5], [0.695, -1.75], hoodCorner);
  const noseSeam = line(NOSE_WALL, eyeSeam, ...skin.near(NOSE_WALL, [0.85, 0.7, -1.69]), frontArch.at(-1)!);
  const grilleCentre = skin.spot(FRONT_VIEW, 0, 0.645);
  const grilleLow = line(FRONT_VIEW, grilleCentre, [0.25, 0.646], lampInLow);
  const grilleEnd = line(FRONT_VIEW, lampInTop, lampInLow);
  // 前保險桿的下緣，底下是一道黑唇，到輪拱收成尖的。
  const noseFoot = skin.spot(FRONT_VIEW, 0, 0.24);
  const chinFoot = skin.spot(FRONT_VIEW, 0, 0.19);
  const noseLow = via(NOSE_WALL, noseFoot, [[0.45, 0.242, -2.2], [0.68, 0.245, -2.07]], noseArch.at(-1)!);
  const chinLow = via(NOSE_WALL, chinFoot, [[0.45, 0.194, -2.2], [0.7, 0.204, -2.05]], noseArch.at(-1)!);
  const poly = (chart: Chart, round: number | readonly number[], ...corners: readonly FlatKnot[]): Loop => skin.polygon(chart, corners, round);

  const window = (round: number | readonly number[], ...sides: (readonly FlatKnot[])[]): Loop =>
    skin.loop(sides.map((side, i) => skin.trace(SIDE_VIEW, [...side, sides[(i + 1) % sides.length]![0]!])), round);

  return {
    hood: skin.loop([hoodFront, eyeTopInner, hoodSide, cowlFront, line(TOP_VIEW, cowlCentre, noseCentre)], [0, 0.01, 0.02, 0.01, 0]),
    fender: skin.loop([wingTop, hoodSide, eyeTopOuter, eyeRear, noseSeam, frontArch, sillFront, doorFront, pillarSeam], 0.006),
    frontDoor: skin.loop([line(SIDE_VIEW, tip, sailFoot), doorFront, sillDoor, doorSplit, daylightLow], [0.01, 0.01, 0.03, 0.02, 0.004]),
    rearDoor: skin.loop([doorSplit, sillRearDoor, doorRear, daylightLowRear], [0.004, 0.02, 0.05, 0.01]),
    rocker: skin.loop([sillFront, sillDoor, sillRearDoor, sillRear, line(SIDE_VIEW, rearArch.at(-1)!, rockerRear), rockerLow, line(SIDE_VIEW, rockerFront, frontArch[0]!)], 0),
    roof: skin.loop([header, drip, rearTop, line(TOP_VIEW, rearCentre, headerCentre)], [0, 0.01, 0.02, 0]),
    quarter: skin.loop([pillarSeam, screenSide, drip, rearSide, lidSide, lampTopOuter, lampUnder, bumperSeam, rearArch, sillRear, doorRear, daylightTop, line(SIDE_VIEW, tip, sailFoot)],
      [0.004, 0.004, 0, 0, 0.01, 0.006, 0.014, 0.01, 0, 0.01, 0, 0, 0.01]),
    lid: skin.loop([lidFront, lidSide, lampTopInner, lampEdge, lampLowInner, lidGap, lidBottom, line(LID_WRAP, tailCentre, lidCentre)], [0, 0.02, 0.008, 0.014, 0.014, 0.01, 0.04, 0]),
    plateRecess: poly(REAR_VIEW, [0, 0.02, 0.03, 0.02, 0.02, 0], [0, 0.708], [0.268, 0.708], [0.302, 0.79], [0.226, 0.872], [0.2, 0.897], [0, 0.902]),
    rearBumper: skin.loop([bumperSeam, lampLowOuter, lidGap, lidBottom, line(REAR_VIEW, tailCentre, blackCentre), blackTop, blackStep, black, bumperFoot, tailArch], [0.006, 0.01, 0.004, 0.04, 0, 0, 0.004, 0.004, 0.01, 0]),
    diffuser: skin.loop([blackTop, blackStep, black, diffuserLow, line(REAR_VIEW, floorCentre, blackCentre)], [0, 0.004, 0.004, 0.004, 0]),
    frontBumper: skin.loop([grilleLow, eyeLow, noseSeam, noseArch, noseLow, line(FRONT_VIEW, noseFoot, grilleCentre)], [0, 0, 0.006, 0, 0.01, 0]),
    chin: skin.loop([noseLow, chinLow, line(FRONT_VIEW, chinFoot, noseFoot)], 0),
    windscreen: skin.loop([glassLow, screenSide, header, line(TOP_VIEW, headerCentre, glassCentre)], [0, 0.03, 0.05, 0]),
    rearWindow: skin.loop([rearTop, rearSide, lidFront, line(TOP_VIEW, lidCentre, rearCentre)], [0, 0.06, 0.02, 0]),
    cowl: skin.loop([cowlFront, wingTop, glassLow, line(TOP_VIEW, glassCentre, cowlCentre)], 0),
    daylight: skin.loop([daylightLow, daylightLowRear, daylightTop], [0.02, 0, 0.03]),
    panes: [
      window([0.01, 0.01, 0.02, 0.03], [[-0.67, 0.985], [-0.24, 0.976]], [[0.205, 0.99]], [[0.262, 1.354], [0.05, 1.338], [-0.2, 1.285], [-0.47, 1.15]], [[-0.655, 1.035]]),
      window([0.01, 0.01, 0.02, 0.02], [[0.352, 0.998], [0.65, 1.013]], [[0.968, 1.032]], [[0.99, 1.292], [0.9, 1.325], [0.68, 1.348]], [[0.372, 1.356]]),
      window([0.01, 0.05, 0.015], [[1.008, 1.036], [1.12, 1.058]], [[1.247, 1.096], [1.19, 1.186]], [[1.03, 1.276]]),
    ],
    headlamp: skin.loop([eyeTopInner, eyeTopOuter, eyeRear, eyeLow, grilleEnd], [0.012, 0, 0.01, 0.02, 0.012]),
    lampTop: [...eyeTopInner, ...eyeTopOuter.slice(1)],
    grille: skin.loop([hoodFront, grilleEnd, grilleLow, line(FRONT_VIEW, grilleCentre, noseCentre)], [0, 0.008, 0.008, 0]),
    intake: poly(NOSE_WALL, [0, 0.05, 0.03, 0], [0, 0.27], [0.66, 0.277], [0.545, 0.478], [0, 0.484]),
    slit: poly(NOSE_WALL, [0.01, 0.015, 0.01, 0.01], [0.77, 0.288], [0.845, 0.298], [0.802, 0.55], [0.755, 0.522]),
    tailLamps: [
      skin.loop([lampTopOuter, lampDivide, lampLowOuter, lampUnder], [0.014, 0.008, 0.008, 0.03]),
      skin.loop([lampTopInner, lampEdge, lampLowInner, lampDivide], [0.008, 0.014, 0.014, 0.008]),
    ],
    tailTops: [lampTopOuter, lampTopInner],
    hems: [chinLow, rockerLow, diffuserLow, bumperFoot],
    arches: [[...frontArch, ...noseArch.slice(1)], [...tailArch, ...rearArch.slice(1)]],
  };
}
