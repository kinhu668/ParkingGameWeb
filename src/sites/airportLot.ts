// 4-6「夾在兩台大車中間」的基地（docs/web-rollout-plan.md §11）：機場的長期停車場，晚上。全部是 8 ft 的小車位；西邊的收費口
// 一個車道開口，出去的靠右（北）、進來的靠南，中間是票亭島。北邊的鐵網外面就是停機坪。
import { CURB_FLUSH_FT, type CurbPoint } from '../props/curbs';
import { boundaryCars, parkedRow, roundedIsland, stallLines, streetCar, stripe, throatCorner } from './pieces';
import type { RectFt, SitePlan, StreetPlan } from './sitePlan';

const DRIVE = [15, 44] as const;
const STREET: StreetPlan = { section: 'divided', side: 'west', curb: 110, driveways: [DRIVE] };
/** 街邊人行道的裡側。 */
const WALK_BACK_X = -103.5;
/** 兩排車格 z 0–16、40–56，走道 24 ft；x −36…70。 */
const WEST_X = -36;
const EAST_X = 70;
const SOUTH_Z = 56;
/** 圍牆內的花圃：北邊到鐵網（z −10，props/airfield.ts 畫），南邊隔著矮樹是下一區。 */
const YARD = { northZ: -10, southZ: 66, eastX: 80 } as const;
/** 票亭島：出場與進場兩條車道中間。 */
const ISLAND: RectFt = [-92, 28.6, -54, 32.4];
const ISLAND_RADIUS = 1.85;

const flush = { height: CURB_FLUSH_FT };
const at = (x: number, z: number, radius?: number): CurbPoint => (radius === undefined ? { x, z } : { x, z, radius });

/** 8 ft 的小車位的邊線。 */
const STALL_EDGES_X = [-28, -20, -12, -4, 4, 12, 20, 28, 36, 44, 52, 60] as const;

