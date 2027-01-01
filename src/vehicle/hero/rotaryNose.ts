// 雙座轉子跑車的車頭：前保險桿與它的開口、複合燈、黑色的下巴。右半邊；只有下巴是左右一整條。
import { CatmullRomCurve3, Vector3 } from 'three';
import type { Buckets, Point } from './bucket';
import { dish, oval, ring, sunkRim } from './dishes';
import type { HeroPart } from './finish';
import { cutPanel } from './gtcoupeParts';
import { Skin, type FlatKnot, type Loop } from './panels';
import { loft, pathOf, slab, sweep } from './parts';
import { GAP_M, NOSE_WRAP, type RotaryLines } from './rotaryLines';
import { LAMP_VIEW, rotaryBumperField, rotaryNoseLines } from './rotaryNoseLines';
import { onto, throat } from './rotaryParts';
import { ramp } from './surface';

/** 開口的折邊折進去多深，後面接著口子的四壁。 */
const EDGE_M = 0.004;

export function buildRotaryNose(skin: Skin, lines: RotaryLines, body: Buckets<HeroPart>, lampsOn: boolean): void {
  const cover = new Skin(rotaryBumperField, skin.grain);
  const { lamp, mouth, intake } = rotaryNoseLines(cover);
  const [paint, dark] = [body.of('paint'), body.of('dark')];
  cutPanel(
    cover,
    paint,
    dark,
    NOSE_WRAP,
    lines.frontBumper,
    [lamp, mouth, intake].map((loop) => ({ loop, edge: EDGE_M })),
    GAP_M,
    lines.cuts,
  );
  const edge = skin.fine ? EDGE_M : 0;
  throat(paint, dark, mouth, edge, mouthBack, MOUTH_FLOOR_Z_M);
  throat(paint, dark, intake, edge, intakeBack, INTAKE_FLOOR_Z_M);
  buildInsides(cover, body);
  buildLamp(cover, lamp, body, lampsOn);
}

/** 大嘴的四壁：直直往後走到同一個平面，底下那片檯面往裡微微斜下去。 */
const mouthBack = ([x, y]: Point): Point => [0.985 * x, y - 0.021 * ramp((0.3 - y) / 0.06), -1.915];
const MOUTH_FLOOR_Z_M = -1.8;
/** 進氣口的四壁：往上面、外面那個角收，靠中間的那一側與底最寬。 */
const INTAKE_CORNER: FlatKnot = [0.712, 0.366];
const intakeBack = ([x, y, z]: Point): Point => [
  INTAKE_CORNER[0] + 0.88 * (x - INTAKE_CORNER[0]),
  INTAKE_CORNER[1] + 0.88 * (y - INTAKE_CORNER[1]),
  z + 0.067,
];
const INTAKE_FLOOR_Z_M = -1.72;

/** 口子裡看得到的：大嘴裡橫的骨架與兩片小導流片，進氣口裡散熱器的橫條。 */
function buildInsides(cover: Skin, body: Buckets<HeroPart>): void {
  const trim = body.of('trim');
  const steps = cover.fine ? 1 : 0;
  const bar = (from: Point, to: Point, deepM: number, highM: number): void =>
    sweep(trim, pathOf([from, to], [0, 1, 0]), () => slab(deepM, highM, 0.002, steps));
  bar([0, 0.25, -1.86], [0.33, 0.25, -1.86], 0.03, 0.016);
  for (const y of [0.25, 0.276, 0.302, 0.328, 0.348]) {
    bar([0.455, y, -1.79], [0.72, y, -1.77], 0.03, 0.007);
  }
  if (!cover.fine) {
    return;
  }
  const paint = body.of('paint');
  // 導流片：前低後高的三角形，立在大嘴的檯面上。
  const [foot, tip, heel]: [Point, Point, Point] = [
    [0.157, 0.209, -1.998],
    [0.164, 0.226, -1.925],
    [0.163, 0.2, -1.907],
  ];
  for (const side of [-1, 1] as const) {
    const at = ([x, y, z]: Point): number => paint.vertex(x + side * 0.0015, y, z, side, 0.15, -0.2);
    const [a, b, c] = [at(foot), at(tip), at(heel)];
    if (side > 0) {
      paint.triangle(a, b, c);
    } else {
      paint.triangle(a, c, b);
    }
  }
}

