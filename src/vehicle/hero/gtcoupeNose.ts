// 雙門四驅跑車的車頭：前保險桿（輪子前面那道直的刻痕、下緣翻出來的檯面）、水箱罩、進氣口、方向燈、煞車導風口、頭燈、兩層的前下巴。右半邊。
import { CatmullRomCurve3, Vector3 } from 'three';
import type { Bucket, Buckets, Point } from './bucket';
import { dish, oval, ring, sunkRim } from './dishes';
import type { HeroPart } from './finish';
import { lamp, SHALLOW_PRISMS } from './fittings';
import { cutPanel, mesh, scoop, stepRows } from './gtcoupeParts';
import { GAP_M, type GtcoupeLines } from './gtcoupeLines';
import { CHIN_LEDGE, chinField, LAMP_VIEW, NOSE_WALL } from './gtcoupeNoseLines';
import { gtcoupeField } from './gtcoupeShape';
import { COARSE_GRAIN, SATIN_GRAIN, Skin, type FlatKnot, type Loop, type SurfaceLine } from './panels';
import { pathOf, section, sweep } from './parts';
import { fairCurve, FRONT_VIEW, ramp, SIDE_VIEW, softMax, type Field } from './surface';

/** 刻痕：每個高度的前緣與後緣（z），中間是一片斜面；後面那塊低一階，再慢慢回到輪拱的邊上。 */
const strakeFront = fairCurve(
  [
    [0.31, -1.872],
    [0.35, -1.86],
    [0.4, -1.838],
    [0.44, -1.819],
    [0.48, -1.796],
  ],
  0.04,
);
const strakeBack = fairCurve(
  [
    [0.31, -1.828],
    [0.35, -1.809],
    [0.4, -1.789],
    [0.44, -1.774],
    [0.48, -1.757],
  ],
  0.04,
);
/** 多深、上緣的高度與寬；下面一直到保險桿翻出來的檯面。 */
const STRAKE = { deepM: 0.016, topYM: 0.488, edgeM: 0.009 } as const;
/** 那個高度的輪拱邊。 */
const archAt = (y: number): number => -1.712 + 0.36 * Math.max(y - 0.33, 0) ** 1.35;

const strakeField: Field = (x, y, z) => {
  const field = chinField(x, y, z);
  const { highYM, outYM } = CHIN_LEDGE;
  if (z > -1.6 || z < -1.9 || y < outYM || y > STRAKE.topYM) {
    return field;
  }
  const [front, back] = [strakeFront(y), strakeBack(y)];
  const slope = (z - front) / (back - front);
  const step = softMax(0, slope, 0.12) - softMax(0, slope - 1, 0.12);
  const rest = Math.max((archAt(y) - z) / (archAt(y) - back), 0);
  return (
    field +
    STRAKE.deepM *
      Math.min(step, rest) *
      ramp((y - outYM) / (highYM - outYM)) *
      ramp((STRAKE.topYM - y) / STRAKE.edgeM)
  );
};

/** 刻痕與檯面的稜：三角形沿著它們排，折線才利。 */
function noseFolds(nose: Skin): SurfaceLine[] {
  const heights = [0.29, 0.32, 0.35, 0.39, 0.43, 0.473];
  const upright = [strakeFront, strakeBack].flatMap((edge) =>
    [-0.003, 0.003].map((off) =>
      nose.trace(
        SIDE_VIEW,
        heights.map((y): FlatKnot => [edge(y) + off, y]),
      ),
    ),
  );
  const { topYM, edgeM } = STRAKE;
  const top = stepRows(topYM, edgeM).map((y) =>
    nose.trace(SIDE_VIEW, [
      [strakeFront(Math.min(y, 0.48)) + 0.006, y],
      [-1.75, y],
      [archAt(y) - 0.004, y],
    ]),
  );
  const [from] = NOSE_WALL.flat(0.858, 0.27, -1.715);
  const [to] = NOSE_WALL.flat(0.372, 0.27, -2.15);
  const ledge = [CHIN_LEDGE.highYM, CHIN_LEDGE.outYM].flatMap((y) =>
    [0.003, -0.003].map((off) =>
      nose.trace(
        NOSE_WALL,
        [0, 0.2, 0.4, 0.6, 0.8, 1].map((t): FlatKnot => [from + (to - from) * t, y + off]),
      ),
    ),
  );
  return [...upright, ...top, ...ledge];
}

