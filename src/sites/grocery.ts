// 4-1「退一點就好」的基地（docs/web-rollout-plan.md §11）：社區小超市。一個車道開口進出，走道兩邊各一排車，東邊的底是
// 畫斜線的迴車格；店在北邊，街在南邊。
import { signText } from '../level/environmentSigns';
import { CURB_FLUSH_FT, type CurbPoint } from '../props/curbs';
import { accessAisle, boundaryCars, hatching, stallLines, streetCar, stripe, throatCorner } from './pieces';
import type { SitePlan, StreetPlan } from './sitePlan';

/** 車道開口 26 ft；消防栓兩邊各 15 ft 漆紅。 */
const DRIVE = [-62, -36] as const;
const HYDRANT_X = -18;
const STREET: StreetPlan = { section: 'divided', side: 'south', curb: 74.5, driveways: [DRIVE], redCurbs: [[HYDRANT_X - 15, HYDRANT_X + 15]] };
const WALK_BACK_Z = 68;
/** 店面的正面；店前走道從路緣的背面開始，鋪到店面底下 3 ft。 */
const STORE_FACE_Z = -14;
const WALK_FRONT_Z = -0.45;
/** 走道：北排車格 z 0–18、南排 42–60；西端是花圃，東端是盡頭的路緣。 */
const WEST_X = -31.5;
const EAST_X = 57.5;
/** 基地的東西兩邊。 */
const YARD_X = 84;

const flush = { height: CURB_FLUSH_FT };
const at = (x: number, z: number, radius?: number): CurbPoint => (radius === undefined ? { x, z } : { x, z, radius });

/** 7 格 9 ft 的車格的邊線；再往東是廂型車的無障礙車格與它的通道。 */
const STALL_EDGES_X = [-22.5, -13.5, -4.5, 4.5, 13.5, 22.5] as const;
const AISLE = [40.5, 48.5] as const;
/** 南排最東邊畫斜線的迴車格，從這裡到東邊的路緣。 */
const TURNAROUND_X = 49.5;

