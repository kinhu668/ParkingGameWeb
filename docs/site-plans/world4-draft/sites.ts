// 第 4 世界七個基地的草稿平面（英尺，北 = −Z），格式就是遊戲的 SitePlan；會擋車的在 ../sites/levels.mjs。
import { CURB_FLUSH_FT, type CurbPoint } from '/@repo/src/props/curbs.ts';
import { accessAisle, hatching, parkedRows, stallLines, streetCar, stripe, throatCorner } from '/@repo/src/sites/pieces.ts';
import { centerLines, crosswalk, junction, parkingTees, streetSide } from '/@repo/src/sites/streetPieces.ts';
import type { SiteCar, SitePlan, StreetPlan } from '/@repo/src/sites/sitePlan.ts';

const at = (x: number, z: number, radius?: number): CurbPoint => (radius === undefined ? { x, z } : { x, z, radius });
const low = (x: number, z: number): CurbPoint => ({ x, z, height: CURB_FLUSH_FT });
const every = (from: number, to: number, step: number): number[] => Array.from({ length: Math.floor((to - from) / step + 1.001) }, (_, i) => from + i * step);
const roundEnds = (x0: number, x1: number, z0: number, z1: number, radius: number): SitePlan['cornerFills'][number][] => [[x0, z0, 1, 1], [x1, z0, -1, 1], [x1, z1, -1, -1], [x0, z1, 1, -1]].map(([x, z, sideX, sideZ]) => ({ x: x!, z: z!, radius, sideX: sideX as 1 | -1, sideZ: sideZ as 1 | -1, convex: true as const }));
const EMPTY = { blocks: [], beds: [], planters: [], walks: [], ramps: [], warningTiles: [], cornerFills: [], gutters: [], inlets: [], stripes: [], marks: [], posts: [], monument: null, bollards: [], furniture: [], trees: [], lamps: [], cars: [], hedges: [], buildings: [], treeLines: [], backdrops: [], groundCover: [], raised: [] };
const SHOT = { eyeFt: [-30, 10, 30] as const, landscape: { carX: 0, carY: 0, fovDeg: 50 }, portrait: { carX: 0, carY: 0, fovDeg: 60 } };
const MODELS = ['midsize', 'crossover', 'hatchback', 'crossover', 'pickup', 'midsize', 'suv', 'hatchback', 'midsize', 'minivan'] as const;
/** 東西向的一排佈景車：每 pitch ft 一格，pattern 裡 - 是空的、r 是倒車停的。 */
const carRow = (z: number, noseDeg: number, x0: number, pitch: number, pattern: string, turn = 0): SiteCar[] =>
  [...pattern].flatMap((mark, i) => { const n = turn + i, off = ((n * 0.618) % 1) - 0.5; return mark === '-' ? [] : [{ x: x0 + i * pitch + off * 0.7, z: z + off, headingDeg: (noseDeg + (mark === 'r' ? 180 : 0) + off * 2 + 360) % 360, model: MODELS[(n * 3) % MODELS.length]!, variant: (n * 0.381966 + 0.13) % 1 }]; });

