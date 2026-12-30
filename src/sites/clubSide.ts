// 4-4「消防通道」的基地（docs/web-rollout-plan.md §11）：量販店的側面。店在西邊，牆腳下是人行道與 24 ft 寬的消防通道，
// 東邊一排車格；通道的底是倉庫的鐵門。店門與大停車場在南邊。
import { parkedRows, stallLines, stripe } from './pieces';
import type { SitePlan, StreetPlan } from './sitePlan';
import type { CurbPoint } from '../props/curbs';

const STREET: StreetPlan = { section: 'divided', side: 'south', curb: 236, driveways: [[-1, 25]] };
/** 通道 x 0–24，車格 24–42；大停車場的北邊；基地畫到北邊多遠。 */
const LANE_EAST_X = 24;
const STALL_HEAD_X = 42;
const LOT_NORTH_Z = 110;
const NORTH_Z = -120;
/** 變壓器的水泥座：最後一格因為它只剩 8 ft 寬、16 ft 長。 */
const PAD = { westX: 26, eastX: 40.2, northZ: -15, southZ: -6 } as const;
/** 店的側牆與門口的人行道。 */
const WALL_X = -10;
const FRONT_WALK_Z = 92;
/** 正面大停車場的車格線（z）。 */
const FRONT_EDGES_Z = Array.from({ length: 10 }, (_, edge) => 220.5 - 9 * edge);

const at = (x: number, z: number, radius?: number): CurbPoint => (radius === undefined ? { x, z } : { x, z, radius });

