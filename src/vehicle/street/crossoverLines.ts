// 小型跨界休旅車的板縫、窗框、燈與黑色飾板的外框：都是照片上量的點。相鄰的板子共用同一條線。只有右半邊。
import type { FlatKnot, Loop, SurfaceLine } from '../hero/panels';
import { acrossWay, cornerWay, FRONT_VIEW, REAR_VIEW, SIDE_VIEW, TOP_VIEW, wallChart, wrapChart, type Chart, type SurfacePoint } from '../hero/surface';
import { ARCH_M, ARCH_TRIM_M, ARCH_Y_M, AXLE_M } from './crossoverShape';
import type { StreetSkin } from './skin';

/** 側面捲到車頂，也繞過車尾的角。扇子的中心偏左一點點，中線上的點才算在側面這一段。 */
const TAIL_FAN = cornerWay(1, { xM: -1e-7, zM: 1.5 }, 0.8);
export const GIRTH = wrapChart(TAIL_FAN, 0.25, 0.75, 0.5);
export const TAIL_WALL = wallChart(TAIL_FAN, 0.5);
export const NOSE_WALL = wallChart(cornerWay(-1, { xM: 0.3, zM: -1.55 }, 0.6), 0.5);
/** 車頭捲到引擎蓋、尾門上緣捲到車頂。 */
export const HOOD_WRAP = wrapChart(acrossWay(-1), 1.8, 0.6, 0.35);
export const ROOF_WRAP = wrapChart(acrossWay(1), 1.5, 1.25, 0.35);

type Spot = readonly [x: number, y: number, z: number];

export interface CrossoverLines {
  readonly hood: Loop;
  readonly fender: Loop;
  readonly frontDoor: Loop;
  readonly rearDoor: Loop;
  readonly roof: Loop;
  readonly quarter: Loop;
  /** 後輪拱後面、尾燈下面的那一塊。 */
  readonly corner: Loop;
  readonly hatch: Loop;
  readonly plateRecess: Loop;
  /** 尾翼底下的黑色橫帶。 */
  readonly brow: Loop;
  readonly frontBumper: Loop;
  readonly windscreen: Loop;
  readonly rearWindow: Loop;
  readonly cowl: Loop;
  /** 側窗的整個框，與裡面的三片玻璃。 */
  readonly daylight: Loop;
  readonly panes: readonly Loop[];
  /** 黑色飾板：前後輪拱、門檻、前後保險桿的下半。 */
  readonly archTrims: readonly Loop[];
  readonly sill: Loop;
  /** 門檻飾板上那道長條，由車尾往車頭。 */
  readonly sillRib: SurfaceLine;
  readonly chin: Loop;
  readonly heel: Loop;
  readonly headlamp: Loop;
  readonly lampTop: SurfaceLine;
  readonly lampLow: SurfaceLine;
  readonly grille: Loop;
  readonly grilleTop: SurfaceLine;
  readonly intake: Loop;
  readonly fogPocket: Loop;
  readonly tailLamps: readonly [outer: Loop, inner: Loop];
  /** 尾門玻璃下面的鍍鉻橫條。 */
  readonly tailStrip: Loop;
  /** 飾板的最下緣：從這裡接到車底。 */
  readonly hems: readonly SurfaceLine[];
  /** 前、後輪拱的開口，由車尾往車頭。 */
  readonly arches: readonly SurfaceLine[];
}