/** 口子的折邊、往後挖多深。 */
const LIP_M = 0.006;
const GRILLE_DEPTH_M = 0.055;
const INTAKE_DEPTH_M = 0.06;

export function buildGtcoupeNose(
  skin: Skin,
  lines: GtcoupeLines,
  body: Buckets<HeroPart>,
  lampsOn: boolean,
): void {
  const { fine } = skin;
  const paint = body.of('paint');
  const dark = body.of('dark');
  const trim = body.of('trim');
  const nose = new Skin(fine ? strakeField : chinField, skin.grain);
  cutPanel(
    nose,
    paint,
    dark,
    NOSE_WALL,
    lines.frontBumper,
    [
      { loop: lines.indicator, edge: LIP_M },
      { loop: lines.duct, edge: LIP_M },
    ],
    GAP_M,
    lines.cuts,
    fine ? noseFolds(nose) : [],
  );

  // 水箱罩、進氣口：漆面的四壁，裡面是黑的網。
  const { returnM } = lines.cuts;
  const satin = fine ? new Skin(gtcoupeField, SATIN_GRAIN) : skin;
  for (const [opening, deepM] of [
    [lines.grille, GRILLE_DEPTH_M],
    [lines.intake, INTAKE_DEPTH_M],
  ] as const) {
    const back = scoop(satin, gtcoupeField, paint, dark, opening, GAP_M, returnM, () => deepM);
    if (fine) {
      mesh(trim, opening, (x, y) => back.spot(FRONT_VIEW, x, y).z - 0.006, 0.019, 0.0045);
    }
  }
  // 煞車導風口：從靠中線那一側斜斜挖進去，外側是網。
  const [ductIn, ductOut] = [0.402, 0.488];
  const duct = scoop(skin, gtcoupeField, paint, paint, lines.duct, GAP_M, LIP_M, (x) =>
    0.007 + 0.036 * ramp((x - ductIn) / (ductOut - ductIn)),
  );
  const ductMesh = duct.rect(FRONT_VIEW, [ductOut - 0.006, 0.711], [0.2995, 0.3885], 0.012);
  duct.fill(dark, FRONT_VIEW, ductMesh, [], 0, -0.002);
  if (fine) {
    mesh(trim, ductMesh, (x, y) => duct.spot(FRONT_VIEW, x, y).z - 0.008, 0.016, 0.004);
  }
  // 方向燈：凹槽的開口朝中線，透明的燈靠外側，幾乎和保險桿一樣平。
  scoop(skin, gtcoupeField, paint, paint, lines.indicator, GAP_M, LIP_M, (x) =>
    0.007 + 0.014 * ramp((x - 0.574) / 0.026),
  );
  const cover = new Skin((x, y, z) => gtcoupeField(x, y, z - 0.004), skin.grain);
  lamp(
    cover,
    body,
    FRONT_VIEW,
    cover.rect(FRONT_VIEW, [0.6, 0.7015], [0.4425, 0.5205], 0.012),
    [{ part: lampsOn ? 'headlight' : 'chrome', across: [0.605, 0.6985], up: [0.446, 0.517] }],
    SHALLOW_PRISMS,
  );

  buildHeadlamp(skin, lines, body, lampsOn);
  buildLip(skin, body);
}

/** 頭燈裡面的三顆，由內而外（遠光、近光、示寬燈）：從正面看的中心與半寬；燈面後仰，所以往上靠中線斜。 */
const BOWLS = [
  { centre: [0.514, 0.66], half: [0.063, 0.047], slant: 0.31 },
  { centre: [0.669, 0.671], half: [0.045, 0.053], slant: 0.3 },
  { centre: [0.7405, 0.6755], half: [0.0175, 0.045], slant: 0.36 },
] as const;
/** 示寬燈裡面的玻璃球：偏下、偏內，所以亮的碗邊看起來是月牙。 */
const BALL_AT = { centre: [0.737, 0.6605], half: [0.0105, 0.027], slant: 0.36 } as const;
/** 黑色的內框比燈罩深多少。 */
const MASK_M = 0.02;

