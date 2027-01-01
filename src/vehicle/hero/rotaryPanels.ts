// 雙座轉子跑車的鈑金與窗戶。只做右半邊。
import { Matrix4 } from 'three';
import type { Buckets } from './bucket';
import type { HeroPart } from './finish';
import { LINING_DEPTH_M } from './fittings';
import { cutPanel } from './gtcoupeParts';
import { Skin, type Loop } from './panels';
import { GAP_M, GIRTH, type RotaryLines } from './rotaryLines';
import { rotaryDuctField } from './rotaryShape';
import { TOP_VIEW } from './surface';

/** 玻璃比鈑金低多少。 */
const GLASS_DEPTH_M = 0.005;
/** 窗框朝車內的那一圈多寬，也是擋風玻璃印在玻璃上的黑邊；後窗的黑邊寬得多。 */
export const FRAME_M = 0.026;
const REAR_BAND_M = 0.048;
/** 後窗的框往車內多深：下面兩個角的鈑金壓得低，淺了會從框底下看出去。 */
const REAR_FRAME_DEPTH_M = 0.036;

/** 右半邊的鈑金與玻璃；後葉子板連著車頂的那一片左右不同，另外做。 */
export function buildRotaryBody(skin: Skin, lines: RotaryLines, body: Buckets<HeroPart>): void {
  const paint = body.of('paint');
  const dark = body.of('dark');
  const trim = body.of('trim');
  const { cuts } = lines;
  skin.panel(paint, dark, TOP_VIEW, lines.bonnet, [], GAP_M);
  cutPanel(skin, paint, dark, GIRTH, lines.wing, [{ loop: lines.insert, edge: 'gap' }], GAP_M, cuts);
  buildVent(skin, lines, body);
  skin.panel(paint, dark, GIRTH, lines.door, [], GAP_M);
  skin.panel(paint, dark, TOP_VIEW, lines.hatch, [{ loop: lines.rearWindow, edge: 0.004 }], GAP_M);
  skin.fill(trim, TOP_VIEW, lines.cowl, [], -0.002, 0.008);
  glaze(skin, body, lines.windscreen, FRAME_M, LINING_DEPTH_M);
  glaze(skin, body, lines.rearWindow, REAR_BAND_M, REAR_FRAME_DEPTH_M);
  // 後窗的黑邊比窗框寬，從車內、從另一側斜斜看過去也是黑的。
  skin.border(trim, lines.rearWindow, [
    [FRAME_M, GLASS_DEPTH_M + 0.001, 180],
    [REAR_BAND_M, GLASS_DEPTH_M + 0.001, 180],
  ]);
  // 側窗：黑色的膠框連著前後兩塊黑塑膠，中間開一個洞放玻璃。
  skin.panel(trim, dark, GIRTH, lines.sideWindow, [{ loop: lines.sideGlass, edge: GLASS_DEPTH_M + 0.002 }], 0.002);
  skin.fill(body.of('glass'), GIRTH, lines.sideGlass, [], -0.002, GLASS_DEPTH_M);
  skin.border(trim, lines.sideGlass, [
    [0, LINING_DEPTH_M, -90],
    [0, GLASS_DEPTH_M, -90],
  ]);
}

/** 出風口：飾板、斜斜凹進去的底、被唇遮住的黑洞。 */
function buildVent(skin: Skin, { insert, vent }: RotaryLines, body: Buckets<HeroPart>): void {
  const paint = body.of('paint');
  skin.panel(paint, body.of('dark'), GIRTH, insert, [{ loop: vent, edge: 0.006 }], GAP_M);
  const duct = new Skin(rotaryDuctField, skin.grain);
  duct.fill(paint, GIRTH, vent, [], -0.002, 0.004);
  skin.border(body.of('dark'), vent, [
    [0, 0.05, -90],
    [0, 0.006, -90],
  ]);
}

/** 一片窗：外面一圈印在玻璃上的亮黑邊、玻璃、朝車內的窗框。 */
function glaze(skin: Skin, body: Buckets<HeroPart>, opening: Loop, bandM: number, frameDepthM: number): void {
  skin.border(body.of('gloss'), opening, [
    [bandM, GLASS_DEPTH_M - 0.0015, 0],
    [0.006, GLASS_DEPTH_M - 0.0015, -5],
    ...(skin.fine
      ? ([
          [0.004, 0.003, -30],
          [0.0015, 0.0025, 30],
          [0, 0.012, 90],
        ] as const)
      : ([[0, 0.004, 0]] as const)),
  ]);
  skin.fill(body.of('glass'), TOP_VIEW, opening, [], FRAME_M - 0.003, GLASS_DEPTH_M);
  skin.border(body.of('trim'), opening, [
    [FRAME_M, frameDepthM, -90],
    [FRAME_M, GLASS_DEPTH_M, -90],
  ]);
}

/** 門檻＋後葉子板＋車頂＋A 柱：油箱蓋只在左邊。 */
export function buildRotaryQuarters(skin: Skin, lines: RotaryLines, body: Buckets<HeroPart>): void {
  const [paint, dark] = [body.of('paint'), body.of('dark')];
  const build = (openings: Parameters<typeof cutPanel>[5]): void =>
    cutPanel(skin, paint, dark, GIRTH, lines.quarter, openings, GAP_M, lines.cuts);
  build([]);
  body.moved(new Matrix4().makeScale(-1, 1, 1), () => {
    build([{ loop: lines.fuelLid, edge: 'gap' }]);
    skin.panel(paint, dark, GIRTH, lines.fuelLid, [], GAP_M);
  });
}
