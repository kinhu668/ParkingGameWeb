// 2-2「夾縫」的基地（docs/web-rollout-plan.md §9.1）：晚上的市區。路緣到路緣 38 ft：兩側投幣的路邊停車 8 ft、兩個 11 ft 的車道。
// 停車場大樓客滿，起點在它的入口；倒車退回街上，往前找到兩台車中間的那一格。東邊是有紅綠燈的路口，西邊一直是店面。
import type { BackdropPlan, FurnitureItem, SitePlan } from './sitePlan';
import { at } from './pieces';
import { CORNER_PAINT_FT, CORNER_RADIUS_FT, junction, parkingTees, straightCurb } from './streetPieces';

/** 路緣、店面的正面、東邊橫街的路緣；街往西畫到哪裡。 */
const CURB_Z = 19;
const FACE_Z = 31;
const CORNER_X = 109;
const WEST_X = -420;
/** 轉角的圓弧從這裡開始；人行道鋪進店面底下 3 ft（門與櫥窗退在正面後面）。 */
const TURN_X = CORNER_X - CORNER_RADIUS_FT;
const WALK_BACK_X = CORNER_X - 12;
const BACK_Z = FACE_Z + 3.2;
const PAINT_END_Z = CURB_Z + CORNER_RADIUS_FT + CORNER_PAINT_FT;
/** 停車場的車道開口，整條人行道往兩側斜。 */
const DRIVEWAY = { x: -54, half: 12 } as const;

/** 投幣車格 22 ft 一格；咪錶在每一格的前端（車頭那一邊）：北側的在西端，南側的在東端（fronts）。 */
const SOUTH_TEES = [-134, -112, -90, -9, 13, 35, 57];
const NORTH_TEES = [-130, -108, -86, -64, -42, -20, 2, 24, 46, 68, 90];
const meters = (fronts: readonly number[], side: 1 | -1): FurnitureItem[] =>
  fronts.map((x) => ({ kind: 'meter', x: x - side * 1.6, z: side * (CURB_Z + 1.3), headingDeg: side === 1 ? 180 : 0 }));

const JUNCTION = junction({ corner: CORNER_X, curbs: [-CURB_Z, CURB_Z], lane: 11, from: WEST_X, reach: -WEST_X });

/** 路口對面與西邊的下一個街廓，與橫街裡面的樓：北側；南側是對面。 */
const FAR_NORTH: readonly BackdropPlan[] = [
  { x: 161, z: -69, facingX: -1, facingZ: 0, width: 76, depth: 70, height: 30, wall: 0x9d6b52, accent: 0x3b4650, lit: true },
  { x: 284, z: -FACE_Z, facingX: 0, facingZ: 1, width: 106, depth: 60, height: 24, wall: 0xb9ad98, accent: 0x7d3a2f, lit: true },
  { x: 161, z: -156, facingX: -1, facingZ: 0, width: 94, depth: 60, height: 24, wall: 0xb3a48c, accent: 0x7d3a2f, lit: true },
  { x: WALK_BACK_X, z: -144, facingX: 1, facingZ: 0, width: 96, depth: 50, height: 28, wall: 0x8f6a55, accent: 0x35584f, lit: true },
  { x: -180, z: -FACE_Z, facingX: 0, facingZ: 1, width: 108, depth: 60, height: 28, wall: 0xa87b5e, accent: 0x2f4a63, lit: true },
  { x: -292, z: -FACE_Z, facingX: 0, facingZ: 1, width: 112, depth: 60, height: 22, wall: 0xc4b595, accent: 0x35584f, lit: true },
];

