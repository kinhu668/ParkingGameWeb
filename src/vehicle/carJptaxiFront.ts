// 高車頂的日本計程車：車頭。一排排短橫條的水箱罩、上緣一條寬的鍍鉻、由燈的內緣往下框到車牌旁邊的細鍍鉻線、方形大燈、寬的進氣口、
// 前擋（右駕的雨刷、左下角的空車燈）。
import { merged, steps } from './carFittings';
import type { TallCarBody } from './tallCarBody';
import { createWiper, fitProjector, sided, type Side } from './tallCarParts';
import { across, band, beadProfile, createBead, curve, type Corners, type Skin } from './tallCarSkin';
import { createDecal, createLip, createPad, disc, inset, PLASTIC, roundedBox, type Outline } from './vanSheet';

/** 右燈的輪廓：內緣貼著水箱罩，外緣繞到葉子板上。 */
const LAMP: Corners = [
  [0.437, 0.716, 0.012], [0.576, 0.715, 0], [0.703, 0.717, 0], [0.885, 0.723, 0.015], [0.915, 0.81, 0], [0.925, 0.904, 0.012], [0.72, 0.881, 0], [0.572, 0.857, 0], [0.455, 0.834, 0.025], [0.418, 0.79, 0.02], [0.418, 0.745, 0.015],
];
/** 開口深處：比塑膠件黑得多。 */
const DARK = 0x0c0d0e;
/** 引擎蓋的縫：車頭正中、燈的上面，到葉子板頂上往後走（那一段在引擎蓋上，用 [x, z] 畫）。 */
const HOOD_GAP: Outline = [[0, 0.8705], [0.25, 0.8715], [0.45, 0.881], [0.542, 0.896], [0.637, 0.912], [0.7, 0.927], [0.735, 0.9375], [0.742, 0.942]];
const HOOD_EDGE: Outline = [[0.646, -1.781], [0.667, -1.72], [0.681, -1.6], [0.692, -1.4], [0.7, -1.2], [0.703, -1.075]];

function fitLamp(hull: Skin, side: Side): void {
  const high = hull.detail === 'high';
  const own = (outline: Outline): Outline => sided(side, outline);
  const lamp = hull.round(LAMP);
  hull
    .press(own(lamp), { lipM: 0.007, proudM: -0.016, wall: 'trim', floor: 0x8d9295 });
  fitProjector(hull, [side * 0.632, 0.788], 0.068, 0.013);
  /** 一只反光碗：鍍鉻的斜邊，碗底是別的材質。 */
  const bowl = (outline: Outline, lipM: number, floor: 'headlight' | 'indicator'): void => {
    const [rim, foot] = [own(outline), own(inset(outline, lipM))];
    hull.add('chrome', createLip(hull.place, rim, foot, -0.004, -0.0135)).add(floor, createDecal(hull.place, foot, -0.0135));
  };
  bowl(hull.round([[0.45, 0.74, 0.016], [0.545, 0.739, 0.016], [0.548, 0.835, 0.016], [0.453, 0.822, 0.03]]), 0.016, 'headlight');
  bowl(disc(0.8, 0.8, 0.043, 0.047, high ? 14 : 6), 0.021, 'indicator');
  if (high) {
    // 燈罩裡面一圈亮邊。
    hull.add('headlight', createBead(hull.place, own(inset(lamp, 0.013)), [[-0.005, -0.015], [-0.003, -0.004], [0.003, -0.004], [0.005, -0.015]], { closed: true }));
  }
}

function fitGrille(hull: Skin): void {
  const high = hull.detail === 'high';
  /** 一條橫飾：斷面中間是平的一面，比車頭立得直（車頭往上仰）：映出來的是地平線，不是頭頂的藍天。 */
  const rail = (yM: number, dropM: number, fromU: number, toU: number, count: number, profile: Outline) =>
    createBead(hull.place, steps(fromU, toU, count).map((u) => [u, yM - dropM * (u / 0.44) ** 2]), profile, { isHard: true });
  hull
    .press(band(across([[0, 0.657], [0.25, 0.658], [0.402, 0.662]]), across([[0, 0.853], [0.25, 0.85], [0.402, 0.842]])), { lipM: 0.006, proudM: -0.024, wall: DARK })
    .add('chrome', rail(0.8625, 0.01, -0.446, 0.446, high ? 8 : 3, [[-0.0145, -0.002], [-0.012, 0.0045], [0, 0.0084], [0.0125, 0.0095], [0.015, 0.001]]));
  // 五排短橫條，一排六根；low 連成一條，只有正面。
  const rows = [0.817, 0.78, 0.743, 0.706, 0.669];
  const dashes = steps(-0.391, 0.391, 6).slice(0, -1).map((u) => [u + 0.015, u + 0.115] as const);
  const bars = high
    ? rows.flatMap((yM) => dashes.map(([from, to]) => rail(yM, 0.004, from, to, 1, [[-0.0075, -0.02], [-0.0055, -0.0055], [0.0055, -0.0047], [0.0075, -0.018]])))
    : rows.map((yM) => rail(yM, 0.004, -0.376, 0.376, 3, [[-0.006, -0.0055], [0.006, -0.0047]]));
  hull.add('chrome', merged(bars));
  // 水箱罩底下一道橫的黑槽，下面的飾板接到車牌。
  hull.press([[-0.37, 0.556], [0.37, 0.556], [0.372, 0.634], [-0.372, 0.634]], { lipM: 0.006, proudM: -0.03, wall: DARK });
  const frame: Outline = [[0.431, 0.712], [0.442, 0.665], [0.447, 0.61], [0.443, 0.53], [0.437, 0.492], [0.424, 0.474], [0.39, 0.4695], [0.3, 0.469], [0.19, 0.4685]];
  for (const side of [1, -1] as const) {
    hull.add('chrome', createBead(hull.place, sided(side, high ? curve(frame, 2) : frame), [[-0.007, -0.002], [-0.004, 0.006], [0.004, 0.0065], [0.007, -0.002]]));
  }
}

