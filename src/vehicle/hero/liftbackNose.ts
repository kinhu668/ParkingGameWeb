// 三門掀背車的車頭：跳燈（蓋著或升起來）、轉角燈、水箱罩，以及保險桿上的開口、方向燈、霧燈。右半邊。
import { Matrix4, Vector3 } from 'three';
import type { PlayerCar } from '../playerCars';
import { Bucket, type Buckets, type Point } from './bucket';
import type { HeroPart } from './finish';
import { bowl, housing, lamp, SHALLOW_PRISMS } from './fittings';
import { BONNET_WRAP, GAP_M, NOSE_WALL, type LiftbackLines } from './liftbackPanels';
import { liftbackBumpers } from './liftbackShape';
import { Skin, type FlatKnot, type SurfaceLine } from './panels';
import { pathOf, slab, sweep } from './parts';
import { FRONT_VIEW, type Field } from './surface';

/** 車頭從中央往外側退多少（每公尺）：跳燈的轉軸與燈座的正面都跟著它斜。 */
const SWEEP = 0.14;
/** 跳燈的轉軸，以及升起來轉幾度：蓋子前面的黑色面板變成燈上面水平的帽簷。 */
const HINGE: Point = [0.488, 0.676, -1.85];
const RAISED_RAD = (64 * Math.PI) / 180;
/** 升起來之後的燈座：正面在哪裡、左右與上下的範圍、裡面的方燈。 */
const POD_Z_M = -2.012;
const POD_X: FlatKnot = [0.363, 0.613];
const POD_Y: FlatKnot = [0.56, 0.778];
const BEAM_X: FlatKnot = [0.396, 0.58];
const BEAM_Y: FlatKnot = [0.603, 0.751];

/** 轉角燈的琥珀色燈罩（沿著車頭的角，見 NOSE_WALL）：前緣是斜的。 */
const AMBER_Y: FlatKnot = [0.576, 0.628];
const AMBER_FRONT_U: FlatKnot = [0.598, 0.612];
const AMBER_REAR_U = 0.722;

const GRILLE_X_M = 0.357;
const GRILLE_Y: FlatKnot = [0.55, 0.634];
/** 保險桿上的開口、裡面的細格子、兩側的方向燈。 */
const SLOT_X_M = 0.597;
const SLOT_Y: FlatKnot = [0.47, 0.536];
const SLOT_BARS_X = [0.1, 0.19, 0.28, 0.37] as const;
const INDICATOR_X: FlatKnot = [0.4, 0.577];
const INDICATOR_Y: FlatKnot = [0.465, 0.526];
/** 霧燈吊在保險桿下面。 */
const FOG_X: FlatKnot = [0.358, 0.495];
const FOG_Y: FlatKnot = [0.246, 0.326];
const FOG_Z_M = -2.08;

export function buildLiftbackNose(
  car: PlayerCar,
  skin: Skin,
  lines: LiftbackLines,
  body: Buckets<HeroPart>,
  lampsOn: boolean,
): void {
  if (lampsOn) {
    const [x, y, z] = HINGE;
    const raise = new Matrix4()
      .makeTranslation(x, y, z)
      .multiply(
        new Matrix4().makeRotationAxis(new Vector3(1, 0, SWEEP).normalize(), RAISED_RAD),
      )
      .multiply(new Matrix4().makeTranslation(-x, -y, -z));
    body.moved(raise, () => buildLid(skin, lines, body, true));
    buildRaisedLamp(skin, body);
    for (const side of [0, 1] as const) {
      buildCurtain(body.of('trim'), lines.podSides[side], raise, side === 0 ? -1 : 1);
    }
  } else {
    buildLid(skin, lines, body, false);
  }

  // 轉角燈：黑框，琥珀色的燈罩包過車角。
  const amber = skin.loop(
    [
      skin.trace(NOSE_WALL, [
        [AMBER_FRONT_U[0], AMBER_Y[0]],
        [AMBER_REAR_U, AMBER_Y[0]],
      ]),
      skin.trace(NOSE_WALL, [
        [AMBER_REAR_U, AMBER_Y[0]],
        [AMBER_REAR_U, AMBER_Y[1]],
      ]),
      skin.trace(NOSE_WALL, [
        [AMBER_REAR_U, AMBER_Y[1]],
        [AMBER_FRONT_U[1], AMBER_Y[1]],
      ]),
      skin.trace(NOSE_WALL, [
        [AMBER_FRONT_U[1], AMBER_Y[1]],
        [AMBER_FRONT_U[0], AMBER_Y[0]],
      ]),
    ],
    0.006,
  );
  skin.panel(
    body.of('gloss'),
    body.of('dark'),
    NOSE_WALL,
    lines.cornerLamp,
    [{ loop: amber, edge: 0.003 }],
    GAP_M,
  );
  lamp(
    skin,
    body,
    NOSE_WALL,
    amber,
    [{ part: 'indicator', across: [AMBER_FRONT_U[0], AMBER_REAR_U], up: AMBER_Y }],
    SHALLOW_PRISMS,
  );

  buildGrille(skin, body);
  buildSlot(new Skin(liftbackBumpers(car.lengthM / 2).frontStrip, skin.grain), body);
  buildFog(skin, body);
}

