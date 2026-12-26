// 木頭電線桿上的零件：礙子、變壓器、往上爬的鐵釘。後巷的桿子（alleyPoles.ts）與街上的（utilityPole.ts）共用。
// 單位是英尺。
import { BufferAttribute, type BufferGeometry, type Vector3 } from 'three';
import type { VehicleDetail } from '../render/quality';
import { turned } from './alleyKit';
import { bar, block, cable, only, shade } from './partShapes';

const PORCELAIN = 0x6d4a35;

/** 橫擔上直立的褐色瓷礙子；底在 y，高 0.68。 */
export function pinInsulator(x: number, y: number, z: number, detail: VehicleDetail): BufferGeometry {
  const low = detail === 'low';
  const outline = low ? ([[0.08, 0], [0.19, 0.38], [0.01, 0.68]] as const) : ([[0.04, 0], [0.04, 0.26], [0.17, 0.28], [0.19, 0.42], [0.1, 0.5], [0.12, 0.62], [0.01, 0.68]] as const);
  return turned(outline, x, y, z, PORCELAIN, low ? 5 : 8);
}

/** 低壓線的灰色小礙子；底在 y，高 0.36。 */
export function spoolInsulator(x: number, y: number, z: number, detail: VehicleDetail): BufferGeometry {
  const low = detail === 'low';
  return turned(low ? [[0.13, 0], [0.12, 0.34]] : [[0.03, 0], [0.13, 0.05], [0.13, 0.3], [0.01, 0.36]], x, y, z, 0xb8bcb4, low ? 5 : 8);
}

/** 一條電線，併進半透明的那一組（stains，不透明度是 1）：線太細，不算擋住車的東西，也不必投影。 */
export function wire(from: Vector3, to: Vector3, radius: number, sag: number, detail: VehicleDetail): BufferGeometry {
  const pieces = Math.round(Math.hypot(to.x - from.x, to.z - from.z) / (detail === 'low' ? 21 : 6));
  const piece = cable(from, to, radius, sag, Math.max(3, pieces));
  return piece.setAttribute('color', new BufferAttribute(new Float32Array(piece.getAttribute('position').count * 4).fill(1), 4));
}

/** 往上爬的鐵釘，釘在桿子的左邊（−1）或右邊。 */
export const climbingPeg = (side: number, y: number): BufferGeometry =>
  only(bar([side * 0.34, y, 0.06], [side * 0.86, y + 0.03, 0.06], 0.06, 0x5c5f5e), 'left', 'right', 'up', 'down', 'front', 'back');

/** 掛在桿子 +Z 側的變壓器：灰色的鐵桶（底在 y、中心在 z）、頂上兩個瓷套管、散熱片與鐵架。 */
export function transformerCan(x: number, y: number, z: number, detail: VehicleDetail): BufferGeometry[] {
  const low = detail === 'low';
  const gray = 0xa0a6a3;
  return [
    turned(low ? [[0.01, 0], [0.76, 0.08], [0.78, 2.86], [0.01, 3.12]] : [[0.01, 0], [0.72, 0.03], [0.76, 0.12], [0.76, 2.7], [0.82, 2.74], [0.82, 2.9], [0.3, 3.1], [0.01, 3.12]], x, y, z, gray, low ? 9 : 18),
    ...[-0.34, 0.34].map((dx) => turned(low ? [[0.13, 0], [0.12, 0.3], [0.03, 0.56]] : [[0.05, 0], [0.15, 0.06], [0.08, 0.16], [0.14, 0.24], [0.07, 0.34], [0.12, 0.42], [0.03, 0.56]], x + dx, y + 3, z, PORCELAIN, low ? 5 : 8)),
    ...[0.5, 2.2].map((up) => block(-0.3, 0.3, y + up, y + up + 0.24, 0.34, z - 0.6, 0x6b706e)),
    block(-0.24, 0.24, y + 1.1, y + 1.7, z + 0.74, z + 0.8, 0xd9d3c2),
    ...(low ? [] : [-1, 1].flatMap((side) => [-0.3, 0, 0.3].map((dz) => only(block(side > 0 ? 0.68 : -0.96, side > 0 ? 0.96 : -0.68, y + 0.5, y + 2.4, z + dz - 0.03, z + dz + 0.03, shade(gray, 0.85)), 'left', 'right', 'front', 'back', 'up', 'down')))),
  ];
}
