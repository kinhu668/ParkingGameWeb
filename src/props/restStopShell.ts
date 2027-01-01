// 5-7 休息站本館的外殼：白磁磚的牆、深色金屬的屋簷、整條的雨庇（前緣一道光）、屋頂上的機器，與看得到的背面。
import type { BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { evenly } from './hinodeMartKit';
import { glowing } from './interiorKit';
import { flat } from './japanSigns';
import { dim, placed, shaded, type Build } from './neonKit';
import { bar, block, only, shade } from './partShapes';
import { BAYS, CANOPY, GLASS, HALL, POSTS, SKIN, WALK } from './restStopKit';
import { BOARDS, officeWindow } from './restStopSigns';
import { airConditioner, disc, downspout, joint, louver, panel, roofVent, shell, skylight, stain, tube, wall, type Opening } from './storefrontKit';

/** 雨庇底下的燈：前後兩排。 */
const LAMPS = { xs: evenly(CANOPY.left + 4.4, CANOPY.right - 4.4, 8.86), rows: [3.1, 7.4] } as const;
/** 西側牆高處的三扇小窗：後面是辦公室，深夜還亮著。 */
const OFFICE: readonly Opening[] = [[-74, -66.6, 9.7, 11.5], [-64.4, -57, 9.7, 11.5], [-54.8, -47.4, 9.7, 11.5]];

function walls(build: Build): void {
  const { parts, faces, low } = build;
  const { left, right, back, top, deck, band } = HALL;
  const { hall, door, shop, restroom } = BAYS;
  const cap = { height: 0.3, out: 0.3, color: SKIN.dark };
  shell(parts, parts.brick, { x0: left, x1: right, back, front: 0, base: 0, top, deck, color: SKIN.tile, cap });
  // 正面的磁磚：西側整片，玻璃之間的柱子；玻璃上面一條深色的過梁。
  parts.brick.push(
    wall([left, hall[0], 0, CANOPY.low + 0.3], 0, SKIN.tile, low ? [] : OFFICE, 0.4),
    ...[[hall[1], door[0]], [door[1], shop[0]], [shop[1], restroom[0]]].map(([x0 = 0, x1 = 0]) =>
      only(block(x0, x1, 0, GLASS.top, GLASS.z - 0.5, 0, SKIN.tile), 'front', 'left', 'right')),
  );
  parts.trim.push(only(block(hall[0], restroom[0], GLASS.top, CANOPY.low + 0.3, GLASS.z - 0.5, 0.06, SKIN.dark), 'front', 'down'));
  // 牆腳一圈深色的石頭。
  parts.stone.push(
    only(block(left - 0.07, hall[0], WALK - 0.1, 1.5, -0.1, 0.07, SKIN.stone), 'front', 'left', 'up', 'right'),
    only(block(left - 0.07, right + 0.07, 0, 1.5, back - 0.07, -0.1, SKIN.stone), 'left', 'right', 'back'),
  );
  // 屋簷：四面都包深色的金屬板，直的立縫。
  const out = 0.26;
  parts.trim.push(only(block(left - out, right + out, band, top - 0.02, back - out, out, SKIN.dark), 'front', 'left', 'right', 'back', 'down'));
  for (const x of evenly(left, right, low ? 8.86 : 1.477)) {
    parts.trim.push(only(block(x - 0.035, x + 0.035, band, top - 0.3, out, out + 0.07, shade(SKIN.dark, 1.3)), 'front', 'left', 'right'));
  }
  for (const z of low ? [] : evenly(back, 0, 2.95)) {
    parts.trim.push(only(block(left - out - 0.07, right + out + 0.07, band, top - 0.3, z - 0.035, z + 0.035, shade(SKIN.dark, 1.3)), 'left', 'right', 'front', 'back'));
  }
  // 小窗：中間那一間的燈關著。
  for (const [index, [x0, x1, y0, y1]] of OFFICE.entries()) {
    const [z, size] = [low ? 0.03 : -0.3, [x1 - x0, y1 - y0] as const];
    faces.push({ size, shape: flat(size, [(x0 + x1) / 2, (y0 + y1) / 2, z]), paint: officeWindow, glow: index === 1 ? 0.12 : 0.72, px: 36 });
    parts.trim.push(...[x0, (x0 + x1) / 2, x1].map((x) => only(block(x - 0.07, x + 0.07, y0, y1, z, z + 0.14, SKIN.frame), 'front', 'left', 'right')));
  }
}

/** 屋簷上的四塊燈箱：深色的鋁框，後面兩支短的托架撐在飾板前面。 */
function signs({ parts, faces, low }: Build): void {
  const [y0, y1, z] = [15.17, 18.95, 1.3];
  for (const { x, width, paint } of BOARDS) {
    const [x0, x1] = [x - width / 2, x + width / 2];
    parts.trim.push(only(block(x0 - 0.12, x1 + 0.12, y0 - 0.12, y1 + 0.12, 0.34, z, 0x2a2e31), 'front', 'left', 'right', 'up', 'down'));
    faces.push({ size: [width, y1 - y0], shape: flat([width, y1 - y0], [x, (y0 + y1) / 2, z + 0.03]), paint, glow: 1.05, px: 26 });
    for (const at of low ? [] : evenly(x0 + 1.4, x1 - 1.4, 6)) {
      parts.trim.push(only(block(at - 0.1, at + 0.1, y1 + 0.12, y1 + 0.34, 0.26, z - 0.1, 0x55595b), 'front', 'left', 'right', 'up'));
    }
  }
}

/** 雨庇：鋼板的頂、前緣上下兩道深色的邊夾著一條 LED、底面的鋁板與兩排嵌燈、細鋼柱。 */
function canopy({ parts, options, low }: Build): void {
  const { left, right, low: under, high, front } = CANOPY;
  const power = options.lampsLit ? 1 : 0.4;
  parts.metal.push(
    only(block(left, right, high - 0.12, high, 0.2, front - 0.1, 0x5d6365), 'up'),
  );
  parts.trim.push(
    only(block(left, right, under + 0.02, high, 0.2, front - 0.1, SKIN.dark), 'left', 'right'),
    ...[[high - 0.42, high + 0.08], [under - 0.04, under + 0.36]].map(([y0 = 0, y1 = 0]) =>
      only(block(left - 0.05, right + 0.05, y0, y1, front - 0.24, front, SKIN.dark), 'front', 'back', 'up', 'down', 'left', 'right')),
  );
  // 前緣的那一條光：整個畫面裡最長的一條線，兩端各留一小段蓋板。
  parts.inside.push(glowing(only(block(left + 0.3, right - 0.3, under + 0.36, high - 0.42, front - 0.3, front - 0.07, 0xffffff), 'front'), dim([1.5, 1.6, 1.66], power)));
  for (const x of low ? [] : evenly(left, right, 4.43)) {
    parts.metal.push(only(block(x - 0.05, x + 0.05, high - 0.01, high + 0.08, 0.3, front - 0.3, 0x6d7375), 'left', 'right', 'up'));
  }
  // 底面自己亮：嵌燈打到地上再反射回來；燈的旁邊亮，兩盞中間暗。
  const [columns, rows] = [low ? 34 : 68, low ? 2 : 4];
  for (let row = 0; row < rows; row += 1) {
    const [z0, z1] = [(front * row) / rows, (front * (row + 1)) / rows];
    for (let column = 0; column < columns; column += 1) {
      const at = (index: number): number => left + ((right - left) * index) / columns;
      parts.inside.push(shaded(only(block(at(column), at(column + 1), under, under + 0.1, z0, z1, 0xffffff), 'down'), (x, _y, z) => {
        const away = Math.min(...LAMPS.xs.map((lamp) => Math.abs(lamp - x)));
        const near = Math.exp(-((away / 2.6) ** 2));
        return dim([0.8, 0.77, 0.69], power * (0.36 + 0.34 * near) * (1 - 0.3 * (z / front)));
      }));
    }
  }
  for (const x of low ? [] : evenly(left, right, 4.43).slice(1, -1)) {
    parts.trim.push(only(block(x - 0.03, x + 0.03, under - 0.025, under, 0, front - 0.24, 0x4c4a45), 'down'));
  }
  for (const x of LAMPS.xs) {
    for (const z of low ? LAMPS.rows.slice(0, 1) : LAMPS.rows) {
      const lens = disc(0.36, x, 0, 0, 0xffffff, low ? 6 : 12).rotateX(Math.PI).translate(0, under - 0.05, z);
      parts.inside.push(glowing(lens, dim([2.9, 2.75, 2.4], power)));
      parts.trim.push(...(low ? [] : [tube(0.42, 0.42, 0.07, x, under - 0.07, z, 0xc9cac6, 12)]));
    }
  }
  for (const [index, x] of POSTS.xs.entries()) {
    const { z, radius } = POSTS;
    parts.trim.push(tube(radius, radius, under - WALK, x, WALK, z, 0x8d9294, low ? 8 : 16));
    if (!low) {
      parts.trim.push(tube(radius + 0.05, radius + 0.16, 0.3, x, WALK, z, 0x7b8082, 16));
      if (index % 2 === 0) {
        parts.trim.push(tube(0.1, 0.1, under - WALK - 0.3, x + 0.42, WALK + 0.3, z - 0.18, 0x7b8082, 6));
      }
    }
  }
}

/** 屋頂上的兩盞工作燈：機房門口與排煙的風機旁邊（英尺）。 */
export const ROOF_LAMPS = [[-67, 24.6, -16.9], [15.5, 23.4, -27.7]] as const;

/** 屋頂：冷氣機組、廚房的排煙管、天窗、通風帽、一間小機房。遠的鏡頭、從上面看與開場的飛行都看得到。 */
function roof({ parts, options, low }: Build): void {
  const { deck, back } = HALL;
  const { detail } = options;
  for (const [x, z, length] of [[-44, -14, 9.5], [-30, -15.5, 9.5], [36, -13, 8]] as const) {
    airConditioner(parts, x, deck, z, length, detail);
  }
  for (const x of [-3, 9]) {
    skylight(parts, x, deck, -11);
  }
  for (const [index, [x, z]] of ([[20, -28], [27, -9], [48, -10], [52, -24], [58, -12], [-20, -30], [-56, -9]] as const).entries()) {
    roofVent(parts, x, deck, z, 0.42 + 0.09 * (index % 3), detail);
  }
  // 機房與它的門、百葉。
  const [x0, x1, z0, z1, top] = [-74.5, -59.5, back + 3.4, -17.5, deck + 7.4];
  parts.metal.push(only(block(x0, x1, deck, top, z0, z1, 0x8d918e), 'front', 'back', 'left', 'right'));
  parts.gravel.push(only(block(x0, x1, top - 0.1, top, z0, z1, 0xa7a396), 'up'));
  parts.trim.push(only(block(x0 - 0.2, x1 + 0.2, top, top + 0.3, z0 - 0.2, z1 + 0.2, 0x5b6062), 'front', 'back', 'left', 'right', 'up', 'down'));
  for (const [x, y, z] of ROOF_LAMPS) {
    parts.trim.push(only(block(x - 0.5, x + 0.5, y, y + 0.16, z - 0.62, z + 0.3, 0x5b6062), 'front', 'left', 'right', 'up'));
    parts.inside.push(glowing(only(block(x - 0.44, x + 0.44, y - 0.06, y, z - 0.3, z + 0.26, 0xffffff), 'down', 'front'), dim([2.4, 2, 1.4], options.lampsLit ? 1 : 0.3)));
  }
  parts.metal.push(panel(-68.6, -65.4, deck, deck + 6.2, z1 + 0.05, 0x6f7a7c));
  parts.metal.push(only(block(15.38, 15.62, deck + 2.9, ROOF_LAMPS[1][1], -28.5, -28.3, 0x5b6062), 'front', 'left', 'right'));
  // 排煙管：從廚房上來，沿著屋頂走一段，末端一個往上的煙囪與風機。
  parts.metal.push(
    only(block(-2, 0.4, deck, deck + 2.4, -31, -28.6, 0xa9adaf), 'front', 'left', 'right', 'back', 'up'),
    only(block(0.4, 14, deck + 0.9, deck + 2.3, -30.5, -29.1, 0xa1a6a8), 'front', 'back', 'up'),
    only(block(14, 17, deck, deck + 2.9, -31.3, -28.3, 0x8f9597), 'front', 'left', 'right', 'back', 'up'),
    tube(0.95, 0.95, 3.4, 15.5, deck + 2.9, -29.8, 0xa9adaf, low ? 8 : 16), disc(0.95, 15.5, deck + 6.2, -29.8, 0x202325, low ? 8 : 16),
  );
  for (const x of low ? [] : [3.4, 7, 10.6]) {
    parts.metal.push(only(block(x - 0.12, x + 0.12, deck, deck + 2.4, -30.7, -28.9, 0x6d7274), 'front', 'left', 'right', 'back', 'up'));
  }
  // 屋頂上一段一段的水管與墊木。
  for (const [from, to, z] of [[-39, -34.8, -20], [-25, 31.8, -19.4]] as const) {
    parts.metal.push(bar([from, deck + 0.55, z], [to, deck + 0.55, z], 0.32, 0xb9bbb4));
    for (const x of low ? [] : evenly(from + 1, to - 1, 6)) {
      parts.stone.push(only(block(x - 0.25, x + 0.25, deck, deck + 0.4, z - 0.6, z + 0.6, 0x7d7a71), 'front', 'left', 'right', 'back', 'up'));
    }
  }
}

/** 背面與兩側：廚房與垃圾間的鐵門、百葉、落水管、牆上的燈與水痕。 */
function rear(build: Build): void {
  const { low, options } = build;
  placed(build, 0, [0, 0, HALL.back], ({ parts }) => {
    const doors: readonly (readonly [number, number, number])[] = [[-52, 3.2, 7], [-20, 6.4, 7.4], [4, 3.2, 7], [48, 3.2, 7]];
    for (const [x, wide, high] of doors) {
      parts.trim.push(only(block(x - wide / 2 - 0.2, x + wide / 2 + 0.2, 0.3, high + 0.2, 0, 0.1, 0x8f9391), 'front', 'left', 'right', 'up'));
      parts.metal.push(panel(x - wide / 2, x + wide / 2, 0.3, high, 0.13, 0x6f7a7c), joint(x - 0.03, x + 0.03, 0.3, high, 0.14, 0x6f7a7c));
      parts.inside.push(glowing(only(block(x - 0.5, x + 0.5, high + 0.9, high + 1.15, 0.1, 0.5, 0xffffff), 'front', 'down'), dim([1.5, 1.45, 1.2], options.lampsLit ? 1 : 0.3)));
    }
    for (const [x, y, wide] of [[-34, 8.4, 5], [16, 8.4, 4], [28, 8.4, 6]] as const) {
      louver(parts, x, y, 0, wide, 2, 0x8b9092, options.detail);
    }
    for (const x of low ? [-60, 40] : [-63, -12, 36, 74]) {
      downspout(parts, x, 0, HALL.band, 0x8e9391, options.detail);
    }
  });
}

/** 西側那面牆上流下來的水痕；兩側的牆也有。 */
function weathering(build: Build): void {
  const rng = createRng(571);
  const stains: BufferGeometry[] = [];
  for (const [x0, x1] of OFFICE) {
    stains.push(stain((x0 + x1) / 2, x1 - x0, 9.6, 5, 3.2, 0, Math.floor(rng() * 9000)));
  }
  build.parts.stains.push(...stains);
  for (const [facing, x, z] of [[90, HALL.right, -19], [270, HALL.left, -21]] as const) {
    placed(build, facing, [x, 0, z], ({ parts }) => {
      parts.stains.push(stain(0, 30, HALL.band, 16, 6, 0, 88 + facing));
    });
  }
}

export function restStopShell(build: Build): void {
  walls(build);
  signs(build);
  canopy(build);
  roof(build);
  rear(build);
  weathering(build);
}
