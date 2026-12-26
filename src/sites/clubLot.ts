// 1-4「推車地獄」的基地（docs/web-rollout-plan.md §5.1）：會員制量販店。東邊的大路被排隊加油與等著出場的車塞住，
// 只能左轉走橫向走道，再進中間那條盡頭是店門口的走道；加油站與西邊的停車場是佈景。
import { signText } from '../level/environmentSigns';
import { CURB_FLUSH_FT, type CurbPoint } from '../props/curbs';
import { accessAisle, boundaryCars, parkedRows, stallLines, streetCar, stripe, throatCorner } from './pieces';
import type { SitePlan, StreetPlan } from './sitePlan';

/** 西邊停車場的走道、大路；兩個車道開口都是 26 ft。 */
const WEST_LANE = [-88, -62] as const;
const DRIVE = [48, 74] as const;
const STREET: StreetPlan = { section: 'divided', side: 'south', curb: 90.5, driveways: [WEST_LANE, DRIVE] };
const WALK_BACK_Z = 84;
/** 店前走道：路緣、店面的正面；走道從路緣的背面開始。 */
const STORE_CURB_Z = -93;
const STORE_FACE_Z = -105;
const WALK_FRONT_Z = STORE_CURB_Z - 0.45;
/** 店面底下鋪進去 3 ft。 */
const WALK_NORTH_Z = STORE_FACE_Z - 3.2;
/** 西邊的地界；店面從 STORE_WEST_X 到 STORE_EAST_X。 */
const WEST_X = -116;
const STORE_WEST_X = -96;
const STORE_EAST_X = 40;
/** 店後面的卸貨車道的北緣；店東邊的花圃到這條車道的轉角為止。 */
const REAR_Z = -214;
const REAR_CORNER_Z = -186;
/** 東牆逃生門外的水泥平台，一路接到路緣。 */
const EXIT_DOOR_Z = [-153, -147] as const;
/** 加油站的範圍（東邊的綠帶以外）與進去的開口。 */
const FUEL = { westX: 84, eastX: 170, northZ: -112, southZ: -22, openingNorthZ: STORE_CURB_Z, openingSouthZ: -66 } as const;

const flush = { height: CURB_FLUSH_FT };
const at = (x: number, z: number, radius?: number): CurbPoint => (radius === undefined ? { x, z } : { x, z, radius });

/** 每一排 11 格：最南一格的南邊在 z = 15、最北一格的北邊在 z = −84，頭尾是花圃的路緣，不畫線。 */
const STALL_EDGES_Z = Array.from({ length: 10 }, (_, index) => 6 - index * 9);
/** 西邊停車場的 17 格，從 z = 69 到 −84。 */
const WEST_STALL_EDGES_Z = Array.from({ length: 16 }, (_, index) => 60 - index * 9);

