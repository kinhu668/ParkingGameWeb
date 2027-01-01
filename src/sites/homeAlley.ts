// 1-5「回家」的基地（docs/web-rollout-plan.md §8.1）：下雨的晚上，從街上右轉進後巷。左邊是街角的店與商店後院的鐵皮圍籬，
// 右邊是一戶一戶的院子與車庫；自己家的車庫開著、亮著燈。
import { boundaryCars, streetCar } from './pieces';
import type { SitePlan, StreetPlan } from './sitePlan';

const STREET: StreetPlan = {
  section: 'twoLane',
  side: 'south',
  curb: 98.5,
  driveways: [[-10, 10]],
  // 巷口兩邊不准停車。
  redCurbs: [
    [-28, -10],
    [10, 26],
  ],
};
/** 街邊人行道的裡側；巷子的兩邊；巷子北端畫到哪裡。 */
const WALK_BACK_Z = 92;
const [ALLEY_WEST_X, ALLEY_EAST_X] = [-10, 10];
const NORTH_Z = -100;
/** 院子從圍籬的裡側開始。 */
const YARD_X = ALLEY_EAST_X + 0.5;
const YARDS_EAST_X = 110;

export const HOME_ALLEY: SitePlan = {
  street: STREET,
  blocks: [],
  curbs: [],
  beds: [],
  planters: [],
  walks: [
    // 車庫前面的水泥，與停皮卡的那一格。
    { rect: [ALLEY_EAST_X, 48, 17, 70], jointZ: 11, flush: true },
    { rect: [ALLEY_EAST_X, -28, 17, -6], jointZ: 11, flush: true },
    { rect: [ALLEY_EAST_X, -70, 17, -48], jointZ: 11, flush: true },
    { rect: [ALLEY_EAST_X, 24, 26, 40], jointX: 8, jointZ: 8, flush: true },
    // 院子裡從車庫到後門的步道。
    { rect: [40, -19, 60, -15], jointX: 4 },
    { rect: [40, 57, 54, 61], jointX: 4 },
  ],
  ramps: [],
  warningTiles: [],
  cornerFills: [],
  // 巷子中間低，水往街上流。
  gutters: [{ line: [0, NORTH_Z, 0, WALK_BACK_Z], width: 2 }],
  inlets: [],
  stripes: [],
  marks: [],
  posts: [],
  monument: null,
  bollards: [],
  furniture: [],
  treeKind: 'oak',
  trees: [
    // 街邊人行道上的兩棵，種在路緣後面的樹穴裡：樹穴每個畫質都有，所以排最前面。
    { x: -47, z: 97, crown: 7, height: 14 },
    { x: 77.5, z: 97, crown: 7, height: 14 },
    { x: 26, z: 82, crown: 12, height: 17 },
    { x: 34, z: 10, crown: 12, height: 18 },
    { x: 49, z: -29, crown: 12, height: 17 },
    { x: 33, z: -38, crown: 11, height: 16 },
    { x: 47, z: 33, crown: 11, height: 15 },
    { x: 47, z: 72, crown: 11, height: 16 },
    { x: 47, z: -60, crown: 12, height: 18 },
  ],
  // 街上的路燈：先是起點旁邊、照得到巷口的那一盞，再來是對街的。
  lamps: [
    { x: 44, z: 97, headingDeg: 180 },
    { x: -34, z: 138, headingDeg: 0 },
    { x: 104, z: 138, headingDeg: 0 },
  ],
  cars: [
    ...boundaryCars(STREET, -64, 110),
    { ...streetCar(STREET, -55, 'curbside', 'crossover', 0.3), always: true },
    // 後院裡員工的車。
    { x: -24, z: 33, headingDeg: 90, model: 'midsize', variant: 0.12 },
    { x: -24, z: -12, headingDeg: 90, model: 'hatchback', variant: 0.7 },
    { x: -24, z: 22, headingDeg: 90, model: 'crossover', variant: 0.4 },
    { x: -24, z: -24, headingDeg: 90, model: 'midsize', variant: 0.9 },
    streetCar(STREET, -98, 'farCurbside', 'midsize', 0.35),
    streetCar(STREET, 128, 'farCurbside', 'crossover', 0.6),
    streetCar(STREET, -118, 'curbside', 'midsize', 0.5),
    streetCar(STREET, 134, 'curbside', 'minivan', 0.15),
  ],
  hedges: [
    // 院子裡：圍籬後面與房子牆腳。
    { line: [14, 74, 14, 89], step: 3.6, size: 2.8 },
    { line: [51.6, 55, 51.6, 84], step: 4.4, size: 3 },
    { line: [14, 2, 14, 21], step: 3.7, size: 2.8 },
    { line: [55.6, 9, 55.6, 38], step: 4.4, size: 3 },
    { line: [57.6, -38, 57.6, -22], step: 4, size: 3 },
    { line: [14, -46, 14, -31], step: 3.7, size: 2.8 },
    { line: [55.6, -98, 55.6, -54], step: 4.4, size: 3 },
    { line: [14, -96, 14, -73], step: 4, size: 2.8 },
  ],
  buildings: [
    { id: 'alleyWest', x: 0, z: 0 },
    { id: 'alleyHomes', x: 0, z: 0 },
  ],
  treeLines: [
    { line: [130, -90, 130, 80], count: 7, width: 22, height: 26 },
    { line: [150, -100, 150, 70], count: 7, width: 25, height: 31 },
    // 雙數：中間空出來的是巷子。
    { line: [-110, -130, 110, -130], count: 8, width: 24, height: 30 },
    { line: [-170, 156, 230, 156], count: 12, width: 20, height: 24 },
  ],
  backdrops: [
    // 街角的店再往西，同一排商店；對街一排。
    { x: -120, z: WALK_BACK_Z, facingX: 0, facingZ: 1, width: 96, depth: 60, height: 18, wall: 0xb8a68a, accent: 0x365a52 },
    { x: -222, z: WALK_BACK_Z, facingX: 0, facingZ: 1, width: 100, depth: 60, height: 24, wall: 0x9c6f56, accent: 0x7c3b30 },
    { x: -74, z: 161, facingX: 0, facingZ: -1, width: 110, depth: 60, height: 24, wall: 0xa89f92, accent: 0x2f3b46 },
    { x: 40, z: 163, facingX: 0, facingZ: -1, width: 96, depth: 60, height: 18, wall: 0xc2b293, accent: 0x8a5a2e },
    { x: 150, z: 161, facingX: 0, facingZ: -1, width: 100, depth: 60, height: 22, wall: 0xb3ada0, accent: 0x3f5b57 },
  ],
  groundCover: [
    // 一戶一戶的院子：避開車庫、車庫前的水泥與停車格。
    [YARD_X, 70, YARDS_EAST_X, WALK_BACK_Z],
    [40, 48, YARDS_EAST_X, 70],
    [YARD_X, 40, YARDS_EAST_X, 48],
    [26.5, 24, YARDS_EAST_X, 40],
    [YARD_X, -6, YARDS_EAST_X, 24],
    [40, -28, YARDS_EAST_X, -6],
    [YARD_X, -48, YARDS_EAST_X, -28],
    [40, -70, YARDS_EAST_X, -48],
    [YARD_X, -420, YARDS_EAST_X, -70],
    [YARDS_EAST_X, -420, 420, WALK_BACK_Z],
    [-420, -420, -70, WALK_BACK_Z - 60],
    [-70, -420, ALLEY_WEST_X, NORTH_Z],
  ],
  raised: [
    [-420, WALK_BACK_Z, ALLEY_WEST_X - 6, STREET.curb],
    [ALLEY_EAST_X + 6, WALK_BACK_Z, 420, STREET.curb],
  ],
  shadow: { minXFt: -40, maxXFt: 104, minZFt: -84, maxZFt: 136 },
  // 站在巷子裡、從門外看進車庫。
  resultShot: {
    eyeFt: [-8.5, 3.6, -9.5],
    landscape: { carX: 0.34, carY: -0.18, fovDeg: 45 },
    portrait: { carX: 0, carY: 0.26, fovDeg: 72 },
  },
  litCars: [
    // 街上：前面等紅燈的、後面跟上來的、對向的。
    { x: -46, z: 112.4, lights: 'braking' },
    { x: 95, z: 112.4, lights: 'driving' },
    { x: -51, z: 122.6, lights: 'driving' },
    { x: 95.5, z: 122.6, lights: 'driving' },
    // 巷子裡：等你先轉進車庫的那一台，與卸貨的貨車。
    { x: 3.6, z: -62, lights: 'driving' },
    { x: -6.1, z: -66, lights: 'hazard' },
  ],
  light: {
    area: [-70, -100, 122, 158],
    height: 26,
    brightness: 2,
    reflectionAt: { x: -1, z: 14 },
  },
};
