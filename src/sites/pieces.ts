// 各基地共用的小塊：車格線、無障礙通道的斜線、擋在界線外的車、一排排停著的鄰車。單位與方向同 sitePlan.ts。
import { mToFt } from '../core/units';
import { carModelDimsM, type CarModelId } from '../vehicle/carModels';
import type { LineFt, RectFt, SiteCar, StripePlan } from './sitePlan';

const LINE_WIDTH_FT = 0.33;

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

/** 無障礙通道：45 度的藍斜線，每 3 ft 一條，再加靠走道那一邊的框。 */
export function accessAisle([x0, z0, x1, z1]: RectFt, laneEdge: LineFt): StripePlan[] {
  const lines = [stripe(laneEdge, 'blue')];
  const depth = z1 - z0;
  for (let start = x0 - depth; start < x1; start += 3) {
    const from = Math.max(start, x0);
    const to = Math.min(start + depth, x1);
    if (to - from > 0.5) {
      lines.push(stripe([from, z1 - (from - start), to, z1 - (to - start)], 'blue'));
    }
  }
  return lines;
}

/** 停在界線外的車：保險桿離界線 0.3 ft，回傳車身中心沿車長方向的座標（side：在界線的哪一側）。 */
export function besideBound(bound: number, side: 1 | -1, model: CarModelId): number {
  return bound + side * (0.3 + mToFt(carModelDimsM(model).lengthM) / 2);
}

/** 一排停著的車：每一格空著（-）、停一台（c）或倒車停（r）。noseDeg 是車頭朝裡停的方向。 */
export interface ParkedRow {
  readonly x: number;
  readonly noseDeg: number;
  readonly stalls: string;
}

/** 日常車款輪著停；不是每一格都一樣滿。 */
const EVERYDAY: readonly CarModelId[] = ['midsize', 'crossover', 'hatchback', 'pickup', 'crossover', 'midsize', 'hatchback'];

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
      const count = turn + row * 5 + stall;
      // 沒有人停得完全在正中間。
      const nudge = ((count * 0.618) % 1) - 0.5;
      return [
        {
          x: x + nudge * 1.2,
          z: firstZ - 9 * stall + nudge * 0.7,
          headingDeg: noseDeg + (mark === 'r' ? 180 : 0) + nudge * 2,
          model: EVERYDAY[count % EVERYDAY.length] ?? 'midsize',
          variant: (count * 0.381966 + 0.2) % 1,
        },
      ];
    }),
  );
}
