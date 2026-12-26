// 基地旁邊的街道：路緣與溝緣連續通過車道開口（人行道在兩側往下斜到平）、中央分隔島、對面的路緣與人行道。
// 每一關的斷面都一樣（STREET_FT），照「街在南邊」蓋好，再整組轉到街在的那一邊。單位是英尺。
import type { BufferGeometry } from 'three';
import { STREET_FT as S, type HedgePlan, type StreetPlan } from '../sites/sitePlan';
import {
  CURB_FLUSH_FT,
  CURB_HEIGHT_FT,
  CURB_RED,
  curbProfile,
  sweepProfile,
  traceCurb,
  type ProfilePoint,
  type TraceOptions,
} from './curbs';
import { CONCRETE, CONCRETE_GUTTER, FLOW_LINE, PAINT_COLORS, SLAB_LIFT_FT, paintStripe, pave } from './paving';

/** 街道往兩頭畫多遠；路緣的伸縮縫只畫到 JOINTS_TO（再遠看不出來）。 */
const HALF_FT = 420;
const JOINTS_TO_FT = 130;

/** 街邊的路緣與人行道在沿街的座標 along 這裡多高：開口處降到平，兩側各一段斜坡。 */
function frontageHeight({ driveways }: StreetPlan, along: number): number {
  const out = Math.min(...driveways.map(([from, to]) => Math.max(from - along, along - to)));
  return Math.min(CURB_HEIGHT_FT, Math.max(CURB_FLUSH_FT, (out / S.dipRun) * CURB_HEIGHT_FT));
}

/** 街道的一條路緣，沿 x 走（direction：往東或往西，高的那一側在左手邊）。turns 是高度轉折的 x。 */
function curbLine(
  z: number,
  direction: 1 | -1,
  strips: readonly (readonly ProfilePoint[])[],
  heightAt: (x: number) => number = () => CURB_HEIGHT_FT,
  turns: readonly number[] = [],
): BufferGeometry[] {
  const line = (xs: readonly number[], options?: TraceOptions): BufferGeometry =>
    sweepProfile(traceCurb(xs.map((x) => ({ x: direction * x, z, height: heightAt(direction * x) })), options), strips);
  return [line([-HALF_FT, -JOINTS_TO_FT]), line([-JOINTS_TO_FT, ...turns, JOINTS_TO_FT], { jointFt: 10 }), line([JOINTS_TO_FT, HALF_FT])];
}

/** 街道的零件，依材質分開。 */
export interface StreetParts {
  readonly concrete: BufferGeometry[];
  readonly redCurbs: BufferGeometry[];
  readonly mulch: BufferGeometry[];
  readonly paint: BufferGeometry[];
  readonly groundCover: BufferGeometry[];
}

/** @param coverHeightFt 地被比柏油高多少 */
export function createStreetParts(street: StreetPlan, mulchColor: number, coverColor: number, coverHeightFt: number): StreetParts {
  const near = street.curb;
  const [medianNear, medianFar, farCurb] = [near + S.median, near + S.median + S.medianWidth, near + S.farCurb];
  const across = (z0: number, z1: number) => [-HALF_FT, z0, HALF_FT, z1] as const;
  const dips = street.driveways.flatMap(([from, to]) => [from - S.dipRun, from, to, to + S.dipRun]);
  const height = (along: number): number => frontageHeight(street, along);
  const curb = curbProfile(CONCRETE);
  const red = curbProfile(CURB_RED);
  // 街邊的 curb 與 24 吋的 gutter 一起澆。
  const gutter = [
    { inFt: -S.gutter, rise: 0, y: SLAB_LIFT_FT, color: CONCRETE_GUTTER },
    { inFt: -0.45, rise: 0, y: SLAB_LIFT_FT, color: CONCRETE_GUTTER },
    { inFt: 0.02, rise: 0, y: SLAB_LIFT_FT, color: FLOW_LINE },
  ];
  const parts: StreetParts = {
    concrete: [
      ...curbLine(near, 1, [gutter, ...curb], height, dips),
      pave(across(near - S.walk - 0.1, near - 0.5), { heightAt: height, jointX: 5, breaksX: dips, skirt: true }),
      ...curbLine(farCurb, -1, [gutter, ...curb]),
      pave(across(farCurb + 0.5, farCurb + 0.5 + S.farWalk), { jointX: 5 }),
    ],
    redCurbs: [...curbLine(medianNear, -1, red), ...curbLine(medianFar, 1, red)],
    mulch: [pave(across(medianNear + 0.4, medianFar - 0.4), { heightAt: () => 0.44, color: mulchColor })],
    // 路邊停車的邊線、分隔島兩旁的黃線。
    paint: ([
      [medianNear - 1, 'yellow'],
      [medianFar + 1, 'yellow'],
      [near + S.parkingLine, 'white'],
      [near + S.farParkingLine, 'white'],
    ] as const).map(([z, color]) => paintStripe(across(z, z), 0.33, PAINT_COLORS[color])),
    groundCover: [pave(across(farCurb + 0.4 + S.farWalk, HALF_FT), { heightAt: () => coverHeightFt, color: coverColor })],
  };
  if (street.side === 'west') {
    // 南 → 西、東 → 南。
    for (const geometry of Object.values(parts).flat()) {
      geometry.rotateY(-Math.PI / 2);
    }
  }
  return parts;
}

/** 分隔島上的一排矮灌木：擋不到後面的鏡頭。 */
export function medianHedge({ side, curb }: StreetPlan): HedgePlan {
  const middle = curb + S.median + S.medianWidth / 2;
  return { line: side === 'south' ? [-230, middle, 230, middle] : [-middle, -230, -middle, 230], step: 4.4, size: 2 };
}
