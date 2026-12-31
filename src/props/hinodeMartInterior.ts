// 「ひのでマート」隔著玻璃看得到的店內：靠窗的雜誌架、三排貨架、後牆整面的飲料冰箱與便當櫃、左牆的酒。櫃檯在 hinodeMartCounter.ts。
// 都是自己發光的：貨是畫出來的一層一層（hinodeMartGoods.ts），架子、櫃子是真的形狀，走過去時有前後的視差。
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { counter } from './hinodeMartCounter';
import { CHILLED, DRINKS, SHELVES, type Row } from './hinodeMartGoods';
import { evenly, GLASS_Z, patch, upright, type Spot } from './hinodeMartKit';
import { people } from './hinodeMartPeople';
import { newSandwich, newTea, riceSale } from './hinodeMartPosters';
import { header, MAGAZINE, magazines, wallBand } from './hinodeMartPrints';
import { ROOM, stock, type Room } from './hinodeMartRoom';
import { fade, INDIGO, petBottle, riceBall } from './hinodeMartSigns';
import { fillBox, flat, type SignFace, type SignPainter } from './japanSigns';
import { face, glowing, item, lightRoom, plain, type Rgb } from './interiorKit';
import { block, only } from './partShapes';
import type { BuildingOptions, Parts } from './storefrontKit';

/** 店裡的日光燈照出來的亮度。 */
const LIGHT: Rgb = [1.22, 1.2, 1.13];
const [CREAM, SHELF, STEEL, DARK] = [0xe8e4d8, 0xdcdad2, 0xb9bdbd, 0x3a3d3f];

// ── 房間 ─────────────────────────────────────────────────────────────────

/** 三排貨架的中心；前後兩端。 */
const RUNS = [-21.4, -13.4, -5.4] as const;
const RUN = { half: 1.4, front: -7.4, back: -20.2, top: 4.62 } as const;
/** 後牆的冰箱與便當櫃：左右、正面。 */
const FRIDGE = { left: -28, right: -7.2, front: -24.4 } as const;
const COLD = { left: -6.5, right: 13.6, front: -22.7 } as const;
const LAMP_ROWS = [-4.4, -10, -15.6, -21.2] as const;

/** 地磚：畫上燈管的倒影、架子腳邊的影子，與早上從玻璃斜照進來的陽光。 */
const floor: SignPainter = (pen, w, h) => {
  const ft = w / (ROOM.right - ROOM.left);
  const [x, z] = [(at: number): number => (at - ROOM.left) * ft, (at: number): number => (at - ROOM.back) * ft];
  const rng = createRng(90);
  fillBox(pen, '#d3d0c5', 0, 0, w, h);
  for (let row = 0; row * ft < h; row += 1) {
    for (let column = 0; column * ft < w; column += 1) {
      const tone = 214 + 10 * rng();
      fillBox(pen, `rgb(${tone},${tone - 2},${tone - 9})`, column * ft + 0.5, row * ft + 0.5, ft - 1, ft - 1);
    }
  }
  for (const lamp of LAMP_ROWS) {
    fade(pen, [[0, 'rgba(255,255,255,0)'], [0.5, 'rgba(255,255,255,.75)'], [1, 'rgba(255,255,255,0)']], 0, z(lamp) - 1.5 * ft, w, 3 * ft);
  }
  // 冰箱的光往前拖一道。
  fade(pen, [[0, 'rgba(236,246,252,.95)'], [1, 'rgba(236,246,252,0)']], x(FRIDGE.left), z(FRIDGE.front), (FRIDGE.right - FRIDGE.left) * ft, 4.6 * ft);
  const shadow = (x0: number, x1: number, z0: number, z1: number): void => {
    for (const [grow, dark] of [[1.1, 0.08], [0.7, 0.1], [0.35, 0.16]] as const) {
      fillBox(pen, `rgba(52,44,34,${dark})`, x(x0 - grow), z(z0 - grow), (x1 - x0 + 2 * grow) * ft, (z1 - z0 + 2 * grow) * ft);
    }
  };
  for (const run of RUNS) {
    shadow(run - RUN.half, run + RUN.half, RUN.back, RUN.front);
  }
  shadow(COLD.left, COLD.right, ROOM.back, COLD.front);
  shadow(14.4, ROOM.right, -13.4, -11.2);
  // 太陽在東南邊：光斑往左後方斜，窗框的影子一道一道。
  for (const [x0, x1] of [
    [-27.4, -21.8], [-21.3, -15.6], [-15.1, -9.4], [-8.9, -3.2], [-2.7, 3.9], [4.3, 6.3], [6.6, 8.8], [9, 11.2], [11.5, 13.5], [14, 18.7], [19.2, 24.1],
  ] as const) {
    const deep = 4.6;
    pen.fillStyle = 'rgba(255,240,200,.55)';
    pen.beginPath();
    pen.moveTo(x(x0), h);
    pen.lineTo(x(x1), h);
    pen.lineTo(x(x1 - deep * 1.28), h - deep * ft);
    pen.lineTo(x(x0 - deep * 1.28), h - deep * ft);
    pen.fill();
  }
};

