// 4-5「被併排堵住」的基地（docs/web-rollout-plan.md §11）：餐廳街的黃昏。街本身就是能開的地方：路寬 38 ft、中線是可以跨越的黃虛線，
// 兩邊平行停車、12 ft 的人行道；南側有兩格車位改成戶外座位。東邊是有行人穿越道的路口。
import { stripe } from './pieces';
import { junction, parkingTees, streetSide } from './streetPieces';
import type { SitePlan } from './sitePlan';

/** 兩側的路緣；路口橫街的近側路緣。 */
const CURB_Z = 19;
const CORNER_X = 150;
const HORIZON = 420;
/** 北側的無障礙車格（22 ft 長）。 */
const BLUE_STALL = [99, 121] as const;
/** 前面兩格改成的戶外座位：擋車塊、4 ft 空地、32 ft 的平台（props/diningParklet.ts）；圍著平台中心。 */
const PARKLET = { x: 30.235, z: 16 } as const;

const SOUTH = streetSide({ corner: CORNER_X, curb: CURB_Z, end: -HORIZON, walk: 12, redFrom: 111, driveways: [] });
const NORTH = streetSide({ corner: CORNER_X, curb: -CURB_Z, end: -HORIZON, walk: 12, redFrom: 122, driveways: [], painted: [[...BLUE_STALL, 'blue']] });
const CROSS = junction({ corner: CORNER_X, curbs: [-CURB_Z, CURB_Z], lane: 11, from: 90, reach: HORIZON });

/** 停車計時器：南側每格 20 ft、北側每格 22 ft，立在格子的前端。 */
const SOUTH_METERS_X = [-52, -32, 68, 88, 108] as const;
const NORTH_METERS_X = [-101, -79, -57, -35, -13, 9, 31, 53, 75, 97] as const;

