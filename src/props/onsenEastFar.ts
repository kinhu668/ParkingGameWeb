// 5-5 河東岸離停車場比較遠的四間旅館（onsenEast.ts）：木橋橋頭、山牆朝河的一間，最北邊排滿外廊的一間，南邊橋頭四層的一間，與最南邊幾乎沒開燈的一間。
// 單位是英尺；正面朝 +Z，x 是關卡的 z。
import { EAST } from './alleyKit';
import { balcony, doorway, FOURTH, groundRow, pentRoof, plainWalls, riverside, SECOND, THIRD, vent, woodBoard, type Plot } from './onsenEastKit';
import { spread } from './nightSouthKit';
import type { Point } from './partShapes';
import { globe, lamplit, storey, timberWall, wallWindow, type WallWindow } from './ryokanKit';
import { gableRoof } from './ryokanRoof';
import { clapboards, facing } from './showaKit';
import type { Opening } from './storefrontKit';

const BRIDGE: Plot = { from: -141.1, to: -90.55, deep: 29, wall: 38.85 };

/** 四層、山牆朝河的一間：最上面一層是米白的灰泥，山牆上一大幅鏝繪；門口正對著北邊的木橋。 */
export const gableInn = riverside(BRIDGE, (house) => {
  const { from, to, deep, wall } = BRIDGE;
  const cream = 0xd9cba6;
  const [door0, door1] = [-99.74, to];
  const posts = spread(from, to, 8);
  const post = (index: number): number => posts[index] ?? 0;
  groundRow(house, [...spread(from, door0, 7), door1], ['lattice', 'plaster', 'lattice', 'bath', 'boards', 'lattice', 'lattice', 'open'], SECOND - 0.44, [post(1), post(4)]);
  doorway(house, [door0, door1], '御宿', '#5a1f1c');
  balcony(house, {
    posts, deck: SECOND, top: THIRD - 0.44, under: THIRD - 0.72, grid: [3, 5], seed: 5211, lamps: [post(2), post(5)],
    rooms: [{ bays: [0, 1], bright: 0 }, { bays: [1, 4], bright: 0.95 }, { bays: [4, 5], bright: 0.4 }, { bays: [5, 7], bright: 1.05 }, { bays: [7, 8], bright: 0.7 }],
  });
  balcony(house, {
    posts, deck: THIRD, top: 29.1, under: 28.3, grid: [3, 6], seed: 5212, lamps: [post(1), post(4), post(7)],
    rooms: [{ bays: [0, 2], bright: 0.8 }, { bays: [2, 3], bright: 0.45 }, { bays: [3, 6], bright: 1 }, { bays: [6, 8], bright: 0.66 }],
  });
  pentRoof(house, [from - 0.4, to + 0.4], [29.75, 28.6], 3.7, 1);
  facing(house, 0, 0, 3.2, (rail) => {
    woodBoard(rail, '貸切風呂', [post(6) - 0.2, post(8) - 0.8, 11.3, 13.7], 0.24);
  });
  const lamps = [1, 3, 5, 7].map((index): Point => [post(index), 37.4, 1.7]);
  const lit = (bay: number, bright: number): WallWindow => ({ hole: [post(bay) + 0.5, post(bay + 1) - 0.5, 32.4, 36.8], bright });
  lamplit(house, lamps, ['stucco', 'wood', 'trim'], (top) => {
    timberWall(top, posts, [FOURTH - 0.3, 32, 37.2, 38.5], 0, [lit(0, 0.6), lit(1, 0.9), lit(3, 1.02), lit(4, 1), lit(6, 0), lit(7, 0.8)], cream);
    // 屋脊朝河：轉四分之一圈做。
    facing(top, EAST, 0, 0, (roof) => {
      gableRoof(roof, {
        x: [0, deep], z: [from, to], peak: wall + 0.42 * ((to - from) / 2), fall: 0.42, out: { front: 0.9, rear: 0.9, left: 3.2, right: 0.8 }, snow: 1.7, pitch: 1.6,
        gables: [{ side: -1, foot: 38.5, color: cream, motif: 'rabbit' }],
      });
    });
  });
  for (const [x, y, z] of lamps) {
    globe(house, [x, y, z], y + 1.1);
  }
  plainWalls(house, BRIDGE, [1, -1]);
}, true);

const NORTH: Plot = { from: -200.1, to: -144.4, deep: 30, wall: 29.5 };

