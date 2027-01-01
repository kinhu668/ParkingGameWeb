// 5-5 溫泉街橋頭的足湯：退進去的一格，一片大雪頂底下一條長長的石頭池子，前後兩條長椅；一個客人坐著泡腳。
// 後面是共同浴場的牆，一整排亮著的紙窗，右邊的門口掛著「ゆ」的暖簾。單位是英尺；正面朝 +Z，x 往右（北）。
// 車子開得到 z = −5.5：長椅與石階的正面剛好在 FRONT，離地 9.8 ft 以下沒有東西凸出去。蒸氣是遊戲加的。
import { Mesh, MeshStandardMaterial, PlaneGeometry, Vector3 } from 'three';
import { ftToM } from '../core/units';
import type { VehicleDetail } from '../render/quality';
import { timber, tinge } from './backyardHouses';
import { glowing } from './interiorKit';
import { lanternPaint } from './japanKit';
import { flat } from './japanSigns';
import { tinted } from './lotProps';
import { cutout } from './nightNorthKit';
import { quad, sheet, signLamp, spread } from './nightSouthKit';
import { bar, block, only, polygons, rod, shade, type Point } from './partShapes';
import type { Spot } from './plazaStores';
import { CREAM, DARK, rafters } from './onsenKit';
import { carved, paperLantern, SHADE_LIGHT } from './onsenSigns';
import { windowBand } from './onsenWindows';
import { clapboards, facing, lathe, lattice, mortar, planks, powerOf, signBoard, slidingDoors, type ShowaHouse, type ShowaShop } from './showaKit';
import { enamelPlate, hung, norenPaint, priceTag } from './showaSignKit';
import { icicles, roofSnow } from './snowKit';
import type { Opening } from './storefrontKit';

/** 屋頂在兩邊鄰居的牆之間；車子撞得到的線；浴場的前牆、後牆。 */
const [X0, X1] = [-16.85, 15.9] as const;
const FRONT = -5.58;
const [WALL, REAR] = [-14.1, -28.5] as const;
/** 簷口與屋脊：[z, 屋面的高度]。 */
const EAVE: Spot = [-3.9, 10.36];
const RIDGE: Spot = [-17, 18.3];
const POSTS = [-16.3, -5.6, 5.2, 15.5] as const;
/** 地面的石板、椅面、水面。 */
const [FLOOR, SEAT, WATER] = [0.55, 1.62, 1.18] as const;
/** 池子裡面有水的地方：x、z。右邊的石階從 STEP 開始。 */
const POOL: Opening = [-14.6, 6.2, -10.9, -7.6];
const STEP = 7.6;
const WINDOW: Opening = [-15.4, 4.9, 3.5, 7.9];
const DOOR: Opening = [9.2, 15, FLOOR, 7.3];

const ASHIYU = carved({
  text: '足湯', ground: '#e9dfc6', ink: '#2a180d', wide: 0.36, from: 0.32,
  small: [['源泉', 0.09, 0.14], ['かけ流し', 0.75, 0.19]], lamps: 2, line: '#5a4432', seed: 541,
});
const BATH = carved({ text: '共同浴場', ground: '#2a180d', ink: '#f7e3b0', wide: 0.84, lamps: 1, seed: 542 });
const NOREN = norenPaint('ゆ', '#54294e', '#f4efe2', 5);
const PAPER = lanternPaint('ゆ', '#f3dfb4', '#8c1f1c');

const roofAt = (z: number): number => RIDGE[1] - ((RIDGE[1] - EAVE[1]) * Math.abs(z - RIDGE[0])) / (EAVE[0] - RIDGE[0]);

