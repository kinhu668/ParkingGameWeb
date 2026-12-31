// 5-5 到 5-7 的灰盒子：真的模型做好之前先站在那裡，位置與大小是定案的（docs/web-japan-2-plan.md）。做好一個就換掉一個，最後刪掉這個檔。
// 這個檔寫的是公尺，draft() 換成英尺。
import { Box3, BufferGeometry, Group } from 'three';
import { mToFt } from '../core/units';
import type { LightPanel } from '../render/lightBake';
import { block, cylinder } from './partShapes';
import type { BuildingBlock } from './storefrontKit';
import { assembleBuilding, createParts, type BuildingOptions } from './storefrontKit';

/** 兩端的座標：東西、上下、南北（模型自己的座標，公尺）。 */
type Box = readonly [x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color?: number | undefined];
type Thing = Box | BufferGeometry;

const shapes = (things: readonly Thing[]): BufferGeometry[] =>
  things.map((thing) => {
    if (thing instanceof BufferGeometry) {
      return thing.clone();
    }
    const [x0, x1, y0, y1, z0, z1, color = 0xb7ada0] = thing;
    return block(mToFt(x0), mToFt(x1), mToFt(y0), mToFt(y1), mToFt(z0), mToFt(z1), color);
  });

/** houses 擋鏡頭；thin（圍籬、柱子、樹、雪堆）不擋，擋到車的時候淡掉。 */
const draft = (name: string, houses: readonly Box[], thin: readonly Thing[] = []) => (options: BuildingOptions): Group => {
  const group = new Group();
  group.name = name;
  if (houses.length > 0) {
    const parts = createParts();
    parts.stucco.push(...shapes(houses));
    const blocks = houses.map(([x0, x1, base, top, back, front]) => ({ x0: mToFt(x0), x1: mToFt(x1), front: mToFt(front), back: mToFt(back), base: mToFt(base), top: mToFt(top) }));
    group.add(assembleBuilding(`${name}Houses`, parts, { ...options, blocks }));
  }
  if (thin.length > 0) {
    const parts = createParts();
    parts.stucco.push(...shapes(thin));
    const blocks = parts.stucco.map((geometry) => {
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox ?? new Box3();
      return { x0: min.x, x1: max.x, base: min.y, top: max.y, back: min.z, front: max.z };
    });
    group.add(assembleBuilding(`${name}Thin`, parts, { ...options, blocks, thin: true }));
  }
  return group;
};
const pole = (x: number, z: number, diameter: number, height: number, color = 0x7d8285, base = 0): BufferGeometry =>
  cylinder(mToFt(diameter) / 2, mToFt(diameter) / 2, mToFt(height), mToFt(x), mToFt(base), mToFt(z), color, 16);
/** 斜的矮牆：從 a 到 b。 */
const slant = ([ax, az]: readonly [number, number], [bx, bz]: readonly [number, number], thick: number, height: number, color: number): BufferGeometry => {
  const long = Math.hypot(bx - ax, bz - az);
  return block(-mToFt(thick) / 2, mToFt(thick) / 2, 0, mToFt(height), -mToFt(long) / 2, mToFt(long) / 2, color)
    .rotateY(Math.atan2(bx - ax, bz - az))
    .translate(mToFt((ax + bx) / 2), 0, mToFt((az + bz) / 2));
};
/** 一間接一間的房子：沿著自己的 x，從 from 開始。 */
const row = (from: number, houses: readonly (readonly [wide: number, high: number])[], depth: number, colors: readonly number[]): Box[] => {
  let at = from;
  return houses.map(([wide, high], index) => {
    const x0 = at;
    at += wide;
    return [x0, at, 0, high, -depth, 0, colors[index % colors.length]];
  });
};
const lit = (at: readonly [number, number, number], size: readonly [number, number], strength: number, facing: LightPanel['facing'] = 'all', color = 0xffd6a2, focus?: number): LightPanel => ({
  at: at.map(mToFt) as [number, number, number],
  facing,
  size: size.map(mToFt) as [number, number],
  color,
  strength,
  ...(focus === undefined ? {} : { focus }),
});
const solid = (x0: number, x1: number, back: number, front: number, top: number): BuildingBlock => {
  const [a, b, c, d, e] = [x0, x1, back, front, top].map(mToFt) as [number, number, number, number, number];
  return { x0: a, x1: b, back: c, front: d, top: e };
};

