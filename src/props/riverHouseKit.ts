// 5-2 河岸房子的零件（riverHouses.ts）：窗、平屋頂的房身、屋頂上的東西、門口的盆栽與雨棚。
// 單位是英尺；正面朝 +Z。隔著河看（80 ft 以外）：看得出是什麼就好，手機的版本只留大的。
import { Matrix4, Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import { shrub } from './foliage';
import { block, only, polygons, shade } from './partShapes';
import { addParts, awning, createParts, disc, panel, tube, type Parts } from './storefrontKit';

export const FLOOR_FT = 8.9;
export const GROUND_FT = 9.6;
/** 平屋頂四周的矮牆。 */
export const PARAPET_FT = 1.4;
/** 房子前面的人行道：門、櫥窗從這裡開始。 */
export const DOORSTEP_FT = 0.8;

export const FRAME = 0x4b4f4f;
export const PALE_FRAME = 0xb3b2aa;
const LACE = [0x9c9a92, 0x8f9391, 0xa39c8d, 0x8b8a86] as const;
const CLOTH = [0x8a6f55, 0x6d7a84, 0x7f8a72, 0x9a7a68] as const;

export const pick = <T>(rng: Rng, [first, ...rest]: readonly [T, ...T[]]): T => rest[Math.floor(rng() * (rest.length + 1)) - 1] ?? first;

/** 一片玻璃：上半映著天空，下半映著對面的樹與街，暗一點。 */
export function pane(x0: number, x1: number, y0: number, y1: number, z: number, rng: Rng): BufferGeometry {
  const glass = panel(x0, x1, y0, y1, z, shade(0x74838c, 0.8 + 0.35 * rng()));
  const [positions, colors] = [glass.getAttribute('position'), glass.getAttribute('color')];
  for (let index = 0; index < colors.count; index += 1) {
    const low = positions.getY(index) < (y0 + y1) / 2 ? 0.34 : 1;
    colors.setXYZ(index, colors.getX(index) * low, colors.getY(index) * low, colors.getZ(index) * low);
  }
  return glass;
}

/** 一扇窗（x、y 是左下角）：凸出一點的框與窗台、兩片玻璃（中間露出來的就是框），多半拉著白紗簾；手機的版本只有一片。 */
export function windowAt(parts: Parts, [x, y, wide, tall]: readonly [number, number, number, number], z: number, frame: number, rng: Rng, high: boolean): void {
  const middle = x + wide / 2;
  if (high) {
    parts.trim.push(
      only(block(x - 0.16, x + wide + 0.16, y - 0.16, y + tall + 0.16, z, z + 0.14, frame), 'front', 'up', 'left', 'right', 'down'),
      only(block(x - 0.3, x + wide + 0.3, y - 0.34, y - 0.16, z, z + 0.34, shade(frame, 1.1)), 'front', 'up', 'left', 'right', 'down'),
    );
  } else {
    parts.trim.push(panel(x - 0.18, x + wide + 0.18, y - 0.3, y + tall + 0.18, z + 0.1, frame));
  }
  const halves = high ? ([[x, middle - 0.07], [middle + 0.07, x + wide]] as const) : ([[x, x + wide]] as const);
  const drawn = rng();
  for (const [index, [from, to]] of halves.entries()) {
    if (drawn < 0.34) {
      // 整面拉上的紗簾。
      parts.enamel.push(panel(from, to, y, y + tall, z + 0.2, shade(LACE[Math.floor(drawn * 11)] ?? 0x9c9a92, 0.94 + 0.06 * index)));
    } else {
      parts.enamel.push(pane(from, to, y, y + tall, z + 0.2, rng));
    }
  }
  if (drawn > 0.6) {
    // 只拉了一邊的窗簾。
    const width = wide * (0.18 + 0.28 * rng());
    const from = rng() < 0.5 ? x : x + wide - width;
    parts.matte.push(panel(from, from + width, y + 0.06, y + tall - 0.04, z + 0.28, pick<number>(rng, drawn > 0.85 ? CLOTH : LACE)));
  }
}

export interface Body {
  readonly width: number;
  readonly depth: number;
  readonly wall: number;
}

/** 四面牆與平屋頂：矮牆圍一圈、蓋著壓頂，裡面是防水層；手機的版本是一片平的。front 是正面那道牆的位置。 */
export function flatBody(parts: Parts, walls: BufferGeometry[], { width, depth, wall }: Body, front: number, top: number, high: boolean): void {
  walls.push(only(block(0, width, 0, top, -depth, front, wall), 'left', 'right', 'back', 'front'));
  const cap = shade(wall, 0.86);
  if (!high) {
    parts.trim.push(only(block(-0.08, width + 0.08, top, top + 0.22, -depth - 0.08, front + 0.08, cap), 'up', 'front', 'left', 'right'));
    return;
  }
  const [edge, deck] = [0.6, top - PARAPET_FT];
  parts.gravel.push(only(block(edge, width - edge, deck - 0.2, deck, -depth + edge, front - edge, 0xa7a49a), 'up'));
  parts.trim.push(
    only(block(-0.08, width + 0.08, top, top + 0.22, front - edge, front + 0.08, cap), 'up', 'front', 'left', 'right', 'back', 'down'),
    only(block(-0.08, width + 0.08, top, top + 0.22, -depth - 0.08, -depth + edge, cap), 'up', 'front', 'back', 'left', 'right'),
    ...[[-0.08, edge], [width - edge, width + 0.08]].map(([x0 = 0, x1 = 0]) => only(block(x0, x1, top, top + 0.22, -depth + edge, front - edge, cap), 'up', 'left', 'right')),
  );
  // 矮牆朝裡的那一面。
  const lining = shade(wall, 0.72);
  walls.push(
    only(block(0, edge, deck, top, -depth, front, lining), 'right'),
    only(block(width - edge, width, deck, top, -depth, front, lining), 'left'),
    only(block(edge, width - edge, deck, top, -depth, -depth + edge, lining), 'front'),
    only(block(edge, width - edge, deck, top, front - edge, front, lining), 'back'),
  );
}

/** 平屋頂上的樓梯間、水塔與天線。 */
export function roofThings(parts: Parts, { width, depth, wall }: Body, top: number, rng: Rng, high: boolean): void {
  const deck = top - PARAPET_FT;
  const [x, z] = [width * (0.2 + 0.4 * rng()), -depth * (0.4 + 0.25 * rng())];
  parts.stucco.push(only(block(x - 4, x + 4, deck, deck + 8.6, z - 5, z + 5, shade(wall, 0.94)), 'left', 'right', 'front', 'back', 'up'));
  if (rng() < 0.7) {
    const [side, legs] = [x + (x > width / 2 ? -9 : 9), deck + 3.4];
    parts.matte.push(tube(2, 2, 5, side, legs, z, 0xc9cbc4, high ? 14 : 6), disc(2, side, legs + 5, z, 0xd4d5cf, high ? 14 : 6));
    parts.trim.push(only(block(side - 1.6, side + 1.6, deck, legs, z - 1.6, z + 1.6, 0x6d7270), 'left', 'right', 'front', ...(high ? (['back'] as const) : [])));
  }
  if (high) {
    parts.trim.push(
      only(block(x - 0.07, x + 0.07, deck + 8.6, deck + 15, z - 0.07, z + 0.07, 0x9a9c98), 'left', 'right', 'front', 'back'),
      ...[13.2, 14, 14.8].map((y, index) => block(x - 1.5 + 0.35 * index, x + 1.5 - 0.35 * index, deck + y - 0.04, deck + y + 0.04, z - 0.04, z + 0.04, 0x9a9c98)),
    );
  }
}

/** 側面牆上的幾扇小窗：隔壁矮的時候看得到。 */
export function sideWindows(parts: Parts, { width, depth }: Body, floors: number, rng: Rng): void {
  for (const [side, turn] of [[0, -Math.PI / 2], [width, Math.PI / 2]] as const) {
    const small = createParts();
    for (let floor = 1; floor < floors; floor += 1) {
      windowAt(small, [-2 - 3 * rng(), GROUND_FT + (floor - 1) * FLOOR_FT + 3.4, 2.6, 3.2], 0, PALE_FRAME, rng, true);
    }
    const placed = new Matrix4().makeRotationY(turn).setPosition(side, 0, -depth * 0.45);
    addParts(parts, small, (piece) => piece.applyMatrix4(placed));
  }
}

/** 牆角的落水管。 */
export function downpipe(parts: Parts, x: number, z: number, top: number, color: number): void {
  parts.trim.push(only(block(x - 0.13, x + 0.13, DOORSTEP_FT, top, z, z + 0.26, color), 'front', 'left', 'right'));
}

/** 一道修過的樹籬，從 x0 到 x1；手機的版本是一塊方的。 */
export function hedge(parts: Parts, x0: number, x1: number, z: number, height: number, rng: Rng, high: boolean): void {
  const color = shade(0x4f6b38, 0.85 + 0.3 * rng());
  if (!high) {
    parts.matte.push(only(block(x0, x1, 0, height, z - 0.9, z + 0.9, shade(color, 0.7)), 'front', 'up', 'left', 'right'));
    return;
  }
  const count = Math.max(1, Math.round((x1 - x0) / 3.6));
  for (let index = 0; index < count; index += 1) {
    const x = x0 + ((index + 0.5) * (x1 - x0)) / count;
    parts.leaves.push(shrub(1, 0, 0, 0, shade(color, 0.9 + 0.2 * rng()), 'low', Math.floor(rng() * 9000)).scale(2.2, height * 0.56, 1.05).translate(x, height * 0.5, z));
  }
}

/** 店門口的幾盆花草。 */
export function pots(parts: Parts, x0: number, x1: number, z: number, count: number, rng: Rng): void {
  for (let index = 0; index < count; index += 1) {
    const [x, size] = [x0 + ((index + 0.5) * (x1 - x0)) / count + 0.5 * (rng() - 0.5), 0.55 + 0.35 * rng()];
    parts.matte.push(tube(size, size * 0.72, 1.1, x, DOORSTEP_FT, z, pick(rng, [0x9a5f43, 0x6f7270, 0xcfc8b8]), 8));
    parts.leaves.push(shrub(size * 1.25, x, DOORSTEP_FT + 1 + size, z, pick(rng, [0x5a7a3e, 0x6c8a48, 0xc8607e, 0xb9a24a]), 'low', Math.floor(rng() * 9000)));
  }
}

/** 一樓店面的布雨棚（storefrontKit.ts 的那一種），降到這裡的門楣高；手機的版本只有斜面與垂邊。 */
export function shopAwning(parts: Parts, x0: number, x1: number, color: number, high: boolean): void {
  const cloth = createParts();
  if (high) {
    awning(cloth, x0, x1, [color], 'high');
  } else {
    const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
    cloth.matte.push(polygons([
      [at(x0, 9.95, 3.1), at(x1, 9.95, 3.1), at(x1, 12.3, -1.05), at(x0, 12.3, -1.05)],
      [at(x0, 9.1, 3.1), at(x1, 9.1, 3.1), at(x1, 9.95, 3.1), at(x0, 9.95, 3.1)],
    ], [color, shade(color, 0.9)]));
  }
  addParts(parts, cloth, (piece) => piece.translate(0, -2.9, 1.1));
}

/** 自動販賣機：亮著的櫥窗裡一排一排的瓶子，底下是取物口。z 是背後的牆。 */
export function vendingMachine(parts: Parts, x: number, z: number, color: number, rng: Rng): void {
  const [half, front, base] = [1.65, z + 2.4, DOORSTEP_FT];
  parts.enamel.push(only(block(x - half, x + half, base, base + 6, z + 0.1, front, color), 'left', 'right', 'front', 'up'));
  parts.matte.push(
    panel(x - 1.35, x + 1.35, base + 2.9, base + 5.5, front + 0.05, 0xdfe3e4),
    panel(x - 1.1, x + 0.5, base + 0.7, base + 1.4, front + 0.05, 0x1c1e20),
    ...[0, 1, 2].flatMap((row) => Array.from({ length: 6 }, (_, bottle) => {
      const [left, y] = [x - 1.2 + bottle * 0.41, base + 3.05 + row * 0.82];
      return panel(left, left + 0.27, y, y + 0.58, front + 0.09, pick(rng, [0x3f7a4b, 0x2f5f94, 0xb5402f, 0xd7a93a, 0x4a342a, 0xe6e2d6]));
    })),
  );
}
