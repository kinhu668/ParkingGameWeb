// 五門掀背的板縫、窗框、燈的外框：照片上量的點。相鄰的板子共用同一條線。只有右半邊。
import type { FlatKnot, Loop, SurfaceLine } from '../hero/panels';
import { acrossWay, cornerWay, FRONT_VIEW, REAR_VIEW, SIDE_VIEW, TOP_VIEW, wallChart, wrapChart, type Chart, type SurfacePoint } from '../hero/surface';
import { ARCH_M, AXLE_M, WHEEL } from './hatchbackShape';
import type { StreetSkin } from './skin';

/** 側面捲到車頂，也繞過車尾的角。扇子的中心偏左一點點，中線上的點才算在側面這一段。 */
const TAIL_FAN = cornerWay(1, { xM: -1e-7, zM: 1.3 }, 0.8);
export const GIRTH = wrapChart(TAIL_FAN, 0.25, 0.6, 0.5);
export const TAIL_WALL = wallChart(TAIL_FAN, 0.5);
export const NOSE_WALL = wallChart(cornerWay(-1, { xM: 0.3, zM: -1.4 }, 0.6), 0.5);
/** 車頭捲到引擎蓋、尾門的玻璃下緣捲到直面。 */
export const HOOD_WRAP = wrapChart(acrossWay(-1), 1.65, 0.5, 0.35);
export const LID_WRAP = wrapChart(acrossWay(1), 1.75, 0.8, 0.15);

type Spot = readonly [x: number, y: number, z: number];

export interface HatchbackLines {
  readonly hood: Loop;
  readonly fender: Loop;
  readonly frontDoor: Loop;
  readonly rearDoor: Loop;
  readonly rocker: Loop;
  readonly roof: Loop;
  readonly quarter: Loop;
  readonly lid: Loop;
  readonly rearBumper: Loop;
  /** 後保險桿的黑色下半、裡面那條漆成車色的橫桿、兩端的飾框、旁邊直的反光片。 */
  readonly valance: Loop;
  readonly bar: Loop;
  readonly finisher: Loop;
  readonly reflector: Loop;
  readonly frontBumper: Loop;
  readonly chin: Loop;
  readonly windscreen: Loop;
  readonly rearWindow: Loop;
  /** 尾翼底下、車頂與後擋玻璃之間的那一條。 */
  readonly header: Loop;
  readonly cowl: Loop;
  /** 側窗的整個框，與裡面的四片玻璃。 */
  readonly daylight: Loop;
  readonly panes: readonly Loop[];
  readonly headlamp: Loop;
  readonly lampTop: SurfaceLine;
  /** 兩顆頭燈中間的黑條。 */
  readonly brow: Loop;
  /** 下面的大開口：黑框，與裡面的網。 */
  readonly mask: Loop;
  readonly mesh: Loop;
  readonly tailLamps: readonly [outer: Loop, inner: Loop];
  /** 尾燈上緣的紅色光條沿著它走：外側、內側。 */
  readonly tailTops: readonly [outer: SurfaceLine, inner: SurfaceLine];
  /** 保險桿與門檻的最下緣：從這裡接到車底。 */
  readonly hems: readonly SurfaceLine[];
  /** 前、後輪拱的邊，由車尾往車頭。 */
  readonly arches: readonly SurfaceLine[];
}

/** 尾翼的線（俯視）：前緣的縫、兩側、後緣。車身與尾翼各在自己的曲面上描一次。 */
export const SPOILER = {
  seam: [[0, 1.19], [0.3, 1.197], [0.4, 1.212], [0.48, 1.25]],
  side: [[0.48, 1.25], [0.535, 1.262], [0.566, 1.305]],
  trail: [[0.566, 1.305], [0.548, 1.39], [0.46, 1.47], [0.25, 1.525], [0, 1.54]],
} as const;

/** 輪拱的邊在高度 y 的地方是哪個角度（車尾那一側）。 */
const archAngle = (y: number): number => Math.asin((y - WHEEL.radiusM) / ARCH_M);

