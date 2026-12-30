// 4-3 碼頭靠岸的那一頭：板面擱在混凝土橋台上，兩側的翼牆插進山壁，擋住背後填的碎石；東邊一道木樓梯從板面下到沙灘。
// 碼頭本身在 beachPier.ts。座標是關卡的英尺。
import { createRng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { plank } from './beachBluffToe';
import type { BeachParts } from './beachKit';
import { PIER, PIER_WOOD, pierRailing } from './beachPier';
import { block, only, shade, type Point } from './partShapes';
import { joint, panel, stain } from './storefrontKit';

type Ground = (x: number, z: number) => number;

const { x: X, half: HALF, deck: DECK, from: FROM, stair: GAP } = PIER;
/** 翼牆的內緣與外緣離中心線多遠、後端插到哪裡；牆頂跟欄杆一樣高。 */
const [INNER, OUTER, BACK] = [HALF + 0.25, HALF + 1.45, -28];
const TOP = DECK + 3.7;
const CONCRETE = 0xaaa396;

/** 橋台占掉的那一塊山壁：不種東西。 */
export const underAbutment = (x: number, z: number): boolean => Math.abs(x - X) < OUTER + 2 && z > BACK + 2 && z < FROM + 3;

export function pierEnd(parts: BeachParts, ground: Ground, detail: VehicleDetail): void {
  abutment(parts, detail);
  stair(parts, ground, detail);
}

/** 橋台：前面的橋座上一根墊木托著板面，背牆與兩片翼牆圍成ㄇ字形，裡面填碎石到牆頂。牆腳都埋在土裡。 */
function abutment(parts: BeachParts, detail: VehicleDetail): void {
  // 板面與背牆中間留一道伸縮縫。
  const [seat, face, rear] = [FROM + 1.2, FROM - 0.1, FROM - 1.3];
  const wings = [-1, 1].map((side) => [X + Math.min(side * INNER, side * OUTER), X + Math.max(side * INNER, side * OUTER)] as const);
  parts.stone.push(
    only(block(X - INNER, X + INNER, 5, DECK - 2, face, seat, CONCRETE), 'front', 'up'),
    only(block(X - INNER, X + INNER, DECK - 2, TOP, rear, face, shade(CONCRETE, 1.04)), 'front'),
    only(block(X - INNER, X + INNER, TOP, TOP + 0.35, rear - 0.15, face + 0.15, shade(CONCRETE, 1.1)), 'up', 'front', 'back'),
    ...wings.flatMap(([x0, x1]) => [
      only(block(x0, x1, 5, TOP, BACK, GAP[0], CONCRETE), 'front', 'left', 'right'),
      only(block(x0 - 0.15, x1 + 0.15, TOP, TOP + 0.35, BACK, GAP[0] + 0.15, shade(CONCRETE, 1.1)), 'up', 'front', 'left', 'right', 'down'),
    ]),
  );
  parts.gravel.push(only(block(X - INNER, X + INNER, TOP - 1.5, TOP - 0.5, BACK, rear, 0x8f7e63), 'up'));
  parts.wood.push(only(block(X - HALF, X + HALF, DECK - 2, DECK - 1, FROM, FROM + 0.8, shade(PIER_WOOD, 0.8)), 'front'));
  if (detail === 'high') {
    // 施工縫、洩水孔與流下來的水痕。
    parts.stone.push(...[-3.8, 3.8].map((dx) => joint(X + dx - 0.05, X + dx + 0.05, 5, DECK - 2, seat, CONCRETE)));
    for (const dx of [-7.6, 0, 7.6]) {
      parts.stone.push(panel(X + dx - 0.17, X + dx + 0.17, 12, 12.34, seat + 0.02, 0x2b2824));
      parts.stains.push(stain(X + dx, 1.4, 12, 3, 2.6, seat, 40 + dx));
    }
  }
}

/** 樓梯：一段幾階、踏板多深、中間的平台多長。每一階不到 7 in。 */
const [STEPS, TREAD, LANDING] = [15, 0.92, 4.4];

/** 樓梯：板面旁邊一塊平台，順著碼頭往海的方向下兩段，中間一個平台；最底下踩在一塊水泥板上。 */
function stair(parts: BeachParts, ground: Ground, detail: VehicleDetail): void {
  const rng = createRng(0x5e1f);
  const high = detail === 'high';
  const [x0, x1] = [X + OUTER + 0.3, X + OUTER + 4.7];
  const run = (STEPS - 1) * TREAD;
  const end = GAP[1] + 2 * run + LANDING;
  const foot = ground((x0 + x1) / 2, end) + 0.12;
  const rise = (DECK - foot) / (2 * STEPS);
  const wood = (a: Point, b: Point, size: readonly [number, number], tone = 1): void => {
    parts.wood.push(plank(a, b, size, shade(PIER_WOOD, tone), rng));
  };
  /** 平台：木板、兩道邊樑、從地裡站上來的柱子。 */
  const platform = (y: number, [left, right]: readonly [number, number], [near, far]: readonly [number, number], posts: readonly number[]): void => {
    const boards = high ? 5 : 1;
    const wide = (far - near) / boards;
    for (let board = 0; board < boards; board += 1) {
      const z = near + (board + 0.5) * wide;
      wood([left, y - 0.08, z], [right, y - 0.08, z], [wide - (high ? 0.05 : 0), 0.16], 1.12);
    }
    for (const z of [near + 0.15, far - 0.15]) {
      wood([left, y - 0.6, z], [right, y - 0.6, z], [0.25, 0.85], 0.85);
      for (const x of posts) {
        wood([x, ground(x, z) - 1, z], [x + 0.01, y - 0.2, z], [0.55, 0.55], 0.9);
      }
    }
  };
  platform(DECK, [X + HALF, x1], GAP, [x1 - 0.3]);
  for (const flight of [0, 1]) {
    const top = DECK - flight * STEPS * rise;
    const [near, far] = [GAP[1] + flight * (run + LANDING), GAP[1] + flight * (run + LANDING) + run];
    const last = top - (STEPS - 1) * rise;
    if (high) {
      for (let step = 1; step < STEPS; step += 1) {
        const z = near + (step - 0.5) * TREAD;
        wood([x0, top - step * rise - 0.08, z], [x1, top - step * rise - 0.08, z], [TREAD + 0.08, 0.16], 1.12);
      }
      for (const x of [x0 + 0.1, x1 - 0.1]) {
        wood([x, top - 0.6, near - 0.1], [x, last - rise - 0.5, far + 0.3], [0.22, 1], 0.85);
      }
    } else {
      wood([(x0 + x1) / 2, top - 0.75, near], [(x0 + x1) / 2, last - 0.75, far], [x1 - x0, 1.1]);
    }
    if (flight === 0) {
      platform(last - rise, [x0, x1], [far, far + LANDING], [x0 + 0.3, x1 - 0.3]);
    }
  }
  parts.stone.push(only(block(x0 - 0.4, x1 + 0.4, foot - 1.5, foot, end - 0.3, end + 2.7, CONCRETE), 'up', 'front', 'left', 'right'));

  // 欄杆：從翼牆的端頭接起，繞過平台往下走；靠碼頭的那一邊從板面的欄杆接下來。
  const line = (x: number): Point[] => {
    const middle = DECK - STEPS * rise;
    const [low, next] = [GAP[1] + run, GAP[1] + run + LANDING];
    return [[x, DECK, GAP[1]], [x, middle, low], [x, middle, next], [x, foot, end]];
  };
  const bars = high ? undefined : [1.9, 3.7];
  pierRailing(parts, [[X + OUTER + 0.35, DECK, GAP[0] + 0.2], [x1 - 0.1, DECK, GAP[0] + 0.2], ...line(x1 - 0.1)], detail, bars);
  pierRailing(parts, line(x0 + 0.1), detail, bars);
}
