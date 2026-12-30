// 4-3 崖頂的房子，六種：現代的方盒子、木瓦的海邊大屋、西班牙式紅瓦、七〇年代的單斜屋頂、五〇年代的低屋頂、雨淋板的小屋。
// 都是加州海岸看得到的做法：面海的一整面玻璃、伸到崖邊的露台、煙囪。尺寸與顏色由叫的人給，才不會兩棟一樣。
// 座標見 beachVilla.ts：x 從 0 往右，正面 z = 0 朝 +Z，單位是英尺。
import { boardWall, hipRoof, plasterWall, shingleWall, type WindowLook } from './bayHouseKit';
import { block, only, shade } from './partShapes';
import { deck, flatLid, gableTop, mass, railing, shedFill, shedRoof, solarPanels, stack, turned, uprightWall, type Skin, type Villa } from './beachVilla';
import { spread, type Spot } from './plazaStores';
import { airConditioner, roofVent, tube, type Opening } from './storefrontKit';

export interface Plan {
  readonly wide: number;
  readonly body: number;
  readonly trim: number;
  /** 第二種料：木板、磚、瓦。 */
  readonly accent: number;
  readonly tiles: readonly [number, number];
  /** 簡單的外形（simple）做幾層；不給就隨意。 */
  readonly floors?: 1 | 2;
}

export type Design = (villa: Villa, plan: Plan) => void;

const EAST = Math.PI / 2;
const plaster = (color: number): Skin => ({ build: plasterWall, color });
const boards = (color: number): Skin => ({ build: boardWall, color });
const uprights = (color: number): Skin => ({ build: uprightWall, color });
/** 一片一片的木瓦離鏡頭七、八十呎：用大一點的片。 */
const shakes = (color: number): Skin => ({ build: (house, ...area) => shingleWall({ ...house, detail: 'low' }, ...area), color });

/** 深色鋁框的大玻璃。 */
const slider = (frame: number): WindowLook => ({ casing: frame, sash: frame, width: 0.16, head: 'plain', casement: true });

/** 現代的方盒子：下面灰泥、上面一塊木頭的往前挑出來，平屋頂、玻璃欄杆。 */
export const modern: Design = (villa, { wide, body, trim, accent }) => {
  const look = slider(trim);
  const upper = wide - 11;
  mass(villa, { x: [0, wide], z: [-30, 0], y: [0, 10], skin: plaster(body), look, south: [[1.5, 13, 0.7, 8.8], [14.2, 25.5, 0.7, 8.8], [28, wide - 2, 0.7, 8.8]], east: [[1.5, 11, 0.7, 8.8], [16, 19, 4, 8.4], [23, 27, 4, 8.4]], west: [[4, 9, 4, 8.4], [20, 28, 0.7, 8.8]], north: [[6, 10, 4, 8.4]] });
  flatLid(villa, [0, wide], [-30, 0], 10, [1.1, 0.5], trim);
  mass(villa, { x: [0, upper], z: [-27, 3], y: [11.1, 20.6], skin: uprights(accent), look, south: [[1.2, 12, 11.8, 19.6], [13.2, upper - 1.2, 11.8, 19.6]], east: [[1.2, 10, 11.8, 19.6], [17, 20, 14, 19.2], [23, 26, 14, 19.2]], west: [[3, 8, 14, 19.2], [18, 28, 11.8, 19.6]] });
  villa.parts.stucco.push(only(block(0, upper, 10.6, 11.1, 0, 3, shade(body, 0.9)), 'down', 'front', 'left', 'right'));
  flatLid(villa, [0, upper], [-27, 3], 20.6, [0.9, 2.2], trim);
  // 旁邊那一塊的屋頂是露台。
  for (const [from, to] of [[[upper, 0.2], [wide + 0.2, 0.2]], [[wide + 0.2, 0.2], [wide + 0.2, -16]]] as const) {
    railing(villa, from, to, 11.1, 'glass', 0x9ea2a1);
  }
  stack(villa, [upper - 4.2, upper + 0.4], [-15, -11.6], [11, 26.5], body, false);
  solarPanels(villa, [3, upper - 6], -14, 21.5, 2);
  airConditioner(villa.parts, wide - 5, 11.1, -23, 5, 'low');
  deck(villa, [-1, wide + 2], [0, 10], 0.6, 'glass', 0x9a8669, 0x6e5c48);
};