/** 天花板：一道一道的日光燈、兩台嵌在天花板裡的冷氣。 */
function ceiling({ solid, lamps }: Room): void {
  const { left, right, ceiling: y } = ROOM;
  for (const z of LAMP_ROWS) {
    solid.push(plain(only(block(left + 1, right - 1, y - 0.1, y, z - 0.42, z + 0.42, 0xf4f3ee), 'down', 'front')));
    for (const x of evenly(left + 1.2, right - 1.2, 4.15).slice(0, -1)) {
      lamps.push(glowing(only(block(x + 0.08, x + 4, y - 0.19, y - 0.1, z - 0.2, z + 0.2, 0xffffff), 'down', 'front'), [1.95, 1.92, 1.8]));
    }
  }
  for (const x of [-9.4, 9]) {
    const [z, half] = [-13, 1.5];
    solid.push(
      plain(only(block(x - half, x + half, y - 0.12, y, z - half, z + half, 0xf2f1ec), 'down', 'front', 'left', 'right')),
      plain(only(block(x - 0.85, x + 0.85, y - 0.14, y - 0.12, z - 0.85, z + 0.85, 0x8d9190), 'down')),
      ...[-1, 1].flatMap((side) => [
        plain(only(block(x - 1.05, x + 1.05, y - 0.14, y - 0.12, z + side * 1.14 - 0.1, z + side * 1.14 + 0.1, 0x4a4e4e), 'down')),
        plain(only(block(x + side * 1.14 - 0.1, x + side * 1.14 + 0.1, y - 0.14, y - 0.12, z - 1.05, z + 1.05, 0x4a4e4e), 'down')),
      ]),
    );
  }
}

function shell({ solid, faces }: Room): void {
  const { left, right, front, back, ceiling: y } = ROOM;
  solid.push(
    plain(only(block(left, right, y, y + 0.1, back, front, 0xeceae2), 'down')),
    plain(only(block(left, right, 0, y, back - 0.1, back, CREAM), 'front')),
    plain(only(block(left - 0.1, left, 0, y, back, front, CREAM), 'right')),
    plain(only(block(right, right + 0.1, 0, y, back, front, CREAM), 'left')),
    // 玻璃兩端的牆，從裡面看也是白的。
    plain(only(block(left, -27.6, 0, y, front - 0.1, front, CREAM), 'back', 'right')),
  );
  faces.push({
    size: [right - left, front - back], shape: flat([right - left, front - back], [0, 0.06, (front + back) / 2], 180, -90), paint: floor, glow: 0.98,
    always: true, px: 14,
  });
  // 牆頂繞一圈的三色帶。
  const strip: Spot = [8.72, 9.34];
  const walls = [
    upright([left + 0.02, front], [left + 0.02, back], strip), upright([left, back + 0.02], [right, back + 0.02], strip),
    upright([right - 0.02, back], [right - 0.02, front], strip),
  ];
  faces.push({ size: [0.5, 0.62], shape: mergeGeometries(walls), paint: wallBand, glow: 0.86, always: true, px: 40 });
}

// ── 後牆 ─────────────────────────────────────────────────────────────────

/** 每一扇門裡由下往上的一層一層。 */
const DOORS: readonly (readonly Row[])[] = [
  [DRINKS.large, DRINKS.beer, DRINKS.beer, DRINKS.beer, DRINKS.fruit, DRINKS.fruit, DRINKS.beer, DRINKS.beer],
  [DRINKS.large, DRINKS.beer, DRINKS.fruit, DRINKS.beer, DRINKS.fruit, DRINKS.coffee, DRINKS.tea],
  [DRINKS.large, DRINKS.soda, DRINKS.soda, DRINKS.coffee, DRINKS.coffee, DRINKS.soda],
  [DRINKS.large, DRINKS.tea, DRINKS.soda, DRINKS.water, DRINKS.soda, DRINKS.coffee],
  [DRINKS.large, DRINKS.water, DRINKS.tea, DRINKS.tea, DRINKS.water, DRINKS.coffee],
  [DRINKS.large, DRINKS.tea, DRINKS.tea, DRINKS.water, DRINKS.tea, DRINKS.coffee],
  [DRINKS.large, DRINKS.coffee, DRINKS.coffee, DRINKS.water, DRINKS.tea, DRINKS.soda],
  [DRINKS.large, DRINKS.milk, DRINKS.milk, DRINKS.milk, DRINKS.milk, DRINKS.tea],
];
const drinksHeader = header(INDIGO, '#fff', 'お飲みもの', petBottle);
const mealsHeader = header('#2f7a4a', '#fff', 'お弁当・おにぎり', riceBall);

