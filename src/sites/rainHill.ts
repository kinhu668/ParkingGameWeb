// 2-5「陡坡夾縫」的基地（docs/web-rollout-plan.md §9.1）：下大雨的 18% 陡坡，往東上坡。路緣到路緣 38 ft、人行道只有 8 ft：
// 北側的木屋站在擋土牆上，車庫挖在牆裡；南側是公園。風吹斷了一截大樹枝，擋住半邊路；雨水沿著路緣往下流。
import type { FurnitureItem, SitePlan } from './sitePlan';
import { junction, streetSide } from './streetPieces';

/** 路緣、擋土牆的正面、東邊橫街的路緣；坡面到兩頭多遠。 */
const CURB_Z = 19;
const WALL_Z = 27;
const CORNER_X = 109;
const HILL = { fromX: -300, toX: 300 } as const;

const side = { corner: CORNER_X, end: HILL.fromX, walk: WALL_Z - CURB_Z, recess: 0 } as const;
const NORTH = streetSide({ ...side, curb: -CURB_Z, redFrom: 93, driveways: [-24, 29] });
// 轉角、停車標誌、消防栓（15 ft）與行人穿越道前 20 ft 連成一段。
const SOUTH = streetSide({ ...side, curb: CURB_Z, redFrom: 73, driveways: [] });
const JUNCTION = junction({ corner: CORNER_X, curbs: [-CURB_Z, CURB_Z], nearWalk: side.walk, lane: 11, from: HILL.fromX, reach: HILL.toX });

/** 路邊的水：貼著路緣 3 ft 寬，外側藏在路緣底下；流到排水口為止，過了排水口再重新匯集。 */
const RUNOFF_Z = CURB_Z - 0.9;
const INLET_X = -93;
/** 北側的電線桿；電線接到牆後面那幾棟房子的正面。 */
const POLES: readonly { readonly x: number; readonly drops?: FurnitureItem['drops'] }[] = [
  { x: -228 },
  { x: -162 },
  { x: -96, drops: [[-89, 26, -42.5]] },
  { x: -30, drops: [[-30, 25, -32.5]] },
  { x: 44, drops: [[41, 25, -33.6], [48, 25, -33.1]] },
  { x: 172 },
  { x: 246 },
];

