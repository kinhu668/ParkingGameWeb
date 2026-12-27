// 3-1「往上開」的基地（docs/web-rollout-plan.md §10）：晴天早上的市中心，一座公共停車場。街在南邊：從街上右轉進門，
// 過限高桿與取票機，開上半層樓高的坡道；z = 0 以北停車的那半層高 5 ft。出去走同一條坡道的另一邊。
import { accessAisle, boundaryCars, stallLines, streetCar, stripe } from './pieces';
import type { BackdropPlan, FurnitureItem, SitePlan, StreetPlan } from './sitePlan';
import { parkingTees } from './streetPieces';

/** 街：這一側的路緣與房子的正面，對面的路緣。 */
const CURB_Z = 102;
const FACE_Z = 90;
const FAR_CURB_Z = CURB_Z + 38;
/** 街邊那 6.5 ft 是跟著路緣做的，後面的接上去。 */
const WALK_SEAM_Z = CURB_Z - 6.6;
/** 車道口的一半。 */
const DOOR = 13;
const STREET: StreetPlan = {
  section: 'twoLane',
  side: 'south',
  curb: CURB_Z,
  driveways: [[-DOOR, DOOR]],
  redCurbs: [
    [-28, -DOOR],
    [DOOR, 27],
  ],
};

/** 投幣的路邊停車：21 與 22 ft 一格。咪錶在每一格的前端：這一側車頭朝西，對面朝東。 */
const NEAR_TEES = [-154, -133, -112, -91, -70, -49, -28, 27, 48, 69, 90, 111, 132, 153];
const FAR_TEES = [-157, -135, -113, -91, -69, -47, -25, -3, 19, 41, 63, 85, 107, 129, 151];
const METERS: readonly FurnitureItem[] = [
  ...[-133, -112, -91, -70, -49, 27, 48, 69, 90, 111].map((x) => ({ kind: 'meter', x: x + 1.6, z: CURB_Z - 1.3, headingDeg: 0 }) as const),
  ...[-113, -91, -69, -47, -25, -3, 19, 41, 63, 85, 107].map((x) => ({ kind: 'meter', x: x - 1.6, z: FAR_CURB_Z + 1.3, headingDeg: 180 }) as const),
];

/** 車格的線：西邊 5 條、東邊從無障礙通道往北 7 條。 */
const WEST_LINES_Z = [-1, -10, -19, -28, -37];
const EAST_LINES_Z = [-26, -35, -44, -53, -62];

/** 兩邊與後面的樓，樓上都有窗。 */
const BACKDROPS = [
  // 這一側：西邊兩棟、防火巷東邊的一棟，再過去兩頭各一長排。
  { x: -90, z: FACE_Z, facingX: 0, facingZ: 1, width: 57.8, depth: 80, height: 44, wall: 0xb98462, accent: 0x2f4a63 },
  { x: -155, z: FACE_Z, facingX: 0, facingZ: 1, width: 71, depth: 80, height: 58, wall: 0xc8b795, accent: 0x7d3a2f },
  { x: -246, z: FACE_Z, facingX: 0, facingZ: 1, width: 110, depth: 80, height: 36, wall: 0x9d8f80, accent: 0x35584f },
  { x: -362, z: FACE_Z, facingX: 0, facingZ: 1, width: 120, depth: 80, height: 50, wall: 0xb06a52, accent: 0x3b4650 },
  { x: 83, z: FACE_Z, facingX: 0, facingZ: 1, width: 54, depth: 45, height: 38, wall: 0x9c5f49, accent: 0x35584f },
  { x: 146, z: FACE_Z, facingX: 0, facingZ: 1, width: 70, depth: 80, height: 62, wall: 0xb9b3a4, accent: 0x7c3b30 },
  { x: 240, z: FACE_Z, facingX: 0, facingZ: 1, width: 116, depth: 80, height: 34, wall: 0xa87b5e, accent: 0x2f4a63 },
  { x: 360, z: FACE_Z, facingX: 0, facingZ: 1, width: 122, depth: 80, height: 48, wall: 0xc4b59a, accent: 0x7d3a2f },
  // 對面。
  ...[
    [-364, 118, 40, 0x8f7f73, 0x7c3b30],
    [-248, 112, 30, 0xc4b595, 0x35584f],
    [-150, 82, 46, 0x9a6a55, 0x3b4650],
    [-70, 76, 28, 0xb6a58a, 0x7d3a2f],
    [2, 66, 40, 0xa89a88, 0x2f4a63],
    [72, 72, 24, 0x9d6b52, 0x35584f],
    [150, 82, 34, 0xb9ad98, 0x7d3a2f],
    [250, 116, 32, 0x8f6a55, 0x2f4a63],
    [366, 114, 44, 0xb3a48c, 0x3b4650],
  ].map(([x = 0, width = 0, height = 0, wall = 0, accent = 0]) => ({ x, z: FAR_CURB_Z + 6.7, facingX: 0, facingZ: -1, width, depth: 60, height, wall, accent })),
  // 後面的街廓：樓上看穿的時候，北牆後面看得到。
  ...[
    [-118, 70, 34, 0xb98462],
    [-46, 66, 46, 0xb3a48c],
    [22, 62, 30, 0x9a6a55],
    [90, 66, 52, 0xa89a88],
    [160, 66, 36, 0x8f7f73],
  ].map(([x = 0, width = 0, height = 0, wall = 0]) => ({ x, z: -100, facingX: 0, facingZ: 1, width, depth: 50, height, wall, accent: 0x3b4650 })),
  // 街的兩頭都接到橫街。
  { x: -470, z: 121, facingX: 1, facingZ: 0, width: 150, depth: 60, height: 56, wall: 0xa89a88, accent: 0x7d3a2f },
  { x: 470, z: 121, facingX: -1, facingZ: 0, width: 150, depth: 60, height: 50, wall: 0x9d8f80, accent: 0x2f4a63 },
].map((backdrop): BackdropPlan => ({ ...backdrop, windows: true }));

