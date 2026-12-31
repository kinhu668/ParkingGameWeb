// 軽自動車的高頂旅行車：車尾。幾乎直立的大尾門（整片後窗、鍍鉻飾板、車牌凹槽）、直立的尾燈、保險桿上的反光片、車頂的兩道長肋。
import { steps } from './carFittings';
import type { TallCarBody } from './tallCarBody';
import { createPod, createWiper, sided, type Side } from './tallCarParts';
import { across, createBead, curve, whole, type Corners, type Skin } from './tallCarSkin';
import type { Outline } from './vanSheet';

/** 尾燈：上半截繞到側面、比下半截寬，外緣在車身的折線那裡縮進來一階。 */
const LAMP: Corners = [
  [0.602, 0.76, 0.006], [0.689, 0.784, 0.01], [0.728, 0.808, 0.015], [0.762, 0.852, 0.02], [0.764, 1.038, 0.008], [0.793, 1.07, 0.01], [0.79, 1.18, 0.03], [0.766, 1.255, 0.025], [0.712, 1.32, 0.01], [0.68, 1.318, 0.008],
  [0.64, 1.242, 0], [0.618, 1.15, 0], [0.609, 1.017, 0],
];
const LAMP_CLEAR: Corners = [[0.634, 1.034, 0.008], [0.646, 1.024, 0.008], [0.692, 1.08, 0.02], [0.7, 1.14, 0.02], [0.696, 1.215, 0.02], [0.681, 1.246, 0.01], [0.657, 1.238, 0.01], [0.64, 1.18, 0]];
/** 尾門的縫：由下面正中往外、沿著車角與尾燈的內緣到車頂。 */
const GATE: Outline = [[0, 0.438], [0.42, 0.442], [0.485, 0.452], [0.52, 0.482], [0.55, 0.54], [0.582, 0.65], [0.598, 0.756], [0.606, 1.05], [0.616, 1.17], [0.637, 1.25], [0.673, 1.322], [0.678, 1.45], [0.662, 1.6], [0.64, 1.69]];
const GLASS: Corners = [[0, 1.157, 0], [0.612, 1.159, 0.02], [0.633, 1.252, 0], [0.666, 1.326, 0], [0.67, 1.45, 0], [0.653, 1.6, 0], [0.635, 1.652, 0.03], [0, 1.672, 0]];

const DEEP_RED = 0x36060a;

function fitTailLamp(tail: Skin, side: Side): void {
  const own = (corners: Corners): Outline => sided(side, tail.round(corners));
  const inside = (outline: Outline): Outline => sided(side, outline);
  tail
    .press(own(LAMP), { lipM: 0.007, proudM: 0.009, wall: 'taillight' })
    .press(own(LAMP_CLEAR), { lipM: 0.004, proudM: 0.0125, wall: 'trim', floor: 'reverseLight' })
    // 燈殼裡的深度：下半截兩道暗的直溝，上下兩截之間一道斜的稜線。
    .lay(inside([[0.645, 0.815], [0.663, 0.82], [0.668, 0.965], [0.65, 0.952]]), DEEP_RED, 0.0115)
    .lay(inside([[0.692, 0.83], [0.716, 0.845], [0.72, 1.0], [0.696, 0.985]]), DEEP_RED, 0.0115)
    .lay(inside([[0.614, 0.95], [0.647, 0.966], [0.758, 1.036], [0.755, 1.043], [0.644, 0.973], [0.614, 0.957]]), DEEP_RED, 0.0115)
    // 保險桿上的反光片。
    .lay(inside([[0.51, 0.342], [0.666, 0.338], [0.674, 0.354], [0.518, 0.36]]), 'taillight', 0.004);
}

function fitTailgate(tail: Skin): void {
  const high = tail.detail === 'high';
  tail
    .dye([[-1, 1.575], [1, 1.575], [1, 2], [-1, 2]], 'accent')
    .press(tail.round(whole(GLASS)), { lipM: 0.004, proudM: -0.003, wall: 'trim' })
    .dye(tail.round([[-0.57, 1.2, 0.04], [0.57, 1.2, 0.04], [0.625, 1.36, 0], [0.622, 1.48, 0], [0.6, 1.625, 0.04], [-0.6, 1.625, 0.04], [-0.622, 1.48, 0], [-0.625, 1.36, 0]]), 'glass')
    // 車牌的凹槽，上緣藏在鍍鉻飾板底下。
    .press(tail.round([[-0.2, 0.772, 0.03], [0.2, 0.772, 0.03], [0.248, 0.82, 0.03], [0.285, 1.0, 0.01], [-0.285, 1.0, 0.01], [-0.248, 0.82, 0.03]]), { lipM: 0.024, proudM: -0.022 })
    // 圓潤的鍍鉻飾條：上緣映天空、下緣映地面。
    .add('chrome', createPod([0, 1.02, 1.663], [0.418, 0.031, 0.026], 0.4, high ? 16 : 8, high ? [-1, -0.6, -0.25, 0.1, 0.45, 0.75, 1] : [-1, -0.3, 0.3, 1]))
    .lay([[-0.17, 1.687], [0.17, 1.687], [0.166, 1.716], [-0.166, 1.716]], 'taillight', 0.004)
    .gap(across(high ? curve(GATE, 2) : GATE), true)
    .add('trim', createWiper(tail.onSheet, [0.03, 1.2], [[0.03, 1.2], [-0.45, 1.206]]));
  if (high) {
    tail.press(tail.round([[-0.02, 1.185, 0.01], [0.06, 1.185, 0.01], [0.06, 1.215, 0.01], [-0.02, 1.215, 0.01]]), { lipM: 0.004, proudM: 0.014, wall: 'trim' });
  }
}

export function fitKeiwagonRear({ tail, roof, shape }: TallCarBody): void {
  fitTailgate(tail);
  for (const side of [1, -1] as const) {
    fitTailLamp(tail, side);
    // 保險桿與側面的接縫：尾燈底下到尾門。
    tail.gap(sided(side, [[shape.tailAtZ(1.6, 0.68), 0.676], [0.7, 0.692], [0.594, 0.69]]), true, 0.004);
    // 車頂的兩道長肋。
    roof.add('accent', createBead(roof.place, steps(-0.74, 1.3, tail.detail === 'high' ? 8 : 4).map((zM) => [side * 0.31, zM]), [[-0.034, -0.001], [-0.018, 0.008], [0.018, 0.008], [0.034, -0.001]]));
  }
  roof.dye([[-1, -2], [1, -2], [1, 2], [-1, 2]], 'accent');
}
