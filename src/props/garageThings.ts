// 自己家車庫裡的東西（homeGarage.ts）：層架上的箱子與罐子、工具車、掛著工具的洞洞板、熱水器、腳踏車、衝浪板、梯子、園藝工具。
// 每一樣都朝 +Z 做：牆在 z = 0 後面、x 往看的人的右手邊、底在 y。單位是英尺。沒有品牌，標籤只有色塊。
import { CylinderGeometry, SphereGeometry, TorusGeometry, Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { arc, turned, type AlleyParts } from './alleyKit';
import { pick } from './interiorKit';
import { tinted } from './lotProps';
import { bar, block, only, rod, type Point } from './partShapes';
import { disc, panel, tube } from './storefrontKit';
import { pipe } from './tubes';
import { polygons, shade } from './victorianHouse';

type Span = readonly [number, number];

const STEEL = 0x9da2a4;
const DARK = 0x1d1e20;
const HANDLE_WOOD = 0xb08650;

/** 四面看得到的一塊（背面靠牆、底面壓在架子上）。 */
const lump = ([x0, x1]: Span, [y0, y1]: Span, [z0, z1]: Span, color: number): BufferGeometry =>
  only(block(x0, x1, y0, y1, z0, z1, color), 'front', 'left', 'right', 'up');

/** 塑膠收納箱：上寬下窄，兩道凸肋，蓋子扣住一圈。 */
export function tote(parts: AlleyParts, [x0, x1]: Span, y: number, height: number, [z0, z1]: Span, color: number, lid: number): void {
  const rim = y + height - 0.1;
  const at = (x: number, up: number, z: number): Vector3 => new Vector3(x, up, z);
  const [left, right, front] = [x0 + 0.09, x1 - 0.09, z1 - 0.08];
  parts.matte.push(
    polygons(
      [
        [at(left, y, front), at(right, y, front), at(x1, rim, z1), at(x0, rim, z1)],
        [at(right, y, front), at(right, y, z0), at(x1, rim, z0), at(x1, rim, z1)],
        [at(left, y, z0), at(left, y, front), at(x0, rim, z1), at(x0, rim, z0)],
      ],
      [color, shade(color, 0.92), shade(color, 0.92)],
    ),
    lump([x0 - 0.03, x1 + 0.03], [rim, rim + 0.1], [z0, z1 + 0.04], lid),
    lump([x0 + 0.12, x1 - 0.12], [rim + 0.1, rim + 0.14], [z0 + 0.1, z1 - 0.1], shade(lid, 1.08)),
    panel((x0 + x1) / 2 - 0.28, (x0 + x1) / 2 + 0.28, rim - 0.24, rim - 0.12, z1 + 0.005, shade(color, 0.6)),
    only(block(x0 - 0.01, x1 + 0.01, rim - 0.07, rim - 0.03, z0, z1 + 0.02, shade(color, 1.12)), 'front', 'left', 'right', 'down'),
  );
}

/** 紙箱：封箱膠帶、一張標籤。 */
export function carton(parts: AlleyParts, [x0, x1]: Span, y: number, height: number, [z0, z1]: Span, color: number, rng: Rng): void {
  const middle = (x0 + x1) / 2;
  const top = y + height;
  parts.matte.push(
    lump([x0, x1], [y, top], [z0, z1], color),
    panel(middle - 0.1, middle + 0.1, top - 0.32, top, z1 + 0.006, shade(color, 1.25)),
    only(block(middle - 0.1, middle + 0.1, top, top + 0.006, z0, z1, shade(color, 1.25)), 'up'),
  );
  if (rng() < 0.6) {
    const x = x0 + (x1 - x0) * (0.12 + 0.2 * rng());
    parts.matte.push(panel(x, x + 0.36, y + height * 0.25, y + height * 0.25 + 0.26, z1 + 0.007, 0xd9d5c8));
  }
}

/** 油漆罐：鐵皮、一圈標籤、蓋子上乾掉的漆與流下來的一道。 */
function paintCan(parts: AlleyParts, x: number, y: number, z: number, label: number, paint: number, sides: number): void {
  parts.trim.push(tube(0.27, 0.27, 0.62, x, y, z, 0xa9acab, sides), disc(0.27, x, y + 0.62, z, 0xb7bab8, sides), disc(0.2, x, y + 0.625, z, paint, sides));
  parts.matte.push(tube(0.275, 0.275, 0.42, x, y + 0.08, z, label, sides), panel(x - 0.13, x - 0.05, y + 0.16, y + 0.62, z + 0.272, paint));
}

/** 噴漆、煞車清潔劑這類的鋁罐：罐身、收起來的肩、蓋子。 */
function sprayCan(parts: AlleyParts, x: number, y: number, z: number, color: number, cap: number, sides: number): void {
  parts.matte.push(turned([[0.105, 0], [0.105, 0.5], [0.08, 0.55]], x, y, z, color, sides), turned([[0.085, 0.54], [0.085, 0.68], [0.01, 0.7]], x, y, z, cap, sides));
}

/** 機油、玻璃水的塑膠瓶：扁的瓶身、標籤、瓶口偏一邊。 */
function bottle(parts: AlleyParts, x: number, y: number, z: number, [wide, tall]: Span, color: number, label: number): void {
  const half = wide / 2;
  parts.matte.push(
    lump([x - half, x + half], [y, y + tall * 0.78], [z - 0.12, z + 0.12], color),
    lump([x - half * 0.2, x + half * 0.8], [y + tall * 0.78, y + tall * 0.9], [z - 0.08, z + 0.08], shade(color, 0.9)),
    lump([x + half * 0.05, x + half * 0.6], [y + tall * 0.9, y + tall], [z - 0.06, z + 0.06], 0x202123),
    panel(x - half * 0.85, x + half * 0.85, y + tall * 0.14, y + tall * 0.58, z + 0.126, label),
  );
}

/** 鐵製的工具箱：蓋子、提把、兩個扣。 */
function toolBox(parts: AlleyParts, [x0, x1]: Span, y: number, z: Span, color: number): void {
  const [middle, front] = [(x0 + x1) / 2, z[1]];
  parts.trim.push(
    lump([x0, x1], [y, y + 0.42], z, color),
    lump([x0 - 0.02, x1 + 0.02], [y + 0.43, y + 0.7], [z[0], front + 0.02], shade(color, 1.1)),
    ...[x0 + 0.3, x1 - 0.3].map((x) => lump([x - 0.07, x + 0.07], [y + 0.33, y + 0.55], [front, front + 0.05], STEEL)),
    pipe(arc(middle, 0, (z[0] + front) / 2, 0.3, 0, 180, 5).map(([x, up, pz]): Point => [x, y + 0.68 + up * 0.6, pz]), 0.035, DARK, 5),
  );
}

/** 塑膠桶，提把垂在前面。 */
function bucket(parts: AlleyParts, x: number, y: number, z: number, color: number, sides: number): void {
  parts.matte.push(
    turned([[0.42, 0], [0.49, 1.1], [0.53, 1.1], [0.53, 1.2]], x, y, z, color, sides),
    disc(0.5, x, y + 1.17, z, shade(color, 0.4), sides),
  );
  parts.trim.push(pipe(arc(x, 0, z + 0.1, 0.5, 180, 360, sides).map(([px, up, pz]): Point => [px, y + 1.05 + up, pz - up * 0.9]), 0.018, STEEL, 3));
}

/** 冰桶：藍色的箱身、白蓋子、扣環。 */
function cooler(parts: AlleyParts, [x0, x1]: Span, y: number, z: Span): void {
  parts.matte.push(
    lump([x0, x1], [y, y + 0.85], z, 0x2d5f93),
    lump([x0 - 0.03, x1 + 0.03], [y + 0.86, y + 1.08], [z[0], z[1] + 0.03], 0xd9d8d0),
    panel(x0 + 0.25, x1 - 0.25, y + 0.2, y + 0.62, z[1] + 0.006, 0xc9d2d8),
    lump([(x0 + x1) / 2 - 0.12, (x0 + x1) / 2 + 0.12], [y + 0.72, y + 0.95], [z[1], z[1] + 0.05], 0xd9d8d0),
  );
}

/** 角鋼的層架：四根柱子、五層板子與上面的東西。 */
export function shelving(parts: AlleyParts, [x0, x1]: Span, depth: number, detail: VehicleDetail, rng: Rng): void {
  const sides = detail === 'low' ? 6 : 12;
  const frame = 0x6c7276;
  const levels = [0.35, 1.95, 3.42, 4.78, 6.3] as const;
  for (const x of [x0, x1 - 0.1]) {
    for (const z of [0.02, depth - 0.1]) {
      parts.trim.push(only(block(x, x + 0.1, 0.04, 6.5, z, z + 0.1, frame), 'front', 'left', 'right'));
    }
  }
  for (const y of levels) {
    parts.matte.push(only(block(x0 + 0.02, x1 - 0.02, y - 0.05, y, 0, depth - 0.03, 0xa98a5e), 'up', 'down'));
    parts.trim.push(only(block(x0, x1, y - 0.13, y - 0.01, depth - 0.04, depth, frame), 'front', 'up', 'down'));
  }
  const back = 0.06;
  const [bottom, low, middle, high, top] = levels;
  // 最下面：兩個大收納箱、一個油漆桶。
  tote(parts, [x0 + 0.16, x0 + 1.5], bottom, 1.2, [back, depth - 0.08], 0x4d5458, 0x23507c);
  tote(parts, [x0 + 1.6, x0 + 2.8], bottom, 1.05, [back, depth - 0.1], 0xb9c0c2, 0x9c2f2a);
  bucket(parts, x1 - 0.56, bottom, depth - 0.6, 0xd8d3c4, sides);
  // 油漆、機油、玻璃水。
  for (const [index, [label, paint]] of ([[0xd6cfb8, 0x7f8f7a], [0x3f6b8c, 0xc9b98d], [0xc7c3b4, 0xa3492f], [0x8c8f4a, 0xd8d2bd]] as const).entries()) {
    paintCan(parts, x0 + 0.46 + index * 0.57, low, depth - 0.4 - 0.05 * rng(), label, paint, sides);
  }
  paintCan(parts, x0 + 0.74, low + 0.63, depth - 0.42, 0xbfb79c, 0x54707e, sides);
  bottle(parts, x0 + 2.62, low, depth - 0.3, [0.5, 0.95], 0x3b8c4a, 0xd8dcc8);
  for (const [index, color] of [0x2b2c2f, 0x2b2c2f, 0x8c2a22].entries()) {
    bottle(parts, x0 + 3.06 + index * 0.31, low, depth - 0.24 - 0.04 * index, [0.28, 0.72], color, index === 2 ? 0xd9c25a : 0xc9a23c);
  }
  // 紙箱、工具箱、一顆籃球。
  carton(parts, [x0 + 0.14, x0 + 1.32], middle, 0.98, [back, depth - 0.12], 0xa07b4e, rng);
  toolBox(parts, [x0 + 1.46, x0 + 2.86], middle, [back + 0.2, depth - 0.16], 0xa3271f);
  const ball: Point = [x1 - 0.52, middle + 0.39, depth - 0.52];
  parts.matte.push(tinted(new SphereGeometry(0.39, sides, Math.round(sides * 0.7)).translate(...ball), 0xb5602a));
  if (detail === 'high') {
    for (const turn of [0, Math.PI / 2]) {
      parts.matte.push(tinted(new TorusGeometry(0.39, 0.012, 3, 18).rotateY(turn + 0.5).translate(...ball), 0x2a1a12));
    }
  }
  // 一排噴漆罐、咖啡罐、一疊抹布、收音機。
  for (let index = 0; index < 6; index += 1) {
    const color = pick(rng, [0x1f3f66, 0xb7332a, 0x2f6f4a, 0xd0b23a, 0x3a3b3d, 0xc9c6bb], 0x3a3b3d);
    sprayCan(parts, x0 + 0.3 + index * 0.235, high, depth - 0.24 - 0.12 * (index % 2), color, pick(rng, [0x1c1c1d, 0xc93b2c, 0xd9d6ca, 0x2b5b8f], 0x1c1c1d), sides);
  }
  parts.matte.push(
    turned([[0.23, 0], [0.23, 0.55]], x0 + 1.95, high, depth - 0.4, 0x7a2f22, sides),
    disc(0.23, x0 + 1.95, high + 0.55, depth - 0.4, 0x8d8064, sides),
    ...[0x8fa3b0, 0xc3b9a2, 0xa8543f].map((color, index) => lump([x0 + 2.28 + 0.02 * index, x0 + 2.94 - 0.03 * index], [high + index * 0.09, high + index * 0.09 + 0.08], [0.3, depth - 0.14 - 0.03 * index], color)),
    lump([x1 - 0.92, x1 - 0.14], [high, high + 0.62], [depth - 0.62, depth - 0.2], 0x26282b),
    panel(x1 - 0.72, x1 - 0.34, high + 0.36, high + 0.52, depth - 0.194, 0xb7c0a8),
  );
  parts.trim.push(
    ...[x1 - 0.75, x1 - 0.31].map((x) => tinted(new CylinderGeometry(0.13, 0.13, 0.02, sides).rotateX(Math.PI / 2).translate(x, high + 0.17, depth - 0.19), 0x55595c)),
    rod([x1 - 0.2, high + 0.6, depth - 0.5], [x1 - 0.02, high + 1.3, depth - 0.7], 0.014, 0.01, STEEL, 3),
  );
  // 頂上：冰桶、一箱節日的裝飾、捲起來的睡袋。
  cooler(parts, [x0 + 0.12, x0 + 1.66], top, [0.04, depth - 0.12]);
  tote(parts, [x0 + 1.9, x1 - 0.12], top, 0.92, [0.04, depth - 0.08], 0x7d2320, 0x2d5a38);
  const roll = (radius: number, wide: number, x: number, color: number, open: boolean): BufferGeometry =>
    tinted(new CylinderGeometry(radius, radius, wide, sides, 1, open).rotateZ(Math.PI / 2).translate(x, top + 1.24, depth - 0.52), color);
  parts.matte.push(roll(0.3, 1.5, x1 - 1.05, 0x3d5a3c, false), roll(0.306, 0.07, x1 - 1.45, DARK, true), roll(0.306, 0.07, x1 - 0.62, DARK, true));
}

/** 兩截的工具車：下面有輪子，每一層抽屜一條鋁的拉手；上面擺著膠帶、蠟罐與一把扳手。 */
export function toolChest(parts: AlleyParts, [x0, x1]: Span, depth: number, detail: VehicleDetail): void {
  const red = 0xa2231d;
  const front = depth - 0.03;
  const drawers = (low: number, heights: readonly number[], inset: number): void => {
    let y = low;
    for (const height of heights) {
      parts.trim.push(
        lump([x0 + inset, x1 - inset], [y + 0.02, y + height - 0.02], [front - 0.1, front], shade(red, 1.06)),
        lump([x0 + inset + 0.05, x1 - inset - 0.05], [y + height - 0.11, y + height - 0.03], [front, front + 0.03], 0xb9bdbe),
      );
      y += height;
    }
  };
  parts.trim.push(lump([x0, x1], [0.42, 3.25], [0.05, front - 0.03], shade(red, 0.62)), lump([x0 + 0.08, x1 - 0.08], [3.3, 4.55], [0.1, front - 0.05], shade(red, 0.62)));
  drawers(0.5, detail === 'low' ? [0.9, 0.9, 0.9] : [0.78, 0.62, 0.48, 0.42, 0.4], 0.06);
  drawers(3.34, detail === 'low' ? [0.55, 0.55] : [0.42, 0.34, 0.34], 0.14);
  parts.matte.push(lump([x0 - 0.02, x1 + 0.02], [3.25, 3.31], [0.03, front + 0.02], 0x26282a));
  for (const x of [x0 + 0.22, x1 - 0.22]) {
    parts.matte.push(tinted(new CylinderGeometry(0.18, 0.18, 0.12, 8).rotateZ(Math.PI / 2).translate(x, 0.22, front - 0.16), DARK));
    parts.trim.push(lump([x - 0.12, x + 0.12], [0.34, 0.44], [front - 0.3, front - 0.02], STEEL));
  }
  const lid = 4.56;
  parts.trim.push(
    lump([x0 + 0.06, x1 - 0.06], [lid, lid + 0.06], [0.08, front - 0.03], shade(red, 1.1)),
    only(bar([x0 + 0.5, lid + 0.09, depth - 0.4], [x0 + 1.15, lid + 0.09, depth - 0.3], 0.06, STEEL), 'up', 'left', 'right', 'front'),
  );
  parts.matte.push(
    turned([[0.19, 0], [0.19, 0.14]], x1 - 0.62, lid + 0.06, depth - 0.42, 0x7d8285, 10),
    disc(0.19, x1 - 0.62, lid + 0.2, depth - 0.42, 0x8d9295, 10),
    disc(0.1, x1 - 0.62, lid + 0.205, depth - 0.42, 0x2a2a29, 8),
    lump([x1 - 1.55, x1 - 1.05], [lid + 0.06, lid + 0.5], [0.2, 0.65], 0x2a4f3a),
  );
}

/** 洞洞板與掛在上面的工具：扳手一支比一支短，槌子、鋸子、鉗子、起子、捲尺。 */
export function pegboard(parts: AlleyParts, [x0, x1]: Span, [y0, y1]: Span, detail: VehicleDetail, rng: Rng): void {
  const out = 0.07;
  const low = detail === 'low';
  const frame = 0x7c5a36;
  parts.matte.push(only(block(x0, x1, y0, y1, -0.15, 0, 0xb18d60), 'front', 'left', 'right', 'up', 'down'));
  for (const [a, b, c, d] of [[x0, x1, y0 - 0.08, y0], [x0, x1, y1, y1 + 0.08], [x0 - 0.08, x0, y0 - 0.08, y1 + 0.08], [x1, x1 + 0.08, y0 - 0.08, y1 + 0.08]] as const) {
    parts.trim.push(only(block(a, b, c, d, -0.15, 0.03, frame), 'front', 'up', 'down', 'left', 'right'));
  }
  if (!low) {
    // 一排一排的洞：遠看是淡淡的點。
    const holes: Vector3[][] = [];
    for (let y = y0 + 0.17; y < y1 - 0.08; y += 0.25) {
      for (let x = x0 + 0.17; x < x1 - 0.08; x += 0.25) {
        holes.push([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u = 0, v = 0]) => new Vector3(x + u * 0.016, y + v * 0.016, 0.004)));
      }
    }
    parts.matte.push(polygons(holes, 0x3a2a18));
  }
  const steel = (from: Point, to: Point, thick: number, color = STEEL): void => {
    parts.trim.push(only(bar(from, to, thick, color), 'left', 'right', 'up', 'down'));
  };
  const grip = (x: number, from: number, to: number, radius: number, color: number): void => {
    parts.matte.push(rod([x, from, out], [x, to, out], radius * 0.9, radius, color, low ? 5 : 8));
  };
  const [wide, tall] = [x1 - x0, y1 - y0];
  // 左邊：一排扳手。
  for (let index = 0; index < 6; index += 1) {
    const x = x0 + 0.3 + index * 0.2;
    const top = y1 - 0.28;
    const foot = top - 0.95 + index * 0.1;
    steel([x, top, out], [x, foot, out], 0.055);
    if (!low) {
      const jaw = [[-0.075, -0.08], [0.075, -0.08], [0.05, 0.06], [-0.05, 0.06]] as const;
      parts.trim.push(tinted(new TorusGeometry(0.06, 0.022, 4, 8).translate(x, top + 0.02, out), STEEL), polygons([jaw.map(([dx, dy]) => new Vector3(x + dx, foot + dy, out))], STEEL));
    }
  }
  // 中間：兩把槌子、一把鋸子。
  for (const [x, length, color] of [[x0 + wide * 0.42, 1.05, HANDLE_WOOD], [x0 + wide * 0.53, 0.95, 0x2b4f7c]] as const) {
    const top = y1 - 0.4;
    grip(x, top - length, top, 0.045, color);
    parts.trim.push(block(x - 0.24, x + 0.13, top, top + 0.11, out - 0.06, out + 0.06, 0x585d60), block(x + 0.13, x + 0.22, top - 0.02, top + 0.13, out - 0.07, out + 0.07, 0x6a6f72));
  }
  const saw = [[0, 0], [1.55, 0.2], [1.55, 0.36], [0, 0.5]] as const;
  const [sawX, sawY] = [x0 + 0.62, y0 + tall * 0.17];
  parts.trim.push(polygons([saw.map(([x, y]) => new Vector3(sawX + x, sawY + y, out))], 0xb4b9ba));
  parts.matte.push(only(block(sawX - 0.42, sawX + 0.02, sawY - 0.08, sawY + 0.52, 0, out + 0.05, 0x8a5a30), 'front', 'left', 'right', 'up', 'down'), panel(sawX - 0.3, sawX - 0.12, sawY + 0.1, sawY + 0.36, out + 0.053, 0x5a3c20));
  // 右邊：一排起子插在條上，下面兩把鉗子、捲尺。
  const rack = y0 + tall * 0.66;
  parts.trim.push(only(block(x1 - wide * 0.36, x1 - 0.2, rack, rack + 0.05, 0, 0.14, 0x3a3d40), 'front', 'up', 'down', 'left', 'right'));
  for (let index = 0; index < 5; index += 1) {
    const x = x1 - wide * 0.36 + 0.12 + index * ((wide * 0.36 - 0.44) / 4);
    grip(x, rack + 0.05, rack + 0.4, 0.05, pick(rng, [0xc3342a, 0xd0a92e, 0x2b5b8f, 0x1f1f20], 0xc3342a));
    steel([x, rack, out], [x, rack - 0.3 - 0.06 * (index % 3), out], 0.028);
  }
  for (const [index, color] of [0xb7302a, 0x2a5a8a].entries()) {
    const x = x1 - wide * 0.31 + index * 0.42;
    const y = y0 + tall * 0.14;
    for (const side of [-1, 1]) {
      parts.matte.push(only(bar([x + side * 0.02, y + 0.42, out], [x + side * 0.1, y, out], 0.055, color), 'left', 'right', 'up', 'down', 'front'));
    }
    steel([x - 0.02, y + 0.42, out], [x + 0.01, y + 0.62, out], 0.08);
  }
  parts.matte.push(lump([x1 - 0.55, x1 - 0.26], [y0 + 0.24, y0 + 0.52], [0, 0.13], 0xd3aa25), panel(x1 - 0.48, x1 - 0.33, y0 + 0.31, y0 + 0.45, 0.134, DARK));
}

