// 四門渦輪房車的前後保險桿、下唇與側裙。右半邊；後下唇左邊多一個排氣管的缺口，左右分開做。
import { Matrix4 } from 'three';
import type { Bucket, Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import {
  type FlatKnot,
  HALF_GAP_M,
  type Loop,
  openEdge,
  type ProfilePoint,
  Skin,
  type SurfaceLine,
} from './panels';
import { loft, pathOf, slab, sweep } from './parts';
import { seam, shell } from './shell';
import { FRONT_VIEW, REAR_VIEW, SIDE_VIEW, type Chart, type SurfacePoint } from './surface';
import {
  frontLip,
  lipEdge,
  rearBand,
  rearBar,
  rearLipGroove,
  rearLipLow,
  rearLipTop,
  skirt,
} from './turbosedanAdds';
import { NOSE_WALL, TAIL_WALL, type TurbosedanLines } from './turbosedanLines';
import { frontFlare, GAP_M } from './turbosedanPanels';

/** 前保險桿上的圓形霧燈窩。 */
export const FOG = { xM: 0.6715, yM: 0.3975, radiusM: 0.069 } as const;
/** 後保險桿下面的凹槽多深；裡面黑色的長孔。 */
const SLOT_DEPTH_M = 0.024;
const SLOT_X_M = 0.419;
const SLOT_Y: FlatKnot = [0.411, 0.4285];

/** 開口周圍隆起的一圈邊。 */
export const RAISED_RIM: readonly ProfilePoint[] = [
  [0.0085, 0.0004, -30],
  [0.006, -0.002, -25],
  [0.0025, -0.0025, 20],
  [0, -0.0006, 75],
  [0, 0.004, 90],
];

/** 前保險桿上的開口：水箱罩、下面橫貫左右的進氣口。 */
export interface FrontOpenings {
  readonly grille: Loop;
  readonly intake: Loop;
}

type Tracer = (chart: Chart, ...knots: readonly (FlatKnot | SurfacePoint)[]) => SurfaceLine;
const tracer =
  (skin: Skin): Tracer =>
  (chart, ...knots) =>
    skin.trace(chart, knots);

export function buildFrontBumper(
  skin: Skin,
  lines: TurbosedanLines,
  body: Buckets<HeroPart>,
): FrontOpenings {
  const line = tracer(skin);
  const paint = body.of('paint');
  const centre = (y: number): SurfacePoint => skin.spot(FRONT_VIEW, 0, y);
  const [low, intakeLow, intakeTop, grilleLow, grilleTop] = [0.25, 0.284, 0.469, 0.533, 0.646].map(
    centre,
  ) as [SurfacePoint, SurfacePoint, SurfacePoint, SurfacePoint, SurfacePoint];
  const intake: SurfaceLine[] = [
    line(FRONT_VIEW, intakeLow, [0.333, 0.281], [0.643, 0.302]),
    line(FRONT_VIEW, [0.643, 0.302], [0.612, 0.333], [0.5925, 0.372], [0.5905, 0.403], [0.596, 0.44], [0.607, 0.4685]),
    line(FRONT_VIEW, [0.607, 0.4685], [0.367, 0.465], intakeTop),
  ];
  const grille: SurfaceLine[] = [
    line(FRONT_VIEW, grilleLow, [0.173, 0.535], [0.265, 0.541]),
    line(FRONT_VIEW, [0.265, 0.541], [0.29, 0.578], [0.317, 0.651]),
    line(FRONT_VIEW, [0.317, 0.651], [0.16, 0.6475], grilleTop),
  ];
  // 輪拱前面的散熱孔開到輪拱邊：外框沿著它的邊繞進來。
  const arch = lines.frontBumperTop.at(-1)!.at(-1)!;
  const ventTop = skin.spot(SIDE_VIEW, -1.597, 0.499);
  const ventLow = skin.spot(SIDE_VIEW, -1.6435, 0.317);
  const corner = skin.spot(SIDE_VIEW, -1.643, 0.264);
  const vent = line(
    SIDE_VIEW,
    ventTop,
    [-1.645, 0.4965],
    [-1.692, 0.473],
    [-1.722, 0.415],
    [-1.744, 0.342],
    [-1.733, 0.316],
    [-1.7, 0.3155],
    ventLow,
  );
  const outline = skin.loop(
    [
      ...lines.frontBumperTop,
      line(SIDE_VIEW, arch, ventTop),
      vent,
      line(SIDE_VIEW, ventLow, corner),
      line(NOSE_WALL, corner, [0.7, 0.263], [0.3, 0.257], low),
      line(FRONT_VIEW, low, intakeLow),
      ...intake,
      line(FRONT_VIEW, intakeTop, grilleLow),
      ...grille,
      line(FRONT_VIEW, grilleTop, centre(0.676)),
    ],
    [0, 0.012, 0.012, 0, 0, 0.004, 0.004, 0.004, 0, 0, 0, 0.01, 0.012, 0, 0, 0.014, 0.012, 0],
  );
  const fog = skin.disc(FRONT_VIEW, FOG.xM, FOG.yM, FOG.radiusM);
  shell(skin, paint, NOSE_WALL, outline, [fog], []);
  seam(skin, body.of('dark'), outline, ({ x, y }) => y > (x > 0.35 ? 0.54 : 0.66));
  buildSideVent(skin, vent, body);
  buildFrontLip(new Skin(frontLip, skin.grain), body);

  const closed = (sides: readonly SurfaceLine[], top: SurfacePoint, bottom: SurfacePoint): Loop =>
    skin.loop([...sides, line(FRONT_VIEW, top, bottom)], [0, 0.01, 0.012, 0]);
  return {
    grille: closed(grille, grilleTop, grilleLow),
    intake: closed(intake, intakeTop, intakeLow),
  };
}

/** 輪拱前面的散熱孔：淺淺凹進去的烤漆面，三片葉片的外緣和外皮齊平。 */
function buildSideVent(skin: Skin, frame: SurfaceLine, body: Buckets<HeroPart>): void {
  const paint = body.of('paint');
  const back = skin.trace(SIDE_VIEW, [frame.at(-1)!, [-1.632, 0.41], frame[0]!]);
  const loop = skin.loop([frame, back], 0);
  const depthM = 0.018;
  skin.border(paint, loop, [
    [-HALF_GAP_M, depthM, -90],
    [-HALF_GAP_M, 0.01, -90],
  ]);
  skin.fill(paint, SIDE_VIEW, loop, [], -HALF_GAP_M, depthM);
  if (skin.fine) {
    skin.border(paint, openEdge(frame), RAISED_RIM, true);
  }
  const blade = slab(0.02, 0.004, 0.0015, skin.fine ? 1 : 0);
  for (const [rearZ, frontZ, y] of [
    [-1.62, -1.713, 0.438],
    [-1.632, -1.738, 0.38],
    [-1.638, -1.745, 0.324],
  ] as const) {
    const path = [0, 0.5, 1].map((t): Point => {
      const p = skin.spot(SIDE_VIEW, rearZ + (frontZ - rearZ) * t, y);
      return [p.x - 0.0095, p.y, p.z];
    });
    sweep(paint, pathOf(path, [0.25, 0.97, 0]), () => blade, true);
  }
}

/** 前下唇：整圈往前伸的一片；外側有一道槽，靠中間那一頭斜斜地浮出來，外面那頭是黑的洞。 */
function buildFrontLip(skin: Skin, body: Buckets<HeroPart>): void {
  const line = tracer(skin);
  const paint = body.of('paint');
  const dark = body.of('dark');
  const end = [
    [-1.64, 0.297],
    [-1.64, 0.174],
  ] as const;
  const top = line(NOSE_WALL, [0, 0.2845], [0.31, 0.2845], [0.4, 0.292], skin.spot(SIDE_VIEW, ...end[0]));
  const low = line(
    NOSE_WALL,
    [0, 0.203],
    [0.3, 0.201],
    [0.45, 0.189],
    [0.8, 0.181],
    skin.spot(SIDE_VIEW, ...end[1]),
  );
  const outline = skin.loop(
    [top, line(SIDE_VIEW, ...end), low, line(FRONT_VIEW, low[0]!, top[0]!)],
    0,
  );
  const [tip, lowEnd, topEnd, innerTop] = [
    [0.478, 0.208],
    [0.712, 0.2145],
    [0.717, 0.259],
    [0.487, 0.255],
  ] as const satisfies readonly FlatKnot[];
  const slot = skin.loop(
    [
      line(FRONT_VIEW, tip, lowEnd),
      line(FRONT_VIEW, lowEnd, topEnd),
      line(FRONT_VIEW, topEnd, innerTop),
      line(FRONT_VIEW, innerTop, tip),
    ],
    [0.002, 0.012, 0.01, 0.002],
  );
  // 稜線兩邊各一條摺線，格子才會順著它走。
  const ridge = [-0.004, 0.004].map((aside) =>
    line(
      NOSE_WALL,
      ...[0, 0.1, 0.18, 0.25, 0.3, 0.35, 0.4, 0.46, 0.55, 0.65, 0.74, 0.8].map((x) =>
        skin.spot(FRONT_VIEW, x, lipEdge(x * x) + aside),
      ),
    ),
  );
  shell(skin, paint, NOSE_WALL, outline, [slot], ridge);
  skin.recess(dark, FRONT_VIEW, slot, 0.005, 0.045);
  if (skin.fine) {
    // 槽底的斜坡，以及靠中間、慢慢浮到表面的那一片。
    const holeX = 0.6;
    const at = ([x, y]: FlatKnot, depthM: number): Point => [
      x,
      y,
      skin.spot(FRONT_VIEW, x, y).z + depthM,
    ];
    const hole: FlatKnot = [holeX, 0.238];
    const start = at(tip, 0.004);
    loft(
      paint,
      [
        [start, at([holeX, 0.2113], 0.004), at(lowEnd, 0.004)],
        [at([0.482, 0.212], 0.005), at(hole, 0.036), at([0.714, 0.2385], 0.036)],
      ],
      () => [0, 1, -1],
    );
    loft(
      paint,
      [
        [start, at(innerTop, 0.004)],
        [at(hole, 0.036), at([holeX, 0.257], 0.036)],
      ],
      () => [0.3, 0, -1],
    );
  }
}

/** 後保險桿的皮與它下面的凹槽。 */
export function buildRearBumper(skin: Skin, lines: TurbosedanLines, body: Buckets<HeroPart>): void {
  const line = tracer(skin);
  const paint = body.of('paint');
  const dark = body.of('dark');
  const arch = lines.rearBumperTop[1]!.at(-1)!;
  const side = skin.spot(SIDE_VIEW, 1.545, 0.368);
  const slotEnd = skin.spot(REAR_VIEW, 0.596, 0.396);
  const slotCentre = skin.spot(REAR_VIEW, 0, 0.446);
  const outline = skin.loop(
    [
      ...lines.rearBumperTop,
      line(SIDE_VIEW, arch, [1.452, 0.568], [1.5, 0.535], [1.542, 0.49], [1.562, 0.435], [1.557, 0.395], side),
      line(TAIL_WALL, side, ...[1.72, 1.9].map((z): FlatKnot => [
        TAIL_WALL.flat(0.83, 0.38, z)[0],
        rearLipTop(z) - 0.011,
      ]), slotEnd),
      line(REAR_VIEW, slotEnd, [0.58, 0.427], [0.54, 0.4385], [0.3, 0.444], slotCentre),
      line(REAR_VIEW, slotCentre, skin.spot(REAR_VIEW, 0, 0.634)),
    ],
    [0, 0.008, 0.004, 0, 0.004, 0],
  );
  // 肩上的圓角：反光在這五公分裡轉過來。
  const shoulder = [0.618, 0.602, 0.588, 0.572].map((y) =>
    line(TAIL_WALL, [0, y], around(...TURN, y), ...[1.95, 1.8, 1.65, 1.5].map((z) => around(0.86, z, y))),
  );
  shell(skin, paint, TAIL_WALL, outline, [], shoulder);
  seam(skin, dark, outline, ({ y }) => y > 0.592);

  // 凹槽：上緣往裡折，裡面一片烤漆的底，中間黑色的長孔有三根隔片。
  const pocket = skin.rect(REAR_VIEW, [0, 0.61], [0.385, 0.445], 0);
  const slot = skin.rect(REAR_VIEW, [0, SLOT_X_M], SLOT_Y, 0.004);
  skin.border(paint, skin.rect(REAR_VIEW, [0, 0.585], [0.385, 0.4445], 0.02), [
    [0, SLOT_DEPTH_M + 0.004, -90],
    [0, 0.01, -90],
  ]);
  skin.fill(paint, REAR_VIEW, pocket, [slot], 0, SLOT_DEPTH_M);
  skin.recess(dark, REAR_VIEW, slot, SLOT_DEPTH_M, SLOT_DEPTH_M + 0.05);
  if (skin.fine) {
    const rib = slab(0.008, 0.02, 0.002, 1);
    for (const x of [0, 0.2]) {
      const at = (y: number): Point => [x, y, skin.spot(REAR_VIEW, x, y).z - SLOT_DEPTH_M - 0.018];
      if (x > 0) {
        sweep(paint, pathOf([at(SLOT_Y[0]), at(SLOT_Y[1])], [0, 0, 1]), () => rib);
      } else {
        halfRib(paint, at(SLOT_Y[0]), at(SLOT_Y[1]));
      }
    }
  }
}

/** 中線上的隔片只做右半。 */
function halfRib(paint: Bucket, low: Point, high: Point): void {
  const [y0, y1, z] = [low[1], high[1], low[2] + 0.02];
  paint.flat([0, y0, z], [0.004, y0, z], [0.004, y1, z], [0, y1, z]);
  paint.flat([0.004, y0, z], [0.004, y0, z - 0.02], [0.004, y1, z - 0.02], [0.004, y1, z]);
}

/** 後下唇：右邊完整，左邊讓開排氣管。 */
export function buildRearLip(skin: Skin, body: Buckets<HeroPart>): void {
  body.mirrored(() => buildRearBand(new Skin(rearBand, skin.grain), body));
  const bar = new Skin(rearBar, skin.grain);
  buildRearBar(bar, body, false);
  body.moved(new Matrix4().makeScale(-1, 1, 1), () => buildRearBar(bar, body, true));
}

/** 側面那一段的點（車外大概的 x、z）在繞過車角的圖表上的位置。 */
const around = (xM: number, zM: number, yM: number): FlatKnot => [
  TAIL_WALL.flat(xM, yM, zM)[0],
  yM,
];
/** 車尾左右兩端開始轉彎的地方。 */
const TURN: FlatKnot = [0.72, 2.05];

/** 跟著某個高度繞過整個車尾的摺線：反光在那裡轉，格子要順著它走。 */
const lipFold = (skin: Skin, height: (z: number) => number, byM: number): SurfaceLine =>
  skin.trace(TAIL_WALL, [
    [0, height(2.1) + byM],
    around(...TURN, height(2.05) + byM),
    ...[1.95, 1.85, 1.75, 1.67].map((z) => around(0.845, z, height(z) + byM)),
    skin.spot(SIDE_VIEW, 1.584, height(1.584) + byM),
  ]);
/** 下緣往車底翻的那一段：開始、中間、快到底各一條；低細節只留中間那條。 */
const lipRoll = (skin: Skin): SurfaceLine[] =>
  (skin.fine ? [0.044, 0.026, 0.012] : [0.026]).map((byM) => lipFold(skin, rearLipLow, byM));

/** 帶子和下面那塊的分界：平平地繞過車角，到車輪前斜斜地收到下緣。兩件各自照自己的曲面走。 */
function lipGroove(skin: Skin): readonly [along: SurfaceLine, end: SurfaceLine] {
  const line = tracer(skin);
  const corner = skin.spot(TAIL_WALL, ...around(0.845, 1.84, 0.3625));
  return [
    line(
      TAIL_WALL,
      [0, rearLipGroove(2.1)],
      around(...TURN, rearLipGroove(2.05)),
      around(0.83, 1.95, rearLipGroove(1.95)),
      corner,
    ),
    line(
      TAIL_WALL,
      corner,
      around(0.85, 1.782, 0.34),
      around(0.85, 1.725, 0.3),
      around(0.85, 1.655, rearLipLow(1.655)),
    ),
  ];
}

function buildRearBand(skin: Skin, body: Buckets<HeroPart>): void {
  const line = tracer(skin);
  const side = (z: number): number => (z > 1.9 ? 0.82 : 0.845);
  const top = line(
    TAIL_WALL,
    [0, 0.42],
    around(...TURN, 0.42),
    ...[1.95, 1.75].map((z) => around(side(z), z, rearLipTop(z) + 0.015)),
    skin.spot(SIDE_VIEW, 1.562, 0.386),
  );
  const archLow = skin.spot(SIDE_VIEW, 1.583, rearLipLow(1.583));
  const [along, end] = lipGroove(skin);
  const outline = skin.loop(
    [
      top,
      line(SIDE_VIEW, top.at(-1)!, [1.573, 0.32], archLow),
      line(SIDE_VIEW, archLow, end.at(-1)!),
      end,
      along,
      line(REAR_VIEW, along[0]!, top[0]!),
    ],
    [0, 0, 0.02, 0, 0.022, 0],
  );
  const crest = (skin.fine ? [-0.007, 0.002] : [-0.002]).map((byM) => lipFold(skin, rearLipTop, byM));
  shell(skin, body.of('paint'), TAIL_WALL, outline, [], [...crest, ...lipRoll(skin)]);
}

function buildRearBar(skin: Skin, body: Buckets<HeroPart>, notched: boolean): void {
  const line = tracer(skin);
  const [along, end] = lipGroove(skin);
  const lowEnd = end.at(-1)!;
  const centre = skin.spot(REAR_VIEW, 0, rearLipLow(2.1));
  const outer = [
    around(...TURN, rearLipLow(2.05)),
    ...[1.95, 1.85, 1.75].map((z) => around(0.84, z, rearLipLow(z))),
  ];
  /** 排氣管的缺口。 */
  const [inner, exit] = [0.438, 0.652].map((x) => skin.spot(REAR_VIEW, x, rearLipLow(2.1))) as [
    SurfacePoint,
    SurfacePoint,
  ];
  const low = notched
    ? [
        line(REAR_VIEW, centre, inner),
        line(REAR_VIEW, inner, [0.4405, 0.335], [0.456, 0.357], [0.5, 0.362], [0.57, 0.3595], [0.614, 0.342], exit),
        line(TAIL_WALL, exit, ...outer, lowEnd),
      ]
    : [line(TAIL_WALL, centre, ...outer, lowEnd)];
  const outline = skin.loop(
    [along, end, ...low.reverse(), line(REAR_VIEW, centre, along[0]!)],
    [0, 0.022, 0.006, ...(notched ? [0.008, 0.008] : []), 0],
  );
  shell(skin, body.of('paint'), TAIL_WALL, outline, [], lipRoll(skin));
  // 溝底：分界線那一段，不含排氣管的缺口。
  seam(skin, body.of('dark'), outline, ({ x, y, z }) => x > 1e-4 && y > (z > 2 ? 0.368 : rearLipLow(z) + 0.012));
}

/** 側裙：上面一片往外斜，下面嵌一根桿子，中間一道溝。 */
export function buildSkirt(body0: Skin, lines: TurbosedanLines, body: Buckets<HeroPart>): void {
  const skin = new Skin(skirt, body0.grain);
  const line = tracer(skin);
  const spot = (z: number, y: number): SurfacePoint => skin.spot(SIDE_VIEW, z, y);
  const top = lines.skirtTop.map((side) => side.map((p) => spot(p.z, p.y)));
  const [head, foot] = [spot(-0.906, 0.383), spot(0.888, 0.3)];
  const [frontLow, rearLow] = [spot(-0.878, 0.169), spot(0.872, 0.178)];
  const [barFront, barRear] = [spot(-0.733, 0.169), spot(0.79, 0.175)];
  const groove = [
    line(SIDE_VIEW, barFront, [-0.71, 0.192], [-0.686, 0.2085], [-0.64, 0.218]),
    line(SIDE_VIEW, [-0.64, 0.218], [0, 0.2215], [0.63, 0.228]),
    line(SIDE_VIEW, [0.63, 0.228], [0.714, 0.2135], [0.76, 0.194], barRear),
  ];
  const paint = body.of('paint');
  const dark = body.of('dark');
  // 上緣底下凹進去的圓角，以及前輪眉落到側裙上的那一段。
  const cove = [0.009, 0.02].map((belowM) =>
    line(SIDE_VIEW, ...([[-0.75, 0.301], [-0.3, 0.3055], [0.276, 0.309], [0.6, 0.31], [0.77, 0.308]] as const).map(
      ([z, y]): FlatKnot => [z, y - belowM],
    )),
  );
  skin.panel(
    paint,
    dark,
    SIDE_VIEW,
    skin.loop(
      [
        ...top,
        line(SIDE_VIEW, foot, [0.884, 0.24], rearLow),
        line(SIDE_VIEW, rearLow, barRear),
        ...[...groove].reverse(),
        line(SIDE_VIEW, barFront, frontLow),
        line(SIDE_VIEW, frontLow, [-0.89, 0.24], [-0.899, 0.31], head),
      ],
      [0, 0.004, 0, 0, 0.01, 0.006, 0, 0, 0.006, 0.01],
    ),
    [],
    GAP_M,
    [...cove, ...frontFlare(skin)],
  );
  skin.panel(
    paint,
    dark,
    SIDE_VIEW,
    skin.loop([...groove, line(SIDE_VIEW, barRear, [0, 0.178], barFront)], [0.006, 0, 0, 0.006]),
    [],
    GAP_M,
  );
}
