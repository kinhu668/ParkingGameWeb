// 3-2 南邊的兩個房間裡面：儲藏室（架子、木箱、鐵桶）與候車室（櫃檯、紅沙發、飲料冰箱、掛畫）。單位是英尺，y = 0 是地面。
// 平常隔著窗子看到一點；屋頂看穿的時候從上面看得到整間。
import { Vector3 } from 'three';
import { createRng, type Rng } from '../core/rng';
import { EAST, place, turned, WEST, type AlleyParts } from './alleyKit';
import { grain, timber } from './backyardHouses';
import { SIDES } from './brickGarageKit';
import { partsShelf } from './brickGarageTuning';
import { glowing, stocked } from './interiorKit';
import { block, only, polygons, shade } from './partShapes';
import { panel, tube, type BuildingOptions } from './storefrontKit';

/** 木板條釘的箱子。 */
function crate(parts: AlleyParts, x: number, y: number, z: number, [wide, high, deep]: readonly [number, number, number], turn: number, rng: Rng): void {
  const [w, d] = [wide / 2, deep / 2];
  const wood = shade(0x8a6a45, 0.8 + 0.35 * rng());
  const side: AlleyParts['wood'] = [timber([-w, w], [0, high], [-d, d], wood, rng, ...SIDES, 'up')];
  for (const dy of [0.04, high - 0.3]) {
    side.push(timber([-w - 0.04, w + 0.04], [dy, dy + 0.26], [-d - 0.04, d + 0.04], shade(wood, 1.15), rng, ...SIDES, 'up'));
  }
  parts.wood.push(...side.map((piece) => piece.rotateY(turn).translate(x, y, z)));
}

function storeroom(parts: AlleyParts, low: boolean, rng: Rng): void {
  place(parts, EAST, -47.9, 59.5, (side) => partsShelf(side, 8.6, low, rng));
  if (!low) {
    place(parts, WEST, -28.1, 60, (side) => partsShelf(side, 8.6, low, rng));
  }
  for (const [x, y, z, size, turn] of [
    [-41, 0, 64.6, [3, 2.4, 2.4], 0.04], [-37.4, 0, 64.8, [2.6, 2, 2.2], -0.1], [-40.6, 2.4, 64.7, [2, 1.6, 1.8], 0.2], [-34, 0, 64.4, [2.4, 2.4, 2.4], 0.3],
  ] as const) {
    crate(parts, x, y, z, size, turn, rng);
  }
  // 鐵桶：桶身兩圈凸起來的箍。
  const barrel: [number, number][] = low ? [[0.95, 0], [0.95, 2.8], [0, 2.8]] : [[0.95, 0], [0.95, 0.9], [1, 0.95], [0.95, 1], [0.95, 1.9], [1, 1.95], [0.95, 2], [0.95, 2.8], [0.88, 2.84], [0, 2.8]];
  for (const [x, z, color] of [[-44.6, 54.2, 0x2f4a63], [-42.4, 54.1, 0x8c2a22], [-43.4, 56, 0x3c4a40]] as const) {
    parts.trim.push(turned(barrel, x, 0, z, color, low ? 8 : 16));
  }
}

/** 紅色的皮沙發：底座、靠背、扶手、三塊坐墊；背對街。朝 −Z。 */
function sofa(parts: AlleyParts, x0: number, x1: number, z0: number, z1: number): void {
  const red = 0x8a3b30;
  const cushion = (x1 - x0 - 1.6) / 3;
  parts.matte.push(
    only(block(x0 + 0.1, x1 - 0.1, 0.25, 1, z0 + 0.3, z1, shade(red, 0.8)), ...SIDES),
    only(block(x0, x1, 0.25, 2.9, z1 - 0.8, z1, red), ...SIDES, 'up'),
    ...[x0, x1 - 0.8].map((x) => only(block(x, x + 0.8, 0.25, 2.1, z0, z1 - 0.8, red), ...SIDES, 'up')),
    ...[0, 1, 2].flatMap((index) => {
      const left = x0 + 0.8 + index * cushion + 0.03;
      return [
        only(block(left, left + cushion - 0.06, 1, 1.55, z0 + 0.1, z1 - 0.8, shade(red, 1.12)), ...SIDES, 'up'),
        only(block(left, left + cushion - 0.06, 1.55, 2.75, z1 - 1.3, z1 - 0.8, shade(red, 1.05)), ...SIDES, 'up'),
      ];
    }),
  );
}

/** 飲料冰箱：玻璃門後面亮著的四層。朝 +Z，背在 z = 0。 */
function drinksFridge(parts: AlleyParts): void {
  parts.trim.push(only(block(-1.25, 1.25, 0.1, 6.4, 0, 2.2, 0x2a2d30), ...SIDES, 'up'), only(block(-1.25, 1.25, 5.7, 6.4, 2.2, 2.24, 0x9c231b), 'front', 'up', 'down'));
  parts.inside.push(glowing(panel(-1.08, 1.08, 0.7, 5.6, 2.21, 0xffffff), [0.75, 0.9, 1]), stocked([-1.02, 2.25], [1.02, 2.25], 0.75, 4, 0, 0.3));
  parts.trim.push(...[1.9, 3.1, 4.4].map((y) => only(block(-1.08, 1.08, y, y + 0.06, 2.25, 2.28, 0xb9bcbd), 'front', 'up')));
}

