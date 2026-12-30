// 4-2「窄道出庫」的基地（docs/web-rollout-plan.md §11）：園藝中心的裝貨區。單行道，從東邊的大門進來、西邊 16 ft 的車道出去；
// 走道北邊的一大半被剛卸下來的一棧板一棧板的土佔掉。
import { signText } from '../level/environmentSigns';
import { CURB_FLUSH_FT, type CurbPoint } from '../props/curbs';
import { boundaryCars, stallLines, streetCar, stripe, throatCorner } from './pieces';
import type { SitePlan, StreetPlan } from './sitePlan';

/** 出去的車道 16 ft，只出不進。 */
const DRIVE = [-16, 0] as const;
const STREET: StreetPlan = { section: 'twoLane', side: 'west', curb: 66.5, driveways: [DRIVE] };
/** 街邊人行道的裡側。 */
const WALK_BACK_X = -60;
/** 走道 z −24…0；車格頭上的路緣；大門後面進來的路 z −20…−4，圍牆外的兩邊。 */
const AISLE_NORTH_Z = -24;
const STALL_HEAD_Z = 18;
const WEST_X = -22.5;
const EAST_X = 31.5;
const GATE = { x: 56, northZ: -20, southZ: -4 } as const;
const ROAD_END_X = 150;
/** 溫室前面的走道、花架底下的碎石地。 */
const YARD = { westX: -34, eastX: 60.4, frontZ: -24.45, gravelZ: -31, backZ: -76 } as const;
const GRAVEL = 0xb7a88c;

const flush = { height: CURB_FLUSH_FT };
const at = (x: number, z: number, radius?: number): CurbPoint => (radius === undefined ? { x, z } : { x, z, radius });