/** 熱水器：白鐵皮的桶子、兩條防震的鐵帶、控制盒、銅管與往屋頂的排氣管。 */
export function waterHeater(parts: AlleyParts, x: number, z: number, top: number, detail: VehicleDetail): void {
  const sides = detail === 'low' ? 10 : 20;
  const radius = 0.58;
  parts.trim.push(
    turned([[radius, 0], [radius, 4.55], [radius * 0.92, 4.68], [0.05, 4.72]], x, 0.25, z, 0xc6c7c1, sides),
    ...[1.6, 3.9].map((y) => tube(radius + 0.015, radius + 0.015, 0.12, x, y, z, 0x7f8586, sides)),
    tube(radius + 0.01, radius + 0.01, 0.5, x, 0.35, z, 0x9a9b95, sides),
    lump([x - 0.22, x + 0.22], [0.75, 1.35], [z + radius - 0.06, z + radius + 0.08], 0x37393b),
    tube(0.14, 0.14, top - 5.2, x, 5.2, z, 0xb3b7b6, sides / 2),
    tube(0.13, 0.3, 0.24, x, 4.96, z, 0xb3b7b6, sides / 2),
    ...[-0.3, 0.3].map((dx) => pipe([[x + dx, 4.85, z], [x + dx, top - 1.2 + dx, z], [x + dx, top - 1.2 + dx, z - 0.55]], 0.035, 0xa8653a, 5)),
  );
  parts.matte.push(panel(x - 0.2, x + 0.26, 2.2, 3.3, z + radius + 0.02, 0xd9d6c8), panel(x - 0.16, x + 0.22, 2.95, 3.22, z + radius + 0.024, 0xc7a032));
  parts.slab.push(lump([x - 0.62, x + 0.62], [0.04, 0.25], [z - 0.56, z + 0.62], 0x9a958a));
}