// ── 4-1 社區超市 ─────────────────────────────────────────────
const SHOP_ST: StreetPlan = { section: 'divided', side: 'south', curb: 74.5, driveways: [[-62, -36]], redCurbs: [[-33, -3]] };
const shop: SitePlan = {
  ...EMPTY, street: SHOP_ST,
  curbs: [
    { paint: 'red', points: [low(-62, 68), at(-62, 65), at(-62, 18, 12), at(-31.5, 18, 3), at(-31.5, 14.5)] },
    { paint: 'plain', points: [at(-31.5, 14.5), at(-31.5, 0, 1.5), at(37, 0), low(42, 0), low(47, 0), at(52, 0), at(57.5, 0, 1.5), at(57.5, 17)] },
    { paint: 'red', points: [at(57.5, 17), at(57.5, 60, 1.5), at(49, 60)] },
    { paint: 'plain', points: [at(49, 60), at(-31.5, 60, 1.5), at(-31.5, 45.5)] },
    { paint: 'red', points: [at(-31.5, 45.5), at(-31.5, 42, 2.2), at(-36, 42, 2.2), at(-36, 65), low(-36, 68)] },
  ],
  beds: [
    [at(-84, 68, 0), ...throatCorner(SHOP_ST, -62, -1), at(-62, 18, 12), at(-31.5, 18, 3), at(-31.5, 0, 0), at(-84, 0, 0)],
    [...throatCorner(SHOP_ST, -36, 1), at(57.5, 68, 0), at(57.5, 60, 0), at(-31.5, 60, 1.5), at(-31.5, 42, 2.2), at(-36, 42, 2.2)],
    [at(63.5, 68, 0), at(84, 68, 0), at(84, 0, 0), at(63.5, 0, 0)],
  ],
  walks: [
    { rect: [-84, -17.2, 84, -0.45], jointX: 5, jointZ: 5 }, { rect: [-84, -0.45, -31.95, 0.15], jointX: 5 }, { rect: [63.5, -0.45, 84, 0.15], jointX: 5 },
    { rect: [57.95, -0.45, 63.6, 67.9], jointZ: 5 },
  ],
  ramps: [{ x: 44.5, z: -0.45, half: 2.5 }], warningTiles: [[42, -3.45, 47, -0.45]],
  cornerFills: [{ x: -31.5, z: 0, radius: 1.5, sideX: -1, sideZ: -1 }, { x: 57.5, z: 0, radius: 1.5, sideX: 1, sideZ: -1 }, { x: 57.5, z: 60, radius: 1.5, sideX: 1, sideZ: 1 }],
  gutters: [{ line: [-44, 30, 54, 30] }], inlets: [{ x: -45.6, z: 30 }],
  stripes: [
    ...stallLines('northSouth', 18, 0.1, every(-22.5, 22.5, 9)), ...stallLines('northSouth', 18, 0.1, [31.5, 40.5, 48.5], 'blue'), ...accessAisle([40.5, 0.3, 48.5, 18], [40.5, 18, 48.5, 18]),
    ...stallLines('northSouth', 42, 59.9, [...every(-22.5, 40.5, 9), 49]), ...hatching([49, 42, 57.4, 59.8], 'white'), stripe([49, 42, 57.4, 42]),
    stripe([-61, 65, -50, 65], 'white', 1.5), stripe([-49.36, 45, -49.36, 65.7], 'yellow'), stripe([-48.64, 45, -48.64, 65.7], 'yellow'),
  ],
  marks: [{ kind: 'access', x: 36, z: 14.4, headingDeg: 0 }, { kind: 'noParking', x: 44.5, z: 14.6, headingDeg: 0 }, { kind: 'noParking', x: 53.2, z: 45.6, headingDeg: 180 }],
  posts: [{ kind: 'stop', x: -64, z: 66.4, headingDeg: 0 }, { kind: 'vanAccess', x: 36, z: -1.6, headingDeg: 180 }],
  monument: { x: -12, z: 64, rows: [{ text: "OTTERBY'S MARKET", style: 'shopC', y: 3.6, height: 1.5 }] },
  bollards: [26, 31].map((x) => ({ x, z: -1.6 })),
  furniture: [{ kind: 'hydrant', x: -18, z: 72.6, headingDeg: 180 }],
  trees: [{ x: -47, z: 7, crown: 13, height: 18 }, { x: -73, z: 34, crown: 15, height: 20 }, { x: 14, z: 64, crown: 9, height: 14 }, { x: -73, z: 57, crown: 13, height: 18 }, { x: 74, z: 16, crown: 14, height: 19 }, { x: 40, z: 64, crown: 9, height: 14.5 }, { x: 74, z: 46, crown: 13, height: 18 }, { x: -76, z: 10, crown: 14, height: 19 }],
  lamps: [{ x: -34.5, z: 5, headingDeg: 135 }, { x: 0, z: 63.4, headingDeg: 0 }, { x: 66, z: 30, headingDeg: 270 }],
  cars: [streetCar(SHOP_ST, -96, 'near', 'crossover', 0.7), streetCar(SHOP_ST, 24, 'far', 'midsize', 0.2), streetCar(SHOP_ST, 30, 'curbside', 'hatchback', 0.55), streetCar(SHOP_ST, 72, 'near', 'pickup', 0.6), streetCar(SHOP_ST, -40, 'farCurbside', 'midsize', 0.9), streetCar(SHOP_ST, 10, 'farCurbside', 'crossover', 0.05)],
  hedges: [{ line: [-58, 5, -36, 5], step: 3.3, size: 2.8 }, { line: [-56, 13.5, -37, 13.5], step: 3.1, size: 2.5 }, { line: [-66.5, 22, -66.5, 61], step: 3.4, size: 2.8 }, { line: [-26, 62.4, 55, 62.4], step: 3.4, size: 2.4 }, { line: [-80, 4, -80, 64], step: 4.4, size: 3.4 }, { line: [67, 4, 67, 64], step: 3.7, size: 2.8 }, { line: [79, 4, 79, 64], step: 4.6, size: 3.4 }],
  buildings: [{ id: 'otterby' as never, x: -3, z: -14 }],
  treeLines: [{ line: [-98, -120, -98, 60], count: 9, width: 22, height: 27 }, { line: [100, -120, 100, 60], count: 9, width: 22, height: 28 }, { line: [-190, 134, 190, 134], count: 13, width: 20, height: 24 }, { line: [-120, -150, 120, -150], count: 9, width: 27, height: 42 }],
  backdrops: [{ x: -150, z: 10, facingX: 1, facingZ: 0, width: 110, depth: 60, height: 20, wall: 0xb59c7c, accent: 0x7c3b30 }, { x: 156, z: -10, facingX: -1, facingZ: 0, width: 110, depth: 60, height: 24, wall: 0xa9a596, accent: 0x3f5b57 }, { x: -80, z: 152, facingX: 0, facingZ: -1, width: 110, depth: 60, height: 20, wall: 0x9c6f56, accent: 0x2f3b46 }, { x: 46, z: 152, facingX: 0, facingZ: -1, width: 110, depth: 60, height: 24, wall: 0xc0ab8a, accent: 0x365a52 }],
  groundCover: [[-420, -420, -84, 68], [84, -420, 420, 68], [-84, -420, 84, -128]],
  raised: [[-84, 18, -62, 65], [-84, -14, -34.5, 18], [-31.5, -14, 37, 0], [52, -14, 57.5, 0], [57.5, -14, 84, 68], [-33, 60, 57.5, 74.5], [-36, 45, -31.5, 65]],
  shadow: { minXFt: -96, maxXFt: 92, minZFt: -40, maxZFt: 90 }, resultShot: SHOT,
};

