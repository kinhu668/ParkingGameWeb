// 高車頂的日本計程車：車尾。上半截往前倒的大後窗與兩側直立的紅色燈條、下半截直立的尾門（鍍鉻飾板、車牌凹槽）、方形尾燈、
// 尾門與保險桿之間一道黑槽、保險桿兩側直立的反光片、車頂後緣的小擾流板。
import type { TallCarBody } from './tallCarBody';
import { createPod, createRoofLip, createWiper, sided, type Side } from './tallCarParts';
import { across, band, curve, whole, type Corners, type Skin } from './tallCarSkin';
import type { Point3 } from './facetBuilder';
import { disc, type Outline, type Pieces } from './vanSheet';

const LAMP: Corners = [
  [0.645, 0.836, 0.006], [0.7, 0.829, 0], [0.83, 0.829, 0], [0.988, 0.836, 0.01], [0.991, 0.9, 0], [1, 1, 0], [0.994, 1.05, 0], [0.954, 1.08, 0], [0.914, 1.1, 0], [0.898, 1.134, 0.004], [0.815, 1.127, 0], [0.75, 1.117, 0.02], [0.69, 1.099, 0], [0.653, 1.07, 0.02], [0.65, 1, 0],
];
const LAMP_CLEAR: Corners = [[0.67, 0.863, 0.008], [0.808, 0.865, 0.02], [0.812, 0.972, 0.008], [0.671, 0.978, 0.008]];
/** 後窗兩側的紅色燈條：下寬上窄。 */
const STRIP: Corners = [[0.772, 1.146, 0.004], [0.818, 1.148, 0.004], [0.81, 1.27, 0], [0.794, 1.42, 0], [0.768, 1.58, 0.004], [0.735, 1.578, 0.004], [0.76, 1.42, 0], [0.771, 1.27, 0]];
const GLASS: Corners = [[0, 1.106, 0], [0.5, 1.104, 0], [0.66, 1.102, 0.01], [0.742, 1.121, 0.01], [0.757, 1.2, 0], [0.75, 1.4, 0], [0.722, 1.592, 0.02], [0, 1.612, 0]];
/** 尾門的縫：由黑槽的兩端往上，沿著尾燈的內緣、後窗的外緣到車頂。 */
const GATE: Outline = [[0.612, 0.62], [0.627, 0.73], [0.637, 0.83], [0.641, 1], [0.645, 1.076], [0.69, 1.108], [0.748, 1.126], [0.764, 1.2], [0.757, 1.4], [0.728, 1.598]];

const DEEP_RED = 0x5c0a0f;

function fitTailLamp(tail: Skin, side: Side): void {
  const inside = (outline: Outline): Outline => sided(side, outline);
  tail
    .press(inside(tail.round(LAMP)), { lipM: 0.007, proudM: 0.009, wall: 'taillight' })
    .press(inside(tail.round(LAMP_CLEAR)), { lipM: 0.004, proudM: 0.0125, wall: 'trim', floor: 'reverseLight' })
    // 燈殼裡的深度：轉到側面的那條稜線旁邊暗下去。
    .lay(inside([[0.844, 0.85], [0.852, 0.85], [0.847, 1.09], [0.838, 1.092]]), DEEP_RED, 0.0115)
    // 透明那一塊的下半截是方向燈，看得到裡面的琥珀色。
    .lay(inside([[0.672, 0.917], [0.809, 0.917], [0.809, 0.921], [0.672, 0.921]]), 0x6d7174, 0.0142)
    .lay(inside([[0.69, 0.882], [0.788, 0.882], [0.788, 0.897], [0.69, 0.897]]), 0x8f6a45, 0.0142);
  // 側面三道亮的短橫。
  for (const yM of [0.95, 0.985, 1.02]) {
    tail.lay(inside([[0.945, yM], [0.985, yM], [0.985, yM + 0.004], [0.945, yM + 0.004]]), 0xb98a88, 0.0115);
  }
  tail
    .press(inside(tail.round(STRIP)), { lipM: 0.004, proudM: 0.006, wall: 'taillight' })
    // 保險桿兩側直立的反光片。
    .press(inside([[0.774, 0.354], [0.798, 0.355], [0.793, 0.53], [0.769, 0.53]]), { lipM: 0.004, proudM: 0.005, wall: 'taillight' })
    .gap(inside([[0.566, 0.57], [0.567, 0.28]]), true, 0.004)
    // 車頂與尾門之間的縫。
    .gap(inside([[0, 1.662], [0.16, 1.659], [0.35, 1.646], [0.507, 1.627], [0.673, 1.608], [0.73, 1.602]]), true, 0.0045);
}

function fitTailgate({ tail, detail }: TallCarBody): void {
  const high = detail === 'high';
  tail
    .press(tail.round(whole(GLASS)), { lipM: 0.004, proudM: -0.003, wall: 'trim' })
    .dye(tail.round([[-0.66, 1.15, 0.04], [0.66, 1.15, 0.04], [0.718, 1.22, 0], [0.712, 1.4, 0], [0.685, 1.555, 0.03], [-0.685, 1.555, 0.03], [-0.712, 1.4, 0], [-0.718, 1.22, 0]]), 'glass')
    // 車牌的凹槽，上緣藏在鍍鉻飾板底下。
    .press(tail.round([[-0.252, 0.64, 0.02], [0.252, 0.64, 0.02], [0.27, 0.9, 0.01], [-0.27, 0.9, 0.01]]), { lipM: 0.018, proudM: -0.022 })
    .add('chrome', createPod([0, 0.908, 2.166], [0.366, 0.025, 0.026], 0.4, high ? 12 : 8, high ? [-1, -0.6, -0.25, 0.1, 0.45, 0.75, 1] : [-1, -0.3, 0.3, 1]))
    .press(band(across([[0, 0.6], [0.3, 0.594], [0.55, 0.574], [0.592, 0.586]]), across([[0, 0.656], [0.3, 0.652], [0.55, 0.634], [0.61, 0.622]])), { lipM: 0.005, proudM: -0.03, wall: 'trim' })
    .gap(sided(1, high ? curve(GATE, 2) : GATE), true)
    .gap(sided(-1, high ? curve(GATE, 2) : GATE), true)
    .add('trim', createWiper(tail.onSheet, [0.26, 1.572], [[0.24, 1.55], [-0.3, 1.541]]));
  if (high) {
    // 倒車雷達。
    for (const u of [-0.42, -0.14, 0.14, 0.42]) {
      tail.gap(disc(u, 0.49, 0.011, 0.011, 8), false, 0.003);
    }
  }
}

export function fitJptaxiRear(body: TallCarBody): Pieces {
  const { tail } = body;
  fitTailgate(body);
  for (const side of [1, -1] as const) {
    fitTailLamp(tail, side);
  }
  // 尾門上緣的那一條鈑金，中間往後鼓出來一片帽簷。
  const { onTail, tailAtX } = body.shape;
  return createRoofLip(body.detail, { halfM: 0.44, lipM: 0.012, lampHalfM: 0.075 }, (xM, reach) => {
    const on = (yM: number, awayM: number): Point3 => {
      const [x, y, z] = onTail(tailAtX(xM, yM), yM, 0.002);
      return [x, y, z + awayM * reach];
    };
    return [on(1.65 - 0.12 * xM ** 2, 0), on(1.632 - 0.06 * xM ** 2, 0.025), on(1.609, 0.062), on(1.602, 0)];
  });
}
