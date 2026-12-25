// 雙門四驅跑車的線：板縫、窗框、口子都是照片上量的，相鄰的板子共用同一條線。只做右半邊。
import { noseLines, NOSE_WALL } from './gtcoupeNoseLines';
import { splitAt, upward } from './gtcoupeParts';
import { creaseY, foldAt, gtcoupeField, gtcoupeSillField, SKIRT_Y_M } from './gtcoupeShape';
import { Skin, type FlatKnot, type SurfaceLine } from './panels';
import {
  acrossWay,
  cornerWay,
  FLANK_WAY,
  REAR_VIEW,
  settle,
  SIDE_VIEW,
  TOP_VIEW,
  wallChart,
  wrapChart,
  type Chart,
  type SurfacePoint,
} from './surface';

/** 側面捲到車頂；車頭捲到引擎蓋；車尾捲到行李廂蓋。 */
export const GIRTH = wrapChart(FLANK_WAY, 0.36, 0.62, 0.5);
export const BONNET_WRAP = wrapChart(acrossWay(-1), 1.85, 0.5, 0.25);
export const BOOT_WRAP = wrapChart(acrossWay(1), 1.85, 0.8, 0.2);
/** 繞過車尾的角。 */
export const TAIL_WALL = wallChart(cornerWay(1, { xM: 0.55, zM: 1.75 }, 0.3), 0.45);
export const GAP_M = 0.004;
/** 輪拱、車底、缺口的折邊折進去多少。 */
const RETURN_M = 0.024;
/** 車窗的黑框寬。 */
export const FRAME_M = { side: 0.024, screen: 0.02 } as const;
/** 車內的襯在車門那裡到多低（門板接手），後座旁邊到多低。 */
const LINING_LOW_M = 0.875;
const LINING_REAR_M = 0.2;
/** 後保桿下半的缺口：車燈那一格、車牌兩側的邊、內板露出來的上緣。 */
export const SLOT = { xM: 0.327, topYM: 0.583, lowYM: 0.514 } as const;
export const PLATE_SIDE: readonly [FlatKnot, FlatKnot] = [
  [0.2, 0.514],
  [0.191, 0.437],
];

export type GtcoupeLines = ReturnType<typeof gtcoupeLines>;

