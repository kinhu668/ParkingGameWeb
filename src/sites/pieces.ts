// 各基地共用的小塊：車格線、無障礙通道的斜線、車道開口旁的花圃轉角、街上的車、一排排停著的鄰車。單位與方向同 sitePlan.ts。
import { mToFt } from '../core/units';
import { CURB_FLUSH_FT, type CurbPoint } from '../props/curbs';
import { carModelDimsM, type CarModelId } from '../vehicle/carModels';
import { DIP_RUN_FT, sectionOf, type LineFt, type PointFt, type RectFt, type SiteCar, type SitePlan, type StreetPlan, type StreetSection, type StripePlan } from './sitePlan';

const LINE_WIDTH_FT = 0.33;

/** 路緣折線上的一點；radius 是那個角的圓角半徑，沒寫就是尖角。 */
export const at = (x: number, z: number, radius?: number): CurbPoint => (radius === undefined ? { x, z } : { x, z, radius });

export function stripe(line: LineFt, color: StripePlan['color'] = 'white', width = LINE_WIDTH_FT): StripePlan {
  return { line, width, color };
}

/** 一排車格的邊線，從走道邊（near）畫到車頭那邊（head）。朝東西的車格線在 z = at，朝南北的在 x = at。 */
export function stallLines(
  facing: 'eastWest' | 'northSouth',
  near: number,
  head: number,
  at: readonly number[],
  color: StripePlan['color'] = 'white',
): StripePlan[] {
  return at.map((edge) => stripe(facing === 'eastWest' ? [near, edge, head, edge] : [edge, near, edge, head], color));
}

/** 不能停車的地方：45 度的斜線，每 3 ft 一條。 */
export function hatching([x0, z0, x1, z1]: RectFt, color: StripePlan['color']): StripePlan[] {
  const lines: StripePlan[] = [];
  const depth = z1 - z0;
  for (let start = x0 - depth; start < x1; start += 3) {
    const from = Math.max(start, x0);
    const to = Math.min(start + depth, x1);
    if (to - from > 0.5) {
      lines.push(stripe([from, z1 - (from - start), to, z1 - (to - start)], color));
    }
  }
  return lines;
}

/** 無障礙通道：藍斜線，再加靠走道那一邊的框。 */
export const accessAisle = (rect: RectFt, laneEdge: LineFt): StripePlan[] => [stripe(laneEdge, 'blue'), ...hatching(rect, 'blue')];

/** 沿街的座標（沿著街、離原點多遠）換成世界座標：街在南邊的樣子整組轉到街在的那一邊。 */
const onStreet = ({ side }: StreetPlan, along: number, out: number): PointFt =>
  side === 'south' ? { x: along, z: out } : { x: -out, z: along };

/** 花圃在車道開口旁邊的轉角：跟著人行道斜到平。side：花圃在開口的哪一側（沿街的座標大的那一側 = 1）；照花圃逆時針的走法排。 */
export function throatCorner(street: StreetPlan, edge: number, side: 1 | -1): CurbPoint[] {
  const back = street.curb - sectionOf(street).walk;
  const corner = [
    onStreet(street, edge, back - 3),
    { ...onStreet(street, edge, back), radius: 0, height: CURB_FLUSH_FT },
    onStreet(street, edge + side * DIP_RUN_FT, back),
  ];
  return side === 1 ? corner : corner.reverse();
}

type Lane = keyof StreetSection['lanes'];
/** 車頭的方向（街在南邊時；靠右行駛）。 */
const LANE_HEADING_DEG: Readonly<Record<Lane, number>> = { curbside: 270, near: 270, far: 90, farCurbside: 90 };

/** 街上的一台車；along 是車身中心沿街的座標。 */
export function streetCar(street: StreetPlan, along: number, lane: Lane, model: CarModelId, variant: number): SiteCar {
  const headingDeg = (LANE_HEADING_DEG[lane] + (street.side === 'west' ? 90 : 0)) % 360;
  return { ...onStreet(street, along, street.curb + sectionOf(street).lanes[lane]), headingDeg, model, variant };
}

/**
 * 可以開的範圍在街上的兩頭（沿街的座標 from、to）：各一台等紅燈的車與一台路邊停的車，保險桿離界線 0.3 ft。每一級畫質都有。
 * wholeStreet：開得到對向車道的街，對向也一樣堵起來。
 */