export const CLUB_LOT: SitePlan = {
  street: STREET,
  blocks: [],
  curbs: [
    // 大路的西側、橫向走道，到第一格車格；車格頭上的路緣在無障礙通道的地方降到平。
    {
      paint: 'red',
      points: [
        { ...at(48, WALK_BACK_Z), ...flush },
        at(48, WALK_BACK_Z - 3),
        at(48, 48, 3),
        at(-30, 48, 4),
        at(-30, 24, 1.5),
        at(-12, 24, 3),
        at(-12, 20.4),
      ],
    },
    {
      paint: 'plain',
      points: [
        at(-12, 20.4),
        at(-12, 15, 2),
        at(-30, 15, 1.5),
        at(-30, -63.5),
        { ...at(-30, -66), ...flush },
        { ...at(-30, -75), ...flush },
        at(-30, -81),
        at(-30, -84, 1.5),
        at(-12, -84, 2),
        at(-12, -89.4),
      ],
    },
    // 走道盡頭：店門口，中間降下來給人與推車走。
    {
      paint: 'red',
      points: [
        at(-12, -89.4),
        at(-12, STORE_CURB_Z, 3),
        at(-7.5, STORE_CURB_Z),
        { ...at(-2.5, STORE_CURB_Z), ...flush },
        { ...at(2.5, STORE_CURB_Z), ...flush },
        at(7.5, STORE_CURB_Z),
        at(12, STORE_CURB_Z, 3),
        at(12, -89.4),
      ],
    },
    { paint: 'plain', points: [at(12, -89.4), at(12, -84, 2), at(48, -84, 2), at(48, -89.4)] },
    { paint: 'red', points: [at(48, -89.4), at(48, REAR_CORNER_Z)] },
    // 雙排車格南端的花圃。
    { paint: 'red', points: [at(12, 20.4), at(12, 24, 3), at(48, 24, 3), at(48, 20.4)] },
    { paint: 'plain', points: [at(48, 20.4), at(48, 15, 2), at(12, 15, 2), at(12, 20.4)] },
    // 大路的東側，中間是加油站的開口。
    { paint: 'red', points: [at(74, REAR_Z), at(74, FUEL.openingNorthZ, 3), at(FUEL.westX, FUEL.openingNorthZ, 2), at(FUEL.westX, FUEL.northZ, 3), at(FUEL.eastX, FUEL.northZ)] },
    {
      paint: 'red',
      points: [
        at(FUEL.eastX, FUEL.southZ),
        at(FUEL.westX, FUEL.southZ, 3),
        at(FUEL.westX, FUEL.openingSouthZ, 2),
        at(74, FUEL.openingSouthZ, 3),
        at(74, WALK_BACK_Z - 3),
        { ...at(74, WALK_BACK_Z), ...flush },
      ],
    },
    { paint: 'red', points: [at(FUEL.eastX, FUEL.northZ), at(FUEL.eastX, FUEL.southZ)] },
    // 西邊的停車場繞一圈；紅漆收在轉角的圓弧之後。
    { paint: 'red', points: [{ ...at(-88, WALK_BACK_Z), ...flush }, at(-88, WALK_BACK_Z - 3), at(-88, 69, 3), at(-91.5, 69)] },
    { paint: 'plain', points: [at(-91.5, 69), at(-106, 69, 1.5), at(-106, -84, 1.5), at(-90.5, -84)] },
    {
      paint: 'red',
      points: [at(-90.5, -84), at(-88, -84, 2), at(-88, STORE_CURB_Z, 3), at(-62, STORE_CURB_Z, 3), at(-62, -84, 2), at(-59.5, -84)],
    },
    { paint: 'plain', points: [at(-59.5, -84), at(-44, -84, 1.5), at(-44, 69, 1.5), at(-58.5, 69)] },
    { paint: 'red', points: [at(-58.5, 69), at(-62, 69, 3), at(-62, WALK_BACK_Z - 3), { ...at(-62, WALK_BACK_Z), ...flush }] },
  ],
  beds: [
    // 街邊到兩塊停車場之間的綠帶，一路到店前走道；西排車格南端的花圃也連在一起。
    [
      ...throatCorner(STREET, -62, 1),
      ...throatCorner(STREET, 48, -1),
      at(48, 48, 3),
      at(-30, 48, 4),
      at(-30, 24, 1.5),
      at(-12, 24, 3),
      at(-12, 15, 2),
      at(-30, 15, 1.5),
      at(-30, -63.5),
      { ...at(-30, -66, 0), ...flush },
      { ...at(-36, -66, 0), ...flush },
      { ...at(-36, -75), ...flush },
      at(-36, -81),
      at(-36, STORE_CURB_Z, 0),
      at(-62, STORE_CURB_Z, 0),
      at(-62, -84, 2),
      at(-44, -84, 1.5),
      at(-44, 69, 1.5),
      at(-62, 69, 3),
    ],
    // 西排車格的北端、雙排車格的兩端。
    [at(-30, -84, 0), at(-12, -84, 2), at(-12, STORE_CURB_Z, 0), at(-30, STORE_CURB_Z, 0)],
    [at(12, -84, 2), at(48, -84, 2), at(48, STORE_CURB_Z, 0), at(12, STORE_CURB_Z, 0)],
    [at(12, 24, 3), at(48, 24, 3), at(48, 15, 2), at(12, 15, 2)],
    // 大路東側的綠帶：加油站開口的南邊與北邊。
    [...throatCorner(STREET, 74, 1), at(FUEL.westX, WALK_BACK_Z, 0), at(FUEL.westX, FUEL.openingSouthZ, 2), at(74, FUEL.openingSouthZ, 3)],
    [at(74, FUEL.openingNorthZ, 3), at(FUEL.westX, FUEL.openingNorthZ, 2), at(FUEL.westX, REAR_Z, 0), at(74, REAR_Z, 0)],
    // 店的東牆與大路之間，中間是逃生門的平台。
    [at(STORE_EAST_X, WALK_NORTH_Z, 0), at(48, WALK_NORTH_Z, 0), at(48, EXIT_DOOR_Z[1], 0), at(STORE_EAST_X, EXIT_DOOR_Z[1], 0)],
    [at(STORE_EAST_X, EXIT_DOOR_Z[0], 0), at(48, EXIT_DOOR_Z[0], 0), at(48, REAR_CORNER_Z, 3), at(STORE_EAST_X, REAR_CORNER_Z, 0)],
    // 西邊的停車場外側。
    [
      at(WEST_X, WALK_BACK_Z, 0),
      ...throatCorner(STREET, -88, -1),
      at(-88, 69, 3),
      at(-106, 69, 1.5),
      at(-106, -84, 1.5),
      at(-88, -84, 2),
      at(-88, STORE_CURB_Z, 0),
      at(WEST_X, STORE_CURB_Z, 0),
    ],
  ],
  planters: [],
  walks: [
    // 店前 12 ft；車道以外的地方往前補到花圃的邊。
    { rect: [WEST_X, WALK_NORTH_Z, 47.55, WALK_FRONT_Z], jointX: 5, jointZ: 5 },
    { rect: [WEST_X, WALK_FRONT_Z, -87.7, STORE_CURB_Z + 0.15], jointX: 5 },
    { rect: [-62.3, WALK_FRONT_Z, -11.7, STORE_CURB_Z + 0.15], jointX: 5 },
    { rect: [11.7, WALK_FRONT_Z, 47.55, STORE_CURB_Z + 0.15], jointX: 5 },
    { rect: [STORE_EAST_X - 1.5, EXIT_DOOR_Z[0], 47.55, EXIT_DOOR_Z[1]], jointX: 4.5 },
    // 無障礙車格到店門口的步道：不必走到車道上。最北一格的頭上過去就沒有路緣，鋪到花圃邊。
    { rect: [-36.1, STORE_CURB_Z + 0.15, -30.45, FUEL.openingSouthZ + 0.1], jointZ: 5 },
    { rect: [-30.45, STORE_CURB_Z + 0.15, -29.9, -84.45] },
  ],
  // 無障礙通道前面 9 ft 是平的，往北斜上去；另一個在店門口。
  ramps: [
    { x: -33, z: -75, half: 3 },
    { x: 0, z: WALK_FRONT_Z, half: 2.5 },
  ],
  warningTiles: [
    [-33.45, -75, -30.45, -66],
    [-2.5, WALK_FRONT_Z - 3, 2.5, WALK_FRONT_Z],
  ],
  cornerFills: [
    { x: -30, z: -84, radius: 1.5, sideX: -1, sideZ: -1 },
    { x: -12, z: STORE_CURB_Z, radius: 3, sideX: -1, sideZ: -1 },
    { x: 12, z: STORE_CURB_Z, radius: 3, sideX: 1, sideZ: -1 },
    { x: -88, z: STORE_CURB_Z, radius: 3, sideX: -1, sideZ: -1 },
    { x: -62, z: STORE_CURB_Z, radius: 3, sideX: 1, sideZ: -1 },
    { x: FUEL.westX, z: FUEL.southZ, radius: 3, sideX: -1, sideZ: 1 },
    { x: FUEL.westX, z: FUEL.northZ, radius: 3, sideX: -1, sideZ: -1 },
  ],
  gutters: [
    { line: [0, -82, 0, 11] },
    { line: [61, -88, 61, 40] },
    { line: [-75, -82, -75, 58] },
  ],
  inlets: [
    { x: 0, z: 12.5 },
    { x: 61, z: 41.5 },
    { x: -75, z: 59.5 },
  ],
  stripes: [
    // 西排：最北三格是兩格無障礙車格夾一條通道。
    ...stallLines('eastWest', -12, -29.9, STALL_EDGES_Z.slice(0, 7)),
    ...stallLines('eastWest', -12, -29.9, STALL_EDGES_Z.slice(7), 'blue'),
    ...accessAisle([-29.6, -75, -12, -66], [-12, -66, -12, -75]),
    // 雙排：橫線一路畫到對面，中間一條分開兩排。
    ...stallLines('eastWest', 12, 48, STALL_EDGES_Z),
    stripe([30, -83.6, 30, 14.6]),
    ...stallLines('eastWest', -62, -44.1, WEST_STALL_EDGES_Z),
    ...stallLines('eastWest', -88, -105.9, WEST_STALL_EDGES_Z),
    // 出場那一半的停止線。
    stripe([50, 81.3, 59.4, 81.3], 'white', 1.5),
    stripe([-85.4, 81.3, -76.4, 81.3], 'white', 1.5),
  ],
  marks: [
    { kind: 'stop', x: 54.8, z: 75.4, headingDeg: 180 },
    { kind: 'stop', x: -81, z: 75.4, headingDeg: 180 },
    { kind: 'access', x: -15.6, z: -61.5, headingDeg: 270 },
    { kind: 'access', x: -15.6, z: -79.5, headingDeg: 270 },
    { kind: 'noParking', x: -15.4, z: -70.5, headingDeg: 270 },
  ],
  posts: [
    { kind: 'stop', x: 46, z: 81.6, headingDeg: 0 },
    // 車頭朝西時通道在右手邊（乘客那一側）的是廂型車格。
    { kind: 'vanAccess', x: -31.2, z: -61.5, headingDeg: 90 },
    { kind: 'access', x: -36.8, z: -79.5, headingDeg: 90 },
    { kind: 'stop', x: -90, z: 81.6, headingDeg: 0 },
  ],
  monument: {
    x: 34,
    z: 77.4,
    rows: [
      { text: signText('warehouse_club', 'BULKWORTH WHOLESALE CLUB'), style: 'clubMinor', y: 4.5, height: 1.2 },
      { text: signText('warehouse_club', 'BULKWORTH FUEL'), style: 'clubMinor', y: 3.1, height: 0.95 },
    ],
  },
  bollards: [-9, -3, 3, 9].map((x) => ({ x, z: -95 })),
  furniture: [],
  trees: [
    { x: 4, z: 66, crown: 16, height: 21 },
    { x: 79, z: 34, crown: 10, height: 17 },
    { x: 20, z: 19.5, crown: 8, height: 13 },
    { x: -37, z: -2, crown: 13, height: 19 },
    { x: 79, z: -30, crown: 10, height: 16 },
    { x: 32, z: 64, crown: 15, height: 20 },
    { x: 40, z: 19.5, crown: 8, height: 13.5 },
    { x: 40, z: -88.5, crown: 8, height: 13 },
    { x: 79, z: 2, crown: 10, height: 16.5 },
    { x: -24, z: 66, crown: 16, height: 22 },
    { x: -37, z: -40, crown: 13, height: 18 },
    { x: 20, z: -88.5, crown: 8, height: 12.5 },
    { x: 79, z: 66, crown: 10, height: 16 },
    { x: -37, z: 32, crown: 13, height: 18.5 },
    { x: 79, z: -112, crown: 10, height: 17 },
    { x: -53, z: 76.5, crown: 12, height: 17 },
    { x: 79, z: -140, crown: 10, height: 18 },
    { x: -111, z: 30, crown: 14, height: 20 },
    { x: -111, z: -30, crown: 14, height: 19 },
  ],
  lamps: [
    { x: 30, z: 19.5, headingDeg: 180 },
    { x: 79, z: 50, headingDeg: 270 },
    { x: -21, z: 19.5, headingDeg: 180 },
    { x: 30, z: -88.5, headingDeg: 180 },
    { x: 79, z: -14, headingDeg: 270 },
    { x: -37, z: 14, headingDeg: 90 },
    { x: -37, z: -56, headingDeg: 90 },
    { x: -10, z: 56, headingDeg: 0 },
    { x: -21, z: -88.5, headingDeg: 180 },
  ],
  cars: [
    ...boundaryCars(STREET, -30, 84),
    // 加油的車與排在開口裡的下一台。
    { x: 93.2, z: -80, headingDeg: 90, model: 'crossover', variant: 0.42 },
    { x: 106.4, z: -64, headingDeg: 0, model: 'hatchback', variant: 0.75 },
    { x: 118, z: -59, headingDeg: 0, model: 'suv', variant: 0.1 },
    { x: 130, z: -73, headingDeg: 0, model: 'midsize', variant: 0.6 },
    { x: 141.6, z: -61, headingDeg: 0, model: 'crossover', variant: 0.9 },
    streetCar(STREET, 20, 'far', 'midsize', 0.2),
    streetCar(STREET, 118, 'near', 'pickup', 0.05),
    ...parkedRows([{ x: -53, noseDeg: 90, stalls: 'c-cc-ccrc-ccc-c-c' }], 64.5, 3),
    streetCar(STREET, -110, 'near', 'hatchback', 0.65),
    streetCar(STREET, 96, 'farCurbside', 'minivan', 0.45),
    ...parkedRows([{ x: -97, noseDeg: 270, stalls: '-cc-c-ccc--cr-cc-' }], 64.5, 11),
  ],
  hedges: [
    // 街邊與大路西側。
    { line: [-26, 80.4, 27, 80.4], step: 3.4, size: 3 },
    { line: [44.8, 54, 44.8, 78], step: 3.7, size: 2.7 },
    { line: [-24, 51.3, 42, 51.3], step: 3.6, size: 2.7 },
    { line: [-41, 52, -41, 78], step: 4.4, size: 3.2 },
    { line: [-58, 80.6, -46, 80.6], step: 3.3, size: 2.8 },
    { line: [-58, 72.2, -47.5, 72.2], step: 3.2, size: 2.6 },
    // 兩塊停車場之間的綠帶。
    { line: [-33, -57, -33, 44], step: 4.1, size: 2.9 },
    { line: [-41, -90, -41, 46], step: 4.6, size: 3.2 },
    // 車格兩端的花圃。
    { line: [-27, 21.2, -15.5, 21.2], step: 2.9, size: 2.4 },
    { line: [15.5, 21.4, 44.5, 21.4], step: 2.9, size: 2.4 },
    { line: [-27, -90, -15.5, -90], step: 2.9, size: 2.4 },
    { line: [15.5, -90, 44.5, -90], step: 2.9, size: 2.4 },
    { line: [-58, -88.5, -46, -88.5], step: 3, size: 2.6 },
    // 大路東側的綠帶。
    { line: [76.9, -58, 76.9, 77], step: 4.2, size: 2.7 },
    { line: [81.2, -60, 81.2, 78], step: 4.7, size: 2.7 },
    { line: [79, -180, 79, -99], step: 4.4, size: 3 },
    // 店的東牆。
    { line: [44.2, -182, 44.2, -156.5], step: 4.2, size: 3 },
    { line: [44.2, -143.5, 44.2, -112], step: 4.2, size: 3 },
    { line: [-111, -88, -111, 78], step: 5.2, size: 3.4 },
  ],
  buildings: [
    { id: 'clubFront', x: -28, z: STORE_FACE_Z },
    { id: 'gasStation', x: 124, z: -68 },
  ],
  // 店的後面、加油站後面與東邊的空地、西邊、對街。
  treeLines: [
    { line: [-150, -232, 200, -232], count: 13, width: 27, height: 40 },
    { line: [100, -124, 172, -124], count: 5, width: 22, height: 27 },
    { line: [184, -120, 184, 80], count: 9, width: 26, height: 33 },
    { line: [98, -8, 98, 76], count: 5, width: 21, height: 25 },
    { line: [130, 8, 130, 70], count: 3, width: 25, height: 31 },
    { line: [-128, -190, -128, 78], count: 11, width: 23, height: 28 },
    { line: [-170, 150, 230, 150], count: 13, width: 20, height: 24 },
  ],
  backdrops: [
    { x: 226, z: -50, facingX: -1, facingZ: 0, width: 124, depth: 60, height: 21, wall: 0xa89f92, accent: 0x7c3b30 },
    { x: -168, z: -20, facingX: 1, facingZ: 0, width: 126, depth: 60, height: 22, wall: 0xb8a68a, accent: 0x365a52 },
    { x: -74, z: 167, facingX: 0, facingZ: -1, width: 110, depth: 60, height: 24, wall: 0x9c6f56, accent: 0x2f3b46 },
    { x: 40, z: 169, facingX: 0, facingZ: -1, width: 96, depth: 60, height: 18, wall: 0xc2b293, accent: 0x8a5a2e },
    { x: 150, z: 167, facingX: 0, facingZ: -1, width: 100, depth: 60, height: 22, wall: 0xb3ada0, accent: 0x3f5b57 },
  ],
  groundCover: [
    [-420, -420, WEST_X, WALK_BACK_Z],
    [WEST_X, -420, FUEL.westX, REAR_Z],
    [WEST_X, REAR_Z, STORE_WEST_X, WALK_NORTH_Z],
    [FUEL.westX, -420, 420, FUEL.northZ],
    [FUEL.eastX, FUEL.northZ, 420, FUEL.southZ],
    [FUEL.westX, FUEL.southZ, 420, WALK_BACK_Z],
  ],
  raised: [
    [-44, 52, 48, 81],
    [-44, 48, 45, 52],
    [-44, -63.5, -30, 48],
    [-44, -81, -36, -63.5],
    [-44, STORE_CURB_Z, -30, -81],
    [-30, 15, -15, 24],
    [15, 15, 45, 24],
    [-30, STORE_CURB_Z, -14, -84],
    [14, STORE_CURB_Z, 46, -84],
    [WEST_X, STORE_FACE_Z, -7.5, STORE_CURB_Z],
    [7.5, STORE_FACE_Z, 48, STORE_CURB_Z],
    [74, -63, FUEL.westX, 81],
    [74, REAR_Z, FUEL.westX, -96],
  ],
  shadow: { minXFt: -58, maxXFt: 152, minZFt: -108, maxZFt: 113 },
  // 站在走道西側往東看：車停在回收架旁邊，左上是店的招牌，後面是加油站。再往南，回收架就擋在中間了。
  resultShot: {
    eyeFt: [-10.5, 10, -63],
    landscape: { carX: 0.38, carY: -0.46, fovDeg: 61 },
    portrait: { carX: 0, carY: 0.3, fovDeg: 66 },
  },
};
