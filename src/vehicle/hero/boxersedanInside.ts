// 水平對臥四門房車的殼裡面：車頂與窗柱的襯、後窗台、輪拱的內襯、車底。右半邊。
import type { PlayerCar } from '../playerCars';
import { GIRTH, type BoxersedanLines } from './boxersedanLines';
import { FRAME_M } from './boxersedanPanels';
import { boxersedanField } from './boxersedanShape';
import type { Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import { deck, FLOOR_Y_M, LINING_DEPTH_M, wheelWell } from './fittings';
import { LINING_GRAIN, Skin } from './panels';
import { SIDE_VIEW } from './surface';

/** 內襯的外緣要蓋過前後擋的膠條，才不會有縫透光。 */
const LINING_EDGE_M = -0.0235;
/**
 * 後座椅背到後擋下緣的窗台 [z, y, 兩側離外皮多遠]：前緣藏在椅背後面，後緣往上接到玻璃底下；
 * 前面那一段在後門把的凹槽旁邊，要多讓一點。
 */
const SHELF = [
  [1, 0.86, 0.024],
  [1.07, 0.925, 0.024],
  [1.2, 0.934, 0.012],
  [1.5, 0.955, 0.012],
  [1.58, 0.965, 0.012],
  [1.6, 0.985, 0.012],
] as const;
/** 輪拱的內襯：半徑（比鈑金的邊大一點）、內壁離中線多遠；前輪要留轉向的空間。 */
const FRONT_WELL = { radiusM: 0.412, innerXM: 0.42 } as const;
const REAR_WELL = { radiusM: 0.402, innerXM: 0.56 } as const;
/** 內襯、地板離外皮的表面多遠。 */
const SHEET_M = 0.012;

export function buildBoxersedanInside(
  car: PlayerCar,
  skin: Skin,
  lines: BoxersedanLines,
  body: Buckets<HeroPart>,
): void {
  const lining = new Skin(boxersedanField, skin.fine ? LINING_GRAIN : skin.grain);
  lining.fill(
    body.of('headliner'),
    GIRTH,
    lines.lining,
    lines.doorGlass,
    [LINING_EDGE_M, -FRAME_M.door, -FRAME_M.door],
    LINING_DEPTH_M,
    { inward: true },
  );
  /** 外皮的內側離中線多遠。 */
  const sheet = (z: number, y: number): number => skin.spot(SIDE_VIEW, z, y).x - SHEET_M;
  deck(
    body.of('cabinTrim'),
    SHELF.map(([z, y, sideM]): Point => [z, y, skin.spot(SIDE_VIEW, z, y).x - sideM]),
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
  // 車底：後懸比較高，經過輪子的地方縮窄。
  const reach = (radiusM: number): number =>
    Math.sqrt(radiusM ** 2 - (car.tireRadiusM - FLOOR_Y_M) ** 2);
  const [ahead, behind] = [reach(FRONT_WELL.radiusM), reach(REAR_WELL.radiusM)];
  const stations: Point[] = [
    [-2.13, FLOOR_Y_M, 0.25],
    [-2.09, FLOOR_Y_M, 0.42],
    [-2.01, FLOOR_Y_M, 0.59],
    [-1.89, FLOOR_Y_M, 0.68],
    [front - ahead, FLOOR_Y_M, 0.735],
    [front - ahead, FLOOR_Y_M, FRONT_WELL.innerXM],
    [front + ahead, FLOOR_Y_M, FRONT_WELL.innerXM],
    [front + ahead, FLOOR_Y_M, 0.785],
    [rear - behind, FLOOR_Y_M, 0.785],
    [rear - behind, FLOOR_Y_M, REAR_WELL.innerXM],
    [rear + behind, FLOOR_Y_M, REAR_WELL.innerXM],
    [rear + behind, 0.31, REAR_WELL.innerXM],
    [rear + behind, 0.31, 0.79],
    [1.82, 0.345, 0.77],
    [1.98, 0.37, 0.7],
    [2.09, 0.385, 0.5],
    [2.12, 0.385, 0.3],
  ];
  deck(dark, stations, 'down');
}
