// 雙門四驅跑車的鈑金與窗戶。只做右半邊。
import { Matrix4 } from 'three';
import type { Buckets } from './bucket';
import type { HeroPart } from './finish';
import { LINING_DEPTH_M } from './fittings';
import {
  BONNET_WRAP,
  BOOT_WRAP,
  FRAME_M,
  GAP_M,
  GIRTH,
  sillSkin,
  type GtcoupeLines,
} from './gtcoupeLines';
import { cutPanel, stepRows } from './gtcoupeParts';
import { gtcoupeDoorField, gtcoupeLidField, HANDLE_BOWL, LID_FOLD } from './gtcoupeShape';
import { Skin, type FlatKnot, type Loop, type SurfaceLine } from './panels';
import { REAR_VIEW, SIDE_VIEW, TOP_VIEW, type Chart } from './surface';

/** 右半邊的鈑金與玻璃；後葉子板連著車頂的那一片左右不同，另外做。 */
export function buildGtcoupeBody(skin: Skin, lines: GtcoupeLines, body: Buckets<HeroPart>): void {
  const paint = body.of('paint');
  const dark = body.of('dark');
  const trim = body.of('trim');
  const { cuts, creases } = lines;
  const folds = (all: readonly SurfaceLine[]): readonly SurfaceLine[] => (skin.fine ? all : []);
  skin.panel(paint, dark, BONNET_WRAP, lines.bonnet, [], GAP_M, folds(lines.bonnetFolds));
  cutPanel(skin, paint, dark, GIRTH, lines.wing, [], GAP_M, cuts, creases);
  const door = skin.fine ? new Skin(gtcoupeDoorField, skin.grain) : skin;
  door.panel(paint, dark, GIRTH, lines.door, [], GAP_M, [...creases, ...bowlFolds(door)]);
  cutPanel(
    sillSkin(skin),
    paint,
    dark,
    SIDE_VIEW,
    lines.sill,
    [],
    GAP_M,
    lines.sillCuts,
    folds(lines.sillFolds),
  );
  const lid = new Skin(gtcoupeLidField, skin.grain);
  const { yM, edgeM, halfM } = LID_FOLD;
  const lidFolds = stepRows(yM, edgeM).map((y) =>
    lid.trace(REAR_VIEW, [
      [0.0004, y],
      [halfM / 2, y],
      [halfM, y],
    ]),
  );
  lid.panel(paint, dark, BOOT_WRAP, lines.lid, [], GAP_M, folds(lidFolds));
  if (skin.fine) {
    // 摺線不能碰到外框，中線上會斷 5 公釐：補一小片。
    const rows = stepRows(yM, edgeM).map((y) =>
      [0, 0.004].map((x) => {
        const p = lid.spot(REAR_VIEW, x, y);
        return paint.vertex(p.x, p.y, p.z + 0.0002, p.nx, p.ny, p.nz);
      }),
    );
    rows.slice(1).forEach((low, i) => paint.quad(low[0]!, low[1]!, rows[i]![1]!, rows[i]![0]!));
  }
  skin.fill(trim, TOP_VIEW, lines.cowl, [], -0.002, 0.009);
  glaze(skin, body, TOP_VIEW, lines.windscreen, FRAME_M.screen);
  glaze(skin, body, TOP_VIEW, lines.rearWindow, FRAME_M.screen);
  glaze(skin, body, GIRTH, lines.doorWindow, FRAME_M.side);
  glaze(skin, body, GIRTH, lines.quarterWindow, FRAME_M.side);
  skin.panel(body.of('gloss'), dark, GIRTH, lines.pillar, [], 0.003);
}

/** 玻璃比鈑金低多少。 */
const GLASS_DEPTH_M = 0.006;

/** 一片窗：外面一圈印在玻璃上的亮黑邊（照片裡太陽下也是全黑的）、玻璃、朝車內的窗框。 */
function glaze(
  skin: Skin,
  body: Buckets<HeroPart>,
  chart: Chart,
  opening: Loop,
  frameM: number,
): void {
  skin.border(body.of('gloss'), opening, [
    [frameM, GLASS_DEPTH_M - 0.0015, 0],
    [0.006, GLASS_DEPTH_M - 0.0015, -5],
    ...(skin.fine
      ? ([
          [0.004, 0.003, -30],
          [0.0015, 0.0025, 30],
          [0, 0.012, 90],
        ] as const)
      : ([[0, 0.004, 0]] as const)),
  ]);
  skin.fill(body.of('glass'), chart, opening, [], frameM - 0.003, GLASS_DEPTH_M);
  skin.border(body.of('trim'), opening, [
    [frameM, LINING_DEPTH_M, -90],
    [frameM, GLASS_DEPTH_M, -90],
  ]);
}

/** 門把後面那個碗的等高線：三角形沿著它們排，碗才是圓的。 */
function bowlFolds(door: Skin): SurfaceLine[] {
  const { zM, yM, halfZM, halfYM } = HANDLE_BOWL;
  const ring = (share: number): SurfaceLine =>
    door.trace(
      SIDE_VIEW,
      // 頭尾差一點點不碰在一起。
      Array.from({ length: 13 }, (_, i): FlatKnot => {
        const angle = (2 * Math.PI * Math.min(i, 11.9)) / 12;
        return [zM + share * halfZM * Math.cos(angle), yM + share * halfYM * Math.sin(angle)];
      }),
    );
  return door.fine ? [0.98, 0.8, 0.55, 0.25].map(ring) : [];
}

/** 後葉子板＋C 柱＋車頂＋A 柱：右邊開一個油箱蓋，左邊沒有。 */
export function buildGtcoupeQuarters(skin: Skin, lines: GtcoupeLines, body: Buckets<HeroPart>): void {
  const { cuts, creases, quarter, fuelLid } = lines;
  const build = (openings: Parameters<typeof cutPanel>[5]): void =>
    cutPanel(skin, body.of('paint'), body.of('dark'), GIRTH, quarter, openings, GAP_M, cuts, creases);
  build([{ loop: fuelLid, edge: 'gap' }]);
  skin.panel(body.of('paint'), body.of('dark'), GIRTH, fuelLid, [], GAP_M);
  body.moved(new Matrix4().makeScale(-1, 1, 1), () => build([]));
}
