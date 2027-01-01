// 3-3「死路」的基地（docs/web-rollout-plan.md §10）：晚上，老公寓的地下停車場。進出都是南邊那一道電動捲門，走道的盡頭是電梯間。
// 只剩最裡面、緊貼著牆的那一格：先把車頭往左鑽進斜線區，再倒進去。
import { hatching, stallLines, stripe } from './pieces';
import type { SitePlan } from './sitePlan';

/** 走道兩邊的車格從哪裡開始；牆的內側。 */
const AISLE_X = 9;
const WALL_X = 27;
/** 最裡面留給人調頭的斜線區，到這裡為止。 */
const TURNING_Z = -18.2;
/** 8.5 ft 一格，每兩格讓一根 2 ft 的柱子。 */
const LINES_Z = [-18, -16, -7.5, 1, 3, 11.5, 20, 22, 30.5, 39, 41, 49.5];

export const BASEMENT: SitePlan = {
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
    ...stallLines('eastWest', AISLE_X, WALL_X, LINES_Z),
    ...stallLines('eastWest', -AISLE_X, -WALL_X, LINES_Z),
    stripe([-WALL_X, TURNING_Z, -AISLE_X, TURNING_Z], 'yellow'),
    stripe([-AISLE_X, TURNING_Z, -AISLE_X, -30], 'yellow'),
    ...hatching([-WALL_X, -30, -AISLE_X, TURNING_Z], 'yellow'),
  ],
  marks: [{ kind: 'noParking', x: -18, z: -24, headingDeg: 270 }],
  posts: [],
  monument: null,
  bollards: [],
  furniture: [],
  trees: [],
  lamps: [],
  cars: [],
  hedges: [],
  buildings: [{ id: 'apartmentBasement', x: 0, z: 0 }],
  treeLines: [],
  backdrops: [],
  groundCover: [],
  raised: [],
  shadow: { minXFt: -29, maxXFt: 29, minZFt: -32, maxZFt: 66 },
  // 站在斜線區的角落，看剛停好的車與走道盡頭的電梯間。
  titleShot: { turnDeg: 161, backFt: 20, heightFt: 4.2 },
  resultShot: {
    eyeFt: [-8, 4.6, -27],
    landscape: { carX: 0.3, carY: -0.18, fovDeg: 45 },
    portrait: { carX: 0, carY: 0.26, fovDeg: 72 },
  },
  light: {
    area: [-WALL_X, -30, WALL_X, 62],
    height: 8,
    brightness: 1,
    reflectionAt: { x: 0, z: 4 },
    indoor: { openings: [], reflectionAt: { x: 0, z: 4 } },
  },
  outdoors: false,
};