export const DOWNTOWN: SitePlan = {
  street: null,
  curbs: [],
  blocks: [
    {
      curbs: [
        ...straightCurb(-CURB_Z, WEST_X, TURN_X - 2, []),
        { paint: 'red', points: [at(TURN_X - 2, -CURB_Z), at(CORNER_X, -CURB_Z, CORNER_RADIUS_FT), at(CORNER_X, -PAINT_END_Z)] },
        { paint: 'plain', points: [at(CORNER_X, -PAINT_END_Z), at(CORNER_X, WEST_X)] },
      ],
      back: [
        { x: WALK_BACK_X, z: WEST_X },
        { x: WALK_BACK_X, z: -BACK_Z },
        { x: WEST_X, z: -BACK_Z },
      ],
    },
    {
      curbs: [
        { paint: 'plain', points: [at(CORNER_X, -WEST_X), at(CORNER_X, PAINT_END_Z)] },
        // 轉角與行人穿越道前 20 ft；消防栓兩邊各 15 ft（接到停車場的出口）、入口的另一側。
        { paint: 'red', points: [at(CORNER_X, PAINT_END_Z), at(CORNER_X, CURB_Z, CORNER_RADIUS_FT), at(77, CURB_Z)] },
        ...straightCurb(CURB_Z, 77, WEST_X, [
          [DRIVEWAY.x + DRIVEWAY.half, -9, 'red'],
          [-71, DRIVEWAY.x - DRIVEWAY.half, 'red'],
        ]),
      ],
      back: [
        { x: WEST_X, z: BACK_Z },
        { x: WALK_BACK_X, z: BACK_Z },
        { x: WALK_BACK_X, z: -WEST_X },
      ],
    },
    ...JUNCTION.blocks,
  ],
  beds: [],
  planters: [],
  walks: [],
  ramps: [...JUNCTION.ramps, { x: DRIVEWAY.x, z: CURB_Z, half: DRIVEWAY.half, up: 'south', parallel: true }],
  warningTiles: JUNCTION.warningTiles,
  cornerFills: [],
  gutters: [],
  inlets: [-1, 1].map((side) => ({ x: 91.4, z: side * (CURB_Z - 0.85), depth: 1.6 })),
  stripes: [...JUNCTION.stripes, ...parkingTees(CURB_Z, SOUTH_TEES), ...parkingTees(-CURB_Z, NORTH_TEES)],
  marks: [],
  posts: [],
  monument: null,
  // 車道開口兩側：擋著人行道。
  bollards: [21.4, 25.6, 29.8].flatMap((z) => [-1, 1].map((side) => ({ x: DRIVEWAY.x + side * (DRIVEWAY.half + 0.9), z }))),
  furniture: [
    // 擋在入口的牌子：關卡 JSON 裡的路障。
    { kind: 'fullSign', x: -60, z: 30.4, headingDeg: 0 },
    // 紅綠燈：近的這一側一根矮的，過了路口一座橫臂的；對向的一座。
    { kind: 'signalPost', x: 95.6, z: 21.4, headingDeg: 270 },
    { kind: 'signal', x: 152.5, z: 31, headingDeg: 270 },
    { kind: 'signal', x: 105.5, z: -31, headingDeg: 90 },
    { kind: 'hydrant', x: -24, z: 21, headingDeg: 0 },
    ...meters([-134, -112, -90, 13, 35, 57, 77], 1),
    ...meters(NORTH_TEES.slice(0, -1), -1),
    { kind: 'litterBin', x: 84, z: 21.6, headingDeg: 0 },
    { kind: 'litterBin', x: -20, z: -21.6, headingDeg: 180 },
    { kind: 'newsBoxes', x: 72, z: -21.4, headingDeg: 180 },
    { kind: 'bikeRack', x: -83, z: -22.4, headingDeg: 180 },
  ],
  treeKind: 'upright',
  trees: [
    { x: 46, z: 22.4, crown: 9.6, height: 15, pit: true },
    { x: 68, z: 22.4, crown: 9.6, height: 14.4, pit: true },
    { x: -9, z: -22.4, crown: 9.6, height: 14.6, pit: true },
    { x: 35, z: -22.4, crown: 9.4, height: 15, pit: true },
    { x: -53, z: -22.4, crown: 9.2, height: 14.2, pit: true },
    { x: -97, z: 22.4, crown: 9.2, height: 14.6, pit: true },
    { x: -97, z: -22.4, crown: 9.6, height: 15, pit: true },
  ],
  lamps: [
    { x: 40, z: 20.8, headingDeg: 0 },
    { x: -31, z: 20.8, headingDeg: 0 },
    { x: 2, z: -20.8, headingDeg: 180 },
    { x: 79, z: -20.8, headingDeg: 180 },
    { x: -75, z: -20.8, headingDeg: 180 },
    { x: 170, z: 20.8, headingDeg: 0 },
    { x: 200, z: -20.8, headingDeg: 180 },
    { x: -140, z: 20.8, headingDeg: 0 },
  ],
  cars: [
    // 對面等紅燈的、排在我後面的、西邊開走的；兩側一路停滿。
    { x: 176, z: -5.5, headingDeg: 270, model: 'midsize', variant: 0.3 },
    { x: -118, z: 5.5, headingDeg: 90, model: 'suv', variant: 0.62, always: true },
    { x: 195, z: -5.5, headingDeg: 270, model: 'crossover', variant: 0.85 },
    { x: -152, z: -5.5, headingDeg: 270, model: 'hatchback', variant: 0.1 },
    { x: -119, z: -15, headingDeg: 270, model: 'midsize', variant: 0.45 },
    { x: -123, z: 15, headingDeg: 90, model: 'crossover', variant: 0.2 },
    { x: -145, z: 15, headingDeg: 90, model: 'midsize', variant: 0.75 },
    { x: -141, z: -15, headingDeg: 270, model: 'minivan', variant: 0.55 },
    { x: 182, z: 15, headingDeg: 90, model: 'hatchback', variant: 0.35 },
    { x: 204, z: 15, headingDeg: 90, model: 'midsize', variant: 0.9 },
    { x: 192, z: -15, headingDeg: 270, model: 'suv', variant: 0.15 },
    { x: 214, z: -15, headingDeg: 270, model: 'midsize', variant: 0.6 },
    { x: 236, z: 5.5, headingDeg: 90, model: 'crossover', variant: 0.4 },
  ],
  hedges: [],
  buildings: [
    { id: 'cityGarage', x: DRIVEWAY.x, z: FACE_Z, facing: 'north' },
    { id: 'nightSouth', x: 0, z: FACE_Z, facing: 'north' },
    { id: 'nightNorth', x: 0, z: -FACE_Z },
  ],
  treeLines: [
    ...[-1, 1].flatMap((side) => [
      { line: [178, side * 25, 400, side * 25] as const, count: 6, width: 11, height: 16 },
      { line: [-400, side * 25, -142, side * 25] as const, count: 7, width: 11, height: 16 },
    ]),
  ],
  backdrops: [...FAR_NORTH, ...FAR_NORTH.map((building) => ({ ...building, z: -building.z, facingZ: -building.facingZ }))],
  groundCover: [
    [WEST_X, WEST_X, WALK_BACK_X, -92],
    [WEST_X, 92, WALK_BACK_X, -WEST_X],
    [161, WEST_X, -WEST_X, -FACE_Z],
    [161, FACE_Z, -WEST_X, -WEST_X],
  ],
  raised: [
    [WEST_X, -BACK_Z, TURN_X, -CURB_Z],
    [TURN_X, -110, CORNER_X, -BACK_Z],
    [WEST_X, CURB_Z, DRIVEWAY.x - DRIVEWAY.half - 5.5, BACK_Z],
    [DRIVEWAY.x + DRIVEWAY.half + 5.5, CURB_Z, TURN_X, BACK_Z],
    [TURN_X, BACK_Z, CORNER_X, 110],
  ],
  shadow: { minXFt: -122, maxXFt: 122, minZFt: -34, maxZFt: 40 },
  // 站在對面車道上往東南看：車停在兩台車中間，後面是亮著的店面。
  resultShot: {
    eyeFt: [2, 9, -8],
    landscape: { carX: 0.3, carY: -0.3, fovDeg: 46 },
    portrait: { carX: 0, carY: 0.34, fovDeg: 68 },
  },
  litCars: [
    // 讓我倒車出來的兩邊、等著出停車場的。
    { x: -98, z: 5.5, lights: 'braking' },
    { x: -29, z: -5.5, lights: 'braking' },
    { x: -47.3, z: 38.3, lights: 'braking' },
    { x: -118, z: 5.5, lights: 'braking' },
    // 等紅燈的、剛轉進來的、開過去的。
    { x: 65, z: 5.7, lights: 'braking' },
    { x: 83.5, z: 5.5, lights: 'braking' },
    { x: 88, z: -5.5, lights: 'driving' },
    { x: -101, z: -5.5, lights: 'driving' },
    { x: -152, z: -5.5, lights: 'driving' },
    { x: 176, z: -5.5, lights: 'braking' },
    { x: 195, z: -5.5, lights: 'braking' },
    { x: 236, z: 5.5, lights: 'driving' },
  ],
  light: {
    area: [-166, -46, 250, 82],
    height: 30,
    brightness: 1.3,
    reflectionAt: { x: 10, z: 6 },
  },
};
