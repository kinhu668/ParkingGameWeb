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
 * @param reach 這條街往外畫到多遠（斜坡只到坡的那一頭）
 */
export function farBlock(corner: number, curb: number, radius = CORNER_RADIUS_FT, reach = HORIZON_FT): BlockPlan {
  const [east, south] = [Math.sign(corner), Math.sign(curb)];
  const x = corner + east * CROSS_STREET_FT;
  const points = [at(east * reach, curb), at(x, curb, radius), at(x, south * HORIZON_FT)];
  const back = [
    { x: x + east * FAR_WALK_FT, z: south * HORIZON_FT },
    { x: x + east * FAR_WALK_FT, z: curb + south * FAR_WALK_FT },
    { x: east * reach, z: curb + south * FAR_WALK_FT },
  ];
  // 車道在右手邊：西北與東南的從街上走進橫街，另外兩個反過來走。
  const forward = east === south;
  return { curbs: [{ paint: 'plain', points: forward ? points : points.reverse() }], back: forward ? back : back.reverse(), far: true };
}

/** 住宅的車庫口寬 10 ft：中間 7 ft 平的、兩邊各 1.5 ft 的斜翼，往裡 4 ft 升到人行道的高度。 */
const DRIVEWAY_FT = 10;
/** 平地上，鋪面在門底下再往裡多鋪一點（門退在正面後面）；坡上的門前要接平，那一塊房子自己鋪（recess: 0）。 */
const DOOR_RECESS_FT = 3.2;

/** 街的一側：人行道走到路口、轉進橫街。 */
interface StreetSidePlan {
  /** 路口：橫街的近側路緣（x），與這條街的路緣（z）；正的在東邊、南邊。 */
  readonly corner: number;
  readonly curb: number;
  /** 街的另一頭畫到哪個 x；人行道多深。 */
  readonly end: number;
  readonly walk: number;
  /** 路口這一端從哪個 x 開始漆紅。 */
  readonly redFrom: number;
  /** 車庫口的西端；兩邊各漆多長的紅線（不給 = 2 ft）。 */
  readonly driveways: readonly number[];
  readonly tipFt?: number;
  /** 鋪面往正面後面多鋪多少。 */
  readonly recess?: number;
}

/** 一側的街廓、車庫口的坡道，與路緣後面高起來的地方（SitePlan 的 blocks、ramps、raised）。 */
export function streetSide({ corner, curb, end, walk, redFrom, driveways, tipFt = 2, recess = DOOR_RECESS_FT }: StreetSidePlan): {
  readonly block: BlockPlan;
  readonly ramps: readonly RampPlan[];
  readonly raised: readonly RectFt[];
} {
  const [east, south] = [Math.sign(corner), Math.sign(curb)];
  const turn = corner - east * CORNER_RADIUS_FT;
  const [paintEnd, far] = [curb + south * (CORNER_RADIUS_FT + CORNER_PAINT_FT), south * HORIZON_FT];
  const [inner, back] = [corner - east * walk, curb + south * (walk + recess)];
  const tips = driveways.flatMap((west): PaintedSpan[] => [
    [west - tipFt, west, 'red'],
    [west + DRIVEWAY_FT, west + DRIVEWAY_FT + tipFt, 'red'],
  ]);
  const around = [at(redFrom, curb), at(corner, curb, CORNER_RADIUS_FT), at(corner, paintEnd)];
  const cross = [at(corner, paintEnd), at(corner, far)];
  const rear = [{ x: inner, z: far }, { x: inner, z: back }, { x: end, z: back }];
  // 車道在右手邊：東北與西南的從街上走進橫街，另外兩個反過來走。
  const block: BlockPlan =
    east !== south
      ? { curbs: [...straightCurb(curb, end, redFrom, tips), { paint: 'red', points: around }, { paint: 'plain', points: cross }], back: rear }
      : {
          curbs: [{ paint: 'plain', points: cross.reverse() }, { paint: 'red', points: around.reverse() }, ...straightCurb(curb, redFrom, end, tips)],
          back: rear.reverse(),
        };
  const deep = curb + south * Math.max(walk + recess, CORNER_RADIUS_FT);
  const rect = (x0: number, x1: number, z0: number, z1: number): RectFt => [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)];
  const edges = [Math.min(end, turn), ...[...driveways].sort((a, b) => a - b).flatMap((west) => [west, west + DRIVEWAY_FT]), Math.max(end, turn)];
  return {
    block,
    ramps: driveways.map((west) => ({ x: west + DRIVEWAY_FT / 2, z: curb, half: 3.5, flare: 1.5, run: 4, ...(south > 0 ? { up: 'south' as const } : {}) })),
    raised: [
      ...Array.from({ length: edges.length / 2 }, (_, index) => rect(edges[2 * index] ?? end, edges[2 * index + 1] ?? turn, curb, deep)),
      rect(turn, corner, deep, south * 110),
    ],
  };
}
