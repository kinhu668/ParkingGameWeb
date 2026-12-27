// 街道本身就能開的關（SitePlan.street = null）共用的小塊：路口、行人穿越道與它的坡道、雙黃線、停車格的 T 形標線、隔著路口的街廓。
// 街都是東西向；單位與方向同 sitePlan.ts。
import type { CurbPoint } from '../props/curbs';
import { stripe } from './pieces';
import { CURB_BACK_FT, type BlockPlan, type CurbRun, type RampPlan, type RectFt, type SitePlan, type StripePlan } from './sitePlan';

export const at = (x: number, z: number, radius?: number): CurbPoint => (radius === undefined ? { x, z } : { x, z, radius });

/** 一段直的路緣上，漆了顏色的一段：從哪個 x 到哪個 x。 */
type PaintedSpan = readonly [from: number, to: number, paint: Exclude<CurbRun['paint'], 'plain'>];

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

/** 路邊停車格的 T 形標線：離路緣 8 ft 的一橫、往路緣的一直。road：路在路緣的哪一邊（1 = 南）；不給 = 原點那一邊。 */
export function parkingTees(curb: number, xs: readonly number[], road = -Math.sign(curb)): StripePlan[] {
  const [edge, stem] = [8, 4.6].map((out) => curb + road * out) as [number, number];
  return xs.flatMap((x) => [stripe([x, edge, x, stem]), stripe([x - 1.2, edge, x + 1.2, edge])]);
}

/** 路口的轉角：半徑多大；漆紅漆到圓角過去多遠。 */
export const CORNER_RADIUS_FT = 15;
export const CORNER_PAINT_FT = 5;

/**
 * 行人穿越道在轉角的坡道，坡底落在圓弧上離車道最遠的那一點；警示磚鋪在坡底。
 * x 是橫街的路緣，curb 是這條街的路緣，inward 是人行道在 x 的哪一邊，walk 是人行道多深：窄的只做 4 ft 寬，讓開牆角。
 */
function cornerRamp(x: number, curb: number, inward: number, walk = 12): { readonly ramp: RampPlan; readonly tiles: RectFt } {
  const [half, out] = walk < 10 ? [2, 5.75] : [2.75, 6.75];
  const [south, middle] = [curb > 0, x + inward * out];
  const z = curb + Math.sign(curb) * (CORNER_RADIUS_FT + CURB_BACK_FT - Math.sqrt(CORNER_RADIUS_FT ** 2 - (out + half + 1.5) ** 2));
  return {
    ramp: { x: middle, z, half, ...(south ? { up: 'south' } : {}) },
    tiles: south ? [middle - half, z, middle + half, z + 3] : [middle - half, z - 3, middle + half, z],
  };
}

/** 橫街 40 ft 寬；街廓往外畫到這裡。 */
const CROSS_STREET_FT = 40;
const HORIZON_FT = 420;

/**
 * 隔著橫街的下一個街廓，路口的一個角。
 * @param corner 這一側的路口：橫街的近側路緣（x）
 * @param curb 這條街的路緣（z）；正的在南邊
 * @param walk 人行道多深
 * @param reach 這條街往外畫到多遠（斜坡只到坡的那一頭）
 */
export function farBlock(corner: number, curb: number, walk = 12, reach = HORIZON_FT): BlockPlan {
  const [east, south] = [Math.sign(corner), Math.sign(curb)];
  const x = corner + east * CROSS_STREET_FT;
  const points = [at(east * reach, curb), at(x, curb, CORNER_RADIUS_FT), at(x, south * HORIZON_FT)];
  const back = [
    { x: x + east * walk, z: south * HORIZON_FT },
    { x: x + east * walk, z: curb + south * walk },
    { x: east * reach, z: curb + south * walk },
  ];
  // 車道在右手邊：西北與東南的從街上走進橫街，另外兩個反過來走。
  const forward = east === south;
  return { curbs: [{ paint: 'plain', points: forward ? points : points.reverse() }], back: forward ? back : back.reverse(), far: true };
}

interface JunctionPlan {
  /** 橫街的近側路緣（x）；正的在東邊。 */
  readonly corner: number;
  /** 這條街北、南兩側的路緣（z）：路口的這一邊，與對面（不給 = 一樣）。 */
  readonly curbs: readonly [north: number, south: number];
  readonly farCurbs?: readonly [north: number, south: number];
  /** 這一邊、對面的人行道多深（不給 = 12 ft）；停止線從中線旁邊畫到 lane。 */
  readonly nearWalk?: number;
  readonly walk?: number;
  readonly lane: number;
  /** 這條街的雙黃線：這一頭從哪個 x 開始，對面畫到哪個 x。 */
  readonly from: number;
  readonly reach: number;
}

/** 橫街的雙黃線：到路口為止。 */
export const crossStreetLines = (corner: number, [north, south]: readonly [number, number]): StripePlan[] => {
  const middle = corner + (Math.sign(corner) * CROSS_STREET_FT) / 2;
  return [[-HORIZON_FT, north], [south, HORIZON_FT]].flatMap(([from = 0, to = 0]) => [-0.36, 0.36].map((side) => stripe([middle + side, from, middle + side, to], 'yellow')));
};

