// 三輪貨車的駕駛室：鈑金（carTrikeSkin.ts）開窗、描縫、沖出後牆的框與肋，再裝上從鈑金長出來的東西——膠條、飾條、門把、鉸鏈、雨刷。
// 輪廓都是照片上量的點落在曲面上的座標：前面是 (x, 斜斜的 v)，右側是 (z, 高度)，後牆是 (x, 高度)；船頭的縫直接寫車上的 [x, y, z]。
import { Vector3 } from 'three';
import type { VehicleDetail } from '../render/quality';
import { frame, insetLoops, ribbon, seam, smoothLoop, sparse, swept, symmetric, type Loops, type Rings } from './carBubbleKit';
import { onFacets } from './carBubbleNet';
import { steps } from './carFittings';
import { bothSides, type Place } from './carModelKit';
import { mix, moulding, sheet, tube, type Uv } from './carSurferKit';
import type { Point3 } from './facetBuilder';
import { createBlinkers, createTrikeHeadlamp, socketOutline } from './carTrikeLamps';
import { cheekAt, DOOR_ZM, hoodAt } from './carTrikeShape';
import { createTrikePanels, TRIKE_VIEWS, type TrikePanels } from './carTrikeSkin';
import { Bodywork, createPad, cut, disc, inset, lifted, rounded, roundedBox, sheetGeometry, tab, type Outline, type Pieces, type Sheet } from './vanSheet';

/** 做好的那一片上的位置；量好的輪廓都在鈑金裡面，落到外面就是畫錯了。 */
const onSheet = (panel: Sheet): Place =>
  onFacets(panel, (u, v) => {
    throw new Error(`(${u.toFixed(3)}, ${v.toFixed(3)}) 落在鈑金外面`);
  });

/** 窗框由外往內的每一圈：擋風玻璃與後窗是圓圓的黑膠條；三角窗是一圈凸起來的烤漆框；車門的大窗沒有框。 */
const FRAMES = {
  screen: [[0.004, 0.009, 'trim'], [0.0125, 0.0135, 'trim'], [0.021, 0.0095, 'trim'], [0.026, -0.003, 'trim']],
  back: [[0.003, 0.007, 'trim'], [0.009, 0.01, 'trim'], [0.017, -0.003, 'trim']],
  vent: [[0.003, 0.002, 'trim'], [0.0045, 0.009, 'paint'], [0.012, 0.009, 'paint'], [0.015, -0.002, 'trim']],
  pane: [],
} as const satisfies Record<string, Rings>;

/** 每個角有自己的圓角的窗 [u, v, 半徑]：往裡縮的時候圓角跟著變小。 */
const cornered = (corners: readonly (readonly [u: number, v: number, radiusM: number])[], detail: VehicleDetail): Loops => (inM) =>
  rounded(
    inset(corners.map(([u, v]): Uv => [u, v]), inM).map(([u, v], index) => [u, v, Math.max((corners[index]?.[2] ?? 0) - inM, 0.003)] as const),
    detail === 'high' ? 3 : 1,
  );

/** 一扇窗：框的裡面切一個洞，玻璃陷在底。low 描在鈑金外面。 */
function fitGlass(body: Bodywork, loopAt: Loops, look: keyof typeof FRAMES): void {
  const rings: Rings = FRAMES[look];
  const edgeM = rings.at(-1)?.[0] ?? 0;
  if (body.detail === 'low') {
    if (rings.length > 0) {
      body.lay(loopAt(0), look === 'vent' ? 'paint' : 'trim', 0.004);
    }
    body.lay(loopAt(edgeM), 'glass', 0.008);
    return;
  }
  body.press(loopAt(edgeM), 0.007, -0.01, 'trim', 'glass');
  frame(body, loopAt, [0, 0], rings);
}

