// 輕型敞篷車上半身的東西：擋風玻璃與黑色的框、車門上緣的黑飾條、收在座椅後面的軟篷。左右一次做完。
import { Vector3 } from 'three';
import type { Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import type { KeiroadsterLines } from './keiroadsterLines';
import { windscreenField, windscreenZ } from './keiroadsterShape';
import { Skin, type FlatKnot } from './panels';
import { loft, pathOf, section, sweep, type SectionPoint, type Station } from './parts';
import { bothSides, smoothPoints } from './softtopParts';
import { FRONT_VIEW, ramp, TOP_VIEW } from './surface';

/**
 * 擋風玻璃的框，由上緣的中線往下到車身裡：玻璃看得到的邊（貼在玻璃面上，[x, y]），
 * 和框後緣的外側（[x, y, z]）；兩條線之間就是窗柱外側那一片斜面。
 */
const FRAME: readonly (readonly [pane: FlatKnot, rear: Point])[] = [
  [[0, 1.145], [0, 1.157, -0.122]],
  [[0.165, 1.142], [0.165, 1.153, -0.111]],
  [[0.259, 1.138], [0.262, 1.148, -0.101]],
  [[0.343, 1.131], [0.352, 1.141, -0.094]],
  [[0.404, 1.119], [0.432, 1.128, -0.098]],
  [[0.445, 1.096], [0.487, 1.105, -0.123]],
  [[0.476, 1.055], [0.517, 1.066, -0.173]],
  [[0.503, 1.003], [0.543, 1.013, -0.242]],
  [[0.531, 0.948], [0.568, 0.957, -0.315]],
  [[0.555, 0.895], [0.592, 0.901, -0.386]],
  [[0.569, 0.843], [0.613, 0.849, -0.45]],
  [[0.578, 0.793], [0.636, 0.793, -0.519]],
  [[0.583, 0.75], [0.65, 0.75, -0.567]],
];
/** 框多厚；玻璃伸到框底下多少、比框低多少；玻璃的下緣藏在雨刷底下的飾板裡。 */
const FRAME_THICK_M = 0.034;
const GLASS_UNDER_M = 0.012;
const GLASS_DEPTH_M = 0.004;
const GLASS_LOW_Y_M = 0.77;

export function buildKeiroadsterOpen(skin: Skin, lines: KeiroadsterLines, body: Buckets<HeroPart>): void {
  buildWindscreen(skin, body);
  buildBelt(skin, lines, body);
  buildFoldedTop(skin, body);
}

function buildWindscreen(skin: Skin, body: Buckets<HeroPart>): void {
  const { fine } = skin;
  const pieces = fine ? 4 : 2;
  const front = smoothPoints(bothSides(FRAME.map(([[x, y]]): Point => [x, y, windscreenZ(x, y)])), pieces);
  const rear = smoothPoints(bothSides(FRAME.map(([, back]) => back)), pieces);
  const tangent = (line: readonly Point[], i: number): Vector3 =>
    new Vector3(...line[Math.min(i + 1, line.length - 1)]!).sub(new Vector3(...line[Math.max(i - 1, 0)]!));
  const glassEdge: FlatKnot[] = [];
  const path: Station[] = [];
  const shapes: SectionPoint[][] = [];
  front.forEach((at, i) => {
    const along = tangent(front, i);
    const slope = 0.65 - 0.609 * (at[1] - 0.79);
    const out = new Vector3(2 * slope * at[0], 1.77 - 0.609 * at[0] ** 2, -1).normalize();
    const inward = out.clone().cross(along).normalize();
    // 斷面的 a 軸沿著框的外側面往後，b 軸往窗子裡面。
    const a = new Vector3(...rear[i]!).sub(new Vector3(...at));
    const lengthM = a.length();
    a.divideScalar(lengthM);
    const b = along.add(tangent(rear, i)).cross(a).normalize();
    path.push({ at, a: a.toArray(), b: b.toArray() });
    // 上緣是一道圓唇，高出玻璃一公分多；窗柱是一片斜面。每個角在每一站都要往同一邊轉，磨圓後的點數才會一樣。
    const pillar = ramp((1.14 - at[1]) / 0.07);
    const lip = 0.011 - 0.008 * pillar;
    shapes.push(
      section(
        [
          [-0.002, 0.004, 0.002],
          [0.002, -lip, 0.005],
          [0.45 * lengthM, -lip - 0.002, 0.03],
          [0.8 * lengthM, -0.6 * (lip + 0.002), 0.012],
          [lengthM, 0, 0.006],
          [lengthM, FRAME_THICK_M, 0.01],
          [0.012, 0.02, 0.004],
        ],
        true,
        fine ? 3 : 0,
      ),
    );
    if (at[0] > -1e-6 && i % pieces === 0) {
      glassEdge.push([Math.max(at[0] - inward.x * GLASS_UNDER_M, 0), Math.max(at[1] - inward.y * GLASS_UNDER_M, GLASS_LOW_Y_M)]);
    }
  });
  sweep(body.of('trim'), path, (i) => shapes[i]!, true);

  const glass = new Skin(windscreenField, skin.grain);
  const side = glass.trace(FRONT_VIEW, glassEdge.filter(([, y], i) => i === 0 || y > GLASS_LOW_Y_M + 0.01));
  const foot = glass.spot(FRONT_VIEW, 0.59, GLASS_LOW_Y_M);
  const opening = glass.loop(
    [
      side,
      glass.trace(FRONT_VIEW, [side.at(-1)!, foot]),
      glass.trace(FRONT_VIEW, [[0, GLASS_LOW_Y_M], foot]),
      glass.trace(FRONT_VIEW, [[0, GLASS_LOW_Y_M], side[0]!]),
    ],
    0,
  );
  body.mirrored(() => glass.fill(body.of('glass'), FRONT_VIEW, opening, [], 0, GLASS_DEPTH_M));
}

/** 車門上緣的黑飾條，從後視鏡的腳到門的後角；斷面：外側面、磨圓的頂、往座艙裡翻下去。 */
function buildBelt({ fine }: Skin, { belt }: KeiroadsterLines, body: Buckets<HeroPart>): void {
  const profile = section(
    [
      [0.0005, -0.004],
      [-0.0025, 0.012, 0.01],
      [-0.0075, 0.025, 0.004],
      [-0.024, 0.025, 0.006],
      [-0.027, -0.03],
    ],
    false,
    fine ? 2 : 0,
  );
  const path = belt.filter(({ z }) => z > -0.53).map(({ x, y, z }): Station => ({ at: [x, y, z], a: [1, 0, 0], b: [0, 1, 0] }));
  body.mirrored(() => sweep(body.of('trim'), path, () => profile, true));
}

/** 收起來的軟篷，由後面正中間繞到門後的尖端（右半邊）：每一站由外緣往前是後面那一褶、中間的凹、前面那一褶、座椅後面的邊。 */
const FOLDED: readonly (readonly [outer: Point, rear: Point, dip: Point, front: Point, inner: Point])[] = [
  [[0, 0.884, 0.978], [0, 0.957, 0.9], [0, 0.942, 0.83], [0, 0.972, 0.76], [0, 0.93, 0.69]],
  [[0.15, 0.883, 0.988], [0.15, 0.957, 0.905], [0.15, 0.942, 0.833], [0.145, 0.972, 0.762], [0.14, 0.93, 0.69]],
  [[0.3, 0.879, 1.013], [0.29, 0.955, 0.918], [0.285, 0.94, 0.84], [0.28, 0.969, 0.765], [0.27, 0.927, 0.69]],
  [[0.43, 0.874, 1.045], [0.41, 0.949, 0.935], [0.4, 0.934, 0.85], [0.39, 0.963, 0.77], [0.38, 0.922, 0.69]],
  [[0.535, 0.866, 1.034], [0.5, 0.937, 0.93], [0.485, 0.923, 0.848], [0.47, 0.952, 0.768], [0.46, 0.913, 0.685]],
  [[0.597, 0.843, 0.96], [0.555, 0.912, 0.875], [0.54, 0.898, 0.81], [0.525, 0.93, 0.74], [0.51, 0.9, 0.67]],
  [[0.624, 0.822, 0.891], [0.592, 0.884, 0.815], [0.578, 0.872, 0.76], [0.563, 0.902, 0.705], [0.545, 0.88, 0.65]],
  [[0.641, 0.807, 0.815], [0.619, 0.856, 0.75], [0.608, 0.846, 0.71], [0.595, 0.867, 0.67], [0.578, 0.852, 0.63]],
  [[0.646, 0.797, 0.71], [0.633, 0.827, 0.67], [0.626, 0.821, 0.645], [0.617, 0.832, 0.625], [0.604, 0.825, 0.6]],
  [[0.6495, 0.788, 0.6], [0.644, 0.803, 0.588], [0.64, 0.8, 0.58], [0.634, 0.806, 0.572], [0.625, 0.803, 0.562]],
  [[0.656, 0.782, 0.553], [0.651, 0.786, 0.553], [0.647, 0.785, 0.553], [0.642, 0.787, 0.553], [0.632, 0.785, 0.553]],
];
/** 座椅後面的隔板（右半邊）：上緣 [x, y] 藏在軟篷底下，靠門那一段跟著軟篷矮下去，不然尖角會戳出來；往下斜到地板。 */
const BULKHEAD = { top: [[0, 0.91], [0.46, 0.91], [0.6, 0.815]], lowYM: 0.24, lowZM: 0.6, lean: 0.15 } as const;

function buildFoldedTop(skin: Skin, body: Buckets<HeroPart>): void {
  const { fine } = skin;
  const trim = body.of('trim');
  /** 外緣貼著車身，往裡折一小段；布的邊在外緣上面一點點鼓出來。 */
  const stations = FOLDED.map(([outer, rear, dip, front, inner]): Point[] => {
    const y = skin.spot(TOP_VIEW, outer[0], outer[2]).y;
    const bulge = 0.35 * (rear[1] - y);
    return [
      [outer[0], y - 0.012, outer[2]],
      [outer[0] + 0.12 * (rear[0] - outer[0]), y + bulge, outer[2] + 0.12 * (rear[2] - outer[2])],
      rear,
      dip,
      front,
      inner,
      [inner[0], inner[1] - 0.06, inner[2] - 0.012],
    ];
  });
  const around = stations[0]!.map((_, k) => smoothPoints(bothSides(stations.map((station) => station[k]!)), fine ? 4 : 1));
  const rows = around[0]!.map((_, i) => smoothPoints(around.map((line) => line[i]!), fine ? 3 : 1));
  loft(trim, rows, ([x, y, z]) => [x, y - 0.75, z - 0.8]);

  const { top, lowYM, lowZM, lean } = BULKHEAD;
  const at = (x: number, y: number): Point => [x, y, lowZM + lean * (y - lowYM)];
  body.mirrored(() => {
    for (let i = 0; i + 1 < top.length; i += 1) {
      const [[near, nearY], [far, farY]] = [top[i]!, top[i + 1]!];
      trim.flat(at(far, lowYM), at(near, lowYM), at(near, nearY), at(far, farY));
    }
  });
  sweep(
    trim,
    pathOf([[-0.5, 0.905, 0.688], [0.5, 0.905, 0.688]], [0, 1, 0]),
    () => section([[-0.012, -0.03, 0.006], [0.012, -0.03, 0.006], [0.012, 0.01, 0.006], [-0.012, 0.01, 0.006]], true, fine ? 2 : 0),
    true,
  );
}
