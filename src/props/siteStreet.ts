// 基地旁邊的街道：路緣與溝緣連續通過車道開口（人行道在兩側往下斜到平）、中央分隔島或雙黃線、對面的路緣與人行道。
// 斷面在 sitePlan.ts（STREET_SECTIONS）；照「街在南邊」蓋好，再整組轉到街在的那一邊。單位是英尺。
import type { BufferGeometry } from 'three';
import { CURB_BACK_FT, DIP_RUN_FT, STREET_GUTTER_FT, sectionOf, type HedgePlan, type RectFt, type StreetPlan } from '../sites/sitePlan';
import { CURB_PAINTS, curbProfile, sweepProfile, type ProfilePoint } from './curbs';
import { CURB_FLUSH_FT, CURB_HEIGHT_FT, traceCurb, type TraceOptions } from '../sites/curbPath';
import { CONCRETE, CONCRETE_GUTTER, FLOW_LINE, JOINT, PAINT_COLORS, SLAB_LIFT_FT, paintStripe, pave } from './paving';

/** 街道往兩頭畫多遠；路緣的伸縮縫只畫到 JOINTS_TO（再遠看不出來）。 */
const HALF_FT = 420;
const JOINTS_TO_FT = 130;

/** 街邊的路緣與人行道在沿街的座標 along 這裡多高：開口處降到平，兩側各一段斜坡。 */
function frontageHeight({ driveways }: StreetPlan, along: number): number {
  const out = Math.min(...driveways.map(([from, to]) => Math.max(from - along, along - to)));
  return Math.min(CURB_HEIGHT_FT, Math.max(CURB_FLUSH_FT, (out / DIP_RUN_FT) * CURB_HEIGHT_FT));
}

/** 街道的一條路緣，沿 x 走（direction：往東或往西，高的那一側在左手邊）。range 是從哪個 x 畫到哪個 x；turns 是高度轉折的 x。 */
function curbLine(
  z: number,
  direction: 1 | -1,
  strips: readonly (readonly ProfilePoint[])[],
  range: readonly [number, number],
  heightAt: (x: number) => number = () => CURB_HEIGHT_FT,
  turns: readonly number[] = [],
): BufferGeometry[] {
  // 往西走的，座標反過來。
  const [from, to] = direction === 1 ? range : [-range[1], -range[0]];
  const line = (xs: readonly number[], options?: TraceOptions): BufferGeometry =>
    sweepProfile(traceCurb(xs.map((x) => ({ x: direction * x, z, height: heightAt(direction * x) })), options), strips);
  const ends = [from, ...[-JOINTS_TO_FT, JOINTS_TO_FT].filter((x) => x > from && x < to), to];
  return ends.slice(1).map((end, index) => {
    const start = ends[index] ?? end;
    const far = start < -JOINTS_TO_FT || end > JOINTS_TO_FT;
    return line([start, ...turns.filter((x) => x > start && x < end), end], far ? undefined : { jointFt: 10 });
  });
}

/** 街邊的 curb 與 24 吋的 gutter 一起澆：路緣正面到柏油之間的那一條。 */
export const STREET_GUTTER: readonly ProfilePoint[] = [
  { inFt: -STREET_GUTTER_FT, rise: 0, y: SLAB_LIFT_FT, color: CONCRETE_GUTTER },
  { inFt: -0.45, rise: 0, y: SLAB_LIFT_FT, color: CONCRETE_GUTTER },
  { inFt: 0.02, rise: 0, y: SLAB_LIFT_FT, color: FLOW_LINE },
];

/** 路緣後面、人行道板前面的那條縫：跟板與板之間的縫一樣寬、一樣的顏色，遠看才不會變成一條虛線。 */
const WALK_FRONT_FT = CURB_BACK_FT + 0.07;
const BACK_JOINT: readonly ProfilePoint[] = [CURB_BACK_FT, WALK_FRONT_FT].map((inFt) => ({ inFt, rise: 1, color: JOINT }));

/** 地面的零件，依材質分開。 */
export interface GroundParts {
  readonly concrete: BufferGeometry[];
  /** 漆了顏色的路緣（紅、白、綠、藍）。 */
  readonly paintedCurbs: BufferGeometry[];
  readonly mulch: BufferGeometry[];
  readonly paint: BufferGeometry[];
  readonly groundCover: BufferGeometry[];
}