/** 牆上一張裱框的老照片：天空、山、一台車的側影。朝 +Z，在 z = 0。 */
function framed(parts: AlleyParts, x: number, y: number, wide: number, high: number, [sky, land, car]: readonly [number, number, number]): void {
  const [w, h] = [wide / 2, high / 2];
  parts.matte.push(only(block(x - w - 0.12, x + w + 0.12, y - h - 0.12, y + h + 0.12, 0.02, 0.1, 0x3a2a1c), 'front', 'left', 'right', 'up', 'down'), panel(x - w, x + w, y - h, y + h, 0.12, sky));
  const shape = (points: readonly (readonly [number, number])[], out: number, color: number): void => void parts.matte.push(polygons([points.map(([u, v]) => new Vector3(x + u * w, y + v * h, out))], color));
  shape([[-1, -1], [1, -1], [1, -0.1], [0.3, 0.3], [-0.2, 0], [-0.6, 0.45], [-1, 0.1]], 0.14, land);
  shape([[-0.7, -0.62], [0.72, -0.62], [0.72, -0.34], [0.4, -0.26], [0.1, 0.02], [-0.3, 0.02], [-0.47, -0.2], [-0.7, -0.36]], 0.16, car);
}

function waitingRoom(parts: AlleyParts, options: BuildingOptions, rng: Rng): void {
  const low = options.detail === 'low';
  // 木地板：東西向的長條。
  const wide = low ? 2.5 : 0.94;
  for (let z = 52; z < 66.99; z += wide) {
    const joint = -10 + 37 * (0.25 + 0.5 * rng());
    for (const [a, b] of [[-10, joint], [joint, 27]] as const) {
      parts.wood.push(grain(only(block(a, b, 0, 0.05, z, Math.min(67, z + wide), shade(0x9a7448, 0.8 + 0.34 * rng())), 'up'), 0, rng));
    }
  }
  // 櫃檯：直條木板的正面、深色檯面、螢幕、檯鈴、一疊單子。
  parts.wood.push(
    timber([-4, 6], [0.05, 3.3], [55.2, 57.8], 0x6d4a30, rng, ...SIDES),
    ...(low ? [] : Array.from({ length: 12 }, (_, index) => timber([-3.9 + index * 0.83, -3.3 + index * 0.83], [0.4, 3], [55.12, 55.2], 0x7a5538, rng, 'back', 'left', 'right', 'up'))),
  );
  parts.matte.push(
    only(block(-4.15, 6.15, 3.3, 3.48, 55, 58, 0x2f241b), ...SIDES, 'up', 'down'),
    only(block(3.6, 5.2, 3.55, 4.7, 56.4, 56.5, 0x17191b), ...SIDES, 'up'),
    only(block(4.2, 4.6, 3.48, 3.6, 56.2, 56.7, 0x17191b), ...SIDES, 'up'),
    only(block(-2.6, -1.8, 3.48, 3.6, 55.8, 56.9, 0xd4cfc0), ...SIDES, 'up'),
    only(block(0.4, 1.2, 3.48, 3.54, 55.7, 56.7, 0x2f4a63), ...SIDES, 'up'),
  );
  parts.metal.push(tube(0.12, 0.2, 0.14, 2, 3.48, 55.6, 0xb59a4a, low ? 6 : 12));
  sofa(parts, 10, 22, 62, 65);
  // 地毯、茶几、雜誌。
  parts.matte.push(
    only(block(10.5, 21.5, 0.05, 0.09, 57, 62.6, 0x4a5a62), 'up'),
    only(block(11.2, 20.8, 0.09, 0.115, 57.6, 62, 0x6e7a78), 'up'),
    only(block(13.6, 18.4, 1.25, 1.4, 58.6, 60.6, 0x5a3f28), ...SIDES, 'up', 'down'),
    ...[13.8, 18.04].flatMap((x) => [58.8, 60.24].map((z) => only(block(x, x + 0.16, 0.09, 1.25, z, z + 0.16, 0x3f2c1c), ...SIDES))),
    ...([[14.2, 0xa3231c, 0.2], [15.4, 0x2f5d6b, -0.3], [16.6, 0xcaa02c, 0.1]] as const).map(([x, color, turn]) => only(block(-0.35, 0.35, 0, 0.04, -0.48, 0.48, color), ...SIDES, 'up').rotateY(turn).translate(x, 1.41, 59.5)),
  );
  place(parts, WEST, 26.9, 56, (side) => {
    drinksFridge(side);
    framed(side, 5, 5.4, 2.6, 1.8, [0xc7b58e, 0x6a5a45, 0xa3231c]);
    framed(side, 8.4, 5.4, 2, 1.5, [0x9fb0b4, 0x4a5a52, 0x23418f]);
  });
  place(parts, EAST, -9.9, 59.5, (side) => {
    framed(side, -3.6, 5.3, 3.4, 2.3, [0xb9c4c0, 0x5d6b52, 0xd8a11a]);
    framed(side, 1.2, 5.3, 2, 1.5, [0xd2c3a0, 0x7a5a42, 0x2f4a3f]);
    // 一排扶手椅。
    for (const z of [-2, 0.4, 2.8]) {
      side.matte.push(only(block(z - 0.95, z + 0.95, 1.35, 1.6, 0.4, 2.2, 0x37474d), ...SIDES, 'up'), only(block(z - 0.95, z + 0.95, 1.6, 3, 0.4, 0.62, 0x37474d), ...SIDES, 'up'));
      side.metal.push(...[-0.8, 0.8].flatMap((dx) => [0.55, 2.05].map((dz) => only(block(z + dx - 0.05, z + dx + 0.05, 0.05, 1.35, dz - 0.05, dz + 0.05, 0x9a9d9f), ...SIDES))));
    }
  });
}

export function southRooms(room: AlleyParts, options: BuildingOptions): void {
  const rng = createRng(0x3290);
  storeroom(room, options.detail === 'low', rng);
  waitingRoom(room, options, rng);
}
