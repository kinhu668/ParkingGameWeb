// 1-6「週五晚上」的基地（docs/web-rollout-plan.md §8.1）：電影院。樓上是影廳，樓下停車；東邊是大廳與門口的接送區。
// 走道 26 ft 也是消防車道，南邊一排車格，西邊是出入口；東邊的停車場是佈景。
import { CURB_FLUSH_FT, type CurbPoint } from '../props/curbs';
import { accessAisle, stallLines, streetCar, stripe, throatCorner } from './pieces';
import type { SitePlan, StreetPlan } from './sitePlan';

/** 出入口；中間一座小島分開出場（西半邊）與進場。 */
const DRIVEWAY = [-114, -84] as const;
const STREET: StreetPlan = { section: 'twoLane', side: 'south', curb: 45.5, driveways: [DRIVEWAY] };
const WALK_BACK_Z = 39;
/** 走道的兩邊；南邊車格的車頭那一邊。 */
const [AISLE_NORTH_Z, AISLE_SOUTH_Z] = [-13, 13];
const SOUTH_HEAD_Z = 31;
/** 樓下的車格：西邊到東邊、車頭那一邊；店面與牆的正面，鋪面伸進底下 0.2 ft。 */
const [STALLS_WEST_X, STALLS_EAST_X] = [-61.17, 38];
const STALL_HEAD_Z = -31;
const FACE_Z = -39;
const UNDER_FACE_Z = FACE_Z - 0.2;
/** 門口的接送區：往北凹進去 8 ft。大廳的東牆在 LOBBY_EAST_X。 */
const [POCKET_WEST_X, POCKET_EAST_X] = [44, 110];
const POCKET_Z = -21;
const LOBBY_EAST_X = 140;
/** 東邊（佈景）：再一排車格，然後走道往北轉到大廳後面。 */
const [EAST_ISLAND_X, EAST_AISLE_X, EAST_X] = [166, 174, 200];
const NORTH_Z = -150;

/** 轉角：花圃的、廣場的、車格裡的。 */
const [BED_TURN, PLAZA_TURN, STALL_TURN] = [3, 2.5, 1.5];
/** 花圃島靠走道的那一端漆紅，轉過彎再一點點就到車格。 */
const PAINT_ENDS_Z = 17.6;
/** 門口廣場的磚。 */
const PAVER = 0xcfc4ae;
/** 水泥從路緣的背面開始。 */
const CURB_BACK = 0.45;

const flush = { height: CURB_FLUSH_FT };
const at = (x: number, z: number, radius?: number): CurbPoint => (radius === undefined ? { x, z } : { x, z, radius });

