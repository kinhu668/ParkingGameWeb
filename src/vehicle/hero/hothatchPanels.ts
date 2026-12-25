// 三門掀背車（1990 年代的小鋼砲）的鈑金：板縫、窗框都是照片上量的線，相鄰的板子共用同一條線。只做右半邊。
import { Matrix4 } from 'three';
import type { Buckets } from './bucket';
import type { HeroPart } from './finish';
import { glaze } from './fittings';
import { chinRimYM, heelRimYM, SILL_TOP_M } from './hothatchAddons';
import { creaseY } from './hothatchShape';
import { type FlatKnot, type Loop, type Skin, type SurfaceLine } from './panels';
import {
  acrossWay,
  cornerWay,
  FLANK_WAY,
  FRONT_VIEW,
  REAR_VIEW,
  SIDE_VIEW,
  TOP_VIEW,
  wallChart,
  wrapChart,
  type SurfacePoint,
} from './surface';

/** 側面捲到車頂的圖表：前後各站的斷面。 */
export const GIRTH = wrapChart(FLANK_WAY, 0.32, 0.62, 0.5);
/** 車頭捲到引擎蓋、尾門捲到車頂：左右各站的縱剖面。 */
const BONNET_WRAP = wrapChart(acrossWay(-1), 1.7, 0.5, 0.25);
export const HATCH_WRAP = wrapChart(acrossWay(1), 1.4, 0.75, 0.4);
/** 繞過車頭、車尾的角，上緣捲進保險桿的檯面。 */
export const NOSE_WRAP = wrapChart(cornerWay(-1, { xM: 0.45, zM: -1.62 }, 0.3), 0.24, 0.42, 0.08);
export const TAIL_WRAP = wrapChart(cornerWay(1, { xM: 0.45, zM: 1.65 }, 0.3), 0.24, 0.5, 0.08);
/** 頭燈、尾燈：都包著車角。 */
export const LAMP_WRAP = wrapChart(cornerWay(-1, { xM: 0.45, zM: -1.55 }, 0.3), 0.1, 0.45, 0.2);
export const TAIL_WALL = wallChart(cornerWay(1, { xM: 0.5, zM: 1.65 }, 0.28));

export const GAP_M = 0.004;
/** 比後下擾流的上緣開始往下斜的地方還後面：車尾那一面。 */
const HEEL_Z_M = 2;
/** 車內的襯在車門那裡到多低（門板接手）、行李廂的地板多高。 */
const LINING_LOW_M = 0.82;
export const BOOT_FLOOR_M = 0.645;

export interface HothatchLines {
  readonly bonnet: Loop;
  /** 水箱罩：車身色的框，嵌在引擎蓋的前緣。 */
  readonly grille: Loop;
  readonly headlamp: Loop;
  readonly frontBumper: Loop;
  readonly wing: Loop;
  readonly door: Loop;
  /** 車頂的一半、A 柱、後葉子板是一整片。 */
  readonly shell: Loop;
  readonly windscreen: Loop;
  readonly doorWindow: Loop;
  readonly quarterWindow: Loop;
  /** 前窗角上的三角板，後視鏡裝在這裡。 */
  readonly sail: Loop;
  /** 兩片側窗中間的黑柱。 */
  readonly pillar: Loop;
  readonly hatchGlass: Loop;
  /** 尾門玻璃下面的鈑金。 */
  readonly hatch: Loop;
  readonly tailLamp: Loop;
  readonly rearBumper: Loop;
  readonly fuelLid: Loop;
  /** 門把凹進去的那個橢圓。 */
  readonly handle: Loop;
  /** 車內的襯：車頂連兩側到行李廂的地板；尾門下半另外一片。 */
  readonly lining: Loop;
  readonly tailLining: Loop;
  /** 車頂兩側的水溝，由前往後。 */
  readonly gutter: SurfaceLine;
  /** 輪拱的邊，由後往前。 */
  readonly frontArch: SurfaceLine;
  readonly rearArch: SurfaceLine;
  /** 車身的下緣（門檻、前後保險桿）：下面接側裙與前後下擾流。 */
  readonly sill: SurfaceLine;
  readonly chin: SurfaceLine;
  readonly heel: SurfaceLine;
}

