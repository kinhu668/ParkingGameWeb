// 5-7：高速公路旁邊的休息站，半夜全是跑車。北 = −Z。走道 4.5 公尺、往北單行，兩邊是斜 60 度的車格，
// 每 2.9 公尺一格，全部倒車停、車頭朝外（docs/web-japan-2-plan.md §4）。車從匝道下來，由南邊開進來，往北開到出口；
// 停在這裡的是深夜來看車、買咖啡的人。看車的人站在兩排後面的分隔島上，車碰不到。尺寸是公尺換過來的。
import { mToFt } from '../core/units';
import { DIP_FT, low } from './japanPieces';
import { at, stripe } from './pieces';
import { CURB_BACK_FT, type CurbRun, type RampPlan, type RectFt, type SiteCar, type SitePlan } from './sitePlan';

/** 斜車格：沿走道一格多長；車格的中心離走道中線多遠。 */
const [PITCH, MIDDLE] = [2.9, 5.04].map(mToFt) as [number, number];
/** 一條 5 公尺長的斜線，中點到兩頭差多少。 */
const [LINE_X, LINE_Z] = [2.5 * Math.sin(Math.PI / 3), 2.5 * Math.cos(Math.PI / 3)].map(mToFt) as [number, number];
/** 分隔島：靠車格的那一邊、外面那一邊（7.95、10.25 公尺）、北端與南端（−18.5、19 公尺），與四個角的圓角（英尺，跟關卡裡的一樣）。 */
const [ISLAND_IN, ISLAND_OUT, ISLAND_N, ISLAND_S, ROUND] = [26.08, 33.63, -60.7, 62.34, 3.2] as const;
/** 店的正面（−30.5 公尺）；圍著店的走道：西、北、東、南，南邊兩個角的圓角。 */
export const REST_SHOPS = -100.06;
const [WALK_W, WALK_N, WALK_E, WALK_S, WALK_ROUND] = [-88, -124.67, 78, -85.3, 6.5] as const;
/** 店前面那一段路緣的 L 型側溝。 */
const GUTTER = 1.15;
/** 洗手間前面降下來的路緣，導盲磚從這裡上去（props/restStopFront.ts）。車開不到這裡。 */
export const REST_RAMP: RampPlan = { x: 53.5, z: WALK_S - CURB_BACK_FT, half: 3, flare: DIP_FT };
const [RAMP_W, RAMP_E] = [REST_RAMP.x - REST_RAMP.half, REST_RAMP.x + REST_RAMP.half];
/** 分隔島外面一般的車格：前緣、後緣、一格多寬。 */
const [OUT_NEAR, OUT_FAR, OUT_WIDE] = [10.35, 15.3, 2.75].map(mToFt) as [number, number, number];
const SIDES = [-1, 1] as const;
const ELEVEN = Array.from({ length: 11 }, (_, index) => index);

/** 停在分隔島外面那一排的車：stall 由北往南數 0–9，車頭朝著島。 */
const outside = (side: 1 | -1, stall: number, model: SiteCar['model'], variant: number): SiteCar => ({
  x: side * 42,
  z: (stall - 4.5) * OUT_WIDE,
  headingDeg: side === 1 ? 270 : 90,
  model,
  variant,
});

/** 一座分隔島的路緣：車道在右手邊，四個角是圓的。 */
const island = (side: 1 | -1): CurbRun => {
  const [west, east] = side === 1 ? [ISLAND_IN, ISLAND_OUT] : [-ISLAND_OUT, -ISLAND_IN];
  const middle = (west + east) / 2;
  return {
    paint: 'plain',
    points: [at(middle, ISLAND_N), at(west, ISLAND_N, ROUND), at(west, ISLAND_S, ROUND), at(east, ISLAND_S, ROUND), at(east, ISLAND_N, ROUND), at(middle, ISLAND_N)],
  };
};
const bed = (side: 1 | -1) => {
  const [west, east] = side === 1 ? [ISLAND_IN, ISLAND_OUT] : [-ISLAND_OUT, -ISLAND_IN];
  return [at(west, ISLAND_N, ROUND), at(west, ISLAND_S, ROUND), at(east, ISLAND_S, ROUND), at(east, ISLAND_N, ROUND)];
};
/** 島上高起來的地方，圓角不算。 */
const raisedOn = (side: 1 | -1): RectFt[] => {
  const [west, east] = side === 1 ? [ISLAND_IN, ISLAND_OUT] : [-ISLAND_OUT, -ISLAND_IN];
  return [
    [west, ISLAND_N + ROUND, east, ISLAND_S - ROUND],
    [west + ROUND, ISLAND_N, east - ROUND, ISLAND_N + ROUND],
    [west + ROUND, ISLAND_S - ROUND, east - ROUND, ISLAND_S],
  ];
};

