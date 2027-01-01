// 皮卡的底下：輪拱的內襯、底板、大樑、前後軸、側踏板、排氣管。離地高，從旁邊看得到。
import type { Buckets, Point } from '../hero/bucket';
import type { HeroPart } from '../hero/finish';
import { deck, exhaustPipe } from '../hero/fittings';
import { circle, loft, pathOf, section, slab, sweep } from '../hero/parts';
import { SIDE_VIEW } from '../hero/surface';
import { ARCH_M, AXLE_M, WHEEL } from './pickupShape';
import type { StreetSkin } from './skin';

const FLOOR_Y = 0.474;
/** 內襯靠中線的那面牆。 */
const WELL_X = 0.6;
const BOARD = { fromZ: -1.14, toZ: 1.02, outX: 0.98, inX: 0.79, topY: 0.392 } as const;

/** 右半邊；cab、bed 是車室與貨斗的皮（內襯與底板的外緣貼著它們）。 */
export function buildPickupUnder(cab: StreetSkin, bed: StreetSkin, body: Buckets<HeroPart>): void {
  const [dark, trim, metal] = [body.of('dark'), body.of('trim'), body.of('smoke')];
  const { fine } = cab;
  const outer = (z: number, y: number): number => (z < 1.07 ? cab : bed).spot(SIDE_VIEW, z, y).x - 0.012;
  const low = Math.asin((FLOOR_Y - WHEEL.radiusM) / ARCH_M);
  const steps = fine ? 12 : 6;
  for (const axle of [-AXLE_M, AXLE_M]) {
    const rim = Array.from({ length: steps + 1 }, (_, i): readonly [number, number] => {
      const angle = low + ((Math.PI - 2 * low) * i) / steps;
      return [axle + ARCH_M * Math.cos(angle), WHEEL.radiusM + ARCH_M * Math.sin(angle)];
    });
    const inward = ([, y, z]: Point): Point => [0, WHEEL.radiusM - y, axle - z];
    loft(dark, [rim.map(([z, y]): Point => [outer(z, y), y, z]), rim.map(([z, y]): Point => [WELL_X, y, z])], inward);
    // 靠中線的牆兩面都要：只有背光的那一面會投影。
    for (const side of [1, -1]) {
      const x = WELL_X - (side < 0 ? 0.004 : 0);
      loft(dark, [rim.map(([z, y]): Point => [x, y, z]), rim.map(([z]): Point => [x, 0.36, z])], () => [side, 0, 0]);
    }
  }
  const reach = ARCH_M * Math.cos(low);
  const wide = (z: number): Point => [z, FLOOR_Y, outer(z, FLOOR_Y + 0.004) + 0.006];
  const slim = (z: number): Point => [z, FLOOR_Y, WELL_X];
  deck(dark, [
    [-2.66, FLOOR_Y, 0.5], [-2.45, FLOOR_Y, 0.84], [-2.25, FLOOR_Y, 0.88],
    slim(-AXLE_M - reach), slim(-AXLE_M + reach), wide(-AXLE_M + reach), wide(-0.6), wide(0.4), wide(0.9), [1.03, FLOOR_Y, 0.82], [1.11, FLOOR_Y, 0.9],
    wide(1.115), wide(AXLE_M - reach), slim(AXLE_M - reach), slim(AXLE_M + reach), [2.3, FLOOR_Y + 0.05, 0.9], [2.5, FLOOR_Y + 0.05, 0.9], [2.66, FLOOR_Y + 0.05, 0.84],
  ], 'down');
  // 下巴後面的護板：沒有它，太陽會從下巴與底板之間漏到影子上。
  deck(dark, [[-2.63, 0.33, 0.5], [-2.45, 0.33, 0.8], [-2.27, 0.345, 0.86], [-2.2, FLOOR_Y, 0.8]], 'down');

  // 大樑；後軸（差速器在中間）、前軸的下臂。
  const rail = slab(0.07, 0.13, 0.01, 0);
  sweep(trim, pathOf([[0.42, 0.36, -2.4], [0.42, 0.36, 2.5]], [0, 1, 0]), () => rail, true);
  const round = fine ? 12 : 6;
  const tube = [0.11, 0.11, 0.045, 0.045].map((r) => circle(r, round));
  sweep(metal, pathOf([[0, WHEEL.radiusM, AXLE_M], [0.09, WHEEL.radiusM, AXLE_M], [0.16, WHEEL.radiusM, AXLE_M], [0.72, WHEEL.radiusM, AXLE_M]], [0, 1, 0]), (i) => tube[i]!);
  sweep(metal, pathOf([[0.3, 0.33, -AXLE_M], [0.72, 0.3, -AXLE_M]], [0, 1, 0]), () => slab(0.16, 0.05, 0.01, 0));

  // 側踏板：頭尾往內收，踏面一條一條的止滑條，三根支架。
  const { fromZ, toZ, outX, inX, topY } = BOARD;
  const board = (out: number): ReturnType<typeof section> => section([[inX, topY - 0.05], [out - 0.02, topY - 0.05, 0.01], [out, topY - 0.032, 0.01], [out, topY - 0.01, 0.008], [out - 0.012, topY, 0.006], [inX, topY]], true, fine ? 2 : 0);
  const stations = [[fromZ, 0.9], [fromZ + 0.09, outX], [toZ - 0.09, outX], [toZ, 0.9]] as const;
  const shapes = stations.map(([, out]) => board(out));
  sweep(trim, pathOf(stations.map(([z]): Point => [0, 0, z]), [0, 1, 0]), (i) => shapes[i]!, true);
  for (const z of [-0.85, 0, 0.75]) {
    sweep(trim, pathOf([[0.45, 0.42, z], [0.82, topY - 0.03, z]], [0, 1, 0]), () => slab(0.06, 0.025, 0, 0));
  }
  if (fine) {
    for (let z = fromZ + 0.16; z < toZ - 0.14; z += 0.085) {
      trim.flat([inX + 0.03, topY + 0.004, z + 0.05], [outX - 0.03, topY + 0.004, z + 0.05], [outX - 0.03, topY + 0.004, z], [inX + 0.03, topY + 0.004, z]);
      body.of('dark').flat([inX + 0.03, topY + 0.002, z + 0.085], [outX - 0.03, topY + 0.002, z + 0.085], [outX - 0.03, topY + 0.002, z + 0.05], [inX + 0.03, topY + 0.002, z + 0.05]);
    }
  }
}

/** 排氣管只有右邊一根：從後輪後面斜著出來。 */
export function buildPickupExhaust(body: Buckets<HeroPart>, fine: boolean): void {
  exhaustPipe(body, [[0.5, 0.42, 1.95], [0.56, 0.415, 2.25], [0.68, 0.405, 2.5], [0.72, 0.4, 2.58]], 0.042, fine);
}
