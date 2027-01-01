// 皮卡車室與貨斗的板縫、窗框、燈的外框：照片上量的點。相鄰的板子共用同一條線。只有右半邊。
import type { FlatKnot, Loop, SurfaceLine } from '../hero/panels';
import { acrossWay, cornerWay, FLANK_WAY, FRONT_VIEW, REAR_VIEW, SIDE_VIEW, TOP_VIEW, wallChart, wrapChart, type Chart, type SurfacePoint } from '../hero/surface';
import { ARCH_M, AXLE_M, RAIL_Y_M, WHEEL } from './pickupShape';
import type { StreetSkin } from './skin';

/** 葉子板：側面捲到引擎蓋邊。 */
export const FENDER_WRAP = wrapChart(FLANK_WAY, 0.35, 0.8, 0.45);
/** 車門外面那一圈（A 柱、車頂邊、C 柱）：側面捲到車頂，也繞過車室的後角。 */
export const CAB_WRAP = wrapChart(cornerWay(1, { xM: 0.48, zM: 0.72 }, 0.3), -0.15, 1, 0.45);
export const HOOD_WRAP = wrapChart(acrossWay(-1), 2, 0.5, 0.35);
export const NOSE_WALL = wallChart(cornerWay(-1, { xM: 0.45, zM: -2.2 }, 0.4), 0.45);
export const TAIL_WALL = wallChart(cornerWay(1, { xM: 0.6, zM: 2.3 }, 0.3), 0.35);

type Spot = readonly [x: number, y: number, z: number];

export interface CabLines {
  readonly hood: Loop;
  readonly fender: Loop;
  /** 水箱罩與頭燈下面那一條，底下接保險桿。 */
  readonly valance: Loop;
  readonly frontDoor: Loop;
  readonly rearDoor: Loop;
  readonly frame: Loop;
  readonly roof: Loop;
  readonly back: Loop;
  readonly rearWindow: Loop;
  readonly windscreen: Loop;
  readonly cowl: Loop;
  readonly daylight: Loop;
  readonly panes: readonly Loop[];
  readonly grille: Loop;
  readonly headlamp: Loop;
  /** 頭燈的外緣：上、側、下。 */
  readonly lampRim: readonly [top: SurfaceLine, side: SurfaceLine, low: SurfaceLine];
  /** 前輪拱的邊，由車尾往車頭。 */
  readonly arch: SurfaceLine;
  /** 鈑金的最下緣。 */
  readonly hems: readonly SurfaceLine[];
}

export interface BedLines {
  readonly side: Loop;
  readonly tailgate: Loop;
  readonly tailLamp: Loop;
  /** 圍欄的上緣：側板、尾門。 */
  readonly rails: readonly [side: SurfaceLine, gate: SurfaceLine];
  readonly arch: SurfaceLine;
  readonly hems: readonly SurfaceLine[];
}

/** 車身最下緣的高度；後輪後面的斜上去。 */
const FOOT_Y = 0.465;
/** 輪拱的邊在高度 y 的地方是哪個角度（車尾那一側）。 */
const archAngle = (y: number): number => Math.asin((y - WHEEL.radiusM) / ARCH_M);

/** 一張皮上畫線的幾個工具。 */
function pens(skin: StreetSkin) {
  const line = (chart: Chart, ...knots: readonly (FlatKnot | SurfacePoint)[]): SurfaceLine => skin.trace(chart, knots);
  const at = (chart: Chart, p: Spot): SurfacePoint => skin.spot(chart, ...(skin.near(chart, p)[0] as [number, number]));
  const via = (chart: Chart, from: SurfacePoint, points: readonly Spot[], to: SurfacePoint): SurfaceLine => line(chart, from, ...skin.near(chart, ...points), to);
  return { line, at, via };
}

