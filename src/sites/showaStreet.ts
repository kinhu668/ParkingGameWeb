// 5-3：昭和 30 年代的商店街。北 = −Z。6 公尺寬的街，沒有人行道，兩邊的水溝蓋上也能開；店面緊貼著街。
// 豆腐店的送貨車從東邊開進來，倒進店旁邊自家的車位（2.4 公尺寬、三面有牆）；三輪貨車停在路邊給蔬果店卸貨。
import type { SitePlan } from './sitePlan';
import { stripe } from './pieces';

/** 車位的半寬、柵欄；街兩邊的白線；水溝蓋的中心線。 */
const [SLOT, FENCE] = [3.94, -28] as const;
const [EDGE, DRAIN] = [7.6, 9] as const;
/** 車位前面那一段換成鐵格子蓋。 */
const GRATES = SLOT + 0.56;

export const SHOWA_STREET: SitePlan = {
  street: null,
  japan: '夕陽',
  curbs: [],
  blocks: [],
  beds: [],
  planters: [],
  walks: [{ rect: [-SLOT, FENCE, SLOT, -DRAIN - 0.72], jointZ: 9.1, flush: true }],
  ramps: [],
  warningTiles: [],
  cornerFills: [],
  gutters: [],
  inlets: [-3, 0, 3].map((x) => ({ x, z: -DRAIN, depth: 1.35 })),
  stripes: [
    stripe([-420, -EDGE, -SLOT - 1, -EDGE], 'white', 0.4),
    stripe([SLOT + 1, -EDGE, 420, -EDGE], 'white', 0.4),
    stripe([-420, EDGE, 420, EDGE], 'white', 0.4),
  ],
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
    { id: 'showaNorth', x: 0, z: -10.2 },
    { id: 'showaSouth', x: 0, z: 10.2, facing: 'north' },
    { id: 'showaStreetside', x: 0, z: 0 },
  ],
  treeLines: [],
  backdrops: [],
  groundCover: [],
  raised: [],
  shadow: { minXFt: -90, maxXFt: 100, minZFt: -34, maxZFt: 34 },
  titleShot: { turnDeg: -24, backFt: 20, heightFt: 4.2 },
  resultShot: {
    eyeFt: [3, 5.2, 8.6],
    landscape: { carX: 0.42, carY: -0.3, fovDeg: 54 },
    portrait: { carX: 0, carY: 0.2, fovDeg: 62 },
  },
  openHorizon: 'all',
  hazeScale: 2,
  afterglow: true,
  // 夕陽快下山了：店裡的燈、鈴蘭燈剛點亮，加在天光上面。
  light: { area: [-120, -34, 130, 34], height: 30, brightness: 0.5, reflectionAt: { x: 10, z: 0 } },
  firstLook: { eye: [100, 9, 2.5], lookAt: [-60, 15, -1], fovDeg: 25 },
  gutterLids: [
    { line: [-420, DRAIN, 420, DRAIN] },
    { line: [-420, -DRAIN, -GRATES, -DRAIN] },
    { line: [GRATES, -DRAIN, 420, -DRAIN] },
  ],
};