/** 大屋頂：露在外面的椽子與簷底、樑、厚厚的雪；屋脊上一座放蒸氣的小樓。 */
function roof(shop: ShowaShop): void {
  const { parts, low, rng } = shop;
  const [front, edge] = EAVE;
  const rear = REAR - 1.1;
  const strips = spread(WALL, front, low ? 2 : 7);
  parts.wood.push(
    planks(strips.slice(1).map((to, index) => {
      const from = strips[index] ?? WALL;
      return [[X0, from], [X1, from], [X1, to], [X0, to]].map(([x = 0, z = 0]) => new Vector3(x, roofAt(z) - 0.1, z));
    }), 0x65503a, 0, rng),
    timber([X0, X1], [edge - 0.17, edge + 0.05], [front - 0.05, front + 0.05], DARK, rng, 'front', 'down'),
    timber([X0, X1], [roofAt(rear) - 0.35, roofAt(rear) + 0.03], [rear, rear + 0.1], DARK, rng, 'back'),
    // 簷下的桁、中間的桁、一道一道往後的樑。
    timber([X0, X1], [10.72, 11.42], [-6.72, -6.08], DARK, rng, 'front', 'back', 'down'),
    timber([X0, X1], [12.7, 13.3], [-10.45, -10.05], DARK, rng, 'front', 'down'),
    timber([X0, X1], [8.95, 9.38], [-6.56, -6.24], shade(DARK, 1.1), rng, 'front', 'back', 'up', 'down'),
    ...POSTS.map((x) => timber([x - 0.24, x + 0.24], [9.5, 10.15], [WALL, -6.7], DARK, rng, 'left', 'right', 'down')),
  );
  rafters(shop, spread(X0 + 0.25, X1 - 0.25, low ? 12 : 26), [WALL, front - 0.06], roofAt, [0.2, 0.3], 0x4d3827);
  lattice(shop, [X0, X1, 9.38, 10.72], -6.34, 0x4a3425, 0.6);
  parts.gravel.push(roofSnow(shop, { along: 'x', span: [X0, X1], line: [[rear, roofAt(rear)], [...RIDGE], [front, edge]], thick: 1.7, rear: true }));
  parts.enamel.push(...icicles(shop, [X0 + 0.3, edge - 0.08, front + 0.14], [X1 - 0.3, edge - 0.08, front + 0.14], [0.08, 0.38], 0.5));
  steamTower(shop);
}

/** 屋脊上的湯氣抜き：百葉的小樓，裡面透著光，上面也有自己的小雪頂。 */
function steamTower(shop: ShowaShop): void {
  const { parts, low, rng, options: { lampsLit } } = shop;
  const [a, b, front, foot, top] = [-5.6, 4.6, -15.3, 16.6, 20.1];
  const [middle, light] = [RIDGE[0], lampsLit ? 0.5 : 0.1];
  parts.wood.push(
    ...spread(foot + 1, top - 0.3, low ? 3 : 6).map((y) => timber([a, b], [y, y + 0.2], [front - 0.16, front], shade(DARK, 1.2), rng, 'front', 'down', 'up')),
    ...spread(a, b - 0.3, 3).map((x) => timber([x, x + 0.3], [foot, top], [front - 0.2, front + 0.05], DARK, rng, 'front', 'left', 'right')),
    planks([a, b].map((x, index) => {
      const side = [[front, foot], [2 * middle - front, foot], [2 * middle - front, top], [middle, 21.4], [front, top]].map(([z = 0, y = 0]) => new Vector3(x, y, z));
      return index === 0 ? side.reverse() : side;
    }), 0x54402f, Math.PI / 2, rng),
    timber([a - 0.7, b + 0.7], [top - 0.14, top + 0.04], [front + 0.75, front + 0.85], DARK, rng, 'front', 'down'),
    planks([
      quad(a - 0.7, b + 0.7, 0, 1, 0).map(({ x, y }) => new Vector3(x, top + 0.46 - 0.52 * (1 - y), front + 0.85 * (1 - y))),
    ].map((face) => face.reverse()), 0x4a3728, 0, rng),
  );
  parts.inside.push(glowing(sheet(a, b, foot, top, front - 0.3, 0), [1.5 * light, 0.86 * light, 0.36 * light]));
  parts.gravel.push(roofSnow(shop, { along: 'x', span: [a - 0.7, b + 0.7], line: [[2 * middle - front - 0.85, top], [middle, 21.6], [front + 0.85, top]], thick: 1 }));
}

/** 石頭：一塊一塊長短不一，深淺不同，中間留著細縫；回傳每一塊的兩端。 */
function stones(shop: ShowaShop, [x0, x1]: Spot, each: number): Spot[] {
  const cuts = spread(x0, x1, Math.max(1, Math.round((x1 - x0) / (shop.low ? each * 2 : each)))).map((x, index, all) => (
    index === 0 || index === all.length - 1 ? x : x + 0.5 * (shop.rng() - 0.5)
  ));
  return cuts.slice(1).map((right, index) => [(cuts[index] ?? x0) + 0.015, right - 0.015] as const);
}