/** 嵌在立柱之間的滅火器：紅色的瓶身、黑色的把手與軟管、白色的標籤。中心在 (x, z)，底在 y。 */
export function extinguisher(parts: AlleyParts, x: number, y: number, z: number, detail: VehicleDetail): void {
  const sides = detail === 'low' ? 7 : 14;
  const red = 0xa3241c;
  parts.trim.push(
    turned([[0.17, 0], [0.18, 0.05], [0.18, 1.02], [0.12, 1.17], [0.05, 1.22], [0.05, 1.3]], x, y, z, red, sides),
    only(block(x - 0.16, x + 0.12, y + 1.3, y + 1.36, z - 0.04, z + 0.04, DARK), 'front', 'left', 'right', 'up', 'down'),
    only(block(x - 0.2, x + 0.1, y + 1.42, y + 1.47, z - 0.04, z + 0.04, DARK), 'front', 'left', 'right', 'up', 'down'),
    pipe([[x + 0.1, y + 1.3, z], [x + 0.24, y + 1.2, z], [x + 0.25, y + 0.5, z]], 0.032, DARK, detail === 'low' ? 4 : 6),
  );
  parts.matte.push(panel(x - 0.11, x + 0.11, y + 0.42, y + 0.82, z + 0.186, 0xcfcbbd));
}

