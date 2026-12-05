// 室內車庫的結構柱：方形水泥柱，從地坪頂到天花板（GARAGE_CONFIG.ceilingFt）。
// 戶外柱列的柱子（pillar.ts）連柱頭約 11 ft，比車庫的天花板還高，不能用在室內。
// 底座、柱身（模板接縫）、黃黑相間的警示漆、四個轉角的橡膠護角、頂端接天花板的托座。
// 本地 X = 橫向、−Z = 前方；外框的底面（X × Z）要剛好等於 obstacleTypes.ts 的預設碰撞盒（2 × 2 ft）。
import type { BufferGeometry } from 'three';
import { GARAGE_CONFIG } from '../render/renderConfig';
import { assemble, box } from './partShapes';

const CONCRETE = 0xb5b1a8;
const CONCRETE_DARK = 0x97938a;
const HAZARD_YELLOW = 0xe6b91e;
const HAZARD_BLACK = 0x1c1c1e;
const RUBBER = 0x242528;

/** 車庫柱的幾何（公尺，底面在 y = 0、頂面在天花板，帶頂點顏色）。 */
export function createGarageColumnGeometry(): BufferGeometry {
  const topFt = GARAGE_CONFIG.ceilingFt;
  const baseFt = 0.25;
  const capFt = 0.4;
  const parts: BufferGeometry[] = [
    // 底座（最寬的一塊，剛好 2 × 2 ft）、柱身、頂端的托座。
    box(2, baseFt, 2, 0, 0, 0, CONCRETE_DARK),
    box(1.76, topFt - baseFt - capFt, 1.76, 0, baseFt, 0, CONCRETE),
    box(2, capFt, 2, 0, topFt - capFt, 0, CONCRETE_DARK),
    // 模板接縫。
    box(1.78, 0.05, 1.78, 0, 5.6, 0, CONCRETE_DARK),
  ];
  // 警示漆：從底座到 3.45 ft，黃黑相間；最下面兩道被輪胎蹭得比較髒。
  const stripeFt = 0.4;
  for (let stripe = 0; stripe < 8; stripe += 1) {
    const yellow = stripe % 2 === 0;
    const color = yellow ? (stripe < 2 ? 0xb9962a : HAZARD_YELLOW) : HAZARD_BLACK;
    parts.push(box(1.8, stripeFt, 1.8, 0, baseFt + stripe * stripeFt, 0, color));
  }
  // 轉角的橡膠護角。
  for (const sideX of [-1, 1]) {
    for (const sideZ of [-1, 1]) {
      parts.push(box(0.24, 3.2, 0.24, sideX * 0.88, baseFt, sideZ * 0.88, RUBBER));
    }
  }
  return assemble(parts);
}
