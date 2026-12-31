// 軽自動車的高頂旅行車：車頭。鍍鉻水箱罩、繞過車角的方形大燈、寬的進氣口、蚌殼式引擎蓋、前擋與雨刷。
import { merged, steps } from './carFittings';
import type { TallCarBody } from './tallCarBody';
import { createWiper, fitProjector, sided, type Side } from './tallCarParts';
import { across, band, beadProfile, createBead, curve, type Corners, type Skin } from './tallCarSkin';
import { createPad, disc, PLASTIC, type Outline } from './vanSheet';

/** 右燈的輪廓：上緣貼著引擎蓋的縫，外緣繞到葉子板上。 */
const LAMP: Corners = [
  [0.424, 0.746, 0.008], [0.601, 0.766, 0], [0.725, 0.781, 0.02], [0.789, 0.8, 0.03], [0.815, 0.868, 0], [0.842, 0.978, 0.012], [0.701, 0.972, 0], [0.585, 0.9615, 0], [0.482, 0.951, 0.02], [0.425, 0.898, 0.02],
];
/** 引擎蓋的縫：車頭正中、燈的上緣，沿著側面的折線往後，再轉個小彎上到前擋的下角。 */
const HOOD_GAP: Outline = [[0, 0.929], [0.125, 0.93], [0.32, 0.938], [0.47, 0.955], [0.585, 0.966], [0.701, 0.976], [0.86, 0.981], [1, 0.975], [1.09, 0.976], [1.125, 0.981], [1.15, 0.996], [1.162, 1.02], [1.168, 1.045], [1.171, 1.068]];

function fitLamp(hull: Skin, side: Side): void {
  const high = hull.detail === 'high';
  const own = (outline: Outline): Outline => sided(side, outline);
  hull.press(own(hull.round(LAMP)), { lipM: 0.011, proudM: -0.016, wall: 'trim', floor: 0x5f6366 });
  fitProjector(hull, [side * 0.6, 0.868], 0.088, 0.013);
  // 沿著內側與下緣的導光條，外側的方向燈。
  hull.add('headlight', createBead(hull.place, own([[0.444, 0.9], [0.443, 0.764], [0.6, 0.783], [0.72, 0.797]]), [[-0.008, -0.016], [-0.006, -0.004], [0.006, -0.004], [0.008, -0.016]]));
  hull.lay(own([[0.752, 0.845], [0.776, 0.852], [0.788, 0.925], [0.764, 0.922]]), 'indicator', high ? 0.006 : 0.004);
  if (high) {
    // 燈碗兩旁的反光片：一片一片轉向，亮暗相間。
    const mirrors = [[0.7, 0.722], [0.722, 0.744]].map(([from = 0, to = 0], index) => createPad(hull.place, own([[from, 0.815], [to, 0.822], [to + 0.012, 0.95], [from + 0.01, 0.95]]), -0.014, index === 0 ? -0.004 : -0.009, 0.007));
    hull.add('chrome', ...mirrors);
  }
}

function fitGrille(hull: Skin): void {
  const high = hull.detail === 'high';
  /** 一條弧形的橫飾：正中的高度、兩端高多少、到哪裡。正面順著車頭略往上仰，映出來的是地平線附近的天空：再仰就太藍，直立的又映到黑色的路面。 */
  const rail = (yM: number, riseM: number, reachM: number, profile: Outline) => createBead(hull.place, steps(-reachM, reachM, high ? 8 : 2).map((u) => [u, yM + riseM * (u / 0.41) ** 2]), profile);
  hull
    .press(band(across([[0, 0.766], [0.2, 0.773], [0.41, 0.796]]), across([[0, 0.878], [0.21, 0.883], [0.412, 0.894]])), { lipM: 0.004, proudM: -0.016, wall: 'trim' })
    // 上緣一條寬的、中間一條亮的，兩端用一塊厚的收尾。
    .add('chrome', rail(0.857, 0.016, 0.4, [[-0.023, -0.012], [-0.02, 0.001], [-0.01, 0.0075], [0.006, 0.0085], [0.017, 0.005], [0.021, -0.003]]))
    .add('chrome', rail(0.803, 0.022, 0.37, [[-0.014, -0.014], [-0.012, 0.002], [-0.004, 0.0085], [0.005, 0.0075], [0.012, -0.004]]))
    .add('chrome', ...([1, -1] as const).map((side) => createBead(hull.place, sided(side, [[0.385, 0.79], [0.386, 0.891]]), [[-0.028, -0.014], [-0.024, 0.006], [0, 0.0125], [0.024, 0.006], [0.028, -0.014]])))
    // 下面那一格：黑色的橫條，外面一圈 U 形的鍍鉻框：內側的面朝上、外側的面朝下，一亮一暗。
    .press(band(across([[0, 0.592], [0.3, 0.6], [0.336, 0.62], [0.386, 0.68]]), across([[0, 0.685], [0.39, 0.693]])), { lipM: 0.006, proudM: -0.03, wall: 'trim' });
  const frame = across([[0, 0.582], [0.29, 0.59], [0.326, 0.599], [0.352, 0.616], [0.4, 0.68], [0.443, 0.741]]);
  hull.add('chrome', createBead(hull.place, frame, [[-0.021, -0.004], [-0.012, 0.004], [-0.002, 0.0075], [0.01, 0.0065], [0.02, -0.004]]));
  if (high) {
    const fins = [0.625, 0.645, 0.665].map((yM) => createBead(hull.place, steps(-0.35, 0.35, 4).map((u) => [u, yM]), [[-0.004, -0.028], [0.003, -0.012], [0.005, -0.028]]));
    hull.add(PLASTIC, merged(fins));
  }
}

