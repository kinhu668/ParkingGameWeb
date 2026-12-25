// 敞篷雙座跑車的殼裡面：門頂底下的襯、輪拱的內襯、車底。右半邊。
import type { PlayerCar } from '../playerCars';
import type { Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import { deck, FLOOR_Y_M, LINING_DEPTH_M, wheelWell } from './fittings';
import { LINING_GRAIN, Skin } from './panels';
import { GIRTH } from './softtopPanels';
import { loft } from './softtopParts';
import { ARCH, RIM, softtopField } from './softtopShape';
import { SIDE_VIEW, TOP_VIEW } from './surface';

/** 輪拱的內壁離中線多遠：前輪要留轉向的空間。 */
const FRONT_WELL_X_M = 0.42;
const REAR_WELL_X_M = 0.56;
/** 內襯離外皮的表面多遠。 */
const SHEET_M = 0.012;
/** 門頂的襯往下到多低：車艙的門板接手。 */
const LINING_LOW_M = 0.79;

export function buildSofttopInside(car: PlayerCar, skin: Skin, body: Buckets<HeroPart>): void {
  const lining = new Skin(softtopField, skin.fine ? LINING_GRAIN : skin.grain);
  const top = lining.trace(TOP_VIEW, RIM.slice(0, 7));
  const [front, rear] = [top[0]!, top.at(-1)!];
  const low = [front, rear].map(({ z }) => lining.spot(SIDE_VIEW, z, LINING_LOW_M));
  const band = lining.loop(
    [
      top,
      lining.trace(GIRTH, [rear, low[1]!]),
      lining.trace(SIDE_VIEW, [low[1]!, low[0]!]),
      lining.trace(GIRTH, [low[0]!, front]),
    ],
    0,
  );
  lining.fill(body.of('headliner'), GIRTH, band, [], 0, LINING_DEPTH_M, { inward: true });

  const dark = body.of('dark');
  const sheet = (z: number, y: number): number => skin.spot(SIDE_VIEW, z, y).x - SHEET_M;
  for (const [axleZM, radiusM, innerXM] of [
    [ARCH.frontZM, ARCH.frontM, FRONT_WELL_X_M],
    [ARCH.rearZM, ARCH.rearM, REAR_WELL_X_M],
  ] as const) {
    wheelWell(dark, { axleZM, hubYM: car.tireRadiusM, radiusM, innerXM }, sheet, skin.fine ? 20 : 8);
  }
  // 車底：前後懸比較高，經過輪子的地方縮窄。兩側貼到外皮：留了縫，太陽會穿過車殼，在影子裡照出一道一道的亮線。
  const reach = (radiusM: number): number => Math.sqrt(radiusM ** 2 - (car.tireRadiusM - FLOOR_Y_M) ** 2);
  const [frontWell, rearWell] = [reach(ARCH.frontM), reach(ARCH.rearM)];
  const across = (y: number, ...zs: number[]): Point[] =>
    zs.map((z) => [z, y, skin.spot(SIDE_VIEW, z, y).x - 0.002]);
  const tail = (y: number): Point[] => [
    ...across(y, 1.79, 1.85, 1.9, 1.93, 1.95),
    [1.966, y, 0.3],
    [1.978, y, 0.2],
    [2, y, 0.15],
    [2, y, 0],
  ];
  const stations: Point[] = [
    ...across(0.204, -2.045, -2.02, -1.98, -1.93, -1.87, -1.79, ARCH.frontZM - frontWell),
    [ARCH.frontZM - frontWell, FLOOR_Y_M, FRONT_WELL_X_M],
    [ARCH.frontZM + frontWell, FLOOR_Y_M, FRONT_WELL_X_M],
    ...across(FLOOR_Y_M, ARCH.frontZM + frontWell, -0.5, 0.2, ARCH.rearZM - rearWell),
    [ARCH.rearZM - rearWell, FLOOR_Y_M, REAR_WELL_X_M],
    [ARCH.rearZM + rearWell, FLOOR_Y_M, REAR_WELL_X_M],
    [ARCH.rearZM + rearWell, 0.29, REAR_WELL_X_M],
    ...across(0.29, ARCH.rearZM + rearWell, 1.7, 1.79),
    // 排氣管上面再高一階，一直到保險桿的皮；停在車牌凹槽的底下。
    ...tail(0.345),
  ];
  deck(dark, stations, 'down');
  // 後保險桿的皮後面再立一圈朝車頭的牆，上到車底：太陽在車尾那一側的時候也不漏光。
  loft(
    dark,
    [0.28, 0.345].map((y) => tail(y).map(([z, , x]): Point => [x, y, z])),
  );
  // 窗柱的腳和儀表板前角之間：隔著玻璃看下去是黑的，不是座椅。
  dark.flat([0.5, 0.828, -0.25], [0.69, 0.828, -0.25], [0.66, 0.828, -0.5], [0.5, 0.828, -0.5]);
}
