// 雙座轉子跑車的掀起式頭燈：白天蓋子平貼在引擎蓋上，開燈時蓋子繞著後緣掀起來，底下是一顆方燈。右半邊。
import { Matrix4, Vector3 } from 'three';
import { Bucket, type Buckets, type Point } from './bucket';
import type { HeroPart } from './finish';
import { bowl, housing } from './fittings';
import { Skin, type FlatKnot } from './panels';
import { loft } from './parts';
import { GAP_M, type RotaryLines } from './rotaryLines';
import { FRONT_VIEW, TOP_VIEW, type Field } from './surface';

/** 轉軸（蓋子的後緣）與掀起來的角度。 */
const HINGE: Point = [0.606, 0.697, -1.533];
const RAISED_RAD = (38 * Math.PI) / 180;
/** 燈座的正面：燈中心的前後位置、往外側退多少；燈的範圍，燈座的下緣（藏在引擎蓋的洞裡）。 */
const FACE_Z_M = -1.8;
const SWEEP = 0.25;
const BEAM_X: FlatKnot = [0.474, 0.672];
const BEAM_Y: FlatKnot = [0.586, 0.728];
const POD_LOW_Y_M = 0.56;

export function buildRotaryPopups(
  skin: Skin,
  lines: RotaryLines,
  body: Buckets<HeroPart>,
  lampsOn: boolean,
): void {
  const [paint, dark] = [body.of('paint'), body.of('dark')];
  if (!lampsOn) {
    skin.panel(paint, dark, TOP_VIEW, lines.lid, [], GAP_M);
    return;
  }
  const [x, y, z] = HINGE;
  const raise = new Matrix4()
    .makeTranslation(x, y, z)
    .multiply(new Matrix4().makeRotationX(RAISED_RAD))
    .multiply(new Matrix4().makeTranslation(-x, -y, -z));
  body.moved(raise, () => {
    // 掀起來的蓋子旁邊沒有板子，擋光的那一片會露在外面；底面看得到，是黑的。
    skin.panel(paint, new Bucket(), TOP_VIEW, lines.lid, [], GAP_M);
    skin.seam(dark, lines.lid, GAP_M, { flange: false });
    skin.fill(dark, TOP_VIEW, lines.lid, [], 0.002, 0.012, { inward: true });
  });
  skin.recess(dark, TOP_VIEW, lines.lid, 0.004, 0.06);
  const edge = lidEdge(lines, raise);
  // 蓋子邊上垂下來的黑牆：從燈座的一邊沿著蓋子繞過後緣，接到燈座的另一邊，一路垂到引擎蓋的洞裡。
  const low = edge.map(([x, , z]): Point => [x, POD_LOW_Y_M, z]);
  loft(body.of('trim'), [low, edge], ([x, , z]) => [x - HINGE[0], 0, z + 1.65]);
  buildLampUnit(skin, body, edge[0]!, edge.at(-1)!);
}

const middle = ([from, to]: FlatKnot): number => (from + to) / 2;
const faceZ = (x: number): number => FACE_Z_M + SWEEP * (x - middle(BEAM_X));

/** 朝前、微凸的一片：正面往後 behindM，中央比 10 公分外凸 crownM。 */
const dome =
  (behindM: number, crownM: number): Field =>
  (x, y, z) =>
    faceZ(x) + behindM - z + 100 * crownM * ((x - middle(BEAM_X)) ** 2 + (y - middle(BEAM_Y)) ** 2);

/** 掀起來的蓋子在燈座正面後方的那一段邊（藏在蓋子的厚度裡）：頭尾正好落在燈座的正面上。 */
function lidEdge({ lid }: RotaryLines, raise: Matrix4): Point[] {
  const count = lid.length;
  const top = lid.map(({ at, inX, inY, inZ }) =>
    new Vector3(at.x + 0.007 * inX, at.y + 0.007 * inY - 0.009, at.z + 0.007 * inZ).applyMatrix4(raise),
  );
  const behindM = top.map(({ x, z }) => z - faceZ(x));
  const isBehind = (i: number): boolean => behindM[i % count]! > 0;
  const start = top.findIndex((_, i) => isBehind(i) && !isBehind(i + count - 1));
  const between = behindM.filter((deep) => deep > 0).length;
  const crossing = (inside: number, outside: number): Point => {
    const [a, b] = [inside % count, outside % count];
    return top[a]!.clone().lerp(top[b]!, behindM[a]! / (behindM[a]! - behindM[b]!)).toArray();
  };
  return [
    crossing(start, start + count - 1),
    ...Array.from({ length: between }, (_, i): Point => top[(start + i) % count]!.toArray()),
    crossing(start + between - 1, start + between),
  ];
}

/** 黑色的燈座（上緣貼著蓋子的底面，由 a 到 b）、銀色的框、反光碗、微凸的玻璃。 */
function buildLampUnit(skin: Skin, body: Buckets<HeroPart>, a: Point, b: Point): void {
  const inset = ([from, to]: FlatKnot, byM: number): FlatKnot => [from + byM, to - byM];
  const face = new Skin(dome(0, 0), skin.grain);
  const [left, right] = a[0] < b[0] ? [a, b] : [b, a];
  const corners: readonly FlatKnot[] = [
    [left[0], POD_LOW_Y_M],
    [right[0], POD_LOW_Y_M],
    [right[0], right[1]],
    [left[0], left[1]],
  ];
  const outline = face.loop(
    corners.map((corner, i) => face.trace(FRONT_VIEW, [corner, corners[(i + 1) % 4]!])),
    [0, 0, 0.004, 0.004],
  );
  // 側壁很淺：蓋子往後斜下去，深一點就會從蓋子上穿出來。
  housing(face, body.of('trim'), FRONT_VIEW, outline, face.rect(FRONT_VIEW, BEAM_X, BEAM_Y, 0.028), 0.006);
  // 玻璃的中間比燈座凸 3 公釐，四邊的框才夠淺，斜斜看過去不會從縫裡看穿。
  const beam = new Skin(dome(-0.003, 0.006), skin.grain);
  beam.border(body.of('chrome'), beam.rect(FRONT_VIEW, inset(BEAM_X, 0.002), inset(BEAM_Y, 0.002), 0.027), [
    [0.008, 0.004, -30],
    [0.005, 0.0005, 0],
    [0.002, 0.001, 40],
    [0, 0.004, 90],
    [0, 0.03, 90],
  ]);
  const glass = beam.rect(FRONT_VIEW, inset(BEAM_X, 0.01), inset(BEAM_Y, 0.01), 0.02);
  if (skin.fine) {
    bowl(body.of('headlight'), glass, 0.006, 0.05);
    beam.fill(body.of('lens'), FRONT_VIEW, glass, [], 0, 0.002);
  } else {
    beam.fill(body.of('headlight'), FRONT_VIEW, glass, [], 0, 0.002);
  }
}