/** 柱子、前後兩條長椅、石頭的池子、右邊的石階。 */
function pool(shop: ShowaShop): void {
  const { parts, low, rng } = shop;
  const [x0, x1, z0, z1] = POOL;
  const tone = (): number => shade(0x8b8576, 0.84 + 0.3 * rng());
  const slab = (a: number, b: number, from: number, to: number, back: number, front: number, ...faces: Parameters<typeof only>[1][]): void => {
    parts.stone.push(only(block(a, b, from, to, back, front, tone()), ...faces));
  };
  for (const x of POSTS) {
    slab(x - 0.46, x + 0.46, 0, x > STEP ? FLOOR + 0.3 : 0.6, -6.86, -5.94, 'front', 'left', 'right', 'up');
    parts.wood.push(timber([x - 0.33, x + 0.33], [0.5, 10.72], [-6.73, -6.07], DARK, rng, 'front', 'back', 'left', 'right'));
    for (const side of [-1, 1]) {
      // 柱頭兩邊的斜撐。
      const [foot, head]: readonly [Point, Point] = [[x + side * 0.3, 7.7, -6.4], [x + side * 1.55, 8.98, -6.4]];
      if (head[0] > X0 && head[0] < X1) {
        parts.wood.push(only(bar(foot, head, 0.28, shade(DARK, 1.1)), 'left', 'right', 'up', 'down'));
      }
    }
  }
  // 前面的長椅：石頭的腳座、直的腰板、三條椅面；最外面那一條的邊就是 FRONT。
  for (const [a, b] of stones(shop, [X0, STEP], 3.2)) {
    slab(a, b, 0, 0.36, FRONT - 0.5, FRONT, 'front', 'up');
  }
  const kick = spread(X0, STEP, low ? 6 : 30);
  parts.wood.push(
    planks(kick.slice(1).map((right, index) => quad((kick[index] ?? X0) + 0.012, right - 0.012, 0.36, SEAT - 0.16, FRONT - 0.17)), 0x5b4532, Math.PI / 2, rng),
    timber([STEP - 0.3, STEP], [0.36, SEAT - 0.16], [-6.9, FRONT - 0.1], 0x5b4532, rng, 'right', 'front'),
    timber([X0, STEP + 0.06], [SEAT - 0.16, SEAT], [FRONT - 0.4, FRONT], 0x8a6f52, rng, 'front', 'up', 'right', 'down'),
    ...[[X0, -5.95], [-5.25, 4.85], [5.55, STEP + 0.06]].flatMap(([a = 0, b = 0]) => [-6, -6.44].map((front) => timber(
      [a, b], [SEAT - 0.16, SEAT], [front - 0.4, front], 0x8a6f52, rng, 'up', 'right', 'left', 'front',
    ))),
    // 後面的長椅。
    ...[-11.46, -11.95, -12.44].map((front) => timber([x0, x1 + 0.6], [SEAT - 0.16, SEAT], [front - 0.45, front], 0x8a6f52, rng, 'up', 'front', 'right')),
    ...spread(x0 + 1, x1 - 0.4, low ? 2 : 4).map((x) => timber([x - 0.16, x + 0.16], [FLOOR, SEAT - 0.16], [-12.8, -11.6], 0x5b4532, rng, 'front', 'left', 'right')),
  );
  // 池緣：前後兩排長的石頭，右端一塊寬的檯子。
  for (const [front, inner] of [[z1 + 0.5, 'back'], [z0, 'front']] as const) {
    for (const [a, b] of stones(shop, [x0 - 0.5, x1], 2.9)) {
      slab(a, b, FLOOR, 1.44 + 0.03 * rng(), front - 0.5, front, 'up', inner);
    }
  }
  slab(x0 - 0.5, x0, FLOOR, 1.5, z0, z1, 'up', 'right');
  slab(x1, STEP - 0.08, FLOOR - 0.1, 1.5, z0 - 0.5, z1 + 0.5, 'up', 'left', 'right', 'front', 'back');
  // 石板地與石階。
  for (const [a, b] of stones(shop, [STEP, X1 + 0.15], 2.8)) {
    for (const [back, front] of low ? [[WALL, FRONT]] : [[WALL, -11.2], [-11.17, -8.4], [-8.37, FRONT]]) {
      slab(a, b, 0, FLOOR, back ?? WALL, front ?? FRONT, 'up', ...(front === FRONT ? (['front'] as const) : []));
    }
  }
  slab(X0, STEP, 0.3, FLOOR, WALL, z0 - 0.5, 'up');
  slab(X0, x0 - 0.5, 0.3, FLOOR, WALL, -6.9, 'up');
}