// ── 4-2 園藝中心（單行道：東邊的大門進、西邊的車道出）────────────────────
const NURSERY_ST: StreetPlan = { section: 'twoLane', side: 'west', curb: 66.5, driveways: [[-16, 0]] };
const nursery: SitePlan = {
  ...EMPTY, street: NURSERY_ST,
  curbs: [
    { paint: 'red', points: [low(-60, -16), at(-57, -16), at(-28, -16, 3), at(-28, -24, 3), at(34, -24), low(38, -24), low(44, -24), at(48, -24), at(56, -24, 1.9), at(56, -20, 1.9), at(150, -20)] },
    { paint: 'red', points: [at(150, -4), at(56, -4, 1.9), at(56, 0, 1.9), at(31.5, 0, 3), at(31.5, 3.5)] },
    { paint: 'plain', points: [at(31.5, 3.5), at(31.5, 18, 1.5), at(-22.5, 18, 1.5), at(-22.5, 3.5)] },
    { paint: 'red', points: [at(-22.5, 3.5), at(-22.5, 0, 3), at(-57, 0), low(-60, 0)] },
  ],
  beds: [
    [at(-60, -56, 0), ...throatCorner(NURSERY_ST, -16, -1), at(-28, -16, 3), at(-28, -24, 0), at(-34, -24, 0), at(-34, -56, 0)],
    [at(-60, 32, 0), at(66, 32, 0), at(66, 8, 0), at(150, 8, 0), at(150, -4, 0), at(56, -4, 1.9), at(56, 0, 1.9), at(31.5, 0, 3), at(31.5, 18, 1.5), at(-22.5, 18, 1.5), at(-22.5, 0, 3), ...throatCorner(NURSERY_ST, 0, 1)],
    [at(60.4, -56, 0), at(60.4, -20, 0), at(150, -20, 0), at(150, -56, 0)],
  ],
  walks: [
    { rect: [-34, -31, 60.4, -24.45], jointX: 5 }, { rect: [56.4, -24.6, 60.4, -21.9] }, { rect: [57.9, -21.9, 60.4, -20.4] },
    { rect: [-34, -76, 60.4, -31], color: 0xb7a88c },
  ],
  ramps: [{ x: 41, z: -24.45, half: 3, flare: 4 }], warningTiles: [[38, -27.45, 44, -24.45]],
  cornerFills: [{ x: -28, z: -24, radius: 3, sideX: -1, sideZ: -1 }, { x: 56, z: -24, radius: 1.9, sideX: 1, sideZ: -1 }, { x: 56, z: -20, radius: 1.9, sideX: 1, sideZ: -1, convex: true }],
  gutters: [{ line: [-24, -12, 52, -12] }], inlets: [{ x: -25.6, z: -12 }],
  stripes: [...stallLines('northSouth', 0, 17.9, every(-13.5, 22.5, 9)), stripe([-55.6, -15, -55.6, -1], 'white', 1.5)],
  marks: [{ kind: 'arrow', x: -34, z: -8, headingDeg: 270 }, { kind: 'arrow', x: 32, z: -8, headingDeg: 270 }],
  posts: [{ kind: 'stop', x: -57.8, z: -18.6, headingDeg: 90 }],
  monument: { x: -47, z: -34, rows: [{ text: 'DAPPLEFERN', style: 'notice', y: 4.2, height: 1.35 }, { text: 'NURSERY', style: 'clubMinor', y: 2.9, height: 0.95 }] },
  furniture: [],
  trees: [{ x: -40, z: 10, crown: 14, height: 19 }, { x: -48, z: -46, crown: 15, height: 22 }, { x: 44, z: 14, crown: 13, height: 18 }, { x: -46, z: 25, crown: 14, height: 20 }, { x: 58, z: 24, crown: 14, height: 19 }, { x: 84, z: 20, crown: 15, height: 21 }, { x: 74, z: -36, crown: 14, height: 20 }, { x: -38, z: 62, crown: 16, height: 24 }, { x: 46, z: 64, crown: 16, height: 23 }],
  lamps: [{ x: -26.2, z: 7, headingDeg: 45 }, { x: 35, z: 9, headingDeg: 315 }],
  cars: [streetCar(NURSERY_ST, -46, 'near', 'crossover', 0.3), streetCar(NURSERY_ST, 34, 'far', 'pickup', 0.7), streetCar(NURSERY_ST, 62, 'near', 'midsize', 0.15)],
  hedges: [{ line: [-56, 4, -28, 4], step: 3.1, size: 2.5 }, { line: [-56, -20, -36, -20], step: 3.1, size: 2.6 }, { line: [-20, 21.5, 30, 21.5], step: 3.2, size: 2.7 }, { line: [36, 4, 54, 4], step: 3.2, size: 2.6 }, { line: [60, 0, 146, 0], step: 3.6, size: 3 }, { line: [64, -24, 146, -24], step: 3.6, size: 3 }, { line: [-56.5, -52, -56.5, -24], step: 3.3, size: 2.7 }, { line: [-56.5, 8, -56.5, 30], step: 3.4, size: 2.8 }],
  buildings: [{ id: 'dapplefern' as never, x: 0, z: -31 }],
  treeLines: [{ line: [-54, 66, 146, 66], count: 9, width: 24, height: 31 }, { line: [-60, 92, 160, 92], count: 8, width: 28, height: 40 }, { line: [160, -120, 160, 60], count: 8, width: 25, height: 33 }, { line: [-60, -190, 160, -190], count: 9, width: 28, height: 44 }, { line: [-134, -190, -134, 190], count: 13, width: 24, height: 32 }],
  backdrops: [{ x: -160, z: -30, facingX: 1, facingZ: 0, width: 90, depth: 50, height: 18, wall: 0xb8a68a, accent: 0x365a52 }],
  groundCover: [[-60, 32, 420, 420], [66, 8, 420, 32], [150, -420, 420, -20], [150, -4, 420, 8], [-60, -420, -34, -56], [60.4, -420, 150, -56], [-34, -420, 60.4, -150]],
  raised: [[-60, -56, -31, -16], [-34, -76, 34, -24], [48, -76, 56, -24], [60.4, -56, 150, -20], [34.5, 0, 53, 32], [58, -4, 150, 8], [-22.5, 18, 34.5, 32], [-60, 0, -25.5, 32]],
  shadow: { minXFt: -90, maxXFt: 92, minZFt: -70, maxZFt: 60 }, resultShot: SHOT,
};

