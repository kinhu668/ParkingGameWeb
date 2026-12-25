// 1-2 餐車日北邊的三間店：麵館、書店、麵包店。
// 單位是英尺，最後整組換成公尺。本地座標：正面的外緣是 z = 0、朝 +Z（停車場）；x 往看的人的右手邊，原點在整排的中點；y = 0 是店前走道的頂面。
import type { Group } from 'three';
import { signText } from '../level/environmentSigns';
import { block } from './partShapes';
import { assembleBuilding, createParts, signBoard, type BuildingOptions } from './storefrontKit';

const DEPTH_FT = 42;
const NOODLES = { x0: -105, x1: -42, top: 19 } as const;
const BOOKS = { x0: -42, x1: 26, top: 22 } as const;
const BAKERY = { x0: 26, x1: 105, top: 18 } as const;

export function createPlazaRow({ detail, lampsLit }: BuildingOptions): Group {
  const parts = createParts();
  for (const [{ x0, x1, top }, color, name] of [
    [NOODLES, 0x3b332d, 'PAPER CRANE NOODLES'],
    [BOOKS, 0xcdbf9f, 'TIDEPOOL BOOKS'],
    [BAKERY, 0xe8cf8a, 'BUTTERCUP BAKERY'],
  ] as const) {
    parts.stucco.push(block(x0, x1, 0, top, -DEPTH_FT, -1, color));
    signBoard(
      parts,
      { text: signText('open_lot', name), x0: (x0 + x1) / 2 - 16, x1: (x0 + x1) / 2 + 16, y0: 12, y1: 15.5, z: -0.6, board: 0x2b2a28, frame: 0x7a6a56, color: 0xf4efe2, letterFt: 1.8, lamps: 0 },
      lampsLit,
      detail,
    );
  }
  return assembleBuilding('plaza', parts, {
    detail,
    lampsLit,
    blocks: [NOODLES, BOOKS, BAKERY].map(({ x0, x1, top }) => ({ x0, x1, front: 0, back: -DEPTH_FT, top })),
  });
}
