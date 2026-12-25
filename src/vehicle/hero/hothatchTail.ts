// 三門掀背車的車尾：無框的後擋玻璃、尾門與車牌的淺盆、包著車角的尾燈、保險桿與下擾流、車頂尾翼。右半邊。
import type { Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import { lamp, LINING_DEPTH_M, type LampCell } from './fittings';
import { dishFold, dishLowFold, hothatchDishField, hothatchHeelField, PANEL } from './hothatchAddons';
import { apron } from './hothatchParts';
import { FRAME_M, GAP_M, HATCH_WRAP, TAIL_WALL, TAIL_WRAP, type HothatchLines } from './hothatchPanels';
import { hothatchField } from './hothatchShape';
import { Skin, type FlatKnot } from './panels';
import { blob, boxField, section, sweep, type SectionPoint, type Station } from './parts';
import { REAR_VIEW, SIDE_VIEW, softMax, TOP_VIEW, type Field } from './surface';

/** 後擋玻璃比車身高出多少；尾翼底下那一段黑釉到哪裡。 */
const GLASS_PROUD_M = 0.008;
const BAND_REAR_Z_M = 1.49;

/**
 * 尾燈（沿著車角的圖表）：整片紅，中間一個框，外面琥珀色、裡面是倒車燈；紅的往兩邊多畫一點，由車身的開口去切。
 * 燈罩本身就是有顏色的，離車身表面很近、裡面的稜很淺：太深的話斜著看邊上會多一圈黑。
 */
const LAMP_U = { inner: 0.555, clear: 0.586, amber: 0.6355, end: 0.792, outer: 0.83 } as const;
const LAMP_Y = { low: 0.64, row: 0.7195, rowTop: 0.782, top: 0.968 } as const;
const LAMP_RIM_M = 0.003;
const LAMP_PRISMS = { depthM: 0.0045, pitchM: 0.008, reliefM: 0.0008 } as const;
/** 遠看的車的淺盆。 */
const DISH_GRAIN = { edgeM: 0.04, finestM: 0.008 } as const;
/** 車牌那塊面板的邊不退縫：它那一圈縫只有車門的一半寬。 */
const PLATE_PANEL_GAP_M = 0;

export function buildHothatchTail(skin: Skin, lines: HothatchLines, body: Buckets<HeroPart>): void {
  const paint = body.of('paint');
  const dark = body.of('dark');
  buildGlass(skin, lines, body);

  // 尾門：車牌那塊面板是自己一片，邊上有一圈縫。
  const corner = [PANEL.halfM(PANEL.lowYM), PANEL.lowYM] as const;
  const shoulder = [0.32, PANEL.topYM(0.32)] as const;
  const [middleTop, middleLow] = [
    [0, PANEL.topYM(0)],
    [0, PANEL.lowYM],
  ] as const;
  const ring = skin.loop(
    [
      skin.trace(REAR_VIEW, [middleLow, corner]),
      skin.trace(REAR_VIEW, [corner, [PANEL.halfM(0.76), 0.76], shoulder]),
      skin.trace(REAR_VIEW, [shoulder, [0.16, PANEL.topYM(0.16)], middleTop]),
      skin.trace(REAR_VIEW, [middleTop, middleLow]),
    ],
    [0, 0.035, 0.045, 0],
  );
  skin.panel(paint, dark, HATCH_WRAP, lines.hatch, [{ loop: ring, edge: 'gap' }], GAP_M);
  // 遠看也要切得夠細：太粗的話，中線那一條會從盆邊直接跨到盆底，蓋住車牌。
  const dish = new Skin(hothatchDishField, skin.fine ? skin.grain : { ...skin.grain, ...DISH_GRAIN });
  const folds = [
    ...[1.12, 1, 0.88, 0.6, 0.3, 0, -0.3].map(dishFold),
    ...(skin.fine ? [1.1, 0.85, 0.6, 0.3, 0, -0.3].map(dishLowFold) : []),
  ].map((knots) => dish.trace(REAR_VIEW, knots));
  dish.panel(paint, dark, REAR_VIEW, ring, [], PLATE_PANEL_GAP_M, folds);

  buildLamp(skin, lines, body);
  skin.panel(paint, dark, TAIL_WRAP, lines.rearBumper, [], GAP_M);
  buildHeel(new Skin(hothatchHeelField, skin.grain), lines, body);
  buildWing(skin, body);
}

function buildLamp(skin: Skin, { tailLamp }: HothatchLines, body: Buckets<HeroPart>): void {
  const { inner, clear, amber, end, outer } = LAMP_U;
  const { low, row, rowTop, top } = LAMP_Y;
  const rim = LAMP_RIM_M;
  const [left, right, bottom, over] = [clear - rim, end + rim, row - rim, rowTop + rim];
  // 框和頭燈的面罩同一種灰：用倒車燈的材質的話，倒車時整個框會跟著亮。
  const box: readonly LampCell[] = [
    { part: 'reverseLight', across: [clear, amber - rim], up: [row, rowTop] },
    { part: 'indicator', across: [amber, end], up: [row, rowTop] },
    { part: 'headliner', across: [left, right], up: [bottom, row] },
    { part: 'headliner', across: [left, right], up: [rowTop, over] },
    { part: 'headliner', across: [left, clear], up: [row, rowTop] },
    { part: 'headliner', across: [amber - rim, amber], up: [row, rowTop] },
    { part: 'headliner', across: [end, right], up: [row, rowTop] },
  ];
  if (!skin.fine) {
    // 遠看是平的，紅的照開口切：長方形的格子會從切得粗的鈑金裡穿出來。
    const hole = skin.rect(TAIL_WALL, [left, right], [bottom, over], 0);
    skin.fill(body.of('taillight'), TAIL_WALL, tailLamp, [hole], 0, 0.004);
    for (const { part, across, up } of box) {
      skin.fill(body.of(part), TAIL_WALL, skin.rect(TAIL_WALL, across, up, 0), [], 0, 0.004);
    }
    return;
  }
  const red = (across: FlatKnot, up: FlatKnot): LampCell => ({ part: 'taillight', across, up });
  const cells = [
    ...box,
    red([inner, outer], [over, top]),
    red([inner, outer], [low, bottom]),
    red([inner, left], [bottom, over]),
    red([right, outer], [bottom, over]),
  ];
  lamp(skin, body, TAIL_WALL, tailLamp, cells, LAMP_PRISMS);
}

/** 後擋玻璃：沒有外框，整片浮在車身上，邊上一圈黑釉和玻璃一樣亮。 */
function buildGlass(skin: Skin, { hatchGlass }: HothatchLines, body: Buckets<HeroPart>): void {
  const pane = new Skin((x, y, z) => hothatchField(x, y, z) - GLASS_PROUD_M, skin.grain);
  const gloss = body.of('gloss');
  const frame = FRAME_M.hatch;
  pane.border(gloss, hatchGlass, [
    [frame, 0.003, -60],
    [frame, 0, 0],
    [0.004, 0, 0],
    [0.002, 0.002, 60],
    [0.002, GLASS_PROUD_M + 0.01, 90],
  ]);
  pane.border(body.of('trim'), hatchGlass, [
    [frame, LINING_DEPTH_M + GLASS_PROUD_M, -90],
    [frame, 0.003, -90],
  ]);
  const band = pane.loop(
    [
      pane.trace(TOP_VIEW, [
        [0, 1.235],
        [0.545, 1.235],
      ]),
      pane.trace(TOP_VIEW, [
        [0.545, 1.235],
        [0.612, BAND_REAR_Z_M - 0.05],
      ]),
      pane.trace(TOP_VIEW, [
        [0.612, BAND_REAR_Z_M - 0.05],
        [0.3, BAND_REAR_Z_M - 0.012],
        [0, BAND_REAR_Z_M],
      ]),
      pane.trace(TOP_VIEW, [
        [0, BAND_REAR_Z_M],
        [0, 1.235],
      ]),
    ],
    0,
  );
  pane.fill(gloss, TOP_VIEW, band, [], 0, 0.0005);
  pane.fill(body.of('glass'), TOP_VIEW, hatchGlass, [], frame - 0.003, 0.003);
  // B 柱以後的玻璃是深色的：從外面看才有這一層。
  pane.fill(body.of('smoke'), TOP_VIEW, hatchGlass, [], frame - 0.003, 0.006);
}

/** 後下擾流：中間高起來一段，露出排氣管。 */
function buildHeel(skin: Skin, { heel }: HothatchLines, body: Buckets<HeroPart>): void {
  const top = heel[0]!;
  const middle = heel.at(-1)!;
  const corner = skin.spot(SIDE_VIEW, 1.727, 0.23);
  const low = skin.spot(REAR_VIEW, 0, 0.319);
  const notch = [
    [0.475, 0.268],
    [0.4, 0.3155],
  ].map(([x, y]) => skin.spot(REAR_VIEW, x!, y!));
  const outline = skin.loop(
    [
      heel,
      skin.trace(SIDE_VIEW, [top, corner]),
      skin.trace(TAIL_WRAP, [
        corner,
        skin.spot(SIDE_VIEW, 1.83, 0.249),
        skin.spot(REAR_VIEW, 0.66, 0.262),
        notch[0]!,
      ]),
      skin.trace(REAR_VIEW, notch),
      skin.trace(REAR_VIEW, [notch[1]!, low]),
      skin.trace(REAR_VIEW, [low, middle]),
    ],
    [0, 0, 0.004, 0.03, 0.03, 0],
  );
  apron(skin, body.of('paint'), TAIL_WRAP, outline, 0.03);
}

/**
 * 車頂尾翼的一站：中線右邊 x、上表面的高度、前後緣的 z、前後緣的厚度；最後面幾站往下折成兩端的三角形翼板。
 */
type WingStation = readonly [
  x: number,
  topY: number,
  frontZ: number,
  rearZ: number,
  frontM: number,
  rearM: number,
];
const WING: readonly WingStation[] = [
  [0, 1.3435, 1.2125, 1.602, 0.012, 0.026],
  [0.16, 1.342, 1.2095, 1.5975, 0.012, 0.026],
  [0.3, 1.337, 1.2025, 1.5855, 0.012, 0.025],
  [0.41, 1.3305, 1.193, 1.571, 0.012, 0.024],
  [0.47, 1.325, 1.186, 1.562, 0.012, 0.023],
  [0.5, 1.317, 1.183, 1.559, 0.012, 0.021],
  [0.522, 1.302, 1.2, 1.5575, 0.012, 0.019],
  [0.5375, 1.284, 1.274, 1.54, 0.012, 0.017],
  [0.556, 1.262, 1.295, 1.503, 0.012, 0.015],
  [0.5745, 1.24, 1.319, 1.456, 0.011, 0.013],
  [0.587, 1.2255, 1.344, 1.415, 0.01, 0.011],
  [0.592, 1.2185, 1.362, 1.392, 0.009, 0.009],
];

/** 尾翼：一片薄翼從車頂順著往後，兩端往下折；底下兩隻腳站在玻璃上，中間夾著第三煞車燈的黑條。 */
function buildWing(skin: Skin, body: Buckets<HeroPart>): void {
  const paint = body.of('paint');
  const steps = skin.fine ? 3 : 0;
  const stations = skin.fine ? WING : WING.filter((_, i) => i % 2 === 0 || i === WING.length - 1);
  // 路從中線往外、往下走；斷面的 a 固定朝車頭（翼尖才不會跟著路扭），b 朝外。
  const path = stations.map(([x, y, front, rear], i): Station => {
    const [x0, y0] = stations[Math.max(i - 1, 0)]!;
    const [x1, y1] = stations[Math.min(i + 1, stations.length - 1)]!;
    const [across, up] = i === 0 ? [1, 0] : [x1 - x0, y1 - y0];
    const long = Math.hypot(across, up);
    return { at: [x, y, (front + rear) / 2], a: [0, 0, -1], b: [-up / long, across / long, 0] };
  });
  const shapes = stations.map(([, , front, rear, frontM, rearM]): SectionPoint[] => {
    const half = (rear - front) / 2;
    const drop = 0.015 * half;
    // 翼尖很薄，後緣的圓角不能比厚度還大。
    const round = Math.min(0.0065, 0.45 * rearM);
    return section(
      [
        [-half, -drop - rearM, round],
        [half, drop - frontM, 0.003],
        [half, drop, 0.005],
        [-half, -drop, round],
      ],
      true,
      steps,
    );
  });
  sweep(paint, path, (i) => shapes[i]!, true);
  if (!skin.fine) {
    return;
  }
  const foot: Field = (x, y, z) =>
    softMax(
      softMax(Math.abs(x - 0.35) - 0.05 - 0.8 * (y - 1.255), Math.abs(z - 1.41) - 0.06, 0.012),
      Math.abs(y - 1.29) - 0.04,
      0.004,
    );
  blob(paint, foot, [0.352, 1.29, 1.41], [0.08, 0.04, 0.065], 6);
  const bar = [0.13, 0.014, 0.012] as const;
  for (const [part, y, z] of [
    ['trim', 1.277, 1.42],
    ['paint', 1.301, 1.41],
  ] as const) {
    const at: Point = [0.13, y, z];
    blob(body.of(part), boxField(at, part === 'trim' ? bar : [0.13, 0.006, 0.012], 0.003), at, bar, 3);
  }
}
