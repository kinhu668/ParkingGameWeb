// 全尺寸休旅車才有的幾樣：車頂的行李架、門下面的側踏板、下巴的背面。都只做右半邊。
import type { Bucket, Point } from '../hero/bucket';
import type { SurfaceLine } from '../hero/panels';
import { loft, pathOf, section, sweep } from '../hero/parts';

/** 行李架：貼著車頂的一條低矮的桿，兩頭斜下來，中間離開車頂。 */
export function roofRail(bucket: Bucket, on: (x: number, z: number, byM?: number) => Point, fine: boolean): void {
  const all = [[-0.02, -0.005], [0.06, 0.03], [0.2, 0.052], [0.7, 0.056], [1.3, 0.058], [1.85, 0.056], [2.0, 0.05], [2.1, 0.02], [2.13, -0.005]] as const;
  const stations = fine ? all : all.filter((_, i) => i % 2 === 0);
  const path = pathOf(stations.map(([z, up]) => on(0.635, z, up)), [0, 1, 0]);
  const bar = section([[-0.019, -0.03, 0.006], [0.019, -0.03, 0.006], [0.015, 0.004, 0.008], [-0.015, 0.004, 0.008]], true, fine ? 2 : 0);
  sweep(bucket, path, () => bar, true);
  if (!fine) {
    return;
  }
  // 腳：前後兩個長的，中間一個。
  for (const [from, to] of [[0.02, 0.3], [0.98, 1.14], [1.82, 2.1]] as const) {
    const foot = section([[-0.016, -0.02], [0.016, -0.02], [0.014, 0.035], [-0.014, 0.035]], true, 0);
    sweep(bucket, pathOf([on(0.635, from), on(0.635, (from + to) / 2), on(0.635, to)], [0, 1, 0]), () => foot);
  }
}

/** 側踏板：前後輪拱之間一長條，外緣圓、上面微微往外低，兩頭往裡收。 */
export function runningBoard(bucket: Bucket, fine: boolean): void {
  const board = section([[-0.075, 0, 0.01], [-0.06, -0.05, 0.01], [0.055, -0.05, 0.015], [0.078, -0.02, 0.018], [0.07, 0.006, 0.01], [0.055, 0.002, 0.004]], true, fine ? 2 : 0);
  const path: readonly Point[] = [[0.9, 0.43, -0.96], [0.945, 0.43, -0.88], [0.945, 0.43, 0], [0.945, 0.43, 0.88], [0.9, 0.43, 0.96]];
  sweep(bucket, pathOf(path, [0, 1, 0]), () => board, true);
}

/** 下巴比底板低：從它的下緣往後往上接到底板。影子只畫背光的那一面，少了這面，迎面的太陽會照進車底。 */
export function chinBack(bucket: Bucket, line: SurfaceLine, floorYM: number): void {
  const row = (byM: number, yM?: number): Point[] => line.map(({ x, y, z, nx, nz }) => [Math.max(x - nx * byM, 0), yM ?? y, z - nz * byM]);
  loft(bucket, [row(0.001), row(0.04, floorYM + 0.004)], () => [0, 0, 1]);
}
