// 圓頂小車的車身：鈑金（carBubbleSkin.ts）開窗、挖輪拱、描上門縫，再裝上從鈑金長出來的東西——窗框、車頂膠條、燈、進氣孔、百葉。
// 所有輪廓都是照片上量的點落在曲面上的座標：車頭、車尾是 (x, 斜斜的 v)，右側是 (z, 高度)；左側鏡射。
import { Vector3, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { flipped, frame, insetLoops, ribbon, seam, slot, smoothLoop, sparse, swept, symmetric, type Loops, type Rings } from './carBubbleKit';
import { createHeadlamp, lampPanel, lens } from './carBubbleLamps';
import { createBubblePanels, onSheet } from './carBubbleSkin';
import { steps } from './carFittings';
import { bothSides, type Place } from './carModelKit';
import { mix, moulding, offsetPath, outwardAt, sheet, tube, type Uv } from './carSurferKit';
import type { Point3 } from './facetBuilder';
import { Bodywork, cornerOn, createLip, createPad, cut, disc, inset, rounded, roundedBox, sheetGeometry, tab, type Outline, type Pieces, type Sheet } from './vanSheet';

/** 黑膠條中間嵌一條亮條、四周只有一圈亮框，以及車門窗四周鼓起來的烤漆框。 */
const FRAMES = {
  insert: [[0.0075, 0.006, 'trim'], [0.011, 0.008, 'chrome'], [0.0145, 0, 'chrome']],
  bright: [[0.003, 0.006, 'chrome'], [0.012, 0, 'chrome']],
  door: [[-0.02, 0.009, 'paint'], [-0.004, 0.009, 'paint'], [0.002, 0, 'paint']],
} as const satisfies Record<string, Rings>;

/** 一扇窗：框的裡面切一個洞，膠條斜斜地收下去，玻璃陷在底。 */
function fitWindow(body: Bodywork, outline: Outline, look: keyof typeof FRAMES, rubberM: number): void {
  const rings: Rings = FRAMES[look];
  const edgeM = rings.at(-1)?.[0] ?? 0;
  if (body.detail === 'high') {
    body.press(inset(outline, edgeM), rubberM, -0.007, 'trim', 'glass');
    frame(body, insetLoops(outline), [look === 'door' ? -0.03 : 0, 0], rings);
    return;
  }
  body.lay(look === 'door' ? outline : inset(outline, -0.002), 'trim', 0.003).lay(inset(outline, edgeM + rubberM), 'glass', 0.006);
  if (look !== 'door') {
    body.add('chrome', createLip(body.place, inset(outline, 0.004), inset(outline, 0.014), 0.007, 0.007));
  }
}

/** 引擎蓋（車頭那片蓋子，像一張笑臉）、擋風玻璃、頭燈座的外框：右半邊。 */
const LID: Outline = symmetric([
  [0, -0.553], [0.1, -0.541], [0.181, -0.504], [0.256, -0.434], [0.319, -0.33], [0.356, -0.238], [0.372, -0.14], [0.361, -0.06], [0.318, 0.002], [0.25, 0.017], [0.12, 0.007], [0, 0.001],
]);
const WINDSCREEN: Outline = symmetric([
  [0, 0.321], [0.15, 0.315], [0.3, 0.31], [0.4, 0.319], [0.475, 0.344], [0.52, 0.392], [0.535, 0.45], [0.522, 0.523], [0.498, 0.615], [0.479, 0.71], [0.457, 0.764], [0.415, 0.783],
  [0.33, 0.78], [0.18, 0.791], [0, 0.805],
]);
/** 後窗四周是一圈寬寬的黑膠條：外圈順著車頂的膠條下來、繞過窗底，內圈是玻璃。兩圈的點一一對應。 */
const REAR_BAND: Outline = symmetric([
  [0, 0.04], [0.14, 0.04], [0.25, 0.043], [0.325, 0.056], [0.369, 0.086], [0.394, 0.132], [0.408, 0.195], [0.414, 0.27], [0.416, 0.35], [0.412, 0.42], [0.33, 0.4405], [0.2, 0.448], [0, 0.4525],
]);
const REAR_GLASS: Outline = symmetric([
  [0, 0.076], [0.13, 0.077], [0.22, 0.081], [0.28, 0.094], [0.317, 0.119], [0.336, 0.155], [0.347, 0.21], [0.356, 0.28], [0.364, 0.35], [0.366, 0.411], [0.3, 0.4325], [0.18, 0.4395], [0, 0.4435],
]);
/** 後窗的玻璃比鈑金平：越往兩側陷得越深。 */
const rearGlassM = (u: number): number => 0.007 + 0.2 * u ** 2;
const ENGINE_LID: Outline = symmetric([
  [0, -0.535], [0.18, -0.532], [0.3, -0.526], [0.335, -0.505], [0.372, -0.44], [0.4, -0.365], [0.415, -0.285], [0.409, -0.215], [0.375, -0.15], [0.32, -0.112], [0.25, -0.098], [0.12, -0.0955], [0, -0.095],
]);
const QUARTER_WINDOW: Outline = [
  [0.555, 1.177], [0.66, 1.158], [0.76, 1.12], [0.845, 1.066], [0.91, 0.995], [0.941, 0.92], [0.925, 0.87], [0.87, 0.859], [0.77, 0.866], [0.6, 0.874], [0.49, 0.883], [0.437, 0.918], [0.431, 0.975], [0.455, 1.045], [0.478, 1.115], [0.507, 1.16],
];
const DOOR_WINDOW = [[-0.352, 0.912, 0.035], [0.3, 0.892, 0.06], [0.392, 1.204, 0.06], [-0.165, 1.222, 0.045]] as const;
/** 尾燈：上緣斜斜的、下面是半圓。 */
const TAIL_LAMP = [[0.434, 0.057, 0.014], [0.36, 0.032, 0.02], [0.346, -0.138, 0.036], [0.432, -0.138, 0.036]] as const;
const INDICATOR = { at: [0.338, -0.496], radiusM: 0.037 } as const;

/** 門縫：前面從窗角彎下來、沿著前輪拱的後緣；後面順著鉸鏈。 */
const DOOR_FRONT: Outline = [[-0.39, 0.892], [-0.43, 0.862], [-0.51, 0.803], [-0.578, 0.738], [-0.612, 0.66], [-0.62, 0.55], [-0.617, 0.45], [-0.612, 0.336]];
const DOOR_REAR: Outline = [[0.325, 0.866], [0.3, 0.83], [0.285, 0.77], [0.275, 0.7], [0.272, 0.62], [0.28, 0.54], [0.288, 0.46], [0.29, 0.336]];

/** 輪拱（右側，由前往後），兩端伸到鈑金的下緣以下；lipM 是翻出來的邊多寬、多高。 */
export const ARCHES = [
  {
    path: [[-1.153, 0.335], [-1.147, 0.39], [-1.125, 0.45], [-1.08, 0.516], [-1.01, 0.575], [-0.93, 0.602], [-0.85, 0.604], [-0.775, 0.588], [-0.712, 0.55], [-0.665, 0.488], [-0.644, 0.41], [-0.64, 0.27]],
    lipM: [0.012, 0.004],
  },
  {
    path: [[0.633, 0.255], [0.64, 0.375], [0.675, 0.45], [0.73, 0.505], [0.8, 0.543], [0.88, 0.56], [0.955, 0.558], [1.03, 0.535], [1.1, 0.48], [1.145, 0.4], [1.163, 0.31], [1.167, 0.258]],
    lipM: [0.024, 0.012],
  },
] as const satisfies readonly { path: Outline; lipM: Uv }[];

type Panels = ReturnType<typeof createBubblePanels>;

function createFront(detail: VehicleDetail, panel: Sheet): Pieces {
  const place = onSheet('front', panel);
  const lampRight = lampPanel(place, detail);
  const body = new Bodywork(place, [lampRight, flipped(lampRight)].reduce((left, outline) => cut(left, outline).outside, panel), detail);
  body.gap(smoothLoop(LID, detail), 0.006);
  for (const side of [-1, 1]) {
    // 鼻子與葉子板之間的縫、方向燈。
    seam(body, [[side * 0.263, -0.447], [side * 0.277, -0.532], [side * 0.296, -0.622]], 0.004);
    const { at: [u, v], radiusM } = INDICATOR;
    lens(body, (inM) => disc(side * u, v, radiusM - inM, radiusM - inM, detail === 'high' ? 14 : 8), radiusM, 'chrome', 'indicator', 0.005, 0.02);
  }
  // 引擎蓋前面的一排直孔：中間的高、兩邊的矮。
  const slots = detail === 'high' ? 10 : 5;
  for (const u of steps(-0.085, 0.085, slots - 1)) {
    const halfM = 0.036 - 1.6 * u ** 2;
    slot(body, [u, -0.4605 - halfM], [u, -0.4605 + halfM], 0.0095);
  }
  // 擋風玻璃前面的通風蓋（只看得到兩側與前緣的縫）與噴水嘴。
  seam(body, [[-0.114, 0.262], [-0.107, 0.205], [-0.09, 0.193], [0.09, 0.193], [0.107, 0.205], [0.114, 0.262]], 0.004);
  body.add('trim', createPad(place, disc(0, 0.163, 0.008, 0.008, 6), 0, 0.007, 0.003));
  fitWindow(body, smoothLoop(WINDSCREEN, detail, place), 'insert', 0.008);
  const lamp = createHeadlamp(place, lampRight, detail).map(([part, geometry]): Pieces[number] => [part, bothSides(geometry)]);
  return [...body.finish(), ...lamp];
}

function createRear(detail: VehicleDetail, panel: Sheet): Pieces {
  const place = onSheet('rear', panel);
  // 後窗：從車頂的膠條往裡，寬寬的黑膠條有兩道稜，玻璃陷在底。0 是膠條的外圈、1 是玻璃的邊。
  const bandAt: Loops = (share) => REAR_BAND.map(([u, v], index) => [mix(u, REAR_GLASS[index]?.[0] ?? u, share), mix(v, REAR_GLASS[index]?.[1] ?? v, share)]);
  const ridge = 0.62;
  const { inside, outside } = cut(panel, bandAt(ridge));
  const body = new Bodywork(place, outside, detail);
  const high = detail === 'high';
  body.gap(smoothLoop(ENGINE_LID, detail), 0.007);
  // 引擎蓋上的兩排百葉，中間壓一條黑飾板（上下兩道亮邊）；上面是有鎖的加油蓋。
  for (const u of steps(-0.2, 0.2, high ? 19 : 11)) {
    slot(body, [u, -0.262], [u, -0.16], 0.0105);
    slot(body, [u, -0.392], [u, -0.292], 0.0105);
  }
  const bar = steps(-0.21, 0.21, high ? 8 : 4).map((u): Uv => [u, -0.277]);
  body.add('chrome', moulding(detail, place, bar, 0.032, 0.007)).add('trim', ribbon(place, bar, 0.019, 0.0085));
  // 後牌燈：壓在下排百葉上的一塊鑄件。
  body.add('chrome', createPad(place, roundedBox(-0.05, 0.05, -0.372, -0.337, 0.01, high ? 2 : 1), 0, 0.034, 0.011));
  body.gap(roundedBox(-0.067, 0.067, -0.074, 0.026, 0.016, high ? 3 : 1), 0.005);
  body.add('chrome', createPad(place, disc(0, -0.049, 0.012, 0.012, 10), 0, 0.005, 0.003));
  for (const side of [-1, 1]) {
    // 先縮小再修圓：每一圈的圓角都不會打結。
    const lampAt: Loops = (inM) => rounded(inset(TAIL_LAMP.map(([u, v]) => [side * u, v]), inM).map(([u, v], index) => [u, v, Math.max((TAIL_LAMP[index]?.[2] ?? 0) - inM, 0.005)]), high ? 4 : 2);
    lens(body, lampAt, 0.04, 'chrome', 'taillight', 0.007, 0.03);
    // 保險桿上方的反光片；引擎蓋外露的兩條鉸鏈。
    const [reflectorU, reflectorV] = [side * 0.462, -0.4];
    body.add('chrome', createPad(place, disc(reflectorU, reflectorV, 0.027, 0.027, high ? 14 : 6), 0, 0.007, 0.003));
    body.add('taillight', createPad(place, disc(reflectorU, reflectorV, 0.023, 0.023, high ? 14 : 6), 0.006, 0.012, 0.008));
    body.add('paint', createPad(place, tab(side * 0.208, -0.1, 0.0125, 0.037, 0.006, detail), 0, 0.013, 0.004));
  }
  frame(body, bandAt, [0, 0.004], [...(high ? [[0.42, 0.007, 'trim'], [0.52, 0.003, 'trim']] as const : []), [ridge, 0.006, 'trim']]);
  const slope = [bandAt(ridge).map(([u, v]) => place(u, v, 0.006)), REAR_GLASS.map(([u, v]) => place(u, v, -rearGlassM(u)))];
  body.add('trim', sheet(slope.map((loop) => [...loop, ...loop.slice(0, 1)]), outwardAt(place, [0, 0.04])));
  body.add('glass', cut(inside, REAR_GLASS).inside.map((corner) => ({ ...corner, at: corner.at.clone().addScaledVector(corner.normal, -rearGlassM(corner.u)) })));
  return body.finish();
}

/** 後葉子板上的進氣孔：斜斜的一排長孔 [上端, 下端]，越往後越長。 */
const INTAKE_SLOTS: readonly (readonly [Uv, Uv])[] = [
  [[0.91, 0.797], [0.937, 0.762]], [[0.926, 0.81], [0.96, 0.76]], [[0.938, 0.821], [0.982, 0.758]], [[0.949, 0.833], [1.004, 0.755]], [[0.959, 0.846], [1.025, 0.751]], [[0.967, 0.859], [1.049, 0.745]],
  [[0.973, 0.875], [1.072, 0.739]], [[0.978, 0.893], [1.094, 0.734]], [[0.982, 0.911], [1.114, 0.731]], [[0.99, 0.924], [1.131, 0.735]],
];
/** 長孔後面與下面的黑色導風框，從上面的尖端繞過後下角到前面的尖端：外緣與內緣，兩端收成一點。 */
const INTAKE_FRAME = {
  outer: [[1.004, 0.938], [1.019, 0.919], [1.068, 0.848], [1.116, 0.776], [1.168, 0.72], [1.182, 0.704], [1.174, 0.694], [1.115, 0.705], [1.019, 0.724], [0.928, 0.743]],
  inner: [[1.004, 0.937], [1.006, 0.92], [1.053, 0.85], [1.1, 0.784], [1.135, 0.738], [1.142, 0.728], [1.134, 0.721], [1.1, 0.725], [1.019, 0.74], [0.929, 0.744]],
} as const satisfies Record<string, Outline>;

function createSide(detail: VehicleDetail, panel: Sheet): Pieces {
  const place = onSheet('side', panel);
  // 輪拱是凸的，一片一片切掉；下緣伸到鈑金外面，不會留下邊。
  const open = ARCHES.reduce((left, { path, lipM }) => cut(left, inset(path, -0.7 * lipM[0]).filter((_, index) => index % 2 === 0 || index === path.length - 1)).outside, panel);
  const body = new Bodywork(place, open, detail);
  seam(body, DOOR_FRONT);
  seam(body, DOOR_REAR);
  for (const { path, lipM } of ARCHES) {
    body.add('paint', createArchLip(detail, place, path, lipM));
  }
  for (const [from, to] of detail === 'high' ? INTAKE_SLOTS : INTAKE_SLOTS.filter((_, index) => index % 2 === 1)) {
    // 深色的孔，裡面看得到一條濾網。
    slot(body, from, to, 0.0125);
    slot(body, from, to, 0.0045, 'chrome', 0.0035);
  }
  const outer = sparse<Uv>(INTAKE_FRAME.outer, detail);
  const inner = sparse<Uv>(INTAKE_FRAME.inner, detail);
  const rim = (share: number, proudM: number): Point3[] => outer.map(([u, v], index) => place(mix(u, inner[index]?.[0] ?? u, share), mix(v, inner[index]?.[1] ?? v, share), proudM));
  const under = new Vector3(...(rim(0.5, 0)[0] ?? [0, 0, 0]));
  body.add('trim', sheet([rim(0, 0), rim(0.3, 0.014), ...(detail === 'high' ? [rim(0.8, 0.011)] : []), rim(1, 0)], (at) => at.clone().sub(under).toArray()));
  // 葉子板側面的小方向燈；門把：前端一個圓座，把手往後伸；車門後緣外露的兩個鉸鏈（門從前面開）。
  lens(body, (inM) => disc(-1.184, 0.608, 0.021 - inM, 0.021 - inM, detail === 'high' ? 9 : 6), 0.021, 'chrome', 'indicator', 0.003, 0.014);
  const lever = [[-0.422, 0.004], [-0.418, 0.021], [-0.34, 0.025], [-0.326, 0.016]] as const;
  body.add('chrome', createPad(place, disc(-0.421, 0.869, 0.015, 0.013, detail === 'high' ? 8 : 5), 0, 0.011, 0.003), tube(lever.map(([u, proudM]) => place(u, 0.868, proudM)), 0.0062, detail === 'high' ? 5 : 3));
  for (const [u, v] of [[0.284, 0.79], [0.281, 0.425]] as const) {
    body.add('paint', createPad(place, tab(u, v, 0.009, 0.026, 0.004, detail), 0, 0.012, 0.004));
  }
  fitWindow(body, smoothLoop(QUARTER_WINDOW, detail, place), 'bright', 0.012);
  fitWindow(body, rounded(DOOR_WINDOW, detail === 'high' ? 3 : 1), 'door', 0.012);
  // 左右拉的車窗：前面三分之一是固定的，中間一根直框。
  const divider: Uv[] = steps(0, 1, 3).map((t) => [-0.122 + 0.147 * t, 0.905 + 0.305 * t]);
  for (const [asideM, look] of [[0, 'trim'], [-0.009, 'chrome']] as const) {
    body.add(look, ribbon(place, offsetPath(divider, asideM, false), 0.01, -0.004));
  }
  return body.finish();
}

/** 輪拱翻出來的邊，再往裡折進去。 */
function createArchLip(detail: VehicleDetail, place: Place, path: Outline, [wideM, proudM]: Uv): BufferGeometry {
  // 路徑由前往後走，左邊（正的偏移）是輪拱外面。
  const row = (asideM: number, outM: number): Point3[] => offsetPath(path, asideM, false).map(([u, v]) => place(u, v, outM));
  return sheet([row(wideM, 0), ...(detail === 'high' ? [row(0.55 * wideM, proudM)] : []), row(0, proudM), row(-0.002, -0.022)], outwardAt(place, path[5] ?? [0, 0]));
}

/** 車頂是另外一片，邊上包著黑膠條（右半圈）：從擋風玻璃上面的中線往外、在角上轉彎，沿著車頂往後，再繞過後窗的外側到窗底的中線。 */
const ROOF_EDGE = {
  front: [[0, 0.886], [0.12, 0.882], [0.247, 0.873], [0.33, 0.872], [0.395, 0.89]],
  side: [
    [-0.105, 1.279], [0.07, 1.278], [0.264, 1.265], [0.433, 1.25], [0.572, 1.231], [0.684, 1.204], [0.772, 1.171], [0.836, 1.139], [0.89, 1.103], [0.94, 1.064], [0.986, 1.023], [1.028, 0.982],
  ],
  rear: [[0.402, 0.158], [0.387, 0.112], [0.356, 0.075], [0.31, 0.053], [0.25, 0.043], [0.14, 0.04], [0, 0.04]],
} as const satisfies Record<string, Outline>;

function createRoofBead(detail: VehicleDetail, panels: Panels): BufferGeometry {
  const stations = (['front', 'side', 'rear'] as const).flatMap((id) => {
    const place = onSheet(id, panels[id]);
    return ROOF_EDGE[id].map(([u, v]) => cornerOn(place, u, v));
  });
  return bothSides(swept(sparse(stations, detail), [[-0.002, -0.0115], [0.0095, 0], [-0.002, 0.0115]]));
}

/** 車身（不含保險桿、後視鏡那些另外裝上去的）：依材質分區的一塊一塊。 */
export function createBubbleBody(detail: VehicleDetail): Pieces {
  const panels = createBubblePanels(detail);
  return [
    ...createFront(detail, panels.front),
    ['paint', sheetGeometry(panels.roof)],
    ...createRear(detail, panels.rear),
    ...createSide(detail, panels.side).map(([part, geometry]): Pieces[number] => [part, bothSides(geometry)]),
    ['trim', createRoofBead(detail, panels)],
  ];
}
