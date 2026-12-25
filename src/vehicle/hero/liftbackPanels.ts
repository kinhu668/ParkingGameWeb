// 三門掀背車的鈑金：板縫、窗框都是照片上量的線，相鄰的板子共用同一條線。只做右半邊。
import { Matrix4 } from 'three';
import type { PlayerCar } from '../playerCars';
import type { Buckets } from './bucket';
import type { HeroPart } from './finish';
import { glaze } from './fittings';
import { bonnetFoldX, creaseLines, creaseY } from './liftbackShape';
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
export const GIRTH = wrapChart(FLANK_WAY, 0.32, 0.55, 0.5);
/** 車頭捲到引擎蓋、後擋捲到尾板：左右各站的縱剖面。 */
export const BONNET_WRAP = wrapChart(acrossWay(-1), 1.8, 0.52, 0.22);
export const HATCH_WRAP = wrapChart(acrossWay(1), 1.5, 0.72, 0.4);
/** 繞過車尾、車頭的角。 */
export const TAIL_WALL = wallChart(cornerWay(1, { xM: 0.6, zM: 1.75 }, 0.13));
export const NOSE_WALL = wallChart(cornerWay(-1, { xM: 0.5, zM: -1.82 }, 0.14));

export const GAP_M = 0.004;
/** 輪拱開口的半徑。 */
export const ARCH_RADIUS_M = 0.342;
/** 車頭的燈蓋下面那塊面板、轉角燈：下緣收在保險桿的膠條後面。 */
const FACE_LOW_M = 0.556;
/** 車門與門檻的下緣。 */
const SILL_TOP_M = 0.286;
const SILL_BOTTOM_M = 0.195;
/** 車頭、車尾下半的板子收進保險桿後面的高度。 */
export const BEHIND_BUMPER_M = 0.5;
/** 車內的襯在車門那裡到多低（門板接手）、行李廂的地板多高。 */
const LINING_LOW_M = 0.835;
export const BOOT_FLOOR_M = 0.645;
/** 車尾黑色面板：上緣（尾門的下緣）、尾燈的上緣。 */
const GARNISH_TOP_M = 0.806;
const GARNISH_BOTTOM_M = 0.763;
/** 燈組和中間那塊面板的縫離中線多遠；燈組的下緣。 */
const TAIL_SPLIT_M = 0.275;
const LAMP_LOW_M = 0.64;

export interface LiftbackLines {
  readonly bonnet: Loop;
  readonly lid: Loop;
  /** 跳燈蓋子前面的黑色面板（跟著蓋子一起升起來）、轉角燈的外框。 */
  readonly podFace: Loop;
  readonly cornerLamp: Loop;
  /** 蓋子與面板的左右兩邊：升起來之後側牆從這裡往下垂。 */
  readonly podSides: readonly [inner: SurfaceLine, outer: SurfaceLine];
  readonly wing: Loop;
  readonly door: Loop;
  readonly quarter: Loop;
  readonly hatch: Loop;
  /** 車尾亮黑的部分：尾門下面的飾條、車牌那塊面板、燈組與它下面那塊；左右各有一道直的縫。 */
  readonly garnish: readonly [middle: Loop, side: Loop];
  readonly platePanel: Loop;
  readonly lampPanel: Loop;
  readonly underLamp: Loop;
  /** 燈組的外框繞到側面的那個角。 */
  readonly tailCorner: SurfacePoint;
  /** 雨刷下面的黑色飾板。 */
  readonly cowl: Loop;
  readonly windscreen: Loop;
  readonly doorWindow: Loop;
  readonly quarterWindow: Loop;
  readonly hatchGlass: Loop;
  readonly fuelLid: Loop;
  /** 車內的襯：車頂、窗柱、行李廂的側壁是一片；尾門玻璃下面另外一片。 */
  readonly lining: Loop;
  readonly tailLining: Loop;
  /** 輪弧貼著的線，由後往前：一頭在門檻，另一頭收在保險桿後面。 */
  readonly frontFlare: SurfaceLine;
  readonly rearFlare: SurfaceLine;
}

