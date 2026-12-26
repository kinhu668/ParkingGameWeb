// 街道本身就能開的關（SitePlan.street = null）共用的小塊：路口、行人穿越道與它的坡道、雙黃線、停車格的 T 形標線、隔著路口的街廓。
// 街都是東西向；單位與方向同 sitePlan.ts。
import type { CurbPoint } from '../props/curbs';
import { stripe } from './pieces';
import type { BlockPlan, CurbRun, RampPlan, RectFt, StripePlan } from './sitePlan';

export const at = (x: number, z: number, radius?: number): CurbPoint => (radius === undefined ? { x, z } : { x, z, radius });

/** 一段直的路緣上，漆了顏色的一段：從哪個 x 到哪個 x。 */
export type PaintedSpan = readonly [from: number, to: number, paint: Exclude<CurbRun['paint'], 'plain'>];

/** 一段東西向的直路緣，從 from 走到 to：painted 以外的不漆。 */
export function straightCurb(z: number, from: number, to: number, painted: readonly PaintedSpan[]): CurbRun[] {
  const east = to > from;
  const spans = painted
    .map(([a, b, paint]) => ({ start: east ? a : b, end: east ? b : a, paint }))
    .sort((a, b) => (east ? a.start - b.start : b.start - a.start));
  const runs: CurbRun[] = [];
  let x = from;
  for (const { start, end, paint } of [...spans, { start: to, end: to, paint: 'plain' as const }]) {
    if (start !== x) {
      runs.push({ paint: 'plain', points: [at(x, z), at(start, z)] });
    }
    if (end !== start) {
      runs.push({ paint, points: [at(start, z), at(end, z)] });
    }
    x = end;
  }
  return runs;
}

/** 雙黃線。 */
export const centerLines = (x0: number, x1: number, z = 0): StripePlan[] => [-0.36, 0.36].map((side) => stripe([x0, z + side, x1, z + side], 'yellow'));

/** 行人穿越道：一條一條 2 ft 寬的白漆，順著車的方向；zs 是每一條的中心。 */
export const crosswalk = (x0: number, x1: number, zs: readonly number[]): StripePlan[] => zs.map((z) => stripe([x0, z, x1, z], 'white', 2));

/** 路邊停車格的 T 形標線：離路緣 8 ft 的一橫、往路緣的一直。 */
export function parkingTees(curb: number, xs: readonly number[]): StripePlan[] {
  const [edge, stem] = [8, 4.6].map((out) => curb - Math.sign(curb) * out) as [number, number];
  return xs.flatMap((x) => [stripe([x, edge, x, stem]), stripe([x - 1.2, edge, x + 1.2, edge])]);
}

/** 路口的轉角：半徑多大；漆紅漆到圓角過去多遠。 */
export const CORNER_RADIUS_FT = 15;
export const CORNER_PAINT_FT = 5;

/** 行人穿越道在轉角的坡道：坡底落在圓弧上離車道最遠的那一點；tiles 是坡底的警示磚。corner、curb 同 farBlock。 */
export function cornerRamp(corner: number, curb: number): { readonly ramp: RampPlan; readonly tiles: RectFt } {
  const [half, south] = [2.75, curb > 0];
  const x = corner - Math.sign(corner) * 6.75;
  const z = curb + Math.sign(curb) * (CORNER_RADIUS_FT - Math.sqrt(CORNER_RADIUS_FT ** 2 - (6.75 + half + 1.5) ** 2));
  return {
    ramp: { x, z, half, ...(south ? { up: 'south' } : {}) },
    tiles: south ? [x - half, z, x + half, z + 3] : [x - half, z - 3, x + half, z],
  };
}

/** 橫街 40 ft 寬、人行道 12 ft；街廓往外畫到這裡。 */
const CROSS_STREET_FT = 40;
const FAR_WALK_FT = 12;
const HORIZON_FT = 420;

/**
 * 隔著橫街的下一個街廓，路口的一個角。
 * @param corner 這一側的路口：橫街的近側路緣（x）
 * @param curb 這條街的路緣（z）；正的在南邊
 */
export function farBlock(corner: number, curb: number, radius = CORNER_RADIUS_FT): BlockPlan {
  const [east, south] = [Math.sign(corner), Math.sign(curb)];
  const x = corner + east * CROSS_STREET_FT;
  const points = [at(east * HORIZON_FT, curb), at(x, curb, radius), at(x, south * HORIZON_FT)];
  const back = [
    { x: x + east * FAR_WALK_FT, z: south * HORIZON_FT },
    { x: x + east * FAR_WALK_FT, z: curb + south * FAR_WALK_FT },
    { x: east * HORIZON_FT, z: curb + south * FAR_WALK_FT },
  ];
  // 車道在右手邊：西北與東南的從街上走進橫街，另外兩個反過來走。
  const forward = east === south;
  return { curbs: [{ paint: 'plain', points: forward ? points : points.reverse() }], back: forward ? back : back.reverse(), far: true };
}
