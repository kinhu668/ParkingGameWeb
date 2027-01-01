// 廂型車的車尾：跨在葉子板與尾門上的兩段尾燈，一道鍍鉻橫條伸進燈裡；車頂尾翼往下接成玻璃兩側的黑色導流片。
import type { Bucket, Buckets, Point } from '../hero/bucket';
import type { HeroPart } from '../hero/finish';
import { exhaustPipe, wiper } from '../hero/fittings';
import { loft } from '../hero/parts';
import type { SurfacePoint } from '../hero/surface';
import { REAR_VIEW } from '../hero/surface';
import { lightBar, tailLamp } from './lamps';
import { GATE_WRAP, GIRTH, TAIL_WALL, type MinivanLines } from './minivanLines';
import { rail } from './minivanNose';
import type { StreetSkin } from './skin';

/** 尾翼後緣的厚度。 */
const LIP_M = 0.02;

export function buildMinivanTail(skin: StreetSkin, lines: MinivanLines, body: Buckets<HeroPart>): void {
  const [outer, inner] = lines.tailLamps;
  const ribbed = skin.polygon(GIRTH, skin.near(GIRTH, [0.84, 1.028, 2.13], [0.79, 1.043, 2.28], [0.695, 1.042, 2.375], [0.69, 0.905, 2.386], [0.765, 0.918, 2.35], [0.835, 0.95, 2.255]), 0.01);
  const clear = skin.polygon(GATE_WRAP, skin.near(GATE_WRAP, [0.6, 0.91, 2.42], [0.6, 0.98, 2.42], [0.4, 0.985, 2.45], [0.45, 0.9, 2.45]), 0.008);
  tailLamp(skin, body, GIRTH, outer, ribbed, 'taillight', 'taillight');
  tailLamp(skin, body, GATE_WRAP, inner, clear, 'reverseLight');
  for (const top of lines.tailTops) {
    lightBar(skin, body.of('taillight'), top, 0.009, 0.01, 0.003);
  }
  // 橫條：中間寬，伸進尾燈的那一頭收成尖的。
  rail(skin, body.of('chrome'), REAR_VIEW, [[0, 1.006, 0.042], [0.2, 1.006, 0.042], [0.38, 1.002, 0.038], [0.5, 0.995, 0.03], [0.585, 0.988, 0.014]], 0.026, 0.008);
  // 保險桿上緣的黑色踏板、兩側的反光片。
  skin.plate(body.of('trim'), REAR_VIEW, skin.polygon(REAR_VIEW, [[0, 0.549], [0.44, 0.545], [0.485, 0.571], [0, 0.573]], [0, 0.008, 0.008, 0]), 0.003);
  const reflector = skin.polygon(TAIL_WALL, skin.near(TAIL_WALL, [0.57, 0.407, 2.49], [0.805, 0.408, 2.4], [0.79, 0.431, 2.41], [0.545, 0.433, 2.495]), 0.005);
  skin.plate(body.of('taillight'), TAIL_WALL, reflector, 0.004);
  spoiler(skin, lines, body);
}

/** 尾翼：前緣接在車頂後面，後緣蓋住尾門玻璃的上端；轉過車頂角之後越來越薄，收在窗台上面。 */
function spoiler(skin: StreetSkin, lines: MinivanLines, body: Buckets<HeroPart>): void {
  const gate = (x: number, y: number, z: number): Point => {
    const p = skin.spot(GATE_WRAP, ...(skin.near(GATE_WRAP, [x, y, z])[0] as [number, number]));
    return [p.x, p.y, p.z];
  };
  const row = ({ x, y, z, nx, ny, nz }: SurfacePoint, reachM: number, dropM: number, under: Point): Point[] => {
    const lift = 0.002;
    const base: Point = [x + nx * lift, y + ny * lift, z + nz * lift];
    const tip: Point = [x - 0.012 * (1 - Math.min(reachM / 0.12, 1)), y - dropM, z + reachM];
    return [
      base,
      [x, y - 0.35 * dropM + ny * 0.003, z + 0.5 * reachM],
      [tip[0], tip[1] + 0.001, tip[2] - 0.008],
      tip,
      [tip[0], tip[1] - LIP_M, tip[2] - 0.004],
      under,
    ];
  };
  const across = Array.from({ length: skin.fine ? 7 : 4 }, (_, i, all = skin.fine ? 6 : 3) => skin.spot(GATE_WRAP, ...(GATE_WRAP.flat(0.565 * (i / all), 1.6, 1.998 + 0.022 * (i / all) ** 2) as [number, number])));
  const top = across.map((p) => row(p, 2.205 - 0.19 * p.x ** 2 - p.z, 0.04, gate(0.95 * p.x, 1.49 - 0.1 * p.x ** 2, 2.18)));
  const count = lines.gateSide.length - 1;
  const side = lines.gateSide.filter((_, i) => i === 0 || i === count || skin.fine || i % 2 === 0).map((p) => {
    const down = Math.min(Math.max((1.6 - p.y) / 0.37, 0), 1);
    return row(p, 0.123 - 0.115 * down, 0.04 * (1 - down), gate(p.x - 0.055 - 0.04 * (1 - down), p.y - 0.09 * (1 - down), p.z + 0.02));
  }).filter((points) => points[0]![1] > 1.24);
  const [crown, black] = [body.of('paint'), body.of('gloss')];
  closed(crown, body.of('trim'), [...top, side[0]!], [0.3, 1, 0.6], [-0.3, -1, 0.3]);
  closed(black, black, side, [1, 0.3, 0.3], [-1, -0.3, 0.5]);
  // 第三煞車燈：嵌在尾翼的後緣。
  const lamp = across.filter((p) => p.x < 0.2).map((_, i, all): Point[] => {
    const x = (0.17 * i) / (all.length - 1);
    const z = 2.205 - 0.19 * x * x + 0.0015;
    const y = across[0]!.y - 0.04 - 0.12 * x * x;
    return [[x, y - 0.002, z], [x, y - LIP_M + 0.003, z - 0.0035]];
  });
  loft(body.of('taillight'), lamp, () => [0, 0, 1]);
}

/** 尾翼的皮：上面朝上、後緣朝後、底面（belly）朝下，各自一片，稜線才是利的。 */
function closed(bucket: Bucket, belly: Bucket, rows: readonly (readonly Point[])[], up: Point, down: Point): void {
  loft(bucket, rows.map((row) => row.slice(0, 4)), () => up);
  loft(bucket, rows.map((row) => row.slice(3, 5)), () => [0, 0, 1]);
  loft(belly, rows.map((row) => row.slice(4)), () => down);
}

/** 只在一邊的：後雨刷（軸在中間）與右後方的排氣管。 */
export function buildMinivanRearExtras(skin: StreetSkin, body: Buckets<HeroPart>): void {
  const on = (x: number, y: number): Point => {
    const p = skin.spot(GATE_WRAP, ...(skin.near(GATE_WRAP, [Math.abs(x), y, 2.4])[0] as [number, number]));
    return [x, p.y, p.z];
  };
  wiper(body.of('trim'), [on(0.05, 1.19), on(-0.1, 1.195), on(-0.24, 1.205)], [on(-0.03, 1.2), on(-0.44, 1.21)], [0, 0.56, 0.83], skin.fine);
  if (skin.fine) {
    exhaustPipe(body, [[0.56, 0.235, 1.95], [0.57, 0.222, 2.2], [0.57, 0.218, 2.42]], 0.032, true);
  }
}
