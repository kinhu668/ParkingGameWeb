// 敞篷車上半身的東西：擋風玻璃與黑色的框、座艙開口的膠條、收起來的軟篷蓋、防滾圈與中間的小擋風板。左右一次做完。
import { Vector3 } from 'three';
import type { Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import { openEdge, Skin, type ProfilePoint } from './panels';
import { pathOf, section, slab, sweep, type SectionPoint, type Station } from './parts';
import { bothSides, loft, oval, smoothPoints } from './softtopParts';
import { FRAME, HOOP, RIM, windscreenField, windscreenZ } from './softtopShape';
import { FRONT_VIEW, ramp, TOP_VIEW } from './surface';

/** 前緣往窗子裡還有多寬的框：上緣有，窗柱的玻璃一直到前緣；框多厚；玻璃伸到框底下多少、比框的正面低多少。 */
const HEADER_M = 0.045;
const PILLAR_M = 0.004;
const FRAME_THICK_M = 0.032;
const GLASS_UNDER_M = 0.014;
const GLASS_DEPTH_M = 0.005;
/** 玻璃的下緣（右半邊）：藏在引擎蓋後面的飾板底下。 */
const GLASS_LOW = [
  [0, 0.886],
  [0.3, 0.879],
  [0.5, 0.86],
  [0.6, 0.84],
] as const;

export function buildSofttopOpen(skin: Skin, body: Buckets<HeroPart>): void {
  buildWindscreen(skin, body);
  buildCover(skin, body);
  buildHoops(skin, body);
}

/** 框前緣上的一站：沿著玻璃往窗子裡面的方向、玻璃的法線、窗柱的成分（上緣 0、窗柱 1）。 */
function frameStation([x, y]: Point, along: Vector3): { inward: Vector3; out: Vector3; pillar: number } {
  const rise = y - 0.896;
  const out = new Vector3(2 * (0.636 - 1.06 * rise) * x, 1.66 - 1.06 * x * x, -1).normalize();
  return { out, inward: out.clone().cross(along).normalize(), pillar: ramp((1.232 - y) / 0.11) };
}

function buildWindscreen(skin: Skin, body: Buckets<HeroPart>): void {
  const { fine } = skin;
  const pieces = fine ? 4 : 3;
  const front = smoothPoints(
    bothSides(FRAME.front.map(([x, y]): Point => [x, y, windscreenZ(x, y)])),
    pieces,
  );
  const rear = smoothPoints(bothSides(FRAME.rear), pieces);
  const glassEdge: [number, number][] = [];
  const path: Station[] = [];
  const shapes: SectionPoint[][] = [];
  const tangent = (line: readonly Point[], i: number): Vector3 =>
    new Vector3(...line[Math.min(i + 1, line.length - 1)]!).sub(new Vector3(...line[Math.max(i - 1, 0)]!));
  front.forEach((at, i) => {
    const along = tangent(front, i);
    const { inward, out, pillar } = frameStation(at, along);
    const widthM = HEADER_M + (PILLAR_M - HEADER_M) * pillar;
    // 斷面的 a 軸沿著框的外側面往後，b 軸往窗子裡面；窗柱的外側中間鼓一點。
    const a = new Vector3(...rear[i]!).sub(new Vector3(...at));
    const lengthM = a.length();
    a.divideScalar(lengthM);
    const b = along.add(tangent(rear, i)).cross(a).normalize();
    path.push({ at, a: a.toArray(), b: b.toArray() });
    const edge = [widthM * inward.dot(a), widthM * inward.dot(b)] as const;
    shapes.push(
      section(
        [
          // 比玻璃高一點：這個角才不會在窗柱上變成平的（斷面的點數每一站都要一樣）。
          [0, -0.002, 0.005],
          [0.38 * lengthM, -0.003 - 0.003 * pillar, 0.012],
          [lengthM, 0, 0.012],
          [lengthM, FRAME_THICK_M, 0.01],
          [edge[0] - 0.012 * out.dot(a), edge[1] - 0.012 * out.dot(b), 0.005],
          [edge[0], edge[1], 0.003],
        ],
        true,
        fine ? 3 : 0,
      ),
    );
    if (at[0] > -1e-6 && i % pieces === 0) {
      const reach = widthM - GLASS_UNDER_M;
      glassEdge.push([Math.max(at[0] + inward.x * reach, 0), at[1] + inward.y * reach]);
    }
  });
  sweep(body.of('trim'), path, (i) => shapes[i]!, true);

  const glass = new Skin(windscreenField, skin.grain);
  const side = glass.trace(FRONT_VIEW, glassEdge);
  const foot = side.at(-1)!;
  const opening = glass.loop(
    [
      side,
      glass.trace(FRONT_VIEW, [...GLASS_LOW, foot]),
      glass.trace(FRONT_VIEW, [GLASS_LOW[0], side[0]!]),
    ],
    0,
  );
  body.mirrored(() => glass.fill(body.of('glass'), FRONT_VIEW, opening, [], 0, GLASS_DEPTH_M));
}

/** 座艙開口一圈的黑膠條：由烤漆的邊隆起，往座艙裡翻下去。 */
const STRIP: readonly ProfilePoint[] = [
  [0.003, 0.002, -70],
  [0.0015, -0.003, -35],
  [-0.004, -0.0048, 0],
  [-0.014, -0.0048, 0],
  [-0.019, -0.001, 60],
  [-0.019, 0.03, 90],
];
const COARSE_STRIP: readonly ProfilePoint[] = [
  [0.003, 0.002, -30],
  [-0.003, -0.004, 0],
  [-0.018, -0.004, 30],
  [-0.019, 0.03, 90],
];

/** 軟篷蓋的斷面，由後面正中間繞到門後的尖端（右半邊）：外緣、稜線、裡面的邊。 */
const COVER: readonly (readonly [outer: Point, crest: Point, inner: Point])[] = [
  [[0, 0.95, 1.335], [0, 1.021, 1.225], [0, 0.947, 1.1]],
  [[0.155, 0.948, 1.33], [0.155, 1.021, 1.222], [0.15, 0.947, 1.1]],
  [[0.318, 0.946, 1.313], [0.31, 1.022, 1.213], [0.29, 0.947, 1.095]],
  [[0.485, 0.937, 1.278], [0.455, 1.023, 1.195], [0.41, 0.947, 1.075]],
  [[0.622, 0.919, 1.178], [0.56, 1.017, 1.135], [0.485, 0.946, 1.035]],
  [[0.689, 0.902, 1.018], [0.603, 0.988, 1.02], [0.512, 0.943, 0.97]],
  [[0.706, 0.892, 0.85], [0.612, 0.96, 0.865], [0.535, 0.93, 0.87]],
  [[0.71, 0.887, 0.71], [0.628, 0.93, 0.72], [0.575, 0.897, 0.75]],
  [[0.71, 0.882, 0.6], [0.665, 0.894, 0.6], [0.63, 0.876, 0.62]],
];
/** 防滾圈底下的平台：前緣、高度；前面垂下去接到座椅後面的隔板。 */
const DECK_Y_M = 0.944;
const DECK_FRONT_Z_M = 0.815;

function buildCover(skin: Skin, body: Buckets<HeroPart>): void {
  const { fine } = skin;
  const trim = body.of('trim');
  const rim = openEdge(skin.trace(TOP_VIEW, RIM));
  body.mirrored(() => skin.border(trim, rim, fine ? STRIP : COARSE_STRIP, true));

  // 外緣到稜線往外鼓，稜線到裡面緩緩下去。
  const mix = (p: Point, q: Point, flat: number, up: number): Point => [
    p[0] + (q[0] - p[0]) * flat,
    p[1] + (q[1] - p[1]) * up,
    p[2] + (q[2] - p[2]) * flat,
  ];
  const stations = COVER.map(([outer, crest, inner]) => [
    [outer[0], outer[1] - 0.02, outer[2]] as Point,
    mix(outer, crest, 0.12, 0.45),
    mix(outer, crest, 0.45, 0.86),
    crest,
    mix(crest, inner, 0.45, 0.3),
    [inner[0], inner[1] - 0.01, inner[2]] as Point,
  ]);
  // 沿著車身一圈切細，每一站的斷面再切細。
  const around = stations[0]!.map((_, k) =>
    smoothPoints(bothSides(stations.map((station) => station[k]!)), fine ? 4 : 1),
  );
  const rows = around[0]!.map((_, i) => smoothPoints(around.map((line) => line[i]!), fine ? 3 : 1));
  // loft 的排要由下往上：這裡把斷面當成一排、沿著車身疊，由右往左疊就是正面朝外。
  loft(trim, [...rows].reverse());

  const half = 0.57;
  const drop = 0.8;
  const back = 1.12;
  trim.flat([-half, DECK_Y_M, back], [half, DECK_Y_M, back], [half, DECK_Y_M, DECK_FRONT_Z_M], [-half, DECK_Y_M, DECK_FRONT_Z_M]);
  trim.flat([half, drop, DECK_FRONT_Z_M + 0.04], [-half, drop, DECK_FRONT_Z_M + 0.04], [-half, DECK_Y_M, DECK_FRONT_Z_M], [half, DECK_Y_M, DECK_FRONT_Z_M]);
  if (fine) {
    const rib = slab(0.008, 0.004, 0.0015, 1);
    for (const z of [0.99, 1.02, 1.05, 1.08]) {
      sweep(trim, pathOf([[-half, DECK_Y_M, z], [half, DECK_Y_M, z]], [0, 1, 0]), () => rib);
    }
  }
}

function buildHoops(skin: Skin, body: Buckets<HeroPart>): void {
  const { fine } = skin;
  const { xM, topYM, topZM, halfWidthM, riseM, power, leanRad, tubeM } = HOOP;
  const [upY, upZ] = [Math.cos(leanRad), Math.sin(leanRad)];
  const base = [topYM - riseM * upY, topZM - riseM * upZ] as const;
  const place = (across: number, up: number): Point => [xM + across, base[0] + up * upY, base[1] + up * upZ];
  const count = fine ? 24 : 8;
  /** 外緣上的一點；管子的中心在它裡面一個半徑。 */
  const outer = (t: number): readonly [number, number] => {
    const [cos, sin] = [Math.cos(t), Math.sin(t)];
    return [halfWidthM * Math.sign(cos) * Math.abs(cos) ** (2 / power), riseM * Math.abs(sin) ** (2 / power)];
  };
  const arch = Array.from({ length: count + 1 }, (_, i): Point => {
    const t = (Math.PI * i) / count;
    const [x, y] = outer(t);
    const [x0, y0] = outer(Math.max(t - 0.01, 0));
    const [x1, y1] = outer(Math.min(t + 0.01, Math.PI));
    const long = Math.hypot(x1 - x0, y1 - y0);
    return place(x - (tubeM[0] * (y1 - y0)) / long, y + (tubeM[0] * (x1 - x0)) / long);
  });
  const legX = halfWidthM - tubeM[0];
  const path = [place(legX, -0.08), ...arch, place(-legX, -0.08)];
  const tube = oval(tubeM[0], tubeM[1], fine ? 20 : 8);
  body.mirrored(() => sweep(body.of('trim'), pathOf(path, [0, -upZ, upY]), () => tube));

  // 兩個圈中間的透明小擋風板，下面一條黑的底座。
  const inner = xM - halfWidthM - 0.004;
  const [low, high, z] = [DECK_Y_M + 0.012, 1.045, 0.872];
  body.of('glass').flat([-inner, low, z], [inner, low, z], [inner - 0.012, high, z + 0.004], [-inner + 0.012, high, z + 0.004]);
  const foot = slab(0.03, 0.02, 0.005, fine ? 2 : 0);
  sweep(body.of('trim'), pathOf([[-inner, DECK_Y_M, z], [inner, DECK_Y_M, z]], [0, 1, 0]), () => foot, true);
}