/** 湯口：木頭的箱子、竹管、流進池子的水；箱子邊上一層黃褐色的湯花。 */
function spout({ parts, low, rng }: ShowaShop): void {
  const [x, z] = [POOL[0] - 0.55, -9.2];
  parts.wood.push(
    timber([x - 0.95, x + 0.25], [FLOOR, 2.7], [z - 0.7, z + 0.7], 0x6e5338, rng, 'front', 'right', 'up', 'left'),
    timber([x - 1.02, x + 0.32], [2.62, 2.78], [z - 0.78, z + 0.78], 0x59422c, rng, 'front', 'right', 'up', 'left'),
  );
  parts.trim.push(
    rod([x + 0.1, 2.36, z], [x + 1.75, 2.12, z], 0.14, 0.14, 0x9a8a4c, low ? 6 : 12), rod([x + 0.8, 2.27, z], [x + 0.86, 2.26, z], 0.16, 0.16, 0x7a6c38, low ? 6 : 12),
    ...[0.35, -0.32].map((dz) => only(block(x + 0.255, x + 0.27, 1.44, 2.1 - Math.abs(dz), z + dz - 0.22, z + dz + 0.22, 0xa8743a), 'right')),
  );
  // 水：上面細、往下散開的一條。
  parts.enamel.push(rod([x + 1.76, 2.1, z], [x + 1.98, WATER, z], 0.07, 0.12, 0xb7c9c8, low ? 5 : 8), lathe(low, [[0.42, 0.012], [0.02, 0.05]], x + 1.98, WATER, z, 0xc6d4d2, 12));
}

/** 浴場的前牆：腰板、一整排亮著的紙窗、灰泥與露在外面的柱樑；右邊是門口。 */
function bathHouse(shop: ShowaShop): void {
  facing(shop, 0, 0, WALL, (wall) => {
    const { parts, faces, low, rng, options } = wall;
    const top = roofAt(WALL) - 0.1;
    const [a, b, foot, head] = DOOR;
    clapboards(wall, [X0, a - 0.35, FLOOR, WINDOW[2] - 0.2], 0, { color: 0x5f4833, pitch: 0.74, battens: 2.7 });
    mortar(wall, [X0, X1, WINDOW[2] - 0.2, top], 0, CREAM, [WINDOW, [a - 0.35, b + 0.35, WINDOW[2] - 0.2, head + 0.3]]);
    windowBand(wall, 0.04, { hole: WINDOW, rooms: 'pppfpppp', grid: [3, 4], bright: 1.05 }, DARK);
    parts.wood.push(
      ...[8.3, 11.6].map((y) => timber([X0, X1], [y, y + 0.46], [0, 0.17], DARK, rng, 'front', 'up', 'down')),
      ...[X0 + 0.25, -11.2, -5.6, 0, 5.2, 8.6, X1 - 0.4].map((x) => timber(
        [x - 0.2, x + 0.2], [x > 5 || x < -16 ? FLOOR : 8.7, top], [0, 0.12], DARK, rng, 'front', 'left', 'right',
      )),
      timber([a - 0.35, b + 0.35], [head, head + 0.34], [-0.3, 0.14], DARK, rng, 'front', 'down'),
      ...[a - 0.35, b].map((x) => timber([x, x + 0.35], [foot, head], [-0.3, 0.13], DARK, rng, 'front', 'left', 'right')),
      only(bar([a, head - 0.12, 0.14], [b, head - 0.12, 0.14], 0.1, 0x9a7a4c), 'front', 'left', 'right', 'up', 'down'),
    );
    slidingDoors(wall, [a, b, foot, head], -0.1, { leaves: 4, kick: 2.3, grid: [2, 4], color: 0x5a3f2b, frosted: { top: head - 0.2, light: [1.12, 0.74, 0.36] } });
    const [cloth, plate, tag] = [[5.4, 2.7] as const, [0.5, 2.5] as const, [0.9, 0.42] as const];
    faces.push(
      { size: cloth, shape: hung(cloth, [(a + b) / 2, head - 1.5, 0.2], 5, 0.16, low), paint: NOREN, cloth: true, px: 48 },
      { size: plate, shape: flat(plate, [8.6, 5.6, 0.14]), paint: enamelPlate('足だけの湯です', '#efe8d6', '#23406e', 543, { vertical: true }), glow: 0.75, px: 56 },
      { size: tag, shape: flat(tag, [7.1, 5.32, 1.2]), paint: priceTag('手ぬぐい', '二百円'), glow: 0.8, px: 56 },
    );
    signBoard(wall, [a + 0.2, b - 0.2, 7.78, 8.98], 0.5, BATH, 0x4a2f1d, { thick: 0.3, glow: 0.85 * powerOf(wall), px: 30 });
    signLamp(parts, (a + b) / 2, 9.2, 0.5, 1.2, 0x2f3a36, SHADE_LIGHT, options);
    shelf(wall);
  });
}

