// 5-5 到 5-7 的灰盒子：真的模型做好之前先站在那裡，位置與大小是定案的（docs/web-japan-2-plan.md）。做好一個就換掉一個，最後刪掉這個檔。
// 這個檔寫的是公尺，draft() 換成英尺。
import { Box3, BufferGeometry, Group } from 'three';
import { mToFt } from '../core/units';
import { block, cylinder } from './partShapes';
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
/** 一間接一間的房子：沿著自己的 x，從 from 開始。 */
const row = (from: number, houses: readonly (readonly [wide: number, high: number])[], depth: number, colors: readonly number[]): Box[] => {
  let at = from;
  return houses.map(([wide, high], index) => {
    const x0 = at;
    at += wide;
    return [x0, at, 0, high, -depth, 0, colors[index % colors.length]];
  });
};

// ── 5-6（塔與西側的店：正面朝東，自己的 x 往北；東側：正面朝西，自己的 x 往南） ──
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
