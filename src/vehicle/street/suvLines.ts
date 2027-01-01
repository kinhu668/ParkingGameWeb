// 全尺寸休旅車的板縫、窗框、燈的外框：都是照片上量的點。相鄰的板子共用同一條線。只有右半邊。
import type { FlatKnot, Loop, SurfaceLine } from '../hero/panels';
import { acrossWay, cornerWay, FRONT_VIEW, REAR_VIEW, SIDE_VIEW, TOP_VIEW, wallChart, wrapChart, type Chart, type SurfacePoint } from '../hero/surface';
import type { StreetSkin } from './skin';
import { ARCH_M, AXLE_M, WHEEL } from './suvShape';

/** 側面捲到車頂，也繞過車尾的角。扇子的中心偏左一點點，中線上的點才算在側面這一段。 */
const TAIL_FAN = cornerWay(1, { xM: -1e-7, zM: 1.6 }, 0.9);
export const GIRTH = wrapChart(TAIL_FAN, 0.3, 1.2, 0.5);
export const TAIL_WALL = wallChart(TAIL_FAN, 0.9);
export const NOSE_WALL = wallChart(cornerWay(-1, { xM: 0.6, zM: -1.95 }, 0.4), 0.4);
/** 車頭捲到引擎蓋。 */
export const HOOD_WRAP = wrapChart(acrossWay(-1), 2.1, 0.8, 0.35);

type Spot = readonly [x: number, y: number, z: number];

export interface SuvLines {
  readonly hood: Loop;
  readonly fender: Loop;
  readonly frontDoor: Loop;
  readonly rearDoor: Loop;
  readonly rocker: Loop;
  readonly roof: Loop;
  readonly quarter: Loop;
  readonly spoiler: Loop;
  /** 擾流板的下緣，由中線到側面：底下的那一面從這裡往前走。 */
  readonly spoilerLow: SurfaceLine;
  readonly gate: Loop;
  readonly plateRecess: Loop;
  readonly rearBumper: Loop;
  /** 後保險桿中間，拖車座的蓋子那一格。 */
  readonly hitch: Loop;
  /** 後保險桿中間放踏板的那一段的上緣，與兩側高起來的肩的內緣（由下往上）。 */
  readonly stepEdge: SurfaceLine;
  readonly stepEnd: SurfaceLine;
  readonly frontBumper: Loop;
  readonly chin: Loop;
  readonly windscreen: Loop;
  readonly rearWindow: Loop;
  readonly quarterWindow: Loop;
  readonly cowl: Loop;
  /** 前後門的窗框，與裡面的三片玻璃。 */
  readonly daylight: Loop;
  readonly panes: readonly Loop[];
  readonly headlamp: Loop;
  /** 頭燈上緣的鍍鉻條、下緣的光條沿著它們走。 */
  readonly lampTop: SurfaceLine;
  readonly lampLow: SurfaceLine;
  /** 水箱罩上下兩圈鍍鉻的框，與框裡的開口。 */
  readonly grille: readonly [upper: Loop, lower: Loop];
  readonly grilleOpenings: readonly [upper: Loop, lower: Loop];
  /** 兩層中間的縫，一路通到頭燈。 */
  readonly grilleSlot: Loop;
  readonly intake: Loop;
  readonly tailLamp: Loop;
  /** 尾燈在車側的那一條邊，由上往下。 */
  readonly tailEdge: SurfaceLine;
  /** 下巴、門檻、後保險桿的最下緣：從這裡接到車底。 */
  readonly chinLow: SurfaceLine;
  readonly hems: readonly SurfaceLine[];
  readonly tailHems: readonly SurfaceLine[];
  /** 前、後輪拱的邊，由車尾往車頭。 */
  readonly arches: readonly SurfaceLine[];
}

/** 輪拱的邊在高度 y 的地方是哪個角度（車尾那一側）。 */
const archAngle = (y: number): number => Math.asin((y - WHEEL.radiusM) / ARCH_M);