/** 反光碗的斷面：直筒、一格一格的小鏡子、中間小小的燈泡；示寬燈是淺碗加一顆球，球底下一圈黑縫。 */
const BARREL: readonly FlatKnot[] = [
  [1, 0],
  [0.9, 0.026],
];
const MIRRORS: readonly FlatKnot[] = [
  [0.9, 0.026],
  [0.76, 0.043],
  [0.6, 0.054],
  [0.42, 0.061],
  [0.24, 0.064],
  [0.07, 0.065],
];
const BULB: readonly FlatKnot[] = [
  [0.07, 0.065],
  [0.07, 0.054],
  [0.07, 0.054],
  [0, 0.053],
];
const CUP: readonly FlatKnot[] = [
  [1, 0],
  [0.92, 0.009],
  [0.7, 0.017],
  [0, 0.021],
];
const SEAT: readonly FlatKnot[] = [
  [1.2, 0.013],
  [0.98, 0.0135],
];
const BALL: readonly FlatKnot[] = [
  [1, 0.0135],
  [0.86, 0.004],
  [0.55, -0.002],
  [0, -0.004],
];

function buildHeadlamp(
  skin: Skin,
  lines: GtcoupeLines,
  body: Buckets<HeroPart>,
  lampsOn: boolean,
): void {
  const { lamp: opening } = lines;
  const dark = body.of('dark');
  const rimOf = ({ centre, half, slant }: (typeof BOWLS)[number] | typeof BALL_AT, count: number): Loop =>
    ring(
      skin,
      FRONT_VIEW,
      centre,
      oval(half[0], half[1], 0.2, count).map(([a, b]): FlatKnot => [a - slant * b, b]),
    );
  const bowls = BOWLS.map((bowl) => rimOf(bowl, skin.fine ? 28 : 8));
  // 碗的軸：朝前、略朝外。
  const axis = new Vector3(0.3, 0.12, -0.95).normalize();
  if (!skin.fine) {
    skin.fill(dark, LAMP_VIEW, opening, [], 0, 0.012);
    for (const bowl of bowls) {
      skin.fill(body.of('headlight'), LAMP_VIEW, bowl, [], 0, 0.002);
    }
    return;
  }
  // 口子上一圈黑膠條，裡面是黑的內框，三個洞各裝一顆碗。
  skin.border(body.of('trim'), opening, [
    [0.006, MASK_M, -90],
    [0.006, 0.003, -90],
    [0.006, 0.003, 0],
    [0, 0.003, 0],
  ]);
  const rough = new Skin(gtcoupeField, COARSE_GRAIN);
  rough.fill(dark, LAMP_VIEW, opening, bowls, [0.006, 0, 0, 0], MASK_M);
  const chrome = body.of('chrome');
  bowls.forEach((bowl, i) => {
    const rim = sunkRim(bowl, MASK_M);
    if (i === 2) {
      dish(chrome, rim, axis, CUP);
      return;
    }
    dish(chrome, rim, axis, BARREL);
    // 開近光時外側那顆整碗亮，內側的遠光只有燈泡亮。
    dish(lampsOn && i === 1 ? body.of('headlight') : chrome, rim, axis, MIRRORS, 0.0035);
    dish(body.of('headlight'), rim, axis, BULB);
  });
  const ball = sunkRim(rimOf(BALL_AT, 20), MASK_M);
  dish(dark, ball, axis, SEAT);
  dish(body.of(lampsOn ? 'headlight' : 'chrome'), ball, axis, BALL);
  skin.fill(body.of('lens'), LAMP_VIEW, opening, [], 0.001, 0.0012);
}

