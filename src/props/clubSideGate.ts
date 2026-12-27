// 消防車道底的鐵門與兩旁的圍籬（clubSide.ts）：柵欄的，看得到後面卸貨的院子。平常用鍊子鎖著，消防隊開得了。
// 單位是英尺，用關卡的座標：朝南（+Z）的一面給玩家看，門面在 z = GATE_Z。
import { Vector3 } from 'three';
import type { VehicleDetail } from '../render/quality';
import { knob } from './clubFront';
import { DRIVE_EAST, fixed, GATE_Z, round, standing, WALK_Y, WALL_X, type SideParts, type Words } from './clubSideKit';
import { bar, block, only, rod, shade } from './partShapes';
import { chain } from './publicGarageKit';
import { lettering } from './signLetters';
import { panel, type BuildingBlock } from './storefrontKit';

const IRON = 0x343b39;
const RED = 0xa62b22;
const WHITE = 0xdad6ca;
/** 兩扇門的左右與上下；中間那條縫。 */
const LEAVES = [[0.8, 20], [20.2, 39.4]] as const;
const [LOW, HIGH] = [0.35, 8];
/** 東邊的圍籬從樹籬中間穿過去：柱子的位置。 */
const EAST_POSTS = [DRIVE_EAST + 0.4, 46, 51.8, 57.6] as const;
/** 跟車鏡頭不能跑到門後面去：車停在門前朝南的時候，不然會隔著牌子看車。 */
export const GATE_BLOCK: BuildingBlock = { x0: WALL_X, x1: EAST_POSTS[3], front: GATE_Z + 0.5, back: GATE_Z - 0.5, top: HIGH + 0.2 };

/** 一排直的柵欄條；low 疏一點。 */
function pickets(parts: SideParts, [x0, x1]: readonly [number, number], [y0, y1]: readonly [number, number], z: number, detail: VehicleDetail): void {
  const count = Math.round((x1 - x0) / (detail === 'low' ? 1.25 : 0.44));
  const half = 0.034;
  const sides = detail === 'low' ? (['front', 'back'] as const) : (['front', 'back', 'left', 'right'] as const);
  for (let index = 1; index < count; index += 1) {
    const x = x0 + ((x1 - x0) * index) / count;
    parts.trim.push(only(block(x - half, x + half, y0, y1, z - half, z + half, IRON), ...sides));
  }
}

/** 橫的方管。 */
const rail = (x0: number, x1: number, y: number, z: number, thick = 0.09): ReturnType<typeof block> =>
  only(block(x0, x1, y - thick, y + thick, z - 0.07, z + 0.07, IRON), 'front', 'back', 'up', 'down');

/** 立的方鋼管，頂上一片蓋子。 */
function post(parts: SideParts, x: number, base: number, top: number, half: number): void {
  const cap = half + 0.04;
  parts.trim.push(
    standing(x - half, x + half, base, top, GATE_Z - half, GATE_Z + half, IRON),
    standing(x - cap, x + cap, top, top + 0.06, GATE_Z - cap, GATE_Z + cap, shade(IRON, 1.2)),
  );
}

/** 一扇門：框、柵欄、防止下垂的斜拉桿、鉸鏈、自由端的輪子。hinge 是鉸鏈那一側。 */
function leaf(parts: SideParts, [x0, x1]: readonly [number, number], hinge: 1 | -1, detail: VehicleDetail): void {
  const [hung, free] = hinge === -1 ? [x0, x1] : [x1, x0];
  const wheel = free + hinge * 1.1;
  for (const x of [x0 + 0.1, (x0 + x1) / 2, x1 - 0.1]) {
    parts.trim.push(only(block(x - 0.1, x + 0.1, LOW, HIGH, GATE_Z - 0.1, GATE_Z + 0.1, IRON), 'front', 'back', 'left', 'right', 'up'));
  }
  parts.trim.push(rail(x0, x1, LOW + 0.1, GATE_Z), rail(x0, x1, 4, GATE_Z, 0.07), rail(x0, x1, HIGH - 0.1, GATE_Z));
  pickets(parts, [x0 + 0.1, (x0 + x1) / 2], [LOW + 0.1, HIGH - 0.1], GATE_Z, detail);
  pickets(parts, [(x0 + x1) / 2, x1 - 0.1], [LOW + 0.1, HIGH - 0.1], GATE_Z, detail);
  parts.metal.push(
    rod([hung - hinge * 0.2, HIGH - 0.3, GATE_Z + 0.13], [free + hinge * 0.25, LOW + 0.25, GATE_Z + 0.13], 0.035, 0.035, 0x6f7573, 5),
    ...[1.2, 6.9].map((y) => fixed(Math.min(hung, hung + hinge * 0.3), Math.max(hung, hung + hinge * 0.3), y, y + 0.42, GATE_Z - 0.12, GATE_Z + 0.14, 0x4b504e)),
    // 自由端底下的輪子與叉架；不能超出門的盒子。
    fixed(wheel - 0.13, wheel + 0.13, 0.3, 0.56, GATE_Z + 0.07, GATE_Z + 0.4, 0x4b504e),
  );
  parts.matte.push(knob(0, 0, -0.09, 0.09, 0.23, 0x1c1d1e, detail === 'low' ? 7 : 14).rotateY(Math.PI / 2).translate(wheel, 0.24, GATE_Z + 0.3));
}

