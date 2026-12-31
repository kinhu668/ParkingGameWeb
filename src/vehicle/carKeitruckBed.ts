// 輕型卡車的貨斗：三面放得下來的側板、底板與膠墊、駕駛室後面的護架（鳥居）、車尾的橫樑與燈。
import type { BufferGeometry } from 'three';
import { tinted } from '../props/lotProps';
import type { VehicleDetail } from '../render/quality';
import { box, merged, steps } from './carFittings';
import { folded } from './carKeitruckShell';
import { bothSides, type Place } from './carModelKit';
import { tube } from './carSurferKit';
import type { Point3 } from './facetBuilder';
import { createDecal, createPad, disc, roundedBox, sheetGeometry, tab, type Outline, type Pieces } from './vanSheet';

/** 貨斗的前緣、側板外面的 x、底板的高度。 */
const FRONT_Z = -0.285;
const BOARD_X = 0.7375;
export const FLOOR_Y = 0.662;
/** 車尾橫樑（掛著尾燈）的正面。 */
const BAR_Z = 1.683;
const THICK_M = 0.03;
const RUBBER = 0x1b1c1d;

/** 側板的斷面 [凸出多少, 高度]：上緣一道方框，下面凹一截，再斜斜鼓出來成一整片平的，最下面一道細溝。 */
const SECTION: Record<VehicleDetail, Outline> = {
  high: [
    [-THICK_M, 0.653], [-0.002, 0.653], [0, 0.655], [0, 0.684], [-0.003, 0.686], [-0.003, 0.705], [0, 0.707],
    [0, 0.82], [-0.013, 0.842], [-0.013, 0.91], [-0.001, 0.914], [0, 0.916], [0, 0.94], [-0.004, 0.944], [-THICK_M, 0.944],
  ],
  low: [[-THICK_M, 0.653], [0, 0.653], [0, 0.82], [-0.013, 0.842], [-0.013, 0.91], [0, 0.915], [0, 0.944], [-THICK_M, 0.944]],
};
/** 上緣包的膠條。 */
const STRIP: Outline = [[-THICK_M - 0.001, 0.942], [-0.001, 0.942], [-0.001, 0.951], [-0.005, 0.955], [-0.027, 0.955], [-THICK_M - 0.001, 0.951]];

/** 三面側板與固定的前板，連同肋、栓、繩鉤。 @param rearZ 車尾板的外面 */
function createBoards(detail: VehicleDetail, rearZ: number): Pieces {
  const high = detail === 'high';
  const sideEndZ = rearZ - THICK_M - 0.003;
  const side = (section: Outline): BufferGeometry => bothSides(folded('z', section.map(([outM, y]) => [BOARD_X + outM, y]), FRONT_Z, sideEndZ));
  const tail = (section: Outline): BufferGeometry => folded('x', section.map(([outM, y]) => [-rearZ - outM, y]), -BOARD_X, BOARD_X);
  const pieces: Pieces = [
    ['paint', merged([side(SECTION[detail]), tail(SECTION[detail]), folded('x', [[-FRONT_Z - 0.024, 0.653], [-FRONT_Z, 0.653], [-FRONT_Z, 0.944], [-FRONT_Z - 0.024, 0.944]], -0.706, 0.706)])],
    ['trim', merged([side(STRIP), tail(STRIP)])],
    // 車尾板兩端的黑色膠角。
    ['trim', bothSides(box([0.024, 0.045, THICK_M - 0.004], [BOARD_X - 0.0115, 0.9355, rearZ - 0.0125]))],
  ];
  if (!high) {
    return pieces;
  }
  const onSide: Place = (z, y, outM) => [BOARD_X + outM, y, z];
  const onTail: Place = (x, y, outM) => [x, y, rearZ + outM];
  // 凹槽裡沖出來的肋。
  const rib = (place: Place, at: number): BufferGeometry => sheetGeometry(createPad(place, tab(at, 0.877, 0.026, 0.034, 0, detail), -0.013, -0.006, 0.006));
  /** 栓：一支橫的把手，根部一塊鐵片。 */
  const latch = (place: Place, at: number, toward: 1 | -1): BufferGeometry =>
    merged([
      sheetGeometry(createPad(place, [[at, 0.868], [at + toward * 0.13, 0.874], [at + toward * 0.13, 0.892], [at, 0.9]], -0.013, 0.001, 0.005)),
      sheetGeometry(createPad(place, tab(at - toward * 0.012, 0.884, 0.02, 0.03, 0, detail), -0.013, -0.004, 0.004)),
    ]);
  /** 側板底下框架上的繩鉤：上面一片斜的，尖端往下。 */
  const hook: Outline = [[-0.012, 0.654], [0.004, 0.649], [0.006, 0.637], [-0.012, 0.632]];
  const right = [
    ...[0.049, 0.5, 0.975, 1.447].map((z) => rib(onSide, z)),
    latch(onSide, -0.24, 1),
    ...[-0.14, 0.52, 1.222, 1.535].map((z) => folded('z', hook.map(([outM, y]) => [BOARD_X + outM, y]), z - 0.034, z + 0.034)),
  ];
  const back = [
    ...[-0.34, 0.34].map((x) => rib(onTail, x)),
    latch(onTail, -0.69, 1),
    latch(onTail, 0.69, -1),
    ...[-0.49, 0.031, 0.552].map((x) => folded('x', hook.map(([outM, y]) => [-(BAR_Z + 0.006) - outM, y]), x - 0.034, x + 0.034)),
  ];
  return [...pieces, ['paint', bothSides(merged(right))], ['paint', merged(back)]];
}