/** 前下巴由中線往外：上緣（在保險桿的下緣裡面 7 公釐）、下緣，兩條線的站一一對應：[x, z]。 */
const LIP_TOP: readonly FlatKnot[] = [
  [0, -2.201],
  [0.15, -2.191],
  [0.3, -2.162],
  [0.402, -2.146],
  [0.52, -2.105],
  [0.6, -2.07],
  [0.682, -2.029],
  [0.755, -1.982],
  [0.803, -1.936],
  [0.844, -1.865],
  [0.861, -1.792],
  [0.861, -1.695],
];
const LIP_LOW: readonly FlatKnot[] = [
  [0, -2.212],
  [0.15, -2.21],
  [0.3, -2.2],
  [0.41, -2.18],
  [0.515, -2.147],
  [0.61, -2.105],
  [0.695, -2.056],
  [0.745, -2.004],
  [0.773, -1.93],
  [0.797, -1.86],
  [0.82, -1.793],
  [0.851, -1.69],
];
/** 下層平板的外緣。 */
const BLADE: readonly Point[] = [
  [0, 0.143, -2.2267],
  [0.13, 0.143, -2.2262],
  [0.35, 0.143, -2.2105],
  [0.52, 0.143, -2.1625],
  [0.665, 0.143, -2.0934],
  [0.752, 0.143, -2.012],
  [0.8, 0.143, -1.891],
  [0.84, 0.143, -1.7824],
  [0.866, 0.143, -1.69],
];
/** 上緣、上層的底、左右兩道縫（從第幾站到第幾站）、縫多深。 */
const LIP_Y = { top: 0.252, low: 0.166 } as const;
const SLOT_STATIONS = [3, 6] as const;
const SLOT_DEPTH_M = 0.09;

/** 兩層的黑色下巴：上面一圈直的牆，左右各開一道長縫；下面是平的刀片。 */
function buildLip(skin: Skin, body: Buckets<HeroPart>): void {
  const trim = body.of('trim');
  const dark = body.of('dark');
  const parts = skin.fine ? 3 : 1;
  const curve = (knots: readonly FlatKnot[], y: number): Point[] =>
    new CatmullRomCurve3(knots.map(([x, z]) => new Vector3(x, y, z)))
      .getPoints(parts * (knots.length - 1))
      .map((p) => p.toArray());
  const top = curve(LIP_TOP, LIP_Y.top);
  const low = curve(LIP_LOW, LIP_Y.low);
  const [from, to] = SLOT_STATIONS.map((i) => i * parts) as [number, number];
  ribbon(trim, low.slice(0, from + 1), top.slice(0, from + 1));
  ribbon(trim, low.slice(to), top.slice(to));
  // 縫：往後挖一個黑盒子，底是下層的平板。
  const back = (points: readonly Point[]): Point[] =>
    points.slice(from, to + 1).map(([x, y, z]) => [x - 0.02, y, z + SLOT_DEPTH_M]);
  const [topIn, lowIn] = [back(top), back(low)];
  ribbon(dark, lowIn, topIn);
  ribbon(dark, topIn, top.slice(from, to + 1));
  ribbon(trim, low.slice(from, to + 1), lowIn);
  dark.flat(low[from]!, top[from]!, topIn[0]!, lowIn[0]!);
  dark.flat(low[to]!, lowIn.at(-1)!, topIn.at(-1)!, top[to]!);
  // 刀片：上下兩片，中間一道細縫。
  const round = skin.fine ? 0.003 : 0;
  const layer = (lowM: number, highM: number, edgeM: number): ReturnType<typeof section> =>
    section(
      [
        [-0.075, lowM],
        [edgeM, lowM, round],
        [edgeM, highM, round],
        [-0.075, highM],
      ],
      false,
      2,
    );
  const path = pathOf(
    new CatmullRomCurve3(BLADE.map((p) => new Vector3(...p)))
      .getPoints(skin.fine ? 28 : 8)
      .map((p) => p.toArray()),
    [0, 1, 0],
  );
  const lower = layer(0, 0.011, 0);
  const upper = layer(0.014, 0.0245, -0.004);
  sweep(trim, path, () => lower);
  sweep(trim, path, () => upper);
}

/** 兩條線之間的一條帶子；從外面看，low 在下、由中線往外走。 */
function ribbon(bucket: Bucket, low: readonly Point[], top: readonly Point[]): void {
  const rows = low.map((p, i) => {
    const q = top[i]!;
    const [a, b] = [low[Math.max(i - 1, 0)]!, low[Math.min(i + 1, low.length - 1)]!];
    const ahead = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const { x, y, z } = new Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).cross(ahead);
    return [bucket.vertex(...p, x, y, z), bucket.vertex(...q, x, y, z)] as const;
  });
  for (let i = 0; i + 1 < rows.length; i += 1) {
    const [p, q] = rows[i]!;
    const [r, s] = rows[i + 1]!;
    bucket.quad(p, q, s, r);
  }
}