/** 蓋子與它前面的黑色面板；升起來的時候還看得到底面。 */
function buildLid(skin: Skin, lines: LiftbackLines, body: Buckets<HeroPart>, raised: boolean): void {
  const dark = body.of('dark');
  for (const [part, chart, loop] of [
    ['paint', BONNET_WRAP, lines.lid],
    ['gloss', FRONT_VIEW, lines.podFace],
  ] as const) {
    skin.panel(body.of(part), raised ? new Bucket() : dark, chart, loop, [], GAP_M);
    if (raised) {
      // 升起來的蓋子旁邊沒有板子，擋光的那一片會露在外面。
      skin.seam(dark, loop, GAP_M, { flange: false });
      skin.fill(dark, chart, loop, [], 0.002, 0.012, { inward: true });
    }
  }
}

/** 朝前、微凸的一片：燈罩。中心、正面的位置、中央比 10 cm 外凸多少、往外側退多少。 */
function dome([x0, y0]: FlatKnot, frontZM: number, crownM: number, sweep: number): Field {
  return (x, y, z) =>
    frontZM - z + sweep * (x - x0) + 100 * crownM * ((x - x0) ** 2 + (y - y0) ** 2);
}

const middle = ([from, to]: FlatKnot): number => (from + to) / 2;

/** 升起來的方燈：黑色燈座、銀色的框、反光碗、微凸的玻璃。 */
function buildRaisedLamp(skin: Skin, body: Buckets<HeroPart>): void {
  const centre: FlatKnot = [middle(BEAM_X), middle(BEAM_Y)];
  const face = new Skin(dome(centre, POD_Z_M, 0, SWEEP), skin.grain);
  const outline = face.rect(FRONT_VIEW, POD_X, POD_Y, 0.006);
  const opening = face.rect(FRONT_VIEW, BEAM_X, BEAM_Y, 0.026);
  housing(face, body.of('trim'), FRONT_VIEW, outline, opening, 0.014);
  const beam = new Skin(dome(centre, POD_Z_M - 0.012, 0.006, SWEEP), skin.grain);
  const rim = beam.rect(
    FRONT_VIEW,
    [BEAM_X[0] + 0.002, BEAM_X[1] - 0.002],
    [BEAM_Y[0] + 0.002, BEAM_Y[1] - 0.002],
    0.025,
  );
  beam.border(body.of('chrome'), rim, [
    [0.009, 0.004, -30],
    [0.006, 0.0005, 0],
    [0.002, 0.001, 40],
    [0, 0.004, 90],
    [0, 0.03, 90],
  ]);
  const glass = beam.rect(
    FRONT_VIEW,
    [BEAM_X[0] + 0.011, BEAM_X[1] - 0.011],
    [BEAM_Y[0] + 0.011, BEAM_Y[1] - 0.011],
    0.018,
  );
  if (skin.fine) {
    bowl(body.of('headlight'), glass, 0.006, 0.05);
    beam.fill(body.of('lens'), FRONT_VIEW, glass, [], 0, 0.002);
  } else {
    beam.fill(body.of('headlight'), FRONT_VIEW, glass, [], 0, 0.002);
  }
}

/** 升起來之後兩側的黑牆：從蓋子的邊往下垂到燈座的下緣，前面接到燈座。 */
function buildCurtain(trim: Bucket, side: SurfaceLine, raise: Matrix4, outward: 1 | -1): void {
  const top: Vector3[] = [];
  for (const { x, y, z } of side) {
    const p = new Vector3(x - 0.004 * outward, y, z).applyMatrix4(raise);
    p.z = Math.max(p.z, POD_Z_M + SWEEP * (p.x - middle(BEAM_X)));
    if (p.z !== top.at(-1)?.z) {
      top.push(p);
    }
  }
  for (let i = 0; i + 1 < top.length; i += 1) {
    const [a, b] = [top[i]!, top[i + 1]!];
    const corners: [Point, Point, Point, Point] = [
      [a.x, POD_Y[0], a.z],
      [b.x, POD_Y[0], b.z],
      [b.x, b.y - 0.006, b.z],
      [a.x, a.y - 0.006, a.z],
    ];
    if (outward < 0) {
      corners.reverse();
    }
    trim.flat(...corners);
  }
}

