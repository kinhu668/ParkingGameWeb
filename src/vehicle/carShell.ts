// 停放用新車款（拉力房車、寬體房車、斜背肌肉車、敞篷跑車）共用的車殼放樣：做法與轎車的 carBody.ts 相同
// （沿車長一站一站的橫截面、摺線用重複的頂點、輪拱是車底沿圓弧抬高、車頭車尾依超橢圓收成端面），
// 但每一條特徵線（半寬、葉子板外擴、腰線、車頂線）都是車款自己給的控制點，所以同一套程式放得出四種輪廓。
// 轎車的車殼不走這裡（它的外框被測試鎖住，維持原樣）。
// 建模約定：車頭朝本地 −Z、右側 +X、輪胎著地點 y = 0、原點在車身中心的地面投影。
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import type { VehicleDetail } from '../render/quality';
import type { CarModelPart } from './carModelParts';
import { smoothMax, softenCrease, type Point3 } from './facetBuilder';

/** 一條特徵線的控制點：[沿車長的 z, 值]，z 遞增。同一個 z 連寫兩次是折角。 */
export type Knots = readonly (readonly [number, number])[];

/**
 * 通過控制點的平滑曲線（單調三次 Hermite：不會衝過控制點，連續兩點同值就是一段平的）。
 * 範圍外取端點的值。
 */
