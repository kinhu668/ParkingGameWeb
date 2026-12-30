// 地面：碎石地與它的收邊、推車與人走出來的痕跡、還沒乾的地方、落葉，以及袋子漏在走道上的土。單位是英尺。
import { createRng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { blot, trail } from './alleyKit';
import { timber } from './backyardHouses';
import { GRAVEL_Y } from './nurseryBenches';
import type { Look, NurseryParts } from './nurseryKit';
import { block, only } from './partShapes';
import { fallenLeaves } from './rainPlants';

const [WEST, EAST, NORTH] = [-34, 60.4, -119] as const;
type Path = readonly (readonly [x: number, z: number])[];

/** 蓋住人行道後面的整塊地；東西兩邊用 2×6 的木條擋著碎石。 */
function gravel(parts: NurseryParts, { rng }: Look): void {
  parts.gravel.push(only(block(WEST, EAST, GRAVEL_Y - 0.3, GRAVEL_Y, NORTH, -0.02, 0xa79c88), 'up', 'left', 'right', 'back', 'front'));
  const long = 17;
  for (const x of [WEST - 0.06, EAST + 0.06]) {
    for (let board = 0; board < 7; board += 1) {
      parts.wood.push(timber([x - 0.07, x + 0.07], [-0.2, GRAVEL_Y + 0.05 + 0.04 * rng()], [-0.03 - (board + 1) * long + 0.05, -0.03 - board * long], 0x6f5a45, rng, 'up', 'left', 'right'));
    }
  }
}

/** 走出來的路：從坡道到兩座溫室的門、到遮光網中間的走道；中間壓實了，顏色比較深，上面還有推車的輪跡。 */
const PATHS: readonly Path[] = [
  [[41, -0.1], [42, -5], [44.6, -13], [46.2, -20], [46.5, -26.5]],
  [[41.6, -4], [38.4, -12], [33, -17], [24, -22.6], [17.5, -26]],
  [[24, -22.6], [10, -22.4], [-6, -22.6], [-16, -22.4], [-19, -26], [-19, -36], [-19.6, -48.6]],
];

function tracks(parts: NurseryParts, { detail }: Look): void {
  const steady = (t: number): number => Math.min(1, 6 * Math.min(t, 1 - t));
  for (const path of PATHS) {
    parts.stains.push(trail(path, GRAVEL_Y + 0.03, [0.9, 1.9], 0.2, steady));
    for (const side of detail === 'low' ? [] : [-0.95, 0.95]) {
      parts.stains.push(trail(path.map(([x, z], index) => [x + side + 0.12 * Math.sin(index * 2.2), z] as const), GRAVEL_Y + 0.05, [0.05, 0.1], 0.32, steady));
    }
  }
}

/** 潮濕的地方：花台四周、樹的底下、溫室的滴水線；走道上是漏出來的土。 */
function damp(parts: NurseryParts, { detail, rng }: Look): void {
  const low = detail === 'low';
  const wet: readonly (readonly [x: number, z: number, radius: number])[] = [
    [-24, -8.2, 4.2], [-6, -7.6, 3.6], [12, -8.4, 4.6], [28.6, -7.8, 3.8], [-28.6, -20, 3], [-15, -19.4, 2.6], [2.8, -20.2, 3.4], [26, -20.4, 3.4], [51.6, -9.6, 2.4], [34.4, -25.4, 2.6],
  ];
  for (const [x, z, radius] of low ? wet.slice(0, 5) : wet) {
    parts.stains.push(blot(x, z, radius, GRAVEL_Y + 0.02, 0.26, rng));
  }
  const soil: readonly (readonly [x: number, z: number, radius: number])[] = [[23.4, 5.9, 0.7], [25.8, 5.2, 0.5], [12.6, 6.1, 0.6], [2.8, 5.8, 0.8], [-6.4, 5.4, 0.9], [-12.2, 2.2, 0.6], [-19.6, 5.9, 0.7], [32.4, 2.4, 0.5]];
  for (const [x, z, radius] of low ? soil.slice(0, 4) : soil) {
    parts.stains.push(blot(x, z, radius, 0.03, 0.34, rng), ...(low ? [] : [blot(x + radius, z - 0.3, 0.3 * radius, 0.05, 0.4, rng)]));
  }
  // 堆高機把棧板放下來的時候，柏油上留了幾塊泥；最多比柏油高 0.04 ft。
  const mud: readonly (readonly [x: number, z: number, radius: number])[] = [[26.6, 12.3, 0.8], [-19.7, 16.2, 0.5], [-24.6, 13.2, 1], [-20.6, 10.6, 0.9], [7.8, 15.9, 0.4], [29.4, 9.4, 0.6]];
  for (const [x, z, radius] of low ? mud.slice(0, 3) : mud) {
    parts.stains.push(blot(x, z, radius, -0.46, 0.4, rng));
  }
}

/** 樹下、花台腳邊、牆角的落葉。 */
function litter(parts: NurseryParts, { detail, rng }: Look): void {
  const share = detail === 'low' ? 0.25 : 1;
  const spots = (count: number, [x0, x1]: readonly [number, number], [z0, z1]: readonly [number, number]): (readonly [number, number])[] =>
    Array.from({ length: Math.round(count * share) }, () => [x0 + rng() * (x1 - x0), z0 + rng() * (z1 - z0)] as const);
  const ground = [
    ...spots(70, [-33, 35], [-21.6, -17.6]),
    ...spots(40, [-33, 48], [-9.4, -6.4]),
    ...spots(26, [4, 39], [-26.6, -24.6]),
    ...spots(18, [48, 60], [-6.6, -1]),
    ...spots(22, [-33, 0], [-50, -47]),
  ];
  // 走道上的只到 x = 33：再過去是往下斜的推車坡道。
  parts.matte.push(fallenLeaves(ground, () => GRAVEL_Y, 0.2, rng), fallenLeaves(spots(26, [-30, 33], [0.2, 6.2]), () => 0, 0.17, rng));
}

export function ground(parts: NurseryParts, detail: VehicleDetail): void {
  const look: Look = { detail, rng: createRng(0x4a81) };
  gravel(parts, look);
  tracks(parts, look);
  damp(parts, look);
  litter(parts, look);
}
