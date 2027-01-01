// 5-1：看得見富士山的便利商店。北 = −Z。店在北邊，停車場在店前，車頭朝店停；南邊是雙向兩線的縣道，靠左走。
// 車從西邊的開口進來，停好之後走東邊的開口出去。停在這裡的是開車路過、去店裡買早餐的人；送貨的卡車停在店的東側卸貨。
import type { SitePlan } from './sitePlan';
import { CURB_FLUSH_FT, type CurbPoint } from './curbPath';
import { DIP_FT, ROAD_LINE_FT, dashes, low, mouthWings, streetCurb, uLine } from './japanPieces';
import { at, stripe } from './pieces';

/** 兩個車道開口（7.9 公尺寬）、停車場的東西兩邊、北邊。 */
const [W0, W1] = [-44, -18] as const;
const [E0, E1] = [40, 66] as const;
const [LOT_W, LOT_E, YARD] = [-50, 70, -26] as const;
/** 植栽帶、人行道後緣、北側路緣；對面的路緣。 */
const [BED, WALK, CURB, FAR_CURB] = [41, 44, 52.2, 78.44] as const;
/** 店與店前走道的東西兩端；走道最北邊。 */
const [STORE_W, STORE_E, STORE_N] = [-22, 38.7, -46] as const;
/** 車格的線：無障礙的那一格（10.8 到 22.3）3.5 公尺寬，兩邊是單線。 */
const LINES = [-22, -13.8, -5.6, 2.6, 10.8, 22.3, 30.5, 38.7] as const;
const [NEAR, HEAD] = [16.4, 1.2] as const;
/** 每一格兩塊車輪擋的中間。 */
const STALLS = [-17.9, -9.7, -1.5, 6.7, 16.55, 26.4, 34.6] as const;
/** 街的路緣帶 35 公分的側溝。 */
const GUTTER = 1.15;

/** 植栽帶在車道開口的那一角：貼著人行道的地方與地面齊平，往裡 1.4 ft 升到標準高。 */
const mouthEnd = (x: number): CurbPoint => ({ x, z: WALK, radius: 0, height: CURB_FLUSH_FT });
const mouthTop = (x: number): CurbPoint => at(x, WALK - 1.4);

const WEST_EDGE = [mouthTop(W0), at(W0, BED, 1.2), at(LOT_W, BED, 2.5), at(LOT_W, YARD, 2.5), at(STORE_W, YARD, 0)];
const EAST_EDGE = [at(STORE_E, YARD, 0), at(LOT_E, YARD, 2.5), at(LOT_E, BED, 2.5), at(E1, BED, 1.2), mouthTop(E1)];
const MIDDLE = [mouthTop(E0), at(E0, BED, 1.2), at(W1, BED, 1.2), mouthTop(W1)];

