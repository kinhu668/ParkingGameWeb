// 5-1 田埂的石牆：大小不一的野石，三皮錯縫。單位是英尺，座標與關卡相同。
import { Vector3 } from 'three';
import { createRng, type Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { block, only, polygons, shade } from './partShapes';
import type { Parts } from './storefrontKit';
import { landHeight, LOT } from './teaLand';

/** 一道一道的牆：從哪裡開始、多長、轉幾度（自己的 X 沿著牆，+Z 是看得到的那一面）、是不是近得看得出一塊一塊的石頭。 */
const RUNS: readonly { readonly x: number; readonly z: number; readonly long: number; readonly turn: number; readonly near: boolean }[] = [
  { x: -400, z: -47, long: 195, turn: 0, near: false },
  { x: -205, z: -47, long: LOT.x0 + 205, turn: 0, near: true },
  { x: LOT.x0, z: -47, long: 6, turn: 90, near: true },
  { x: LOT.x0, z: -53, long: LOT.x1 - LOT.x0, turn: 0, near: true },
  { x: LOT.x1, z: -53, long: 6, turn: -90, near: true },
  { x: LOT.x1, z: -47, long: 215 - LOT.x1, turn: 0, near: true },
  { x: 215, z: -47, long: 195, turn: 0, near: false },
];
const STONES = [0x8b877b, 0x969184, 0x7c786c, 0x8d8069, 0x74756b] as const;

/** 一面石頭：每一塊的四個角都歪一點、凸出來的程度也不同，縫裡看得到後面的暗處；最上面一皮連頂面。 */
function stones(rng: Rng, length: number, top: number): ReturnType<typeof polygons> {
  const [faces, paints]: [Vector3[][], number[]] = [[], []];
  for (const [y0, y1] of [[0.5, 1.5], [1.5, 2.25], [2.25, top]] as const) {
    for (let x = 0; x < length - 0.5; ) {
      const long = Math.min(length - x, 0.8 + 1.7 * rng() ** 1.6);
      const corner = (cx: number, cy: number): Vector3 => new Vector3(cx + 0.1 * (rng() - 0.5), cy + 0.18 * (rng() - 0.5), 0.04 + 0.2 * rng());
      const [left, right] = [x + 0.06, x + long - 0.06];
      const [a, b, c, d] = [corner(left, y0 + 0.06), corner(right, y0 + 0.06), corner(right, y1 - 0.06), corner(left, y1 - 0.06)];
      const paint = shade(STONES[Math.floor(STONES.length * rng())] ?? STONES[0], 0.78 + 0.4 * rng());
      faces.push([a, b, c, d]);
      paints.push(paint);
      if (y1 === top) {
        faces.push([d, c, new Vector3(right, top, -0.6), new Vector3(left, top, -0.6)]);
        paints.push(shade(paint, 1.1));
      }
      x += long;
    }
  }
  return polygons(faces, paints);
}

export function stoneWalls(parts: Parts, detail: VehicleDetail): void {
  const rng = createRng(0x57e);
  const top = landHeight(LOT.x0 - 10, -47.01) + 0.12;
  for (const { x, z, long, turn, near } of RUNS) {
    const laid = near && detail === 'high';
    // 石頭後面的暗處；遠的與低細節的只有這一片，直接用石頭的顏色。
    const pieces = [only(block(0, long, 0.4, top - 0.1, -0.6, 0, shade(STONES[0], laid ? 0.45 : 0.9)), 'front', 'up')];
    if (laid) {
      pieces.push(stones(rng, long, top));
    }
    parts.stone.push(...pieces.map((piece) => piece.rotateY((turn * Math.PI) / 180).translate(x, 0, z)));
  }
}
