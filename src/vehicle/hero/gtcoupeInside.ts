// 雙門四驅跑車的殼裡面：車頂與窗柱的襯、後擋下面的平台、輪拱的內襯、車底。右半邊。
import type { Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import { deck, FLOOR_Y_M, LINING_DEPTH_M, wheelWell } from './fittings';
import { FRAME_M, GIRTH, sillSkin, type GtcoupeLines } from './gtcoupeLines';
import { gtcoupeField } from './gtcoupeShape';
import { LINING_GRAIN, Skin } from './panels';
import { SIDE_VIEW } from './surface';

/** 內襯的外緣要蓋過前後擋的黑框，才不會有縫透光。 */
const LINING_EDGE_M = -(FRAME_M.screen + 0.0005);
/** 輪拱：圓心的高度與 z、半徑（最遠的那段輪弧也在裡面）、內壁離中線多遠（前輪要留轉向的空間）。 */
const FRONT_WELL = { zM: -1.3265, yM: 0.339, radiusM: 0.364, innerXM: 0.42 } as const;
const REAR_WELL = { zM: 1.305, yM: 0.34, radiusM: 0.381, innerXM: 0.57 } as const;
/** 內襯、地板離外皮的表面多遠。 */
const SHEET_M = 0.012;
/** 前下巴後面的底板多高。 */
const TRAY_Y_M = 0.152;

export function buildGtcoupeInside(
  skin: Skin,
  lines: GtcoupeLines,
  body: Buckets<HeroPart>,
): void {
  const lining = new Skin(gtcoupeField, skin.fine ? LINING_GRAIN : skin.grain);
  lining.fill(
    body.of('headliner'),
    GIRTH,
    lines.lining,
    [lines.doorWindow, lines.quarterWindow],
    [LINING_EDGE_M, -FRAME_M.side, -FRAME_M.side],
    LINING_DEPTH_M,
    { inward: true },
  );
  const outer = sillSkin(skin);
  const sheet = (z: number, y: number): number => outer.spot(SIDE_VIEW, z, y).x - SHEET_M;
  const trim = body.of('cabinTrim');
  // 後座椅背到後擋下緣的平台。
  const shelf = [
    [1.0, 0.9],
    [1.2, 0.925],
    [1.4, 0.95],
    [1.56, 0.985],
  ] as const;
  deck(
    trim,
    shelf.map(([z, y]): Point => [z, y, Math.min(sheet(z, y) - 0.008, 0.72)]),
    'up',
  );

  // 從駕駛座往斜後方看，後座旁邊露出來的一點地板，和後輪拱朝車內的那一面。
  const edge = [0.6, 0.95].map((z): Point => [z, FLOOR_Y_M, sheet(z, FLOOR_Y_M)]);
  deck(trim, edge, 'up');
  const { zM: axle, yM: hub, radiusM: well, innerXM: inner } = REAR_WELL;
  const arc = Array.from({ length: 9 }, (_, i) => {
    const angle = (Math.PI * (i + 1)) / 10;
    const [y, z] = [hub + (well + 0.004) * Math.sin(angle), axle + (well + 0.004) * Math.cos(angle)];
    return { inside: [inner, y, z], outside: [sheet(z, y), y, z] } as const;
  });
  arc.slice(1).forEach((next, i) => {
    const { inside, outside } = arc[i]!;
    trim.flat(inside, outside, next.outside, next.inside);
    trim.flat(inside, next.inside, [inner, hub, next.inside[2]], [inner, hub, inside[2]]);
  });

  const dark = body.of('dark');
  for (const { zM, yM, radiusM, innerXM } of [FRONT_WELL, REAR_WELL]) {
    wheelWell(
      dark,
      { axleZM: zM, hubYM: yM, radiusM, innerXM },
      sheet,
      skin.fine ? 22 : 8,
    );
  }
  // 車底：前下巴後面是一塊低的平板，經過輪子的地方縮窄。
  const reach = ({ yM, radiusM }: typeof FRONT_WELL | typeof REAR_WELL): number =>
    Math.sqrt(radiusM ** 2 - (yM - FLOOR_Y_M) ** 2);
  const [front, rear] = [FRONT_WELL, REAR_WELL];
  const [frontFrom, frontTo] = [front.zM - reach(front), front.zM + reach(front)];
  const [rearFrom, rearTo] = [rear.zM - reach(rear), rear.zM + reach(rear)];
  const side = (z: number, y: number): Point => [z, y, sheet(z, y)];
  deck(
    dark,
    [
      [-2.19, TRAY_Y_M, 0.38],
      [-2.1, TRAY_Y_M, 0.6],
      [-2.0, TRAY_Y_M, 0.72],
      [-1.88, TRAY_Y_M, 0.77],
      [frontFrom, TRAY_Y_M, 0.825],
      [frontFrom, TRAY_Y_M, front.innerXM],
      [frontFrom, FLOOR_Y_M, front.innerXM],
      [frontTo, FLOOR_Y_M, front.innerXM],
      side(frontTo, FLOOR_Y_M),
      side(-0.4, FLOOR_Y_M),
      side(0.4, FLOOR_Y_M),
      side(rearFrom, FLOOR_Y_M),
      [rearFrom, FLOOR_Y_M, rear.innerXM],
      [rearTo, FLOOR_Y_M, rear.innerXM],
      [rearTo, 0.27, rear.innerXM],
      side(rearTo, 0.27),
      side(1.85, 0.29),
      [2.0, 0.3, sheet(2.0, 0.3)],
      [2.09, 0.31, 0.62],
    ],
    'down',
  );
}