/** 整面的飲料冰箱：鋁框的玻璃門、門框裡的燈、上緣的燈箱。 */
function fridges(room: Room): void {
  const { solid, lamps, faces } = room;
  const { left, right, front } = FRIDGE;
  const wide = (right - left) / DOORS.length;
  const [low, high] = [0.62, 7.02];
  solid.push(
    item(left, right, 0, low, ROOM.back, front, DARK),
    item(left, right, high, 8.3, ROOM.back, front, STEEL),
    plain(only(block(right, right + 0.12, 0, 8.3, ROOM.back, front, CREAM), 'right', 'front')),
  );
  faces.push({
    size: [right - left - 0.2, 1.1], shape: flat([right - left - 0.2, 1.1], [(left + right) / 2, 7.68, front + 0.04]), paint: drinksHeader, glow: 1.35,
    always: true, px: 34,
  });
  DOORS.forEach((rows, door) => {
    const [x0, x1] = [left + door * wide, left + (door + 1) * wide];
    const total = rows.reduce((sum, { high: each }) => sum + each, 0);
    let y = low;
    for (const [level, row] of rows.entries()) {
      // 剛好排滿一扇門的高度。
      const tall = (row.high * (high - low)) / total;
      stock(room, row, [x0 + 0.1, front - 0.3], [x1 - 0.1, front - 0.3], y, { glow: 1.12, tall, from: ((door * 3 + level * 2) % 5) * 0.09 });
      y += tall;
    }
    solid.push(
      plain(only(block(x0 - 0.09, x0 + 0.09, low, high, front - 0.3, front + 0.05, STEEL), 'front', 'left', 'right')),
      plain(only(block(x0 + 0.09, x1 - 0.09, low, low + 0.14, front - 0.02, front + 0.04, STEEL), 'front', 'up')),
      face(x1 - 0.28, x1 - 0.2, 2.9, 4.5, front + 0.1, DARK),
    );
    lamps.push(glowing(only(block(x0 + 0.09, x0 + 0.17, low + 0.1, high, front - 0.26, front - 0.12, 0xffffff), 'front', 'right'), [1.9, 1.98, 2.05]));
  });
}

/** 開放式的冷藏櫃：便當、飯糰、夾心吐司，一層比一層往後退。 */
function chilled(room: Room): void {
  const { solid, lamps, faces } = room;
  const { left, right, front } = COLD;
  const levels = [
    [CHILLED.bento, 0.95, 0, 0.5],
    [CHILLED.bento, 2.1, 0.7, 0.42],
    [CHILLED.sandwich, 3.25, 1.15, 0.3],
    [CHILLED.rice, 4.35, 1.4, 0.24],
    [CHILLED.dessert, 5.42, 1.6, 0.16],
  ] as const;
  solid.push(
    item(left, right, 0, 0.95, ROOM.back, front, 0xcfd2d0),
    item(left, right, 0, 0.3, ROOM.back, front + 0.03, DARK),
    plain(only(block(left, right, 0.9, 6.6, ROOM.back + 0.7, front - 1.9, 0xd9dedf), 'front')),
    item(left - 0.14, right + 0.14, 6.6, 7.9, ROOM.back, front - 1.05, 0xe4e4de),
    ...[left, right].map((x) => plain(only(block(x - 0.14, x + 0.14, 0, 6.6, ROOM.back, front - 0.9, 0xdfe0da), 'front', 'left', 'right'))),
  );
  for (const [index, [row, y, back, lean]] of levels.entries()) {
    for (const [part, x0] of evenly(left + 0.2, right - 0.2, 6.6).slice(0, -1).entries()) {
      const x1 = x0 + (right - left - 0.4) / 3;
      // 沙拉與小菜、甜點換著放，三段才不會一樣。
      const shown = part === 2 && index === 1 ? CHILLED.salad : part === 0 && index === 2 ? CHILLED.rice : row;
      stock(room, shown, [x0, front - back], [x1 - 0.04, front - back], y, { glow: 1.12 - 0.05 * index, from: 0.13 * part + 0.1 * (index % 3), lean });
    }
  }
  faces.push({ size: [right - left, 1.1], shape: flat([right - left, 1.1], [(left + right) / 2, 7.3, front - 1]), paint: mealsHeader, glow: 1.35, always: true, px: 34 });
  lamps.push(glowing(only(block(left + 0.3, right - 0.3, 6.48, 6.6, front - 1.4, front - 1.15, 0xffffff), 'down', 'front'), [1.95, 1.98, 1.95]));
}

