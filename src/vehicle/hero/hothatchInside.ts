// 三門掀背車的殼裡面：車頂與窗柱的襯、行李廂、輪拱的內襯、車底。右半邊。
import type { PlayerCar } from '../playerCars';
import type { Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import { deck, FLOOR_Y_M, LINING_DEPTH_M, wheelWell } from './fittings';
import {
  BOOT_FLOOR_M,
  FRAME_M,
  GIRTH,
  HATCH_WRAP,
  type HothatchLines,
} from './hothatchPanels';
import { hothatchField } from './hothatchShape';
import { LINING_GRAIN, Skin } from './panels';
import { SIDE_VIEW, type Field } from './surface';

/** 輪拱的內襯比輪拱的邊大一圈；內壁離中線多遠：前輪要留轉向的空間。 */
const WELL_RADIUS_M = 0.37;
const FRONT_WELL_X_M = 0.42;
const REAR_WELL_X_M = 0.56;
/** 內襯、地板離外皮的表面多遠。 */
const SHEET_M = 0.012;
/** 側面到這麼低為止，再下面是側裙。 */
const SIDE_LOW_M = 0.27;

/** 內襯跟著比較鈍的車身走：腰線那麼尖的稜往裡退 2 cm，三角形會翻過來。 */
const calmField: Field = (x, y, z) =>
  (hothatchField(x, y - 0.015, z) + hothatchField(x, y, z) + hothatchField(x, y + 0.015, z)) / 3;

export function buildHothatchInside(
  car: PlayerCar,
  skin: Skin,
  lines: HothatchLines,
  body: Buckets<HeroPart>,
): void {
  const inward = { inward: true } as const;
  // 內襯的外緣要蓋過前後擋的膠條，才不會有縫透光。
  const edgeM = -FRAME_M.windscreen - 0.0005;
  const lining = new Skin(calmField, skin.fine ? LINING_GRAIN : skin.grain);
  lining.fill(
    body.of('headliner'),
    GIRTH,
    lines.lining,
    [lines.doorWindow, lines.quarterWindow],
    [edgeM, -FRAME_M.door, -FRAME_M.quarter],
    LINING_DEPTH_M,
    inward,
  );
  // 尾門下面那片比側壁的襯再裡面一點：兩片在車角重疊，才不會互相穿出鋸齒。
  const trim = body.of('cabinTrim');
  lining.fill(trim, HATCH_WRAP, lines.tailLining, [], edgeM, LINING_DEPTH_M + 0.004, inward);
  /** 外皮的內側離中線多遠。 */
  const sheet = (z: number, y: number): number =>
    skin.spot(SIDE_VIEW, z, Math.max(y, SIDE_LOW_M)).x - SHEET_M;
  deck(
    trim,
    [0.9, 1.3, 1.6, 1.8, 1.88, 1.93].map((z): Point => [z, BOOT_FLOOR_M, sheet(z, BOOT_FLOOR_M) - 0.01]),
    'up',
  );

  const dark = body.of('dark');
  const front = -car.frontAxleM;
  const rear = car.rearAxleM;
  for (const [axleZM, innerXM] of [
    [front, FRONT_WELL_X_M],
    [rear, REAR_WELL_X_M],
  ] as const) {
    wheelWell(
      dark,
      { axleZM, hubYM: car.tireRadiusM, radiusM: WELL_RADIUS_M, innerXM },
      sheet,
      skin.fine ? 20 : 8,
    );
  }
  // 車底：經過輪子的地方縮窄，車尾往上收，露出排氣管。
  const well = Math.sqrt(WELL_RADIUS_M ** 2 - (car.tireRadiusM - FLOOR_Y_M) ** 2);
  const under = (z: number, y: number): Point => [z, y, sheet(z, y) - 0.03];
  const stations: Point[] = [
    ...[-2.02, -1.95, -1.8].map((z) => under(z, FLOOR_Y_M)),
    under(front - well, FLOOR_Y_M),
    [front - well, FLOOR_Y_M, FRONT_WELL_X_M],
    [front + well, FLOOR_Y_M, FRONT_WELL_X_M],
    under(front + well, FLOOR_Y_M),
    under(rear - well, FLOOR_Y_M),
    [rear - well, FLOOR_Y_M, REAR_WELL_X_M],
    [rear + well, FLOOR_Y_M, REAR_WELL_X_M],
    [rear + well, 0.26, REAR_WELL_X_M],
    under(rear + well, 0.26),
    under(1.9, 0.33),
    under(2.02, 0.345),
  ];
  deck(dark, stations, 'down');
}
