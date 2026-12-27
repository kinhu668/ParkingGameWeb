// 露營車：高頂的廂型車，側面一片大窗、捲起來的遮陽棚，車頂有太陽能板與通風口。
// 本地 X = 橫向、−Z = 前方；外框的底面（X × Z）要剛好等於 obstacleTypes.ts 的預設碰撞盒（7 × 20 英尺）。
import type { BufferGeometry } from 'three';
import { LENS, lampBoxes, wheelParts, type LampPair } from './deliveryVan';
import { assemble, box } from './partShapes';

// 警報時會亮的燈：頭燈、前方向燈、尾燈。
const LAMPS: readonly LampPair[] = [
  { w: 0.9, h: 0.8, x: 2.6, y: 2.7, z: -9.92, lens: LENS.head },
  { w: 0.5, h: 0.3, x: 2.6, y: 2.2, z: -9.92, lens: LENS.amber },
  { w: 0.45, h: 1.3, x: 3, y: 2.8, z: 9.92, lens: LENS.red },
];

export const createCampervanGeometry = (): BufferGeometry =>
  assemble([
    box(7, 6.9, 15.6, 0, 1.4, 2.2, 0xe9e6dc),
    box(6.6, 2.4, 4.4, 0, 1.4, -7.8, 0xe9e6dc),
    box(6, 2.6, 0.1, 0, 4.4, -5.7, 0x1c262e),
    ...[-1, 1].flatMap((side) => [...lampBoxes(LAMPS, side, false), ...wheelParts(1.2, 0.8, side * 2.9, -6.8), ...wheelParts(1.2, 0.8, side * 2.9, 5.4)]),
  ]);

/** 警報時會亮的燈：與車身幾何同一個本地座標（公尺），頂點顏色是亮起來的顏色。 */
export const createCampervanLampGeometry = (): BufferGeometry => assemble([-1, 1].flatMap((side) => lampBoxes(LAMPS, side, true)));