export const AIRPORT_LOT: SitePlan = {
  street: STREET,
  blocks: [],
  curbs: [
    { paint: 'red', points: [{ ...at(WALK_BACK_X, DRIVE[0]), ...flush }, at(-100, DRIVE[0]), at(WEST_X, DRIVE[0], 3), at(WEST_X, 11.5)] },
    { paint: 'plain', points: [at(WEST_X, 11.5), at(WEST_X, 0, 1.5), at(EAST_X, 0, 1.5), at(EAST_X, 13)] },
    { paint: 'red', points: [at(EAST_X, 13), at(EAST_X, 43)] },
    { paint: 'plain', points: [at(EAST_X, 43), at(EAST_X, SOUTH_Z, 1.5), at(WEST_X, SOUTH_Z, 1.5), at(WEST_X, 47.5)] },
    { paint: 'red', points: [at(WEST_X, 47.5), at(WEST_X, DRIVE[1], 3), at(-100, DRIVE[1]), { ...at(WALK_BACK_X, DRIVE[1]), ...flush }] },
    {
      paint: 'red',
      points: [
        at(-73, ISLAND[1]),
        at(ISLAND[0], ISLAND[1], ISLAND_RADIUS),
        at(ISLAND[0], ISLAND[3], ISLAND_RADIUS),
        at(ISLAND[2], ISLAND[3], ISLAND_RADIUS),
        at(ISLAND[2], ISLAND[1], ISLAND_RADIUS),
        at(-73, ISLAND[1]),
      ],
    },
  ],
  beds: [
    [
      at(WALK_BACK_X, YARD.northZ, 0),
      ...throatCorner(STREET, DRIVE[0], -1),
      at(WEST_X, DRIVE[0], 3),
      at(WEST_X, 0, 1.5),
      at(EAST_X, 0, 1.5),
      at(EAST_X, SOUTH_Z, 1.5),
      at(WEST_X, SOUTH_Z, 1.5),
      at(WEST_X, DRIVE[1], 3),
      ...throatCorner(STREET, DRIVE[1], 1),
      at(WALK_BACK_X, YARD.southZ, 0),
      at(YARD.eastX, YARD.southZ, 0),
      at(YARD.eastX, YARD.northZ, 0),
    ],
  ],
  planters: [],
  walks: [
    { rect: [ISLAND[0] + ISLAND_RADIUS, 28.95, ISLAND[2] - ISLAND_RADIUS, 32.05], jointX: 5 },
    { rect: [-91.6, 30.4, -54.4, 30.6] },
  ],
  ramps: [],
  warningTiles: [],
  cornerFills: roundedIsland(ISLAND, ISLAND_RADIUS),
  gutters: [{ line: [-34, 28, 66, 28] }],
  inlets: [{ x: -35.6, z: 28 }],
  stripes: [
    ...stallLines('northSouth', 16, 0.1, STALL_EDGES_X),
    ...stallLines('northSouth', 40, 55.9, STALL_EDGES_X),
    stripe([-95.6, 16, -95.6, 28], 'white', 1.5),
  ],
  marks: [
    { kind: 'arrow', x: -48, z: 21.8, headingDeg: 270 },
    { kind: 'arrow', x: -46, z: 38, headingDeg: 90 },
  ],
  exitSign: { x: -62, z: 12.2 },
  posts: [{ kind: 'stop', x: -99, z: 12.6, headingDeg: 90 }],
  monument: null,
  bollards: [],
  furniture: [],
  trees: [],
  lamps: [
    { x: 12, z: -4.6, headingDeg: 180 },
    { x: -22, z: -4.6, headingDeg: 180 },
    { x: -46, z: 9, headingDeg: 180 },
    { x: -14, z: 61, headingDeg: 0 },
    { x: 22, z: 61, headingDeg: 0 },
    { x: -58, z: 51, headingDeg: 0 },
    { x: 46, z: -4.6, headingDeg: 180 },
    { x: 58, z: 61, headingDeg: 0 },
    // 照南邊下一區的兩盞。
    { x: 4, z: 63.6, headingDeg: 180 },
    { x: 40, z: 63.6, headingDeg: 180 },
  ],
  // 南邊的下一區也停滿了。
  cars: [
    ...boundaryCars(STREET, YARD.northZ, YARD.southZ),
    streetCar(STREET, 34, 'far', 'crossover', 0.6),
    ...parkedRow(75, 0, -32, 8.6, 'cc-crccc-ccrc', 4),
    ...parkedRow(116, 180, -32, 8.6, 'c-cccrcc-ccc', 9),
    ...parkedRow(134, 0, -32, 8.6, 'ccc-ccrccc-c', 2),
  ],
  hedges: [
    { line: [-98, 5, -40, 5], step: 3.5, size: 2.6 },
    { line: [-98, 50, -40, 50], step: 3.5, size: 2.6 },
    { line: [-28, 61, 66, 61], step: 4, size: 2.4 },
  ],
  buildings: [
    { id: 'airfield', x: 0, z: YARD.northZ },
    { id: 'airportBooth', x: -87, z: 30.5 },
    { id: 'shuttleBus', x: 47, z: 22 },
  ],
  treeLines: [],
  backdrops: [],
  groundCover: [
    [WALK_BACK_X, -420, 420, YARD.northZ],
    [YARD.eastX, YARD.northZ, 420, YARD.southZ],
  ],
  raised: [
    [WALK_BACK_X, YARD.northZ, -39, DRIVE[0]],
    [-39, YARD.northZ, YARD.eastX, 0],
    [-39, 0, WEST_X, DRIVE[0] - 3],
    [EAST_X, 0, YARD.eastX, SOUTH_Z],
    [WALK_BACK_X, DRIVE[1], -39, YARD.southZ],
    [-39, DRIVE[1] + 3, WEST_X, SOUTH_Z],
    [-39, SOUTH_Z, YARD.eastX, YARD.southZ],
    [ISLAND[0] + ISLAND_RADIUS, ISLAND[1], ISLAND[2] - ISLAND_RADIUS, ISLAND[3]],
    // 島兩端的圓頭中間剩下的一線。
    [ISLAND[0], ISLAND[1] + ISLAND_RADIUS, ISLAND[0] + ISLAND_RADIUS, ISLAND[3] - ISLAND_RADIUS],
    [ISLAND[2] - ISLAND_RADIUS, ISLAND[1] + ISLAND_RADIUS, ISLAND[2], ISLAND[3] - ISLAND_RADIUS],
  ],
  openHorizon: 'north',
  hazeScale: 3,
  shadow: { minXFt: -100, maxXFt: 84, minZFt: -30, maxZFt: 80 },
  litCars: [
    // 跟在接駁車後面找位子的、正要進來的。
    { x: 52, z: 34, lights: 'driving' },
    { x: -70, z: 38, lights: 'braking' },
    // 街上：兩頭等紅燈的、對向開過去的。
    { x: -125, z: -17.8, lights: 'braking' },
    { x: -125, z: 73.8, lights: 'braking' },
    { x: -143.5, z: 34, lights: 'driving' },
  ],
  light: {
    area: [-128, -44, 100, 124],
    height: 34,
    brightness: 2.4,
    moon: 0.6,
    reflectionAt: { x: -12, z: 28 },
  },
  // 繳費亭的車道上往回看：圍籬外的飛機、路燈下的車與接駁車。
  resultShot: {
    eyeFt: [-93, 6, 26.5],
    landscape: { carX: 0.3, carY: -0.24, fovDeg: 38 },
    portrait: { carX: 0, carY: 0.34, fovDeg: 65 },
  },
};