/** 掛在牆上的腳踏車：車架是圓管，輪子中心在 y，前輪在右邊；整台在 z 前後 0.3 ft 裡。 */
export function bicycle(parts: AlleyParts, x: number, y: number, z: number, color: number, detail: VehicleDetail): void {
  const low = detail === 'low';
  const sides = low ? 3 : 7;
  const radius = 1.1;
  const at = (dx: number, dy: number, dz = 0): Point => [x + dx, y + dy, z + dz];
  const [rear, front, crank, seat, head] = [[-1.72, 0], [1.72, 0], [-0.25, -0.18], [-0.62, 1.35], [1.18, 1.38]] as const;
  const tubes = (list: readonly (readonly Point[])[], thick: number, tone: number): void => {
    parts.trim.push(...list.map((points) => pipe(points, thick, tone, sides)));
  };
  tubes([[at(...seat), at(...head)], [at(...head), at(...crank)], [at(...seat), at(...crank)]], 0.052, color);
  tubes([[at(seat[0] + 0.04, 1.2), at(...rear)], [at(...crank), at(...rear)], [at(head[0] - 0.05, 1.62), at(head[0] + 0.12, 1.02), at(front[0] - 0.1, 0.35), at(...front)]], 0.036, shade(color, 0.92));
  // 坐墊、龍頭、把手（轉成順著牆）。
  tubes([[at(seat[0] - 0.02, 1.35), at(seat[0] - 0.12, 1.72)], [at(head[0] - 0.05, 1.6), at(head[0] + 0.22, 1.74)]], 0.034, STEEL);
  tubes([[at(head[0] - 0.35, 1.98, 0.04), at(head[0] + 0.05, 1.78, 0.04), at(head[0] + 0.4, 1.78, 0.04), at(head[0] + 0.78, 1.62, 0.04)]], 0.038, 0x2a2b2d);
  parts.matte.push(only(block(x + seat[0] - 0.67, x + seat[0] + 0.28, y + 1.72, y + 1.84, z - 0.14, z + 0.14, DARK), 'up', 'down', 'front', 'left', 'right'));
  for (const [dx, dy] of [rear, front]) {
    parts.matte.push(tinted(new TorusGeometry(radius, 0.062, low ? 3 : 6, low ? 13 : 30).translate(x + dx, y + dy, z), 0x17181a));
    parts.trim.push(
      tinted(new TorusGeometry(radius - 0.085, 0.03, low ? 2 : 4, low ? 13 : 30).translate(x + dx, y + dy, z), 0xa6abad),
      tinted(new CylinderGeometry(0.06, 0.06, 0.32, low ? 5 : 8).rotateX(Math.PI / 2).translate(x + dx, y + dy, z), STEEL),
    );
    const spokes = low ? 4 : 14;
    for (let index = 0; index < spokes; index += 1) {
      const angle = (index / spokes) * Math.PI;
      const [cos, sin] = [Math.cos(angle) * (radius - 0.09), Math.sin(angle) * (radius - 0.09)];
      parts.trim.push(only(bar(at(dx - cos, dy - sin), at(dx + cos, dy + sin), 0.014, 0x8d9294), 'left', 'right', 'up', 'down'));
    }
  }
  // 大盤、鏈條、曲柄與踏板。
  parts.trim.push(
    tinted(new TorusGeometry(0.27, 0.03, 3, low ? 8 : 16).translate(...at(...crank, 0.13)), 0x6d7274),
    tinted(new CylinderGeometry(0.1, 0.1, 0.2, low ? 5 : 8).rotateX(Math.PI / 2).translate(...at(...crank, 0.05)), 0x55595b),
  );
  for (const side of [1, -1]) {
    const [px, py] = [crank[0] + side * 0.42, crank[1] - side * 0.36];
    parts.trim.push(
      only(bar(at(crank[0], crank[1] + side * 0.27, 0.12), at(rear[0], side * 0.1, 0.1), 0.026, 0x3a3a38), 'left', 'right', 'up', 'down'),
      only(bar(at(...crank, side * 0.13), at(px, py, side * 0.13), 0.06, 0x7a7f81), 'left', 'right', 'up', 'down'),
    );
    parts.matte.push(only(bar(at(px - 0.15, py, side * 0.19), at(px + 0.15, py, side * 0.19), 0.1, DARK), 'left', 'right', 'up', 'down', 'front', 'back'));
  }
  // 包著橡膠的鐵勾勾住上管。
  for (const dx of [-0.25, 0.8]) {
    parts.trim.push(pipe([at(dx, 1.22, -0.35), at(dx, 1.3, 0.02), at(dx, 1.46, 0.1)], 0.03, 0x8a2a22, sides));
  }
}

