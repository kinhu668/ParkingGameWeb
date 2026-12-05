// 車庫入口的限高桿：兩根鋼立柱（clearance_post，會撞到）頂著一根橫樑，橫樑底下用鍊條吊著一根黃黑相間的橫桿。
// 橫桿的底面在樑底的高度（GARAGE_CONFIG.beamClearFt）；它只是佈景，車從下面過。
// 立柱：本地 X = 橫向、−Z = 前方，外框的底面要剛好等於 obstacleTypes.ts 的預設碰撞盒（0.8 × 0.8 ft）。
// 橫桿：本地 Z = 長向，中心在原點，橫桿的底面在 y = 0。
import type { BufferGeometry } from 'three';
import { GARAGE_CONFIG } from '../render/renderConfig';
import { assemble, box } from './partShapes';

const STEEL_YELLOW = 0xd9a81c;
const HAZARD_YELLOW = 0xe6b91e;
const HAZARD_BLACK = 0x1c1c1e;
const STEEL_DARK = 0x3a3d42;
const CHAIN = 0x8b9096;

/** 橫桿（黃黑相間的那一根）的粗細，與它上方橫樑的底面離橫桿底面多高（英尺）。 */
const BAR_FT = 0.4;
const HEADER_ABOVE_BAR_FT = 0.62;
const HEADER_FT = 0.36;

/** 立柱頂端的高度（英尺）：橫樑的頂面，比天花板低。 */
export const CLEARANCE_POST_TOP_FT = GARAGE_CONFIG.beamClearFt + HEADER_ABOVE_BAR_FT + HEADER_FT;

/** 限高桿立柱的幾何（公尺，底面在 y = 0，帶頂點顏色）。 */
export function createClearancePostGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [
    // 鎖在地坪上的底板（最寬的一塊，剛好 0.8 × 0.8 ft）與方管立柱。
    box(0.8, 0.08, 0.8, 0, 0, 0, STEEL_DARK),
    box(0.46, CLEARANCE_POST_TOP_FT - 0.08, 0.46, 0, 0.08, 0, STEEL_YELLOW),
  ];
  // 立柱下半段的黑色警示帶。
  for (const y of [0.6, 1.5, 2.4]) {
    parts.push(box(0.48, 0.45, 0.48, 0, y, 0, HAZARD_BLACK));
  }
  return assemble(parts);
}

/**
 * 兩根立柱之間的橫樑與吊在下面的橫桿（公尺，帶頂點顏色）。
 * @param spanFt 兩根立柱中心的距離（英尺）
 */
export function createClearanceBarGeometry(spanFt: number): BufferGeometry {
  const barFt = spanFt - 1.6;
  const parts: BufferGeometry[] = [
    // 橫樑：接在兩根立柱的頂端。
    box(0.4, HEADER_FT, spanFt + 0.46, 0, HEADER_ABOVE_BAR_FT, 0, STEEL_YELLOW),
  ];
  // 橫桿：黃黑相間，一段大約 0.8 ft，兩端都是黃的。
  const segments = 2 * Math.max(2, Math.round(barFt / 1.6)) + 1;
  const segmentFt = barFt / segments;
  for (let segment = 0; segment < segments; segment += 1) {
    const z = (segment + 0.5) * segmentFt - barFt / 2;
    parts.push(box(BAR_FT, BAR_FT, segmentFt, 0, 0, z, segment % 2 === 0 ? HAZARD_YELLOW : HAZARD_BLACK));
  }
  // 兩條鍊條。
  for (const end of [-1, 1]) {
    parts.push(box(0.06, HEADER_ABOVE_BAR_FT - BAR_FT, 0.06, 0, BAR_FT, end * (barFt / 2 - 0.5), CHAIN));
  }
  return assemble(parts);
}
