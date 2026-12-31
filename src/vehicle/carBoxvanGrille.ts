// 家用的大廂型車：車頭下半部。整面的水箱罩：三條寬的鍍鉻橫飾往前凸、兩端往後折；兩旁是一階一階的黑色塑膠，外側用一道刀鋒狀的鈑金框起來；
// 最底下一條鍍鉻的下唇。
import { merged, steps } from './carFittings';
import type { Side } from './tallCarParts';
import { across, band, coarse, createBead, createFolds, curve, type Fold, type Skin } from './tallCarSkin';
import { createDecal, createLip, inset, roundedBox, type Outline } from './vanSheet';

/** 鍍鉻件朝上的窄邊：鍍鉻朝天的面只映得到藍天，用沒有光澤的灰才像邊緣的反光。 */
export const RIM_LIGHT = 0x74787b;
/** 開口深處、兩旁的塑膠件、開口裡的橫格子。 */
export const DARK = 0x0c0d0e;
const SATIN = 0x1d2023;
const SLAT = 0x2b2f33;

/** 刀鋒的內緣：由上面的尖端沿著黑色塑膠往下，到底下的尖端。 */
const BLADE_INNER: Outline = [[0.643, 0.811], [0.721, 0.787], [0.788, 0.765], [0.819, 0.739], [0.833, 0.693], [0.851, 0.459], [0.853, 0.357], [0.839, 0.301], [0.813, 0.277], [0.76, 0.259], [0.634, 0.231], [0.547, 0.212]];
/** 刀鋒的稜線，以及它化進葉子板的地方。 */
const BLADE_CREASE: Outline = [[0.66, 0.821], [0.745, 0.829], [0.83, 0.826], [0.88, 0.79], [0.904, 0.72], [0.926, 0.47], [0.934, 0.34], [0.918, 0.27], [0.875, 0.238], [0.79, 0.218], [0.645, 0.205], [0.55, 0.202]];
const BLADE_FOOT: Outline = [[0.667, 0.826], [0.755, 0.838], [0.846, 0.842], [0.903, 0.8], [0.928, 0.722], [0.949, 0.473], [0.957, 0.336], [0.94, 0.258], [0.888, 0.222], [0.794, 0.205], [0.645, 0.2], [0.551, 0.199]];

const at = (outline: Outline, proudM: number): Fold => outline.map(([u, v]) => [u, v, proudM] as const);
const sidedFolds = (side: Side, folds: readonly Fold[]): Fold[] => folds.map((fold) => fold.map(([u, v, proudM]) => [side * u, v, proudM] as const));
/** 左右對稱的一條折線：給右半邊，由正中往外。 */
const both = (half: Fold): Fold => [...half.slice(1).map(([u, v, proudM]) => [-u, v, proudM] as const).reverse(), ...half];

/** 一條橫飾：正面的下緣與上緣在折角那裡多高、末端的下角與上角在哪裡。 */
interface Bar {
  readonly foldU: number;
  readonly foldYM: readonly [lower: number, upper: number];
  readonly end: readonly [lower: readonly [number, number], upper: readonly [number, number]];
  /** 上緣要比下緣多凸出多少，正面才是直立的（最上面那條長在往後仰的地方）。 */
  readonly leanM: number;
}
const BARS: readonly Bar[] = [
  { foldU: 0.462, foldYM: [0.41, 0.53], end: [[0.503, 0.419], [0.525, 0.542]], leanM: 0.0025 },
  { foldU: 0.448, foldYM: [0.598, 0.684], end: [[0.532, 0.61], [0.552, 0.698]], leanM: 0.0025 },
  { foldU: 0.436, foldYM: [0.75, 0.803], end: [[0.555, 0.766], [0.575, 0.781]], leanM: 0.01 },
];

/** 橫飾：幾乎直立的正面映出地面，上緣一道窄窄的亮邊；兩端折進黑色塑膠裡，頂面朝天的那一片是黑的。 */
function fitBar(hull: Skin, { foldU, foldYM, end, leanM }: Bar): void {
  const line = (edge: 0 | 1, offYM: number, proudM: number): Fold =>
    both([[0, foldYM[edge] + offYM, proudM], [foldU, foldYM[edge] + offYM, proudM], [end[edge][0], end[edge][1] + offYM, proudM - 0.036]]);
  hull
    .add('chrome', createFolds(hull.place, [line(0, 0, 0.0065), line(1, -0.007, 0.0065 + leanM)]))
    .add(RIM_LIGHT, createFolds(hull.place, [line(1, -0.007, 0.0065 + leanM), line(1, 0, 0.0047 + leanM)]))
    .add(SATIN, createFolds(hull.place, [line(1, 0, 0.0047 + leanM), line(1, 0.004, -0.04)]));
}

/** 兩旁的黑色塑膠，由下往上一階一階：每一塊的上緣都比上面那一塊的下緣凸，朝上的那道斜面比較亮，到外側就收平。 */
const STEPS: readonly Fold[] = [
  [[0.5, 0.285, -0.012], [0.66, 0.304, -0.012], [0.815, 0.328, -0.012]],
  [[0.5, 0.325, -0.035], [0.66, 0.338, -0.03], [0.838, 0.35, -0.016]],
  [[0.505, 0.405, -0.03], [0.66, 0.412, -0.026], [0.846, 0.43, -0.014]],
  [[0.515, 0.42, -0.012], [0.655, 0.428, -0.012], [0.846, 0.437, -0.012]],
  [[0.545, 0.553, -0.01], [0.644, 0.582, -0.01], [0.836, 0.612, -0.012]],
  [[0.545, 0.612, -0.045], [0.655, 0.614, -0.03], [0.836, 0.617, -0.014]],
  [[0.565, 0.705, -0.01], [0.665, 0.733, -0.01], [0.805, 0.752, -0.012]],
  [[0.565, 0.752, -0.045], [0.69, 0.76, -0.03], [0.795, 0.757, -0.014]],
  [[0.56, 0.822, -0.012], [0.648, 0.806, -0.012], [0.785, 0.763, -0.012]],
];