export function hatchbackLines(skin: StreetSkin): HatchbackLines {
  const line = (chart: Chart, ...knots: readonly (FlatKnot | SurfacePoint)[]): SurfaceLine => skin.trace(chart, knots);
  const at = (chart: Chart, p: Spot): SurfacePoint => skin.spot(chart, ...(skin.near(chart, p)[0] as [number, number]));
  const via = (chart: Chart, from: SurfacePoint, points: readonly Spot[], to: SurfacePoint): SurfaceLine => line(chart, from, ...skin.near(chart, ...points), to);

  // 輪拱：分成幾段，各歸各的板子。
  const [front, rear] = [[-AXLE_M, WHEEL.radiusM], [AXLE_M, WHEEL.radiusM]] as const;
  const [rocks, seamFront, seamRear, low] = [archAngle(0.3), Math.PI - archAngle(0.63), archAngle(0.6), archAngle(0.24)];
  const frontArch = skin.arch(SIDE_VIEW, front, ARCH_M, rocks, seamFront);
  const noseArch = skin.arch(SIDE_VIEW, front, ARCH_M, seamFront, Math.PI - low);
  const rearArch = skin.arch(SIDE_VIEW, rear, ARCH_M, seamRear, Math.PI - rocks);
  const tailArch = skin.arch(SIDE_VIEW, rear, ARCH_M, low, seamRear);

  // 車門與門檻。
  const tip = skin.spot(SIDE_VIEW, -0.93, 0.957);
  const sailFoot = skin.spot(SIDE_VIEW, -0.795, 0.945);
  const doorFrontLow = skin.spot(SIDE_VIEW, -0.71, 0.272);
  const splitTop = skin.spot(SIDE_VIEW, 0.28, 0.979);
  const splitLow = skin.spot(SIDE_VIEW, 0.215, 0.288);
  const doorRearLow = skin.spot(SIDE_VIEW, 0.775, 0.306);
  const doorRearTop = skin.spot(SIDE_VIEW, 1.183, 1.09);
  const doorFront = line(SIDE_VIEW, sailFoot, [-0.787, 0.793], [-0.757, 0.592], [-0.745, 0.414], doorFrontLow);
  const doorSplit = line(SIDE_VIEW, splitTop, [0.238, 0.905], [0.208, 0.783], [0.184, 0.62], [0.182, 0.45], splitLow);
  const doorRear = line(SIDE_VIEW, doorRearTop, [1.205, 1.03], [1.182, 0.91], [1.085, 0.782], [0.95, 0.597], [0.84, 0.4], doorRearLow);
  const sillFront = line(SIDE_VIEW, frontArch[0]!, doorFrontLow);
  const sillDoor = line(SIDE_VIEW, doorFrontLow, [-0.25, 0.276], splitLow);
  const sillRearDoor = line(SIDE_VIEW, splitLow, doorRearLow);
  const sillRear = line(SIDE_VIEW, doorRearLow, rearArch.at(-1)!);
  const rockerFront = skin.spot(SIDE_VIEW, -AXLE_M + 0.338, 0.2);
  const rockerRear = skin.spot(SIDE_VIEW, AXLE_M - 0.338, 0.205);
  const rockerLow = line(SIDE_VIEW, rockerRear, rockerFront);

  // 側窗的框：上緣是一道弧，下緣從後門開始往上收成尖角。
  const sail = line(SIDE_VIEW, tip, sailFoot);
  const daylightLow = line(SIDE_VIEW, sailFoot, [-0.55, 0.948], [-0.15, 0.958], splitTop);
  const daylightLowRear = line(SIDE_VIEW, splitTop, [0.605, 1.006], [0.86, 1.04], [1.06, 1.072], doorRearTop);
  const daylightTop = line(SIDE_VIEW, doorRearTop, [1.16, 1.128], [1.05, 1.235], [0.92, 1.313], [0.73, 1.34], [0.43, 1.352], [0.12, 1.348], [-0.12, 1.318], [-0.35, 1.257], [-0.55, 1.173], [-0.76, 1.065], tip);

  // 前擋、車頂、後擋。
  const cowlCorner = skin.spot(TOP_VIEW, 0.648, -1.055);
  const pillarFoot = skin.spot(TOP_VIEW, 0.66, -0.985);
  const roofCorner = skin.spot(TOP_VIEW, 0.525, -0.265);
  const cowlCentre = skin.spot(TOP_VIEW, 0, -1.17);
  const glassCentre = skin.spot(TOP_VIEW, 0, -1.1);
  const headerCentre = skin.spot(TOP_VIEW, 0, -0.46);
  const seamCentre = skin.spot(TOP_VIEW, ...SPOILER.seam[0]);
  const seamCorner = skin.spot(TOP_VIEW, ...SPOILER.side[0]);
  const wing = skin.spot(TOP_VIEW, ...SPOILER.side[2]);
  const glassTopCentre = skin.spot(TOP_VIEW, 0, 1.39);
  const lidCentre = skin.spot(TOP_VIEW, 0, 1.765);
  const lidCorner = at(GIRTH, [0.57, 1.078, 1.62]);
  const cowlFront = line(TOP_VIEW, cowlCentre, [0.3, -1.15], [0.53, -1.095], cowlCorner);
  const glassLow = line(TOP_VIEW, glassCentre, [0.3, -1.082], [0.53, -1.032], pillarFoot);
  const wingTop = line(TOP_VIEW, cowlCorner, pillarFoot);
  const pillarSeam = line(TOP_VIEW, tip, pillarFoot);
  const screenSide = line(TOP_VIEW, pillarFoot, [0.625, -0.83], [0.572, -0.52], roofCorner);
  const header = line(TOP_VIEW, headerCentre, [0.3, -0.42], roofCorner);
  const drip = line(TOP_VIEW, roofCorner, [0.515, 0], [0.508, 0.5], [0.5, 1], seamCorner);
  const spoilerSeam = line(TOP_VIEW, seamCentre, ...SPOILER.seam.slice(1, -1), seamCorner);
  const spoilerSide = line(TOP_VIEW, seamCorner, SPOILER.side[1], wing);
  const rearTop = line(TOP_VIEW, glassTopCentre, [0.3, 1.36], wing);
  const rearSide = via(GIRTH, wing, [[0.58, 1.196, 1.42], [0.583, 1.135, 1.53]], lidCorner);
  const lidFront = line(TOP_VIEW, lidCentre, [0.3, 1.748], [0.49, 1.69], lidCorner);

  // 尾燈一組兩塊，尾門的縫從中間穿過，往下彎進保險桿上面。
  const lampTip = at(GIRTH, [0.755, 0.962, 1.562]);
  const lampSeam = at(GIRTH, [0.763, 0.87, 1.689]);
  const lampLow = at(GIRTH, [0.728, 0.818, 1.765]);
  const lampSplit = at(GIRTH, [0.617, 0.959, 1.825]);
  const lampSplitMid = at(GIRTH, [0.604, 0.888, 1.877]);
  const lampSplitLow = at(GIRTH, [0.585, 0.804, 1.914]);
  const innerTip = at(LID_WRAP, [0.3, 0.915, 1.985]);
  const innerLow = at(LID_WRAP, [0.325, 0.892, 1.99]);
  const tailCentre = skin.spot(REAR_VIEW, 0, 0.662);
  const lidLow = skin.spot(REAR_VIEW, 0.36, 0.677);
  const lidSide = via(GIRTH, lidCorner, [[0.586, 1.03, 1.68]], lampSplit);
  const lampTopOuter = via(GIRTH, lampTip, [[0.702, 0.964, 1.721]], lampSplit);
  const lampHeel = line(GIRTH, lampTip, lampSeam);
  const lampUnder = line(GIRTH, lampSeam, lampLow);
  const lampLowOuter = line(GIRTH, lampLow, lampSplitLow);
  const lampDivide = line(LID_WRAP, lampSplit, lampSplitMid);
  const lampDivideLow = line(LID_WRAP, lampSplitMid, lampSplitLow);
  const lampTopInner = via(LID_WRAP, lampSplit, [[0.45, 0.943, 1.91]], innerTip);
  const lampEdge = line(LID_WRAP, innerTip, innerLow);
  const lampLowInner = line(LID_WRAP, innerLow, lampSplitMid);
  const lidGap = via(LID_WRAP, lampSplitLow, [[0.55, 0.755, 1.955], [0.48, 0.704, 1.99]], lidLow);
  const lidBottom = line(REAR_VIEW, tailCentre, [0.2, 0.665], lidLow);
  const bumperSeam = via(GIRTH, tailArch.at(-1)!, [[0.842, 0.697, 1.542], [0.808, 0.789, 1.618]], lampSeam);
  const bumperHeel = at(TAIL_WALL, [0.662, 0.262, 1.975]);
  const valanceCentre = skin.spot(REAR_VIEW, 0, 0.568);
  const valanceCorner = at(TAIL_WALL, [0.452, 0.556, 2.072]);
  const valanceTop = line(TAIL_WALL, valanceCentre, [0.25, 0.567], valanceCorner);
  const valanceSide = line(TAIL_WALL, valanceCorner, bumperHeel);
  const bumperFoot = via(GIRTH, tailArch[0]!, [[0.8, 0.248, 1.82]], bumperHeel);
  const bumperLow = via(TAIL_WALL, skin.spot(REAR_VIEW, 0, 0.222), [[0.35, 0.226, 2.05]], bumperHeel);

  // 車頭：頭燈的後端是尖的、裡面往下折一個角；兩燈中間一條黑的，中央往下垂。
  const noseCentre = skin.spot(FRONT_VIEW, 0, 0.716);
  const lampInTop = at(NOSE_WALL, [0.43, 0.72, -1.96]);
  const lampInLow = at(NOSE_WALL, [0.42, 0.66, -1.99]);
  const hoodCorner = at(NOSE_WALL, [0.722, 0.787, -1.61]);
  const eyeTip = at(NOSE_WALL, [0.755, 0.808, -1.53]);
  const eyeSeam = at(NOSE_WALL, [0.77, 0.755, -1.585]);
  const eyeChin = at(NOSE_WALL, [0.662, 0.585, -1.894]);
  const eyeNotch = at(NOSE_WALL, [0.637, 0.655, -1.852]);
  const hoodFront = line(FRONT_VIEW, noseCentre, [0.22, 0.716], lampInTop);
  const eyeTopInner = via(NOSE_WALL, lampInTop, [[0.55, 0.737, -1.87], [0.65, 0.76, -1.76]], hoodCorner);
  const eyeTopOuter = line(NOSE_WALL, hoodCorner, eyeTip);
  const eyeRear = line(NOSE_WALL, eyeTip, eyeSeam);
  const eyeUnder = via(NOSE_WALL, eyeSeam, [[0.752, 0.665, -1.72]], eyeChin);
  const eyeStep = line(NOSE_WALL, eyeChin, eyeNotch);
  const eyeLow = via(NOSE_WALL, eyeNotch, [[0.53, 0.664, -1.933]], lampInLow);
  const hoodSide = line(TOP_VIEW, cowlCorner, [0.705, -1.17], [0.734, -1.3], [0.738, -1.45], hoodCorner);
  const noseSeam = via(NOSE_WALL, eyeSeam, [[0.815, 0.7, -1.5]], frontArch.at(-1)!);
  const browLow = line(FRONT_VIEW, skin.spot(FRONT_VIEW, 0, 0.628), [0.07, 0.633], [0.14, 0.647], [0.22, 0.654], lampInLow);
  const browEnd = line(NOSE_WALL, lampInTop, lampInLow);
  // 前保險桿的下緣，底下是一道黑唇，到輪拱收成尖的。
  const noseFoot = skin.spot(FRONT_VIEW, 0, 0.217);
  const chinFoot = skin.spot(FRONT_VIEW, 0, 0.188);
  const noseLow = via(NOSE_WALL, noseFoot, [[0.42, 0.217, -1.97], [0.66, 0.226, -1.87]], noseArch.at(-1)!);
  const chinLow = via(NOSE_WALL, chinFoot, [[0.42, 0.19, -1.97], [0.66, 0.2, -1.87]], noseArch.at(-1)!);
  const poly = (chart: Chart, round: number | readonly number[], ...corners: readonly FlatKnot[]): Loop => skin.polygon(chart, corners, round);
  const window = (round: number | readonly number[], ...sides: (readonly FlatKnot[])[]): Loop =>
    skin.loop(sides.map((side, i) => skin.trace(SIDE_VIEW, [...side, sides[(i + 1) % sides.length]![0]!])), round);

  return {
    hood: skin.loop([hoodFront, eyeTopInner, hoodSide, cowlFront, line(TOP_VIEW, cowlCentre, noseCentre)], [0, 0.01, 0.03, 0.01, 0]),
    fender: skin.loop([wingTop, hoodSide, eyeTopOuter, eyeRear, noseSeam, frontArch, sillFront, doorFront, sail, pillarSeam], [0.004, 0.006, 0.02, 0.01, 0.006, 0, 0.006, 0.02, 0, 0]),
    frontDoor: skin.loop([doorFront, sillDoor, doorSplit, daylightLow], [0.01, 0.03, 0.02, 0.004]),
    rearDoor: skin.loop([doorSplit, sillRearDoor, doorRear, daylightLowRear], [0.004, 0.02, 0.03, 0.01]),
    rocker: skin.loop([sillFront, sillDoor, sillRearDoor, sillRear, line(SIDE_VIEW, rearArch.at(-1)!, rockerRear), rockerLow, line(SIDE_VIEW, rockerFront, frontArch[0]!)], 0),
    roof: skin.loop([header, drip, spoilerSeam, line(TOP_VIEW, seamCentre, headerCentre)], [0, 0.01, 0.01, 0]),
    quarter: skin.loop([pillarSeam, screenSide, drip, spoilerSide, rearSide, lidSide, lampTopOuter, lampHeel, bumperSeam, rearArch, sillRear, doorRear, daylightTop],
      [0, 0.004, 0, 0, 0.01, 0.01, 0.01, 0.01, 0.006, 0, 0, 0.01, 0]),
    lid: skin.loop([lidFront, lidSide, lampTopInner, lampEdge, lampLowInner, lampDivideLow, lidGap, lidBottom, line(LID_WRAP, tailCentre, lidCentre)], [0, 0.02, 0.008, 0.01, 0.01, 0.006, 0, 0.02, 0]),
    rearBumper: skin.loop([bumperSeam, lampUnder, lampLowOuter, lidGap, lidBottom, line(REAR_VIEW, tailCentre, valanceCentre), valanceTop, valanceSide, bumperFoot, tailArch], [0, 0.006, 0.02, 0.004, 0.02, 0, 0, 0.05, 0.01, 0]),
    valance: skin.loop([valanceTop, valanceSide, bumperLow, line(REAR_VIEW, bumperLow[0]!, valanceCentre)], [0, 0.05, 0.01, 0]),
    bar: poly(TAIL_WALL, [0, 0.01, 0.006, 0.006, 0], [0, 0.35], ...skin.near(TAIL_WALL, [0.34, 0.346, 2.075], [0.57, 0.322, 2.02], [0.592, 0.29, 2.01]), [0, 0.288]),
    finisher: poly(TAIL_WALL, 0.006, ...skin.near(TAIL_WALL, [0.375, 0.294, 2.05], [0.575, 0.296, 2.02], [0.56, 0.318, 2.03], [0.39, 0.34, 2.06])),
    reflector: poly(TAIL_WALL, 0.004, ...skin.near(TAIL_WALL, [0.768, 0.35, 1.905], [0.777, 0.354, 1.888], [0.752, 0.545, 1.955], [0.738, 0.555, 1.975])),
    frontBumper: skin.loop([browLow, eyeLow, eyeStep, eyeUnder, noseSeam, noseArch, noseLow, line(FRONT_VIEW, noseFoot, browLow[0]!)], [0, 0, 0.012, 0.012, 0.006, 0, 0.01, 0]),
    chin: skin.loop([noseLow, chinLow, line(FRONT_VIEW, chinFoot, noseFoot)], 0),
    windscreen: skin.loop([glassLow, screenSide, header, line(TOP_VIEW, headerCentre, glassCentre)], [0, 0.03, 0.05, 0]),
    rearWindow: skin.loop([rearTop, rearSide, lidFront, line(TOP_VIEW, lidCentre, glassTopCentre)], [0, 0.01, 0.03, 0]),
    header: skin.loop([spoilerSeam, spoilerSide, rearTop, line(TOP_VIEW, glassTopCentre, seamCentre)], 0),
    cowl: skin.loop([cowlFront, wingTop, glassLow, line(TOP_VIEW, glassCentre, cowlCentre)], 0),
    daylight: skin.loop([sail, daylightLow, daylightLowRear, daylightTop], [0.01, 0, 0, 0.02]),
    panes: [
      window([0.008, 0.008, 0.012], [[-0.815, 0.967]], [[-0.692, 0.965]], [[-0.682, 1.083]]),
      window([0.01, 0.01, 0.02, 0.02], [[-0.645, 0.966], [-0.15, 0.976]], [[0.215, 0.99]], [[0.262, 1.33], [0.12, 1.328], [-0.12, 1.298], [-0.35, 1.236]], [[-0.635, 1.108]]),
      window([0.01, 0.01, 0.02, 0.015], [[0.345, 1.002], [0.605, 1.026]], [[0.865, 1.061]], [[0.768, 1.317], [0.6, 1.327]], [[0.345, 1.332]]),
      window([0.01, 0.02, 0.012], [[0.903, 1.066], [1.03, 1.087]], [[1.135, 1.106], [1.035, 1.215], [0.915, 1.292]], [[0.807, 1.314]]),
    ],
    headlamp: skin.loop([eyeTopInner, eyeTopOuter, eyeRear, eyeUnder, eyeStep, eyeLow, browEnd], [0.004, 0, 0.01, 0, 0.012, 0.012, 0.004]),
    lampTop: [...eyeTopInner, ...eyeTopOuter.slice(1)],
    brow: skin.loop([hoodFront, browEnd, browLow, line(FRONT_VIEW, browLow[0]!, noseCentre)], [0, 0.004, 0.004, 0]),
    mask: poly(FRONT_VIEW, [0, 0.05, 0.03, 0.02, 0.016, 0.006, 0.003, 0.003, 0.05, 0], [0, 0.588], [0.4, 0.586], [0.625, 0.4], [0.664, 0.3], [0.615, 0.262], [0.415, 0.238], [0.57, 0.352], [0.556, 0.37], [0.35, 0.262], [0, 0.254]),
    mesh: poly(FRONT_VIEW, [0, 0.04, 0.02, 0.05, 0], [0, 0.573], [0.392, 0.571], [0.578, 0.402], [0.345, 0.276], [0, 0.268]),
    tailLamps: [
      skin.loop([lampTopOuter, lampDivide, lampDivideLow, lampLowOuter, lampUnder, lampHeel], [0.01, 0.006, 0, 0.008, 0.02, 0]),
      skin.loop([lampTopInner, lampEdge, lampLowInner, lampDivide], [0.006, 0.01, 0.01, 0.006]),
    ],
    tailTops: [lampTopOuter, lampTopInner],
    hems: [chinLow, rockerLow, bumperLow, bumperFoot],
    arches: [[...frontArch, ...noseArch.slice(1)], [...tailArch, ...rearArch.slice(1)]],
  };
}
