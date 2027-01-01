// 3-2「柱子後面」的基地（docs/web-rollout-plan.md §10）：白天，1914 年的磚造車庫，現在按月出租車位。街在南邊：
// 從右邊的門進來，單行道沿著牆繞過正中間的改裝店，從左邊的門出去。
import { stallLines, streetCar, stripe } from './pieces';
import type { SitePlan, StreetPlan } from './sitePlan';

/** 出口與入口：門有多寬，開口就多寬。 */
const EXIT_X = [-26, -12] as const;
const ENTRY_X = [29, 42] as const;
const STREET: StreetPlan = {
  section: 'twoLane',
  side: 'south',
  curb: 84,
  driveways: [EXIT_X, ENTRY_X],
  redCurbs: [
    [-38, EXIT_X[0]],
    [EXIT_X[1], ENTRY_X[0]],
    [ENTRY_X[1], 54],
  ],
};
/** 房子的正面；人行道一路鋪到牆腳。 */
const FACE_Z = 69;
/** 街邊那 6.5 ft 是跟著路緣做的，後面的接上去。 */
const WALK_SEAM_Z = 77.4;

/** 三排車格：8 ft 一格，每兩格讓一根木柱。北排最東邊兩格寬一點。 */
const NORTH_ROW_X = [-39.5, -31, -29, -19, -9, -7, 1, 9, 11, 19, 27, 29.5, 40.5];
const MIDDLE_ROW_Z = [-26, -18, -10, -8, 0, 8, 10, 18, 26];
const WEST_ROW_Z = [...MIDDLE_ROW_Z, 28, 36, 44];

export const BRICK_GARAGE: SitePlan = {
  street: STREET,
  blocks: [],
  curbs: [],
  beds: [],
  planters: [],
  walks: [{ rect: [-130, FACE_Z, 130, WALK_SEAM_Z], jointX: 5, jointZ: 5 }],
  ramps: [EXIT_X, ENTRY_X].map(([west, east]) => ({ x: (west + east) / 2, z: STREET.curb, half: (east - west) / 2, parallel: true })),
  warningTiles: [],
  cornerFills: [],
  gutters: [],
  inlets: [],
  stripes: [
    ...stallLines('northSouth', -50, -66.4, NORTH_ROW_X),
    ...stallLines('eastWest', -31.5, -47.9, WEST_ROW_Z),
    ...stallLines('eastWest', -6.5, 9.9, MIDDLE_ROW_Z),
    // 出口的停止線在鐵門裡面，車頭不壓人行道。
    stripe([EXIT_X[0] + 0.5, FACE_Z - 2.6, EXIT_X[1] - 0.5, FACE_Z - 2.6], 'white', 1),
  ],
  marks: [
    { kind: 'arrow', x: 35.5, z: 32, headingDeg: 0 },
    { kind: 'arrow', x: 35.5, z: -14, headingDeg: 0 },
    { kind: 'arrow', x: 21, z: -39, headingDeg: 270 },
    { kind: 'arrow', x: -23, z: -39, headingDeg: 270 },
    { kind: 'arrow', x: -19, z: -10, headingDeg: 180 },
    { kind: 'arrow', x: -19, z: 28, headingDeg: 180 },
  ],
  posts: [],
  monument: null,
  bollards: [],
  furniture: [
    { kind: 'hydrant', x: 10, z: 82, headingDeg: 180 },
    { kind: 'litterBin', x: 22, z: 81.6, headingDeg: 180 },
  ],
  treeKind: 'upright',
  trees: [
    { x: 2, z: 82.5, crown: 9, height: 15 },
    { x: -64, z: 82.5, crown: 9, height: 14 },
    { x: 66, z: 82.5, crown: 9, height: 15 },
  ],
  lamps: [],
  cars: [
    streetCar(STREET, 21, 'far', 'crossover', 0.33),
    streetCar(STREET, -20, 'farCurbside', 'midsize', 0.9),
    streetCar(STREET, 38, 'farCurbside', 'minivan', 0.45),
    streetCar(STREET, 64, 'curbside', 'hatchback', 0.7),
    streetCar(STREET, 14, 'farCurbside', 'pickup', 0.2),
    streetCar(STREET, -52, 'near', 'midsize', 0.6),
    streetCar(STREET, 62, 'farCurbside', 'crossover', 0.15),
    streetCar(STREET, -44, 'farCurbside', 'suv', 0.75),
  ],
  hedges: [],
  buildings: [{ id: 'brickGarage', x: 0, z: 0 }],
  treeLines: [
    { line: [-170, 200, 190, 200], count: 11, width: 24, height: 34 },
    { line: [-160, -190, 160, -190], count: 9, width: 26, height: 38 },
  ],
  backdrops: [
    { x: -88, z: 129, facingX: 0, facingZ: -1, width: 74, depth: 50, height: 26, wall: 0xb6a58a, accent: 0x7d3a2f },
    { x: -19, z: 129, facingX: 0, facingZ: -1, width: 60, depth: 50, height: 34, wall: 0x9a6a55, accent: 0x35584f },
    { x: 43, z: 129, facingX: 0, facingZ: -1, width: 60, depth: 50, height: 24, wall: 0xc4b59a, accent: 0x2f4a63 },
    { x: 112, z: 129, facingX: 0, facingZ: -1, width: 74, depth: 50, height: 30, wall: 0x8f7f73, accent: 0x7c3b30 },
    { x: -70, z: -112, facingX: 0, facingZ: 1, width: 84, depth: 60, height: 30, wall: 0xa87b5e, accent: 0x2f4a63 },
    { x: 14, z: -112, facingX: 0, facingZ: 1, width: 78, depth: 60, height: 38, wall: 0xb9ad98, accent: 0x7d3a2f },
    { x: 94, z: -112, facingX: 0, facingZ: 1, width: 76, depth: 60, height: 28, wall: 0x8f6a55, accent: 0x35584f },
  ].map((backdrop) => ({ ...backdrop, windows: true })),
  groundCover: [],
  raised: [
    [-420, FACE_Z, EXIT_X[0] - 6, STREET.curb],
    [EXIT_X[1] + 6, FACE_Z, ENTRY_X[0] - 6, STREET.curb],
    [ENTRY_X[1] + 6, FACE_Z, 420, STREET.curb],
  ],
  shadow: { minXFt: -50, maxXFt: 45, minZFt: -69, maxZFt: 90 },
  // 站在走道上往北看：車停在皮卡與木柱中間，後面是磚牆與高窗。
  titleShot: { turnDeg: -15, backFt: 19, heightFt: 4.2 },
  resultShot: {
    eyeFt: [1, 6.4, -33.5],
    landscape: { carX: 0.3, carY: -0.24, fovDeg: 42 },
    portrait: { carX: 0, carY: 0.3, fovDeg: 62 },
  },
  light: {
    // 南邊停在牆的裡面：街上的那一面照外面的光。
    area: [-48, -66.5, 43, FACE_Z - 1],
    height: 19.5,
    brightness: 1.7,
    reflectionAt: { x: 10, z: 94 },
    indoor: {
      openings: [EXIT_X, ENTRY_X].map(([west, east]) => ({ line: [west, FACE_Z, east, FACE_Z], out: [0, 1] })),
      reflectionAt: { x: 0, z: -38 },
    },
  },
};
