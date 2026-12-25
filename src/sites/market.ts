// 1-1「第一格」的基地（docs/web-golden-plan.md §2）：三塊相鄰的小店面停車場，各有自己的車道開口，後面一排店面、
// 前面是街道。中間那一塊是可以開的範圍，左右兩塊是同一套平移。
import { CURB_FLUSH_FT, type CurbPoint } from '../props/curbs';
import { signText } from '../level/environmentSigns';
import { accessAisle, besideBound, parkedRows, stallLines, stripe } from './pieces';
import type { CurbRun, SiteCar, SitePlan } from './sitePlan';

/** 三塊停車場走道中線的 x。 */
const LOTS = [-69, 0, 71] as const;
const [WEST, , EAST] = LOTS;

/** 停車場的半寬（走道 24 ft ＋ 兩排 18 ft 的車格）、車道開口的半寬、花圃轉角的半徑。 */
const LOT_HALF = 30;
const THROAT_HALF = 13;
const CORNER = 3;
/** 人行道在開口兩側往下斜的長度。 */
const DIP_RUN = 6;
const STORE_CURB_Z = -53;
const STORE_FACE_Z = -63;
/** 店前人行道從路緣的背面開始。 */
const WALK_FRONT_Z = STORE_CURB_Z - 0.45;
/** 車格南端的花圃邊、街邊人行道的裡側、街道的路緣。 */
const BED_Z = 32.5;
const WALK_BACK_Z = 55;
const STREET_CURB_Z = 61.5;
/** 從街道到店門口的步道：緊貼中間停車場的東側。 */
const PATH_EAST = LOT_HALF + 6;
/** 店前的無障礙坡道：中心（相對走道中線）與半寬。 */
const RAMP_X = -19.5;
const RAMP_HALF = 2.5;
const RAMP_FLARE = 5;

/**
 * 一塊停車場的路緣：從街道進來、繞一圈、回到街道。面向車道的（開口兩側、走道盡頭）漆紅，貼著車格的是素的水泥；
 * 段與段接在直線上。
 */
function lotCurbs(lot: number): CurbRun[] {
  const at = (x: number, z: number, rest: Partial<CurbPoint> = {}): CurbPoint => ({ x: lot + x, z, ...rest });
  const corner = { radius: CORNER };
  const flush = { height: CURB_FLUSH_FT };
  // 紅漆收在轉角的圓弧之後：再過去是第一格車格的長邊。
  const paintEnd = THROAT_HALF + CORNER + 0.5;
  return [
    {
      paint: 'red',
      points: [at(-THROAT_HALF, WALK_BACK_Z, flush), at(-THROAT_HALF, WALK_BACK_Z - 3), at(-THROAT_HALF, BED_Z, corner), at(-paintEnd, BED_Z)],
    },
    {
      paint: 'plain',
      points: [
        at(-paintEnd, BED_Z),
        at(-LOT_HALF, BED_Z, corner),
        at(-LOT_HALF, STORE_CURB_Z, corner),
        at(RAMP_X - RAMP_HALF - RAMP_FLARE, STORE_CURB_Z),
        at(RAMP_X - RAMP_HALF, STORE_CURB_Z, flush),
        at(RAMP_X + RAMP_HALF, STORE_CURB_Z, flush),
        at(RAMP_X + RAMP_HALF + RAMP_FLARE, STORE_CURB_Z),
      ],
    },
    { paint: 'red', points: [at(-12, STORE_CURB_Z), at(12, STORE_CURB_Z)] },
    {
      paint: 'plain',
      points: [at(12, STORE_CURB_Z), at(LOT_HALF, STORE_CURB_Z, corner), at(LOT_HALF, BED_Z, corner), at(paintEnd, BED_Z)],
    },
    {
      paint: 'red',
      points: [at(paintEnd, BED_Z), at(THROAT_HALF, BED_Z, corner), at(THROAT_HALF, WALK_BACK_Z - 3), at(THROAT_HALF, WALK_BACK_Z, flush)],
    },
  ];
}

