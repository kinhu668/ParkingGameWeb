// 水平對臥四門房車的尾翼：一整圈的箱形——上面薄薄的翼片、兩側往內倒的寬端板、踩在行李廂蓋上的底座。右半邊。
import { loft } from './boxersedanParts';
import type { Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import type { FlatKnot } from './panels';
import { pathOf, slab, sweep } from './parts';

/** 一圈的一站：後緣的內側點與外側點 [x, y]，後緣與前緣的 z；前緣往中線收多少、兩個點各升降多少。 */
interface Station {
  readonly inner: FlatKnot;
  readonly outer: FlatKnot;
  readonly rearZ: FlatKnot;
  readonly frontZ: number;
  readonly pullM: number;
  readonly rise: FlatKnot;
}
const station = (
  inner: FlatKnot,
  outer: FlatKnot,
  frontZ: number,
  pullM: number,
  rise: FlatKnot = [0.002, -0.004],
  rearZ: FlatKnot = [2.063, 2.063],
): Station => ({ inner, outer, rearZ, frontZ, pullM, rise });
/** 底座：上面往前降到行李廂蓋上，後面的直邊往下往前斜。 */
const BASE_RISE: FlatKnot = [-0.0155, 0.012];
const BASE_REAR: FlatKnot = [2.072, 2.05];

/** 從翼片的中線、繞過端板、到底座的中線。 */
const RING: readonly Station[] = [
  station([0, 1.2295], [0, 1.2505], 1.975, 0),
  station([0.3, 1.2295], [0.3, 1.2505], 1.975, 0),
  station([0.5, 1.2295], [0.5, 1.2505], 1.968, 0),
  station([0.575, 1.23], [0.598, 1.251], 1.95, 0.004),
  station([0.605, 1.2285], [0.632, 1.2505], 1.925, 0.007),
  station([0.63, 1.2215], [0.6485, 1.246], 1.905, 0.01),
  station([0.646, 1.207], [0.658, 1.235], 1.892, 0.012),
  station([0.653, 1.19], [0.664, 1.216], 1.884, 0.013),
  station([0.664, 1.148], [0.679, 1.162], 1.852, 0.015),
  station([0.6745, 1.1], [0.7015, 1.09], 1.803, 0.016),
  station([0.6745, 1.078], [0.7055, 1.062], 1.778, 0.016, [0.004, -0.004], [2.066, 2.06]),
  station([0.667, 1.062], [0.7035, 1.037], 1.758, 0.018, [0, 0.002], [2.068, 2.057]),
  station([0.651, 1.0495], [0.69, 1.016], 1.746, 0.02, [-0.004, 0.008], [2.07, 2.054]),
  station([0.624, 1.0425], [0.655, 1], 1.75, 0.018, [-0.01, 0.012], [2.071, 2.052]),
  station([0.58, 1.0385], [0.6, 0.985], 1.77, 0.01, BASE_RISE, BASE_REAR),
  station([0.45, 1.0355], [0.45, 0.972], 1.8, 0, BASE_RISE, BASE_REAR),
  station([0.2, 1.0355], [0.2, 0.968], 1.84, 0, BASE_RISE, BASE_REAR),
  station([0, 1.0355], [0, 0.967], 1.85, 0, BASE_RISE, BASE_REAR),
];
/** 端板和底座接合的縫在哪一站之後。 */
const JOINT = 9;
/** 第三煞車燈：在底座後面的直邊上，一半多長、多高。 */
const BRAKE_LAMP = { halfM: 0.137, heightM: 0.021 } as const;

export function buildBoxersedanWing(body: Buckets<HeroPart>, fine: boolean): void {
  const stations = fine ? RING : RING.filter((_, i) => i % 2 === 0 || i >= RING.length - 1);
  body.mirrored(() => {
    loft(
      body.of('paint'),
      stations.map((at) => section(at, fine)),
      outward,
    );
    if (fine) {
      buildJoint(body);
    }
    // 沿著底座斜斜的後緣。
    const lamp = slab(0.007, BRAKE_LAMP.heightM, 0.002, fine ? 2 : 0);
    const path = [0, BRAKE_LAMP.halfM].map((x): Point => [x, 0.997, 2.0605]);
    sweep(body.of('taillight'), pathOf(path, [0, 0.951, 0.31]), () => lamp, true);
  });
}

/** 這一站的四個角：後內、後外、前外、前內。 */
function corners({ inner, outer, rearZ, frontZ, pullM, rise }: Station): Point[] {
  return [
    [inner[0], inner[1], rearZ[0]],
    [outer[0], outer[1], rearZ[1]],
    [Math.max(outer[0] - pullM, 0), outer[1] + rise[1], frontZ],
    [Math.max(inner[0] - pullM, 0), inner[1] + rise[0], frontZ + 0.004],
  ];
}

/** 一圈斷面：四個角磨圓，頭尾同一點。 */
function section(at: Station, fine: boolean): Point[] {
  const ring = corners(at);
  const points = ring.flatMap((corner, i): Point[] => {
    const before = ring[(i + 3) % 4]!;
    const after = ring[(i + 1) % 4]!;
    const [back, ahead] = [before, after].map((other) => {
      const long = Math.hypot(...other.map((value, k) => value - corner[k]!));
      return Math.min(0.0065 / long, 0.4);
    }) as [number, number];
    const mixed = (toBefore: number, toAfter: number): Point =>
      corner.map(
        (value, k) => value + (before[k]! - value) * toBefore + (after[k]! - value) * toAfter,
      ) as [number, number, number];
    return fine
      ? [mixed(back, 0), mixed(0.28 * back, 0.28 * ahead), mixed(0, ahead)]
      : [mixed(0, 0)];
  });
  return [...points, points[0]!];
}

/** 大概朝外的方向：翼片朝上下，底座朝上下，端板朝左右。 */
function outward([x, y]: Point): Point {
  if (y > 1.225) {
    return [0, y - 1.24, 0];
  }
  return y < 1.05 ? [0, y - 1.01, 0] : [x - (0.665 + 0.2 * Math.max(1.16 - y, 0)), 0, 0];
}

/** 端板底下一圈黑色的接縫。 */
function buildJoint(body: Buckets<HeroPart>): void {
  const [from, to] = [RING[JOINT]!, RING[JOINT + 1]!].map((at) => section(at, true)) as [
    Point[],
    Point[],
  ];
  const row = (share: number): Point[] => {
    const line = from.map((p, i) => p.map((v, k) => v + (to[i]![k]! - v) * share));
    const middle = [0, 1, 2].map((k) => line.reduce((sum, p) => sum + p[k]!, 0) / line.length);
    // 比板子大一點點，才蓋得住。
    return line.map((p): Point => {
      const [x, y, z] = p as [number, number, number];
      return [x + 0.03 * (x - middle[0]!), y, z + 0.0035 * (z - middle[2]!)];
    });
  };
  loft(body.of('dark'), [row(0.3), row(0.42)], outward);
}
