// 小型跨界休旅車的鈑金、玻璃與黑色飾板：照 crossoverLines.ts 的線一片一片切。只做右半邊。
import { Matrix4 } from 'three';
import type { Buckets } from '../hero/bucket';
import type { HeroPart } from '../hero/finish';
import { bowl } from '../hero/fittings';
import { around, openEdge, type Loop, type SurfaceLine } from '../hero/panels';
import { REAR_VIEW, SIDE_VIEW, TOP_VIEW, type Chart } from '../hero/surface';
import { GIRTH, HOOD_WRAP, NOSE_WALL, ROOF_WRAP, TAIL_WALL, type CrossoverLines } from './crossoverLines';
import { CLAD_M, creaseX, ridgeY } from './crossoverShape';
import type { StreetSkin } from './skin';
import { pane } from './windows';

const GAP_M = 0.005;
const PLATE_DEPTH_M = 0.024;
/** 前、後門把手指伸進去的凹槽：沿車身、高度的範圍。 */
const CUPS = [
  [[0.0, 0.13], [1.02, 1.072]],
  [[0.985, 1.115], [1.052, 1.104]],
] as const;

export function buildCrossoverBody(skin: StreetSkin, lines: CrossoverLines, body: Buckets<HeroPart>): void {
  const [paint, dark, trim] = [body.of('paint'), body.of('dark'), body.of('trim')];
  const folds = shoulderEdges(skin);
  skin.panel(paint, dark, GIRTH, lines.fender, [], GAP_M, folds);
  for (const [door, [across, up]] of [[lines.frontDoor, CUPS[0]], [lines.rearDoor, CUPS[1]]] as const) {
    const cup = skin.rect(SIDE_VIEW, across, up, 0.025);
    skin.panel(paint, dark, SIDE_VIEW, door, skin.fine ? [{ loop: cup, edge: 0.005 }] : [], GAP_M, skin.fine ? [] : folds);
    if (skin.fine) {
      bowl(paint, cup, 0.004, 0.016);
    }
  }
  skin.panel(paint, dark, TOP_VIEW, lines.roof, [], GAP_M);
  skin.panel(paint, dark, HOOD_WRAP, lines.hood, [], GAP_M, hoodEdges(skin));
  skin.panel(paint, dark, GIRTH, lines.corner, [], GAP_M);
  skin.panel(paint, dark, TAIL_WALL, lines.hatch, [{ loop: lines.plateRecess, edge: 0.006 }], GAP_M);
  // 後車牌的凹槽：四壁斜著收到底；上面一條把手飾板。
  skin.border(paint, lines.plateRecess, [[0.022, PLATE_DEPTH_M, -35], [-GAP_M / 2, 0.005, -65]]);
  skin.fill(paint, REAR_VIEW, lines.plateRecess, [], 0.022, PLATE_DEPTH_M);
  skin.plate(paint, REAR_VIEW, skin.polygon(REAR_VIEW, [[0, 0.848], [0.322, 0.846], [0.245, 0.9], [0, 0.908]], [0, 0.006, 0.02, 0]), 0.016);
  skin.panel(trim, dark, ROOF_WRAP, lines.brow, [], GAP_M);
  skin.panel(paint, dark, NOSE_WALL, lines.frontBumper, [], GAP_M);

  for (const arch of lines.archTrims) {
    clad(skin, body, SIDE_VIEW, arch);
  }
  clad(skin, body, SIDE_VIEW, lines.sill);
  // 門檻飾板上一道圓背的長條。
  skin.border(trim, openEdge(lines.sillRib), skin.fine ? [[0.012, -CLAD_M + 0.001, -60], [0.005, -CLAD_M - 0.006, -20], [-0.005, -CLAD_M - 0.006, 30], [-0.012, -CLAD_M + 0.001, 60]] : [[0.012, -CLAD_M, -40], [-0.012, -CLAD_M - 0.005, 40]], skin.fine);
  clad(skin, body, NOSE_WALL, lines.chin, [lines.intake, lines.fogPocket]);
  clad(skin, body, TAIL_WALL, lines.heel);
  lines.arches.forEach((arch) => skin.border(trim, openEdge(arch), [[0.001, 0.002, 90], [0.001, 0.024, 90]], true));

  pane(skin, body, TOP_VIEW, lines.windscreen, 0.03);
  pane(skin, body, REAR_VIEW, lines.rearWindow, 0.03);
  skin.fill(trim, TOP_VIEW, lines.cowl, [], 0.002, 0.006);
}

/** 黑色飾板：貼在鈑金外面，邊是一道圓角，落回鈑金裡。holes 是進氣口與霧燈座，壁也從飾板的表面開始。 */
function clad(skin: StreetSkin, body: Buckets<HeroPart>, chart: Chart, outline: Loop, holes: readonly Loop[] = []): void {
  const trim = body.of('trim');
  const round = skin.fine ? 0.004 : 0;
  skin.fill(trim, chart, outline, holes, round, -CLAD_M);
  for (const edge of [outline, ...holes.map(around)]) {
    skin.border(trim, edge, skin.fine ? [[round, -CLAD_M, 10], [0, round - CLAD_M, 60], [0, 0.004, 90]] : [[0, -CLAD_M, 60], [0, 0.004, 90]]);
  }
}

/** 門把那道肩：上下兩邊各一條三角形的邊沿著走，亮光才是一條直的。 */
function shoulderEdges(skin: StreetSkin): SurfaceLine[] {
  const stations = [-1.5, -1.25, -1, -0.6, -0.1, 0.4, 0.9, 1.3, 1.6];
  return [0.02, -0.02].map((asideM) => skin.trace(SIDE_VIEW, stations.map((z) => [z, ridgeY(z) + asideM] as const)));
}

/** 引擎蓋的稜：同樣兩邊各一條。 */
function hoodEdges(skin: StreetSkin): SurfaceLine[] {
  return [0.03, -0.03].map((asideM) => skin.trace(TOP_VIEW, [-1.95, -1.7, -1.45, -1.25].map((z) => [creaseX(z) + asideM, z] as const)));
}

/** 後葉子板：油箱蓋只在左邊，所以兩邊分開做，不在 mirrored 裡。 */
export function buildCrossoverQuarters(skin: StreetSkin, lines: CrossoverLines, body: Buckets<HeroPart>): void {
  const [paint, dark] = [body.of('paint'), body.of('dark')];
  skin.panel(paint, dark, GIRTH, lines.quarter, [], GAP_M);
  body.moved(new Matrix4().makeScale(-1, 1, 1), () => {
    const lid = skin.polygon(GIRTH, skin.near(GIRTH, [0.849, 0.966, 1.35], [0.847, 0.964, 1.53], [0.803, 1.092, 1.56], [0.803, 1.094, 1.385]), 0.025);
    skin.panel(paint, dark, GIRTH, lines.quarter, [{ loop: lid, edge: 'gap' }], GAP_M);
    skin.panel(paint, dark, GIRTH, lid, [], GAP_M);
  });
}
