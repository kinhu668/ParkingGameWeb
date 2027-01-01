// 皮卡車室與貨斗外側的鈑金和玻璃：照 pickupLines.ts 的線一片一片切。只做右半邊。
import { Matrix4 } from 'three';
import type { Buckets } from '../hero/bucket';
import type { HeroPart } from '../hero/finish';
import { bowl } from '../hero/fittings';
import { openEdge, type ProfilePoint, type SurfaceLine } from '../hero/panels';
import { REAR_VIEW, SIDE_VIEW, TOP_VIEW } from '../hero/surface';
import { CAB_WRAP, FENDER_WRAP, HOOD_WRAP, NOSE_WALL, TAIL_WALL, type BedLines, type CabLines } from './pickupLines';
import { CREASE_Y_M, domeX, GATE, pressTop, SHOULDER_Y_M } from './pickupShape';
import type { StreetSkin } from './skin';
import { daylight, pane } from './windows';

const GAP_M = 0.005;
/** 前、後門把手指伸進去的凹槽：沿車身、高度的範圍。 */
const CUPS = [
  [[-0.262, -0.14], [1.058, 1.112]],
  [[0.682, 0.804], [1.073, 1.127]],
] as const;
/** 輪拱外面那一圈寬的飾邊：由鈑金往輪子排。 */
const FLARE: readonly ProfilePoint[] = [[0.082, 0.001, -50], [0.07, -0.011, -50], [0.058, -0.016, -8], [0.012, -0.018, 8], [0.002, -0.011, 60], [0.002, 0.024, 90]];
const PLAIN_FLARE: readonly ProfilePoint[] = [[0.08, 0, -40], [0.06, -0.016, -8], [0, -0.016, 30], [0.002, 0.024, 90]];

export function buildCab(skin: StreetSkin, lines: CabLines, body: Buckets<HeroPart>): void {
  const [paint, dark, trim] = [body.of('paint'), body.of('dark'), body.of('trim')];
  const folds = sideFolds(skin, -1.9, 0.94);
  const dome = [0.03, -0.03].map((aside) => skin.trace(TOP_VIEW, [-2.5, -2.3, -2, -1.75, -1.49].map((z) => [domeX(z) + aside, z] as const)));
  skin.panel(paint, dark, HOOD_WRAP, lines.hood, [], GAP_M, dome);
  skin.panel(paint, dark, FENDER_WRAP, lines.fender, [], GAP_M, folds);
  skin.panel(paint, dark, NOSE_WALL, lines.valance, [], GAP_M);
  for (const [door, [across, up]] of [[lines.frontDoor, CUPS[0]], [lines.rearDoor, CUPS[1]]] as const) {
    const cup = skin.rect(SIDE_VIEW, across, up, 0.022);
    skin.panel(paint, dark, SIDE_VIEW, door, skin.fine ? [{ loop: cup, edge: 0.005 }] : [], GAP_M, folds);
    if (skin.fine) {
      bowl(paint, cup, 0.004, 0.018);
    }
  }
  skin.panel(paint, dark, CAB_WRAP, lines.frame, [], GAP_M);
  skin.panel(paint, dark, TOP_VIEW, lines.roof, [], GAP_M);
  skin.panel(paint, dark, REAR_VIEW, lines.back, [{ loop: lines.rearWindow, edge: 0.006 }], GAP_M);
  skin.border(paint, openEdge(lines.arch), skin.fine ? FLARE : PLAIN_FLARE, true);

  daylight(skin, body, SIDE_VIEW, lines.daylight, lines.panes, 'gloss', 0.009);
  pane(skin, body, TOP_VIEW, lines.windscreen, 0.03);
  pane(skin, body, REAR_VIEW, lines.rearWindow, 0.022);
  skin.fill(trim, TOP_VIEW, lines.cowl, [], 0.002, 0.006);
}

/** 肩線與門板下面那道稜：上下兩邊各一條三角形的邊沿著走，亮光才是一條直的。 */
function sideFolds(skin: StreetSkin, fromZ: number, toZ: number): SurfaceLine[] {
  const line = (y: number): SurfaceLine => skin.trace(SIDE_VIEW, Array.from({ length: 6 }, (_, i) => [fromZ + ((toZ - fromZ) * i) / 5, y] as const));
  return [SHOULDER_Y_M + 0.014, SHOULDER_Y_M - 0.014, CREASE_Y_M + 0.011, CREASE_Y_M - 0.011].map(line);
}

/** 尾門：上緣底下那道折線、梯形凹面的上緣。 */
export function buildTailgate(skin: StreetSkin, lines: BedLines, body: Buckets<HeroPart>): void {
  const paint = body.of('paint');
  const across = (y: (x: number) => number, xs: readonly number[]): SurfaceLine => skin.trace(REAR_VIEW, xs.map((x) => [x, y(x)] as const));
  const press = [0, 0.25, 0.47, 0.5, 0.542, 0.585, 0.62, 0.69, 0.765];
  // 斜面的頭、中間、尾各一條：中間那一條的法線最斜，少了它斜面會是平的亮度。
  const folds = [0.014, 0, -0.014].flatMap((off) => [across(() => GATE.scoopY + off, [0, 0.3, 0.6, 0.765]), across((x) => pressTop(x) + off, press)]);
  skin.panel(paint, body.of('dark'), REAR_VIEW, lines.tailgate, [], GAP_M, folds);
}

/** 貨斗的側板：油箱蓋只在左邊，所以兩邊分開做，不在 mirrored 裡。 */
export function buildBedSides(skin: StreetSkin, lines: BedLines, body: Buckets<HeroPart>): void {
  const [paint, dark] = [body.of('paint'), body.of('dark')];
  const folds = sideFolds(skin, 1.12, 2.42);
  const lamp = { loop: lines.tailLamp, edge: 0.006 };
  skin.panel(paint, dark, TAIL_WALL, lines.side, [lamp], GAP_M, folds);
  body.moved(new Matrix4().makeScale(-1, 1, 1), () => {
    const lid = skin.disc(TAIL_WALL, ...(skin.near(TAIL_WALL, [0.94, 1.065, 1.232])[0] as [number, number]), 0.078);
    skin.panel(paint, dark, TAIL_WALL, lines.side, [lamp, { loop: lid, edge: 'gap' }], GAP_M, folds);
    skin.panel(paint, dark, TAIL_WALL, lid, [], GAP_M);
  });
  for (const mirror of [1, -1]) {
    body.moved(new Matrix4().makeScale(mirror, 1, 1), () => skin.border(paint, openEdge(lines.arch), skin.fine ? FLARE : PLAIN_FLARE, true));
  }
}
