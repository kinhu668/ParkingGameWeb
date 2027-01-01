// 全尺寸休旅車的鈑金與玻璃：照 suvLines.ts 的線一片一片切。
import { Matrix4 } from 'three';
import type { Bucket, Buckets, Point } from '../hero/bucket';
import type { HeroPart } from '../hero/finish';
import type { SurfaceLine } from '../hero/panels';
import { loft } from '../hero/parts';
import { REAR_VIEW, SIDE_VIEW, TOP_VIEW } from '../hero/surface';
import type { StreetSkin } from './skin';
import { GIRTH, HOOD_WRAP, NOSE_WALL, TAIL_WALL, type SuvLines } from './suvLines';
import { AXLE_M, CREASE_Y_M, FLARE_M, shoulderY, WHEEL } from './suvShape';
import { pane } from './windows';

const GAP_M = 0.005;
const PLATE_DEPTH_M = 0.035;
/** 前、後門把手指伸進去的凹槽：沿車身、高度的範圍。 */
const CUPS = [
  [[-0.005, 0.125], [1.06, 1.112]],
  [[1.07, 1.2], [1.078, 1.13]],
] as const;

/** 車身的三張皮：本體、沒有保險桿的尾門、車頂後緣的擾流板。 */
export interface SuvSkins {
  readonly skin: StreetSkin;
  readonly gate: StreetSkin;
  readonly spoiler: StreetSkin;
}

export function buildSuvBody({ skin, gate, spoiler }: SuvSkins, lines: SuvLines, body: Buckets<HeroPart>): void {
  const [paint, dark, trim] = [body.of('paint'), body.of('dark'), body.of('trim')];
  const folds = creaseEdges(skin);
  skin.panel(paint, dark, GIRTH, lines.fender, [], GAP_M, folds);
  for (const [door, [across, up]] of [[lines.frontDoor, CUPS[0]], [lines.rearDoor, CUPS[1]]] as const) {
    const cup = skin.rect(SIDE_VIEW, across, up, 0.024);
    skin.panel(paint, dark, SIDE_VIEW, door, skin.fine ? [{ loop: cup, edge: 0.005 }] : [], GAP_M, folds);
    if (skin.fine) {
      skin.border(paint, cup, [[0.014, 0.013, -25], [0.004, 0.01, -60], [-0.0025, 0.004, -75]]);
      skin.fill(paint, SIDE_VIEW, cup, [], 0.014, 0.013);
    }
  }
  skin.panel(paint, dark, SIDE_VIEW, lines.rocker, [], GAP_M);
  skin.panel(paint, dark, TOP_VIEW, lines.roof, [], GAP_M);
  skin.panel(paint, dark, HOOD_WRAP, lines.hood, [], GAP_M);
  skin.panel(paint, dark, NOSE_WALL, lines.frontBumper, [{ loop: lines.intake, edge: 0.02 }], GAP_M);
  skin.panel(trim, dark, NOSE_WALL, lines.chin, [], GAP_M);
  skin.panel(paint, dark, TAIL_WALL, lines.rearBumper, [{ loop: lines.hitch, edge: 0.01 }], GAP_M);
  spoiler.panel(paint, dark, GIRTH, lines.spoiler, [], GAP_M);
  spoilerFloor(paint, lines.spoilerLow);

  gate.panel(paint, dark, REAR_VIEW, lines.gate, [{ loop: lines.plateRecess, edge: 0.006 }], GAP_M);
  // 後車牌的凹槽：四壁斜著收到底。
  gate.border(paint, lines.plateRecess, [[0.014, PLATE_DEPTH_M, -35], [-GAP_M / 2, 0.005, -65]]);
  gate.fill(paint, REAR_VIEW, lines.plateRecess, [], 0.014, PLATE_DEPTH_M);
  bumperStep(gate, lines, body);
  lines.arches.forEach((arch) => skin.archLip(paint, arch));

  pane(skin, body, TOP_VIEW, lines.windscreen, 0.035);
  pane(gate, body, REAR_VIEW, lines.rearWindow, 0.035);
  skin.fill(trim, TOP_VIEW, lines.cowl, [], 0.002, 0.006);
}

