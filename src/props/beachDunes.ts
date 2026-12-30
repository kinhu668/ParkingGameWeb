// 4-3 木棧道兩端的沙丘：一個一個的小丘，有的蓋滿冰花、有的長一叢一叢的草；邊上一道擋沙的木條圍籬。滿潮線上零星幾堆海帶。
// 座標是關卡的英尺；高度問 ground（沙面網格的高度）。
import { Vector3 } from 'three';
import { createRng, type Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { grain } from './backyardHouses';
import { sheet, type BeachParts } from './beachKit';
import { noise, ramp } from './beachProfile';
import { grassTuft, groundMat, iceColor } from './beachPlants';
import { sandColor, sandNormal } from './beachSand';
import { shrub } from './foliage';
import { bar, only, polygons, shade } from './partShapes';
import { spread, type Spot } from './plazaStores';
import { wire } from './wires';

type Ground = (x: number, z: number) => number;

/** 小丘：中心、半徑、比四周高多少、長什麼。避開棕櫚、傘與往樓梯的步道。 */
const HUMMOCKS: readonly (readonly [x: number, z: number, radius: number, height: number, cover: 'ice' | 'grass'])[] = [
  [-154, 42, 11, 1.7, 'ice'], [-166, 33, 9, 1.4, 'grass'], [-176, 45, 13, 2.2, 'ice'], [-191, 35, 11, 1.8, 'grass'],
  [-205, 47, 14, 2.4, 'ice'], [-222, 37, 12, 2, 'ice'], [-240, 48, 15, 2.6, 'grass'], [-262, 39, 15, 2.6, 'ice'],
  [-172, 13, 8, 1.1, 'ice'], [-192, 6, 9, 1.2, 'grass'], [-216, 14, 11, 1.5, 'ice'],
  [135, 42, 9, 1.5, 'grass'], [148, 33, 11, 1.9, 'ice'], [163, 45, 12, 2.1, 'grass'], [180, 36, 13, 2.3, 'ice'], [204, 46, 15, 2.6, 'ice'], [230, 38, 15, 2.6, 'grass'],
];

/** 圍籬的兩段。 */
const FENCES: readonly (readonly Spot[])[] = [
  [[-138, 29.6], [-150, 27.4], [-166, 22.6], [-184, 24.6], [-206, 27]],
  [[122.5, 47], [128, 30.5], [142, 21.6], [166, 24]],
];

export function dunes(parts: BeachParts, ground: Ground, detail: VehicleDetail): void {
  const rng = createRng(0xd06e);
  const high = detail === 'high';
  for (const [x, z, radius, height, cover] of HUMMOCKS) {
    // 中間圓、邊上平平地接回沙面；埋下去一點點，外圈才看不到邊。
    const top = (px: number, pz: number): number => {
      const out = Math.hypot(px - x, pz - z) / radius;
      return ground(px, pz) + (out < 1 ? height * (1 - out * out) ** 2 * (0.75 + 0.5 * noise(px / 4, pz / 4, 53)) : 0) - 0.05;
    };
    const cuts = spread(-radius, radius, high ? 8 : 4);
    parts.gravel.push(sheet(cuts.map((dz) => cuts.map((dx) => new Vector3(x + dx, top(x + dx, z + dz), z + dz))), (row, column) => sandColor(x + (cuts[column] ?? 0), z + (cuts[row] ?? 0))));
    const count = Math.round(radius ** 2 * (cover === 'ice' ? (high ? 1.7 : 0.55) : high ? 0.42 : 0.2));
    for (let index = 0; index < count; index += 1) {
      const [turn, out] = [rng() * 2 * Math.PI, radius * Math.sqrt(rng())];
      const [px, pz] = [x + Math.cos(turn) * out, z + Math.sin(turn) * out * 0.8];
      // 邊緣凹凸不平，中間偶爾露出沙。
      if (noise(px / 5, pz / 4, 51) < ramp(0.35, 1.05, out / radius) * 0.85 + 0.12) {
        continue;
      }
      const spot = [px, Math.max(top(px, pz), ground(px, pz)), pz] as const;
      if (cover === 'ice') {
        const slope = new Vector3(...sandNormal(px, pz)).add(new Vector3((px - x) / radius, 0, (pz - z) / radius).multiplyScalar(0.25)).normalize();
        parts.plants.push(groundMat([...spot], slope, (high ? 2.3 : 3.6) * (0.7 + 0.7 * rng()), iceColor(px / 9, pz / 5), rng));
      } else {
        parts.plants.push(...grassTuft([...spot], 1.2 + 1.5 * rng(), 0xa8a066, detail, rng));
      }
    }
  }
  FENCES.forEach((route) => lathFence(parts, route, ground, detail, rng));
  for (const [x, z, size] of [[-22, 72.6, 1.1], [3, 72.8, 0.8], [44.5, 72, 1.3], [62, 73, 0.7], [-60, 71.8, 1.2], [97, 73.2, 1]] as const) {
    parts.leaves.push(shrub(1, 0, 0, 0, 0x4d3b1c, detail, Math.round(x * 7) + 900).scale(size * 1.5, size * 0.26, size).rotateY(x).translate(x, ground(x, z) + 0.06, z));
  }
}

/** 擋沙的圍籬：四呎高的細木條用鐵絲串起來，綁在鐵樁上；沙堆上來的地方只剩半截，整排東倒西歪。 */
function lathFence(parts: BeachParts, route: readonly Spot[], ground: Ground, detail: VehicleDetail, rng: Rng): void {
  const [step, half] = detail === 'high' ? [0.42, 0.075] : [1.1, 0.13];
  route.slice(1).forEach(([bx, bz], index) => {
    const [ax, az] = route[index] ?? [bx, bz];
    const long = Math.hypot(bx - ax, bz - az);
    const [dx, dz] = [(bx - ax) / long, (bz - az) / long];
    const top = (along: number): number => 2.5 + 0.9 * noise((ax + dx * along) / 6, (az + dz * along) / 6, 54);
    for (const along of spread(0, long, Math.round(long / step)).slice(0, -1)) {
      const [x, z] = [ax + dx * along, az + dz * along];
      const [low, high] = [ground(x, z) - 0.2, ground(x, z) + top(along) + 0.12 * (rng() - 0.5)];
      const lean = 0.5 * (noise(x / 9, z / 9, 55) - 0.5);
      const at = (side: number, y: number, tip: number): Vector3 => new Vector3(x + dx * side + (tip * (rng() - 0.5)) / 9 - dz * lean * tip, y, z + dz * side + dx * lean * tip);
      const face = [at(-half, low, 0), at(half, low, 0), at(half, high, 1), at(-half, high, 1)];
      parts.wood.push(grain(polygons([face, [...face].reverse()], shade(0x9d8a70, 0.72 + 0.5 * rng())), Math.PI / 2, rng));
    }
    for (const along of spread(0, long, Math.round(long / 10))) {
      const [x, z] = [ax + dx * along, az + dz * along];
      parts.metal.push(only(bar([x, ground(x, z) - 0.5, z], [x + 0.05, ground(x, z) + 4.1, z + 0.05], 0.13, 0x55604f), 'left', 'right', 'up', 'down'));
    }
    for (const up of [0.7, 0.35]) {
      const end = (along: number): Vector3 => new Vector3(ax + dx * along, ground(ax + dx * along, az + dz * along) + up * top(along), az + dz * along);
      parts.wires.push(wire(end(0), end(long), 0.012, 0.05, 'low'));
    }
  });
}