// ── 架子 ─────────────────────────────────────────────────────────────────

const RUN_ROWS: readonly (readonly Row[])[] = [
  [SHELVES.cooking, SHELVES.household, SHELVES.cooking, SHELVES.sweets, SHELVES.nuts],
  [SHELVES.noodles, SHELVES.noodles, SHELVES.cooking, SHELVES.noodles, SHELVES.sweets],
  [SHELVES.chips, SHELVES.chips, SHELVES.nuts, SHELVES.sweets, SHELVES.sweets],
];
const [bestBuy, freshBread, cupNoodles] = [header('#c8372a', '#ffe03c', 'お買得'), header('#e0912c', '#fff', '焼きたてパン'), header(INDIGO, '#ffe03c', 'カップめん')];

/** 一排雙面的貨架：兩側與朝窗的那一端都排滿，頂上一塊牌子。 */
function gondola(room: Room, x: number, index: number): void {
  const { solid, faces } = room;
  const { half, front, back, top } = RUN;
  const [left, right] = [x - half, x + half];
  solid.push(
    item(left + 0.12, right - 0.12, 0, 0.32, back, front - 0.12, DARK),
    item(left - 0.06, right + 0.06, top, top + 0.08, back, front + 0.06, SHELF),
    // 角落的鋼柱。
    ...[left, right].map((at) => plain(only(block(at - 0.07, at + 0.07, 0.3, top + 0.02, front - 0.1, front + 0.03, STEEL), 'front', 'left', 'right'))),
  );
  const sideRows = RUN_ROWS[index] ?? [];
  const put = (rows: readonly Row[], a: Spot, b: Spot, glow: number, shift: number): void => {
    const total = rows.reduce((sum, { high }) => sum + high, 0);
    let y = 0.32;
    for (const [level, row] of rows.entries()) {
      const tall = (row.high * (top - 0.32)) / total;
      stock(room, row, a, b, y, { glow: glow * (0.86 + 0.045 * level), tall, from: (shift + level * 0.23) % 0.8 });
      y += tall;
    }
  };
  put(sideRows, [left, back], [left, front - 0.1], 0.86, 0.1 * index);
  put(RUN_ROWS[(index + 1) % 3] ?? [], [right, front - 0.1], [right, back], 0.86, 0.3);
  // 朝窗的那一端是促銷。
  put(
    [
      [SHELVES.household, SHELVES.nuts, SHELVES.nuts, SHELVES.sweets], [SHELVES.bread, SHELVES.bread, SHELVES.bread, SHELVES.bread, SHELVES.bread],
      [SHELVES.noodles, SHELVES.noodles, SHELVES.noodles, SHELVES.noodles, SHELVES.noodles],
    ][index] ?? [],
    [left + 0.08, front], [right - 0.08, front], 1.05, 0.05,
  );
  faces.push({
    size: [2.8, 0.66], shape: flat([2.8, 0.66], [x, top + 0.5, front - 0.1], 180, -6), paint: [bestBuy, freshBread, cupNoodles][index] ?? bestBuy, glow: 1.12,
    always: true, px: 60,
  });
  solid.push(item(left, right, top + 0.08, top + 0.86, front - 0.2, front - 0.16, 0xd8d6ce));
}

