// 四門渦輪房車的鈑金與車窗：照 turbosedanLines.ts 的線一片一片切。只做右半邊。
import { Matrix4 } from 'three';
import type { Buckets } from './bucket';
import type { HeroPart } from './finish';
import { bowl, glaze } from './fittings';
import type { FlatKnot, Loop, Skin, SurfaceLine } from './panels';
import { SIDE_VIEW, TOP_VIEW } from './surface';
import { BONNET_WRAP, GIRTH, type TurbosedanLines } from './turbosedanLines';
import { wireMesh } from './turbosedanParts';
import { bulgeX, creaseY, flareEdge, frontFlareEdge, ridgeY } from './turbosedanShape';

export const GAP_M = 0.004;
/** 每扇窗的黑膠條多寬。 */
export const FRAME_M = { windscreen: 0.024, door: 0.01, rear: 0.024 } as const;

export function buildTurbosedanBody(
  skin: Skin,
  lines: TurbosedanLines,
  body: Buckets<HeroPart>,
): void {
  const paint = body.of('paint');
  const trim = body.of('trim');
  const dark = body.of('dark');
  const creases = sideCreases(skin);
  skin.panel(paint, dark, GIRTH, lines.wing, [], GAP_M, frontFlare(skin));
  for (const [door, across, up] of [
    [lines.frontDoor, [0.022, 0.14], [0.736, 0.783]],
    [lines.rearDoor, [0.974, 1.101], [0.765, 0.814]],
  ] as const) {
    // 門把下面手指伸進去的凹槽；上緣被門把蓋住。
    const cup = skin.rect(SIDE_VIEW, across, up, 0.021);
    skin.panel(paint, dark, GIRTH, door, skin.fine ? [{ loop: cup, edge: 0.003 }] : [], GAP_M, creases);
    if (skin.fine) {
      bowl(paint, cup, 0.002, 0.014);
    }
  }
  skin.panel(paint, dark, TOP_VIEW, lines.roof, [], GAP_M);

  const [frontGlass, rearGlass, quarterGlass] = lines.doorGlass;
  const edge = 0.004;
  skin.panel(trim, dark, SIDE_VIEW, lines.frames[0], [{ loop: frontGlass, edge }], GAP_M);
  skin.panel(
    trim,
    dark,
    SIDE_VIEW,
    lines.frames[1],
    [
      { loop: rearGlass, edge },
      { loop: quarterGlass, edge },
    ],
    GAP_M,
  );
  for (const glass of lines.doorGlass) {
    glaze(skin, body, SIDE_VIEW, glass, FRAME_M.door);
  }
  glaze(skin, body, TOP_VIEW, lines.windscreen, FRAME_M.windscreen);
  glaze(skin, body, TOP_VIEW, lines.rearWindow, FRAME_M.rear);
  // 幾乎貼著外皮：車艙門板的前角在外皮底下兩三公釐，飾板要蓋住它。
  skin.fill(dark, TOP_VIEW, lines.cowl, [], 0, 0.001);
  // 飾板的背面，和底下一圈往下的牆：從駕駛座往玻璃底下看才不會漏光。
  skin.fill(dark, TOP_VIEW, lines.cowl, [], 0, 0.004, { inward: true });
  skin.border(dark, lines.cowl, [
    [0, 0.045, -90],
    [0, 0.001, -90],
  ]);
  // 前擋的下角是圓的，角落裡墊一片黑的。
  skin.border(
    dark,
    lines.cowl.filter(({ at }) => at.x > 0.5 && at.z > -0.88),
    [
      [0.012, 0.012, 0],
      [-0.012, 0.012, 0],
    ],
    true,
  );
}

/** 前輪眉的坡上的摺線。粗的格子跟不上輪眉的弧，加了反而打結。 */
export const frontFlare = (skin: Skin): SurfaceLine[] =>
  (skin.fine ? [0.12, 0.4, 0.7] : []).map((share) =>
    skin.trace(
      SIDE_VIEW,
      [-0.3, 0.1, 0.5, 0.9, 1.3, 1.7, 2.1, 2.5].map((angle) => frontFlareEdge(angle, share)),
    ),
  );

