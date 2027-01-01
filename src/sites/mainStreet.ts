// 2-1「斜著停」的基地（docs/web-rollout-plan.md §9.1）：郵局前的大街。路緣到路緣 64 ft：兩側 45° 的斜角車格、兩個 13 ft 的車道。
// 路口的人行道往外凸，把車格包在後面，過馬路只要走 26 ft，中間還有一塊安全島。南側是北側轉 180°。
import { at, stripe } from './pieces';
import {
  CURB_BACK_FT,
  type BlockPlan,
  type CurbRun,
  type FurnitureItem,
  type HedgePlan,
  type LineFt,
  type PointFt,
  type RampPlan,
  type RectFt,
  type SitePlan,
  type SiteTree,
  type StripePlan,
} from './sitePlan';
import { centerLines, crossStreetLines, crosswalk, farBlock } from './streetPieces';

/** 路緣、車道的外緣、店面的正面、橫街的路緣（北側是負的）。 */
const CURB_Z = 32;
const LANE_Z = 13;
const FACE_Z = 44;
const CORNER_X = 120;
/** 45° 的車格 9 ft 寬、線畫 27 ft：沿著路緣一格 12.7 ft、深 19.1 ft。 */
const PITCH = 9 * Math.SQRT2;
const DEPTH = 27 * Math.SQRT1_2;
/** 北側由西往東：三格限停 15 分鐘的、無障礙車格與它的 8 ft 通道、六格投幣的。 */
const WEST_X = -80;
const ACCESS_X = WEST_X + 3 * PITCH;
const AISLE_X = ACCESS_X + PITCH;
const METERED_X = AISLE_X + 8 * Math.SQRT2;
const EAST_X = METERED_X + 6 * PITCH;
/** 通道頂端的坡道。 */
const RAMP_X = (AISLE_X + METERED_X) / 2;

/** 轉 180°：北側的東西搬到南側。 */
const across = <T extends PointFt>(point: T): T => ({ ...point, x: -point.x, z: -point.z });
const acrossRect = ([x0, z0, x1, z1]: RectFt): RectFt => [-x1, -z1, -x0, -z0];
const acrossLine = <T extends { readonly line: LineFt }>(item: T): T => ({ ...item, line: [-item.line[0], -item.line[1], -item.line[2], -item.line[3]] });
const acrossItem = (item: FurnitureItem): FurnitureItem => ({ ...across(item), headingDeg: (item.headingDeg + 180) % 360 });

/** 車格的頭，兩端連圓角一起：再過去才是路口外凸的紅線。 */
const HEAD_WEST = [at(WEST_X + 4, 4 - CURB_Z), at(WEST_X, -CURB_Z, 2.1)] as const;
const HEAD_EAST = [at(EAST_X, -CURB_Z, 6), at(EAST_X + 2, 2 - CURB_Z)] as const;

/** 北側的路緣，由西往東：西邊的路口、斜著收進來、車格的頭（stalls）、再斜出去到東邊的路口。 */
const curbsAround = (stalls: readonly CurbRun[]): CurbRun[] => [
  { paint: 'plain', points: [at(-CORNER_X, -420), at(-CORNER_X, -30)] },
  {
    paint: 'red',
    points: [
      at(-CORNER_X, -30),
      at(-CORNER_X, -LANE_Z, 12),
      at(WEST_X + CURB_Z - LANE_Z, -LANE_Z, 3),
      HEAD_WEST[0],
    ],
  },
  ...stalls,
  {
    paint: 'red',
    points: [
      HEAD_EAST[1],
      at(EAST_X + CURB_Z - LANE_Z, -LANE_Z, 3),
      at(CORNER_X, -LANE_Z, 12),
      at(CORNER_X, -30),
    ],
  },
  { paint: 'plain', points: [at(CORNER_X, -30), at(CORNER_X, -420)] },
];
/** 人行道鋪進店面底下 3 ft（門與櫥窗退在正面後面）。 */
const BACK = [
  { x: CORNER_X - 15, z: -420 },
  { x: CORNER_X - 15, z: -FACE_Z - 3.2 },
  { x: 15 - CORNER_X, z: -FACE_Z - 3.2 },
  { x: 15 - CORNER_X, z: -420 },
];

