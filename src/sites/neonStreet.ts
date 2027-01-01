// 5-4：下雨的東京鬧區。北 = −Z。南北向四線道，靠左走；北邊是大路口。大樓之間的空地是 24 小時的投幣停車場。
// 車由南邊開來，左轉過人行道的開口進去，倒進五格裡空著的那一格；停在這裡的是來吃飯、唱歌的人與等客人的計程車。
import { CURB_BACK_FT, type CurbRun, type SitePlan, type WalkPlan } from './sitePlan';
import { DIP_FT, ROAD_LINE_FT, crossingLanding, dashes, low, mouthWings, zebra } from './japanPieces';
import { at, stripe } from './pieces';

/** 西側：大樓的牆、停車場邊的欄杆、路緣；東側：路緣、大樓的牆。 */
const [WEST_WALL, RAIL, WEST_CURB] = [16, 14.4, 30] as const;
const [EAST_CURB, EAST_WALL] = [75.9, 92] as const;
/** 停車場的開口（5 公尺）、車格的線、車格靠車道與靠牆的兩頭。 */
const [M0, M1] = [15, 31.4] as const;
const LINES = [-27, -18.8, -10.6, -2.4, 5.8, 14] as const;
const [HEAD, BACK] = [-2, -18.4] as const;
/** 停止線；過這條街的斑馬線；橫街南北兩側的路緣、北側的人行道後緣；過橫街的斑馬線。 */
const [STOP, ZEBRA] = [-72, [-93, -79]] as const;
const [CROSS, CROSS_N, CROSS_WALL, SIDE_ZEBRA] = [-110, -143, -155, [4, 16]] as const;
/** 側溝寬、中央線、街角的圓角、街角大樓的北牆。 */
const [GUTTER, CENTER, CORNER, CORNER_WALL] = [1.15, 52.95, 10, -92] as const;
/** 人行道的灰褐色小磚。 */
const TILE = 0x9d9a94;

/** 沿著 x 或 z 走，在斑馬線（from 到 to）前面降下去的路緣。 */
const dipX = (z: number, from: number, to: number) => {
  const out = Math.sign(from - to) * DIP_FT;
  return [at(from + out, z), low(from, z), low(to, z), at(to - out, z)];
};
const dipZ = (x: number, from: number, to: number) => {
  const out = Math.sign(from - to) * DIP_FT;
  return [at(x, from + out), low(x, from), low(x, to), at(x, to - out)];
};
const kerb = (points: CurbRun['points'], far?: true): CurbRun => ({ paint: 'plain', gutterFt: GUTTER, points, ...(far === undefined ? {} : { far }) });

/** 西側往北、轉進橫街往西；東側從橫街轉過來往南；橫街的北側往東。車道都在右手邊。 */
const CURBS: readonly CurbRun[] = [
  kerb([at(WEST_CURB, 420), at(WEST_CURB, 160)], true),
  kerb([
    at(WEST_CURB, 160), ...dipZ(WEST_CURB, M1, M0), ...dipZ(WEST_CURB, ZEBRA[1], ZEBRA[0]), at(WEST_CURB, CROSS, CORNER),
    ...dipX(CROSS, SIDE_ZEBRA[1], SIDE_ZEBRA[0]), at(-60, CROSS),
  ]),
  kerb([at(-60, CROSS), at(-420, CROSS)], true),
  kerb([at(420, CROSS), at(136, CROSS)], true),
  kerb([at(136, CROSS), at(EAST_CURB, CROSS, CORNER), ...dipZ(EAST_CURB, ZEBRA[0], ZEBRA[1]), at(EAST_CURB, 160)]),
  kerb([at(EAST_CURB, 160), at(EAST_CURB, 420)], true),
  kerb([at(-420, CROSS_N), at(-60, CROSS_N)], true),
  kerb([at(-60, CROSS_N), ...dipX(CROSS_N, SIDE_ZEBRA[0], SIDE_ZEBRA[1]), at(160, CROSS_N)]),
  kerb([at(160, CROSS_N), at(420, CROSS_N)], true),
];

/** 斑馬線那一段（含兩旁斜的路緣）的兩頭；街角圓弧的圓心線。 */
const [LAND_S, LAND_N] = [ZEBRA[1] + DIP_FT, ZEBRA[0] - DIP_FT] as const;
const [SIDE_W, SIDE_E] = [SIDE_ZEBRA[0] - DIP_FT, SIDE_ZEBRA[1] + DIP_FT] as const;
const ARC_Z = CROSS + CORNER;
const [ARC_W, ARC_E] = [WEST_CURB - CORNER, EAST_CURB + CORNER] as const;
const paved = (x0: number, z0: number, x1: number, z1: number): WalkPlan => ({ rect: [x0, z0, x1, z1], color: TILE });