/** skin 是車身，gate 是沒有保險桿的尾門，spoiler 是車頂後緣的擾流板（suvShape.ts）。 */
export function suvLines(skin: StreetSkin, gate: StreetSkin, spoiler: StreetSkin): SuvLines {
  const line = (chart: Chart, ...knots: readonly (FlatKnot | SurfacePoint)[]): SurfaceLine => skin.trace(chart, knots);
  const at = (chart: Chart, p: Spot, on = skin): SurfacePoint => on.spot(chart, ...(on.near(chart, p)[0] as [number, number]));
  const via = (chart: Chart, from: SurfacePoint, points: readonly Spot[], to: SurfacePoint, on = skin): SurfaceLine => on.trace(chart, [from, ...on.near(chart, ...points), to]);

  // 輪拱：分成幾段，各歸各的板子。
  const [front, rear] = [[-AXLE_M, WHEEL.radiusM], [AXLE_M, WHEEL.radiusM]] as const;
  const [foot, sill, low] = [archAngle(0.37), archAngle(0.47), archAngle(0.415)];
  const [noseSeamAt, tailSeamAt, doorAt] = [Math.PI - archAngle(0.845), archAngle(0.845), Math.PI - archAngle(0.77)];
  /** 一截輪拱：每 0.27 弧度一段（low 粗一倍），分了幾截都一樣密。 */
  const arch = (hub: FlatKnot, from: number, to: number): SurfaceLine => skin.arch(SIDE_VIEW, hub, ARCH_M, from, to, Math.ceil(Math.abs(to - from) / (skin.fine ? 0.27 : 0.6)));
  const frontFoot = arch(front, foot, sill);
  const frontArch = arch(front, sill, noseSeamAt);
  const noseArch = arch(front, noseSeamAt, Math.PI - low);
  const tailArch = arch(rear, low, tailSeamAt);
  const rearArch = arch(rear, tailSeamAt, doorAt);
  const doorArch = arch(rear, doorAt, Math.PI - sill);
  const rearFoot = arch(rear, Math.PI - sill, Math.PI - foot);

  // 車門與門檻。後門的後緣走到輪拱，再沿著輪拱下來。
  const doorTop = skin.spot(SIDE_VIEW, -0.932, 1.266);
  const doorLow = skin.spot(SIDE_VIEW, -0.955, 0.47);
  const splitTop = skin.spot(SIDE_VIEW, 0.206, 1.303);
  const splitLow = skin.spot(SIDE_VIEW, 0.215, 0.47);
  const rearTop = skin.spot(SIDE_VIEW, 1.312, 1.33);
  const doorFront = line(SIDE_VIEW, doorTop, [-0.952, 1.05], [-0.952, 0.78], doorLow);
  const doorSplit = line(SIDE_VIEW, splitTop, [0.192, 1.05], [0.195, 0.8], splitLow);
  const doorRear = line(SIDE_VIEW, rearTop, [1.292, 1.18], [1.278, 1.02], [1.24, 0.88], doorArch[0]!);
  const sillFront = line(SIDE_VIEW, frontArch[0]!, doorLow);
  const sillDoor = line(SIDE_VIEW, doorLow, splitLow);
  const sillRear = line(SIDE_VIEW, splitLow, doorArch.at(-1)!);
  const rockerLow = line(SIDE_VIEW, rearFoot.at(-1)!, frontFoot[0]!);

  // 前後門的窗框：前緣順著前柱，後緣往前斜。
  const daylightLow = line(SIDE_VIEW, doorTop, [-0.4, 1.285], splitTop);
  const daylightLowRear = line(SIDE_VIEW, splitTop, [0.75, 1.317], rearTop);
  const glassRear = skin.spot(SIDE_VIEW, 1.166, 1.75);
  const daylightRear = line(SIDE_VIEW, rearTop, glassRear);
  const daylightTop = line(SIDE_VIEW, glassRear, [0.7, 1.75], [0.25, 1.744], [-0.02, 1.728], [-0.27, 1.676], [-0.47, 1.6], [-0.672, 1.5], [-0.84, 1.385], [-0.917, 1.318], doorTop);

  // 前擋與車頂。
  const cowlCorner = skin.spot(TOP_VIEW, 0.825, -1.26);
  const pillarFoot = skin.spot(TOP_VIEW, 0.795, -1.175);
  const roofCorner = skin.spot(TOP_VIEW, 0.645, -0.465);
  const cowlCentre = skin.spot(TOP_VIEW, 0, -1.45);
  const glassCentre = skin.spot(TOP_VIEW, 0, -1.365);
  const headerCentre = skin.spot(TOP_VIEW, 0, -0.5);
  const cowlFront = line(TOP_VIEW, cowlCentre, [0.4, -1.415], [0.68, -1.33], cowlCorner);
  const glassLow = line(TOP_VIEW, glassCentre, [0.4, -1.325], [0.66, -1.24], pillarFoot);
  const wingTop = line(TOP_VIEW, cowlCorner, pillarFoot);
  const pillarSeam = line(TOP_VIEW, doorTop, pillarFoot);
  const screenSide = line(TOP_VIEW, pillarFoot, [0.755, -0.95], [0.7, -0.69], roofCorner);
  const header = line(TOP_VIEW, headerCentre, [0.35, -0.492], roofCorner);
  const roofRear = skin.spot(TOP_VIEW, 0.625, 2.16);
  const drip = line(TOP_VIEW, roofCorner, [0.63, 0], [0.625, 0.6], [0.625, 1.4], roofRear);
  const roofEnd = skin.spot(TOP_VIEW, 0, 2.16);
  const roofTail = line(TOP_VIEW, roofEnd, [0.3, 2.16], roofRear);

  // 擾流板：後面那一段車頂，往下包到側面；下緣在尾門玻璃的前面伸出去。
  const wingLow = at(GIRTH, [0.71, 1.748, 2.185]);
  const wingSide = via(GIRTH, roofRear, [[0.685, 1.775, 2.168]], wingLow);
  const wingCentre = spoiler.spot(REAR_VIEW, 0, 1.737);
  const spoilerLow = via(TAIL_WALL, wingCentre, [[0.3, 1.737, 2.39], [0.55, 1.738, 2.38], [0.67, 1.741, 2.32]], wingLow, spoiler);

  // 尾門：玻璃、燈的內緣、保險桿的踏板以上。
  const glassTop = gate.spot(REAR_VIEW, 0.635, 1.748);
  const gateCorner = gate.spot(REAR_VIEW, 0.712, 1.342);
  const gateMiddle = gate.spot(REAR_VIEW, 0, 1.335);
  const glassTopCentre = gate.spot(REAR_VIEW, 0, 1.752);
  const wingTuck = via(GIRTH, wingLow, [[0.69, 1.748, 2.27]], glassTop);
  const glassSide = line(GIRTH, glassTop, ...skin.near(GIRTH, [0.675, 1.55, 2.35]), gateCorner);
  const gateTop = gate.trace(REAR_VIEW, [gateMiddle, [0.4, 1.337], gateCorner]);
  const lampInner = gate.spot(REAR_VIEW, 0.722, 0.938);
  const lampInside = line(GIRTH, gateCorner, lampInner);
  const gateLow = gate.spot(REAR_VIEW, 0.722, 0.7);
  const gateFloor = gate.spot(REAR_VIEW, 0, 0.7);

  // 尾燈：直立的一長條，繞過車角到側面。
  const lampTop = at(GIRTH, [0.875, 1.335, 2.34]);
  const lampFoot = at(GIRTH, [0.965, 0.938, 2.36]);
  const lampCap = via(GIRTH, gateCorner, [[0.8, 1.341, 2.4]], lampTop);
  const lampOuter = via(GIRTH, lampTop, [[0.93, 1.25, 2.34], [0.96, 1.1, 2.345]], lampFoot);
  const lampFloor = line(TAIL_WALL, lampFoot, lampInner);

  // 後保險桿。
  const bumperSeam = line(SIDE_VIEW, tailArch.at(-1)!, [1.83, 0.905], [2.06, 0.93], lampFoot);
  const bumperHeel = at(TAIL_WALL, [0.95, 0.425, 2.2]);
  const tailCentre = skin.spot(REAR_VIEW, 0, 0.415);
  const tailLow = via(TAIL_WALL, tailCentre, [[0.4, 0.415, 2.55], [0.75, 0.418, 2.5]], bumperHeel);
  const heelLow = line(TAIL_WALL, bumperHeel, tailArch[0]!);
  const stepCorner = skin.spot(REAR_VIEW, 0.722, 0.665);
  const stepCentre = skin.spot(REAR_VIEW, 0, 0.665);
  const stepEdge = line(REAR_VIEW, stepCentre, stepCorner);
  const stepEnd = line(REAR_VIEW, stepCorner, [0.722, 0.8], lampInner);

  // 車頭：引擎蓋的前緣壓在頭燈與水箱罩上面。
  const noseCentre = skin.spot(FRONT_VIEW, 0, 1.122);
  const lampInTop = skin.spot(FRONT_VIEW, 0.7, 1.117);
  const lampInLow = skin.spot(FRONT_VIEW, 0.645, 0.772);
  const hoodCorner = at(NOSE_WALL, [0.838, 1.12, -2.215]);
  const eyeTip = at(NOSE_WALL, [0.936, 1.117, -1.998]);
  const eyeLowTip = at(NOSE_WALL, [0.942, 0.882, -2.095]);
  const hoodFront = line(FRONT_VIEW, noseCentre, [0.4, 1.121], lampInTop);
  const eyeTopInner = line(NOSE_WALL, lampInTop, hoodCorner);
  const eyeTopOuter = line(NOSE_WALL, hoodCorner, eyeTip);
  const notchTop = at(NOSE_WALL, [0.895, 0.985, -2.19]);
  const notchLow = at(NOSE_WALL, [0.886, 0.895, -2.22]);
  const eyeUpper = via(NOSE_WALL, eyeTip, [[0.946, 1.06, -2.025], [0.932, 1.017, -2.095]], notchTop);
  const eyeNotch = line(NOSE_WALL, notchTop, notchLow);
  const eyeLower = line(NOSE_WALL, notchLow, eyeLowTip);
  const eyeLow = via(NOSE_WALL, eyeLowTip, [[0.93, 0.844, -2.14], [0.896, 0.812, -2.26], [0.78, 0.787, -2.41]], lampInLow);
  const hoodSide = line(TOP_VIEW, cowlCorner, [0.818, -1.5], [0.812, -1.85], [0.825, -2.08], hoodCorner);
  const noseSeam = line(SIDE_VIEW, eyeLowTip, [-1.97, 0.886], [-1.83, 0.88], frontArch.at(-1)!);
  const grilleCentre = skin.spot(FRONT_VIEW, 0, 0.7);
  const grilleLow = line(FRONT_VIEW, grilleCentre, [0.3, 0.706], [0.52, 0.731], lampInLow);
  // 水箱罩上下兩圈框，中間的縫接到頭燈的內緣。
  const [slotHigh, slotLow] = [0.958, 0.925].map((y) => skin.spot(FRONT_VIEW, 0.645 + (0.055 * (y - 0.772)) / 0.345, y)) as [SurfacePoint, SurfacePoint];
  const [slotHighCentre, slotLowCentre] = [0.958, 0.925].map((y) => skin.spot(FRONT_VIEW, 0, y)) as [SurfacePoint, SurfacePoint];
  const [endHigh, endSlot, endLow] = [line(FRONT_VIEW, lampInTop, slotHigh), line(FRONT_VIEW, slotHigh, slotLow), line(FRONT_VIEW, slotLow, lampInLow)];
  const [barHigh, barLow] = [line(FRONT_VIEW, slotHighCentre, slotHigh), line(FRONT_VIEW, slotLowCentre, slotLow)];
  const noseFoot = skin.spot(FRONT_VIEW, 0, 0.415);
  const chinFoot = skin.spot(FRONT_VIEW, 0, 0.27);
  const chinHeel = at(NOSE_WALL, [0.95, 0.235, -2.02]);
  const noseLow = via(NOSE_WALL, noseFoot, [[0.5, 0.415, -2.55], [0.8, 0.413, -2.47]], noseArch.at(-1)!);
  const chinLow = via(NOSE_WALL, chinFoot, [[0.5, 0.266, -2.5], [0.8, 0.245, -2.42]], chinHeel);
  const chinRear = line(NOSE_WALL, noseArch.at(-1)!, chinHeel);

  const poly = (chart: Chart, round: number | readonly number[], ...corners: readonly FlatKnot[]): Loop => skin.polygon(chart, corners, round);
  const window = (round: number | readonly number[], ...sides: (readonly FlatKnot[])[]): Loop =>
    skin.loop(sides.map((side, i) => skin.trace(SIDE_VIEW, [...side, sides[(i + 1) % sides.length]![0]!])), round);

  return {
    hood: skin.loop([hoodFront, eyeTopInner, hoodSide, cowlFront, line(TOP_VIEW, cowlCentre, noseCentre)], [0, 0, 0.02, 0, 0]),
    fender: skin.loop([wingTop, hoodSide, eyeTopOuter, eyeUpper, eyeNotch, eyeLower, noseSeam, frontArch, sillFront, doorFront, pillarSeam], [0, 0, 0, 0.014, 0.03, 0, 0, 0, 0, 0, 0]),
    frontDoor: skin.loop([doorFront, sillDoor, doorSplit, daylightLow], [0, 0.03, 0.02, 0]),
    rearDoor: skin.loop([doorSplit, sillRear, doorArch, doorRear, daylightLowRear], [0, 0.02, 0, 0, 0]),
    rocker: skin.loop([sillFront, sillDoor, sillRear, rearFoot, rockerLow, frontFoot], 0),
    roof: skin.loop([header, drip, roofTail, line(TOP_VIEW, roofEnd, headerCentre)], [0, 0, 0, 0]),
    quarter: skin.loop([pillarSeam, screenSide, drip, wingSide, wingTuck, glassSide, lampCap, lampOuter, bumperSeam, rearArch, doorRear, daylightRear, daylightTop],
      [0, 0, 0, 0, 0, 0, 0, 0.02, 0, 0, 0, 0, 0.05]),
    spoiler: spoiler.loop([roofTail, wingSide, spoilerLow, spoiler.trace(TOP_VIEW, [roofEnd, [0, 2.3], [0, 2.36]]).concat(spoiler.trace(REAR_VIEW, [[0, 1.77], wingCentre]))], [0, 0, 0.02, 0]),
    spoilerLow,
    gate: gate.loop([gateTop, gate.trace(REAR_VIEW, [gateCorner, lampInner]), gate.trace(REAR_VIEW, [lampInner, gateLow]), gate.trace(REAR_VIEW, [gateLow, gateFloor]), gate.trace(REAR_VIEW, [gateFloor, gateMiddle])], [0, 0, 0, 0.02, 0]),
    plateRecess: gate.polygon(REAR_VIEW, [[0, 0.905], [0.3, 0.905], [0.345, 1.165], [0, 1.165]], [0, 0.05, 0.02, 0]),
    rearBumper: skin.loop([bumperSeam, lampFloor, stepEnd, stepEdge, line(REAR_VIEW, stepCentre, tailCentre), tailLow, heelLow, tailArch], [0, 0, 0, 0, 0, 0, 0, 0]),
    hitch: poly(REAR_VIEW, [0, 0.02, 0.02, 0], [0, 0.462], [0.17, 0.462], [0.2, 0.572], [0, 0.572]),
    stepEdge,
    stepEnd,
    frontBumper: skin.loop([grilleLow, eyeLow, noseSeam, noseArch, noseLow, line(FRONT_VIEW, noseFoot, grilleCentre)], [0, 0, 0, 0, 0, 0]),
    chin: skin.loop([noseLow, chinRear, chinLow, line(FRONT_VIEW, chinFoot, noseFoot)], [0, 0, 0.03, 0]),
    windscreen: skin.loop([glassLow, screenSide, header, line(TOP_VIEW, headerCentre, glassCentre)], [0, 0.03, 0.06, 0]),
    rearWindow: gate.loop([gate.trace(REAR_VIEW, [glassTopCentre, glassTop]), gate.trace(REAR_VIEW, [glassTop, [0.677, 1.55], gateCorner]), gateTop, gate.trace(REAR_VIEW, [gateMiddle, glassTopCentre])], [0, 0.01, 0.02, 0]),
    quarterWindow: window([0.03, 0.03, 0.04, 0.03], [[1.625, 1.355]], [[2.285, 1.358], [2.24, 1.54]], [[2.178, 1.735]], [[1.452, 1.746]]),
    cowl: skin.loop([cowlFront, wingTop, glassLow, line(TOP_VIEW, glassCentre, cowlCentre)], 0),
    daylight: skin.loop([daylightLow, daylightLowRear, daylightRear, daylightTop], [0.05, 0, 0.03, 0.04]),
    panes: [
      window([0.03, 0.01, 0.015, 0.02], [[-0.865, 1.292], [-0.4, 1.306]], [[0.12, 1.322]], [[0.085, 1.715], [-0.06, 1.702], [-0.27, 1.652], [-0.47, 1.577], [-0.66, 1.48]], [[-0.835, 1.35]]),
      window([0.01, 0.01, 0.015, 0.02], [[0.29, 1.327], [0.6, 1.336]], [[1.02, 1.342]], [[0.915, 1.729], [0.6, 1.729]], [[0.262, 1.724]]),
      window([0.01, 0.015, 0.015, 0.01], [[1.062, 1.343]], [[1.278, 1.349]], [[1.128, 1.727]], [[0.957, 1.729]]),
    ],
    headlamp: skin.loop([eyeTopInner, eyeTopOuter, eyeUpper, eyeNotch, eyeLower, eyeLow, endLow, endSlot, endHigh], [0.01, 0, 0.014, 0.03, 0.01, 0.014, 0.006, 0, 0]),
    lampTop: [...eyeTopInner, ...eyeTopOuter.slice(1)],
    lampLow: eyeLow,
    grille: [
      skin.loop([hoodFront, endHigh, barHigh, line(FRONT_VIEW, slotHighCentre, noseCentre)], [0, 0, 0, 0]),
      skin.loop([barLow, endLow, grilleLow, line(FRONT_VIEW, grilleCentre, slotLowCentre)], [0, 0, 0, 0]),
    ],
    grilleSlot: skin.loop([barHigh, endSlot, barLow, line(FRONT_VIEW, slotLowCentre, slotHighCentre)], 0),
    grilleOpenings: [
      poly(FRONT_VIEW, [0, 0.03, 0.015, 0], [0, 0.985], [0.56, 0.985], [0.578, 1.086], [0, 1.086]),
      poly(FRONT_VIEW, [0, 0.05, 0.04, 0.015, 0], [0, 0.732], [0.43, 0.735], [0.522, 0.766], [0.548, 0.897], [0, 0.897]),
    ],
    intake: poly(NOSE_WALL, [0, 0.03, 0.03, 0], [0, 0.45], ...skin.near(NOSE_WALL, [0.915, 0.452, -2.4], [0.925, 0.557, -2.4]), [0, 0.557]),
    tailLamp: skin.loop([lampCap, lampOuter, lampFloor, lampInside], [0.012, 0.02, 0.012, 0.012]),
    tailEdge: lampOuter,
    chinLow,
    hems: [rockerLow],
    tailHems: [tailLow, heelLow],
    arches: [[...frontFoot, ...frontArch.slice(1), ...noseArch.slice(1)], [...tailArch, ...rearArch.slice(1), ...doorArch.slice(1), ...rearFoot.slice(1)]],
  };
}