export const GROCERY: SitePlan = {
  street: STREET,
  blocks: [],
  curbs: [
    // 開口西側一路繞到北排的第一格。
    { paint: 'red', points: [{ ...at(DRIVE[0], WALK_BACK_Z), ...flush }, at(DRIVE[0], 65), at(DRIVE[0], 18, 12), at(WEST_X, 18, 3), at(WEST_X, 14.5)] },
    {
      paint: 'plain',
      points: [at(WEST_X, 14.5), at(WEST_X, 0, 1.5), at(37, 0), { ...at(42, 0), ...flush }, { ...at(47, 0), ...flush }, at(52, 0), at(EAST_X, 0, 1.5), at(EAST_X, 17)],
    },
    { paint: 'red', points: [at(EAST_X, 17), at(EAST_X, 60, 1.5), at(TURNAROUND_X, 60)] },
    { paint: 'plain', points: [at(TURNAROUND_X, 60), at(WEST_X, 60, 1.5), at(WEST_X, 45.5)] },
    { paint: 'red', points: [at(WEST_X, 45.5), at(WEST_X, 42, 2.2), at(DRIVE[1], 42, 2.2), at(DRIVE[1], 65), { ...at(DRIVE[1], WALK_BACK_Z), ...flush }] },
  ],
  beds: [
    [at(-YARD_X, WALK_BACK_Z, 0), ...throatCorner(STREET, DRIVE[0], -1), at(DRIVE[0], 18, 12), at(WEST_X, 18, 3), at(WEST_X, 0, 0), at(-YARD_X, 0, 0)],
    [...throatCorner(STREET, DRIVE[1], 1), at(EAST_X + 0.45, WALK_BACK_Z, 0), at(EAST_X + 0.45, 60, 0), at(WEST_X, 60, 1.5), at(WEST_X, 42, 2.2), at(DRIVE[1], 42, 2.2)],
    [at(63.5, WALK_BACK_Z, 0), at(YARD_X, WALK_BACK_Z, 0), at(YARD_X, 0, 0), at(63.5, 0, 0)],
  ],
  planters: [],
  walks: [
    // 店前 14 ft；車格以外的地方往前補到花圃的邊。
    { rect: [-YARD_X, STORE_FACE_Z - 3.2, YARD_X, WALK_FRONT_Z], jointX: 5, jointZ: 5 },
    { rect: [-YARD_X, WALK_FRONT_Z, WEST_X - 0.45, 0.15], jointX: 5 },
    { rect: [63.5, WALK_FRONT_Z, YARD_X, 0.15], jointX: 5 },
    // 從街上走到店門口的步道。
    { rect: [EAST_X + 0.45, WALK_FRONT_Z, 63.6, WALK_BACK_Z - 0.1], jointZ: 5 },
  ],
  ramps: [{ x: 44.5, z: WALK_FRONT_Z, half: 2.5 }],
  warningTiles: [[42, WALK_FRONT_Z - 3, 47, WALK_FRONT_Z]],
  cornerFills: [
    { x: WEST_X, z: 0, radius: 1.5, sideX: -1, sideZ: -1 },
    { x: EAST_X, z: 0, radius: 1.5, sideX: 1, sideZ: -1 },
    { x: EAST_X, z: 60, radius: 1.5, sideX: 1, sideZ: 1 },
  ],
  gutters: [{ line: [-44, 30, 54, 30] }],
  inlets: [{ x: -45.6, z: 30 }],
  stripes: [
    ...stallLines('northSouth', 18, 0.1, STALL_EDGES_X),
    ...stallLines('northSouth', 18, 0.1, [31.5, ...AISLE], 'blue'),
    ...accessAisle([AISLE[0], 0.3, AISLE[1], 18], [AISLE[0], 18, AISLE[1], 18]),
    ...stallLines('northSouth', 42, 59.9, [...STALL_EDGES_X, 31.5, 40.5, TURNAROUND_X]),
    // 迴車格。
    ...hatching([TURNAROUND_X, 42, 57.4, 59.8], 'white'),
    stripe([TURNAROUND_X, 42, 57.4, 42]),
    // 出場那一半的停止線、開口的雙黃線。
    stripe([-61, 65, -50, 65], 'white', 1.5),
    stripe([-49.36, 45, -49.36, 65.7], 'yellow'),
    stripe([-48.64, 45, -48.64, 65.7], 'yellow'),
  ],
  marks: [
    { kind: 'access', x: 36, z: 14.4, headingDeg: 0 },
    { kind: 'noParking', x: 44.5, z: 14.6, headingDeg: 0 },
    { kind: 'noParking', x: 53.45, z: 45.6, headingDeg: 180 },
  ],
  exitSign: { x: -64.8, z: 46 },
  posts: [
    { kind: 'stop', x: -64, z: 66.4, headingDeg: 0 },
    { kind: 'vanAccess', x: 36, z: -1.6, headingDeg: 180 },
  ],
  monument: { x: -12, z: 64, rows: [{ text: signText('open_lot', "OTTERBY'S MARKET"), style: 'shopC', y: 3.6, height: 1.5 }] },
  bollards: [26, 31].map((x) => ({ x, z: -1.6 })),
  furniture: [{ kind: 'hydrant', x: HYDRANT_X, z: 72.6, headingDeg: 180 }],
  trees: [
    // 不能再往東：轉進出口時，遠鏡頭從這裡到店前的上空掃過去。
    { x: -66, z: 9, crown: 12, height: 17 },
    { x: -73, z: 34, crown: 15, height: 20 },
    { x: 14, z: 64, crown: 9, height: 14 },
    { x: -79, z: 50, crown: 12, height: 18 },
    { x: 74, z: 16, crown: 14, height: 19 },
    { x: 40, z: 64, crown: 9, height: 14.5 },
    { x: 74, z: 46, crown: 13, height: 18 },
    { x: -78, z: 11, crown: 13, height: 19 },
  ],
  lamps: [
    { x: -33.75, z: 51, headingDeg: 270 },
    { x: 0, z: 63.4, headingDeg: 0 },
    { x: 66, z: 30, headingDeg: 270 },
  ],
  cars: [
    ...boundaryCars(STREET, -68.5, 62),
    streetCar(STREET, 24, 'far', 'midsize', 0.2),
    streetCar(STREET, 88, 'near', 'pickup', 0.6),
    streetCar(STREET, -40, 'farCurbside', 'midsize', 0.9),
    streetCar(STREET, 10, 'farCurbside', 'crossover', 0.05),
  ],
  hedges: [
    // 開口西側的轉角、開口兩旁、南排車格後面、基地的兩邊。
    { line: [-58, 5, -36, 5], step: 3.3, size: 2.8 },
    { line: [-56, 13.5, -37, 13.5], step: 3.1, size: 2.5 },
    { line: [-66.5, 22, -66.5, 61], step: 3.4, size: 2.8 },
    { line: [-26, 62.4, 55, 62.4], step: 3.4, size: 2.4 },
    { line: [-80, 4, -80, 64], step: 4.4, size: 3.4 },
    { line: [67, 4, 67, 64], step: 3.7, size: 2.8 },
    { line: [79, 4, 79, 64], step: 4.6, size: 3.4 },
  ],
  buildings: [{ id: 'otterbyMarket', x: -3, z: STORE_FACE_Z }],
  treeLines: [
    { line: [-98, -120, -98, 60], count: 9, width: 22, height: 27 },
    { line: [100, -120, 100, 60], count: 9, width: 22, height: 28 },
    { line: [-190, 134, 190, 134], count: 13, width: 20, height: 24 },
    { line: [-120, -150, 120, -150], count: 9, width: 27, height: 42 },
  ],
  backdrops: [
    { x: -150, z: 10, facingX: 1, facingZ: 0, width: 110, depth: 60, height: 20, wall: 0xb59c7c, accent: 0x7c3b30 },
    { x: 156, z: -10, facingX: -1, facingZ: 0, width: 110, depth: 60, height: 24, wall: 0xa9a596, accent: 0x3f5b57 },
    { x: -80, z: 152, facingX: 0, facingZ: -1, width: 110, depth: 60, height: 20, wall: 0x9c6f56, accent: 0x2f3b46 },
    { x: 46, z: 152, facingX: 0, facingZ: -1, width: 110, depth: 60, height: 24, wall: 0xc0ab8a, accent: 0x365a52 },
  ],
  groundCover: [
    [-420, -420, -YARD_X, WALK_BACK_Z],
    [YARD_X, -420, 420, WALK_BACK_Z],
    [-YARD_X, -420, YARD_X, -128],
  ],
  raised: [
    [-YARD_X, 18, DRIVE[0], 65],
    [-YARD_X, STORE_FACE_Z, -34.5, 18],
    [WEST_X, STORE_FACE_Z, 37, 0],
    [52, STORE_FACE_Z, EAST_X, 0],
    [EAST_X, STORE_FACE_Z, YARD_X, WALK_BACK_Z],
    [-33, 60, EAST_X, STREET.curb],
    [DRIVE[1], 45, WEST_X, 65],
  ],
  shadow: { minXFt: -96, maxXFt: 92, minZFt: -40, maxZFt: 90 },
  // 並排停在我後面的那一台。
  litCars: [{ x: 0, z: 32.2, lights: 'hazard' }],
  // 花圃裡，停車再開的牌子在鏡頭後面：整面店在車的後面。
  resultShot: {
    eyeFt: [-76, 9, 64],
    landscape: { carX: 0.24, carY: -0.3, fovDeg: 46 },
    portrait: { carX: 0, carY: 0.28, fovDeg: 84 },
  },
};