/** 橫掛的衝浪板：尖鼻子在左邊，兩條色帶與中間的木條；(x, y) 是中心，前後各 0.09 ft。 */
export function surfboard(parts: AlleyParts, x: number, y: number, z: number, length: number, detail: VehicleDetail): void {
  const steps = detail === 'low' ? 8 : 20;
  // 外形：沿著長的位置（0 = 鼻子）→ 半寬。
  const half = (t: number): number => 0.86 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.02)) ** 0.62;
  const front = z + 0.09;
  const faces: Vector3[][] = [];
  const paints: number[] = [];
  const at = (t: number, side: number, inset: number, out: number): Vector3 => new Vector3(x + (t - 0.5) * length, y + side * half(t) * inset, out);
  for (let step = 0; step < steps; step += 1) {
    const [a, b] = [step / steps, (step + 1) / steps];
    const paint = (a > 0.16 && a < 0.24) || (a > 0.7 && a < 0.76) ? 0xc4602c : a > 0.24 && a < 0.7 ? 0xe2d9c0 : 0x2e7c7a;
    faces.push([at(a, -1, 0.82, front), at(b, -1, 0.82, front), at(b, 1, 0.82, front), at(a, 1, 0.82, front)]);
    paints.push(paint);
    for (const side of [1, -1]) {
      const rail = [at(a, side, 0.82, front), at(b, side, 0.82, front), at(b, side, 1, z), at(a, side, 1, z)];
      faces.push(side > 0 ? rail : rail.reverse());
      paints.push(shade(paint, 0.86));
    }
  }
  parts.enamel.push(polygons(faces, paints), only(block(x - length * 0.47, x + length * 0.49, y - 0.025, y + 0.025, front, front + 0.004, 0x8a6238), 'front'));
  for (const dx of [-length * 0.24, length * 0.26]) {
    parts.matte.push(only(block(x + dx - 0.09, x + dx + 0.09, y - 1.02, y - 0.84, z - 0.2, front, 0x9a7a50), 'front', 'left', 'right', 'up', 'down'));
  }
}