// ── 5-5（店：正面朝東，自己的 x 往北；旅館：正面朝西，自己的 x 往南） ──
const [SNOW, STONE, WOOD] = [0xe6ecf4, 0x74777a, 0x4a2f1e] as const;
const WOODS = [0x7a5a3e, 0xcfc6b4, 0x6b4a32, 0xd6cfc0] as const;
const SOUTH_SHOPS = [[7.32, 9.4], [7.92, 7], [7.01, 7], [6.7, 9.4], [7.62, 7], [7.32, 9.4]] as const;
const NORTH_SHOPS = [[7.92, 9.4], [7.32, 7], [8.23, 9.4], [7.92, 7], [7.01, 7], [6.7, 9.4], [7.62, 7], [7.32, 9.4]] as const;
export const createOnsenShops = draft('onsenShops', [
  ...row(-49.09, SOUTH_SHOPS, 8, WOODS),
  ...row(4.9, NORTH_SHOPS, 8, WOODS),
  [-5.2, 4.9, 0, 4.6, -8.7, -1.7, 0x5a3a24],
]);
export const ONSEN_SHOPS_LIGHTS: readonly LightPanel[] = [
  ...[-30.2, -23.4, -16.3, -8.8].map((x) => lit([x, 1.55, 0.15], [5.6, 2], 0.75, 180, 0xffdcae)),
  lit([-0.2, 1.7, -1.4], [6, 1.8], 0.7, 180, 0xffdcae),
  lit([9, 1.6, 0.15], [6, 2], 0.8, 180, 0xffdcae),
];
export const ONSEN_SHOPS_SOLIDS: readonly BuildingBlock[] = [solid(-49, -5.2, -4, 0, 6), solid(-5.2, 4.9, -6, -1.7, 4), solid(4.9, 13, -4, 0, 6)];

export const createOnsenInn = draft(
  'onsenInn',
  [[-12, 12, 0, 12, -11, 0, WOOD]],
  [
    [-2.9, 2.9, 3, 4.3, 0, 2.3, 0x2c3138],
    ...[-2.35, 2.35].flatMap((x): Box[] => [[x - 0.13, x + 0.13, 0, 3, 1.62, 1.88, WOOD], [x - 0.13, x + 0.13, 0, 3, 0, 0.23, WOOD]]),
    [-2.7, 2.7, 0, 0.16, 0, 1.9, STONE],
  ],
);
export const ONSEN_INN_LIGHTS: readonly LightPanel[] = [
  lit([0, 2.75, 1], [4, 1.8], 1.9, 'down', 0xffdcae),
  ...[-2.2, 2.2].map((x) => lit([x, 2.1, 2.2], [0.5, 0.7], 0.8)),
  ...[-7.4, 7.4].flatMap((x) => [lit([x, 1.6, 0.2], [8.4, 1.9], 1, 180, 0xffd09a), lit([x, 4.7, 0.2], [8.4, 1.8], 0.8, 180, 0xffd09a)]),
  lit([0, 7.6, 0.2], [22, 1.8], 1.2, 180, 0xffd09a),
];
export const ONSEN_INN_SOLIDS: readonly BuildingBlock[] = [solid(-12, 12, -6, 0, 9.6)];

/** 瓦斯燈：石橋的四個角，與西岸的欄杆上一盞一盞的。 */
const BRIDGE_LAMPS = [[-0.12, 3.5], [-0.12, -3.5], [11.52, 2.95], [11.52, -2.95]] as const;
const BANK_LAMPS = [31, 21.5, 12, -7.5, -17, -26.5, -36] as const;
export const createOnsenBridge = draft('onsenBridge', [], [
  [0, 11.4, -0.5, 0, -1.95, 1.95, 0x62656a],
  ...[-1, 1].flatMap((side): Thing[] => [
    [1.4, 10.5, 0, 0.95, side === 1 ? 1.65 : -1.95, side === 1 ? 1.95 : -1.65, STONE],
    slant([1.5, side * 1.8], [-0.12, side * 3.5], 0.3, 0.95, STONE),
    slant([10.4, side * 1.8], [11.52, side * 2.95], 0.3, 0.95, STONE),
    [-0.25, 0, 0, 0.95, side === 1 ? 3.45 : -70, side === 1 ? 70 : -3.45, STONE],
    [11.4, 11.65, 0, 0.95, side === 1 ? 2.9 : -12, side === 1 ? 12 : -2.9, STONE],
  ]),
  [-0.3, 0, -2.6, 0, -70, 70, 0x565a5c],
  [11.4, 11.7, -2.6, 0, -70, 70, 0x565a5c],
  ...BRIDGE_LAMPS.map(([x, z]) => pole(x, z, 0.12, 1.9, 0x14161a, 0.95)),
  ...BANK_LAMPS.map((z) => pole(-0.12, z, 0.12, 2.6, 0x14161a, 0.95)),
]);
export const ONSEN_BRIDGE_LIGHTS: readonly LightPanel[] = [
  ...BANK_LAMPS.filter((z) => z > -14).map((z) => lit([-0.12, 3.3, z], [0.36, 0.36], 1.5)),
  ...BRIDGE_LAMPS.map(([x, z]) => lit([x, 2.85, z], [0.36, 0.36], 1.15)),
];