export const DINING_STREET: SitePlan = {
  street: null,
  blocks: [NORTH.block, SOUTH.block, ...CROSS.blocks],
  curbs: [],
  beds: [],
  planters: [],
  walks: [],
  ramps: [...NORTH.ramps, ...SOUTH.ramps, ...CROSS.ramps],
  warningTiles: CROSS.warningTiles,
  cornerFills: [],
  gutters: [],
  inlets: [],
  stripes: [
    // 雙黃線只有停止線前 40 ft；其餘是虛線：畫 7 ft、空 17 ft。
    ...CROSS.stripes,
    ...Array.from({ length: 21 }, (_, index) => stripe([24 * index - 410, 0, 24 * index - 403, 0], 'yellow')),
    ...parkingTees(CURB_Z, [-109.765, -89.765, -69.765, -49.765, -29.765, -9.765, 10.235, 50.235, 70.235, 90.235, 110.235]),
    ...parkingTees(-CURB_Z, [-121, -99, -77, -55, -33, -11, 11, 33, 55, 77, 99]),
  ],
  marks: [{ kind: 'access', x: 110, z: -14.6, headingDeg: 270 }],
  exitSign: { x: 60.4, z: 21.8 },
  posts: [{ kind: 'access', x: 110, z: -20.8, headingDeg: 180 }],
  monument: null,
  bollards: [],
  furniture: [
    { kind: 'hydrant', x: 126, z: 21.2, headingDeg: 0 },
    { kind: 'bench', x: -36, z: 28.4, headingDeg: 0 },
    { kind: 'litterBin', x: -14, z: 22.6, headingDeg: 0 },
    { kind: 'bikeRack', x: 66, z: 23, headingDeg: 0 },
    { kind: 'newsBoxes', x: 88, z: 22.4, headingDeg: 0 },
    { kind: 'bench', x: 34, z: -28.4, headingDeg: 180 },
    { kind: 'litterBin', x: -8, z: -22.6, headingDeg: 180 },
    ...SOUTH_METERS_X.map((x) => ({ kind: 'meter' as const, x, z: 20.6, headingDeg: 180 })),
    ...NORTH_METERS_X.map((x) => ({ kind: 'meter' as const, x, z: -20.6, headingDeg: 0 })),
  ],
  treeKind: 'upright',
  trees: [
    { x: -46, z: 23, crown: 12, height: 17, pit: true },
    { x: 54, z: 23, crown: 12, height: 17.6, pit: true },
    { x: 11, z: -23, crown: 12, height: 17, pit: true },
    { x: -33, z: -23, crown: 12.6, height: 18, pit: true },
    { x: 55, z: -23, crown: 12, height: 17, pit: true },
    { x: -88, z: 23, crown: 12, height: 17, pit: true },
    { x: 104, z: 23, crown: 12, height: 17, pit: true },
    { x: 99, z: -23, crown: 12, height: 17, pit: true },
    { x: -77, z: -23, crown: 12, height: 17, pit: true },
  ],
  lamps: [
    { x: 5, z: 21.6, headingDeg: 0 },
    { x: 74, z: 21.6, headingDeg: 0 },
    { x: 33, z: -21.6, headingDeg: 180 },
    { x: -55, z: -21.6, headingDeg: 180 },
    { x: -70, z: 21.6, headingDeg: 0 },
    { x: 121, z: -21.6, headingDeg: 180 },
  ],
  cars: [
    // 東邊的路口在等紅燈（右轉的靠著紅線），剛開過來的那一台正要過去。
    { x: 123.8, z: 4.9, headingDeg: 90, model: 'crossover', variant: 0.5, always: true },
    { x: 123.2, z: 13.2, headingDeg: 90, model: 'hatchback', variant: 0.85, always: true },
    { x: 123.8, z: -5.5, headingDeg: 270, model: 'midsize', variant: 0.15, always: true },
    { x: -80, z: 15.1, headingDeg: 90, model: 'pickup', variant: 0.4, always: true },
    { x: -100, z: 15.2, headingDeg: 90, model: 'midsize', variant: 0.8 },
    { x: -88, z: -15.1, headingDeg: 270, model: 'crossover', variant: 0.2, always: true },
    { x: -110, z: -15.1, headingDeg: 270, model: 'hatchback', variant: 0.6 },
    { x: 230, z: 15, headingDeg: 90, model: 'suv', variant: 0.3 },
    { x: 236, z: -5.4, headingDeg: 270, model: 'midsize', variant: 0.7 },
  ],
  hedges: [],
  buildings: [
    { id: 'diningNorth', x: 0, z: -31 },
    { id: 'diningSouth', x: 0, z: 31, facing: 'north' },
    { id: 'diningParklet', ...PARKLET },
  ],
  treeLines: [
    { line: [-140, -110, 140, -110], count: 8, width: 24, height: 36 },
    { line: [-140, 110, 140, 110], count: 8, width: 24, height: 36 },
  ],
  backdrops: [
    { x: 210, z: -92, facingX: -1, facingZ: 0, width: 110, depth: 70, height: 34, wall: 0xb39a7c, accent: 0x35584f, lit: true, windows: true },
    { x: 210, z: 92, facingX: -1, facingZ: 0, width: 110, depth: 70, height: 30, wall: 0x9d6b52, accent: 0x3b4650, lit: true, windows: true },
  ],
  // 店的後面。
  groundCover: [
    [-HORIZON, -HORIZON, 138, -92],
    [-HORIZON, 92, 138, HORIZON],
  ],
  raised: [...NORTH.raised, ...SOUTH.raised],
  afterglow: true,
  shadow: { minXFt: -130, maxXFt: 130, minZFt: -60, maxZFt: 60 },
  litCars: [
    // 並排停在旁邊送貨的那一台、開過去的、跟在後面等著的。
    { x: 20.365, z: 5.9, lights: 'hazard' },
    { x: 71, z: -5.6, lights: 'driving' },
    { x: -57, z: -5.4, lights: 'driving' },
    { x: -47, z: 5.6, lights: 'braking' },
    // 路口等紅燈的兩台、剛過路口的一台。
    { x: 123.8, z: 4.9, lights: 'braking' },
    { x: 123.2, z: 13.2, lights: 'braking' },
    { x: 123.8, z: -5.5, lights: 'driving' },
  ],
  light: {
    area: [-166, -64, 206, 64],
    height: 32,
    brightness: 0.4,
    reflectionAt: { x: -6, z: 2 },
  },
  // 對向車道上往回看：南邊的餐廳與開走了的那一格。
  resultShot: {
    eyeFt: [93, 6, -1],
    landscape: { carX: 0.3, carY: -0.26, fovDeg: 38 },
    portrait: { carX: 0, carY: 0.34, fovDeg: 68 },
  },
};