export const KONBINI: SitePlan = {
  street: null,
  japan: '日の出',
  curbs: [
    ...streetCurb('x', CURB, -1, GUTTER, [
      at(W0 - DIP_FT, CURB), low(W0, CURB), low(W1, CURB), at(W1 + DIP_FT, CURB),
      at(E0 - DIP_FT, CURB), low(E0, CURB), low(E1, CURB), at(E1 + DIP_FT, CURB),
    ]),
    ...streetCurb('x', FAR_CURB, 1, GUTTER),
    {
      paint: 'plain',
      points: [
        low(W0, WALK), ...WEST_EDGE,
        at(STORE_W, 0, 0.45), at(13.5, 0), low(16, 0), low(20.5, 0), at(23, 0), at(STORE_E, 0, 0.45),
        ...EAST_EDGE, low(E1, WALK),
      ],
    },
    { paint: 'plain', points: [low(E0, WALK), ...MIDDLE, low(W1, WALK)] },
  ],
  blocks: [],
  beds: [
    [mouthEnd(W0), ...WEST_EDGE, at(STORE_W, YARD - 4, 0), at(LOT_W - 4, YARD - 4, 0), at(LOT_W - 4, WALK, 0), at(W0 - DIP_FT, WALK)],
    [...EAST_EDGE, mouthEnd(E1), at(E1 + DIP_FT, WALK), at(LOT_E + 4, WALK, 0), at(LOT_E + 4, YARD - 4, 0), at(STORE_E, YARD - 4, 0)],
    [mouthEnd(E0), ...MIDDLE, mouthEnd(W1), at(W1 + DIP_FT, WALK), at(E0 - DIP_FT, WALK)],
  ],
  planters: [],
  walks: [
    ...[[-420, W0 - DIP_FT], [W1 + DIP_FT, E0 - DIP_FT], [E1 + DIP_FT, 420]].map(([x0 = 0, x1 = 0]) => ({ rect: [x0, WALK, x1, CURB - 0.45] as const, jointX: 9.84 })),
    ...([[W0, W1], [E0, E1]] as const).flatMap((mouth) => [
      ...mouthWings('x', mouth, WALK, CURB),
      { rect: [mouth[0], WALK, mouth[1], CURB - 0.45] as const, jointX: 6.5, flush: true as const },
    ]),
    // 店前的走道：無障礙車格前面斜下來，跟路緣一起降到地面。
    { rect: [STORE_W + 0.45, YARD, STORE_E - 0.45, -0.45], jointX: 6.56 },
    { rect: [STORE_W, STORE_N, STORE_E, YARD] },
    { rect: [-420, FAR_CURB + 0.45, 420, 84], jointX: 9.84 },
  ],
  ramps: [{ x: 18.25, z: 0, half: 2.25, run: 3.6, flare: 2.5 }],
  warningTiles: [],
  cornerFills: [],
  gutters: [],
  inlets: [-118, -58, 11, 78, 138].flatMap((x) => [{ x, z: CURB + GUTTER / 2, depth: GUTTER }, { x, z: FAR_CURB - GUTTER / 2, depth: GUTTER }]),
  stripes: [
    ...[LINES[0] + 0.4, LINES[4], LINES[5], LINES[7] - 0.4].map((x) => stripe([x, NEAR, x, HEAD])),
    stripe([-420, 54.66, W0 - 1, 54.66], 'white', ROAD_LINE_FT),
    stripe([W1 + 1, 54.66, E0 - 1, 54.66], 'white', ROAD_LINE_FT),
    stripe([E1 + 1, 54.66, 420, 54.66], 'white', ROAD_LINE_FT),
    stripe([-420, 75.98, 420, 75.98], 'white', ROAD_LINE_FT),
    ...dashes((from, to) => [from, 65.32, to, 65.32], -418, 418),
  ],
  curvedLines: [LINES[1], LINES[2], LINES[3], LINES[6]].map((x) => uLine(x, NEAR, HEAD)),
  spotOutlined: true,
  marks: [{ kind: 'access', x: 16.55, z: 9.5, headingDeg: 0 }],
  posts: [],
  monument: null,
  bollards: [],
  furniture: [],
  trees: [],
  lamps: [],
  cars: [],
  hedges: [{ line: [W1 + 2.2, 42.7, E0 - 2.2, 42.7], step: 1.2, size: 2.4 }],
  buildings: [
    { id: 'hinodeMart', x: 8.35, z: -8 },
    { id: 'hinodeRoadside', x: 0, z: 0 },
    { id: 'teaFields', x: 0, z: 0 },
    { id: 'fujiView', x: 0, z: 0 },
  ],
  treeLines: [],
  backdrops: [],
  groundCover: [
    [-420, -400, LOT_W - 4, WALK],
    [LOT_E + 4, -400, 420, WALK],
    [LOT_W - 4, -400, LOT_E + 4, STORE_N],
    [LOT_W - 4, STORE_N, STORE_W, YARD - 4],
    [STORE_E, STORE_N, LOT_E + 4, YARD - 4],
    [-420, 84, 420, 400],
  ],
  raised: [],
  shadow: { minXFt: -100, maxXFt: 100, minZFt: -50, maxZFt: 84 },
  titleShot: { turnDeg: -55, backFt: 22, heightFt: 4.2 },
  resultShot: {
    eyeFt: [4, 14.5, 46],
    landscape: { carX: -0.09, carY: -0.5, fovDeg: 44 },
    portrait: { carX: -0.1, carY: 0, fovDeg: 67 },
  },
  hazeScale: 3,
  openHorizon: 'all',
  firstLook: { eye: [7, 9, 100], lookAt: [9, 15.5, 0], fovDeg: 28 },
  wheelStops: STALLS.flatMap((x) => [-2.05, 2.05].map((side) => ({ x: x + side, z: 2.75, headingDeg: 0 }))),
};
