// 雙門四驅跑車的車尾：四顆圓燈、後保險桿與它的缺口、裡面的內板、車牌的凹槽、倒車燈與霧燈、底下的導流板。
import { Matrix4, Vector3 } from 'three';
import type { Bucket, Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import { lamp } from './fittings';
import {
  cutPanel,
  dish,
  oval,
  ring,
  rollEdge,
  slantChart,
  sunkRim,
} from './gtcoupeParts';
import { GAP_M, PLATE_SIDE, SLOT, TAIL_WALL, type GtcoupeLines } from './gtcoupeLines';
import { gtcoupeField } from './gtcoupeShape';
import { Skin, type FlatKnot } from './panels';
import { slab, sweep, type Station } from './parts';
import { REAR_VIEW, settle } from './surface';

/** 圓燈：外側的大、整顆紅的；內側的小，中間是琥珀色的方向燈。coreShare 是中間那顆圓頂佔半徑的幾成。 */
const ROUND_LAMPS = [
  { at: [0.6432, 0.8529, 2.1399], radiusM: 0.0955, core: 'taillight', coreShare: 0.46 },
  { at: [0.4518, 0.832, 2.183], radiusM: 0.0737, core: 'indicator', coreShare: 0.53 },
] as const;
/**
 * 燈殼的斷面 [半徑的幾成, 沉多深（公尺）]：外圈是一圈一圈很陡的稜鏡，光照不進去，顏色比中間深；
 * 黑的一道縫，中間一顆圓頂（半徑另外算）；外面罩一片鼓起來的透明燈罩。
 */
const RING: readonly FlatKnot[] = [
  [0.955, 0.003],
  [0.9, 0.015],
  [0.86, 0.007],
  [0.805, 0.019],
  [0.765, 0.011],
  [0.71, 0.023],
  [0.67, 0.015],
  [0.615, 0.027],
  [0.56, 0.036],
];
const CORE: readonly FlatKnot[] = [
  [1, 0.038],
  [1, 0.018],
  [1, 0.018],
  [0.9, 0.012],
  [0.69, 0.008],
  [0.35, 0.005],
  [0, 0.004],
];
const COVER: readonly FlatKnot[] = [
  [0.97, 0.001],
  [0.93, -0.0035],
  [0.8, -0.007],
  [0.55, -0.01],
  [0.28, -0.012],
  [0, -0.0125],
];

/** 內板比保險桿深多少；缺口的折邊要蓋到它。 */
const INNER_M = 0.035;
/** 車牌凹槽的底（z）與下緣；車牌的中心與後仰。 */
const RECESS_Z_M = 2.2;
const RECESS_LOW_M = 0.392;
const RECESS_LOW_X_M = 0.187;

export function buildGtcoupeTail(skin: Skin, lines: GtcoupeLines, body: Buckets<HeroPart>): void {
  const paint = body.of('paint');
  const dark = body.of('dark');
  const lamps = ROUND_LAMPS.map(({ at, radiusM, core, coreShare }) => {
    const { x, y, z, nx, ny, nz } = settle(gtcoupeField, at[0], at[1], at[2]);
    // 正對著法線看才是圓的。
    const view = slantChart([x - 0.4 * nx, y - 0.4 * ny, z - 0.4 * nz], [nx, ny, nz], 0.4);
    const opening = ring(skin, view, [0, 0], oval(radiusM, radiusM, 0, skin.fine ? 40 : 12));
    return { opening, axis: new Vector3(nx, ny, nz), radiusM, core, coreShare };
  });
  skin.panel(
    paint,
    dark,
    TAIL_WALL,
    lines.lampPanel,
    lamps.map(({ opening }) => ({ loop: opening, edge: 0.006 })),
    GAP_M,
  );
  for (const { opening, axis, radiusM, core, coreShare } of lamps) {
    if (!skin.fine) {
      // 平的三圈：紅（比開口大一點，斜著看邊上才沒有縫）、一道黑縫、中間那顆。
      const rim = sunkRim(opening, 0.003);
      const flat = (part: HeroPart, from: number, to: number): void =>
        dish(body.of(part), rim, axis, [
          [from, 0],
          [to, 0],
        ]);
      flat('taillight', 1.04, 0.6);
      flat('dark', 0.6, coreShare);
      flat(core, coreShare, 0);
      continue;
    }
    skin.border(body.of('dark'), opening, [
      [0.05 * radiusM, 0.012, -90],
      [0.05 * radiusM, 0.002, -90],
      [0.05 * radiusM, 0.002, 0],
      [0.0005, 0.002, 0],
      [0.0005, 0.002, 90],
      [0.0005, 0.012, 90],
    ]);
    const rim = sunkRim(opening, 0);
    dish(body.of('taillight'), rim, axis, RING, 0.001);
    dish(dark, rim, axis, [RING.at(-1)!, [coreShare, 0.038]]);
    dish(
      body.of(core),
      rim,
      axis,
      CORE.map(([share, deepM]): FlatKnot => [share * coreShare, deepM]),
    );
    dish(body.of('lens'), rim, axis, COVER);
  }

  // 低細節的格子寬到在中線上看不見檯面那一階：這一塊切密一點。
  const bumper = new Skin(gtcoupeField, { ...skin.grain, edgeM: Math.min(skin.grain.edgeM, 0.15) });
  cutPanel(bumper, paint, dark, TAIL_WALL, lines.rearBumper, [], GAP_M, {
    lines: lines.cuts.lines,
    returnM: INNER_M + 0.003,
  });
  if (skin.fine) {
    rollEdge(skin, paint, lines.rearBumper, [lines.cutLine.filter(({ x, y }) => x > 0.215 && y < 0.45)]);
  }
  buildRecess(skin, body);

  // 兩片小鰭：上端和保險桿的外皮一樣平，往下收薄。
  const fin: readonly [low: Point, high: Point] = [
    [0.242, 0.324, 2.2],
    [0.242, 0.4365, 2.249],
  ];
  const deepM = 0.045;
  const blade = slab(0.018, deepM, skin.fine ? 0.003 : 0, 2);
  const stations = fin.map(([x, y, z]): Station => ({ at: [x, y, z - deepM], a: [1, 0, 0], b: [0, 0, 1] }));
  // a × b 朝下：由上往下掃。
  sweep(paint, [...stations].reverse(), () => blade, true);

  // 內板的缺口看進去是黑的，不會看穿車底。
  dark.flat([0, 0.25, 2.03], [0.64, 0.25, 2.03], [0.64, 0.48, 2.03], [0, 0.48, 2.03]);
  // 黑色的導流板：中間那片，上緣接到內板的下緣。
  diffuser(body.of('trim'), 0, 0.236, [0.268, 0.336], 2.15);
}

/** 一片往後翹的黑板：從 x0 到 x1，後緣的下、上兩個高度，後緣在 z = to。 */
function diffuser(bucket: Bucket, x0: number, x1: number, [low, top]: FlatKnot, to: number): void {
  const from = 1.86;
  const front = low - 0.02;
  bucket.flat([x0, low, to], [x1, low, to], [x1, top, to], [x0, top, to]);
  bucket.flat([x0, front, from], [x1, front, from], [x1, low, to], [x0, low, to]);
  bucket.flat([x1, low, to], [x1, front, from], [x1, top, from], [x1, top, to]);
  if (x0 > 0) {
    bucket.flat([x0, front, from], [x0, low, to], [x0, top, to], [x0, top, from]);
  }
}

/** 車牌的凹槽（漆面）：上半的口子在保險桿上，下半在內板上；倒車燈那一段的側壁是黑的。 */
function buildRecess(skin: Skin, body: Buckets<HeroPart>): void {
  const inner = innerSkin(skin);
  const [[topX, sideTop], [lowX, sideLow]] = PLATE_SIDE;
  const back = RECESS_Z_M;
  const side: readonly [HeroPart, Skin, FlatKnot, FlatKnot][] = [
    ['paint', inner, [RECESS_LOW_X_M, RECESS_LOW_M], [lowX, sideLow]],
    ['paint', skin, [lowX, sideLow], [topX, sideTop]],
    ['trim', skin, [topX, sideTop], [topX, SLOT.topYM]],
  ];
  for (const [part, outside, low, high] of side) {
    const depth = part === 'paint' ? 0.002 : 0.004;
    const points = [0, 1 / 3, 2 / 3, 1].map((t): Point => {
      const [x, y] = [low[0] + (high[0] - low[0]) * t, low[1] + (high[1] - low[1]) * t];
      return [x, y, outside.spot(REAR_VIEW, x, y).z - depth];
    });
    for (let i = 0; i + 1 < points.length; i += 1) {
      const [p, q] = [points[i]!, points[i + 1]!];
      body.of(part).flat(p, q, [q[0], q[1], back], [p[0], p[1], back]);
    }
  }
  const paint = body.of('paint');
  const top = SLOT.topYM - GAP_M / 2;
  const out = (y: number, x: number, face: Skin): number => face.spot(REAR_VIEW, x, y).z - 0.002;
  paint.flat([0, top, back], [topX, top, back], [topX, top, out(top, topX, skin)], [0, top, out(top, 0, skin)]);
  const low = RECESS_LOW_M;
  paint.flat(
    [0, low, out(low, 0, inner)],
    [RECESS_LOW_X_M, low, out(low, RECESS_LOW_X_M, inner)],
    [RECESS_LOW_X_M, low, back],
    [0, low, back],
  );
  paint.flat([0, low, back], [RECESS_LOW_X_M, low, back], [topX, SLOT.topYM, back], [0, SLOT.topYM, back]);
}

function innerSkin(skin: Skin): Skin {
  return new Skin((x, y, z) => gtcoupeField(x, y, z) + INNER_M, skin.grain);
}

/** 內板的下緣，由中線往外：左邊讓開排氣管。 */
const PLAIN_LOW: readonly FlatKnot[] = [
  [0, 0.326],
  [0.262, 0.331],
  [0.436, 0.324],
  [0.56, 0.303],
  [0.665, 0.284],
];
const EXHAUST_LOW: readonly FlatKnot[] = [
  [0, 0.326],
  [0.13, 0.3285],
  [0.225, 0.3303],
  [0.262, 0.335],
  [0.278, 0.366],
  [0.305, 0.3845],
  [0.345, 0.388],
  [0.389, 0.384],
  [0.428, 0.372],
  [0.462, 0.349],
  [0.5, 0.321],
  [0.56, 0.305],
  [0.665, 0.284],
];

/** 左右不同的：內板（左邊有排氣管的弧）、左邊的倒車燈與右邊的紅色霧燈。 */
export function buildGtcoupeTailSides(skin: Skin, body: Buckets<HeroPart>): void {
  const inner = innerSkin(skin);
  const half = (low: readonly FlatKnot[], part: HeroPart): void => {
    const [start, end] = [low[0]!, low.at(-1)!];
    const top = 0.47;
    const corners: readonly FlatKnot[] = [
      end,
      [end[0], top],
      [PLATE_SIDE[1][0], top],
      [RECESS_LOW_X_M, RECESS_LOW_M],
      [0, RECESS_LOW_M],
      start,
    ];
    const outline = inner.loop(
      [
        inner.trace(REAR_VIEW, low),
        ...corners.slice(1).map((corner, i) => inner.trace(REAR_VIEW, [corners[i]!, corner])),
      ],
      0,
    );
    const paint = body.of('paint');
    const soft = skin.fine ? 0.002 : 0;
    inner.fill(paint, REAR_VIEW, outline, [], soft, 0);
    inner.border(paint, outline, [
      ...(skin.fine ? ([[soft, 0, 0], [0.3 * soft, 0.3 * soft, 45]] as const) : []),
      [0, soft, 90],
      [0, 0.014, 90],
    ]);
    const opening = skin.rect(
      REAR_VIEW,
      [PLATE_SIDE[0][0] + 0.004, SLOT.xM - 0.003],
      [SLOT.lowYM + 0.003, SLOT.topYM - 0.003],
      0.01,
    );
    lamp(skin, body, REAR_VIEW, opening, [
      {
        part,
        across: [PLATE_SIDE[0][0] + 0.014, SLOT.xM - 0.008],
        up: [SLOT.lowYM + 0.008, SLOT.topYM - 0.008],
      },
    ]);
  };
  half(PLAIN_LOW, 'taillight');
  diffuser(body.of('trim'), 0.3, 0.57, [0.281, 0.312], 2.09);
  body.moved(new Matrix4().makeScale(-1, 1, 1), () => half(EXHAUST_LOW, 'reverseLight'));
}
