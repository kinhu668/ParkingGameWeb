// 皮卡的大後視鏡：直立的方盒子，前面是圓的。trim.ts 的後視鏡是橫的蛋形，拉高會凹凸不平，所以另外做。
import type { Buckets, Point } from '../hero/bucket';
import type { HeroPart } from '../hero/finish';
import { loft, pathOf, slab, sweep } from '../hero/parts';

const HALF_WIDE_M = 0.095;
const HALF_TALL_M = 0.118;
const CORNER_M = 0.042;
/** 鏡面那一側的 z、盒子的中心高度、支腳踩在門上的點。 */
const [BACK_Z, CENTRE_Y] = [-0.798, 1.352];
const FOOT: Point = [0.83, 1.222, -0.93];
/** 由後往前的斷面：[z 往前多少, 四邊往內縮多少]。 */
const SHELL = [[0, 0.003], [0.005, 0], [0.065, 0.001], [0.095, 0.009], [0.114, 0.026], [0.123, 0.052]] as const;

/** 右邊的；外端剛好在 outerX（車款表的寬度包含後視鏡）。 */
export function towMirror(body: Buckets<HeroPart>, outerX: number, fine: boolean): void {
  const cx = outerX - HALF_WIDE_M;
  const steps = fine ? 4 : 1;
  /** 四個圓角接成的一圈，往內縮 by。 */
  const ring = (by: number, z: number): Point[] => {
    const radius = Math.max(CORNER_M - by, 0.012);
    const points = Array.from({ length: 4 * (steps + 1) }, (_, i): Point => {
      const corner = Math.floor(i / (steps + 1));
      const angle = (Math.PI / 2) * (corner + (i % (steps + 1)) / steps);
      const sideX = corner === 0 || corner === 3 ? 1 : -1;
      const sideY = corner < 2 ? 1 : -1;
      return [cx + sideX * (HALF_WIDE_M - by - radius) + radius * Math.cos(angle), CENTRE_Y + sideY * (HALF_TALL_M - by - radius) + radius * Math.sin(angle), z];
    });
    return [...points, points[0]!];
  };
  const middle = (z: number): Point[] => Array.from({ length: 4 * (steps + 1) + 1 }, (): Point => [cx, CENTRE_Y, z]);
  const shell = fine ? SHELL : [SHELL[1], SHELL[3], SHELL[5]];
  const nose = BACK_Z - 0.127;
  loft(body.of('paint'), [...shell.map(([ahead, by]) => ring(by, BACK_Z - ahead)), middle(nose)], ([x, y, z]) => [x - cx, y - CENTRE_Y, z < BACK_Z - 0.1 ? -0.1 : 0]);
  // 鏡面外面一圈亮黑的框。
  for (const [part, by, behind] of [['gloss', 0.003, 0], ['smoke', 0.014, 0.0012]] as const) {
    loft(body.of(part), [ring(by, BACK_Z + behind), middle(BACK_Z + behind)], () => [0, 0, 1]);
  }
  const stem = slab(0.06, 0.03, 0.008, fine ? 2 : 0);
  const under = CENTRE_Y - HALF_TALL_M;
  sweep(body.of('gloss'), pathOf([FOOT, [cx - 0.03, under + 0.004, BACK_Z - 0.06], [cx + 0.02, under + 0.008, BACK_Z - 0.06]], [0, 1, 0]), () => stem, true);
}
