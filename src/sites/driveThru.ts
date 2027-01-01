// 4-7「得來速」的基地（docs/web-rollout-plan.md §11）：下雨天的速食店。兩條點餐車道往北，中間是菜單牌的島；合流以後往西，繞過
// 店的北邊到取餐窗，再繞回南邊的停車格。街在更南邊。
import { CURB_FLUSH_FT } from './curbPath';
import { accessAisle, at, hatching, parkedRow, roundedIsland, stallLines, streetCar, stripe, throatCorner } from './pieces';
import { crosswalk } from './streetPieces';
import type { RectFt, SitePlan, StreetPlan } from './sitePlan';

const DRIVE = [-56, -30] as const;
const STREET: StreetPlan = { section: 'twoLane', side: 'south', curb: 131.5, driveways: [DRIVE] };
const WALK_BACK_Z = 125;
/** 菜單牌的島：左右各一條 11 ft 的點餐車道。 */
const ORDER_ISLAND: RectFt = [-2, 0, 2, 62];
const ISLAND_RADIUS = 1.95;
const LANE_WEST_X = -13;
const LANE_EAST_X = 13;
/** 合流以後往西的車道：外側 z −34、內側 −20（14 ft 寬）；再往西、往南繞回去。 */
const MERGED = { outerZ: -34, innerZ: -20 } as const;
const LOOP_WEST_X = -90;
const SHOP_WALK_WEST_X = -76;
/** 停車場的走道 z 66–90、車格 90–108。 */
const LOT_NORTH_Z = 66;
const STALL_HEAD_Z = 108;
const LOT_EAST_X = 62;
/** 車格東邊剩下的 7 ft 是畫斜線的迴車格。 */
const TURNAROUND_X = 55;
/** 基地的邊。 */
const YARD = { westX: -104, eastX: 80, northZ: -48 } as const;

const flush = { height: CURB_FLUSH_FT };

