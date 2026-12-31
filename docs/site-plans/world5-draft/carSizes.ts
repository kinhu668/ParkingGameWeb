// 當地車的真實尺寸（ft，長、含後視鏡的寬、高、軸距）、從上面看的外形、烤漆顏色。不 import three：物理也讀這一份。
const m = (v: number): number => +(v / 0.3048).toFixed(2);
type O = readonly (readonly [number, number])[];
const mirrored = (half: O): O => [...half, ...half.filter(([r]) => r !== 0).map(([r, a]) => [-r, a] as const).reverse()];
/** 四個角磨圓的車身＋後視鏡那一條。 */
const body = (len: number, half: number, nose: number, mirror: number, at: number): O[] => { const L = len / 2; return [mirrored([[half * 0.62, L], [half * 0.86, L - nose * 0.3], [half * 0.97, L - nose], [half, L - nose * 2], [half, -L + nose * 1.6], [half * 0.95, -L + nose * 0.6], [half * 0.8, -L + 0.06], [half * 0.5, -L]]), [[-mirror, at + 0.12], [mirror, at + 0.12], [mirror, at - 0.12], [-mirror, at - 0.12]]]; };
const car = (len: number, wide: number, high: number, wb: number, mirrors: number, nose: number, at: number, paints: number[], shift = 0) => ({ dims: { lengthFt: m(len), widthFt: mirrors, heightFt: m(high), wheelbaseFt: m(wb), ...(shift ? { axleShiftFt: shift } : {}) }, outline: body(m(len), m(wide) / 2, nose, mirrors / 2, at), paints: paints.map((c) => [c, c]) });
export const JP_CARS: Record<string, ReturnType<typeof car>> = {
  keiwagon: car(3.395, 1.475, 1.79, 2.52, 5.45, 0.5, 3.0, [0xe9e6dc, 0x7fa9bd, 0xc9a7a0, 0x4b5058, 0xd9c9a0, 0x9db08c]),
  keitruck: car(3.395, 1.475, 1.78, 1.905, 5.5, 0.25, 4.5, [0xf1f1ec, 0xe4e6e4, 0xf1f1ec], -0.35),
  jptaxi: car(4.4, 1.695, 1.75, 2.75, 5.95, 0.9, 3.4, [0x1c2340, 0x14161c, 0x1c2340, 0xe0a21c]),
  boxvan: car(4.695, 1.73, 1.89, 2.85, 6.15, 0.7, 4.0, [0xf0f0ee, 0x17181b, 0x6e7278, 0x3d2f45, 0xf0f0ee]),
  boxtruck: car(6.1, 1.995, 2.97, 3.4, 7.1, 0.25, 9.4, [0xf3f3ef, 0xf3f3ef], -0.9),
  bubble: car(2.995, 1.295, 1.36, 1.8, 4.5, 1.2, 1.2, [0xe9dfc4, 0x8fb2ae, 0xc7604c]),
  trike: car(2.97, 1.295, 1.5, 1.95, 4.6, 0.5, 3.4, [0x4f7d6c, 0x5a7fa0]),
};