export function boundaryCars(street: StreetPlan, from: number, to: number, wholeStreet = false): SiteCar[] {
  const beside = (side: 1 | -1, lane: Lane, model: CarModelId, variant: number): SiteCar =>
    ({ ...streetCar(street, (side === 1 ? to : from) + side * (0.3 + mToFt(carModelDimsM(model).lengthM) / 2), lane, model, variant), always: true });
  return [
    beside(-1, 'near', 'midsize', 0.12),
    beside(1, 'near', 'crossover', 0.5),
    beside(-1, 'curbside', 'pickup', 0.25),
    beside(1, 'curbside', 'hatchback', 0.8),
    ...(wholeStreet
      ? [beside(-1, 'far', 'crossover', 0.66), beside(1, 'far', 'midsize', 0.3), beside(-1, 'farCurbside', 'hatchback', 0.42), beside(1, 'farCurbside', 'suv', 0.94)]
      : []),
  ];
}

/** 一排停著的車：每一格空著（-）、停一台（c）或倒車停（r）。noseDeg 是車頭朝裡停的方向。 */
export interface ParkedRow {
  readonly x: number;
  readonly noseDeg: number;
  readonly stalls: string;
}

/** 日常車款輪著停；不是每一格都一樣滿。 */
const EVERYDAY: readonly CarModelId[] = ['midsize', 'crossover', 'hatchback', 'pickup', 'crossover', 'midsize', 'hatchback'];

/** 第 count 台停著的車：車款、車色，與停得多偏（−0.5 到 0.5；沒有人停得完全在正中間）。 */
const everyday = (count: number): Pick<SiteCar, 'model' | 'variant'> & { readonly nudge: number } => ({
  model: EVERYDAY[count % EVERYDAY.length] ?? 'midsize',
  variant: (count * 0.381966 + 0.2) % 1,
  nudge: ((count * 0.618) % 1) - 0.5,
});

/**
 * 南北向的幾排車：從最南邊的那一格（中心在 firstZ）一格一格往北數，每一格先給前面的排，低畫質只留得下幾台時每一排都有。
 * @param turn 從第幾台開始輪車款與車色
 */
export function parkedRows(rows: readonly ParkedRow[], firstZ: number, turn = 0): SiteCar[] {
  const longest = Math.max(...rows.map(({ stalls }) => stalls.length));
  return Array.from({ length: longest }, (_, stall) => stall).flatMap((stall) =>
    rows.flatMap(({ x, noseDeg, stalls }, row) => {
      const mark = stalls[stall];
      if (mark === undefined || mark === '-') {
        return [];
      }
      const { nudge, ...car } = everyday(turn + row * 5 + stall);
      return [{ x: x + nudge * 1.2, z: firstZ - 9 * stall + nudge * 0.7, headingDeg: noseDeg + (mark === 'r' ? 180 : 0) + nudge * 2, ...car }];
    }),
  );
}

/** 東西向的一排車：從最西邊的那一格（中心在 firstX）一格一格往東數，每格寬 pitch。noseDeg、stalls 同 ParkedRow，turn 同 parkedRows。 */
export function parkedRow(z: number, noseDeg: number, firstX: number, pitch: number, stalls: string, turn = 0): SiteCar[] {
  return [...stalls].flatMap((mark, stall) => {
    if (mark === '-') {
      return [];
    }
    const { nudge, ...car } = everyday(turn + stall);
    return [{ x: firstX + pitch * stall + nudge * 0.7, z: z + nudge * 1.2, headingDeg: noseDeg + (mark === 'r' ? 180 : 0) + nudge * 2, ...car }];
  });
}

/** 兩端是圓頭的安全島：四個角補上圓弧裡面的鋪面。 */
export const roundedIsland = ([x0, z0, x1, z1]: RectFt, radius: number): SitePlan['cornerFills'][number][] => [
  { x: x0, z: z0, radius, sideX: 1, sideZ: 1, convex: true },
  { x: x1, z: z0, radius, sideX: -1, sideZ: 1, convex: true },
  { x: x1, z: z1, radius, sideX: -1, sideZ: -1, convex: true },
  { x: x0, z: z1, radius, sideX: 1, sideZ: -1, convex: true },
];