const WALKS: readonly WalkPlan[] = [
  paved(WEST_WALL, M1 + DIP_FT, WEST_CURB - CURB_BACK_FT, 420),
  paved(RAIL, LAND_S, WEST_CURB - CURB_BACK_FT, M0 - DIP_FT),
  ...mouthWings('z', [M0, M1], RAIL, WEST_CURB, TILE),
  { rect: [RAIL, M0, WEST_CURB - CURB_BACK_FT, M1], color: TILE, flush: true },
  paved(EAST_CURB + CURB_BACK_FT, LAND_S, EAST_WALL, 420),
  // 路口的西南角、東南角、北側。
  ...crossingLanding('z', ZEBRA, WEST_WALL, WEST_CURB, TILE),
  paved(WEST_WALL, ARC_Z, WEST_CURB - CURB_BACK_FT, LAND_N),
  paved(-420, ARC_Z, WEST_WALL, CORNER_WALL),
  paved(-420, CROSS + CURB_BACK_FT, SIDE_W, ARC_Z),
  ...crossingLanding('x', SIDE_ZEBRA, ARC_Z, CROSS, TILE),
  paved(SIDE_E, CROSS + CURB_BACK_FT, ARC_W, ARC_Z),
  ...crossingLanding('z', ZEBRA, EAST_WALL, EAST_CURB, TILE),
  paved(EAST_CURB + CURB_BACK_FT, ARC_Z, EAST_WALL, LAND_N),
  paved(EAST_WALL, ARC_Z, 420, CORNER_WALL),
  paved(ARC_E, CROSS + CURB_BACK_FT, 420, ARC_Z),
  ...crossingLanding('x', SIDE_ZEBRA, CROSS_WALL, CROSS_N, TILE),
  paved(-420, CROSS_WALL, SIDE_W, CROSS_N - CURB_BACK_FT),
  paved(SIDE_E, CROSS_WALL, 420, CROSS_N - CURB_BACK_FT),
];

