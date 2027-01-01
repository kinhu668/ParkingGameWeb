// 5-5 河東岸的六間溫泉旅館：直接立在河岸的石牆上，正面朝西。這裡是停車場兩旁看得最清楚的兩間；離得遠的四間在 onsenEastFar.ts，
// 共用的在 onsenEastKit.ts。單位是英尺，用關卡的座標（x 往東、z 往南）；一間一間都朝 +Z 做，再轉過去。
import type { Group } from 'three';
import type { LightPanel } from '../render/lightBake';
import { emberInn, gableInn, narrowInn, tallInn } from './onsenEastFar';
import { balcony, bayWindow, flank, groundRow, landing, lightBox, pipes, plainWalls, riverside, SECOND, THIRD, vent, wallLamp, woodBoard, type Plot } from './onsenEastKit';
import { quad, spread } from './nightSouthKit';
import { block, only, shade } from './partShapes';
import { SOOT, timberWall, type WallWindow } from './ryokanKit';
import { gableRoof, hipFrame, hipSnow, type HipRoof } from './ryokanRoof';
import { facing, planks, type ShowaShop } from './showaKit';
import { rainPipe } from './showaRoofKit';
import { showaRow } from './showaRow';
import { snowy } from './snowKit';
import type { BuildingBlock, BuildingOptions } from './storefrontKit';

/** 側牆的下半截：石腳與一片一片直的木板，雪堆到這裡也不會濕到灰泥。 */
function skirting({ parts, low, rng }: ShowaShop, [x0, x1]: readonly [number, number], top: number): void {
  const cuts = spread(x0, x1, Math.round((x1 - x0) / (low ? 2.6 : 0.8)));
  parts.stone.push(only(block(x0, x1, 0, 0.8, -0.3, 0.08, 0x6c6a64), 'front', 'up'));
  parts.wood.push(planks(cuts.slice(1).map((b, index) => quad((cuts[index] ?? x0) + 0.012, b - 0.012, 0.8, top, 0.02)), shade(SOOT, 1.25), Math.PI / 2, rng, 0.4));
}

// ── 庭院北邊的一間 ───────────────────────────────────────────────────────

const GARDEN: Plot = { from: -88.58, to: -40.68, deep: 28.5, wall: 29.5 };

/** 兩排外廊伸在河上面、水邊一片木棧台；屋脊跟河平行，朝南的山牆對著庭院與停車場。 */
const gardenInn = riverside(GARDEN, (house) => {
  const { from, to, deep, wall } = GARDEN;
  const posts = spread(from, to, 8);
  const post = (index: number): number => posts[index] ?? 0;
  groundRow(house, posts, ['boards', 'lattice', 'open', 'lattice', 'plaster', 'lattice', 'bath', 'bath'], SECOND - 0.44, [post(1), post(4), post(6)]);
  landing(house, [post(2), post(3)], [post(2) - 2.4, post(3) + 2.6], 5.4);
  vent(house, [post(7) - 0.9, 5.4], 2.6);
  balcony(house, {
    posts, deck: SECOND, top: THIRD - 0.44, under: THIRD - 0.72, grid: [3, 6], seed: 5201, lamps: [post(1), post(4), post(7)],
    rooms: [
      { bays: [0, 2], bright: 0.85 }, { bays: [2, 3], bright: 0 }, { bays: [3, 5], bright: 1.02, figure: ['pouring', 3, 1.4, 1] },
      { bays: [5, 6], bright: 0.55 }, { bays: [6, 8], bright: 0.9, open: 6 },
    ],
  });
  balcony(house, {
    posts, deck: THIRD, top: 29.2, under: 26.9, grid: [4, 5], seed: 5202, lamps: [post(2), post(6)],
    rooms: [
      { bays: [0, 1], bright: 0.5 }, { bays: [1, 3], bright: 0.96 }, { bays: [3, 4], bright: 0 }, { bays: [4, 6], bright: 0.74, figure: ['guest', 5, 1.8, -1] },
      { bays: [6, 7], bright: 1.04 }, { bays: [7, 8], bright: 0.36 },
    ],
  });
  facing(house, 0, 0, 2.95, (rail) => {
    lightBox(rail, '御宿', post(7) + 1.6, [12.2, 18.2], [0.3, 2.5]);
  });
  flank(house, 1, to, (side, along) => {
    const lit = (at: number, y: number, tall: number, bright: number): WallWindow => ({ hole: [along(at) - 1.7, along(at) + 1.7, y, y + tall], bright, hood: true });
    skirting(side, [0, along(deep)], 4.5);
    timberWall(side, spread(0.2, along(deep) - 0.2, 5), [4.6, 10.4, 14.3, 20, 23.7, 29.1], 0, [
      lit(8.63, 5.2, 4, 1), { ...lit(19.87, 6.4, 2.6, 0.7) }, lit(3.01, 15, 3.8, 0), { ...lit(14.25, 15, 3.8, 0.95), figure: 'guest' }, lit(25.49, 15, 3.8, 0.55),
      lit(8.63, 24.4, 3.6, 0.85), lit(19.87, 24.4, 3.6, 0),
    ], 0xc6bca6);
    wallLamp(side, [along(11.44), 12]);
    vent(side, [along(23.2), 8.2], 5);
    pipes(side, [26.6, 27.1].map(along), [0.8, 21]);
    rainPipe(side, [[along(0.9), 27.4, 0.5], [along(0.9), 26.4, 0.3], [along(0.9), 0.7, 0.3]], 0x4a3c30, 0.13);
  });
  plainWalls(house, GARDEN, [-1]);
  gableRoof(house, {
    x: [from, to], z: [-deep, 0], peak: wall + 0.48 * (deep / 2), fall: 0.48, out: { front: 4.1, rear: 1.2, left: 0.6, right: 2.2 }, snow: 2, pitch: 1.2, arms: posts,
    gables: [{ side: 1, foot: 29.1, color: 0xc6bca6 }],
  });
});

