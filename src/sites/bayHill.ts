// 2-3「緩坡」的基地（docs/web-rollout-plan.md §9.1）：山坡上的住宅街，往東下坡 8%，坡底是海灣。路緣到路緣 38 ft：
// 兩側路邊停車 8 ft、兩個 11 ft 的車道；人行道 15 ft。今天收垃圾，前面又在挖馬路。
import type { FurnitureItem, SitePlan } from './sitePlan';
import { junction, streetSide } from './streetPieces';

/** 路緣、房子的正面、東邊橫街的路緣；坡面到兩頭多遠。 */
const CURB_Z = 19;
const FACE_Z = 34;
const CORNER_X = 109;
const HILL = { fromX: -300, toX: 300, bridge: true } as const;

const WALK_FT = FACE_Z - CURB_Z;
const side = { corner: CORNER_X, end: HILL.fromX, walk: WALK_FT, recess: 0 } as const;
const NORTH = streetSide({ ...side, curb: -CURB_Z, redFrom: 93, driveways: [-111, -36, 29, 81] });
// 轉角、停車標誌、消防栓（15 ft）與行人穿越道前 20 ft 連成一段。
const SOUTH = streetSide({ ...side, curb: CURB_Z, redFrom: 73, driveways: [-25, 42] });
const JUNCTION = junction({ corner: CORNER_X, curbs: [-CURB_Z, CURB_Z], walk: WALK_FT, lane: 11, from: HILL.fromX, reach: HILL.toX });
/** 北側的電線桿；電線接到兩排房子的牆角，躲開中間的凸窗。 */
const POLES: readonly { readonly x: number; readonly drops?: FurnitureItem['drops'] }[] = [
  { x: -162 },
  { x: -88, drops: [[-99, 26, -FACE_Z], [-74, 26.5, -FACE_Z], [-91, 24.5, FACE_Z]] },
  { x: 2, drops: [[1, 26, -FACE_Z], [-14, 26.5, FACE_Z], [29, 26, FACE_Z]] },
  { x: 93, drops: [[78, 26.5, FACE_Z], [54, 26, FACE_Z]] },
  { x: 172 },
  { x: 246 },
];

