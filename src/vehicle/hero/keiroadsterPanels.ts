// 輕型敞篷車的鈑金：引擎蓋（連著翼子板）、前輪後面的側板、車門、後葉子板、行李廂蓋，以及門後的進氣口。右半邊。
import type { Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import { cutPanel } from './gtcoupeParts';
import { BOOT_WRAP, DOME, GAP_M, GIRTH, type KeiroadsterLines } from './keiroadsterLines';
import { doorCrease, doorLedge } from './keiroadsterShape';
import { openEdge, type FlatKnot, type ProfilePoint, type Skin, type SurfaceLine } from './panels';
import { loft } from './softtopParts';
import { SIDE_VIEW, type Curve } from './surface';

/** 輪拱、門檻的邊往裡折多深。 */
const RETURN_M = 0.022;

export function buildKeiroadsterBody(skin: Skin, lines: KeiroadsterLines, body: Buckets<HeroPart>): void {
  const paint = body.of('paint');
  const dark = body.of('dark');
  const { open, side, doorSkin } = lines;
  /** 門上稜線、門下緣稜線的折線：彎的頭、中間、尾各一條，三角形才沿著它排。 */
  const level = (at: Curve, asides: readonly number[]): SurfaceLine[] =>
    skin.fine ? asides.map((aside) => doorSkin.trace(SIDE_VIEW, [-0.62, -0.3, 0, 0.3, 0.47, 0.56].map((z) => [z, at(z) + aside] as const))) : [];
  cutPanel(skin, paint, dark, DOME, lines.bonnet, [], GAP_M, { lines: [open.wingArch, open.wingLow], returnM: RETURN_M });
  cutPanel(side, paint, dark, SIDE_VIEW, lines.sidePanel, [], GAP_M, { lines: [open.panelArch, open.panelLow], returnM: RETURN_M });
  doorSkin.panel(paint, dark, GIRTH, lines.door, skin.fine ? [{ loop: lines.handleCup, edge: 0.002 }] : [], GAP_M, [
    ...level(doorCrease, [0.0035, -0.0035, -0.0105, -0.0175]),
    ...level(doorLedge, [-0.006, 0.006, 0.0155, 0.027]),
  ]);
  cutPanel(skin, paint, dark, GIRTH, lines.quarter, [], GAP_M, { lines: [open.quarterArch, open.sillLow], returnM: RETURN_M });
  skin.panel(paint, dark, BOOT_WRAP, lines.boot, [], GAP_M);
  buildIntake(skin, lines, body);
}

/** 進氣口飾框的斷面，由口子裡往外：直的內壁、捲進去的圓唇、縫邊。 */
const LIP: readonly ProfilePoint[] = [
  [0.0175, 0.018, -90],
  [0.0175, 0.0105, -85],
  [0.0165, 0.006, -62],
  [0.014, 0.0026, -38],
  [0.011, 0.0008, -18],
  [0.0075, 0, 0],
  [0.0022, 0, 0],
  [0.0008, 0.0006, 45],
  [0.0004, 0.005, 70],
];
/** 門後面的斜坡：離門邊多遠、比門板沉多深。從前面看，斜坡的盡頭和圓唇之間就是黑的風道。 */
const RAMP: readonly FlatKnot[] = [
  [0.002, 0.01],
  [0.002, 0.0035],
  [0.0035, 0.0022],
  [0.012, 0.0036],
  [0.024, 0.0072],
  [0.036, 0.0118],
  [0.048, 0.0172],
  [0.058, 0.0225],
];
const DUCT_M = 0.075;

/** 門後的進氣口：一圈車身色的飾框、接著門板往裡斜下去的坡、後面的黑洞。 */
function buildIntake(skin: Skin, { intake, mouth, doorEdge }: KeiroadsterLines, body: Buckets<HeroPart>): void {
  const paint = body.of('paint');
  skin.border(paint, openEdge(intake), LIP, true);
  // 由下往上走，法線才朝外。
  const edge = doorEdge.filter(({ y }) => y < 0.688).reverse();
  loft(paint, RAMP.map(([awayM, deepM]) => edge.map(({ x, y, z }): Point => [x - deepM, y, z + awayM])));
  skin.recess(body.of('dark'), SIDE_VIEW, mouth, 0.016, DUCT_M);
}
