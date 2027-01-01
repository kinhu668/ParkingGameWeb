// 路邊車共用的小東西：門把、後視鏡、鯊魚鰭、輪拱內襯與車底。都只做右半邊（鰭在中線上，除外）。
import type { Bucket, Buckets, Point } from '../hero/bucket';
import type { HeroPart } from '../hero/finish';
import { deck, FLOOR_Y_M, wheelWell } from '../hero/fittings';
import { loft, pathOf, pod, slab, sweep } from '../hero/parts';
import type { SurfaceLine } from '../hero/panels';
import { SIDE_VIEW, softMax, type Field } from '../hero/surface';
import type { StreetSkin } from './skin';

/** 門把：兩頭落在門板上，中間離開 2.5 公分，手指從凹槽伸進去。from、to 是 [z, 高度]。 */
export function doorHandle(skin: StreetSkin, bucket: Bucket, from: readonly [number, number], to: readonly [number, number]): void {
  const stations = skin.fine ? ([[0, -0.004], [0.06, 0.012], [0.2, 0.022], [0.5, 0.025], [0.8, 0.022], [0.94, 0.012], [1, -0.004]] as const) : ([[0, 0], [0.2, 0.02], [0.8, 0.02], [1, 0]] as const);
  const path = stations.map(([t, proud]): Point => {
    const p = skin.spot(SIDE_VIEW, from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t);
    return [p.x + p.nx * proud, p.y + p.ny * proud, p.z + p.nz * proud];
  });
  const bars = [0.02, 0.027, 0.03, 0.03, 0.03, 0.027, 0.02].map((tall) => slab(tall, 0.011, 0.0045, skin.fine ? 2 : 0));
  sweep(bucket, pathOf(path, [1, 0, 0]), (i) => bars[i]!, true);
}

/** 後視鏡：殼的中心與半寬、支腳從車身的哪裡長出來。 */
export interface StreetMirror {
  readonly at: Point;
  readonly half: Point;
  readonly foot: Point;
}

/** 後視鏡（右邊的）：烤漆的殼、亮黑的支腳、朝後的鏡面。殼的外端剛好在 at.x + half.x。 */
export function doorMirror(skin: StreetSkin, body: Buckets<HeroPart>, { at, half, foot }: StreetMirror): void {
  const [cx, cy, cz] = at;
  const [hx, hy, hz] = half;
  const field: Field = (x, y, z) => {
    const out = (x - cx) / hx;
    const sides = softMax(Math.abs(x - cx) - hx, Math.abs(y - cy) - hy * (1 - 0.1 * out), 0.045);
    return softMax(softMax(sides, cz - z - hz + 0.016 * out + 0.02 * out * out, 0.06), z - cz - hz, 0.012);
  };
  pod(body.of('paint'), field, at, cz + hz - 0.004, skin.fine ? 24 : 8, skin.fine ? [0.8, 0.94, 1, 1.12, 1.3, 1.5, 1.75, 2] : [0.85, 1, 1.4, 2]);
  // 鏡面沉在殼的後緣裡。
  const rim = skin.fine ? 20 : 8;
  const ring = (share: number, z: number): Point[] => Array.from({ length: rim + 1 }, (_, i) => {
    const [cos, sin] = [Math.cos((2 * Math.PI * i) / rim), Math.sin((2 * Math.PI * i) / rim)];
    const round = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.55;
    return [cx + share * (hx - 0.012) * round(cos), cy + share * (hy - 0.011) * round(sin), z];
  });
  const back = cz + hz;
  loft(body.of('gloss'), [ring(1.06, back + 0.0004), ring(1, back + 0.0008), ring(0, back + 0.0008)], () => [0, 0, 1]);
  loft(body.of('smoke'), [ring(0.94, back + 0.0014), ring(0, back + 0.0014)], () => [0, 0, 1]);
  const stem = slab(0.05, 0.02, 0.008, skin.fine ? 2 : 0);
  sweep(body.of('gloss'), pathOf([foot, [cx - 0.45 * hx, cy - hy - 0.008, cz], [cx + 0.1 * hx, cy - hy - 0.004, cz]], [0, 1, 0]), () => stem, true);
}