export const BAY_HILL: SitePlan = {
  street: null,
  curbs: [],
  blocks: [NORTH.block, SOUTH.block, ...JUNCTION.blocks],
  beds: [],
  planters: [],
  walks: [],
  ramps: [...NORTH.ramps, ...SOUTH.ramps, ...JUNCTION.ramps],
  warningTiles: JUNCTION.warningTiles,
  cornerFills: [],
  gutters: [],
  // 路口在下坡那一頭：水流到轉角前面的集水井。
  inlets: [
    { x: 91.4, z: CURB_Z - 0.85, depth: 1.6 },
    { x: 95.4, z: 0.85 - CURB_Z, depth: 1.6 },
  ],
  stripes: JUNCTION.stripes,
  marks: [],
  posts: [
    { kind: 'stop', x: 94.5, z: 21.2, headingDeg: 270 },
    { kind: 'stop', x: 163.5, z: -21.2, headingDeg: 90 },
  ],
  monument: null,
  bollards: [],
  furniture: [
    // 溝挖在停車的那一排，工程車擋在來車那一側；施工牌在前面先提醒。
    { kind: 'roadWork', x: -36, z: 14.6, headingDeg: 180 },
    { kind: 'roadWorkSign', x: -80, z: 21.6, headingDeg: 270 },
    { kind: 'hydrant', x: 88, z: 21, headingDeg: 0 },
    ...POLES.map(({ x, drops = [] }) => ({ kind: 'utilityPole', x, z: -21.4, headingDeg: 270, drops }) as const),
  ],
  treeKind: 'oak',
  trees: [
    { x: 69, z: 23, crown: 12.4, height: 16, pit: true },
    { x: 16, z: -23, crown: 12.8, height: 16.6, pit: true },
    { x: -58, z: 23, crown: 11.6, height: 15, pit: true },
    { x: -48, z: -23, crown: 11.2, height: 14.6, pit: true },
    { x: 62, z: -23, crown: 12, height: 15.6, pit: true },
    { x: -76, z: -23, crown: 12.4, height: 16, pit: true },
    { x: -103, z: 23, crown: 12, height: 15.4, pit: true },
  ],
  lamps: [
    { x: 58, z: 20.8, headingDeg: 0 },
    { x: -14, z: -20.8, headingDeg: 180 },
    { x: -73, z: 20.8, headingDeg: 0 },
    { x: 76, z: -20.8, headingDeg: 180 },
    { x: 176, z: 20.8, headingDeg: 0 },
    { x: -142, z: -20.8, headingDeg: 180 },
    { x: 210, z: -20.8, headingDeg: 180 },
    { x: -200, z: 20.8, headingDeg: 0 },
  ],
  cars: [
    // 路口對面等著過來的、往坡底開的；兩側一路停滿。
    { x: 176, z: -5.5, headingDeg: 270, model: 'crossover', variant: 0.35 },
    { x: -122, z: -15.1, headingDeg: 270, model: 'suv', variant: 0.55, always: true },
    { x: 214, z: 5.5, headingDeg: 90, model: 'midsize', variant: 0.15 },
    { x: 176, z: 15.1, headingDeg: 90, model: 'hatchback', variant: 0.7 },
    { x: -121, z: 15.1, headingDeg: 90, model: 'suv', variant: 0.25 },
    { x: 192, z: -15.1, headingDeg: 270, model: 'minivan', variant: 0.45 },
    { x: 198, z: 15.1, headingDeg: 90, model: 'pickup', variant: 0.6 },
    { x: -145, z: -15.1, headingDeg: 270, model: 'midsize', variant: 0.8 },
    { x: 214, z: -15.1, headingDeg: 270, model: 'midsize', variant: 0.3 },
    { x: 221, z: 15.1, headingDeg: 90, model: 'crossover', variant: 0.9 },
    { x: -145, z: 15.1, headingDeg: 90, model: 'hatchback', variant: 0.4 },
    { x: 240, z: -15.1, headingDeg: 270, model: 'suv', variant: 0.65 },
    { x: -168, z: 15.1, headingDeg: 90, model: 'midsize', variant: 0.5 },
    { x: 245, z: 15.1, headingDeg: 90, model: 'midsize', variant: 0.05 },
    { x: -170, z: -15.1, headingDeg: 270, model: 'crossover', variant: 0.2 },
  ],
  hedges: [],
  buildings: [
    { id: 'bayNorth', x: 0, z: -FACE_Z },
    { id: 'baySouth', x: 0, z: FACE_Z, facing: 'north' },
  ],
  treeLines: [-1, 1].flatMap((south) => [
    { line: [182, south * 25, 286, south * 25] as const, count: 5, width: 12, height: 16 },
    { line: [-286, south * 25, -140, south * 25] as const, count: 6, width: 12, height: 16 },
  ]),
  backdrops: [],
  // 房子後面的院子：只到坡的兩頭。
  groundCover: [-1, 1].flatMap((south) => [
    south < 0 ? ([HILL.fromX, -420, 94, -78] as const) : ([HILL.fromX, 78, 94, 420] as const),
    south < 0 ? ([161, -420, HILL.toX, -31] as const) : ([161, 31, HILL.toX, 420] as const),
  ]),
  raised: [...NORTH.raised, ...SOUTH.raised],
  shadow: { minXFt: -165, maxXFt: 165, minZFt: -37, maxZFt: 37 },
  // 站在對向車道上往坡底看：車停在兩根垃圾桶的這一頭，後面是海灣與大橋。
  titleShot: { turnDeg: 148, backFt: 22, heightFt: 4.2 },
  resultShot: {
    eyeFt: [-6, 8, -2],
    landscape: { carX: 0.25, carY: -0.3, fovDeg: 46 },
    portrait: { carX: 0, carY: 0.34, fovDeg: 66 },
  },
  hill: HILL,
};
