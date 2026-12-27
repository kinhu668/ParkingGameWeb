// 量販店側面這一半的屋頂（clubSide.ts），只有空拍的時候看得到：白色的防水膜、往溢流口排水的小斜坡、一排排天窗、冷氣與瓦斯管、女兒牆的內側。
// 單位是英尺，用關卡的座標；屋頂的高度從人行道算起（clubFront.ts 的 DECK、TOP），所以每一個都再加 WALK_Y。
import { Vector3, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { BAND, BLOCKWORK, CAP, CONCRETE, DECK, ORANGE, TEAL, TOP, TPO } from './clubFront';
import { NORTH, SOUTH, WALK_Y, WALL_X, type SideParts } from './clubSideKit';
import { block, only, polygons, shade } from './partShapes';
import { airConditioner, roofVent, skylight } from './storefrontKit';

/** 西邊到哪裡：再過去是別人的地。 */
export const WEST = -150;
const ROOF = DECK + WALK_Y;
const RIM = TOP + WALK_Y;

/** 西邊與北邊的外牆：素的，只有腰帶與牆腳繞過去。 */
function backWalls(parts: SideParts): void {
  const under = RIM - 0.6;
  parts.stucco.push(only(block(WEST, WALL_X, 0, under, NORTH, SOUTH, CONCRETE), 'left', 'back'));
  // 凸出牆面的一圈一圈：西邊一條、北邊一條，不能做成一整塊，不然它的頂面會從收貨口看進去的地方穿過去。
  const ring = (low: number, high: number, out: number, color: number): BufferGeometry[] => [
    only(block(WEST - out, WEST, low, high, NORTH - out, SOUTH, color), 'left', 'up', 'down'),
    only(block(WEST, WALL_X + 0.5, low, high, NORTH - out, NORTH, color), 'back', 'up', 'down'),
  ];
  parts.stone.push(...ring(0, 4.5, 0.4, BLOCKWORK));
  parts.trim.push(...ring(BAND.orange + WALK_Y, BAND.teal + WALK_Y, 0.6, ORANGE), ...ring(BAND.teal + WALK_Y, BAND.top + WALK_Y, 0.5, TEAL));
}

/** 女兒牆：防水膜翻上來貼著的內側，與蓋過波浪板上緣的壓頂。 */
function parapet(parts: SideParts): void {
  const [left, right, far, near] = [WEST + 0.9, WALL_X - 0.9, NORTH + 0.9, SOUTH - 0.9];
  const under = RIM - 0.6;
  const lining = shade(TPO, 0.86);
  parts.trim.push(
    only(block(left - 0.1, left, ROOF, under, far, near, lining), 'right'),
    only(block(right, right + 0.1, ROOF, under, far, near, lining), 'left'),
    only(block(left, right, ROOF, under, far - 0.1, far, lining), 'front'),
    only(block(left, right, ROOF, under, near, near + 0.1, lining), 'back'),
    block(WEST - 0.6, WALL_X + 0.72, under, RIM, near - 0.15, SOUTH + 0.9, CAP),
    block(WEST - 0.6, WALL_X + 0.72, under, RIM, NORTH - 0.7, far + 0.15, CAP),
    block(WEST - 0.6, left + 0.15, under, RIM, far + 0.15, near - 0.15, CAP),
    block(right - 0.15, WALL_X + 0.72, under, RIM, far + 0.15, near - 0.15, CAP),
  );
}

/** 防水膜：一捲 10 ft 寬，捲與捲之間一道焊縫；有幾張換過，比較白；靠東邊的女兒牆墊成一個一個往溢流口斜的三角。 */
function membrane(parts: SideParts, detail: VehicleDetail): void {
  const [left, right, far, near] = [WEST + 0.9, WALL_X - 0.9, NORTH + 0.9, SOUTH - 0.9];
  parts.trim.push(only(block(left, right, ROOF - 0.1, ROOF, far, near, TPO), 'up'));
  const lift = 0.1;
  for (let z = far + 10; z < near - 2; z += detail === 'low' ? 30 : 10) {
    parts.trim.push(only(block(left, right, ROOF, ROOF + lift, z, z + 0.35, shade(TPO, 0.84)), 'up'));
  }
  for (const [x0, x1, z0, z1, tone] of [[-92, -52, 22.4, 32.3, 1.05], [-140, -100, -57.6, -47.7, 0.95], [-70, -30, -107.6, -97.7, 0.94]] as const) {
    parts.trim.push(only(block(x0, x1, ROOF, ROOF + lift, z0, z1, shade(TPO, tone)), 'up'));
  }
  const edges = [far, -134, -84, -34, 16, 65, near];
  for (const [index, z0] of edges.slice(0, -1).entries()) {
    const z1 = edges[index + 1] ?? z0;
    const at = (x: number, z: number, up: number): Vector3 => new Vector3(x, ROOF + lift * 2 + up, z);
    const [apex, ridge] = [at(right - 9, (z0 + z1) / 2, 0), at(right, (z0 + z1) / 2, 0.55)];
    const slopes = [[at(right, z0, 0), apex, ridge], [apex, at(right, z1, 0), ridge]];
    parts.trim.push(polygons(slopes, [shade(TPO, 0.92), shade(TPO, 1.03)], new Vector3(right - 4, ROOF - 9, (z0 + z1) / 2)));
  }
}

export function roof(parts: SideParts, detail: VehicleDetail): void {
  backWalls(parts);
  parapet(parts);
  membrane(parts, detail);

  // 天窗躲開冷氣與通風管，中間那兩排之間是瓦斯管。
  const units = [[-30, 55, 11], [-88, 58, 13], [-132, 20, 10], [-44, 16, 12], [-104, -20, 13], [-28, -58, 11], [-86, -62, 13], [-130, -96, 11], [-46, -98, 12], [-98, -138, 13]] as const;
  for (let row = 0; row < 7; row += 1) {
    for (const x of detail === 'low' ? [-116, -74, -38] : [-134, -116, -98, -74, -56, -38, -21]) {
      const z = 74 - row * 38;
      if (!units.some(([ux, uz]) => Math.abs(ux - x) < 11 && Math.abs(uz - z) < 10)) {
        skylight(parts, x, ROOF, z);
      }
    }
  }
  const gas = 0xb39a4c;
  parts.metal.push(only(block(-65.2, -65, ROOF + 0.26, ROOF + 0.44, -150, 74, gas), 'left', 'right', 'up'));
  for (const [x, z, length] of detail === 'low' ? units.filter((_, index) => index % 3 === 0) : units) {
    airConditioner(parts, x, ROOF, z, length, 'low');
    parts.metal.push(only(block(Math.min(x, -65), Math.max(x, -65), ROOF + 0.26, ROOF + 0.44, z + 3.4, z + 3.58, gas), 'front', 'back', 'up'));
  }
  for (const [x, z, radius] of [[-19, 40, 0.5], [-52, 26, 0.7], [-120, 66, 0.5], [-24, -20, 0.45], [-76, -30, 0.8], [-34, -88, 0.6], [-112, -52, 0.5]] as const) {
    roofVent(parts, x, ROOF, z, radius, 'low');
  }
  // 籠梯上來的地方：走道墊一塊一塊通到冷氣那裡。
  for (let x = -14.4; x > -28; x -= 3.3) {
    parts.trim.push(only(block(x - 2.8, x, ROOF, ROOF + 0.12, 28.2, 30.8, 0x9d9a8e), 'up'));
  }
  // 出屋頂的蓋子。
  parts.metal.push(
    only(block(-24, -20.6, ROOF, ROOF + 1.4, 34, 37.4, 0xb9bbb5), 'front', 'left', 'right', 'back'),
    block(-24.2, -20.4, ROOF + 1.4, ROOF + 1.62, 33.8, 37.6, 0xcfd0ca),
  );
}
