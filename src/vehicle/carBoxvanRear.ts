// 家用的大廂型車：車尾。大片的後窗、底下一條亮黑的飾板把兩側往外揚的尾燈連起來、車牌的凹槽、車頂後緣的擾流板。
import type { TallCarBody } from './tallCarBody';
import { createRoofLip, createWiper, sided, type Side } from './tallCarParts';
import { across, band, coarse, createFolds, curve, flipped, type Corners, type Skin } from './tallCarSkin';
import { steps } from './carFittings';
import { smoothstep } from './carShell';
import { FacetBuilder, type Point3 } from './facetBuilder';
import { disc, type Outline, type Pieces } from './vanSheet';

/** 尾燈在車身上的那一半：內緣就是尾門的縫，外端往前往上揚，繞到側面。 */
const LAMP: Corners = [
  [0.661, 1.002, 0.008], [0.7, 1.006, 0], [0.761, 1.034, 0], [0.825, 1.073, 0], [0.925, 1.153, 0], [1.021, 1.235, 0], [1.088, 1.296, 0.004], [0.86, 1.302, 0], [0.739, 1.3, 0.004], [0.708, 1.223, 0], [0.673, 1.163, 0], [0.664, 1.085, 0],
];
/** 亮起來的部分，每一塊兩條邊：沿著外緣一道粗的弧、裡面三條短橫、尾門上往內收尖的一道。 */
const GLOWS: readonly (readonly [Outline, Outline])[] = [
  [[[0.677, 1.013], [0.757, 1.043], [0.85, 1.104], [0.93, 1.17], [1.012, 1.24], [1.064, 1.288]], [[0.677, 1.052], [0.728, 1.064], [0.797, 1.11], [0.868, 1.172], [0.946, 1.244], [1.008, 1.29]]],
  [[[0.757, 1.259], [0.825, 1.261], [0.888, 1.262]], [[0.765, 1.278], [0.84, 1.279], [0.908, 1.28]]],
  [[[0.744, 1.215], [0.8, 1.217], [0.85, 1.218]], [[0.75, 1.233], [0.812, 1.235], [0.874, 1.236]]],
  [[[0.71, 1.162], [0.76, 1.164], [0.803, 1.165]], [[0.722, 1.18], [0.775, 1.182], [0.826, 1.183]]],
  [[[0.32, 1.0135], [0.48, 1.0165], [0.65, 1.02]], [[0.36, 1.033], [0.5, 1.046], [0.65, 1.05]]],
];
const REVERSE: readonly [Outline, Outline] = [[[0.688, 1.083], [0.71, 1.086], [0.735, 1.09]], [[0.7, 1.14], [0.745, 1.141], [0.79, 1.142]]];
/** 尾門的縫：由下緣的角落往上，沿著尾燈的內緣、後窗的外緣到擾流板。 */
const GATE: Outline = [[0, 0.5], [0.4, 0.503], [0.6, 0.508], [0.65, 0.522], [0.674, 0.56], [0.684, 0.69], [0.682, 0.94], [0.659, 1.005], [0.662, 1.09], [0.671, 1.161], [0.706, 1.22], [0.74, 1.31], [0.769, 1.505], [0.788, 1.648], [0.797, 1.72]];
/** 後窗一直黑到尾門的縫；底下的亮黑飾板從這裡接下去。 */
const GLASS: Outline = [[0, 1.158], [0.664, 1.158], [0.707, 1.222], [0.741, 1.31], [0.77, 1.505], [0.789, 1.648], [0.793, 1.71], [0, 1.72]];

function fitTailLamp(tail: Skin, side: Side): void {
  const inside = (outline: Outline): Outline => sided(side, outline);
  /** 兩條邊之間的一條燈帶，貼在燈殼上面一點點。 */
  const ribbon = (edges: readonly [Outline, Outline]) => createFolds(tail.onSheet, edges.map((edge) => (tail.detail === 'high' ? curve(edge, 2) : edge).map(([u, v]) => [side * u, v, u < 0.66 ? 0.003 : 0.012] as const)));
  const lamp = tail.detail === 'high' ? tail.round(LAMP) : coarse(tail.round(LAMP), 0.008);
  tail
    .press(inside(lamp), { lipM: 0.006, proudM: 0.008, wall: 'accent' })
    .add('taillight', ...GLOWS.map(ribbon))
    .add('reverseLight', ribbon(REVERSE))
    // 保險桿兩側的反光片。
    .press(inside(tail.round([[0.56, 0.355, 0.006], [0.74, 0.358, 0.006], [0.75, 0.388, 0.006], [0.57, 0.384, 0.006]])), { lipM: 0.003, proudM: 0.004, wall: 'taillight' })
    // 尾燈底下到保險桿的一道直縫。
    .gap(inside([[0.867, 1.085], [0.845, 1.045], [0.828, 0.99], [0.821, 0.906], [0.827, 0.797], [0.843, 0.692]]), true, 0.004);
}

