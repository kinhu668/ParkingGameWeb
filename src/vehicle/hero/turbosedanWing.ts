// 四門渦輪房車的尾翼：兩片往外張的端板、上下兩片翼片、中間的支柱，下面那片的後緣嵌第三煞車燈。
import type { Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import type { FlatKnot } from './panels';
import { cap, pathOf, section, slab, sweep, type SectionCorner } from './parts';
import { fairCurve } from './surface';
import { loft } from './turbosedanParts';

const mix = (from: number, to: number, share: number): number => from + (to - from) * share;

/** 端板的四個角（外面）[x, y, z]：下前、下後、上前、上後。 */
const PLATE = {
  lowFront: [0.686, 1.034, 1.728],
  lowRear: [0.652, 1.05, 2.127],
  topFront: [0.637, 1.239, 1.946],
  topRear: [0.601, 1.257, 2.151],
} as const satisfies Record<string, Point>;
const PLATE_HALF_M = 0.0175;

/** 端板的一圈水平斷面：高度的比例與增減、前後各縮多少、往裡移多少、半厚。 */
interface PlateRow {
  readonly share: number;
  readonly riseM?: number;
  readonly frontM?: number;
  readonly rearM?: number;
  readonly inM?: number;
  readonly halfM?: number;
}
/** 由下往上：踩在行李廂蓋上的窄腳、凹的圓角、端板本身、磨圓的上緣。 */
const PLATE_ROWS: readonly PlateRow[] = [
  { share: 0, riseM: -0.075, frontM: 0.062, rearM: 0.044, inM: 0.022 },
  { share: 0, riseM: -0.036, frontM: 0.057, rearM: 0.04, inM: 0.021 },
  { share: 0, riseM: -0.021, frontM: 0.045, rearM: 0.031, inM: 0.0175 },
  { share: 0, riseM: -0.01, frontM: 0.025, rearM: 0.018, inM: 0.01 },
  { share: 0, riseM: -0.0025, frontM: 0.008, rearM: 0.006, inM: 0.0035 },
  { share: 0, riseM: 0.01 },
  { share: 0.35 },
  { share: 0.7 },
  { share: 1, riseM: -0.015 },
  { share: 1, riseM: -0.0065, frontM: 0.0025, rearM: 0.0025, halfM: 0.0155 },
  { share: 1, riseM: -0.0018, frontM: 0.007, rearM: 0.007, halfM: 0.011 },
  { share: 1, frontM: 0.0125, rearM: 0.0125, halfM: 0.0055 },
];

/** 上翼片的斷面 [往前, 往上, 圓角]，從 (y 1.2, z 2.02) 算起：後面是一道 5 cm 高的直邊。 */
const UPPER: readonly SectionCorner[] = [
  [-0.09, -0.012, 0.003],
  [-0.03, 0.001, 0.15],
  [0.082, 0.005, 0.004],
  [0.09, 0.013, 0.006],
  [0.07, 0.022, 0.05],
  [0, 0.032, 0.2],
  [-0.097, 0.038, 0.004],
];
const UPPER_HALF_SPAN_M = 0.583;

/** 下翼片：中間高、兩邊往下彎，碰到端板的地方再往上翻、加厚；後緣上邊的高度、後面那道邊多高（橫軸是 x）。 */
const LOWER_SPAN_M = [0, 0.03, 0.08, 0.15, 0.225, 0.3, 0.38, 0.46, 0.54, 0.575, 0.6, 0.625] as const;
const lowerTop = fairCurve(
  [
    [0, 1.127],
    [0.15, 1.117],
    [0.3, 1.1],
    [0.4, 1.087],
    [0.56, 1.072],
    [0.6, 1.077],
    [0.63, 1.092],
  ],
  0.03,
);
const lowerEdge = fairCurve(
  [
    [0, 0.064],
    [0.2, 0.054],
    [0.385, 0.036],
    [0.55, 0.028],
    [0.6, 0.037],
    [0.63, 0.058],
  ],
  0.03,
);
const LOWER_Z_M = 2.06;
/** 第三煞車燈：下緣離後緣上邊多遠、一半多長、多高。 */
const BRAKE_LAMP = { belowM: 0.046, halfM: 0.21, heightM: 0.02 } as const;

export function buildTurbosedanWing(body: Buckets<HeroPart>, fine: boolean): void {
  const paint = body.of('paint');
  const steps = fine ? 4 : 1;
  body.mirrored(() => {
    buildEndPlate(body, fine);
    const upper = section(UPPER, true, steps);
    const across = [0, UPPER_HALF_SPAN_M].map((x): Point => [x, 1.2, 2.02]);
    sweep(paint, pathOf(across, [0, 1, 0]), () => upper);

    // 中線那一站和下一站一樣高，左右兩半才接得平順。
    const gull = (spanM: readonly number[], byM: number, zM: number): Point[] =>
      spanM.map((x) => [x, lowerTop(Math.max(x, 0.03)) + byM, zM]);
    // 低細節隔幾站取一站，但最後一站（伸進端板裡的）一定要有。
    const span = LOWER_SPAN_M.filter((_, i) => fine || i % 3 === 0 || i === LOWER_SPAN_M.length - 1);
    sweep(paint, pathOf(gull(span, 0, LOWER_Z_M), [0, 1, 0]), (i) =>
      section(
        [
          [-0.066, -lowerEdge(span[i]!), 0.004],
          [0.07, -0.024, 0.006],
          [0.085, -0.016, 0.004],
          [0.03, -0.003, 0.08],
          [-0.08, 0, 0.004],
        ],
        true,
        steps,
      ),
    );
    const red = body.of('taillight');
    const { belowM, halfM, heightM } = BRAKE_LAMP;
    const lamp = pathOf(gull([0, 0.03, 0.08, 0.15, halfM], -belowM, LOWER_Z_M + 0.0725), [0, 1, 0]);
    const strip = slab(0.01, heightM, 0.002, fine ? 2 : 0);
    sweep(red, lamp, () => strip);
    cap(red, lamp.at(-1)!, strip, true);
  });
  const post = slab(0.17, 0.09, 0.018, steps);
  const upright: Point[] = [
    [0, 0.985, 1.935],
    [0, 1.085, 1.995],
  ];
  sweep(paint, pathOf(upright, [0, 0, 1]), () => post);
}

function buildEndPlate(body: Buckets<HeroPart>, fine: boolean): void {
  const { lowFront, lowRear, topFront, topRear } = PLATE;
  const steps = fine ? 5 : 2;
  const ring = ({
    share,
    riseM = 0,
    frontM = 0,
    rearM = 0,
    inM = 0,
    halfM = PLATE_HALF_M,
  }: PlateRow): Point[] => {
    const [frontZ, rearZ] = [
      mix(lowFront[2], topFront[2], share),
      mix(lowRear[2], topRear[2], share),
    ];
    // 俯視的一圈 [往外, z]：兩頭半圓、兩側直的。
    const end = (turn: number, z: number): FlatKnot[] =>
      Array.from({ length: steps + 1 }, (_, i) => {
        const angle = Math.PI * (i / steps + turn);
        return [halfM * Math.sin(angle), z + halfM * Math.cos(angle)] as const;
      });
    const [from, to] = [frontZ + frontM + halfM, rearZ - rearM - halfM];
    const flat: FlatKnot[] = [
      ...end(-0.5, to),
      [halfM, (from + to) / 2],
      ...end(0.5, from),
      [-halfM, (from + to) / 2],
    ];
    return [...flat, flat[0]!].map(([aside, z]): Point => {
      const along = (z - frontZ) / (rearZ - frontZ);
      const corner = (axis: 0 | 1): number =>
        mix(
          mix(lowFront[axis], lowRear[axis], along),
          mix(topFront[axis], topRear[axis], along),
          share,
        );
      return [corner(0) - inM - PLATE_HALF_M + aside, corner(1) + riseM, z];
    });
  };
  const paint = body.of('paint');
  const rows = PLATE_ROWS.map(ring);
  loft(paint, rows, ([x, y]) => [x - (0.671 - 0.24 * (y - 1.04) - PLATE_HALF_M), 0, 0]);
  // 上緣最後剩下的那一條平面。
  const top = rows.at(-1)!;
  const half = (top.length - 1) / 2;
  loft(paint, [top.slice(0, half + 1), top.slice(half).reverse()], () => [0, 1, 0]);
}
