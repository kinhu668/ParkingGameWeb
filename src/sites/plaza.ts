// 1-2「餐車日」的基地（docs/web-rollout-plan.md §5.1）：街邊的小商場。一個車道開口，中間一座雙排車格，走道繞它一圈；
// 西邊走道的南半段今天擺了餐車，用拒馬封起來。北邊是三間店。
import { signText } from '../level/environmentSigns';
import { CURB_FLUSH_FT, type CurbPoint } from '../props/curbs';
import { accessAisle, boundaryCars, stallLines, streetCar, stripe, throatCorner } from './pieces';
import type { SitePlan, StreetPlan } from './sitePlan';

const STREET: StreetPlan = { section: 'divided', side: 'south', curb: 84.5, driveways: [[-12, 14]] };
/** 街邊人行道的裡側、店前走道的路緣與店面的正面。 */
const WALK_BACK_Z = 78;
const STORE_CURB_Z = -60;
const STORE_FACE_Z = -70;
/** 店前走道從路緣的背面開始。 */
const WALK_FRONT_Z = STORE_CURB_Z - 0.45;

const flush = { height: CURB_FLUSH_FT };
const at = (x: number, z: number, radius?: number): CurbPoint => (radius === undefined ? { x, z } : { x, z, radius });

/** 車格的邊線：最南與最北的兩條是花圃的路緣，不畫。 */
const STALL_EDGES_Z = [18, 9, 0, -9, -18] as const;