/** 門口旁邊的架子：木桶、摺好的毛巾。 */
function shelf({ parts, low, rng }: ShowaShop): void {
  const [x0, x1, back, front] = [5.75, 8.2, 0.2, 1.15];
  const levels = low ? [0.95, 2.9, 4.85] : [0.95, 2.25, 3.55, 4.85];
  parts.wood.push(
    ...[x0, x1 - 0.14].map((x) => timber([x, x + 0.14], [FLOOR, 5.7], [back, front], 0x7a5c3e, rng, 'front', 'left', 'right')),
    ...[...levels, 5.62].map((y) => timber([x0, x1], [y - 0.09, y], [back, front], 0x8a6a48, rng, 'front', 'up', 'down')),
  );
  for (const [row, y] of levels.entries()) {
    for (const [index, x] of spread(x0 + 0.55, x1 - 0.55, 2).entries()) {
      if ((row + index) % 2 === 0) {
        parts.trim.push(
          lathe(low, [[0.3, 0], [0.34, 0.38], [0.29, 0.38], [0.27, 0.12]], x, y, 0.68, 0xb98d5a, 14),
          ...(low ? [] : [lathe(low, [[0.325, 0.1], [0.33, 0.16]], x, y, 0.68, 0x8a7a4a, 14)]),
        );
      } else {
        parts.trim.push(...(low ? [0.45] : [0.16, 0.32, 0.48]).map((high) => only(
          block(x - 0.32, x + 0.32, y + (low ? 0 : high - 0.15), y + high, 0.42, 1, [0xd9d4c6, 0x5f7fa6, 0xd9d4c6][Math.round(high * 6) % 3] ?? 0xd9d4c6),
          'front', 'up', 'left', 'right',
        )));
      }
    }
  }
}