/** 木瓦的大屋：山牆朝海、一整面格子窗、二樓的白欄杆陽台、旁邊矮一截的廂房、紅磚煙囪。 */
export const shingled: Design = (villa, { wide, body, trim, accent, tiles }) => {
  const look: WindowLook = { casing: trim, sash: trim, lights: [2, 2], width: 0.42 };
  const doors: WindowLook = { ...look, head: 'plain', casement: true, lights: [4, 4] };
  const [third, middle] = [wide / 3, wide / 2];
  mass(villa, { x: [0, wide], z: [-30, 0], y: [0, 18], skin: shakes(body), look, east: [[4, 7.4, 12, 17], [14, 17.4, 12, 17], [23, 26.4, 12, 17]], west: [[3, 6.4, 3, 8], [21, 24.4, 3, 8], [4, 7.4, 12, 17], [22, 25.4, 12, 17]], north: [[6, 9.4, 12, 17], [18, 21.4, 12, 17]], south: [[1.6, third - 1, 11.6, 17.2], [2 * third + 1, wide - 1.6, 11.6, 17.2]] });
  gableTop(villa, { x: [0, wide], z: [-30, 0], eave: 18, ridge: 18 + middle * 0.72, over: [1.6, 1.8], tiles, trim, skin: shakes(body), look, front: [[middle - 2.6, middle + 2.6, 19.4, 24.2]], tails: 1.3 });
  // 一樓的落地門、二樓中間開到陽台上的門：牆外再貼一層，牆本身在 mass 裡。
  mass(villa, { x: [1.2, wide - 1.2], z: [-1, 0.35], y: [0.6, 9.4], skin: boards(trim), look: doors, south: [[1, wide / 2 - 2.4, 0.9, 8.6], [wide / 2, wide - 3.4, 0.9, 8.6]] });
  mass(villa, { x: [third, 2 * third], z: [-1, 0.3], y: [10.4, 17.7], skin: boards(trim), look: doors, south: [[0.7, third - 0.7, 10.7, 17.2]] });
  deck(villa, [third - 3, 2 * third + 3], [0.3, 5.4], 10.4, 'bars', trim, shade(trim, 0.94));
  // 廂房：屋脊橫著走。
  mass(villa, { x: [wide, wide + 15], z: [-24, -5], y: [0, 9.6], skin: shakes(body), look, south: [[2, 6, 3, 8], [8.6, 12.6, 3, 8]], east: [[4, 8, 3, 8], [11, 15, 3, 8]] });
  turned(villa, [0, 0], EAST, (side) => gableTop(side, { x: [5, 24], z: [wide, wide + 15], eave: 9.6, ridge: 16.4, over: [1.3, 1.2], tiles, trim, skin: shakes(body), look }));
  stack(villa, [-2.8, 0.1], [-17, -11.5], [0, 18 + middle * 0.72 + 3.5], accent, true);
  deck(villa, [-2, wide + 11], [0.35, 11], 0.7, 'bars', trim, shade(trim, 0.94));
};