/** 安全島，行人穿越道從中間穿過去：外側一小塊圓頭、內側一長條。 */
const refuge = (side: 1 | -1, inner: number): BlockPlan[] => {
  const turned = (points: readonly ReturnType<typeof at>[]): CurbRun => ({ paint: 'red', points: side === -1 ? points : points.map(across) });
  return [
    { curbs: [turned([at(-116, 0), at(-116, -3, 0.5), at(-119, -3, 2.4), at(-119, 3, 2.4), at(-116, 3, 0.5), at(-116, 0)])] },
    { curbs: [turned([at(-90, 3), at(-inner, 3, 2.9), at(-inner, -3, 2.9), at(-106, -3, 0.5), at(-106, 3, 0.5), at(-90, 3)])] },
  ];
};

/** 路口轉角的坡道，與島中間的缺口（兩邊直接是路緣，沒有斜翼）。 */
const CORNER_RAMPS: readonly RampPlan[] = [-111, 111].map((x) => ({ x, z: -LANE_Z - 1.85 - CURB_BACK_FT, half: 2.5 }));
const CUTS: readonly RampPlan[] = [-111, 111].map((x) => ({ x, z: -3.2, half: 4.9, flare: 0 }));

/** 花圃裡的排前面：低畫質只種前幾棵與人行道上的。 */
const NORTH_TREES: readonly SiteTree[] = [
  { x: -88, z: -23, crown: 14, height: 18.6 },
  { x: 92, z: -23, crown: 13.6, height: 18 },
  { x: -52, z: -36, crown: 12.8, height: 17, pit: true },
  { x: 2, z: -36, crown: 12.4, height: 16.4, pit: true },
  { x: 38, z: -36, crown: 13, height: 17.4, pit: true },
];
const NORTH_LAMPS = [
  { x: -71, z: -34.6, headingDeg: 180 },
  { x: 20, z: -34.6, headingDeg: 180 },
];

/** 路口外凸的花圃裡。 */
const NORTH_HEDGES: readonly HedgePlan[] = [
  { line: [-96, -27, -86, -27], step: 2.6, size: 2.3 },
  { line: [-96, -19, -76, -19], step: 2.6, size: 2.2 },
  { line: [68, -27, 96, -27], step: 2.6, size: 2.3 },
  { line: [80, -19, 96, -19], step: 2.6, size: 2.2 },
];

/** 45° 的車格線：從路緣上的 x 斜到車道邊。 */
const stallLine = (x: number, color: StripePlan['color'] = 'white'): StripePlan => stripe([x, -CURB_Z, x + DEPTH, DEPTH - CURB_Z], color);
const steps = (count: number): number[] => Array.from({ length: count }, (_, step) => step);
/** 車格的中線離路緣 out ft（垂直於路緣）的地方。 */
const inStall = (x: number, out: number): PointFt => ({ x: x + out, z: out - CURB_Z });

const NORTH_RAISED: readonly RectFt[] = [
  [-CORNER_X, -FACE_Z - 3, CORNER_X, -CURB_Z],
  [-CORNER_X, -CURB_Z, -108, -25],
  [-108, -CURB_Z, WEST_X, -LANE_Z],
  [EAST_X + DEPTH + 1.3, -CURB_Z, 108, -LANE_Z],
  [108, -CURB_Z, CORNER_X, -25],
];

const FAR_NORTH = [
  // 橫街裡面，接在街角的店後面。
  { x: 15 - CORNER_X, z: -146, facingX: -1, facingZ: 0, width: 92, depth: 44, height: 24, wall: 0xb3a48c, accent: 0x3b4650 },
  { x: CORNER_X - 15, z: -146, facingX: 1, facingZ: 0, width: 92, depth: 44, height: 26, wall: 0xa3745a, accent: 0x35584f },
  // 路口對面的樓：面向橫街的一面最大。
  { x: -172, z: -92, facingX: 1, facingZ: 0, width: 92, depth: 70, height: 26, wall: 0xa87b5e, accent: 0x35584f },
  { x: -300, z: -46, facingX: 0, facingZ: 1, width: 108, depth: 60, height: 22, wall: 0xc4b595, accent: 0x7d3a2f },
  { x: 172, z: -88, facingX: -1, facingZ: 0, width: 84, depth: 70, height: 22, wall: 0xb9ad98, accent: 0x2f4a63 },
  { x: 300, z: -46, facingX: 0, facingZ: 1, width: 108, depth: 60, height: 28, wall: 0x9d6b52, accent: 0x3b4650 },
];

