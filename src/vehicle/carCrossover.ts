// 小型跨界休旅車（停放用，只由關卡指定）：賣場停車場最常見的那一種。圓鼻頭、斜的短引擎蓋、往後微降的車頂接小尾翼、
// 斜的尾門、往後揚的腰線、黑色的下圍飾板（門檻與圓的輪拱）、前後銀色護板、細長包過轉角的頭燈、
// 中等大小的水箱罩（中間一塊空白的徽飾）、包過轉角的尾燈、車頂行李架、五輻鋁圈。
import type { BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { box, steps } from './carFittings';
import {
  assembleCarModel,
  bothSides,
  createDoorMirrors,
  createLoft,
  createRoofSpoiler,
  createRoundPatch,
  createSharkFin,
  PLATE_TEXT_PROUD_M,
  PLATE_THICKNESS_M,
  type Place,
} from './carModelKit';
import { carModelDimsM } from './carModels';
import type { CarModelPart, CarModelParts } from './carModelParts';
import { createBand, createFuelDoorSeam, createSeam, createSweep, onDeck, onFlank, onWrap, raised, traced } from './carPanels';
import { createCarShell, spline, type Knots } from './carShell';
import type { Point3 } from './facetBuilder';

const DIMS = carModelDimsM('crossover');
/** 車頭、車尾的 z，前後軸的 z。 */
const F = -DIMS.lengthM / 2;
const R = DIMS.lengthM / 2;
const AXLE = DIMS.wheelbaseM / 2;
const WHEEL = { radiusM: 0.35, widthM: 0.235, rimRadiusM: 0.248 };
const RIM = { spokes: 5, spokeWidth: 0.85, color: 0xb2b6bb };
/** 鈑金半寬（車門處）與葉子板再鼓出的量；後視鏡補滿剩下的車寬。 */
const HALF_WIDTH_M = 0.85;
const FLARE_M = 0.014;
/** 車頂行李架的 x、高出車頂多少；整台車最高的是行李架。 */
const RAIL = { xM: 0.55, heightM: 0.026 };
/** 車頂的中線比邊緣高多少；邊緣在最高處的高度。 */
const ROOF_CROWN_M = 0.045;
const ROOF_M = DIMS.heightM - RAIL.heightM - ROOF_CROWN_M;
/** 車底離地多高；端面內縮多少（保險桿與車牌補滿車長）。 */
const CLEARANCE_M = 0.2;
const END_INSET_M = 0.022;
/** 前擋下緣、前擋上緣（兩側）、B 柱、後門後緣的 z。 */
const COWL_Z = -0.88;
const HEADER_Z = -0.22;
const B_PILLAR_Z = 0.1;
const REAR_DOOR_Z = 1.04;
/** 車頭、車尾收圓的深度。 */
const NOSE_DEPTH_M = 0.5;
const TAIL_DEPTH_M = 0.52;
/** 黑色飾板：輪拱飾板的寬度、門檻飾板的上下緣（下緣剛好蓋過烤漆，再往下的斜角在車殼上本來就是黑的）、凸出鈑金的量。 */
const CLADDING_M = 0.065;
const SILL_TOP_M = 0.36;
const CLADDING_FOOT_M = CLEARANCE_M + 0.068;
const CLADDING_PROUD_M = 0.012;
/** 前後保險桿的飾板從中線往外走多遠：到輪拱飾板的邊。 */
const NOSE_END_M = 1.134;
const TAIL_END_M = 1.193;
/** 頭燈的上緣比引擎蓋的稜線低多少：剛好在肩部的折角下面，引擎蓋的前緣從燈上面翻過去。 */
const LAMP_TOP_DROP_M = 0.021;

const BELT: Knots = [
  [F + END_INSET_M + NOSE_DEPTH_M, 0.935],
  [-1.62, 0.958],
  [-1.23, 1.005],
  [COWL_Z, 1.035],
  [-0.2, 1.055],
  [0.9, 1.09],
  [R - END_INSET_M - TAIL_DEPTH_M, 1.125],
];
const beltAt = spline(BELT);
/** 側窗（連黑色窗框）的上下緣：上緣與 A 柱、車頂平行，下緣沿著腰線、到車尾往上收。 */
const WINDOW_TOP: Knots = [
  [-0.82, ROOF_M - 0.549],
  [-0.65, ROOF_M - 0.443],
  [-0.45, ROOF_M - 0.245],
  [-0.3, ROOF_M - 0.146],
  [0, ROOF_M - 0.098],
  [0.2, ROOF_M - 0.089],
  [1.1, ROOF_M - 0.114],
  [1.62, ROOF_M - 0.141],
];
const WINDOW_SILL: Knots = [
  [-0.87, beltAt(-0.87) + 0.014],
  [0, beltAt(0) + 0.014],
  [1, beltAt(1) + 0.012],
  [1.32, 1.167],
  [1.58, 1.336],
];

/** 一個輪拱前後的葉子板外擴。在輪拱範圍內就開始收，光影才不會在輪拱邊緣折一下。 */
function flareKnots(axleZM: number): Knots {
  return [
    [axleZM - 0.75, 0],
    [axleZM - 0.2, FLARE_M],
    [axleZM + 0.2, FLARE_M],
    [axleZM + 0.75, 0],
  ];
}

export function createCrossoverParts(detail: VehicleDetail): CarModelParts {
  const fine = detail === 'high';
  const shell = createCarShell({
    lengthM: DIMS.lengthM,
    wheelbaseM: DIMS.wheelbaseM,
    wheelRadiusM: WHEEL.radiusM,
    archGapM: 0.035,
    clearanceM: CLEARANCE_M,
    halfWidth: [
      [F + 0.5, 0.835],
      [-AXLE, HALF_WIDTH_M],
      [AXLE, HALF_WIDTH_M],
      [R - 0.5, 0.84],
    ],
    flare: [...flareKnots(-AXLE), ...flareKnots(AXLE)],
    tuckM: 0.045,
    line: BELT.map(([zM, yM]) => [zM, CLEARANCE_M + 0.75 * (yM - CLEARANCE_M)] as const),
    belt: BELT,
    crownM: [
      [F + 0.5, 0.08],
      [COWL_Z, 0.06],
      [HEADER_Z, ROOF_CROWN_M],
      [R - 0.5, 0.04],
    ],
    shoulderInsetM: [
      [F + 0.5, 0.12],
      [-1, 0.1],
      [-0.46, 0.055],
      [0.9, 0.055],
      [R - 0.5, 0.085],
    ],
    shoulderRoundM: 0.08,
    leanM: 0.012,
    sweep: [
      [-1.62, 0],
      [-1.23, -0.112],
      [COWL_Z, -0.18],
      [-0.76, -0.136],
      [HEADER_Z, -0.05],
      [0.5, 0],
    ],
    hoodSoftness: 0.9,
    cabin: {
      roof: [
        [COWL_Z, beltAt(COWL_Z)],
        [-0.64, ROOF_M - 0.317],
        [-0.38, ROOF_M - 0.09],
        [HEADER_Z, ROOF_M - 0.03],
        [0.22, ROOF_M],
        [1.1, ROOF_M - 0.025],
        [R, ROOF_M - 0.095],
      ],
      headerZM: HEADER_Z,
      rearHeaderZM: R,
      pillarsZM: [],
      pillarHalfWidthM: 0,
      tumblehomeM: 0.125,
      roofRailM: 0.085,
    },
    nose: {
      insetM: END_INSET_M,
      depthM: NOSE_DEPTH_M,
      exponent: 2.4,
      leanTopM: 0,
      leanBottomM: 0,
      squashTop: 0.26,
      squashBottom: 0.12,
      profile: [
        [0.2, 0.06],
        [0.3, 0.02],
        [0.48, 0],
        [0.6, 0.002],
        [0.76, 0.02],
        [0.86, 0.05],
        [0.95, 0.1],
        [1.05, 0.16],
      ],
    },
    tail: {
      insetM: END_INSET_M,
      depthM: TAIL_DEPTH_M,
      exponent: 3.4,
      leanTopM: 0,
      leanBottomM: 0,
      squashTop: 0.05,
      squashBottom: 0.1,
      profile: [
        [0.2, 0.05],
        [0.3, 0.015],
        [0.5, 0],
        [0.64, 0],
        [0.85, 0.01],
        [1.0, 0.036],
        [1.12, 0.082],
        [1.35, 0.225],
        [1.5, 0.32],
        [1.62, 0.405],
      ],
    },
  }, detail);
  const nose = onWrap(shell, true);
  const tail = onWrap(shell, false);
  const flank = onFlank(shell);
  const deck = onDeck(shell);
  const pieces: [CarModelPart, BufferGeometry][] = [];
  const add = (part: CarModelPart, ...geometries: BufferGeometry[]): void => {
    pieces.push(...geometries.map((geometry): [CarModelPart, BufferGeometry] => [part, geometry]));
  };
  /** 沿長度的格數：低細分減半；繞過整個車頭或車尾的貼片要密一點，轉角的鈑金才不會穿出來。 */
  const columns = (count: number): number => (fine ? count : Math.ceil(count / 2));
  const wrapColumns = fine ? 40 : 28;
  /** 比引擎蓋前緣的稜線低 dropM 的那條線，從 fromU 到 toU。 */
  const hoodEdge = (dropM: number, fromU: number, toU: number): Knots =>
    traced((alongM) => shell.hoodEdgeYM(alongM) - dropM, fromU, toU);

  // 水箱罩：銀框、黑底、三條橫飾條、空白的徽飾。
  add('chrome', createBand(nose, [[-0.34, 0.625], [0.34, 0.625]], hoodEdge(0.028, -0.41, 0.41), 0.005, columns(12), 2));
  add('trim', createBand(nose, [[-0.325, 0.64], [0.325, 0.64]], hoodEdge(0.042, -0.39, 0.39), 0.009, columns(12), 2));
  add(
    'chrome',
    ...[0.668, 0.702, 0.736].map((yM) =>
      createBand(nose, [[-0.335, yM], [0.335, yM]], [[-0.338, yM + 0.008], [0.338, yM + 0.008]], 0.013, columns(8)),
    ),
    createRoundPatch(nose, [0, 0.712], [0.056, 0.036], 0.02, fine ? 16 : 10),
  );

  // 頭燈：細長、包過轉角。黑色燈殼裡兩格燈罩，上緣一條細的日行燈，外端是琥珀色的側邊燈。
  const lampFootAt = spline([[0.42, 0.728], [0.7, 0.742], [0.95, 0.785], [1.12, 0.85]]);
  const lampFoot = (riseM: number, fromU: number, toU: number): Knots =>
    traced((alongM) => lampFootAt(alongM) + riseM, fromU, toU);
  add('trim', bothSides(createBand(nose, lampFoot(0, 0.425, 1.1), hoodEdge(LAMP_TOP_DROP_M, 0.45, 1.125), 0.007, columns(18), 3)));
  add(
    'headlight',
    bothSides(createBand(nose, lampFoot(0.014, 0.45, 0.585), hoodEdge(0.048, 0.465, 0.6), 0.015, columns(5), 2)),
    bothSides(createBand(nose, lampFoot(0.014, 0.6, 0.9), hoodEdge(0.048, 0.615, 0.915), 0.015, columns(10), 2)),
    bothSides(createBand(nose, hoodEdge(0.038, 0.465, 1), hoodEdge(0.024, 0.468, 1.01), 0.015, columns(14))),
  );
  add('indicator', bothSides(createBand(nose, lampFoot(0.014, 0.915, 1.05), hoodEdge(0.036, 0.93, 1.07), 0.015, columns(5), 2)));

  // 保險桿：寬的下進氣口（一條橫隔）、兩側霧燈座、黑色下圍（一路包到輪拱邊）、銀色護板。
  add('trim', createBand(nose, [[-0.56, 0.33], [0.56, 0.33]], [[-0.5, 0.46], [0.5, 0.46]], 0.005, columns(16)));
  add('chrome', createBand(nose, [[-0.52, 0.39], [0.52, 0.39]], [[-0.52, 0.4], [0.52, 0.4]], 0.009, columns(12)));
  add('trim', bothSides(createBand(nose, [[0.66, 0.33], [0.98, 0.33]], [[0.72, 0.5], [0.94, 0.56]], 0.006, columns(8))));
  add('headlight', bothSides(createBand(nose, [[0.75, 0.435], [0.86, 0.435]], [[0.755, 0.47], [0.865, 0.47]], 0.012, columns(3))));
  add(
    'trim',
    createBand(
      nose,
      [[-NOSE_END_M, CLADDING_FOOT_M], [NOSE_END_M, CLADDING_FOOT_M]],
      traced((alongM) => 0.335 + 0.04 * (alongM / NOSE_END_M) ** 6, -NOSE_END_M, NOSE_END_M),
      CLADDING_PROUD_M,
      wrapColumns,
    ),
  );
  add('chrome', createBand(nose, [[-0.44, 0.268], [0.44, 0.268]], [[-0.42, 0.318], [0.42, 0.318]], CLADDING_PROUD_M + 0.003, columns(16)));

  // 引擎蓋的側縫（從燈的外角斜斜翻過肩部，之後沿著葉子板內側的稜線）、保險桿與葉子板的接縫；前擋下緣的黑色蓋板。
  add(
    'trim',
    bothSides(
      createSeam(
        nose,
        traced((alongM) => shell.hoodEdgeYM(alongM) - Math.max(LAMP_TOP_DROP_M * (1 - (alongM - 1.07) / 0.3), 0.004), 1.07, 1.93),
      ),
    ),
    bothSides(createSeam(nose, [[1.02, 0.8], [1.07, 0.74], [1.13, 0.71], [1.26, 0.705]])),
    createBand(deck, [[-0.74, COWL_Z - 0.03], [0.74, COWL_Z - 0.03]], [[-0.73, COWL_Z + 0.05], [0.73, COWL_Z + 0.05]], 0.004, columns(16)),
  );

  // 側窗：黑色的窗框底、三片玻璃（前門、後門、尾端往上收的小三角窗）。
  add('trim', bothSides(createBand(flank, WINDOW_SILL, WINDOW_TOP, 0.003, columns(24), 2)));
  // 每一片：下緣從哪裡到哪裡、上緣從哪裡到哪裡、格數。
  for (const [lowFromZM, lowToZM, highFromZM, highToZM, count] of [
    [-0.7, B_PILLAR_Z - 0.05, -0.55, B_PILLAR_Z - 0.03, 10],
    [B_PILLAR_Z + 0.05, REAR_DOOR_Z - 0.03, B_PILLAR_Z + 0.06, REAR_DOOR_Z + 0.03, 10],
    [REAR_DOOR_Z + 0.02, 1.52, REAR_DOOR_Z + 0.08, 1.57, 6],
  ] as const) {
    const lower = raised(traced(spline(WINDOW_SILL), lowFromZM, lowToZM), 0.018);
    const upper = raised(traced(spline(WINDOW_TOP), highFromZM, highToZM), -0.022);
    add('glass', bothSides(createBand(flank, lower, upper, 0.006, columns(count), 2)));
  }

  // 側面：門縫、加油口蓋、門把、黑色的門檻與輪拱飾板。
  add(
    'trim',
    bothSides(createSeam(flank, [[-0.76, beltAt(-0.76)], [-0.79, 0.8], [-0.775, 0.5], [-0.74, SILL_TOP_M]])),
    bothSides(createSeam(flank, [[B_PILLAR_Z, beltAt(B_PILLAR_Z)], [B_PILLAR_Z, SILL_TOP_M]])),
    bothSides(createSeam(flank, [[1.07, beltAt(1.07)], [1.05, 0.86], [0.97, 0.72], [0.88, 0.55], [0.85, SILL_TOP_M]])),
    createFuelDoorSeam(flank, 1.46, 0.95),
  );
  add(
    'chrome',
    ...[B_PILLAR_Z - 0.2, REAR_DOOR_Z - 0.2].map((zM) => {
      const [xM, yM] = flank(zM, beltAt(zM) - 0.12, 0);
      return bothSides(box([0.03, 0.026, 0.18], [xM + 0.006, yM, zM]));
    }),
  );
  /**
   * 輪拱飾板的座標：u = 繞著輪軸的角度（0 = 正前方、π/2 = 正上方，兩端再過去是往下的直腳）、v = 半徑。
   * 內緣蓋過輪拱的邊，凸出量從邊外的鈑金算起。
   */
  const aroundAxle = (axleZM: number): Place => (angleRad, radiusM, proudM) => {
    const turnRad = Math.min(Math.max(angleRad, 0), Math.PI);
    const legM = shell.archRadiusM * Math.abs(angleRad - turnRad);
    const at = (r: number): [number, number] => [
      axleZM - r * Math.cos(turnRad),
      WHEEL.radiusM + r * Math.sin(turnRad) - legM,
    ];
    const [zM, yM] = at(radiusM);
    const [xM] = shell.sidePoint(...at(Math.max(radiusM, shell.archRadiusM + 0.016)));
    return [xM + proudM, yM, zM];
  };
  const legRad = (WHEEL.radiusM - CLADDING_FOOT_M) / shell.archRadiusM;
  const archEdge = (offsetM: number): Knots => [
    [-legRad, shell.archRadiusM + offsetM],
    [Math.PI + legRad, shell.archRadiusM + offsetM],
  ];
  const sillHalfM = AXLE - shell.archRadiusM - 0.01;
  add(
    'trim',
    ...[-AXLE, AXLE].map((axleZM) =>
      bothSides(createBand(aroundAxle(axleZM), archEdge(-0.013), archEdge(CLADDING_M), CLADDING_PROUD_M, columns(24))),
    ),
    bothSides(
      createBand(
        flank,
        [[-sillHalfM, CLADDING_FOOT_M], [sillHalfM, CLADDING_FOOT_M]],
        [[-sillHalfM, SILL_TOP_M], [sillHalfM, SILL_TOP_M]],
        CLADDING_PROUD_M,
        columns(12),
      ),
    ),
  );

  // 尾門：玻璃（黑色窗框）、雨刷、兩燈之間的飾條、接縫。
  add('trim', createBand(tail, [[-0.68, 1.135], [0.68, 1.135]], [[-0.6, 1.475], [0.6, 1.475]], 0.005, columns(20), 4));
  add('glass', createBand(tail, [[-0.645, 1.16], [0.645, 1.16]], [[-0.57, 1.455], [0.57, 1.455]], 0.011, columns(20), 4));
  const wiper: Knots = [[0, 1.156], [0.2, 1.186], [0.38, 1.196]];
  add(
    'trim',
    createBand(tail, wiper, raised(wiper, 0.009), 0.019, 6),
    createBand(tail, [[-0.42, 0.935], [0.42, 0.935]], [[-0.42, 0.965], [0.42, 0.965]], 0.014, columns(10)),
    bothSides(createSeam(tail, [[0.6, 0.71], [0.61, 0.92]])),
  );

  // 尾燈：包過轉角。外側整格紅，尾門上那一截上面紅、下面是倒車燈；燈罩幾乎蓋滿黑色的燈殼，只在格與格之間露出一條縫。
  const tailFootAt = spline([[0.42, 0.93], [0.7, 0.92], [1.2, 0.95]]);
  add('trim', bothSides(createBand(tail, traced(tailFootAt, 0.42, 1.2), [[0.44, 1.085], [1.14, 1.085]], 0.004, columns(26), 2)));
  add(
    'taillight',
    bothSides(createBand(tail, raised(traced(tailFootAt, 0.625, 1.197), 0.002), [[0.63, 1.083], [1.138, 1.083]], 0.014, columns(22), 2)),
    bothSides(createBand(tail, [[0.432, 0.99], [0.615, 0.99]], [[0.442, 1.083], [0.62, 1.083]], 0.014, columns(6))),
  );
  add(
    'reverseLight',
    bothSides(createBand(tail, raised(traced(tailFootAt, 0.422, 0.613), 0.002), [[0.431, 0.982], [0.615, 0.982]], 0.014, columns(6))),
  );

  // 後保險桿：中段鼓出（比端面內縮的量多 1 公釐，補回鈑金折線的弦高）、兩端與上緣收到貼齊鈑金，上緣一條縫；
  // 黑色下圍、銀色護板、紅色反光片都貼在它上面。
  const bumperTopM = 0.7;
  const bumperM = (alongM: number): number => 0.004 + (END_INSET_M - 0.003) * (1 - (alongM / TAIL_END_M) ** 4);
  const onBumper: Place = (alongM, yM, proudM) => tail(alongM, yM, bumperM(alongM) + proudM);
  add(
    'paint',
    createSweep(tail, steps(-TAIL_END_M, TAIL_END_M, wrapColumns), (alongM) => {
      const proudM = bumperM(alongM);
      return [[0.42, proudM], [0.5, proudM], [0.58, proudM], [0.64, 0.5 * proudM], [bumperTopM, 0.003]];
    }),
  );
  add(
    'trim',
    createSeam(tail, [[-1.32, bumperTopM], [1.32, bumperTopM]]),
    createBand(
      onBumper,
      [[-TAIL_END_M, CLADDING_FOOT_M], [TAIL_END_M, CLADDING_FOOT_M]],
      [[-TAIL_END_M, 0.44], [TAIL_END_M, 0.44]],
      0.006,
      wrapColumns,
      2,
    ),
  );
  add('chrome', createBand(onBumper, [[-0.46, 0.268], [0.46, 0.268]], [[-0.42, 0.34], [0.42, 0.34]], 0.009, columns(16)));
  add('taillight', bothSides(createBand(onBumper, [[0.68, 0.5], [0.86, 0.5]], [[0.68, 0.53], [0.86, 0.53]], 0.009, columns(4))));

  // 車頂尾翼（後緣中間是第三煞車燈）與天線。
  const spoiler = createRoofSpoiler(shell, { halfWidthM: 0.6, rootZM: 1.68, tipZM: 1.97, sweepM: 0.09 });
  add('paint', spoiler.blade);
  add('taillight', spoiler.lamp);
  add('trim', createSharkFin(shell.topPoint(1.5, 0), DIMS.heightM - 0.028));

  // 車頂行李架：左右各一根細桿，中段離開車頂、兩端彎下來接車頂，中間一個腳座；桿頂就是車高。
  const railRing = (zM: number, topYM: number): Point3[] => [
    [RAIL.xM - 0.015, topYM - 0.018, zM],
    [RAIL.xM - 0.01, topYM, zM],
    [RAIL.xM + 0.01, topYM, zM],
    [RAIL.xM + 0.015, topYM - 0.018, zM],
  ];
  const railTop: Knots = [
    [-0.18, shell.topYM(-0.18, RAIL.xM) + 0.004],
    [-0.08, DIMS.heightM - 0.008],
    [0.15, DIMS.heightM],
    [0.6, DIMS.heightM],
    [1, DIMS.heightM - 0.01],
    [1.35, DIMS.heightM - 0.022],
    [1.48, shell.topYM(1.48, RAIL.xM) + 0.004],
  ];
  add(
    'chrome',
    bothSides(createLoft(railTop.map(([zM, yM]) => railRing(zM, yM)))),
    bothSides(box([0.026, 0.05, 0.09], [RAIL.xM, DIMS.heightM - 0.032, 0.62])),
  );

  const mirrors = createDoorMirrors(DIMS, 1.135, -0.68);
  add('paint', mirrors.shells);
  add('trim', mirrors.backs);

  // 車牌：前牌在水箱罩與下進氣口之間，後牌在尾門上；底座補到鈑金。尾門是斜的，後牌以牌面下緣那裡的鈑金為準。
  const plates = {
    front: { yM: 0.54, zM: F + PLATE_TEXT_PROUD_M },
    rear: { yM: 0.845, zM: shell.endZM(false, 0, 0.845 - 0.06) + PLATE_THICKNESS_M },
  };
  add(
    'trim',
    box([0.38, 0.13, 0.024], [0, plates.front.yM, F + 0.022]),
    box([0.37, 0.12, 0.03], [0, plates.rear.yM, plates.rear.zM - 0.024]),
    createBand(tail, [[-0.21, 0.775], [0.21, 0.775]], [[-0.21, 0.915], [0.21, 0.915]], 0.004, 4, 2),
  );
  const wheelXM = HALF_WIDTH_M + FLARE_M - 0.006 - WHEEL.widthM / 2;
  return assembleCarModel(detail, DIMS, shell, pieces, WHEEL, [wheelXM, wheelXM], RIM, plates);
}