/** 西班牙式：白灰泥、紅瓦、圓拱的落地窗、一座方塔、鑄鐵的陽台。 */
export const spanish: Design = (villa, { wide, body, trim, accent, tiles }) => {
  const look: WindowLook = { casing: trim, sash: trim, lights: [2, 3], width: 0.2, head: 'plain', casement: true };
  const arched: WindowLook = { ...look, casing: shade(body, 0.96), arch: 2.2 };
  const tower = wide - 13;
  const arches = spread(2, tower - 0.6, 3).slice(0, -1).map((x): Opening => [x + 0.4, x + (tower - 2.6) / 3 - 0.5, 0.7, 8.8]);
  mass(villa, { x: [0, tower + 1], z: [-28, 0], y: [0, 18.4], skin: plaster(body), look, south: [[2.4, 6.6, 11, 17.4], [9, 13.2, 11, 17.4], [tower - 5, tower - 1.4, 12.4, 17]], west: [[4, 7, 12.4, 17], [12, 15, 12.4, 17], [20, 23, 3, 8]], north: [[6, 9, 12.4, 17], [16, 19, 12.4, 17]] });
  mass(villa, { x: [0.6, tower - 0.4], z: [-1, 0.4], y: [0.4, 10], skin: plaster(body), look: arched, south: arches.map(([a, b, c, d]): Opening => [a - 0.6, b - 0.6, c, d]) });
  mass(villa, { x: [tower, wide], z: [-15, 1.6], y: [0, 25], skin: plaster(shade(body, 1.02)), look: { ...look, arch: 1.4 }, south: [[2, 5.4, 18.6, 23.6], [7.6, 11, 18.6, 23.6], [4, 9, 11.4, 16.8], [3, 10, 1, 8.4]], east: [[3, 6.4, 18.6, 23.6], [9.8, 13.2, 18.6, 23.6], [5.5, 10.5, 11.4, 16.8]], west: [[4, 7.4, 20, 23.6]] });
  mass(villa, { x: [tower + 1, wide - 1], z: [-28, -15], y: [0, 11], skin: plaster(body), look, east: [[4, 8, 3, 8]] });
  flatLid(villa, [tower + 1, wide - 1], [-28, -15], 11, [0.6, 0.3], accent);
  const [hip, ridge] = [{ ...villa, detail: 'low' as const }, 25 + 4.4];
  hipRoof(hip, [tower - 1.4, wide + 1.4, -16.4, 3], [wide - 7, wide - 6, -7.2, -6.2], [25, ridge], tiles, tiles[0]);
  villa.parts.trim.push(only(block(tower - 1.4, wide + 1.4, 24.6, 25, -16.4, 3, trim), 'down', 'front', 'back', 'left', 'right'));
  turned(villa, [0, 0], EAST, (side) => gableTop(side, { x: [0, 28], z: [0, tower + 1], eave: 18.4, ridge: 23.4, over: [1.5, 0.5], tiles, trim, skin: plaster(body), look }));
  // 鑄鐵的陽台與底下的兩根托木。
  villa.parts.trim.push(block(1.4, 14.4, 10.1, 10.5, 0, 3.7, shade(body, 0.9)), ...[3, 12.6].map((x) => block(x - 0.3, x + 0.3, 9.4, 10.1, 0.4, 3.2, trim)));
  for (const [from, to] of [[[1.6, 3.5], [14.2, 3.5]], [[14.2, 3.5], [14.2, 0]], [[1.6, 0], [1.6, 3.5]]] as const) {
    railing(villa, from, to, 10.5, 'bars', 0x2f2b28);
  }
  stack(villa, [5, 8.6], [-17, -13.6], [20, 28.6], body, false);
  deck(villa, [-1, wide + 1], [0.4, 10], 0.6, 'bars', 0x3a3430, 0x6e5c48);
};