function fitBlade(hull: Skin, side: Side): void {
  const high = hull.detail === 'high';
  const inside = BLADE_INNER.map(([u, v]) => [u - 0.004, v + (v < 0.35 ? 0.003 : v > 0.72 ? -0.003 : 0)] as const);
  const smooth = (outline: Outline): Outline => (high ? curve(outline, 2) : outline.filter((_, index) => index % 2 === 1 || index === 0));
  const folds = ([[inside, -0.05], [BLADE_INNER, 0.005], [BLADE_CREASE, 0.014], [BLADE_FOOT, -0.001]] as const).map(([outline, proudM]) => at(smooth(outline), proudM));
  hull.add('paint', createFolds(hull.place, sidedFolds(side, folds)));
}

/** 霧燈：圓角的一小塊，鍍鉻的邊往裡收。 */
function fitFogLamp(hull: Skin, side: Side): void {
  const rim = roundedBox(side * 0.765 - 0.036, side * 0.765 + 0.036, 0.363, 0.409, 0.018, hull.detail === 'high' ? 3 : 1);
  if (hull.detail === 'low') {
    hull.add('headlight', createDecal(hull.place, rim, -0.012));
    return;
  }
  const bowl = inset(rim, 0.009);
  hull
    .add('trim', createLip(hull.place, inset(rim, -0.006), rim, -0.032, -0.008))
    .add('chrome', createLip(hull.place, rim, bowl, -0.008, -0.018))
    .add('headlight', createDecal(hull.place, bowl, -0.018));
}

export function fitBoxvanGrille(hull: Skin): void {
  const high = hull.detail === 'high';
  const { place } = hull;
  // 整塊挖空：上緣到燈的下面，兩側到刀鋒的內緣；後面墊一片黑的。四周的切口都被刀鋒、下唇與細稜蓋住。
  const rim = high ? BLADE_INNER : coarse(BLADE_INNER, 0.008);
  hull.take(band(across([[0, 0.216], [0.47, 0.216], ...[...rim].reverse()]), across([[0, 0.852], [0.452, 0.852], [0.533, 0.834], [0.6, 0.822]])));
  const back = (yM: number, halfU: number): Fold => steps(-halfU, halfU, high ? 8 : 4).map((u) => [u, yM, -0.052] as const);
  hull.add(DARK, createFolds(place, [back(0.21, 0.7), back(0.32, 0.88), back(0.7, 0.86), back(0.86, 0.64)]));
  for (const bar of BARS) {
    fitBar(hull, bar);
  }
  // 橫飾之間的格子。
  const slats = (high ? [0.315, 0.345, 0.375, 0.556, 0.576, 0.706, 0.728] : [0.33, 0.365, 0.566, 0.717]).map((yM) =>
    createBead(place, steps(-0.47, 0.47, high ? 6 : 2).map((u) => [u, yM]), [[-0.006, -0.045], [-0.004, -0.02], [0.006, -0.024]]),
  );
  hull.add(SLAT, merged(slats));
  // 最上面那條橫飾的上半截順著車頭往後仰：做成三道細稜，每一道都立得比車頭直，映出來才不是頭頂的藍天。
  for (const [yM, proudM] of [[0.807, 0.0049], [0.822, 0.0082], [0.837, 0.0102]] as const) {
    const [foot, nose, seat] = ([[yM, 0], [yM + 0.012, proudM], [yM + 0.015, 0]] as const).map(([v, outM]) => both([[0, v, outM], [0.446, v, outM]])) as [Fold, Fold, Fold];
    hull.add('chrome', createFolds(place, [foot, nose])).add(RIM_LIGHT, createFolds(place, [nose, seat]));
  }
  // 下唇：中間亮黑，上下各一道鍍鉻；兩端換成整條鍍鉻，往外往上收尖。
  const lip = (yM: number, proudM: number): Fold => both([[0, yM, proudM], [0.24, yM, proudM], [0.478, yM, proudM]]);
  hull
    .add('chrome', createFolds(place, [lip(0.204, -0.002), lip(0.209, 0.035), lip(0.218, 0.034)]), createFolds(place, [lip(0.27, 0.0125), lip(0.279, 0.011)]))
    .add('accent', createFolds(place, [lip(0.218, 0.032), lip(0.27, 0.011)]))
    .add(SATIN, createFolds(place, [lip(0.279, 0.011), lip(0.284, -0.05)]));
  for (const side of [1, -1] as const) {
    hull
      // 直立的面是亮黑的，朝上的斜面是霧的。
      .add('accent', ...[1, 3, 5, 7].map((index) => createFolds(place, sidedFolds(side, STEPS.slice(index, index + 2)))))
      .add(SATIN, ...[0, 2, 4, 6].map((index) => createFolds(place, sidedFolds(side, STEPS.slice(index, index + 2)))))
      .add('chrome', createFolds(place, sidedFolds(side, [
        [[0.478, 0.204, -0.002], [0.632, 0.258, -0.012], [0.818, 0.306, -0.012]],
        [[0.478, 0.21, 0.036], [0.632, 0.266, 0.02], [0.818, 0.311, 0.004]],
        [[0.478, 0.279, 0.012], [0.632, 0.3, 0.012], [0.818, 0.326, 0.002]],
      ])));
    fitBlade(hull, side);
    fitFogLamp(hull, side);
  }
}