/** 泡腳的客人：深藍的浴衣外面披著短短的棉襖，頭上頂著摺好的毛巾；坐在後面的長椅上面向街，小腿在水裡。 */
function bather({ parts, low }: ShowaShop, x: number): void {
  const [robe, coat, skin, hair] = [0x4a5a86, 0x7a332b, 0xdba883, 0x3a332f];
  const z = -11.95;
  const limb = (from: Point, to: Point, r0: number, r1: number, color: number) => rod(from, to, r0, r1, color, low ? 5 : 9, 0.05);
  const round = (outline: readonly Spot[], y: number, color: number, wide: number, deep: number, dz = 0) =>
    lathe(low, outline, 0, 0, 0, color, 18).scale(wide, 1, deep).translate(x, y, z + dz);
  const neck = SEAT + 2.08;
  parts.trim.push(
    ...[-1, 1].flatMap((side) => [
      limb([x + 0.2 * side, SEAT + 0.27, z + 0.05], [x + 0.27 * side, SEAT + 0.3, z + 1.42], 0.31, 0.25, robe),
      limb([x + 0.27 * side, SEAT + 0.26, z + 1.42], [x + 0.31 * side, WATER - 0.2, z + 1.56], 0.17, 0.12, skin),
      limb([x + 0.6 * side, SEAT + 1.82, z], [x + 0.84 * side, SEAT + 0.98, z + 0.36], 0.2, 0.24, coat),
      limb([x + 0.84 * side, SEAT + 0.98, z + 0.36], [x + 0.42 * side, SEAT + 0.66, z + 1.05], 0.24, 0.19, coat),
      limb([x + 0.42 * side, SEAT + 0.66, z + 1.05], [x + 0.3 * side, SEAT + 0.6, z + 1.32], 0.1, 0.08, skin),
    ]),
    only(block(x - 0.34, x + 0.34, SEAT + 0.06, SEAT + 0.5, z, z + 1.34, shade(robe, 0.9)), 'up', 'front'),
    round([[0.76, 0], [0.7, 0.5], [0.52, 0.95], [0.55, 1.5], [0.59, 1.84], [0.48, 2.06], [0.2, 2.2]], SEAT, coat, 1.1, 0.74),
    round([[0.15, 0], [0.14, 0.42]], neck, skin, 1, 1, 0.02),
    round([[0.05, 0.29], [0.19, 0.36], [0.27, 0.53], [0.3, 0.77], [0.24, 0.99], [0.02, 1.09]], neck, skin, 0.94, 1.06, 0.06),
    round([[0.27, 0.45], [0.33, 0.65], [0.34, 0.95], [0.2, 1.12], [0.02, 1.16]], neck, hair, 1, 1, -0.06),
    // 頭上的毛巾、從領口露出來的浴衣。
    only(block(x - 0.29, x + 0.27, neck + 1.13, neck + 1.25, z - 0.24, z + 0.22, 0xe3dfd4), 'front', 'left', 'right', 'up', 'back'),
    cutout([[x - 0.3, neck - 0.08], [x - 0.04, neck - 1.1], [x + 0.08, neck - 1.1], [x + 0.3, neck - 0.08], [x + 0.12, neck + 0.04], [x - 0.12, neck + 0.04]], z + 0.45, robe),
    // 棉襖黑色的襟。
    ...[-1, 1].map((side) => cutout(
      (side < 0 ? [[-0.38, -0.12], [-0.12, -1.24], [-0.02, -1.24], [-0.27, -0.06]] : [[0.27, -0.06], [0.06, -1.24], [0.16, -1.24], [0.38, -0.12]])
        .map(([u = 0, v = 0]) => [x + u, neck + v] as const),
      z + 0.462, 0x1f1b1a,
    )),
    ...(low ? [] : [-0.11, 0.11].map((eye) => only(block(x + eye - 0.055, x + eye + 0.055, neck + 0.675, neck + 0.695, z, z + 0.375, 0x2b1d17), 'front'))),
    ...(low ? [] : [only(block(x - 0.06, x + 0.06, neck + 0.475, neck + 0.495, z, z + 0.345, 0xa8584c), 'front')]),
  );
}

