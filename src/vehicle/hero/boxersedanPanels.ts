// 水平對臥四門房車的鈑金與車窗：照 boxersedanLines.ts 的線一片一片切。只做右半邊。
import { Matrix4 } from 'three';
import { BONNET_WRAP, BOOT_WRAP, GIRTH, type BoxersedanLines } from './boxersedanLines';
import { HALF_GAP_M, loft } from './boxersedanParts';
import { creaseY, flareEdge, flareTop, foldAt, ridgeY } from './boxersedanShape';
import type { Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import { glaze } from './fittings';
import { Skin, type FlatKnot, type Loop, type ProfilePoint, type SurfaceLine } from './panels';
import { pathOf, slab, sweep } from './parts';
import { FRONT_VIEW, SIDE_VIEW, TOP_VIEW } from './surface';

export const GAP_M = 0.004;
/** 每扇窗的黑膠條多寬。 */
export const FRAME_M = { windscreen: 0.024, door: 0.01, rear: 0.03 } as const;

/** 門把的凹槽：前後門的中心 [z, y]，與半寬、深度。 */
export const HANDLES: readonly FlatKnot[] = [
  [0.098, 0.825],
  [1.024, 0.86],
];
export const POCKET = { half: [0.114, 0.044], depthM: 0.017 } as const;
/** 凹槽的壁：接著漆面折進去的邊，斜斜地走到底。 */
const POCKET_WALL: readonly ProfilePoint[] = [
  [0.009, POCKET.depthM, -15],
  [0.004, 0.0105, -50],
  [-HALF_GAP_M, 0.0025, -80],
];

/** 引擎蓋上的進氣口（從正面看的右半邊）：下緣是直的，上緣往外側圓下來。 */
const SCOOP_MOUTH: readonly FlatKnot[] = [
  [0.24, 0.8695],
  [0.2365, 0.884],
  [0.222, 0.9],
  [0.202, 0.9145],
  [0.17, 0.924],
  [0.1, 0.9275],
  [0, 0.928],
];
/** 橫條底下、進氣口牆腳前面的蓋子 [x, y, z]。 */
const SCOOP_FOOT: readonly Point[] = [
  [0, 0.854, -1.506],
  [0.2, 0.855, -1.506],
  [0.246, 0.8554, -1.5065],
  [0.283, 0.8555, -1.509],
];
/** 頭燈內側上方、離燈緣兩公分多的一條線 [x, y]。 */
const LAMP_BROW: readonly FlatKnot[] = [
  [0.385, 0.672],
  [0.405, 0.692],
  [0.432, 0.708],
  [0.46, 0.719],
];
/** 進氣口裡面那塊黑板的位置。 */
const SCOOP_BACK_Z_M = -1.4;
/** 進氣口下緣那根橫條 [x, y, z]。 */
const SCOOP_BAR: readonly Point[] = [
  [0, 0.8535, -1.4995],
  [0.2, 0.854, -1.4995],
  [0.246, 0.8555, -1.496],
  [0.267, 0.859, -1.482],
];

export function buildBoxersedanBody(
  skin: Skin,
  lines: BoxersedanLines,
  body: Buckets<HeroPart>,
): void {
  const paint = body.of('paint');
  const trim = body.of('trim');
  const dark = body.of('dark');
  const creases = sideCreases(skin);
  skin.panel(paint, dark, GIRTH, lines.wing, [], GAP_M, creases);
  [lines.frontDoor, lines.rearDoor].forEach((door, i) => {
    if (!skin.fine) {
      skin.panel(paint, dark, GIRTH, door, [], GAP_M, creases);
      return;
    }
    const [z, y] = HANDLES[i]!;
    const [halfZ, halfY] = POCKET.half;
    const pocket = skin.rect(SIDE_VIEW, [z - halfZ, z + halfZ], [y - halfY, y + halfY], 0.034);
    skin.panel(paint, dark, GIRTH, door, [{ loop: pocket, edge: 0.004 }], GAP_M, creases);
    skin.border(paint, pocket, POCKET_WALL);
    skin.fill(paint, SIDE_VIEW, pocket, [], 0.009, POCKET.depthM);
  });
  skin.panel(paint, dark, TOP_VIEW, lines.roof, [], GAP_M);
  skin.panel(paint, dark, BOOT_WRAP, lines.lid, [], GAP_M);
  buildBonnet(skin, lines, body);

  lines.frames.forEach((frame, i) => {
    const glass = lines.doorGlass[i]!;
    skin.panel(trim, dark, SIDE_VIEW, frame, [{ loop: glass, edge: 0.004 }], GAP_M);
    glaze(skin, body, SIDE_VIEW, glass, FRAME_M.door);
  });
  glaze(skin, body, TOP_VIEW, lines.windscreen, FRAME_M.windscreen);
  glaze(skin, body, TOP_VIEW, lines.rearWindow, FRAME_M.rear);
  skin.fill(dark, TOP_VIEW, lines.cowl, [], 0, 0.012);
}

/** 引擎蓋與大進氣口：開口裡是黑的，下緣一根車身色的橫條。 */
function buildBonnet(skin: Skin, lines: BoxersedanLines, body: Buckets<HeroPart>): void {
  const paint = body.of('paint');
  const dark = body.of('dark');
  const [low, high] = [SCOOP_MOUTH[0]!, SCOOP_MOUTH.at(-1)!];
  const mouthOn = (on: Skin): Loop =>
    on.loop(
      [
        on.trace(FRONT_VIEW, [[0, low[1]], low]),
        on.trace(FRONT_VIEW, SCOOP_MOUTH),
        on.trace(FRONT_VIEW, [high, [0, low[1]]]),
      ],
      [0, 0.006, 0],
    );
  const mouth = mouthOn(skin);
  skin.panel(
    paint,
    dark,
    BONNET_WRAP,
    lines.bonnet,
    [{ loop: mouth, edge: 0.008 }],
    GAP_M,
    bonnetCreases(skin),
  );
  // 往後直直地走到一塊大一點的黑板；開口往前傾，照曲面的法線挖會挖到蓋子外面。
  const back = new Skin((_x, _y, z) => SCOOP_BACK_Z_M - z, skin.grain);
  back.fill(dark, FRONT_VIEW, mouthOn(back), [], -0.008, 0);
  // 牆從漆面折進去的邊開始，中間不漏光（切得粗的時候邊不折，直接接漆面）；
  // 中線上沒有牆，兩頭各多走到另一半一點，正中間才接得起來。
  const sunkM = skin.fine ? 0.006 : 0;
  const half = mouth
    .filter(({ at }) => at.x > 1e-6)
    .map(({ at, inX, inY, inZ }): Point => [
      at.x - HALF_GAP_M * inX - sunkM * at.nx,
      at.y - HALF_GAP_M * inY - sunkM * at.ny,
      at.z - HALF_GAP_M * inZ - sunkM * at.nz,
    ]);
  const across = ([x, y, z]: Point): Point => [-x, y, z];
  const rim = [across(half[0]!), ...half, across(half.at(-1)!)];
  const end = rim.map(([x, y]): Point => [x, y, SCOOP_BACK_Z_M + 0.006]);
  loft(dark, [rim, end], ([x, y]) => [-x, 0.9 - y, 0]);
  const bar = slab(0.022, 0.0145, 0.004, skin.fine ? 3 : 0);
  sweep(paint, pathOf(SCOOP_BAR, [0, 1, 0]), () => bar);
}

/** 側面的摺線：上腰線、下腰線那一階、前葉子板的檯面、後輪眉的外緣；每一組最外面的線落在平的地方，旁邊才沒有亮塊。 */
export function sideCreases(skin: Skin): SurfaceLine[] {
  const along = (y: (z: number) => number, asideM: number, from: number, to: number): SurfaceLine =>
    skin.trace(
      SIDE_VIEW,
      [0, 1, 2, 3, 4].map((i) => {
        const z = from + ((to - from) * i) / 4;
        return [z, y(z) + asideM] as const;
      }),
    );
  const flare = (insideM: number): SurfaceLine =>
    skin.trace(
      SIDE_VIEW,
      [0.75, 1.1, 1.5, 1.9, 2.3, 2.7, 3.1].map((angle) => flareEdge(angle, insideM)),
    );
  return [
    ...[-0.012, 0, 0.012].map((aside) => along(ridgeY, aside, -0.95, 1.95)),
    ...[-0.01, 0, 0.01].map((aside) => along(creaseY, aside, -0.86, 0.9)),
    ...[-0.031, -0.014, 0, 0.014, 0.031].map((aside) => along(flareTop, aside, -1.78, -1)),
    ...[-0.001, 0.009, 0.019, 0.035].map(flare),
  ];
}

/** 後葉子板連著車頂兩側：加油孔只在車子的右邊，所以左右分開做。 */
export function buildQuarters(skin: Skin, lines: BoxersedanLines, body: Buckets<HeroPart>): void {
  const paint = body.of('paint');
  const dark = body.of('dark');
  const corners: readonly FlatKnot[] = [
    [1.462, 0.752],
    [1.63, 0.756],
    [1.6515, 0.905],
    [1.4655, 0.901],
  ];
  const fuelLid = skin.loop(
    corners.map((corner, i) => skin.trace(SIDE_VIEW, [corner, corners[(i + 1) % 4]!])),
    0.028,
  );
  const creases = [...sideCreases(skin), ...pillarRidges(skin)];
  skin.panel(paint, dark, GIRTH, lines.quarter, [{ loop: fuelLid, edge: 'gap' }], GAP_M, creases);
  skin.panel(paint, dark, SIDE_VIEW, fuelLid, [], 0.003, creases);
  body.moved(new Matrix4().makeScale(-1, 1, 1), () =>
    skin.panel(paint, dark, GIRTH, lines.quarter, [], GAP_M, creases),
  );
}

/** 前後窗柱最彎的那條稜 [x, z]，與兩旁各一條：稜是斜的，三角形順著它排，反光才不會鋸齒。 */
const PILLARS: readonly (readonly FlatKnot[])[] = [
  [
    [0.695, -0.6],
    [0.668, -0.5],
    [0.647, -0.4],
    [0.632, -0.3],
    [0.622, -0.2],
  ],
  [
    [0.63, 1.1],
    [0.645, 1.2],
    [0.66, 1.3],
    [0.686, 1.4],
    [0.716, 1.5],
    [0.74, 1.58],
  ],
];
function pillarRidges(skin: Skin): SurfaceLine[] {
  return PILLARS.flatMap((ridge) =>
    [-0.016, 0, 0.016].map((aside) =>
      skin.trace(
        TOP_VIEW,
        ridge.map(([x, z]) => [x + aside, z] as const),
      ),
    ),
  );
}

/**
 * 引擎蓋兩道摺線的中間與兩邊；進氣口的牆腳前面（蓋子的三角形才不會抄近路，從橫條前面冒出來）；
 * 沿著頭燈內側的一條（三角形順著燈的弧排，才不會翻面）。
 */
function bonnetCreases(skin: Skin): SurfaceLine[] {
  return [
    ...[-0.02, 0, 0.02].map((aside) =>
      skin.trace(
        TOP_VIEW,
        [-1.1, -1.4, -1.7, -1.95].map((z) => [foldAt(z) + aside, z] as const),
      ),
    ),
    skin.trace(
      BONNET_WRAP,
      SCOOP_FOOT.map((p) => BONNET_WRAP.flat(...p)),
    ),
    skin.trace(FRONT_VIEW, LAMP_BROW),
  ];
}
