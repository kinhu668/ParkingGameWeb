// 中型房車的鈑金與玻璃：照 midsizeLines.ts 的線一片一片切。只做右半邊。
import { Matrix4 } from 'three';
import type { Buckets } from '../hero/bucket';
import type { HeroPart } from '../hero/finish';
import { bowl } from '../hero/fittings';
import { REAR_VIEW, SIDE_VIEW, TOP_VIEW } from '../hero/surface';
import { GIRTH, HOOD_WRAP, LID_WRAP, NOSE_WALL, TAIL_WALL, type MidsizeLines } from './midsizeLines';
import { creaseY, ridgeY } from './midsizeShape';
import type { SurfaceLine } from '../hero/panels';
import type { StreetSkin } from './skin';
import { pane } from './windows';

export const GAP_M = 0.005;
const PLATE_DEPTH_M = 0.03;
/** 前、後門把手指伸進去的凹槽：沿車身、高度的範圍。 */
const CUPS = [
  [[0.025, 0.155], [0.832, 0.882]],
  [[0.995, 1.125], [0.868, 0.918]],
] as const;

export function buildMidsizeBody(skin: StreetSkin, lines: MidsizeLines, body: Buckets<HeroPart>): void {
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
  skin.panel(paint, dark, LID_WRAP, lines.lid, [{ loop: lines.plateRecess, edge: 0.006 }], GAP_M);
  // 後車牌的凹槽：四壁斜著收到底。
  skin.border(paint, lines.plateRecess, [[0.012, PLATE_DEPTH_M, -35], [-GAP_M / 2, 0.005, -65]]);
  skin.fill(paint, REAR_VIEW, lines.plateRecess, [], 0.012, PLATE_DEPTH_M);
  skin.panel(paint, dark, TAIL_WALL, lines.rearBumper, [], GAP_M);
  skin.panel(trim, dark, TAIL_WALL, lines.diffuser, [], GAP_M);
  skin.panel(paint, dark, NOSE_WALL, lines.frontBumper, [{ loop: lines.intake, edge: 0.02 }, { loop: lines.slit, edge: 0.02 }], GAP_M);
  skin.panel(trim, dark, NOSE_WALL, lines.chin, [], GAP_M);
  lines.arches.forEach((arch) => skin.archLip(paint, arch));

  pane(skin, body, TOP_VIEW, lines.windscreen, 0.03);
  pane(skin, body, TOP_VIEW, lines.rearWindow, 0.035);
  skin.fill(trim, TOP_VIEW, lines.cowl, [], 0.002, 0.006);
}

/** 腰線的圓角只有兩三公分寬：上下兩邊各一條三角形的邊沿著走，亮光才是一條直的。 */
function creaseEdges(skin: StreetSkin): SurfaceLine[] {
  const along = (y: (z: number) => number, asideM: number, stations: readonly number[]): SurfaceLine => skin.trace(SIDE_VIEW, stations.map((z) => [z, y(z) + asideM] as const));
  const ridge = [-1.5, -1.25, -1, -0.6, -0.1, 0.4, 0.9, 1.3, 1.6, 1.82];
  const crease = [-1, -0.6, -0.1, 0.4, 0.9, 1.3];
  return [along(ridgeY, 0.012, ridge), along(ridgeY, -0.014, ridge), along(creaseY, 0.016, crease), along(creaseY, -0.016, crease)];
}

/** 後葉子板：油箱蓋只在左邊，所以兩邊分開做，不在 mirrored 裡。 */
export function buildMidsizeQuarters(skin: StreetSkin, lines: MidsizeLines, body: Buckets<HeroPart>): void {
  const [paint, dark] = [body.of('paint'), body.of('dark')];
  const folds = creaseEdges(skin);
  skin.panel(paint, dark, GIRTH, lines.quarter, [], GAP_M, folds);
  body.moved(new Matrix4().makeScale(-1, 1, 1), () => {
    const lid = skin.polygon(GIRTH, skin.near(GIRTH, [0.848, 0.892, 1.5], [0.85, 0.882, 1.665], [0.727, 1.003, 1.635], [0.727, 1.006, 1.475]), 0.022);
    skin.panel(paint, dark, GIRTH, lines.quarter, [{ loop: lid, edge: 'gap' }], GAP_M, folds);
    skin.panel(paint, dark, GIRTH, lid, [], GAP_M, folds);
  });
}
