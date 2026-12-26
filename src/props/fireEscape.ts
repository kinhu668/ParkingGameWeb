// 磚牆上的鐵製防火梯（1-5 的後巷）：兩層平台、中間的斜梯、往下收起來的吊梯、翻過女兒牆的爬梯。
// 朝 +Z 做，牆面在 z = 0；單位是英尺。全部在 10 ft 以上。
import type { VehicleDetail } from '../render/quality';
import { arc, type AlleyParts } from './alleyKit';
import { bar, block, only, type Point } from './partShapes';
import { pipe } from './tubes';

const IRON = 0x4b4744;
const DARK = 0x37322f;
/** 平台離牆多近、多深。 */
const [GAP, DEPTH] = [0.15, 3.5];
const RAIL = 3.1;

type Span = readonly [number, number];

const beam = (parts: AlleyParts, from: Point, to: Point, thick: number, color = IRON): void => {
  parts.rust.push(only(bar(from, to, thick, color), 'left', 'right', 'up', 'down'));
};

/** 欄杆：上下兩道橫桿、柱子，與中間細的直桿。from、to 是腳下兩點（可以一高一低）。 */
export function railing(parts: AlleyParts, from: Point, to: Point, detail: VehicleDetail, pickets: boolean): void {
  const at = (t: number, up: number): Point => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + up, from[2] + (to[2] - from[2]) * t];
  const length = Math.hypot(to[0] - from[0], to[2] - from[2]);
  beam(parts, at(0, RAIL), at(1, RAIL), 0.11);
  beam(parts, at(0, RAIL * 0.52), at(1, RAIL * 0.52), 0.07);
  const posts = Math.max(1, Math.round(length / 3.4));
  for (let post = 0; post <= posts; post += 1) {
    beam(parts, at(post / posts, 0), at(post / posts, RAIL), 0.1);
  }
  if (pickets) {
    beam(parts, at(0, 0.28), at(1, 0.28), 0.06);
    const count = Math.round(length / (detail === 'low' ? 1.5 : 0.46));
    for (let index = 1; index < count; index += 1) {
      parts.rust.push(only(bar(at(index / count, 0.28), at(index / count, RAIL), 0.045, DARK), 'left', 'right', 'up', 'down'));
    }
  }
}

/** 平台：一條一條的扁鋼（看得穿）、外框、底下三角形的托架。 */
export function platform(parts: AlleyParts, [x0, x1]: Span, y: number, brackets: readonly number[], detail: VehicleDetail): void {
  const [z0, z1] = [GAP, GAP + DEPTH];
  const low = detail === 'low';
  const [count, half] = low ? [7, 0.13] : [15, 0.06];
  for (let index = 0; index < count; index += 1) {
    const z = z0 + 0.12 + ((DEPTH - 0.24) * index) / (count - 1);
    parts.rust.push(only(block(x0, x1, y - 0.07, y, z - half, z + half, IRON), 'up', 'down', ...(low ? [] : (['front'] as const))));
  }
  for (const z of [z0, z1]) {
    parts.rust.push(only(block(x0, x1, y - 0.34, y + 0.02, z - 0.04, z + 0.04, DARK), 'front', 'back', 'up', 'down'));
  }
  for (const x of [x0, x1]) {
    parts.rust.push(only(block(x - 0.04, x + 0.04, y - 0.34, y + 0.02, z0, z1, DARK), 'left', 'right', 'up', 'down'));
  }
  for (const x of brackets) {
    parts.rust.push(only(block(x - 0.05, x + 0.05, y - 0.32, y - 0.07, 0, z1, DARK), 'left', 'right', 'down'));
    beam(parts, [x, y - 0.3, z1 - 0.25], [x, y - 3, 0.05], 0.13, DARK);
    parts.rust.push(only(block(x - 0.12, x + 0.12, y - 3.35, y - 2.75, 0, 0.07, DARK), 'front', 'left', 'right', 'up', 'down'));
  }
}