export const DRIVE_THRU: SitePlan = {
  street: STREET,
  blocks: [],
  curbs: [
    // 外圈：從車道開口往北繞過店的後面，沿著點餐車道的東邊回到停車場。
    {
      paint: 'red',
      points: [
        { ...at(DRIVE[0], WALK_BACK_Z), ...flush },
        at(DRIVE[0], 122),
        at(DRIVE[0], 90, 3),
        at(LOOP_WEST_X, 90, 3),
        at(LOOP_WEST_X, MERGED.outerZ, 14),
        at(LANE_EAST_X, MERGED.outerZ, 26),
        at(LANE_EAST_X, LOT_NORTH_Z, 3),
        at(LOT_EAST_X, LOT_NORTH_Z, 3),
        at(LOT_EAST_X, STALL_HEAD_Z, 1.5),
        at(TURNAROUND_X, STALL_HEAD_Z),
      ],
    },
    { paint: 'plain', points: [at(TURNAROUND_X, STALL_HEAD_Z), at(-26, STALL_HEAD_Z)] },
    { paint: 'red', points: [at(-26, STALL_HEAD_Z), at(DRIVE[1], STALL_HEAD_Z, 3), at(DRIVE[1], 122), { ...at(DRIVE[1], WALK_BACK_Z), ...flush }] },
    // 店的四周；行人穿越道的坡道在南邊。
    {
      paint: 'red',
      points: [
        at(LANE_WEST_X, 30),
        at(LANE_WEST_X, MERGED.innerZ, 12),
        at(SHOP_WALK_WEST_X, MERGED.innerZ, 5),
        at(SHOP_WALK_WEST_X, LOT_NORTH_Z, 3),
        at(-31, LOT_NORTH_Z),
        { ...at(-26, LOT_NORTH_Z), ...flush },
        { ...at(-21, LOT_NORTH_Z), ...flush },
        at(-16.1, LOT_NORTH_Z),
        at(LANE_WEST_X, LOT_NORTH_Z, 3),
        at(LANE_WEST_X, 30),
      ],
    },
    {
      paint: 'red',
      points: [
        at(ORDER_ISLAND[0], 31),
        at(ORDER_ISLAND[0], ORDER_ISLAND[3], ISLAND_RADIUS),
        at(ORDER_ISLAND[2], ORDER_ISLAND[3], ISLAND_RADIUS),
        at(ORDER_ISLAND[2], ORDER_ISLAND[1], ISLAND_RADIUS),
        at(ORDER_ISLAND[0], ORDER_ISLAND[1], ISLAND_RADIUS),
        at(ORDER_ISLAND[0], 31),
      ],
    },
  ],
  beds: [
    [
      at(YARD.westX, WALK_BACK_Z, 0),
      ...throatCorner(STREET, DRIVE[0], -1),
      at(DRIVE[0], 90, 3),
      at(LOOP_WEST_X, 90, 3),
      at(LOOP_WEST_X, MERGED.outerZ, 14),
      at(LANE_EAST_X, MERGED.outerZ, 26),
      at(LANE_EAST_X, LOT_NORTH_Z, 3),
      at(LOT_EAST_X, LOT_NORTH_Z, 3),
      at(LOT_EAST_X, STALL_HEAD_Z, 1.5),
      at(DRIVE[1], STALL_HEAD_Z, 3),
      ...throatCorner(STREET, DRIVE[1], 1),
      at(YARD.eastX, WALK_BACK_Z, 0),
      at(YARD.eastX, 52, 0),
      at(28, 52, 0),
      at(28, YARD.northZ, 0),
      at(YARD.westX, YARD.northZ, 0),
    ],
    // 店與點餐車道中間的矮樹。
    [at(-19, 60, 0), at(LANE_WEST_X, 60, 0), at(LANE_WEST_X, MERGED.innerZ, 12), at(-25, MERGED.innerZ, 0), at(-25, -8, 0), at(-19, -8, 0)],
  ],
  planters: [],
  walks: [
    { rect: [-75.6, -15, -25, 63], jointX: 5, jointZ: 5 },
    { rect: [-71, -19.6, -25, -15], jointX: 5 },
    { rect: [-73, 63, -16, 65.6], jointX: 5, jointZ: 5 },
    { rect: [-25, -8, -19, 63], jointZ: 5 },
    { rect: [-19, 60, -13.4, 63] },
    { rect: [-1.6, 1.95, 1.6, 60.05], jointZ: 5 },
    { rect: [-0.05, 0.4, 0.05, 61.6] },
  ],
  ramps: [{ x: -23.5, z: 65.55, half: 2.5 }],
  warningTiles: [[-26, 62.55, -21, 65.55]],
  cornerFills: [
    ...roundedIsland(ORDER_ISLAND, ISLAND_RADIUS),
    { x: LANE_WEST_X, z: LOT_NORTH_Z, radius: 3, sideX: -1, sideZ: -1, convex: true },
    { x: SHOP_WALK_WEST_X, z: LOT_NORTH_Z, radius: 3, sideX: 1, sideZ: -1, convex: true },
    { x: SHOP_WALK_WEST_X, z: MERGED.innerZ, radius: 5, sideX: 1, sideZ: 1, convex: true },
  ],
  gutters: [{ line: [58, 78, -50, 78] }],
  inlets: [{ x: -51.6, z: 78 }],
  stripes: [
    ...stallLines('northSouth', 90, 107.9, [1, 10, 19, 28, 37, 46, TURNAROUND_X]),
    ...hatching([TURNAROUND_X, 90, LOT_EAST_X - 0.1, 107.8], 'white'),
    stripe([TURNAROUND_X, 90, LOT_EAST_X - 0.1, 90]),
    ...stallLines('northSouth', 90, 107.9, [-26, -17, -8], 'blue'),
    ...accessAisle([-26, 90, -17, 107.6], [-26, 90, -17, 90]),
    ...crosswalk(-26, -21, [68.5, 72.5, 83.5, 87.5]),
    stripe([-55, 121, -44, 121], 'white', 1.5),
    stripe([-43.4, 93, -43.4, 121], 'yellow'),
    stripe([-42.6, 93, -42.6, 121], 'yellow'),
  ],
  marks: [
    { kind: 'arrow', x: 7.5, z: 65, headingDeg: 0 },
    { kind: 'arrow', x: -7.5, z: 65, headingDeg: 0 },
    { kind: 'arrow', x: -52, z: -27, headingDeg: 270 },
    { kind: 'stop', x: -49.6, z: 113, headingDeg: 180 },
    { kind: 'access', x: -12.5, z: 93.6, headingDeg: 180 },
    { kind: 'noParking', x: -21.5, z: 93.4, headingDeg: 180 },
    { kind: 'noParking', x: 58.5, z: 93.4, headingDeg: 180 },
  ],
  exitSign: { x: -15.8, z: 42 },
  posts: [
    { kind: 'stop', x: -58.2, z: 123, headingDeg: 0 },
    { kind: 'vanAccess', x: -12.5, z: 109.6, headingDeg: 0 },
  ],
  monument: null,
  bollards: [],
  furniture: [],
  trees: [
    { x: 22, z: 40, crown: 11, height: 16 },
    { x: 23, z: -41, crown: 11, height: 16 },
    { x: -4, z: -44, crown: 12, height: 18 },
    { x: -40, z: -44, crown: 12, height: 17 },
    { x: -74, z: -44, crown: 12, height: 18 },
    { x: 0, z: 117, crown: 11, height: 16 },
    { x: 34, z: 117, crown: 11, height: 16 },
    { x: -80, z: 108, crown: 13, height: 18 },
  ],
  lamps: [
    { x: 16.4, z: 24, headingDeg: 270 },
    { x: 16.4, z: 62, headingDeg: 225 },
    { x: 14, z: -32, headingDeg: 225 },
    { x: 20, z: 112, headingDeg: 0 },
    { x: -60, z: -38, headingDeg: 180 },
  ],
  cars: [
    // 西邊的這一台伸進開得到的地方：畫質多低都要畫出來。
    ...parkedRow(98.6, 180, 32.5, 9, 'c', 5).map((car) => ({ ...car, always: true as const })),
    ...parkedRow(98.6, 180, 50.5, 9, 'c', 7),
    // 停車場的走道東邊：一台要出去，一台還在找位子。
    { x: 37.1, z: 72.5, headingDeg: 270, model: 'crossover', variant: 0.62, always: true },
    { x: 37.1, z: 82.5, headingDeg: 90, model: 'midsize', variant: 0.4, always: true },
    // 前面已經在取餐窗的那一台。
    { x: -58, z: -27, headingDeg: 270, model: 'suv', variant: 0.35, always: true },
    streetCar(STREET, -100, 'near', 'crossover', 0.7),
    streetCar(STREET, 30, 'far', 'midsize', 0.2),
  ],
  hedges: [
    // 點餐車道的東邊：靠路邊的一排跟著彎道轉到店的後面，中間一排矮的，最外面一排高的。
    { line: [16.6, -7, 16.6, 58], step: 3.3, size: 2.5 },
    { line: [17.7, -12.3, 6.1, -32.4], step: 3.3, size: 2.5 },
    { line: [21, -16, 21, 32], step: 4.2, size: 2 },
    { line: [25.6, -40, 25.6, 50], step: 4, size: 3.2 },
    { line: [-80, -38, 0, -38], step: 3.4, size: 2.7 },
    // z 23 是左邊菜單牌的柱子。
    { line: [-16.2, -4, -16.2, 20], step: 3, size: 2.3 },
    { line: [-16.2, 26, -16.2, 56], step: 3, size: 2.3 },
    { line: [-20, 112, 74, 112], step: 3.6, size: 2.7 },
    { line: [-96, -30, -96, 84], step: 4, size: 3 },
  ],
  buildings: [
    { id: 'pickleRocket', x: -46, z: 46 },
    { id: 'orderIsland', x: 0, z: 31 },
  ],
  treeLines: [
    { line: [-110, -72, 90, -72], count: 9, width: 24, height: 32 },
    { line: [92, -60, 92, 116], count: 8, width: 24, height: 31 },
    { line: [-120, -60, -120, 116], count: 8, width: 23, height: 30 },
  ],
  backdrops: [
    { x: -60, z: 196, facingX: 0, facingZ: -1, width: 110, depth: 60, height: 20, wall: 0x9c6f56, accent: 0x2f3b46 },
    { x: 60, z: 196, facingX: 0, facingZ: -1, width: 100, depth: 60, height: 24, wall: 0xc0ab8a, accent: 0x365a52 },
  ],
  groundCover: [
    [-420, -420, YARD.westX, WALK_BACK_Z],
    [YARD.eastX, -420, 420, WALK_BACK_Z],
    [28, -420, YARD.eastX, 52],
    [YARD.westX, -420, 28, YARD.northZ],
  ],
  raised: [
    [YARD.westX, YARD.northZ, 28, MERGED.outerZ],
    [YARD.westX, MERGED.outerZ, LOOP_WEST_X, 90],
    // 點餐車道的東邊。
    [LANE_EAST_X, MERGED.outerZ, 28, LOT_NORTH_Z - 3],
    [LANE_EAST_X + 3, LOT_NORTH_Z - 3, 28, LOT_NORTH_Z],
    [28, 52, YARD.eastX, LOT_NORTH_Z],
    [LOT_EAST_X, LOT_NORTH_Z, YARD.eastX, WALK_BACK_Z],
    // 店的四周。
    [SHOP_WALK_WEST_X + 5, MERGED.innerZ, -25, LOT_NORTH_Z],
    [SHOP_WALK_WEST_X, MERGED.innerZ + 5, SHOP_WALK_WEST_X + 5, LOT_NORTH_Z - 3],
    [SHOP_WALK_WEST_X + 3, LOT_NORTH_Z - 3, SHOP_WALK_WEST_X + 5, LOT_NORTH_Z],
    [-25, MERGED.innerZ + 12, LANE_WEST_X, LOT_NORTH_Z - 3],
    [-25, LOT_NORTH_Z - 3, LANE_WEST_X - 3, LOT_NORTH_Z],
    // 菜單牌的島；兩端的圓頭中間剩下一線。
    [-2, ISLAND_RADIUS, 2, 62 - ISLAND_RADIUS],
    [ISLAND_RADIUS - 2, 0, 2 - ISLAND_RADIUS, ISLAND_RADIUS],
    [ISLAND_RADIUS - 2, 62 - ISLAND_RADIUS, 2 - ISLAND_RADIUS, 62],
    // 停車格的後面，與車道開口的兩邊。
    [DRIVE[1] + 3, STALL_HEAD_Z, YARD.eastX, STREET.curb],
    [DRIVE[1], STALL_HEAD_Z + 3, DRIVE[1] + 3, WALK_BACK_Z],
    [YARD.westX, 90, DRIVE[0] - 3, WALK_BACK_Z],
    [DRIVE[0] - 3, 93, DRIVE[0], WALK_BACK_Z],
  ],
  shadow: { minXFt: -96, maxXFt: 70, minZFt: -56, maxZFt: 116 },
  litCars: [
    // 前面拋錨的那一台、已經在取餐窗與排在它後面的、跟在我後面的兩台。
    { x: -5, z: -21.1, lights: 'hazard' },
    { x: -58, z: -27, lights: 'braking' },
    { x: -33, z: -27, lights: 'braking' },
    { x: 7.5, z: 36, lights: 'braking' },
    { x: 7.5, z: 57, lights: 'braking' },
    // 停車場的走道。
    { x: -38.5, z: 72.5, lights: 'driving' },
    { x: -38.5, z: 82.5, lights: 'driving' },
    { x: 37.1, z: 72.5, lights: 'driving' },
    { x: 37.1, z: 82.5, lights: 'driving' },
    // 街上開過去的。
    { x: -100, z: 145, lights: 'driving' },
    { x: 30, z: 155.6, lights: 'driving' },
  ],
  light: {
    area: [-110, -62, 84, 128],
    height: 30,
    brightness: 1.2,
    reflectionAt: { x: 1, z: -10 },
  },
  // 限高桿外面往回看：霓虹燈下的店與點餐的車道。
  titleShot: { turnDeg: -135, backFt: 22, heightFt: 5.2 },
  resultShot: {
    eyeFt: [-3, 6, 73.5],
    landscape: { carX: 0.3, carY: -0.26, fovDeg: 38 },
    portrait: { carX: 0, carY: 0.34, fovDeg: 63 },
  },
};
