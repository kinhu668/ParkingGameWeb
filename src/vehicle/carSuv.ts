// 全尺寸休旅車（停放用，只由關卡指定）：高而平的車側、直立的車艙（每側三片側窗、粗柱子）、幾乎垂直的尾門、
// 又長又平的車頂與一對車頂行李架、黑色的輪拱飾板、直立的大水箱罩（中間一塊空白的徽飾）、方頭燈、直立的尾燈、
// 側踏板、深色多輻大輪圈。車殼由 carShell.ts 放樣，配件用 carModelKit.ts 貼上去。
import type { BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { box, createWrapBar, turnedToRear } from './carFittings';
import {
  assembleCarModel,
  bothSides,
  createDoorMirrors,
  createExhaustTip,
  createLidSeams,
  createQuadPatch,
  createShellArchLips,
  createSideSeam,
  onFace,
  onSide,
  PLATE_TEXT_PROUD_M,
  PLATE_THICKNESS_M,
} from './carModelKit';
import { carModelDimsM } from './carModels';
import type { CarModelPart, CarModelParts } from './carModelParts';
import { createCarShell, spline, type Knots } from './carShell';

const DIMS = carModelDimsM('suv');
/** 車頭、車尾的 z，前後軸的 z。 */
const F = -DIMS.lengthM / 2;
const R = DIMS.lengthM / 2;
const AXLE = DIMS.wheelbaseM / 2;
const WHEEL = { radiusM: 0.4, widthM: 0.275, rimRadiusM: 0.29 };
/** 深色的十輻輪圈。 */
const RIM = { spokes: 10, spokeWidth: 0.55, color: 0x2b2d31 };
/** 鈑金半寬（車門處）與葉子板再鼓出的量；後視鏡補滿剩下的車寬。 */
const HALF_WIDTH_M = 0.94;
const FLARE_M = 0.022;
const CROWN_M = 0.03;
/** 車頂行李架高出車頂多少；整台車最高的是行李架。 */
const RAIL_HEIGHT_M = 0.045;
const ROOF_TOP_M = DIMS.heightM - RAIL_HEIGHT_M;
const RAIL_X_M = 0.68;
/** 前擋下緣、前擋上緣、車頂最高點、尾門玻璃上緣、尾門玻璃下緣的 z。 */
const COWL_Z = -1.2;
const HEADER_Z = -0.62;
const ROOF_PEAK_Z = 0.2;
const REAR_HEADER_Z = R - 0.4;
const REAR_BASE_Z = R - 0.16;
/** B 柱、C 柱的中線；側窗開到 SIDE_GLASS_END_Z，再往後是烤漆的 D 柱。 */
const B_PILLAR_Z = 0;
const C_PILLAR_Z = 1;
const SIDE_GLASS_END_Z = R - 0.58;

const BELT: Knots = [
  [F, 1.1],
  [F + 0.4, 1.13],
  [COWL_Z, 1.19],
  [B_PILLAR_Z, 1.2],
  [REAR_BASE_Z, 1.2],
  [R, 1.19],
];
const beltAt = spline(BELT);

/** 一個輪拱前後的葉子板外擴。 */
function flareKnots(axleZM: number): Knots {
  return [
    [axleZM - 0.72, 0],
    [axleZM - 0.46, FLARE_M],
    [axleZM + 0.46, FLARE_M],
    [axleZM + 0.72, 0],
  ];
}

export function createSuvParts(detail: VehicleDetail): CarModelParts {
  const shell = createCarShell({
    lengthM: DIMS.lengthM,
    wheelbaseM: DIMS.wheelbaseM,
    wheelRadiusM: WHEEL.radiusM,
    archGapM: 0.06,
    clearanceM: 0.24,
    halfWidth: [
      [F, 0.895],
      [F + 0.3, 0.93],
      [-AXLE, HALF_WIDTH_M],
      [AXLE, HALF_WIDTH_M],
      [R - 0.3, 0.935],
      [R, 0.91],
    ],
    flare: [...flareKnots(-AXLE), ...flareKnots(AXLE)],
    tuckM: 0.015,
    belt: BELT,
    crownM: CROWN_M,
    shoulderInsetM: 0.04,
    shoulderRoundM: 0.06,
    cabin: {
      roof: [
        [COWL_Z, beltAt(COWL_Z)],
        [HEADER_Z, ROOF_TOP_M - CROWN_M - 0.025],
        [ROOF_PEAK_Z, ROOF_TOP_M - CROWN_M],
        [REAR_HEADER_Z, ROOF_TOP_M - CROWN_M - 0.012],
        [REAR_BASE_Z, beltAt(REAR_BASE_Z)],
      ],
      headerZM: HEADER_Z,
      rearHeaderZM: REAR_HEADER_Z,
      sideGlassEndZM: SIDE_GLASS_END_Z,
      pillarsZM: [B_PILLAR_Z, C_PILLAR_Z],
      pillarHalfWidthM: 0.055,
      tumblehomeM: 0.07,
      roofRailM: 0.05,
    },
    nose: { insetM: 0.025, depthM: 0.2, exponent: 4.5, leanTopM: 0.07, leanBottomM: 0.03, squashTop: 0.3, squashBottom: 0.3 },
    tail: { insetM: 0.025, depthM: 0.11, exponent: 5, leanTopM: 0.02, leanBottomM: 0.03, squashTop: 0.2, squashBottom: 0.3 },
  });
  const nose = onFace(shell, true);
  const tail = onFace(shell, false);
  const side = onSide(shell);
  const pieces: [CarModelPart, BufferGeometry][] = [];
  const add = (part: CarModelPart, ...geometries: BufferGeometry[]): void => {
    pieces.push(...geometries.map((geometry): [CarModelPart, BufferGeometry] => [part, geometry]));
  };

  // 車頭：鍍鉻框的直立大水箱罩（三條橫飾條、中間一塊空白的徽飾）、兩側的方頭燈與底下的方向燈、保險桿（兩顆橫的霧燈）與下護板。
  add('chrome', createQuadPatch(nose, [[-0.54, 0.72], [0.54, 0.72], [0.54, 1.05], [-0.54, 1.05]], 0.004, 6, 2));
  add('trim', createQuadPatch(nose, [[-0.52, 0.74], [0.52, 0.74], [0.52, 1.03], [-0.52, 1.03]], 0.008, 6, 2));
  add(
    'chrome',
    ...[0.81, 0.885, 0.96].map((yM) =>
      createQuadPatch(nose, [[-0.5, yM - 0.011], [0.5, yM - 0.011], [0.5, yM + 0.011], [-0.5, yM + 0.011]], 0.012, 6),
    ),
    createQuadPatch(nose, [[-0.07, 0.855], [0.07, 0.855], [0.07, 0.915], [-0.07, 0.915]], 0.016),
  );
  add('trim', bothSides(createQuadPatch(nose, [[0.56, 0.76], [0.89, 0.76], [0.89, 1.04], [0.56, 1.04]], 0.004, 3, 2)));
  add('headlight', bothSides(createQuadPatch(nose, [[0.58, 0.87], [0.87, 0.87], [0.87, 1.02], [0.58, 1.02]], 0.01, 3)));
  add('indicator', bothSides(createQuadPatch(nose, [[0.58, 0.79], [0.87, 0.79], [0.87, 0.84], [0.58, 0.84]], 0.01, 3)));
  add('paint', createWrapBar(HALF_WIDTH_M + 0.006, F + 0.01, 0.42, 0.42, 0.7));
  add('trim', createWrapBar(HALF_WIDTH_M - 0.02, F + 0.03, 0.38, 0.28, 0.44));
  add('headlight', bothSides(box([0.17, 0.045, 0.012], [0.64, 0.53, F + 0.012])));

  // 引擎蓋的一圈接縫。
  add('trim', createLidSeams(shell, shell.noseStartZM + 0.04, COWL_Z - 0.04, 0.03));

  // 側面：四個車門的門縫、鍍鉻門把、窗台下的鍍鉻飾條、黑色的輪拱飾板、側踏板、後視鏡。
  add(
    'trim',
    ...[COWL_Z + 0.1, B_PILLAR_Z, C_PILLAR_Z].map((zM) => bothSides(createSideSeam(shell, zM))),
  );
  add(
    'chrome',
    ...[B_PILLAR_Z - 0.17, C_PILLAR_Z - 0.17].map((zM) => {
      const yM = beltAt(zM) - 0.11;
      return bothSides(box([0.022, 0.03, 0.15], [shell.sideXM(zM, yM), yM, zM]));
    }),
  );
  add(
    'chrome',
    bothSides(createQuadPatch(side, [[COWL_Z + 0.05, 1.146], [SIDE_GLASS_END_Z + 0.1, 1.146], [SIDE_GLASS_END_Z + 0.1, 1.178], [COWL_Z + 0.05, 1.178]], 0.005, 10, 2)),
  );
  add('trim', createShellArchLips(shell, WHEEL, DIMS.wheelbaseM, 0.012, 0.055));
  const boardLengthM = 2 * (AXLE - shell.archRadiusM - 0.05);
  add('trim', bothSides(box([0.12, 0.035, boardLengthM], [HALF_WIDTH_M + 0.01, 0.29, 0])));
  const mirrors = createDoorMirrors(DIMS, beltAt(COWL_Z + 0.3) + 0.1, COWL_Z + 0.3);
  add('paint', mirrors.shells);
  add('trim', mirrors.backs);

  // 車頂行李架：左右各一根縱桿，三個腳踩在車頂上；桿頂就是車高。
  const railFromZ = HEADER_Z + 0.3;
  const railToZ = REAR_HEADER_Z - 0.12;
  add(
    'trim',
    bothSides(box([0.04, 0.028, railToZ - railFromZ], [RAIL_X_M, DIMS.heightM - 0.014, (railFromZ + railToZ) / 2])),
    ...[railFromZ + 0.06, (railFromZ + railToZ) / 2, railToZ - 0.06].map((zM) =>
      bothSides(box([0.04, 0.08, 0.12], [RAIL_X_M, DIMS.heightM - 0.06, zM])),
    ),
  );

  // 車尾：兩側直立的尾燈（紅色燈罩裡一格倒車燈、一格方向燈）、尾門的接縫與車牌上方的鍍鉻飾條、尾門玻璃上緣的第三煞車燈、
  // 保險桿與下護板、排氣尾管。
  add('trim', bothSides(createQuadPatch(tail, [[0.69, 0.78], [0.9, 0.78], [0.9, 1.17], [0.69, 1.17]], 0.004, 2, 3)));
  add('taillight', bothSides(createQuadPatch(tail, [[0.71, 0.8], [0.88, 0.8], [0.88, 1.15], [0.71, 1.15]], 0.009, 2, 3)));
  add('reverseLight', bothSides(createQuadPatch(tail, [[0.735, 0.83], [0.855, 0.83], [0.855, 0.9], [0.735, 0.9]], 0.013)));
  add('indicator', bothSides(createQuadPatch(tail, [[0.735, 0.93], [0.855, 0.93], [0.855, 1], [0.735, 1]], 0.013)));
  add('paint', turnedToRear(createWrapBar(HALF_WIDTH_M + 0.006, F, 0.45, 0.42, 0.7)));
  add('trim', turnedToRear(createWrapBar(HALF_WIDTH_M - 0.02, F + 0.02, 0.4, 0.28, 0.44)));
  add('chrome', createExhaustTip(0.6, 0.31, R - 0.012, 0.042));
  add(
    'trim',
    bothSides(createQuadPatch(tail, [[0.655, 0.73], [0.663, 0.73], [0.663, 1.18], [0.655, 1.18]], 0.002, 1, 3)),
    createQuadPatch(tail, [[-0.66, 0.726], [0.66, 0.726], [0.66, 0.734], [-0.66, 0.734]], 0.002, 6),
  );
  add('chrome', createQuadPatch(tail, [[-0.32, 1.045], [0.32, 1.045], [0.32, 1.08], [-0.32, 1.08]], 0.008, 4));
  const stopLampZ = REAR_HEADER_Z + 0.03;
  add('taillight', box([0.34, 0.022, 0.03], [0, shell.topYM(stopLampZ, 0) + 0.006, stopLampZ]));

  const rearPlateY = 0.93;
  const wheelXM = HALF_WIDTH_M + FLARE_M - 0.014 - WHEEL.widthM / 2;
  return assembleCarModel(detail, DIMS, shell, pieces, WHEEL, [wheelXM, wheelXM], RIM, {
    front: { yM: 0.56, zM: F + PLATE_TEXT_PROUD_M },
    rear: { yM: rearPlateY, zM: shell.endZM(false, 0, rearPlateY) + PLATE_THICKNESS_M },
  });
}