/** 側面的摺線：上腰線、下腰線那一階（到後輪眉的外緣為止）、後輪眉的外緣。 */
function sideCreases(skin: Skin): SurfaceLine[] {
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
    ...[-0.009, 0, 0.009].map((aside) => along(ridgeY, aside, -0.8, 1.95)),
    ...[-0.024, -0.012, 0].map((aside) => along(creaseY, aside, -0.86, 0.865)),
    ...(skin.fine ? [0, 0.02, 0.038].map(flare) : []),
  ];
}

/** 後葉子板連著車頂兩側：加油孔只在車子的右邊，所以左右分開做。 */
export function buildQuarters(skin: Skin, lines: TurbosedanLines, body: Buckets<HeroPart>): void {
  const paint = body.of('paint');
  const dark = body.of('dark');
  const corners: readonly FlatKnot[] = [
    [1.374, 0.72],
    [1.5395, 0.72],
    [1.533, 0.874],
    [1.387, 0.874],
  ];
  const fuelLid = skin.loop(
    corners.map((corner, i) => skin.trace(SIDE_VIEW, [corner, corners[(i + 1) % 4]!])),
    0.032,
  );
  const creases = sideCreases(skin);
  skin.panel(paint, dark, GIRTH, lines.quarter, [{ loop: fuelLid, edge: 'gap' }], GAP_M, creases);
  skin.panel(paint, dark, SIDE_VIEW, fuelLid, [], 0.003);
  body.moved(new Matrix4().makeScale(-1, 1, 1), () =>
    skin.panel(paint, dark, GIRTH, lines.quarter, [], GAP_M, creases),
  );
}

/** 引擎蓋上斜的散熱孔 [x, z]：兩邊平行，不是鏡射；左邊多一個小的導風孔。都照右邊的座標寫。 */
const VENT_RIGHT: readonly FlatKnot[][] = [
  [[0.344, -1.619], [0.226, -1.641]],
  [[0.102, -1.668]],
  [[0.071, -1.798]],
  [[0.13, -1.7965], [0.228, -1.773], [0.302, -1.697]],
];
const VENT_LEFT: readonly FlatKnot[][] = [
  [[0.017, -1.668], [0.15, -1.654]],
  [[0.284, -1.635]],
  [[0.245, -1.767], [0.15, -1.799]],
  [[0.06, -1.814]],
];
const DUCT: readonly FlatKnot[][] = [[[0.575, -1.437]], [[0.666, -1.452]], [[0.628, -1.512]], [[0.572, -1.522]]];

/** 引擎蓋：左右兩半的開口不同，分開做。 */
export function buildBonnet(skin: Skin, lines: TurbosedanLines, body: Buckets<HeroPart>): void {
  const half = (vent: Loop, more: readonly Loop[]): void => {
    skin.panel(
      body.of('paint'),
      body.of('dark'),
      BONNET_WRAP,
      lines.bonnet,
      [vent, ...more].map((loop) => ({ loop, edge: 0.012 })),
      GAP_M,
      bonnetCreases(skin),
    );
    for (const loop of [vent, ...more]) {
      skin.recess(body.of('dark'), TOP_VIEW, loop, 0.012, 0.04);
    }
    if (skin.fine) {
      wireMesh(skin, body.of('trim'), TOP_VIEW, vent, 0.011, 0.014);
    }
  };
  const opening = (sides: readonly FlatKnot[][], round: number): Loop =>
    skin.loop(
      sides.map((side, i) => skin.trace(TOP_VIEW, [...side, sides[(i + 1) % sides.length]![0]!])),
      round,
    );
  half(opening(VENT_RIGHT, 0.006), []);
  body.moved(new Matrix4().makeScale(-1, 1, 1), () =>
    half(opening(VENT_LEFT, 0.006), [opening(DUCT, 0.01)]),
  );
}

/** 引擎蓋中間隆起那一塊的邊：窄窄一階。 */
function bonnetCreases(skin: Skin): SurfaceLine[] {
  return [-0.011, 0, 0.011].map((aside) =>
    skin.trace(
      TOP_VIEW,
      [-0.93, -1.1, -1.4, -1.7, -1.9].map((z) => [bulgeX(z) + aside, z] as const),
    ),
  );
}
