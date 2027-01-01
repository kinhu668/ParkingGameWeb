// 小型跨界休旅車的車頂行李架（右邊的一根）：一條扁桿沿著車頂的弧線走，兩端慢慢低下去貼回車頂，中間一個腳座。
import type { Bucket, Point } from '../hero/bucket';
import { pathOf, slab, sweep } from '../hero/parts';

const RAIL_X_M = 0.535;
/** 桿頂離車頂多高、桿子多厚。 */
const PROUD_M = 0.04;
const BAR_M = 0.022;
/** 桿子的中點、半長、兩端低下去的那一段多長。 */
const RAIL = { midZM: 0.67, halfM: 0.9, bendM: 0.36 } as const;

/** on 是車頂上 (x, z) 的那一點。 */
export function roofRail(bucket: Bucket, on: (x: number, z: number) => Point, fine: boolean): void {
  const stations = fine ? [-1, -0.95, -0.9, -0.84, -0.77, -0.69, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.69, 0.77, 0.84, 0.9, 0.95, 1] : [-1, -0.84, -0.4, 0.4, 0.84, 1];
  const path = stations.map((share): Point => {
    const z = RAIL.midZM + RAIL.halfM * share;
    // 拋物線：端點整根埋在車頂裡，越往中間越平。
    const t = Math.min((RAIL.halfM * (1 - Math.abs(share))) / RAIL.bendM, 1);
    const sunkM = (PROUD_M + 0.004) * (1 - t) ** 2;
    return [RAIL_X_M, on(RAIL_X_M, z)[1] + PROUD_M - BAR_M - sunkM, z];
  });
  const shape = slab(0.03, BAR_M, 0.007, fine ? 2 : 0);
  sweep(bucket, pathOf(path, [0, 1, 0]), () => shape, true);
  if (fine) {
    const roofY = on(RAIL_X_M, RAIL.midZM)[1];
    const post = slab(0.07, 0.02, 0.006, 1);
    sweep(bucket, pathOf([[RAIL_X_M, roofY - 0.01, RAIL.midZM], [RAIL_X_M, roofY + PROUD_M - BAR_M + 0.005, RAIL.midZM]], [1, 0, 0]), () => post);
  }
}
