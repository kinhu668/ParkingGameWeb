// 「ひのでマート」店裡的人：櫃檯後的店員、站在雜誌架後面看白書的人、挑飯糰的客人。隔著玻璃看，只做大的形狀。
import type { BufferGeometry } from 'three';
import { patch } from './hinodeMartKit';
import { MAGAZINE, magazines } from './hinodeMartPrints';
import type { Room } from './hinodeMartRoom';
import { plain, turned } from './interiorKit';
import { block, only, rod, type Point } from './partShapes';

export interface Person {
  readonly top: number;
  readonly trousers: number;
  readonly skin: number;
  readonly hair: number;
  readonly longHair?: true;
  /** 身高的倍率；1 是 5 呎 8 吋。 */
  readonly tall: number;
  /** 頭往前低多少（弧度）。 */
  readonly nod: number;
  /** 左右兩隻手掌的位置：朝 +Z 站著，x 往觀眾的右手邊。 */
  readonly hands: readonly [Point, Point];
  /** 坐著：大腿往前、整個人低一截（腳底還是在地上）。 */
  readonly seated?: true;
}
/** 坐下來低多少。 */
const SEAT_DROP = 1.12;

/** 一個站著的人，先朝 +Z 做，再轉 turn、放到 (x, z)。 */
export function figure(room: Pick<Room, 'solid' | 'detail'>, x: number, z: number, turn: number, { top, trousers, skin, hair, longHair, tall, nod, hands, seated }: Person): void {
  const [sides, round] = room.detail === 'low' ? [5, 8] : [10, 20];
  const limb = (from: Point, to: Point, r0: number, r1: number, color: number): BufferGeometry => plain(rod(from, to, r0, r1, color, sides, 0.05));
  // 髖、膝蓋、腳踝。
  const joints = (side: number): readonly [Point, Point, Point] =>
    seated === true
      ? [[0.2 * side, 2.62, 0], [0.27 * side, 2.66, 1.3], [0.27 * side, SEAT_DROP + 0.2, 1.22]]
      : [[0.2 * side, 2.6, 0], [0.22 * side, 1.5, 0.05], [0.24 * side, 0.2, -0.02]];
  const body = [
    ...[-1, 1].flatMap((side) => {
      const [hip, knee, ankle] = joints(side);
      const [low, back] = [ankle[1] - 0.16, ankle[2] - 0.22];
      return [
        limb(hip, knee, 0.24, 0.18, trousers),
        limb(knee, ankle, 0.18, 0.13, trousers),
        plain(only(block(ankle[0] - 0.15, ankle[0] + 0.15, low, low + 0.22, back, back + 0.74, 0x2a2725), 'front', 'left', 'right', 'up')),
      ];
    }),
    ...hands.flatMap((hand, index) => {
      const side = index === 0 ? -1 : 1;
      const elbow: Point = [0.74 * side, 3.52, hand[2] * 0.25];
      return [
        limb([0.56 * side, 4.4, 0], elbow, 0.19, 0.15, top), limb(elbow, hand, 0.14, 0.09, top),
        limb(hand, [hand[0] * 0.96, hand[1] + 0.03, hand[2] + 0.18], 0.1, 0.07, skin),
      ];
    }),
    // 上身：腰、胸、肩，前後壓扁。
    turned([[0.45, 2.45], [0.46, 3], [0.42, 3.4], [0.5, 4], [0.56, 4.35], [0.48, 4.57], [0.2, 4.74]], 0, 0, top, round).scale(1.12, 1, 0.68),
  ];
  // 頭：脖子、臉、頭髮、眉眼與嘴；遠遠看才不會是一張白紙。
  const mark = (x0: number, x1: number, y0: number, y1: number, z: number, color: number): BufferGeometry => plain(only(block(x0, x1, y0, y1, 0.2, z, color), 'front'));
  const head = [
    turned([[0.15, 4.58], [0.14, 5]], 0, 0.02, skin, sides),
    turned([[0.05, 4.86], [0.19, 4.93], [0.27, 5.1], [0.3, 5.34], [0.24, 5.56], [0.02, 5.66]], 0, 0.05, skin, round).scale(0.94, 1, 1.06),
    // 後腦與兩側的頭髮往後挪，前面露出臉；再往後仰著蓋上頭頂與瀏海，額頭才露得出來。
    turned(longHair ? [[0.24, 4.5], [0.34, 4.8], [0.35, 5.2], [0.35, 5.5]] : [[0.27, 5.02], [0.33, 5.22], [0.34, 5.5]], 0, 0, hair, round).translate(0, 0, longHair ? -0.1 : -0.07),
    turned([[0.3, -0.05], [0.335, 0.03], [0.3, 0.2], [0.18, 0.31], [0.02, 0.35]], 0, 0.02, hair, round).scale(1, 1, 1.1).rotateX(-0.28).translate(0, 5.43, 0),
    ...[-0.11, 0.11].flatMap((eye) => [mark(eye - 0.035, eye + 0.035, 5.215, 5.262, 0.353, 0x2b1d17), mark(eye - 0.05, eye + 0.05, 5.315, 5.335, 0.36, hair)]),
    mark(-0.055, 0.055, 5.035, 5.055, 0.325, 0xb4655a),
  ].map((piece) => piece.translate(0, -4.8, 0).rotateX(nod).translate(0, 4.8, 0));
  const drop = seated === true ? -SEAT_DROP * tall : 0;
  room.solid.push(...[...body, ...head].map((piece) => piece.scale(tall, tall, tall).rotateY(turn).translate(x, drop, z)));
}

export function people(room: Room): void {
  // 店員：靛藍的制服，兩手放在收銀機上。
  figure(room, 18.15, -14, 0, { top: 0x2b3c86, trousers: 0x2a2c31, skin: 0xe6bd98, hair: 0x231a15, tall: 1, nod: 0.05, hands: [[-0.42, 3.55, 0.95], [0.42, 3.55, 0.95]] });
  // 看白書的人：雜誌架比他矮，從外面看得到頭、肩膀與翻開的雜誌。
  const [x, z] = [-7.5, -4.25];
  figure(room, x, z, 0.12, { top: 0x5c6a5a, trousers: 0x2f3338, skin: 0xe2b48c, hair: 0x1c1512, tall: 1.05, nod: 0.18, hands: [[-0.34, 4.05, 0.72], [0.34, 4.05, 0.72]] });
  for (const side of [-1, 1]) {
    const cover = side < 0 ? 3 : 9;
    const [inner, outer] = [[x + 0.02 * side, z + 0.98], [x + 0.56 * side, z + 0.8]] as const;
    const [left, right] = side < 0 ? [outer, inner] : [inner, outer];
    room.faces.push({
      size: [MAGAZINE.count * MAGAZINE.wide, MAGAZINE.high],
      shape: patch(
        [[left[0], 4.28, left[1]], [right[0], 4.28, right[1]], [right[0], 5.07, right[1] + 0.3], [left[0], 5.07, left[1] + 0.3]],
        [cover / MAGAZINE.count, (cover + 1) / MAGAZINE.count],
      ),
      paint: magazines,
      glow: 0.9,
      always: true,
      px: 96,
    });
  }
  // 挑飯糰的客人，背對著門。
  figure(
    room, 6.2, -19.9, Math.PI + 0.2,
    { top: 0xb9976c, trousers: 0x33405a, skin: 0xe8c3a0, hair: 0x3b261b, longHair: true, tall: 0.96, nod: 0.2, hands: [[-0.36, 3.4, 0.6], [0.5, 3.9, 0.95]] },
  );
}
