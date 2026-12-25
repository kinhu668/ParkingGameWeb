// 四門渦輪房車的殼裡面：車頂與窗柱的襯、後窗台、輪拱的內襯、車底。右半邊。
import type { PlayerCar } from '../playerCars';
import type { Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import { deck, FLOOR_Y_M, LINING_DEPTH_M, wheelWell } from './fittings';
import { LINING_GRAIN, Skin } from './panels';
import { SIDE_VIEW } from './surface';
import { GIRTH, type TurbosedanLines } from './turbosedanLines';
import { FRAME_M } from './turbosedanPanels';
import { turbosedanField } from './turbosedanShape';

/** 內襯的外緣要蓋過前後擋的膠條，才不會有縫透光。 */
const LINING_EDGE_M = -0.0235;
/** 後座椅背到後擋下緣的窗台 [z, y]：前緣藏在椅背後面，後緣往上接到玻璃底下。 */
const SHELF = [
  [1, 0.84],
  [1.07, 0.905],
  [1.55, 0.935],
  [1.66, 0.95],
  [1.68, 0.98],
] as const;
/** 輪拱的內襯：半徑（比鈑金的邊大一點）、內壁離中線多遠；前輪要留轉向的空間。 */
const FRONT_WELL = { radiusM: 0.385, innerXM: 0.42 } as const;
const REAR_WELL = { radiusM: 0.362, innerXM: 0.56 } as const;
/** 內襯、地板離外皮的表面多遠。 */
const SHEET_M = 0.012;

export function buildTurbosedanInside(
  car: PlayerCar,
  skin: Skin,
  lines: TurbosedanLines,
  body: Buckets<HeroPart>,
): void {
  const lining = new Skin(turbosedanField, skin.fine ? LINING_GRAIN : skin.grain);
  lining.fill(
    body.of('headliner'),
    GIRTH,
    lines.lining,
    lines.doorGlass,
    [LINING_EDGE_M, -FRAME_M.door, -FRAME_M.door, -FRAME_M.door],
    LINING_DEPTH_M,
    { inward: true },
  );
  /** 外皮的內側離中線多遠。 */
  const sheet = (z: number, y: number): number => skin.spot(SIDE_VIEW, z, y).x - SHEET_M;
  deck(
    body.of('cabinTrim'),
    SHELF.map(([z, y]): Point => [z, y, sheet(z, y)]),
    'up',
  );

  const dark = body.of('dark');
  const front = -car.frontAxleM;
  const rear = car.rearAxleM;
  for (const [axleZM, well] of [
    [front, FRONT_WELL],
    [rear, REAR_WELL],
  ] as const) {
    wheelWell(dark, { axleZM, hubYM: car.tireRadiusM, ...well }, sheet, skin.fine ? 20 : 8);
  }
  // 車底：前後懸比較高，經過輪子的地方縮窄。
  const reach = (radiusM: number): number =>
    Math.sqrt(radiusM ** 2 - (car.tireRadiusM - FLOOR_Y_M) ** 2);
  const [ahead, behind] = [reach(FRONT_WELL.radiusM), reach(REAR_WELL.radiusM)];
  const stations: Point[] = [
    [-2.11, 0.215, 0.3],
    [-2.04, 0.21, 0.55],
    [-1.95, 0.205, 0.7],
    [-1.8, 0.2, 0.78],
    [front - ahead, FLOOR_Y_M, 0.8],
    [front - ahead, FLOOR_Y_M, FRONT_WELL.innerXM],
    [front + ahead, FLOOR_Y_M, FRONT_WELL.innerXM],
    [front + ahead, FLOOR_Y_M, 0.79],
    [rear - behind, FLOOR_Y_M, 0.79],
    [rear - behind, FLOOR_Y_M, REAR_WELL.innerXM],
    [rear + behind, FLOOR_Y_M, REAR_WELL.innerXM],
    [rear + behind, 0.23, REAR_WELL.innerXM],
    [rear + behind, 0.23, 0.835],
    [1.72, 0.256, 0.825],
    [1.85, 0.292, 0.8],
    [1.97, 0.32, 0.74],
    [2.06, 0.335, 0.6],
  ];
  deck(dark, stations, 'down');
}
