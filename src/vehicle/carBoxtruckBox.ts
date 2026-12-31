// 兩噸箱型貨車的貨廂：平滑的白色壁板、鋁的上下框與圓角的前柱、鉚釘、左側的小門，以及店家的色帶。
import type { BufferGeometry } from 'three';
import { tinted } from '../props/lotProps';
import type { VehicleDetail } from '../render/quality';
import { ALUMINIUM, BAND, BOX, STRIPE, STEEL } from './carBoxtruckShape';
import { box, merged, steps } from './carFittings';
import { folded } from './carKeitruckShell';
import { bothSides, mirrored } from './carModelKit';
import { blockOf } from './carSurferKit';
import type { Outline, Pieces } from './vanSheet';

/** 上下框的高度；壁板比框縮進去 4 公釐。 */
const RAIL = { bottomY: 0.896, topY: 2.886 } as const;
const PANEL_X = BOX.x - 0.004;
/** 前柱的圓角。 */
const POST_M = 0.058;
/** 左側的小門（從左邊看，鉸鏈在前面）。 */
const DOOR = { z0: -1.32, z1: -0.68, y0: 0.94, y1: 2.72 } as const;
/** 描在壁板上的東西凸出多少。 */
const FILM_M = 0.003;

/** 直立在 x 上、朝右的一片長方形。 */
const pane = (x: number, y0: number, y1: number, z0: number, z1: number): BufferGeometry => folded('z', [[x, y0], [x, y1]], z0, z1, 'open');

/** 一片壁板上的色帶。 */
const band = (x: number, z0: number, z1: number): Pieces => [
  ['accent', pane(x, BAND.y0, BAND.y1, z0, z1)],
  ['cargo', tinted(pane(x, BAND.stripeY0, BAND.stripeY1, z0, z1), STRIPE)],
];

/** 上下框、前柱與鉚釘：右半邊。 */
function createFrame(high: boolean): BufferGeometry {
  const { x, frontZ, rearZ, bottomY, topY } = BOX;
  // 下框有兩道淺溝；上框的外角是圓的。
  const low: Outline = high
    ? [[0.93, bottomY], [x, bottomY], [x, 0.814], [x - 0.004, 0.818], [x - 0.004, 0.842], [x, 0.846], [x, 0.888], [x - 0.006, RAIL.bottomY], [0.93, RAIL.bottomY]]
    : [[0.93, bottomY], [x, bottomY], [x, RAIL.bottomY], [0.93, RAIL.bottomY]];
  const top: Outline = [[0.93, RAIL.topY], [x, RAIL.topY], [x, topY - 0.026], [x - 0.008, topY - 0.01], [x - 0.026, topY - 0.002], [0.93, topY - 0.002]];
  const post: Outline = steps(0, Math.PI / 2, high ? 5 : 2).map((turn) => [x - POST_M + POST_M * Math.cos(turn), -frontZ - POST_M + POST_M * Math.sin(turn)]);
  return merged([
    folded('z', low, frontZ + POST_M, rearZ - 0.07),
    folded('z', top, frontZ + 0.03, rearZ),
    folded('y', [[x - POST_M - 0.012, -frontZ - POST_M - 0.004], [x, -frontZ - POST_M - 0.004], ...post, [x - POST_M - 0.012, -frontZ]], bottomY - 0.004, topY - 0.03),
  ]);
}

function createRivets(): BufferGeometry {
  const { frontZ, rearZ } = BOX;
  const size = 0.0045;
  const zs = steps(frontZ + POST_M + 0.05, rearZ - 0.12, 36);
  const ys = steps(0.98, 2.8, 15);
  const at = (y: number, z: number): BufferGeometry => pane(PANEL_X + 0.0035, y - size, y + size, z - size, z + size);
  return merged([
    ...[RAIL.bottomY + 0.016, RAIL.topY - 0.016].flatMap((y) => zs.map((z) => at(y, z))),
    ...[frontZ + POST_M + 0.016, rearZ - 0.086].flatMap((z) => ys.map((y) => at(y, z))),
    // 正面柱子旁邊的一排。
    ...ys.map((y) => folded('x', [[-frontZ + 0.0005, y - size], [-frontZ + 0.0005, y + size]], 0.918, 0.927, 'open')),
  ]);
}

