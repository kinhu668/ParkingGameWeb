// 五門掀背的鈑金與玻璃：照 hatchbackLines.ts 的線一片一片切。只做右半邊。
import { Matrix4 } from 'three';
import type { Buckets, Point } from '../hero/bucket';
import type { HeroPart } from '../hero/finish';
import { bowl } from '../hero/fittings';
import type { SurfaceLine } from '../hero/panels';
import { loft, pathOf, slab, sweep } from '../hero/parts';
import { SIDE_VIEW, TOP_VIEW } from '../hero/surface';
import { GIRTH, HOOD_WRAP, LID_WRAP, NOSE_WALL, SPOILER, TAIL_WALL, type HatchbackLines } from './hatchbackLines';
import { creaseY, ridgeY } from './hatchbackShape';
import type { StreetSkin } from './skin';
import { pane } from './windows';

const GAP_M = 0.005;
/** 前、後門把手指伸進去的凹槽：沿車身、高度的範圍。 */
const CUPS = [
  [[0.05, 0.18], [0.816, 0.868]],
  [[0.905, 1.035], [0.858, 0.91]],
] as const;
const FUEL_LID = { at: [0.786, 0.94, 1.425], radiusM: 0.074 } as const;
/** 尾翼後緣多厚；底面在中線上往前多遠接到玻璃。 */
const SPOILER_EDGE_M = 0.03;
const SPOILER_UNDER_M = 0.11;

export function buildHatchbackBody(skin: StreetSkin, lines: HatchbackLines, body: Buckets<HeroPart>): void {
  const [paint, dark, trim] = [body.of('paint'), body.of('dark'), body.of('trim')];
  const folds = creaseEdges(skin);
  skin.panel(paint, dark, GIRTH, lines.fender, [], GAP_M, folds);
  for (const [door, [across, up]] of [[lines.frontDoor, CUPS[0]], [lines.rearDoor, CUPS[1]]] as const) {
    const cup = skin.rect(SIDE_VIEW, across, up, 0.024);
    skin.panel(paint, dark, SIDE_VIEW, door, skin.fine ? [{ loop: cup, edge: 0.005 }] : [], GAP_M, folds);
    if (skin.fine) {
      bowl(paint, cup, 0.004, 0.015);
    }
  }
  skin.panel(paint, dark, SIDE_VIEW, lines.rocker, [], GAP_M);
  skin.panel(paint, dark, TOP_VIEW, lines.roof, [], GAP_M);
  skin.panel(paint, dark, HOOD_WRAP, lines.hood, [], GAP_M);
  skin.panel(paint, dark, LID_WRAP, lines.lid, [], GAP_M);
  // 尾門的把手：下緣中間一塊黑的。
  skin.plate(trim, LID_WRAP, skin.rect(LID_WRAP, [0, 0.085], [0.672, 0.69], 0.006), 0.003);
  skin.panel(paint, dark, TAIL_WALL, lines.rearBumper, [{ loop: lines.reflector, edge: 0.006 }], GAP_M);
  skin.panel(paint, dark, NOSE_WALL, lines.frontBumper, [{ loop: lines.mask, edge: 0.014 }], GAP_M);
  skin.panel(trim, dark, NOSE_WALL, lines.chin, [], GAP_M);
  lines.arches.forEach((arch) => skin.archLip(paint, arch));

  pane(skin, body, TOP_VIEW, lines.windscreen, 0.03);
  pane(skin, body, TOP_VIEW, lines.rearWindow, 0.03);
  skin.fill(dark, TOP_VIEW, lines.header, [], 0, 0.006);
  skin.fill(trim, TOP_VIEW, lines.cowl, [], 0.002, 0.006);
}

