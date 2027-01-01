// 3-4「坡道口」的基地（docs/web-rollout-plan.md §10）：晚上，錯層車庫的最頂層，四周是城市的燈。z = 0 以北的半層高 5 ft。
// 單行道順時針繞一圈：從東邊的坡道開上來，走西邊的坡道下樓。車位在樓梯間旁邊，正對著往下的坡道。
import { hatching, stallLines } from './pieces';
import type { SitePlan } from './sitePlan';

/** 矮牆的內側；兩個半層各是 18 ft 的車格、18 ft 的走道、頂著中間那道牆的 18 ft 車格與坡道。 */
const [WEST, EAST, NORTH, SOUTH] = [-78, 34.5, -54, 54] as const;
/** 8.5 ft 一格，共 count 條線。 */
const lines = (first: number, count: number): number[] => Array.from({ length: count }, (_, index) => first + 8.5 * index);
const INNER_ROWS_X = [...lines(-49.25, 5), 23.25, 31.75];

export const ROOFTOP: SitePlan = {
  street: null,
  blocks: [],
  curbs: [],
  beds: [],
  planters: [],
  walks: [],
  ramps: [],
  warningTiles: [],
  cornerFills: [],
  gutters: [],
  inlets: [],
  stripes: [
    ...stallLines('northSouth', -36, NORTH, [...lines(-72.25, 10), 32.3]),
    ...stallLines('northSouth', -18, -0.5, INNER_ROWS_X),
    ...stallLines('northSouth', 18, 0.5, INNER_ROWS_X),
    ...stallLines('northSouth', 36, SOUTH, lines(-72.25, 13)),
    // 轉角停不了車的地方。
    ...hatching([WEST, NORTH, -72.4, -36], 'yellow'),
    ...hatching([WEST, 36, -72.4, SOUTH], 'yellow'),
    ...hatching([29.9, 36, EAST, SOUTH], 'yellow'),
  ],
  marks: [
    { kind: 'arrow', x: -58, z: -27, headingDeg: 90 },
    { kind: 'arrow', x: 26, z: -27, headingDeg: 90 },
    { kind: 'arrow', x: 28, z: 27, headingDeg: 270 },
    { kind: 'arrow', x: -4, z: 27, headingDeg: 270 },
    { kind: 'arrow', x: -56, z: 0, headingDeg: 0 },
    { kind: 'arrow', x: 0, z: 0, headingDeg: 180 },
  ],
  posts: [],
  monument: null,
  bollards: [],
  furniture: [],
  trees: [],
  lamps: [],
  cars: [],
  hedges: [],
  buildings: [{ id: 'garageRooftop', x: 0, z: 0 }],
  treeLines: [],
  backdrops: [],
  groundCover: [],
  raised: [],
  shadow: { minXFt: WEST - 1.5, maxXFt: EAST + 1.5, minZFt: NORTH - 1.5, maxZFt: SOUTH + 1.5 },
  // 站在走道南邊往北看：車停在皮卡與樓梯間中間，後面是城市。
  titleShot: { turnDeg: -24, backFt: 21, heightFt: 4.2 },
  resultShot: {
    eyeFt: [-2, 6.6, -21],
    landscape: { carX: 0.3, carY: -0.24, fovDeg: 44 },
    // 直式的視角寬一點：後面 HOTEL 的招牌整塊在畫面裡。
    portrait: { carX: 0.08, carY: 0.21, fovDeg: 80 },
  },
  // 剛從樓下上來的、正要開下去的。
  litCars: [
    { x: 14, z: 26, lights: 'driving' },
    { x: -70, z: 26, lights: 'driving' },
  ],
  light: {
    // 比頂樓大一圈：算出來的光在邊緣 15 ft 之內淡掉。
    area: [WEST - 18, NORTH - 18, EAST + 18, SOUTH + 18],
    height: 28,
    brightness: 1.6,
    moon: 0.35,
    lampHaze: 0.35,
    reflectionAt: { x: -8, z: -27 },
  },
  hazeScale: 3,
  outdoors: false,
};