// ── 4-3 海灘停車場（海在南邊；街在西邊，走到沙灘為止）─────────────────────
const BEACH_ST: StreetPlan = { section: 'twoLane', side: 'west', curb: 74.5, driveways: [[-26, 0]] };
const beach: SitePlan = {
  ...EMPTY, street: BEACH_ST,
  curbs: [
    { paint: 'red', points: [low(-68, -26), at(-65, -26), at(67.5, -26, 3), at(67.5, 18, 1.5), at(59, 18)] },
    { paint: 'plain', points: [at(59, 18), at(52.5, 18), low(47.5, 18), low(42.5, 18), at(37.5, 18), at(-49.5, 18, 1.5), at(-49.5, 3.5)] },
    { paint: 'red', points: [at(-49.5, 3.5), at(-49.5, 0, 3), at(-65, 0), low(-68, 0)] },
    { paint: 'red', points: [at(-74.5, 17.4), at(-112.5, 17.4)] },
  ],
  beds: [
    [at(-68, -42, 0), ...throatCorner(BEACH_ST, -26, -1), at(67.5, -26, 3), at(67.5, 18, 0), at(76, 18, 0), at(76, -42, 0)],
    [at(-68, 18, 0), at(-49.5, 18, 0), at(-49.5, 0, 3), ...throatCorner(BEACH_ST, 0, 1)],
  ],
  walks: [{ rect: [-126, 17.85, -68, 31.6], color: 0x9b8262, jointX: 1 }, { rect: [-68, 18.45, 118, 31.6], color: 0x9b8262, jointX: 1 }, { rect: [-68, 17.85, -49.95, 18.45], color: 0x9b8262, jointX: 1 }, { rect: [67.95, 17.85, 118, 18.45], color: 0x9b8262, jointX: 1 }],
  ramps: [{ x: 45, z: 18.45, half: 2.5, up: 'south' }], warningTiles: [[42.5, 18.45, 47.5, 21.45]],
  cornerFills: [{ x: -49.5, z: 18, radius: 1.5, sideX: -1, sideZ: 1 }, { x: 67.5, z: 18, radius: 1.5, sideX: 1, sideZ: 1 }],
  gutters: [{ line: [-46, -13, 66, -13] }], inlets: [{ x: -47.6, z: -13 }],
  stripes: [
    ...stallLines('northSouth', 0, 17.9, every(-40.5, 31.5, 9)), ...stallLines('northSouth', 0, 17.9, [40.5, 49.5, 58.5], 'blue'), ...accessAisle([40.5, 0, 49.5, 17.6], [40.5, 0, 49.5, 0]),
    ...hatching([58.8, 0, 67.4, 17.8], 'white'), stripe([58.8, 0, 67.4, 0]), stripe([-64.4, -25, -64.4, -14], 'white', 1.5), stripe([-64.8, -13.36, -50, -13.36], 'yellow'), stripe([-64.8, -12.64, -50, -12.64], 'yellow'),
  ],
  marks: [{ kind: 'access', x: 54, z: 3.6, headingDeg: 180 }, { kind: 'noParking', x: 45, z: 3.4, headingDeg: 180 }, { kind: 'noParking', x: 63.1, z: 3.4, headingDeg: 180 }],
  posts: [{ kind: 'stop', x: -66.4, z: -28.4, headingDeg: 90 }, { kind: 'vanAccess', x: 54, z: 19.6, headingDeg: 0 }],
  bollards: [-108, -101, -94, -87, -80].map((x) => ({ x, z: 20.4 })),
  furniture: [-32, 8, 32].map((x) => ({ kind: 'bench' as const, x, z: 29.6, headingDeg: 180 })).concat([{ kind: 'litterBin' as never, x: 38, z: 28.6, headingDeg: 180 }, { kind: 'bikeRack' as never, x: 74, z: 25, headingDeg: 180 }]),
  trees: [{ x: 72, z: -12, crown: 7, height: 11 }], lamps: [{ x: -30, z: -29.4, headingDeg: 180 }, { x: 14, z: -29.4, headingDeg: 180 }, { x: 56, z: -29.4, headingDeg: 180 }],
  cars: [streetCar(BEACH_ST, -52, 'near', 'crossover', 0.3), streetCar(BEACH_ST, -46, 'curbside', 'hatchback', 0.7), streetCar(BEACH_ST, 3, 'farCurbside', 'pickup', 0.6), streetCar(BEACH_ST, -21, 'farCurbside', 'midsize', 0.15), streetCar(BEACH_ST, -78, 'far', 'midsize', 0.5)],
  hedges: [{ line: [-60, -30, 64, -30], step: 4.2, size: 2.6 }, { line: [-62, -36, 70, -36], step: 4.6, size: 3.2 }, { line: [-63, 5, -53, 5], step: 3, size: 2.2 }, { line: [-63, 13.6, -53, 13.6], step: 3, size: 2.2 }, { line: [71.6, -22, 71.6, 12], step: 3.6, size: 2.4 }],
  buildings: [{ id: 'bluff' as never, x: 0, z: -42 }, { id: 'shore' as never, x: 0, z: 31.6 }],
  groundCover: [[-68, -420, 420, -42], [76, -42, 420, 18]],
  raised: [[-68, -42, 67.5, -26], [67.5, -42, 76, 18], [-68, 0, -52.5, 18], [-68, 18, 37.5, 31.6], [52.5, 18, 118, 31.6]],
  shadow: { minXFt: -96, maxXFt: 96, minZFt: -80, maxZFt: 70 }, resultShot: SHOT,
};