export const REST_AREA: SitePlan = {
  street: null,
  japan: '東湾',
  curbs: [
    ...SIDES.map(island),
    {
      paint: 'plain',
      gutterFt: GUTTER,
      points: [
        at(WALK_W, WALK_N), at(WALK_W, WALK_S, WALK_ROUND),
        at(RAMP_W - DIP_FT, WALK_S), low(RAMP_W, WALK_S), low(RAMP_E, WALK_S), at(RAMP_E + DIP_FT, WALK_S),
        at(WALK_E, WALK_S, WALK_ROUND), at(WALK_E, WALK_N),
      ],
    },
  ],
  blocks: [],
  beds: SIDES.map(bed),
  planters: [],
  walks: ([
    [WALK_W + CURB_BACK_FT, WALK_N, WALK_E - CURB_BACK_FT, WALK_S - WALK_ROUND],
    [WALK_W + WALK_ROUND, WALK_S - WALK_ROUND, WALK_E - WALK_ROUND, WALK_S - CURB_BACK_FT],
  ] as const).map((rect) => ({ rect, jointX: 6.56, jointZ: 6.56 })),
  ramps: [REST_RAMP],
  warningTiles: [],
  cornerFills: [
    { x: WALK_W, z: WALK_S, radius: WALK_ROUND, sideX: 1, sideZ: -1, convex: true },
    { x: WALK_E, z: WALK_S, radius: WALK_ROUND, sideX: -1, sideZ: -1, convex: true },
  ],
  gutters: [],
  // 雨水往路緣流：店前面的側溝裡、分隔島的兩邊，每二十公尺左右一個格柵。
  inlets: [
    ...[-66, -22, 22, 66].map((x) => ({ x, z: WALK_S + GUTTER / 2, depth: GUTTER })),
    ...SIDES.flatMap((side) => [
      ...[-54, -9.5, 47].map((z) => ({ x: side * (ISLAND_IN - 0.65), z, depth: 1.2, southward: true as const })),
      ...[-18, 27].map((z) => ({ x: side * (ISLAND_OUT + 0.65), z, depth: 1.2, southward: true as const })),
    ]),
  ],
  stripes: [
    ...SIDES.flatMap((side) => ELEVEN.map((line) => (4.5 - line) * PITCH).map((z) => stripe([side * (MIDDLE + LINE_X), z + LINE_Z, side * (MIDDLE - LINE_X), z - LINE_Z], 'white', 0.49))),
    ...SIDES.flatMap((side) => ELEVEN.map((line) => (line - 5) * OUT_WIDE).map((z) => stripe([side * OUT_NEAR, z, side * OUT_FAR, z], 'white', 0.49))),
  ],
  spotOutlined: true,
  marks: [
    { kind: 'arrow', x: 0, z: mToFt(14), headingDeg: 0 },
    { kind: 'arrow', x: 0, z: mToFt(-8.5), headingDeg: 0 },
  ],
  posts: [],
  monument: null,
  bollards: [],
  furniture: [],
  trees: [],
  lamps: [],
  cars: [
    outside(1, 8, 'midsize', 0.3),
    outside(-1, 7, 'hatchback', 0.7),
    outside(1, 6, 'keiwagon', 0.6),
    outside(-1, 4, 'crossover', 0.1),
    outside(1, 3, 'hatchback', 0.2),
    outside(-1, 2, 'keiwagon', 0.4),
    outside(1, 1, 'boxvan', 0.8),
  ],
  // 引擎還開著、大燈照在走道上的四台。
  litCars: [
    { x: -16.535, z: 19.029, lights: 'driving' },
    { x: 16.535, z: 19.029, lights: 'driving' },
    { x: 16.535, z: -28.543, lights: 'driving' },
    { x: -16.535, z: -38.058, lights: 'driving' },
  ],
  hedges: SIDES.map((side) => ({ line: [side * (ISLAND_IN + ISLAND_OUT) / 2, ISLAND_N + 4, side * (ISLAND_IN + ISLAND_OUT) / 2, ISLAND_S - 4], step: 2.6, size: 3.2 })),
  buildings: [
    { id: 'restStop', x: 0, z: REST_SHOPS },
    { id: 'restLot', x: 0, z: 0 },
    { id: 'restRamps', x: 0, z: 0 },
    { id: 'restSkyline', x: 0, z: 0 },
  ],
  treeLines: [],
  backdrops: [],
  groundCover: [],
  raised: [
    ...SIDES.flatMap(raisedOn),
    [WALK_W, WALK_N, WALK_E, WALK_S - WALK_ROUND],
    [WALK_W + WALK_ROUND, WALK_S - WALK_ROUND, WALK_E - WALK_ROUND, WALK_S],
  ],
  shadow: { minXFt: -60, maxXFt: 60, minZFt: -105, maxZFt: 90 },
  resultShot: {
    // 走道上，車的斜前方：旁邊是紫色 GT，後面是分隔島上看車的人。
    eyeFt: [2, 4.6, -14],
    landscape: { carX: 0.12, carY: -0.1, fovDeg: 44 },
    portrait: { carX: 0, carY: 0.28, fovDeg: 62 },
  },
  openHorizon: 'all',
  hazeScale: 2.4,
  // 算到車開不到的外圍：光在看得到的地方才不會突然斷掉。月光弱一點，雨庇的月影才不會在亮著的店前面拉出一條黑線。
  light: { area: [-130, -132, 130, 160], height: 42, brightness: 1.2, moon: 0.35, reflectionAt: { x: 0, z: 33 } },
  firstLook: { eye: [0, 14, 102], lookAt: [0, 8, -60], fovDeg: 46 },
};