/**
 * @param treeWells 這一側的人行道上留給樹的洞
 * @param coverHeightFt 地被比柏油高多少
 */
export function createStreetParts(
  street: StreetPlan,
  treeWells: readonly RectFt[],
  mulchColor: number,
  coverColor: number,
  coverHeightFt: number,
): GroundParts {
  const near = street.curb;
  const section = sectionOf(street);
  const farCurb = near + section.farCurb;
  const median = section.median?.map((out) => near + out);
  const [medianNear = 0, medianFar = 0] = median ?? [];
  const { end = HALF_FT } = street;
  const whole = [-HALF_FT, end] as const;
  const across = (z0: number, z1: number) => [-HALF_FT, z0, end, z1] as const;
  const dips = street.driveways.flatMap(([from, to]) => [from - DIP_RUN_FT, from, to, to + DIP_RUN_FT]);
  const height = (along: number): number => frontageHeight(street, along);
  const curb = curbProfile(CONCRETE);
  const red = curbProfile(CURB_PAINTS.red);
  const stripes = (outs: readonly number[], color: keyof typeof PAINT_COLORS): BufferGeometry[] =>
    outs.map((out) => paintStripe(across(near + out, near + out), 0.33, PAINT_COLORS[color]));
  // 這一側的路緣：漆紅的幾段，與中間沒漆的。
  const painted = [...(street.redCurbs ?? [])].sort((a, b) => a[0] - b[0]);
  const plain = [...painted, [end, end] as const].map(([to], index) => [painted[index - 1]?.[1] ?? -HALF_FT, to] as const);
  const nearCurb = (strips: readonly (readonly ProfilePoint[])[], ranges: readonly (readonly [number, number])[]): BufferGeometry[] =>
    ranges.flatMap((range) => curbLine(near, 1, strips, range, height, dips));
  const parts: GroundParts = {
    concrete: [
      ...nearCurb([STREET_GUTTER, ...curb], plain),
      ...nearCurb([STREET_GUTTER], painted),
      ...nearCurb([BACK_JOINT], [whole]),
      pave(across(near - section.walk - 0.1, near - WALK_FRONT_FT), { heightAt: height, jointX: 5, breaksX: dips, skirt: true, holes: treeWells }),
      ...curbLine(farCurb, -1, [STREET_GUTTER, ...curb, BACK_JOINT], whole),
      pave(across(farCurb + WALK_FRONT_FT, farCurb + 0.5 + section.farWalk), { jointX: 5 }),
    ],
    paintedCurbs: [
      ...nearCurb(red, painted),
      ...(median === undefined ? [] : [...curbLine(medianNear, -1, red, whole), ...curbLine(medianFar, 1, red, whole)]),
    ],
    mulch: [
      ...(median === undefined ? [] : [across(medianNear + 0.4, medianFar - 0.4)]),
      // 伸進水泥底下一點，不露縫。
      ...treeWells.map(([x0, z0, x1, z1]) => [x0 - 0.1, z0 - 0.1, x1 + 0.1, z1 + 0.1] as const),
    ].map((rect) => pave(rect, { heightAt: () => 0.44, color: mulchColor })),
    paint: [...stripes(section.yellowLines, 'yellow'), ...stripes(section.whiteLines, 'white')],
    groundCover: [pave(across(farCurb + 0.4 + section.farWalk, HALF_FT), { heightAt: () => coverHeightFt, color: coverColor })],
  };
  if (street.side === 'west') {
    // 南 → 西、東 → 南。
    for (const geometry of Object.values(parts).flat()) {
      geometry.rotateY(-Math.PI / 2);
    }
  }
  return parts;
}

/** 分隔島上的一排矮灌木：擋不到後面的鏡頭。沒有分隔島就沒有。 */
export function medianHedges(street: StreetPlan): HedgePlan[] {
  const { median } = sectionOf(street);
  if (median === undefined) {
    return [];
  }
  const middle = street.curb + (median[0] + median[1]) / 2;
  return [{ line: street.side === 'south' ? [-230, middle, 230, middle] : [-middle, -230, -middle, 230], step: 4.4, size: 2 }];
}