// ── 停車格後面的一間 ─────────────────────────────────────────────────────

const YARD: Plot = { from: 42.65, to: 88.58, deep: 27.3, wall: 28.55 };
const YARD_ROOF: HipRoof = { x: [40.05, 91.18], z: [-29.9, 2.6], eave: 27.9, peak: 36.4, out: 2.6, skirt: 6.6, snow: 2 };

/** 朝河那一面牆上的兩盞圓燈。 */
const YARD_LAMPS = [59.87, 82.84] as const;

/** 灰泥比較亮、四個出窗的一間；朝北的整面牆就在停車格後面，掛著「内湯」的木板。 */
const yardInn = riverside(YARD, (house) => {
  const { from, to, deep, wall } = YARD;
  const posts = spread(from, to, 8);
  const post = (index: number): number => posts[index] ?? 0;
  const plaster = 0xccc2ac;
  const lit = (bay: number, y: number, bright: number): WallWindow => ({ hole: [post(bay) + 0.9, post(bay + 1) - 0.9, y, y + 4], bright });
  groundRow(house, posts, ['lattice', 'plaster', 'bath', 'bath', 'boards', 'lattice', 'plaster', 'boards'], SECOND - 0.44);
  timberWall(house, posts, [SECOND - 0.33, 13.2, 19.7, 22, wall], 0, [lit(2, 14.2, 0.8), lit(3, 14.2, 0), lit(0, 23, 0.9), lit(5, 23, 0)], plaster);
  bayWindow(house, [post(0) + 0.8, post(2) - 0.8, 13, 18.2], 2.2, 1);
  bayWindow(house, [post(5) + 0.8, post(7) - 0.8, 13, 18.2], 2.2, 0.75, 0.3);
  bayWindow(house, [post(2) + 0.8, post(4) - 0.8, 21.4, 25.4], 2, 0.9, 0.7);
  bayWindow(house, [post(6) + 0.5, post(7) - 0.5, 21.4, 25.4], 2, 0);
  for (const z of YARD_LAMPS) {
    wallLamp(house, [z, 11.9]);
  }
  flank(house, -1, from, (side, along) => {
    const window = (at: number, y: number, tall: number, bright: number): WallWindow => ({ hole: [along(at) - 1.6, along(at) + 1.6, y, y + tall], bright, hood: true });
    skirting(side, [along(deep), 0], 4.5);
    timberWall(side, spread(along(deep) + 0.2, -0.2, 5), [4.6, 10.4, 14.2, 19.8, 23.2, wall], 0, [
      window(8.27, 5.3, 3.9, 0.95), window(24.41, 5.8, 3, 0.6), { ...window(2.89, 14.9, 3.8, 0.8), figure: 'guest' }, window(13.65, 14.9, 3.8, 0), window(24.41, 14.9, 3.8, 1),
      window(8.27, 23.8, 3.4, 0), window(19.03, 23.8, 3.4, 0.85),
    ], plaster);
    woodBoard(side, '内湯', [along(14.8), along(12.5), 5.3, 9.7], 0.3);
    wallLamp(side, [along(16.34), 11.2]);
    pipes(side, [21.2, 21.6, 22].map(along), [0.8, 20]);
    vent(side, [along(18.4), 7.6], 4.6);
  });
  flank(house, 1, to, (side) => {
    timberWall({ ...side, low: true }, spread(0.2, deep - 0.2, 3), [0.8, 10.4, 19.8, wall], 0, [], plaster);
  });
  plainWalls(house, YARD, []);
  hipFrame(house, YARD_ROOF, posts);
  house.parts.gravel.push(hipSnow(house, YARD_ROOF));
});

const [GOLD, CREAM] = [0xffd09a, 0xffdcae] as const;
/** 靠近停車場的兩間才有：更遠的在算燈光的範圍外面。 */
export const ONSEN_EAST_LIGHTS: readonly LightPanel[] = [
  // 整排窗紙照著外廊與河牆上的雪。
  ...[GARDEN, YARD].map(({ from, to }): LightPanel => ({ at: [38, 15, (from + to) / 2], facing: 270, size: [44, 5], color: GOLD, strength: 0.7 })),
  // 庭院兩邊牆上的圓燈，與伸在河上的燈箱。
  { at: [49.99, 11.8, -38.5], facing: 'all', size: [0.6, 0.6], color: CREAM, strength: 0.8 },
  { at: [54.89, 11, 40.5], facing: 'all', size: [0.6, 0.6], color: CREAM, strength: 0.5 },
  ...YARD_LAMPS.map((z): LightPanel => ({ at: [36.4, 11.7, z], facing: 'all', size: [0.6, 0.6], color: CREAM, strength: 1 })),
  { at: [34.2, 15.2, -44.3], facing: 180, size: [2, 5.6], color: CREAM, strength: 0.4 },
];
export const ONSEN_EAST_SOLIDS: readonly BuildingBlock[] = [gardenInn, yardInn].flatMap(({ blocks }) => blocks);

export function createOnsenEast(options: BuildingOptions): Group {
  return snowy(showaRow('onsenEast', [narrowInn, gableInn, gardenInn, yardInn, tallInn, emberInn], [], 520, options), options.detail);
}