/** 最北邊的一間：兩排外廊，欄杆密一點；正面掛一塊直的木板。 */
export const narrowInn = riverside(NORTH, (house) => {
  const { from, to, deep, wall } = NORTH;
  const posts = spread(from, to, 9);
  const post = (index: number): number => posts[index] ?? 0;
  groundRow(house, posts, ['plaster', 'lattice', 'lattice', 'boards', 'bath', 'lattice', 'boards', 'lattice', 'lattice'], SECOND - 0.44, [post(1), post(4), post(7)]);
  balcony(house, {
    posts, deck: SECOND, top: THIRD - 0.44, under: THIRD - 0.72, grid: [3, 6], seed: 5221, lamps: [post(2), post(7)], pitch: 0.5,
    rooms: [{ bays: [0, 2], bright: 0.7 }, { bays: [2, 5], bright: 1 }, { bays: [5, 6], bright: 0 }, { bays: [6, 9], bright: 0.88 }],
  });
  balcony(house, {
    posts, deck: THIRD, top: 29.2, under: 26.7, grid: [3, 6], seed: 5222, lamps: [post(4)], pitch: 0.5,
    rooms: [{ bays: [0, 3], bright: 0.94 }, { bays: [3, 4], bright: 0.4 }, { bays: [4, 7], bright: 0.76 }, { bays: [7, 8], bright: 0 }, { bays: [8, 9], bright: 1 }],
  });
  facing(house, 0, 0, 3.2, (rail) => {
    woodBoard(rail, '御宿', [post(8) - 0.2, post(8) + 2.2, 13.4, 18.8], 0.24);
  });
  plainWalls(house, NORTH, [1, -1]);
  lamplit(house, [[post(4), 25.5, 1.5]], ['wood', 'trim'], (roof) => {
    gableRoof(roof, {
      x: [from, to], z: [-deep, 0], peak: wall + 0.55 * (deep / 2), fall: 0.55, out: { front: 4.1, rear: 1.4, left: 1.6, right: 1.2 },
      snow: 1.8, pitch: 1.4, arms: posts, gables: [],
    });
  });
}, true);

const SOUTH: Plot = { from: 96.46, to: 147.64, deep: 29.5, wall: 38.85 };

/** 南邊木橋橋頭的四層：二樓的窗跟牆齊平，三、四樓才有外廊。 */
export const tallInn = riverside(SOUTH, (house) => {
  const { from, to, deep, wall } = SOUTH;
  const [door0, door1] = [126.63, 135.83];
  const posts = spread(from, to, 8);
  const post = (index: number): number => posts[index] ?? 0;
  groundRow(house, [...spread(from, door0, 5), door1, (door1 + to) / 2, to], ['lattice', 'plaster', 'boards', 'lattice', 'bath', 'open', 'lattice', 'boards'], SECOND);
  doorway(house, [door0, door1], '内湯', '#1f2f4a');
  storey(house, {
    posts, deck: SECOND, top: THIRD - 0.44, grid: [2, 5], seed: 5231,
    rooms: [{ bays: [0, 2], bright: 0.9 }, { bays: [2, 3], bright: 0 }, { bays: [3, 6], bright: 0.7 }, { bays: [6, 8], bright: 1 }],
  });
  balcony(house, {
    posts, deck: THIRD, top: FOURTH - 0.44, under: FOURTH - 0.72, grid: [3, 6], seed: 5232, lamps: [post(2), post(6)],
    rooms: [{ bays: [0, 1], bright: 0.5 }, { bays: [1, 4], bright: 0.98 }, { bays: [4, 5], bright: 0 }, { bays: [5, 8], bright: 0.8 }],
  });
  balcony(house, {
    posts, deck: FOURTH, top: 38.55, under: 36.2, grid: [4, 5], seed: 5233, lamps: [post(4)],
    rooms: [{ bays: [0, 3], bright: 0.75 }, { bays: [3, 5], bright: 1.02 }, { bays: [5, 6], bright: 0.4 }, { bays: [6, 8], bright: 0 }],
  });
  plainWalls(house, SOUTH, [1, -1]);
  gableRoof(house, {
    x: [from, to], z: [-deep, 0], peak: wall + 0.5 * (deep / 2), fall: 0.5, out: { front: 4.1, rear: 1.6, left: 1.8, right: 1.4 }, snow: 1.7, pitch: 1.4, arms: posts,
    gables: [{ side: -1, foot: 38.45, color: 0xa89a80 }],
  });
}, true);

const LAST: Plot = { from: 152.23, to: 204.72, deep: 30, wall: 29.5 };

/** 最南邊的一間：整面燻黑的木板，只有兩個房間還亮著。 */
export const emberInn = riverside(LAST, (house) => {
  const { from, to, deep, wall } = LAST;
  const posts = spread(from, to, 8);
  const post = (index: number): number => posts[index] ?? 0;
  groundRow(house, posts, ['boards', 'plaster', 'boards', 'boards', 'plaster', 'boards', 'boards', 'boards'], SECOND - 0.44);
  const windows = ([[1, 13.4, 0.9], [3, 13.4, 0], [6, 13.4, 0], [0, 22.4, 0], [2, 22.4, 0], [4, 22.4, 0.55]] as const)
    .map(([bay, y, bright]): WallWindow => ({ hole: [post(bay) + 0.9, post(bay + 1) - 0.9, y, y + 4.2], bright, hood: true }));
  clapboards(house, [from, to, SECOND - 0.44, 29.2], 0, { color: 0x3a2c22, battens: 3.28 }, windows.map(({ hole }): Opening => hole));
  windows.forEach((window) => {
    wallWindow(house, 0.06, window);
  });
  vent(house, [post(4), 6], 6);
  plainWalls(house, LAST, [1, -1]);
  gableRoof(house, {
    x: [from, to], z: [-deep, 0], peak: wall + 0.44 * (deep / 2), fall: 0.44, out: { front: 3.2, rear: 1.6, left: 1.6, right: 1.6 }, snow: 1.9, pitch: 1.6, arms: posts, gables: [],
  });
}, true);