/** 七〇年代：直的紅木板、兩片往相反方向斜的鐵皮屋頂、上下兩層木露台、一根黑鐵的煙囪管。 */
export const seventies: Design = (villa, { wide, body, trim, accent, tiles }) => {
  const look = slider(trim);
  const split = wide * 0.56;
  mass(villa, { x: [0, split], z: [-29, 0], y: [0, 16.6], skin: uprights(body), look, south: [[1.4, 9, 0.8, 8.6], [10.2, split - 1.4, 0.8, 8.6], [1.4, 9, 11, 16.2], [10.2, split - 1.4, 11, 16.2]], west: [[3, 7, 11, 15.6], [19, 27, 11, 16]], north: [[5, 9, 12, 15.6]], east: [[2, 7.6, 12.2, 16]] });
  shedFill(villa, [0, split], [-29, 0], 16.6, [16.6, 22.6], accent);
  shedRoof(villa, [0, split], [-29, 0], [16.6, 22.6], 1.8, tiles[0], trim);
  mass(villa, { x: [split, wide], z: [-25, -4], y: [0, 11], skin: uprights(shade(body, 0.94)), look, south: [[2, wide - split - 2, 0.8, 8.6]], east: [[3, 9, 3.4, 8.6], [13, 18, 3.4, 8.6]] });
  shedFill(villa, [split, wide], [-25, -4], 11, [17.4, 11], accent);
  shedRoof(villa, [split, wide], [-25, -4], [17.4, 11], 1.6, tiles[1], trim);
  // 高的那片屋頂底下的一排高窗：貼在灰泥的三角形前面。
  const glass = spread(1.4, split - 1.4, 3);
  mass(villa, { x: [0.6, split - 0.6], z: [-0.4, 0.25], y: [17.2, 21.6], skin: uprights(body), look, south: glass.slice(1).map((x, index): Opening => [(glass[index] ?? 0) - 0.4, x - 0.9, 17.6, 21.2]) });
  villa.parts.metal.push(tube(0.55, 0.55, 9, split + 3.4, 14, -17, 0x2c2a29, villa.detail === 'low' ? 6 : 10), tube(0.95, 0.75, 0.6, split + 3.4, 23, -17, 0x2c2a29, villa.detail === 'low' ? 6 : 10));
  deck(villa, [0, split], [0.25, 7.6], 10, 'boards', 0x9a8064, 0x75604a);
  deck(villa, [-2, wide + 1], [0.2, 13], 0.7, 'boards', 0x9a8064, 0x75604a);
};

/** 五〇年代：長長的一層樓、很平的屋頂伸出去好幾呎、一整排玻璃、寬寬的石頭煙囪。 */
export const midcentury: Design = (villa, { wide, body, trim, accent, tiles }) => {
  const look = slider(trim);
  const panes = spread(1.4, wide * 0.72, 4);
  mass(villa, { x: [0, wide], z: [-28, 0], y: [0, 9.4], skin: uprights(body), look, south: [...panes.slice(1).map((x, index): Opening => [(panes[index] ?? 0) + 0.2, x - 0.2, 0.7, 8.8]), [wide * 0.78, wide - 3, 4, 8.4]], east: [[2, 9, 0.7, 8.8], [16, 21, 4, 8.4]], west: [[4, 9, 4, 8.4], [18, 26, 0.7, 8.8]], north: [[8, 14, 5, 8.4]] });
  const middle = wide / 2;
  gableTop(villa, { x: [0, wide], z: [-28, 0], eave: 9.4, ridge: 9.4 + middle * 0.17, over: [2.6, 4.4], tiles, trim, skin: boards(shade(body, 1.05)), look, front: [[middle - 7, middle - 0.4, 10, 12.3], [middle + 0.4, middle + 7, 10, 12.3]] });
  // 屋脊下面露出來的樑。
  villa.parts.trim.push(...[middle - 9, middle, middle + 9].map((x) => only(block(x - 0.2, x + 0.2, 8.7 + (middle - Math.abs(x - middle)) * 0.17, 9.6 + (middle - Math.abs(x - middle)) * 0.17, -0.4, 4.2, trim), 'left', 'right', 'down', 'front')));
  villa.parts.stone.push(only(block(wide * 0.7, wide * 0.7 + 7, 0, 17.6, -13.5, -10, accent), 'front', 'back', 'left', 'right', 'up'));
  deck(villa, [-2, wide * 0.8], [0, 12], 0.6, 'glass', 0x9a8669, 0x6e5c48);
};