export function gtcoupeLines(skin: Skin) {
  const line = (chart: Chart, ...knots: readonly (FlatKnot | SurfacePoint)[]): SurfaceLine =>
    skin.trace(chart, knots);
  /** 量到的點拉到曲面上。 */
  const near = (x: number, y: number, z: number): SurfacePoint => settle(gtcoupeField, x, y, z);

  const nose = noseLines(skin);
  const { noseTop, bonnetFront, lampCorner, lampTopIn, lampTopOut, lampOutLow, lipRear } = nose;

  // 引擎蓋。
  const bonnetRear = skin.spot(TOP_VIEW, 0.7225, -0.793);
  const bonnetSide = line(
    TOP_VIEW,
    lampCorner,
    [0.6985, -1.6],
    [0.7035, -1.35],
    [0.7125, -1.1],
    [0.7225, -0.92],
    bonnetRear,
  );
  const cowlCentre = skin.spot(TOP_VIEW, 0, -0.952);
  const bonnetBack = line(
    TOP_VIEW,
    cowlCentre,
    [0.3, -0.9465],
    [0.5, -0.915],
    [0.64, -0.863],
    bonnetRear,
  );

  // 前輪拱：一條線，門檻、葉子板、保險桿各分一段。
  const archBumperF = skin.spot(SIDE_VIEW, -1.564, 0.612);
  const archSillF = skin.spot(SIDE_VIEW, -0.9715, 0.36);
  const sillLowF = skin.spot(SIDE_VIEW, -0.966, 0.2125);
  const archF = line(
    SIDE_VIEW,
    sillLowF,
    archSillF,
    [-0.987, 0.444],
    [-1.036, 0.546],
    [-1.116, 0.627],
    [-1.218, 0.677],
    [-1.329, 0.695],
    [-1.439, 0.68],
    archBumperF,
    [-1.617, 0.55],
    [-1.667, 0.449],
    [-1.688, 0.342],
    lipRear,
  );
  const [archFLow, archFRest] = splitAt(archF, archSillF);
  const [archFTop, archFNose] = splitAt(archFRest, archBumperF);
  const bumperGapF = line(SIDE_VIEW, lampOutLow, [-1.8, 0.607], [-1.7, 0.61], archBumperF);

  // 車門：前後的縫一路到門檻，門檻的縫接在它的半路上。
  const doorTop = skin.spot(SIDE_VIEW, -0.682, 0.916);
  const sillF = skin.spot(SIDE_VIEW, -0.742, 0.3705);
  const doorLowF = skin.spot(SIDE_VIEW, -0.733, 0.3205);
  const doorLowR = skin.spot(SIDE_VIEW, 0.478, 0.326);
  const sillR = skin.spot(SIDE_VIEW, 0.497, 0.378);
  const doorFront = line(
    SIDE_VIEW,
    doorTop,
    [-0.724, 0.852],
    [-0.752, 0.775],
    [-0.7635, 0.68],
    [-0.759, 0.52],
    sillF,
    doorLowF,
  );
  const [doorFUp, doorFLow] = splitAt(doorFront, sillF);
  const beltR = skin.spot(SIDE_VIEW, 0.567, 0.945);
  const doorRear = line(
    SIDE_VIEW,
    beltR,
    [0.577, 0.83],
    [0.5895, 0.745],
    [0.586, 0.69],
    [0.558, 0.565],
    [0.529, 0.47],
    sillR,
    doorLowR,
  );
  const [doorRUp, doorRLow] = splitAt(doorRear, sillR);
  const doorLow = line(SIDE_VIEW, doorLowF, [-0.35, 0.319], [0.1, 0.3205], doorLowR);

  // 門檻、後輪拱。
  const archSillR = skin.spot(SIDE_VIEW, 0.9455, 0.377);
  const archBumperR = skin.spot(SIDE_VIEW, 1.554, 0.606);
  const sillLowR = skin.spot(SIDE_VIEW, 0.948, 0.2125);
  const bumperLowR = skin.spot(SIDE_VIEW, 1.686, 0.243);
  const archR = line(
    SIDE_VIEW,
    sillLowR,
    archSillR,
    [0.958, 0.445],
    [0.985, 0.519],
    [1.029, 0.585],
    [1.087, 0.638],
    [1.155, 0.675],
    [1.229, 0.696],
    [1.304, 0.703],
    [1.377, 0.697],
    [1.447, 0.677],
    archBumperR,
    [1.637, 0.477],
    [1.676, 0.344],
    bumperLowR,
  );
  const [archRLow, archRRest] = splitAt(archR, archSillR);
  const [archRTop, archRTail] = splitAt(archRRest, archBumperR);
  const sillGapF = line(SIDE_VIEW, sillF, [-0.857, 0.362], archSillF);
  const sillGapR = line(SIDE_VIEW, sillR, [0.694, 0.379], archSillR);
  // 門檻的外框換到側裙的曲面上；上緣那一階和兩端、車底都看得到折邊。
  const sill = sillSkin(skin);
  const onSill = (edge: SurfaceLine): SurfaceLine =>
    edge.map(({ y, z }) => sill.spot(SIDE_VIEW, z, y));
  const [skirtF, skirtR] = [onSill(sillGapF), onSill(sillGapR)];
  const skirtEdges = [
    doorFLow,
    doorLow,
    doorRLow,
    archRLow,
    line(SIDE_VIEW, sillLowF, sillLowR),
    archFLow,
  ].map(onSill);
  const [toDoorF, toDoor, toDoorR, toArchR, skirtLow, toArchF] = skirtEdges as [
    SurfaceLine,
    SurfaceLine,
    SurfaceLine,
    SurfaceLine,
    SurfaceLine,
    SurfaceLine,
  ];
  const skirt = sill.loop(
    [skirtF, toDoorF, toDoor, toDoorR, skirtR, toArchR, skirtLow, toArchF],
    [0, 0, 0.02, 0.03, 0, 0, 0, 0],
  );
  const doorCorners = skirt.map(({ at }) => at).filter(({ y, z }) => y < 0.355 && z > -0.75 && z < 0.5);

  // 側窗：窗台與上緣各一條，門窗、黑色的中柱、後面的小窗共用。
  const beltB = skin.spot(SIDE_VIEW, 0.442, 0.9385);
  const windowRear = skin.spot(SIDE_VIEW, 1.072, 0.985);
  const belt = line(
    SIDE_VIEW,
    doorTop,
    [-0.4, 0.9045],
    [-0.1, 0.9105],
    [0.25, 0.9285],
    beltB,
    beltR,
    [0.787, 0.96],
    windowRear,
  );
  const [beltDoor, beltRest] = splitAt(belt, beltB);
  const [beltPillar, beltQuarter] = splitAt(beltRest, beltR);
  const topB = skin.spot(SIDE_VIEW, 0.345, 1.3005);
  const topR = skin.spot(SIDE_VIEW, 0.462, 1.2957);
  const windowTop = line(
    SIDE_VIEW,
    doorTop,
    [-0.566, 1.001],
    [-0.401, 1.112],
    [-0.248, 1.205],
    [-0.138, 1.259],
    [-0.013, 1.287],
    [0.141, 1.3],
    topB,
    topR,
    [0.6, 1.273],
    [0.721, 1.233],
    [0.828, 1.175],
    [0.94, 1.0985],
    [1.019, 1.031],
    windowRear,
  );
  const [topDoor, topRest] = splitAt(windowTop, topB);
  const [topPillar, topQuarter] = splitAt(topRest, topR);
  const pillarF = line(SIDE_VIEW, beltB, [0.447, 1.068], [0.419, 1.146], [0.382, 1.218], topB);
  const pillarR = line(SIDE_VIEW, beltR, [0.56, 1.06], [0.538, 1.15], [0.5, 1.225], topR);

  // 前擋：下緣在玻璃與引擎蓋之間的谷底，黑框剛好蓋過去。
  const screenFoot = skin.spot(TOP_VIEW, 0.735, -0.76);
  const screenCorner = skin.spot(TOP_VIEW, 0.553, -0.203);
  const screenLowCentre = skin.spot(TOP_VIEW, 0, -0.872);
  const roofFront = skin.spot(TOP_VIEW, 0, -0.248);
  const screenLow = line(
    TOP_VIEW,
    screenLowCentre,
    [0.3, -0.85],
    [0.5, -0.812],
    [0.64, -0.775],
    screenFoot,
  );
  const screenSide = line(
    TOP_VIEW,
    screenFoot,
    [0.709, -0.679],
    [0.692, -0.597],
    [0.633, -0.409],
    [0.596, -0.305],
    screenCorner,
  );
  const screenTop = line(TOP_VIEW, screenCorner, [0.406, -0.225], [0.255, -0.236], roofFront);
  const cowlSide = line(TOP_VIEW, bonnetRear, screenFoot);
  // A 柱的腳和葉子板之間的縫。
  const pillarGap = line(GIRTH, screenFoot, doorTop);

  // 後擋：下緣就是行李廂蓋的前緣；到窗角之前，蓋子的縫往外岔開。
  const roofRear = skin.spot(TOP_VIEW, 0, 0.8785);
  const rearTop = skin.spot(TOP_VIEW, 0.508, 0.893);
  const rearLow = skin.spot(TOP_VIEW, 0.658, 1.412);
  const lidFork = skin.spot(TOP_VIEW, 0.6, 1.47);
  const lidCentre = skin.spot(TOP_VIEW, 0, 1.582);
  const lidCorner = skin.spot(TOP_VIEW, 0.695, 1.565);
  const rearTopLine = line(TOP_VIEW, roofRear, [0.2, 0.88], [0.36, 0.8845], rearTop);
  const rearSide = line(
    TOP_VIEW,
    rearTop,
    [0.553, 0.997],
    [0.588, 1.118],
    [0.617, 1.229],
    [0.643, 1.348],
    rearLow,
  );
  const rearLowLine = line(
    TOP_VIEW,
    lidCentre,
    [0.3, 1.552],
    [0.45, 1.517],
    lidFork,
    rearLow,
  );
  const [lidFront, rearLowOut] = splitAt(rearLowLine, lidFork);
  const lidFrontOut = line(TOP_VIEW, lidFork, [0.635, 1.492], [0.668, 1.53], lidCorner);

  // 行李廂蓋、尾燈那塊板子。
  const lidRear = near(0.647, 0.992, 2.08);
  const lidInner = near(0.513, 0.982, 2.111);
  const panelTop = near(0.718, 0.969, 2.05);
  const panelCorner = near(0.811, 0.7095, 2.028);
  const lidLow = skin.spot(REAR_VIEW, 0.3385, 0.7425);
  const panelLow = skin.spot(REAR_VIEW, 0.336, 0.7135);
  const lidSide = line(
    TOP_VIEW,
    lidCorner,
    [0.69, 1.66],
    [0.6675, 1.8],
    [0.648, 1.92],
    [0.6445, 2.0],
    lidRear,
  );
  const panelTopLine = line(TOP_VIEW, lidInner, lidRear, panelTop);
  const [panelTopIn, panelTopOut] = splitAt(panelTopLine, lidRear);
  const lidDrop = line(
    REAR_VIEW,
    lidInner,
    [0.495, 0.9585],
    [0.438, 0.937],
    [0.385, 0.9095],
    [0.357, 0.872],
    [0.3445, 0.811],
    lidLow,
  );
  const lidLowLine = line(REAR_VIEW, lidLow, [0.15, 0.7415], [0, 0.7405]);
  const panelSide = line(
    TAIL_WALL,
    panelTop,
    near(0.738, 0.95, 2.038),
    near(0.755, 0.925, 2.031),
    near(0.779, 0.865, 2.032),
    near(0.798, 0.804, 2.03),
    panelCorner,
  );
  const panelLowLine = line(
    TAIL_WALL,
    panelLow,
    near(0.559, 0.713, 2.177),
    near(0.703, 0.7145, 2.149),
    near(0.784, 0.712, 2.102),
    panelCorner,
  );
  const panelInner = line(REAR_VIEW, lidLow, panelLow);

  // 後保險桿：中間下半挖掉一塊，露出裡面的內板、車牌、倒車燈。
  const quarterCorner = near(0.8155, 0.65, 1.998);
  const cornerGap = line(TAIL_WALL, panelCorner, quarterCorner);
  const bumperGapR = line(SIDE_VIEW, quarterCorner, [1.863, 0.637], [1.726, 0.624], archBumperR);
  const cutLow = skin.spot(REAR_VIEW, 0.632, 0.284);
  const cutTop = skin.spot(REAR_VIEW, 0, SLOT.topYM);
  const slotTop: FlatKnot = [SLOT.xM, SLOT.topYM];
  const slotLow: FlatKnot = [SLOT.xM, SLOT.lowYM];
  const cutCorner: FlatKnot = [0.643, 0.434];
  const cutOut = skin.loop(
    [
      line(REAR_VIEW, cutTop, slotTop),
      line(REAR_VIEW, slotTop, slotLow),
      line(REAR_VIEW, slotLow, PLATE_SIDE[0]),
      line(REAR_VIEW, ...PLATE_SIDE),
      line(REAR_VIEW, PLATE_SIDE[1], [0.4, 0.4345], cutCorner),
      line(REAR_VIEW, cutCorner, [0.637, 0.373], cutLow),
      line(REAR_VIEW, cutLow, [0, 0.284]),
      line(REAR_VIEW, [0, 0.284], cutTop),
    ],
    [0, 0.012, 0.012, 0.003, 0.003, 0.028, 0, 0],
  );
  const [, cutLine] = splitAt(upward(cutOut), cutLow);
  const bumperLow = line(
    TAIL_WALL,
    cutLow,
    near(0.721, 0.3, 2.092),
    near(0.77, 0.2945, 2.02),
    near(0.788, 0.277, 1.916),
    near(0.803, 0.257, 1.798),
    bumperLowR,
  );

  const { lip, grilleEdge, intakeEdge } = nose;

  return {
    ...nose.openings,
    bonnet: skin.loop(
      [bonnetFront, lampTopIn, bonnetSide, bonnetBack, line(TOP_VIEW, cowlCentre, noseTop)],
      [0, 0.006, 0.006, 0.01, 0],
    ),
    wing: skin.loop(
      [bonnetSide, lampTopOut, bumperGapF, archFTop, sillGapF, doorFUp, pillarGap, cowlSide],
      [0.01, 0.006, 0.004, 0, 0, 0, 0.004, 0.004],
    ),
    door: skin.loop(
      [beltDoor, beltPillar, doorRUp, doorRLow, doorLow, doorFLow, doorFUp],
      [0.004, 0, 0.004, 0, 0.03, 0.02, 0],
    ),
    sill: skirt,
    sillCuts: { returnM: RETURN_M, lines: [...skirtEdges, doorCorners] },
    /** 側裙的稜與下緣。 */
    sillFolds: [SKIRT_Y_M + 0.007, SKIRT_Y_M - 0.007, 0.222].map((y) =>
      sill.trace(SIDE_VIEW, [
        [-0.955, y],
        [-0.5, y],
        [0, y],
        [0.5, y],
        [0.935, y],
      ]),
    ),
    /** 引擎蓋的兩道摺線（右邊那道）。 */
    bonnetFolds: [-0.014, 0, 0.014].map((out) =>
      line(TOP_VIEW, ...[-2.065, -1.7, -1.3, -0.94].map((z): FlatKnot => [foldAt(z) + out, z])),
    ),
    quarter: skin.loop(
      [
        line(TOP_VIEW, roofFront, roofRear),
        rearTopLine,
        rearSide,
        rearLowOut,
        lidFrontOut,
        lidSide,
        panelTopOut,
        panelSide,
        cornerGap,
        bumperGapR,
        archRTop,
        sillGapR,
        doorRUp,
        beltQuarter,
        topQuarter,
        topPillar,
        topDoor,
        pillarGap,
        screenSide,
        screenTop,
      ],
      [0, 0, 0.05, 0.035, 0, 0.03, 0.006, 0.02, 0.006, 0.008, 0, 0, 0, 0.004, 0.022, 0, 0, 0.004, 0.004, 0.06],
    ),
    lid: skin.loop(
      [lidFront, lidFrontOut, lidSide, panelTopIn, lidDrop, lidLowLine, line(BOOT_WRAP, [0, 0.7405], lidCentre)],
      [0, 0, 0.03, 0.01, 0.01, 0.004, 0],
    ),
    lampPanel: skin.loop(
      [panelTopIn, panelTopOut, panelSide, panelLowLine, panelInner, lidDrop],
      [0.006, 0, 0.02, 0.006, 0.024, 0],
    ),
    rearBumper: skin.loop(
      [lidLowLine, panelInner, panelLowLine, cornerGap, bumperGapR, archRTail, bumperLow, cutLine, line(TAIL_WALL, cutTop, [0, 0.7405])],
      [0, 0.004, 0.024, 0.006, 0.008, 0, 0, 0.012, 0],
    ),
    frontBumper: skin.loop(
      [
        bonnetFront,
        nose.lampSide,
        nose.lampBot,
        bumperGapF,
        archFNose,
        lip,
        line(NOSE_WALL, lip.at(-1)!, intakeEdge[0]!),
        intakeEdge,
        line(NOSE_WALL, intakeEdge.at(-1)!, grilleEdge[0]!),
        grilleEdge,
        line(NOSE_WALL, grilleEdge.at(-1)!, noseTop),
      ],
      [0, 0.006, 0.012, 0.004, 0, 0, 0, 0, 0, 0, 0],
    ),
    /** 沒有隔壁的邊。 */
    cuts: {
      returnM: RETURN_M,
      lines: [archF, archR, lip, grilleEdge, intakeEdge, cutLine, bumperLow],
    },
    /** 後保險桿的缺口：由外側的下緣繞到車燈那一格。 */
    cutLine,
    cowl: skin.loop([bonnetBack, cowlSide, screenLow, line(TOP_VIEW, screenLowCentre, cowlCentre)], 0),
    windscreen: skin.loop([screenLow, screenSide, screenTop, line(TOP_VIEW, roofFront, screenLowCentre)], [0, 0.01, 0.06, 0]),
    rearWindow: skin.loop([rearTopLine, rearSide, rearLowOut, lidFront, line(TOP_VIEW, lidCentre, roofRear)], [0, 0.05, 0.035, 0, 0]),
    doorWindow: skin.loop([beltDoor, pillarF, topDoor], [0.012, 0.012, 0.02]),
    quarterWindow: skin.loop([beltQuarter, topQuarter, pillarR], [0.012, 0.022, 0.012]),
    pillar: skin.loop([beltPillar, pillarR, topPillar, pillarF], 0.003),
    fuelLid: skin.loop(
      (
        [
          [1.765, 0.903],
          [1.642, 0.898],
          [1.519, 0.741],
          [1.69, 0.745],
        ] as const
      ).map((corner, i, all) => line(SIDE_VIEW, corner, all[(i + 1) % 4]!)),
      0.018,
    ),
    /** 車內的襯：前後擋之間的車頂、窗柱、後座兩側。 */
    lining: skin.loop(
      [
        screenSide,
        screenTop,
        line(TOP_VIEW, roofFront, roofRear),
        rearTopLine,
        rearSide,
        line(SIDE_VIEW, rearLow, [1.4, LINING_REAR_M]),
        line(SIDE_VIEW, [1.4, LINING_REAR_M], [0.61, LINING_REAR_M]),
        // 摺線上放一點：往裡平移之後兩側的點才不會擠在一起、翻面。
        line(SIDE_VIEW, [0.61, LINING_REAR_M], [0.605, creaseY(0.605)], [0.6, LINING_LOW_M]),
        line(SIDE_VIEW, [0.6, LINING_LOW_M], [-0.7, LINING_LOW_M]),
        line(SIDE_VIEW, [-0.7, LINING_LOW_M], screenFoot),
      ],
      0,
    ),
    /** 車側那道摺線：上緣、中間、下緣。 */
    creases: [-0.01, 0, 0.01].map((up) =>
      line(SIDE_VIEW, [-1, creaseY(-1) + up], [0.96, creaseY(0.96) + up]),
    ),
  };
}

/** 門檻那塊板子的曲面。 */
export function sillSkin(skin: Skin): Skin {
  return new Skin(gtcoupeSillField, skin.grain);
}
