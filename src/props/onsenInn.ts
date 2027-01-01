// 5-5 石橋對面的溫泉旅館「綿雪楼」：三層木造，樓上兩排外廊與整排糊紙的拉窗，入母屋的大屋頂上再疊一間小小的望樓。
// 玄關的唐破風在 onsenInnPorch.ts，一樓窗裡的房間在 onsenInnRooms.ts，門口的人在 onsenInnClerk.ts；窗、外廊與屋頂的做法在 ryokanKit.ts 與 ryokanRoof.ts。
// 單位是英尺；正面朝 +Z（西，朝停車場與石橋），x 往南，牆面在 z = 0，y = 0 是柏油。離地 9.8 ft 以下，門口的石階以外都不能凸出牆面。
import { Mesh, type Group } from 'three';
import { SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import type { LightPanel } from '../render/lightBake';
import { EAST, WEST } from './alleyKit';
import { timber } from './backyardHouses';
import { innClerk } from './onsenInnClerk';
import { HALF as PORCH_HALF, innPorch, innStep, PORCH_BLOCKS, STEP } from './onsenInnPorch';
import { entrance, lobby, office } from './onsenInnRooms';
import { quad, spread } from './nightSouthKit';
import { block, only, polygons, shade, type Point } from './partShapes';
import type { Spot } from './plazaStores';
import { BARS, gallery, globe, lampBehind, lamplit, LIME, lime, shoji, silhouette, SOOT, storey, timberWall, wallWindow, type Guest, type WallWindow } from './ryokanKit';
import { relief, type Motif } from './ryokanRelief';
import { gableRoof, hipFrame, hipSnow, type HipRoof } from './ryokanRoof';
import { facing, lattice, lights, planks, slidingDoors, type ShowaHouse, type ShowaShop } from './showaKit';
import { showaRow } from './showaRow';
import { snowy } from './snowKit';
import { electricalBox, type BuildingBlock, type BuildingOptions, type Opening } from './storefrontKit';

/** 左右兩面牆；正面十三間，一間一根柱子。 */
const [X0, X1, DEPTH] = [-39.37, 39.37, 36.09] as const;
const POSTS = spread(X0, X1, 13);
const post = (index: number): number => POSTS[index] ?? 0;
/** 二樓、三樓的外廊地板，伸出多少。 */
const [SECOND, THIRD, OUT] = [11.155, 20.997, 2.95] as const;
/** 外廊的細柱：兩間一根，玄關上面多一間。 */
const SLIM = [0, 2, 4, 6, 7, 9, 11, 13].map(post);
const ROOF: HipRoof = { x: [-43.47, 43.47], z: [-40.19, 4.1], eave: 29, peak: 42.65, out: 4.1, skirt: 8.7, snow: 1.85 };
/** 望樓：山牆朝前面。 */
const TOWER = { half: 19.69, front: -13.12, back: -32.81, foot: 34, eave: 47.9, peak: 57.1 } as const;

// ── 樓上 ─────────────────────────────────────────────────────────────────

const SECOND_ROOMS: readonly Guest[] = [
  { bays: [1, 2], bright: 0.42 }, { bays: [2, 4], bright: 1.04, open: 2 }, { bays: [4, 6], bright: 0.8 }, { bays: [6, 8], bright: 0.62 }, { bays: [8, 9], bright: 0 },
  { bays: [9, 11], bright: 0.95, figure: ['pouring', 9, 1.2, 1] }, { bays: [11, 12], bright: 0.6 },
];
const THIRD_ROOMS: readonly Guest[] = [
  { bays: [0, 1], bright: 0 }, { bays: [1, 3], bright: 0.86 }, { bays: [3, 5], bright: 0.42, figure: ['combing', 3, 2.6, 1] }, { bays: [5, 8], bright: 1.06, open: 7 },
  { bays: [8, 10], bright: 0.68 }, { bays: [10, 11], bright: 0 }, { bays: [11, 13], bright: 0.98, figure: ['guest', 11, 2.4, -1] },
];

/** 戶袋：白天把擋雪的木板窗收在裡面的大木盒，正面的灰泥上一幅鏝繪。 */
function shutterBox({ parts, low, rng }: ShowaShop, bay: number, [y0, y1]: Spot, motif: Motif): void {
  const [x0, x1, z] = [post(bay) + 0.21, post(bay + 1) - 0.21, 0.42];
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  parts.stucco.push(polygons([quad(x0 + 0.3, x1 - 0.3, y0 + 0.3, y1 - 0.3, z)], 0xd3c7ad), ...relief(motif, [cx, cy, z], 0.92, low, rng));
  parts.wood.push(
    ...[[x0, x0 + 0.3], [x1 - 0.3, x1]].map(([a = 0, b = 0]) => timber([a, b], [y0, y1], [-0.1, z + 0.1], shade(SOOT, 1.15), rng, 'front', 'left', 'right')),
    ...[[y0, y0 + 0.3], [y1 - 0.3, y1]].map(([a = 0, b = 0]) => timber([x0, x1], [a, b], [-0.1, z + 0.08], shade(SOOT, 1.15), rng, 'front', 'up', 'down')),
  );
}

function upstairs(shop: ShowaShop): void {
  storey(shop, { posts: POSTS, deck: SECOND, top: THIRD - 0.44, rooms: SECOND_ROOMS, grid: [3, 6], seed: 5121 });
  shutterBox(shop, 0, [SECOND + 0.1, THIRD - 1.22], 'crane');
  shutterBox(shop, 12, [SECOND + 0.1, THIRD - 1.22], 'snow');
  gallery(shop, { x: [X0 - 0.2, X1 + 0.2], deck: SECOND, out: OUT, top: THIRD - 0.72, posts: SLIM, snow: 0.34, dry: [-PORCH_HALF, PORCH_HALF] });
  storey(shop, { posts: POSTS, deck: THIRD, top: 30.7, rooms: THIRD_ROOMS, grid: [4, 5], seed: 5122 });
  gallery(shop, { x: [X0 - 0.2, X1 + 0.2], deck: THIRD, out: OUT, top: 28.35, posts: SLIM, snow: 0.42 });
  for (const x of LAMPS_SECOND) {
    globe(shop, [x, 19.3, 1.5], THIRD - 0.72);
  }
  for (const x of LAMPS_THIRD) {
    globe(shop, [x, 27.1, 1.5], 28.4);
  }
}
/** 外廊底下的圓燈。 */
const LAMPS_SECOND = [-34.4, -12.11, 12.11, 34.4] as const;
const LAMPS_THIRD = [-36.3, -18.17, 0, 18.17, 36.3] as const;

// ── 一樓 ─────────────────────────────────────────────────────────────────

const [HEAD, NAGESHI, WALL_TOP] = [7.5, 7.88, 9.72] as const;

/** 一樓的骨架：石腳、土台、柱子、窗上的長押、撐著外廊的大樑；都不凸出牆面。 */
function groundFloor(shop: ShowaShop): void {
  const { parts, low, rng } = shop;
  const [door0, door1] = [post(5), post(8)];
  const sides = [[X0, door0], [door1, X1]] as const;
  for (const [a, b] of sides) {
    parts.stone.push(only(block(a, b, 0, 0.42, -0.4, 0.04, 0x77746c), 'front', 'up'));
    parts.wood.push(
      timber([a, b], [0.42, 0.95], [-0.34, 0.02], SOOT, rng, 'front', 'up'),
      timber([a, b], [HEAD, NAGESHI], [-0.34, 0.03], SOOT, rng, 'front', 'down', ...(low ? [] : (['up'] as const))),
    );
  }
  parts.wood.push(
    ...POSTS.filter((x) => x < door0 + 0.1 || x > door1 - 0.1).map((x) => timber([x - 0.21, x + 0.21], [0.42, WALL_TOP], [-0.34, 0.045], SOOT, rng, 'front', 'left', 'right')),
    timber([X0, X1], [WALL_TOP, SECOND - 0.16], [-0.34, 0.04], SOOT, rng, 'front', 'down'),
  );
  for (let bay = 0; bay < 13; bay += 1) {
    const [x0, x1] = [post(bay) + 0.21, post(bay + 1) - 0.21];
    if (bay < 5 || bay > 7) {
      lime(shop, [x0, x1, NAGESHI, WALL_TOP], -0.08);
      groundBay(shop, bay, [x0, x1]);
    }
  }
  frontDoors(shop, [door0, door1]);
}

function groundBay(shop: ShowaShop, bay: number, [x0, x1]: Spot): void {
  const { parts, low, rng } = shop;
  const sill = bay > 7 && bay < 11 ? 1.7 : 2.7;
  /** 窗下的腰板：一片一片直的板子。 */
  const dado = (top: number): void => {
    const cuts = spread(x0, x1, low ? 3 : 8);
    parts.wood.push(
      planks(cuts.slice(1).map((right, index) => quad((cuts[index] ?? x0) + 0.01, right - 0.01, 0.95, top, -0.1)), shade(SOOT, 1.35), Math.PI / 2, rng, 0.3),
      timber([x0, x1], [top - 0.02, top + 0.2], [-0.34, 0.03], SOOT, rng, 'front', 'up'),
    );
  };
  if (bay === 0) {
    dado(3.4);
    lime(shop, [x0, x1, 3.6, HEAD], -0.08);
    return;
  }
  dado(sill - 0.2);
  const hole: Opening = [x0, x1, sill, HEAD];
  if (bay === 3 || bay === 4 || (bay > 7 && bay < 11)) {
    // 透明的玻璃拉窗：後面是帳場與大廳。
    slidingDoors(shop, hole, -0.06, { leaves: 2, grid: bay < 5 ? [2, 3] : [2, 4], color: BARS });
    return;
  }
  lattice(shop, hole, 0, SOOT, 0.34);
  const glow = lampBehind((x0 + x1) / 2 + (bay % 2 === 0 ? -2 : 2), 6, bay < 3 ? 0.8 : 0.95, 5);
  shoji(shop, hole, -0.3, glow, { grid: [2, 4], kick: 0.2, ...(bay === 11 ? { flush: true } : {}) });
  if (bay === 11) {
    silhouette(shop, 'guest', [(x0 + x1) / 2 - 0.5, sill + 0.3, -0.3], 1, glow);
  }
}

/** 玄關的四扇玻璃拉門與上面的氣窗，兩旁的小壁；門裡是大廳。 */
function frontDoors(shop: ShowaShop, [x0, x1]: Spot): void {
  const { parts, rng } = shop;
  const [left, right, foot, top] = [-7.28, 7.28, 0.62, 7.9];
  slidingDoors(shop, [left, right, foot, top], -0.1, { leaves: 4, kick: 2.1, grid: [2, 3], color: 0x5a3a24 });
  parts.wood.push(
    timber([left, right], [top, top + 0.36], [-0.4, 0.02], SOOT, rng, 'front', 'down', 'up'), timber([left, right], [0.5, foot], [-0.4, 0.02], SOOT, rng, 'front', 'up'),
    ...[left - 0.4, right].map((x) => timber([x, x + 0.4], [0.42, WALL_TOP], [-0.4, 0.03], SOOT, rng, 'front', 'left', 'right')),
  );
  lights(shop, [left, right, top + 0.36, WALL_TOP], -0.16, [12, 2], BARS, 0.07);
  for (const [a, b] of [[x0 - 0.2, left - 0.4], [right + 0.4, x1 + 0.2]] as const) {
    lime(shop, [a, b, 3.2, WALL_TOP], -0.02);
    parts.wood.push(planks([quad(a, b, 0.42, 3.2, -0.02)], shade(SOOT, 1.3), Math.PI / 2, rng));
  }
}

// ── 側面與後面 ───────────────────────────────────────────────────────────

/** 兩側的牆：柱與貫、石灰，幾扇亮著的窗。windows 的 x 從前面的牆角往後量。 */
function flank(shop: ShowaShop, side: 1 | -1): void {
  facing(shop, side > 0 ? EAST : WEST, side > 0 ? X1 : X0, 0, (wall) => {
    const along = (deep: number): number => side * deep;
    const sorted = (values: readonly number[]): number[] => values.map(along).sort((a, b) => a - b);
    const lit = (deep: number, y: number, bright: number): WallWindow => ({ hole: [along(deep) - 1.5, along(deep) + 1.5, y, y + 3.9], bright, hood: true });
    wall.parts.stone.push(only(block(...(sorted([0, DEPTH]) as [number, number]), 0, 0.6, -0.4, 0.06, 0x77746c), 'front', 'up'));
    timberWall(wall, sorted(spread(0.2, DEPTH - 0.2, 6)), [0.8, 4.9, 10.9, 14.9, 20.7, 24.7, 30.5], 0, side > 0
      ? [lit(9.1, 5.7, 0.8), lit(20.9, 15.6, 0.95), lit(9.1, 25.3, 0), lit(27, 25.3, 0.7), lit(32.8, 5.7, 0.5)]
      : [lit(15.1, 5.7, 0.7), lit(9.1, 15.6, 0), lit(27, 15.6, 0.9), lit(20.9, 25.3, 0.85)]);
    electricalBox(wall.parts, along(5.2), 2.6, 0.06, 10.6);
  });
}

function rear(shop: ShowaShop): void {
  facing(shop, Math.PI, 0, -DEPTH, (wall) => {
    wall.parts.stucco.push(polygons([quad(X0, X1, 0, 30.7, 0)], shade(LIME, 0.8)));
    for (const [x, y, bright] of [[-24, 13, 0.6], [6, 13, 0], [22, 23, 0.5]] as const) {
      wallWindow({ ...wall, low: true }, 0.42, { hole: [x - 1.6, x + 1.6, y, y + 3.6], bright });
    }
  });
}

// ── 望樓 ─────────────────────────────────────────────────────────────────

/** 屋頂上的望樓：白石灰的牆、一排亮著的窗與小欄杆，山牆朝前面，簷下四盞燈。 */
function tower(shop: ShowaShop): void {
  const { half, front, back, eave, peak, foot } = TOWER;
  const white = 0xd8d0bf;
  const lamps = [-15.6, -6.4, 6.4, 15.6].map((x): Point => [x, 47.2, front + 1.6]);
  lamplit(shop, lamps, ['stucco', 'wood', 'trim'], (side) => {
    facing(side, 0, 0, front, (wall) => {
      timberWall(wall, spread(-half + 0.2, half - 0.2, 6), [foot, 39.7, 46.1, eave], 0, [], white);
    });
    // 屋脊朝前：轉四分之一圈做。
    facing(side, EAST, 0, 0, (roof) => {
      gableRoof(roof, {
        x: [-front, -back], z: [-half, half], peak, fall: (peak - eave) / half, out: { front: 2.4, rear: 2.4, left: 2.9, right: 1.6 }, snow: 1.7, pitch: 1.4,
        gables: [{ side: -1, foot: eave - 0.3, color: white, motif: 'cotton' }, { side: 1, foot: eave - 0.3, color: shade(white, 0.7) }],
      });
    });
  });
  for (const [x, y, z] of lamps) {
    globe(shop, [x, y, z], y + 1.2);
  }
  facing(shop, 0, 0, front, (face) => {
    const posts = spread(-half + 0.2, half - 0.2, 6);
    for (const [index, x] of posts.slice(1, 5).entries()) {
      const next = posts[index + 2] ?? x;
      const glow = lampBehind(index < 2 ? -6.4 : 6.4, 45, index < 2 ? 1 : 0.8, 5);
      shoji(face, [x + 0.2, next - 0.2, 40.2, 45.9], 0.24, glow, { grid: [3, 5] });
    }
    gallery(face, { x: [-14.4, 14.4], deck: 40, out: 2.2, top: 46.3, posts: [], snow: 0.4 });
  });
  for (const side of [1, -1] as const) {
    facing(shop, side > 0 ? EAST : WEST, side * half, 0, (wall) => {
      const [a = 0, b = 0] = [front, back].map((z) => -side * z).sort((left, right) => left - right);
      timberWall(wall, spread(a + 0.2, b - 0.2, 3), [foot, 40.4, 47], 0, [{ hole: [(a + b) / 2 - 1.8, (a + b) / 2 + 1.8, 41.2, 45.2], bright: side > 0 ? 0.8 : 0 }], white);
    });
  }
  facing(shop, Math.PI, 0, back, ({ parts }) => {
    parts.stucco.push(polygons([quad(-half, half, foot, eave, 0)], shade(LIME, 0.8)));
  });
}

// ── 整棟 ─────────────────────────────────────────────────────────────────

function build(shop: ShowaShop): void {
  groundFloor(shop);
  innStep(shop);
  innClerk(shop, [-4.7, STEP.high, 3.2], 0.12);
  entrance(shop, [-9.1, 9.1, 0.525, 9.7], -0.5);
  lobby(shop, [post(8) + 0.1, post(11) - 0.1, 1.5, 9.5], -0.5);
  office(shop, [post(3) + 0.1, post(5) - 0.1, 0.95, 9.2], -0.5);
  upstairs(shop);
  flank(shop, 1);
  flank(shop, -1);
  rear(shop);
  hipFrame(shop, ROOF, POSTS);
  shop.parts.gravel.push(hipSnow(shop, ROOF));
  tower(shop);
  if (shop.low) {
    // low 的玻璃是一片帶藍的半透明，後面亮著燈的房間會變成紫色：不裝。
    shop.parts.glass.length = 0;
  }
}

const BLOCKS: readonly BuildingBlock[] = [
  { x0: X0, x1: X1, front: 0, back: -DEPTH, top: 31 }, { x0: X0 + 4, x1: X1 - 4, front: -9, back: -27, base: 31, top: 39 },
  { x0: -TOWER.half, x1: TOWER.half, front: TOWER.front, back: TOWER.back, base: 31, top: 52 },
];
export const ONSEN_INN_SOLIDS: readonly BuildingBlock[] = [{ x0: X0, x1: X1, front: 0, back: -20, top: 31 }];

const [GOLD, CREAM] = [0xffd09a, 0xffdcae] as const;
export const ONSEN_INN_LIGHTS: readonly LightPanel[] = [
  // 玄關：屋頂底下的燈、兩盞白燈籠、門裡透出來的光。
  { at: [0, 8.9, 3.3], facing: 'down', size: [11, 5], color: CREAM, strength: 1.9 },
  ...[-6.33, 6.33].map((x): LightPanel => ({ at: [x, 7.6, 5.4], facing: 'all', size: [1.64, 1.64], color: 0xffd6a2, strength: 0.8 })),
  { at: [0, 4.6, 0.6], facing: 180, size: [14, 6], color: CREAM, strength: 0.8 },
  // 一整排窗紙。
  ...[-24.28, 24.28].flatMap((x): LightPanel[] => [
    { at: [x, 5.2, 0.5], facing: 180, size: [27.6, 4.6], color: GOLD, strength: 0.9 }, { at: [x, 14.4, 0.6], facing: 180, size: [27.6, 5.6], color: GOLD, strength: 0.7 },
  ]),
  { at: [0, 24.2, 0.6], facing: 180, size: [72, 5.6], color: GOLD, strength: 1 },
  ...LAMPS_SECOND.map((x): LightPanel => ({ at: [x, 19.3, 1.5], facing: 'all', size: [0.6, 0.6], color: CREAM, strength: 0.7 })),
  ...LAMPS_THIRD.map((x): LightPanel => ({ at: [x, 27.1, 1.5], facing: 'all', size: [0.6, 0.6], color: CREAM, strength: 0.7 })),
];

export function createOnsenInn(options: BuildingOptions): Group {
  const house: ShowaHouse = { build, blocks: BLOCKS, lights: ONSEN_INN_LIGHTS, solids: ONSEN_INN_SOLIDS };
  const group = showaRow('onsenInn', [house], [{ build: innPorch, blocks: PORCH_BLOCKS }], 505, options);
  const porch = group.getObjectByName('onsenInn:fence') as Group | undefined;
  const noren = group.getObjectByName('onsenInn:cloth');
  if (porch !== undefined) {
    // 暖簾跟著玄關一起淡掉；幾乎不透空，要讓它擋住環境光遮蔽，不然後面樑的陰影會印在布上。
    if (noren instanceof Mesh) {
      noren.userData[SKIP_AMBIENT_OCCLUSION] = false;
      porch.add(noren);
    }
    snowy(porch, options.detail);
  }
  return snowy(group, options.detail);
}
