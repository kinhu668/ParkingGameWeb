// 鐵門後面的院子（clubSide.ts）：凸出來的碼頭、紙箱壓縮機與它的貨櫃、等著回收的紙磚、警衛亭。只隔著鐵門看得到，背後的面都省掉。
// 地是平的，所以碼頭的地板比院子高 4 ft，另外凸出來一間：拖車的後輪才不用開上人行道。單位是英尺，用關卡的座標。
import { type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { tinge } from './backyardHouses';
import { BLOCKWORK, CAP, CONCRETE, knob, TEAL, TPO, wallPack } from './clubFront';
import { bollard, EAST, fixed, place, standing, WALK_Y, WALL_X, type SideParts } from './clubSideKit';
import { face, fluorescent, item, lightRoom, roomShell } from './interiorKit';
import { bar, block, only, shade } from './partShapes';
import { flatNumber } from './signLetters';
import { panel, stain, wall, type BuildingBlock } from './storefrontKit';
import { pipe } from './tubes';

/** 碼頭那一間：朝東的牆、南北兩端、牆頂。 */
const DOCK = { front: -0.5, south: -76, north: -114, top: 17 } as const;

/** 壓縮機的貨櫃。 */
const BOX = { x0: 0.8, x1: 8.8, z0: -72.5, z1: -50.6, low: 0.7, high: 8.3 } as const;
/** 擋鏡頭的方塊：碼頭與門後面的貨櫃。 */
export const YARD_BLOCKS: readonly BuildingBlock[] = [
  { x0: WALL_X, x1: DOCK.front, front: DOCK.south, back: DOCK.north, top: DOCK.top },
  { x0: BOX.x0, x1: BOX.x1, front: BOX.z1, back: BOX.z0, top: BOX.high },
];

/** 碼頭：矮一截的一間，兩個門口都停著拖車；南邊有鐵樓梯上去的小門。 */
function dockHouse(parts: SideParts, lampsLit: boolean, detail: VehicleDetail): void {
  const { front, south, north, top } = DOCK;
  const tan = shade(CONCRETE, 0.97);
  parts.stucco.push(
    only(block(WALL_X, front, 4.7, top - 0.5, north, south, tan), 'front', 'back', 'right'),
    only(block(WALL_X, front, 0, 4.7, north, south, BLOCKWORK), 'front', 'back', 'right'),
  );
  parts.trim.push(
    only(block(WALL_X, front + 0.2, top - 0.5, top, north - 0.2, south + 0.2, CAP), 'front', 'back', 'right', 'down'),
    only(block(WALL_X, front + 0.2, top - 0.02, top, north - 0.2, south + 0.2, shade(TPO, 0.9)), 'up'),
    only(block(WALL_X, front + 0.12, 13.6, 14.3, north - 0.12, south + 0.12, TEAL), 'front', 'back', 'right', 'up', 'down'),
  );
  // 拖車貼著的門：黑色的泡棉墊、門楣上的號碼、旁邊的紅綠燈。
  for (const [index, z] of [-86, -104].entries()) {
    place(parts, EAST, [front, 0, z], (side) => {
      side.matte.push(
        ...[-5.2, 4].map((x) => fixed(x, x + 1.2, 3.4, 13.4, 0, 1.3, 0x202123)),
        fixed(-5.2, 5.2, 13.2, 14.7, 0, 1.2, 0x26282a),
        ...[-3.4, 2.4].map((x) => fixed(x, x + 1, 2.9, 3.9, 0, 0.5, 0x17181a)),
      );
      side.trim.push(fixed(-0.8, 0.8, 14.75, 16.1, 0, 0.1, 0xdcd8cc), flatNumber(index + 1, 0, 15.42, 0.18, 1, 0x24282a), fixed(5.6, 6, 6, 7.1, 0, 0.3, 0x2c3032));
      side.enamel.push(panel(5.68, 5.92, 6.62, 6.86, 0.38, 0xb8281d), panel(5.68, 5.92, 6.24, 6.48, 0.38, 0x1f4a33));
    });
  }
  // 南端：樓梯、平台、欄杆與門。
  place(parts, 0, [0, 0, south], (side) => {
    const [x0, x1, floor] = [-9.2, -5.4, 4.2];
    side.trim.push(
      fixed(x0 + 0.2, x0 + 3.5, floor, floor + 7.2, -0.02, 0.08, 0x4b534f),
      fixed(x0 + 0.42, x0 + 3.28, floor, floor + 7, 0.02, 0.12, 0x66716c),
      fixed(x0 + 2.8, x0 + 2.95, floor + 3.1, floor + 3.5, 0.12, 0.26, 0xb3b5af),
    );
    side.stone.push(standing(x0, x1, WALK_Y, floor, 0.05, 4, 0xb0a896));
    for (let step = 1; step < 6; step += 1) {
      side.stone.push(standing(x1 + (step - 1) * 0.92, x1 + step * 0.92, WALK_Y, floor - step * 0.62, 0.05, 4, 0xb0a896));
    }
    const sides = detail === 'low' ? 4 : 7;
    for (const lift of [1.8, 3.4]) {
      const y = floor + lift;
      side.trim.push(pipe([[x0 + 0.1, y, 0.2], [x0 + 0.1, y, 3.85], [x1, y, 3.85], [x1 + 4.4, WALK_Y + lift + 0.2, 3.85]], 0.065, 0xc99a2a, sides));
    }
    for (const [x, base] of [[x0 + 0.1, floor], [x1, floor], [x1 + 2.2, 2.4], [x1 + 4.4, WALK_Y]] as const) {
      side.trim.push(pipe([[x, base, 3.85], [x, base + 3.4, 3.85]], 0.065, 0xc99a2a, sides, 'open'));
    }
    wallPack(side, x0 + 1.9, 12.3, 0, 13.6, lampsLit);
    side.stains.push(stain(-4, 7, 13.5, 6, 4, 0, 911));
  });
}

/** 紙箱壓縮機的貨櫃：密閉的鋼板箱、一根一根的肋、尾門與勒緊它的扣、底下的鐵輪。南端朝著鐵門。 */
function receiver(parts: SideParts, detail: VehicleDetail): void {
  const paint = 0x3f5d57;
  const { x0, x1, z0, z1, low, high } = BOX;
  const worn = (x: number, y: number, z: number): number => 0.86 + 0.2 * Math.abs(Math.sin(x * 1.7 + y * 0.9 + z * 0.6)) - (y < 1.6 ? 0.2 : 0);
  const ribs: BufferGeometry[] = [];
  const pitch = detail === 'low' ? 4.4 : 2.2;
  for (let z = z1 - 0.3; z > z0; z -= pitch) {
    ribs.push(
      only(block(x1, x1 + 0.22, low, high, z - 0.16, z + 0.16, shade(paint, 1.05)), 'right', 'front', 'back', 'up'),
      only(block(x0 - 0.22, x0, low, high, z - 0.16, z + 0.16, shade(paint, 1.05)), 'left', 'front', 'back', 'up'),
      only(block(x0, x1, high, high + 0.2, z - 0.16, z + 0.16, shade(paint, 1.05)), 'up', 'front', 'back'),
    );
  }
  const door = [x0, x0 + 2, x0 + 4, x1 - 2.2, x1 - 0.2].map((x) => fixed(x, x + 0.2, low + 0.1, high - 0.1, z1, z1 + 0.22, shade(paint, 1.06)));
  const bands = [low + 0.05, 3.2, 5.7, high - 0.3].map((y) => fixed(x0, x1, y, y + 0.24, z1, z1 + 0.2, shade(paint, 1.03)));
  parts.metal.push(
    // 壓縮機的貨櫃是密閉的：頂也是鋼板。
    ...[only(block(x0, x1, low, high, z0, z1, paint), 'front', 'back', 'left', 'right', 'up'), ...ribs, ...door, ...bands].map((piece) => tinge(piece, worn)),
    // 尾門的鉸鏈、勒緊的扣與拉桿。
    ...[2, 4.4, 6.8].map((y) => fixed(x0 - 0.1, x0 + 0.24, y, y + 0.4, z1 + 0.2, z1 + 0.42, 0x2b302f)),
    ...[2.4, 6.2].map((y) => bar([x1 - 0.5, y, z1 + 0.35], [x1 + 0.12, y + 0.5, z1 + 0.35], 0.16, 0x2b302f)),
    ...[x0 + 0.9, x1 - 0.9].map((x) => knob(0, 0, -0.3, 0.3, 0.36, 0x3a3532, detail === 'low' ? 7 : 12).rotateY(Math.PI / 2).translate(x, 0.36, z1 - 1.2)),
    ...[x0 + 0.6, x1 - 0.9].map((x) => only(block(x, x + 0.3, 0.3, low, z0, z1 - 2, 0x2b302f), 'front', 'left', 'right')),
  );
  // 後面的壓縮機：進料口接進牆裡。
  parts.metal.push(only(block(x0 + 1, x1 - 1, 0, 5.6, z0 - 3.4, z0, 0x6d7472), 'front', 'left', 'right', 'up'));
}

/** 一塊紙磚：壓扁的紙箱一層一層，深淺都不同，四道鐵絲勒進去。 */
function bale(parts: SideParts, [x, y, z]: readonly [number, number, number], detail: VehicleDetail, rng: Rng): void {
  const [half, tall, deep] = [2.35, 2.45, 1.9];
  const layers = detail === 'low' ? 3 : 9;
  for (let layer = 0; layer < layers; layer += 1) {
    const [y0, y1] = [y + (layer / layers) * tall, y + ((layer + 1) / layers) * tall];
    const out = 0.09 * rng();
    const color = shade([0xa07e56, 0x8e6e4a, 0xb0905f, 0x7f6a50, 0xa99a84][Math.floor(rng() * 5)] ?? 0xa07e56, 0.86 + 0.24 * rng());
    const slab = block(x - half - out, x + half + 0.09 * rng(), y0, y1, z - deep - out, z + deep + 0.09 * rng(), color);
    parts.matte.push(only(slab, 'front', 'right', 'back', ...(layer === layers - 1 ? (['up'] as const) : [])));
  }
  for (const dx of detail === 'low' ? [] : [-1.5, -0.5, 0.5, 1.5]) {
    parts.metal.push(panel(x + dx - 0.02, x + dx + 0.02, y, y + tall, z + deep + 0.1, 0x3c3a37));
  }
}

function bales(parts: SideParts, detail: VehicleDetail): void {
  const rng = createRng(0xba1e);
  for (const [z, high] of [[-59.4, 2], [-63.5, 3], [-67.6, 3]] as const) {
    for (let level = 0; level < high; level += 1) {
      bale(parts, [-6.9 + 0.3 * (rng() - 0.5), WALK_Y + level * 2.47, z + 0.2 * (rng() - 0.5)], detail, rng);
    }
  }
}

/** 警衛亭：組合屋，三面窗，裡面有桌子、螢幕與椅子；屋頂上一台小冷氣。 */
function guardShack(parts: SideParts): void {
  const [x0, x1, z0, z1] = [-9.2, -3.6, -55.2, -49.2];
  const [base, sill, head, eave] = [WALK_Y + 0.15, 3.9, 7.7, 8.4];
  const cream = 0xcfc8b4;
  const middle = [(x0 + x1) / 2, (z0 + z1) / 2] as const;
  const [wide, long] = [(x1 - x0) / 2, (z1 - z0) / 2];
  parts.stone.push(standing(x0 - 0.3, x1 + 0.3, WALK_Y, base, z0 - 0.3, z1 + 0.3, 0xb0a896));
  // 南面與東面各一扇大窗；東面是拉門，下半是鐵板。
  for (const [turn, half, out] of [[0, wide, long], [EAST, long, wide]] as const) {
    place(parts, turn, [middle[0], 0, middle[1]], (side) => {
      side.trim.push(
        wall([-half, half, base, eave], out, cream, [[-half + 0.45, half - 0.45, sill, head]], 0.2),
        fixed(-half + 0.35, half - 0.35, sill - 0.1, sill, out, out + 0.12, 0x7c8380),
        fixed(-0.05, 0.05, sill, head, out - 0.12, out + 0.04, 0x7c8380),
      );
      side.glass.push(panel(-half + 0.45, half - 0.45, sill, head, out - 0.12, 0xffffff));
    });
  }
  parts.trim.push(
    only(block(x0, x1, base, eave, z0, z1, cream), 'back', 'left'),
    block(x0 - 0.6, x1 + 0.6, eave, eave + 0.4, z0 - 0.6, z1 + 0.6, TEAL),
    only(block(x0 + 1.2, x1 - 1.6, eave + 0.4, eave + 1.5, z0 + 1.4, z1 - 1.8, 0xbdbfb8), 'front', 'left', 'right', 'back', 'up'),
  );
  const room = [
    ...roomShell({ x0: x0 + 0.1, x1: x1 - 0.1, frontZ: z1 - 0.2, backZ: z0 + 0.1, ceiling: 8, floorColor: 0x6d675c, wallColor: 0xb9b3a3, ceilingColor: 0xb0aca0 }),
    item(x0 + 0.3, x1 - 1.6, 3.3, 3.45, z1 - 2.1, z1 - 0.4, 0x6b5640),
    item(x0 + 1, x0 + 2.5, 3.6, 4.6, z1 - 1.5, z1 - 1.3, 0x1c1e20),
    face(x0 + 1.08, x0 + 2.42, 3.68, 4.52, z1 - 1.28, 0x3d5a66),
    item(x0 + 2.2, x0 + 3.6, 2.2, 4.9, z0 + 2, z0 + 2.3, 0x2c3236),
  ];
  parts.inside.push(...lightRoom(room, [0.6, 0.58, 0.52], z0), fluorescent((x0 + x1) / 2, 7.85, (z0 + z1) / 2, 3, [1.7, 1.7, 1.6]));
}

export function yard(parts: SideParts, lampsLit: boolean, detail: VehicleDetail): void {
  dockHouse(parts, lampsLit, detail);
  receiver(parts, detail);
  bales(parts, detail);
  guardShack(parts);
  for (const z of [-73.6, -117]) {
    bollard(parts, 0.9, z, 3.6, detail);
  }
}