export function crossoverLines(skin: StreetSkin): CrossoverLines {
  const line = (chart: Chart, ...knots: readonly (FlatKnot | SurfacePoint)[]): SurfaceLine => skin.trace(chart, knots);
  const at = (chart: Chart, p: Spot): SurfacePoint => skin.spot(chart, ...(skin.near(chart, p)[0] as [number, number]));
  const via = (chart: Chart, from: SurfacePoint, points: readonly Spot[], to: SurfacePoint): SurfaceLine => line(chart, from, ...skin.near(chart, ...points), to);
  /** 輪拱上的一段：高度 y 換成角度，side 1 是車尾那一側、−1 是車頭那一側。 */
  const angle = (radiusM: number, y: number, side: 1 | -1): number => (side === 1 ? Math.asin((y - ARCH_Y_M) / radiusM) : Math.PI - Math.asin((y - ARCH_Y_M) / radiusM));
  const arc = (axleZM: number, radiusM: number, from: number, to: number): SurfaceLine => skin.arch(SIDE_VIEW, [axleZM, ARCH_Y_M], radiusM, from, to);

  // 輪拱飾板的外緣：分成幾段，各歸各的板子。
  const [stepY, chinY, sillY, heelY] = [0.53, 0.497, 0.522, 0.57];
  const [noseHit, doorHit, cornerHit] = [Math.PI - 0.82, Math.PI / 2 + 0.287, Math.PI / 2 - 0.483];
  const outer = {
    fender: arc(-AXLE_M, ARCH_TRIM_M, angle(ARCH_TRIM_M, stepY, 1), noseHit),
    bumper: arc(-AXLE_M, ARCH_TRIM_M, noseHit, angle(ARCH_TRIM_M, chinY, -1)),
    door: arc(AXLE_M, ARCH_TRIM_M, doorHit, angle(ARCH_TRIM_M, sillY, -1)),
    quarter: arc(AXLE_M, ARCH_TRIM_M, cornerHit, doorHit),
    corner: arc(AXLE_M, ARCH_TRIM_M, angle(ARCH_TRIM_M, heelY, 1), cornerHit),
  };
  const [sillLowY, chinLowY, heelLowY] = [0.262, 0.262, 0.3];
  const inner = {
    sillFront: arc(-AXLE_M, ARCH_M, angle(ARCH_M, sillLowY, 1), angle(ARCH_M, stepY, 1)),
    front: arc(-AXLE_M, ARCH_M, angle(ARCH_M, stepY, 1), angle(ARCH_M, chinY, -1)),
    chin: arc(-AXLE_M, ARCH_M, angle(ARCH_M, chinY, -1), angle(ARCH_M, chinLowY, -1)),
    heel: arc(AXLE_M, ARCH_M, angle(ARCH_M, heelLowY, 1), angle(ARCH_M, heelY, 1)),
    rear: arc(AXLE_M, ARCH_M, angle(ARCH_M, heelY, 1), angle(ARCH_M, sillY, -1)),
    sillRear: arc(AXLE_M, ARCH_M, angle(ARCH_M, sillY, -1), angle(ARCH_M, sillLowY, -1)),
  };
  const across = (a: SurfacePoint, b: SurfacePoint): SurfaceLine => line(SIDE_VIEW, a, b);
  const feet = {
    step: across(outer.fender[0]!, inner.front[0]!),
    chin: across(outer.bumper.at(-1)!, inner.front.at(-1)!),
    heel: across(outer.corner[0]!, inner.rear[0]!),
    sill: across(outer.door.at(-1)!, inner.rear.at(-1)!),
  };

  // 車門與門檻飾板的上緣：前端高一階。
  const sailFoot = skin.spot(SIDE_VIEW, -0.91, 1.1);
  const doorFrontLow = skin.spot(SIDE_VIEW, -0.846, stepY - 0.001);
  const stepTop = skin.spot(SIDE_VIEW, -0.765, stepY - 0.003);
  const stepLow = skin.spot(SIDE_VIEW, -0.733, 0.49);
  const splitTop = skin.spot(SIDE_VIEW, 0.281, 1.14);
  const splitLow = skin.spot(SIDE_VIEW, 0.225, 0.506);
  const doorRearTop = skin.spot(SIDE_VIEW, 1.262, 1.198);
  const doorFront = line(SIDE_VIEW, sailFoot, [-0.862, 1.04], [-0.846, 0.95], [-0.84, 0.8], [-0.842, 0.65], doorFrontLow);
  const doorSplit = line(SIDE_VIEW, splitTop, [0.215, 1.085], [0.19, 1.01], [0.186, 0.85], [0.18, 0.7], [0.195, 0.57], splitLow);
  const doorRear = line(SIDE_VIEW, doorRearTop, [1.285, 1.14], [1.274, 1.01], [1.235, 0.92], outer.door[0]!);
  const sillEdge = [across(feet.step[0]!, doorFrontLow), across(doorFrontLow, stepTop), across(stepTop, stepLow), across(stepLow, splitLow), across(splitLow, feet.sill[0]!)] as const;
  const sillLow = across(inner.sillRear.at(-1)!, inner.sillFront[0]!);

  // 側窗的框：上緣與車頂平行，後面收成一個圓鼻子。
  const tip = skin.spot(SIDE_VIEW, -0.875, 1.114);
  const daylightLow = line(SIDE_VIEW, tip, [-0.55, 1.118], [-0.1, 1.13], splitTop);
  const daylightLowRear = line(SIDE_VIEW, splitTop, [0.75, 1.164], doorRearTop);
  const daylightTop = line(SIDE_VIEW, doorRearTop, [1.47, 1.246], [1.6, 1.3], [1.685, 1.36], [1.683, 1.412], [1.6, 1.462], [1.37, 1.512], [1.09, 1.541], [0.7, 1.56], [0.27, 1.562], [0.05, 1.548], [-0.2, 1.498], [-0.45, 1.39], [-0.7, 1.24], tip);

  // 前擋、車頂。
  const cowlCorner = skin.spot(TOP_VIEW, 0.69, -1.045);
  const pillarFoot = skin.spot(TOP_VIEW, 0.69, -0.985);
  const roofCorner = skin.spot(TOP_VIEW, 0.545, -0.27);
  const cowlCentre = skin.spot(TOP_VIEW, 0, -1.17);
  const glassCentre = skin.spot(TOP_VIEW, 0, -1.085);
  const headerCentre = skin.spot(TOP_VIEW, 0, -0.4);
  const roofRearCentre = skin.spot(TOP_VIEW, 0, 1.71);
  const roofRearCorner = skin.spot(TOP_VIEW, 0.5, 1.69);
  const cowlFront = line(TOP_VIEW, cowlCentre, [0.3, -1.155], [0.56, -1.1], cowlCorner);
  const glassLow = line(TOP_VIEW, glassCentre, [0.3, -1.075], [0.56, -1.03], pillarFoot);
  const wingTop = line(TOP_VIEW, cowlCorner, pillarFoot);
  const pillarSeam = line(TOP_VIEW, sailFoot, pillarFoot);
  const screenSide = line(TOP_VIEW, pillarFoot, [0.665, -0.83], [0.607, -0.53], roofCorner);
  const header = line(TOP_VIEW, headerCentre, [0.3, -0.37], roofCorner);
  const drip = line(TOP_VIEW, roofCorner, [0.515, -0.1], [0.5, 0.3], [0.497, 1], roofRearCorner);
  const roofRear = line(TOP_VIEW, roofRearCentre, roofRearCorner);

  // L 形尾燈：直的一段在後柱上，橫的一段往前伸進葉子板、往內伸到尾門上。
  const lampTip = at(GIRTH, [0.729, 1.192, 1.725]);
  const lampTop = at(GIRTH, [0.565, 1.486, 1.79]);
  const lampTopIn = at(GIRTH, [0.533, 1.481, 1.86]);
  const splitHigh = at(GIRTH, [0.596, 1.198, 2.11]);
  const split = at(GIRTH, [0.648, 1.06, 2.146]);
  const innerTip = skin.spot(REAR_VIEW, 0.266, 1.15);
  const innerLow = skin.spot(REAR_VIEW, 0.393, 1.046);
  const elbow = at(GIRTH, [0.663, 1.248, 1.985]);
  const lampBrow = via(GIRTH, lampTip, [[0.7, 1.222, 1.84]], elbow);
  const lampPost = via(GIRTH, elbow, [[0.629, 1.33, 1.94], [0.598, 1.41, 1.868]], lampTop);
  const lampCap = line(GIRTH, lampTop, lampTopIn);
  const lampGlass = via(GIRTH, lampTopIn, [[0.577, 1.35, 1.981], [0.598, 1.25, 2.065]], splitHigh);
  const lampDivide = line(GIRTH, splitHigh, split);
  const lampUnder = via(GIRTH, lampTip, [[0.782, 1.115, 1.918], [0.752, 1.074, 2.06]], split);
  const stripLow = line(REAR_VIEW, innerTip, [0.45, 1.163], splitHigh);
  const stripLowCentre = skin.spot(REAR_VIEW, 0, 1.126);
  const stripLowIn = line(REAR_VIEW, stripLowCentre, [0.15, 1.132], innerTip);
  const innerEnd = line(REAR_VIEW, innerTip, innerLow);
  const innerUnder = line(REAR_VIEW, innerLow, [0.53, 1.051], split);

  // 尾門、後擋、後輪後面的那一塊。
  const stripTopCentre = skin.spot(REAR_VIEW, 0, 1.19);
  const glassTopCentre = skin.spot(REAR_VIEW, 0, 1.505);
  const stripTop = line(REAR_VIEW, stripTopCentre, [0.3, 1.194], splitHigh);
  const glassTop = line(REAR_VIEW, glassTopCentre, [0.3, 1.5], lampTopIn);
  const capSide = line(ROOF_WRAP, roofRearCorner, lampTop);
  const hatchLow = at(TAIL_WALL, [0.598, 0.604, 2.216]);
  const hatchCentre = skin.spot(REAR_VIEW, 0, 0.61);
  const hatchSide = via(TAIL_WALL, split, [[0.64, 0.97, 2.163], [0.627, 0.81, 2.173], [0.62, 0.7, 2.182], [0.604, 0.645, 2.2]], hatchLow);
  const hatchBottom = line(REAR_VIEW, hatchCentre, hatchLow);
  const heelTop = via(TAIL_WALL, hatchLow, [[0.752, 0.6, 2.13], [0.83, 0.585, 1.99]], outer.corner[0]!);
  const cornerTop = at(GIRTH, [0.778, 1.121, 1.885]);
  const cornerKnot = lampUnder.reduce((best, p) => (Math.hypot(p.y - cornerTop.y, p.z - cornerTop.z) < Math.hypot(best.y - cornerTop.y, best.z - cornerTop.z) ? p : best));
  const cut = lampUnder.indexOf(cornerKnot);
  const cornerSeam = via(GIRTH, cornerKnot, [[0.845, 1.0, 1.755], [0.855, 0.88, 1.62]], outer.corner.at(-1)!);
  const heelCentre = skin.spot(REAR_VIEW, 0, 0.36);
  const heelSide = at(TAIL_WALL, [0.78, 0.345, 2.1]);
  const heelLow = via(TAIL_WALL, heelCentre, [[0.4, 0.36, 2.25]], heelSide);
  const heelFoot = line(TAIL_WALL, heelSide, inner.heel[0]!);

  // 車頭：引擎蓋前緣壓著頭燈與水箱罩，鍍鉻飾條從水箱罩掃進燈的下緣。
  const hoodCentre = skin.spot(FRONT_VIEW, 0, 0.924);
  const lampIn = skin.spot(NOSE_WALL, ...(skin.near(NOSE_WALL, [0.388, 0.911, -2.122])[0] as [number, number]));
  const lampBack = at(NOSE_WALL, [0.754, 1.014, -1.583]);
  const lampRear = at(NOSE_WALL, [0.782, 0.872, -1.818]);
  const lampFoot = at(NOSE_WALL, [0.52, 0.77, -2.148]);
  const hoodFront = line(NOSE_WALL, hoodCentre, ...skin.near(NOSE_WALL, [0.2, 0.919, -2.16]), lampIn);
  const eyeTop = via(NOSE_WALL, lampIn, [[0.549, 0.939, -2.036], [0.67, 0.971, -1.902], [0.738, 0.998, -1.702]], lampBack);
  const eyeRear = via(NOSE_WALL, lampBack, [[0.774, 0.94, -1.7]], lampRear);
  const eyeLow = via(NOSE_WALL, lampRear, [[0.729, 0.831, -1.976], [0.61, 0.797, -2.09]], lampFoot);
  const hoodSide = via(TOP_VIEW, cowlCorner, [[0.74, 1.1, -1.18], [0.752, 1.06, -1.38], [0.749, 1.035, -1.53]], lampBack);
  const noseSeam = via(NOSE_WALL, lampRear, [[0.825, 0.81, -1.73]], outer.bumper[0]!);
  const grilleEnd = via(NOSE_WALL, lampIn, [[0.462, 0.858, -2.139]], lampFoot);
  const grilleCentre = skin.spot(FRONT_VIEW, 0, 0.634);
  const grilleLow = via(NOSE_WALL, grilleCentre, [[0.24, 0.633, -2.26], [0.35, 0.648, -2.24], [0.44, 0.72, -2.19]], lampFoot);
  const chinCentre = skin.spot(FRONT_VIEW, 0, 0.548);
  const brow = at(NOSE_WALL, [0.415, 0.541, -2.225]);
  const browLow = at(NOSE_WALL, [0.5, 0.465, -2.2]);
  const chinTop = line(FRONT_VIEW, chinCentre, brow);
  const chinStep = line(NOSE_WALL, brow, browLow);
  const chinSide = via(NOSE_WALL, browLow, [[0.624, 0.472, -2.146], [0.785, 0.486, -2.015]], feet.chin[0]!);
  const chinFoot = skin.spot(FRONT_VIEW, 0, 0.25);
  const chinLow = via(NOSE_WALL, chinFoot, [[0.45, 0.25, -2.2], [0.7, 0.252, -2.07]], inner.chin.at(-1)!);

  const poly = (chart: Chart, round: number | readonly number[], ...corners: readonly FlatKnot[]): Loop => skin.polygon(chart, corners, round);
  const window = (round: number | readonly number[], ...sides: (readonly FlatKnot[])[]): Loop =>
    skin.loop(sides.map((side, i) => skin.trace(SIDE_VIEW, [...side, sides[(i + 1) % sides.length]![0]!])), round);

  return {
    hood: skin.loop([hoodFront, eyeTop, hoodSide, cowlFront, line(HOOD_WRAP, cowlCentre, hoodCentre)], [0, 0, 0.012, 0.02, 0]),
    fender: skin.loop([wingTop, hoodSide, eyeRear, noseSeam, outer.fender, sillEdge[0], doorFront, pillarSeam], [0.004, 0.006, 0.006, 0.006, 0.006, 0, 0.004, 0.006]),
    frontDoor: skin.loop([across(tip, sailFoot), doorFront, sillEdge[1], sillEdge[2], sillEdge[3], doorSplit, daylightLow], [0.006, 0.006, 0.006, 0.008, 0.008, 0.01, 0.004]),
    rearDoor: skin.loop([doorSplit, sillEdge[4], outer.door, doorRear, daylightLowRear], [0.004, 0.01, 0.006, 0.006, 0.006]),
    roof: skin.loop([header, drip, roofRear, line(TOP_VIEW, roofRearCentre, headerCentre)], [0, 0.03, 0.006, 0]),
    quarter: skin.loop([pillarSeam, screenSide, drip, capSide, lampPost, lampBrow, lampUnder.slice(0, cut + 1), cornerSeam, outer.quarter, doorRear, daylightTop, across(tip, sailFoot)],
      [0.004, 0.004, 0, 0, 0, 0.02, 0.014, 0.004, 0.006, 0.004, 0, 0.006]),
    corner: skin.loop([cornerSeam, lampUnder.slice(cut), hatchSide, heelTop, outer.corner], [0.004, 0.006, 0.006, 0.006, 0.006]),
    hatch: skin.loop([stripLowIn, innerEnd, innerUnder, hatchSide, hatchBottom, line(REAR_VIEW, hatchCentre, stripLowCentre)], [0, 0.006, 0.012, 0.006, 0.014, 0]),
    plateRecess: poly(REAR_VIEW, [0, 0.03, 0.02, 0.02, 0], [0, 0.655], [0.47, 0.663], [0.42, 0.74], [0.315, 0.833], [0, 0.838]),
    brow: skin.loop([roofRear, capSide, lampCap, glassTop, line(ROOF_WRAP, glassTopCentre, roofRearCentre)], 0),
    frontBumper: skin.loop([grilleLow, eyeLow, noseSeam, outer.bumper, chinSide, chinStep, chinTop, line(FRONT_VIEW, chinCentre, grilleCentre)], [0, 0.006, 0.006, 0.006, 0.006, 0.02, 0.02, 0]),
    windscreen: skin.loop([glassLow, screenSide, header, line(TOP_VIEW, headerCentre, glassCentre)], [0, 0.03, 0.05, 0]),
    rearWindow: skin.loop([stripTop, lampGlass, glassTop, line(REAR_VIEW, glassTopCentre, stripTopCentre)], [0, 0.01, 0.03, 0]),
    cowl: skin.loop([cowlFront, wingTop, glassLow, line(TOP_VIEW, glassCentre, cowlCentre)], 0),
    daylight: skin.loop([daylightLow, daylightLowRear, daylightTop], [0.02, 0, 0]),
    panes: [
      window([0.01, 0.01, 0.02, 0.04, 0.02], [[-0.655, 1.14], [-0.2, 1.147]], [[0.162, 1.157]], [[0.212, 1.542], [0.03, 1.526], [-0.2, 1.475], [-0.42, 1.38]], [[-0.64, 1.25]]),
      window([0.01, 0.01, 0.02, 0.02], [[0.385, 1.164], [0.75, 1.182]], [[1.09, 1.206]], [[0.985, 1.526], [0.7, 1.538]], [[0.395, 1.542]]),
      window([0.01, 0.05, 0.05, 0.015], [[1.285, 1.222], [1.46, 1.263], [1.58, 1.314]], [[1.657, 1.372]], [[1.645, 1.405], [1.56, 1.452], [1.35, 1.493]], [[1.105, 1.518]]),
    ],
    archTrims: [
      skin.loop([outer.fender, outer.bumper, feet.chin, inner.front, feet.step], 0),
      skin.loop([outer.corner, outer.quarter, outer.door, feet.sill, inner.rear, feet.heel], 0),
    ],
    sill: skin.loop([feet.step, ...sillEdge, feet.sill, inner.sillRear, sillLow, inner.sillFront], [0, 0, 0, 0.008, 0.008, 0, 0, 0, 0, 0]),
    sillRib: line(SIDE_VIEW, [0.88, 0.468], [0.3, 0.436], [-0.74, 0.416]),
    chin: skin.loop([chinTop, chinStep, chinSide, feet.chin, inner.chin, chinLow, line(FRONT_VIEW, chinFoot, chinCentre)], [0, 0.02, 0.02, 0, 0, 0, 0]),
    heel: skin.loop([hatchBottom, heelTop, feet.heel, inner.heel, heelFoot, heelLow, line(REAR_VIEW, heelCentre, hatchCentre)], [0, 0, 0, 0, 0, 0.03, 0]),
    headlamp: skin.loop([eyeTop, eyeRear, eyeLow, grilleEnd], [0.004, 0.012, 0.03, 0.008]),
    lampTop: eyeTop,
    lampLow: eyeLow,
    grille: skin.loop([hoodFront, grilleEnd, grilleLow, line(FRONT_VIEW, grilleCentre, hoodCentre)], [0, 0.004, 0.004, 0]),
    grilleTop: hoodFront,
    intake: poly(NOSE_WALL, [0, 0.012, 0.012, 0], [0, 0.375], [0.425, 0.375], [0.392, 0.492], [0, 0.496]),
    fogPocket: poly(NOSE_WALL, [0.02, 0.02, 0.03, 0.015], ...skin.near(NOSE_WALL, [0.59, 0.372, -2.16], [0.765, 0.392, -2.045], [0.79, 0.462, -2.01], [0.535, 0.446, -2.19])),
    tailLamps: [
      skin.loop([lampBrow, lampPost, lampCap, lampGlass, lampDivide, lampUnder], [0.014, 0.02, 0.006, 0.006, 0.006, 0.006]),
      skin.loop([stripLow, lampDivide, innerUnder, innerEnd], [0.006, 0.006, 0.006, 0.012]),
    ],
    tailStrip: skin.loop([stripLowIn, stripLow, stripTop, line(REAR_VIEW, stripTopCentre, stripLowCentre)], [0, 0, 0, 0]),
    hems: [chinLow, sillLow, heelLow, heelFoot],
    arches: [[...inner.sillFront, ...inner.front.slice(1), ...inner.chin.slice(1)], [...inner.heel, ...inner.rear.slice(1), ...inner.sillRear.slice(1)]],
  };
}
