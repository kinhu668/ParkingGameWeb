// 5-2：櫻花河岸。北 = −Z。一條往北的單行道：西邊是路邊的計時車格（標誌允許，路緣不漆）、人行道與一排小店，
// 東邊是種櫻花的人行道，欄杆外面往下 2.4 公尺是河。車由南邊開進來，往北開走；停在這裡的是來逛店、賞花的人（限時 60 分）。
import type { SitePlan } from './sitePlan';
import { ROAD_LINE_FT, streetCurb } from './japanPieces';
import { stripe } from './pieces';

/** 車格的中心線、一格多長；行車道的東邊線；兩側的路緣。 */
const [BAY_X, BAY] = [-9.84, 16.4] as const;
const [WEST_CURB, LANE_E, EAST_CURB] = [-13.9, 6.56, 7.4] as const;
/** 店面的牆、河邊護岸的後緣。 */
const [SHOPS, BANK] = [-23.7, 14.1] as const;
/** 車格的外緣。側溝比它窄，線才畫在柏油上。 */
const [BAY_W, BAY_E, GUTTER] = [BAY_X - 3.28, BAY_X + 3.28, 0.56] as const;
/** 十一格：車在正中間那一格的南邊起步。 */
const BAYS = [-5.5 * BAY, 5.5 * BAY] as const;
/** 人行道的磚：店面那一側淺色，河邊紅褐色。 */
const [PALE, BRICK] = [0xc9bba4, 0xb0907c] as const;

export const RIVERSIDE: SitePlan = {
  street: null,
  japan: '桜川',
  curbs: [...streetCurb('z', WEST_CURB, 1, GUTTER), ...streetCurb('z', EAST_CURB, -1, GUTTER)],
  blocks: [],
  beds: [],
  planters: [],
  walks: [
    { rect: [SHOPS, -420, WEST_CURB - 0.45, 420], color: PALE },
    { rect: [EAST_CURB + 0.45, -420, BANK, 420], color: BRICK },
  ],
  pavers: true,
  ramps: [],
  warningTiles: [],
  cornerFills: [],
  gutters: [],
  inlets: [],
  stripes: [
    ...Array.from({ length: 12 }, (_, index) => BAYS[0] + index * BAY).map((z) => stripe([BAY_W, z, BAY_E, z], 'white', 0.4)),
    ...[BAY_W, BAY_E].map((x) => stripe([x, BAYS[0], x, BAYS[1]], 'white', 0.4)),
    stripe([LANE_E, -420, LANE_E, 420], 'white', ROAD_LINE_FT),
  ],
  spotOutlined: true,
  marks: [],
  posts: [],
  monument: null,
  bollards: [],
  furniture: [],
  trees: [],
  lamps: [],
  cars: [],
  hedges: [],
  buildings: [
    { id: 'riverShops', x: SHOPS, z: 0, facing: 'east' },
    { id: 'riverStreet', x: 0, z: 0 },
    { id: 'cherryTrees', x: 0, z: 0 },
    { id: 'riverBanks', x: 0, z: 0 },
  ],
  treeLines: [],
  backdrops: [],
  groundCover: [],
  raised: [],
  shadow: { minXFt: -40, maxXFt: 62, minZFt: -96, maxZFt: 100 },
  titleShot: { turnDeg: 172, backFt: 20, heightFt: 4.2 },
  resultShot: {
    // 書店門口：車子後面是整排的櫻花與河。
    eyeFt: [-22.2, 5, 13.2],
    landscape: { carX: 0.12, carY: -0.34, fovDeg: 50 },
    portrait: { carX: -0.06, carY: 0.28, fovDeg: 78 },
  },
  openHorizon: 'all',
  shade: { sky: 0.45, fill: { skyColor: 0xf2dcd6, groundColor: 0x6e5c52, intensity: 0.75 } },
  river: { x0: 14.6, x1: 56, dropFt: 8.4 },
  petals: { area: [SHOPS + 1, -120, 60, 110], along: [SHOPS, WEST_CURB, EAST_CURB, BANK] },
  firstLook: { eye: [1.5, 6, 98], lookAt: [-1.5, 10, -40], fovDeg: 30 },
};