export function cabLines(skin: StreetSkin): CabLines {
  const { line, at, via } = pens(skin);
  const hub = [-AXLE_M, WHEEL.radiusM] as const;
  const seam = Math.PI - archAngle(0.775);
  const fenderArch = skin.arch(SIDE_VIEW, hub, ARCH_M, archAngle(FOOT_Y), seam);
  const noseArch = skin.arch(SIDE_VIEW, hub, ARCH_M, seam, Math.PI - archAngle(0.6));

  // 引擎蓋、雨刷下面的黑板、前擋。
  const cowlCentre = skin.spot(TOP_VIEW, 0, -1.475);
  const cowlCorner = skin.spot(TOP_VIEW, 0.765, -1.3);
  const glassCentre = skin.spot(TOP_VIEW, 0, -1.395);
  const pillarFoot = skin.spot(TOP_VIEW, 0.745, -1.222);
  const headerCentre = skin.spot(TOP_VIEW, 0, -0.598);
  const roofCorner = skin.spot(TOP_VIEW, 0.598, -0.53);
  const cowlFront = line(TOP_VIEW, cowlCentre, [0.35, -1.452], [0.62, -1.385], cowlCorner);
  const glassLow = line(TOP_VIEW, glassCentre, [0.35, -1.372], [0.6, -1.304], pillarFoot);
  const wingTop = line(TOP_VIEW, cowlCorner, pillarFoot);
  const screenSide = line(TOP_VIEW, pillarFoot, [0.69, -0.94], [0.632, -0.67], roofCorner);
  const header = line(TOP_VIEW, headerCentre, [0.3, -0.584], roofCorner);

  // 車頭那一面：引擎蓋前緣、頭燈（C 字形）、水箱罩。
  const noseTop = skin.spot(FRONT_VIEW, 0, 1.052);
  const grilleTop = skin.spot(FRONT_VIEW, 0.455, 1.05);
  const lampTopIn = skin.spot(FRONT_VIEW, 0.49, 1.045);
  const hoodCorner = at(NOSE_WALL, [0.8, 1.05, -2.45]);
  const eyeTop = at(NOSE_WALL, [0.9, 1.045, -2.3]);
  const eyeFoot = at(NOSE_WALL, [0.85, 0.765, -2.42]);
  const lampLowIn = skin.spot(FRONT_VIEW, 0.485, 0.757);
  const grilleFoot = skin.spot(FRONT_VIEW, 0.455, 0.7);
  const grilleCentre = skin.spot(FRONT_VIEW, 0, 0.7);
  const hoodFront = line(FRONT_VIEW, noseTop, [0.25, 1.052], grilleTop);
  const lampShoulder = line(FRONT_VIEW, grilleTop, lampTopIn);
  const eyeBrow = via(NOSE_WALL, lampTopIn, [[0.65, 1.046, -2.58]], hoodCorner);
  const eyeBrowOuter = line(NOSE_WALL, hoodCorner, eyeTop);
  const eyeSide = via(NOSE_WALL, eyeTop, [[0.897, 1, -2.32], [0.868, 0.94, -2.4], [0.858, 0.86, -2.415]], eyeFoot);
  const eyeLow = via(NOSE_WALL, eyeFoot, [[0.66, 0.758, -2.57]], lampLowIn);
  // 水箱罩與頭燈中間的那條界線：上臂的底、橫帶的圓頭、下臂的頂。
  const clasp = [skin.spot(NOSE_WALL, 0.515, 0.992), skin.spot(NOSE_WALL, 0.655, 0.985), skin.spot(NOSE_WALL, 0.66, 0.815), skin.spot(NOSE_WALL, 0.515, 0.808)] as const;
  const claspLines = [lampTopIn, ...clasp, lampLowIn].map((from, i, all) => (i + 1 < all.length ? line(NOSE_WALL, from, all[i + 1]!) : [])).slice(0, -1);
  const grilleEnd = line(FRONT_VIEW, lampLowIn, grilleFoot);
  const grilleLow = line(FRONT_VIEW, grilleCentre, [0.25, 0.7], grilleFoot);
  const grilleAxis = line(FRONT_VIEW, grilleCentre, noseTop);
  const noseFoot = skin.spot(FRONT_VIEW, 0, 0.64);
  const valanceSeam = via(NOSE_WALL, eyeFoot, [[0.89, 0.765, -2.3]], fenderArch.at(-1)!);
  const valanceLow = via(NOSE_WALL, noseFoot, [[0.5, 0.64, -2.63], [0.8, 0.63, -2.5]], noseArch.at(-1)!);
  const hoodSide = line(TOP_VIEW, cowlCorner, [0.792, -1.6], [0.805, -1.95], [0.81, -2.25], hoodCorner);

  // 車門：外框一路到車頂邊，中間是窗。
  const pillarTop = skin.spot(SIDE_VIEW, -1.152, 1.25);
  const doorFoot = skin.spot(SIDE_VIEW, -1.118, FOOT_Y);
  const splitTop = skin.spot(SIDE_VIEW, -0.045, 1.772);
  const splitFoot = skin.spot(SIDE_VIEW, 0, FOOT_Y);
  const rearFoot = skin.spot(SIDE_VIEW, 0.938, FOOT_Y);
  const splitBelt = skin.spot(SIDE_VIEW, -0.005, 1.234);
  const splitHead = skin.spot(SIDE_VIEW, -0.05, 1.722);
  const doorFront = line(SIDE_VIEW, pillarTop, [-1.168, 1.1], [-1.168, 0.9], [-1.16, 0.7], [-1.135, 0.56], doorFoot);
  const pillarSeam = line(SIDE_VIEW, pillarTop, [-0.945, 1.413], [-0.7, 1.59], [-0.53, 1.702], [-0.4, 1.758], [-0.25, 1.772], splitTop);
  const canopySeam = line(SIDE_VIEW, splitTop, [0.4, 1.77], [0.72, 1.76], [0.832, 1.715], [0.88, 1.6], [0.93, 1.38], [0.95, 1.22], [0.952, 0.9], [0.95, 0.6], rearFoot);
  const splitLow = line(SIDE_VIEW, splitBelt, [0.012, 1.1], [0.015, 0.9], [0.008, 0.68], [-0.012, 0.56], splitFoot);
  const splitHigh = line(SIDE_VIEW, splitHead, splitTop);
  const sillFront = line(SIDE_VIEW, doorFoot, splitFoot);
  const sillRear = line(SIDE_VIEW, splitFoot, rearFoot);
  const fenderFoot = line(SIDE_VIEW, fenderArch[0]!, doorFoot);
  // 側窗的框：前門的窗台往前掉一階。
  const glassTip = skin.spot(SIDE_VIEW, -1.085, 1.2);
  const beltFront = line(SIDE_VIEW, glassTip, [-0.9, 1.178], [-0.62, 1.18], [-0.47, 1.2], [-0.33, 1.226], [-0.17, 1.233], splitBelt);
  const beltRear = line(SIDE_VIEW, splitBelt, [0.4, 1.246], [0.74, 1.258], [0.825, 1.29], [0.845, 1.36], [0.808, 1.56], [0.778, 1.68], [0.7, 1.72], [0.35, 1.726], splitHead);
  const daylightTop = line(SIDE_VIEW, splitHead, [-0.25, 1.722], [-0.38, 1.706], [-0.5, 1.655], [-0.7, 1.522], [-0.93, 1.35], [-1.07, 1.24], glassTip);

  // 車頂、C 柱、後壁。
  const footPillar = via(CAB_WRAP, pillarTop, [[0.8, 1.248, -1.18]], pillarFoot);
  const roofRear = skin.spot(TOP_VIEW, 0.59, 0.925);
  const roofRearCentre = skin.spot(TOP_VIEW, 0, 0.935);
  const ditch = line(TOP_VIEW, roofCorner, [0.59, -0.2], [0.588, 0.4], [0.589, 0.74], roofRear);
  const roofEnd = line(TOP_VIEW, roofRearCentre, [0.3, 0.934], roofRear);
  const backWaist = at(CAB_WRAP, [0.79, 1.15, 1.03]);
  const backFoot = at(CAB_WRAP, [0.79, FOOT_Y, 1.03]);
  const backEdge = via(CAB_WRAP, roofRear, [[0.66, 1.72, 0.985], [0.725, 1.5, 1.01], [0.78, 1.28, 1.03]], backWaist);
  const backSide = line(CAB_WRAP, backWaist, backFoot);
  const cornerFoot = via(CAB_WRAP, rearFoot, [[0.9, FOOT_Y, 1]], backFoot);
  const backCentre = skin.spot(REAR_VIEW, 0, 1.15);
  const backLow = line(REAR_VIEW, backCentre, backWaist);

  const window = (round: number | readonly number[], ...sides: (readonly FlatKnot[])[]): Loop =>
    skin.loop(sides.map((side, i) => skin.trace(SIDE_VIEW, [...side, sides[(i + 1) % sides.length]![0]!])), round);

  return {
    hood: skin.loop([hoodFront, lampShoulder, eyeBrow, hoodSide, cowlFront, line(TOP_VIEW, cowlCentre, noseTop)], [0, 0, 0, 0.03, 0.02, 0]),
    fender: skin.loop([wingTop, hoodSide, eyeBrowOuter, eyeSide, valanceSeam, fenderArch, fenderFoot, doorFront, footPillar], [0.01, 0.006, 0, 0.012, 0.006, 0, 0, 0.01, 0.006]),
    valance: skin.loop([grilleLow, grilleEnd, eyeLow, valanceSeam, noseArch, valanceLow, line(FRONT_VIEW, noseFoot, grilleCentre)], [0, 0.015, 0.006, 0, 0, 0, 0]),
    frontDoor: skin.loop([doorFront, sillFront, splitLow, beltFront, daylightTop, splitHigh, pillarSeam], [0.02, 0.02, 0.008, 0.004, 0.012, 0.004, 0.004]),
    rearDoor: skin.loop([splitLow, sillRear, canopySeam, splitHigh, beltRear], [0.004, 0.008, 0.02, 0.004, 0.004]),
    frame: skin.loop([footPillar, screenSide, ditch, backEdge, backSide, cornerFoot, canopySeam, pillarSeam], [0.006, 0.01, 0.01, 0.02, 0, 0, 0.01, 0]),
    roof: skin.loop([header, ditch, roofEnd, line(TOP_VIEW, roofRearCentre, headerCentre)], [0, 0.02, 0.02, 0]),
    back: skin.loop([roofEnd, backEdge, backLow, line(REAR_VIEW, backCentre, roofRearCentre)], [0, 0.02, 0, 0]),
    rearWindow: skin.polygon(REAR_VIEW, [[0, 1.3], [0.7, 1.3], [0.575, 1.742], [0.3, 1.757], [0, 1.76]], [0, 0.05, 0.05, 0, 0]),
    windscreen: skin.loop([glassLow, screenSide, header, line(TOP_VIEW, headerCentre, glassCentre)], [0, 0.04, 0.06, 0]),
    cowl: skin.loop([cowlFront, wingTop, glassLow, line(TOP_VIEW, glassCentre, cowlCentre)], 0),
    daylight: skin.loop([beltFront, beltRear, daylightTop], [0.03, 0, 0]),
    panes: [
      window([0.02, 0.01, 0.02, 0.015], [[-0.95, 1.2], [-0.62, 1.202], [-0.47, 1.222], [-0.33, 1.248]], [[-0.085, 1.253]], [[-0.122, 1.698], [-0.25, 1.697], [-0.37, 1.682], [-0.49, 1.63], [-0.69, 1.497]], [[-0.88, 1.353]]),
      window([0.015, 0.05, 0.05, 0.015], [[0.07, 1.256], [0.4, 1.266]], [[0.818, 1.277]], [[0.755, 1.698], [0.35, 1.704]], [[0.033, 1.7]]),
    ],
    grille: skin.loop([hoodFront, lampShoulder, ...claspLines, grilleEnd, grilleLow, grilleAxis], [0, 0, 0.01, 0.012, 0.035, 0.035, 0.012, 0.01, 0.015, 0]),
    headlamp: skin.loop([eyeBrow, eyeBrowOuter, eyeSide, eyeLow, ...[...claspLines].reverse()], [0.01, 0, 0.012, 0.025, 0.01, 0.012, 0.035, 0.035, 0.012]),
    lampRim: [[...eyeBrow, ...eyeBrowOuter.slice(1)], eyeSide, eyeLow],
    arch: [...fenderArch, ...noseArch.slice(1)],
    hems: [fenderFoot, sillFront, sillRear, cornerFoot],
  };
}