/** 船頭的縫：前面那一片鼻子的外框（從燈的上緣橫過引擎蓋、從燈的下緣垂直下來）、鼻子的中縫。 */
const NOSE_SEAMS: readonly (readonly Point3[])[] = [
  [[0, 0.879, -0.99], [0.08, 0.876, -0.996], [0.176, 0.864, -1.004], [0.24, 0.848, -1.008], [0.315, 0.822, -1.004]],
  [[0, 0.879, -0.99], [0, 0.81, -1.204], [0, 0.771, -1.283], [0, 0.718, -1.358], [0, 0.642, -1.423], [0, 0.563, -1.45]],
  [[0.437, 0.668, -1.008], [0.443, 0.599, -1.006], [0.447, 0.53, -1.002], [0.449, 0.46, -0.999], [0.452, 0.394, -1], [0.452, 0.3, -1]],
];
/** 燈臂底下的小蓋子（船頭那一片的座標）：上面兩個角藏在燈臂的影子裡。 */
const LID = [[-0.151, -0.17, 0.012], [-0.1265, 0.034, 0.022], [-0.1885, 0.041, 0.022], [-0.2015, -0.164, 0.012]] as const;
/** 引擎蓋後緣的通風蓋：掀起一條縫的前緣在哪裡（半寬 x、前後的 z），掀多高。 */
const FLAP = { halfXM: 0.105, zM: [-0.705, -0.868], liftM: 0.011 } as const;

function createNose(detail: VehicleDetail, panel: Sheet): Pieces {
  const place = onSheet(panel);
  const { u, v } = TRIKE_VIEWS.nose;
  const body = new Bodywork(place, cut(panel, socketOutline(detail)).outside, detail);
  for (const path of NOSE_SEAMS) {
    seam(body, sparse(path, detail).map((point) => new Vector3(...point)).map((at): Uv => [at.dot(u), at.dot(v)]), 0.0055);
  }
  body.gap(rounded(LID, detail === 'high' ? 3 : 1), 0.0045);
  const flap = (share: number, across: number, liftM: number): Point3 => {
    const { at, normal } = hoodAt(FLAP.halfXM * across, mix(FLAP.zM[0], FLAP.zM[1], share));
    return at.addScaledVector(normal, liftM).toArray();
  };
  const wide = [0, 0.5, 1];
  body.add('paint', sheet([0, 0.5, 1].map((share) => wide.map((across) => flap(share, across, 0.002 + share * FLAP.liftM))), [0, 1, 0]));
  body.add('paint', sheet([0.002, 0].map((lowM) => [0, 1].map((share) => flap(share, 1, lowM === 0 ? 0 : lowM + share * FLAP.liftM))), [1, 0, 0]));
  body.add('trim', sheet([0.002 + FLAP.liftM, -0.001].map((liftM) => wide.map((across) => flap(1, across, liftM))), [0, 0, -1]));
  return [...body.finish(), ...createTrikeHeadlamp(place, detail)];
}

const WINDSCREEN: Outline = symmetric([
  [0, 0.607], [0.135, 0.605], [0.28, 0.6015], [0.4, 0.599], [0.455, 0.6], [0.488, 0.611], [0.504, 0.637], [0.505, 0.672], [0.4975, 0.738], [0.4885, 0.803], [0.479, 0.872], [0.468, 0.93], [0.456, 0.982], [0.438, 1.013],
  [0.405, 1.033], [0.35, 1.044], [0.28, 1.0515], [0.2, 1.055], [0.1, 1.058], [0, 1.059],
]);
/** 前圍插進引擎蓋的地方，一條黑膠條（右半邊）。 */
const SCUTTLE: readonly Uv[] = [[0, 0.531], [0.09, 0.533], [0.18, 0.5365], [0.27, 0.5415], [0.34, 0.5455], [0.4, 0.5445], [0.45, 0.5385], [0.49, 0.5285], [0.522, 0.519]];
/** 雨刷（只有一支，右駕車往右倒）：轉軸、桿子抓住雨刷片的地方、雨刷片的兩端。 */
const WIPER: Readonly<Record<'pivot' | 'clip' | 'low' | 'high', Uv>> = { pivot: [0.004, 0.586], clip: [0.22, 0.832], low: [0.152, 0.717], high: [0.289, 0.935] };

