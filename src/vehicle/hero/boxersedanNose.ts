// 水平對臥四門房車的車頭：水滴形的頭燈、水箱罩的網、保險桿裡的進氣口。右半邊。
import { Vector3 } from 'three';
import type { FrontOpenings } from './boxersedanBumpers';
import { NOSE_WALL, type BoxersedanLines } from './boxersedanLines';
import {
  dish,
  HALF_GAP_M,
  loft,
  oval,
  prisms,
  ring,
  sunkRim,
  turned,
  wireMesh,
} from './boxersedanParts';
import { boxersedanField } from './boxersedanShape';
import type { Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import { openEdge, Skin, type FlatKnot, type Loop, type ProfilePoint } from './panels';
import { pathOf, slab, sweep } from './parts';
import { FRONT_VIEW } from './surface';

export function buildBoxersedanNose(
  skin: Skin,
  lines: BoxersedanLines,
  openings: FrontOpenings,
  body: Buckets<HeroPart>,
  lampsOn: boolean,
): void {
  buildHeadlamp(skin, lines.headlamp, body, lampsOn);
  buildGrille(skin, openings, body);
  buildIntake(skin, openings, body);
}

/** 燈裡的一件東西：從正面看的中心與半寬；lowM 是切平的底。 */
interface LampSpot {
  readonly centre: FlatKnot;
  readonly half: FlatKnot;
  readonly lowM?: number;
}
/** 近燈的圓筒、主燈的反光碗、橘色燈泡、小圓燈。 */
const PROJECTOR: LampSpot = { centre: [0.4805, 0.6265], half: [0.0565, 0.0585] };
const MAIN: LampSpot = { centre: [0.6165, 0.632], half: [0.0635, 0.059], lowM: 0.5825 };
const AMBER: LampSpot = { centre: [0.556, 0.6935], half: [0.0215, 0.0195] };
const POSITION: LampSpot = { centre: [0.6675, 0.7005], half: [0.0245, 0.023] };
/** 燈殼的底離燈罩多深；反光碗再深多少。 */
const PLATE_DEPTH_M = 0.018;
const BOWL_DEPTH_M = 0.045;

/** 燈口的黑縫，和裡面一圈淺色的邊；燈罩的邊藏在這圈後面。 */
const LAMP_WALL: readonly ProfilePoint[] = [
  [0, PLATE_DEPTH_M, -90],
  [0, 0.004, -90],
];
const LAMP_RIM: readonly ProfilePoint[] = [
  [0.0068, PLATE_DEPTH_M, -60],
  [0.0055, 0.005, -50],
  [0.0045, 0.003, 0],
  [0.0025, 0.003, 0],
  [0.002, 0.006, 80],
];
const LENS_INSET_M = 0.0058;
/** 近燈口的亮圈 [外緣的幾成, 沉多深]。 */
const BARREL_LIP: readonly FlatKnot[] = [
  [1, 0.004],
  [0.985, -0.005],
  [0.945, -0.008],
  [0.89, -0.005],
  [0.86, 0.004],
];
/** 圓筒從亮圈走到深處的玻璃球 [往中間幾成, 往裡幾成]：先直直地往裡，再收成一個碗底。 */
const BARREL: readonly FlatKnot[] = [
  [0, 0],
  [0.08, 0.3],
  [0.22, 0.62],
  [0.45, 0.86],
  [0.72, 0.97],
  [1, 1],
];
/** 玻璃球的中心與外面那圈的半徑；由外往裡是亮圈、暗溝、球。 */
const EYE: Point = [0.476, 0.613, -1.95];
const EYE_RADIUS_M = 0.031;
const EYE_COLLAR: readonly FlatKnot[] = [
  [1, 0],
  [0.97, -0.006],
  [0.88, -0.007],
  [0.84, 0],
];
const EYE_SHADE: readonly FlatKnot[] = [
  [0.84, 0],
  [0.74, 0.006],
];
const EYE_BALL: readonly FlatKnot[] = [
  [0.74, 0.006],
  [0.68, -0.002],
  [0.5, -0.0085],
  [0.27, -0.012],
  [0, -0.013],
];
/** 主燈的碗口外面一圈細的亮邊。 */
const BOWL_LIP: readonly FlatKnot[] = [
  [1.05, 0.0005],
  [1.035, -0.0035],
  [1.005, -0.004],
  [0.985, 0.002],
  [0.98, 0.008],
];
/** 小燈的反光杯：外圈是光滑的，裡面是一格一格的小鏡子；中間的燈泡。 */
const CUP_LIP: readonly FlatKnot[] = [
  [1, 0.002],
  [0.96, -0.005],
  [0.88, -0.005],
  [0.85, 0],
];
const CUP: readonly FlatKnot[] = [
  [0.85, 0],
  [0.62, 0.009],
  [0.34, 0.013],
];
const BULB: readonly FlatKnot[] = [
  [0.42, 0.012],
  [0.38, 0.005],
  [0.2, 0.001],
  [0, 0],
];

function buildHeadlamp(
  skin: Skin,
  opening: Loop,
  body: Buckets<HeroPart>,
  lampsOn: boolean,
): void {
  const chrome = body.of('chrome');
  const lit = lampsOn ? 'headlight' : 'chrome';
  const inside = ({ centre, half, lowM }: LampSpot, share: number, count: number): Loop =>
    ring(
      skin,
      FRONT_VIEW,
      centre,
      oval(share * half[0], share * half[1], 0, count).map(([x, y]): FlatKnot => [
        x,
        Math.max(y, (lowM ?? 0) - centre[1]),
      ]),
    );
  skin.border(body.of('dark'), opening, LAMP_WALL);
  if (!skin.fine) {
    skin.fill(body.of('accent'), NOSE_WALL, opening, [], 0, PLATE_DEPTH_M);
    for (const spot of [PROJECTOR, MAIN]) {
      skin.fill(body.of(lit), FRONT_VIEW, inside(spot, 1, 12), [], 0.004, 0.006);
    }
    skin.fill(body.of('indicator'), FRONT_VIEW, inside(AMBER, 1, 8), [], 0, 0.006);
    return;
  }
  skin.border(chrome, opening, LAMP_RIM);
  skin.fill(body.of('lens'), NOSE_WALL, opening, [], LENS_INSET_M, 0.0035);
  const main = inside(MAIN, 1, 40);
  // 燈殼是銀色的漆，圓筒、碗和小燈的地方開洞。
  skin.fill(
    body.of('accent'),
    NOSE_WALL,
    opening,
    [main, inside(PROJECTOR, 0.88, 40), inside(AMBER, 0.88, 20), inside(POSITION, 0.88, 24)],
    [0.0068, 0, 0, 0, 0],
    PLATE_DEPTH_M,
  );

  buildProjector(sunkRim(inside(PROJECTOR, 1, 40), PLATE_DEPTH_M), body, lit);
  buildBowl(skin, sunkRim(main, PLATE_DEPTH_M), body, lit);
  for (const [spot, bulb] of [
    [AMBER, 'indicator'],
    [POSITION, 'headlight'],
  ] as const) {
    const cup = sunkRim(inside(spot, 1, 24), PLATE_DEPTH_M);
    dish(chrome, cup, OUTWARD, CUP_LIP);
    dish(chrome, cup, OUTWARD, CUP, true);
    dish(body.of(bulb), cup, OUTWARD, BULB);
  }
}

/** 燈口照著車角斜斜的，裡面的東西朝正前方；小燈略朝外。 */
const AHEAD = new Vector3(0, 0, -1);
const OUTWARD = new Vector3(0.22, 0.12, -0.97).normalize();

/** 近燈：口上一道亮圈，往裡一個深的圓筒，底下是玻璃球。 */
function buildProjector(
  rim: readonly Point[],
  body: Buckets<HeroPart>,
  lit: 'headlight' | 'chrome',
): void {
  const chrome = body.of('chrome');
  dish(chrome, rim, AHEAD, BARREL_LIP);
  const middle = [0, 1, 2].map((k) => rim.reduce((sum, p) => sum + p[k]!, 0) / rim.length) as [
    number,
    number,
    number,
  ];
  const [share, sunkM] = BARREL_LIP.at(-1)!;
  const [eyeX, eyeY, eyeZ] = EYE;
  const wall = [...rim, rim[0]!].map(([x, y, z]) => {
    const [dx, dy] = [share * (x - middle[0]), share * (y - middle[1])];
    const reach = EYE_RADIUS_M / Math.hypot(dx, dy);
    return {
      from: [middle[0] + dx, middle[1] + dy, middle[2] + share * (z - middle[2]) + sunkM],
      to: [eyeX + reach * dx, eyeY + reach * dy, eyeZ],
    } as const;
  });
  loft(
    chrome,
    BARREL.map(([inward, back]) =>
      wall.map(({ from, to }): Point => [
        from[0] + inward * (to[0] - from[0]),
        from[1] + inward * (to[1] - from[1]),
        from[2] + back * (to[2] - from[2]),
      ]),
    ),
    ([x, y]) => [eyeX - x, eyeY - y, -0.01],
  );
  const eye = circleAround(EYE, EYE_RADIUS_M, 32);
  dish(chrome, eye, AHEAD, EYE_COLLAR);
  dish(body.of('gloss'), eye, AHEAD, EYE_SHADE);
  dish(body.of(lit), eye, AHEAD, EYE_BALL);
}

/** 主燈：燈殼上凹進去的碗，整片直的稜，底是平的，中間一顆燈泡，口上一圈細的亮邊。 */
function buildBowl(
  skin: Skin,
  rim: readonly Point[],
  body: Buckets<HeroPart>,
  lit: 'headlight' | 'chrome',
): void {
  // 燈殼是照曲面的法線沉下去的，碗的中心也要跟著移，不然旁邊會空一塊。
  const front = skin.spot(FRONT_VIEW, ...MAIN.centre);
  const [x0, y0] = [front.x - PLATE_DEPTH_M * front.nx, front.y - PLATE_DEPTH_M * front.ny];
  const [halfX, halfY] = MAIN.half;
  const hollow = new Skin(
    (x, y, z) =>
      boxersedanField(x, y, z) +
      PLATE_DEPTH_M +
      BOWL_DEPTH_M * Math.max(1 - ((x - x0) / halfX) ** 2 - ((y - y0) / halfY) ** 2, 0),
    skin.grain,
  );
  const mouth = ring(
    hollow,
    FRONT_VIEW,
    [0, 0],
    rim.map(([x, y]): FlatKnot => [x, y]),
  );
  prisms(hollow, body.of(lit), turned(FRONT_VIEW), mouth, 0.0095, 0.0022, 0);
  dish(body.of('chrome'), rim, OUTWARD, BOWL_LIP);
  // 切平的地方，碗比燈殼深，中間補一片底。
  const lowM = Math.min(...rim.map(([, y]) => y)) + 0.003;
  const edge = rim.filter(([, y]) => y < lowM);
  loft(
    body.of('accent'),
    [edge, edge.map(([x, y]): Point => [x, y, hollow.spot(FRONT_VIEW, x, y).z + 0.004])],
    () => [0, 1, 0],
  );
  const { x, y, z } = hollow.spot(FRONT_VIEW, x0, y0);
  dish(body.of('chrome'), circleAround([x, y, z], 0.0125, 16), AHEAD, [
    [1, 0.002],
    [0.95, -0.02],
    [0.7, -0.026],
    [0, -0.028],
  ]);
}

/** 面朝車頭的一圈點（從外面看逆時針）。 */
function circleAround([x, y, z]: Point, radiusM: number, count: number): Point[] {
  return Array.from({ length: count }, (_, i): Point => {
    const angle = (-2 * Math.PI * i) / count;
    return [x + radiusM * Math.cos(angle), y + radiusM * Math.sin(angle), z];
  });
}

/** 開口的壁：接著保險桿折進去的邊，再往裡走。 */
const wall = (depthM: number): readonly ProfilePoint[] => [
  [-HALF_GAP_M, depthM, -90],
  [-HALF_GAP_M, 0.01, -90],
];
/** 水箱罩下緣與兩側的銀色細邊。 */
const SILVER: readonly ProfilePoint[] = [
  [0.001, 0.002, -80],
  [0.0005, -0.0005, -30],
  [-0.0035, 0.002, 20],
  [-0.004, 0.006, 80],
];
const GRILLE_DEPTH_M = 0.03;

function buildGrille(
  skin: Skin,
  { grille, grilleEdge }: FrontOpenings,
  body: Buckets<HeroPart>,
): void {
  const trim = body.of('trim');
  skin.border(trim, grille, wall(GRILLE_DEPTH_M + 0.02));
  if (skin.fine) {
    skin.fill(body.of('dark'), FRONT_VIEW, grille, [], -HALF_GAP_M, GRILLE_DEPTH_M + 0.02);
    wireMesh(skin, trim, FRONT_VIEW, grille, 0.0135, GRILLE_DEPTH_M);
    skin.border(body.of('chrome'), openEdge(grilleEdge), SILVER, true);
  } else {
    skin.fill(trim, FRONT_VIEW, grille, [], 0, GRILLE_DEPTH_M);
  }
}

/** 進氣口：上面一條深灰色的橫樑，後面是黑的，兩側各一個喇叭（一圈亮邊、一根支架）。 */
const HORN: Point = [0.277, 0.3825, -2.122];
function buildIntake(skin: Skin, { intake }: FrontOpenings, body: Buckets<HeroPart>): void {
  const dark = body.of('dark');
  const trim = body.of('trim');
  skin.border(body.of('paint'), intake, wall(0.03));
  skin.border(dark, intake, [
    [-HALF_GAP_M, 0.075, -90],
    [-HALF_GAP_M, 0.03, -90],
  ]);
  skin.fill(dark, FRONT_VIEW, intake, [], -HALF_GAP_M, 0.075);
  const beam = skin.rect(FRONT_VIEW, [0, 0.3655], [0.4285, 0.474], 0.004);
  skin.fill(trim, FRONT_VIEW, beam, [], 0, 0.014);
  if (!skin.fine) {
    return;
  }
  skin.border(trim, beam, [
    [0, 0.014, 90],
    [0, 0.06, 90],
  ]);
  const horn = circleAround(HORN, 0.024, 24);
  const ahead = new Vector3(0, 0, -1);
  dish(body.of('chrome'), horn, ahead, [
    [1, 0.004],
    [0.97, 0],
    [0.9, 0],
    [0.87, 0.004],
  ]);
  dish(trim, horn, ahead, [
    [0.87, 0.004],
    [0.5, 0.008],
    [0, 0.004],
  ]);
  const bracket = slab(0.004, 0.009, 0.0015, 1);
  sweep(
    body.of('chrome'),
    pathOf(
      [
        [HORN[0] + 0.026, HORN[1] - 0.003, HORN[2]],
        [0.352, HORN[1] + 0.001, HORN[2] + 0.004],
      ],
      [0, 1, 0],
    ),
    () => bracket,
    true,
  );
}
