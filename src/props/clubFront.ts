// 1-4 推車地獄的會員制量販店：只有正面這一段。
// 單位是英尺，最後整組換成公尺。本地座標：正面的外緣是 z = 0、朝 +Z（停車場）；x 往看的人的右手邊，原點在正面的中點；y = 0 是店前走道的頂面。
import type { Group } from 'three';
import { signText } from '../level/environmentSigns';
import { block } from './partShapes';
import { assembleBuilding, createParts, signBoard, type BuildingOptions } from './storefrontKit';

const HALF_FT = 68;
const DEPTH_FT = 80;
const TOP_FT = 30;

export function createClubFront({ detail, lampsLit }: BuildingOptions): Group {
  const parts = createParts();
  parts.stucco.push(block(-HALF_FT, HALF_FT, 0, TOP_FT, -DEPTH_FT, -1, 0xcfc9ba));
  signBoard(
    parts,
    { text: signText('warehouse_club', 'BULKWORTH WHOLESALE CLUB'), x0: -8, x1: 66, y0: 20, y1: 27, z: -0.6, board: 0x12706c, frame: 0xe8822a, color: 0xf6efdc, letterFt: 3.6, lamps: 0 },
    lampsLit,
    detail,
  );
  return assembleBuilding('club', parts, {
    detail,
    lampsLit,
    blocks: [{ x0: -HALF_FT, x1: HALF_FT, front: 0, back: -DEPTH_FT, top: TOP_FT }],
  });
}
