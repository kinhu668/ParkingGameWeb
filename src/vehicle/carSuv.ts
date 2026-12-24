// 全尺寸休旅車（停放用，只由關卡指定）：離地高、高而平的車側、直立的車艙（每側三片側窗、粗柱子）、幾乎垂直的尾門、
// 又長又平的車頂（一片深色的全景天窗）與一對車頂行李架、外緣方正的黑色輪拱飾板、直立的大水箱罩（中間一塊空白的徽飾）、
// 方頭燈、沿 D 柱一路往上的直立尾燈、側踏板、卡車尺寸的後視鏡、深色多輻大輪圈。
// 車殼由 carShell.ts 放樣，配件用 carModelKit.ts 貼上去。
import type { BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { box, createWrapBar, turnedToRear } from './carFittings';
import {
  assembleCarModel,
  bothSides,
  createExhaustTip,
  createLidSeams,
  createLoft,
  createQuadPatch,
  createShellArchLips,
  createSideSeam,
  onFace,
  onSide,
  onTop,
  PLATE_TEXT_PROUD_M,
  PLATE_THICKNESS_M,
  rectRing,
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
const COWL_Z = -1.34;
const HEADER_Z = -0.94;
const ROOF_PEAK_Z = 0.2;
const REAR_HEADER_Z = R - 0.3;
const REAR_BASE_Z = R - 0.16;
/** 前門前緣、B 柱、C 柱的中線；側窗開到 SIDE_GLASS_END_Z，再往後是烤漆的 D 柱。 */
const FRONT_DOOR_Z = -0.98;
const B_PILLAR_Z = 0;
const C_PILLAR_Z = 1;
const SIDE_GLASS_END_Z = R - 0.5;
/** 車底離地多高（門檻下看得到一截輪胎）、輪拱飾板的寬度與凸出鈑金的量。 */
const CLEARANCE_M = 0.34;
const CLADDING_M = 0.1;
const CLADDING_PROUD_M = 0.02;
/** 卡車尺寸的後視鏡：鏡殼的寬（往車外）、高、前後深。 */
const MIRROR_M = { x: 0.13, y: 0.25, z: 0.11 };

const BELT: Knots = [
  [F, 1.2],
  [F + 0.4, 1.215],
  [COWL_Z, 1.235],
  [B_PILLAR_Z, 1.24],
  [REAR_BASE_Z, 1.24],
  [R, 1.23],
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
    clearanceM: CLEARANCE_M,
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
      tumblehomeM: 0.045,
      roofRailM: 0.05,
    },
    nose: { insetM: 0.025, depthM: 0.15, exponent: 6, leanTopM: 0.025, leanBottomM: 0.05, squashTop: 0.12, squashBottom: 0.3 },
    tail: { insetM: 0.025, depthM: 0.11, exponent: 5, leanTopM: 0.02, leanBottomM: 0.03, squashTop: 0.2, squashBottom: 0.3 },
  }, detail);
  const nose = onFace(shell, true);
  const tail = onFace(shell, false);
  const side = onSide(shell);
  const top = onTop(shell);
  const pieces: [CarModelPart, BufferGeometry][] = [];
  const add = (part: CarModelPart, ...geometries: BufferGeometry[]): void => {
    pieces.push(...geometries.map((geometry): [CarModelPart, BufferGeometry] => [part, geometry]));
  };

  // 車頭：鍍鉻框的直立大水箱罩（三條橫飾條、中間一塊空白的徽飾）、兩側的方頭燈與底下的方向燈、
  // 保險桿（兩顆橫的霧燈）；保險桿底下只有中間一塊窄的黑色護板，兩邊露出輪胎。
  add('chrome', createQuadPatch(nose, [[-0.54, 0.8], [0.54, 0.8], [0.54, 1.15], [-0.54, 1.15]], 0.004, 6, 2));
  add('trim', createQuadPatch(nose, [[-0.52, 0.82], [0.52, 0.82], [0.52, 1.13], [-0.52, 1.13]], 0.008, 6, 2));
  add(
    'chrome',
    ...[0.89, 0.975, 1.06].map((yM) =>
      createQuadPatch(nose, [[-0.5, yM - 0.011], [0.5, yM - 0.011], [0.5, yM + 0.011], [-0.5, yM + 0.011]], 0.012, 6),
    ),
    createQuadPatch(nose, [[-0.07, 0.945], [0.07, 0.945], [0.07, 1.005], [-0.07, 1.005]], 0.016),
  );
  add('trim', bothSides(createQuadPatch(nose, [[0.56, 0.84], [0.89, 0.84], [0.89, 1.14], [0.56, 1.14]], 0.004, 3, 2)));
  add('headlight', bothSides(createQuadPatch(nose, [[0.58, 0.96], [0.87, 0.96], [0.87, 1.12], [0.58, 1.12]], 0.01, 3)));
  add('indicator', bothSides(createQuadPatch(nose, [[0.58, 0.87], [0.87, 0.87], [0.87, 0.93], [0.58, 0.93]], 0.01, 3)));
  add('paint', createWrapBar(HALF_WIDTH_M + 0.006, F + 0.01, 0.42, 0.5, 0.77));
  add('trim', createWrapBar(0.56, F + 0.03, 0.3, 0.4, 0.52));
  add('headlight', bothSides(box([0.17, 0.045, 0.012], [0.66, 0.6, F + 0.012])));

  // 引擎蓋的一圈接縫。
  add('trim', createLidSeams(shell, shell.noseStartZM + 0.04, COWL_Z - 0.04, 0.03));

  // 側面：四個車門的門縫、鍍鉻門把、窗台下的鍍鉻飾條、黑色的輪拱飾板、側踏板、後視鏡。
  add(
    'trim',
    ...[FRONT_DOOR_Z, B_PILLAR_Z, C_PILLAR_Z].map((zM) => bothSides(createSideSeam(shell, zM))),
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
    bothSides(createQuadPatch(side, [[COWL_Z + 0.05, 1.18], [SIDE_GLASS_END_Z + 0.1, 1.185], [SIDE_GLASS_END_Z + 0.1, 1.215], [COWL_Z + 0.05, 1.21]], 0.005, 10, 2)),
  );
  add('trim', createShellArchLips(shell, WHEEL, DIMS.wheelbaseM, 0.012, 0.055, detail));
  // 輪拱飾板：圓的輪拱外面包一圈外緣方正的黑色飾板（兩條直腳、一條上緣削角的橫梁、兩塊補滿圓弧與方角之間的角片）。
  const archR = shell.archRadiusM;
  const archTopY = WHEEL.radiusM + archR;
  const claddingProud = CLADDING_PROUD_M + 0.012;
  for (const axleZ of [-AXLE, AXLE]) {
    const leg = (sign: number): BufferGeometry =>
      createQuadPatch(
        side,
        [
          [axleZ + sign * archR, CLEARANCE_M + 0.02],
          [axleZ + sign * (archR + CLADDING_M), CLEARANCE_M + 0.02],
          [axleZ + sign * (archR + CLADDING_M), archTopY],
          [axleZ + sign * archR, archTopY],
        ],
        claddingProud,
        1,
        2,
      );
    const corner = (sign: number): BufferGeometry =>
      createQuadPatch(
        side,
        [
          [axleZ + sign * archR, WHEEL.radiusM + 0.3 * archR],
          [axleZ + sign * 0.73 * archR, WHEEL.radiusM + 0.73 * archR],
          [axleZ + sign * 0.3 * archR, archTopY],
          [axleZ + sign * archR, archTopY],
        ],
        claddingProud,
      );
    add(
      'trim',
      ...[-1, 1].flatMap((sign) => [bothSides(leg(sign)), bothSides(corner(sign))]),
      bothSides(
        createQuadPatch(
          side,
          [
            [axleZ - archR - CLADDING_M, archTopY],
            [axleZ + archR + CLADDING_M, archTopY],
            [axleZ + archR + CLADDING_M - 0.07, archTopY + CLADDING_M],
            [axleZ - archR - CLADDING_M + 0.07, archTopY + CLADDING_M],
          ],
          claddingProud,
          4,
        ),
      ),
    );
  }
  const boardLengthM = 2 * (AXLE - archR - CLADDING_M - 0.02);
  add('trim', bothSides(box([0.15, 0.04, boardLengthM], [HALF_WIDTH_M + 0.02, CLEARANCE_M + 0.03, 0])));
  // 後視鏡：直立的大鏡殼（上下收一點圓角），外側剛好在車寬的一半；朝後的黑色鏡面與接到車門的支臂。
  const mirrorX = DIMS.widthM / 2 - MIRROR_M.x / 2;
  const mirrorY = beltAt(FRONT_DOOR_Z) + 0.02 + MIRROR_M.y / 2;
  const mirrorZ = FRONT_DOOR_Z - 0.06;
  add(
    'paint',
    bothSides(
      createLoft(
        (
          [
            [-0.5, 0.7],
            [-0.38, 1],
            [0.38, 1],
            [0.5, 0.7],
          ] as const
        ).map(([up, scale]) =>
          rectRing([mirrorX, mirrorY + up * MIRROR_M.y, mirrorZ], MIRROR_M.x * scale, MIRROR_M.z * scale),
        ),
      ),
    ),
  );
  add(
    'trim',
    bothSides(box([MIRROR_M.x - 0.03, MIRROR_M.y - 0.05, 0.008], [mirrorX, mirrorY, mirrorZ + MIRROR_M.z / 2])),
    bothSides(box([0.1, 0.05, 0.06], [mirrorX - MIRROR_M.x / 2 - 0.03, mirrorY - 0.06, mirrorZ])),
  );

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

  // 車頂兩根行李架之間一片深色的全景天窗。
  add(
    'glass',
    createQuadPatch(top, [[-0.5, HEADER_Z + 0.24], [0.5, HEADER_Z + 0.24], [0.5, C_PILLAR_Z + 0.2], [-0.5, C_PILLAR_Z + 0.2]], 0.003, 4, 4),
  );

  // 車尾：兩側直立的尾燈（紅色燈罩裡一格倒車燈、一格方向燈）、尾門的接縫與車牌上方的鍍鉻飾條、尾門玻璃上緣的第三煞車燈、
  // 保險桿與下護板、排氣尾管。
  add('trim', bothSides(createQuadPatch(tail, [[0.69, 0.84], [0.9, 0.84], [0.9, 1.215], [0.69, 1.215]], 0.004, 2, 3)));
  add('taillight', bothSides(createQuadPatch(tail, [[0.71, 0.86], [0.88, 0.86], [0.88, 1.21], [0.71, 1.21]], 0.009, 2, 3)));
  add('reverseLight', bothSides(createQuadPatch(tail, [[0.735, 0.89], [0.855, 0.89], [0.855, 0.96], [0.735, 0.96]], 0.013)));
  add('indicator', bothSides(createQuadPatch(tail, [[0.735, 0.99], [0.855, 0.99], [0.855, 1.06], [0.735, 1.06]], 0.013)));
  // 尾燈沿 D 柱往上：尾門玻璃兩側各一條紅色燈條，從窗台一路到車頂下緣（玻璃很陡，往上凸出的量換成法線方向只剩兩成）。
  add(
    'taillight',
    bothSides(
      createQuadPatch(
        top,
        [
          [0.74, REAR_BASE_Z - 0.012],
          [0.865, REAR_BASE_Z - 0.012],
          [0.795, REAR_HEADER_Z + 0.03],
          [0.68, REAR_HEADER_Z + 0.03],
        ],
        0.03,
        1,
        4,
      ),
    ),
  );
  add('paint', turnedToRear(createWrapBar(HALF_WIDTH_M + 0.006, F, 0.45, 0.5, 0.77)));
  add('trim', turnedToRear(createWrapBar(0.56, F + 0.02, 0.3, 0.4, 0.52)));
  add('chrome', createExhaustTip(0.72, 0.43, R - 0.012, 0.042));
  add(
    'trim',
    bothSides(createQuadPatch(tail, [[0.655, 0.8], [0.663, 0.8], [0.663, 1.22], [0.655, 1.22]], 0.002, 1, 3)),
    createQuadPatch(tail, [[-0.66, 0.796], [0.66, 0.796], [0.66, 0.804], [-0.66, 0.804]], 0.002, 6),
  );
  add('chrome', createQuadPatch(tail, [[-0.32, 1.1], [0.32, 1.1], [0.32, 1.135], [-0.32, 1.135]], 0.008, 4));
  const stopLampZ = REAR_HEADER_Z + 0.03;
  add('taillight', box([0.34, 0.022, 0.03], [0, shell.topYM(stopLampZ, 0) + 0.006, stopLampZ]));

  const rearPlateY = 0.98;
  const wheelXM = HALF_WIDTH_M + FLARE_M + 0.004 - WHEEL.widthM / 2;
  return assembleCarModel(detail, DIMS, shell, pieces, WHEEL, [wheelXM, wheelXM], RIM, {
    front: { yM: 0.635, zM: F + PLATE_TEXT_PROUD_M },
    rear: { yM: rearPlateY, zM: shell.endZM(false, 0, rearPlateY) + PLATE_THICKNESS_M },
  });
}
