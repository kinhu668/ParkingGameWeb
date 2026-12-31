// 兩噸箱型貨車的車尾：對開的門（鎖桿、鉸鏈）、收起來直立的升降台板、舉升臂、尾燈與防撞橫桿。
// 台板的外面剛好是車長的一端；色帶在台板上接著兩側的高度。
import type { BufferGeometry } from 'three';
import { tinted } from '../props/lotProps';
import type { VehicleDetail } from '../render/quality';
import { ALUMINIUM, BAND, BOX, DIMS, STRIPE, STEEL } from './carBoxtruckShape';
import { box, merged } from './carFittings';
import { folded } from './carKeitruckShell';
import { bothSides } from './carModelKit';
import { tube } from './carSurferKit';
import type { Outline, Pieces } from './vanSheet';

const END_Z = DIMS.lengthM / 2;
/** 台板：半寬、上下緣、外板的 z；四周的框再凸出到車尾。 */
const DECK = { x: 0.94, y0: 0.83, y1: 2.245, z: END_Z - 0.018 } as const;
/** 台板上兩根直肋的 x：色帶與字在它們中間。 */
const RIB_X = 0.71;
/** 尾燈的外面。 */
const LAMP_Z = 2.93;

/** 朝後的一片長方形。 */
const pane = (x0: number, x1: number, y0: number, y1: number, z: number): BufferGeometry => folded('x', [[-z, y1], [-z, y0]], x0, x1, 'open');
const span = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): BufferGeometry => box([x1 - x0, y1 - y0, z1 - z0], [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]);

/** 門框、兩扇門、鎖桿、鉸鏈。門的下半被台板擋住，那裡只有門板。 */
function createDoors(high: boolean): Pieces {
  const { x, rearZ, bottomY, topY } = BOX;
  const [low, top] = [0.89, 2.862];
  const bar = 0.112;
  return [
    ['cargo', tinted(merged([
      bothSides(span(x - 0.068, x, bottomY, topY - 0.06, rearZ - 0.07, rearZ + 0.006)),
      span(-0.93, 0.93, top + 0.004, topY - 0.002, rearZ - 0.06, rearZ + 0.006),
      span(-0.93, 0.93, bottomY, low - 0.004, rearZ - 0.06, rearZ + 0.012),
    ]), ALUMINIUM)],
    ['trim', pane(-0.93, 0.93, low - 0.004, top + 0.004, rearZ - 0.014)],
    ['paint', bothSides(span(0.005, 0.922, low, top, rearZ - 0.012, rearZ))],
    ...(high
      ? ([
          ['chrome', bothSides(merged([
            tube([[bar, 2.05, rearZ + 0.026], [bar, 2.9, rearZ + 0.026]], 0.0115, 6),
            ...[2.36, 2.72].map((y) => span(bar - 0.035, bar + 0.035, y - 0.018, y + 0.018, rearZ, rearZ + 0.022)),
            // 門框上扣住鎖桿的鉤座。
            span(bar - 0.03, bar + 0.03, 2.878, 2.912, rearZ + 0.004, rearZ + 0.042),
            ...[0.98, 1.72, 2.62].map((y) => span(0.868, 0.965, y - 0.03, y + 0.03, rearZ + 0.004, rearZ + 0.016)),
          ]))],
        ] satisfies Pieces)
      : []),
  ];
}