// ── 4-4 量販店側面 ───────────────────────────────────────────
const SIDE_ST: StreetPlan = { section: 'divided', side: 'south', curb: 236, driveways: [[-1, 25]] };
const side: SitePlan = {
  ...EMPTY, street: SIDE_ST,
  curbs: [
    { paint: 'red', points: [at(-150, 110), at(0, 110, 3), at(0, -120)] },
    { paint: 'red', points: [at(40.2, -120), at(40.2, -15, 0.8), at(26, -15, 2), at(26, -6, 2), at(30, -6)] },
    { paint: 'plain', points: [at(30, -6), at(40.2, -6, 0.6), at(40.2, 4.2, 0.6), at(42, 4.2, 0.6), at(42, 104)] },
    { paint: 'red', points: [at(42, 104), at(42, 110, 3), at(150, 110)] },
  ],
  beds: [[at(42, 110, 3), at(150, 110, 0), at(150, 96, 0), at(58, 96, 0), at(58, -120, 0), at(40.2, -120, 0), at(40.2, 4.2, 0.6), at(42, 4.2, 0.6)]],
  walks: [{ rect: [-13.2, -120, -0.45, 107], jointZ: 5 }, { rect: [-150, 92, -13.2, 109.6], jointX: 5, jointZ: 5 }, { rect: [-13.2, 107, -3, 109.6] }, { rect: [28, -14.55, 40.7, -6.45] }, { rect: [26.45, -13, 28, -8] }],
  cornerFills: [{ x: 0, z: 110, radius: 3, sideX: -1, sideZ: -1, convex: true }, { x: 26, z: -15, radius: 2, sideX: 1, sideZ: 1, convex: true }, { x: 26, z: -6, radius: 2, sideX: 1, sideZ: -1, convex: true }],
  gutters: [{ line: [12, -40, 12, 150] }], inlets: [{ x: 12, z: -41.6 }],
  stripes: [...stallLines('eastWest', 24, 41.9, every(12.5, 102.5, 9)), ...stallLines('eastWest', 24, 40, [4, -4]), stripe([12, 206, 24, 206], 'white', 1.5)],
  lamps: [{ x: 46.6, z: 40, headingDeg: 270 }, { x: 46.6, z: 84, headingDeg: 270 }, { x: -20, z: 160, headingDeg: 0 }],
  trees: [{ x: 50.5, z: 27, crown: 12, height: 18 }, { x: 51, z: 58, crown: 14, height: 20 }, { x: 51, z: 100, crown: 13, height: 18 }, { x: 50, z: -32, crown: 13, height: 19 }, { x: 52, z: -58, crown: 15, height: 21 }, { x: 72, z: 30, crown: 16, height: 24 }, { x: 74, z: 78, crown: 16, height: 23 }],
  cars: [...parkedRows([{ x: 33, noseDeg: 90, stalls: 'cc-crccc-' }, { x: -30, noseDeg: 270, stalls: 'crc-ccc-c' }, { x: -90, noseDeg: 270, stalls: '-cc-crc-c' }], 216, 3), ...parkedRows([{ x: -9, noseDeg: 270, stalls: 'cc-ccr-cc' }], 216, 8)],
  hedges: [{ line: [45.4, 8, 45.4, 106], step: 3.5, size: 2.7 }, { line: [44.4, -110, 44.4, 0], step: 3.6, size: 3 }, { line: [56, -110, 56, 94], step: 4.2, size: 3.6 }],
  buildings: [{ id: 'bulkSide' as never, x: 0, z: 0 }],
  treeLines: [{ line: [88, -120, 88, 106], count: 10, width: 24, height: 32 }, { line: [112, -120, 112, 106], count: 8, width: 27, height: 40 }, { line: [-150, -220, 130, -220], count: 10, width: 27, height: 40 }],
  backdrops: [], groundCover: [[58, -420, 420, 96], [150, 96, 420, 110], [-420, -420, -160, 92], [-160, -420, 60, -200]],
  raised: [[-14, -120, 0, 107], [-150, 92, -14, 110], [45, 7, 58, 107], [58, 96, 150, 107], [40.2, -120, 58, 4.2], [28, -13, 40.2, -8]],
  shadow: { minXFt: -40, maxXFt: 72, minZFt: -60, maxZFt: 118 }, resultShot: SHOT,
};

