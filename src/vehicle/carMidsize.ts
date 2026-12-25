// 現代的家用中型房車（停放用，只由關卡指定）：俯視收圓的低車頭、很斜的前擋、車頂一路弧到短而高的車尾，
// 六片側窗一圈細亮條，頭燈與尾燈都細長、繞過車角，保險桿與車身同色。
import type { BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { box, steps } from './carFittings';
import {
  assembleCarModel,
  bothSides,
  createDoorMirrors,
  createExhaustTip,
  createLoft,
  createShellArchLips,
  PLATE_TEXT_PROUD_M,
  PLATE_THICKNESS_M,
  rectRing,
} from './carModelKit';
import { carModelDimsM } from './carModels';
import type { CarModelPart, CarModelParts } from './carModelParts';
import { createBand, createSeam, createSweep, onDeck, onFlank, onWrap, raised } from './carPanels';
import { createCarShell, spline, type Knots } from './carShell';

const DIMS = carModelDimsM('midsize');
/** 車頭、車尾的 z，前後軸的 z。 */
const F = -DIMS.lengthM / 2;
const R = DIMS.lengthM / 2;
const AXLE = DIMS.wheelbaseM / 2;
const WHEEL = { radiusM: 0.335, widthM: 0.225, rimRadiusM: 0.232 };
/** 銀灰色的十輻輪圈。 */
const RIM = { spokes: 10, spokeWidth: 0.55, color: 0xa9adb2 };
/** 鈑金半寬（車門處）與葉子板再鼓出的量；後視鏡補滿剩下的車寬。 */
const HALF_WIDTH_M = 0.855;
const FLARE_M = 0.016;
const CROWN_M = 0.035;
/** 車尾鈑金離車長的一半多遠，後保險桿的上緣再凸出來補滿。 */
const TAIL_INSET_M = 0.02;
const REAR_BUMPER_M = 0.0248;
/** 車頂邊線的最高點；加上弧度後比車高低一點，整台車最高的是鯊魚鰭天線。 */
const ROOF_M = DIMS.heightM - 0.012 - CROWN_M;
/** 前擋下緣、前擋上緣、後擋上緣、後擋下緣的 z。 */
const COWL_Z = -0.98;
const HEADER_Z = -0.2;
const REAR_HEADER_Z = 1.04;
const REAR_BASE_Z = 1.72;
/** 側窗的前後角。 */
const WINDOW_FRONT_Z = -0.84;
const WINDOW_REAR_Z = 1.42;
const B_PILLAR_Z = 0.18;
/** 車門的下緣，再往下是外翻的門檻。 */
const SILL_Y = 0.34;

const BELT: Knots = [
  [F, 0.7],
  [F + 0.19, 0.75],
  [-1.786, 0.805],
  [-AXLE, 0.862],
  [COWL_Z, 0.922],
  [0, 0.943],
  [1, 0.972],
  [REAR_BASE_Z, 1.006],
  [R - 0.35, 1.014],
  [R, 1.0],
];
const beltAt = spline(BELT);
/** 側窗上緣：與 A 柱、車頂、C 柱平行，前後收成尖角。 */
const WINDOW_TOP: Knots = [
  [WINDOW_FRONT_Z, beltAt(WINDOW_FRONT_Z)],
  [-0.3, ROOF_M - 0.15],
  [-0.05, ROOF_M - 0.085],
  [0.25, ROOF_M - 0.07],
  [0.75, ROOF_M - 0.088],
  [1.02, ROOF_M - 0.135],
  [1.22, ROOF_M - 0.23],
  [WINDOW_REAR_Z, beltAt(WINDOW_REAR_Z)],
];
/** 側窗之間的柱子：B 柱兩片並排，後門後面一根細的隔開第三片小窗。 */
const PILLARS_Z = [B_PILLAR_Z - 0.03, B_PILLAR_Z + 0.03, 1.03];

/** 一個輪拱前後的葉子板外擴。 */
function flareKnots(axleZM: number): Knots {
  return [
    [axleZM - 0.62, 0],
    [axleZM - 0.3, FLARE_M],
    [axleZM + 0.3, FLARE_M],
    [axleZM + 0.62, 0],
  ];
}

export function createMidsizeParts(detail: VehicleDetail): CarModelParts {
  const shell = createCarShell({
    lengthM: DIMS.lengthM,
    wheelbaseM: DIMS.wheelbaseM,
    wheelRadiusM: WHEEL.radiusM,
    archGapM: 0.035,
    clearanceM: 0.165,
    halfWidth: [
      [F, 0.79],
      [-1.786, 0.832],
      [-AXLE, 0.85],
      [0, HALF_WIDTH_M],
      [AXLE, HALF_WIDTH_M],
      [R - 0.4, 0.84],
      [R, 0.8],
    ],
    flare: [...flareKnots(-AXLE), ...flareKnots(AXLE)],
    tuckM: 0.028,
    recessM: 0.02,
    line: [
      [F, 0.615],
      [-1.8, 0.685],
      [-AXLE, 0.735],
      [0, 0.785],
      [AXLE, 0.82],
      [R, 0.825],
    ],
    belt: BELT,
    crownM: CROWN_M,
    shoulderInsetM: [
      [F, 0.1],
      [-1.4, 0.095],
      [COWL_Z, 0.08],
      [0, 0.08],
      [1, 0.1],
      [1.65, 0.16],
      [R, 0.15],
    ],
    shoulderRoundM: [
      [F, 0.1],
      [-1.4, 0.1],
      [0, 0.1],
      [1.4, 0.13],
      [R, 0.13],
    ],
    sweep: [
      [-1.786, 0],
      [-1.5, -0.02],
      [COWL_Z, -0.1],
      [HEADER_Z, -0.05],
      [0.25, 0],
      [REAR_HEADER_Z, 0.04],
      [REAR_BASE_Z - 0.02, 0.08],
      [1.886, 0],
    ],
    cabin: {
      roof: [
        [COWL_Z, beltAt(COWL_Z)],
        [-0.28, ROOF_M - 0.08],
        [-0.08, ROOF_M - 0.02],
        [0.25, ROOF_M],
        [0.75, ROOF_M - 0.018],
        [1.02, ROOF_M - 0.055],
        [1.25, ROOF_M - 0.145],
        [1.5, ROOF_M - 0.275],
        [REAR_BASE_Z, beltAt(REAR_BASE_Z)],
      ],
      headerZM: HEADER_Z,
      rearHeaderZM: REAR_HEADER_Z,
      sideGlassEndZM: WINDOW_REAR_Z,
      windowTop: WINDOW_TOP,
      pillarsZM: PILLARS_Z,
      pillarHalfWidthM: 0.03,
      tumblehomeM: 0.15,
      roofRailM: 0.05,
    },
    nose: { insetM: 0.01, depthM: 0.49, exponent: 2.35, leanTopM: 0.11, leanBottomM: 0.04, squashTop: 0.12, squashBottom: 0.05, followsLines: true },
    tail: { insetM: TAIL_INSET_M, depthM: 0.4, exponent: 2.6, leanTopM: 0.07, leanBottomM: 0.06, squashTop: 0.08, squashBottom: 0.05, followsLines: true },
  }, detail);
  const nose = onWrap(shell, true);
  const tail = onWrap(shell, false);
  const flank = onFlank(shell);
  const deck = onDeck(shell);
  const pieces: [CarModelPart, BufferGeometry][] = [];
  const add = (part: CarModelPart, ...geometries: BufferGeometry[]): void => {
    pieces.push(...geometries.map((geometry): [CarModelPart, BufferGeometry] => [part, geometry]));
  };

  // 車頭：兩燈之間一道細長的上水箱罩、沿車角往後掃的細長頭燈、保險桿下方一大片的下進氣口、兩側的小進氣口與霧燈、黑色下唇。
  const grille: Knots = [[-0.46, 0.598], [0, 0.588], [0.46, 0.598]];
  add('trim', createBand(nose, grille, raised(grille, 0.07), 0.004, 16));
  add(
    'chrome',
    createBand(nose, raised(grille, 0.066), raised(grille, 0.077), 0.01, 16),
    ...[0.014, 0.038].map((upM) => createBand(nose, raised(grille, upM), raised(grille, upM + 0.007), 0.008, 12)),
  );
  add(
    'trim',
    bothSides(
      createBand(
        nose,
        [[0.44, 0.602], [0.7, 0.612], [0.9, 0.65], [1.03, 0.72]],
        [[0.44, 0.676], [0.7, 0.708], [0.9, 0.742], [1.03, 0.748]],
        0.003,
        14,
        2,
      ),
    ),
  );
  add(
    'headlight',
    bothSides(
      createBand(
        nose,
        [[0.46, 0.612], [0.7, 0.623], [0.88, 0.656], [0.95, 0.683]],
        [[0.46, 0.668], [0.7, 0.699], [0.88, 0.73], [0.95, 0.737]],
        0.008,
        12,
        2,
      ),
    ),
  );
  add(
    'indicator',
    bothSides(createBand(nose, [[0.96, 0.69], [1.015, 0.723]], [[0.96, 0.738], [1.015, 0.741]], 0.008, 2)),
  );
  add(
    'trim',
    createBand(
      nose,
      [[-0.6, 0.29], [-0.52, 0.235], [0.52, 0.235], [0.6, 0.29]],
      [[-0.6, 0.35], [-0.5, 0.42], [0.5, 0.42], [0.6, 0.35]],
      0.004,
      20,
      2,
    ),
    ...[0.285, 0.33, 0.375].map((yM) =>
      createBand(nose, [[-0.56, yM], [0.56, yM]], [[-0.56, yM + 0.012], [0.56, yM + 0.012]], 0.014, 12),
    ),
    bothSides(createBand(nose, [[0.7, 0.28], [0.92, 0.3]], [[0.7, 0.36], [0.92, 0.43]], 0.004, 6)),
    createSweep(nose, steps(-1.08, 1.08, 24), () => [[0.17, -0.02], [0.172, 0.012], [0.2, 0.016], [0.215, -0.01]]),
  );
  add('headlight', bothSides(createBand(nose, [[0.74, 0.31], [0.82, 0.317]], [[0.74, 0.345], [0.82, 0.352]], 0.01, 2)));

  // 前擋下緣的黑色導流板與兩支雨刷。
  const cowl: Knots = [[-0.7, COWL_Z - 0.03], [0.7, COWL_Z - 0.03]];
  add(
    'trim',
    createBand(deck, cowl, raised(cowl, 0.075), 0.003, 8),
    createBand(deck, [[-0.62, COWL_Z + 0.075], [-0.03, COWL_Z + 0.055]], [[-0.62, COWL_Z + 0.09], [-0.03, COWL_Z + 0.068]], 0.012, 4),
    createBand(deck, [[0, COWL_Z + 0.075], [0.56, COWL_Z + 0.055]], [[0, COWL_Z + 0.09], [0.56, COWL_Z + 0.068]], 0.012, 4),
  );

  // 引擎蓋、前後保險桿、行李廂蓋的接縫。
  add(
    'trim',
    bothSides(
      createSeam(deck, [[0.71, COWL_Z - 0.03], [0.715, -1.3], [0.7, -1.6], [0.66, -1.84], [0.57, -2.03], [0.42, -2.15], [0.22, -2.21], [0, -2.225]]),
    ),
    bothSides(createSeam(nose, [[1.02, 0.735], [1.1, 0.68], [1.2, 0.62]])),
    bothSides(createSeam(deck, [[0.66, REAR_BASE_Z + 0.02], [0.66, 1.9], [0.635, 2.04], [0.585, 2.12]])),
    bothSides(createSeam(tail, [[0.55, 0.955], [0.548, 0.8], [0.53, 0.68], [0.5, 0.608]])),
    createSeam(tail, [[-1.24, 0.61], [-0.6, 0.608], [0, 0.608], [0.6, 0.608], [1.24, 0.61]]),
  );

  // 側面：門縫、門把、窗框的亮條、車門下緣外翻的門檻、輪拱唇、後視鏡。
  add(
    'trim',
    bothSides(createSeam(flank, [[-0.7, beltAt(-0.7)], [-0.74, 0.8], [-0.76, 0.6], [-0.75, SILL_Y]])),
    bothSides(createSeam(flank, [[B_PILLAR_Z, beltAt(B_PILLAR_Z)], [B_PILLAR_Z, SILL_Y]])),
    bothSides(createSeam(flank, [[1.12, beltAt(1.12)], [1.1, 0.87], [1.04, 0.76], [0.97, 0.63], [0.94, 0.45], [0.935, SILL_Y]])),
    bothSides(createSeam(flank, [[-0.75, SILL_Y], [0.935, SILL_Y]])),
  );
  const windowBottom: Knots = [
    [WINDOW_FRONT_Z + 0.02, beltAt(WINDOW_FRONT_Z) - 0.004],
    [0, beltAt(0) - 0.004],
    [WINDOW_REAR_Z + 0.01, beltAt(WINDOW_REAR_Z) - 0.004],
  ];
  add(
    'chrome',
    bothSides(createBand(flank, windowBottom, raised(windowBottom, 0.016), 0.006, 20)),
    bothSides(createBand(flank, raised(WINDOW_TOP, -0.003), raised(WINDOW_TOP, 0.011), 0.004, 28)),
  );
  add(
    'paint',
    bothSides(
      createSweep(flank, steps(-1, 1, 16), (zM) => {
        const proudM = 0.018 * (1 - zM ** 6);
        return [[0.24, -0.002], [0.252, 0.8 * proudM], [0.28, proudM], [SILL_Y - 0.005, -0.002]];
      }),
    ),
  );
  for (const zM of [B_PILLAR_Z - 0.14, 0.92]) {
    const yM = 0.85 + 0.03 * zM;
    const [xM] = flank(zM, yM, 0);
    add('paint', bothSides(box([0.03, 0.022, 0.17], [xM + 0.012, yM, zM])));
    add('trim', bothSides(createBand(flank, [[zM - 0.07, yM - 0.02], [zM + 0.05, yM - 0.02]], [[zM - 0.07, yM + 0.02], [zM + 0.05, yM + 0.02]], 0.001, 1)));
  }
  add('paint', createShellArchLips(shell, WHEEL, DIMS.wheelbaseM, 0.004, 0.02, detail));

  // 車尾：繞過車角的細長尾燈（行李廂蓋上再接一小段與倒車燈）、車牌上方的亮條、行李廂蓋後緣的小鴨尾、
  // 保險桿、黑色下擾流、反光片與排氣尾管。
  add(
    'trim',
    bothSides(createBand(tail, [[0.33, 0.812], [0.8, 0.805], [1.13, 0.86]], [[0.33, 0.892], [0.8, 0.915], [1.13, 0.9]], 0.006, 14, 2)),
    createBand(tail, [[-0.17, 0.665], [0.17, 0.665]], [[-0.17, 0.79], [0.17, 0.79]], 0.002, 4),
  );
  add(
    'taillight',
    bothSides(createBand(tail, [[0.565, 0.822], [0.8, 0.818], [1.11, 0.866]], [[0.565, 0.893], [0.8, 0.903], [1.11, 0.892]], 0.011, 10, 2)),
    bothSides(createBand(tail, [[0.43, 0.822], [0.535, 0.822]], [[0.43, 0.888], [0.535, 0.891]], 0.011, 2)),
  );
  add('reverseLight', bothSides(createBand(tail, [[0.345, 0.822], [0.42, 0.822]], [[0.345, 0.884], [0.42, 0.887]], 0.011, 2)));
  add('chrome', createBand(tail, [[-0.32, 0.803], [0.32, 0.803]], [[-0.32, 0.825], [0.32, 0.825]], 0.012, 6));
  add(
    'paint',
    createSweep(tail, steps(-0.53, 0.53, 16), (alongM) => {
      const proudM = 0.026 * (1 - (alongM / 0.53) ** 8);
      return [[0.925, -0.002], [0.95, 0.8 * proudM], [0.966, proudM], [0.992, -0.004]];
    }),
    createSweep(tail, steps(-1.13, 1.13, 28), (alongM) => {
      const proudM = REAR_BUMPER_M * (1 - (alongM / 1.13) ** 8);
      return [[0.3, 0], [0.31, 0.7 * proudM], [0.44, 0.85 * proudM], [0.555, proudM], [0.606, -0.002]];
    }),
  );
  add('trim', createBand(tail, [[-1.1, 0.17], [1.1, 0.17]], [[-1.1, 0.185], [-0.92, 0.26], [-0.6, 0.31], [0.6, 0.31], [0.92, 0.26], [1.1, 0.185]], 0.008, 24));
  add('taillight', bothSides(createBand(tail, [[0.7, 0.35], [0.88, 0.35]], [[0.7, 0.378], [0.88, 0.378]], 0.026, 2)));
  add('chrome', bothSides(createExhaustTip(0.5, 0.225, shell.endZM(false, 0.5, 0.225) + 0.02, 0.033)));

  // 車頂後緣的鯊魚鰭天線，鰭頂就是車高。
  const finZ = 0.95;
  const [, roofYM] = shell.topPoint(finZ, 0);
  add(
    'paint',
    createLoft([
      rectRing([0, roofYM - 0.01, finZ], 0.05, 0.2),
      rectRing([0, roofYM + 0.02, finZ + 0.02], 0.035, 0.14),
      rectRing([0, DIMS.heightM, finZ + 0.06], 0.012, 0.05),
    ]),
  );
  const mirrors = createDoorMirrors(DIMS, beltAt(-0.62) + 0.075, -0.6);
  add('paint', mirrors.shells);
  add('trim', mirrors.backs);

  const frontPlateY = 0.5;
  const rearPlateY = 0.728;
  const wheelXM = HALF_WIDTH_M + FLARE_M - 0.012 - WHEEL.widthM / 2;
  return assembleCarModel(detail, DIMS, shell, pieces, WHEEL, [wheelXM, wheelXM], RIM, {
    front: { yM: frontPlateY, zM: F + PLATE_TEXT_PROUD_M },
    rear: { yM: rearPlateY, zM: shell.endZM(false, 0, rearPlateY - 0.08) + 0.004 + PLATE_THICKNESS_M },
  });
}
