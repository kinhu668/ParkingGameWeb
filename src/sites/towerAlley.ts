// 5-6：市中心的單行小巷與機械停車塔。北 = −Z。兩邊的老店緊貼著 5.5 公尺寬的路，車往北單行，左轉進塔前面的空地，
// 直直開到鐵板上，門關起來，鐵板把車送上去；取車的時候塔裡的轉盤把車轉過來，車頭朝外開出去。停在這裡的是附近上班的人。
// 塔照真的「大型車」那一型（docs/web-japan-2-plan.md §4）；原點是鐵板的中心。尺寸是公尺換過來的。
import { mToFt } from '../core/units';
import { ROAD_LINE_FT } from './japanPieces';
import { stripe } from './pieces';
import type { SitePlan, WalkPlan } from './sitePlan';

/** 塔：正面的牆（門在這裡）、後牆與側牆的裡面。 */
export const [TOWER_DOOR, TOWER_BACK, TOWER_SIDE] = [3.92, -3.3, 3.05].map(mToFt) as [number, number, number];
/** 路的西緣、東緣；空地南北各多寬。 */
export const [LANE_W, LANE_E, NOTCH] = [8.12, 13.62, 4].map(mToFt) as [number, number, number];
/** 路邊的水泥側溝蓋多寬（一塊兩公尺長）；白線離路緣多遠。 */
const [LID, LID_LONG, LINE_IN] = [0.32, 2, 0.75].map(mToFt) as [number, number, number];

const CONCRETE_LID = 0x9b9a93;
const lids = (x: number, from: number, to: number): WalkPlan => ({ rect: [x, from, x + LID, to], jointZ: LID_LONG, color: CONCRETE_LID, flush: true });

export const TOWER_ALLEY: SitePlan = {
  street: null,
  japan: '汐見',
  curbs: [],
  blocks: [],
  beds: [],
  planters: [],
  walks: [
    { rect: [TOWER_DOOR, -NOTCH, LANE_W, NOTCH], jointX: 6.9, jointZ: 8.75, color: 0xb0ada4, flush: true },
    lids(LANE_W, -240, 240),
    lids(LANE_E - LID, -240, 240),
  ],
  ramps: [],
  warningTiles: [],
  cornerFills: [],
  gutters: [],
  inlets: [],
  stripes: [
    stripe([LANE_W + LINE_IN, -200, LANE_W + LINE_IN, -NOTCH], 'white', ROAD_LINE_FT),
    stripe([LANE_W + LINE_IN, NOTCH, LANE_W + LINE_IN, 240], 'white', ROAD_LINE_FT),
    stripe([LANE_E - LINE_IN, -200, LANE_E - LINE_IN, 240], 'white', ROAD_LINE_FT),
    stripe([LANE_W - 0.2, -NOTCH + 0.4, LANE_W - 0.2, NOTCH - 1.6], 'yellow', 0.4),
  ],
  spotOutlined: true,
  marks: [
    { kind: 'arrow', x: (LANE_W + LANE_E) / 2, z: mToFt(13), headingDeg: 0 },
    { kind: 'arrow', x: (LANE_W + LANE_E) / 2, z: mToFt(-14), headingDeg: 0 },
  ],
  posts: [],
  monument: null,
  bollards: [],
  furniture: [],
  trees: [],
  lamps: [],
  cars: [],
  hedges: [],
  buildings: [
    { id: 'parkingTower', x: 0, z: 0, facing: 'east' },
    { id: 'towerWest', x: LANE_W, z: 0, facing: 'east' },
    { id: 'towerEast', x: LANE_E, z: 0, facing: 'west' },
    { id: 'towerStreetside', x: 0, z: 0 },
    { id: 'towerSkyline', x: 0, z: 0 },
  ],
  treeLines: [],
  backdrops: [],
  groundCover: [],
  raised: [],
  shadow: { minXFt: -30, maxXFt: 60, minZFt: -60, maxZFt: 100 },
  resultShot: {
    // 路中間，正對著塔門。
    eyeFt: [37, 5, 3],
    landscape: { carX: 0.2, carY: 0, fovDeg: 40 },
    portrait: { carX: 0, carY: 0.28, fovDeg: 58 },
  },
  // 只有塔的門廳：牆板在牆的裡面 15 公分，範圍要蓋到它；上緣藏在外牆第一條水切的後面。
  // 南北剛好 20.5 ft：光的圖一格半呎，多出來的一格會落在牆裡，牆腳就黑了。
  light: {
    area: [TOWER_BACK - 0.45, -10.25, mToFt(3.62), 10.25],
    height: mToFt(7.465),
    brightness: 1.7,
    reflectionAt: { x: 36, z: 12 },
    indoor: {
      openings: [{ line: [mToFt(3.62), mToFt(-1.3), mToFt(3.62), mToFt(1.3)], out: [1, 0], sky: { base: 0, top: mToFt(1.85), strength: 2 }, wallFt: mToFt(0.3) }],
      reflectionAt: { x: 1, z: 0 },
      streetByDay: true,
    },
  },
  openHorizon: 'all',
  hazeScale: 2.5,
  lowView: [TOWER_BACK, -TOWER_SIDE, 4, TOWER_SIDE],
  towerSign: true,
  shade: { sky: 0.7, fill: { skyColor: 0xe2eaf2, groundColor: 0xa89c8a, intensity: 3.6 } },
  firstLook: { eye: [36, 13, 112], lookAt: [35, 12, 0], fovDeg: 42 },
};