/** 左側的小門：門框、門板與門板上的色帶、鉸鏈、凹進去的把手。先在右邊做，再鏡射到左邊。 */
function createSideDoor(high: boolean): Pieces {
  const { z0, z1, y0, y1 } = DOOR;
  const [frameX, doorX] = [BOX.x + 0.004, BOX.x + 0.002];
  const frame: BufferGeometry[] = [
    [y0 - 0.03, y0, z0 - 0.03, z1 + 0.03], [y1, y1 + 0.03, z0 - 0.03, z1 + 0.03], [y0, y1, z0 - 0.03, z0], [y0, y1, z1, z1 + 0.03],
  ].map(([low = 0, top = 0, from = 0, to = 0]) => box([0.012, top - low, to - from], [frameX - 0.006, (low + top) / 2, (from + to) / 2]));
  const gap = 0.007;
  return [
    ['cargo', tinted(merged(frame), ALUMINIUM)],
    ['trim', pane(doorX - 0.004, y0, y1, z0, z1)],
    ['paint', pane(doorX, y0 + gap, y1 - gap, z0 + gap, z1 - gap)],
    ...band(doorX + FILM_M, z0 + gap, z1 - gap),
    ...(high
      ? ([
          ['trim', box([0.012, 0.2, 0.09], [doorX + 0.002, 1.36, z1 - 0.1])],
          ['chrome', merged([box([0.014, 0.15, 0.022], [doorX + 0.012, 1.36, z1 - 0.115]), ...[1.1, 1.83, 2.52].map((y) => box([0.014, 0.09, 0.05], [doorX + 0.004, y, z0 - 0.004]))])],
        ] satisfies Pieces)
      : []),
  ];
}

export function createCargoBox(detail: VehicleDetail): Pieces {
  const high = detail === 'high';
  const { x, frontZ, rearZ, bottomY, topY } = BOX;
  const [fromZ, toZ] = [frontZ + POST_M, rearZ - 0.07];
  const inner = x - POST_M;
  const sideDoor = createSideDoor(high).map(([part, geometry]): Pieces[number] => [part, mirrored(geometry)]);
  const left = [[fromZ, DOOR.z0 - 0.03], [DOOR.z1 + 0.03, toZ]] as const;
  return [
    ['paint', merged([
      bothSides(pane(PANEL_X, RAIL.bottomY - 0.002, RAIL.topY + 0.002, fromZ, toZ)),
      // 前壁與車頂板。
      folded('x', [[-frontZ - 0.004, RAIL.bottomY - 0.01], [-frontZ - 0.004, topY - 0.02]], -inner, inner, 'open'),
      folded('z', [[0.94, topY - 0.012], [-0.94, topY - 0.012]], frontZ + 0.02, rearZ - 0.02, 'open'),
    ])],
    ...band(PANEL_X + FILM_M, fromZ, toZ),
    ...left.flatMap(([z0, z1]) => band(PANEL_X + FILM_M, z0, z1)).map(([part, geometry]): Pieces[number] => [part, mirrored(geometry)]),
    ...sideDoor,
    ['cargo', tinted(merged([
      bothSides(createFrame(high)),
      // 前壁的上下橫框。
      folded('x', [[-frontZ - 0.03, topY - 0.08], [-frontZ, topY - 0.08], [-frontZ, topY - 0.012], [-frontZ - 0.012, topY - 0.002], [-frontZ - 0.03, topY - 0.002]], -inner, inner),
      box([2 * inner, 0.1, 0.03], [0, bottomY + 0.05, frontZ + 0.015]),
    ]), ALUMINIUM)],
    // 上面四個角的角件。
    ['cargo', tinted(bothSides(merged([frontZ + 0.034, rearZ - 0.036].map((z) => blockOf(detail, [0.075, 0.066, 0.075], [x - 0.0365, topY - 0.033, z], 0.012)))), 0x8b9092)],
    ...(high ? ([['cargo', tinted(bothSides(createRivets()), 0x83888a)]] satisfies Pieces) : []),
    // 角落的示廓燈、側邊的反光片。
    ['cargo', tinted(bothSides(merged([box([0.075, 0.028, 0.024], [0.885, topY - 0.115, frontZ - 0.012]), ...[-0.35, 0.9, 2.2].map((z) => pane(x + 0.002, 0.854, 0.88, z - 0.035, z + 0.035))])), STRIPE)],
    // 底板與橫樑。
    ['cargo', tinted(merged([
      folded('z', [[-0.94, bottomY + 0.02], [0.94, bottomY + 0.02]], frontZ + 0.02, rearZ, 'open'),
      ...(high ? steps(frontZ + 0.3, rearZ - 0.4, 7) : []).map((z) => box([1.84, 0.05, 0.045], [0, bottomY - 0.004, z])),
    ]), STEEL)],
  ];
}