/** 底板：烤漆的鋼板上鋪一張有直紋的膠墊；底下一片黑的。 */
function createFloor(detail: VehicleDetail, rearZ: number): Pieces {
  const [fromZ, toZ] = [FRONT_Z + 0.024, rearZ - THICK_M];
  const flat = (halfX: number, y: number, up: 1 | -1): Outline => [[up * halfX, y], [-up * halfX, y]];
  // 從右往左走，正面才朝上。
  const ribbed = steps(0.62, -0.62, 10).flatMap((x): Outline => [[x + 0.034, FLOOR_Y + 0.004], [x + 0.026, FLOOR_Y + 0.009], [x - 0.026, FLOOR_Y + 0.009], [x - 0.034, FLOOR_Y + 0.004]]);
  return [
    ['paint', folded('z', flat(0.709, FLOOR_Y - 0.004, 1), fromZ, toZ, 'open')],
    ['trim', folded('z', flat(0.7, 0.636, -1), FRONT_Z, BAR_Z - 0.03, 'open')],
    ['cargo', tinted(folded('z', detail === 'high' ? ribbed : flat(0.654, FLOOR_Y + 0.006, 1), fromZ + 0.03, toZ - 0.03, 'open'), 0x34373a)],
  ];
}

/** 框架的下緣與車尾的橫樑：中間挖空露出車牌，兩邊是尾燈。 */
function createRearBar(detail: VehicleDetail): Pieces {
  const high = detail === 'high';
  const onBar: Place = (x, y, outM) => [x, y, BAR_Z + outM];
  const half: Outline = [[0.348, 0.551], [0.402, 0.478], [0.412, 0.472], [0.7, 0.472], [0.722, 0.48], [0.728, 0.5], [0.728, 0.652]];
  const plate = folded('z', [...half, ...[...half].reverse().map(([x, y]) => [-x, y] as const)], BAR_Z - 0.028, BAR_Z);
  const lamp = (x0: number, x1: number, y0: number, y1: number, outM: number): BufferGeometry => box([x1 - x0, y1 - y0, outM], [(x0 + x1) / 2, (y0 + y1) / 2, BAR_Z + outM / 2]);
  const button = disc(0.686, 0.527, 0.016, 0.016, high ? 8 : 5);
  return [
    // 兩側的框架：外面一片，下緣往裡折；車尾的角柱往前包 9 公分。
    ['paint', merged([plate, bothSides(merged([folded('z', [[0.69, 0.609], [0.7255, 0.609], [0.7275, 0.611], [0.7275, 0.655]], FRONT_Z, BAR_Z, 'open'), box([0.02, 0.135, 0.088], [0.7175, 0.543, BAR_Z - 0.044])]))])],
    ['trim', bothSides(merged([
      sheetGeometry(createPad(onBar, button, 0, 0.013, 0.006)),
      sheetGeometry(createPad((z, y, outM) => [0.7275 + outM, y, z], disc(1.628, 0.578, 0.014, 0.014, high ? 8 : 5), 0, 0.009, 0.005)),
      lamp(0.447, 0.634, 0.517, 0.618, 0.003),
    ]))],
    // 從車頭那邊往車底看：車牌的背後是托架，橫樑的背面在暗處，都是黑的。
    ['trim', merged([box([0.335, 0.17, 0.004], [0.11, 0.462, BAR_Z - 0.015]), bothSides(box([0.28, 0.15, 0.004], [0.565, 0.555, BAR_Z - 0.031]))])],
    ['taillight', bothSides(lamp(0.45, 0.566, 0.52, 0.615, 0.014))],
    ['indicator', bothSides(lamp(0.569, 0.631, 0.52, 0.615, 0.014))],
    ['reverseLight', lamp(-0.283, -0.187, 0.583, 0.633, 0.012)],
    // 反光片不會自己亮，所以不是尾燈。
    ['cargo', tinted(bothSides(lamp(0.31, 0.43, 0.628, 0.65, 0.008)), 0x8e1418)],
  ];
}