export const MAIN_STREET: SitePlan = {
  street: null,
  curbs: [],
  blocks: [
    {
      curbs: curbsAround([
        { paint: 'green', points: [...HEAD_WEST, at(ACCESS_X, -CURB_Z)] },
        { paint: 'blue', points: [at(ACCESS_X, -CURB_Z), at(RAMP_X - 2.5, -CURB_Z)] },
        { paint: 'plain', points: [at(RAMP_X - 2.5, -CURB_Z), ...HEAD_EAST] },
      ]),
      back: BACK,
    },
    {
      curbs: curbsAround([{ paint: 'plain', points: [...HEAD_WEST, ...HEAD_EAST] }]).map(({ paint, points }) => ({ paint, points: points.map(across) })),
      back: BACK.map(across),
    },
    ...refuge(-1, 72),
    ...refuge(1, 70),
    farBlock(-CORNER_X, -CURB_Z),
    farBlock(-CORNER_X, CURB_Z),
    farBlock(CORNER_X, -CURB_Z),
    farBlock(CORNER_X, CURB_Z),
  ],
  beds: [],
  planters: [
    [at(-99, -29.5, 1), at(-99, -16.5, 1), at(WEST_X + 9, -16.5, 2), at(WEST_X - 3.5, -29.5, 1)],
    [at(EAST_X + 5, -29.5, 2), at(EAST_X + 17.5, -16.5, 1), at(99, -16.5, 1), at(99, -29.5, 1)],
  ].flatMap((bed) => [bed, bed.map(across)]),
  walks: [],
  ramps: [
    ...CORNER_RAMPS,
    ...CORNER_RAMPS.map((ramp): RampPlan => ({ ...across(ramp), up: 'south' })),
    { x: RAMP_X, z: -CURB_Z - CURB_BACK_FT, half: 2.5 },
    ...CUTS,
  ],
  warningTiles: [
    ...CORNER_RAMPS.flatMap(({ x, z }) => [[x - 2.5, z - 3, x + 2.5, z] as const, acrossRect([x - 2.5, z - 3, x + 2.5, z])]),
    [RAMP_X - 2.5, -CURB_Z - CURB_BACK_FT - 3, RAMP_X + 2.5, -CURB_Z - CURB_BACK_FT],
    ...CUTS.flatMap(({ x }) => [[x - 5, -3.2, x + 5, -1.2] as const, [x - 5, 1.2, x + 5, 3.2] as const]),
  ],
  cornerFills: [],
  gutters: [],
  inlets: [WEST_X + 7.4, EAST_X - 4.6].flatMap((x) => [{ x, z: -CURB_Z + 0.85, depth: 1.6 }, { x: -x, z: CURB_Z - 0.85, depth: 1.6 }]),
  stripes: [
    // 兩頭的車格，外側就是外凸的路緣，不畫線。
    ...steps(2).map((stall) => stallLine(WEST_X + PITCH * (stall + 1))),
    stallLine(ACCESS_X, 'blue'),
    stallLine(AISLE_X, 'blue'),
    stallLine(METERED_X, 'blue'),
    // 通道的斜線：順著街，跟車格差 45°；停在地面字前面。
    ...steps(5).map((line) => stripe([AISLE_X + 3 * line + 1.6, 1.6 + 3 * line - CURB_Z, METERED_X + 3 * line + 1.6, 1.6 + 3 * line - CURB_Z], 'blue')),
    ...steps(5).map((stall) => stallLine(METERED_X + PITCH * (stall + 1))),
    ...steps(10).map((stall) => acrossLine(stallLine(EAST_X - PITCH * (stall + 1)))),
    ...centerLines(-70, 68),
    ...[-CORNER_X, CORNER_X].flatMap((corner) => crossStreetLines(corner, [-CURB_Z, CURB_Z])),
    ...[-116, 106].flatMap((x) => crosswalk(x, x + 10, [-9, -5, 5, 9])),
    // 停止線：離穿越道 4 ft 多。
    stripe([-101, -LANE_Z + 0.6, -101, -3.6], 'white', 1.5),
    stripe([101, 3.6, 101, LANE_Z - 0.6], 'white', 1.5),
  ],
  marks: [
    { kind: 'access', ...inStall(ACCESS_X + PITCH / 2, 13), headingDeg: 315 },
    { kind: 'noParking', ...inStall((AISLE_X + METERED_X) / 2, 16.4), headingDeg: 315 },
  ],
  posts: [
    { kind: 'stop', x: -102, z: -LANE_Z - 2.4, headingDeg: 90 },
    { kind: 'stop', x: 102, z: LANE_Z + 2.4, headingDeg: 270 },
    { kind: 'vanAccess', x: ACCESS_X + PITCH / 2 - 1.6, z: -CURB_Z - 1.8, headingDeg: 135 },
  ],
  monument: null,
  bollards: [],
  furniture: [
    ...steps(6).map((stall): FurnitureItem => ({ kind: 'meter', x: METERED_X + PITCH * (stall + 0.5), z: -CURB_Z - 1.4, headingDeg: 0 })),
    ...steps(10).map((stall): FurnitureItem => ({ kind: 'meter', x: PITCH * (stall + 0.5) - EAST_X, z: CURB_Z + 1.4, headingDeg: 180 })),
    { kind: 'hydrant', x: -91, z: -LANE_Z - 2, headingDeg: 180 },
    ...[-84, -80.6].map((x): FurnitureItem => ({ kind: 'mailbox', x, z: -CURB_Z - 2.6, headingDeg: 180 })),
    ...[-60, -20].map((x): FurnitureItem => ({ kind: 'bench', x, z: -42.2, headingDeg: 180 })),
    ...[{ x: 60, z: -42.4 }, { x: -68, z: -35.4 }].flatMap(({ x, z }) => {
      const bin: FurnitureItem = { kind: 'litterBin', x, z, headingDeg: 180 };
      return [bin, acrossItem(bin)];
    }),
    { kind: 'newsBoxes', x: 26, z: -35.2, headingDeg: 180 },
    acrossItem({ kind: 'bench', x: 21, z: -42.2, headingDeg: 180 }),
    acrossItem({ kind: 'bikeRack', x: 55, z: -36, headingDeg: 180 }),
  ],
  treeKind: 'upright',
  trees: NORTH_TREES.flatMap((tree) => [tree, across(tree)]),
  lamps: [...NORTH_LAMPS, ...NORTH_LAMPS.map((lamp) => ({ ...across(lamp), headingDeg: 0 }))],
  cars: [
    // 隔著路口的車：往西開走的、等著過來的、路邊停的。
    { x: -186, z: -6.5, headingDeg: 270, model: 'midsize', variant: 0.7 },
    { x: 182, z: 6.5, headingDeg: 90, model: 'crossover', variant: 0.3 },
    { x: -176, z: 6.6, headingDeg: 90, model: 'suv', variant: 0.15 },
    { x: 178, z: -6.6, headingDeg: 270, model: 'hatchback', variant: 0.5 },
    ...[-232, -208].map((x, index) => ({ x, z: -27.4, headingDeg: 270, model: 'crossover' as const, variant: 0.2 + 0.4 * index })),
    { x: -204, z: 27.4, headingDeg: 90, model: 'pickup', variant: 0.8 },
  ],
  hedges: [...NORTH_HEDGES, ...NORTH_HEDGES.map(acrossLine)],
  buildings: [
    { id: 'mainNorth', x: 0, z: -FACE_Z },
    { id: 'mainSouth', x: 0, z: FACE_Z, facing: 'north' },
  ],
  treeLines: [
    // 隔著路口的行道樹、街廓裡面、天邊前面的一排。
    ...[-1, 1].flatMap((side) =>
      [-CURB_Z - 6, CURB_Z + 6].map((z) => ({ line: [side * 184, z, side * 400, z] as const, count: 8, width: 14, height: 19 })),
    ),
    ...[-1, 1].map((side) => ({ line: [-44, side * 124, 44, side * 124] as const, count: 5, width: 22, height: 30 })),
  ],
  backdrops: [...FAR_NORTH, ...FAR_NORTH.map((building) => ({ ...across(building), facingX: -building.facingX, facingZ: -building.facingZ }))],
  groundCover: [
    [15 - CORNER_X, -420, CORNER_X - 15, -98] as const,
    [-420, -420, -172, -CURB_Z - 12] as const,
    [172, -420, 420, -CURB_Z - 12] as const,
  ].flatMap((rect) => [rect, acrossRect(rect)]),
  raised: [...NORTH_RAISED.flatMap((rect) => [rect, acrossRect(rect)]), [-106, -3, -75, 3], [73, -3, 106, 3]],
  shadow: { minXFt: -165, maxXFt: 165, minZFt: -60, maxZFt: 60 },
  // 站在對面的車格上方往西北看：車停在綠色路緣前面，後面是郵局（整塊店名）、旗桿與咖啡店；直的畫面看得到咖啡店。
  resultShot: {
    eyeFt: [-8, 17, 32],
    landscape: { carX: 0.12, carY: -0.48, fovDeg: 42 },
    portrait: { carX: 0.3, carY: 0.3, fovDeg: 46 },
  },
};
