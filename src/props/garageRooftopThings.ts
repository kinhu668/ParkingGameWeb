// 3-4 的小東西，全在車碰不到的地方：停著的車車頭前面的輪擋、牆頂上的電管、東北角的紅色消防立管與垃圾桶、
// 樓梯間門邊嵌在牆裡的消防箱、坡道牆上忘記帶走的紙杯。
import type { BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { EAST, HIGH, NORTH, RISE, SOUTH } from './garageRooftopKit';
import { bar, block, cylinder, only, prism, shade } from './partShapes';
import { addParts, createParts, litterBin, panel, wall, type BuildingOptions, type Opening, type Parts } from './storefrontKit';
import { pipe } from './tubes';

/** 牆頂（壓頂的上面）。 */
const TOP = HIGH + 0.25;
const RED = 0x9c231b;

/** 有輪擋的車格：[車格的中線, 靠著哪一道牆, 牆在哪一邊]。空的那一格、車斗伸得太長的皮卡、旁邊開得進去的西北角沒有。 */
const STALLS: readonly (readonly [centers: readonly number[], wall: number, way: 1 | -1])[] = [
  [[-59.5, -51, -42.5, -34, -25.5, -17, 28.05], NORTH, 1],
  [[-45, -36.5, -28, -19.5, 27.5], -0.35, -1],
  [[-45, -28, -19.5, -11, 27.5], 0.35, 1],
  [[-68, -59.5, -51, -42.5, -34, -25.5, -17, -8.5, 0, 17, 25.5], SOUTH, -1],
];

/** 輪擋：預鑄的水泥塊，上緣斜切，兩根鋼筋釘在地上；每一塊都放得有點歪。 */
function wheelStops(parts: Parts): void {
  const rng = createRng(0x34e);
  for (const [centers, wall, way] of STALLS) {
    for (const x of centers) {
      const tone = [0x9a968b, 0x8d897e, 0xa39f94][Math.floor(3 * rng())] ?? 0x9a968b;
      const [half, turn] = [3 - 0.2 * rng(), 0.03 * (rng() - 0.5)];
      const y = wall < 0 ? RISE : 0;
      const profile = [[-0.25, 0], [0.25, 0], [0.25, 0.26], [0.14, 0.4], [-0.14, 0.4], [-0.25, 0.26]] as const;
      // 柱體是直立的：截面畫在平面上，再放倒。
      const stop = prism(profile.map(([z, up]) => [up, z] as const), -half, half, tone).rotateZ(Math.PI / 2).rotateY(turn);
      parts.matte.push(stop.translate(x, y, wall + way * (2.3 + 0.2 * rng())));
    }
  }
}

/** 中間那道牆的頂上：供燈柱的電管，一段一段用管夾固定，到燈柱的水泥座裡面。 */
function conduit(parts: Parts, low: boolean): void {
  const y = TOP + 0.06;
  for (const [x0, x1] of [[-49.6, -44.8], [-43.2, -9.8], [-8.2, -6.4], [20.3, 25.2]] as const) {
    parts.matte.push(pipe([[x0, y, -0.12], [x1, y, -0.12]], 0.055, 0x9a9c99, low ? 4 : 6, 'open'));
    if (!low) {
      for (let x = x0 + 1.5; x < x1; x += 5) {
        parts.matte.push(only(block(x - 0.06, x + 0.06, TOP, y + 0.075, -0.24, 0, 0x7f817e), 'up', 'left', 'right', 'front', 'back'));
      }
    }
  }
}

/** 消防立管：從樓下穿上來的紅色鐵管，一個閘閥、兩個接水帶的口。 */
function standpipe(parts: Parts): void {
  const [x, z] = [EAST - 1.1, NORTH + 0.9];
  const brass = 0xa58a45;
  const sides = 14;
  const rim = Array.from({ length: 12 }, (_, index) => {
    const angle = (index / 12) * 2 * Math.PI;
    return [x + 0.3 * Math.cos(angle), RISE + 4.2, z + 0.3 * Math.sin(angle)] as const;
  });
  parts.metal.push(
    cylinder(0.24, 0.24, 3.4, x, RISE, z, RED, sides),
    cylinder(0.36, 0.36, 0.09, x, RISE, z, RED, sides),
    ...[0.9, 2.2].map((up) => cylinder(0.33, 0.33, 0.16, x, RISE + up, z, shade(RED, 0.9), sides)),
    cylinder(0.3, 0.3, 0.4, x, RISE + 3.4, z, RED, sides),
    // 兩個出水口與鏈著的銅蓋。
    ...[-1, 1].flatMap((side) => [pipe([[x, RISE + 3.1, z], [x + side * 0.5, RISE + 3.1, z + 0.35]], 0.13, RED, 8), pipe([[x + side * 0.5, RISE + 3.1, z + 0.35], [x + side * 0.62, RISE + 3.1, z + 0.434]], 0.17, brass, 8)]),
    // 閥的手輪。
    bar([x, RISE + 3.8, z], [x, RISE + 4.25, z], 0.07, 0x8d8f8c),
    pipe(rim, 0.04, RED, 4, 'joined'),
    bar([x - 0.3, RISE + 4.2, z], [x + 0.3, RISE + 4.2, z], 0.05, RED),
    bar([x, RISE + 4.2, z - 0.3], [x, RISE + 4.2, z + 0.3], 0.05, RED),
    // 兩條抱箍固定在矮牆上。
    ...[1.6, 2.9].map((up) => only(block(x - 0.27, x + 0.27, RISE + up, RISE + up + 0.12, NORTH, z, 0x8d8f8c), 'up', 'down', 'left', 'right')),
  );
}

/** 牆上留給消防箱的洞：比紅色的框小一點，框蓋住洞的邊。朝南的那道牆，y = 0 是甲板。 */
const BOX: Opening = [5.35, 7.35, 2.5, 5.3];
export const CABINET_HOLE: Opening = [BOX[0] - 0.08, BOX[1] + 0.08, BOX[2] - 0.08, BOX[3] + 0.08];

/** 嵌在牆裡的消防箱：紅色的鐵框，玻璃後面是滅火器、閥與一折一折掛著的水帶。牆外只凸出 0.03 ft。 */
export function hoseCabinet(parts: Parts, low: boolean): void {
  const [x0, x1, y0, y1] = BOX;
  const [rim, back] = [0.17, -0.62];
  const frame: Opening = [x0 - rim, x1 + rim, y0 - rim, y1 + rim];
  parts.matte.push(
    wall(frame, 0.03, RED, [BOX], 0.03 - back),
    only(block(...frame, 0, 0.03, RED), 'left', 'right', 'up', 'down'),
    panel(x0, x1, y0, y1, back, 0xb4b0a4),
    // 滅火器：瓶身、瓶肩、黑色的瓶頸與把手。
    cylinder(0.21, 0.21, 1.2, x0 + 0.42, y0, -0.32, RED, low ? 7 : 14),
    cylinder(0.12, 0.21, 0.12, x0 + 0.42, y0 + 1.2, -0.32, RED, low ? 7 : 14),
    cylinder(0.09, 0.09, 0.1, x0 + 0.42, y0 + 1.32, -0.32, 0x1b1b1a, low ? 5 : 10),
    only(block(x0 + 0.31, x0 + 0.68, y0 + 1.42, y0 + 1.5, -0.37, -0.27, 0x1b1b1a), 'front', 'left', 'right', 'up', 'down'),
    // 水帶掛在架子上：一折一折的帆布。
    ...Array.from({ length: low ? 1 : 6 }, (_, fold) => {
      const [wide, x] = low ? [0.9, x0 + 0.92] : [0.11, x0 + 0.92 + 0.155 * fold];
      return only(block(x, x + wide, y0 + 0.35 + 0.05 * (fold % 2), y0 + 1.75, -0.45, -0.2, 0xb9ad8f), 'front', 'left', 'right', 'down');
    }),
    only(block(x0 + 0.86, x1 - 0.12, y0 + 1.75, y0 + 1.83, -0.47, -0.17, RED), 'front', 'up', 'left', 'right'),
  );
  if (!low) {
    // 立管上的角閥與手輪。
    parts.metal.push(cylinder(0.1, 0.1, 0.8, x1 - 0.55, y1 - 0.8, -0.35, RED, 10), pipe([[x1 - 0.55, y1 - 0.8, -0.35], [x1 - 0.95, y1 - 0.8, -0.35]], 0.09, 0xa58a45, 8), cylinder(0.2, 0.2, 0.05, 0, 0, 0, RED, 14).rotateX(Math.PI / 2).translate(x1 - 0.55, y1 - 0.62, -0.17));
  }
  parts.glass.push(panel(x0, x1, y0, y1, -0.03, 0xffffff));
}

/** 紙杯：白色的杯身、棕色的杯套、黑色的蓋子。 */
const paperCup = (x: number, y: number, z: number): BufferGeometry[] => [
  cylinder(0.15, 0.11, 0.42, x, y, z, 0xd9d5c9, 12),
  cylinder(0.147, 0.127, 0.2, x, y + 0.13, z, 0x8a6240, 12),
  cylinder(0.14, 0.16, 0.06, x, y + 0.42, z, 0x1b1a19, 12),
];

export function smallThings(parts: Parts, { detail }: BuildingOptions): void {
  const low = detail === 'low';
  conduit(parts, low);
  const bin = createParts();
  litterBin(bin, 33.2, -49, detail);
  addParts(parts, bin, (piece) => piece.translate(0, RISE, 0));
  if (!low) {
    standpipe(parts);
    wheelStops(parts);
    parts.matte.push(...paperCup(6.75, TOP, -9.4));
  }
}