// ── 4-5 餐廳街（街本身就是能開的地方）──────────────────────────────
const SOUTH = streetSide({ corner: 150, curb: 19, end: -420, walk: 12, redFrom: 114, driveways: [] });
const NORTH = streetSide({ corner: 150, curb: -19, end: -420, walk: 12, redFrom: 122, driveways: [] });
const CROSS = junction({ corner: 150, curbs: [-19, 19], lane: 11, from: -420, reach: 420 });
const blueStall = (points: readonly CurbPoint[]): SitePlan['curbs'][number][] => { const xs = points.map(({ x }) => x), [a, b] = [points[xs.indexOf(Math.min(...xs))]!, points[xs.indexOf(Math.max(...xs))]!], cut = [a, { ...a, x: 99 }, { ...a, x: 121 }, b], rev = points[0] === b, seg = (i: number): CurbPoint[] => (rev ? [cut[i + 1]!, cut[i]!] : [cut[i]!, cut[i + 1]!]); return [{ paint: 'plain', points: seg(0) }, { paint: 'blue', points: seg(1) }, { paint: 'plain', points: seg(2) }]; };
const dine: SitePlan = {
  ...EMPTY, street: null, curbs: [],
  blocks: [{ ...NORTH.block, curbs: NORTH.block.curbs.flatMap((c) => (c.paint === 'plain' ? blueStall(c.points) : [c])) }, SOUTH.block, ...CROSS.blocks], ramps: [...NORTH.ramps, ...SOUTH.ramps, ...CROSS.ramps], warningTiles: CROSS.warningTiles,
  // 這個街廓的中線是黃色虛線（可以跨越），到停止線前 40 ft 才變雙黃線。
  stripes: [...CROSS.stripes.filter(({ color, line }) => color !== 'yellow' || line[0] > 130), ...centerLines(90, 128), ...every(-410, 70, 24).map((x) => stripe([x, 0, x + 7, 0], 'yellow')), ...parkingTees(19, [-109.765, -89.765, -69.765, -49.765, -29.765, -9.765, 10.235, 50.235, 70.235, 90.235, 110.235]), ...parkingTees(-19, every(-121, 99, 22))],
  marks: [{ kind: 'access', x: 110, z: -14.6, headingDeg: 270 }], posts: [{ kind: 'access', x: 110, z: -20.8, headingDeg: 0 }],
  furniture: [
    { kind: 'hydrant', x: 126, z: 21.2, headingDeg: 0 }, { kind: 'bench', x: -36, z: 28.4, headingDeg: 0 }, { kind: 'litterBin', x: -14, z: 22.6, headingDeg: 0 }, { kind: 'bikeRack', x: 66, z: 23, headingDeg: 0 }, { kind: 'newsBoxes', x: 88, z: 22.4, headingDeg: 0 },
    { kind: 'bench', x: 34, z: -28.4, headingDeg: 180 }, { kind: 'litterBin', x: -8, z: -22.6, headingDeg: 180 },
    ...[-60, -40, 60, 80, 100].map((x) => ({ kind: 'meter' as const, x: x + 8, z: 20.6, headingDeg: 180 })), ...every(-110, 88, 22).map((x) => ({ kind: 'meter' as const, x: x + 9, z: -20.6, headingDeg: 0 })),
  ],
  trees: [{ x: -46, z: 23, crown: 12, height: 17, pit: true }, { x: 54, z: 23, crown: 12, height: 17.6, pit: true }, { x: 11, z: -23, crown: 12, height: 17, pit: true }, { x: -33, z: -23, crown: 12.6, height: 18, pit: true }, { x: 55, z: -23, crown: 12, height: 17, pit: true }, { x: -88, z: 23, crown: 12, height: 17, pit: true }, { x: 104, z: 23, crown: 12, height: 17, pit: true }, { x: 99, z: -23, crown: 12, height: 17, pit: true }, { x: -77, z: -23, crown: 12, height: 17, pit: true }],
  lamps: [{ x: 5, z: 21.6, headingDeg: 0 }, { x: 74, z: 21.6, headingDeg: 0 }, { x: 33, z: -21.6, headingDeg: 180 }, { x: -55, z: -21.6, headingDeg: 180 }, { x: -70, z: 21.6, headingDeg: 0 }, { x: 121, z: -21.6, headingDeg: 180 }],
  cars: [{ x: -80, z: 15.1, headingDeg: 90, model: 'pickup', variant: 0.4 }, { x: -100, z: 15.2, headingDeg: 90, model: 'midsize', variant: 0.8 }, { x: -88, z: -15.1, headingDeg: 270, model: 'crossover', variant: 0.2 }, { x: -110, z: -15.1, headingDeg: 270, model: 'hatchback', variant: 0.6 }, { x: 230, z: 15, headingDeg: 90, model: 'suv', variant: 0.3 }, { x: 236, z: -5.4, headingDeg: 270, model: 'midsize', variant: 0.7 }],
  buildings: [{ id: 'dineNorth' as never, x: 0, z: -31 }, { id: 'dineSouth' as never, x: 0, z: 31, turned: true }, { id: 'parklet' as never, x: 30.235, z: 16 }],
  treeLines: [{ line: [-140, -110, 140, -110], count: 8, width: 24, height: 36 }, { line: [-140, 110, 140, 110], count: 8, width: 24, height: 36 }],
  backdrops: [{ x: 210, z: -92, facingX: -1, facingZ: 0, width: 110, depth: 70, height: 34, wall: 0xb39a7c, accent: 0x35584f, lit: true }, { x: 210, z: 92, facingX: -1, facingZ: 0, width: 110, depth: 70, height: 30, wall: 0x9d6b52, accent: 0x3b4650, lit: true }],
  groundCover: [], raised: [...NORTH.raised, ...SOUTH.raised], shadow: { minXFt: -130, maxXFt: 130, minZFt: -60, maxZFt: 60 }, resultShot: SHOT,
};