/** 保險桿：寬的進氣口（底下一條細細的鍍鉻，兩端往上翹）、兩側圓的盲蓋、車牌的底座。 */
function fitBumper(hull: Skin): void {
  const high = hull.detail === 'high';
  hull
    .press(hull.round([[-0.402, 0.252, 0.02], [0.402, 0.252, 0.02], [0.44, 0.296, 0.01], [0.423, 0.43, 0.02], [-0.423, 0.43, 0.02], [-0.44, 0.296, 0.01]]), { lipM: 0.01, proudM: -0.035, wall: DARK })
    .add('chrome', createBead(hull.place, across([[0, 0.2465], [0.25, 0.248], [0.4, 0.2505], [0.425, 0.266], [0.444, 0.3]]), beadProfile(0.009, 0.005)))
    .add(PLASTIC, createPad(hull.place, roundedBox(-0.15, 0.15, 0.39, 0.515, 0.01, 1), -0.03, 0.015, 0.003));
  if (high) {
    const slats = [0.3, 0.345, 0.39].map((yM) => createBead(hull.place, steps(-0.41, 0.41, 4).map((u) => [u, yM]), [[-0.006, -0.034], [0.002, -0.016], [0.006, -0.034]]));
    hull.add(PLASTIC, merged(slats));
  }
  for (const side of [1, -1] as const) {
    hull.press(disc(side * 0.759, 0.381, 0.05, 0.043, high ? 16 : 8), { lipM: 0.008, proudM: -0.016, wall: 'trim', floor: PLASTIC });
    // 保險桿與葉子板的縫：從燈的外下角到輪拱。
    hull.gap(sided(side, high ? curve([[0.905, 0.74], [0.97, 0.722], [1.04, 0.67], [1.09, 0.575]], 3) : [[0.905, 0.74], [1.09, 0.575]]), true, 0.004);
  }
}

/** 前擋：玻璃四周一圈黑邊，底下的雨刷槽；柱子是車身的顏色。 */
function fitScreen({ screen, hood, shape }: TallCarBody): void {
  const { onScreen, screenM, cowlZM } = shape;
  const cowl = steps(-0.735, 0.735, 8).map((xM) => [xM, cowlZM(xM) - 0.035] as const);
  hood.dye([...cowl, [0.735, 0], [-0.735, 0]], 'trim');
  screen
    .dye([[-0.9, -0.1], [0.9, -0.1], [0.9, 0.012], [-0.9, 0.012]], 'trim')
    .dye(screen.round([[-0.737, 0, 0.02], [0.737, 0, 0.02], [0.617, screenM - 0.008, 0.05], [-0.617, screenM - 0.008, 0.05]]), 'trim')
    .dye(screen.round([[-0.7, 0.05, 0.04], [0.7, 0.05, 0.04], [0.592, screenM - 0.03, 0.05], [-0.592, screenM - 0.03, 0.05]]), 'glass')
    // 右駕：兩支雨刷的轉軸都偏右，刀片往左躺。
    .add('trim', createWiper(onScreen, [0.45, 0.004], [[0.44, 0.036], [-0.12, 0.022]]), createWiper(onScreen, [-0.1, 0.006], [[-0.19, 0.03], [-0.655, 0.036]]))
    // 空車燈：儀表板左邊一塊黑色的小看板，貼在玻璃上才看得到。
    .add(0x141517, createPad(onScreen, roundedBox(-0.52, -0.33, 0.072, 0.15, 0.01, 1), -0.002, 0.003, 0.002))
    .add(0xb81c16, createPad(onScreen, roundedBox(-0.505, -0.345, 0.088, 0.134, 0.004, 1), 0.001, 0.0042, 0.001));
}

export function fitJptaxiFront(body: TallCarBody): void {
  const { hull, hood, detail } = body;
  fitGrille(hull);
  fitBumper(hull);
  const smooth = detail === 'high' ? 3 : 1;
  for (const side of [1, -1] as const) {
    fitLamp(hull, side);
    hull.gap(sided(side, curve(HOOD_GAP, smooth)), true, 0.0045);
    hood.gap(sided(side, curve(HOOD_EDGE, smooth)), true, 0.0045);
  }
  fitScreen(body);
}