/** 水箱罩：引擎蓋前緣下面的一道黑縫，裡面橫的鰭。 */
function buildGrille(skin: Skin, body: Buckets<HeroPart>): void {
  const opening = skin.rect(FRONT_VIEW, [0, GRILLE_X_M], GRILLE_Y, 0);
  skin.recess(body.of('dark'), FRONT_VIEW, opening, 0, 0.08);
  const blade = slab(0.036, 0.006, 0.002, skin.fine ? 1 : 0);
  for (const y of [0.594, 0.613]) {
    const fin = [0, 1, 2, 3, 4].map((i): Point => {
      const x = (GRILLE_X_M * i) / 4;
      return [x, y, skin.spot(FRONT_VIEW, x, y).z + 0.03];
    });
    sweep(body.of('trim'), pathOf(fin, [0, 1, 0]), () => blade);
  }
}

/** 保險桿上的開口：很深的黑洞，前面一格一格的細格子；兩側是方向燈。 */
function buildSlot(cover: Skin, body: Buckets<HeroPart>): void {
  const trim = body.of('trim');
  const steps = cover.fine ? 1 : 0;
  const slot = cover.rect(FRONT_VIEW, [0, SLOT_X_M], SLOT_Y, 0);
  cover.recess(body.of('dark'), FRONT_VIEW, slot, 0.012, 0.07);
  const inside = (x: number, y: number): Point => [x, y, cover.spot(FRONT_VIEW, x, y).z + 0.016];
  const thin = slab(0.005, 0.012, 0.0015, steps);
  for (const x of SLOT_BARS_X) {
    sweep(trim, pathOf([inside(x, SLOT_Y[0]), inside(x, SLOT_Y[1])], [0, 0, -1]), () => thin);
  }
  const level = [0, 0.1, 0.2, 0.3, INDICATOR_X[0]].map((x) => inside(x, middle(SLOT_Y)));
  sweep(trim, pathOf(level, [0, 0, -1]), () => thin);

  const outline = cover.rect(FRONT_VIEW, INDICATOR_X, INDICATOR_Y, 0.006);
  const [x0, x1] = [INDICATOR_X[0] + 0.005, INDICATOR_X[1] - 0.005];
  const [y0, y1] = [INDICATOR_Y[0] + 0.005, INDICATOR_Y[1] - 0.005];
  const opening = cover.rect(FRONT_VIEW, [x0, x1], [y0, y1], 0.004);
  housing(cover, trim, FRONT_VIEW, outline, opening, 0.05);
  lamp(
    cover,
    body,
    FRONT_VIEW,
    opening,
    [{ part: 'indicator', across: [x0, x1], up: [y0, y1] }],
    SHALLOW_PRISMS,
  );
}

/** 霧燈：吊在保險桿下面的方盒子，黃色的玻璃。 */
function buildFog(skin: Skin, body: Buckets<HeroPart>): void {
  const trim = body.of('trim');
  const fog = new Skin(dome([middle(FOG_X), middle(FOG_Y)], FOG_Z_M, 0.012, 0), skin.grain);
  const outline = fog.rect(FRONT_VIEW, FOG_X, FOG_Y, 0.012);
  const glass = fog.rect(
    FRONT_VIEW,
    [FOG_X[0] + 0.007, FOG_X[1] - 0.007],
    [FOG_Y[0] + 0.007, FOG_Y[1] - 0.007],
    0.008,
  );
  housing(fog, trim, FRONT_VIEW, outline, glass, 0.05);
  if (skin.fine) {
    bowl(body.of('fog'), glass, 0.004, 0.03);
    fog.fill(body.of('lens'), FRONT_VIEW, glass, [], 0, 0.002);
  } else {
    fog.fill(body.of('fog'), FRONT_VIEW, glass, [], 0, 0.002);
  }
  // 吊架：從燈的上面往後接到保險桿裡。
  const x = middle(FOG_X);
  const hanger = slab(0.03, 0.006, 0.002, skin.fine ? 1 : 0);
  const path: Point[] = [
    [x, FOG_Y[1] - 0.004, FOG_Z_M + 0.03],
    [x, FOG_Y[1] + 0.03, FOG_Z_M + 0.035],
    [x, FOG_Y[1] + 0.05, FOG_Z_M + 0.07],
  ];
  sweep(trim, pathOf(path, [0, 0.3, 1]), () => hanger, true);
}
