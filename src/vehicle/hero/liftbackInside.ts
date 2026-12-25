// 三門掀背車的殼裡面：車頂與窗柱的襯、行李廂、輪拱的內襯、車底。右半邊。
import type { PlayerCar } from '../playerCars';
import type { Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import { deck, FLOOR_Y_M, LINING_DEPTH_M, wheelWell } from './fittings';
import {
  ARCH_RADIUS_M,
  BEHIND_BUMPER_M,
  BOOT_FLOOR_M,
  FRAME_M,
  GIRTH,
  HATCH_WRAP,
  type LiftbackLines,
} from './liftbackPanels';
import { liftbackBumpers, liftbackField } from './liftbackShape';
import { LINING_GRAIN, Skin } from './panels';
import { SIDE_VIEW, type Field } from './surface';

/** 內襯的外緣要蓋過前後擋的膠條，才不會有縫透光。 */
const LINING_EDGE_M = -0.0225;
/** 輪拱的內壁離中線多遠：前輪要留轉向的空間。 */
const FRONT_WELL_X_M = 0.42;
const REAR_WELL_X_M = 0.56;
/** 內襯、地板離外皮的表面多遠。 */
const SHEET_M = 0.012;

export function buildLiftbackInside(
  car: PlayerCar,
  skin: Skin,
  lines: LiftbackLines,
  body: Buckets<HeroPart>,
): void {
  const inward = { inward: true } as const;
  const lining = new Skin(liftbackField, skin.fine ? LINING_GRAIN : skin.grain);
  lining.fill(
    body.of('headliner'),
    GIRTH,
    lines.lining,
    [lines.doorWindow, lines.quarterWindow],
    [LINING_EDGE_M, -FRAME_M.door, -FRAME_M.quarter],
    LINING_DEPTH_M,
    inward,
  );
  // 尾門下面那片比側壁的襯再裡面一點：兩片在車角重疊，才不會互相穿出鋸齒。
  const trim = body.of('cabinTrim');
  const tailDepth = LINING_DEPTH_M + 0.004;
  lining.fill(trim, HATCH_WRAP, lines.tailLining, [], [LINING_EDGE_M], tailDepth, inward);
  /** 外皮的內側離中線多遠。 */
  const behind = (field: Field): ((z: number, y: number) => number) => {
    const outside = new Skin(field, skin.grain);
    return (z, y) => outside.spot(SIDE_VIEW, z, y).x - SHEET_M;
  };
  const sheet = behind(liftbackField);
  deck(
    trim,
    [
      ...[0.9, 1.3, 1.6, 1.87].map((z): Point => [z, BOOT_FLOOR_M, sheet(z, BOOT_FLOOR_M) - 0.01]),
      [1.93, BOOT_FLOOR_M, 0.69],
      [1.965, BOOT_FLOOR_M, 0.6],
    ],
    'up',
  );

  // 輪拱的內襯：靠車頭、車尾的那一半，下面包著它的是保險桿。
  const dark = body.of('dark');
  const { frontCover, rearCover } = liftbackBumpers(car.lengthM / 2);
  const front = -car.frontAxleM;
  const rear = car.rearAxleM;
  for (const [axleZM, innerXM, cover] of [
    [front, FRONT_WELL_X_M, frontCover],
    [rear, REAR_WELL_X_M, rearCover],
  ] as const) {
    const bumper = behind(cover);
    wheelWell(
      dark,
      { axleZM, hubYM: car.tireRadiusM, radiusM: ARCH_RADIUS_M, innerXM },
      (z, y) =>
        y < BEHIND_BUMPER_M && Math.abs(z) > Math.abs(axleZM) ? bumper(z, y) : sheet(z, y),
      skin.fine ? 20 : 8,
    );
  }
  // 車底：前後懸比較高，經過輪子的地方縮窄。
  const well = Math.sqrt(ARCH_RADIUS_M ** 2 - (car.tireRadiusM - FLOOR_Y_M) ** 2);
  const stations: Point[] = [
    [-1.975, 0.232, 0.45],
    [-1.9, 0.23, 0.62],
    [-1.75, 0.225, 0.69],
    [front - well, 0.222, 0.72],
    [front - well, 0.222, FRONT_WELL_X_M],
    [front - well, FLOOR_Y_M, FRONT_WELL_X_M],
    [front + well, FLOOR_Y_M, FRONT_WELL_X_M],
    [front + well, FLOOR_Y_M, 0.725],
    [rear - well, FLOOR_Y_M, 0.725],
    [rear - well, FLOOR_Y_M, REAR_WELL_X_M],
    [rear + well, FLOOR_Y_M, REAR_WELL_X_M],
    [rear + well, 0.285, REAR_WELL_X_M],
    [rear + well, 0.285, 0.75],
    [1.7, 0.292, 0.74],
    [1.9, 0.302, 0.66],
    [1.985, 0.305, 0.5],
  ];
  deck(dark, stations, 'down');
}