/** 橫掛的鋁梯：上下兩根邊柱、一格一格的踏桿。 */
export function ladder(parts: AlleyParts, [x0, x1]: Span, y: number, z: number, detail: VehicleDetail): void {
  const color = 0xb7bcbc;
  for (const side of [0, 1.25]) {
    parts.metal.push(only(block(x0, x1, y + side, y + side + 0.24, z - 0.05, z + 0.05, color), 'front', 'left', 'right', 'up', 'down'));
  }
  for (let x = x0 + 0.5; x < x1 - 0.2; x += detail === 'low' ? 2 : 1) {
    parts.metal.push(only(block(x - 0.05, x + 0.05, y + 0.24, y + 1.25, z - 0.05, z + 0.04, shade(color, 0.94)), 'front', 'left', 'right'));
  }
  for (const x of [x0 + 0.06, x1 - 0.3]) {
    parts.matte.push(only(block(x, x + 0.22, y - 0.02, y + 1.52, z - 0.06, z + 0.06, 0x2a4f86), 'front', 'left', 'right'));
  }
}

/** 掛在牆上的園藝工具：鏟子、掃把、釘耙、落葉耙。 */
export function gardenTools(parts: AlleyParts, x: number, z: number, detail: VehicleDetail): void {
  const teeth = detail === 'low' ? 6 : 12;
  const iron = 0x4a4f51;
  const shaft = (dx: number, low: number, high: number, color: number): void => {
    parts.matte.push(rod([x + dx, low, z], [x + dx + 0.03, high, z], 0.045, 0.045, color, detail === 'low' ? 4 : 7));
  };
  // 鏟子：柄在下、鏟面在上。
  shaft(0, 1.1, 5.6, HANDLE_WOOD);
  const blade = [[-0.1, 0], [0.1, 0], [0.33, 0.12], [0.33, 0.6], [0.17, 0.92], [0.02, 1.02], [-0.13, 0.92], [-0.29, 0.6], [-0.29, 0.12]] as const;
  parts.trim.push(polygons([blade.map(([dx, dy]) => new Vector3(x + 0.02 + dx, 5.5 + dy, z + 0.05))], 0x5b6163), tube(0.05, 0.05, 0.5, x + 0.03, 5.15, z, iron, 5));
  // 掃把：寬的刷頭。
  shaft(0.95, 1.5, 6.4, 0x3a7a4a);
  parts.matte.push(block(x + 0.55, x + 1.35, 1.35, 1.55, z - 0.08, z + 0.05, 0x8c6a3e), only(block(x + 0.57, x + 1.33, 0.95, 1.35, z - 0.07, z + 0.04, 0x2c2a27), 'front', 'left', 'right', 'down'));
  // 釘耙與落葉耙。
  shaft(1.95, 1, 5.75, HANDLE_WOOD);
  parts.trim.push(only(block(x + 1.45, x + 2.5, 5.75, 5.85, z - 0.03, z + 0.05, iron), 'front', 'up', 'down', 'left', 'right'));
  shaft(3, 1.4, 5.2, 0xb39158);
  for (let tooth = 0; tooth <= teeth; tooth += 1) {
    const at = tooth / teeth;
    parts.trim.push(only(block(x + 1.455 + at, x + 1.485 + at, 5.85, 6.12, z, z + 0.04, iron), 'front', 'left', 'right', 'up'));
    parts.matte.push(only(bar([x + 3.03, 5.1, z + 0.02], [x + 3.03 + (at - 0.5) * 1.6, 6.5 - Math.abs(at - 0.5) * 0.35, z + 0.03], 0.035, 0x2f6b3c), 'front', 'left', 'right', 'up', 'down'));
  }
}

