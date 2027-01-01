// 雙座轉子跑車的殼裡面：車頂與窗柱的襯、座椅後面到後窗下緣的平台、輪拱的內襯、車底。右半邊。
import type { Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import { deck, FLOOR_Y_M, LINING_DEPTH_M, wheelWell } from './fittings';
import { splitAt } from './gtcoupeParts';
import { LINING_GRAIN, Skin } from './panels';
import { GIRTH, type RotaryLines } from './rotaryLines';
import { FRAME_M } from './rotaryPanels';
import { rotaryField } from './rotaryShape';
import { SIDE_VIEW, TOP_VIEW } from './surface';

/** 輪拱：圓心的高度與 z、半徑（整條輪弧都在裡面）、內壁離中線多遠（前輪要留轉向的空間）。 */
const FRONT_WELL = { zM: -1.245, yM: 0.3, radiusM: 0.379, innerXM: 0.42 } as const;
const REAR_WELL = { zM: 1.15, yM: 0.3, radiusM: 0.383, innerXM: 0.57 } as const;
/** 內襯、地板離外皮的表面多遠。 */
const SHEET_M = 0.012;
/** 下巴後面的底板多高。 */
const TRAY_Y_M = 0.165;

export function buildRotaryInside(skin: Skin, lines: RotaryLines, body: Buckets<HeroPart>): void {
  // 襯：車頂的中線 → 後窗的側緣 → 側窗底下往前 → A 柱 → 前擋的上緣。後面藏在後窗黑邊的底下。
  const { screenSide, screenTop, rearWindow } = lines.frames;
  const [windowSide] = splitAt(rearWindow, skin.spot(TOP_VIEW, 0.525, 1.385));
  const lining = skin.loop(
    [
      skin.trace(TOP_VIEW, [screenTop[0]!, rearWindow[0]!]),
      windowSide,
      skin.trace(SIDE_VIEW, [windowSide.at(-1)!, [1.36, 0.79], [1.2, 0.75], [0.9, 0.735], [0.4, 0.745], [-0.1, 0.745], [-0.4, 0.755], screenSide[0]!]),
      screenSide,
      screenTop,
    ],
    0,
  );
  const sheet = new Skin(rotaryField, skin.fine ? LINING_GRAIN : skin.grain);
  sheet.fill(
    body.of('headliner'),
    GIRTH,
    lining,
    [lines.sideGlass],
    [-(FRAME_M + 0.0005), -0.0005],
    LINING_DEPTH_M,
    { inward: true },
  );

  const wall = (z: number, y: number): number => skin.spot(SIDE_VIEW, z, y).x - SHEET_M;
  // 平台的前緣和座椅後面的隔板一樣高。窗框後面豎起來的那一片照著掀背門的弧度越高越窄：擋住窗框底下的縫，又不戳穿鈑金。
  const platform = (
    [
      [0.855, 0.8005],
      [1.1, 0.804],
      [1.35, 0.812],
      [1.612, 0.812],
    ] as const
  ).map(([z, y]): Point => [z, y, Math.min(wall(z, y) - 0.008, 0.74)]);
  const back: Point[] = [
    [1.612, 0.822, wall(1.612, 0.822)],
    [1.612, 0.822, wall(1.612, 0.835)],
    ...[0.835, 0.86, 0.89].map((y): Point => [1.612, y, wall(1.612, y)]),
  ];
  deck(body.of('cabinTrim'), [...platform, ...back], 'up');

  const dark = body.of('dark');
  for (const { zM, yM, radiusM, innerXM } of [FRONT_WELL, REAR_WELL]) {
    wheelWell(dark, { axleZM: zM, hubYM: yM, radiusM, innerXM }, wall, skin.fine ? 22 : 8);
  }
  // 車底：下巴後面是一塊低的平板，經過輪子的地方縮窄。
  const reach = ({ yM, radiusM }: typeof FRONT_WELL | typeof REAR_WELL): number =>
    Math.sqrt(radiusM ** 2 - (yM - FLOOR_Y_M) ** 2);
  const [front, rear] = [FRONT_WELL, REAR_WELL];
  const [frontFrom, frontTo] = [front.zM - reach(front), front.zM + reach(front)];
  const [rearFrom, rearTo] = [rear.zM - reach(rear), rear.zM + reach(rear)];
  const side = (z: number, y: number): Point => [z, y, wall(z, y)];
  deck(
    dark,
    [
      [-2.0, TRAY_Y_M, 0.3],
      [-1.93, TRAY_Y_M, 0.55],
      [-1.8, TRAY_Y_M, 0.76],
      [frontFrom, TRAY_Y_M, 0.8],
      [frontFrom, TRAY_Y_M, front.innerXM],
      [frontFrom, FLOOR_Y_M, front.innerXM],
      [frontTo, FLOOR_Y_M, front.innerXM],
      side(frontTo, FLOOR_Y_M),
      side(-0.4, FLOOR_Y_M),
      side(0.4, FLOOR_Y_M),
      side(rearFrom, FLOOR_Y_M),
      [rearFrom, FLOOR_Y_M, rear.innerXM],
      [rearTo, FLOOR_Y_M, rear.innerXM],
      [rearTo, 0.28, rear.innerXM],
      side(rearTo, 0.28),
      side(1.8, 0.305),
      side(1.94, 0.33),
    ],
    'down',
  );
}