/** 尾翼：從車頂後緣的縫伸出後擋，後緣有厚度，底面斜回玻璃；第三煞車燈在後緣的中間。skin 是尾翼自己的曲面，glass 是車身的。 */
export function buildHatchbackSpoiler(skin: StreetSkin, glass: StreetSkin, body: Buckets<HeroPart>): void {
  const paint = body.of('paint');
  const [seam, side, trail] = [SPOILER.seam, SPOILER.side, SPOILER.trail].map((knots) => skin.trace(TOP_VIEW, knots)) as [SurfaceLine, SurfaceLine, SurfaceLine];
  const outline = skin.loop([seam, side, trail, skin.trace(TOP_VIEW, [SPOILER.trail[4], SPOILER.seam[0]])], [0, 0.01, 0.02, 0]);
  const round = skin.fine ? 0.005 : 0;
  skin.fill(paint, TOP_VIEW, outline, [], GAP_M / 2 + round, 0);
  skin.border(paint, outline, [
    ...(skin.fine ? [[GAP_M / 2 + round, 0, 0], [GAP_M / 2 + 0.3 * round, 0.3 * round, 45]] as const : [[GAP_M / 2, 0, 20]] as const),
    [GAP_M / 2, round, 90],
    [GAP_M / 2 + 0.004, SPOILER_EDGE_M, 90],
  ]);
  const [[, tipZ], , , , [, endZ]] = SPOILER.trail;
  const under = trail.map(({ x, z }): Point => {
    const p = glass.spot(TOP_VIEW, x, z - (SPOILER_UNDER_M * (z - tipZ)) / (endZ - tipZ));
    return [x, p.y - 0.006, p.z];
  });
  const edge = trail.map(({ x, y, z, nx, ny, nz }): Point => [Math.max(x - nx * SPOILER_EDGE_M - 0.006 * (x / 0.55), 0), y - ny * SPOILER_EDGE_M, z - nz * SPOILER_EDGE_M - 0.006]);
  loft(paint, [edge, under], () => [0, -1, 0.3]);
  const lamp = [0, 0.06, 0.12].map((x): Point => {
    const { y, z } = skin.spot(TOP_VIEW, x, SPOILER.trail[4][1] - 0.25 * x * x);
    return [x, y - 0.5 * SPOILER_EDGE_M, z - 0.008];
  });
  sweep(body.of('taillight'), pathOf(lamp, [0, 0, 1]), () => slab(0.013, 0.009, 0.002, skin.fine ? 1 : 0), true);
}

/** 腰線的圓角只有兩三公分寬：上下兩邊各一條三角形的邊沿著走，亮光才是一條直的；門板下面的凹折寬，中間再一條。 */
function creaseEdges(skin: StreetSkin): SurfaceLine[] {
  const along = (y: (z: number) => number, asideM: number, stations: readonly number[]): SurfaceLine => skin.trace(SIDE_VIEW, stations.map((z) => [z, y(z) + asideM] as const));
  const ridge = [-1.35, -1.1, -0.9, -0.5, 0, 0.4, 0.8, 1.15, 1.4];
  const crease = [-0.85, -0.5, -0.1, 0.4, 0.75, 1.1];
  return [along(ridgeY, 0.014, ridge), along(ridgeY, -0.016, ridge), along(creaseY, 0.035, crease), along(creaseY, -0.01, crease), along(creaseY, -0.055, crease)];
}

/** 後葉子板：油箱蓋只在左邊，所以兩邊分開做，不在 mirrored 裡。 */
export function buildHatchbackQuarters(skin: StreetSkin, lines: HatchbackLines, body: Buckets<HeroPart>): void {
  const [paint, dark] = [body.of('paint'), body.of('dark')];
  const folds = creaseEdges(skin);
  skin.panel(paint, dark, GIRTH, lines.quarter, [], GAP_M, folds);
  body.moved(new Matrix4().makeScale(-1, 1, 1), () => {
    const [[u, v]] = skin.near(GIRTH, FUEL_LID.at) as [readonly [number, number]];
    const lid = skin.disc(GIRTH, u, v, FUEL_LID.radiusM);
    skin.panel(paint, dark, GIRTH, lines.quarter, [{ loop: lid, edge: 'gap' }], GAP_M, folds);
    skin.panel(paint, dark, GIRTH, lid, [], GAP_M);
  });
}