export function hothatchLines(skin: Skin): HothatchLines {
  const line = (
    chart: Parameters<Skin['trace']>[0],
    ...knots: readonly (FlatKnot | SurfacePoint)[]
  ): SurfaceLine => skin.trace(chart, knots);
  const top = (x: number, z: number): SurfacePoint => skin.spot(TOP_VIEW, x, z);
  const side = (z: number, y: number): SurfacePoint => skin.spot(SIDE_VIEW, z, y);
  const front = (x: number, y: number): SurfacePoint => skin.spot(FRONT_VIEW, x, y);

  // 車頭：引擎蓋的前緣、水箱罩的框、頭燈。
  const bonnetNose = front(0, 0.628);
  const bonnetEdge = front(0.342, 0.6235);
  const grilleTop = front(0.357, 0.608);
  const grilleHeel = front(0.306, 0.5335);
  const grilleLow = front(0, 0.5165);
  const lampTip = front(0.4345, 0.6085);
  const lampTop = top(0.6725, -1.648);
  const lampEnd = side(-1.6155, 0.563);
  const bonnetFront = line(FRONT_VIEW, bonnetNose, [0.152, 0.628], bonnetEdge);
  const bonnetLip = line(FRONT_VIEW, bonnetEdge, grilleTop);
  const bonnetGap = line(FRONT_VIEW, grilleTop, lampTip);
  const grilleSide = line(FRONT_VIEW, grilleTop, grilleHeel);
  const grilleBottom = line(FRONT_VIEW, grilleHeel, [0.15, 0.5235], grilleLow);
  const lampInner = line(LAMP_WRAP, lampTip, [0.493, 0.62], [0.669, 0.669], lampTop);
  const lampOuter = line(LAMP_WRAP, lampTop, [0.838, 0.645], [0.869, 0.619], [0.866, 0.576], lampEnd);
  const lampBottom = line(
    LAMP_WRAP,
    lampEnd,
    [0.825, 0.526],
    [0.737, 0.52],
    [0.641, 0.515],
    [0.557, 0.51],
    [0.482, 0.504],
    [0.394, 0.514],
    lampTip,
  );

  // 引擎蓋的兩側與後緣、前擋。
  const bonnetRear = top(0.7075, -0.785);
  const bonnetSide = line(
    TOP_VIEW,
    lampTop,
    [0.689, -1.428],
    [0.697, -1.199],
    [0.71, -0.978],
    bonnetRear,
  );
  const screenLow = top(0, -0.9604);
  const screenBase = line(
    TOP_VIEW,
    screenLow,
    [0.09, -0.957],
    [0.301, -0.924],
    [0.509, -0.868],
    bonnetRear,
  );
  const pillarFoot = top(0.7368, -0.6835);
  const screenCorner = line(TOP_VIEW, bonnetRear, [0.727, -0.736], pillarFoot);
  const roofCorner = top(0.527, -0.049);
  const screenSide = line(TOP_VIEW, pillarFoot, [0.683, -0.468], [0.609, -0.237], roofCorner);
  const roofFront = top(0, -0.112);
  const header = line(TOP_VIEW, roofFront, [0.1, -0.1096], [0.25, -0.097], [0.4, -0.0735], roofCorner);

  // 車門：門縫、A 柱的底、側窗都交在窗的前角。
  const windowFront = side(-0.652, 0.8425);
  const wingRear = line(TOP_VIEW, pillarFoot, [0.7593, -0.6914], windowFront);
  const doorFrontLow = side(-0.7, SILL_TOP_M);
  const doorFront = line(
    SIDE_VIEW,
    windowFront,
    [-0.684, 0.804],
    [-0.71, 0.642],
    [-0.7, 0.378],
    doorFrontLow,
  );
  const doorRearTop = side(0.532, 0.8913);
  const doorRearLow = side(0.541, SILL_TOP_M);
  const doorRear = line(
    SIDE_VIEW,
    doorRearTop,
    [0.565, 0.82],
    [0.579, 0.68],
    [0.574, 0.52],
    [0.553, 0.385],
    doorRearLow,
  );
  const sillFront = side(-0.868, SILL_TOP_M);
  const sillRear = side(1.054, SILL_TOP_M);
  const sillWing = line(SIDE_VIEW, sillFront, doorFrontLow);
  const sillDoor = line(SIDE_VIEW, doorFrontLow, doorRearLow);
  const sillShell = line(SIDE_VIEW, doorRearLow, sillRear);

  // 側窗：窗腰分三段（前窗、黑柱、後窗），上緣也是。
  const pillarLow = side(0.452, 0.8875);
  const windowRear = side(1.2, 0.93);
  const pillarTopFront = skin.spot(GIRTH, 0.549, 1.239);
  const pillarTopRear = skin.spot(GIRTH, 0.609, 1.238);
  const beltDoor = line(SIDE_VIEW, windowFront, [-0.061, 0.863], pillarLow);
  const beltPillar = line(SIDE_VIEW, pillarLow, doorRearTop);
  const beltRear = line(SIDE_VIEW, doorRearTop, [0.907, 0.911], windowRear);
  const windowTopDoor = line(
    GIRTH,
    windowFront,
    [-0.45, 1.014],
    [-0.226, 1.142],
    [-0.028, 1.213],
    [0.241, 1.237],
    pillarTopFront,
  );
  const windowTopPillar = line(GIRTH, pillarTopFront, pillarTopRear);
  const windowTopRear = line(
    GIRTH,
    pillarTopRear,
    [0.743, 1.233],
    [0.883, 1.228],
    [1.009, 1.222],
    [1.132, 1.193],
    [1.249, 1.138],
    [1.373, 0.997],
    [1.331, 0.954],
    windowRear,
  );
  const sailTop = skin.spot(GIRTH, -0.427, 1.029);
  const sailLow = side(-0.5, 0.847);
  const pillarFront = line(SIDE_VIEW, pillarTopFront, [0.525, 1.101], pillarLow);
  const pillarRear = line(SIDE_VIEW, pillarTopRear, [0.593, 1.084], doorRearTop);

  // 輪拱：不是正圓，照量的點走；保險桿的縫把它切成兩段。
  const bumperGapFront = side(-1.42, 0.561);
  const bumperEndFront = side(-1.579, chinRimYM(0.806));
  const frontArchWing = line(
    SIDE_VIEW,
    sillFront,
    [-0.891, 0.407],
    [-0.979, 0.543],
    [-1.124, 0.612],
    [-1.322, 0.607],
    bumperGapFront,
  );
  const frontArchBumper = line(SIDE_VIEW, bumperGapFront, [-1.5, 0.472], [-1.554, 0.354], bumperEndFront);
  const bumperGapRear = side(1.542, 0.594);
  const bumperEndRear = side(1.709, heelRimYM(0.7965, 1.709));
  const rearArchShell = line(
    SIDE_VIEW,
    sillRear,
    [1.069, 0.403],
    [1.139, 0.533],
    [1.258, 0.607],
    [1.437, 0.624],
    bumperGapRear,
  );
  const rearArchBumper = line(SIDE_VIEW, bumperGapRear, [1.624, 0.531], [1.681, 0.438], bumperEndRear);

  // 車尾：玻璃的下緣繞過角往上到車頂；尾燈平的上緣貼著它。
  const glassLow = skin.spot(REAR_VIEW, 0, 0.963);
  const lampInnerTop = skin.spot(REAR_VIEW, 0.591, 0.9575);
  const lampOuterTop = top(0.655, 1.768);
  const roofRear = top(0, 1.2225);
  const glassTop = top(0.557, 1.219);
  const glassBottom = line(REAR_VIEW, glassLow, [0.2, 0.9623], [0.4, 0.9603], lampInnerTop);
  const glassLamp = line(TOP_VIEW, lampInnerTop, lampOuterTop);
  const glassSide = line(TOP_VIEW, lampOuterTop, [0.671, 1.712], [0.64, 1.511], [0.594, 1.358], glassTop);
  const hatchGap = line(TOP_VIEW, roofRear, [0.3, 1.2215], glassTop);
  const lampLowOuter = skin.spot(TAIL_WALL, 0.791, 0.6436);
  const lampLowInner = skin.spot(TAIL_WALL, 0.559, 0.6434);
  const lampOutside = line(
    TAIL_WALL,
    lampOuterTop,
    [0.784, 0.912],
    [0.805, 0.856],
    [0.815, 0.801],
    [0.818, 0.721],
    [0.81, 0.65],
    lampLowOuter,
  );
  const lampInside = line(TAIL_WALL, lampInnerTop, [0.592, 0.896], [0.575, 0.775], lampLowInner);
  const lampLow = line(TAIL_WALL, lampLowOuter, lampLowInner);
  const shellCorner = skin.spot(TAIL_WALL, 0.791, 0.608);
  const shellEnd = line(TAIL_WALL, lampLowOuter, shellCorner);
  const shellLow = line(SIDE_VIEW, shellCorner, [1.7, 0.608], [1.617, 0.606], bumperGapRear);
  const hatchCorner = skin.spot(TAIL_WALL, 0.555, 0.6215);
  const hatchEnd = line(TAIL_WALL, lampLowInner, hatchCorner);
  const hatchLow = skin.spot(REAR_VIEW, 0, 0.6225);
  const hatchBottom = line(TAIL_WALL, hatchCorner, [0.3, 0.6225], hatchLow);

  // 保險桿的下緣：和下擾流共用的縫。
  const chin = front(0, chinRimYM(0));
  const chinLine = line(
    NOSE_WRAP,
    bumperEndFront,
    ...[0.68, 0.55, 0.4, 0.2].map((x) => front(x, chinRimYM(x))),
    chin,
  );
  const heel = skin.spot(REAR_VIEW, 0, heelRimYM(0, HEEL_Z_M));
  const heelLine = line(
    TAIL_WRAP,
    bumperEndRear,
    side(1.8, heelRimYM(0.795, 1.8)),
    ...[0.7, 0.5, 0.25].map((x) => skin.spot(REAR_VIEW, x, heelRimYM(x, HEEL_Z_M))),
    heel,
  );

  // 車內的襯：下緣到車門的飾板、行李廂的地板。
  const bootRear = side(1.79, BOOT_FLOOR_M);
  const bootFront = side(0.66, BOOT_FLOOR_M);
  const bootCentre = skin.spot(REAR_VIEW, 0, BOOT_FLOOR_M);
  const bootCorner = line(GIRTH, lampOuterTop, [1.8, 0.82], bootRear);
  const roofCentre = line(TOP_VIEW, roofFront, roofRear);

  return {
    bonnet: skin.loop(
      [
        bonnetFront,
        bonnetLip,
        bonnetGap,
        lampInner,
        bonnetSide,
        screenBase,
        line(TOP_VIEW, screenLow, bonnetNose),
      ],
      [0, 0.012, 0.004, 0.004, 0.006, 0.004, 0],
    ),
    grille: skin.loop(
      [bonnetFront, bonnetLip, grilleSide, grilleBottom, line(FRONT_VIEW, grilleLow, bonnetNose)],
      [0, 0.012, 0.01, 0.025, 0],
    ),
    headlamp: skin.loop([lampInner, lampOuter, lampBottom], [0, 0, 0.012]),
    frontBumper: skin.loop(
      [
        grilleBottom,
        grilleSide,
        bonnetGap,
        lampBottom,
        line(SIDE_VIEW, lampEnd, bumperGapFront),
        frontArchBumper,
        chinLine,
        line(FRONT_VIEW, chin, grilleLow),
      ],
      [0, 0.025, 0.004, 0.004, 0.004, 0.004, 0, 0],
    ),
    wing: skin.loop(
      [
        bonnetSide,
        screenCorner,
        wingRear,
        doorFront,
        sillWing,
        frontArchWing,
        line(SIDE_VIEW, bumperGapFront, lampEnd),
        lampOuter,
      ],
      [0.004, 0, 0.004, 0.004, 0.004, 0, 0.004, 0.004],
    ),
    door: skin.loop(
      [beltDoor, beltPillar, doorRear, sillDoor, doorFront],
      [0.008, 0, 0.006, 0.012, 0.012],
    ),
    shell: skin.loop(
      [
        roofCentre,
        hatchGap,
        glassSide,
        lampOutside,
        shellEnd,
        shellLow,
        rearArchShell,
        sillShell,
        doorRear,
        beltRear,
        windowTopRear,
        windowTopPillar,
        windowTopDoor,
        wingRear,
        screenSide,
        header,
      ],
      [0, 0, 0.02, 0.004, 0, 0.014, 0.004, 0, 0.004, 0.006, 0, 0, 0, 0.004, 0, 0.045],
    ),
    windscreen: skin.loop(
      [screenBase, screenCorner, screenSide, header, line(TOP_VIEW, roofFront, screenLow)],
      [0, 0, 0, 0.045, 0],
    ),
    doorWindow: skin.loop([beltDoor, pillarFront, windowTopDoor], [0.02, 0.008, 0.012]),
    quarterWindow: skin.loop([beltRear, windowTopRear, pillarRear], [0.008, 0, 0.012]),
    sail: skin.loop(
      [
        line(GIRTH, windowFront, [-0.578, 0.912], [-0.502, 0.975], sailTop),
        line(GIRTH, sailTop, [-0.447, 0.925], [-0.473, 0.876], sailLow),
        line(SIDE_VIEW, sailLow, windowFront),
      ],
      [0.02, 0, 0],
    ),
    pillar: skin.loop([pillarFront, windowTopPillar, pillarRear, beltPillar], 0),
    hatchGlass: skin.loop(
      [glassBottom, glassLamp, glassSide, hatchGap, line(TOP_VIEW, roofRear, glassLow)],
      [0, 0, 0, 0.02, 0],
    ),
    hatch: skin.loop(
      [glassBottom, lampInside, hatchEnd, hatchBottom, line(REAR_VIEW, hatchLow, glassLow)],
      [0, 0.004, 0, 0.016, 0],
    ),
    tailLamp: skin.loop([glassLamp, lampOutside, lampLow, lampInside], [0.004, 0.006, 0, 0.006]),
    rearBumper: skin.loop(
      [
        hatchBottom,
        hatchEnd,
        lampLow,
        shellEnd,
        shellLow,
        rearArchBumper,
        heelLine,
        line(REAR_VIEW, heel, hatchLow),
      ],
      [0, 0.016, 0.004, 0.004, 0.014, 0.004, 0, 0],
    ),
    fuelLid: skin.loop(
      [
        line(SIDE_VIEW, [1.483, 0.8685], [1.6545, 0.8685]),
        line(SIDE_VIEW, [1.6545, 0.8685], [1.6515, 0.713]),
        line(SIDE_VIEW, [1.6515, 0.713], [1.489, 0.713]),
        line(SIDE_VIEW, [1.489, 0.713], [1.483, 0.8685]),
      ],
      0.03,
    ),
    handle: skin.rect(SIDE_VIEW, [0.264, 0.428], [0.718, 0.79], 0.03),
    lining: skin.loop(
      [
        screenSide,
        header,
        roofCentre,
        hatchGap,
        glassSide,
        bootCorner,
        line(SIDE_VIEW, bootRear, bootFront),
        line(SIDE_VIEW, bootFront, [0.62, LINING_LOW_M]),
        line(SIDE_VIEW, [0.62, LINING_LOW_M], [-0.66, LINING_LOW_M]),
        line(SIDE_VIEW, [-0.66, LINING_LOW_M], pillarFoot),
      ],
      0,
    ),
    tailLining: skin.loop(
      [
        glassBottom,
        glassLamp,
        bootCorner,
        line(TAIL_WALL, bootRear, [0.5, BOOT_FLOOR_M], bootCentre),
        line(REAR_VIEW, bootCentre, glassLow),
      ],
      0,
    ),
    gutter: line(TOP_VIEW, [0.488, -0.05], [0.486, 0.593], [0.468, 1.2]),
    frontArch: [...frontArchWing, ...frontArchBumper.slice(1)],
    rearArch: [...rearArchBumper].reverse().concat([...rearArchShell].reverse().slice(1)),
    sill: [...sillWing, ...sillDoor.slice(1), ...sillShell.slice(1)],
    chin: chinLine,
    heel: heelLine,
  };
}