// ── 4-6 機場長期停車場 ────────────────────────────────────────
const AIR_ST: StreetPlan = { section: 'divided', side: 'west', curb: 110, driveways: [[15, 44]] };
const airport: SitePlan = {
  ...EMPTY, street: AIR_ST,
  curbs: [
    { paint: 'red', points: [low(-103.5, 15), at(-100, 15), at(-36, 15, 3), at(-36, 11.5)] },
    { paint: 'plain', points: [at(-36, 11.5), at(-36, 0, 1.5), at(70, 0, 1.5), at(70, 13)] },
    { paint: 'red', points: [at(70, 13), at(70, 43)] },
    { paint: 'plain', points: [at(70, 43), at(70, 56, 1.5), at(-36, 56, 1.5), at(-36, 47.5)] },
    { paint: 'red', points: [at(-36, 47.5), at(-36, 44, 3), at(-100, 44), low(-103.5, 44)] },
    { paint: 'red', points: [at(-73, 28.6), at(-92, 28.6, 1.85), at(-92, 32.4, 1.85), at(-54, 32.4, 1.85), at(-54, 28.6, 1.85), at(-73, 28.6)] },
  ],
  beds: [[at(-103.5, -10, 0), ...throatCorner(AIR_ST, 15, -1), at(-36, 15, 3), at(-36, 0, 1.5), at(70, 0, 1.5), at(70, 56, 1.5), at(-36, 56, 1.5), at(-36, 44, 3), ...throatCorner(AIR_ST, 44, 1), at(-103.5, 66, 0), at(80, 66, 0), at(80, -10, 0)]],
  walks: [{ rect: [-90.15, 28.95, -55.85, 32.05], jointX: 5 }, { rect: [-91.6, 30.4, -54.4, 30.6] }],
  cornerFills: roundEnds(-92, -54, 28.6, 32.4, 1.85), gutters: [{ line: [-34, 28, 66, 28] }], inlets: [{ x: -35.6, z: 28 }],
  stripes: [...stallLines('northSouth', 16, 0.1, every(-28, 60, 8)), ...stallLines('northSouth', 40, 55.9, every(-28, 60, 8)), stripe([-95.6, 16, -95.6, 28], 'white', 1.5)],
  marks: [{ kind: 'arrow', x: -48, z: 21.8, headingDeg: 270 }, { kind: 'arrow', x: -46, z: 38, headingDeg: 90 }],
  posts: [{ kind: 'stop', x: -99, z: 12.6, headingDeg: 90 }],
  lamps: [{ x: -14, z: -4.6, headingDeg: 180 }, { x: 34, z: -4.6, headingDeg: 180 }, { x: -14, z: 61, headingDeg: 0 }, { x: 34, z: 61, headingDeg: 0 }, { x: -46, z: 9, headingDeg: 180 }, { x: -64, z: 51, headingDeg: 0 }],
  hazeScale: 3, trees: [], cars: [...carRow(75, 0, -32, 8.6, 'cc-crccc-ccrc', 4), ...carRow(116, 180, -32, 8.6, 'c-cccrcc-ccc', 9), ...carRow(134, 0, -32, 8.6, 'ccc-ccrccc-c', 2), streetCar(AIR_ST, -20, 'near', 'midsize', 0.3), streetCar(AIR_ST, 84, 'far', 'crossover', 0.6)],
  hedges: [{ line: [-98, 5, -40, 5], step: 3.5, size: 2.6 }, { line: [-98, 50, -40, 50], step: 3.5, size: 2.6 }, { line: [-28, 61, 66, 61], step: 4, size: 2.4 }],
  buildings: [{ id: 'airfield' as never, x: 0, z: -10 }, { id: 'booth' as never, x: -87, z: 30.5 }, { id: 'shuttle' as never, x: 47, z: 22 }],
  treeLines: [], backdrops: [], groundCover: [[-103.5, -420, 420, -10], [80, -10, 420, 66]],
  raised: [[-103.5, -10, -39, 15], [-39, -10, 73, 0], [70, 0, 80, 56], [-36, 56, 80, 66], [-103.5, 44, -39, 66], [-90, 28.6, -56, 32.4]],
  shadow: { minXFt: -100, maxXFt: 84, minZFt: -30, maxZFt: 80 }, resultShot: SHOT,
};