export const createOnsenStreetside = draft('onsenStreetside', [], [
  [-5.2, -4.5, 0, 0.62, 5.6, 62, SNOW],
  [-0.85, -0.25, 0, 0.55, 5.8, 62, SNOW],
  [-5.2, -0.25, 0, 0.8, -8.5, -7.4, SNOW],
  [-5.2, -3.6, 0, 0.5, -62, -8.5, SNOW],
  [-1.7, -0.25, 0, 0.5, -62, -8.5, SNOW],
  [19.2, 22.6, 0, 1.3, -7.4, -4.8, SNOW],
  [20, 22.6, 0, 1.1, 3.8, 8.5, SNOW],
  [11.65, 22.6, 0, 0.6, -12, -7.4, SNOW],
  [11.65, 22.6, 0, 1.2, 8.5, 12, SNOW],
  ...[16.6, 26.5, -12, -21.5, -33].map((z) => pole(-0.5, z, 0.32, 3.6, 0x2b2320)),
  pole(17.5, 9.05, 0.12, 3.44, 0x14161a),
]);
/** 車格後面的樹籬裡有一盞瓦斯燈：倒車的時候看得到格子。 */
export const ONSEN_STREETSIDE_LIGHTS: readonly LightPanel[] = [lit([17.5, 3.3, 9.05], [0.36, 0.36], 4)];

export const createOnsenEast = draft('onsenEast', (
  [[-61, -44, 9], [-43, -27.6, 11.9], [-27, -12.4, 9], [13, 27, 9], [29.4, 45, 11.9], [46.4, 62.4, 9]] as const
).map(([z0, z1, high], index) => [11.75, 21.75, -2.6, high + 2.4, z0, z1, WOODS[index % 4]]));

export const createOnsenHills = draft('onsenHills', [[-15, 0.5, 0, 14, -73, -64, WOOD]], [
  [-120, 140, 0, 34, -150, -130, 0x5b6c92],
  [-60, 60, 34, 52, -150, -130, 0xa8b8d8],
  [110, 130, 0, 30, -130, 110, 0x5b6c92],
  [-130, -110, 0, 26, -130, 110, 0x5b6c92],
]);

// ── 5-6（塔與西側的店：正面朝東，自己的 x 往北；東側：正面朝西，自己的 x 往南） ──
const IVORY = 0xe0dbcc;
/** 門楣從這裡往上才擋跟車鏡頭：鏡頭從門口看進去，視線離門楣不到一般要留的距離（公尺）。 */
const LINTEL = 2.35;
export const createParkingTower = draft(
  'parkingTower',
  [
    [-3.285, -3.05, 0, 28, -3.66, 3.92, IVORY],
    [3.05, 3.285, 0, 28, -3.66, 3.92, IVORY],
    [-3.05, 3.05, 0, 28, -3.66, -3.3, IVORY],
    [-3.05, -1.3, 0, 1.85, 3.62, 3.92, IVORY],
    [1.3, 3.05, 0, 1.85, 3.62, 3.92, IVORY],
    [-3.05, 3.05, LINTEL, 28, 3.62, 3.92, IVORY],
    [-3.285, 3.285, 28, 28.2, -3.66, 3.92, 0x9a9a92],
  ],
  [
    [-3.05, 3.05, 1.85, LINTEL, 3.62, 3.92, IVORY],
    [-2.1, 2.1, 2.95, 3.12, 3.92, 5.42, 0x1f6a8a],
    [1.75, 2.5, 0, 1.65, 3.92, 4.27, 0xc3c8ca],
    pole(-3.65, 7.82, 0.3, 2.3, 0xf0c020),
    [-1.08, 1.08, 0.01, 0.03, -2.675, 2.675, 0xa7afb2],
    ...[-1, 1].map((side): Box => [side * 1.067 - 0.047, side * 1.067 + 0.047, 0.01, 0.13, -2.6, 2.3, 0xf0c020]),
  ],
);