export const PUBLIC_GARAGE: SitePlan = {
  street: STREET,
  blocks: [],
  curbs: [],
  beds: [],
  planters: [],
  walks: [{ rect: [-130, FACE_Z, 130, WALK_SEAM_Z], jointX: 5, jointZ: 5 }],
  ramps: [{ x: 0, z: CURB_Z, half: DOOR, parallel: true }],
  warningTiles: [],
  cornerFills: [],
  gutters: [],
  inlets: [],
  stripes: [
    ...stallLines('eastWest', -13, -30.9, WEST_LINES_Z),
    ...stallLines('eastWest', 13, 30.9, EAST_LINES_Z),
    // 電梯門口的無障礙車格與通道。
    ...stallLines('eastWest', 13, 30.9, [-17, -8], 'blue'),
    ...accessAisle([13, -8, 31, -0.2], [13, -8, 13, -0.2]),
    // 坡道兩個方向中間的黃線；出口的停止線在人行道前面。
    stripe([0, 0, 0, 45.5], 'yellow'),
    stripe([0, 84.5, 0, FACE_Z], 'yellow'),
    stripe([-12.4, FACE_Z + 1, -2.4, FACE_Z + 1], 'white', 1.3),
    ...parkingTees(CURB_Z, NEAR_TEES, 1),
    ...parkingTees(FAR_CURB_Z, FAR_TEES),
  ],
  marks: [
    { kind: 'access', x: 20.5, z: -12.5, headingDeg: 90 },
    { kind: 'noParking', x: 21, z: -4, headingDeg: 90 },
    { kind: 'arrow', x: 7.5, z: 40, headingDeg: 0 },
    { kind: 'arrow', x: -7, z: 26, headingDeg: 180 },
    { kind: 'arrow', x: 6.5, z: -30, headingDeg: 0 },
    { kind: 'arrow', x: -6.5, z: -26, headingDeg: 180 },
  ],
  posts: [],
  monument: null,
  // 車道口的兩側：車開不上人行道，行人從中間走。
  bollards: [92.8, 98].flatMap((z) => [-1, 1].map((side) => ({ x: side * (DOOR + 0.9), z }))),
  furniture: [
    ...METERS,
    { kind: 'litterBin', x: -31, z: CURB_Z - 2.4, headingDeg: 180 },
    { kind: 'newsBoxes', x: 45, z: CURB_Z - 2.6, headingDeg: 180 },
    { kind: 'bikeRack', x: -60, z: CURB_Z - 3, headingDeg: 180 },
  ],
  trees: [
    { x: 58, z: CURB_Z - 3.4, crown: 9.6, height: 15 },
    { x: -40, z: CURB_Z - 3.4, crown: 9.4, height: 14.6 },
    { x: -81, z: CURB_Z - 3.4, crown: 9.6, height: 15 },
    { x: 100, z: CURB_Z - 3.4, crown: 9.2, height: 14.4 },
  ],
  lamps: [],
  cars: [
    ...boundaryCars(STREET, -91, 90, true),
    streetCar(STREET, 121, 'near', 'pickup', 0.05),
    streetCar(STREET, -146, 'near', 'hatchback', 0.65),
    streetCar(STREET, 120, 'curbside', 'crossover', 0.36),
    streetCar(STREET, -122, 'curbside', 'midsize', 0.58),
    streetCar(STREET, 118, 'farCurbside', 'midsize', 0.71),
    streetCar(STREET, -124, 'farCurbside', 'pickup', 0.17),
    streetCar(STREET, 178, 'far', 'minivan', 0.27),
    streetCar(STREET, -178, 'far', 'midsize', 0.86),
  ],
  hedges: [],
  buildings: [{ id: 'publicGarage', x: 0, z: 0 }],
  treeLines: [],
  backdrops: BACKDROPS,
  groundCover: [],
  raised: [
    [-420, FACE_Z, -DOOR - 6, CURB_Z],
    [DOOR + 6, FACE_Z, 420, CURB_Z],
  ],
  shadow: { minXFt: -91, maxXFt: 90, minZFt: -69, maxZFt: 147 },
  // 站在走道上往西南看：車停在兩台車中間，後面是往樓上的坡道。
  resultShot: {
    eyeFt: [6, 6.4, -21.5],
    landscape: { carX: 0.3, carY: -0.24, fovDeg: 40 },
    portrait: { carX: 0, carY: 0.3, fovDeg: 64 },
  },
  light: {
    area: [-59, -67, 31, 89],
    height: 17,
    brightness: 1.3,
    litCars: [],
    reflectionAt: { x: 26, z: 113 },
    indoor: {
      openings: [
        { line: [-DOOR, 89, DOOR, 89], out: [0, 1], sky: { base: 0, top: 11.5, strength: 5 } },
        // 停車那半層的東邊：矮牆與樑的中間。
        { line: [31, -67, 31, 0], out: [1, 0], sky: { base: 8.6, top: 13.4, strength: 6 } },
      ],
      reflectionAt: { x: 0, z: -26 },
    },
  },
};
