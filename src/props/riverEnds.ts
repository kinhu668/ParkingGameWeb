// 5-2 街的南北兩頭（riverBanks.ts）：各有一條橫過來的街，過河的一段是有護欄的橋；對面有白色的護欄、橘色的反射鏡與常綠的行道樹。
// 還有對岸單行道旁的一排水泥電線桿。單位是英尺，關卡的座標。
import { Matrix4, Vector3 } from 'three';
import type { Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { shrub } from './foliage';
import { block, cylinder, only, polygons, shade } from './partShapes';
import { transformerCan } from './poleParts';
import { BANKS_END, RAIL_GREEN, RIVER } from './riverWalls';
import { addParts, createParts, tube, type Parts } from './storefrontKit';
import { wire } from './wires';

/** 橫街的路面比人行道高一點：把底下的路緣整個蓋掉。對面的房子在 back 這條線後面，東西兩頭鋪到 west、east。 */
export const CROSSING = { y: 0.8, back: 271, west: -70, east: 100 } as const;

/** 橫街對面的一棵常綠樹。 */
function evergreen(parts: Parts, x: number, z: number, size: number, detail: VehicleDetail, rng: Rng): void {
  const high = detail === 'high';
  const { y } = CROSSING;
  parts.matte.push(tube(0.34 * size, 0.55 * size, 9 * size, x, y, z, 0x4b4038, high ? 8 : 4));
  const puffs = high ? ([[0, 13, 0, 5.4], [-2.8, 10.6, 1.4, 3.8], [3, 11.2, 0.6, 3.9], [0.4, 17, -0.6, 3.6]] as const) : ([[0, 13, 0, 6.2]] as const);
  for (const [dx, up, dz, radius] of puffs) {
    parts.leaves.push(shrub(radius * size, x + dx * size, y + up * size, z + dz * size, shade(0x55703c, 0.86 + 0.24 * rng()), detail, Math.floor(rng() * 9000)));
  }
}

/** 丁字路口的反射鏡：橘色的桿子、圓的凸面鏡、上面一片小遮簷。朝 +Z，桿腳在原點。 */
function roadMirror(high: boolean): Parts {
  const parts = createParts();
  const [orange, sides] = [0xd9712b, high ? 20 : 8];
  parts.trim.push(
    tube(0.13, 0.13, 9.6, 0, 0, 0, orange, high ? 8 : 4),
    cylinder(1.28, 1.28, 0.22, 0, 0, 0, orange, sides).rotateX(Math.PI / 2).translate(0, 8.2, 0.3),
  );
  parts.enamel.push(cylinder(1.12, 1.12, 0.1, 0, 0, 0, 0x9fb0bb, sides).rotateX(Math.PI / 2).translate(0, 8.2, 0.46));
  return parts;
}

/** 橫街：紅褐色的路面從這頭鋪到那頭。side = −1 是北邊。 */
export function crossing(parts: Parts, side: 1 | -1, detail: VehicleDetail, rng: Rng): void {
  const high = detail === 'high';
  const { y, back, west, east } = CROSSING;
  const [z0, z1] = [side * BANKS_END, side * (back + 2)].sort((a, b) => a - b) as [number, number];
  parts.stone.push(only(block(west, east, -1.4, y, z0, z1, 0xa48c7b), 'up', 'front', 'back'));
  // 行車道爬上去的一小段坡。
  const [low, top] = [side * (BANKS_END - 6), side * BANKS_END];
  const ramp = [new Vector3(-13.9, 0.02, low), new Vector3(7.4, 0.02, low), new Vector3(7.4, y, top), new Vector3(-13.9, y, top)];
  parts.gravel.push(polygons([ramp], 0x55524e, new Vector3(0, -50, low)));
  const posts = high ? 6 : 2;
  for (const z of [z0 + 0.42, z1 - 0.42]) {
    parts.stone.push(only(block(RIVER.near - 1, RIVER.far + 1, y - 0.1, y + 2.3, z - 0.4, z + 0.4, 0xbfb9ab), 'up', 'left', 'right', 'front', 'back'));
    parts.trim.push(only(block(RIVER.near - 1, RIVER.far + 1, y + 3.1, y + 3.35, z - 0.13, z + 0.13, RAIL_GREEN), 'up', 'front', 'back'));
    for (let post = 0; post <= posts; post += 1) {
      const x = RIVER.near - 0.8 + ((RIVER.far - RIVER.near + 1.6) * post) / posts;
      parts.trim.push(only(block(x - 0.15, x + 0.15, y + 2.3, y + 3.2, z - 0.15, z + 0.15, RAIL_GREEN), 'left', 'right', 'front', 'back'));
    }
  }
  // 正對著街口的白色護欄。
  const rail = side * (back - 2.6);
  for (let x = -16; x <= 8.1; x += 8) {
    parts.trim.push(only(block(x - 0.2, x + 0.2, y, y + 2.5, rail - 0.2, rail + 0.2, 0xcfccc2), 'left', 'right', 'front', 'back', 'up'));
  }
  parts.trim.push(block(-17, 9, y + 1.3, y + 2.3, rail - side * 0.34 - 0.1, rail - side * 0.34 + 0.1, 0xd8d5cb));
  addParts(parts, roadMirror(high), (piece) => piece.applyMatrix4(new Matrix4().makeRotationY(side === -1 ? 0 : Math.PI).setPosition(2.4, y, side * (back - 1.6))));
  for (const [x, size] of [[-24, 1.05], [11.6, 0.9], [66, 1.1]] as const) {
    evergreen(parts, x, side * (back - 5 - 2 * rng()), size, detail, rng);
  }
}

/** 電線：離桿子多遠、比桿頂低多少、半徑、垂多少；最後一條是粗粗的電話線。 */
const LINES = [[-2.7, 0.5, 0.045, 1.5], [-0.9, 0.5, 0.045, 1.7], [1.2, 0.5, 0.045, 1.4], [-1.7, 3.9, 0.06, 1.8], [-0.5, 11, 0.1, 1.6]] as const;

/** 對岸單行道旁的電線桿：一根水泥桿、兩道橫擔，隔一根掛一個變壓器；電線從這根垂到那根。 */
export function farPoles(parts: Parts, detail: VehicleDetail, rng: Rng): void {
  const high = detail === 'high';
  const [x, top, pitch] = [77.8, 33.5, 53];
  const poles = Array.from({ length: 9 }, (_, index) => (index - 4) * pitch + 9 + 6 * (rng() - 0.5));
  poles.forEach((z, index) => {
    const color = shade(0xa09c93, 0.94 + 0.12 * rng());
    parts.matte.push(tube(0.32, 0.55, top, x, 0.4, z, color, high ? 9 : 4));
    for (const [arm, y] of [top - 0.8, top - 4.2].slice(0, high ? 2 : 1).entries()) {
      parts.trim.push(only(block(x - 2.9 + arm, x + 1.4, y - 0.15, y + 0.15, z - 0.55, z - 0.3, 0x7c807e), 'left', 'right', 'front', 'back'));
    }
    if (high && index % 2 === 1) {
      parts.trim.push(...transformerCan(0, 0, 0, 'low').map((piece) => piece.rotateY(-Math.PI / 2).translate(x - 1.3, top - 10.5, z)));
    }
    const next = poles[index + 1];
    if (high && next !== undefined) {
      for (const [dx, under, radius, sag] of LINES) {
        parts.wires.push(wire(new Vector3(x + dx, top - under, z - 0.4), new Vector3(x + dx, top - under, next - 0.4), radius, sag, 'low'));
      }
    }
  });
}
