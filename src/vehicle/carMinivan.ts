// 多功能休旅車（MPV，停放用，只由關卡指定）：又高又直的鈍車頭（短而高的引擎蓋、一大面鍍鉻橫條的水箱罩、
// 位置很高的頭燈）接一大片斜的前擋、又長又平的車頂（兩片深色的天窗玻璃、車尾一支鯊魚鰭天線）、直立的尾門；
// 前門前面一片三角窗，第二排是滑門——後葉子板窗台下一道滑軌、滑門的門縫畫兩道（比前門的粗），
// 前門與滑門的門把靠在 B 柱兩邊。車殼由 carShell.ts 放樣，配件用 carModelKit.ts 貼上去。
import type { BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { box, createWrapBar, turnedToRear } from './carFittings';
import {
  assembleCarModel,
  bothSides,
  createDoorMirrors,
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

const DIMS = carModelDimsM('minivan');
/** 車頭、車尾的 z，前後軸的 z。 */
const F = -DIMS.lengthM / 2;
const R = DIMS.lengthM / 2;
const AXLE = DIMS.wheelbaseM / 2;
const WHEEL = { radiusM: 0.345, widthM: 0.225, rimRadiusM: 0.245 };
/** 亮銀色的十二輻輪圈。 */
const RIM = { spokes: 12, spokeWidth: 0.5, color: 0xb4b8bd };
/** 鈑金半寬（車門處）與葉子板再鼓出的量；後視鏡補滿剩下的車寬。 */
const HALF_WIDTH_M = 0.9;
const FLARE_M = 0.016;
const CROWN_M = 0.03;
/** 鯊魚鰭天線高出車頂多少；整台車最高的是天線。 */
const FIN_HEIGHT_M = 0.05;
const ROOF_TOP_M = DIMS.heightM - FIN_HEIGHT_M;
/** 前擋下緣（在前軸前面：單廂車）、前擋上緣、車頂最高點、尾門玻璃上緣、尾門玻璃下緣的 z。 */
const COWL_Z = F + 0.78;
const HEADER_Z = -0.86;
const ROOF_PEAK_Z = 0.3;
const REAR_HEADER_Z = R - 0.36;
const REAR_BASE_Z = R - 0.17;
/** 前門前緣（它前面是三角窗）、B 柱、C 柱（滑門後緣）的 z；側窗開到 SIDE_GLASS_END_Z，再往後是烤漆的 D 柱。 */
const FRONT_DOOR_Z = -1.05;
const B_PILLAR_Z = -0.05;
const C_PILLAR_Z = 1.05;
const SIDE_GLASS_END_Z = R - 0.55;

/** 腰線：車頭上緣就有車高的一半（引擎蓋短而高、幾乎是平的），往後接窗台。 */
const BELT: Knots = [
  [F, 0.89],
  [F + 0.3, 0.935],
  [COWL_Z, 1.0],
  [B_PILLAR_Z, 1.03],
  [REAR_BASE_Z, 1.05],
  [R, 1.04],
];
const beltAt = spline(BELT);

/** 一個輪拱前後的葉子板外擴。 */
function flareKnots(axleZM: number): Knots {
  return [
    [axleZM - 0.62, 0],
    [axleZM - 0.4, FLARE_M],
    [axleZM + 0.4, FLARE_M],
    [axleZM + 0.62, 0],
  ];
}

export function createMinivanParts(detail: VehicleDetail): CarModelParts {
  const shell = createCarShell({
    lengthM: DIMS.lengthM,
    wheelbaseM: DIMS.wheelbaseM,
    wheelRadiusM: WHEEL.radiusM,
    archGapM: 0.05,
    clearanceM: 0.17,
    halfWidth: [
      [F, 0.83],
      [F + 0.35, 0.885],
      [-AXLE, HALF_WIDTH_M],
      [AXLE, HALF_WIDTH_M],
      [R - 0.3, 0.895],
      [R, 0.87],
    ],
    flare: [...flareKnots(-AXLE), ...flareKnots(AXLE)],
    tuckM: 0.012,
    belt: BELT,
    crownM: CROWN_M,
    shoulderInsetM: 0.03,
    shoulderRoundM: 0.05,
    cabin: {
      roof: [
        [COWL_Z, beltAt(COWL_Z)],
        [HEADER_Z, ROOF_TOP_M - CROWN_M - 0.03],
        [ROOF_PEAK_Z, ROOF_TOP_M - CROWN_M],
        [REAR_HEADER_Z, ROOF_TOP_M - CROWN_M - 0.02],
        [REAR_BASE_Z, beltAt(REAR_BASE_Z)],
      ],
      headerZM: HEADER_Z,
      rearHeaderZM: REAR_HEADER_Z,
      sideGlassEndZM: SIDE_GLASS_END_Z,
      pillarsZM: [FRONT_DOOR_Z, B_PILLAR_Z, C_PILLAR_Z],
      pillarHalfWidthM: 0.05,
      tumblehomeM: 0.09,
      roofRailM: 0.06,
    },
    nose: { insetM: 0.03, depthM: 0.16, exponent: 5.5, leanTopM: 0.035, leanBottomM: 0.04, squashTop: 0.14, squashBottom: 0.3 },
    tail: { insetM: 0.03, depthM: 0.1, exponent: 5, leanTopM: 0.015, leanBottomM: 0.04, squashTop: 0.2, squashBottom: 0.3 },
  }, detail);
  const nose = onFace(shell, true);
  const tail = onFace(shell, false);
  const side = onSide(shell);
  const top = onTop(shell);
  const pieces: [CarModelPart, BufferGeometry][] = [];
  const add = (part: CarModelPart, ...geometries: BufferGeometry[]): void => {
    pieces.push(...geometries.map((geometry): [CarModelPart, BufferGeometry] => [part, geometry]));
  };

  // 車頭：佔滿整個端面的直立大水箱罩（鍍鉻框、五道鍍鉻橫條、中間一塊空白的徽飾），兩側貼著引擎蓋邊的頭燈
  // （包到車角）與燈下的方向燈；底下是矮的保險桿，上面一道寬的下進氣口與兩顆霧燈。
  add('chrome', createQuadPatch(nose, [[-0.5, 0.43], [0.5, 0.43], [0.5, 0.85], [-0.5, 0.85]], 0.004, 6, 3));
  add('trim', createQuadPatch(nose, [[-0.475, 0.455], [0.475, 0.455], [0.475, 0.825], [-0.475, 0.825]], 0.008, 6, 3));
  add(
    'chrome',
    ...[0.5, 0.57, 0.64, 0.71, 0.78].map((yM) =>
      createQuadPatch(nose, [[-0.46, yM - 0.014], [0.46, yM - 0.014], [0.46, yM + 0.014], [-0.46, yM + 0.014]], 0.013, 6),
    ),
    createQuadPatch(nose, [[-0.08, 0.675], [0.08, 0.675], [0.08, 0.745], [-0.08, 0.745]], 0.018),
  );
  add('headlight', bothSides(createQuadPatch(nose, [[0.53, 0.74], [0.84, 0.755], [0.84, 0.855], [0.53, 0.85]], 0.008, 4)));
  add('indicator', bothSides(createQuadPatch(nose, [[0.53, 0.695], [0.84, 0.71], [0.84, 0.74], [0.53, 0.725]], 0.008, 4)));
  add('paint', createWrapBar(0.865, F + 0.01, 0.5, 0.2, 0.41));
  add('trim', box([1.08, 0.09, 0.012], [0, 0.3, F + 0.008]));
  add('chrome', box([1.0, 0.014, 0.012], [0, 0.3, F + 0.007]));
  add('headlight', bothSides(box([0.13, 0.04, 0.012], [0.65, 0.3, F + 0.006])));

  // 引擎蓋的一圈接縫。
  add('trim', createLidSeams(shell, shell.noseStartZM + 0.04, COWL_Z - 0.04, 0.03));

  // 側面：前門與滑門的門縫、靠在 B 柱兩邊的鍍鉻門把、窗台下的鍍鉻飾條、後葉子板上的滑門軌道、烤漆的輪拱唇、後視鏡。
  add(
    'trim',
    ...[FRONT_DOOR_Z, B_PILLAR_Z, B_PILLAR_Z + 0.007, C_PILLAR_Z, C_PILLAR_Z + 0.007].map((zM) =>
      bothSides(createSideSeam(shell, zM)),
    ),
  );
  add(
    'chrome',
    ...[B_PILLAR_Z - 0.17, B_PILLAR_Z + 0.17].map((zM) => {
      const yM = beltAt(zM) - 0.12;
      return bothSides(box([0.022, 0.03, 0.15], [shell.sideXM(zM, yM), yM, zM]));
    }),
  );
  const stripZs = [COWL_Z + 0.1, B_PILLAR_Z, SIDE_GLASS_END_Z + 0.1];
  add(
    'chrome',
    ...stripZs.slice(1).map((toZ, index) => {
      const fromZ = stripZs[index] ?? toZ;
      return bothSides(
        createQuadPatch(
          side,
          [[fromZ, beltAt(fromZ) - 0.05], [toZ, beltAt(toZ) - 0.05], [toZ, beltAt(toZ) - 0.022], [fromZ, beltAt(fromZ) - 0.022]],
          0.005,
          5,
        ),
      );
    }),
  );
  const trackY = beltAt(C_PILLAR_Z) - 0.12;
  add(
    'trim',
    bothSides(createQuadPatch(side, [[C_PILLAR_Z + 0.02, trackY - 0.02], [R - 0.3, trackY - 0.02], [R - 0.3, trackY + 0.02], [C_PILLAR_Z + 0.02, trackY + 0.02]], 0.003, 5)),
    // 滑門下緣的滑軌：門檻上一道黑線，從 B 柱到滑門後緣。
    bothSides(box([0.012, 0.022, C_PILLAR_Z - B_PILLAR_Z], [shell.sideXM((B_PILLAR_Z + C_PILLAR_Z) / 2, 0.3) + 0.002, 0.3, (B_PILLAR_Z + C_PILLAR_Z) / 2])),
  );
  add('paint', createShellArchLips(shell, WHEEL, DIMS.wheelbaseM, 0.008, 0.035, detail));
  const mirrors = createDoorMirrors(DIMS, beltAt(FRONT_DOOR_Z) + 0.09, FRONT_DOOR_Z - 0.02);
  add('paint', mirrors.shells);
  add('trim', mirrors.backs);

  // 車頂：前後兩片深色的天窗玻璃；車尾一支鯊魚鰭天線，鰭頂就是車高。
  add(
    'glass',
    createQuadPatch(top, [[-0.42, HEADER_Z + 0.22], [0.42, HEADER_Z + 0.22], [0.42, B_PILLAR_Z + 0.1], [-0.42, B_PILLAR_Z + 0.1]], 0.003, 4, 2),
    createQuadPatch(top, [[-0.42, B_PILLAR_Z + 0.4], [0.42, B_PILLAR_Z + 0.4], [0.42, C_PILLAR_Z + 0.25], [-0.42, C_PILLAR_Z + 0.25]], 0.003, 4, 3),
  );
  const finZ = REAR_HEADER_Z - 0.3;
  add(
    'paint',
    createLoft([
      rectRing([0, shell.topYM(finZ, 0) - 0.01, finZ], 0.05, 0.18),
      rectRing([0, DIMS.heightM, finZ + 0.04], 0.014, 0.06),
    ]),
  );

  // 車尾：兩側直立的尾燈（紅色燈罩裡一格倒車燈、一格方向燈，往上沿 D 柱延伸）、中間一道橫貫的紅色燈條、尾門下緣的接縫、
  // 車牌上方的鍍鉻飾條、尾門玻璃上緣的第三煞車燈、保險桿。
  add('taillight', bothSides(createQuadPatch(tail, [[0.6, 0.74], [0.86, 0.74], [0.86, 1.02], [0.6, 1.02]], 0.008, 2, 3)));
  add('reverseLight', bothSides(createQuadPatch(tail, [[0.63, 0.77], [0.83, 0.77], [0.83, 0.83], [0.63, 0.83]], 0.012)));
  add('indicator', bothSides(createQuadPatch(tail, [[0.63, 0.855], [0.83, 0.855], [0.83, 0.91], [0.63, 0.91]], 0.012)));
  add('taillight', createQuadPatch(tail, [[-0.6, 0.955], [0.6, 0.955], [0.6, 0.99], [-0.6, 0.99]], 0.006, 6));
  // 尾燈往上延伸到 D 柱：尾門玻璃兩側各一條紅色燈條（玻璃很陡，往上凸出的量換成法線方向只剩三成）。
  add(
    'taillight',
    bothSides(
      createQuadPatch(
        top,
        [
          [0.7, REAR_BASE_Z - 0.012],
          [0.825, REAR_BASE_Z - 0.012],
          [0.73, REAR_HEADER_Z + 0.03],
          [0.62, REAR_HEADER_Z + 0.03],
        ],
        0.03,
        1,
        4,
      ),
    ),
  );
  add('chrome', createQuadPatch(tail, [[-0.34, 0.86], [0.34, 0.86], [0.34, 0.89], [-0.34, 0.89]], 0.008, 4));
  add('trim', createQuadPatch(tail, [[-0.84, 0.6], [0.84, 0.6], [0.84, 0.608], [-0.84, 0.608]], 0.002, 6));
  add('paint', turnedToRear(createWrapBar(0.86, F, 0.45, 0.24, 0.57)));
  const stopLampZ = REAR_HEADER_Z + 0.03;
  add('taillight', box([0.36, 0.022, 0.03], [0, shell.topYM(stopLampZ, 0) + 0.006, stopLampZ]));

  const rearPlateY = 0.745;
  const wheelXM = HALF_WIDTH_M + FLARE_M - 0.014 - WHEEL.widthM / 2;
  return assembleCarModel(detail, DIMS, shell, pieces, WHEEL, [wheelXM, wheelXM], RIM, {
    front: { yM: 0.5, zM: F + PLATE_TEXT_PROUD_M },
    rear: { yM: rearPlateY, zM: shell.endZM(false, 0, rearPlateY) + PLATE_THICKNESS_M },
  });
}
