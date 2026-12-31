// 輕型敞篷車的線：板縫、燈、進氣口、輪拱都是照片上量的，相鄰的板子共用同一條線。只做右半邊。
import type { Point } from './bucket';
import { splitAt } from './gtcoupeParts';
import { domeChart } from './keiroadsterParts';
import { doorField, sidePanelField } from './keiroadsterShape';
import { Skin, type FlatKnot, type SurfaceLine } from './panels';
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

/** 側面捲到上面；行李廂蓋捲到車尾。 */
export const GIRTH = wrapChart(FLANK_WAY, 0.35, 0.5, 0.3);
export const BOOT_WRAP = wrapChart(acrossWay(1), 1.25, 0.6, 0.3);
/** 引擎蓋連著翼子板。 */
export const DOME = domeChart([0, 0.25, -0.85], [0.55, 0.7, -0.45], 0.8);
/** 繞過車頭、車尾的角。 */
export const NOSE_WALL = wallChart(cornerWay(-1, { xM: 0.4, zM: -1.3 }, 0.3), 0.35);
export const TAIL_WALL = wallChart(cornerWay(1, { xM: 0.4, zM: 1.3 }, 0.3), 0.35);

export const GAP_M = 0.004;
/** 鈑金的下緣：門檻、前保險桿。 */
const SILL_LOW_M = 0.193;
const NOSE_LOW_M = 0.203;

/** 車門的前緣（翼子板的縫以下）與後緣 [z, y]，由上往下。 */
const DOOR_FRONT: readonly FlatKnot[] = [
  [-0.657, 0.571],
  [-0.654, 0.488],
  [-0.648, 0.406],
  [-0.633, 0.324],
];
const DOOR_REAR: readonly FlatKnot[] = [
  [0.557, 0.745],
  [0.5635, 0.715],
  [0.5675, 0.696],
  [0.5695, 0.655],
  [0.5635, 0.606],
  [0.55, 0.551],
  [0.536, 0.497],
  [0.521, 0.449],
  [0.499, 0.405],
];
/** 座艙開口的邊 [x, z]：由門的後角沿著軟篷的底邊繞到中線。 */
const SOFT_BASE: readonly FlatKnot[] = [
  [0.649, 0.6],
  [0.646, 0.71],
  [0.641, 0.815],
  [0.624, 0.891],
  [0.597, 0.96],
  [0.56, 1.013],
  [0.505, 1.041],
  [0.43, 1.045],
  [0.347, 1.024],
  [0.236, 0.997],
  [0.12, 0.98],
  [0, 0.975],
];

export type KeiroadsterLines = ReturnType<typeof keiroadsterLines>;

