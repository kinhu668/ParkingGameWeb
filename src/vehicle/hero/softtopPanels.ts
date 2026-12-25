// 敞篷雙座跑車的鈑金：板縫、燈的外框都是照片上量的線，相鄰的板子共用同一條線。只做右半邊。
import { Matrix4 } from 'three';
import type { Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import type { FlatKnot, Loop, Skin, SurfaceLine } from './panels';
import { archLine, creaseKnots, lipFolds, onArch } from './softtopParts';
import { bumperValley, lidSeamX, RIM, sillCrease, sillValley } from './softtopShape';
import {
  acrossWay,
  cornerWay,
  FLANK_WAY,
  SIDE_VIEW,
  TOP_VIEW,
  wallChart,
  wrapChart,
  type Chart,
  type SurfacePoint,
} from './surface';

/** 側面捲到上面的圖表：前後各站的斷面。 */
export const GIRTH = wrapChart(FLANK_WAY, 0.4, 0.45, 0.4);
/** 車頭捲到引擎蓋、行李廂蓋捲到車尾：左右各站的縱剖面。 */
const BONNET_WRAP = wrapChart(acrossWay(-1), 1.5, 0.4, 0.3);
export const BOOT_WRAP = wrapChart(acrossWay(1), 1.65, 0.6, 0.35);
/** 繞過車頭、車尾的角。 */
export const NOSE_WALL = wallChart(cornerWay(-1, { xM: 0.45, zM: -1.55 }, 0.35), 0.4);
export const TAIL_WALL = wallChart(cornerWay(1, { xM: 0.5, zM: 1.6 }, 0.35), 0.4);

export const GAP_M = 0.004;
/** 門檻與前後葉子板的下緣；前葉子板和門檻的縫在哪裡。 */
export const SILL_LOW_M = 0.206;
const SILL_SEAM_Z_M = -0.39;
/** 保險桿和葉子板的縫：碰到輪拱的高度。 */
const WING_GAP_Y_M = 0.584;
const QUARTER_GAP_Y_M = 0.631;

export interface SofttopLines {
  readonly bonnet: Loop;
  readonly wing: Loop;
  readonly door: Loop;
  readonly quarter: Loop;
  readonly boot: Loop;
  readonly headlamp: Loop;
  readonly tailLamp: Loop;
  /** 橫過行李廂蓋後緣的第三煞車燈。 */
  readonly brakeLamp: Loop;
  /** 只有左邊有。 */
  readonly fuelLid: Loop;
  /** 引擎蓋與擋風玻璃之間的黑色飾板。 */
  readonly cowl: Loop;
  /** 門把底下伸手指的槽。 */
  readonly handleSlot: Loop;
  /** 保險桿的上緣，由中線到輪拱。 */
  readonly noseTop: readonly SurfaceLine[];
  readonly tailTop: readonly SurfaceLine[];
}

/** 門把底下的槽：四個角 [z, y]。 */
const SLOT: readonly FlatKnot[] = [
  [0.452, 0.735],
  [0.578, 0.733],
  [0.585, 0.761],
  [0.452, 0.758],
];

/** 牆面圖表上的一條線，節點直接用量到的車身座標。 */
export function wallLine(skin: Skin, chart: Chart, ...points: readonly (Point | SurfacePoint)[]): SurfaceLine {
  return skin.trace(
    chart,
    points.map((p) => ('nx' in p ? p : chart.flat(...p))),
  );
}

/** 一條平滑的線在離 near 最近的那一點分成兩段：第三塊板子的縫接在那裡，外框才不會有角。 */
function parted(line: SurfaceLine, chart: Chart, near: FlatKnot): readonly [SurfaceLine, SurfaceLine] {
  const far = line.map(({ x, y, z }) => {
    const [u, v] = chart.flat(x, y, z);
    return Math.hypot(u - near[0], v - near[1]);
  });
  const at = far.indexOf(Math.min(...far));
  return [line.slice(0, at + 1), line.slice(at)];
}

export function softtopLines(skin: Skin): SofttopLines {
  const line = (chart: Chart, ...knots: readonly (FlatKnot | SurfacePoint)[]): SurfaceLine =>
    skin.trace(chart, knots);
  const nose = (...points: readonly (Point | SurfacePoint)[]): SurfaceLine =>
    wallLine(skin, NOSE_WALL, ...points);
  const tail = (...points: readonly (Point | SurfacePoint)[]): SurfaceLine =>
    wallLine(skin, TAIL_WALL, ...points);

  // 引擎蓋的前緣連著側面的縫（轉角是圓的）；側面的縫走在蓋子和葉子板交出來的凹線上。
  const bonnetRearCorner = skin.spot(TOP_VIEW, 0.643, -0.437);
  const seam = (z: number): FlatKnot => [lidSeamX(z), z];
  const corner: FlatKnot = [0.3675, -1.857];
  const [bonnetFront, bonnetSide] = parted(
    line(
      TOP_VIEW,
      [0, -1.905],
      [0.138, -1.904],
      [0.252, -1.894],
      [0.32, -1.883],
      [0.35, -1.874],
      corner,
      [0.3765, -1.838],
      ...[-1.79, -1.7, -1.5, -1.3, -1.1, -0.9, -0.72].map(seam),
      [0.6355, -0.55],
      bonnetRearCorner,
    ),
    TOP_VIEW,
    corner,
  );
  const cowlCentre = skin.spot(TOP_VIEW, 0, -0.62);
  const bonnetRear = line(
    TOP_VIEW,
    cowlCentre,
    [0.112, -0.62],
    [0.236, -0.608],
    [0.36, -0.583],
    [0.484, -0.545],
    [0.57, -0.499],
    bonnetRearCorner,
  );

  // 大燈：上緣由前端的尖角一路掃到後面；葉子板、保險桿、引擎蓋的縫都接到它的外框上。
  const lampFront = skin.spot(NOSE_WALL, ...NOSE_WALL.flat(0.405, 0.5275, -1.939));
  const lampRear = skin.spot(NOSE_WALL, ...NOSE_WALL.flat(0.733, 0.693, -1.522));
  const lampLow = skin.spot(NOSE_WALL, ...NOSE_WALL.flat(0.706, 0.548, -1.682));
  const [lampTopFront, lampTopRear] = parted(
    nose(
      lampFront,
      [0.404, 0.553, -1.934],
      [0.42, 0.598, -1.916],
      [0.465, 0.637, -1.836],
      [0.517, 0.663, -1.758],
      [0.57, 0.677, -1.695],
      [0.622, 0.687, -1.638],
      [0.674, 0.692, -1.582],
      lampRear,
    ),
    NOSE_WALL,
    NOSE_WALL.flat(0.42, 0.598, -1.916),
  );
  const [lampBackLow, lampBackTop] = parted(
    nose(lampLow, [0.7195, 0.584, -1.655], [0.7335, 0.624, -1.603], [0.7355, 0.655, -1.562], lampRear),
    NOSE_WALL,
    NOSE_WALL.flat(0.7195, 0.584, -1.655),
  );
  const lampBottom = nose(
    lampFront,
    [0.461, 0.529, -1.902],
    [0.531, 0.5335, -1.853],
    [0.602, 0.539, -1.793],
    [0.66, 0.544, -1.735],
    lampLow,
  );
  const noseSeam = line(NOSE_WALL, bonnetSide[0]!, lampTopRear[0]!);
  const wingGapEnd = onArch(skin, 'front', WING_GAP_Y_M, -1);
  // 越過輪拱窄面的折角時一步跨過去：底下的擋光片比折角的圓角深，跟著轉會自己翻過來。
  const wingGap = [
    ...line(SIDE_VIEW, lampBackTop[0]!, [-1.6, 0.585], [-1.555, 0.5846]),
    ...line(SIDE_VIEW, [-1.54, 0.5844], wingGapEnd),
  ];

  // 車門：下緣在門檻的凹線上；上緣是座艙開口的邊。
  const doorEndZ = 0.584;
  const valley = (z: number): FlatKnot => [z, sillValley(z)];
  const pillarFoot = skin.spot(TOP_VIEW, ...RIM[0]!);
  const doorRearTop = skin.spot(TOP_VIEW, ...RIM[4]!);
  const doorFrontLow = skin.spot(SIDE_VIEW, ...valley(SILL_SEAM_Z_M));
  const doorRearLow = skin.spot(SIDE_VIEW, ...valley(doorEndZ));
  const doorFront = line(
    SIDE_VIEW,
    pillarFoot,
    [-0.368, 0.801],
    [-0.4155, 0.715],
    [-0.431, 0.605],
    [-0.4265, 0.47],
    [-0.41, 0.355],
    doorFrontLow,
  );
  const doorSill = line(
    SIDE_VIEW,
    doorFrontLow,
    ...[-0.26, -0.12, 0.02, 0.16, 0.3, 0.44].map(valley),
    doorRearLow,
  );
  const doorRear = line(
    SIDE_VIEW,
    doorRearTop,
    [0.7215, 0.844],
    [0.736, 0.785],
    [0.7335, 0.705],
    [0.7105, 0.611],
    [0.679, 0.515],
    [0.6395, 0.422],
    doorRearLow,
  );
  const doorTop = line(TOP_VIEW, pillarFoot, ...RIM.slice(1, 4), doorRearTop);
  const cowlRear = line(
    TOP_VIEW,
    skin.spot(TOP_VIEW, 0, -0.53),
    [0.3, -0.487],
    [0.5, -0.41],
    [0.6, -0.362],
    [0.68, -0.32],
    pillarFoot,
  );
  const wingRear = line(TOP_VIEW, bonnetRearCorner, [0.67, -0.399], pillarFoot);

  // 行李廂蓋：前緣、側面的縫（也在凹線上）、繞過尾燈內側到保險桿。
  const rimCentre = skin.spot(TOP_VIEW, ...RIM.at(-1)!);
  const bootFrontCentre = skin.spot(TOP_VIEW, 0, 1.474);
  const bootCorner = skin.spot(TOP_VIEW, 0.603, 1.394);
  const bootFront = line(
    TOP_VIEW,
    bootFrontCentre,
    [0.142, 1.473],
    [0.294, 1.464],
    [0.445, 1.443],
    [0.547, 1.414],
    bootCorner,
  );
  const lampHeadIn = skin.spot(TAIL_WALL, ...TAIL_WALL.flat(0.432, 0.797, 1.957));
  const lampHeadOut = skin.spot(TAIL_WALL, ...TAIL_WALL.flat(0.742, 0.809, 1.712));
  // 行李廂蓋和尾燈的下緣就在保險桿的凹線上。
  const bumperSeam = (...us: readonly number[]): FlatKnot[] =>
    creaseKnots(skin, TAIL_WALL, bumperValley, us, [0.6, 0.7]);
  const lampFootIn = skin.spot(TAIL_WALL, ...bumperSeam(0.342)[0]!);
  const lampFootOut = skin.spot(TAIL_WALL, ...TAIL_WALL.flat(0.724, 0.641, 1.786));
  const [tailLampTopIn, tailLampTopOut] = parted(
    tail(
      lampHeadIn,
      [0.519, 0.803, 1.92],
      [0.599, 0.811, 1.879],
      [0.669, 0.814, 1.82],
      lampHeadOut,
    ),
    TAIL_WALL,
    TAIL_WALL.flat(0.519, 0.803, 1.92),
  );
  const tailLampIn = tail(lampHeadIn, [0.397, 0.757, 1.966], [0.365, 0.708, 1.968], lampFootIn);
  const tailLampOut = tail(lampHeadOut, [0.744, 0.75, 1.722], [0.739, 0.69, 1.756], lampFootOut);
  const tailLampLow = line(TAIL_WALL, lampFootIn, ...bumperSeam(0.4, 0.5, 0.6, 0.65), [0.7, 0.638], lampFootOut);
  const bootSide = line(
    TOP_VIEW,
    bootCorner,
    ...[1.45, 1.55, 1.65, 1.75, 1.85].map(seam),
    tailLampTopOut[0]!,
  );
  const bootLow = line(TAIL_WALL, ...bumperSeam(0, 0.12, 0.24), lampFootIn);
  const quarterGapEnd = onArch(skin, 'rear', QUARTER_GAP_Y_M, 1);
  const quarterGap = line(SIDE_VIEW, lampFootOut, [1.7, 0.6385], [1.54, 0.635], quarterGapEnd);

  // 門檻、輪拱的下端。
  const sillSeamLow = skin.spot(SIDE_VIEW, SILL_SEAM_Z_M + 0.003, SILL_LOW_M);
  const sillSeam = line(SIDE_VIEW, doorFrontLow, sillSeamLow);
  const wingArchLow = onArch(skin, 'front', SILL_LOW_M, 1);
  const quarterArchLow = onArch(skin, 'rear', SILL_LOW_M, -1);

  const fuelCorners: readonly Point[] = [
    [0.737, 0.897, 1.364],
    [0.713, 0.89, 1.569],
    [0.78, 0.766, 1.57],
    [0.8, 0.761, 1.36],
  ];
  const fuel = fuelCorners.map((p) => GIRTH.flat(...p));
  const brakeTip: Point = [0.336, 0.8455, 1.953];
  return {
    bonnet: skin.loop([bonnetFront, bonnetSide, bonnetRear, line(TOP_VIEW, cowlCentre, bonnetFront[0]!)], [0, 0, 0.012, 0]),
    wing: skin.loop(
      [
        bonnetSide,
        noseSeam,
        lampTopRear,
        lampBackTop,
        wingGap,
        archLine(skin, 'front', wingGapEnd, wingArchLow),
        line(SIDE_VIEW, wingArchLow, sillSeamLow),
        sillSeam,
        doorFront,
        wingRear,
      ],
      [0.004, 0, 0, 0.015, 0, 0, 0, 0, 0.004, 0],
    ),
    door: skin.loop([doorFront, doorSill, doorRear, doorTop], [0, 0.006, 0.014, 0.004]),
    quarter: skin.loop(
      [
        line(TOP_VIEW, rimCentre, bootFrontCentre),
        bootFront,
        bootSide,
        tailLampTopOut,
        tailLampOut,
        quarterGap,
        archLine(skin, 'rear', quarterGapEnd, quarterArchLow),
        line(SIDE_VIEW, quarterArchLow, sillSeamLow),
        sillSeam,
        doorSill,
        doorRear,
        line(TOP_VIEW, doorRearTop, ...RIM.slice(5, -1), rimCentre),
      ],
      [0, 0, 0.025, 0, 0.022, 0, 0, 0, 0, 0, 0.014, 0.004],
    ),
    boot: skin.loop(
      [
        bootFront,
        bootSide,
        tailLampTopIn,
        tailLampIn,
        bootLow,
        line(BOOT_WRAP, bootLow[0]!, bootFrontCentre),
      ],
      [0, 0.025, 0, 0.03, 0, 0],
    ),
    headlamp: skin.loop([lampTopFront, lampTopRear, lampBackTop, lampBackLow, lampBottom], [0.012, 0, 0.015, 0, 0.025]),
    tailLamp: skin.loop([tailLampTopIn, tailLampTopOut, tailLampOut, tailLampLow, tailLampIn], [0.03, 0, 0.022, 0.006, 0.004]),
    brakeLamp: skin.loop(
      [
        wallLine(skin, TAIL_WALL, [0, 0.883, 1.952], [0.12, 0.8785, 1.953], [0.23, 0.8655, 1.955], brakeTip),
        wallLine(skin, TAIL_WALL, brakeTip, [0.22, 0.8385, 1.968], [0.11, 0.8355, 1.972], [0, 0.835, 1.973]),
        line(BOOT_WRAP, skin.spot(TAIL_WALL, 0, 0.835), skin.spot(TAIL_WALL, 0, 0.883)),
      ],
      0.002,
    ),
    fuelLid: skin.loop(
      fuel.map((from, i) => line(GIRTH, from, fuel[(i + 1) % 4]!)),
      0.035,
    ),
    cowl: skin.loop([bonnetRear, wingRear, cowlRear, line(TOP_VIEW, cowlRear[0]!, cowlCentre)], 0),
    handleSlot: skin.loop(
      SLOT.map((from, i) => line(SIDE_VIEW, from, SLOT[(i + 1) % 4]!)),
      0.009,
    ),
    noseTop: [bonnetFront, noseSeam, lampTopFront, lampBottom, lampBackLow, wingGap],
    tailTop: [bootLow, tailLampLow, quarterGap],
  };
}

/** 門檻凹線的摺線，以及它兩側彎完的地方：在 fromZ 到 toZ 之間。 */
function sillFolds(skin: Skin, fromZ: number, toZ: number): SurfaceLine[] {
  const stations = Array.from({ length: 6 }, (_, i) => fromZ + ((toZ - fromZ) * i) / 5);
  return [-0.007, 0, 0.007].map((aside) =>
    skin.trace(
      SIDE_VIEW,
      creaseKnots(skin, SIDE_VIEW, sillCrease, stations, [SILL_LOW_M - 0.012, 0.4], aside),
    ),
  );
}

/** 右半邊的鈑金（後葉子板另外做：油箱蓋只有左邊有）。 */
export function buildSofttopBody(skin: Skin, lines: SofttopLines, body: Buckets<HeroPart>): void {
  const paint = body.of('paint');
  const dark = body.of('dark');
  skin.panel(paint, dark, BONNET_WRAP, lines.bonnet, [], GAP_M);
  skin.panel(paint, dark, GIRTH, lines.wing, [], GAP_M, [
    ...lipFolds(skin, 'front'),
    ...sillFolds(skin, -0.76, SILL_SEAM_Z_M),
  ]);
  skin.panel(paint, dark, GIRTH, lines.door, [{ loop: lines.handleSlot, edge: 0.006 }], GAP_M);
  skin.recess(dark, SIDE_VIEW, lines.handleSlot, 0.005, 0.03);
  skin.panel(paint, dark, BOOT_WRAP, lines.boot, [{ loop: lines.brakeLamp, edge: 0.004 }], GAP_M);
  skin.fill(body.of('trim'), TOP_VIEW, lines.cowl, [], 0, 0.012);
}

/** 兩邊的後葉子板（連著座艙後面那一條與門檻）。 */
export function buildSofttopQuarters(skin: Skin, lines: SofttopLines, body: Buckets<HeroPart>): void {
  const paint = body.of('paint');
  const dark = body.of('dark');
  const folds = [...lipFolds(skin, 'rear'), ...sillFolds(skin, 0.584, 0.763)];
  const { quarter, fuelLid } = lines;
  skin.panel(paint, dark, GIRTH, quarter, [], GAP_M, folds);
  body.moved(new Matrix4().makeScale(-1, 1, 1), () => {
    skin.panel(paint, dark, GIRTH, quarter, [{ loop: fuelLid, edge: 'gap' }], GAP_M, folds);
    skin.panel(paint, dark, GIRTH, fuelLid, [], GAP_M);
  });
}