function createFront(detail: VehicleDetail, panel: Sheet): Pieces {
  const place = onSheet(panel);
  const body = new Bodywork(place, panel, detail);
  const high = detail === 'high';
  fitGlass(body, insetLoops(smoothLoop(WINDSCREEN, detail, place)), 'screen');
  const scuttle = [...SCUTTLE.slice(1).map(([u, v]): Uv => [-u, v]).reverse(), ...SCUTTLE];
  body.add('trim', moulding(detail, place, scuttle, 0.013, 0.007));
  const { pivot, clip, low, high: tip } = WIPER;
  const middle: Uv = [mix(low[0], tip[0], 0.5), mix(low[1], tip[1], 0.5)];
  body.add('chrome', tube([place(...pivot, 0.024), place(mix(pivot[0], clip[0], 0.5), mix(pivot[1], clip[1], 0.5), 0.034), place(...clip, 0.018)], 0.0045, high ? 5 : 3));
  body.add('chrome', tube([place(...low, 0.008), place(...middle, 0.012), place(...tip, 0.008)], 0.0036, high ? 4 : 3));
  if (high) {
    body.add('chrome', createPad(place, disc(...pivot, 0.013, 0.013, 10), 0, 0.03, 0.004));
  }
  return [...body.finish(), ...createBlinkers(detail)];
}

const DOOR_PANE = [[-0.327, 0.938, 0.018], [0.007, 0.938, 0.018], [0.021, 1.333, 0.018], [-0.318, 1.335, 0.022]] as const;
const DOOR_VENT = [[-0.556, 0.937, 0.024], [-0.35, 0.937, 0.016], [-0.338, 1.313, 0.012], [-0.381, 1.313, 0.012]] as const;
/** 門框的上緣與後緣：從 A 柱的上端往後、在後上角轉彎、沿著鉸鏈直直地下來。 */
const DOOR_SEAM: Outline = [
  [-0.392, 1.316], [-0.36, 1.341], [-0.32, 1.358], [-0.273, 1.368], [-0.18, 1.374], [-0.08, 1.376], [0.015, 1.374], [0.048, 1.364], [0.067, 1.345], [0.077, 1.315], [0.084, 1.24], [0.088, 1.1], [0.09, 0.9], [0.09, 0.7], [0.088, 0.5],
  [0.086, 0.318],
];
/** 門底的縫。 */
const DOOR_FOOT: Outline = [[0.089, 0.318], [-0.644, 0.318]];
/** 車門前緣的縫只到這個高度，再上去由門框的上緣接手。 */
const DOOR_TOP_YM = 1.3;

