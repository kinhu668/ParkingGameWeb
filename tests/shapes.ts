// 測試共用：點離碰撞外形多遠。
import type { GroundVector } from '../src/core/heading';

/** 點離一塊凸外形多遠；在裡面是 0。單位與傳進來的一樣。 */
export function distanceToShape({ x, z }: GroundVector, points: readonly GroundVector[]): number {
  let nearest = Infinity;
  let inside = true;
  points.forEach((from, index) => {
    const to = points[(index + 1) % points.length] ?? from;
    const [dx, dz] = [to.x - from.x, to.z - from.z];
    const length = dx * dx + dz * dz;
    const t = length === 0 ? 0 : Math.min(1, Math.max(0, ((x - from.x) * dx + (z - from.z) * dz) / length));
    nearest = Math.min(nearest, Math.hypot(x - from.x - t * dx, z - from.z - t * dz));
    // 頂點順時針：裡面在行進方向的右手邊。
    inside &&= (x - from.x) * dz - (z - from.z) * dx < 0;
  });
  return inside ? 0 : nearest;
}