export function bedLines(skin: StreetSkin): BedLines {
  const { line, at, via } = pens(skin);
  const hub = [AXLE_M, WHEEL.radiusM] as const;
  const [high, low] = [archAngle(0.53), archAngle(FOOT_Y)];
  const arch = skin.arch(SIDE_VIEW, hub, ARCH_M, high, Math.PI - low);
  const frontTop = skin.spot(SIDE_VIEW, 1.113, RAIL_Y_M);
  const frontFoot = skin.spot(SIDE_VIEW, 1.113, FOOT_Y);
  const gateTop = at(TAIL_WALL, [0.772, RAIL_Y_M, 2.58]);
  const gateFoot = at(TAIL_WALL, [0.772, 0.775, 2.57]);
  const sideFoot = at(TAIL_WALL, [0.772, 0.56, 2.55]);
  const railSide = via(TAIL_WALL, gateTop, [[0.87, RAIL_Y_M, 2.5], [0.92, RAIL_Y_M, 2.35]], frontTop);
  const gateSide = line(TAIL_WALL, gateTop, gateFoot);
  const cornerSide = line(TAIL_WALL, gateFoot, sideFoot);
  const tailFoot = via(TAIL_WALL, sideFoot, [[0.9, 0.55, 2.45]], arch[0]!);
  const frontSill = line(SIDE_VIEW, arch.at(-1)!, frontFoot);
  const topCentre = skin.spot(REAR_VIEW, 0, RAIL_Y_M);
  const footCentre = skin.spot(REAR_VIEW, 0, 0.775);
  const railGate = line(REAR_VIEW, topCentre, gateTop);
  return {
    side: skin.loop([railSide, line(SIDE_VIEW, frontTop, frontFoot), frontSill, arch, tailFoot, cornerSide, gateSide], [0.006, 0.01, 0.01, 0, 0, 0, 0]),
    tailgate: skin.loop([railGate, gateSide, line(REAR_VIEW, footCentre, gateFoot), line(REAR_VIEW, footCentre, topCentre)], [0, 0.008, 0.012, 0]),
    tailLamp: skin.polygon(
      TAIL_WALL,
      skin.near(TAIL_WALL, [0.786, 0.902, 2.57], [0.9, 0.902, 2.46], [0.915, 0.93, 2.44], [0.92, 1.055, 2.42], [0.935, 1.1, 2.36], [0.935, 1.215, 2.35], [0.786, 1.222, 2.57]),
      [0.01, 0.01, 0.01, 0.02, 0.02, 0.015, 0.01],
    ),
    rails: [railSide, railGate],
    arch,
    hems: [frontSill, tailFoot],
  };
}