export const PLAZA: SitePlan = {
  street: STREET,
  blocks: [],
  curbs: [
    // 西邊的花圃：車道開口、走道，到第一格車格；車格與無障礙通道；再到店前走道。
    { paint: 'red', points: [{ ...at(-12, WALK_BACK_Z), ...flush }, at(-12, WALK_BACK_Z - 3), at(-12, 30)] },
    {
      paint: 'plain',
      points: [
        at(-12, 30),
        at(-12, 27, 3),
        at(-30, 27, 1.5),
        at(-30, -36, 1.5),
        at(-26.5, -36),
        { ...at(-24, -36), ...flush },
        { ...at(-18, -36), ...flush },
        at(-15.5, -36),
        at(-12, -36, 3),
        at(-12, -39.5),
      ],
    },
    { paint: 'red', points: [at(-12, -39.5), at(-12, STORE_CURB_Z, 3), at(72, STORE_CURB_Z, 3), at(72, -30.5)] },
    // 東邊的花圃。
    { paint: 'plain', points: [at(72, -30.5), at(72, -27, 3), at(90, -27, 1.5), at(90, 27, 1.5), at(72, 27, 3), at(72, 30.5)] },
    { paint: 'red', points: [at(72, 30.5), at(72, 60, 4), at(14, 60, 3), at(14, WALK_BACK_Z - 3), { ...at(14, WALK_BACK_Z), ...flush }] },
    // 雙排車格兩頭的花圃。
    { paint: 'red', points: [at(12, 32.4), at(12, 36, 3), at(48, 36, 3), at(48, 32.4)] },
    { paint: 'plain', points: [at(48, 32.4), at(48, 27, 2), at(12, 27, 2), at(12, 32.4)] },
    { paint: 'red', points: [at(48, -32.4), at(48, -36, 3), at(12, -36, 3), at(12, -32.4)] },
    { paint: 'plain', points: [at(12, -32.4), at(12, -27, 2), at(48, -27, 2), at(48, -32.4)] },
  ],
  beds: [
    [
      at(-44, WALK_BACK_Z, 0),
      ...throatCorner(STREET, -12, -1),
      at(-12, 27, 3),
      at(-30, 27, 1.5),
      at(-30, -36, 1.5),
      at(-26.5, -36),
      { ...at(-24, -36, 0), ...flush },
      at(-24, -42.45),
      at(-24, STORE_CURB_Z, 0),
      at(-44, STORE_CURB_Z, 0),
    ],
    // 店門口的步道與走道之間。
    [
      { ...at(-18, -36, 0), ...flush },
      at(-15.5, -36),
      at(-12, -36, 3),
      at(-12, STORE_CURB_Z, 0),
      at(-18, STORE_CURB_Z, 0),
      at(-18, -42.45),
    ],
    [
      ...throatCorner(STREET, 14, 1),
      at(104, WALK_BACK_Z, 0),
      at(104, STORE_CURB_Z, 0),
      at(72, STORE_CURB_Z, 0),
      at(72, -27, 3),
      at(90, -27, 1.5),
      at(90, 27, 1.5),
      at(72, 27, 3),
      at(72, 60, 4),
      at(14, 60, 3),
    ],
    [at(12, 36, 3), at(48, 36, 3), at(48, 27, 2), at(12, 27, 2)],
    [at(12, -27, 2), at(48, -27, 2), at(48, -36, 3), at(12, -36, 3)],
  ],
  planters: [],
  walks: [
    // 店前 10 ft，鋪進店面底下 3 ft（門與櫥窗退在正面後面）；車道以外的兩段往前補到花圃的邊。
    { rect: [-75, STORE_FACE_Z - 3.2, 135, WALK_FRONT_Z], jointX: 5, jointZ: 5 },
    { rect: [-75, WALK_FRONT_Z, -11.7, STORE_CURB_Z + 0.15], jointX: 5 },
    { rect: [71.7, WALK_FRONT_Z, 135, STORE_CURB_Z + 0.15], jointX: 5 },
    // 無障礙車格到店門口的步道：不必走到車道上。
    { rect: [-24.1, STORE_CURB_Z + 0.15, -17.9, -36.45], jointZ: 5 },
  ],
  ramps: [{ x: -21, z: -36.45, half: 3 }],
  warningTiles: [[-24, -39.45, -18, -36.45]],
  cornerFills: [
    { x: -12, z: STORE_CURB_Z, radius: 3, sideX: -1, sideZ: -1 },
    { x: 72, z: STORE_CURB_Z, radius: 3, sideX: 1, sideZ: -1 },
  ],
  gutters: [
    { line: [0, -34, 0, 30] },
    { line: [60, -46, 60, 46] },
  ],
  inlets: [
    { x: 0, z: 31.5 },
    { x: 60, z: 47.5 },
  ],
  stripes: [
    ...stallLines('eastWest', -12, -29.9, STALL_EDGES_Z.slice(0, 4)),
    ...stallLines('eastWest', -12, -29.9, [-18, -27], 'blue'),
    ...accessAisle([-29.7, -35.6, -12, -27], [-12, -27, -12, -35.6]),
    // 雙排：橫線一路畫到對面，中間一條分開兩排。
    ...stallLines('eastWest', 12, 48, STALL_EDGES_Z),
    stripe([30, -26.6, 30, 26.6]),
    ...stallLines('eastWest', 72, 89.9, STALL_EDGES_Z),
    // 出場那一半的停止線。
    stripe([-9.5, 75.3, -1, 75.3], 'white', 1.5),
  ],
  marks: [
    { kind: 'stop', x: -5.2, z: 69.4, headingDeg: 180 },
    { kind: 'access', x: -15.6, z: -22.5, headingDeg: 270 },
    { kind: 'noParking', x: -15.4, z: -31.5, headingDeg: 270 },
  ],
  posts: [
    { kind: 'stop', x: -14, z: 75.6, headingDeg: 0 },
    { kind: 'vanAccess', x: -31.2, z: -22.5, headingDeg: 90 },
  ],
  monument: {
    x: -24.5,
    z: 70.5,
    rows: [
      { text: signText('open_lot', 'PAPER CRANE NOODLES'), style: 'shopB', y: 4.78, height: 0.78 },
      { text: signText('open_lot', 'TIDEPOOL BOOKS'), style: 'clubMinor', y: 3.88, height: 0.78 },
      { text: signText('open_lot', 'BUTTERCUP BAKERY'), style: 'shopA', y: 2.98, height: 0.78 },
    ],
  },
  bollards: [],
  furniture: [],
  trees: [
    { x: -22, z: 40, crown: 14, height: 19 },
    { x: 19, z: 31.5, crown: 7.4, height: 10.6 },
    { x: 41, z: -31.5, crown: 7.8, height: 11 },
    { x: 82, z: -46, crown: 15, height: 20 },
    { x: -37, z: -8, crown: 15, height: 20 },
    { x: 43, z: 31.5, crown: 7.6, height: 10.8 },
    { x: 19, z: -31.5, crown: 7.2, height: 10.4 },
    { x: 82, z: 40, crown: 14, height: 19 },
    { x: 97, z: 14, crown: 13, height: 18 },
    { x: -37, z: 20, crown: 15, height: 21 },
    { x: -37, z: -46, crown: 15, height: 19 },
    { x: 97, z: -14, crown: 13, height: 17 },
    { x: 36.5, z: 69, crown: 13, height: 18 },
    { x: 57, z: 69, crown: 13, height: 17 },
    { x: 81, z: 68, crown: 14, height: 19 },
    { x: -37, z: 60, crown: 15, height: 20 },
  ],
  lamps: [
    { x: 30, z: 31.5, headingDeg: 180 },
    { x: 30, z: -31.5, headingDeg: 0 },
    { x: -37, z: 6, headingDeg: 90 },
    { x: 96, z: 0, headingDeg: 270 },
    { x: -17, z: 58, headingDeg: 90 },
    { x: 76, z: 50, headingDeg: 270 },
    { x: 66, z: 70, headingDeg: 0 },
    { x: -37, z: -28, headingDeg: 90 },
  ],
  cars: [
    ...boundaryCars(STREET, -30, 90),
    streetCar(STREET, -64, 'near', 'hatchback', 0.65),
    streetCar(STREET, 30, 'far', 'crossover', 0.33),
    streetCar(STREET, 121, 'near', 'pickup', 0.05),
    streetCar(STREET, -40, 'farCurbside', 'midsize', 0.9),
    streetCar(STREET, 62, 'farCurbside', 'minivan', 0.45),
    streetCar(STREET, -96, 'far', 'midsize', 0.15),
  ],
  hedges: [
    // 車道開口與街邊。
    { line: [-14.6, 34, -14.6, 72], step: 3.7, size: 2.7 },
    { line: [-41, 74.6, -20, 74.6], step: 3.2, size: 3 },
    { line: [19, 74.6, 102, 74.6], step: 3.4, size: 3 },
    { line: [19, 63.2, 68, 63.2], step: 3.4, size: 2.7 },
    { line: [75.2, 34, 75.2, 57], step: 3.6, size: 2.8 },
    // 東西兩側的綠帶。
    { line: [-33, -32, -33, 23], step: 4.1, size: 2.9 },
    { line: [-41.5, -56, -41.5, 68], step: 5.2, size: 3.4 },
    { line: [93, -23, 93, 23], step: 4, size: 2.9 },
    { line: [101.5, -56, 101.5, 70], step: 5.4, size: 3.4 },
    // 靠店面的兩個角落。
    { line: [-41, -57, -28, -57], step: 4.2, size: 2.8 },
    { line: [-14.8, -56.5, -14.8, -41], step: 3.1, size: 2.4 },
    { line: [75, -57, 100, -57], step: 3.4, size: 2.8 },
    { line: [76, -30.4, 88, -30.4], step: 3.2, size: 2.6 },
    // 雙排車格兩頭。
    { line: [15.5, 33.3, 44.5, 33.3], step: 2.9, size: 2.4 },
    { line: [15.5, -33.3, 44.5, -33.3], step: 2.9, size: 2.4 },
  ],
  buildings: [{ id: 'plazaRow', x: 30, z: STORE_FACE_Z }],
  // 東西兩側各兩排、對街一排、店面後面幾棵高的。
  treeLines: [
    { line: [-56, -52, -56, 70], count: 7, width: 22, height: 27 },
    { line: [-78, -110, -78, 62], count: 8, width: 26, height: 33 },
    { line: [117, -52, 117, 70], count: 7, width: 22, height: 27 },
    { line: [140, -110, 140, 62], count: 8, width: 26, height: 33 },
    { line: [-170, 144, 230, 144], count: 13, width: 20, height: 24 },
    { line: [-110, -132, 170, -132], count: 10, width: 27, height: 41 },
  ],
  backdrops: [
    { x: -104, z: -20, facingX: 1, facingZ: 0, width: 126, depth: 60, height: 22, wall: 0xb8a68a, accent: 0x365a52 },
    { x: 166, z: 4, facingX: -1, facingZ: 0, width: 118, depth: 60, height: 20, wall: 0xa89f92, accent: 0x7c3b30 },
    { x: -70, z: 161, facingX: 0, facingZ: -1, width: 110, depth: 60, height: 24, wall: 0x9c6f56, accent: 0x2f3b46 },
    { x: 44, z: 163, facingX: 0, facingZ: -1, width: 96, depth: 60, height: 18, wall: 0xc2b293, accent: 0x8a5a2e },
    { x: 152, z: 161, facingX: 0, facingZ: -1, width: 100, depth: 60, height: 22, wall: 0xb3ada0, accent: 0x3f5b57 },
  ],
  groundCover: [
    [-420, STORE_CURB_Z, -44, WALK_BACK_Z],
    [104, STORE_CURB_Z, 420, WALK_BACK_Z],
    [-420, -420, -75, STORE_CURB_Z],
    [135, -420, 420, STORE_CURB_Z],
    [-75, -420, 135, -112],
  ],
  raised: [
    [-44, 30, -12, 75],
    [-44, 27, -15, 30],
    [-44, -34.5, -30, 25.5],
    [-44, STORE_CURB_Z, -24, -37.5],
    [-17.5, STORE_CURB_Z, -12, -39],
    [-9, STORE_FACE_Z, 69, STORE_CURB_Z],
    [72, STORE_CURB_Z, 104, -30],
    [90, -25.5, 104, 25.5],
    [72, 30, 104, 75],
    [17, 60, 68, 75],
    [14, 27, 46, 33],
    [15, 33, 45, 36],
    [14, -33, 46, -27],
    [15, -36, 45, -33],
  ],
  shadow: { minXFt: -58, maxXFt: 112, minZFt: -62, maxZFt: 106 },
  // 在餐車北側的走道上往東北看：車停在兩邊的車中間，店面的招牌在後面。
  resultShot: {
    eyeFt: [-5, 13.6, 6],
    landscape: { carX: 0.34, carY: -0.3, fovDeg: 46 },
    portrait: { carX: 0, carY: 0.34, fovDeg: 62 },
  },
};