/** 複合燈裡的兩顆圓燈：中心、半徑；裡面那顆是白的，外面那顆是琥珀色的。 */
const ROUNDS: readonly { readonly part: HeroPart; readonly at: Point; readonly radiusM: number }[] = [
  { part: 'headlight', at: [0.5575, 0.463, -1.934], radiusM: 0.0305 },
  { part: 'indicator', at: [0.6521, 0.475, -1.893], radiusM: 0.0335 },
];
/** 銀色的內殼離燈罩多深：上淺下深，面朝下映著地面，看起來才是深灰的。反光碗、燈泡的斷面見 dish。 */
const shellM = (y: number): number => 0.007 + 0.2 * Math.max(0.52 - y, 0);
const COLLAR: readonly FlatKnot[] = [
  [1.12, 0],
  [1.1, -0.004],
  [1.02, -0.005],
  [0.98, 0.002],
];
const MIRRORS: readonly FlatKnot[] = [
  [0.98, 0.002],
  [0.85, 0.011],
  [0.62, 0.021],
  [0.36, 0.027],
];
const BULB: readonly FlatKnot[] = [
  [0.36, 0.026],
  [0.34, 0.014],
  [0.2, 0.008],
  [0, 0.006],
];

/** 複合燈：一圈黑膠條、銀色的內殼、兩顆圓的反光碗，外面一片透明的燈罩。 */
function buildLamp(cover: Skin, opening: Loop, body: Buckets<HeroPart>, lampsOn: boolean): void {
  const chrome = body.of('chrome');
  const way = new Vector3(0.4, 0.05, -0.915).normalize();
  const shell = new Skin((x, y, z) => rotaryBumperField(x, y, z) + shellM(y), cover.grain);
  // 遠看：深灰的底，上面兩顆微微鼓起的圓燈。
  const rounds = ROUNDS.map(({ at, radiusM }) =>
    ring(cover.fine ? shell : cover, LAMP_VIEW, LAMP_VIEW.flat(...at), oval(radiusM, radiusM, 0, cover.fine ? 28 : 12)),
  );
  if (!cover.fine) {
    cover.fill(body.of('trim'), LAMP_VIEW, opening, [], 0, 0.006);
    rounds.forEach((loop, i) => dish(body.of(ROUNDS[i]!.part), sunkRim(loop, 0.003), way, [[1, 0], [0, -0.003]]));
    return;
  }
  cover.border(body.of('dark'), opening, [
    [0.0025, 0.035, -60],
    [0.0025, 0.0015, -60],
    [0.0025, 0.0015, 0],
    [-0.002, 0.003, 0],
  ]);
  shell.fill(chrome, LAMP_VIEW, onto(shell, LAMP_VIEW, opening), rounds, [0.002, 0, 0], 0);
  rounds.forEach((loop, i) => {
    const rim = sunkRim(loop, 0);
    const lit = body.of(ROUNDS[i]!.part);
    dish(chrome, rim, way, COLLAR);
    // 裡面那顆是霧燈：沒開的時候看到的是銀色的反光碗，開了整碗都亮。
    dish(i === 0 && !lampsOn ? chrome : lit, rim, way, MIRRORS, 0.0025);
    dish(lit, rim, way, BULB);
  });
  cover.fill(body.of('lens'), LAMP_VIEW, opening, [], 0.002, 0.001);
}