// ── 4-7 得來速 ──────────────────────────────────────────────
const THRU_ST: StreetPlan = { section: 'twoLane', side: 'south', curb: 131.5, driveways: [[-56, -30]] };
const thru: SitePlan = {
  ...EMPTY, street: THRU_ST,
  curbs: [
    { paint: 'red', points: [low(-56, 125), at(-56, 122), at(-56, 90, 3), at(-90, 90, 3), at(-90, -34, 14), at(13, -34, 26), at(13, 66, 3), at(62, 66, 3), at(62, 86.5)] },
    { paint: 'plain', points: [at(62, 86.5), at(62, 108, 1.5), at(-26, 108)] },
    { paint: 'red', points: [at(-26, 108), at(-30, 108, 3), at(-30, 122), low(-30, 125)] },
    { paint: 'red', points: [at(-13, 30), at(-13, -20, 12), at(-76, -20, 5), at(-76, 66, 3), at(-31, 66), low(-26, 66), low(-21, 66), at(-16.1, 66), at(-13, 66, 3), at(-13, 30)] },
    { paint: 'red', points: [at(-2, 31), at(-2, 62, 1.95), at(2, 62, 1.95), at(2, 0, 1.95), at(-2, 0, 1.95), at(-2, 31)] },
  ],
  beds: [
    [at(-104, 125, 0), ...throatCorner(THRU_ST, -56, -1), at(-56, 90, 3), at(-90, 90, 3), at(-90, -34, 14), at(13, -34, 26), at(13, 66, 3), at(62, 66, 3), at(62, 108, 1.5), at(-30, 108, 3), ...throatCorner(THRU_ST, -30, 1), at(80, 125, 0), at(80, 52, 0), at(28, 52, 0), at(28, -48, 0), at(-104, -48, 0)],
    [at(-19, 60, 0), at(-13, 60, 0), at(-13, -20, 12), at(-25, -20, 0), at(-25, -8, 0), at(-19, -8, 0)],
  ],
  walks: [{ rect: [-75.6, -15, -25, 63], jointX: 5, jointZ: 5 }, { rect: [-71, -19.6, -25, -15], jointX: 5 }, { rect: [-73, 63, -16, 65.6], jointX: 5, jointZ: 5 }, { rect: [-25, -8, -19, 63], jointZ: 5 }, { rect: [-19, 60, -13.4, 63] }, { rect: [-1.6, 1.95, 1.6, 60.05], jointZ: 5 }, { rect: [-0.05, 0.4, 0.05, 61.6] }],
  ramps: [{ x: -23.5, z: 65.55, half: 2.5 }], warningTiles: [[-26, 62.55, -21, 65.55]],
  cornerFills: [...roundEnds(-2, 2, 0, 62, 1.95), { x: -13, z: 66, radius: 3, sideX: -1, sideZ: -1, convex: true }, { x: -76, z: 66, radius: 3, sideX: 1, sideZ: -1, convex: true }, { x: -76, z: -20, radius: 5, sideX: 1, sideZ: 1, convex: true }], gutters: [{ line: [-50, 78, 58, 78] }], inlets: [{ x: -51.6, z: 78 }],
  stripes: [...stallLines('northSouth', 90, 107.9, every(1, 55, 9)), ...stallLines('northSouth', 90, 107.9, [-26, -17, -8], 'blue'), ...accessAisle([-26, 90, -17, 107.6], [-26, 90, -17, 90]), ...crosswalk(-26, -21, [68.5, 72.5, 83.5, 87.5]), stripe([-55, 121, -44, 121], 'white', 1.5), stripe([-43.4, 93, -43.4, 121], 'yellow'), stripe([-42.6, 93, -42.6, 121], 'yellow')],
  marks: [{ kind: 'arrow', x: 7.5, z: 63, headingDeg: 0 }, { kind: 'arrow', x: -7.5, z: 63, headingDeg: 0 }, { kind: 'arrow', x: -52, z: -27, headingDeg: 270 }, { kind: 'stop', x: -49.6, z: 113, headingDeg: 180 }, { kind: 'access', x: -12.5, z: 93.6, headingDeg: 180 }, { kind: 'noParking', x: -21.5, z: 93.4, headingDeg: 180 }],
  posts: [{ kind: 'stop', x: -58.2, z: 123, headingDeg: 0 }, { kind: 'vanAccess', x: -12.5, z: 109.6, headingDeg: 0 }],
  trees: [{ x: 22, z: 40, crown: 11, height: 16 }, { x: 23, z: -41, crown: 11, height: 16 }, { x: -4, z: -44, crown: 12, height: 18 }, { x: -40, z: -44, crown: 12, height: 17 }, { x: -74, z: -44, crown: 12, height: 18 }, { x: 0, z: 117, crown: 11, height: 16 }, { x: 34, z: 117, crown: 11, height: 16 }, { x: -80, z: 108, crown: 13, height: 18 }],
  lamps: [{ x: 16.4, z: 24, headingDeg: 270 }, { x: 16.4, z: 62, headingDeg: 225 }, { x: 14, z: -32, headingDeg: 225 }, { x: 20, z: 112, headingDeg: 0 }, { x: -60, z: -38, headingDeg: 180 }],
  cars: [...carRow(98.6, 180, -3.5, 9, '-cr-c-c', 5), { x: -58, z: -27, headingDeg: 270, model: 'suv', variant: 0.35 }, streetCar(THRU_ST, -100, 'near', 'crossover', 0.7), streetCar(THRU_ST, 30, 'far', 'midsize', 0.2)],
  hedges: [{ line: [16.6, 6, 16.6, 58], step: 3.3, size: 2.5 }, { line: [25.6, -40, 25.6, 50], step: 4, size: 3.2 }, { line: [-80, -38, 0, -38], step: 3.4, size: 2.7 }, { line: [-16.2, -4, -16.2, 56], step: 3, size: 2.3 }, { line: [-20, 112, 74, 112], step: 3.6, size: 2.7 }, { line: [-96, -30, -96, 84], step: 4, size: 3 }],
  buildings: [{ id: 'pickle' as never, x: -46, z: 46 }, { id: 'orderIsland' as never, x: 0, z: 31 }],
  treeLines: [{ line: [-110, -72, 90, -72], count: 9, width: 24, height: 32 }, { line: [92, -60, 92, 116], count: 8, width: 24, height: 31 }, { line: [-120, -60, -120, 116], count: 8, width: 23, height: 30 }],
  backdrops: [{ x: -60, z: 196, facingX: 0, facingZ: -1, width: 110, depth: 60, height: 20, wall: 0x9c6f56, accent: 0x2f3b46 }, { x: 60, z: 196, facingX: 0, facingZ: -1, width: 100, depth: 60, height: 24, wall: 0xc0ab8a, accent: 0x365a52 }],
  groundCover: [[-420, -420, -104, 125], [80, -420, 420, 125], [28, -420, 80, 52], [-104, -420, 28, -48]],
  raised: [[-104, -48, 13, -34], [62, 66, 80, 125], [13, -8, 28, 63], [28, 52, 80, 66], [-73, -20, -25, 66], [-25, -8, -13, 63], [-2, 2, 2, 60], [-27, 108, 80, 131.5], [-104, 93, -59, 125], [-104, -20, -90, 87]],
  shadow: { minXFt: -96, maxXFt: 70, minZFt: -56, maxZFt: 116 }, resultShot: SHOT,
};

export const DRAFTS: Record<string, SitePlan> = { shop, nursery, beach, side, dine, airport, thru };