export function keiroadsterLines(skin: Skin) {
  const line = (chart: Chart, ...knots: readonly (FlatKnot | SurfacePoint)[]): SurfaceLine =>
    skin.trace(chart, knots);
  /** 節點直接用量到的車身座標。 */
  const through =
    (chart: Chart) =>
    (...points: readonly (Point | SurfacePoint)[]): SurfaceLine =>
      skin.trace(
        chart,
        points.map((p) => ('nx' in p ? p : chart.flat(...p))),
      );
  const nose = through(NOSE_WALL);
  const tail = through(TAIL_WALL);
  const spot = (chart: Chart, ...at: Point): SurfacePoint => skin.spot(chart, ...chart.flat(...at));

  // 大燈：上緣和內側是一條順的弧，引擎蓋的前緣接在弧上；外側的邊就是輪拱。
  const bonnetMid = skin.spot(NOSE_WALL, 0, 0.523);
  const bonnetJoin = spot(NOSE_WALL, 0.327, 0.5255, -1.588);
  const lampFoot = spot(NOSE_WALL, 0.306, 0.4535, -1.619);
  const lampTopOut = skin.spot(SIDE_VIEW, -1.318, 0.558);
  const lampLowOut = skin.spot(SIDE_VIEW, -1.394, 0.457);
  const [lampIn, lampTop] = splitAt(
    nose(
      lampFoot,
      [0.304, 0.47, -1.614],
      [0.3075, 0.49, -1.607],
      [0.3135, 0.508, -1.597],
      bonnetJoin,
      [0.355, 0.5335, -1.577],
      [0.417, 0.539, -1.557],
      [0.509, 0.544, -1.522],
      [0.602, 0.5515, -1.459],
      [0.662, 0.556, -1.378],
      lampTopOut,
    ),
    bonnetJoin,
  );
  const lampLow = nose(
    lampFoot,
    [0.36, 0.452, -1.616],
    [0.44, 0.452, -1.598],
    [0.525, 0.452, -1.574],
    [0.6, 0.4535, -1.532],
    [0.655, 0.456, -1.47],
    lampLowOut,
  );
  const bonnetFront = nose(bonnetMid, [0.15, 0.522, -1.606], [0.26, 0.5222, -1.597], bonnetJoin);

  // 前輪拱：由保險桿的下角往上、經過大燈的外側，再沿著翼子板的下緣一直接到車門。
  const noseFoot = skin.spot(SIDE_VIEW, -1.441, NOSE_LOW_M);
  const panelTop = skin.spot(SIDE_VIEW, -0.975, 0.6165);
  const doorSeam = skin.spot(GIRTH, ...GIRTH.flat(0.702, 0.639, -0.6545));
  const [archNose, archRest] = splitAt(
    line(
      SIDE_VIEW,
      noseFoot,
      [-1.4395, 0.24],
      [-1.432, 0.299],
      [-1.4205, 0.372],
      [-1.405, 0.43],
      lampLowOut,
      [-1.38, 0.479],
      [-1.352, 0.514],
      lampTopOut,
      [-1.27, 0.569],
      [-1.202, 0.588],
      [-1.1, 0.6055],
      [-1.03, 0.613],
      panelTop,
    ),
    lampLowOut,
  );
  const [lampOut, wingArch] = splitAt(archRest, lampTopOut);
  const wingLow = line(SIDE_VIEW, panelTop, [-0.9, 0.621], [-0.814, 0.628], [-0.72, 0.6345], doorSeam);

  // 車門四邊；前緣的上段是翼子板的後緣。
  const pillarFoot = spot(TOP_VIEW, 0.636, 0.777, -0.617);
  const beltFront = skin.spot(SIDE_VIEW, -0.637, 0.7255);
  const doorTopRear = skin.spot(SIDE_VIEW, 0.553, 0.787);
  const doorFrontLow = skin.spot(SIDE_VIEW, -0.604, 0.253);
  const doorRearLow = skin.spot(SIDE_VIEW, 0.23, 0.264);
  const [doorFrontUp, doorFrontDown] = splitAt(
    line(GIRTH, pillarFoot, beltFront, skin.spot(SIDE_VIEW, -0.646, 0.694), doorSeam, ...DOOR_FRONT.map(([z, y]) => skin.spot(SIDE_VIEW, z, y)), doorFrontLow),
    doorSeam,
  );
  // 後視鏡的腳佔掉門的前上角：門板只到腰線為止。
  const [footGap, doorFrontMid] = splitAt(doorFrontUp, beltFront);
  const doorSill = line(SIDE_VIEW, doorFrontLow, [-0.45, 0.256], [-0.15, 0.261], [0.08, 0.264], doorRearLow);
  const intakeHigh = skin.spot(SIDE_VIEW, ...DOOR_REAR[2]!);
  const intakeLow = skin.spot(SIDE_VIEW, 0.463, 0.3605);
  const doorRear = line(
    GIRTH,
    doorTopRear,
    ...DOOR_REAR.map(([z, y]) => skin.spot(SIDE_VIEW, z, y)),
    intakeLow,
    ...([[0.44, 0.335], [0.414, 0.309], [0.372, 0.287], [0.31, 0.2705]] as const).map(([z, y]) => skin.spot(SIDE_VIEW, z, y)),
    doorRearLow,
  );
  const [doorRearUp, doorRearRest] = splitAt(doorRear, intakeHigh);
  const [doorRearMid, doorRearDown] = splitAt(doorRearRest, intakeLow);
  const belt = line(SIDE_VIEW, beltFront, [-0.45, 0.733], [-0.3, 0.7415], [-0.05, 0.755], [0.2, 0.7705], [0.4, 0.781], doorTopRear);
  const bonnetRear = line(TOP_VIEW, skin.spot(TOP_VIEW, 0, -0.927), [0.11, -0.927], [0.2, -0.919], [0.305, -0.896], [0.41, -0.854], [0.515, -0.783], [0.59, -0.71], pillarFoot);

  // 進氣口的飾框和後葉子板之間的細縫。
  const intake = line(
    SIDE_VIEW,
    intakeHigh,
    [0.6, 0.6965],
    [0.62, 0.696],
    [0.645, 0.689],
    [0.662, 0.676],
    [0.67, 0.66],
    [0.671, 0.63],
    [0.663, 0.597],
    [0.653, 0.564],
    [0.641, 0.532],
    [0.628, 0.5],
    [0.613, 0.469],
    [0.595, 0.438],
    [0.571, 0.408],
    [0.542, 0.384],
    [0.505, 0.366],
    intakeLow,
  );

  // 門檻、前輪後面的側板。
  const sillFront = skin.spot(SIDE_VIEW, -0.608, SILL_LOW_M);
  const sillSeam = line(SIDE_VIEW, doorFrontLow, sillFront);
  // 側板在另一片曲面上（往裡退），線的位置和隔壁一樣；前緣是輪拱，下半截藏在擋泥板後面。
  const side = new Skin(sidePanelField, skin.grain);
  const onto = (panel: Skin, from: SurfaceLine): SurfaceLine => from.map(({ y, z }) => panel.spot(SIDE_VIEW, z, y));
  const sunk = (from: SurfaceLine): SurfaceLine => onto(side, from);
  const doorSkin = new Skin(doorField, skin.grain);
  const doorEdge = onto(doorSkin, doorRearMid);
  const panelFoot = side.spot(SIDE_VIEW, -0.778, SILL_LOW_M);
  const panelArch = side.trace(SIDE_VIEW, [
    side.spot(SIDE_VIEW, panelTop.z, panelTop.y),
    [-0.947, 0.588],
    [-0.906, 0.552],
    [-0.866, 0.505],
    [-0.839, 0.458],
    [-0.817, 0.41],
    [-0.8, 0.363],
    [-0.789, 0.31],
    panelFoot,
  ]);
  const panelLow = side.trace(SIDE_VIEW, [panelFoot, side.spot(SIDE_VIEW, sillFront.z, sillFront.y)]);
  const quarterFoot = skin.spot(SIDE_VIEW, 0.85, SILL_LOW_M);
  const sillLow = line(SIDE_VIEW, sillFront, quarterFoot);

  // 尾燈：外側的大圓弧連著上緣；行李廂蓋的側縫接在上緣上，保險桿的縫接在下面的外角。
  const lampHeadIn = spot(TAIL_WALL, 0.296, 0.759, 1.547);
  const bootJoin = spot(TAIL_WALL, 0.536, 0.7565, 1.527);
  const lampFootIn = spot(TAIL_WALL, 0.291, 0.6225, 1.614);
  const lampFootOut = spot(TAIL_WALL, 0.6415, 0.6285, 1.5305);
  const bootFoot = spot(TAIL_WALL, 0.2875, 0.652, 1.599);
  // 上半橘、下半紅，分界是一條水平線。
  const lampSideOut = spot(TAIL_WALL, 0.6295, 0.696, 1.5035);
  const lampSideIn = spot(TAIL_WALL, 0.2885, 0.696, 1.58);
  const lampAcross = skin.trace(TAIL_WALL, [lampSideOut, lampSideIn]);
  const [tailLampOut, tailLampTop] = splitAt(
    tail(
      lampFootOut,
      [0.6385, 0.65, 1.52],
      [0.6345, 0.683, 1.505],
      lampSideOut,
      [0.62, 0.714, 1.502],
      [0.596, 0.7385, 1.507],
      [0.568, 0.7505, 1.517],
      bootJoin,
      [0.463, 0.762, 1.54],
      [0.375, 0.762, 1.544],
      lampHeadIn,
    ),
    bootJoin,
  );
  const [tailLampIn, tailLampFoot] = splitAt(
    tail(lampHeadIn, [0.29, 0.711, 1.573], lampSideIn, [0.287, 0.676, 1.59], bootFoot, lampFootIn),
    bootFoot,
  );
  const [lampOutLow, lampOutHigh] = splitAt(tailLampOut, lampSideOut);
  const [lampInHigh, lampInLow] = splitAt(tailLampIn, lampSideIn);
  const tailLampLow = tail(lampFootIn, [0.389, 0.623, 1.619], [0.462, 0.624, 1.616], [0.536, 0.624, 1.598], [0.6, 0.6242, 1.567], lampFootOut);
  const bootLow = tail(skin.spot(TAIL_WALL, 0, 0.652), [0.15, 0.652, 1.606], bootFoot);

  // 行李廂蓋與後葉子板。
  const bootFrontMid = skin.spot(TOP_VIEW, 0, 1.1);
  const bootCorner = skin.spot(TOP_VIEW, 0.51, 1.138);
  const bootFront = line(TOP_VIEW, bootFrontMid, [0.2, 1.104], [0.38, 1.118], bootCorner);
  const bootSide = through(BOOT_WRAP)(bootCorner, [0.522, 0.87, 1.27], [0.534, 0.841, 1.39], [0.538, 0.815, 1.45], [0.535, 0.787, 1.501], bootJoin);
  const softBase = line(TOP_VIEW, doorTopRear, ...SOFT_BASE);
  const deckMid = line(TOP_VIEW, softBase.at(-1)!, bootFrontMid);

  // 後輪拱：上緣幾乎是平的，到保險桿的縫轉個角往下。
  const archCorner = skin.spot(SIDE_VIEW, 1.308, 0.6185);
  const tailFoot = skin.spot(SIDE_VIEW, 1.5095, 0.335);
  const bumperSide = line(SIDE_VIEW, lampFootOut, [1.48, 0.629], [1.4, 0.6255], archCorner);
  // 後保險桿圓圓的肩膀：最斜的地方與肩膀的底各一條線，三角形沿著它們排，上緣的高光才是順順的一條。
  const tailSeam = [...bootLow, ...tailLampLow.filter(({ x }) => x > 0.32), ...bumperSide.slice(1)];
  const tailFolds = (skin.fine ? [0.0085, 0.018] : []).map((downM) => tail(...tailSeam.map(({ x, y, z }): Point => [x, y - downM, z])));
  const quarterArch = line(
    SIDE_VIEW,
    archCorner,
    [1.25, 0.618],
    [1.121, 0.6095],
    [1.045, 0.597],
    [0.98, 0.571],
    [0.93, 0.529],
    [0.894, 0.48],
    [0.869, 0.42],
    [0.855, 0.355],
    [0.849, 0.28],
    quarterFoot,
  );
  const tailArch = line(SIDE_VIEW, archCorner, [1.328, 0.605], [1.37, 0.558], [1.406, 0.511], [1.433, 0.465], [1.459, 0.418], [1.485, 0.373], tailFoot);
  const tailLow = tail(
    tailFoot,
    [0.65, 0.3145, 1.524],
    [0.621, 0.3, 1.524],
    [0.58, 0.288, 1.523],
    [0.53, 0.2795, 1.526],
    [0.46, 0.278, 1.538],
    [0.424, 0.2805, 1.546],
    [0.399, 0.2905, 1.558],
    [0.366, 0.297, 1.568],
    [0.25, 0.2985, 1.583],
    skin.spot(TAIL_WALL, 0, 0.2985),
  );
  const noseLow = line(NOSE_WALL, skin.spot(NOSE_WALL, 0, NOSE_LOW_M), noseFoot);

  return {
    /** 引擎蓋連著翼子板；最後一條是中線。 */
    bonnet: skin.loop([bonnetFront, lampTop, wingArch, wingLow, doorFrontUp, bonnetRear, line(DOME, bonnetRear[0]!, bonnetMid)], 0),
    side,
    sidePanel: side.loop([sunk(wingLow), sunk(doorFrontDown), sunk(sillSeam), panelLow, panelArch], 0),
    doorSkin,
    door: doorSkin.loop([doorFrontMid, onto(doorSkin, doorFrontDown), doorSill, onto(doorSkin, doorRear), belt], [0, 0, 0.012, 0, 0]),
    /** 門把底下伸手指的凹杯。 */
    handleCup: doorSkin.rect(SIDE_VIEW, [0.4225, 0.4715], [0.6575, 0.694], 0.0215),
    /** 後視鏡的腳前面那一段門縫，由上往下。 */
    footGap,
    quarter: skin.loop(
      [doorRearUp, intake, doorRearDown, doorSill, sillSeam, sillLow, quarterArch, bumperSide, tailLampOut, bootSide, bootFront, deckMid, softBase],
      [0, 0, 0, 0, 0, 0, 0.012, 0, 0, 0, 0.02, 0, 0],
    ),
    boot: skin.loop([bootFront, bootSide, tailLampTop, tailLampIn, bootLow, line(BOOT_WRAP, bootLow[0]!, bootFrontMid)], [0, 0.02, 0, 0.022, 0, 0]),
    headlamp: skin.loop([lampIn, lampTop, lampOut, lampLow], [0.012, 0, 0, 0]),
    tailLamp: skin.loop([tailLampOut, tailLampTop, tailLampIn, tailLampFoot, tailLampLow], [0.014, 0, 0.022, 0, 0.018]),
    tailAmber: skin.loop([lampOutHigh, tailLampTop, lampInHigh, lampAcross], [0, 0, 0.022, 0]),
    tailRed: skin.loop([lampOutLow, lampAcross, lampInLow, tailLampFoot, tailLampLow], [0.014, 0, 0, 0, 0.018]),
    noseCover: skin.loop([bonnetFront, lampIn, lampLow, archNose, noseLow, line(NOSE_WALL, noseLow[0]!, bonnetMid)], [0, 0, 0.012, 0, 0.022, 0]),
    tailCover: skin.loop([bootLow, tailLampFoot, tailLampLow, bumperSide, tailArch, tailLow, line(TAIL_WALL, tailLow.at(-1)!, bootLow[0]!)], [0, 0, 0.018, 0, 0, 0.012, 0]),
    tailFolds,
    /** 輪拱、門檻、保險桿的下緣：沒有隔壁的板子，邊往裡折。 */
    open: { wingArch, wingLow, archNose, noseLow, quarterArch, sillLow, tailArch, tailLow, panelArch, panelLow },
    /** 進氣口：飾框外面的縫、整個口子、口子前面的那一段門邊（在門的曲面上）。 */
    intake,
    mouth: skin.loop([intake, doorRearMid], 0),
    doorEdge,
    belt,
    softBase,
    bonnetRear,
  };
}
