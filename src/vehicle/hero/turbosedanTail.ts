// 四門渦輪房車的車尾：行李廂蓋的後唇、下面凹進去的車牌面板、分成兩塊的尾燈。右半邊。
import type { Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import { prisms } from './grilles';
import { type FlatKnot, HALF_GAP_M, type Loop, openEdge, type ProfilePoint, Skin } from './panels';
import { loft } from './parts';
import { seam, shell } from './shell';
import { REAR_VIEW, type Chart } from './surface';
import { platePanel } from './turbosedanAdds';
import { BOOT_WRAP, GIRTH, TAIL_WALL, type TurbosedanLines } from './turbosedanLines';

/** 凹槽的頂、底、側壁走到多深：剛好到車牌面板後面。 */
const RECESS_DEPTH_M = 0.056;
const RECESS_CEILING: readonly ProfilePoint[] = [
  [HALF_GAP_M, 0.01, 90],
  [HALF_GAP_M, RECESS_DEPTH_M, 90],
];
/** 底下的圓弧：比行李廂蓋下緣那一條高多少、往裡多深。 */
const RECESS_COVE = [
  [0, 0.002],
  [0.002, 0.011],
  [0.008, 0.022],
  [0.018, 0.0305],
] as const;
const RECESS_SIDE: readonly ProfilePoint[] = [
  [0, 0.0005, 90],
  [0, RECESS_DEPTH_M, 90],
];
/** 內側的尾燈（在行李廂蓋上，和車牌面板齊平）[x, y]。 */
const INNER_LAMP: readonly FlatKnot[] = [
  [0.326, 0.704],
  [0.453, 0.704],
  [0.553, 0.887],
  [0.428, 0.89],
];
/** 外側的尾燈上面兩格：琥珀色的方向燈、透明的倒車燈（x, y, z 是上面大概的一點）。 */
const AMBER = [
  [0.566, 0.8825, 2.098],
  [0.627, 0.878, 2.08],
  [0.666, 0.831, 2.07],
  [0.731, 0.833, 2.03],
  [0.695, 0.886, 2.042],
  [0.653, 0.929, 2.058],
  [0.611, 0.953, 2.074],
] as const;
const REVERSE = [
  [0.534, 0.83, 2.106],
  [0.662, 0.831, 2.071],
  [0.644, 0.864, 2.074],
  [0.624, 0.876, 2.08],
  [0.558, 0.877, 2.1],
] as const;

export function buildTurbosedanTail(
  skin: Skin,
  lines: TurbosedanLines,
  body: Buckets<HeroPart>,
): void {
  const paint = body.of('paint');
  const dark = body.of('dark');
  shell(skin, paint, BOOT_WRAP, lines.lid, [], []);
  seam(skin, dark, lines.lid, ({ x, y }) => x > 1e-4 && y > 0.9);
  // 下緣一過，曲面就轉進保險桿的平台：靠近邊的地方加一條摺線，反光才不會拖過整條。
  const footFold = skin.trace(TAIL_WALL, [
    [0, 0.648],
    [0.25, 0.648],
    [0.6, 0.65],
  ]);
  shell(skin, paint, TAIL_WALL, lines.lidFoot, [], [footFold]);
  seam(skin, dark, lines.lidFoot, ({ x, y }) => x > 1e-4 && y < 0.699);
  // 凹槽的頂接著後唇的折邊往裡走；底是一道圓弧，順到車牌面板；側壁是外側尾燈紅色的燈殼。
  skin.border(paint, openEdge(lines.recessTop), RECESS_CEILING, true);
  skin.border(body.of('taillight'), openEdge(lines.recessSide), RECESS_SIDE, true);
  const cove = RECESS_COVE.map(([riseM, depthM]) =>
    lines.recessLow.map(({ x, y, z }): Point => [x, y - HALF_GAP_M + riseM, z - depthM]),
  );
  loft(paint, cove, () => [0, 1, 1]);

  const plate = new Skin(platePanel, skin.grain);
  const polygon = (on: Skin, chart: Chart, corners: readonly FlatKnot[], round: number): Loop =>
    on.loop(
      corners.map((corner, i) => on.trace(chart, [corner, corners[(i + 1) % corners.length]!])),
      round,
    );
  const inner = polygon(plate, REAR_VIEW, INNER_LAMP, 0.004);
  const panel = polygon(
    plate,
    REAR_VIEW,
    [
      [0, 0.69],
      [0.475, 0.69],
      [0.585, 0.906],
      [0, 0.906],
    ],
    0,
  );
  // 面板上的燈孔大一點點，中間露出一圈黑色的膠條。
  plate.fill(paint, REAR_VIEW, panel, [inner], [0, -0.003], 0);
  plate.border(dark, inner, [
    [0, 0.003, -60],
    [-0.003, 0, -30],
  ]);
  buildLamp(plate, body, REAR_VIEW, inner);

  buildLamp(skin, body, GIRTH, lines.tailLamp);
  const cell = (corners: readonly (readonly [number, number, number])[]): Loop =>
    polygon(
      skin,
      GIRTH,
      corners.map((p) => GIRTH.flat(...p) as FlatKnot),
      0.003,
    );
  for (const [part, corners] of [
    ['indicator', AMBER],
    ['reverseLight', REVERSE],
  ] as const) {
    if (skin.fine) {
      prisms(skin, body.of(part), GIRTH, cell(corners), 0.0075, 0.0022, 0.0105);
    } else {
      skin.fill(body.of(part), GIRTH, cell(corners), [], 0, 0.002);
    }
  }
  if (skin.fine) {
    // 靠外側一條寬寬的、沒有稜的紅邊；裡面那個尖角放不下，提早收。
    const end = skin.spot(GIRTH, ...(GIRTH.flat(0.4725, 0.701, 2.11) as FlatKnot));
    skin.border(
      body.of('taillight'),
      openEdge([end, ...lines.tailLampOuter.filter(({ x }) => x > end.x).reverse()]),
      [
        [0.03, 0.01, -8],
        [0.003, 0.006, 0],
      ],
      true,
    );
  }
}

/** 一塊紅色的尾燈：黑色的燈殼、橫的反光稜、齊平的透明燈罩。 */
function buildLamp(skin: Skin, body: Buckets<HeroPart>, chart: Chart, outline: Loop): void {
  const red = body.of('taillight');
  if (!skin.fine) {
    skin.fill(red, chart, outline, [], 0, 0.004);
    return;
  }
  skin.border(body.of('dark'), outline, [
    [0, 0.014, -90],
    [0, 0.003, -90],
  ]);
  prisms(skin, red, chart, outline, 0.0075, 0.0026, 0.014);
  skin.fill(body.of('lens'), chart, outline, [], 0.001, 0.0015);
}
