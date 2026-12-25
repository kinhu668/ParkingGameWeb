// 水平對臥四門房車的外部小零件：車頂的黑色飾條、門把、側燈、雨刷、鎖頭、排氣管、車牌。
import { DEFAULT_SEED } from '../../core/gameConfig';
import { plateText } from '../carFittings';
import type { BoxersedanLines } from './boxersedanLines';
import { HANDLES, POCKET } from './boxersedanPanels';
import type { Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import { exhaustPipe, numberPlate, wiper } from './fittings';
import { openEdge, type FlatKnot, type ProfilePoint, type Skin } from './panels';
import { stud } from './parts';
import { REAR_VIEW, SIDE_VIEW, TOP_VIEW } from './surface';

/** 車頂兩側黑色飾條的斷面：寬 16 公釐、微凸。 */
const DRIP: readonly ProfilePoint[] = [
  [0.008, 0.001, -70],
  [0.006, -0.0014, -35],
  [0, -0.0022, 0],
  [-0.006, -0.0014, 35],
  [-0.008, 0.001, 70],
];
const COARSE_DRIP: readonly ProfilePoint[] = [
  [0.008, -0.0015, 0],
  [-0.008, -0.0015, 0],
];

/** 行李廂蓋上經過鎖頭的細稜 [x, y] 與它的斷面。 */
const LID_CREASE: readonly FlatKnot[] = [
  [0, 0.709],
  [0.2, 0.7105],
  [0.41, 0.715],
];
const LID_RIDGE: readonly ProfilePoint[] = [
  [0.005, 0.0004, -15],
  [0, -0.0008, 0],
  [-0.002, -0.0006, 30],
  [-0.003, 0.0004, 50],
];

/** 做右半邊（左邊鏡射）。 */
export function buildBoxersedanTrim(
  skin: Skin,
  lines: BoxersedanLines,
  body: Buckets<HeroPart>,
): void {
  const { fine } = skin;
  const paint = body.of('paint');
  skin.border(body.of('trim'), openEdge(lines.drip), fine ? DRIP : COARSE_DRIP, true);
  // 門把：凹槽裡一根車身色的橫桿，桿子上面是手指伸進去的暗處。
  for (const [z, y] of HANDLES) {
    const bar = skin.rect(SIDE_VIEW, [z - 0.095, z + 0.078], [y - 0.018, y + 0.009], 0.0115);
    skin.plate(paint, SIDE_VIEW, bar, 0.006);
    if (!fine) {
      continue;
    }
    skin.border(paint, bar, [
      [0, 0.001, 90],
      [0, POCKET.depthM, 90],
    ]);
    const hollow = skin.rect(SIDE_VIEW, [z - 0.062, z + 0.046], [y + 0.003, y + 0.0345], 0.015);
    skin.fill(body.of('dark'), SIDE_VIEW, hollow, [], 0, POCKET.depthM - 0.002);
  }
  // 前葉子板上橢圓的側燈：透明的燈罩。
  const marker = skin.rect(SIDE_VIEW, [-0.8665, -0.8015], [0.665, 0.715], 0.0245);
  skin.plate(body.of('chrome'), SIDE_VIEW, marker, 0.006);
  if (fine) {
    skin.fill(body.of('lens'), SIDE_VIEW, marker, [], 0.001, -0.0075);
    // 前門的鎖孔在門把的後端；行李廂蓋上一道細稜，從中線走到尾燈。
    stud(body.of('chrome'), skin.spot(SIDE_VIEW, 0.158, 0.8205), 0.0065, 0.0085, 12);
    skin.border(paint, openEdge(skin.trace(REAR_VIEW, LID_CREASE)), LID_RIDGE, true);
  }
}

/** 左右不對稱、或只有一個的零件。 */
export function buildBoxersedanSingles(skin: Skin, body: Buckets<HeroPart>): void {
  const { fine } = skin;
  const trim = body.of('trim');
  /** 上面 (x, z) 那一點；左邊照右邊鏡射。 */
  const onTop = (x: number, z: number, byM = 0): Point => {
    const { y, z: at } = skin.spot(TOP_VIEW, Math.abs(x), z);
    return [x, y + byM, at];
  };
  // 左駕：兩支雨刷的軸都偏左，刷片往右倒。
  const glass = -0.005;
  const screenUp: Point = [0, 0.87, -0.49];
  wiper(
    trim,
    [onTop(0.29, -0.935), onTop(0.37, -0.9), onTop(0.5, -0.845, glass)],
    [onTop(0.255, -0.883, glass), onTop(0.655, -0.808, glass)],
    screenUp,
    fine,
  );
  wiper(
    trim,
    [onTop(-0.39, -0.925), onTop(-0.29, -0.9), onTop(-0.02, -0.875, glass)],
    [onTop(-0.26, -0.872, glass), onTop(0.215, -0.875, glass)],
    screenUp,
    fine,
  );
  // 後雨刷：軸在中線右邊一點，刷片往左躺在玻璃的下緣。
  wiper(
    trim,
    [onTop(0.07, 1.566), onTop(-0.03, 1.522, 0.004), onTop(-0.3, 1.53, glass)],
    [onTop(-0.545, 1.518, glass), onTop(-0.11, 1.535, glass)],
    [0, 0.9, 0.44],
    fine,
  );
  exhaustPipe(
    body,
    [
      [-0.357, 0.255, 1.6],
      [-0.357, 0.284, 1.9],
      [-0.357, 0.296, 2.16],
    ],
    0.055,
    fine,
  );

  // 前後車牌都立在開口、凹槽的前面，後面一圈銀色的框。
  const text = plateText(DEFAULT_SEED);
  const frame = body.of('chrome');
  const plate = ([x, y, z]: Point, towards: 1 | -1, leanRad: number): void => {
    numberPlate(body, text, [x, y, z], towards, leanRad);
    const [half, up] = [0.1705, 0.088];
    const back = z - 0.003 * towards;
    const corner = (side: number, high: number): Point => [
      side * half * towards,
      y + high * up * Math.cos(leanRad),
      back + high * up * Math.sin(leanRad),
    ];
    frame.flat(corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1));
  };
  plate([0, 0.4145, -2.2018], -1, -0.06);
  plate([0, 0.4445, 2.1885], 1, -0.127);
  if (fine) {
    stud(body.of('chrome'), skin.spot(REAR_VIEW, 0.259, 0.701), 0.0115, 0.004, 16);
  }
}