/** 護架：一根彎成門形的鋼管，中間兩根直的、下面一根橫的；頂上兩個繩環剛好是車高。 */
function createGuard(detail: VehicleDetail, topY: number): Pieces {
  const high = detail === 'high';
  const z = -0.279;
  const [radiusM, loopM, barY] = [0.0165, 0.008, 1.731];
  const leg: readonly (readonly [number, number])[] = high
    ? [[0.651, 1.215], [0.63, 1.41], [0.608, 1.52], [0.556, 1.655], [0.532, 1.7], [0.502, 1.726], [0.46, barY]]
    : [[0.651, 1.215], [0.615, 1.5], [0.545, 1.69], [0.48, barY]];
  const frame = [...leg.map(([x, y]): Point3 => [x, y, z]), ...[...leg].reverse().map(([x, y]): Point3 => [-x, y, z])];
  const post = (x0: number, x1: number, y0: number, y1: number): BufferGeometry => box([x1 - x0, y1 - y0, 0.016], [(x0 + x1) / 2, (y0 + y1) / 2, z]);
  const loop = ([[0.474, barY], [0.476, topY - 0.022], [0.486, topY - loopM], [0.51, topY - loopM], [0.52, topY - 0.022], [0.522, barY - 0.024]] as const).map(([x, y]): Point3 => [x, y, z]);
  return [
    ['paint', merged([
      tube(frame, radiusM, high ? 6 : 4),
      folded('x', roundedBox(-z - 0.01, -z + 0.01, 1.222, 1.268, 0.004, 1), -0.645, 0.645),
      bothSides(merged([post(0.15, 0.182, 1.25, barY), tube(loop, loopM, 4), ...(high ? [post(0.284, 0.314, 1.185, 1.225), box([0.03, 0.05, 0.03], [0.655, 1.225, z - 0.012])] : [])])),
    ])],
    ['trim', box([0.86, 0.012, 0.028], [0, barY + 0.019, z])],
    // 右上角照貨斗用的小燈。
    ...(high ? ([['trim', box([0.075, 0.05, 0.03], [0.37, 1.655, z + 0.02])], ['chrome', sheetGeometry(createDecal((x, y, outM) => [x, y, z + 0.035 + outM], roundedBox(0.34, 0.4, 1.638, 1.672, 0.006, 1), 0.001))]] satisfies Pieces) : []),
  ];
}

/** 綁貨的橡皮帶：掛在護架右邊，垂下來的兩股在半路打結。 */
function createStraps(): BufferGeometry {
  const strand = (offsetM: number): BufferGeometry =>
    tube([[0.595, 1.285, -0.262], [0.6 + offsetM, 1.24, -0.25], [0.606, 1.17, -0.246], [0.6 - offsetM, 1.08, -0.25], [0.604, 0.985, -0.248]].map(([x = 0, y = 0, z = 0]): Point3 => [x, y, z]), 0.006, 3, 'open');
  const knot = (y: number): BufferGeometry => box([0.03, 0.022, 0.024], [0.604, y, -0.246]);
  return tinted(merged([strand(0.014), strand(-0.012), knot(1.17), knot(1.255)]), RUBBER);
}

/** 整個貨斗。 @param heightM 車高：護架頂上的繩環 */
export function createBed(detail: VehicleDetail, rearZ: number, heightM: number): Pieces {
  return [
    ...createBoards(detail, rearZ),
    ...createFloor(detail, rearZ),
    ...createRearBar(detail),
    ...createGuard(detail, heightM),
    ...(detail === 'high' ? ([['cargo', createStraps()]] satisfies Pieces) : []),
  ];
}