/** 掛在釘子上的一圈延長線。 */
export function cordCoil(parts: AlleyParts, x: number, y: number, z: number, color: number, detail: VehicleDetail): void {
  const low = detail === 'low';
  for (const [index, radius] of (low ? [0.42] : [0.38, 0.45, 0.41]).entries()) {
    const loop = new TorusGeometry(radius, low ? 0.07 : 0.032, low ? 4 : 5, low ? 10 : 20).scale(0.82, 1.08, 1);
    parts.matte.push(tinted(loop.translate(x + 0.02 * index, y - 0.03 * index, z + 0.035 * index), shade(color, 1 - 0.08 * index)));
  }
  parts.matte.push(only(block(x - 0.06, x + 0.06, y + 0.3, y + 0.52, z - 0.06, z + 0.1, DARK), 'front', 'left', 'right'));
}

/** 立在地上的吸塵器：黑桶、黃的頭、繞在前面的軟管。 */
export function shopVac(parts: AlleyParts, x: number, z: number, detail: VehicleDetail): void {
  const sides = detail === 'low' ? 8 : 14;
  parts.matte.push(
    turned([[0.42, 0.25], [0.46, 1.15]], x, 0, z, 0x2c2e31, sides),
    turned([[0.5, 1.15], [0.5, 1.32], [0.36, 1.62], [0.02, 1.68]], x, 0, z, 0xb8862a, sides),
    pipe([[x - 0.05, 1.3, z + 0.42], [x - 0.42, 1.2, z + 0.42], [x - 0.5, 0.7, z + 0.35], [x - 0.1, 0.35, z + 0.5], [x + 0.36, 0.45, z + 0.42]], 0.07, 0x1f2022, detail === 'low' ? 4 : 7),
    ...[-0.36, 0.36].map((dx) => block(x + dx - 0.09, x + dx + 0.09, 0.05, 0.26, z + 0.2, z + 0.4, DARK)),
  );
  parts.trim.push(pipe(arc(x, 1.62, z, 0.2, 0, 180, 4), 0.035, DARK, 5));
}
