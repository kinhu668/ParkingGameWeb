// 4-3「左右平移」的基地（docs/web-rollout-plan.md §11）：海灘的停車場。海與木棧道在南邊，山壁在北邊；西邊的街走到沙灘為止，
// 車道從那裡進出，走道往東是盡頭。
import { CURB_FLUSH_FT, type CurbPoint } from '../props/curbs';
import { accessAisle, boundaryCars, hatching, stallLines, streetCar, stripe, throatCorner } from './pieces';
import type { SitePlan, StreetPlan } from './sitePlan';

const DRIVE = [-26, 0] as const;
/** 街的盡頭：路緣與木棧道。 */
const STREET_END_Z = 17.4;
const STREET: StreetPlan = { section: 'twoLane', side: 'west', curb: 74.5, driveways: [DRIVE], end: STREET_END_Z };
/** 街邊人行道的裡側；對街的路緣與人行道外側。 */
const WALK_BACK_X = -68;
const STREET_FAR_X = -112.5;
const FAR_WALK_X = -126;
/** 走道 z −26…0；車格頭上的路緣；車格的西端，與走道的盡頭。 */
const AISLE_NORTH_Z = -26;
const STALL_HEAD_Z = 18;
const WEST_X = -49.5;
const EAST_X = 67.5;
/** 木棧道：到 z = 31.6 為止，再過去是沙灘（props/beachShore.ts）。北邊的花圃後面是山壁（props/beachBluff.ts）。 */
const BOARDWALK = { backZ: 18.45, frontZ: 31.6, eastX: 118, color: 0x9b8262 } as const;
const BLUFF_Z = -42;
/** 無障礙車格旁邊的通道，接到木棧道的坡道。 */
const AISLE = [40.5, 49.5] as const;

const flush = { height: CURB_FLUSH_FT };
const at = (x: number, z: number, radius?: number): CurbPoint => (radius === undefined ? { x, z } : { x, z, radius });
const boards = { color: BOARDWALK.color, jointX: 1 } as const;

