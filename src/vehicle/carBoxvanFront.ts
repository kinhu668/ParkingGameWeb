// 家用的大廂型車：車頭上半部。往外往上收尖的細長頭燈、兩燈之間一條亮黑的飾板、燈底下一道鍍鉻、引擎蓋的縫、前擋。
import { steps } from './carFittings';
import { DARK, fitBoxvanGrille, RIM_LIGHT } from './carBoxvanGrille';
import type { TallCarBody } from './tallCarBody';
import { createWiper, sided, type Side } from './tallCarParts';
import { across, band, coarse, createBead, createFolds, curve, type Corners, type Fold, type Skin } from './tallCarSkin';
import { createPad, roundedBox, type Outline } from './vanSheet';

/** 右燈的輪廓：內緣斜斜地靠著亮黑的飾板，外端收尖、繞到葉子板上。 */
const LAMP: Corners = [
  [0.454, 0.858, 0.008], [0.582, 0.865, 0], [0.7, 0.88, 0], [0.835, 0.898, 0], [0.985, 0.907, 0.02], [1.06, 0.955, 0], [1.2, 1.029, 0.004], [1.091, 1.024, 0], [0.935, 1.01, 0], [0.833, 0.998, 0], [0.752, 0.987, 0], [0.618, 0.967, 0], [0.484, 0.945, 0.01],
];
/** 引擎蓋的縫：車頭正中、燈的上緣，過了燈的尖端就翻上葉子板頂，沿著邊走到前擋的角落（那一段用 [x, z] 畫）。 */
const HOOD_GAP: Outline = [[0, 0.942], [0.25, 0.9425], [0.45, 0.946], [0.484, 0.948], [0.618, 0.97], [0.752, 0.99], [0.833, 1.001], [0.935, 1.013], [1.091, 1.027], [1.205, 1.034], [1.238, 1.046], [1.262, 1.07]];
const HOOD_EDGE: Outline = [[0.738, -1.69], [0.72, -1.655], [0.713, -1.6], [0.713, -1.52], [0.706, -1.44]];

function fitLamp(hull: Skin, side: Side): void {
  const high = hull.detail === 'high';
  const own = (outline: Outline): Outline => sided(side, outline);
  const lamp = high ? hull.round(LAMP) : coarse(hull.round(LAMP), 0.006);
  hull.press(own(lamp), { lipM: 0.006, proudM: -0.02, wall: 'trim', floor: 0x4c535b });
  // 一盞一盞斜斜的反光碗：兩旁是亮的邊，中間陷下去的地方一道暗的、一道帶一點金色。外側的幾盞矮一點，上面露出燈殼。
  const [lower, upper] = [(u: number): number => 0.8735 + 0.11 * (u - 0.45), (u: number): number => 0.92 + 0.1 * (u - 0.484)];
  const slant = (u: number, proudM: number): Fold => [[side * u, lower(u), proudM], [side * (u + 0.05), upper(u + 0.05), proudM]];
  for (const u of [0.468, 0.58, 0.692, 0.804, 0.916]) {
    const [edge, brow, pit, bowl, far] = [slant(u, -0.01), slant(u + 0.036, -0.006), slant(u + 0.044, -0.019), slant(u + 0.07, -0.013), slant(u + 0.1, -0.007)] as const;
    hull
      .add('headlight', createFolds(hull.place, [edge, brow]), createFolds(hull.place, [bowl, far]))
      .add(0x968d78, createFolds(hull.place, [pit, bowl]));
    if (high) {
      hull.add(0x2b2f34, createFolds(hull.place, [brow, pit]));
    }
  }
  // 導光條：貼著燈的上緣，到外端往下勾。
  const guide: Outline = [[0.505, 0.936], [0.618, 0.9545], [0.752, 0.9745], [0.835, 0.9855], [0.935, 0.997], [1.04, 1.006], [1.052, 0.994], [1.035, 0.965], [0.995, 0.928]];
  hull.add('headlight', createBead(hull.place, own(high ? guide : coarse(guide, 0.008)), [[-0.007, -0.018], [-0.005, -0.004], [0.005, -0.004], [0.007, -0.018]]));
  // 燈底下的鍍鉻：接著水箱罩最上面那條橫飾，往外收尖；三道細稜，朝上的窄面是亮灰的。
  const smooth = (edge: Outline): Outline => (high ? curve(edge, 2) : edge);
  const head = smooth([[0.446, 0.853], [0.533, 0.858], [0.65, 0.869], [0.736, 0.88], [0.875, 0.897], [0.985, 0.904]]);
  const foot = smooth([[0.446, 0.807], [0.533, 0.819], [0.65, 0.843], [0.736, 0.856], [0.875, 0.884], [0.985, 0.9]]);
  const strip = (share: number, proudM: number): Fold =>
    foot.map(([u, fromYM], index) => {
      const tallM = (head[index]?.[1] ?? fromYM) - fromYM;
      return [side * u, fromYM + share * tallM, 0.003 + (proudM * tallM) / 0.046] as const;
    });
  for (const [from, nose, to, proudM] of high ? ([[0, 0.27, 0.33, 0.0062], [0.33, 0.6, 0.66, 0.0082], [0.66, 0.93, 1, 0.0078]] as const) : ([[0, 0.93, 1, 0.01]] as const)) {
    hull.add('chrome', createFolds(hull.onSheet, [strip(from, 0), strip(nose, proudM)])).add(RIM_LIGHT, createFolds(hull.onSheet, [strip(nose, proudM), strip(to, 0)]));
  }
}