/** 收起來的升降台：台板、四周的框、直肋與橫肋、色帶、上端的扣鍊。 */
function createDeck(high: boolean): Pieces {
  const { x, y0, y1, z } = DECK;
  const rim = 0.042;
  const inner = x - rim;
  const shelfY = 1.46;
  const strips = [[-inner, -RIB_X - 0.016], [-RIB_X + 0.016, RIB_X - 0.016], [RIB_X + 0.016, inner]] as const;
  return [
    ['paint', span(-x, x, y0, y1, z - 0.04, z)],
    ['accent', merged(strips.map(([x0, x1]) => pane(x0, x1, BAND.y0, BAND.y1, z + 0.003)))],
    ['cargo', tinted(merged(strips.map(([x0, x1]) => pane(x0, x1, BAND.stripeY0, BAND.stripeY1, z + 0.003))), STRIPE)],
    ['cargo', tinted(merged([
      bothSides(merged([span(inner, x, y0, y1, z, END_Z), span(RIB_X - 0.016, RIB_X + 0.016, y0 + rim, y1 - rim, z, END_Z - 0.004)])),
      span(-inner, inner, y1 - rim, y1, z, END_Z),
      span(-inner, inner, y0, y0 + rim, z, END_Z),
      span(-RIB_X + 0.016, RIB_X - 0.016, shelfY - 0.016, shelfY + 0.016, z, END_Z - 0.004),
      ...(high ? [bothSides(span(0.24, 0.262, y0 + rim, shelfY - 0.016, z, END_Z - 0.006))] : []),
    ]), ALUMINIUM)],
    // 台板下緣兩端的紅色反光片。
    ['cargo', tinted(bothSides(pane(RIB_X + 0.035, inner - 0.02, 0.92, 0.965, z + 0.004)), 0x8e1418)],
    ...(high
      ? ([
          ['chrome', bothSides(merged([span(x - 0.012, x + 0.012, 2.12, 2.16, BOX.rearZ, z), span(x + 0.004, x + 0.016, 2.06, 2.17, z - 0.06, z + 0.004)]))],
        ] satisfies Pieces)
      : []),
  ];
}

/** 台板底下：舉升臂、橫管、油壓缸。 */
function createLift(high: boolean): Pieces {
  const arm: Outline = [[-2.28, 0.47], [-2.8, 0.55], [-3.0, 0.74], [-3.02, 0.9], [-2.965, 0.9], [-2.93, 0.79], [-2.76, 0.64], [-2.28, 0.57]];
  return [
    ['cargo', tinted(merged([bothSides(folded('x', arm, 0.47, 0.525)), tube([[-0.72, 0.52, 2.3], [0.72, 0.52, 2.3]], 0.055, high ? 8 : 5)]), STEEL)],
    ...(high ? ([['chrome', bothSides(tube([[0.42, 0.56, 2.4], [0.42, 0.62, 2.78]], 0.018, 6))], ['trim', bothSides(tube([[0.42, 0.5, 1.95], [0.42, 0.565, 2.45]], 0.034, 6))]] satisfies Pieces) : []),
  ];
}

/** 尾燈架、車牌的托架、燈組、防撞橫桿。 */
function createLamps(): Pieces {
  const [y0, y1] = [0.612, 0.72];
  const lens = (x0: number, x1: number): BufferGeometry => bothSides(span(x0, x1, y0 + 0.008, y1 - 0.008, LAMP_Z - 0.03, LAMP_Z));
  return [
    ['trim', merged([
      bothSides(span(0.585, 0.945, y0, y1, LAMP_Z - 0.07, LAMP_Z - 0.012)),
      span(-0.95, 0.95, 0.725, 0.785, LAMP_Z - 0.09, LAMP_Z - 0.03),
      span(-0.5, -0.1, 0.56, 0.752, LAMP_Z - 0.04, LAMP_Z - 0.024),
    ])],
    ['indicator', lens(0.84, 0.935)],
    // 尾燈，與門框頂上兩顆紅色的示廓燈。
    ['taillight', merged([lens(0.69, 0.832), bothSides(span(0.76, 0.85, 2.9, 2.93, BOX.rearZ, BOX.rearZ + 0.024))])],
    ['reverseLight', lens(0.597, 0.682)],
    // 防撞橫桿與它的吊架。
    ['cargo', tinted(merged([span(-0.93, 0.93, 0.4, 0.5, 2.79, 2.87), bothSides(span(0.34, 0.4, 0.5, 0.79, 2.8, 2.84))]), STEEL)],
    ['cargo', tinted(bothSides(pane(0.76, 0.9, 0.43, 0.47, 2.874)), 0x8e1418)],
  ];
}

export function createTail(detail: VehicleDetail): Pieces {
  const high = detail === 'high';
  return [...createDoors(high), ...createDeck(high), ...createLift(high), ...createLamps()];
}