export const CLUB_SIDE: SitePlan = {
  street: STREET,
  blocks: [],
  curbs: [
    { paint: 'red', points: [at(-150, LOT_NORTH_Z), at(0, LOT_NORTH_Z, 3), at(0, NORTH_Z)] },
    { paint: 'red', points: [at(PAD.eastX, NORTH_Z), at(PAD.eastX, PAD.northZ, 0.8), at(PAD.westX, PAD.northZ, 2), at(PAD.westX, PAD.southZ, 2), at(30, PAD.southZ)] },
    {
      paint: 'plain',
      points: [at(30, PAD.southZ), at(PAD.eastX, PAD.southZ, 0.6), at(PAD.eastX, 4.2, 0.6), at(STALL_HEAD_X, 4.2, 0.6), at(STALL_HEAD_X, 104)],
    },
    { paint: 'red', points: [at(STALL_HEAD_X, 104), at(STALL_HEAD_X, LOT_NORTH_Z, 3), at(150, LOT_NORTH_Z)] },
  ],
  beds: [
    [
      at(STALL_HEAD_X, LOT_NORTH_Z, 3),
      at(150, LOT_NORTH_Z, 0),
      at(150, 96, 0),
      at(58, 96, 0),
      at(58, NORTH_Z, 0),
      at(PAD.eastX, NORTH_Z, 0),
      at(PAD.eastX, 4.2, 0.6),
      at(STALL_HEAD_X, 4.2, 0.6),
    ],
  ],
  planters: [],
  walks: [
    { rect: [WALL_X - 3.2, NORTH_Z, -0.45, 107], jointZ: 5 },
    // 鋪進門裡 4 ft：牆腳與捲門底下才不是懸空的。
    { rect: [-150, FRONT_WALK_Z - 4, WALL_X - 3.2, 109.6], jointX: 5, jointZ: 5 },
    { rect: [WALL_X - 3.2, 107, -3, 109.6] },
    // 變壓器的水泥座。
    { rect: [28, -14.55, 40.7, -6.45] },
    { rect: [26.45, -13, 28, -8] },
  ],
  ramps: [],
  warningTiles: [],
  cornerFills: [
    { x: 0, z: LOT_NORTH_Z, radius: 3, sideX: -1, sideZ: -1, convex: true },
    { x: PAD.westX, z: PAD.northZ, radius: 2, sideX: 1, sideZ: 1, convex: true },
    { x: PAD.westX, z: PAD.southZ, radius: 2, sideX: 1, sideZ: -1, convex: true },
    { x: PAD.eastX, z: PAD.northZ, radius: 0.8, sideX: 1, sideZ: 1 },
    { x: PAD.eastX, z: PAD.southZ, radius: 0.6, sideX: 1, sideZ: -1 },
  ],
  gutters: [{ line: [12, -40, 12, 150] }],
  inlets: [{ x: 12, z: -41.6 }],
  stripes: [
    ...stallLines('eastWest', LANE_EAST_X, 41.9, [12.5, 21.5, 30.5, 39.5, 48.5, 57.5, 66.5, 75.5, 84.5, 93.5, 102.5]),
    // 最後一格是小車位。
    ...stallLines('eastWest', LANE_EAST_X, 40, [4, -4]),
    stripe([12, 206, 24, 206], 'white', 1.5),
    // 正面的大停車場：走道東邊一排，西邊是雙排（中間一條線分開兩排）。
    ...stallLines('eastWest', LANE_EAST_X, STALL_HEAD_X, FRONT_EDGES_Z),
    ...[-18, -78].flatMap((middle) => [...stallLines('eastWest', middle + 18, middle - 18, FRONT_EDGES_Z), stripe([middle, 139.5, middle, 220.5])]),
  ],
  marks: [],
  posts: [],
  monument: null,
  bollards: [],
  furniture: [],
  trees: [
    { x: 50.5, z: 27, crown: 12, height: 18 },
    { x: 51, z: 58, crown: 14, height: 20 },
    { x: 51, z: 100, crown: 13, height: 18 },
    { x: 50, z: -32, crown: 13, height: 19 },
    { x: 52, z: -58, crown: 15, height: 21 },
    { x: 72, z: 30, crown: 16, height: 24 },
    { x: 74, z: 78, crown: 16, height: 23 },
  ],
  lamps: [
    { x: 46.6, z: 40, headingDeg: 270 },
    { x: 46.6, z: 84, headingDeg: 270 },
  ],
  // 店門口的大停車場。
  cars: [
    ...parkedRows(
      [
        { x: 33, noseDeg: 90, stalls: 'cc-crccc-' },
        { x: -27, noseDeg: 90, stalls: 'crc-ccc-c' },
        { x: -69, noseDeg: 270, stalls: '-cc-crc-c' },
      ],
      216,
      3,
    ),
    ...parkedRows([{ x: -9, noseDeg: 270, stalls: 'cc-ccr-cc' }], 216, 8),
  ],
  hedges: [
    { line: [45.4, 8, 45.4, 106], step: 3.5, size: 2.7 },
    { line: [44.4, -110, 44.4, 0], step: 3.6, size: 3 },
    { line: [56, -110, 56, 94], step: 4.2, size: 3.6 },
  ],
  buildings: [{ id: 'clubSide', x: 0, z: 0 }],
  treeLines: [
    { line: [88, -120, 88, 106], count: 10, width: 24, height: 32 },
    { line: [112, -120, 112, 106], count: 8, width: 27, height: 40 },
    { line: [-150, -220, 130, -220], count: 10, width: 27, height: 40 },
  ],
  backdrops: [],
  groundCover: [
    [58, -420, 420, 96],
    [150, 96, 420, LOT_NORTH_Z],
    [-420, -420, -160, FRONT_WALK_Z],
    [-160, -420, 60, -200],
  ],
  raised: [
    [-14, NORTH_Z, 0, 107],
    [-150, FRONT_WALK_Z, -14, LOT_NORTH_Z],
    [45, 7, 58, 107],
    [58, 96, 150, 107],
    [PAD.eastX, NORTH_Z, 58, 4.2],
    [28, -13, PAD.eastX, -8],
  ],
  shadow: { minXFt: -40, maxXFt: 72, minZFt: -60, maxZFt: 118 },
  // 停在車道上的小休旅車與紅線旁邊送貨的廂型車。
  litCars: [
    { x: 19.9, z: 38, lights: 'hazard' },
    { x: 4.2, z: 0, lights: 'hazard' },
  ],
  // 車頭前面往回看：倉庫的側面與卸貨的車。
  resultShot: {
    eyeFt: [54, 8, -8],
    landscape: { carX: 0.28, carY: -0.2, fovDeg: 39 },
    portrait: { carX: 0, carY: 0.34, fovDeg: 72 },
  },
};