const TOWNS = [0xcbb99f, 0xd8d4ca, 0xa3adb2, 0xc98f6e, 0xe2ddd0, 0xb4bbb0] as const;
export const createTowerWest = draft(
  'towerWest',
  [
    ...row(-60, [[8.6, 9.6], [7.62, 6.6], [7.92, 9.6], [7.32, 6.6]], 14, TOWNS),
    ...row(-19.55, [[7.32, 6.6], [8.23, 6.6]], 14, TOWNS),
    ...row(4, [[8.53, 15], [7.92, 15], [7.32, 12], [7.62, 12], [8.23, 12], [7.32, 12], [8, 15], [8, 12]], 14, TOWNS),
  ],
  [
    ...[-1, 1].map((side) => pole(-24.05 + side * 1.26, -0.75, 0.26, 3.4, 0xc8301c)),
    [-26.5, -21.6, 2.4, 3.4, -0.9, -0.6, 0xc8301c],
    pole(-24.05, -0.35, 0.24, 0.75, 0xa7a59c),
    [-28.45, -25.55, 0, 1.15, -0.28, -0.1, 0xa7a59c],
    [-22.55, -19.65, 0, 1.15, -0.28, -0.1, 0xa7a59c],
    [-28.55, -19.55, 0, 0.15, -9, 0, 0xb9ad97],
  ],
);
export const createTowerEast = draft('towerEast', row(-62, [[7.6, 9], [7.32, 6.6], [6.7, 9.6], [7.92, 9.6], [7.01, 6.6], [7.62, 6.6], [7.32, 6.6], [6.7, 9.6], [7.92, 9.6], [7.01, 6.6], [7.62, 6.6], [7.32, 6.6], [6.7, 9.6], [7.92, 9.6], [7.01, 6.6], [7.62, 6.6]], 8, TOWNS));
export const createTowerStreetside = draft('towerStreetside', [], [44, 20, -8, -34].map((z) => pole(13.84, z, 0.3, 11, 0xa9a79f)));
export const createTowerSkyline = draft('towerSkyline', [
  [-26, -8, 0, 34, -16, -1, 0x9fa9b0],
  [-24, -8, 0, 26, 2, 19, 0xc2b7a6],
  [-40, -12, 0, 46, -44, -20, 0x8a97a2],
  [-34, -10, 0, 38, 24, 46, 0xb4b0a8],
  [30, 52, 0, 40, -40, -14, 0xa3adb4],
  [32, 54, 0, 31, 8, 30, 0xc4bcae],
  [-70, 80, 0, 30, -86, -74, 0xa9b4bc],
  [-70, 80, 0, 24, 78, 90, 0xb4b0a8],
]);

// ── 5-7（店：正面朝南；其餘直接用關卡的座標） ──
export const createRestStop = draft(
  'restStop',
  [[-24, 20, 0, 6.6, -12, 0, 0x565c60]],
  [
    [-25, 21, 4.05, 4.4, 0, 3, 0xd9dcdc],
    ...Array.from({ length: 9 }, (_, index): Box => [-14.9 + 1.12 * index, -13.88 + 1.12 * index, 0.15, 1.98, 0.14, 0.86, [0xe9edf0, 0xc21f22, 0x1f4aa8][index % 3]]),
  ],
);
export const REST_STOP_LIGHTS: readonly LightPanel[] = [
  lit([-9, 1.3, 0.9], [9, 1.6], 1.6, 180, 0xe4f0ff),
  lit([6, 2.1, 0.3], [20, 2.8], 2.2, 180, 0xffe6bc),
  lit([0, 3.9, 2.2], [36, 0.6], 1.4, 'down', 0xfff0d6),
];
export const REST_STOP_SOLIDS: readonly BuildingBlock[] = [solid(-24, 20, -12, 0, 6.6)];

const MASTS = [[-9.1, -11.6], [9.1, -3.2], [-9.1, 9.4], [9.1, 15.2], [-24, -4], [24, 6], [-13, 27], [13, 31]] as const;
export const createRestLot = draft('restLot', [], [
  ...MASTS.map(([x, z]) => pole(x, z, 0.22, 12)),
  ...MASTS.map(([x, z]): Box => [Math.min(x, x - Math.sign(x) * 2.1), Math.max(x, x - Math.sign(x) * 2.1), 11.75, 11.95, z - 0.15, z + 0.15]),
]);
export const REST_LOT_LIGHTS: readonly LightPanel[] = MASTS.map(([x, z]) => lit([x - Math.sign(x) * 1.3, 11.6, z], [1.6, 1.6], 34, 'down', 0xe6f0ff, 0.7));

const DECK = 0x9a9ea0;
export const createRestRamps = draft('restRamps', [], [
  [-90, 90, 11, 13.5, -54, -44, DECK],
  [-96, 98, 18, 20.5, -84, -74, DECK],
  ...[-75, -45, -15, 15, 45, 75].flatMap((x): Box[] => [[x - 1, x + 1, 0, 11, -50, -48, DECK], [x - 1, x + 1, 0, 18, -80, -78, DECK]]),
]);
export const createRestSkyline = draft('restSkyline', [], [
  [-420, 420, 0, 22, -560, -550, 0x0d1424],
  ...[78, 222].map((x): Box => [x - 2, x + 2, 0, 76, -334, -326, 0x5f7086]),
  [-80, 380, 23, 25, -333, -327, 0x39465a],
]);