function build(shop: ShowaShop): void {
  const { parts, low, rng, options } = shop;
  roof(shop);
  pool(shop);
  spout(shop);
  bathHouse(shop);
  bather(shop, -7.2);
  // 吊在貫下面的白木牌、兩邊的燈籠。
  signBoard(shop, [-4.75, 3.75, 6.75, 8.7], -6.25, ASHIYU, 0x4a3324, { thick: 0.24, glow: 0.8 * powerOf(shop), px: 40 });
  parts.metal.push(...[-3.6, 2.6].map((x) => only(bar([x, 8.7, -6.38], [x, 8.98, -6.38], 0.07, 0x26231f), 'front', 'left', 'right', 'up', 'down')));
  for (const x of [-13.6, -10.9, -8.2, 7.8, 14.2]) {
    paperLantern(shop, [x, 8.8, -6.4], 0.52, 1.25, PAPER);
    parts.metal.push(only(bar([x, 8.78, -6.4], [x, 8.98, -6.4], 0.04, 0x1d1b19), 'front', 'left', 'right', 'up', 'down'));
  }
  // 池邊檯子上方方的紙燈。
  const [x, y, z, half] = [6.9, 1.5, -8.6, 0.5];
  const light = options.lampsLit ? 1 : 0.3;
  parts.inside.push(tinge(
    glowing(only(block(x - half, x + half, y + 0.06, y + 1.12, z - half, z + half, 0), 'front', 'left', 'right', 'up'), [2 * light, 1.36 * light, 0.7 * light]),
    (_x, at) => 0.72 + 0.4 * (at - y),
  ));
  parts.wood.push(timber([x - half - 0.05, x + half + 0.05], [y, y + 0.08], [z - half - 0.05, z + half + 0.05], 0x4a3425, rng, 'front', 'left', 'right', 'up'));
  if (!low) {
    parts.wood.push(...[-1, 1].flatMap((side) => [-1, 1].map((deep) => timber(
      [x + side * half - 0.035, x + side * half + 0.035], [y, y + 1.16], [z + deep * half - 0.035, z + deep * half + 0.035], 0x4a3425, rng, 'front', 'left', 'right',
    ))));
  }
  facing(shop, Math.PI, 0, REAR, ({ parts: { stucco } }) => {
    stucco.push(polygons([quad(-X1, -X0, 0, roofAt(REAR) - 0.1, 0)], 0x8f8571));
  });
}

/** 池水：暗的、亮亮的面，微微起伏；靠邊的地方看得到池底的石頭，淡一點。 */
export function createFootbathWater(name: string, detail: VehicleDetail): Mesh {
  const [x0, x1, z0, z1] = POOL;
  const cells = detail === 'low' ? ([8, 3] as const) : ([44, 9] as const);
  const surface = tinted(new PlaneGeometry(x1 - x0, z1 - z0, ...cells).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, WATER, (z0 + z1) / 2), 0x434d46);
  const position = surface.getAttribute('position');
  for (let index = 0; index < position.count; index += 1) {
    const [x, z] = [position.getX(index), position.getZ(index)];
    position.setY(index, WATER + 0.012 * (Math.sin(2.3 * x + 1.7 * z) + Math.sin(3.9 * x - 2.6 * z + 1) + Math.sin(5.4 * z + 0.8 * x)));
  }
  surface.computeVertexNormals();
  tinge(surface, (x, _y, z) => {
    const edge = Math.max(0, 1 - Math.min(x - x0, x1 - x, z - z0, z1 - z) / 0.9);
    return [0.62 + 1.1 * edge, 0.68 + 0.8 * edge, 0.7 + 0.55 * edge];
  });
  const scale = ftToM(1);
  const water = new Mesh(surface.scale(scale, scale, scale), new MeshStandardMaterial({ color: 0xffffff, roughness: 0.08, vertexColors: true }));
  water.name = `${name}:water`;
  [water.castShadow, water.receiveShadow] = [true, true];
  return water;
}

const WARM = 0xffdcae;
export const FOOTBATH: ShowaHouse = {
  build,
  // 整格都擋鏡頭：鏡頭才不會鑽到屋頂底下。
  blocks: [{ x0: -17.06, x1: 16.08, front: FRONT, back: REAR, top: 15.09 }],
  solids: [{ x0: -17.06, x1: 16.08, front: WALL, back: REAR, top: 15.09 }],
  lights: [
    { at: [-5.2, 5.8, WALL + 0.4], facing: 180, size: [20, 4.4], color: 0xffb468, strength: 0.9 },
    { at: [12.1, 4, WALL + 0.4], facing: 180, size: [5.6, 6], color: WARM, strength: 0.7 },
    { at: [-10.9, 7.4, -6.4], facing: 'all', size: [7, 1.2], color: 0xffd09a, strength: 0.7 },
    { at: [10.4, 7.4, -6.4], facing: 'all', size: [6, 1.2], color: 0xffd09a, strength: 0.7 },
    { at: [6.9, 2.1, -8.6], facing: 'all', size: [1, 1], color: 0xffd9a4, strength: 0.4 },
    { at: [12.1, 9, WALL + 1.4], facing: 'down', size: [4, 1], color: 0xffc98a, strength: 0.4 },
  ],
};
