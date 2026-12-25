// 敞篷雙座跑車的前後保險桿：和車身是同一片曲面，切成自己的板子。右半邊。
import type { Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import { openEdge, type FlatKnot, type Loop, type Skin, type SurfaceLine } from './panels';
import { cap, pathOf, section, slab, sweep } from './parts';
import { GAP_M, NOSE_WALL, TAIL_WALL, wallLine, type SofttopLines } from './softtopPanels';
import { archLine, creaseKnots, lipFolds, loft, onArch, shaft } from './softtopParts';
import { bumperValley, hollowEdge, shelfEdge } from './softtopShape';
import { ramp, softMax, softMin, type Chart, type Field, type SurfacePoint } from './surface';

/** 車尾車牌的凹槽：往前筆直挖進去多深。 */
const PLATE_WELL_M = 0.12;

export function buildSofttopBumpers(skin: Skin, lines: SofttopLines, body: Buckets<HeroPart>): void {
  buildNose(skin, lines, body);
  buildTail(skin, lines, body);
}

/** 曲面上的摺線：中間一條、彎完的兩側各一條。 */
function folds(
  skin: Skin,
  chart: Chart,
  side: Field,
  [from, to]: FlatKnot,
  range: FlatKnot,
  halfM: number,
): SurfaceLine[] {
  const count = Math.max(4, Math.round((to - from) / 0.06));
  const us = Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
  return [-halfM, 0, halfM].map((aside) =>
    skin.trace(chart, creaseKnots(skin, chart, side, us, range, aside)),
  );
}

function buildNose(skin: Skin, lines: SofttopLines, body: Buckets<HeroPart>): void {
  const paint = body.of('paint');
  const dark = body.of('dark');
  const nose = (...points: Parameters<typeof wallLine>[2][]): SurfaceLine =>
    wallLine(skin, NOSE_WALL, ...points);

  // 下緣兩側的角是另外一塊，縫由輪拱往前彎到下緣。
  const wingGapEnd = lines.noseTop.at(-1)!.at(-1)!;
  const grooveEnd = onArch(skin, 'front', 0.304, -1);
  const lipEnd = onArch(skin, 'front', 0.2, -1);
  const lowCentre = skin.spot(NOSE_WALL, 0, 0.196);
  const grooveLow = skin.spot(NOSE_WALL, ...NOSE_WALL.flat(0.455, 0.198, -1.94));
  const groove = nose(
    grooveEnd,
    [0.755, 0.304, -1.725],
    [0.678, 0.3, -1.827],
    [0.604, 0.282, -1.882],
    [0.54, 0.248, -1.914],
    grooveLow,
  );
  const cover = skin.loop(
    [
      ...lines.noseTop,
      archLine(skin, 'front', wingGapEnd, grooveEnd),
      groove,
      nose(grooveLow, [0.24, 0.196, -2.02], lowCentre),
      nose(lowCentre, lines.noseTop[0]![0]!),
    ],
    [0, 0, 0, 0.012, 0.025, 0.004, 0, 0, 0, 0],
  );
  const cornerLip = skin.loop(
    [
      groove,
      archLine(skin, 'front', grooveEnd, lipEnd),
      nose(lipEnd, [0.7, 0.199, -1.8], [0.58, 0.198, -1.89], grooveLow),
    ],
    [0, 0, 0],
  );

  // 進氣口：下唇寬而平，看得到車身色的上面；兩端各有一片直立的隔板，中間是黑的橫條。
  const mouthTop = skin.spot(NOSE_WALL, 0, 0.4415);
  const mouthLow = skin.spot(NOSE_WALL, 0, 0.243);
  const mouthOut = skin.spot(NOSE_WALL, ...NOSE_WALL.flat(0.499, 0.427, -1.955));
  const mouthFoot = skin.spot(NOSE_WALL, ...NOSE_WALL.flat(0.482, 0.241, -1.953));
  const mouth = skin.loop(
    [
      nose(mouthTop, [0.17, 0.44, -2.046], [0.305, 0.432, -2.021], [0.4, 0.429, -1.993], mouthOut),
      nose(mouthOut, mouthFoot),
      nose(mouthFoot, [0.4, 0.239, -1.973], [0.2, 0.2415, -2.03], mouthLow),
      nose(mouthLow, mouthTop),
    ],
    [0, 0.022, 0.06, 0],
  );
  const creases = [
    ...lipFolds(skin, 'front'),
    ...folds(skin, NOSE_WALL, bumperValley, [0.855, 0.975], [0.5, 0.575], 0.008),
    ...folds(skin, NOSE_WALL, shelfEdge, [0.38, 0.945], [0.45, 0.535], 0.014),
  ];
  skin.panel(paint, dark, NOSE_WALL, cover, [{ loop: mouth, edge: MOUTH_LIP_M }], GAP_M, creases);
  skin.panel(paint, dark, NOSE_WALL, cornerLip, [], 0.003);
  buildMouth(skin, mouth, body);
}

/** 進氣口的邊往裡折多深（車身色），整個黑洞多深。 */
const MOUTH_LIP_M = 0.035;
const MOUTH_DEPTH_M = 0.09;
/** 側牆的內緣，由這裡開始往黑洞裡捲。 */
const cheekEnd = (v: number): number => 0.367 + 0.071 * v;
/** 兩端的側牆像勺子：上、下、外三邊由開口的邊陡陡地彎進去，底越往中間越深，到內緣捲進黑洞裡。 */
function cheekDepth(u: number, v: number): number {
  const outside = 0.46 + 0.075 * v - u;
  const room = softMin(softMin(v - 0.243, 0.43 - v, 0.05), outside, 0.05);
  const bowl = softMin(0.004 + 1.3 * room, 0.034 + 0.18 * outside, 0.03);
  return softMax(bowl, 0.006, 0.004) + 0.05 * ramp((cheekEnd(v) - u) / 0.022);
}
/** 裡面的橫條多深；兩端插進側牆捲進去的那一段。 */
const BAR_DEPTH_M = 0.066;

function buildMouth(skin: Skin, mouth: Loop, body: Buckets<HeroPart>): void {
  // 低精度的板子沒有折邊，黑盒子就由外皮開始，不然四周有一圈縫。
  skin.recess(body.of('dark'), NOSE_WALL, mouth, skin.fine ? MOUTH_LIP_M : 0, MOUTH_DEPTH_M);
  const inside = (u: number, v: number, depthM: number): Point => {
    const { x, y, z, nx, ny, nz } = skin.spot(NOSE_WALL, u, v);
    return [x - depthM * nx, y - depthM * ny, z - depthM * nz];
  };
  // 上、下、外都比開口多一點，藏在保險桿的皮後面。
  const [columns, rows] = skin.fine ? [16, 12] : [5, 3];
  loft(
    body.of('paint'),
    Array.from({ length: rows + 1 }, (_, i) =>
      Array.from({ length: columns + 1 }, (__, k) => {
        const [u, v] = [0.5 - (0.137 * k) / columns, 0.23 + (0.212 * i) / rows];
        return inside(u, v, cheekDepth(u, v));
      }),
    ),
  );
  const bar = slab(0.012, 0.004, 0.0015, skin.fine ? 1 : 0);
  for (const y of [0.275, 0.308, 0.341, 0.374, 0.407]) {
    const across = [0, 0.13, 0.26, cheekEnd(y) - 0.009].map((x) => inside(x, y, BAR_DEPTH_M));
    sweep(body.of('trim'), pathOf(across, [0, 1, 0]), () => bar);
  }
}

function buildTail(skin: Skin, lines: SofttopLines, body: Buckets<HeroPart>): void {
  const paint = body.of('paint');
  const dark = body.of('dark');
  const tail = (...points: Parameters<typeof wallLine>[2][]): SurfaceLine =>
    wallLine(skin, TAIL_WALL, ...points);

  // 下緣：排氣管上面拱起來，中間高一點，底下另外有一片橫的擾流片。
  const quarterGapEnd = lines.tailTop.at(-1)!.at(-1)!;
  const bumperEnd = onArch(skin, 'rear', 0.236, 1);
  const archFoot = skin.spot(TAIL_WALL, ...TAIL_WALL.flat(0.58, 0.28, 1.93));
  const slotEnd = skin.spot(TAIL_WALL, ...TAIL_WALL.flat(0.318, 0.27, 1.97));
  const lowCentre = skin.spot(TAIL_WALL, 0, 0.275);
  const cover = skin.loop(
    [
      ...lines.tailTop,
      archLine(skin, 'rear', quarterGapEnd, bumperEnd),
      tail(bumperEnd, [0.805, 0.24, 1.58], [0.775, 0.252, 1.7], [0.715, 0.267, 1.85], [0.64, 0.275, 1.91], archFoot),
      tail(archFoot, [0.544, 0.303, 1.95], [0.504, 0.321, 1.97], [0.473, 0.3275, 1.975], [0.433, 0.326, 1.985], [0.391, 0.314, 1.99], [0.357, 0.292, 1.985], slotEnd),
      tail(slotEnd, [0.17, 0.274, 1.97], lowCentre),
      tail(lowCentre, lines.tailTop[0]![0]!),
    ],
    [0, 0, 0.004, 0, 0, 0.03, 0.02, 0, 0],
  );
  // 車牌的凹槽：兩邊直直下來，快到底往裡斜。遊戲的車牌比照片上的寬一點、高一點，凹槽跟著放大。
  const wellTop = skin.spot(TAIL_WALL, 0, 0.576);
  const wellLow = skin.spot(TAIL_WALL, 0, 0.3665);
  const wellOut = skin.spot(TAIL_WALL, 0.224, 0.5745);
  const wellSide = skin.spot(TAIL_WALL, 0.227, 0.432);
  const wellFoot = skin.spot(TAIL_WALL, 0.186, 0.367);
  const well = skin.loop(
    [
      tail(wellTop, wellOut),
      tail(wellOut, wellSide),
      tail(wellSide, wellFoot),
      tail(wellFoot, wellLow),
      tail(wellLow, wellTop),
    ],
    [0, 0.022, 0.03, 0.014, 0],
  );
  const creases = [
    ...lipFolds(skin, 'rear'),
    ...folds(skin, TAIL_WALL, bumperValley, [0.67, 1.2], [0.6, 0.65], 0.003),
    ...folds(skin, TAIL_WALL, shelfEdge, [0, 1.195], [0.5, 0.63], 0.02),
    ...folds(skin, TAIL_WALL, hollowEdge, [0, 0.78], [0.27, 0.46], 0.012),
  ];
  skin.panel(paint, dark, TAIL_WALL, cover, [{ loop: well, edge: 0.004 }], GAP_M, creases);
  shaft(paint, well, [0, 0, -PLATE_WELL_M]);
  // 底和車牌一樣往前躺。
  const at = (x: number, y: number): Point => [x, y, 2.072 - 0.15 * y];
  dark.flat(at(0, 0.372), at(0.189, 0.372), at(0.235, 0.437), at(0, 0.437));
  dark.flat(at(0, 0.437), at(0.235, 0.437), at(0.235, 0.59), at(0, 0.59));

  // 下緣往裡捲的一圈邊：從下面看才不是一片薄皮，板縫底下擋光的黑邊也藏在它後面。
  const nearest = (p: SurfacePoint): number => {
    const far = cover.map(({ at }) => Math.hypot(at.x - p.x, at.y - p.y, at.z - p.z));
    return far.indexOf(Math.min(...far));
  };
  skin.border(
    paint,
    // 到輪拱的窄面前面就停。
    cover.slice(nearest(slotEnd), nearest(bumperEnd)).filter(({ at }) => at.z > 1.515),
    [
      [0.005, -0.0004, 0],
      [-0.004, 0.0006, 20],
      [-0.0095, 0.005, 65],
      [-0.0105, 0.012, 90],
      [-0.0105, 0.035, 90],
    ],
    true,
  );

  // 輪拱往後的一道短縫。
  if (skin.fine) {
    const seamAt = (z: number): number => 0.367 + 0.075 * (z - 1.49);
    const seam = skin.trace(TAIL_WALL, [
      onArch(skin, 'rear', seamAt(1.49), 1),
      TAIL_WALL.flat(0.8, seamAt(1.713), 1.713),
      TAIL_WALL.flat(0.711, seamAt(1.904), 1.904),
    ]);
    skin.border(dark, openEdge(seam), [
      [0.0014, -0.0006, 0],
      [-0.0014, -0.0006, 0],
    ], true);
  }

  // 兩支排氣管之間的橫片：凹溝的下緣就是它的上緣，往下再翹出來；兩端順著圓弧往前彎，裡緣剛好是圓心。
  const deepM = 0.046;
  const blade = section(
    [
      [0, 0, 0.004],
      [-0.001, -0.013, 0.015],
      [-0.014, -0.026, 0.005],
      [-0.008, -0.032, 0.004],
      [deepM, -0.032, 0],
      [deepM, 0.002, 0],
    ],
    true,
    skin.fine ? 3 : 0,
  );
  // 中線旁邊多一點，兩半的斷面才都正對中線。
  const straight = [0, 0.002, 0.1, 0.2, 0.27].map((x): Point => [x, 0.292 - 0.08 * x * x, 1.991 - 0.14 * x * x]);
  const bend = [0.1, 0.6, 1.1, 1.6].map(
    (angle): Point => [0.296 + deepM * Math.sin(angle), 0.284, 1.934 + deepM * Math.cos(angle)],
  );
  const across = pathOf([...straight, ...bend, [0.342, 0.284, 1.905]], [0, 1, 0]);
  sweep(paint, across, () => blade);
  cap(paint, across.at(-1)!, blade, true);
}