export function liftbackLines(skin: Skin, car: PlayerCar): LiftbackLines {
  const line = (
    chart: Parameters<Skin['trace']>[0],
    ...knots: readonly (FlatKnot | SurfacePoint)[]
  ): SurfaceLine => skin.trace(chart, knots);
  const frontAxle = -car.frontAxleM;
  const rearAxle = car.rearAxleM;
  const hubY = car.tireRadiusM;
  /** 輪拱上高度 y 的那一點；ahead 是前側。 */
  const onArch = (axleZ: number, y: number, ahead: 1 | -1): SurfacePoint =>
    skin.spot(SIDE_VIEW, axleZ - ahead * Math.sqrt(ARCH_RADIUS_M ** 2 - (y - hubY) ** 2), y);
  /** 輪拱：從一點沿圓弧過頂到另一點。角度從正下方（−90°）算起。 */
  const arch = (axleZ: number, from: SurfacePoint, to: SurfacePoint): SurfaceLine => {
    const angleOf = (at: SurfacePoint): number => {
      const angle = Math.atan2(at.y - hubY, at.z - axleZ);
      return angle < -Math.PI / 2 ? angle + 2 * Math.PI : angle;
    };
    const start = angleOf(from);
    const turn = angleOf(to) - start;
    const knots: (FlatKnot | SurfacePoint)[] = [from];
    for (let i = 1; i < 12; i += 1) {
      const angle = start + (turn * i) / 12;
      knots.push([
        axleZ + ARCH_RADIUS_M * Math.cos(angle),
        hubY + ARCH_RADIUS_M * Math.sin(angle),
      ]);
    }
    return line(SIDE_VIEW, ...knots, to);
  };

  // 引擎蓋、跳燈的蓋子。
  const bonnetRear = skin.spot(TOP_VIEW, 0.648, -0.768);
  const lidRearOuter = skin.spot(TOP_VIEW, 0.634, -1.853);
  const lidRearInner = skin.spot(TOP_VIEW, 0.366, -1.878);
  const lidFrontInner = skin.spot(FRONT_VIEW, 0.36, 0.637);
  const lidFrontOuter = skin.spot(FRONT_VIEW, 0.616, 0.64);
  const bonnetSide = line(
    TOP_VIEW,
    bonnetRear,
    [0.661, -1.0],
    [0.664, -1.25],
    [0.66, -1.52],
    [0.651, -1.74],
    lidRearOuter,
  );
  const lidRear = line(TOP_VIEW, lidRearOuter, [0.51, -1.862], lidRearInner);
  const lidInner = line(TOP_VIEW, lidRearInner, [0.36, -1.95], lidFrontInner);
  const lidOuter = line(TOP_VIEW, lidRearOuter, [0.626, -1.92], lidFrontOuter);
  const noseCentre = skin.spot(FRONT_VIEW, 0, 0.636);
  const bonnetFront = line(FRONT_VIEW, noseCentre, lidFrontInner);
  const lidFront = line(FRONT_VIEW, lidFrontInner, lidFrontOuter);
  const faceLowInner = skin.spot(FRONT_VIEW, 0.36, FACE_LOW_M);
  const faceLowOuter = skin.spot(FRONT_VIEW, 0.616, FACE_LOW_M);
  const faceInner = line(FRONT_VIEW, lidFrontInner, faceLowInner);
  const faceOuter = line(FRONT_VIEW, lidFrontOuter, faceLowOuter);
  const cowlCentre = skin.spot(TOP_VIEW, 0, -0.955);
  const cowlFront = line(TOP_VIEW, cowlCentre, [0.38, -0.9], bonnetRear);

  // 前葉子板：轉角燈、保險桿的上緣、輪拱、門縫、A 柱的底。
  const pillarFoot = skin.spot(TOP_VIEW, 0.692, -0.671);
  const cornerLampRear = skin.spot(SIDE_VIEW, -1.786, 0.641);
  const cornerLampLow = skin.spot(SIDE_VIEW, -1.786, FACE_LOW_M);
  const cornerLampTop = line(NOSE_WALL, lidFrontOuter, cornerLampRear);
  const wingLowFront = skin.spot(SIDE_VIEW, -1.8, BEHIND_BUMPER_M);
  const doorFrontLow = skin.spot(SIDE_VIEW, -0.668, SILL_TOP_M);
  const doorFront = line(
    SIDE_VIEW,
    pillarFoot,
    [-0.713, 0.747],
    [-0.735, 0.589],
    [-0.724, 0.424],
    [-0.698, 0.34],
    doorFrontLow,
  );
  const wingRear = line(TOP_VIEW, pillarFoot, bonnetRear);
  const wingArchFront = onArch(frontAxle, BEHIND_BUMPER_M, 1);
  const wingArchRear = onArch(frontAxle, SILL_TOP_M, -1);
  const wing = skin.loop(
    [
      bonnetSide,
      lidOuter,
      cornerLampTop,
      line(SIDE_VIEW, cornerLampRear, wingLowFront),
      line(SIDE_VIEW, wingLowFront, wingArchFront),
      arch(frontAxle, wingArchFront, wingArchRear),
      line(SIDE_VIEW, wingArchRear, doorFrontLow),
      doorFront,
      wingRear,
    ],
    [0.006, 0.006, 0, 0.006, 0, 0, 0, 0.008, 0.004],
  );

  // 車門：窗框和鈑金是同一片；門縫沿著前擋的膠條往上，過了車頂前角再沿車頂邊往後。
  const roofCorner = skin.spot(TOP_VIEW, 0.538, -0.155);
  const doorRearTop = skin.spot(SIDE_VIEW, 0.478, 1.281);
  const doorRearLow = skin.spot(SIDE_VIEW, 0.532, SILL_TOP_M);
  const doorPillar = line(
    TOP_VIEW,
    pillarFoot,
    [0.661, -0.558],
    [0.627, -0.445],
    [0.581, -0.301],
    roofCorner,
  );
  const doorTop = line(SIDE_VIEW, roofCorner, [0, 1.277], [0.2, 1.283], doorRearTop);
  const doorRear = line(
    SIDE_VIEW,
    doorRearTop,
    [0.516, 1.085],
    [0.559, 0.859],
    [0.584, 0.7],
    [0.589, 0.569],
    [0.58, 0.46],
    [0.561, 0.37],
    doorRearLow,
  );
  const doorSill = line(SIDE_VIEW, doorFrontLow, doorRearLow);

  // 後葉子板＋B 柱＋車頂＋門檻是一整片，側窗開在它和尾門之間。
  const roofFront = skin.spot(TOP_VIEW, 0, -0.205);
  const headerLine = line(TOP_VIEW, roofFront, [0.3, -0.192], roofCorner);
  const windowRear = skin.spot(SIDE_VIEW, 1.606, 0.957);
  const windowSplit = skin.spot(SIDE_VIEW, 0.905, 1.232);
  const windowTop = skin.spot(SIDE_VIEW, 0.546, 1.265);
  const windowFront = skin.spot(SIDE_VIEW, 0.63, 0.866);
  const windowLow = skin.spot(SIDE_VIEW, 1.549, 0.886);
  const windowTopFront = line(SIDE_VIEW, windowTop, [0.74, 1.259], windowSplit);
  const windowTopRear = line(
    SIDE_VIEW,
    windowSplit,
    [1.047, 1.178],
    [1.225, 1.112],
    [1.42, 1.034],
    windowRear,
  );
  const windowBack = line(SIDE_VIEW, windowRear, [1.582, 0.923], windowLow);
  const windowBottom = line(SIDE_VIEW, windowLow, [1.1, 0.873], windowFront);
  const windowPillar = line(SIDE_VIEW, windowFront, [0.592, 1.06], windowTop);
  const hatchCentre = skin.spot(TOP_VIEW, 0, 0.9);
  const hatchGap = line(
    TOP_VIEW,
    hatchCentre,
    [0.25, 0.893],
    [0.47, 0.879],
    [0.535, 0.888],
    windowSplit,
  );
  const lampTop = skin.spot(SIDE_VIEW, 1.872, GARNISH_TOP_M);
  const tailLow = skin.spot(SIDE_VIEW, 1.892, BEHIND_BUMPER_M);
  const hatchSide = line(
    SIDE_VIEW,
    windowRear,
    [1.7, 0.926],
    [1.795, 0.885],
    [1.855, 0.845],
    lampTop,
  );
  const lampSide = line(SIDE_VIEW, lampTop, [1.884, 0.735], [1.891, 0.65], tailLow);
  const quarterArchRear = onArch(rearAxle, BEHIND_BUMPER_M, -1);
  const quarterArchFront = onArch(rearAxle, SILL_BOTTOM_M, 1);
  const sillFrontLow = onArch(frontAxle, SILL_BOTTOM_M, -1);
  const roofCentre = line(TOP_VIEW, roofFront, hatchCentre);
  const quarter = skin.loop(
    [
      roofCentre,
      hatchGap,
      windowTopFront,
      windowPillar,
      windowBottom,
      windowBack,
      hatchSide,
      lampSide,
      line(SIDE_VIEW, tailLow, quarterArchRear),
      arch(rearAxle, quarterArchRear, quarterArchFront),
      line(SIDE_VIEW, quarterArchFront, sillFrontLow),
      arch(frontAxle, sillFrontLow, wingArchRear),
      line(SIDE_VIEW, wingArchRear, doorFrontLow),
      doorSill,
      doorRear,
      doorTop,
      headerLine,
    ],
    [0, 0, 0.004, 0.02, 0.02, 0.02, 0.012, 0.01, 0, 0, 0, 0, 0, 0, 0.012, 0.012, 0.012],
  );

  // 尾門。
  const garnishCentre = skin.spot(REAR_VIEW, 0, GARNISH_TOP_M);
  const garnishTop = line(TAIL_WALL, lampTop, [0.6, GARNISH_TOP_M], garnishCentre);
  const hatchCentreLine = line(HATCH_WRAP, hatchCentre, garnishCentre);
  // 車尾亮黑的部分：三條橫線、一條直縫交出來的格子。
  const panelTop = skin.spot(SIDE_VIEW, 1.8785, GARNISH_BOTTOM_M);
  const lampCorner = skin.spot(SIDE_VIEW, 1.8915, LAMP_LOW_M);
  const split = (y: number): SurfacePoint => skin.spot(TAIL_WALL, TAIL_SPLIT_M, y);
  const centre = (y: number): SurfacePoint => skin.spot(TAIL_WALL, 0, y);
  const [splitTop, splitMiddle, splitLamp, splitLow] = [
    GARNISH_TOP_M,
    GARNISH_BOTTOM_M,
    LAMP_LOW_M,
    BEHIND_BUMPER_M,
  ].map(split) as [SurfacePoint, SurfacePoint, SurfacePoint, SurfacePoint];
  const [middleCentre, lowCentre] = [centre(GARNISH_BOTTOM_M), centre(BEHIND_BUMPER_M)];
  const garnishLow = line(TAIL_WALL, middleCentre, splitMiddle);
  const lampLineTop = line(TAIL_WALL, splitMiddle, [0.6, GARNISH_BOTTOM_M], panelTop);
  const lampLineLow = line(TAIL_WALL, splitLamp, [0.6, LAMP_LOW_M], lampCorner);

  // 玻璃的開口。
  const glassLow = skin.spot(TOP_VIEW, 0.608, 1.708);
  const glassTop = skin.spot(TOP_VIEW, 0.488, 0.985);
  const glassLowCentre = skin.spot(TOP_VIEW, 0, 1.812);
  const glassTopCentre = skin.spot(TOP_VIEW, 0, 0.99);
  const glassTopLine = line(TOP_VIEW, glassTopCentre, [0.3, 0.992], glassTop);
  const glassSide = line(TOP_VIEW, glassTop, [0.553, 1.34], glassLow);
  const glassLowLine = line(TOP_VIEW, glassLow, [0.35, 1.782], glassLowCentre);
  // 行李廂內襯的下緣。
  const bootFront = skin.spot(SIDE_VIEW, 0.66, BOOT_FLOOR_M);
  const bootRear = skin.spot(SIDE_VIEW, 1.84, BOOT_FLOOR_M);
  const bootCentre = skin.spot(REAR_VIEW, 0, BOOT_FLOOR_M);
  const bootCorner = line(GIRTH, glassLow, [1.78, 0.86], bootRear);
  const screenCentre = skin.spot(TOP_VIEW, 0, -0.79);
  const screenLow = line(TOP_VIEW, screenCentre, [0.35, -0.767], pillarFoot);
  const doorWindowRear = skin.spot(SIDE_VIEW, 0.475, 0.862);
  const doorWindowTop = skin.spot(SIDE_VIEW, 0.441, 1.259);
  const doorWindowFront = skin.spot(SIDE_VIEW, -0.632, 0.843);
  const doorWindowBend = skin.spot(SIDE_VIEW, -0.07, 1.253);

  return {
    bonnet: skin.loop(
      [bonnetFront, lidInner, lidRear, bonnetSide, cowlFront, line(TOP_VIEW, cowlCentre, noseCentre)],
      [0, 0.004, 0.045, 0.006, 0.012, 0],
    ),
    lid: skin.loop([lidRear, lidInner, lidFront, lidOuter], [0.006, 0.045, 0.004, 0.004]),
    podFace: skin.loop(
      [lidFront, faceOuter, line(FRONT_VIEW, faceLowOuter, faceLowInner), faceInner],
      0.004,
    ),
    cornerLamp: skin.loop(
      [
        cornerLampTop,
        line(SIDE_VIEW, cornerLampRear, cornerLampLow),
        line(NOSE_WALL, cornerLampLow, faceLowOuter),
        faceOuter,
      ],
      0.004,
    ),
    podSides: [
      [...lidInner, ...faceInner],
      [...lidOuter, ...faceOuter],
    ],
    wing,
    door: skin.loop([doorFront, doorSill, doorRear, doorTop, doorPillar], [0.008, 0.02, 0.02, 0.012, 0.03]),
    quarter,
    hatch: skin.loop(
      [hatchGap, windowTopRear, hatchSide, garnishTop, hatchCentreLine],
      [0, 0.004, 0.012, 0.01, 0],
    ),
    garnish: [
      skin.loop(
        [
          line(TAIL_WALL, garnishCentre, splitTop),
          line(TAIL_WALL, splitTop, splitMiddle),
          garnishLow,
          line(TAIL_WALL, middleCentre, garnishCentre),
        ],
        0.003,
      ),
      skin.loop(
        [
          line(TAIL_WALL, splitTop, [0.6, GARNISH_TOP_M], lampTop),
          line(SIDE_VIEW, lampTop, panelTop),
          lampLineTop,
          line(TAIL_WALL, splitMiddle, splitTop),
        ],
        0.003,
      ),
    ],
    tailCorner: panelTop,
    platePanel: skin.loop(
      [
        garnishLow,
        line(TAIL_WALL, splitMiddle, splitLow),
        line(TAIL_WALL, splitLow, lowCentre),
        line(TAIL_WALL, lowCentre, middleCentre),
      ],
      0.003,
    ),
    lampPanel: skin.loop(
      [
        lampLineTop,
        line(SIDE_VIEW, panelTop, lampCorner),
        lampLineLow,
        line(TAIL_WALL, splitLamp, splitMiddle),
      ],
      0.004,
    ),
    underLamp: skin.loop(
      [
        lampLineLow,
        line(SIDE_VIEW, lampCorner, tailLow),
        line(TAIL_WALL, tailLow, [0.6, BEHIND_BUMPER_M], splitLow),
        line(TAIL_WALL, splitLow, splitLamp),
      ],
      0.004,
    ),
    cowl: skin.loop(
      [cowlFront, wingRear, screenLow, line(TOP_VIEW, screenCentre, cowlCentre)],
      0,
    ),
    windscreen: skin.loop(
      [screenLow, doorPillar, headerLine, line(TOP_VIEW, roofFront, screenCentre)],
      [0, 0.01, 0.014, 0],
    ),
    doorWindow: skin.loop(
      [
        line(SIDE_VIEW, doorWindowFront, [-0.036, 0.854], doorWindowRear),
        line(SIDE_VIEW, doorWindowRear, [0.4615, 1.06], doorWindowTop),
        line(SIDE_VIEW, doorWindowTop, [0.19, 1.2585], doorWindowBend),
        line(SIDE_VIEW, doorWindowBend, [-0.24, 1.131], [-0.467, 0.973], doorWindowFront),
      ],
      [0.012, 0.018, 0.022, 0.1],
    ),
    quarterWindow: skin.loop(
      [windowTopFront, windowTopRear, windowBack, windowBottom, windowPillar],
      [0.02, 0, 0.012, 0.02, 0.02],
    ),
    hatchGlass: skin.loop(
      [
        glassTopLine,
        glassSide,
        glassLowLine,
        line(TOP_VIEW, glassLowCentre, glassTopCentre),
      ],
      [0, 0.03, 0.03, 0],
    ),
    fuelLid: skin.loop(
      [
        line(SIDE_VIEW, [1.42, 0.724], [1.598, 0.728]),
        line(SIDE_VIEW, [1.598, 0.728], [1.601, 0.566]),
        line(SIDE_VIEW, [1.601, 0.566], [1.426, 0.562]),
        line(SIDE_VIEW, [1.426, 0.562], [1.42, 0.724]),
      ],
      0.02,
    ),
    lining: skin.loop(
      [
        doorPillar,
        headerLine,
        line(TOP_VIEW, roofFront, glassTopCentre),
        glassTopLine,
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
        glassLowLine,
        bootCorner,
        line(TAIL_WALL, bootRear, [0.5, BOOT_FLOOR_M], bootCentre),
        line(REAR_VIEW, bootCentre, glassLowCentre),
      ],
      0,
    ),
    frontFlare: arch(
      frontAxle,
      onArch(frontAxle, SILL_BOTTOM_M, -1),
      onArch(frontAxle, 0.53, 1),
    ),
    rearFlare: arch(rearAxle, onArch(rearAxle, 0.5, -1), onArch(rearAxle, SILL_BOTTOM_M, 1)),
  };
}

