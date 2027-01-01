// 廂型車的鈑金與玻璃：照 minivanLines.ts 的線一片一片切。只做右半邊。
import { Matrix4 } from 'three';
import type { Buckets } from '../hero/bucket';
import type { HeroPart } from '../hero/finish';
import { bowl } from '../hero/fittings';
import { openEdge, type SurfaceLine } from '../hero/panels';
import { SIDE_VIEW, TOP_VIEW } from '../hero/surface';
import { GATE_WRAP, GIRTH, HOOD_WRAP, NOSE_WALL, TAIL_WALL, type MinivanLines } from './minivanLines';
import { creaseY, ridgeY } from './minivanShape';
import type { StreetSkin } from './skin';
import { daylight, pane } from './windows';

const GAP_M = 0.005;
/** 前門、滑門把手指伸進去的凹槽：沿車身、高度的範圍。 */
const CUPS = [
  [[-0.235, -0.09], [0.892, 0.957]],
  [[0.17, 0.315], [0.915, 0.98]],
] as const;

export function buildMinivanBody(skin: StreetSkin, lines: MinivanLines, body: Buckets<HeroPart>): void {
  const [paint, dark, trim] = [body.of('paint'), body.of('dark'), body.of('trim')];
  const folds = creaseEdges(skin);
  skin.panel(paint, dark, GIRTH, lines.fender, [], GAP_M, folds);
  for (const [door, [across, up]] of [[lines.frontDoor, CUPS[0]], [lines.slidingDoor, CUPS[1]]] as const) {
    const cup = skin.rect(SIDE_VIEW, across, up, 0.03);
    skin.panel(paint, dark, SIDE_VIEW, door, skin.fine ? [{ loop: cup, edge: 0.005 }] : [], GAP_M, folds);
    if (skin.fine) {
      bowl(paint, cup, 0.004, 0.016);
    }
  }
  skin.panel(trim, dark, SIDE_VIEW, lines.rocker, [], GAP_M);
  skin.panel(paint, dark, TOP_VIEW, lines.roof, [], GAP_M);
  skin.panel(paint, dark, GIRTH, lines.canopy, [], GAP_M);
  skin.panel(paint, dark, HOOD_WRAP, lines.hood, [], GAP_M);
  skin.panel(paint, dark, GATE_WRAP, lines.gate, [], GAP_M);
  skin.panel(paint, dark, TAIL_WALL, lines.rearBumper, [], GAP_M);
  skin.panel(trim, dark, TAIL_WALL, lines.valance, [], GAP_M);
  skin.panel(paint, dark, NOSE_WALL, lines.frontBumper, [{ loop: lines.intake, edge: 0.02 }, { loop: lines.fogPocket, edge: 0.02 }], GAP_M);
  skin.panel(trim, dark, NOSE_WALL, lines.chin, [], GAP_M);
  lines.arches.forEach((arch) => skin.archLip(paint, arch));

  pane(skin, body, TOP_VIEW, lines.windscreen, 0.024);
  pane(skin, body, GATE_WRAP, lines.rearWindow, 0.05);
  skin.fill(trim, TOP_VIEW, lines.cowl, [], 0.002, 0.006);
  daylight(skin, body, GIRTH, lines.daylight, lines.panes, 'gloss', 0);
  // 滑門的滑軌：後側窗玻璃底下的一道溝。
  const rail = skin.polygon(SIDE_VIEW, [[1.33, 1.128], [2.04, 1.15], [2.03, 1.163], [1.33, 1.152]], 0.004);
  skin.fill(body.of('dark'), SIDE_VIEW, rail, [], 0, 0.0012);
  lines.sills.forEach((sill) => beltStrip(skin, body, sill));
}

/** 窗台的鍍鉻飾條：跨在窗帶的下緣，離開車身 4.5 公釐。 */
function beltStrip(skin: StreetSkin, body: Buckets<HeroPart>, sill: SurfaceLine): void {
  skin.border(body.of('chrome'), openEdge(sill), skin.fine
    ? [[0.01, 0.001, -75], [0.006, -0.0045, -20], [-0.006, -0.0045, 20], [-0.01, 0.001, 75]]
    : [[0.009, -0.001, -40], [-0.009, -0.003, 40]], skin.fine);
}

/** 稜線與彎鉤的圓角只有幾公分寬：上下兩邊各一條三角形的邊沿著走，亮光才是一條直的。 */
function creaseEdges(skin: StreetSkin): SurfaceLine[] {
  const along = (y: (z: number) => number, asideM: number, stations: readonly number[]): SurfaceLine => skin.trace(SIDE_VIEW, stations.map((z) => [z, y(z) + asideM] as const));
  const ridge = [-1.5, -1.2, -0.9, -0.4, 0.1, 0.5, 0.8, 1.1, 1.4, 1.7, 1.95];
  const crease = [-0.98, -0.85, -0.7, -0.5, -0.2, 0.2, 0.6, 1];
  return [along(ridgeY, 0.018, ridge), along(ridgeY, -0.018, ridge), along(creaseY, 0.014, crease), along(creaseY, -0.014, crease)];
}

/** 後葉子板：油箱蓋只在左邊，所以兩邊分開做，不在 mirrored 裡。 */
export function buildMinivanQuarters(skin: StreetSkin, lines: MinivanLines, body: Buckets<HeroPart>): void {
  const [paint, dark] = [body.of('paint'), body.of('dark')];
  const folds = creaseEdges(skin);
  skin.panel(paint, dark, GIRTH, lines.quarter, [], GAP_M, folds);
  body.moved(new Matrix4().makeScale(-1, 1, 1), () => {
    const lid = skin.polygon(GIRTH, skin.near(GIRTH, [0.911, 0.886, 1.36], [0.912, 0.886, 1.53], [0.877, 1.02, 1.525], [0.889, 1.015, 1.36]), 0.03);
    skin.panel(paint, dark, GIRTH, lines.quarter, skin.fine ? [{ loop: lid, edge: 'gap' }] : [], GAP_M, folds);
    if (skin.fine) {
      skin.panel(paint, dark, GIRTH, lid, [], GAP_M, folds);
    }
  });
}