/** 鎖：鍊子繞過兩扇門的邊框，掛一個鎖；往下插進地裡的門閂。 */
function lock(parts: SideParts, detail: VehicleDetail): void {
  const [x, y, z] = [20.1, 3.7, GATE_Z + 0.17];
  const [link, turns] = detail === 'low' ? [0.3, [0.1]] : [0.13, [0.1, -0.08]];
  parts.metal.push(
    ...turns.map((dy, turn) => chain(new Vector3(x - 0.34, y + dy, z + turn * 0.02), new Vector3(x + 0.34, y + dy, z + turn * 0.02), 0.05 + turn * 0.07, link, 0x64686a)),
    fixed(x - 0.1, x + 0.1, y - 0.62, y - 0.36, z, z + 0.11, 0xa3261f),
    ...[-0.06, 0.06].map((dx) => bar([x + dx, y - 0.38, z + 0.05], [x + dx * 0.8, y - 0.18, z + 0.05], 0.035, 0xb9bbb5)),
  );
  for (const side of [-1, 1]) {
    const bolt = x + side * 0.42;
    parts.metal.push(
      rod([bolt, 0.02, z], [bolt, 2.9, z], 0.045, 0.045, 0x7a7f7c, 6),
      bar([bolt, 2.86, z], [bolt + side * 0.4, 2.86, z], 0.08, 0x7a7f7c),
      ...[0.7, 2].map((y0) => fixed(bolt - 0.1, bolt + 0.1, y0, y0 + 0.16, z - 0.06, z + 0.06, 0x4b504e)),
    );
  }
}

/** 門上的牌子：兩行字，框一圈線；一塊白底紅字、一塊紅底白字，不是同一批做的。 */
function sign(parts: SideParts, x: number, y: number, [wide, high]: readonly [number, number], letter: number, lines: readonly string[], [board, ink]: readonly [number, number]): void {
  const z = GATE_Z + 0.2;
  parts.trim.push(
    only(block(x - wide / 2, x + wide / 2, y, y + high, z - 0.06, z, board), 'front', 'back', 'left', 'right', 'up', 'down'),
    ...[y + 0.07, y + high - 0.12].map((low) => panel(x - wide / 2 + 0.07, x + wide / 2 - 0.07, low, low + 0.05, z + 0.06, ink)),
    ...[x - wide / 2 + 0.07, x + wide / 2 - 0.12].map((left) => panel(left, left + 0.05, y + 0.07, y + high - 0.07, z + 0.06, ink)),
  );
  const gap = (high - lines.length * letter) / (lines.length + 1);
  for (const [index, line] of lines.entries()) {
    parts.trim.push(lettering(line, { x, y: y + high - (index + 1) * (gap + letter), z: z + 0.06, height: letter, depth: 0, color: ink }, 'low'));
  }
}

/** 一段圍籬：柱子、上下橫桿、柵欄。 */
function fence(parts: SideParts, xs: readonly number[], base: number, detail: VehicleDetail): void {
  for (const x of xs) {
    post(parts, x, base - 0.1, base + 7.9, 0.13);
  }
  for (const [index, x0] of xs.slice(0, -1).entries()) {
    const x1 = xs[index + 1] ?? x0;
    parts.trim.push(rail(x0, x1, base + 0.5, GATE_Z), rail(x0, x1, base + 7.4, GATE_Z));
    pickets(parts, [x0, x1], [base + 0.25, base + 7.75], GATE_Z, detail);
  }
}

