// 日本世界的灰盒子：真的模型做好之前先站在那裡，位置與大小是定案的（docs/web-japan-plan.md）。做好一個就換掉一個，最後刪掉這個檔。
import { Box3, BufferGeometry, Group } from 'three';
import { createSigns, fillBox, flat, write, type SignPainter } from './japanSigns';
import { block, cylinder } from './partShapes';
import { assembleBuilding, createParts, type BuildingOptions } from './storefrontKit';

/** 兩端的座標：東西、上下、南北（模型自己的座標，英尺）。 */
type Box = readonly [x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color?: number | undefined];

type Thing = Box | BufferGeometry;

const shapes = (things: readonly Thing[]): BufferGeometry[] =>
  things.map((thing) => {
    if (thing instanceof BufferGeometry) {
      return thing.clone();
    }
    const [x0, x1, y0, y1, z0, z1, color = 0xb7ada0] = thing;
    return block(x0, x1, y0, y1, z0, z1, color);
  });

/** houses 擋鏡頭；thin（圍籬、柱子、樹）不擋，擋到車的時候淡掉。 */
const draft = (name: string, houses: readonly Box[], thin: readonly Thing[] = []) => (options: BuildingOptions): Group => {
  const group = new Group();
  group.name = name;
  if (houses.length > 0) {
    const parts = createParts();
    parts.stucco.push(...shapes(houses));
    group.add(assembleBuilding(`${name}Houses`, parts, { ...options, blocks: houses.map(([x0, x1, base, top, back, front]) => ({ x0, x1, front, back, base, top })) }));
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
const pole = (x: number, z: number, diameter: number, height: number, color = 0x7d8285): BufferGeometry => cylinder(diameter / 2, diameter / 2, height, x, 0, z, color, 16);
const each = <T, Made extends Thing>(values: readonly T[], make: (value: T, index: number) => Made): Made[] => values.map(make);
const every = (from: number, step: number, count: number): number[] => Array.from({ length: count }, (_, index) => from + index * step);

// ── 5-1 ──
const hinodeMart = draft(
  'hinodeMart',
  [[-29.35, 29.35, 0, 13.3, -38, 0, 0xe2dccf]],
  [
    [-29.35, 29.35, 9.15, 13.35, 0, 1.6, 0x1c55a8],
    ...each([-26.25, -18.05, -9.85, -1.65, 18.05, 26.25], (x) => [x - 1.35, x + 1.35, 0, 2.6, 6.2, 6.4, 0xd8b030]),
    ...each([15.25, 17.35, 19.45, 21.55], (x) => [x - 0.95, x + 0.95, 0, 3.4, 0.2, 2.1, 0x8f9698]),
  ],
);
/** 店招：靛藍的帶子、白字、朱紅的半個太陽。 */
const storeBand: SignPainter = (pen, w, h) => {
  fillBox(pen, '#1f2d68', 0, 0, w, h);
  fillBox(pen, '#fbf6ea', 0, h * 0.74, w, h * 0.1);
  fillBox(pen, '#e2452c', 0, h * 0.84, w, h * 0.16);
  const middle = w * 0.42;
  pen.fillStyle = '#ff5a36';
  pen.beginPath();
  pen.arc(middle - h * 1.7, h * 0.66, h * 0.34, Math.PI, 0);
  pen.fill();
  write(pen, 'ひのでマート', [middle - h * 0.9, h * 0.08, h * 5.2, h * 0.6]);
  write(pen, 'HINODE MART', [middle + h * 4.8, h * 0.24, h * 2.9, h * 0.32], { color: '#fbf6ea', weight: 700 });
};
export const createHinodeMart = (options: BuildingOptions): Group =>
  hinodeMart(options).add(...createSigns('hinodeMart', [{ size: [58.7, 4.2], shape: flat([58.7, 4.2], [0, 11.25, 1.66]), paint: storeBand, glow: 1.5 }], options));
export const createHinodeRoadside = draft('hinodeRoadside', [], [
  pole(-47, 42.5, 1.3, 30),
  [-47.6, -46.4, 21.3, 29.9, 38.2, 46.8, 0x1c55a8],
  [-47.6, -46.4, 17.6, 20.8, 38.2, 46.8, 0xf0f0ea],
  ...each(every(-14.5, 8, 7), (x) => [x - 0.03, x + 1.5, 4.1, 10, 42.36, 42.44, 0xd8402c]),
  [-420, -16.5, 0.5, 3.2, 79.5, 79.7, 0xf2f2ee],
  [4, 420, 0.5, 3.2, 79.5, 79.7, 0xf2f2ee],
  ...each([-238, -139, -40, 58, 157, 256], (x) => pole(x, 81.6, 1.15, 38, 0xa9a79f)),
  pole(-6, 80.4, 0.2, 9),
  pole(84, 49, 0.7, 23),
  [83.4, 83.6, 16, 23.6, 51.75, 64.25, 0x1f4f9c],
]);
export const createTeaFields = draft('teaFields', [], (
  [
    [-300, -76, -120, 36], [-70, -54, -40, 36], [76, 300, -110, 36], [-300, -20, 92, 190], [-8, 300, 92, 190], [-44, 60, -120, -56],
  ] as const
).flatMap(([x0, x1, z0, z1]) => each(every(z0 + 3, 5.9, Math.floor((z1 - z0) / 5.9)), (z) => [x0, x1, 0.3, 2.9, z - 2.1, z + 2.1, 0x4d6b2f])));
export const createFujiView = draft('fujiView', [], [
  [-700, 730, 0, 60, -1290, -1210, 0x8fa0b4],
  [-330, 360, 60, 140, -1290, -1210, 0x9fb0c4],
  [-110, 140, 140, 240, -1290, -1210, 0xf2f4f8],
]);

// ── 5-2（店：正面朝東，自己的 x 往北） ──
export const createRiverShops = draft('riverShops', each([[-104, 30, 24], [-73.5, 26, 27], [-47, 32, 22], [-14.5, 28, 30], [14, 30, 25], [44.5, 34, 29], [79, 28, 23]] as const, ([x, width, height], index) => [x, x + width, 0, height, -40, 0, [0xa4553f, 0xd9ceb8, 0x9d978a][index % 3]]));
export const createRiverBanks = draft('riverBanks', each(every(-140, 34, 9), (z, index) => [80, 116, 0, 24 + 6 * (index % 3), z, z + 30, 0xc3b8a6]), [
  [14.1, 14.6, -9, 0.7, -420, 420, 0x8d8a82],
  [56, 57.4, -9, 0.7, -420, 420, 0x8d8a82],
  [13.4, 13.6, 0.7, 4.2, -420, 420, 0x24483a],
  [58.1, 58.3, 0.7, 4.2, -420, 420, 0x24483a],
  [57.4, 80, -0.2, 0.5, -420, 420, 0xb39a86],
  [12, 58, 0.5, 1.2, -121, -109, 0xc23a28],
  [12, 58, 1.2, 4.6, -109.4, -109, 0xc23a28],
]);
export const createCherryTrees = draft('cherryTrees', [], [10.8, 61.5].flatMap((x) => every(-160, 25.5, 14).flatMap((z): Thing[] => [pole(x, z, 1.6, 9, 0x5d4a42), [x - 7, x + 9, 15, 24, z - 9, z + 9, 0xf6dce4]])));
export const createRiverStreet = draft('riverStreet', [], [
  pole(-15.3, 26, 0.2, 9),
  [-15.36, -15.24, 6.4, 8.8, 24.9, 27.1, 0x1f4f9c],
  pole(-15.3, -39.6, 0.2, 9),
  [-16.5, -15, 0.5, 5.2, 17.2, 18.8, 0xe8e8e2],
  pole(8.9, 38, 0.25, 9),
  ...each(every(-98, 26, 9), (z) => pole(8.9, z, 0.35, 12, 0x2a2420)),
  [8.8, 9, 10.6, 10.7, -98, 110, 0x2a2420],
]);

// ── 5-3 ──
export const createShowaNorth = draft('showaNorth', [...each(
  [[-196, 28, 32], [-167, 26, 32], [-140, 24, 32], [-115, 26, 32], [-88, 18, 32], [-69.4, 23, 32], [-45.9, 19.4, 19.7], [-25.94, 22, 19.7], [3.94, 20, 19.7], [24.44, 22, 19.7], [46.94, 25, 19.7], [72.44, 26, 32], [98.94, 30, 32]] as const,
  ([x, width, depth], index) => [x, x + width, 0, 20 + 3 * (index % 3), -depth, 0, [0x7a5a40, 0xd9c9a6, 0x9d978a][index % 3]],
), [-60, 60, 0, 19, -84, -50, 0x8a8578]], [[-3.94, 3.94, 0, 5.6, -18.8, -17.8, 0x6e4d33]]);
export const createShowaSouth = draft('showaSouth', each(every(-190, 26, 15), (x, index) => [x, x + 25.5, 0, 19 + 4 * (index % 3), -32, 0, [0x5f8574, 0xd9c9a6, 0x6a4a34][index % 3]]));
export const createShowaStreetside = draft('showaStreetside', [], [
  ...each([-9.78, 9.78], (z) => pole(-62, z, 0.7, 19, 0x2f6a5a)),
  [-62.2, -61.8, 14.2, 18.7, -9.8, 9.8, 0xc8372a],
  ...each([150, 94, -4.89, -92, -176], (x) => pole(x, -9.1, 1.16, 34, 0xa9a79f)),
  pole(24.6, 9.35, 1.44, 4.6, 0xc4271c),
  ...each(every(50, 4, 5), (x) => [x - 1.75, x + 1.75, 0, 2.3, -10.2, -9, 0x8a6238]),
  [-23.2, -20.7, 0, 2.25, -10.15, -9.05, 0xb08a58],
  ...each(every(-42, 3.6, 4), (x) => pole(x, -9.58, 1.15, 1.9, 0x4d7238)),
  ...each([-31, 58], (x) => pole(x, 9.55, 1.2, 1.9, 0x4d7238)),
]);

// ── 5-4（西側的大樓：正面朝東，自己的 x 往北；東側：正面朝西，自己的 x 往南） ──
export const createNeonWest = draft('neonWest', [
  ...each([[27, 25.3, 92], [52.6, 24, 118], [77.1, 14.9, 100], [-57, 25, 104], [-84, 26, 78], [-116, 31, 130]] as const, ([x, width, height], index): Box => [x, x + width, 0, height, -38, 0, [0x55585f, 0x6a5f58, 0x4a5058][index % 3]]),
  // 停車場後面隔一塊空地才是下一棟：車倒進去以後，鏡頭在這塊空地上。
  [-60, 60, 0, 46, -100, -66, 0x6d6a64],
]);
export const createNeonEast = draft('neonEast', each([[-92, 30, 126], [-61.5, 24, 88], [-37, 27, 108], [-9.5, 22, 74], [13, 29, 134], [42.5, 26, 96], [69, 30, 112], [99.5, 34, 90]] as const, ([x, width, height], index) => [x, x + width, 0, height, -38, 0, [0x4a5058, 0x6a5f58, 0x55585f][index % 3]]));
// 丁字路口的對面：高架鐵路與橋下的店，後面是有大螢幕的大樓。
export const createNeonCrossing = draft('neonCrossing', [
  [-300, 400, 0, 15, -186, -158, 0x3f3a36],
  [-300, 400, 15.5, 23.6, -187, -156, 0x7d8285],
  [-90, 20, 0, 120, -250, -196, 0x4a5058],
  [24, 78, 0, 96, -250, -196, 0x33363d],
  [82, 200, 0, 140, -250, -196, 0x55585f],
]);
export const createCoinLot = draft('coinLot', [], [
  [-19.4, -18.9, 0, 1.3, -27, 32, 0xa9a49a],
  [14.4, 14.9, 0.5, 3.4, -27, 15, 0xe8e8e2],
  [-18.4, -16.6, 0, 5.2, 24.9, 27, 0xf0f0ea],
  [-18.5, -15.5, 0, 6.1, 27.3, 32.15, 0xc8372a],
  pole(18.4, 11.2, 0.5, 17, 0xd8b030),
  [16.6, 20.2, 9, 17, 11, 11.4, 0xf0c81e],
  pole(-17.9, -12.6, 0.45, 17),
  ...each([-22.9, -14.7, -6.5, 9.9], (z) => [-9.2, -6.6, 0, 0.62, z - 1.35, z + 1.35, 0xe8c020]),
]);
export const createNeonStreetside = draft('neonStreetside', [], [
  [28.6, 28.8, 0.5, 3.2, -74, 11, 0xe8e8e2],
  [28.6, 28.8, 0.5, 3.2, 36, 200, 0xe8e8e2],
  [77.1, 77.3, 0.5, 3.2, -74, 200, 0xe8e8e2],
  ...each([-40, 5, 80, 140], (z) => pole(27.6, z, 0.6, 26, 0x3a3d40)),
  ...each([-40, 20, 80, 140], (z) => pole(78.3, z, 0.6, 26, 0x3a3d40)),
]);
export const createUmbrellaPeople = draft('umbrellaPeople', [], [
  ...each([[23.6, -62], [21, -57], [24, 43], [20.6, 47], [24.4, 58], [83, -58], [86, 6], [82.4, 40]] as const, ([x, z]) => pole(x, z, 1.4, 5.6, 0x3a4250)),
]);
