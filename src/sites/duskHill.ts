// 2-4「橫著停」的基地（docs/web-rollout-plan.md §9.1）：20% 的陡坡，往西下坡、正對夕陽。太陡了，北側的車都橫著停：
// 路緣到路緣 52 ft＝車格 18 ft、兩個 13 ft 的車道、南側路邊停車 8 ft；人行道 15 ft。西邊的路口往外凸，收住那一排車格。
import { at, stallLines } from './pieces';
import type { FurnitureItem, RectFt, SitePlan } from './sitePlan';
import { DRIVEWAY_FT, drivewayRamp, junction, straightCurb, streetSide } from './streetPieces';

/** 北側的路緣與車格的口、南側的路緣；兩邊房子的正面；西邊橫街的路緣；坡面到兩頭多遠。 */
const NORTH_Z = -31;
const STALLS_Z = -13;
const SOUTH_Z = 21;
const NORTH_FACE_Z = -46;
const SOUTH_FACE_Z = 36;
const CORNER_X = -111;
const HILL = { fromX: -300, toX: 300 } as const;

/** 路口外凸的那一塊到這裡為止；轉角半徑同路口，靠車格這邊小一點。 */
const BULB_X = -73.4;
/** 北側車庫口的西端：夾在車格中間，兩邊各 1 ft 紅線。 */
const NORTH_DRIVEWAYS = [-35, 31];

const WALK_FT = SOUTH_FACE_Z - SOUTH_Z;
const SOUTH = streetSide({ corner: CORNER_X, curb: SOUTH_Z, end: HILL.toX, walk: WALK_FT, recess: 0, redFrom: -89, driveways: [-58, 26] });
const JUNCTION = junction({ corner: CORNER_X, curbs: [STALLS_Z, SOUTH_Z], farCurbs: [-SOUTH_Z, SOUTH_Z], walk: WALK_FT, lane: 12.2, from: HILL.toX, reach: HILL.fromX });

/** 車格 9 × 18 ft：車庫口把它們分成三段，最東邊那一段一路停到坡頂。 */
const stallEdges = (first: number, count: number): number[] => Array.from({ length: count + 1 }, (_, index) => first + 9 * index);
const STALL_EDGES = [...stallEdges(-72, 4), ...stallEdges(-24, 6), ...stallEdges(42, 20)];

const northRaised = (x0: number, x1: number, front = NORTH_Z): RectFt => [x0, NORTH_FACE_Z, x1, front];
/** 南側的電線桿；電線接到兩排房子的牆角。 */
const POLES: readonly { readonly x: number; readonly drops?: FurnitureItem['drops'] }[] = [
  { x: -218 },
  { x: -66, drops: [[-61.3, 29, SOUTH_FACE_Z], [-61.5, 28, NORTH_FACE_Z]] },
  { x: 44, drops: [[50, 27, SOUTH_FACE_Z]] },
  { x: 154 },
  { x: 262 },
];