const round = (x: number, z: number): CurbPoint => ({ x, z, radius: CORNER });
const square = (x: number, z: number): CurbPoint => ({ x, z, radius: 0 });
/** 花圃在開口東側（花圃的西南角）與西側（東南角）的轉角：跟著人行道斜下去。 */
const eastOfThroat = (lot: number): CurbPoint[] => [
  { x: lot + THROAT_HALF, z: WALK_BACK_Z - 3 },
  { ...square(lot + THROAT_HALF, WALK_BACK_Z), height: CURB_FLUSH_FT },
  { x: lot + THROAT_HALF + DIP_RUN, z: WALK_BACK_Z },
];
const westOfThroat = (lot: number): CurbPoint[] => [
  { x: lot - THROAT_HALF - DIP_RUN, z: WALK_BACK_Z },
  { ...square(lot - THROAT_HALF, WALK_BACK_Z), height: CURB_FLUSH_FT },
  { x: lot - THROAT_HALF, z: WALK_BACK_Z - 3 },
];

const BEDS: readonly (readonly CurbPoint[])[] = [
  // 最西邊。
  [
    square(-111, WALK_BACK_Z),
    ...westOfThroat(WEST),
    round(WEST - THROAT_HALF, BED_Z),
    round(WEST - LOT_HALF, BED_Z),
    square(WEST - LOT_HALF, STORE_CURB_Z),
    square(-111, STORE_CURB_Z),
  ],
  // 西邊與中間之間。
  [
    ...eastOfThroat(WEST),
    ...westOfThroat(0),
    round(-THROAT_HALF, BED_Z),
    round(-LOT_HALF, BED_Z),
    square(-LOT_HALF, STORE_CURB_Z),
    square(WEST + LOT_HALF, STORE_CURB_Z),
    round(WEST + LOT_HALF, BED_Z),
    round(WEST + THROAT_HALF, BED_Z),
  ],
  // 開口東側，到步道為止。
  [...eastOfThroat(0), square(LOT_HALF, WALK_BACK_Z), square(LOT_HALF, BED_Z), round(THROAT_HALF, BED_Z)],
  // 步道與東邊之間。
  [
    square(PATH_EAST, WALK_BACK_Z),
    ...westOfThroat(EAST),
    round(EAST - THROAT_HALF, BED_Z),
    round(EAST - LOT_HALF, BED_Z),
    square(EAST - LOT_HALF, STORE_CURB_Z),
    square(PATH_EAST, STORE_CURB_Z),
  ],
  // 最東邊。
  [
    ...eastOfThroat(EAST),
    square(113, WALK_BACK_Z),
    square(113, STORE_CURB_Z),
    square(EAST + LOT_HALF, STORE_CURB_Z),
    round(EAST + LOT_HALF, BED_Z),
    round(EAST + THROAT_HALF, BED_Z),
  ],
];

/** 車格的邊線（每側九格、每格 9 ft）；最南一條讓開轉角的圓弧，不畫。 */
const STALL_EDGES_Z = Array.from({ length: 9 }, (_, index) => BED_Z - (index + 1) * 9);
/** 西側最北兩格是無障礙車格與通道。 */
const VAN_STALL_NORTH = -39.5;
const AISLE_NORTH = -48.5;

const LANE_Z = 76.5;
const CURBSIDE_Z = 67;

/** 可以開的範圍在街上只到 x = ±30：兩頭各有一台等紅燈的車與一台路邊停的車。每一級畫質都有。 */
const BOUNDARY_CARS: readonly SiteCar[] = [
  { x: besideBound(-LOT_HALF, -1, 'midsize'), z: LANE_Z, headingDeg: 270, model: 'midsize', variant: 0.12 },
  { x: besideBound(LOT_HALF, 1, 'crossover'), z: LANE_Z, headingDeg: 270, model: 'crossover', variant: 0.5 },
  { x: besideBound(-LOT_HALF, -1, 'pickup'), z: CURBSIDE_Z, headingDeg: 270, model: 'pickup', variant: 0.25 },
  { x: besideBound(LOT_HALF, 1, 'hatchback'), z: CURBSIDE_Z, headingDeg: 270, model: 'hatchback', variant: 0.8 },
];