/** 亮黑飾板的下緣。 */
const TRIM_FOOT_Y = 1;

/** 車牌的凹槽：由下緣與兩側順順地凹進去，愈往上愈深，上緣藏在亮黑飾板底下。 */
function fitPlateScoop(tail: Skin): void {
  const high = tail.detail === 'high';
  const footYM = 0.785;
  const halfAt = (yM: number): number => 0.32 + 0.31 * smoothstep((yM - footYM) / 0.2);
  const depthAt = (yM: number, share: number): number => 0.042 * smoothstep((yM - footYM) / 0.06) * (1 - smoothstep((Math.abs(share) - 0.6) / 0.4));
  const shares = steps(-1, 1, high ? 12 : 4);
  const levels = high ? [0, 0.12, 0.3, 0.6, 1] : [0, 0.3, 1];
  // 邊緣往四周的鈑金底下多伸 3 公釐，接口才沒有縫。
  const rows = levels.map((level) => {
    const yM = footYM + level * (TRIM_FOOT_Y - footYM);
    return shares.map((share) => tail.onSheet(share * (halfAt(yM) + 0.003), level === 0 ? yM - 0.003 : yM, -depthAt(yM, share) - 0.0006));
  });
  const top = shares.map((share) => tail.onSheet(share * halfAt(TRIM_FOOT_Y), TRIM_FOOT_Y + 0.002, 0));
  const rim = levels.map((level) => footYM + level * (TRIM_FOOT_Y - footYM)).map((yM) => [halfAt(yM), yM] as const);
  tail.take([...rim, ...flipped(rim)]);
  tail.add('paint', new FacetBuilder().grid(rows, [0, 0, 1]).build()).add('trim', new FacetBuilder().grid([rows.at(-1) ?? [], top], [0, -1, 0.05]).build());
}

function fitTailgate({ tail, detail }: TallCarBody): void {
  const high = detail === 'high';
  tail
    .dye([...GLASS.slice(1, -1), ...flipped(GLASS.slice(1, -1))], 'glass')
    .dye([[-0.655, TRIM_FOOT_Y], [0.655, TRIM_FOOT_Y], [0.664, 1.158], [-0.664, 1.158]], 'accent');
  fitPlateScoop(tail);
  tail
    .gap(across(high ? curve(GATE, 2) : coarse(GATE, 0.008)), true)
    // 保險桿：上緣一道稜、下半截黑色的飾板。
    .press(band(across([[0, 0.262], [0.5, 0.262], [0.56, 0.268]]), across([[0, 0.335], [0.47, 0.335], [0.5, 0.33]])), { lipM: 0.012, proudM: -0.02, wall: 'trim' })
    .add('trim', createWiper(tail.onSheet, [0, 1.16], [[0.03, 1.19], [-0.42, 1.2]]));
  if (high) {
    // 倒車雷達。
    for (const u of [-0.52, -0.18, 0.18, 0.52]) {
      tail.gap(disc(u, 0.43, 0.011, 0.011, 8), false, 0.003);
    }
  }
}

export function fitBoxvanRear(body: TallCarBody): Pieces {
  const { tail, shape, detail } = body;
  fitTailgate(body);
  for (const side of [1, -1] as const) {
    fitTailLamp(tail, side);
  }
  // 擾流板：接著車頂往後伸，兩端收進尾門的縫裡。
  const { onTail, tailAtX, topYM } = shape;
  const lip = createRoofLip(detail, { halfM: 0.635, lipM: 0.01, lampHalfM: 0.118, lampShare: 0.25 }, (xM, reach) => {
    const backZM = (yM: number): number => onTail(tailAtX(xM, yM), yM, 0)[2];
    const edgeZM = backZM(1.735);
    const seatYM = 1.638 + 0.055 * (xM / 0.635) ** 6;
    const point = (yM: number, zM: number): Point3 => [xM, yM, zM];
    return [
      point(topYM(xM, edgeZM - 0.14) + 0.0015, edgeZM - 0.14),
      point(topYM(xM, edgeZM - 0.03) + 0.004, edgeZM - 0.03 + 0.05 * reach),
      point(1.738 - 0.05 * xM ** 2, edgeZM + 0.004 + 0.12 * reach),
      point(seatYM, backZM(seatYM) - 0.004),
    ];
  });
  // 亮黑的飾板不投影子：裡面墊一片，光才不會從側窗進來、由飾板穿出去。
  const lining = new FacetBuilder().grid([0.99, 1.2].map((yM) => steps(-0.64, 0.64, 4).map((u) => tail.place(u, yM, -0.02))), [0, 0, 1]).build();
  return [...lip, ['trim', lining]];
}
