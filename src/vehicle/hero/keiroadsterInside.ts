// 輕型敞篷車的殼裡面：門頂底下的襯、雨刷底下的飾板、輪拱的內襯、車底。右半邊。
import type { PlayerCar } from '../playerCars';
import type { Bucket, Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import { deck, FLOOR_Y_M, LINING_DEPTH_M } from './fittings';
import { GIRTH, type KeiroadsterLines } from './keiroadsterLines';
import { keiroadsterField } from './keiroadsterShape';
import { LINING_GRAIN, openEdge, Skin } from './panels';
import { loft } from './parts';
import { SIDE_VIEW, TOP_VIEW, type SurfacePoint } from './surface';

/** 輪拱的內壁離中線多遠；前輪要留轉向的空間。 */
const FRONT_WALL_M = 0.36;
const REAR_WALL_M = 0.47;
/** 輪拱的內襯離外皮的表面多遠、比鈑金的口子大多少（藏在往裡折的邊後面）。 */
const SHEET_M = 0.012;
const WELL_GAP_M = 0.003;
/** 引擎蓋後緣那一條漆面多高。 */
const REAR_LIP_M = 0.009;
/** 門頂的襯往下到多低：車艙的門板接手。 */
const LINING_LOW_M = 0.4;

export function buildKeiroadsterInside(car: PlayerCar, skin: Skin, lines: KeiroadsterLines, body: Buckets<HeroPart>): void {
  const lining = new Skin(keiroadsterField, skin.fine ? LINING_GRAIN : skin.grain);
  const top = lining.trace(TOP_VIEW, [...lines.belt.filter(({ z }) => z > -0.5), ...lines.softBase.slice(1).filter(({ z }) => z < 0.9)].filter((_, i) => !skin.fine || i % 4 === 0).map(({ x, z }) => [x, z] as const));
  const [front, rear] = [top[0]!, top.at(-1)!];
  const [lowFront, lowRear] = [front, rear].map(({ z }) => lining.spot(SIDE_VIEW, z, LINING_LOW_M)) as [typeof front, typeof front];
  const band = lining.loop(
    [top, lining.trace(GIRTH, [rear, lowRear]), lining.trace(SIDE_VIEW, [lowRear, lowFront]), lining.trace(GIRTH, [lowFront, front])],
    0,
  );
  lining.fill(body.of('headliner'), GIRTH, band, [], 0, LINING_DEPTH_M, { inward: true });

  // 引擎蓋後緣和玻璃之間的黑飾板，往後伸到玻璃與窗柱的腳底下。
  const { bonnetRear } = lines;
  const cowl = skin.loop(
    [
      bonnetRear,
      skin.trace(TOP_VIEW, [bonnetRear.at(-1)!, [0.632, -0.56], [0.61, -0.51]]),
      skin.trace(TOP_VIEW, [[0.61, -0.51], [0.54, -0.57], [0.4, -0.68], [0.2, -0.757], [0, -0.785]]),
      skin.trace(TOP_VIEW, [[0, -0.785], bonnetRear[0]!]),
    ],
    0,
  );
  skin.fill(body.of('trim'), TOP_VIEW, cowl, [], 0, 0.01);
  const dark = body.of('dark');
  // 飾板往後是往上斜的，坐在駕駛座看到的是背面（不畫），會一路看到路面。所以底下再鋪一片黑的，接到儀表板前面的溝；
  // 引擎蓋的後緣立一條朝著駕駛的漆面，就是從座位上看得到的車頭（從車外看不到）。
  skin.border(body.of('paint'), openEdge(bonnetRear), [[-0.0022, 0.0005, 60], [-0.0022, REAR_LIP_M, 60]], true);
  loft(
    dark,
    [
      bonnetRear.map(({ x, y, z }): Point => [x, y - REAR_LIP_M, z]),
      bonnetRear.map(({ x, z }): Point => [x, 0.75 - 0.045 * x * x, Math.max(-0.79 + 0.17 * x * x, z + 0.02)]),
    ],
    () => [0, 1, 0],
  );

  const axles = [-car.frontAxleM, car.wheelbaseM - car.frontAxleM] as const;
  const { archNose, wingArch, panelArch, quarterArch, tailArch } = lines.open;
  buildWell(dark, [...archNose, ...wingArch, ...panelArch], [FRONT_WALL_M, car.tireRadiusM, axles[0]]);
  buildWell(dark, [...[...quarterArch].reverse(), ...tailArch], [REAR_WALL_M, car.tireRadiusM, axles[1]]);
  // 車底：前後懸比較高，經過輪子的地方縮窄。兩側貼到外皮：留了縫，太陽會穿過車殼，在影子裡照出一道一道的亮線。
  const across = (y: number, ...zs: number[]): Point[] => zs.map((z) => [z, y, skin.spot(SIDE_VIEW, z, y).x - 0.002]);
  const reach = 0.33;
  const [frontZ, rearZ] = axles;
  deck(
    dark,
    [
      [-1.56, FLOOR_Y_M + 0.012, 0],
      [-1.56, FLOOR_Y_M + 0.012, 0.3],
      ...across(FLOOR_Y_M + 0.012, -1.5, frontZ - reach),
      [frontZ - reach, FLOOR_Y_M, FRONT_WALL_M],
      [frontZ + reach, FLOOR_Y_M, FRONT_WALL_M],
      ...across(FLOOR_Y_M, frontZ + reach, -0.4, 0.2, rearZ - reach),
      [rearZ - reach, FLOOR_Y_M, REAR_WALL_M],
      [rearZ + 0.2, FLOOR_Y_M, REAR_WALL_M],
      [rearZ + 0.2, 0.31, REAR_WALL_M],
      [1.5, 0.31, REAR_WALL_M],
      ...across(0.345, 1.5, 1.53),
      [1.56, 0.345, 0.4],
      [1.6, 0.345, 0.2],
      [1.615, 0.345, 0],
    ],
    'down',
  );
}

/** 輪拱的內襯：沿著鈑金口子的邊（由前往後）繞輪軸一圈，往裡伸到一面直的牆。口子不是圓的，照圓的做，後上角會看穿車殼。 */
function buildWell(dark: Bucket, opening: readonly SurfacePoint[], [wallXM, hubYM, hubZM]: Point): void {
  const foot = dark.vertex(wallXM, FLOOR_Y_M, hubZM, 1, 0, 0);
  const rows = opening.map(({ x, y, z }) => {
    const [up, back] = [y - hubYM, z - hubZM];
    const long = Math.hypot(up, back);
    const [atY, atZ] = [Math.max(y + (WELL_GAP_M * up) / long, FLOOR_Y_M), z + (WELL_GAP_M * back) / long];
    return [
      dark.vertex(wallXM, atY, atZ, 0, -up / long, -back / long),
      dark.vertex(x - SHEET_M, atY, atZ, 0, -up / long, -back / long),
      dark.vertex(wallXM, atY, atZ, 1, 0, 0),
    ] as const;
  });
  for (let i = 0; i + 1 < rows.length; i += 1) {
    const [a, b, c] = rows[i]!;
    const [d, e, f] = rows[i + 1]!;
    dark.quad(a, b, e, d);
    dark.triangle(foot, c, f);
  }
}
