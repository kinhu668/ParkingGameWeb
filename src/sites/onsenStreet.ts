// 5-5：下雪的溫泉街。北 = −Z。河的西岸是街，雪剷到兩邊，中間剩 3.65 公尺；過一座老石橋是旅館的前庭。
// 車由南邊開進來，右轉過橋，在前庭開過頭再倒進車格，車頭朝外；停在這裡的是住這間旅館的客人。橋再往北是徒步街，用雪堆擋住。
// 尺寸是公尺換過來的（docs/web-japan-2-plan.md §2）。
import { mToFt } from '../core/units';
import { stripe } from './pieces';
import type { RectFt, SitePlan } from './sitePlan';

/** 西岸的店面、旅館的正面；河的兩岸。 */
export const [ONSEN_SHOPS, ONSEN_INN, ONSEN_BANK] = [-5.2, 22.6, 11.4].map(mToFt) as [number, number, number];
/** 算光的範圍：再過去的店與燈自己亮著。 */
export const ONSEN_LIT: RectFt = [-46, -72, 92, 127];
/** 三個車格的線（2.5 公尺一格）、車格的前緣與後緣。 */
const STALLS = [12.5, 15, 17.5, 20].map(mToFt);
const [LINE, BACK] = [3.4, 8.37].map(mToFt) as [number, number];

export const ONSEN_STREET: SitePlan = {
  street: null,
  japan: '雪代',
  curbs: [],
  blocks: [],
  beds: [],
  planters: [],
  walks: [],
  ramps: [],
  warningTiles: [],
  cornerFills: [],
  gutters: [],
  inlets: [],
  stripes: [
    ...STALLS.map((x) => stripe([x, LINE, x, BACK], 'white', 0.33)),
    stripe([(STALLS[0] ?? 0) - 0.16, BACK, (STALLS[3] ?? 0) + 0.16, BACK], 'white', 0.33),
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
    { id: 'onsenShops', x: ONSEN_SHOPS, z: 0, facing: 'east' },
    { id: 'onsenInn', x: ONSEN_INN, z: 0, facing: 'west' },
    { id: 'onsenBridge', x: 0, z: 0 },
    { id: 'onsenStreetside', x: 0, z: 0 },
    { id: 'onsenEast', x: 0, z: 0 },
    { id: 'onsenHills', x: 0, z: 0 },
  ],
  treeLines: [],
  backdrops: [],
  groundCover: [],
  raised: [],
  shadow: { minXFt: -40, maxXFt: 90, minZFt: -70, maxZFt: 100 },
  titleShot: { turnDeg: -18, backFt: 20, heightFt: 5 },
  resultShot: {
    // 前庭的北邊：左邊是旅館的玄關，車頭朝著鏡頭，後面是河。
    eyeFt: [50, 6.2, -20],
    landscape: { carX: 0.1, carY: -0.1, fovDeg: 48 },
    portrait: { carX: 0, carY: 0.28, fovDeg: 66 },
  },
  openHorizon: 'all',
  hazeScale: 1.6,
  light: { area: ONSEN_LIT, height: 34, brightness: 1.5, reflectionAt: { x: 56, z: 3.3 } },
  river: { x0: 0, x1: ONSEN_BANK, dropFt: 7 },
  snow: {
    road: [-4.7, -7.4, -0.25, 90].map(mToFt) as [number, number, number, number],
    pipe: { x: mToFt(-2.675), north: mToFt(-6), south: mToFt(62) },
    bridge: { x0: 0, x1: ONSEN_BANK, half: mToFt(1.65), mouths: [mToFt(1.55), mToFt(1.05)] },
    yard: [11.65, -7.4, 22.6, 8.5].map(mToFt) as [number, number, number, number],
    swept: [STALLS[1] ?? 0, LINE, STALLS[2] ?? 0, BACK],
    turns: [
      // 街 → 橋；橋 → 前庭的北邊；倒進中間與最外面的車格。
      { at: [6.3, 9], radius: 9, toward: [-1, -1] },
      { at: [17.2, -4.9], radius: 5.1, toward: [1, 1] },
      { at: [21.45, 2.4], radius: 5.2, toward: [-1, -1] },
      { at: [19.6, 1.2], radius: 6.4, toward: [-1, -1] },
    ].map(({ at: [x, z], radius, toward }) => ({ at: [mToFt(x ?? 0), mToFt(z ?? 0)], radius: mToFt(radius), toward: toward as [1 | -1, 1 | -1] })),
  },
  steam: [
    // 溫泉水流進河裡；足湯的池子。
    { rect: [3, -150, ONSEN_BANK - 3, 150], heightFt: -7, puffs: 44, sizeFt: 9, riseFt: 9, strength: 0.2 },
    { rect: [-28, -6, -24.7, 14.5], heightFt: 1.2, puffs: 14, sizeFt: 3.2, riseFt: 6, strength: 0.34 },
    // 溫泉饅頭店的蒸籠。
    { rect: [-18, 103.5, -16.6, 110], heightFt: 5, puffs: 6, sizeFt: 2, riseFt: 4, strength: 0.3 },
  ],
  firstLook: { eye: [-9, 13, 112], lookAt: [-1, 9, 0], fovDeg: 46 },
};