export const NEON_STREET: SitePlan = {
  street: null,
  japan: '東都',
  curbs: CURBS,
  blocks: [],
  beds: [],
  planters: [],
  walks: WALKS,
  pavers: true,
  ramps: [],
  // 斑馬線前面的點狀導盲磚：離路緣 30 公分、兩塊深。
  warningTiles: [
    [WEST_CURB - 3.1, ZEBRA[0], WEST_CURB - 1.13, ZEBRA[1]],
    [EAST_CURB + 1.13, ZEBRA[0], EAST_CURB + 3.1, ZEBRA[1]],
    [SIDE_ZEBRA[0], CROSS + 1.13, SIDE_ZEBRA[1], CROSS + 3.1],
    [SIDE_ZEBRA[0], CROSS_N - 3.1, SIDE_ZEBRA[1], CROSS_N - 1.13],
  ],
  cornerFills: [
    { x: WEST_CURB, z: CROSS, radius: CORNER, sideX: -1, sideZ: 1, convex: true, color: TILE },
    { x: EAST_CURB, z: CROSS, radius: CORNER, sideX: 1, sideZ: 1, convex: true, color: TILE },
  ],
  gutters: [],
  inlets: [],
  stripes: [
    ...LINES.map((z) => stripe([BACK + 0.4, z, HEAD, z])),
    ...[42.24, 63.65].flatMap((x) => dashes((from, to) => [x, from, x, to], STOP + 2, 418)),
    stripe([CENTER, STOP, CENTER, 420], 'white', 0.66),
    stripe([31.6, STOP, 31.6, M0 - 1], 'white', ROAD_LINE_FT),
    stripe([31.6, M1 + 1, 31.6, 420], 'white', ROAD_LINE_FT),
    stripe([74.3, STOP, 74.3, 420], 'white', ROAD_LINE_FT),
    stripe([31.6, STOP, CENTER - 0.4, STOP], 'white', 1.5),
    ...zebra('x', [WEST_CURB + 1, ZEBRA[0], EAST_CURB - 1, ZEBRA[1]]),
    ...zebra('z', [SIDE_ZEBRA[0], CROSS_N + 1, SIDE_ZEBRA[1], CROSS - 1]),
  ],
  spotOutlined: true,
  marks: [],
  posts: [],
  monument: null,
  bollards: [],
  furniture: [],
  trees: [],
  lamps: [],
  cars: [
    // 起點後面跟著開過來的，與對向開遠的。
    { x: 47.6, z: 124, headingDeg: 0, model: 'hatchback', variant: 0.45 },
    { x: 58.3, z: 118, headingDeg: 180, model: 'boxvan', variant: 0.3 },
    { x: 36.9, z: 146, headingDeg: 0, model: 'midsize', variant: 0.7 },
    { x: 69, z: 152, headingDeg: 180, model: 'keiwagon', variant: 0.2 },
  ],
  hedges: [],
  buildings: [
    { id: 'neonWest', x: WEST_WALL, z: 0, facing: 'east' },
    { id: 'neonEast', x: EAST_WALL, z: 0, facing: 'west' },
    { id: 'coinLot', x: 0, z: 0 },
    { id: 'neonStreetside', x: 0, z: 0 },
    { id: 'neonCrossing', x: 0, z: 0 },
    { id: 'umbrellaPeople', x: 0, z: 0 },
  ],
  treeLines: [],
  backdrops: [],
  groundCover: [],
  raised: [
    [WEST_WALL, M1 + DIP_FT, WEST_CURB, 420],
    [RAIL, LAND_S, WEST_CURB, M0 - DIP_FT],
    [EAST_CURB, LAND_S, EAST_WALL, 420],
    [WEST_WALL, ARC_Z, WEST_CURB, LAND_N],
    [SIDE_E, CROSS, ARC_W, ARC_Z],
    [-60, CROSS, SIDE_W, ARC_Z],
    [EAST_CURB, ARC_Z, EAST_WALL, LAND_N],
    [ARC_E, CROSS, 136, ARC_Z],
  ],
  shadow: { minXFt: -24, maxXFt: 96, minZFt: -80, maxZFt: 100 },
  titleShot: { turnDeg: 14, backFt: 21, heightFt: 4 },
  resultShot: {
    // 車尾後面、矮牆外面：四個圓尾燈，再過去是馬路對面整排的招牌。
    eyeFt: [-37, 9, 7.5],
    landscape: { carX: 0.05, carY: -0.4, fovDeg: 48 },
    portrait: { carX: 0, carY: 0.28, fovDeg: 62 },
  },
  parkedLook: {
    // 車頭前面貼著地：看得到車底黃黑的鎖板。
    eyeFt: [4.5, 0.62, 3.4],
    landscape: { carX: 0.16, carY: 0.1, fovDeg: 36 },
    portrait: { carX: 0, carY: 0.16, fovDeg: 62 },
  },
  openHorizon: 'all',
  hazeScale: 1.6,
  litCars: [
    // 等紅燈的一排、對向開過來的兩排、停在路邊等客人的計程車。
    { x: 36.9, z: -58, lights: 'braking' },
    { x: 47.6, z: -56, lights: 'braking' },
    { x: 47.6, z: -36, lights: 'braking' },
    { x: 47.6, z: 12, lights: 'driving' },
    { x: 47.6, z: 40, lights: 'driving' },
    { x: 58.3, z: -20, lights: 'driving' },
    { x: 58.3, z: 30, lights: 'driving' },
    { x: 69, z: 4, lights: 'driving' },
    { x: 69, z: 62, lights: 'driving' },
    { x: 47.6, z: 124, lights: 'driving' },
    { x: 58.3, z: 118, lights: 'driving' },
    { x: 36.9, z: 146, lights: 'driving' },
    { x: 69, z: 152, lights: 'driving' },
  ],
  light: { area: [-54, -130, 104, 110], height: 40, brightness: 1.5, reflectionAt: { x: 36, z: 10 } },
  tightView: [3, 8, 16, 60],
  firstLook: { eye: [36.9, 9, 96], lookAt: [45, 24, -60], fovDeg: 32 },
  wheelStops: [0, 1, 2, 3, 4].flatMap((stall) => [-2.05, 2.05].map((side) => ({ x: -16.2, z: (LINES[stall] ?? 0) + 4.1 + side, headingDeg: 270 }))),
  tactile: [
    [21.5, -86.5, 22.5, M0 - DIP_FT],
    [22.5, -86.5, 25.9, -85.5],
    [21.5, M1 + DIP_FT, 22.5, 420],
    [84.5, -86.5, 85.5, 420],
    [80, -86.5, 84.5, -85.5],
  ],
};