/** 每扇窗的黑膠條多寬。 */
export const FRAME_M = { windscreen: 0.026, door: 0.013, quarter: 0.014, hatch: 0.026 } as const;
/** 門把凹盤的邊折進去多深，再往裡是凹盤自己。 */
export const HANDLE_EDGE_M = 0.003;

/** 右半邊的鈑金與車窗（車頂連後葉子板另外做：左右不一樣）。 */
export function buildHothatchBody(skin: Skin, lines: HothatchLines, body: Buckets<HeroPart>): void {
  const paint = body.of('paint');
  const dark = body.of('dark');
  const creases = sideCreases(skin);
  skin.panel(paint, dark, BONNET_WRAP, lines.bonnet, [], GAP_M);
  skin.panel(paint, dark, GIRTH, lines.wing, [], GAP_M, creases);
  const handle = skin.fine ? [{ loop: lines.handle, edge: HANDLE_EDGE_M }] : [];
  skin.panel(paint, dark, GIRTH, lines.door, handle, GAP_M, creases);
  glaze(skin, body, TOP_VIEW, lines.windscreen, FRAME_M.windscreen);
  glaze(skin, body, SIDE_VIEW, lines.doorWindow, FRAME_M.door);
  glaze(skin, body, SIDE_VIEW, lines.quarterWindow, FRAME_M.quarter);
  // 後面的玻璃是深色的：從外面看才有這一層。
  const { quarterWindow, pillar } = lines;
  skin.fill(body.of('smoke'), SIDE_VIEW, quarterWindow, [], FRAME_M.quarter - 0.003, 0.01);
  skin.fill(body.of('trim'), SIDE_VIEW, pillar, [], 0, 0.004);
}

/** 側面腰線的摺線：圓角、稜線、底下那道窄斜面的兩邊各一條。 */
function sideCreases(skin: Skin): SurfaceLine[] {
  return [0.016, 0.006, 0, -0.006, -0.014].map((off) =>
    skin.trace(
      SIDE_VIEW,
      [-1.4, -1.1, -0.7, -0.3, 0.1, 0.5, 0.9, 1.3, 1.6].map((z) => [z, creaseY(z) + off] as const),
    ),
  );
}

/** 兩邊的車頂連後葉子板：油箱蓋只在左邊。 */
export function buildHothatchShells(skin: Skin, lines: HothatchLines, body: Buckets<HeroPart>): void {
  const paint = body.of('paint');
  const dark = body.of('dark');
  const { fuelLid, shell } = lines;
  const creases = sideCreases(skin);
  skin.panel(paint, dark, GIRTH, shell, [], GAP_M, creases);
  body.moved(new Matrix4().makeScale(-1, 1, 1), () => {
    skin.panel(paint, dark, GIRTH, shell, [{ loop: fuelLid, edge: 'gap' }], GAP_M, creases);
    skin.panel(paint, dark, GIRTH, fuelLid, [], GAP_M, creases);
  });
}