function createSide(detail: VehicleDetail, { side: panel, doorEdge }: TrikePanels): Pieces {
  const place = onSheet(panel);
  const body = new Bodywork(place, panel, detail);
  const high = detail === 'high';
  seam(body, [...sparse(DOOR_SEAM, detail)]);
  seam(body, DOOR_FOOT);
  const front = doorEdge.filter(({ at }) => at.y < DOOR_TOP_YM);
  body.add('trim', swept(front, [[0.002, -0.0035], [0.002, 0.0035]]));
  // 船頭的肩膀比車門窄一點：兩片之間的階梯用黑色封起來，看起來就是門縫的底。
  const step = front.filter(({ at }) => at.y < 0.9).map(({ at }) => at);
  const shoulder = step.map(({ y }): Point3 => [cheekAt(y, DOOR_ZM).x - 0.004, y, DOOR_ZM - 0.002]);
  body.add('trim', sheet([step.map(({ x, y }): Point3 => [x, y, DOOR_ZM]), shoulder], [0.3, 0, -1]));
  // 最上面門縫往後斜、接上 A 柱，船頭還是直的：中間的三角形也封起來。
  body.add('trim', sheet([step.slice(-2).map((at) => at.toArray()), shoulder.slice(-2)], [1, 0, 0]));
  fitGlass(body, cornered(DOOR_PANE, detail), 'pane');
  fitGlass(body, cornered(DOOR_VENT, detail), 'vent');
  // 腰上的黑飾條（上下鑲亮邊），前端接著門把。
  const belt = steps(-0.487, 0.066, 4).map((z): Uv => [z, 0.8185]);
  body.add('chrome', moulding(detail, place, belt, 0.019, 0.005)).add('trim', ribbon(place, belt, 0.011, 0.0065));
  body.add('chrome', createPad(place, tab(-0.545, 0.814, 0.036, 0.0125, 0.008, detail), 0, 0.012, 0.004));
  body.add('chrome', tube([place(-0.52, 0.814, 0.008), place(-0.53, 0.814, 0.034), place(-0.59, 0.812, 0.036)], 0.007, high ? 6 : 3));
  for (const v of [1.22, 0.42]) {
    body.add('paint', createPad(place, tab(0.092, v, 0.016, 0.02, 0.005, detail), 0, 0.014, 0.004));
  }
  // 車頂的鈑金在後柱上收成一片蓋板，兩顆螺絲。
  seam(body, [[0.09, 1.3225], [0.168, 1.3225]], 0.004);
  if (high) {
    for (const u of [0.115, 0.15]) {
      body.add('trim', createPad(place, disc(u, 1.342, 0.0045, 0.0045, 6), 0, 0.003, 0.001));
    }
  }
  return body.finish();
}

/** 後牆：外圈先凹下去一道，中間一大片再沖出來，上面有橫肋與一扇窗。真車有三道肋，下面兩道藏在菜箱後面，不做。 */
const BACK = {
  moat: [[-0.512, 0.846, 0.03], [0.512, 0.846, 0.03], [0.478, 1.408, 0.075], [-0.478, 1.408, 0.075]],
  field: [[-0.498, 0.858, 0.04], [0.498, 0.858, 0.04], [0.445, 1.38, 0.06], [-0.445, 1.38, 0.06]],
  ribYM: 1.058,
  window: [-0.364, 0.364, 1.106, 1.342],
} as const;

/** 沖出來（或凹進去）的一塊，底下是另外一片，還可以再加工。 */
function stamped(body: Bodywork, floor: Sheet, outline: Outline, lipM: number, proudM: number): Bodywork {
  body.press(outline, lipM, proudM, 'paint', null);
  return new Bodywork((u, v, outM) => body.place(u, v, outM + proudM), lifted(cut(floor, outline).inside, proudM), body.detail);
}

function createBack(detail: VehicleDetail, panel: Sheet): Pieces {
  const wall = new Bodywork(onSheet(panel), panel, detail);
  const window = insetLoops(roundedBox(...BACK.window, 0.05, detail === 'high' ? 4 : 1));
  if (detail === 'low') {
    fitGlass(wall.press(rounded(BACK.field, 1), 0.02, 0.012), window, 'back');
    return wall.finish();
  }
  const moat = stamped(wall, panel, rounded(BACK.moat, 4), 0.012, -0.008);
  const floor = lifted(panel, -0.008);
  const field = stamped(moat, floor, rounded(BACK.field, 4), 0.016, 0.018);
  field.press(roundedBox(-0.425, 0.425, BACK.ribYM - 0.017, BACK.ribYM + 0.017, 0.015, 2), 0.011, 0.008);
  fitGlass(field, window, 'back');
  return [...wall.finish(), ...moat.finish(), ...field.finish()];
}

export function createTrikeCab(detail: VehicleDetail): Pieces {
  const panels = createTrikePanels(detail);
  const mirrored = (pieces: Pieces): Pieces => pieces.map(([part, geometry]) => [part, bothSides(geometry)]);
  return [
    ...mirrored([...createNose(detail, panels.nose), ['paint', sheetGeometry(panels.arm)], ...createSide(detail, panels)]),
    ...createFront(detail, panels.front),
    ...createBack(detail, panels.back),
    ['paint', sheetGeometry(panels.roof)],
  ];
}
