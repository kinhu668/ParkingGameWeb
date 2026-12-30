// 東邊入口的木門架：兩根大木柱站在混凝土墩上，上面兩根大樑夾著柱子，中間掛著店名。單位是英尺。
import { createRng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { EAST, WEST } from './alleyKit';
import { grain, timber } from './backyardHouses';
import { FERN_GREEN, placed, shadeOf, type Look, type NurseryParts } from './nurseryKit';
import { bedding, FLOWERS, GREENS } from './nurseryPlants';
import { bar, block, only, rod } from './partShapes';
import { lettering } from './signLetters';
import type { BuildingBlock } from './storefrontKit';

/** 兩根柱子的中心；柱腳的花圃是停車場的路緣島。 */
const X = 58;
const POSTS_Z = [9, 29] as const;
/** 車道上方最低的地方（掛牌與斜撐的下緣）：柏油以上 14 ft，加州車輛的限高，送貨的大貨車開得進來。 */
const CLEAR = 13.5;
const BOARD = { low: CLEAR + 0.02, high: CLEAR + 2.3 };
const BEAM = { low: CLEAR + 2.4, high: CLEAR + 3.9 };
const [CEDAR, DARK] = [0x7a5638, 0x5d4029];
/** 擋鏡頭的只有大樑與掛牌，底下開得過去。 */
export const GATE_BLOCK: BuildingBlock = { x0: X - 1.2, x1: X + 1.2, front: POSTS_Z[1] + 2.8, back: POSTS_Z[0] - 2.8, base: CLEAR, top: BEAM.high + 0.5 };

export function gate(parts: NurseryParts, name: string, detail: VehicleDetail): void {
  const look: Look = { detail, rng: createRng(0x4a51) };
  const { rng } = look;
  const low = detail === 'low';
  for (const z of POSTS_Z) {
    parts.stone.push(only(block(X - 1.05, X + 1.05, -0.05, 1.7, z - 1.05, z + 1.05, 0x9c968a), 'front', 'back', 'left', 'right', 'up'));
    parts.stone.push(only(block(X - 1.2, X + 1.2, 1.7, 1.95, z - 1.2, z + 1.2, 0xaaa498), 'front', 'back', 'left', 'right', 'up', 'down'));
    // 柱子是四根 8×8 併起來的，中間留著縫。
    for (const dx of [-0.42, 0.42]) {
      for (const dz of [-0.42, 0.42]) {
        parts.wood.push(timber([X + dx - 0.38, X + dx + 0.38], [1.95, BEAM.high + 0.6 + 0.15 * rng()], [z + dz - 0.38, z + dz + 0.38], CEDAR, rng, 'front', 'back', 'left', 'right', 'up'));
      }
    }
    // 柱腳的鋼板與螺栓。
    for (const [y0, y1] of [[1.95, 2.9], [BEAM.low - 0.3, BEAM.low]] as const) {
      parts.trim.push(only(block(X - 0.86, X + 0.86, y0, y1, z - 0.86, z + 0.86, 0x2f3331), 'front', 'back', 'left', 'right', 'up', 'down'));
    }
    if (!low) {
      for (const side of [-1, 1]) {
        for (const [dx, y] of [[-0.45, 2.25], [0.45, 2.25], [-0.45, 2.65], [0.45, 2.65]] as const) {
          parts.trim.push(rod([X + dx, y, z + side * 0.84], [X + dx, y, z + side * 0.93], 0.06, 0.06, 0x8a8f8c, 6), rod([X + side * 0.84, y, z + dx], [X + side * 0.93, y, z + dx], 0.06, 0.06, 0x8a8f8c, 6));
        }
      }
    }
    // 往車道斜撐上去；最低的一角也在 CLEAR 以上。
    const toward = z < 19 ? 1 : -1;
    for (const dx of [-0.42, 0.42]) {
      parts.wood.push(grain(bar([X + dx, CLEAR + 0.2, z + toward * 0.6], [X + dx, BEAM.low + 0.2, z + toward * 3.6], 0.5, DARK), 0.7, rng));
    }
    // 島上的花；low 的葉團大，種小一號的才不會伸到車道上。
    const flowers = z < 19 ? FLOWERS.marigold : FLOWERS.petunia;
    const size = low ? 0.52 : 1;
    for (const [x0, x1, z0, z1] of [[X - 1.7, X + 1.7, z + 1.1, z + 1.75], [X - 1.7, X - 1.1, z - 1.6, z + 1.1], [X + 1.1, X + 1.7, z - 1.6, z + 1.1]] as const) {
      bedding(parts, [x0, x1], [z0, z1], 0, flowers, look, size);
    }
    bedding(parts, [X - 1.7, X + 1.7], [z - 1.75, z - 1.1], 0, GREENS.sage, look, size);
  }
  const [z0, z1] = [POSTS_Z[0] - 2.8, POSTS_Z[1] + 2.8];
  for (const dx of [-1.02, 1.02]) {
    // 轉九十度來做：木紋才會順著樑走。
    placed(parts, EAST, [X + dx, 0, 0], (side) => {
      side.wood.push(timber([-z1, -z0], [BEAM.low, BEAM.high], [-0.2, 0.2], CEDAR, rng));
    });
  }
  const count = low ? 5 : 12;
  for (let index = 0; index < count; index += 1) {
    const z = z0 + 0.6 + (index / (count - 1)) * (z1 - z0 - 1.2);
    parts.wood.push(timber([X - 2.3, X + 2.3], [BEAM.high, BEAM.high + 0.55], [z - 0.13, z + 0.13], shadeOf(DARK, rng, 0.1), rng));
  }
  // 掛牌：三塊寬板，上下兩道框；兩面都有字。
  const [from, to] = [11.7, 26.3];
  // 朝東的一面只有開進來的人看得到。
  for (const [turn, out, near] of [[EAST, 0.16, 'low'], [WEST, -0.16, detail]] as const) {
    placed(parts, turn, [X + out, 0, (from + to) / 2], (side) => {
      const half = (to - from) / 2;
      const planks = low ? 1 : 3;
      const tall = BOARD.high - BOARD.low;
      for (let plank = 0; plank < planks; plank += 1) {
        const y = BOARD.low + (plank / planks) * tall;
        side.wood.push(timber([-half, half], [y, y + tall / planks - 0.03], [-0.12, 0], 0xd3ccba, rng, 'front', 'up', 'down', 'left', 'right'));
      }
      side.letters.push(lettering(name, { x: 0, y: BOARD.low + 0.42, z: 0.01, height: 1.42, depth: 0.08, color: FERN_GREEN, tracking: 0.16 }, near));
      for (const y of [BOARD.low - 0.02, BOARD.high - 0.14]) {
        side.wood.push(timber([-half - 0.1, half + 0.1], [y, y + 0.16], [-0.05, 0.1], FERN_GREEN, rng, 'front', 'up', 'down', 'left', 'right'));
      }
    });
  }
  // 吊著牌子的鐵鏈。
  for (const z of [from + 1.2, to - 1.2]) {
    for (const dx of [-0.7, 0.7]) {
      parts.trim.push(rod([X + dx * 0.25, BOARD.high, z], [X + dx, BEAM.low + 0.4, z + 0.02], 0.045, 0.045, 0x3a3e3c, low ? 3 : 5, 0.02));
    }
  }
}