export const DUSK_HILL: SitePlan = {
  street: null,
  curbs: [],
  blocks: [
    {
      curbs: [
        { paint: 'plain', points: [at(CORNER_X, -420), at(CORNER_X, -36)] },
        // 外凸的那一整圈：行人穿越道、停車標誌、消防栓。
        { paint: 'red', points: [at(CORNER_X, -36), at(CORNER_X, STALLS_Z, 15), at(BULB_X, STALLS_Z, 3), at(BULB_X, NORTH_Z, 1.2), at(-72, NORTH_Z)] },
        ...straightCurb(NORTH_Z, -72, HILL.toX, NORTH_DRIVEWAYS.flatMap((west) => [[west - 1, west, 'red'], [west + DRIVEWAY_FT, west + DRIVEWAY_FT + 1, 'red']] as const)),
      ],
      back: [{ x: HILL.toX, z: NORTH_FACE_Z }, { x: -96, z: NORTH_FACE_Z }, { x: -96, z: -420 }],
    },
    SOUTH.block,
    ...JUNCTION.blocks,
  ],
  beds: [],
  // 外凸的地方種一棵大樹。
  planters: [[at(-94, -28.5, 1), at(-94, -17, 1), at(-76.5, -17, 2), at(-76.5, -28.5, 1)]],
  walks: [],
  ramps: [
    ...NORTH_DRIVEWAYS.map((west) => drivewayRamp(west, NORTH_Z)),
    ...SOUTH.ramps,
    ...JUNCTION.ramps,
  ],
  warningTiles: JUNCTION.warningTiles,
  cornerFills: [],
  gutters: [],
  // 路口在坡底：水流到車格那一排的盡頭與南側轉角前面的集水井。
  inlets: [
    { x: -70.4, z: NORTH_Z + 0.85, depth: 1.6 },
    { x: -91.4, z: SOUTH_Z - 0.85, depth: 1.6 },
  ],
  stripes: [...JUNCTION.stripes, ...stallLines('northSouth', STALLS_Z, NORTH_Z, STALL_EDGES)],
  marks: [],
  posts: [
    { kind: 'stop', x: -97, z: -15.4, headingDeg: 90 },
    { kind: 'stop', x: -165.5, z: 23.2, headingDeg: 270 },
  ],
  monument: null,
  bollards: [],
  furniture: [
    { kind: 'hydrant', x: -88, z: -15, headingDeg: 180 },
    ...POLES.map(({ x, drops = [] }) => ({ kind: 'utilityPole', x, z: 23.4, headingDeg: 90, drops }) as const),
  ],
  trees: [
    { x: -85, z: -22.8, crown: 12.8, height: 17 },
    { x: 22, z: -35, crown: 10.8, height: 14.6, pit: true },
    { x: -50, z: -35, crown: 10.8, height: 14.2, pit: true },
    { x: -30, z: 25, crown: 10.8, height: 14.4, pit: true },
    { x: 8, z: 25, crown: 10.6, height: 14.2, pit: true },
    { x: 70, z: -35, crown: 11.2, height: 15, pit: true },
    { x: 64, z: 25, crown: 10.8, height: 14.6, pit: true },
    { x: 106, z: -35, crown: 10.8, height: 14.4, pit: true },
  ],
  lamps: [
    { x: -40, z: -32.8, headingDeg: 180 },
    { x: -14, z: 22.8, headingDeg: 0 },
    { x: 51, z: -32.8, headingDeg: 180 },
    { x: 80, z: 22.8, headingDeg: 0 },
    { x: -176, z: -22.8, headingDeg: 180 },
    { x: 130, z: -32.8, headingDeg: 180 },
    { x: -214, z: 22.8, headingDeg: 0 },
    { x: 168, z: 22.8, headingDeg: 0 },
  ],
  cars: [
    // 上坡過路口來的、往坡底開的；車格與路邊一路停到坡頂。
    { x: -190, z: 6.5, headingDeg: 90, model: 'midsize', variant: 0.55 },
    { x: 109.5, z: -22.2, headingDeg: 0, model: 'crossover', variant: 0.3, always: true },
    { x: 118.5, z: -22.8, headingDeg: 0, model: 'hatchback', variant: 0.75 },
    { x: 118, z: 17.1, headingDeg: 90, model: 'midsize', variant: 0.05 },
    { x: -224, z: -6.5, headingDeg: 270, model: 'crossover', variant: 0.85 },
    { x: 127.5, z: -21.2, headingDeg: 0, model: 'suv', variant: 0.45 },
    { x: 137, z: 17.1, headingDeg: 90, model: 'crossover', variant: 0.65 },
    { x: 145.5, z: -22.2, headingDeg: 180, model: 'midsize', variant: 0.2 },
    { x: -190.5, z: 17.1, headingDeg: 90, model: 'hatchback', variant: 0.5 },
    { x: -184, z: -17.1, headingDeg: 270, model: 'suv', variant: 0.1 },
    { x: 154.5, z: -22.2, headingDeg: 0, model: 'crossover', variant: 0.95 },
    { x: 156, z: 17.1, headingDeg: 90, model: 'pickup', variant: 0.35 },
    { x: -208, z: -17.1, headingDeg: 270, model: 'midsize', variant: 0.6 },
    { x: 172.5, z: -20.7, headingDeg: 0, model: 'pickup', variant: 0.15 },
    { x: -234, z: 17.1, headingDeg: 90, model: 'crossover', variant: 0.4 },
  ],
  // 花圃裡一叢一叢矮的，前面低、後面高。
  hedges: [
    { line: [-92.6, -18.4, -78, -18.4], step: 1.25, size: 1.5 },
    { line: [-92.6, -20.4, -78, -20.4], step: 1.4, size: 1.8 },
    { line: [-92.6, -25.2, -78, -25.2], step: 1.5, size: 1.9 },
    { line: [-92.6, -27.2, -78, -27.2], step: 1.4, size: 2.2 },
  ],
  buildings: [
    { id: 'duskNorth', x: 0, z: NORTH_FACE_Z },
    { id: 'duskSouth', x: 0, z: SOUTH_FACE_Z, facing: 'north' },
  ],
  treeLines: [
    { line: [-286, -31, -184, -31], count: 5, width: 11, height: 15 },
    { line: [-286, 31, -184, 31], count: 5, width: 11, height: 15 },
    { line: [140, -41, 286, -41], count: 6, width: 11, height: 15 },
    { line: [140, 31, 286, 31], count: 6, width: 11, height: 15 },
  ],
  backdrops: [],
  // 房子後面的院子：只到坡的兩頭。
  groundCover: [
    [-96, -420, HILL.toX, -92],
    [-96, 82, HILL.toX, 420],
    [HILL.fromX, -420, -163, -33],
    [HILL.fromX, 33, -163, 420],
  ],
  raised: [
    northRaised(-96, BULB_X, STALLS_Z),
    northRaised(BULB_X, -35),
    northRaised(-25, 31),
    northRaised(41, HILL.toX),
    [CORNER_X, -110, -96, -28],
    ...SOUTH.raised,
  ],
  shadow: { minXFt: -165, maxXFt: 165, minZFt: -49, maxZFt: 39 },
  // 站在人行道上往西南看：斜著的一整排車、對面的房子一戶比一戶低，右邊是快下山的太陽。
  titleShot: { turnDeg: 148, backFt: 22, heightFt: 4.2 },
  resultShot: {
    eyeFt: [6, 8.5, -43],
    landscape: { carX: 0.02, carY: -0.28, fovDeg: 58 },
    portrait: { carX: 0, carY: 0.4, fovDeg: 78 },
  },
  hill: HILL,
  hazeScale: 2,
};