const STREET_CARS: readonly SiteCar[] = [
  { x: -60, z: LANE_Z + 0.3, headingDeg: 270, model: 'crossover', variant: 0.7 },
  { x: 61, z: LANE_Z - 0.3, headingDeg: 270, model: 'pickup', variant: 0.6 },
  { x: 20, z: 95, headingDeg: 90, model: 'midsize', variant: 0.2 },
  { x: -34, z: 104.2, headingDeg: 90, model: 'pickup', variant: 0.9 },
  { x: 58, z: 104.3, headingDeg: 90, model: 'crossover', variant: 0.05 },
];

export const MARKET: SitePlan = {
  street: { side: 'south', curb: STREET_CURB_Z, driveways: LOTS.map((lot) => [lot - THROAT_HALF, lot + THROAT_HALF] as const) },
  curbs: LOTS.flatMap(lotCurbs),
  beds: BEDS,
  walks: [
    // 店前 10 ft，中間一道縱縫；鋪進店面底下 3 ft（門與櫥窗退在正面後面）。
    { rect: [-111, STORE_FACE_Z - 3.2, 113, WALK_FRONT_Z], jointX: 5, jointZ: 5 },
    // 停車場之間往前補到花圃的邊。
    ...([[-111, WEST - LOT_HALF], [WEST + LOT_HALF, -LOT_HALF], [LOT_HALF, EAST - LOT_HALF], [EAST + LOT_HALF, 113]] as const).map(
      ([x0, x1]) => ({ rect: [x0 - 0.3, WALK_FRONT_Z, x1 + 0.3, STORE_CURB_Z + 0.15] as const, jointX: 5 }),
    ),
    { rect: [LOT_HALF + 0.45, WALK_FRONT_Z, PATH_EAST + 0.1, WALK_BACK_Z - 0.1], jointZ: 5 },
  ],
  ramps: LOTS.map((lot) => ({ x: lot + RAMP_X, z: WALK_FRONT_Z, half: RAMP_HALF })),
  warningTiles: LOTS.map((lot) => [lot + RAMP_X - RAMP_HALF, WALK_FRONT_Z - 3, lot + RAMP_X + RAMP_HALF, WALK_FRONT_Z] as const),
  cornerFills: [
    ...LOTS.flatMap((lot) => [
      { x: lot - LOT_HALF, z: STORE_CURB_Z, radius: CORNER, sideX: -1, sideZ: -1 } as const,
      { x: lot + LOT_HALF, z: STORE_CURB_Z, radius: CORNER, sideX: 1, sideZ: -1 } as const,
    ]),
    { x: LOT_HALF, z: BED_Z, radius: CORNER, sideX: 1, sideZ: 1 },
  ],
  gutters: LOTS.map((lot) => [lot, -46, lot, 47.6] as const),
  inlets: LOTS.map((lot) => ({ x: lot, z: 49.2 })),
  stripes: LOTS.flatMap((lot) => [
    ...stallLines('eastWest', lot - 12, lot - LOT_HALF + 0.1, STALL_EDGES_Z.slice(0, 6)),
    ...stallLines('eastWest', lot - 12, lot - LOT_HALF + 0.1, STALL_EDGES_Z.slice(6, 8), 'blue'),
    ...stallLines('eastWest', lot - 12, lot - LOT_HALF + 0.6, [AISLE_NORTH], 'blue'),
    ...stallLines('eastWest', lot + 12, lot + LOT_HALF - 0.1, STALL_EDGES_Z.slice(0, 8)),
    ...stallLines('eastWest', lot + 12, lot + LOT_HALF - 0.6, [AISLE_NORTH]),
    ...accessAisle([lot - LOT_HALF + 0.3, AISLE_NORTH, lot - 12, VAN_STALL_NORTH], [lot - 12, VAN_STALL_NORTH, lot - 12, AISLE_NORTH]),
    // 出場那一半的停止線。
    stripe([lot - 12, 53, lot - 2, 53], 'white', 1.5),
  ]),
  // 出場的人車頭朝南；開進無障礙車格的人車頭朝西。
  marks: LOTS.flatMap((lot) => [
    { kind: 'stop', x: lot - 7, z: 44.5, headingDeg: 180 } as const,
    { kind: 'access', x: lot - 15.6, z: -35, headingDeg: 270 } as const,
    { kind: 'noParking', x: lot - 15.4, z: -44, headingDeg: 270 } as const,
  ]),
  posts: LOTS.flatMap((lot) => [
    { kind: 'stop', x: lot - THROAT_HALF - 2, z: 53.4, headingDeg: 0 } as const,
    { kind: 'access', x: lot - LOT_HALF - 1.2, z: -35, headingDeg: 90 } as const,
  ]),
  monument: {
    x: 22.4,
    z: 51.6,
    rows: [
      { text: signText('open_lot', 'MAPLE HOLLOW MARKET'), style: 'clubMinor', y: 4.55, height: 1.25 },
      { text: signText('open_lot', "HANK'S HARDWARE"), style: 'shopA', y: 3.1, height: 0.95 },
    ],
  },
  bollards: LOTS.flatMap((lot) => [3, 8, 13, 18].map((x) => ({ x: lot + x, z: -54.4 }))),
  // 都種在路緣後面的花圃裡。目標車位旁邊的綠帶空出一段，過關鏡頭從那裡看得到車與店面。
  trees: [
    { x: -34.5, z: 26, crown: 14, height: 19 },
    { x: -34.5, z: -30, crown: 15, height: 20 },
    { x: 38.5, z: -16, crown: 13, height: 18 },
    { x: -34.5, z: -46, crown: 14, height: 18 },
    { x: 38.5, z: 14, crown: 13, height: 17 },
    { x: 38.5, z: -44, crown: 13, height: 18 },
    { x: 26, z: 39, crown: 11, height: 16 },
    { x: -47, z: 44, crown: 14, height: 18 },
    { x: -105, z: 0, crown: 17, height: 22 },
    { x: 107, z: -10, crown: 17, height: 21 },
    { x: -90, z: 44, crown: 13, height: 17 },
    { x: 94, z: 44, crown: 14, height: 19 },
  ],
  lamps: [
    { x: -34.5, z: -10, headingDeg: 90 },
    { x: 38.5, z: -1, headingDeg: 270 },
    { x: -22, z: 45, headingDeg: 45 },
    { x: -105, z: -24, headingDeg: 90 },
    { x: 107, z: 14, headingDeg: 270 },
  ],
  // 左右兩塊停車場的四排，由近到遠。
  cars: [
    ...BOUNDARY_CARS,
    ...parkedRows([{ x: -48, noseDeg: 90, stalls: 'cc-crccc-' }, { x: 50, noseDeg: 270, stalls: 'crc-ccc--' }], 28),
    ...STREET_CARS,
    ...parkedRows([{ x: -90, noseDeg: 270, stalls: 'c-ccrc---' }, { x: 92, noseDeg: 90, stalls: '-cc-crc-c' }], 28, 10),
  ],
  hedges: [
    // 停車場之間的綠帶：西邊兩排、步道旁一排。
    { line: [-36.8, -50, -36.8, 28], step: 3.7, size: 3.2 },
    { line: [-32.3, -48, -32.3, 30], step: 4.1, size: 2.9 },
    { line: [38.6, -50, 38.6, 30], step: 3.5, size: 2.9 },
    // 開口兩旁的花圃：沿著人行道一排、沿著車格一排、轉角再補一叢。
    ...LOTS.flatMap((lot) =>
      ([-1, 1] as const).flatMap((side) => {
        const inner = lot + side * (THROAT_HALF + 4.4);
        const outer = lot + side * (side === 1 && lot === 0 ? 27.5 : 29);
        return [
          { line: [inner + side * 2.6, 51.8, outer, 51.8] as const, step: 3.2, size: 3 },
          { line: [inner + side * 4.4, 48.6, outer - side * 1.4, 48.6] as const, step: 3.4, size: 2.6 },
          { line: [inner, 36.2, outer, 36.2] as const, step: 3.3, size: 3 },
          { line: [inner - side * 1.2, 39.4, inner - side * 1.2, 48.4] as const, step: 3.1, size: 2.7 },
        ];
      }),
    ),
    // 最外側的兩條綠帶。
    ...[-108, -102, 104, 110].map((x) => ({ line: [x, -50, x, 29] as const, step: 6.2, size: 3.4 })),
  ],
  buildings: [{ id: 'marketRow', x: 0, z: STORE_FACE_Z }],
  // 西、東兩側各兩排、對街一排、店面後面幾棵高的。
  treeLines: [
    { line: [-123, -120, -123, 48], count: 9, width: 22, height: 27 },
    { line: [-143, -110, -143, 40], count: 7, width: 26, height: 33 },
    { line: [126, -120, 126, 48], count: 9, width: 22, height: 27 },
    { line: [147, -110, 147, 40], count: 7, width: 26, height: 33 },
    { line: [-190, 121, 190, 121], count: 13, width: 20, height: 24 },
    { line: [-120, -128, 120, -128], count: 9, width: 27, height: 41 },
  ],
  backdrops: [
    { x: -172, z: -30, facingX: 1, facingZ: 0, width: 130, depth: 60, height: 21, wall: 0xb59c7c, accent: 0x7c3b30 },
    { x: 178, z: -46, facingX: -1, facingZ: 0, width: 118, depth: 60, height: 23, wall: 0xa9a596, accent: 0x3f5b57 },
    { x: -96, z: 138, facingX: 0, facingZ: -1, width: 120, depth: 60, height: 19, wall: 0xc0ab8a, accent: 0x365a52 },
    { x: 18, z: 140, facingX: 0, facingZ: -1, width: 84, depth: 60, height: 24, wall: 0x9c6f56, accent: 0x2f3b46 },
    { x: 128, z: 138, facingX: 0, facingZ: -1, width: 110, depth: 60, height: 18, wall: 0xb9b2a0, accent: 0x8a5a2e },
  ],
  groundCover: [
    [-420, -420, -111, WALK_BACK_Z],
    [113, -420, 420, WALK_BACK_Z],
    [-111, -420, 113, -112],
  ],
  raised: [
    [-LOT_HALF - 9, BED_Z + CORNER, -THROAT_HALF, WALK_BACK_Z - 3],
    [-LOT_HALF - 9, BED_Z, -THROAT_HALF - CORNER, BED_Z + CORNER],
    [THROAT_HALF, BED_Z + CORNER, PATH_EAST, WALK_BACK_Z - 3],
    [THROAT_HALF + CORNER, BED_Z, PATH_EAST, BED_Z + CORNER],
    [-LOT_HALF - 9, STORE_CURB_Z + CORNER, -LOT_HALF, BED_Z - CORNER],
    [LOT_HALF, STORE_CURB_Z + CORNER, LOT_HALF + 11, BED_Z - CORNER],
    [-12, STORE_FACE_Z, LOT_HALF - CORNER, STORE_CURB_Z],
    [-50, WALK_BACK_Z, -THROAT_HALF - DIP_RUN, STREET_CURB_Z],
    [THROAT_HALF + DIP_RUN, WALK_BACK_Z, 52, STREET_CURB_Z],
  ],
  shadow: { minXFt: -88, maxXFt: 88, minZFt: STORE_CURB_Z, maxZFt: 83 },
  // 停在車位西南的綠帶上，店面的招牌在車的後面。
  resultShot: {
    eyeFt: [-42, 9, 17],
    landscape: { carX: 0.24, carY: -0.3, fovDeg: 40 },
    portrait: { carX: 0, carY: 0.3, fovDeg: 62 },
  },
};
