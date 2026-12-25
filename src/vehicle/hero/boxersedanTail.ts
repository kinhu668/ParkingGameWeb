// 水平對臥四門房車的尾燈：一整片紅色的燈罩，上面嵌一扇透明的窗（倒車燈、方向燈），內側一顆大圓燈。右半邊。
import { Vector3 } from 'three';
import { GIRTH, type BoxersedanLines } from './boxersedanLines';
import type { Buckets, Point } from './bucket';
import { dish, oval, ring, sunkRim } from './dishes';
import type { HeroPart } from './finish';
import { prisms, turned } from './grilles';
import type { FlatKnot, Loop, ProfilePoint, Skin } from './panels';
import { REAR_VIEW } from './surface';

/** 透明的窗（x, y, z 是上面大概的一點）：下緣、外側的圓弧、上緣；內側是尖的。 */
const WINDOW: readonly (readonly Point[])[] = [
  [
    [0.494, 0.7935, 2.094],
    [0.617, 0.803, 2.0775],
    [0.68, 0.8115, 2.054],
    [0.7475, 0.8225, 1.996],
  ],
  [
    [0.7475, 0.8225, 1.996],
    [0.7485, 0.85, 1.981],
    [0.74, 0.8865, 1.974],
  ],
  [
    [0.74, 0.8865, 1.974],
    [0.672, 0.8805, 2.034],
    [0.6105, 0.8665, 2.064],
    [0.55, 0.8495, 2.077],
    [0.5215, 0.834, 2.083],
    [0.494, 0.7935, 2.094],
  ],
];
/** 倒車燈那一格與方向燈的分界。 */
const REVERSE: readonly Point[] = [
  [0.499, 0.796, 2.0935],
  [0.608, 0.8045, 2.0785],
  [0.608, 0.8635, 2.0645],
  [0.55, 0.847, 2.0775],
  [0.525, 0.833, 2.083],
];
/** 方向燈的燈泡、內側的大圓燈，從正後方看的中心與半徑。 */
const BULB_AT: FlatKnot = [0.664, 0.8475];
const ROUND_AT: FlatKnot = [0.503, 0.735];
const ROUND_M = 0.052;
/** 反光稜離燈罩多深；窗裡的淺一點。 */
const PRISM_DEPTH_M = 0.013;
const WINDOW_DEPTH_M = 0.0085;

/** 燈口的黑縫；整圈一道平滑的紅邊，稜從紅邊裡面開始。 */
const LAMP_WALL: readonly ProfilePoint[] = [
  [0, 0.012, -90],
  [0, 0.003, -90],
];
const RED_FRAME: readonly ProfilePoint[] = [
  [0.0125, PRISM_DEPTH_M, -55],
  [0.0095, 0.0085, -30],
  [0.004, 0.0065, 0],
  [0.0012, 0.0075, 60],
];
/** 透明窗的一圈白邊。 */
const WINDOW_RIM: readonly ProfilePoint[] = [
  [0.003, 0.0095, -60],
  [0.0015, 0.0045, -40],
  [-0.0012, 0.0036, 0],
  [-0.0028, 0.005, 50],
];

export function buildBoxersedanTail(
  skin: Skin,
  lines: BoxersedanLines,
  body: Buckets<HeroPart>,
): void {
  const red = body.of('taillight');
  const outline = lines.tailLamp;
  const flat = (p: Point): FlatKnot => GIRTH.flat(...p) as FlatKnot;
  const cell = (corners: readonly Point[], round: number): Loop =>
    skin.loop(
      corners.map((corner, i) =>
        skin.trace(GIRTH, [flat(corner), flat(corners[(i + 1) % corners.length]!)]),
      ),
      round,
    );
  const clear = skin.loop(
    WINDOW.map((side) => skin.trace(GIRTH, side.map(flat))),
    [0.003, 0.012, 0.014],
  );
  const reverse = cell(REVERSE, 0.003);
  if (!skin.fine) {
    skin.fill(red, GIRTH, outline, [], 0, 0.004);
    skin.fill(body.of('chrome'), GIRTH, clear, [], 0, 0.002);
    skin.fill(body.of('reverseLight'), GIRTH, reverse, [], 0, 0.001);
    return;
  }
  skin.border(body.of('dark'), outline, LAMP_WALL);
  skin.border(red, outline, RED_FRAME);
  // 內側細細的橫稜；外側三分之一換成直的大稜，亮度就不一樣。
  prisms(skin, red, GIRTH, outline, 0.006, 0.0013, PRISM_DEPTH_M);
  const outer = cell(
    [
      [0.633, 0.69, 2.081],
      [0.7, 0.692, 2.05],
      [0.752, 0.712, 1.99],
      [0.763, 0.76, 1.957],
      [0.762, 0.795, 1.955],
      [0.7, 0.797, 2.04],
      [0.633, 0.79, 2.0745],
    ],
    0.008,
  );
  prisms(skin, red, turned(GIRTH), outer, 0.0085, 0.0034, PRISM_DEPTH_M - 0.004);
  prisms(skin, body.of('plate'), turned(GIRTH), clear, 0.006, 0.0015, WINDOW_DEPTH_M);
  prisms(skin, body.of('reverseLight'), GIRTH, reverse, 0.006, 0.0015, WINDOW_DEPTH_M - 0.0022);
  skin.border(body.of('chrome'), clear, WINDOW_RIM);
  const outward = ([u, v]: FlatKnot, radiusM: number, depthM: number): [Loop, Point[]] => {
    const loop = ring(skin, REAR_VIEW, [u, v], oval(radiusM, radiusM, 0, 32));
    return [loop, sunkRim(loop, depthM)];
  };
  // 方向燈：一格一格的反光杯，中間一顆琥珀色的燈泡。
  const [bulbRing, bulb] = outward(BULB_AT, 0.0265, WINDOW_DEPTH_M);
  const bulbAxis = axisOf(bulbRing);
  dish(
    body.of('chrome'),
    bulb,
    bulbAxis,
    [
      [1, -0.0015],
      [0.8, 0.004],
      [0.6, 0.0075],
      [0.4, 0.009],
    ],
    0,
  );
  dish(body.of('indicator'), bulb, bulbAxis, [
    [0.42, 0.009],
    [0.38, 0.001],
    [0.2, -0.002],
    [0, -0.003],
  ]);
  // 大圓燈：一圈凸起的環，裡面是平滑的淺碗。
  const [roundRing, round] = outward(ROUND_AT, ROUND_M, PRISM_DEPTH_M);
  dish(red, round, axisOf(roundRing), [
    [1, 0.002],
    [0.98, -0.0065],
    [0.92, -0.0095],
    [0.85, -0.006],
    [0.8, 0.001],
    [0.8, 0.001],
    [0.5, -0.002],
    [0, -0.0035],
  ]);
  skin.fill(body.of('lens'), GIRTH, outline, [], 0.001, 0.0015);
}

/** 一圈點平均的法線。 */
function axisOf(loop: Loop): Vector3 {
  return loop
    .reduce((sum, { at }) => sum.add(new Vector3(at.nx, at.ny, at.nz)), new Vector3())
    .normalize();
}
