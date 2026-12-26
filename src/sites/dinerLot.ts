// 1-3「先出來」的基地（docs/web-rollout-plan.md §5.1）：街邊的美式餐館。兩排車格夾一條走道，西邊是車道開口，
// 東邊盡頭留 5 ft 的凹口給最後兩格倒車；餐館在北邊，南邊隔著木籬笆是隔壁的房子。
import { CURB_FLUSH_FT, type CurbPoint } from '../props/curbs';
import { accessAisle, boundaryCars, stallLines, streetCar, stripe, throatCorner } from './pieces';
import type { SitePlan, StreetPlan } from './sitePlan';

const STREET: StreetPlan = { section: 'divided', side: 'west', curb: 64.5, driveways: [[-13, 13]] };
/** 街邊人行道的裡側、籬笆、東邊的地界（也是籬笆）。 */
const WALK_BACK_X = -58;
const FENCE_Z = 37;
const EAST_X = 57;
/** 花圃的覆土在邊上往下斜；籬笆那兩邊多鋪一段到籬笆後面，籬笆腳下才是平的。 */
const PAST_FENCE = 1.7;
/** 店前走道：路緣、裡側（雨棚的外緣）、餐館正面的底下。 */
const STORE_CURB_Z = -30;
const WALK_FRONT_Z = STORE_CURB_Z - 0.45;
const WALK_NORTH_Z = -38;
const LAWN_NORTH_Z = -101;
/** 餐館的兩側。 */
const DINER_X = [-27, 45] as const;

const flush = { height: CURB_FLUSH_FT };
const at = (x: number, z: number, radius?: number): CurbPoint => (radius === undefined ? { x, z } : { x, z, radius });

/** 車格的邊線；兩頭的是花圃的路緣，不畫。北排中間是無障礙車格，它的通道在東邊（車頭朝北時乘客那一側）。 */
const STALL_EDGES_X = [-31.5, -22.5, -13.5, -4.5, 4.5, 13.5, 22.5, 31.5] as const;