export const CINEMA: SitePlan = {
  street: STREET,
  blocks: [],
  curbs: [
    // 出入口的西側、花圃、樓梯間前面，到最後一格車格的柱子。
    {
      paint: 'red',
      points: [
        { ...at(DRIVEWAY[0], WALK_BACK_Z), ...flush },
        at(DRIVEWAY[0], WALK_BACK_Z - 3),
        at(DRIVEWAY[0], AISLE_NORTH_Z, BED_TURN),
        at(STALLS_WEST_X, AISLE_NORTH_Z, STALL_TURN),
        at(STALLS_WEST_X, -15.5),
      ],
    },
    // 樓下車格的車頭：無障礙通道那裡整條走道往下斜到平。
    {
      paint: 'plain',
      points: [
        at(STALLS_WEST_X, STALL_HEAD_Z),
        at(14, STALL_HEAD_Z),
        { ...at(20, STALL_HEAD_Z), ...flush },
        { ...at(26, STALL_HEAD_Z), ...flush },
        at(32, STALL_HEAD_Z),
        at(STALLS_EAST_X, STALL_HEAD_Z, STALL_TURN),
        at(STALLS_EAST_X, -17.6),
      ],
    },
    // 門口：接送區的路緣漆白，兩頭漆紅。
    {
      paint: 'red',
      points: [at(STALLS_EAST_X, -17.6), at(STALLS_EAST_X, AISLE_NORTH_Z, PLAZA_TURN), at(POCKET_WEST_X, AISLE_NORTH_Z, PLAZA_TURN), at(POCKET_WEST_X, POCKET_Z, PLAZA_TURN), at(47, POCKET_Z)],
    },
    { paint: 'white', points: [at(47, POCKET_Z), at(107, POCKET_Z)] },
    {
      paint: 'red',
      points: [at(107, POCKET_Z), at(POCKET_EAST_X, POCKET_Z, PLAZA_TURN), at(POCKET_EAST_X, AISLE_NORTH_Z, PLAZA_TURN), at(EAST_AISLE_X, AISLE_NORTH_Z, 6), at(EAST_AISLE_X, NORTH_Z)],
    },
    // 南邊的車格與花圃島，由東往西；最後是出入口的東側。
    { paint: 'red', points: [at(EAST_X, NORTH_Z), at(EAST_X, AISLE_SOUTH_Z, 6), at(EAST_ISLAND_X, AISLE_SOUTH_Z, BED_TURN), at(EAST_ISLAND_X, PAINT_ENDS_Z)] },
    { paint: 'plain', points: [at(EAST_ISLAND_X, PAINT_ENDS_Z), at(EAST_ISLAND_X, SOUTH_HEAD_Z, STALL_TURN), at(130, SOUTH_HEAD_Z, STALL_TURN), at(130, PAINT_ENDS_Z)] },
    { paint: 'red', points: [at(130, PAINT_ENDS_Z), at(130, AISLE_SOUTH_Z, BED_TURN), at(94, AISLE_SOUTH_Z, BED_TURN), at(94, PAINT_ENDS_Z)] },
    { paint: 'plain', points: [at(94, PAINT_ENDS_Z), at(94, SOUTH_HEAD_Z, STALL_TURN), at(4, SOUTH_HEAD_Z, STALL_TURN), at(4, PAINT_ENDS_Z)] },
    { paint: 'red', points: [at(4, PAINT_ENDS_Z), at(4, AISLE_SOUTH_Z, BED_TURN), at(-4, AISLE_SOUTH_Z, BED_TURN), at(-4, PAINT_ENDS_Z)] },
    { paint: 'plain', points: [at(-4, PAINT_ENDS_Z), at(-4, SOUTH_HEAD_Z, STALL_TURN), at(-76, SOUTH_HEAD_Z, STALL_TURN), at(-76, PAINT_ENDS_Z)] },
    {
      paint: 'red',
      points: [
        at(-76, PAINT_ENDS_Z),
        at(-76, AISLE_SOUTH_Z, BED_TURN),
        at(DRIVEWAY[1], AISLE_SOUTH_Z, BED_TURN),
        at(DRIVEWAY[1], WALK_BACK_Z - 3),
        { ...at(DRIVEWAY[1], WALK_BACK_Z), ...flush },
      ],
    },
    // 出入口中間的小島，繞一圈。
    { paint: 'red', points: [at(-99, 13), at(-101, 13, 2), at(-101, WALK_BACK_Z, 2), at(-97, WALK_BACK_Z, 2), at(-97, 13, 2), at(-99, 13)] },
  ],
  beds: [
    // 出入口以西的綠帶，與樓梯間西邊的花圃。
    [at(-130, FACE_Z, 0), at(-130, WALK_BACK_Z, 0), ...throatCorner(STREET, DRIVEWAY[0], -1), at(DRIVEWAY[0], AISLE_NORTH_Z, BED_TURN), at(-84, AISLE_NORTH_Z, 0), at(-84, FACE_Z, 0)],
    // 街邊的綠帶，與車格兩頭、中間的花圃島連成一塊；東邊到走道的外側。
    [
      ...throatCorner(STREET, DRIVEWAY[1], 1),
      at(EAST_X + 14, WALK_BACK_Z, 0),
      at(EAST_X + 14, NORTH_Z, 0),
      at(EAST_X, NORTH_Z, 0),
      at(EAST_X, AISLE_SOUTH_Z, 6),
      at(EAST_ISLAND_X, AISLE_SOUTH_Z, BED_TURN),
      at(EAST_ISLAND_X, SOUTH_HEAD_Z, STALL_TURN),
      at(130, SOUTH_HEAD_Z, STALL_TURN),
      at(130, AISLE_SOUTH_Z, BED_TURN),
      at(94, AISLE_SOUTH_Z, BED_TURN),
      at(94, SOUTH_HEAD_Z, STALL_TURN),
      at(4, SOUTH_HEAD_Z, STALL_TURN),
      at(4, AISLE_SOUTH_Z, BED_TURN),
      at(-4, AISLE_SOUTH_Z, BED_TURN),
      at(-4, SOUTH_HEAD_Z, STALL_TURN),
      at(-76, SOUTH_HEAD_Z, STALL_TURN),
      at(-76, AISLE_SOUTH_Z, BED_TURN),
      at(DRIVEWAY[1], AISLE_SOUTH_Z, BED_TURN),
    ],
    [at(-101, 13, 2), at(-101, WALK_BACK_Z, 2), at(-97, WALK_BACK_Z, 2), at(-97, 13, 2)],
    // 大廳的東邊。
    [at(LOBBY_EAST_X, NORTH_Z, 0), at(LOBBY_EAST_X, AISLE_NORTH_Z, 0), at(EAST_AISLE_X, AISLE_NORTH_Z, 6), at(EAST_AISLE_X, NORTH_Z, 0)],
  ],
  planters: [],
  walks: [
    // 樓下車格的地坪；有頂的走道；樓梯間前面（轉角另外補）。
    { rect: [STALLS_WEST_X, STALL_HEAD_Z, STALLS_EAST_X, AISLE_NORTH_Z], jointX: 9.67, jointZ: 9, flush: true },
    { rect: [STALLS_WEST_X, UNDER_FACE_Z, STALLS_EAST_X + CURB_BACK, STALL_HEAD_Z - CURB_BACK], jointX: 5, jointZ: 4 },
    { rect: [-84, -17.2, STALLS_WEST_X - CURB_BACK, AISLE_NORTH_Z - STALL_TURN], jointX: 5 },
    { rect: [-84, AISLE_NORTH_Z - STALL_TURN, STALLS_WEST_X - STALL_TURN, AISLE_NORTH_Z - CURB_BACK], jointX: 5 },
    // 門口的廣場：4 ft 見方的磚；接送區兩頭各伸出一塊。
    ...(
      [
        [STALLS_EAST_X + CURB_BACK, UNDER_FACE_Z, LOBBY_EAST_X, POCKET_Z - CURB_BACK],
        [STALLS_EAST_X + CURB_BACK, POCKET_Z - CURB_BACK, POCKET_WEST_X - CURB_BACK, AISLE_NORTH_Z - PLAZA_TURN],
        [STALLS_EAST_X + PLAZA_TURN, AISLE_NORTH_Z - PLAZA_TURN, POCKET_WEST_X - PLAZA_TURN, AISLE_NORTH_Z - CURB_BACK],
        [POCKET_EAST_X + CURB_BACK, POCKET_Z - CURB_BACK, LOBBY_EAST_X, AISLE_NORTH_Z - PLAZA_TURN],
        [POCKET_EAST_X + PLAZA_TURN, AISLE_NORTH_Z - PLAZA_TURN, LOBBY_EAST_X, AISLE_NORTH_Z - CURB_BACK],
      ] as const
    ).map((rect) => ({ rect, jointX: 4, jointZ: 4, color: PAVER })),
  ],
  ramps: [{ x: 23, z: STALL_HEAD_Z - CURB_BACK, half: 3, parallel: true }],
  warningTiles: [[20, STALL_HEAD_Z - CURB_BACK - 3, 26, STALL_HEAD_Z - CURB_BACK]],
  cornerFills: [
    { x: STALLS_WEST_X, z: AISLE_NORTH_Z, radius: STALL_TURN, sideX: -1, sideZ: -1, convex: true },
    { x: STALLS_EAST_X, z: STALL_HEAD_Z, radius: STALL_TURN, sideX: 1, sideZ: -1 },
    { x: STALLS_EAST_X, z: AISLE_NORTH_Z, radius: PLAZA_TURN, sideX: 1, sideZ: -1, convex: true, color: PAVER },
    { x: POCKET_WEST_X, z: AISLE_NORTH_Z, radius: PLAZA_TURN, sideX: -1, sideZ: -1, convex: true, color: PAVER },
    { x: POCKET_WEST_X, z: POCKET_Z, radius: PLAZA_TURN, sideX: -1, sideZ: -1, color: PAVER },
    { x: POCKET_EAST_X, z: POCKET_Z, radius: PLAZA_TURN, sideX: 1, sideZ: -1, color: PAVER },
    { x: POCKET_EAST_X, z: AISLE_NORTH_Z, radius: PLAZA_TURN, sideX: 1, sideZ: -1, convex: true, color: PAVER },
  ],
  gutters: [],
  inlets: [],
  stripes: [
    // 樓下：柱子兩側各一條；最西邊那一格是小車位；靠門口的兩格是無障礙車格，中間一條通道。
    ...stallLines('northSouth', AISLE_NORTH_Z, -30.9, [-59.17, -50, -48, -39, -30, -21, -19, -10, -1, 8]),
    ...stallLines('northSouth', AISLE_NORTH_Z, -30.9, [10, 19, 27, 36], 'blue'),
    ...accessAisle([19, -30.6, 27, AISLE_NORTH_Z], [19, AISLE_NORTH_Z, 27, AISLE_NORTH_Z]),
    // 南邊的車格：花圃島旁邊的那幾條是路緣，不畫。
    ...stallLines('northSouth', AISLE_SOUTH_Z, 30.9, [...Array.from({ length: 7 }, (_, index) => -67 + index * 9), ...Array.from({ length: 9 }, (_, index) => 13 + index * 9), 139, 148, 157]),
    // 出場那一半的停止線。
    stripe([-113, 37.5, -102, 37.5], 'white', 1.5),
  ],
  marks: [
    { kind: 'access', x: 14.5, z: -16.6, headingDeg: 0 },
    { kind: 'access', x: 31.5, z: -16.6, headingDeg: 0 },
    { kind: 'noParking', x: 23, z: -16.4, headingDeg: 0 },
  ],
  posts: [
    { kind: 'stop', x: -116, z: 36.6, headingDeg: 0 },
    // 車頭朝北時通道在右手邊（乘客那一側）的是廂型車格。
    { kind: 'vanAccess', x: 14.5, z: -32.2, headingDeg: 180 },
    { kind: 'access', x: 31.5, z: -32.2, headingDeg: 180 },
  ],
  monument: null,
  bollards: [],
  furniture: [],
  trees: [
    { x: 0, z: 27, crown: 7.2, height: 11 },
    { x: -80, z: 34.8, crown: 8.4, height: 13 },
    { x: -122, z: 0, crown: 12, height: 18 },
    { x: 28, z: 35.2, crown: 8.8, height: 13.5 },
    { x: -99, z: -26, crown: 13, height: 18 },
    { x: 108, z: 25, crown: 12, height: 17 },
    { x: -24, z: 35.2, crown: 8.8, height: 13 },
    { x: -52, z: 35.2, crown: 8.8, height: 14 },
    { x: 56, z: 35.2, crown: 8.8, height: 13 },
    { x: -122, z: 24, crown: 12, height: 17 },
    { x: 84, z: 35.2, crown: 8.8, height: 13.5 },
    { x: 122, z: 35, crown: 8.8, height: 13 },
    { x: -122, z: -28, crown: 12, height: 19 },
    { x: 157, z: -30, crown: 14, height: 20 },
    { x: 207, z: -10, crown: 12, height: 18 },
    { x: 207, z: -60, crown: 12, height: 17 },
    { x: 157, z: -70, crown: 14, height: 19 },
    { x: 152, z: 35.2, crown: 8.8, height: 13 },
  ],
  lamps: [
    { x: 0, z: 17.5, headingDeg: 0 },
    { x: -80, z: 20, headingDeg: 0 },
    { x: 100, z: 18, headingDeg: 0 },
    { x: -99, z: 20, headingDeg: 0 },
    { x: 170, z: 20, headingDeg: 0 },
    { x: 170, z: -60, headingDeg: 90 },
  ],
  cars: [
    // 街上等著右轉進場的車、對向的車，與路邊停的。
    streetCar(STREET, -70, 'near', 'crossover', 0.2),
    streetCar(STREET, -30, 'far', 'midsize', 0.55),
    streetCar(STREET, -10, 'curbside', 'suv', 0.35),
    streetCar(STREET, -48, 'near', 'hatchback', 0.7),
    streetCar(STREET, 24, 'curbside', 'midsize', 0.9),
    { x: 134.6, z: 21.8, headingDeg: 180, model: 'crossover', variant: 0.45 },
    { x: 152.4, z: 22, headingDeg: 180, model: 'midsize', variant: 0.1 },
    { x: 161.5, z: 21.6, headingDeg: 0, model: 'hatchback', variant: 0.65 },
    streetCar(STREET, 64, 'curbside', 'pickup', 0.05),
    streetCar(STREET, -134, 'farCurbside', 'midsize', 0.3),
    streetCar(STREET, -62, 'farCurbside', 'minivan', 0.6),
    streetCar(STREET, 40, 'farCurbside', 'crossover', 0.8),
    streetCar(STREET, 88, 'far', 'suv', 0.15),
  ],
  hedges: [
    // 樓梯間西邊的花圃、出入口的兩側與中間的小島。
    { line: [-108, -16.4, -87, -16.4], step: 3.4, size: 2.7 },
    { line: [-117.4, -8, -117.4, 32], step: 3.8, size: 2.8 },
    { line: [-127, -34, -127, 36], step: 5, size: 3.2 },
    { line: [-99, 24, -99, 36], step: 2.6, size: 1.7 },
    { line: [-81.4, 24, -81.4, 30], step: 3, size: 2.2 },
    // 街邊的綠帶：比車頭高一點點，擋住街上的車燈。
    { line: [-72, 36.2, 126, 36.2], step: 3.7, size: 2.9 },
    { line: [-70, 33, -8, 33], step: 4.4, size: 2.1 },
    { line: [8, 33, 90, 33], step: 4.4, size: 2.1 },
    // 花圃島。
    { line: [-1.8, 21, -1.8, 30], step: 2.8, size: 2 },
    { line: [2, 20.5, 2, 30], step: 3, size: 2 },
    { line: [98, 27.6, 126, 27.6], step: 3.6, size: 2.8 },
    { line: [106, 17, 126, 17], step: 3.6, size: 2.6 },
    // 大廳的東邊與最東邊。
    { line: [143, -16.4, 168, -16.4], step: 3.4, size: 2.7 },
    { line: [143, -110, 143, -22], step: 4.4, size: 3 },
    { line: [204, -120, 204, 32], step: 4.6, size: 3 },
    { line: [134, 36.2, 206, 36.2], step: 3.9, size: 2.9 },
  ],
  buildings: [
    { id: 'cinemaHall', x: 0, z: 0 },
    { id: 'cinemaFront', x: 0, z: 0 },
  ],
  treeLines: [
    { line: [-142, -110, -142, 30], count: 7, width: 22, height: 27 },
    { line: [-164, -130, -164, 30], count: 8, width: 26, height: 33 },
    { line: [-150, -176, 170, -176], count: 13, width: 27, height: 44 },
    { line: [226, -140, 226, 30], count: 8, width: 24, height: 29 },
    { line: [-190, 106, 230, 106], count: 14, width: 20, height: 24 },
  ],
  backdrops: [
    { x: -190, z: -40, facingX: 1, facingZ: 0, width: 126, depth: 60, height: 22, wall: 0xb8a68a, accent: 0x365a52 },
    { x: 246, z: -50, facingX: -1, facingZ: 0, width: 124, depth: 60, height: 21, wall: 0xa89f92, accent: 0x7c3b30 },
    { x: -96, z: 122, facingX: 0, facingZ: -1, width: 110, depth: 60, height: 24, wall: 0x9c6f56, accent: 0x2f3b46 },
    { x: 18, z: 124, facingX: 0, facingZ: -1, width: 96, depth: 60, height: 18, wall: 0xc2b293, accent: 0x8a5a2e },
    { x: 128, z: 122, facingX: 0, facingZ: -1, width: 100, depth: 60, height: 22, wall: 0xb3ada0, accent: 0x3f5b57 },
  ],
  groundCover: [
    [-420, -420, -130, WALK_BACK_Z],
    [-130, -420, -84, FACE_Z],
    [-84, -420, LOBBY_EAST_X, -120],
    [LOBBY_EAST_X, -420, 420, NORTH_Z],
    [EAST_X + 14, NORTH_Z, 420, WALK_BACK_Z],
  ],
  raised: [
    [-130, FACE_Z, -114, 36],
    [-114, FACE_Z, -84, AISLE_NORTH_Z],
    [-84, -17, -62.67, AISLE_NORTH_Z],
    [-62.67, -17, STALLS_WEST_X, -14.5],
    [STALLS_WEST_X, FACE_Z, 14, STALL_HEAD_Z],
    [32, FACE_Z, STALLS_EAST_X, STALL_HEAD_Z],
    [STALLS_EAST_X, FACE_Z, LOBBY_EAST_X, POCKET_Z],
    [STALLS_EAST_X, POCKET_Z, POCKET_WEST_X, -15.5],
    [STALLS_EAST_X + PLAZA_TURN, -15.5, POCKET_WEST_X - PLAZA_TURN, AISLE_NORTH_Z],
    [POCKET_EAST_X, POCKET_Z, LOBBY_EAST_X, -15.5],
    [POCKET_EAST_X + PLAZA_TURN, -15.5, LOBBY_EAST_X, AISLE_NORTH_Z],
    [LOBBY_EAST_X, -60, 168, AISLE_NORTH_Z],
    [-84, SOUTH_HEAD_Z, EAST_X, 36],
    [-84, 16, -76, SOUTH_HEAD_Z],
    [-81, AISLE_SOUTH_Z, -79, 16],
    [-4, 16, 4, SOUTH_HEAD_Z],
    [-1, AISLE_SOUTH_Z, 1, 16],
    [94, 16, 130, SOUTH_HEAD_Z],
    [97, AISLE_SOUTH_Z, 127, 16],
    [EAST_ISLAND_X, 16, EAST_X, SOUTH_HEAD_Z],
    [-101, 15, -97, 37],
  ],
  shadow: { minXFt: -118, maxXFt: 132, minZFt: -40, maxZFt: 60 },
  // 站在走道上往樓下看：車停在兩根柱子中間，後面牆上是一排海報。
  resultShot: {
    eyeFt: [-51, 4.5, 6],
    landscape: { carX: 0.35, carY: -0.3, fovDeg: 42 },
    portrait: { carX: 0, carY: 0.26, fovDeg: 74 },
  },
  light: {
    area: [-138, -82, 216, 92],
    height: 32,
    brightness: 1,
    reflectionAt: { x: 12, z: -7 },
    litCars: [
      // 門口：剛轉進來的一台、要走的一台。
      { x: 121, z: -5.3, lights: 'driving' },
      { x: 119, z: 5.2, lights: 'driving' },
      // 並排停著等人的兩台。
      { x: 1, z: -6.2, lights: 'hazard' },
      { x: -36, z: 6.2, lights: 'hazard' },
      // 出口排隊的三台、剛開進來的一台。
      { x: -95, z: -6, lights: 'braking' },
      { x: -107.4, z: 9.5, lights: 'braking' },
      { x: -107.4, z: 29, lights: 'braking' },
      { x: -90.5, z: 25, lights: 'driving' },
      // 街上。
      { x: -70, z: 59, lights: 'braking' },
      { x: -48, z: 59, lights: 'driving' },
      { x: -30, z: 69.6, lights: 'driving' },
      { x: 88, z: 69.6, lights: 'driving' },
    ],
  },
};