export const BEACH: SitePlan = {
  street: STREET,
  blocks: [],
  curbs: [
    { paint: 'red', points: [{ ...at(WALK_BACK_X, AISLE_NORTH_Z), ...flush }, at(-65, AISLE_NORTH_Z), at(EAST_X, AISLE_NORTH_Z, 3), at(EAST_X, STALL_HEAD_Z, 1.5), at(59, STALL_HEAD_Z)] },
    {
      paint: 'plain',
      points: [
        at(59, STALL_HEAD_Z),
        at(52.5, STALL_HEAD_Z),
        { ...at(47.5, STALL_HEAD_Z), ...flush },
        { ...at(42.5, STALL_HEAD_Z), ...flush },
        at(37.5, STALL_HEAD_Z),
        at(WEST_X, STALL_HEAD_Z, 1.5),
        at(WEST_X, 3.5),
      ],
    },
    { paint: 'red', points: [at(WEST_X, 3.5), at(WEST_X, 0, 3), at(-65, 0), { ...at(WALK_BACK_X, 0), ...flush }] },
    // 街的盡頭。
    { paint: 'red', points: [at(-STREET.curb, STREET_END_Z), at(STREET_FAR_X, STREET_END_Z)] },
  ],
  beds: [
    [at(WALK_BACK_X, BLUFF_Z, 0), ...throatCorner(STREET, DRIVE[0], -1), at(EAST_X, AISLE_NORTH_Z, 3), at(EAST_X, STALL_HEAD_Z, 0), at(76, STALL_HEAD_Z, 0), at(76, BLUFF_Z, 0)],
    [at(WALK_BACK_X, STALL_HEAD_Z, 0), at(WEST_X, STALL_HEAD_Z, 0), at(WEST_X, 0, 3), ...throatCorner(STREET, DRIVE[1], 1)],
  ],
  planters: [],
  walks: [
    { rect: [FAR_WALK_X, STREET_END_Z + 0.45, WEST_X - 0.45, BOARDWALK.frontZ], ...boards },
    // 街兩邊的人行道直接接上木棧道。
    { rect: [FAR_WALK_X, STREET_END_Z, STREET_FAR_X, STREET_END_Z + 0.45], ...boards },
    { rect: [-STREET.curb, STREET_END_Z, WALK_BACK_X + 0.6, STREET_END_Z + 0.45], ...boards },
    { rect: [WEST_X - 0.45, BOARDWALK.backZ, BOARDWALK.eastX, BOARDWALK.frontZ], ...boards },
    { rect: [EAST_X + 0.45, STREET_END_Z + 0.45, BOARDWALK.eastX, BOARDWALK.backZ], ...boards },
  ],
  ramps: [{ x: 45, z: BOARDWALK.backZ, half: 2.5, up: 'south' }],
  warningTiles: [[42.5, BOARDWALK.backZ, 47.5, BOARDWALK.backZ + 3]],
  cornerFills: [
    { x: WEST_X, z: STALL_HEAD_Z, radius: 1.5, sideX: -1, sideZ: 1 },
    { x: EAST_X, z: STALL_HEAD_Z, radius: 1.5, sideX: 1, sideZ: 1 },
  ],
  gutters: [{ line: [-46, -13, 66, -13] }],
  inlets: [{ x: -47.6, z: -13 }],
  stripes: [
    ...stallLines('northSouth', 0, 17.9, [-40.5, -31.5, -22.5, -13.5, -4.5, 4.5, 13.5, 22.5, 31.5]),
    ...stallLines('northSouth', 0, 17.9, [...AISLE, 58.5], 'blue'),
    ...accessAisle([AISLE[0], 0, AISLE[1], 17.6], [AISLE[0], 0, AISLE[1], 0]),
    // 迴車格。
    ...hatching([58.8, 0, 67.4, 17.8], 'white'),
    stripe([58.8, 0, 67.4, 0]),
    // 出場那一半的停止線、車道的雙黃線。
    stripe([-64.4, -25, -64.4, -14], 'white', 1.5),
    stripe([-64.8, -13.36, -50, -13.36], 'yellow'),
    stripe([-64.8, -12.64, -50, -12.64], 'yellow'),
  ],
  marks: [
    { kind: 'access', x: 54, z: 3.6, headingDeg: 180 },
    { kind: 'noParking', x: 45, z: 3.4, headingDeg: 180 },
    { kind: 'noParking', x: 63.1, z: 3.4, headingDeg: 180 },
  ],
  posts: [
    { kind: 'stop', x: -66.4, z: -28.4, headingDeg: 90 },
    { kind: 'vanAccess', x: 54, z: 19.6, headingDeg: 0 },
  ],
  monument: null,
  // 街的盡頭：車開不上木棧道。
  bollards: [-108, -101, -94, -87, -80].map((x) => ({ x, z: 20.4 })),
  furniture: [
    { kind: 'bench', x: -32, z: 29.6, headingDeg: 180 },
    { kind: 'bench', x: 8, z: 29.6, headingDeg: 180 },
    { kind: 'bench', x: 32, z: 29.6, headingDeg: 180 },
    { kind: 'litterBin', x: 38, z: 28.6, headingDeg: 180 },
    { kind: 'bikeRack', x: 74, z: 25, headingDeg: 180 },
  ],
  trees: [{ x: 72, z: -12, crown: 7, height: 11 }],
  lamps: [
    // 起點後面 60 ft 不立：倒車出來時跟車鏡頭在那上面。
    { x: -34, z: -29.4, headingDeg: 180 },
    { x: 32, z: -29.4, headingDeg: 180 },
    { x: 60, z: -29.4, headingDeg: 180 },
  ],
  cars: [
    // 南邊的盡頭是木棧道，只有北邊要車擋著。
    ...boundaryCars(STREET, -38, 0, true).filter(({ z }) => z < -38),
    streetCar(STREET, -78, 'far', 'midsize', 0.5),
  ],
  hedges: [
    { line: [-60, -30, 64, -30], step: 4.2, size: 2.6 },
    { line: [-62, -36, 70, -36], step: 4.6, size: 3.2 },
    { line: [-63, 5, -53, 5], step: 3, size: 2.2 },
    { line: [-63, 13.6, -53, 13.6], step: 3, size: 2.2 },
    { line: [71.6, -22, 71.6, 12], step: 3.6, size: 2.4 },
  ],
  buildings: [
    { id: 'beachBluff', x: 0, z: BLUFF_Z },
    { id: 'beachShore', x: 0, z: BOARDWALK.frontZ },
  ],
  treeLines: [],
  backdrops: [],
  groundCover: [
    [WALK_BACK_X, -420, 420, BLUFF_Z],
    [76, BLUFF_Z, 420, STALL_HEAD_Z],
  ],
  raised: [
    [WALK_BACK_X, BLUFF_Z, EAST_X, AISLE_NORTH_Z],
    [EAST_X, BLUFF_Z, 76, STALL_HEAD_Z],
    [WALK_BACK_X, 0, -52.5, STALL_HEAD_Z],
    [WALK_BACK_X, STALL_HEAD_Z, 37.5, BOARDWALK.frontZ],
    [52.5, STALL_HEAD_Z, BOARDWALK.eastX, BOARDWALK.frontZ],
  ],
  sea: { shoreZ: BOARDWALK.frontZ + 62 },
  openHorizon: 'south',
  shadow: { minXFt: -96, maxXFt: 96, minZFt: -80, maxZFt: 70 },
  // 山腳下往回看：整排車、沙灘、救生員的塔和海。
  resultShot: {
    eyeFt: [-68, 13, -41],
    landscape: { carX: 0.22, carY: -0.28, fovDeg: 40 },
    portrait: { carX: 0, carY: 0.32, fovDeg: 77 },
  },
};