/** 前擋：玻璃四周一圈黑邊，底下的雨刷槽；柱子是車身的顏色。 */
function fitScreen({ screen, hood, shape }: TallCarBody): void {
  const { onScreen, screenM, cowlZM } = shape;
  const high = screen.detail === 'high';
  const cowl = steps(-0.742, 0.742, 8).map((xM) => [xM, cowlZM(xM) - 0.045] as const);
  hood.dye([...cowl, [0.742, 0], [-0.742, 0]], 'trim');
  screen
    .dye(screen.round([[-0.737, -0.1, 0], [0.737, -0.1, 0], [0.625, screenM - 0.012, 0.05], [-0.625, screenM - 0.012, 0.05]]), 'trim')
    .dye(screen.round([[-0.69, 0.06, 0.04], [0.69, 0.06, 0.04], [0.598, screenM - 0.045, 0.05], [-0.598, screenM - 0.045, 0.05]]), 'glass')
    // 右駕：長的那支從右邊的轉軸往左躺，短的在左邊。
    .add('trim', createWiper(onScreen, [0.6, 0.004], [[0.585, 0.036], [-0.15, 0.026]]), createWiper(onScreen, [-0.2, 0.006], [[-0.27, 0.034], [-0.665, 0.04]]));
  if (high) {
    // 後視鏡前面的感應器。
    screen.add('trim', createPad(onScreen, roundedBox(-0.07, 0.07, screenM - 0.17, screenM - 0.04, 0.02, 1), -0.002, 0.003, 0.004));
  }
}

export function fitBoxvanFront(body: TallCarBody): void {
  const { hull, hood, detail } = body;
  const smooth = (outline: Outline): Outline => (detail === 'high' ? curve(outline, 2) : coarse(outline, 0.004));
  // 燈的底緣到刀鋒的上緣之間是黑的。
  for (const side of [1, -1] as const) {
    hull.dye(sided(side, band([[0.6, 0.82], [0.643, 0.8115], [0.714, 0.833], [0.774, 0.849], [0.882, 0.871]], [[0.55, 0.835], [0.65, 0.86], [0.736, 0.868], [0.93, 0.895]])), DARK);
  }
  fitBoxvanGrille(hull);
  const panel = band(across([[0, 0.857], [0.446, 0.857]]), across([[0, 0.9415], [0.45, 0.9455], [0.478, 0.947]]));
  hull.press(panel, { lipM: 0.004, proudM: -0.006, wall: 'trim', floor: 'accent' });
  // 亮黑的飾板不投影子：後面墊一片，光才不會從車裡穿出來。
  hull.add(DARK, createFolds(hull.place, [0.852, 0.95].map((yM) => steps(-0.46, 0.46, 2).map((u) => [u, yM, -0.02] as const))));
  for (const side of [1, -1] as const) {
    fitLamp(hull, side);
    hull.gap(sided(side, smooth(HOOD_GAP)), true, 0.0045);
    hood.gap(sided(side, HOOD_EDGE), true, 0.0045);
    // 保險桿與葉子板的縫：從燈的外下角到輪拱；保險桿下緣還有一道。
    hull.gap(sided(side, smooth([[1.03, 0.921], [1.082, 0.868], [1.2, 0.79], [1.28, 0.71]])), true, 0.004).gap(sided(side, [[0.955, 0.25], [1.1, 0.244]]), true, 0.004);
  }
  fitScreen(body);
}