/** 斜梯：兩根側板、一階一階的踏板、兩側的扶手。 */
export function stair(parts: AlleyParts, from: readonly [x: number, y: number], to: readonly [x: number, y: number], [z0, z1]: Span, detail: VehicleDetail): void {
  const steps = Math.round((to[1] - from[1]) / 0.76);
  const at = (t: number, up: number, z: number): Point => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + up, z];
  const lean = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const [middleX, middleY, length] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, Math.hypot(to[0] - from[0], to[1] - from[1])];
  for (const z of [z0, z1]) {
    parts.rust.push(only(block(-length / 2, length / 2, -0.34, 0.24, z - 0.035, z + 0.035, DARK), 'front', 'back', 'up', 'down').rotateZ(lean > Math.PI / 2 ? lean - Math.PI : lean).translate(middleX, middleY, 0));
    beam(parts, at(0, 2.9, z), at(1, 2.9, z), 0.09);
    beam(parts, at(0, 1.6, z), at(1, 1.6, z), 0.06);
    for (const t of [0, 0.5, 1]) {
      beam(parts, at(t, 0, z), at(t, 2.9, z), 0.08);
    }
  }
  for (let step = 1; step < steps; step += 1) {
    const [x, y] = at(step / steps, 0, 0);
    for (const dx of detail === 'low' ? [0] : [-0.2, 0, 0.2]) {
      const half = detail === 'low' ? 0.32 : 0.075;
      parts.rust.push(only(block(x + dx - half, x + dx + half, y - 0.03, y + 0.03, z0, z1, IRON), 'up', 'down', 'left', 'right'));
    }
  }
}

/** 直的爬梯：兩根邊柱與踏桿。 */
export function rungs(parts: AlleyParts, x: number, [y0, y1]: Span, z: number, wide: number, detail: VehicleDetail): void {
  for (const side of [-wide / 2, wide / 2]) {
    beam(parts, [x + side, y0, z], [x + side, y1, z], 0.09, DARK);
  }
  for (let y = y0 + 0.3; y < y1; y += detail === 'low' ? 1.6 : 0.95) {
    beam(parts, [x - wide / 2, y, z], [x + wide / 2, y, z], 0.06, DARK);
  }
}

/**
 * 整座防火梯。
 * @param lower 下層平台：左、右、高度
 * @param upper 上層平台：左、右、高度；斜梯從下層的右端往左上到這裡
 * @param roofY 女兒牆的頂：爬梯翻過去的地方
 */
export function fireEscape(parts: AlleyParts, lower: readonly [number, number, number], upper: readonly [number, number, number], roofY: number, detail: VehicleDetail): void {
  const [a0, a1, low] = lower;
  const [b0, b1, high] = upper;
  const front = GAP + DEPTH;
  platform(parts, [a0, a1], low, [a0 + 0.3, (a0 + a1) / 2, a1 - 0.3], detail);
  platform(parts, [b0, b1], high, [b0 + 0.3, b1 - 0.3], detail);
  // 下層：外側一整排，左端留給吊梯。
  railing(parts, [a0 + 2.1, low, front], [a1, low, front], detail, true);
  railing(parts, [a0, low, GAP], [a0, low, front], detail, true);
  railing(parts, [a1, low, GAP], [a1, low, front], detail, true);
  railing(parts, [b0, high, front], [b1, high, front], detail, true);
  railing(parts, [b0, high, GAP], [b0, high, front], detail, true);
  // 斜梯靠外側。
  stair(parts, [a1 - 1.1, low], [b1, high], [front - 2, front - 0.25], detail);
  // 收起來的吊梯：掛在平台左端的外側，用兩個滑軌夾著；配重在旁邊。
  const ladderX = a0 + 1.05;
  rungs(parts, ladderX, [low - 1.3, low + 7.4], front + 0.1, 1.5, detail);
  for (const side of [-0.95, 0.95]) {
    beam(parts, [ladderX + side, low, front], [ladderX + side, low + 4.2, front], 0.12);
  }
  beam(parts, [ladderX - 0.95, low + 4.2, front], [ladderX + 0.95, low + 4.2, front], 0.12);
  parts.rust.push(block(ladderX + 1.02, ladderX + 1.3, low + 0.7, low + 1.9, front - 0.12, front + 0.16, DARK));
  // 上層平台到屋頂的爬梯，上端彎過女兒牆。
  const climb = b0 + 1.1;
  rungs(parts, climb, [high, roofY + 0.4], 0.55, 1.4, detail);
  for (const side of [-0.7, 0.7]) {
    parts.rust.push(pipe([...arc(0, 0, 0, 1, 0, 180, detail === 'low' ? 3 : 6).map(([cos, sin]): Point => [climb + side, roofY + 0.4 + 2.4 * sin, -0.35 + 0.9 * cos]), [climb + side, roofY - 0.4, -1.25]], 0.05, DARK, detail === 'low' ? 3 : 5));
  }
}