/** 保險桿的進氣口：一條細細的鍍鉻線（車牌那裡斷開）、兩根斜柱、底下的擋板、兩端的百葉。 */
function fitIntake(hull: Skin): void {
  const high = hull.detail === 'high';
  hull.press(hull.round([[-0.53, 0.268, 0.07], [0.53, 0.268, 0.07], [0.59, 0.4, 0.03], [0.604, 0.474, 0.026], [-0.604, 0.474, 0.026], [-0.59, 0.4, 0.03]]), { lipM: 0.01, proudM: -0.03, floor: 'trim' });
  const line = (fromU: number, toU: number) => createBead(hull.place, steps(fromU, toU, 2).map((u) => [u, 0.393 + 0.018 * u * u]), beadProfile(0.008, -0.01).map(([asideM, proudM]) => [asideM, Math.min(proudM - 0.006, -0.008)]));
  hull.add('chrome', line(-0.52, 0.02), line(0.388, 0.52));
  const posts = [-0.37, 0.37].map((u) => createBead(hull.place, [[u * 0.955, 0.278], [u * 1.02, 0.462]], [[-0.012, -0.029], [-0.008, -0.014], [0.008, -0.014], [0.012, -0.029]]));
  hull.add(PLASTIC, ...posts, createBead(hull.place, steps(-0.36, 0.36, 4).map((u) => [u, 0.305]), [[-0.018, -0.012], [0.012, -0.029]]));
  if (high) {
    const louvres = [1, -1].flatMap((side) => [0.31, 0.329, 0.348].map((yM) => createBead(hull.place, [[side * 0.455, yM], [side * 0.535, yM + 0.004]], [[-0.005, -0.028], [0, -0.016], [0.005, -0.028]])));
    hull.add(PLASTIC, merged(louvres)).add('trim', ...[1, -1].map((side) => createBead(hull.place, disc(side * 0.404, 0.505, 0.009, 0.009, 8), [[-0.003, 0.002], [0.003, 0.002]], { closed: true })));
  }
}

/** 前擋：整片是黑的（黑邊、柱子、雨刷槽），中間的玻璃與它齊平；上緣那一條是車頂的前緣。 */
function fitScreen({ screen, shape, detail }: TallCarBody): void {
  const high = detail === 'high';
  const { onScreen, screenM } = shape;
  const topM = screenM - 0.054;
  screen
    .dye([[-1, -0.1], [1, -0.1], [1, topM], [-1, topM]], 'trim')
    .dye(screen.round([[-0.6, 0.05, 0.05], [0.6, 0.05, 0.05], [0.535, topM - 0.022, 0.05], [-0.535, topM - 0.022, 0.05]]), 'glass')
    .dye([[-1, topM], [1, topM], [1, 2], [-1, 2]], 'accent')
    // 右駕：兩支雨刷的轉軸都偏右，刀片往左躺。
    .add('trim', createWiper(onScreen, [0.36, 0.006], [[0.35, 0.034], [-0.15, 0.02]]), createWiper(onScreen, [-0.09, 0.008], [[-0.18, 0.026], [-0.585, 0.03]]));
  if (high) {
    screen.add('trim', createBead(onScreen, [[-0.09, topM - 0.1], [-0.09, topM - 0.02]], [[-0.06, 0.001], [-0.055, 0.003], [0.055, 0.003], [0.06, 0.001]]));
  }
}

export function fitKeiwagonFront(body: TallCarBody): void {
  const { hull, hood } = body;
  fitGrille(hull);
  fitIntake(hull);
  for (const side of [1, -1] as const) {
    fitLamp(hull, side);
    // 葉子板與保險桿的縫：從燈的外下角斜到輪拱。
    hull.gap(sided(side, [[0.79, 0.785], [0.878, 0.6]]), true, 0.004);
  }
  hull.gap(across(curve(HOOD_GAP, hull.detail === 'high' ? 3 : 1)), true, 0.0045);
  for (const side of [1, -1]) {
    hood.gap([[side * 0.668, -1.166], [side * 0.652, -1.12], [side * 0.645, -1.06]], true, 0.0045);
  }
  fitScreen(body);
}