export const DINER_LOT: SitePlan = {
  street: STREET,
  blocks: [],
  // 從街道進來沿著北邊繞一圈，回到街道。
  curbs: [
    { paint: 'red', points: [{ ...at(WALK_BACK_X, -13), ...flush }, at(WALK_BACK_X + 3, -13), at(-40.5, -13, 3), at(-40.5, -16.5)] },
    {
      paint: 'plain',
      points: [
        at(-40.5, -16.5),
        at(-40.5, STORE_CURB_Z, 1.5),
        at(-8, STORE_CURB_Z),
        { ...at(-3, STORE_CURB_Z), ...flush },
        { ...at(3, STORE_CURB_Z), ...flush },
        at(8, STORE_CURB_Z),
        at(40.5, STORE_CURB_Z, 1.5),
        at(40.5, -14.5),
      ],
    },
    {
      paint: 'red',
      points: [at(40.5, -14.5), at(40.5, -12, 2.4), at(45.5, -12, 1.5), at(45.5, 12, 1.5), at(40.5, 12, 2.4), at(40.5, 14.5)],
    },
    { paint: 'plain', points: [at(40.5, 14.5), at(40.5, 30, 1.5), at(-40.5, 30, 1.5), at(-40.5, 16.5)] },
    { paint: 'red', points: [at(-40.5, 16.5), at(-40.5, 13, 3), at(WALK_BACK_X + 3, 13), { ...at(WALK_BACK_X, 13), ...flush }] },
  ],
  beds: [
    // 車道開口北邊。
    [at(WALK_BACK_X, STORE_CURB_Z, 0), ...throatCorner(STREET, -13, -1), at(-40.5, -13, 3), at(-40.5, STORE_CURB_Z, 0)],
    // 車道開口南邊、籬笆前面、走道盡頭，連成一片。
    [
      at(WALK_BACK_X, FENCE_Z + PAST_FENCE, 0),
      at(EAST_X + PAST_FENCE, FENCE_Z + PAST_FENCE, 0),
      at(EAST_X + PAST_FENCE, STORE_CURB_Z, 0),
      at(40.5, STORE_CURB_Z, 0),
      at(40.5, -12, 2.4),
      at(45.5, -12, 1.5),
      at(45.5, 12, 1.5),
      at(40.5, 12, 2.4),
      at(40.5, 30, 1.5),
      at(-40.5, 30, 1.5),
      at(-40.5, 13, 3),
      ...throatCorner(STREET, 13, 1),
    ],
    // 餐館西邊：露台的西邊與北邊，缺口兩側的南邊。
    [
      at(WALK_BACK_X, WALK_NORTH_Z, 0),
      at(-44, WALK_NORTH_Z, 0),
      at(-44, -42, 0),
      at(-52, -42, 0),
      at(-52, -66, 0),
      at(DINER_X[0], -66, 0),
      at(DINER_X[0], LAWN_NORTH_Z, 0),
      at(WALK_BACK_X, LAWN_NORTH_Z, 0),
    ],
    [at(-38, WALK_NORTH_Z, 0), at(DINER_X[0], WALK_NORTH_Z, 0), at(DINER_X[0], -42, 0), at(-38, -42, 0)],
    // 餐館東邊。
    [
      at(DINER_X[1], WALK_NORTH_Z, 0),
      at(EAST_X + PAST_FENCE, WALK_NORTH_Z, 0),
      at(EAST_X + PAST_FENCE, LAWN_NORTH_Z, 0),
      at(DINER_X[1], LAWN_NORTH_Z, 0),
    ],
  ],
  planters: [],
  walks: [
    // 店前 8 ft，一路接到街上；餐館前面鋪進雨棚與門口底下。
    { rect: [WALK_BACK_X + 0.1, WALK_NORTH_Z, DINER_X[0], WALK_FRONT_Z], jointX: 5 },
    { rect: [DINER_X[0], WALK_NORTH_Z - 7.2, DINER_X[1], WALK_FRONT_Z], jointX: 5, jointZ: 7.6 },
    { rect: [DINER_X[1], WALK_NORTH_Z, EAST_X, WALK_FRONT_Z], jointX: 5 },
    // 車道以外的地方往前補到花圃的邊。
    { rect: [WALK_BACK_X + 0.1, WALK_FRONT_Z, -40.2, STORE_CURB_Z + 0.15], jointX: 5 },
    { rect: [40.2, WALK_FRONT_Z, EAST_X, STORE_CURB_Z + 0.15], jointX: 5 },
    // 露台鋪到餐館的牆腳（側門從這裡出來）；南邊是進出口。
    { rect: [-44, -42, -38, WALK_NORTH_Z] },
    { rect: [-52, -66, DINER_X[0] + 0.3, -42], jointX: 7.45, jointZ: 8.4 },
  ],
  ramps: [{ x: 0, z: WALK_FRONT_Z, half: 3 }],
  warningTiles: [[-3, WALK_FRONT_Z - 3, 3, WALK_FRONT_Z]],
  cornerFills: [
    { x: -40.5, z: STORE_CURB_Z, radius: 1.5, sideX: -1, sideZ: -1 },
    { x: 40.5, z: STORE_CURB_Z, radius: 1.5, sideX: 1, sideZ: -1 },
  ],
  gutters: [{ line: [-36, 0, 41, 0] }],
  inlets: [{ x: -37.5, z: 0 }],
  stripes: [
    ...stallLines('northSouth', 12, 29.9, STALL_EDGES_X),
    ...stallLines('northSouth', -12, -29.9, [...STALL_EDGES_X.slice(0, 2), ...STALL_EDGES_X.slice(5)]),
    ...stallLines('northSouth', -12, -29.9, STALL_EDGES_X.slice(2, 5), 'blue'),
    ...accessAisle([-4.5, -29.7, 4.5, -12], [-4.5, -12, 4.5, -12]),
    // 出場那一半的停止線。
    stripe([-54.75, -12, -54.75, -1.5], 'white', 1.5),
  ],
  marks: [
    { kind: 'stop', x: -49.3, z: -6.6, headingDeg: 270 },
    { kind: 'access', x: -9, z: -15.6, headingDeg: 0 },
    { kind: 'noParking', x: 0, z: -15.4, headingDeg: 0 },
  ],
  posts: [
    { kind: 'stop', x: -55.6, z: -15, headingDeg: 90 },
    { kind: 'vanAccess', x: -9, z: -31.6, headingDeg: 180 },
  ],
  monument: null,
  bollards: [],
  furniture: [],
  trees: [
    { x: 51.6, z: 1, crown: 10, height: 15 },
    { x: -9, z: 33.8, crown: 6.4, height: 11 },
    { x: 51.6, z: -20, crown: 10, height: 16 },
    { x: -51, z: -21, crown: 12.6, height: 18 },
    { x: 27, z: 33.8, crown: 6.4, height: 11.5 },
    { x: 51.6, z: 21, crown: 10, height: 15 },
    { x: -27, z: 33.8, crown: 6.4, height: 11 },
    { x: -51, z: 22, crown: 12.6, height: 17 },
    { x: 9, z: 33.8, crown: 6.4, height: 10.5 },
    { x: 51, z: -62, crown: 11, height: 19 },
    { x: -47, z: -82, crown: 15, height: 24 },
  ],
  lamps: [
    { x: 0, z: 34, headingDeg: 0 },
    { x: 43, z: -21, headingDeg: 270 },
    { x: -44, z: -24, headingDeg: 90 },
    { x: 43, z: 21, headingDeg: 270 },
    { x: -44, z: 24, headingDeg: 90 },
  ],
  cars: [
    ...boundaryCars(STREET, -30, 30),
    streetCar(STREET, -66, 'near', 'hatchback', 0.65),
    streetCar(STREET, 14, 'far', 'crossover', 0.33),
    streetCar(STREET, 72, 'near', 'pickup', 0.05),
    streetCar(STREET, -30, 'farCurbside', 'midsize', 0.9),
    streetCar(STREET, 44, 'farCurbside', 'minivan', 0.45),
    streetCar(STREET, -84, 'far', 'midsize', 0.15),
  ],
  hedges: [
    // 車道開口兩側與街邊。
    { line: [-52.5, -15.4, -44, -15.4], step: 2.9, size: 2.3 },
    { line: [-55.4, -27.4, -55.4, -19.5], step: 2.7, size: 2.4 },
    { line: [-52.5, 15.4, -44, 15.4], step: 2.9, size: 2.3 },
    { line: [-55.4, 19.5, -55.4, 28], step: 2.8, size: 2.4 },
    { line: [-55.4, 32.4, -44, 32.4], step: 3.1, size: 2.4 },
    // 籬笆前面。
    { line: [-37, 35, 37, 35], step: 3.1, size: 2.3 },
    // 走道盡頭與東邊的地界。
    { line: [48.3, -9, 48.3, 9], step: 3, size: 2.5 },
    { line: [54.4, -27, 54.4, 34], step: 3.6, size: 3 },
    // 餐館兩側。
    { line: [-55.2, -64, -55.2, -44], step: 3.1, size: 2.7 },
    { line: [-55.5, -40, -46, -40], step: 2.9, size: 2 },
    { line: [-36, -40, -29, -40], step: 2.6, size: 2 },
    { line: [47.5, -40.4, 55, -40.4], step: 2.7, size: 2.2 },
    { line: [54.4, -96, 54.4, -44], step: 4, size: 3.1 },
    { line: [-55, -69.5, -30, -69.5], step: 3.4, size: 2.8 },
  ],
  buildings: [
    { id: 'diner', x: 9, z: -42 },
    { id: 'backyards', x: -0.5, z: FENCE_Z },
  ],
  // 東邊的鄰地、隔壁房子後面、餐館後面、對街。
  treeLines: [
    { line: [67, -96, 67, 34], count: 7, width: 20, height: 25 },
    { line: [92, -130, 92, 100], count: 9, width: 26, height: 33 },
    { line: [-42, 112, 130, 112], count: 7, width: 25, height: 35 },
    { line: [-42, -126, 130, -126], count: 7, width: 26, height: 38 },
    { line: [-126, -190, -126, 190], count: 15, width: 20, height: 25 },
  ],
  backdrops: [
    { x: -141, z: -66, facingX: 1, facingZ: 0, width: 104, depth: 60, height: 20, wall: 0xb8a68a, accent: 0x365a52 },
    { x: -143, z: 52, facingX: 1, facingZ: 0, width: 112, depth: 60, height: 23, wall: 0x9c6f56, accent: 0x2f3b46 },
    { x: 116, z: -40, facingX: -1, facingZ: 0, width: 96, depth: 60, height: 19, wall: 0xa89f92, accent: 0x7c3b30 },
  ],
  groundCover: [
    [WALK_BACK_X, FENCE_Z, EAST_X, 420],
    [EAST_X, -420, 420, 420],
    [WALK_BACK_X, -420, EAST_X, LAWN_NORTH_Z],
    [DINER_X[0], LAWN_NORTH_Z, DINER_X[1], -86],
  ],
  raised: [
    [WALK_BACK_X, -30, -43.5, -13],
    [-43.5, -30, -40.5, -16],
    [WALK_BACK_X, 13, -43.5, FENCE_Z],
    [-43.5, 16, -40.5, FENCE_Z],
    [-40.5, 30, 40.5, FENCE_Z],
    [40.5, 14.4, EAST_X, FENCE_Z],
    [45.5, -14.4, EAST_X, 14.4],
    [42.9, -14.4, 45.5, -12],
    [42.9, 12, 45.5, 14.4],
    [40.5, -30, EAST_X, -14.4],
    [WALK_BACK_X, WALK_NORTH_Z, -8, STORE_CURB_Z],
    [8, WALK_NORTH_Z, EAST_X, STORE_CURB_Z],
    [-8, WALK_NORTH_Z, 8, -36.45],
  ],
  shadow: { minXFt: -96, maxXFt: 64, minZFt: -62, maxZFt: 62 },
  // 從走道西南邊往東北看：車停在店門口，後面是亮著的櫥窗與屋頂上的霓虹招牌。
  resultShot: {
    eyeFt: [20, 8, 13],
    landscape: { carX: 0.32, carY: -0.4, fovDeg: 52 },
    portrait: { carX: 0, carY: 0.14, fovDeg: 70 },
  },
};
