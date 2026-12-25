// 水平對臥四門房車的前後保險桿、下巴、側裙與後包角。右半邊。
import {
  chinStrip,
  frontLip,
  lipLow,
  lipTop,
  rearSpat,
  skirt,
  SPAT_HEIGHTS,
  spatPoint,
} from './boxersedanAdds';
import { NOSE_WALL, TAIL_WALL, type BoxersedanLines } from './boxersedanLines';
import { GAP_M } from './boxersedanPanels';
import { HALF_GAP_M, hollowOut, loft, seam, shell, stretch } from './boxersedanParts';
import { flareEdge } from './boxersedanShape';
import type { Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import {
  openEdge,
  Skin,
  type FlatKnot,
  type Loop,
  type ProfilePoint,
  type SurfaceLine,
} from './panels';
import {
  FRONT_VIEW,
  REAR_VIEW,
  SIDE_VIEW,
  type Chart,
  type SurfacePoint,
} from './surface';

/** 前保險桿上的開口：水箱罩（上緣是引擎蓋）、下面的進氣口；grilleEdge 是水箱罩的下緣與側邊。 */
export interface FrontOpenings {
  readonly grille: Loop;
  readonly grilleEdge: SurfaceLine;
  readonly intake: Loop;
}

/** 保險桿上一道細細隆起的稜，凸 proudM。 */
const ridge = (proudM: number): readonly ProfilePoint[] => [
  [0.005, 0.0006, -60],
  [0.002, -0.76 * proudM, -30],
  [0, -proudM, 0],
  [-0.002, -0.76 * proudM, 30],
  [-0.005, 0.0006, 60],
];
/** 霧燈蓋上那道直的槽多深。 */
const GROOVE_DEPTH_M = 0.015;
/** 後面車牌的凹槽：底是一塊直立的平板，下緣比槽口的下緣低。 */
const PLATE_RECESS = { zM: 2.13, lowM: 0.335 } as const;

type Tracer = (chart: Chart, ...knots: readonly (FlatKnot | SurfacePoint)[]) => SurfaceLine;
const tracer =
  (skin: Skin): Tracer =>
  (chart, ...knots) =>
    skin.trace(chart, knots);
/** 量到的點 [x, y, z] 落在繞過車角的圖表上的哪裡。 */
const near = (chart: Chart, ...points: readonly Point[]): FlatKnot[] =>
  points.map((p) => chart.flat(...p) as FlatKnot);

export function buildFrontBumper(
  skin: Skin,
  lines: BoxersedanLines,
  body: Buckets<HeroPart>,
): FrontOpenings {
  const line = tracer(skin);
  const paint = body.of('paint');
  const dark = body.of('dark');
  const [low, intakeLow, intakeTop, grilleLow] = [0.242, 0.304, 0.479, 0.558].map((y) =>
    skin.spot(FRONT_VIEW, 0, y),
  ) as [SurfacePoint, SurfacePoint, SurfacePoint, SurfacePoint];
  const intake: SurfaceLine[] = [
    line(FRONT_VIEW, intakeLow, [0.22, 0.305], [0.359, 0.3085]),
    line(FRONT_VIEW, [0.359, 0.3085], [0.367, 0.4735]),
    line(FRONT_VIEW, [0.367, 0.4735], [0.18, 0.479], intakeTop),
  ];
  const grilleEnd = lines.frontBumperTop[0]![0]!;
  const grille: SurfaceLine[] = [
    line(FRONT_VIEW, grilleLow, [0.2, 0.56], [0.329, 0.572]),
    line(FRONT_VIEW, [0.329, 0.572], [0.3325, 0.605], grilleEnd),
  ];
  const arch = lines.frontBumperTop.at(-1)!.at(-1)!;
  const archLow = skin.spot(SIDE_VIEW, -1.6, 0.205);
  const lowEnd = skin.spot(FRONT_VIEW, 0.43, 0.242);
  const outline = skin.loop(
    [
      ...lines.frontBumperTop,
      line(SIDE_VIEW, arch, [-1.564, 0.498], [-1.602, 0.4], [-1.61, 0.3], archLow),
      line(
        NOSE_WALL,
        archLow,
        ...near(NOSE_WALL, [0.74, 0.21, -1.75], [0.7, 0.217, -1.9], [0.58, 0.226, -2.055]),
        lowEnd,
      ),
      line(FRONT_VIEW, lowEnd, low),
      line(FRONT_VIEW, low, intakeLow),
      ...intake,
      line(FRONT_VIEW, intakeTop, grilleLow),
      ...grille,
    ],
    [0.004, 0, 0.012, 0, 0.004, 0.004, 0, 0, 0, 0.03, 0.02, 0, 0, 0.016],
  );

  // 蓋住霧燈孔的方蓋：上緣是直的，外側往下收成一道長弧；上面一道直的槽。
  const innerLow: FlatKnot = [0.432, 0.303];
  const [innerTop, outerTop] = near(NOSE_WALL, [0.428, 0.463, -2.14], [0.729, 0.456, -1.905]) as [
    FlatKnot,
    FlatKnot,
  ];
  const lowCorner = skin.spot(FRONT_VIEW, ...innerLow);
  const cover = skin.loop(
    [
      line(NOSE_WALL, lowCorner, innerTop),
      line(NOSE_WALL, innerTop, ...near(NOSE_WALL, [0.56, 0.4625, -2.103], [0.68, 0.4625, -2.03]), outerTop),
      line(
        NOSE_WALL,
        outerTop,
        ...near(NOSE_WALL, [0.722, 0.418, -1.915], [0.703, 0.363, -1.963], [0.665, 0.325, -2.027]),
        ...near(NOSE_WALL, [0.6, 0.308, -2.076], [0.52, 0.304, -2.107]),
        lowCorner,
      ),
    ],
    [0.012, 0.028, 0.006],
  );
  const slotIn = skin.spot(FRONT_VIEW, 0.565, 0.2595);
  const [slotTop, slotOut] = [skin.spot(FRONT_VIEW, 0.573, 0.2875), skin.spot(FRONT_VIEW, 0.679, 0.284)];
  const slot = skin.loop(
    [
      line(FRONT_VIEW, slotIn, [0.618, 0.2575], [0.652, 0.2605], slotOut),
      line(FRONT_VIEW, slotOut, [0.622, 0.289], slotTop),
      line(FRONT_VIEW, slotTop, slotIn),
    ],
    [0.003, 0.006, 0.003],
  );
  shell(skin, paint, NOSE_WALL, outline, [cover, slot], []);
  seam(skin, dark, outline, ({ x, y, z }) => x > 0.334 && y > (z > -1.6 ? 0.572 : 0.54));
  hollowOut(skin, dark, FRONT_VIEW, slot, 0.01, 0.045);
  if (skin.fine) {
    const groove = skin.rect(FRONT_VIEW, [0.5075, 0.5225], [0.325, 0.446], 0.003);
    skin.panel(paint, dark, NOSE_WALL, cover, [{ loop: groove, edge: 0.006 }], GAP_M);
    hollowOut(skin, dark, FRONT_VIEW, groove, 0.004, GROOVE_DEPTH_M);
    // 方蓋的上緣往後延續到輪拱的一道稜。
    const ledge = line(
      NOSE_WALL,
      ...near(NOSE_WALL, [0.741, 0.4505, -1.826], [0.768, 0.449, -1.686], [0.782, 0.451, -1.598]),
    );
    skin.border(paint, openEdge(ledge), ridge(0.0021), true);
    buildVane(skin, body);
  } else {
    skin.panel(paint, dark, NOSE_WALL, cover, [], GAP_M);
  }

  buildChin(skin, body);
  return {
    grille: skin.loop(
      [...grille, lines.grilleTop, line(FRONT_VIEW, lines.grilleTop[0]!, grilleLow)],
      [0, 0.016, 0.004, 0],
    ),
    grilleEdge: [...grille[0]!, ...grille[1]!.slice(1)],
    intake: skin.loop([...intake, line(FRONT_VIEW, intakeTop, intakeLow)], [0, 0.03, 0.02, 0]),
  };
}

/** 前輪前面葉子形的導流片，由前往後 [z, 上緣 y, 下緣 y, 凸多少]：上緣貼著保險桿，往下越來越凸，底下切平。 */
const VANE = [
  [-1.895, 0.289, 0.2845, 0],
  [-1.855, 0.3095, 0.2815, 0.007],
  [-1.8, 0.3225, 0.28, 0.014],
  [-1.73, 0.3265, 0.286, 0.019],
  [-1.665, 0.3245, 0.292, 0.02],
  [-1.625, 0.321, 0.2955, 0.016],
  [-1.614, 0.319, 0.298, 0],
] as const;
function buildVane(skin: Skin, body: Buckets<HeroPart>): void {
  const row = (at: (station: (typeof VANE)[number]) => readonly [y: number, outM: number]): Point[] =>
    VANE.map((station) => {
      const [y, outM] = at(station);
      const p = skin.spot(SIDE_VIEW, station[0], y);
      return [p.x + p.nx * outM, p.y + p.ny * outM, p.z + p.nz * outM];
    });
  const ridge = row(([, , low, out]) => [low, out]);
  const middle = row(([, top, low, out]) => [(top + low) / 2, 0.62 * out]);
  loft(body.of('paint'), [row(([, top]) => [top, -0.0005]), middle, ridge], () => [1, 0.5, 0]);
  loft(body.of('paint'), [ridge, row(([, , low]) => [low - 0.003, -0.002])], () => [0, -1, 0]);
}

/** 下巴：外側一條凸出來的車身色飾條，底下是黑色的唇，兩端往上翹。 */
function buildChin(skin: Skin, body: Buckets<HeroPart>): void {
  const strip = new Skin(chinStrip, skin.grain);
  const line = tracer(strip);
  const inner = [strip.spot(FRONT_VIEW, 0.398, 0.2435), strip.spot(FRONT_VIEW, 0.406, 0.2155)] as const;
  const outer = [strip.spot(SIDE_VIEW, -1.601, 0.226), strip.spot(SIDE_VIEW, -1.597, 0.188)] as const;
  shell(
    strip,
    body.of('paint'),
    NOSE_WALL,
    strip.loop(
      [
        line(NOSE_WALL, inner[0], ...near(NOSE_WALL, [0.55, 0.2435, -2.09], [0.66, 0.2405, -1.99], [0.725, 0.233, -1.82]), outer[0]),
        line(SIDE_VIEW, outer[0], outer[1]),
        line(NOSE_WALL, outer[1], ...near(NOSE_WALL, [0.737, 0.193, -1.72], [0.705, 0.206, -1.87], [0.6, 0.2145, -2.036]), inner[1]),
        line(FRONT_VIEW, inner[1], inner[0]),
      ],
      [0.004, 0.002, 0.002, 0.002],
    ),
    [],
    [],
  );

  const lip = new Skin(frontLip, skin.grain);
  const along = tracer(lip);
  const around = (edge: (x: number) => number): FlatKnot[] =>
    near(
      NOSE_WALL,
      ...([[0.36, -2.155], [0.42, -2.135], [0.6, -2.07], [0.7, -1.93], [0.745, -1.74]] as const).map(
        ([x, z]): Point => [x, edge(x), z],
      ),
    );
  const ends = [lip.spot(SIDE_VIEW, -1.594, 0.189), lip.spot(SIDE_VIEW, -1.585, 0.15)] as const;
  const top = along(NOSE_WALL, [0, lipTop(0)], ...around(lipTop), ends[0]);
  const bottom = along(NOSE_WALL, [0, lipLow(0)], ...around(lipLow), ends[1]);
  shell(
    lip,
    body.of('gloss'),
    NOSE_WALL,
    lip.loop(
      [top, along(SIDE_VIEW, ends[0], ends[1]), bottom, along(FRONT_VIEW, bottom[0]!, top[0]!)],
      [0, 0.004, 0.006, 0],
    ),
    [],
    [],
  );
  // 唇的上緣往上接到保險桿裡面，兩者之間才不會看穿到地上。
  loft(
    body.of('gloss'),
    [-0.008, 0.035].map((up) =>
      top.map((p): Point => {
        const inM = 0.004 + up / 7;
        return [p.x - p.nx * inM, p.y + up, p.z - p.nz * inM];
      }),
    ),
    ([x]) => [x, 0, -1],
  );
}

/** 後保險桿：中間一個往下開口的車牌凹槽，槽的上面一道細稜。 */
export function buildRearBumper(
  skin: Skin,
  lines: BoxersedanLines,
  body: Buckets<HeroPart>,
): void {
  const line = tracer(skin);
  const paint = body.of('paint');
  const arch = lines.rearBumperTop.at(-1)!.at(-1)!;
  const archLow = skin.spot(SIDE_VIEW, 1.668, 0.322);
  const recessLow = skin.spot(REAR_VIEW, 0.286, 0.3755);
  const [recessTop, tailCentre] = [skin.spot(REAR_VIEW, 0, 0.531), lines.rearBumperTop[0]![0]!];
  const side = line(REAR_VIEW, recessLow, [0.296, 0.46], [0.3015, 0.531]);
  const top = line(REAR_VIEW, [0.3015, 0.531], recessTop);
  const outline = skin.loop(
    [
      ...lines.rearBumperTop,
      line(
        SIDE_VIEW,
        arch,
        [1.5223, 0.5672],
        [1.5705, 0.5059],
        [1.6067, 0.4397],
        [1.6399, 0.3745],
        archLow,
      ),
      line(
        TAIL_WALL,
        archLow,
        ...near(TAIL_WALL, [0.815, 0.333, 1.78], [0.77, 0.348, 1.92], [0.7, 0.375, 2.09]),
        ...near(TAIL_WALL, [0.58, 0.391, 2.155], [0.48, 0.391, 2.17], [0.38, 0.384, 2.175]),
        recessLow,
      ),
      side,
      top,
      line(REAR_VIEW, recessTop, tailCentre),
    ],
    [0, 0, 0, 0.006, 0.004, 0.006, 0.006, 0.022, 0],
  );
  // 檯面磨圓的那條邊：沒有這條摺線，切得粗的時候中間會多一道陰影。
  const ledge = line(REAR_VIEW, [0, 0.58], [0.3, 0.585], [0.6, 0.6]);
  // 後輪眉外緣那一階跑進保險桿側面的一段。
  const flare = [0.004, 0.017, 0.03].map((insideM) =>
    line(SIDE_VIEW, ...[0.5, 0.65, 0.8, 0.95].map((angle) => flareEdge(angle, insideM))),
  );
  shell(skin, paint, TAIL_WALL, outline, [], [ledge, ...flare]);
  seam(skin, body.of('dark'), outline, ({ x, y, z }) => x > 1e-4 && y > (z > 2 ? 0.6 : 0.62));
  // 凹槽的壁從槽口折進去的邊接到底板。槽口的點從中線的上緣排到外側的下角。
  const mouth = stretch(
    outline,
    ({ x, y }) => x < 0.305 && y > recessLow.y - 1e-4 && y < recessTop.y + 1e-4,
  );
  const { zM, lowM } = PLATE_RECESS;
  const [centre, corner] = [mouth[0]!.at, mouth.at(-1)!.at];
  const stretchY = (centre.y - lowM) / (centre.y - corner.y);
  const inner = mouth.map(({ at }): FlatKnot => [at.x * 0.97, centre.y - (centre.y - at.y) * stretchY]);
  loft(
    paint,
    [
      mouth.map(({ at }): Point => [at.x * 1.006, at.y + 0.002, at.z - 0.004]),
      inner.map(([x, y]): Point => [x, y, zM]),
    ],
    ([x, y]) => [-x, 0.4 - y, 0],
  );
  const board = new Skin((_x, _y, z) => z - zM, skin.grain);
  const floor = board.loop(
    [
      board.trace(REAR_VIEW, inner),
      board.trace(REAR_VIEW, [inner.at(-1)!, [0.14, lowM - 0.001], [0, lowM]]),
      board.trace(REAR_VIEW, [[0, lowM], inner[0]!]),
    ],
    0,
  );
  board.fill(paint, REAR_VIEW, floor, [], 0, 0);
  if (skin.fine) {
    // 這裡已經是車尾最後面，只能凸一點點。
    skin.border(paint, openEdge(line(REAR_VIEW, [0, 0.5535], [0.28, 0.554])), ridge(0.0012), true);
  }
  buildSpat(new Skin(rearSpat, skin.grain), body);
}

/** 後保險桿兩角的包角：從中間一個尖頭開始，繞到輪拱；上面一片窄窄的檯面，側面往下再凸出一階。 */
function buildSpat(skin: Skin, body: Buckets<HeroPart>): void {
  const line = tracer(skin);
  const paint = body.of('paint');
  const { gap, edge, step, low } = SPAT_HEIGHTS;
  const angles = [0.37, 0.45, 0.53, 0.61, 0.69, 0.76, 0.83, 0.92, 1.03, 1.16, 1.31, 1.45, 1.595];
  /** 沿著車角的一條線；最後一點在輪拱邊。 */
  const rail = (height: (angle: number) => number, from: number): SurfaceLine =>
    line(TAIL_WALL, ...near(TAIL_WALL, ...angles.slice(from).map((a) => spatPoint(a, height(a)))));
  const [top, bottom] = [rail(edge, 0), rail(low, 0)];
  const outline = skin.loop(
    [
      top,
      line(TAIL_WALL, top.at(-1)!, bottom.at(-1)!),
      bottom,
      line(TAIL_WALL, bottom[0]!, top[0]!),
    ],
    [0.002, 0.004, 0.004, 0.002],
  );
  const folds = [-0.004, 0, 0.004].map((aside) => rail((a) => step(a) + aside, 4));
  shell(skin, paint, TAIL_WALL, outline, [], folds);
  // 檯面往裡斜上去，插進保險桿的皮裡。
  loft(
    paint,
    [
      angles.map((a) => spatPoint(a, edge(a) - HALF_GAP_M, 0.005)),
      angles.map((a) => spatPoint(a, 2 * gap(a) - edge(a), 0.024)),
    ],
    () => [0, 1, 0],
  );
}

/** 側裙：前面在輪拱邊收尖，後面在後輪眉前面切齊；中間一道橫的縫。 */
export function buildSkirt(body0: Skin, body: Buckets<HeroPart>): void {
  const skin = new Skin(skirt, body0.grain);
  const line = tracer(skin);
  const spot = (z: number, y: number): SurfacePoint => skin.spot(SIDE_VIEW, z, y);
  const [topFront, topRear] = [spot(-0.836, 0.312), spot(0.917, 0.312)];
  const [cutFront, cutRear] = [spot(-0.832, 0.253), spot(0.914, 0.258)];
  const [lowFront, lowRear] = [spot(-0.815, 0.223), spot(0.908, 0.231)];
  const groove = line(SIDE_VIEW, cutFront, cutRear);
  const paint = body.of('paint');
  const dark = body.of('dark');
  for (const [sides, round] of [
    [
      [
        line(SIDE_VIEW, topFront, topRear),
        line(SIDE_VIEW, topRear, cutRear),
        groove,
        line(SIDE_VIEW, cutFront, topFront),
      ],
      [0, 0.004, 0.002, 0.002],
    ],
    [
      [
        groove,
        line(SIDE_VIEW, cutRear, lowRear),
        line(SIDE_VIEW, lowRear, lowFront),
        line(SIDE_VIEW, lowFront, cutFront),
      ],
      [0.002, 0.002, 0.004, 0.006],
    ],
  ] as const) {
    skin.panel(paint, dark, SIDE_VIEW, skin.loop(sides, round), [], 0.003);
  }
}
