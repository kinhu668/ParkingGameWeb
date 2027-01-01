// 休息站旁邊停著過夜的大貨車：車頭朝停車場，窗簾拉上，車廂上緣一排黃色的小燈；離停車場的車四、五十公尺。單位是公尺。
import { Matrix4, Vector3, type BufferGeometry } from 'three';
import { HARBOUR, harboured, type Uplight } from '../materials/harbourNight';
import { few } from './airfieldKit';
import type { Rgb } from './interiorKit';
import { block, only, polygons, prism, shade, type Point } from './partShapes';
import { beam, lamp, pool, ribbon, slab, times, WHITE, type Skyline, type Spot } from './restSkylineKit';

const [TYRE, GLASS, BUMPER, CURTAIN] = [0x111213, 0x161b20, 0x6e7274, 0x574c40] as const;
const AMBER: Rgb = [1.1, 0.5, 0.08];
/** 高燈照過來的：越靠近地面越暗。 */
const MAST = (y: number): Uplight => [0.11 + 0.035 * y, 0.125 + 0.04 * y, 0.14 + 0.044 * y, 1e5];

/** 側面的輪廓 [往前, 高]，左右從 x0 拉到 x1。 */
const profile = (outline: readonly (readonly [ahead: number, y: number])[], x0: number, x1: number, color: number): BufferGeometry =>
  prism(outline.map(([ahead, y]) => [ahead, -y] as const), x0, x1, color).rotateX(Math.PI / 2).rotateY(Math.PI / 2);
/** 貼在車身左右兩側的一片。 */
const sides = (outline: readonly (readonly [ahead: number, y: number])[], out: number, color: number): BufferGeometry =>
  polygons([-1, 1].map((side) => outline.map(([ahead, y]) => new Vector3(side * out, y, -ahead))), color, new Vector3(0, 1, 0));
const disc = (ahead: number, radius: number, corners: number): (readonly [number, number])[] =>
  Array.from({ length: corners }, (_, index) => [ahead + radius * Math.cos((index / corners) * Math.PI * 2), 0.52 + radius * Math.sin((index / corners) * Math.PI * 2)] as const);

/** 12 公尺的大貨車：x 往右、−z 往前、車子的中心在原點。 */
function truck(cab: number, box: number, high: boolean): BufferGeometry[] {
  const front = (x0: number, x1: number, y0: number, y1: number, ahead: number, color: number): BufferGeometry => only(block(x0, x1, y0, y1, -ahead, -ahead + 0.06, color), 'back');
  return [
    only(block(-1.24, 1.24, 1.02, 3.78, -3.5, 6, box), 'left', 'right', 'back', 'front'),
    sides([[-6.02, 1], [3.52, 1], [3.52, 1.18], [-6.02, 1.18]], 1.255, shade(box, 0.5)),
    sides([[-5.9, 1.95], [3.4, 1.95], [3.4, 2.3], [-5.9, 2.3]], 1.25, shade(cab, 0.85)),
    profile([[3.7, 0.95], [6, 0.95], [6.03, 1.5], [5.78, 2.72], [5.45, 2.95], [3.7, 2.95]], -1.19, 1.19, cab),
    profile([[3.7, 2.95], [5.2, 2.95], [3.85, 3.62], [3.7, 3.62]], -1.05, 1.05, shade(cab, 1.05)),
    // 保險桿、水箱罩、頭燈、後照鏡、車門的窗。
    only(block(-1.2, 1.2, 0.4, 0.95, -6.08, -5.2, BUMPER), 'back', 'left', 'right'),
    front(-0.98, 0.98, 1.02, 1.5, 6.05, 0x1c1e20),
    ...[-1, 1].flatMap((side) => [
      front(side * 0.92 - 0.2, side * 0.92 + 0.2, 0.6, 0.8, 6.1, 0xb8bec2),
      only(block(side * 1.36 - 0.12, side * 1.36 + 0.12, 1.85, 2.5, -6.02, -5.9, TYRE), 'back', 'front', 'left', 'right'),
    ]),
    sides([[4.75, 1.72], [5.82, 1.68], [5.62, 2.55], [4.75, 2.55]], 1.2, GLASS),
    // 車架、輪胎（後面兩軸是並排的兩條）與輪圈。
    only(block(-1.02, 1.02, 0.42, 1.02, -4.4, 5.7, TYRE), 'left', 'right', 'front'),
    ...([[4.85, 0.92], [3.05, 0.92], [-2.9, 0.62], [-4.15, 0.62]] as const).flatMap(([ahead, inner]) => [
      profile(disc(ahead, 0.52, high ? 12 : 8), inner, 1.215, TYRE),
      profile(disc(ahead, 0.52, high ? 12 : 8), -1.215, -inner, TYRE),
      ...(high ? [sides(disc(ahead, 0.25, 8), 1.23, 0x7c8286)] : []),
    ]),
  ];
}
/** 擋風玻璃；拉上的窗簾後面有的還開著小燈。 */
const windscreen = (color: number): BufferGeometry =>
  polygons([[[-1.02, 2.6, -5.84], [1.02, 2.6, -5.84], [1.08, 1.64, -6.03], [-1.08, 1.64, -6.03]].map(([x = 0, y = 0, z = 0]) => new Vector3(x, y, z))], color);

