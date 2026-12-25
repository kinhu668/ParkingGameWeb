// 1-3 先出來的美式餐館，與它左邊的露台。
// 單位是英尺，最後整組換成公尺。本地座標：正面的外緣是 z = 0、朝 +Z（停車場）；x 往看的人的右手邊，原點在餐館的中點；y = 0 是店前走道的頂面。
import type { Group } from 'three';
import { signText } from '../level/environmentSigns';
import { block } from './partShapes';
import { assembleBuilding, createParts, signBoard, type BuildingOptions } from './storefrontKit';

const HALF_FT = 36;
const DEPTH_FT = 44;
const TOP_FT = 16;

export function createDiner({ detail, lampsLit }: BuildingOptions): Group {
  const parts = createParts();
  parts.steel.push(block(-HALF_FT, HALF_FT, 0, TOP_FT, -DEPTH_FT, -1, 0xcfd3d4));
  signBoard(
    parts,
    { text: signText('open_lot', 'PINWHEEL DINER'), x0: -16, x1: 16, y0: 11.5, y1: 15, z: -0.6, board: 0x8f1c1c, frame: 0xcfd3d4, color: 0xf4efe2, letterFt: 2, lamps: 0 },
    lampsLit,
    detail,
  );
  return assembleBuilding('diner', parts, {
    detail,
    lampsLit,
    blocks: [{ x0: -HALF_FT, x1: HALF_FT, front: 0, back: -DEPTH_FT, top: TOP_FT }],
  });
}