/** 人行道上給人走的小門：鎖後面一片鐵板，手伸不過去。 */
function manGate(parts: SideParts): void {
  const [x0, x1, base] = [-6.2, -2.7, WALK_Y];
  parts.trim.push(
    ...[x0 + 0.24, x1 - 0.24].map((x) => only(block(x - 0.07, x + 0.07, base + 0.25, base + 7, GATE_Z - 0.02, GATE_Z + 0.12, IRON), 'front', 'left', 'right', 'back')),
    ...[base + 0.35, base + 3.6, base + 6.9].map((y) => rail(x0 + 0.24, x1 - 0.24, y, GATE_Z + 0.06)),
    only(block(x1 - 1.15, x1 - 0.25, base + 2.9, base + 4.4, GATE_Z + 0.1, GATE_Z + 0.13, 0x4a514f), 'front', 'back', 'left', 'right', 'up', 'down'),
  );
  parts.metal.push(
    knob(x1 - 0.5, base + 3.5, GATE_Z + 0.13, GATE_Z + 0.3, 0.11, 0xb3b5af, 8),
    fixed(x1 - 0.56, x1 - 0.44, base + 3.75, base + 3.95, GATE_Z + 0.13, GATE_Z + 0.16, 0xb3b5af),
  );
}

/** 鑰匙盒：立在人行道的矮柱上，裡面是這道門的鑰匙，只有消防隊打得開。 */
function keyBox(parts: SideParts): void {
  const [x, z] = [-1.15, GATE_Z + 1.5];
  parts.trim.push(
    standing(x - 0.13, x + 0.13, WALK_Y, WALK_Y + 4.6, z - 0.13, z + 0.13, IRON),
    standing(x - 0.3, x + 0.3, WALK_Y, WALK_Y + 0.05, z - 0.3, z + 0.3, 0x5b605d),
  );
  parts.metal.push(
    block(x - 0.24, x + 0.24, WALK_Y + 4.6, WALK_Y + 5.12, z - 0.2, z + 0.16, 0x2b2f30),
    fixed(x - 0.2, x + 0.2, WALK_Y + 4.65, WALK_Y + 5.07, z + 0.16, z + 0.2, 0x3a3f41),
    knob(x, WALK_Y + 4.86, z + 0.2, z + 0.24, 0.07, 0xb3b5af, 8),
    fixed(x - 0.2, x + 0.2, WALK_Y + 5, WALK_Y + 5.05, z + 0.2, z + 0.21, RED),
  );
}

/** 鐵門、兩旁的圍籬、牌子與鎖。 */
export function gate(parts: SideParts, words: Words, detail: VehicleDetail): void {
  post(parts, 0.36, 0, 8.9, 0.27);
  post(parts, DRIVE_EAST - 0.36, 0, 8.9, 0.27);
  leaf(parts, LEAVES[0], -1, detail);
  leaf(parts, LEAVES[1], 1, detail);
  lock(parts, detail);
  sign(parts, 10.4, 4.4, [4.6, 2], 0.56, [words.fireLane, words.keepClear], [WHITE, RED]);
  sign(parts, 29.8, 4.6, [3.3, 1.5], 0.4, [words.fireLane, words.keepClear], [RED, WHITE]);
  // 反光片釘在門框的立柱上。
  for (const x of [0.9, 10.4, 29.8, 39.3]) {
    parts.enamel.push(round(x, 1.55, GATE_Z + 0.16, 0.14, 0xc22a1e, detail === 'low' ? 6 : 12));
  }
  fence(parts, [WALL_X + 0.2, -6.2], WALK_Y, detail);
  fence(parts, [-2.7, -0.2], WALK_Y, detail);
  pickets(parts, [-6, -2.9], [WALK_Y + 0.35, WALK_Y + 6.9], GATE_Z + 0.06, detail);
  manGate(parts);
  keyBox(parts);
  fence(parts, EAST_POSTS, WALK_Y - 0.1, detail);
}