/** 擾流板的底面：從下緣往前走到尾門玻璃的上緣。 */
function spoilerFloor(paint: Bucket, low: SurfaceLine): void {
  const row = (aheadM: number, upM: number): Point[] => low.map(({ x, y, z, nz }) => [x, y + upM, z - aheadM * Math.max(nz, 0)]);
  loft(paint, [row(0.001, 0.0005), row(0.11, 0.012)], () => [0, -1, 0]);
}

/** 後保險桿上面的黑色踏板，與它兩頭那兩塊肩的內側。 */
function bumperStep(gate: StreetSkin, { stepEdge, stepEnd }: SuvLines, body: Buckets<HeroPart>): void {
  const back = (x: number, y: number): number => gate.spot(REAR_VIEW, x, y).z - 0.01;
  const row = (upM: number, aheadM: number): Point[] => stepEdge.map(({ x, y, z }) => [x, y + upM, z - aheadM]);
  loft(body.of('trim'), [row(-0.002, 0.006), row(0.002, -0.001), row(0.022, 0), row(0.032, 0.01), stepEdge.map(({ x }) => [x, 0.702, back(x, 0.702)])], () => [0, 0.6, 1]);
  loft(body.of('paint'), [stepEnd.map(({ x, y, z }): Point => [x + 0.0025, y, z]), stepEnd.map(({ x, y, z }): Point => [x + 0.0025, y, Math.min(back(x, y), z)])], () => [-1, 0, 0]);
}

/** 肩線、車門的稜、輪拱外面那一圈的上下兩邊：三角形的邊沿著走，亮光才是一條直的。 */
export function creaseEdges(skin: StreetSkin): SurfaceLine[] {
  const along = (y: (z: number) => number, stations: readonly number[]): SurfaceLine => skin.trace(SIDE_VIEW, stations.map((z) => [z, y(z)] as const));
  const shoulder = [-1.85, -1.6, -1.1, -0.5, 0.2, 0.9, 1.6, 2.1];
  const crease = [-0.8, -0.3, 0.3, 0.84];
  // 前面那一圈在車門的縫前面就停：兩條線幾乎平行，連不成三角形。
  const rings = [-AXLE_M, AXLE_M].flatMap((axle) => FLARE_M.map((radius) => skin.arch(SIDE_VIEW, [axle, WHEEL.radiusM], radius, axle < 0 ? Math.acos(0.49 / radius) : 0.3, Math.PI - 0.3)));
  return [
    ...[0.035, 0, -0.04].map((up) => along((z) => shoulderY(z) + up, shoulder)),
    along(() => CREASE_Y_M + 0.03, crease),
    along(() => CREASE_Y_M - 0.055, crease),
    ...(skin.fine ? rings : []),
  ];
}

/** 後葉子板：油箱蓋只在左邊，所以兩邊分開做，不在 mirrored 裡。 */
export function buildSuvQuarters(skin: StreetSkin, lines: SuvLines, body: Buckets<HeroPart>): void {
  const [paint, dark] = [body.of('paint'), body.of('dark')];
  const folds = creaseEdges(skin);
  const window = { loop: lines.quarterWindow, edge: 0.004 } as const;
  skin.panel(paint, dark, GIRTH, lines.quarter, [window], GAP_M, folds);
  body.moved(new Matrix4().makeScale(-1, 1, 1), () => {
    if (!skin.fine) {
      skin.panel(paint, dark, GIRTH, lines.quarter, [window], GAP_M, folds);
      return;
    }
    const lid = skin.polygon(GIRTH, [[1.95, 0.985], [2.12, 0.985], [2.12, 1.12], [1.95, 1.12]].map(([z, y]) => skin.spot(SIDE_VIEW, z!, y!)).map(({ x, y, z }) => skin.near(GIRTH, [x, y, z])[0]!), 0.025);
    skin.panel(paint, dark, GIRTH, lines.quarter, [window, { loop: lid, edge: 'gap' }], GAP_M, folds);
    skin.panel(paint, dark, GIRTH, lid, [], GAP_M, folds);
  });
  body.mirrored(() => pane(skin, body, SIDE_VIEW, lines.quarterWindow, 0.022));
}