export const NURSERY: SitePlan = {
  street: STREET,
  blocks: [],
  curbs: [
    // 從街上沿著走道的北邊，繞過大門的門柱，沿著進來的路往東；中間降下來給手推車走。
    {
      paint: 'red',
      points: [
        { ...at(WALK_BACK_X, DRIVE[0]), ...flush },
        at(-57, DRIVE[0]),
        at(-28, DRIVE[0], 3),
        at(-28, AISLE_NORTH_Z, 3),
        at(34, AISLE_NORTH_Z),
        { ...at(38, AISLE_NORTH_Z), ...flush },
        { ...at(44, AISLE_NORTH_Z), ...flush },
        at(48, AISLE_NORTH_Z),
        at(GATE.x, AISLE_NORTH_Z, 1.9),
        at(GATE.x, GATE.northZ, 1.9),
        at(ROAD_END_X, GATE.northZ),
      ],
    },
    { paint: 'red', points: [at(ROAD_END_X, GATE.southZ), at(GATE.x, GATE.southZ, 1.9), at(GATE.x, 0, 1.9), at(EAST_X, 0, 3), at(EAST_X, 3.5)] },
    { paint: 'plain', points: [at(EAST_X, 3.5), at(EAST_X, STALL_HEAD_Z, 1.5), at(WEST_X, STALL_HEAD_Z, 1.5), at(WEST_X, 3.5)] },
    { paint: 'red', points: [at(WEST_X, 3.5), at(WEST_X, 0, 3), at(-57, 0), { ...at(WALK_BACK_X, 0), ...flush }] },
  ],
  beds: [
    // 車道北邊、店名牌的那一塊。
    [at(WALK_BACK_X, -56, 0), ...throatCorner(STREET, DRIVE[0], -1), at(-28, DRIVE[0], 3), at(-28, YARD.frontZ, 0), at(YARD.westX, YARD.frontZ, 0), at(YARD.westX, -56, 0)],
    // 車格的四周，一路到大門外面。
    [
      at(WALK_BACK_X, 32, 0),
      at(66, 32, 0),
      at(66, 8, 0),
      at(ROAD_END_X, 8, 0),
      at(ROAD_END_X, GATE.southZ, 0),
      at(GATE.x, GATE.southZ, 1.9),
      at(GATE.x, 0, 1.9),
      at(EAST_X, 0, 3),
      at(EAST_X, STALL_HEAD_Z, 1.5),
      at(WEST_X, STALL_HEAD_Z, 1.5),
      at(WEST_X, 0, 3),
      ...throatCorner(STREET, DRIVE[1], 1),
    ],
    [at(YARD.eastX, -56, 0), at(YARD.eastX, GATE.northZ, 0), at(ROAD_END_X, GATE.northZ, 0), at(ROAD_END_X, -56, 0)],
  ],
  planters: [],
  walks: [
    { rect: [YARD.westX, YARD.gravelZ, YARD.eastX, YARD.frontZ], jointX: 5 },
    // 大門門柱腳下。
    { rect: [GATE.x + 0.4, YARD.frontZ - 0.15, YARD.eastX, -21.9] },
    { rect: [57.9, -21.9, YARD.eastX, -20.4] },
    { rect: [YARD.westX, YARD.backZ, YARD.eastX, YARD.gravelZ], color: GRAVEL },
  ],
  ramps: [{ x: 41, z: YARD.frontZ, half: 3, flare: 4 }],
  warningTiles: [[38, YARD.frontZ - 3, 44, YARD.frontZ]],
  cornerFills: [
    { x: -28, z: AISLE_NORTH_Z, radius: 3, sideX: -1, sideZ: -1 },
    { x: GATE.x, z: AISLE_NORTH_Z, radius: 1.9, sideX: 1, sideZ: -1 },
    { x: GATE.x, z: GATE.northZ, radius: 1.9, sideX: 1, sideZ: -1, convex: true },
  ],
  gutters: [{ line: [52, -12, -24, -12], draining: true }],
  inlets: [{ x: -25.6, z: -12 }],
  stripes: [...stallLines('northSouth', 0, 17.9, [-13.5, -4.5, 4.5, 13.5, 22.5]), stripe([-55.6, -15, -55.6, -1], 'white', 1.5)],
  marks: [
    { kind: 'arrow', x: -18, z: -8, headingDeg: 270 },
    { kind: 'arrow', x: 32, z: -8, headingDeg: 270 },
  ],
  exitSign: { x: -37, z: -18.8 },
  posts: [
    { kind: 'stop', x: -57.8, z: -18.6, headingDeg: 90 },
    // 這個車道口只出不進：給街上的人看的，左右各一面。
    { kind: 'doNotEnter', x: -57.8, z: -21.4, headingDeg: 270 },
    { kind: 'doNotEnter', x: -57.8, z: 2.6, headingDeg: 270 },
  ],
  monument: {
    x: -47,
    z: -34,
    rows: [
      { text: signText('open_lot', 'DAPPLEFERN'), style: 'notice', y: 4.2, height: 1.35 },
      { text: signText('open_lot', 'NURSERY'), style: 'clubMinor', y: 2.9, height: 0.95 },
    ],
  },
  bollards: [],
  furniture: [],
  trees: [
    { x: -40, z: 10, crown: 14, height: 19 },
    { x: -48, z: -46, crown: 15, height: 22 },
    { x: 44, z: 14, crown: 13, height: 18 },
    { x: -46, z: 25, crown: 14, height: 20 },
    { x: 58, z: 24, crown: 14, height: 19 },
    { x: 84, z: 20, crown: 15, height: 21 },
    { x: 74, z: -36, crown: 14, height: 20 },
    { x: -38, z: 62, crown: 16, height: 24 },
    { x: 46, z: 64, crown: 16, height: 23 },
  ],
  lamps: [
    { x: -26.2, z: 7, headingDeg: 45 },
    { x: 35, z: 9, headingDeg: 315 },
  ],
  cars: [...boundaryCars(STREET, -42, 24, true), streetCar(STREET, 58, 'near', 'midsize', 0.15)],
  hedges: [
    { line: [-56, 4, -28, 4], step: 3.1, size: 2.5 },
    { line: [-56, -20, -36, -20], step: 3.1, size: 2.6 },
    { line: [-20, 21.5, 30, 21.5], step: 3.2, size: 2.7 },
    { line: [36, 4, 54, 4], step: 3.2, size: 2.6 },
    // 進來的路兩邊。
    { line: [60, 0, 146, 0], step: 3.6, size: 3 },
    { line: [64, -24, 146, -24], step: 3.6, size: 3 },
    { line: [-56.5, -52, -56.5, -24], step: 3.3, size: 2.7 },
    { line: [-56.5, 8, -56.5, 30], step: 3.4, size: 2.8 },
  ],
  buildings: [{ id: 'nurseryYard', x: 0, z: YARD.gravelZ }],
  treeLines: [
    { line: [-54, 66, 146, 66], count: 9, width: 24, height: 31 },
    { line: [-60, 92, 160, 92], count: 8, width: 28, height: 40 },
    { line: [160, -120, 160, 60], count: 8, width: 25, height: 33 },
    { line: [-60, -190, 160, -190], count: 9, width: 28, height: 44 },
    { line: [-134, -190, -134, 190], count: 13, width: 24, height: 32 },
  ],
  backdrops: [{ x: -160, z: -30, facingX: 1, facingZ: 0, width: 90, depth: 50, height: 18, wall: 0xb8a68a, accent: 0x365a52 }],
  groundCover: [
    [WALK_BACK_X, 32, 420, 420],
    [66, 8, 420, 32],
    [ROAD_END_X, -420, 420, GATE.northZ],
    [ROAD_END_X, GATE.southZ, 420, 8],
    [WALK_BACK_X, -420, YARD.westX, -56],
    [YARD.eastX, -420, ROAD_END_X, -56],
    [YARD.westX, -420, YARD.eastX, -150],
  ],
  raised: [
    [WALK_BACK_X, -56, -31, DRIVE[0]],
    [YARD.westX, YARD.backZ, 34, AISLE_NORTH_Z],
    [48, YARD.backZ, GATE.x, AISLE_NORTH_Z],
    [YARD.eastX, -56, ROAD_END_X, GATE.northZ],
    [34.5, 0, 53, 32],
    [58, GATE.southZ, ROAD_END_X, 8],
    [WEST_X, STALL_HEAD_Z, 34.5, 32],
    [WALK_BACK_X, 0, -25.5, 32],
  ],
  shadow: { minXFt: -90, maxXFt: 92, minZFt: -70, maxZFt: 60 },
  // 車道口中間往回看：花店的溫室、大門與載樹的車。
  resultShot: {
    eyeFt: [-69, 6, -3],
    landscape: { carX: 0.3, carY: -0.3, fovDeg: 38 },
    portrait: { carX: 0, carY: 0.34, fovDeg: 62 },
  },
};