/** 鯊魚鰭天線：車頂中線上，z 是底座前端，top 是鰭尖的高度。 */
export function sharkFin(bucket: Bucket, fine: boolean, baseYM: (zM: number) => number, zM: number, lengthM: number, topYM: number): void {
  const count = fine ? 12 : 6;
  const rise = topYM - baseYM(zM + lengthM);
  const rows = (fine ? [0, 0.12, 0.45, 0.8, 1] : [0, 1]).map((up) => {
    const front = zM + 0.8 * lengthM * up ** 0.8;
    const back = zM + lengthM - 0.02 * lengthM * up;
    const wide = 0.03 * (1 - up) ** 1.6 + 0.004;
    return Array.from({ length: count + 1 }, (_, i): Point => {
      const angle = (2 * Math.PI * i) / count;
      const z = (front + back) / 2 - ((back - front) / 2) * Math.cos(angle);
      return [wide * Math.sin(angle) * (1 - 0.3 * Math.cos(angle)), up === 0 ? baseYM(z) - 0.004 : topYM - rise * (1 - up), z];
    });
  });
  loft(bucket, rows, ([x, , z]) => [x, 0.2, 0.2 * (z - zM - 0.6 * lengthM)]);
}

/** 保險桿、門檻下緣到車底之間的一道黑牆：往內斜 reachM 到底板下面，底板的邊是折線也不漏光。 */
export function hem(bucket: Bucket, line: SurfaceLine, reachM = 0.035): void {
  const row = (byM: number, yM?: number): Point[] => line.map(({ x, y, z, nx, nz }) => [Math.max(x - nx * byM, 0), yM ?? y + 0.01, z - nz * byM]);
  loft(bucket, [row(0.004), row(reachM, FLOOR_Y_M - 0.002)], ([x, , z]) => [x, 0, Math.sign(z)]);
}

/** 輪拱內襯與車底：從底下、從輪子旁邊都看不穿。outerXM 是鈑金在 (z, 高度) 的半寬。 */
export function underbody(
  bucket: Bucket,
  { axlesZM, hubYM, archM, innerXM, endsZM }: {
    readonly axlesZM: readonly [number, number];
    readonly hubYM: number;
    readonly archM: number;
    readonly innerXM: number;
    /** 底板從哪裡到哪裡（在保險桿的皮裡面）。 */
    readonly endsZM: readonly [number, number];
  },
  outerXM: (zM: number, yM: number) => number,
  steps: number,
): void {
  for (const axleZM of axlesZM) {
    wheelWell(bucket, { axleZM, hubYM, radiusM: archM, innerXM }, outerXM, steps);
  }
  const reach = Math.sqrt(archM ** 2 - (hubYM - FLOOR_Y_M) ** 2);
  const [front, rear] = axlesZM;
  // 底板寬到鈑金的內側，太陽才不會從縫裡漏到影子上；輪子的地方縮進來。
  const at = (zM: number, halfM?: number): Point => [zM, FLOOR_Y_M, halfM ?? outerXM(zM, FLOOR_Y_M + 0.015) + 0.01];
  const stretch = (fromM: number, toM: number): Point[] => [0, 0.2, 0.6, 1].map((t) => at(fromM + (toM - fromM) * t));
  deck(bucket, [
    ...stretch(endsZM[0], front - reach),
    at(front - reach, innerXM),
    at(front + reach, innerXM),
    at(front + reach),
    at(rear - reach),
    at(rear - reach, innerXM),
    at(rear + reach, innerXM),
    ...stretch(endsZM[1], rear + reach).reverse(),
  ], 'down');
}