/** 停在哪裡、車頭朝哪裡（0 = 北）、車頭與車廂的顏色、擋風玻璃後面：沒拉窗簾、拉上了、裡面還亮著。 */
type Parked = readonly [at: Spot, headingDeg: number, cab: number, box: number, behind: 'open' | 'drawn' | 'awake'];
const PARKED: readonly Parked[] = [
  [[51.5, -9.4], 270, 0xa9aeae, 0x9da2a2, 'drawn'],
  [[51, 6.4], 270, 0x2b4f74, 0xa6aaa8, 'drawn'],
  [[51.8, 10.5], 270, 0x702a22, 0x969a9a, 'awake'],
  [[-50.5, 13], 90, 0x345a44, 0xa0a4a2, 'drawn'],
  [[51.2, -5.3], 270, 0xb0b2ae, 0xa8aaa4, 'open'],
  [[51.4, 18.7], 270, 0xa9aeae, 0x8f9496, 'drawn'],
  [[-50, 17.1], 90, 0xb0b2ae, 0x989c9c, 'open'],
  [[51.6, 30.6], 270, 0x8a6428, 0xa2a6a4, 'drawn'],
  [[-50.8, 29.3], 90, 0x2b4f74, 0xa8aaa4, 'drawn'],
  [[-22.4, 63], 0, 0x9a9e9e, 0x9a9e9e, 'drawn'],
  [[-18.3, 62.6], 0, 0x2f5f66, 0xa2a6a4, 'awake'],
  [[26.2, 62.8], 0, 0xb0b2ae, 0x8f9496, 'open'],
  [[34.4, 63.2], 0, 0x702a22, 0xa0a4a2, 'drawn'],
];
/** 照著大車格的高燈：站在哪裡、光往哪裡偏一點。 */
const MASTS: readonly (readonly [at: Spot, lit: Spot])[] = [
  [[59.5, 2.3], [43, 2]], [[59.5, 26.4], [44, 27]], [[-58.5, 21.2], [-43, 20]], [[-27, 71], [-24, 55]], [[27, 71], [26, 55]],
];
/** 車廂上緣與兩側的黃色小燈，車子自己的座標。 */
const MARKS: readonly Point[] = [
  ...[-1.1, -0.55, 0, 0.55, 1.1].map((across): Point => [across, 3.72, -3.56]),
  ...[-1.27, 1.27].flatMap((side) => [-2.4, 0.6, 5.4].map((back): Point => [side, 1.1, back])),
];

export function trucks(city: Skyline): void {
  const { solid, detail } = city;
  const high = detail === 'high';
  for (const [[x, z], headingDeg, cab, box, behind] of PARKED.slice(0, few(detail, 6, PARKED.length))) {
    const place = new Matrix4().makeRotationY((-headingDeg * Math.PI) / 180).setPosition(x, 0, z);
    solid.push(...truck(cab, box, high).map((piece) => harboured(piece.applyMatrix4(place), HARBOUR.paint, MAST)));
    const glass = windscreen({ open: GLASS, drawn: CURTAIN, awake: 0x3b2611 }[behind]).applyMatrix4(place);
    solid.push(harboured(glass, behind === 'awake' ? HARBOUR.light : HARBOUR.paint, MAST));
    for (const mark of MARKS) {
      lamp(city, new Vector3(...mark).applyMatrix4(place).toArray(), 0.06, AMBER);
    }
  }
  for (const [[x, z], lit] of MASTS) {
    solid.push(ribbon([x, 0, z], [x, 12, z], 0.2, 0xa4a8aa, MAST(8)));
    for (const side of [-1, 1]) {
      solid.push(beam([x, 12, z + side * 0.3], [x, 12, z + side * 1.5], 0.24, 0x5d6468, MAST(8)));
      lamp(city, [x, 11.8, z + side * 1.1], 0.3, times(WHITE, 3));
    }
    pool(city, lit, 25, [0.045, 0.052, 0.06], 0.05);
  }
  // 大車格的白線：車頭朝停車場的那兩排。
  const line = (x0: number, z0: number, x1: number, z1: number): void => {
    solid.push(harboured(slab([[x0, z1], [x1, z1], [x1, z0], [x0, z0]], 0.06, 0xb8bab6), HARBOUR.paint, MAST(4)));
  };
  for (let slot = 0; slot < few(detail, 0, 12); slot += 1) {
    line(45, -11.5 + slot * 4.1, 57.5, -11.35 + slot * 4.1);
    if (Math.abs(slot - 5.5) > 2) {
      line(-28.6 + slot * 4.7 + (slot > 5 ? 2.5 : 0), 56.5, -28.45 + slot * 4.7 + (slot > 5 ? 2.5 : 0), 69);
    }
  }
}