/** 下巴由中線往外的幾條線：上面的稜、前緣的上邊、前緣的下邊。到了車角，前緣分成上下兩道稜，夾著一片斜面。 */
const LIP_RIDGE: readonly Point[] = [
  [0, 0.19, -2.109],
  [0.11, 0.187, -2.1],
  [0.22, 0.183, -2.075],
  [0.39, 0.178, -2.025],
  [0.54, 0.176, -1.968],
  [0.6425, 0.1827, -1.9294],
  [0.7133, 0.1909, -1.9063],
  [0.7586, 0.1954, -1.8853],
  [0.7989, 0.2023, -1.8538],
  [0.8262, 0.2098, -1.7864],
  [0.8454, 0.2189, -1.7036],
  [0.8535, 0.2269, -1.6441],
  [0.8535, 0.228, -1.592],
];
const LIP_EDGE: readonly Point[] = [
  [0, 0.178, -2.1427],
  [0.11, 0.1735, -2.1285],
  [0.22, 0.168, -2.101],
  [0.39, 0.158, -2.0505],
  [0.54, 0.149, -1.996],
  [0.6375, 0.1467, -1.9504],
  [0.7133, 0.1496, -1.9123],
  [0.7586, 0.1582, -1.8893],
  [0.7989, 0.1771, -1.8558],
  [0.8262, 0.195, -1.7904],
  [0.8464, 0.2104, -1.7075],
  [0.855, 0.2219, -1.6461],
  [0.8565, 0.2235, -1.592],
];
const LIP_LOW: readonly Point[] = [
  [0, 0.17, -2.1422],
  [0.11, 0.165, -2.128],
  [0.22, 0.158, -2.1005],
  [0.39, 0.149, -2.05],
  [0.54, 0.142, -1.9955],
  [0.6577, 0.1424, -1.969],
  [0.7236, 0.136, -1.9227],
  [0.7626, 0.1367, -1.8925],
  [0.7979, 0.1402, -1.8546],
  [0.8326, 0.1436, -1.7976],
  [0.8623, 0.1443, -1.7266],
  [0.8725, 0.1435, -1.665],
  [0.874, 0.147, -1.598],
];
/** 下巴底下那片往後伸多長；到輪拱前緣為止，前輪打到底也碰不到。 */
const LIP_UNDER_M = 0.16;
const LIP_END_Z_M = -1.605;

/**
 * 車頭下緣的黑色下巴，左右一整條：貼著保險桿往前伸成一片刀，到車角立起來變成一片小翼；側進氣口底下留一道黑縫。
 */
export function buildRotaryLip(skin: Skin, lines: RotaryLines, body: Buckets<HeroPart>): void {
  const black = body.of('accent');
  const count = skin.fine ? 64 : 14;
  /** 右半邊的點連成左右一整條：兩半各連各的話，中線會有一道折痕。 */
  const smooth = (half: readonly Point[]): Point[] => {
    const points = [...half.slice(1).reverse().map(([x, y, z]): Point => [-x, y, z]), ...half];
    const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
    return curve.getSpacedPoints(2 * count).map((p) => p.toArray());
  };
  // 保險桿的下緣從車角畫到中線；下巴塞進去一點點。
  const joint = smooth([...lines.chin].reverse().map(({ x, y, z }): Point => [x, y, z])).map(
    ([x, y, z]): Point => [0.992 * x, y + 0.004, z + 0.006],
  );
  const [ridge, edge, low] = [smooth(LIP_RIDGE), smooth(LIP_EDGE), smooth(LIP_LOW)];
  /** 側進氣口底下的縫：下巴的上面在這裡退低、退後。 */
  const slot = ([x, y, z]: Point): Point => {
    const open = ramp((Math.abs(x) - 0.49) / 0.05) * ramp((0.678 - Math.abs(x)) / 0.025);
    return [x, y - 0.03 * open, z - 0.008 * open];
  };
  const up = (): Point => [0, 1, -0.6];
  const ahead = ([x]: Point): Point => [Math.abs(x) > 0.7 ? Math.sign(x) : 0, 0, -1];
  const down = (): Point => [0, -1, 0];
  const under = low.map(([x, y, z]): Point => [0.93 * x, y + 0.006, Math.min(z + LIP_UNDER_M, LIP_END_Z_M)]);
  loft(black, [joint.map(slot), ridge, edge], up);
  loft(black, [edge, low], ahead);
  loft(black, [low, under], down);
  body.mirrored(() => {
    // 縫裡面是一個黑色的口袋，從保險桿的下緣接到下巴：斜斜地看也看不到地面。
    const gap = joint.filter(([x]) => x > 0.44 && x < 0.74);
    const back = gap.map(([x, y, z]): Point => [x, y - 0.012, z + 0.035]);
    loft(body.of('dark'), [gap, back, gap.map(slot)], () => [0.3, 0, -1]);
    // 後面在輪拱裡露出來的斷面。
    const end = [joint, ridge, edge, low, under].map((row) => row.at(-1)!);
    const face = end.map(([x, y, z]) => black.vertex(x, y, z, 0.2, 0, 1));
    for (let i = 1; i + 1 < face.length; i += 1) {
      black.triangle(face[0]!, face[i + 1]!, face[i]!);
    }
  });
}
