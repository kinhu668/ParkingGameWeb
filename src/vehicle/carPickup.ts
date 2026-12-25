// 雙排座短斗的半噸皮卡（停放用，只由關卡指定）。車室（含引擎蓋）與貨斗是兩個車殼，中間留一道看得到的縫；
// 兩個車殼用同一組半寬、葉子板與腰線，側面的光影才會一路接過去。貨斗的開口與敞篷車的座艙一樣用 cockpitZM 挖。
import type { BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { box, createArchLips, createDoorMirrorShellGeometry, DOOR_MIRROR_SIZE_M, merged, steps } from './carFittings';
import {
  assembleCarModel,
  bothSides,
  createLoft,
  createQuadPatch,
  createRoundPatch,
  onFace,
  PLATE_TEXT_PROUD_M,
  PLATE_THICKNESS_M,
  rectRing,
  type Place,
} from './carModelKit';
import { carModelDimsM } from './carModels';
import type { CarModelPart, CarModelParts } from './carModelParts';
import { createBand, createSeam, createSweep, onDeck, onFlank, onWrap, raised } from './carPanels';
import { createCarShell, smoothstep, spline, type CarShell, type Knots } from './carShell';
import { FacetBuilder, type Point3 } from './facetBuilder';

const DIMS = carModelDimsM('pickup');
/** 車頭、車尾的 z，前後軸的 z。 */
const F = -DIMS.lengthM / 2;
const R = DIMS.lengthM / 2;
const AXLE = DIMS.wheelbaseM / 2;
const WHEEL = { radiusM: 0.4, widthM: 0.275, rimRadiusM: 0.25 };
/** 銀灰色的六輻輪圈。 */
const RIM = { spokes: 6, spokeWidth: 0.85, color: 0x9da1a6 };
/** 鈑金半寬（車門處）與葉子板再鼓出的量；拖車用的大後視鏡補滿剩下的車寬。 */
const HALF_WIDTH_M = 0.935;
const FLARE_M = 0.028;
const CROWN_M = 0.05;
/** 車頂邊線的最高點；加上弧度剛好是車高。 */
const ROOF_M = DIMS.heightM - CROWN_M;
/** 前保險桿凸出車頭鈑金、後保險桿凸出尾門多少；車牌鎖在保險桿外面，補滿車長。 */
const FRONT_BUMPER_M = 0.092;
const REAR_BUMPER_M = 0.112;
/** 車室的後壁、貨斗的前壁（中間是縫）。 */
const CAB_REAR_Z = 1.07;
const BED_FRONT_Z = 1.098;
/** 前擋下緣、前擋上緣的 z；側窗的前後角與 B 柱。 */
const COWL_Z = -1.29;
const HEADER_Z = -0.47;
const WINDOW_FRONT_Z = -1.08;
const WINDOW_REAR_Z = 0.87;
const B_PILLAR_Z = -0.06;
/** 車門的下緣，再往下是外翻的門檻。 */
const SILL_Y = 0.585;
/** 貨斗：圍欄上緣與地板的高度，開口的前後緣。 */
const RAIL_Y = 1.345;
const BED_FLOOR_Y = 0.83;
const BED_OPENING_Z = [BED_FRONT_Z + 0.05, R - REAR_BUMPER_M - 0.085] as const;
/** 開口邊緣在頂面半寬的多少比例處（外側是圍欄的上緣）。 */
const BED_EDGE_T = 0.9;

/** 引擎蓋邊與窗台。 */
const BELT: Knots = [
  [F + 0.1, 1.16],
  [F + 0.3, 1.21],
  [-AXLE, 1.265],
  [COWL_Z, 1.3],
  [0, 1.31],
  [CAB_REAR_Z, 1.325],
];
const beltAt = spline(BELT);
/** 側窗上緣：前緣與 A 柱平行，後緣幾乎是直的。 */
const WINDOW_TOP: Knots = [
  [WINDOW_FRONT_Z, beltAt(WINDOW_FRONT_Z)],
  [-0.56, ROOF_M - 0.18],
  [-0.38, ROOF_M - 0.12],
  [-0.05, ROOF_M - 0.105],
  [0.6, ROOF_M - 0.105],
  [0.8, ROOF_M - 0.12],
  [WINDOW_REAR_Z, ROOF_M - 0.17],
];

/** 兩個車殼共用的：軸距、輪拱、離地高度、側面的線條。 */
const BODY = {
  lengthM: DIMS.lengthM,
  wheelbaseM: DIMS.wheelbaseM,
  wheelRadiusM: WHEEL.radiusM,
  archGapM: 0.055,
  clearanceM: 0.41,
  halfWidth: [
    [F + 0.1, 0.885],
    [-2.24, 0.915],
    [-AXLE, 0.93],
    [0, HALF_WIDTH_M],
    [AXLE, HALF_WIDTH_M],
    [R, 0.925],
  ],
  flare: [-AXLE, AXLE].flatMap((axleZM): [number, number][] => [
    [axleZM - 0.66, 0],
    [axleZM - 0.36, FLARE_M],
    [axleZM + 0.36, FLARE_M],
    [axleZM + 0.66, 0],
  ]),
  tuckM: 0.022,
  recessM: 0.024,
  line: [
    [F + 0.1, 0.98],
    [-AXLE, 1.07],
    [0, 1.1],
    [R, 1.12],
  ],
} as const;

/** 貨斗的內側：兩側的牆與圍欄內緣、前壁、尾門內面（烤漆），有縱向凸肋的地板與輪拱的凸包（黑色的防刮內襯）。 */
function createBedInterior(bed: CarShell): { walls: BufferGeometry; liner: BufferGeometry } {
  const [frontZM, rearZM] = BED_OPENING_Z;
  const edgeXM = (zM: number): number => BED_EDGE_T * bed.topEdgeXM(zM);
  /** 圍欄往內蓋住牆頂多少、蓋多高。 */
  const lipM = { inward: 0.035, height: 0.05 };
  const zs = steps(frontZM, rearZM, 4);
  const wallAt = (outM: number, yM: number): Point3[] => zs.map((zM) => [edgeXM(zM) + outM, yM, zM]);
  const side = new FacetBuilder()
    .grid([wallAt(0, RAIL_Y), wallAt(0, RAIL_Y - lipM.height)], [-1, 0, 0])
    .grid([wallAt(lipM.inward, RAIL_Y - lipM.height), wallAt(lipM.inward, BED_FLOOR_Y)], [-1, 0, 0])
    .build();
  const ends = new FacetBuilder();
  for (const [zM, facing] of [
    [frontZM, 1],
    [rearZM, -1],
  ] as const) {
    const halfM = edgeXM(zM) + lipM.inward;
    ends.grid(
      [RAIL_Y, BED_FLOOR_Y].map((yM) => [-halfM, halfM].map((xM): Point3 => [xM, yM, zM])),
      [0, 0, facing],
    );
  }
  const ribs = 9;
  const pitchM = (2 * edgeXM(AXLE)) / ribs;
  const floor = Array.from({ length: ribs }, (_, rib) => (rib - (ribs - 1) / 2) * pitchM).flatMap(
    (xM): [number, number][] => [
      [xM - 0.36 * pitchM, 0],
      [xM - 0.24 * pitchM, 0.018],
      [xM + 0.24 * pitchM, 0.018],
      [xM + 0.36 * pitchM, 0],
    ],
  );
  const wallXM = edgeXM(AXLE) + lipM.inward;
  return {
    walls: merged([bothSides(side), ends.build()]),
    liner: merged([
      new FacetBuilder()
        .grid(
          [frontZM, rearZM].map((zM) =>
            [[-wallXM, 0] as const, ...floor, [wallXM, 0] as const].map(([xM, upM]): Point3 => [xM, BED_FLOOR_Y + upM, zM]),
          ),
          [0, 1, 0],
        )
        .build(),
      bothSides(
        createLoft([
          rectRing([wallXM - 0.1, BED_FLOOR_Y, AXLE], 0.22, 0.88),
          rectRing([wallXM - 0.1, BED_FLOOR_Y + 0.15, AXLE], 0.21, 0.8),
          rectRing([wallXM - 0.1, BED_FLOOR_Y + 0.21, AXLE], 0.18, 0.62),
        ]),
      ),
    ]),
  };
}

/** 拖車用的大後視鏡：直立的鏡殼（最外側剛好在車寬的一半）、黑色的鏡面與上下兩根支臂。 */
function createTowMirrors(yM: number, zM: number): { shells: BufferGeometry; backs: BufferGeometry } {
  const { x, y, z } = DOOR_MIRROR_SIZE_M.shell;
  const stretch = { y: 2.3, z: 1.7 };
  const xM = DIMS.widthM / 2 - x / 2;
  return {
    shells: bothSides(createDoorMirrorShellGeometry(1).scale(1, stretch.y, stretch.z).translate(xM, yM, zM)),
    backs: bothSides(
      merged([
        box([x - 0.03, stretch.y * y - 0.035, 0.008], [xM, yM, zM + (stretch.z * z) / 2]),
        ...[-0.07, 0.05].map((upM) => box([0.16, 0.03, 0.05], [xM - 0.12, yM + upM, zM])),
      ]),
    ),
  };
}

/** 車門下方的踏板：頭尾往內收的一根長條。 */
function createRunningBoard(): BufferGeometry {
  const section = (zM: number, outXM: number): Point3[] => [
    [0.76, 0.355, zM],
    [outXM - 0.02, 0.355, zM],
    [outXM, 0.38, zM],
    [outXM, 0.405, zM],
    [0.76, 0.41, zM],
  ];
  return bothSides(createLoft([section(-1.24, 0.86), section(-1.14, 0.985), section(0.98, 0.985), section(1.08, 0.86)]));
}

export function createPickupParts(detail: VehicleDetail): CarModelParts {
  const cab = createCarShell(
    {
      ...BODY,
      belt: BELT,
      crownM: CROWN_M,
      shoulderInsetM: [
        [F + 0.1, 0.05],
        [-2, 0.085],
        [0, 0.08],
      ],
      shoulderRoundM: [
        [F + 0.1, 0.08],
        [-2, 0.12],
        [0, 0.11],
      ],
      sweep: [
        [-2.24, 0],
        [COWL_Z, -0.08],
        [HEADER_Z, -0.05],
        [0.1, 0],
      ],
      cabin: {
        // 車室的後壁是收圓的端面，車頂線一路走到它後面。
        roof: [
          [COWL_Z, beltAt(COWL_Z)],
          [-0.62, ROOF_M - 0.08],
          [-0.42, ROOF_M - 0.02],
          [-0.05, ROOF_M],
          [0.5, ROOF_M - 0.002],
          [CAB_REAR_Z, ROOF_M - 0.03],
          [CAB_REAR_Z + 0.3, ROOF_M - 0.05],
        ],
        headerZM: HEADER_Z,
        rearHeaderZM: CAB_REAR_Z + 0.1,
        sideGlassEndZM: WINDOW_REAR_Z,
        windowTop: WINDOW_TOP,
        pillarsZM: [B_PILLAR_Z - 0.03, B_PILLAR_Z + 0.03],
        pillarHalfWidthM: 0.03,
        tumblehomeM: 0.12,
        roofRailM: 0.075,
      },
      nose: {
        insetM: FRONT_BUMPER_M + PLATE_THICKNESS_M,
        depthM: 0.37,
        exponent: 3.7,
        leanTopM: 0.05,
        leanBottomM: 0,
        squashTop: 0.05,
        squashBottom: 0.02,
        followsLines: true,
      },
      tail: {
        insetM: R - CAB_REAR_Z,
        depthM: 0.12,
        exponent: 4,
        leanTopM: 0.02,
        leanBottomM: 0,
        squashTop: 0.02,
        squashBottom: 0.02,
      },
    },
    detail,
  );
  const bed = createCarShell(
    {
      ...BODY,
      belt: [
        [BED_FRONT_Z, RAIL_Y],
        [R, RAIL_Y],
      ],
      crownM: 0.004,
      shoulderInsetM: 0.045,
      shoulderRoundM: 0.075,
      cockpitZM: BED_OPENING_Z,
      cockpitEdgeT: BED_EDGE_T,
      nose: {
        insetM: BED_FRONT_Z - F,
        depthM: 0.04,
        exponent: 5,
        leanTopM: 0,
        leanBottomM: 0,
        squashTop: 0.02,
        squashBottom: 0.02,
      },
      tail: {
        insetM: REAR_BUMPER_M + PLATE_THICKNESS_M,
        depthM: 0.09,
        exponent: 3.5,
        leanTopM: 0.02,
        leanBottomM: 0,
        squashTop: 0.02,
        squashBottom: 0.02,
      },
    },
    detail,
  );
  const nose = onWrap(cab, true);
  const flank = onFlank(cab);
  const deck = onDeck(cab);
  const tail = onWrap(bed, false);
  const pieces: [CarModelPart, BufferGeometry][] = [...bed.geometries];
  const add = (part: CarModelPart, ...geometries: BufferGeometry[]): void => {
    pieces.push(...geometries.map((geometry): [CarModelPart, BufferGeometry] => [part, geometry]));
  };

  // 車頭：直立的大水箱罩（鍍鉻外框、黑底、四根橫桿）、上下兩層的頭燈與繞過車角的方向燈。
  const grille = (halfM: number, bottomYM: number, topYM: number, proudM: number): BufferGeometry =>
    createBand(nose, [[-halfM, bottomYM], [halfM, bottomYM]], [[-halfM, topYM], [halfM, topYM]], proudM, 12);
  add('chrome', grille(0.62, 0.79, 1.155, 0.012));
  add('trim', grille(0.585, 0.822, 1.123, 0.016));
  add('chrome', ...[0.87, 0.93, 0.99, 1.05].map((yM) => grille(0.585, yM, yM + 0.024, 0.03)));
  add(
    'trim',
    bothSides(createBand(nose, [[0.63, 0.85], [0.92, 0.85], [1.06, 0.9]], [[0.63, 1.155], [0.92, 1.155], [1.06, 1.13]], 0.008, 10, 3)),
  );
  add(
    'headlight',
    bothSides(createBand(nose, [[0.65, 1.02], [0.97, 1.02]], [[0.65, 1.135], [0.97, 1.13]], 0.015, 8, 2)),
    bothSides(createBand(nose, [[0.65, 0.875], [0.97, 0.89]], [[0.65, 0.99], [0.97, 0.99]], 0.015, 8)),
  );
  add('indicator', bothSides(createBand(nose, [[0.985, 0.905], [1.035, 0.92]], [[0.985, 1.12], [1.035, 1.11]], 0.015, 2, 2)));

  // 前保險桿：站在車頭前面的一整根鍍鉻桿，到車角收回來貼著葉子板；桿上的霧燈，下面是黑色的下巴。
  const bumperM = (alongM: number): number =>
    FRONT_BUMPER_M * (1 - 0.8 * smoothstep((Math.abs(alongM) - 0.65) / 0.45));
  add(
    'chrome',
    createSweep(nose, steps(-1.13, 1.13, 28), (alongM) => {
      const proudM = bumperM(alongM);
      return [[0.5, -0.02], [0.505, 0.6 * proudM], [0.54, 0.95 * proudM], [0.62, proudM], [0.69, 0.95 * proudM], [0.728, 0.6 * proudM], [0.735, -0.02]];
    }),
  );
  add(
    'trim',
    createSweep(nose, steps(-1.1, 1.1, 20), (alongM) => {
      const proudM = 0.55 * bumperM(alongM);
      return [[0.33, -0.05], [0.335, 0.6 * proudM], [0.4, proudM], [0.505, proudM]];
    }),
  );
  const onBumper: Place = (alongM, yM, proudM) => nose(alongM, yM, bumperM(alongM) + proudM);
  add('trim', bothSides(createRoundPatch(onBumper, [0.72, 0.615], [0.075, 0.055], 0.003, 12)));
  add('headlight', bothSides(createRoundPatch(onBumper, [0.72, 0.615], [0.05, 0.036], 0.007, 12)));

  // 前擋下緣的黑色導流板與兩支雨刷；引擎蓋的接縫。
  const cowl: Knots = [[-0.76, COWL_Z - 0.03], [0.76, COWL_Z - 0.03]];
  add(
    'trim',
    createBand(deck, cowl, raised(cowl, 0.075), 0.003, 8),
    createBand(deck, [[-0.66, COWL_Z + 0.08], [-0.03, COWL_Z + 0.055]], [[-0.66, COWL_Z + 0.095], [-0.03, COWL_Z + 0.068]], 0.012, 4),
    createBand(deck, [[0, COWL_Z + 0.08], [0.6, COWL_Z + 0.055]], [[0, COWL_Z + 0.095], [0.6, COWL_Z + 0.068]], 0.012, 4),
    bothSides(createSeam(deck, [[0.77, COWL_Z - 0.03], [0.785, -1.7], [0.775, -2.05], [0.745, -2.3], [0.66, -2.48], [0.5, -2.555], [0.25, -2.585], [0, -2.59]])),
  );

  // 側面：四扇車門的縫、門把、窗框的黑邊、踏板、輪拱唇、大後視鏡。
  add(
    'trim',
    ...[-1.17, B_PILLAR_Z, 0.94].map((zM) =>
      bothSides(createSeam(flank, [[zM, beltAt(zM)], [zM, SILL_Y]])),
    ),
    bothSides(createSeam(flank, [[-1.17, SILL_Y], [0.94, SILL_Y]])),
    bothSides(createBand(flank, raised(WINDOW_TOP, -0.003), raised(WINDOW_TOP, 0.012), 0.004, 24)),
    createRunningBoard(),
  );
  add(
    'paint',
    bothSides(
      createSweep(flank, steps(-1.24, 1.04, 16), () => [[0.475, -0.002], [0.488, 0.014], [0.52, 0.018], [SILL_Y - 0.005, -0.002]]),
    ),
  );
  for (const zM of [B_PILLAR_Z - 0.14, 0.78]) {
    const yM = 1.165;
    const [xM] = flank(zM, yM, 0);
    add('trim', bothSides(createBand(flank, [[zM - 0.08, yM - 0.028], [zM + 0.06, yM - 0.028]], [[zM - 0.08, yM + 0.028], [zM + 0.06, yM + 0.028]], 0.001, 1)));
    add('paint', bothSides(box([0.03, 0.03, 0.2], [xM + 0.013, yM, zM])));
  }
  add(
    'paint',
    createArchLips(detail === 'high' ? 18 : 8, {
      radiusM: cab.archRadiusM,
      axleYM: WHEEL.radiusM,
      axlesZM: [-AXLE, AXLE],
      sheetHalfWidthM: (zM) => Math.max(...cab.sideProfile(zM).map(([xM]) => xM)),
      lip: { proud: 0.01, face: 0.036, chamfer: 0.018, returnDepth: 0.03, legBottom: WHEEL.radiusM },
    }),
  );
  const mirrors = createTowMirrors(beltAt(-0.9) + 0.13, -0.9);
  add('paint', mirrors.shells);
  add('trim', mirrors.backs);

  // 車室後壁：後窗與第三煞車燈；車室與貨斗之間的縫裡是黑的。
  const back = onFace(cab, false);
  add('trim', createQuadPatch(back, [[-0.64, 1.36], [0.64, 1.36], [0.58, 1.74], [-0.58, 1.74]], 0.004, 8, 3));
  add('glass', createQuadPatch(back, [[-0.61, 1.385], [0.61, 1.385], [0.555, 1.715], [-0.555, 1.715]], 0.009, 8, 3));
  add('taillight', createQuadPatch(back, [[-0.13, 1.775], [0.13, 1.775], [0.13, 1.8], [-0.13, 1.8]], 0.008));
  add('trim', box([1.62, 0.78, 0.09], [0, 0.86, (CAB_REAR_Z + BED_FRONT_Z) / 2]));

  // 貨斗：內側、圍欄上緣的黑色護條。
  const interior = createBedInterior(bed);
  add('paint', interior.walls);
  add('trim', interior.liner);
  const railXM = bed.topEdgeXM(AXLE);
  add(
    'trim',
    bothSides(
      createBand(
        onDeck(bed),
        [[BED_EDGE_T * railXM - 0.008, BED_OPENING_Z[0]], [railXM - 0.004, BED_OPENING_Z[0]]],
        [[BED_EDGE_T * railXM - 0.008, BED_OPENING_Z[1]], [railXM - 0.004, BED_OPENING_Z[1]]],
        0.006,
        1,
        3,
      ),
    ),
  );

  // 車尾：直立的高尾燈（中間一格倒車燈）、尾門的縫、上緣的小鴨尾與把手、後保險桿與拖車座。
  add('trim', bothSides(createBand(tail, [[0.79, 0.86], [1.03, 0.86]], [[0.79, 1.29], [1.03, 1.29]], 0.004, 10)));
  const lamp = (bottomYM: number, topYM: number): BufferGeometry =>
    bothSides(createBand(tail, [[0.805, bottomYM], [1.015, bottomYM]], [[0.805, topYM], [1.015, topYM]], 0.012, 10));
  add('taillight', lamp(1.075, 1.275), lamp(0.875, 0.985));
  add('reverseLight', lamp(0.995, 1.065));
  add(
    'trim',
    bothSides(createSeam(tail, [[0.765, 1.335], [0.765, 0.7]])),
    createSeam(tail, [[-0.765, 0.7], [0.765, 0.7]]),
    createBand(tail, [[-0.13, 1.185], [0.13, 1.185]], [[-0.13, 1.255], [0.13, 1.255]], 0.004, 2),
  );
  add('paint', box([0.2, 0.034, 0.03], [0, 1.23, tail(0, 1.23, 0)[2] + 0.012]));
  add(
    'paint',
    createSweep(tail, steps(-0.75, 0.75, 12), () => [[1.275, -0.002], [1.3, 0.016], [1.325, 0.018], [1.342, -0.002]]),
    createSweep(tail, steps(-0.7, 0.7, 12), () => [[0.8, -0.002], [0.82, 0.008], [1.1, 0.008], [1.12, -0.002]]),
  );
  add(
    'chrome',
    createSweep(tail, steps(-1.13, 1.13, 32), (alongM) => {
      const proudM = REAR_BUMPER_M * (1 - 0.8 * smoothstep((Math.abs(alongM) - 0.7) / 0.3));
      return [[0.5, -0.02], [0.505, 0.75 * proudM], [0.53, proudM], [0.655, proudM], [0.68, 0.8 * proudM], [0.685, -0.02]];
    }),
  );
  add('trim', box([0.1, 0.09, 0.2], [0, 0.45, R - 0.14]));

  // 車底：大樑、後軸與差速器。
  add(
    'trim',
    bothSides(box([0.09, 0.14, 4.7], [0.42, 0.42, 0])),
    box([1.4, 0.09, 0.09], [0, WHEEL.radiusM, AXLE]),
    box([0.28, 0.26, 0.3], [0, WHEEL.radiusM, AXLE]),
  );

  const plateY = 0.61;
  const wheelXM = HALF_WIDTH_M + FLARE_M - 0.012 - WHEEL.widthM / 2;
  return assembleCarModel(detail, DIMS, cab, pieces, WHEEL, [wheelXM, wheelXM], RIM, {
    front: { yM: plateY, zM: F + PLATE_TEXT_PROUD_M },
    rear: { yM: plateY, zM: R - PLATE_TEXT_PROUD_M },
  });
}