/** 每扇窗的黑膠條多寬。 */
export const FRAME_M = { windscreen: 0.022, door: 0.014, quarter: 0.024, hatch: 0.016 } as const;

/** 雙色車漆的分界：腰線下面一點點，以下是黑的。 */
export const STRIPE = { topYM: creaseY(0) - 0.012, risePerM: creaseY(1) - creaseY(0) } as const;

/** 右半邊的鈑金與車窗（後葉子板另外做：左右不一樣）。 */
export function buildLiftbackBody(skin: Skin, lines: LiftbackLines, body: Buckets<HeroPart>): void {
  const paint = body.of('paint');
  const dark = body.of('dark');
  const window = 0.006;
  const creases = sideCreases(skin);
  const bonnetFolds = [-0.012, 0, 0.012].map((aside) =>
    skin.trace(
      TOP_VIEW,
      [-0.9, -1.3, -1.7, -1.84].map((z) => [bonnetFoldX(z) + aside, z] as const),
    ),
  );
  skin.panel(paint, dark, BONNET_WRAP, lines.bonnet, [], GAP_M, bonnetFolds);
  skin.panel(paint, dark, GIRTH, lines.wing, [], GAP_M, creases);
  skin.panel(
    paint,
    dark,
    GIRTH,
    lines.door,
    [{ loop: lines.doorWindow, edge: window }],
    GAP_M,
    creases,
  );
  skin.panel(paint, dark, HATCH_WRAP, lines.hatch, [{ loop: lines.hatchGlass, edge: window }], GAP_M);
  skin.fill(dark, TOP_VIEW, lines.cowl, [], 0, 0.012);
  glaze(skin, body, TOP_VIEW, lines.windscreen, FRAME_M.windscreen);
  glaze(skin, body, SIDE_VIEW, lines.doorWindow, FRAME_M.door);
  glaze(skin, body, SIDE_VIEW, lines.quarterWindow, FRAME_M.quarter);
  glaze(skin, body, TOP_VIEW, lines.hatchGlass, FRAME_M.hatch);
}

/** 側面腰線那一階的摺線。 */
function sideCreases(skin: Skin): SurfaceLine[] {
  return creaseLines(-1.8, 1.9).map((knots) => skin.trace(SIDE_VIEW, knots));
}

/** 兩邊的後葉子板（連著車頂與門檻）：油箱蓋只在右邊。 */
export function buildLiftbackQuarters(
  skin: Skin,
  lines: LiftbackLines,
  body: Buckets<HeroPart>,
): void {
  const paint = body.of('paint');
  const dark = body.of('dark');
  const creases = sideCreases(skin);
  body.moved(new Matrix4().makeScale(-1, 1, 1), () =>
    skin.panel(paint, dark, GIRTH, lines.quarter, [], GAP_M, creases),
  );
  const { fuelLid } = lines;
  skin.panel(paint, dark, GIRTH, lines.quarter, [{ loop: fuelLid, edge: 'gap' }], GAP_M, creases);
  skin.panel(paint, dark, GIRTH, fuelLid, [], GAP_M, creases);
}