/** 雨淋板的小屋：四面斜的屋頂，正面上下兩層白欄杆的門廊。 */
export const cottage: Design = (villa, { wide, body, trim, accent, tiles }) => {
  const look: WindowLook = { casing: trim, sash: trim, lights: [2, 1], width: 0.42 };
  const middle = wide / 2;
  const front = (low: number, high: number): Opening[] => [[2, 6.4, low + 2.2, high], [middle - 2.8, middle + 2.8, low, high], [wide - 6.4, wide - 2, low + 2.2, high]];
  mass(villa, { x: [0, wide], z: [-28, 0], y: [0, 18.6], skin: boards(body), look, south: [...front(0.9, 8.2), ...front(10.9, 17.6)], east: [[3, 6.4, 12.4, 17.4], [12, 15.4, 12.4, 17.4], [21, 24.4, 12.4, 17.4], [5, 8.4, 2.8, 8]], west: [[3, 6.4, 12.4, 17.4], [12, 15.4, 12.4, 17.4], [21, 24.4, 12.4, 17.4]], north: [[5, 8.4, 12.4, 17.4], [wide - 9, wide - 5.6, 12.4, 17.4]] });
  // 屋頂連同門廊一起蓋住。
  const [x0, x1, z0, z1] = [-1.5, wide + 1.5, -29.5, 9];
  const low = { ...villa, detail: 'low' as const };
  hipRoof(low, [x0, x1, z0, z1], [middle - 1, middle + 1, -16, -5], [19.4, 19.4 + wide * 0.36], tiles, tiles[0]);
  villa.parts.trim.push(only(block(x0, x1, 18.6, 19.4, z0, z1, trim), 'front', 'back', 'left', 'right'), only(block(x0, x1, 18.6, 19.4, z0, z1, 0xc9d3d0), 'down'));
  // 門廊：柱子上下對齊，二樓的樓板夾在中間。
  const posts = spread(0.4, wide - 0.4, 4);
  villa.parts.trim.push(...posts.flatMap((x) => [[0.7, 9.6], [10.5, 18.6]].map(([a = 0, b = 0]) => only(block(x - 0.25, x + 0.25, a, b, 7.3, 7.8, trim), 'front', 'back', 'left', 'right'))));
  deck(villa, [0, wide], [0, 8], 10.5, 'bars', trim, trim);
  deck(villa, [-1, wide + 1], [0, 9.4], 0.7, 'bars', trim, shade(trim, 0.94));
  stack(villa, [wide * 0.72, wide * 0.72 + 3], [-20, -17], [19, 19.4 + wide * 0.36 + 3.2], accent, true);
  roofVent(villa.parts, wide * 0.3, 19.4 + wide * 0.2, -22, 0.3, 'low');
};

/** 後面幾排看不清楚的房子：牆、窗、兩種屋頂。 */
export const simple: Design = (villa, { wide, body, trim, tiles, floors }) => {
  const low = { ...villa, detail: 'low' as const };
  const tall = (floors ?? (villa.rng() < 0.45 ? 2 : 1)) === 2 ? 17.5 : 9.5;
  const deep = 26 + 8 * villa.rng();
  const { trim: walls, matte } = low.parts;
  walls.push(only(block(0, wide, -1, tall, -deep, 0, body), 'front', 'back', 'left', 'right'));
  const row = (y: number): void => {
    for (const x of spread(3, wide - 3, 4)) {
      matte.push(only(block(x - 1.5, x + 1.5, y, y + 4, -0.02, 0.05, 0x39444c), 'front'), only(block(x - 1.5, x + 1.5, y, y + 4, -deep - 0.05, -deep + 0.02, 0x39444c), 'back'));
    }
    for (const z of spread(-deep + 5, -5, 2)) {
      matte.push(only(block(-0.05, wide + 0.05, y, y + 4, z - 1.5, z + 1.5, 0x39444c), 'left', 'right'));
    }
  };
  row(3);
  if (tall > 12) {
    row(12);
  }
  const over: Spot = [1.4, 1.2];
  if (villa.rng() < 0.5) {
    turned(low, [0, 0], EAST, (side) => gableTop(side, { x: [0, deep], z: [0, wide], eave: tall, ridge: tall + deep * 0.22, over, tiles, trim, skin: boards(body), look: slider(trim) }));
  } else {
    const [x0, x1, z0, z1] = [-1.4, wide + 1.4, -deep - 1.4, 1.4];
    hipRoof(low, [x0, x1, z0, z1], [wide * 0.4, wide * 0.6, -deep / 2 - 0.5, -deep / 2 + 0.5], [tall, tall + 6], tiles, tiles[0]);
    // 封簷板與簷底：從街谷往上看，牆與屋頂之間才不會漏出天空。
    walls.push(only(block(x0, x1, tall - 0.5, tall, z0, z1, trim), 'front', 'back', 'left', 'right', 'down'));
  }
};