/** 靠窗的雜誌架：封面朝外兩層，上層往後退；每一本的高低、前後、歪斜都差一點，中間偶爾空一格。 */
function magazineRack({ solid, faces }: Room): void {
  const [x0, x1, z] = [-27.3, -3.3, GLASS_Z - 0.75];
  const { count, wide, high } = MAGAZINE;
  const rng = createRng(41);
  const covers: BufferGeometry[] = [];
  const units = evenly(x0, x1, 8);
  units.slice(1).forEach((right, unit) => {
    const left = units[unit] ?? right;
    for (const [tier, [y, back]] of ([[3.2, 0], [3.86, 0.62]] as const).entries()) {
      for (let [x, turn] = [left + 0.12, 0]; x + wide < right - 0.05; x += wide + 0.035 + 0.03 * rng(), turn += 1) {
        const [cover, up, out, roll] = [(turn * 5 + unit * 3 + tier * 6) % count, y + 0.05 * rng(), z - back + 0.05 * rng(), 0.025 * (rng() - 0.5)];
        if (rng() > 0.05) {
          covers.push(patch(
            [[x, up, out], [x + wide, up + roll, out], [x + wide - roll, up + roll + high, out - 0.2], [x - roll, up + high, out - 0.2]],
            [(cover + 0.01) / count, (cover + 0.99) / count],
          ));
        }
      }
      solid.push(
        item(left, right, y - 0.08, y + 0.1, z - back - 0.02, z - back + 0.12, STEEL),
        face(left, right, y, y + 0.8, z - back - 0.24, 0x5b564e),
      );
    }
    solid.push(
      item(left, right, 0.2, 3.14, z - 1.4, z - 0.06, 0xa9b0b2),
      ...[left, right].map((x) => plain(only(block(x - 0.05, x + 0.05, 0, 4.84, z - 1.35, z + 0.05, STEEL), 'front', 'left', 'right'))),
    );
  });
  faces.push({ size: [count * wide, high], shape: mergeGeometries(covers), paint: magazines, glow: 1, always: true, px: 96 });
}

/** 左牆的酒：架子朝右，上面一塊牌子。 */
const spirits = header('#4a2418', '#ffe9b0', '日本酒・ワイン');
function leftWall(room: Room): void {
  const { solid, faces } = room;
  const [x, near, far] = [ROOM.left + 1.45, -5.4, -23.4];
  solid.push(
    plain(only(block(ROOM.left, x - 0.04, 0, 0.4, far, near, DARK), 'right', 'front')),
    plain(only(block(ROOM.left, x, 0.4, 7.1, near - 0.12, near, CREAM), 'front', 'right')),
    plain(only(block(ROOM.left, x, 7, 7.9, far, near, CREAM), 'right', 'front', 'down')),
  );
  let y = 0.4;
  for (const [level, row] of [SHELVES.sake, SHELVES.wine, SHELVES.sake, SHELVES.wine, SHELVES.wine].entries()) {
    stock(room, row, [x, near - 0.14], [x, far], y, { glow: 0.86 + 0.05 * level, from: 0.17 * level });
    y += row.high;
  }
  faces.push({ size: [12, 0.86], shape: upright([x + 0.03, near - 3], [x + 0.03, near - 15], [7.02, 7.88]), paint: spirits, glow: 1.2, always: true, px: 40 });
}

/** 影印機、購物籃，與掛在天花板下的海報。 */
function extras({ solid, lamps, faces }: Room): void {
  solid.push(
    item(-0.6, 1.9, 0, 3.4, -4.2, -2.2, 0xe2e1da),
    item(-0.7, 2, 3.4, 3.72, -4.3, -2.1, 0x4a5054),
    item(0, 1.4, 3.72, 4.05, -3.2, -2.5, 0x33383b),
    ...Array.from({ length: 7 }, (_, index) => item(2.5, 3.9, 0.12 + index * 0.24, 0.3 + index * 0.24, -5, -4, index % 2 === 0 ? 0xd9622a : 0xc9551f)),
  );
  lamps.push(glowing(only(block(0.15, 0.95, 3.74, 4.0, -2.49, -2.48, 0xffffff), 'front'), [0.6, 1.1, 1.5]));
  for (const [x, z, paint] of [[-17.4, -8.6, newTea], [-9.4, -8.6, riceSale], [9, -10.4, newSandwich]] as const) {
    faces.push({ size: [1.9, 2.66], shape: flat([1.24, 1.74], [x, 8.1, z]), paint, glow: 1.02, always: true, px: 66 });
    solid.push(...[-0.5, 0.5].map((side) => face(x + side - 0.008, x + side + 0.008, 8.95, ROOM.ceiling, z, 0xc4c6c4)));
  }
}

export function storeInterior(parts: Parts, faces: SignFace[], { detail }: BuildingOptions): void {
  const room: Room = { solid: [], lamps: [], faces, detail };
  shell(room);
  ceiling(room);
  fridges(room);
  chilled(room);
  RUNS.forEach((x, index) => gondola(room, x, index));
  magazineRack(room);
  leftWall(room);
  extras(room);
  counter(room);
  people(room);
  parts.inside.push(...lightRoom(room.solid, LIGHT, ROOM.back * 1.6), ...room.lamps);
}