export const RAIN_HILL: SitePlan = {
  street: null,
  curbs: [],
  blocks: [NORTH.block, SOUTH.block, ...JUNCTION.blocks],
  beds: [],
  planters: [],
  walks: [],
  ramps: [...NORTH.ramps, ...SOUTH.ramps, ...JUNCTION.ramps],
  warningTiles: JUNCTION.warningTiles,
  cornerFills: [],
  gutters: [],
  runoff: [-RUNOFF_Z, RUNOFF_Z].flatMap((z) => [{ line: [92, z, INLET_X, z] as const }, { line: [INLET_X, z, HILL.fromX, z] as const }]),
  inlets: [
    { x: INLET_X, z: CURB_Z - 0.85, depth: 1.6 },
    { x: INLET_X, z: 0.85 - CURB_Z, depth: 1.6 },
  ],
  stripes: JUNCTION.stripes,
  marks: [],
  posts: [
    { kind: 'stop', x: 94.5, z: 21.2, headingDeg: 270 },
    { kind: 'stop', x: 163.5, z: -21.2, headingDeg: 90 },
  ],
  monument: null,
  bollards: [],
  furniture: [
    // 撕裂的那一頭在上坡。
    { kind: 'fallenBranch', x: -48, z: 11.4, headingDeg: 352 },
    { kind: 'hydrant', x: 88, z: 21, headingDeg: 0 },
    ...POLES.map(({ x, drops = [] }) => ({ kind: 'utilityPole', x, z: -21.4, headingDeg: 270, drops }) as const),
  ],
  // 公園的大樹，種在比人行道高 5 ft 的草地上（樹高從人行道算起）。
  treeKind: 'oak',
  trees: [
    { x: 22, z: 40, crown: 30, height: 38 },
    { x: -47, z: 40, crown: 32, height: 41 },
    { x: -16, z: 43, crown: 26, height: 34 },
    { x: -86, z: 40, crown: 28, height: 37 },
    { x: 66, z: 41, crown: 30, height: 37 },
    { x: 2, z: 58, crown: 26, height: 36 },
    { x: -66, z: 58, crown: 26, height: 37 },
    { x: 84, z: 56, crown: 24, height: 33 },
    { x: -132, z: 42, crown: 30, height: 38 },
    { x: -172, z: 40, crown: 26, height: 35 },
  ],
  lamps: [
    { x: 52.5, z: 20.8, headingDeg: 0 },
    { x: -12, z: -20.8, headingDeg: 180 },
    { x: -70, z: 20.8, headingDeg: 0 },
    { x: 90, z: -20.8, headingDeg: 180 },
    { x: -128, z: -20.8, headingDeg: 180 },
    { x: 176, z: 20.8, headingDeg: 0 },
    { x: -186, z: 20.8, headingDeg: 0 },
    { x: 210, z: -20.8, headingDeg: 180 },
  ],
  cars: [
    // 路口對面等著下坡的、從坡底上來的；兩側一路停滿。
    { x: 176, z: -5.5, headingDeg: 270, model: 'crossover', variant: 0.35 },
    { x: -120.5, z: 15.1, headingDeg: 90, model: 'midsize', variant: 0.55 },
    { x: -106, z: -15.1, headingDeg: 270, model: 'hatchback', variant: 0.15, always: true },
    { x: -132, z: 5.5, headingDeg: 90, model: 'crossover', variant: 0.7 },
    { x: 176, z: 15.1, headingDeg: 90, model: 'suv', variant: 0.25 },
    { x: 192, z: -15.1, headingDeg: 270, model: 'midsize', variant: 0.45 },
    { x: -126, z: -15.1, headingDeg: 270, model: 'suv', variant: 0.6 },
    { x: -141, z: 15.1, headingDeg: 90, model: 'pickup', variant: 0.8 },
    { x: 200, z: 15.1, headingDeg: 90, model: 'hatchback', variant: 0.3 },
    { x: 214, z: -15.1, headingDeg: 270, model: 'crossover', variant: 0.9 },
    { x: -150, z: -15.1, headingDeg: 270, model: 'midsize', variant: 0.4 },
    { x: -164, z: 15.1, headingDeg: 90, model: 'crossover', variant: 0.65 },
    { x: 224, z: 15.1, headingDeg: 90, model: 'midsize', variant: 0.5 },
    { x: -174, z: -15.1, headingDeg: 270, model: 'minivan', variant: 0.05 },
    { x: -187, z: 15.1, headingDeg: 90, model: 'suv', variant: 0.2 },
  ],
  hedges: [],
  buildings: [
    { id: 'rainNorth', x: 0, z: -WALL_Z },
    { id: 'rainPark', x: 0, z: WALL_Z, facing: 'north' },
  ],
  treeLines: [
    { line: [-286, 78, 92, 78], count: 13, width: 22, height: 36 },
    { line: [-286, 46, -196, 46], count: 3, width: 22, height: 38 },
    { line: [176, -80, 286, -80], count: 4, width: 18, height: 30 },
    { line: [176, 80, 286, 80], count: 4, width: 18, height: 30 },
  ],
  backdrops: [],
  groundCover: [
    [HILL.fromX, -420, 94, -72],
    [161, -420, HILL.toX, -31],
    [161, 31, HILL.toX, 420],
  ],
  raised: [...NORTH.raised, ...SOUTH.raised],
  shadow: { minXFt: -165, maxXFt: 165, minZFt: -34, maxZFt: 60 },
  // 站在上坡往下看：停好的車亮著大燈，後面是一路往下、映著燈光的濕路面。
  titleShot: { turnDeg: 148, backFt: 22, heightFt: 4.2 },
  resultShot: {
    eyeFt: [28, 8.5, -5],
    landscape: { carX: 0.12, carY: -0.3, fovDeg: 56 },
    portrait: { carX: 0, carY: 0.42, fovDeg: 82 },
  },
  hill: HILL,
};
