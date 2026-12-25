// 五門小掀背（停放用，只由關卡指定）：短引擎蓋、前移的車艙、很斜的前擋、圓鼻頭、陡的尾門接小尾翼、
// 與車身同色的保險桿和輪拱（沒有黑色飾板）、往後掃的大頭燈、細的水箱罩（中間一塊空白的徽飾）與寬的下進氣口、
// 尾門玻璃兩側往上伸的尾燈、十輻鋁圈。
import type { BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { box, steps } from './carFittings';
import {
  assembleCarModel,
  bothSides,
  createDoorMirrors,
  createRoofSpoiler,
  createRoundPatch,
  createSharkFin,
  createShellArchLips,
  PLATE_TEXT_PROUD_M,
  PLATE_THICKNESS_M,
  type Place,
} from './carModelKit';
import { carModelDimsM } from './carModels';
import type { CarModelPart, CarModelParts } from './carModelParts';
import { createBand, createFuelDoorSeam, createSeam, createSweep, onDeck, onFlank, onWrap, raised, traced } from './carPanels';
import { createCarShell, spline, type Knots } from './carShell';

const DIMS = carModelDimsM('hatchback');
/** 車頭、車尾的 z，前後軸的 z。 */
const F = -DIMS.lengthM / 2;
const R = DIMS.lengthM / 2;
const AXLE = DIMS.wheelbaseM / 2;
const WHEEL = { radiusM: 0.315, widthM: 0.21, rimRadiusM: 0.218 };
const RIM = { spokes: 10, spokeWidth: 0.5, color: 0xa7abb0 };
/** 鈑金半寬（車門處）與葉子板再鼓出的量；後視鏡補滿剩下的車寬。 */
const HALF_WIDTH_M = 0.825;
const FLARE_M = 0.02;
/** 車頂的中線比邊緣高多少；邊緣在最高處的高度。 */
const ROOF_CROWN_M = 0.05;
const ROOF_M = DIMS.heightM - ROOF_CROWN_M;
/** 車底離地多高；端面內縮多少（保險桿與車牌補滿車長）。 */
const CLEARANCE_M = 0.165;
const END_INSET_M = 0.02;
/** 前擋下緣、前擋上緣（兩側）、B 柱、後門後緣的 z。 */
const COWL_Z = -0.88;
const HEADER_Z = -0.205;
const B_PILLAR_Z = 0.1;
const REAR_DOOR_Z = 0.9;
/** 車頭、車尾收圓的深度。 */
const NOSE_DEPTH_M = 0.43;
const TAIL_DEPTH_M = 0.43;
/** 車門的下緣；前後保險桿從中線往外走多遠：到輪拱的邊。 */
const SILL_M = 0.24;
const NOSE_END_M = 1.03;
const TAIL_END_M = 1.08;
/** 頭燈與水箱罩的上緣比引擎蓋的稜線低多少：剛好在肩部的折角下面，引擎蓋的前緣從燈上面翻過去。 */
const LAMP_TOP_DROP_M = 0.021;

const BELT: Knots = [
  [F + END_INSET_M + NOSE_DEPTH_M, 0.775],
  [-1.55, 0.801],
  [-1.17, 0.87],
  [COWL_Z, 0.905],
  [-0.28, 0.925],
  [0.8, 0.96],
  [R - END_INSET_M - TAIL_DEPTH_M, 0.985],
];
const beltAt = spline(BELT);
/** 側窗（連黑色窗框）的上下緣：上緣與 A 柱、車頂平行，下緣沿著腰線、到車尾往上收；再往後是寬的 C 柱。 */
const WINDOW_TOP: Knots = [
  [-0.75, ROOF_M - 0.475],
  [-0.6, ROOF_M - 0.368],
  [-0.4, ROOF_M - 0.202],
  [-0.25, ROOF_M - 0.126],
  [0, ROOF_M - 0.085],
  [0.2, ROOF_M - 0.079],
  [0.92, ROOF_M - 0.109],
  [1.364, ROOF_M - 0.128],
];
const WINDOW_SILL: Knots = [
  [-0.8, beltAt(-0.8) + 0.014],
  [0, beltAt(0) + 0.014],
  [0.8, beltAt(0.8) + 0.012],
  [1.07, 1.031],
  [1.322, 1.146],
];

/** 一個輪拱前後的葉子板外擴。在輪拱範圍內就開始收，光影才不會在輪拱邊緣折一下。 */
function flareKnots(axleZM: number): Knots {
  return [
    [axleZM - 0.72, 0],
    [axleZM - 0.18, FLARE_M],
    [axleZM + 0.18, FLARE_M],
    [axleZM + 0.72, 0],
  ];
}

export function createHatchbackParts(detail: VehicleDetail): CarModelParts {
  const fine = detail === 'high';
  const shell = createCarShell({
    lengthM: DIMS.lengthM,
    wheelbaseM: DIMS.wheelbaseM,
    wheelRadiusM: WHEEL.radiusM,
    archGapM: 0.03,
    clearanceM: CLEARANCE_M,
    halfWidth: [
      [F + 0.4, 0.8],
      [-AXLE, HALF_WIDTH_M],
      [AXLE, HALF_WIDTH_M],
      [R - 0.4, 0.805],
    ],
    flare: [...flareKnots(-AXLE), ...flareKnots(AXLE)],
    tuckM: 0.045,
    line: BELT.map(([zM, yM]) => [zM, CLEARANCE_M + 0.74 * (yM - CLEARANCE_M)] as const),
    belt: BELT,
    crownM: [
      [F + 0.4, 0.075],
      [COWL_Z, 0.06],
      [HEADER_Z, ROOF_CROWN_M],
      [0.3, ROOF_CROWN_M],
      [R - 0.4, 0.04],
    ],
    shoulderInsetM: [
      [F + 0.4, 0.12],
      [-1, 0.095],
      [-0.41, 0.055],
      [0.8, 0.055],
      [R - 0.4, 0.085],
    ],
    shoulderRoundM: 0.08,
    leanM: 0.014,
    sweep: [
      [-1.55, 0],
      [-1.17, -0.133],
      [COWL_Z, -0.2],
      [-0.75, -0.15],
      [HEADER_Z, -0.055],
      [0.5, 0],
    ],
    hoodSoftness: 0.9,
    cabin: {
      roof: [
        [COWL_Z, beltAt(COWL_Z)],
        [-0.63, ROOF_M - 0.29],
        [-0.33, ROOF_M - 0.07],
        [HEADER_Z, ROOF_M - 0.03],
        [0.13, ROOF_M],
        [0.9, ROOF_M - 0.03],
        [R, ROOF_M - 0.13],
      ],
      headerZM: HEADER_Z,
      rearHeaderZM: R,
      pillarsZM: [],
      pillarHalfWidthM: 0,
      tumblehomeM: 0.12,
      roofRailM: [
        [0.9, 0.075],
        [R - 0.4, 0.05],
      ],
      rakeM: [
        [0.3, 0],
        [R - END_INSET_M - TAIL_DEPTH_M, 0.25],
      ],
    },
    nose: {
      insetM: END_INSET_M,
      depthM: NOSE_DEPTH_M,
      exponent: 2.25,
      leanTopM: 0,
      leanBottomM: 0,
      squashTop: 0.28,
      squashBottom: 0.12,
      profile: [
        [0.165, 0.07],
        [0.27, 0.02],
        [0.42, 0],
        [0.5, 0.002],
        [0.6, 0.02],
        [0.7, 0.055],
        [0.78, 0.1],
        [0.86, 0.16],
      ],
    },
    tail: {
      insetM: END_INSET_M,
      depthM: TAIL_DEPTH_M,
      exponent: 3.0,
      leanTopM: 0,
      leanBottomM: 0,
      squashTop: 0.05,
      squashBottom: 0.1,
      profile: [
        [0.165, 0.055],
        [0.27, 0.012],
        [0.42, 0],
        [0.54, 0],
        [0.72, 0.01],
        [0.86, 0.036],
        [0.98, 0.08],
        [1.12, 0.135],
        [1.26, 0.195],
        [1.4, 0.26],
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

  // 水箱罩：兩燈之間一條細的黑色開口，下緣一道銀線，中間空白的圓徽飾。
  add('trim', createBand(nose, [[-0.43, 0.598], [0.43, 0.598]], hoodEdge(LAMP_TOP_DROP_M, -0.45, 0.45), 0.006, columns(20), 2));
  add(
    'chrome',
    createBand(nose, [[-0.4, 0.594], [0.4, 0.594]], [[-0.4, 0.606], [0.4, 0.606]], 0.01, columns(14)),
    createRoundPatch(nose, [0, 0.638], [0.037, 0.037], 0.018, fine ? 16 : 10),
  );

  // 頭燈：大、往後掃到葉子板上。黑色燈殼裡兩格燈罩，下緣一條細的日行燈，外端是琥珀色的側邊燈。
  const lampFootAt = spline([[0.42, 0.598], [0.6, 0.582], [0.85, 0.615], [1, 0.685], [1.1, 0.755]]);
  const lampFoot = (riseM: number, fromU: number, toU: number): Knots =>
    traced((alongM) => lampFootAt(alongM) + riseM, fromU, toU);
  add('trim', bothSides(createBand(nose, lampFoot(0, 0.42, 1.03), hoodEdge(LAMP_TOP_DROP_M, 0.44, 1.06), 0.008, columns(18), 3)));
  add(
    'headlight',
    bothSides(createBand(nose, lampFoot(0.032, 0.46, 0.6), hoodEdge(0.033, 0.47, 0.61), 0.013, columns(5), 2)),
    bothSides(createBand(nose, lampFoot(0.032, 0.625, 0.88), hoodEdge(0.033, 0.635, 0.89), 0.013, columns(10), 2)),
    bothSides(createBand(nose, lampFoot(0.009, 0.45, 0.94), lampFoot(0.021, 0.45, 0.94), 0.013, columns(14))),
  );
  add('indicator', bothSides(createBand(nose, lampFoot(0.026, 0.9, 0.98), hoodEdge(0.033, 0.91, 1.015), 0.013, columns(5), 2)));

  // 保險桿：寬的下進氣口（兩條橫隔）、兩側霧燈座、黑色下唇。
  add('trim', createBand(nose, [[-0.6, 0.238], [0.6, 0.238]], [[-0.5, 0.42], [0.5, 0.42]], 0.008, columns(18), 2));
  add(
    'chrome',
    ...[0.296, 0.356].map((yM) =>
      createBand(nose, [[-0.52, yM], [0.52, yM]], [[-0.515, yM + 0.008], [0.515, yM + 0.008]], 0.012, columns(12)),
    ),
  );
  add(
    'trim',
    bothSides(createBand(nose, [[0.74, 0.27], [0.92, 0.27]], [[0.68, 0.42], [0.9, 0.46]], 0.006, columns(6), 2)),
    createBand(nose, [[-NOSE_END_M, 0.177], [NOSE_END_M, 0.177]], [[-NOSE_END_M, 0.214], [NOSE_END_M, 0.214]], 0.014, wrapColumns),
  );
  add('headlight', bothSides(createRoundPatch(nose, [0.8, 0.345], [0.034, 0.03], 0.013, 10)));

  // 引擎蓋的側縫（從燈的外角斜斜翻過肩部，之後沿著葉子板內側的稜線）、保險桿與葉子板的接縫；前擋下緣的黑色蓋板。
  add(
    'trim',
    bothSides(
      createSeam(
        nose,
        traced((alongM) => shell.hoodEdgeYM(alongM) - Math.max(LAMP_TOP_DROP_M * (1 - (alongM - 1.02) / 0.3), 0.004), 1.02, 1.74),
      ),
    ),
    bothSides(createSeam(nose, [[0.99, 0.69], [1.04, 0.63], [1.1, 0.6], [1.18, 0.595]])),
    createBand(deck, [[-0.72, COWL_Z - 0.03], [0.72, COWL_Z - 0.03]], [[-0.71, COWL_Z + 0.05], [0.71, COWL_Z + 0.05]], 0.004, columns(16)),
  );

  // 側窗：黑色的窗框底、三片玻璃（前門、後門、後門尾端的小三角窗）。
  add('trim', bothSides(createBand(flank, WINDOW_SILL, WINDOW_TOP, 0.003, columns(24), 2)));
  // 每一片：下緣從哪裡到哪裡、上緣從哪裡到哪裡、格數。
  for (const [lowFromZM, lowToZM, highFromZM, highToZM, count] of [
    [-0.7, B_PILLAR_Z - 0.045, -0.56, B_PILLAR_Z - 0.03, 10],
    [B_PILLAR_Z + 0.045, 0.858, B_PILLAR_Z + 0.055, 0.918, 8],
    [0.89, 1.257, 0.953, 1.292, 4],
  ] as const) {
    const lower = raised(traced(spline(WINDOW_SILL), lowFromZM, lowToZM), 0.018);
    const upper = raised(traced(spline(WINDOW_TOP), highFromZM, highToZM), -0.022);
    add('glass', bothSides(createBand(flank, lower, upper, 0.006, columns(count), 2)));
  }

  // 側面：門縫（後門沿著後輪拱彎）、加油口蓋、與車身同色的門把（底下一塊黑色凹槽）、輪拱的唇。
  add(
    'trim',
    bothSides(createSeam(flank, [[-0.76, beltAt(-0.76)], [-0.79, 0.6], [-0.77, 0.34], [-0.72, SILL_M]])),
    bothSides(createSeam(flank, [[B_PILLAR_Z, beltAt(B_PILLAR_Z)], [B_PILLAR_Z, SILL_M]])),
    bothSides(
      createSeam(
        flank,
        [[REAR_DOOR_Z, beltAt(REAR_DOOR_Z)], [0.98, 0.78], [0.975, 0.66], [0.93, 0.54], [0.875, 0.38], [0.86, SILL_M]],
      ),
    ),
    createFuelDoorSeam(flank, 1.42, 0.83),
  );
  for (const zM of [B_PILLAR_Z - 0.19, REAR_DOOR_Z - 0.17]) {
    const [xM, yM] = flank(zM, beltAt(zM) - 0.105, 0);
    add('trim', bothSides(createBand(flank, [[zM - 0.07, yM - 0.026], [zM + 0.07, yM - 0.026]], [[zM - 0.06, yM + 0.02], [zM + 0.06, yM + 0.02]], 0.002, 2)));
    add('paint', bothSides(box([0.03, 0.024, 0.17], [xM + 0.008, yM, zM])));
  }
  add('paint', createShellArchLips(shell, WHEEL, DIMS.wheelbaseM, 0.004, 0.012, detail));

  // 尾門：玻璃（黑色窗框）、雨刷、牌照凹槽、接縫。
  add('trim', createBand(tail, [[-0.63, 0.975], [0.63, 0.975]], [[-0.57, 1.28], [0.57, 1.28]], 0.004, columns(16), 4));
  add('glass', createBand(tail, [[-0.6, 0.995], [0.6, 0.995]], [[-0.545, 1.26], [0.545, 1.26]], 0.01, columns(16), 4));
  const wiper: Knots = [[0, 0.991], [0.2, 1.016], [0.36, 1.021]];
  add(
    'trim',
    createBand(tail, wiper, raised(wiper, 0.009), 0.018, 6),
    createBand(tail, [[-0.25, 0.715], [0.25, 0.715]], [[-0.23, 0.87], [0.23, 0.87]], 0.004, 6, 2),
    bothSides(createSeam(tail, [[0.58, 0.6], [0.6, 0.7], [0.64, 0.81]])),
  );

  // 尾燈：在車尾轉角的高處，上端沿尾門玻璃的兩側往上收尖；下面一小格是倒車燈。
  // 燈罩幾乎蓋滿黑色的燈殼，只在格與格之間露出一條縫。
  add('trim', bothSides(createBand(tail, [[0.63, 0.8], [1.01, 0.846]], [[0.68, 1.2], [0.84, 1.2]], 0.005, columns(14), 5)));
  add(
    'taillight',
    bothSides(createBand(tail, [[0.642, 0.884], [0.972, 0.884]], [[0.682, 1.198], [0.838, 1.198]], 0.014, columns(14), 5)),
    bothSides(createBand(tail, [[0.81, 0.824], [1.008, 0.847]], [[0.808, 0.876], [0.976, 0.876]], 0.014, columns(7))),
  );
  add('reverseLight', bothSides(createBand(tail, [[0.632, 0.802], [0.802, 0.823]], [[0.641, 0.876], [0.8, 0.876]], 0.014, columns(6))));

  // 後保險桿：中段鼓出、兩端與上緣收到貼齊鈑金，上緣一條縫；下段的黑色飾板與紅色反光片貼在它上面。
  const bumperTopM = 0.6;
  const bumperM = (alongM: number): number => 0.004 + (END_INSET_M - 0.004) * (1 - (alongM / TAIL_END_M) ** 4);
  const onBumper: Place = (alongM, yM, proudM) => tail(alongM, yM, bumperM(alongM) + proudM);
  add(
    'paint',
    createSweep(tail, steps(-TAIL_END_M, TAIL_END_M, wrapColumns), (alongM) => {
      const proudM = bumperM(alongM);
      return [[SILL_M, proudM], [0.3, proudM], [0.36, proudM], [0.42, proudM], [0.48, proudM], [0.54, 0.5 * proudM], [bumperTopM, 0.003]];
    }),
  );
  add(
    'trim',
    createSeam(tail, [[-1.23, bumperTopM], [1.23, bumperTopM]]),
    createBand(onBumper, [[-0.68, 0.212], [0.68, 0.212]], [[-0.58, 0.35], [0.58, 0.35]], 0.008, columns(18), 3),
  );
  add('taillight', bothSides(createBand(onBumper, [[0.68, 0.36], [0.84, 0.36]], [[0.68, 0.39], [0.84, 0.39]], 0.008, columns(4))));

  // 車頂尾翼（後緣中間是第三煞車燈）與天線。
  const spoiler = createRoofSpoiler(shell, { halfWidthM: 0.56, rootZM: 1.6, tipZM: 1.66, sweepM: 0.1 });
  add('paint', spoiler.blade);
  add('taillight', spoiler.lamp);
  add('trim', createSharkFin(shell.topPoint(1.3, 0), DIMS.heightM - 0.018));

  const mirrors = createDoorMirrors(DIMS, 1.015, -0.6);
  add('paint', mirrors.shells);
  add('trim', mirrors.backs);

  // 車牌：前牌在下進氣口上方，後牌在尾門的凹槽裡；底座補到鈑金。尾門是斜的，後牌以牌面下緣那裡的鈑金為準。
  const plates = {
    front: { yM: 0.475, zM: F + PLATE_TEXT_PROUD_M },
    rear: { yM: 0.79, zM: shell.endZM(false, 0, 0.79 - 0.06) + PLATE_THICKNESS_M },
  };
  add(
    'trim',
    box([0.38, 0.13, 0.022], [0, plates.front.yM, F + 0.021]),
    box([0.37, 0.12, 0.03], [0, plates.rear.yM, plates.rear.zM - 0.024]),
  );
  const wheelXM = HALF_WIDTH_M + FLARE_M - 0.008 - WHEEL.widthM / 2;
  return assembleCarModel(detail, DIMS, shell, pieces, WHEEL, [wheelXM, wheelXM], RIM, plates);
}