export function spline(knots: Knots): (at: number) => number {
  const slope = (index: number): number | undefined => {
    const [fromAt, fromValue] = knots[index] ?? [0, 0];
    const [toAt, toValue] = knots[index + 1] ?? [fromAt, fromValue];
    return index >= 0 && index + 1 < knots.length && toAt > fromAt
      ? (toValue - fromValue) / (toAt - fromAt)
      : undefined;
  };
  // 每個控制點的切線：兩側斜率的調和平均（異號就是 0）；端點與折角只有一側，就用那一側的斜率。
  const tangents = knots.map((_, index) => {
    const before = slope(index - 1);
    const after = slope(index);
    if (before === undefined || after === undefined) {
      return before ?? after ?? 0;
    }
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  // 每一段的兩端先排好：建一台車要查上百萬次。
  const segments = knots.flatMap(([fromAt, fromValue], index) => {
    const [toAt, toValue] = knots[index + 1] ?? [fromAt, fromValue];
    const [fromTangent = 0, toTangent = 0] = [tangents[index], tangents[index + 1]];
    return toAt > fromAt ? [{ fromAt, fromValue, fromTangent, toAt, toValue, toTangent }] : [];
  });
  const [firstAt, firstValue] = knots[0] ?? [0, 0];
  const [lastAt, lastValue] = knots[knots.length - 1] ?? [0, 0];
  return (at: number): number => {
    if (at <= firstAt) {
      return firstValue;
    }
    if (at >= lastAt) {
      return lastValue;
    }
    for (const { fromAt, fromValue, fromTangent, toAt, toValue, toTangent } of segments) {
      if (at <= toAt) {
        const span = toAt - fromAt;
        const t = (at - fromAt) / span;
        return (
          (2 * t ** 3 - 3 * t ** 2 + 1) * fromValue +
          (t ** 3 - 2 * t ** 2 + t) * span * fromTangent +
          (-2 * t ** 3 + 3 * t ** 2) * toValue +
          (t ** 3 - t ** 2) * span * toTangent
        );
      }
    }
    return lastValue;
  };
}

/** 沿車長不變的一個值，或隨位置變化的一條特徵線。 */
export type Along = number | Knots;

export function along(value: Along): (at: number) => number {
  return typeof value === 'number' ? (): number => value : spline(value);
}

/** 車頭或車尾的端面。 */
export interface ShellEnd {
  /** 端面最外的那一點比車長的一半內縮多少（凸出來補滿車長的是保險桿、擾流或車牌）。 */
  readonly insetM: number;
  /** 收圓的深度與超橢圓指數（越大越方）。 */
  readonly depthM: number;
  readonly exponent: number;
  /** 端面的上緣、下緣各往車身中心退多少（斜的車頭、往內收的下巴）。 */
  readonly leanTopM: number;
  readonly leanBottomM: number;
  /** 收圓時橫截面的上半、下半往中心壓多少（1 = 縮成一點，圓鼓鼓的端面；小 = 上下緣的圓角小，端面高而平）。 */
  readonly squashTop: number;
  readonly squashBottom: number;
  /** true = 收圓那一段的橫截面照自己的 z 取，引擎蓋、車寬順著特徵線一路走到端面；不給 = 一律用收圓起點的那一圈。 */
  readonly followsLines?: boolean;
  /**
   * 端面從側面看的輪廓（斜的尾門、中段鼓出來的保險桿）：[高度, 這個高度往車身中心退多少]，高度遞增，退的量要小於 depthM。
   * 給了就代替 leanTopM、leanBottomM；上下兩半往中心壓的量改成跟著收圓的深度走（引擎蓋前緣落在一片斜面上，正面看才不是 V 字），
   * 下緣的斜角與門檻一樣是黑的。
   */
  readonly profile?: Knots;
}

/** 車艙（有車頂的車才有）。 */
export interface ShellCabin {
  /**
   * 車頂邊線的高度（不含車頂弧度）：第一點是前擋下緣、最後一點是後擋下緣，兩點都落在腰線上。
   * 掀背車的最後一點放在車尾、高度仍是車頂：車艙一路到底，尾門就是整片端面。
   */
  readonly roof: Knots;
  /** 前擋上緣、後擋上緣的 z。 */
  readonly headerZM: number;
  readonly rearHeaderZM: number;
  /** 側窗開到這裡為止，再往後是烤漆的 C 柱。不給 = 車殼的側面全部烤漆，側窗由車款自己貼（尾端的窗台往上收的那種）。 */
  readonly sideGlassEndZM?: number;
  /**
   * 側窗上緣的高度：第一點、最後一點是側窗的前後角（落在窗台上就收成尖角），窗與車頂邊梁之間是烤漆的窗框，
   * C 柱與後葉子板連成一片。不給 = 側窗一路開到車頂邊梁。
   */
  readonly windowTop?: Knots;
  /** 側窗之間的柱子（黑色）的中線 z，與柱寬的一半。 */
  readonly pillarsZM: readonly number[];
  readonly pillarHalfWidthM: number;
  /** 車艙底部比鈑金側面每側內縮（肩線），頂部再內縮（側窗內傾）；車頂邊梁的圓角半徑。 */
  readonly tumblehomeM: number;
  readonly roofRailM: Along;
  /** 車艙往前斜（很斜的尾門）：這一站的車頂比腰線往前移多少。不給 = 直立的橫截面。 */
  readonly rakeM?: Knots;
}

export interface ShellSpec {
  readonly lengthM: number;
  readonly wheelbaseM: number;
  /** 兩根車軸的中點在車長中點的後面多遠；不給 = 0。 */
  readonly axleShiftM?: number;
  readonly wheelRadiusM: number;
  /** 輪拱比輪胎大多少、車底離地多高。 */
  readonly archGapM: number;
  readonly clearanceM: number;
  /** 鈑金的半寬、葉子板在半寬之外再鼓出多少。 */
  readonly halfWidth: Knots;
  readonly flare: Knots;
  /** 兩個輪拱之間，車門下半部往內收多少。 */
  readonly tuckM: number;
  /** 兩個輪拱之間，門板中段（門檻與腰線摺線的正中間）凹進去多少；不給 = tuckM 的四成（門板是平的）。 */
  readonly recessM?: number;
  /** 鈑金側面那條摺線（車身最寬的地方）的高度；不給 = 離地高度到腰線的 62%。 */
  readonly line?: Knots;
  /** 腰線（引擎蓋邊、窗台、行李廂蓋邊）的高度。 */
  readonly belt: Knots;
  /** 引擎蓋、車頂、行李廂蓋的中線比邊緣高多少。 */
  readonly crownM: Along;
  /** 頂面的邊緣比鈑金側面每側內縮多少、肩部的圓角有多大（圓角給控制點的話，輪拱上方也不縮小）。 */
  readonly shoulderInsetM: Along;
  readonly shoulderRoundM: Along;
  /** 側面摺線以上的鈑金，到肩部往內傾多少；不給 = 0。 */
  readonly leanM?: number;
  /** 頂面（引擎蓋、前後擋、車頂）俯視的弧度：中線比兩側往後多少（負 = 往前）；車頭、車尾收圓的起點要是 0。 */
  readonly sweep?: Knots;
  /**
   * 引擎蓋上的稜線（與葉子板的交界、中段的摺線）有多圓（softenCrease）：不給 = 銳邊，1 = 完全圓滑。
   * 給了的車款，前擋下緣那一站兩側的葉子板與車門也連成一片。
   */
  readonly hoodSoftness?: number;
  readonly cabin?: ShellCabin;
  /** 敞篷車的座艙開口（或貨斗）：頂面在這兩個 z 之間、靠中線的那幾條不畫（裡面另外做）。 */
  readonly cockpitZM?: readonly [number, number];
  /** 開口的邊緣在頂面半寬的多少比例處；不給 = COCKPIT_EDGE_T。 */
  readonly cockpitEdgeT?: number;
  readonly nose: ShellEnd;
  readonly tail: ShellEnd;
}

/** 放樣好的車殼：各材質分區的幾何，以及讓配件貼著曲面放的取樣函式。 */
export interface CarShell {
  readonly geometries: Map<CarModelPart, BufferGeometry>;
  /** 車頭、車尾端面開始收圓的 z，以及輪拱半徑。 */
  readonly noseStartZM: number;
  readonly tailStartZM: number;
  readonly archRadiusM: number;
  /** 前軸、後軸的 z。 */
  readonly axlesZM: readonly [number, number];
  /** 這一站的鈑金側面輪廓（右側）：門檻上緣 → 腰線 → 肩線 → 頂面邊緣，依序是 [x, y]。 */
  sideProfile(zM: number): [number, number][];
  /** 鈑金側面在高度 yM 的 x。 */
  sideXM(zM: number, yM: number): number;
  /** 頂面（引擎蓋、玻璃、車頂、行李廂蓋）在 (x, z) 的高度；x 超出頂面邊緣時取邊緣的高度。 */
  topYM(zM: number, xM: number): number;
  /** 頂面邊緣（引擎蓋邊、車頂邊梁內緣）的 x。 */
  topEdgeXM(zM: number): number;
  /** 車頭或車尾端面在 (x, y) 的 z。 */
  endZM(front: boolean, xM: number, yM: number): number;
  /** 沿著車身外緣走（俯視）：從車頭（或車尾）中線往右 alongM 公尺、高度 yM 的點，過了車角就貼著側面走；負的是左邊。 */
  wrapPoint(front: boolean, alongM: number, yM: number): Point3;
  /** 引擎蓋前緣的稜線（端面與頂面的交界，過了車角就是腰線）在離車頭中線 alongM 處的高度。 */
  hoodEdgeYM(alongM: number): number;
  /** 右側面（鈑金、側窗、車頂邊梁）在 z 那一站、高度 yM 的點；車艙往前斜的那一段，窗台以上的點比 z 前面。 */
  sidePoint(zM: number, yM: number): Point3;
  /** 頂面在 z 那一站、離中線 xM 的點（俯視的弧度、車頭車尾收圓的那一段都算進去）。 */
  topPoint(zM: number, xM: number): Point3;
}

/** 半圈橫截面的點數（車底中線 → 車頂中線）；整圈把左半邊鏡射回來。摺線上的點各算兩次。 */
const HALF_RING_POINTS = 24;
const RING_POINTS = 2 * HALF_RING_POINTS - 2;
const POINT = { underbodyEdge: 2, rockerTop: 4, characterLine: 7, shoulder: 10, windowBase: 12, crownCrease: 20 } as const;
/** 側面的摺線有多圓（softenCrease）。 */
export const SIDE_CREASE_SOFTNESS = 0.6;
/** 半圈上各條帶子（相鄰兩點之間）的編號。 */
const STRIP = {
  rockerEnd: 3,
  sill: 13,
  sideGlassStart: 14,
  sideGlassEnd: 15,
  topStart: 18,
  cockpitStart: 19,
} as const;
/** 頂面邊緣到座艙開口邊緣（頂面第二個點）佔半寬的比例。 */
export const COCKPIT_EDGE_T = 0.8;
/** 引擎蓋、行李廂蓋的摺線在中線到邊緣的這個比例處；摺線外側是斜面，內側幾乎是平的。 */
const CROWN_CREASE_T = 0.56;
const CROWN_SHOULDER_FRACTION = 0.74;
/** 玻璃四周留給烤漆邊框的寬度。 */
const GLASS_FRAME_M = 0.035;
/** 相鄰兩站最遠隔這麼遠、每個輪拱分幾段、車頭車尾收圓時各圈的縮放比例（最後一定是 0）。 */
const SHELL_DETAIL = {
  low: { stationStepM: 0.3, archSegments: 8, endScales: [0.985, 0.95, 0.88, 0.74, 0.45, 0] },
  high: { stationStepM: 0.13, archSegments: 18, endScales: [0.995, 0.98, 0.955, 0.92, 0.87, 0.79, 0.66, 0.4, 0] },
} as const;
const ARCH_LEG_M = 0.006;
/** 量車角那一段弧長時分幾步。 */
const CORNER_STEPS = 48;
/** 車門下半部從輪拱邊緣開始，隔多長才收到底。 */
const TUCK_BLEND_M = 0.33;

/** 0–1 之間平滑地過渡，範圍外停在 0 或 1。 */
export function smoothstep(value: number): number {
  const t = Math.min(Math.max(value, 0), 1);
  return t * t * (3 - 2 * t);
}

/** 一串由下往上的點 [x, y] 在高度 yM 的 x；yM 不在這一串的範圍裡就是 undefined。 */
function xAtHeight(profile: readonly (readonly [number, number])[], yM: number): number | undefined {
  for (let index = 0; index + 1 < profile.length; index += 1) {
    const [lowX, lowY] = profile[index] ?? [0, 0];
    const [highX, highY] = profile[index + 1] ?? [0, 0];
    if (yM >= lowY && yM <= highY && highY > lowY) {
      return lowX + ((highX - lowX) * (yM - lowY)) / (highY - lowY);
    }
  }
  return undefined;
}

interface Station {
  readonly zM: number;
  readonly sectionZM: number;
  readonly scale: number;
}

export function createCarShell(spec: ShellSpec, detail: VehicleDetail): CarShell {
  const { stationStepM, archSegments, endScales } = SHELL_DETAIL[detail];
  const halfLengthM = spec.lengthM / 2;
  const { axleShiftM = 0 } = spec;
  const axlesZM = [axleShiftM - spec.wheelbaseM / 2, axleShiftM + spec.wheelbaseM / 2] as const;
  const archRadiusM = spec.wheelRadiusM + spec.archGapM;
  const noseTipZM = -halfLengthM + spec.nose.insetM;
  const tailTipZM = halfLengthM - spec.tail.insetM;
  const noseStartZM = noseTipZM + spec.nose.depthM;
  const tailStartZM = tailTipZM - spec.tail.depthM;
  const halfWidthAt = spline(spec.halfWidth);
  const flareAt = spline(spec.flare);
  const beltAt = spline(spec.belt);
  const lineAt = spec.line === undefined ? undefined : spline(spec.line);
  const crownMAt = along(spec.crownM);
  const insetAt = along(spec.shoulderInsetM);
  const roundAt = along(spec.shoulderRoundM);
  /** 肩部的圓角最多佔側面高度的多少：沿車長給值的車款自己算好了，輪拱上方也放得下。 */
  const roundShare = typeof spec.shoulderRoundM === 'number' ? 0.3 : 0.65;
  const sweepAt = along(spec.sweep ?? 0);
  const { cabin } = spec;
  const roofRailAt = along(cabin?.roofRailM ?? 0);
  const rakeAt = along(cabin?.rakeM ?? 0);
  const windowTopAt = cabin?.windowTop === undefined ? undefined : spline(cabin.windowTop);
  const roofAt = cabin === undefined ? undefined : spline(cabin.roof);
  const cowlZM = cabin?.roof[0]?.[0] ?? 0;
  const rearBaseZM = cabin?.roof[cabin.roof.length - 1]?.[0] ?? 0;
  /** 這一站的車艙比腰線高多少。 */
  const cabinHeightM = (zM: number): number =>
    roofAt === undefined || zM <= cowlZM || zM >= rearBaseZM
      ? 0
      : Math.max(roofAt(zM) - beltAt(zM), 0);
  const cabinPeakM = Math.max(...(cabin?.roof ?? []).map(([zM]) => cabinHeightM(zM)), 1e-6);

  /** 車底高度：平常是離地高度，輪軸前後沿輪拱的圓弧抬高。 */
  const floorAt = (zM: number): number => {
    let heightM = spec.clearanceM;
    for (const axleZM of axlesZM) {
      const offsetM = zM - axleZM;
      if (Math.abs(offsetM) < archRadiusM) {
        heightM = Math.max(heightM, spec.wheelRadiusM + Math.sqrt(archRadiusM ** 2 - offsetM ** 2));
      }
    }
    return heightM;
  };

  /** 一站橫截面的右半圈（x ≥ 0），從車底中線到車頂中線，共 HALF_RING_POINTS 點。 */
  const halfSection = (zM: number): [number, number][] => {
    const doorXM = halfWidthAt(zM);
    const flareM = flareAt(zM);
    const outerXM = doorXM + flareM;
    const floorM = floorAt(zM);
    const beltM = beltAt(zM);
    const cabinM = cabinHeightM(zM);
    const fraction = cabinM / cabinPeakM;
    const sideM = beltM - floorM;
    // 門檻（下緣的黑色斜角）：輪拱裡只留一道細邊。
    const rockerM = floorM > spec.clearanceM ? 0.012 : Math.min(0.07, 0.3 * sideM);
    const roundM = Math.min(roundAt(zM), roundShare * sideM);
    const frontBlend = smoothstep((zM - axlesZM[0] - archRadiusM) / TUCK_BLEND_M);
    const rearBlend = smoothstep((axlesZM[1] - archRadiusM - zM) / TUCK_BLEND_M);
    const tuckM = spec.tuckM * frontBlend * rearBlend;
    const recessM = spec.recessM === undefined ? 0.42 * tuckM : spec.recessM * frontBlend * rearBlend;

    const baseXM = doorXM - insetAt(zM);
    const topXM = baseXM - (cabin?.tumblehomeM ?? 0) * fraction;
    const railM = Math.min(roofRailAt(zM), cabinM / 2);
    const glassTopM = beltM + cabinM - railM;
    const onGlass = (t: number, bulgeM: number): [number, number] => [
      baseXM + (topXM - baseXM) * t + bulgeM,
      beltM + (glassTopM - beltM) * t,
    ];
    const sillT = cabinM > 0 ? Math.min(0.03, 0.25 * cabinM) / (cabinM - railM) : 0;
    /** 側窗（給了 windowTop 時）的上緣在窗台到車頂邊梁的多少比例處；玻璃中段微微鼓出來。 */
    const windowT =
      windowTopAt === undefined || cabinM <= 0
        ? 0.55
        : Math.min(Math.max((windowTopAt(zM) - beltM) / (glassTopM - beltM), sillT), 1);
    const bulge = windowTopAt === undefined ? 0.012 : 0.05 * windowT * (1 - windowT);
    const roofEdgeXM = topXM - railM;
    const topM = beltM + cabinM;
    /** 頂面的弧度（0–1）：車艙段是拋物線；引擎蓋與行李廂蓋是「斜面 + 摺線 + 近乎平的中段」。 */
    const crownAt = (t: number): number => {
      if (cabinM > 0) {
        return 1 - t * t;
      }
      return t > CROWN_CREASE_T
        ? (CROWN_SHOULDER_FRACTION * (1 - t)) / (1 - CROWN_CREASE_T)
        : CROWN_SHOULDER_FRACTION + (1 - CROWN_SHOULDER_FRACTION) * (1 - (t / CROWN_CREASE_T) ** 2);
    };
    const crownM = crownMAt(zM);
    const crown = (t: number): [number, number] => [roofEdgeXM * t, topM + crownM * crownAt(t)];

    const rockerTop: [number, number] = [outerXM - 0.004 - tuckM, floorM + rockerM];
    // 腰線沿車身是直的，不跟著輪拱抬高；碰到輪拱的頂端才被頂上去。
    const lineM = smoothMax(
      lineAt?.(zM) ?? spec.clearanceM + 0.62 * (beltM - spec.clearanceM),
      rockerTop[1] + 0.3 * (beltM - roundM - rockerTop[1]),
      0.04,
    );
    const characterLine: [number, number] = [outerXM, lineM];
    const leanM = spec.leanM ?? 0;
    const shoulderEdge: [number, number] = [
      doorXM + 0.45 * flareM - 0.45 * roundM - leanM,
      beltM - 0.3 * roundM,
    ];
    const windowBase: [number, number] = [baseXM, beltM];
    const crownCrease = crown(CROWN_CREASE_T);
    return [
      [0, floorM],
      [0.55 * doorXM, floorM],
      [outerXM - 0.06 - tuckM, floorM],
      [outerXM - 0.016 - tuckM, floorM + 0.4 * rockerM],
      rockerTop,
      rockerTop,
      [outerXM - 0.002 - recessM, (rockerTop[1] + lineM) / 2],
      characterLine,
      characterLine,
      [doorXM + 0.8 * flareM - 0.1 * roundM - leanM, beltM - roundM],
      shoulderEdge,
      shoulderEdge,
      windowBase,
      windowBase,
      onGlass(sillT, 0),
      onGlass(windowT, bulge * fraction),
      [topXM, glassTopM],
      [topXM - 0.293 * railM, topM - 0.293 * railM],
      crown(1),
      crown(spec.cockpitEdgeT ?? COCKPIT_EDGE_T),
      crownCrease,
      crownCrease,
      crown(0.28),
      crown(0),
    ];
  };

  /** 頂面上離中線 xM 的點，因為俯視的弧度往後移多少（這一站的頂面邊緣在 edgeXM）。 */
  const sweepM = (zM: number, xM: number, edgeXM: number): number => sweepAt(zM) * (1 - (xM / edgeXM) ** 2);
  /** 這一站高度 yM 的點，因為車艙往前斜往前移多少：腰線是 0，車頂邊線是 rakeM。 */
  const rakeM = (zM: number, yM: number): number => {
    const cabinM = cabinHeightM(zM);
    return cabinM > 0 ? rakeAt(zM) * Math.min(Math.max((yM - beltAt(zM)) / cabinM, 0), 1) : 0;
  };

  /** 車頭或車尾收圓起點的那一圈，以及它朝哪個高度縮、腰線以下的一半有多高。 */
  const endRing = (front: boolean): { half: [number, number][]; centerYM: number; halfHeightM: number } => {
    const half = halfSection(front ? noseStartZM : tailStartZM);
    const floorM = half[0]?.[1] ?? 0;
    const beltM = half[POINT.windowBase]?.[1] ?? 0;
    return { half, centerYM: (floorM + beltM) / 2, halfHeightM: (beltM - floorM) / 2 };
  };
  const rings = { nose: endRing(true), tail: endRing(false) };

  /** 端面上縮放比例 scale 的那一圈收圓收了多深（0 = 端面最外的那一點，1 = 收圓的起點）。 */
  const capRound = (front: boolean, scale: number): number => {
    const { exponent } = front ? spec.nose : spec.tail;
    return 1 - (1 - scale ** exponent) ** (1 / exponent);
  };
  /** 端面上縮放比例 scale 的那一圈，橫截面取自哪一個 z。 */
  const capSectionZM = (front: boolean, scale: number): number => {
    const end = front ? spec.nose : spec.tail;
    if (end.followsLines !== true) {
      return front ? noseStartZM : tailStartZM;
    }
    const inwardM = end.depthM * capRound(front, scale);
    return front ? noseTipZM + inwardM : tailTipZM - inwardM;
  };

  /** 端面上縮放比例 scale 的那一圈，上半（upper）或下半的高度縮成原來的幾倍。 */
  const capSquash = (front: boolean, scale: number, upper: boolean): number => {
    const end = front ? spec.nose : spec.tail;
    const inward = end.profile === undefined ? 1 - scale : 1 - capRound(front, scale);
    return 1 - inward * (upper ? end.squashTop : end.squashBottom);
  };
  /** 端面上縮放比例 scale 的那一圈，原本高度 yM 的點縮到多高：寬度照比例縮，上下兩半各依自己的比例往中心壓。 */
  const capYM = (front: boolean, scale: number, yM: number): number => {
    const { centerYM } = front ? rings.nose : rings.tail;
    return centerYM + (yM - centerYM) * capSquash(front, scale, yM > centerYM);
  };
  /** capYM 倒過來：端面上高度 yM 的點，在縮放比例 scale 的那一圈還沒縮的時候有多高。 */
  const uncappedYM = (front: boolean, scale: number, yM: number): number => {
    const { centerYM } = front ? rings.nose : rings.tail;
    return centerYM + (yM - centerYM) / capSquash(front, scale, yM > centerYM);
  };

  const profiles = {
    nose: spec.nose.profile === undefined ? undefined : spline(spec.nose.profile),
    tail: spec.tail.profile === undefined ? undefined : spline(spec.tail.profile),
  };
  /** 端面上縮放比例 scale 的那一圈、高度 yM（已經縮過）的點的 z：超橢圓的收圓，加上端面在這個高度往車身中心退的量。 */
  const capZM = (front: boolean, scale: number, yM: number): number => {
    const end = front ? spec.nose : spec.tail;
    const ring = front ? rings.nose : rings.tail;
    const profileAt = front ? profiles.nose : profiles.tail;
    const round = capRound(front, scale);
    const v = (yM - ring.centerYM) / ring.halfHeightM;
    const leanM = (profileAt?.(yM) ?? (v > 0 ? end.leanTopM * v : -end.leanBottomM * v)) * (1 - round);
    const inwardM = end.depthM * round + leanM;
    return front ? noseTipZM + inwardM : tailTipZM - inwardM;
  };
  /** 同一點在畫出來的鈑金上的 z：profile 是曲線，鈑金在相鄰兩個頂點之間是平的，貼片要跟著鈑金；車艙的傾斜也算進去。 */
  const capSkinZM = (front: boolean, scale: number, yM: number): number => {
    const sectionZM = capSectionZM(front, scale);
    const outline =
      (front ? spec.nose : spec.tail).profile === undefined
        ? []
        : halfSection(sectionZM)
            .slice(POINT.underbodyEdge)
            .map(([, ringYM]): [number, number] => {
              const vertexYM = capYM(front, scale, ringYM);
              return [capZM(front, scale, vertexYM), vertexYM];
            });
    return (xAtHeight(outline, yM) ?? capZM(front, scale, yM)) - rakeM(sectionZM, uncappedYM(front, scale, yM));
  };

  const endZM = (front: boolean, xM: number, yM: number): number => {
    const followsLines = (front ? spec.nose : spec.tail).followsLines === true;
    const ring = front ? rings.nose : rings.tail;
    /** (x, y) 在不在縮放比例 scale 的那一圈裡面：把這一點放大回原本那一圈，數它右邊有幾條邊。 */
    const inside = (scale: number): boolean => {
      const half = followsLines ? halfSection(capSectionZM(front, scale)) : ring.half;
      const x = Math.abs(xM) / scale;
      const y = uncappedYM(front, scale, yM);
      let crossings = 0;
      for (let index = 0; index + 1 < half.length; index += 1) {
        const [ax, ay] = half[index] ?? [0, 0];
        const [bx, by] = half[index + 1] ?? [0, 0];
        if (ay > y !== by > y && x < ax + ((bx - ax) * (y - ay)) / (by - ay)) {
          crossings += 1;
        }
      }
      return crossings % 2 === 1;
    };
    // 二分法找出這一點剛好落在哪個縮放比例的那一圈上。
    let outer = 1;
    let inner = 0;
    const reachable = inside(1);
    for (let step = 0; step < 20 && reachable; step += 1) {
      const middle = (outer + inner) / 2;
      if (inside(middle)) {
        outer = middle;
      } else {
        inner = middle;
      }
    }
    return capSkinZM(front, outer, yM);
  };

  // 特徵線一定要有一站；成對靠很近的站讓轉折處（玻璃邊框、柱子邊緣）保持銳利。
  let features = [noseStartZM, tailStartZM, ...(spec.cockpitZM ?? [])];
  const creases = [noseStartZM, tailStartZM];
  if (cabin !== undefined) {
    features.push(
      ...cabin.roof.map(([zM]) => zM),
      cowlZM + GLASS_FRAME_M,
      cabin.headerZM - GLASS_FRAME_M,
      cabin.headerZM,
      cabin.rearHeaderZM,
      cabin.rearHeaderZM + GLASS_FRAME_M,
      ...(cabin.sideGlassEndZM === undefined ? [] : [cabin.sideGlassEndZM]),
      rearBaseZM - GLASS_FRAME_M,
      ...cabin.pillarsZM.flatMap((zM) => [zM - cabin.pillarHalfWidthM, zM + cabin.pillarHalfWidthM]),
      ...(cabin.windowTop ?? []).map(([zM]) => zM),
    );
    creases.push(cowlZM, cabin.headerZM, cabin.rearHeaderZM, rearBaseZM);
  }
  for (const axleZM of axlesZM) {
    for (let step = 0; step <= archSegments; step += 1) {
      features.push(axleZM - archRadiusM * Math.cos((Math.PI * step) / archSegments));
    }
    // 輪拱兩端外側各多一站：輪拱的直邊才是直的，不是斜到下一站。
    features.push(axleZM - archRadiusM - ARCH_LEG_M, axleZM + archRadiusM + ARCH_LEG_M);
  }
  // 收圓的起點以外是端面自己的圈：只有半截的車殼（皮卡的車室、貨斗各一個）、車艙一路到車尾的掀背車，特徵線會落在那裡。
  features = features.filter((zM) => zM >= noseStartZM && zM <= tailStartZM).sort((a, b) => a - b);
  // 相鄰特徵線之間太寬就等分補站；幾乎重疊的只留一站。摺線的站放兩次（兩邊的頂點法線各算各的）。
  const spaced: number[] = [];
  for (const zM of features) {
    const previous = spaced.at(-1);
    if (previous === undefined) {
      spaced.push(zM);
      continue;
    }
    const gapM = zM - previous;
    if (gapM < 0.005) {
      continue;
    }
    const pieces = Math.ceil(gapM / stationStepM);
    for (let piece = 1; piece <= pieces; piece += 1) {
      spaced.push(previous + (gapM * piece) / pieces);
    }
  }
  const middle = spaced.flatMap((zM) =>
    creases.some((creaseZM) => Math.abs(creaseZM - zM) < 1e-6) ? [zM, zM] : [zM],
  );
  const stations: Station[] = [
    ...endScales.map((scale) => ({ zM: noseTipZM, sectionZM: capSectionZM(true, scale), scale })).reverse(),
    ...middle.map((zM) => ({ zM, sectionZM: zM, scale: 1 })),
    ...endScales.map((scale) => ({ zM: tailTipZM, sectionZM: capSectionZM(false, scale), scale })),
  ];

  const positions = new Float32Array(stations.length * RING_POINTS * 3);
  stations.forEach((station, stationIndex) => {
    const front = station.zM === noseTipZM;
    const half = halfSection(station.sectionZM);
    const edgeXM = half[STRIP.topStart]?.[0] ?? 0;
    for (let ring = 0; ring < RING_POINTS; ring += 1) {
      // 前半圈是右側由下往上，後半圈是左側由上往下（鏡射）。
      const mirrored = ring >= HALF_RING_POINTS;
      const [xM, yM] = half[mirrored ? RING_POINTS - ring : ring] ?? [0, 0];
      const offset = (stationIndex * RING_POINTS + ring) * 3;
      const scaledYM = station.scale < 1 ? capYM(front, station.scale, yM) : yM;
      positions[offset] = (mirrored ? -xM : xM) * station.scale;
      positions[offset + 1] = scaledYM;
      const onTop = (mirrored ? RING_POINTS - ring : ring) >= STRIP.topStart;
      positions[offset + 2] =
        (station.scale < 1 ? capZM(front, station.scale, scaledYM) : station.zM) +
        (onTop ? sweepM(station.sectionZM, xM, edgeXM) : 0) -
        rakeM(station.sectionZM, yM);
    }
  });

  /** 外表面的一塊四邊形用哪個材質；undefined = 不畫（座艙開口）。 */
  const partOf = (from: Station, to: Station, strip: number): CarModelPart | undefined => {
    const zM = (from.zM + to.zM) / 2;
    if (from.scale < 1 || to.scale < 1) {
      const { profile } = from.zM === noseTipZM ? spec.nose : spec.tail;
      return profile !== undefined && strip <= STRIP.rockerEnd ? 'trim' : 'paint';
    }
    // 車底與門檻是黑的；輪拱的邊緣因此有一圈黑色的唇。
    if (strip <= STRIP.rockerEnd) {
      return 'trim';
    }
    if (
      spec.cockpitZM !== undefined &&
      strip >= STRIP.cockpitStart &&
      zM > spec.cockpitZM[0] &&
      zM < spec.cockpitZM[1]
    ) {
      return undefined;
    }
    if (cabin === undefined || zM <= cowlZM || zM >= rearBaseZM) {
      return 'paint';
    }
    const { windowTop, sideGlassEndZM = -Infinity } = cabin;
    const besideWindow = zM >= (windowTop?.[0]?.[0] ?? cowlZM + GLASS_FRAME_M) && zM <= sideGlassEndZM;
    if (strip === STRIP.sill) {
      // 側窗一路開到車頂邊梁的車款，窗台的黑邊從前擋連到後擋。
      return besideWindow || (windowTop === undefined && sideGlassEndZM > cowlZM) ? 'trim' : 'paint';
    }
    if (strip >= STRIP.sideGlassStart && strip <= STRIP.sideGlassEnd) {
      const frame = windowTop !== undefined && strip === STRIP.sideGlassEnd;
      if (frame || !besideWindow) {
        return 'paint';
      }
      return cabin.pillarsZM.some((pillarZM) => Math.abs(zM - pillarZM) < cabin.pillarHalfWidthM)
        ? 'trim'
        : 'glass';
    }
    if (strip >= STRIP.topStart) {
      const windshield = zM > cowlZM + GLASS_FRAME_M && zM < cabin.headerZM - GLASS_FRAME_M;
      const rearWindow = zM > cabin.rearHeaderZM + GLASS_FRAME_M && zM < rearBaseZM - GLASS_FRAME_M;
      return windshield || rearWindow ? 'glass' : 'paint';
    }
    return 'paint';
  };

  const indices = new Map<CarModelPart, number[]>();
  const corner = new Vector3();
  for (let stationIndex = 0; stationIndex + 1 < stations.length; stationIndex += 1) {
    const from = stations[stationIndex];
    const to = stations[stationIndex + 1];
    if (from === undefined || to === undefined) {
      continue;
    }
    for (let ring = 0; ring < RING_POINTS; ring += 1) {
      const strip = ring < HALF_RING_POINTS - 1 ? ring : RING_POINTS - 1 - ring;
      const part = partOf(from, to, strip);
      if (part === undefined) {
        continue;
      }
      const a = stationIndex * RING_POINTS + ring;
      const b = stationIndex * RING_POINTS + ((ring + 1) % RING_POINTS);
      const list = indices.get(part) ?? [];
      // 收成一條線或一個點的三角形（摺線的重複站、沒有車艙時疊在窗台上的那幾點）不畫。
      for (const triangle of [
        [a, b, a + RING_POINTS],
        [b, b + RING_POINTS, a + RING_POINTS],
      ] as const) {
        const [p, q, r] = triangle.map((vertex) => corner.clone().fromArray(positions, vertex * 3));
        if (p !== undefined && q !== undefined && r !== undefined && q.sub(p).cross(r.sub(p)).lengthSq() > 1e-16) {
          list.push(...triangle);
        }
      }
      indices.set(part, list);
    }
  }

  // 法線用整張外表面算，分區交界才不會有接縫。
  const whole = new BufferGeometry();
  whole.setAttribute('position', new BufferAttribute(positions, 3));
  whole.setIndex([...indices.values()].flat());
  whole.computeVertexNormals();
  const normals = whole.getAttribute('normal');
  // 車頂與擋風玻璃是連續的弧面：那一對摺線頂點的法線併回同一個（摺線只留給引擎蓋與行李廂蓋）。
  const sum = new Vector3();
  const other = new Vector3();
  stations.forEach((station, stationIndex) => {
    if (cabinHeightM(station.sectionZM) <= 0) {
      return;
    }
    for (const first of [POINT.crownCrease, RING_POINTS - POINT.crownCrease - 1]) {
      const a = stationIndex * RING_POINTS + first;
      sum.fromBufferAttribute(normals, a).add(other.fromBufferAttribute(normals, a + 1)).normalize();
      normals.setXYZ(a, sum.x, sum.y, sum.z);
      normals.setXYZ(a + 1, sum.x, sum.y, sum.z);
    }
  });

  // 端面最外的那一條中線：左右兩半的頂點各有一份，取平均、再轉成朝正前（後）方，中間才沒有一道稜。
  stations.forEach((station, stationIndex) => {
    const { followsLines, profile } = station.zM === noseTipZM ? spec.nose : spec.tail;
    if (station.scale > 0 || (followsLines !== true && profile === undefined)) {
      return;
    }
    for (let ring = 0; ring < HALF_RING_POINTS; ring += 1) {
      const right = stationIndex * RING_POINTS + ring;
      const left = stationIndex * RING_POINTS + ((RING_POINTS - ring) % RING_POINTS);
      sum.fromBufferAttribute(normals, right).add(other.fromBufferAttribute(normals, left)).setX(0).normalize();
      normals.setXYZ(right, sum.x, sum.y, sum.z);
      normals.setXYZ(left, sum.x, sum.y, sum.z);
    }
  });

  // 側面的腰線與肩線、車頭車尾的接縫：鈑金折出來的圓角，不是刀切的。
  stations.forEach((station, stationIndex) => {
    const next = stations[stationIndex + 1];
    const hasCabin = cabinHeightM(station.sectionZM) > 0;
    // 側窗收在鈑金裡的車：窗後面的 C 柱與後葉子板是連續的曲面，行李廂蓋中間也沒有引擎蓋那種摺線。
    const behindWindows = cabin?.windowTop !== undefined && station.zM > (cabin.sideGlassEndZM ?? Infinity);
    // 要圓滑的稜線：[兩側的頂點, 有多圓]。
    const softness: [number, number, number][] = [
      [POINT.characterLine, POINT.characterLine + 1, SIDE_CREASE_SOFTNESS],
      [POINT.shoulder, POINT.shoulder + 1, SIDE_CREASE_SOFTNESS],
    ];
    if (behindWindows) {
      softness.push([POINT.crownCrease, POINT.crownCrease + 1, 1]);
      if (station.scale === 1 && hasCabin) {
        softness.push([POINT.windowBase, POINT.windowBase + 1, 1]);
      }
    }
    // 引擎蓋：葉子板的頂接到引擎蓋的邊（沒有車艙的站，中間那幾點疊在一起）；前擋下緣成對的站只算引擎蓋那一個。
    if (spec.hoodSoftness !== undefined && !hasCabin && (station.zM !== cowlZM || next?.zM === station.zM)) {
      softness.push(
        [POINT.windowBase, STRIP.topStart, spec.hoodSoftness],
        [POINT.crownCrease, POINT.crownCrease + 1, spec.hoodSoftness],
      );
    }
    const base = stationIndex * RING_POINTS;
    for (const [a, b, amount] of softness) {
      softenCrease(normals, base + a, base + b, amount);
      softenCrease(normals, base + RING_POINTS - a, base + RING_POINTS - b, amount);
    }
    if (next !== undefined && next.zM === station.zM && [noseStartZM, tailStartZM].includes(next.zM)) {
      for (let ring = 0; ring < RING_POINTS; ring += 1) {
        softenCrease(normals, base + ring, base + RING_POINTS + ring, 1);
      }
    }
  });
  // 車艙前後緣成對的站只有頂上有折線，底下的葉子板與車門是同一片鈑金：給了 hoodSoftness 的車款，肩部以下併起來。
  if (spec.hoodSoftness !== undefined) {
    stations.forEach(({ zM }, stationIndex) => {
      if (stations[stationIndex + 1]?.zM !== zM || !creases.includes(zM)) {
        return;
      }
      const base = stationIndex * RING_POINTS;
      for (let point = 1; point <= POINT.shoulder + 1; point += 1) {
        for (const ring of [point, RING_POINTS - point]) {
          softenCrease(normals, base + ring, base + RING_POINTS + ring, 1);
        }
      }
    });
  }

  // 每個分區只留自己用到的頂點。
  const geometries = new Map<CarModelPart, BufferGeometry>();
  for (const [part, partIndices] of indices) {
    const remap = new Map<number, number>();
    const partPositions: number[] = [];
    const partNormals: number[] = [];
    const compact = partIndices.map((vertex) => {
      let index = remap.get(vertex);
      if (index === undefined) {
        index = remap.size;
        remap.set(vertex, index);
        partPositions.push(positions[vertex * 3] ?? 0, positions[vertex * 3 + 1] ?? 0, positions[vertex * 3 + 2] ?? 0);
        partNormals.push(normals.getX(vertex), normals.getY(vertex), normals.getZ(vertex));
      }
      return index;
    });
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(partPositions), 3));
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(partNormals), 3));
    geometry.setIndex(compact);
    geometries.set(part, geometry);
  }

  const sideProfile = (zM: number): [number, number][] =>
    halfSection(zM).slice(POINT.rockerTop + 1, POINT.windowBase + 1);
  const sideXM = (zM: number, yM: number): number => {
    const profile = sideProfile(zM);
    return xAtHeight(profile, yM) ?? profile[0]?.[0] ?? 0;
  };
  const topYM = (zM: number, xM: number): number => {
    // 從頂面邊緣往中線走：x 遞減。
    const top = halfSection(zM).slice(POINT.windowBase + 1);
    const x = Math.abs(xM);
    for (let index = 0; index + 1 < top.length; index += 1) {
      const [outerX, outerY] = top[index] ?? [0, 0];
      const [innerX, innerY] = top[index + 1] ?? [0, 0];
      if (x <= outerX && x >= innerX && outerX > innerX) {
        return outerY + ((innerY - outerY) * (outerX - x)) / (outerX - innerX);
      }
    }
    return top[0]?.[1] ?? 0;
  };
  const topEdgeXM = (zM: number): number => halfSection(zM)[STRIP.topStart]?.[0] ?? 0;

  /** 車角的那一段弧（俯視的超橢圓，寬度取收圓起點最寬的地方）：[從中線走了多遠, 走到哪一圈的縮放比例]。 */
  const cornerKnots = (front: boolean): Knots => {
    const { depthM, exponent } = front ? spec.nose : spec.tail;
    const { half } = front ? rings.nose : rings.tail;
    const halfWidthM = Math.max(...half.map(([xM]) => xM));
    const knots: [number, number][] = [[0, 0]];
    let alongM = 0;
    let fromScale = 0;
    for (let step = 1; step <= CORNER_STEPS; step += 1) {
      const scale = Math.sin((Math.PI * step) / (2 * CORNER_STEPS)) ** (2 / exponent);
      alongM += Math.hypot(
        halfWidthM * (scale - fromScale),
        depthM * (capRound(front, scale) - capRound(front, fromScale)),
      );
      knots.push([alongM, scale]);
      fromScale = scale;
    }
    return knots;
  };
  const corners = { nose: cornerKnots(true), tail: cornerKnots(false) };
  const cornerScale = { nose: spline(corners.nose), tail: spline(corners.tail) };
  /** 從中線沿車身外緣走 alongM 公尺：在端面的哪一圈，那一圈的橫截面取自哪一站；過了車角是側面上的那一站（scale = 1）。 */
  const wrapStation = (front: boolean, alongM: number): { sectionZM: number; scale: number } => {
    const pastM = Math.abs(alongM) - ((front ? corners.nose : corners.tail).at(-1)?.[0] ?? 0);
    if (pastM >= 0) {
      return { sectionZM: front ? noseStartZM + pastM : tailStartZM - pastM, scale: 1 };
    }
    const scale = (front ? cornerScale.nose : cornerScale.tail)(Math.abs(alongM));
    return { sectionZM: capSectionZM(front, scale), scale };
  };

  const sidePoint = (zM: number, yM: number): Point3 => {
    const profile = halfSection(zM).slice(POINT.rockerTop + 1, STRIP.topStart + 1);
    const topM = profile.at(-1)?.[1] ?? 0;
    return [xAtHeight(profile, Math.min(yM, topM)) ?? profile[0]?.[0] ?? 0, yM, zM - rakeM(zM, yM)];
  };

  return {
    geometries,
    noseStartZM,
    tailStartZM,
    archRadiusM,
    axlesZM,
    sideProfile,
    sideXM,
    topYM,
    topEdgeXM,
    endZM,
    wrapPoint: (front, alongM, yM) => {
      const side = alongM < 0 ? -1 : 1;
      const { sectionZM, scale } = wrapStation(front, alongM);
      if (scale === 1) {
        const [xM, , zM] = sidePoint(sectionZM, yM);
        return [side * xM, yM, zM];
      }
      const [ringXM] = sidePoint(sectionZM, uncappedYM(front, scale, yM));
      return [side * scale * ringXM, yM, capSkinZM(front, scale, yM)];
    },
    hoodEdgeYM: (alongM) => {
      const { sectionZM, scale } = wrapStation(true, alongM);
      return capYM(true, scale, beltAt(sectionZM));
    },
    sidePoint,
    topPoint: (zM, xM) => {
      const front = zM < noseStartZM;
      if (!front && zM <= tailStartZM) {
        const yM = topYM(zM, xM);
        return [xM, yM, zM + sweepM(zM, xM, topEdgeXM(zM)) - rakeM(zM, yM)];
      }
      // 收圓的那一段：由 z 反推是哪一圈（capRound 倒過來），再把那一圈的頂面縮到位。
      const { depthM, exponent } = front ? spec.nose : spec.tail;
      const round = Math.min(Math.max(front ? zM - noseTipZM : tailTipZM - zM, 0) / depthM, 1);
      const scale = Math.max((1 - (1 - round) ** exponent) ** (1 / exponent), 1e-3);
      const yM = capYM(front, scale, topYM(capSectionZM(front, scale), xM / scale));
      return [xM, yM, capSkinZM(front, scale, yM)];
    },
  };
}