/** 有行人穿越道的路口：兩邊各一條穿越道、一條停止線、兩個轉角坡道與警示磚；對面的兩個街廓；兩條街的雙黃線。 */
export function junction({ corner, curbs, farCurbs = curbs, nearWalk, walk, lane, from, reach }: JunctionPlan): Pick<SitePlan, 'blocks' | 'ramps' | 'warningTiles' | 'stripes'> {
  const east = Math.sign(corner);
  const across = corner + east * CROSS_STREET_FT;
  const corners = [
    ...curbs.map((curb) => cornerRamp(corner, curb, -east, nearWalk)),
    ...farCurbs.map((curb) => cornerRamp(across, curb, east)),
  ];
  const sides = [
    { x: corner, inward: -east, curbs, end: from },
    { x: across, inward: east, curbs: farCurbs, end: reach },
  ];
  return {
    blocks: farCurbs.map((curb) => farBlock(corner, curb, walk, Math.abs(reach))),
    ramps: corners.map(({ ramp }) => ramp),
    warningTiles: corners.map(({ tiles }) => tiles),
    stripes: [
      ...sides.flatMap(({ x, inward, curbs: [north, south], end }) => {
        // 穿越道離橫街的路緣 2 ft、寬 10 ft；停止線再退 4 ft 多。車靠右，要停的那一側在 inward 的反方向。
        const [near, far, line] = [x + inward * 2, x + inward * 12, x + inward * 17];
        const bars = Array.from({ length: Math.floor((south - north - 6) / 4) + 1 }, (_, index) => north + 3 + 4 * index);
        return [
          ...crosswalk(Math.min(near, far), Math.max(near, far), bars),
          stripe([line, -inward * 0.8, line, -inward * lane], 'white', 1.5),
          ...centerLines(Math.min(line, end), Math.max(line, end)),
        ];
      }),
      ...crossStreetLines(corner, farCurbs),
    ],
  };
}

/** 住宅的車庫口寬 10 ft：中間 7 ft 平的、兩邊各 1.5 ft 的斜翼，往裡 4 ft 升到人行道的高度。 */
export const DRIVEWAY_FT = 10;
export const drivewayRamp = (west: number, curb: number): RampPlan => ({
  x: west + DRIVEWAY_FT / 2,
  z: curb + Math.sign(curb) * CURB_BACK_FT,
  half: 3.5,
  flare: 1.5,
  run: 4,
  ...(curb > 0 ? { up: 'south' } : {}),
});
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
  /** 另外漆了顏色的幾段（無障礙車格的藍）。 */
  readonly painted?: readonly PaintedSpan[];
  /** 鋪面往正面後面多鋪多少。 */
  readonly recess?: number;
}

/** 一側的街廓、車庫口的坡道，與路緣後面高起來的地方（SitePlan 的 blocks、ramps、raised）。 */
export function streetSide({ corner, curb, end, walk, redFrom, driveways, tipFt = 2, painted = [], recess = DOOR_RECESS_FT }: StreetSidePlan): {
  readonly block: BlockPlan;
  readonly ramps: readonly RampPlan[];
  readonly raised: readonly RectFt[];
} {
  const [east, south] = [Math.sign(corner), Math.sign(curb)];
  const turn = corner - east * CORNER_RADIUS_FT;
  const [paintEnd, far] = [curb + south * (CORNER_RADIUS_FT + CORNER_PAINT_FT), south * HORIZON_FT];
  const [inner, back] = [corner - east * walk, curb + south * (walk + recess)];
  const spans = [
    ...painted,
    ...driveways.flatMap((west): PaintedSpan[] => [
      [west - tipFt, west, 'red'],
      [west + DRIVEWAY_FT, west + DRIVEWAY_FT + tipFt, 'red'],
    ]),
  ];
  const around = [at(redFrom, curb), at(corner, curb, CORNER_RADIUS_FT), at(corner, paintEnd)];
  const cross = [at(corner, paintEnd), at(corner, far)];
  const rear = [{ x: inner, z: far }, { x: inner, z: back }, { x: end, z: back }];
  // 車道在右手邊：東北與西南的從街上走進橫街，另外兩個反過來走。
  const block: BlockPlan =
    east !== south
      ? { curbs: [...straightCurb(curb, end, redFrom, spans), { paint: 'red', points: around }, { paint: 'plain', points: cross }], back: rear }
      : {
          curbs: [{ paint: 'plain', points: cross.reverse() }, { paint: 'red', points: around.reverse() }, ...straightCurb(curb, redFrom, end, spans)],
          back: rear.reverse(),
        };
  const deep = curb + south * Math.max(walk + recess, CORNER_RADIUS_FT);
  const rect = (x0: number, x1: number, z0: number, z1: number): RectFt => [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)];
  const edges = [Math.min(end, turn), ...[...driveways].sort((a, b) => a - b).flatMap((west) => [west, west + DRIVEWAY_FT]), Math.max(end, turn)];
  return {
    block,
    ramps: driveways.map((west) => drivewayRamp(west, curb)),
    raised: [
      ...Array.from({ length: edges.length / 2 }, (_, index) => rect(edges[2 * index] ?? end, edges[2 * index + 1] ?? turn, curb, deep)),
      rect(turn, corner, deep, south * 110),
    ],
  };
}
