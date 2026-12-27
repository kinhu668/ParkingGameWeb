// PICKLE ROCKET 的燈與擋光的盒子（render/lightBake.ts）：每一盞在 pickle*.ts 裡都有看得到的燈具。座標見 pickleKit.ts。
import type { LightPanel } from '../render/lightBake';
import { PIERS, ROOF, SHOP } from './pickleKit';
import { PYLON, PYLON_SIGN } from './picklePylon';
import { PORCH_LAMP, VALLEYS } from './pickleRoof';
import { EAVE_SIGN } from './pickleSigns';
import type { BuildingBlock } from './storefrontKit';

const [NORTH, EAST, SOUTH] = [0, 90, 180];
/** 店裡的光、霓虹。 */
const [WARM, RED, GREEN, AMBER] = [0xffd39a, 0xff3a1c, 0x4cff8a, 0xff9a3a];

export const PICKLE_ROCKET_LIGHTS: readonly LightPanel[] = [
  // 東面四扇窗、南面兩大片落地窗與門。
  ...PIERS.slice(0, -1).map((pier): LightPanel => ({ at: [SHOP.east + 0.45, 6.7, -pier - 6.7], facing: EAST, size: [10.8, 7.6], color: WARM, strength: 1.9 })),
  ...[-9.7, 9.7].map((x): LightPanel => ({ at: [x, 5.6, 0.5], facing: SOUTH, size: [12.4, 9.8], color: WARM, strength: 1.9 })),
  { at: [0, 4.2, 0.5], facing: SOUTH, size: [5, 7.4], color: WARM, strength: 1 },
  // 折板底下的三角玻璃，照亮前後的挑簷。
  { at: [0, 13.2, 0.6], facing: SOUTH, size: [35, 2.4], color: WARM, strength: 1 },
  { at: [0, 13.2, SHOP.north - 0.6], facing: NORTH, size: [35, 2.4], color: WARM, strength: 0.6 },
  // 東簷底下的綠霓虹與簷上的字；前後山牆的紅霓虹。
  { at: [ROOF.half + 0.6, 12.1, -26], facing: 'down', size: [0.6, 64], color: GREEN, strength: 0.55 },
  { at: [EAVE_SIGN.x + 0.8, EAVE_SIGN.y + 1.2, EAVE_SIGN.z], facing: EAST, size: [2 * EAVE_SIGN.half, 2.3], color: 0xffd9cc, strength: 0.9 },
  { at: [0, 14, ROOF.south + 0.6], facing: SOUTH, size: [45, 1.6], color: RED, strength: 0.6 },
  { at: [0, 14, ROOF.north - 0.6], facing: NORTH, size: [45, 1.6], color: RED, strength: 0.45 },
  // 正門上方的燈箱。
  { at: [0, 21.9, 3.6], facing: SOUTH, size: [26, 4], color: 0x9affa8, strength: 0.8 },
  ...VALLEYS.map((x): LightPanel => ({ at: [x, PORCH_LAMP.y - 0.05, PORCH_LAMP.z], facing: 'down', size: [0.6, 0.6], color: 0xffe2b4, strength: 1.1 })),
  // 取餐窗、雨棚底下的兩盞燈、PICK UP 燈箱。
  { at: [-3, 5.3, -64.9], facing: NORTH, size: [5, 3.8], color: WARM, strength: 1.4 },
  ...[-1.2, -4.8].map((x): LightPanel => ({ at: [x, 8.7, -65.5], facing: 'down', size: [0.5, 0.5], color: 0xffe2b4, strength: 0.6 })),
  { at: [-3, 11.7, -64.9], facing: NORTH, size: [8.6, 1.6], color: 0xffdcae, strength: 0.7 },
  // 西邊員工門上的燈。
  { at: [SHOP.west - 1, 8.1, -32.6], facing: 'down', size: [0.6, 0.6], color: 0xffd9a0, strength: 0.7 },
  // 高招牌：DRIVE THRU 的兩面、火焰、黃瓜上的綠霓虹。
  ...([[NORTH, -1], [SOUTH, 1]] as const).map(([facing, side]): LightPanel => ({ at: [PYLON.x, 12.3, PYLON.z + side * (PYLON_SIGN.out + 0.4)], facing, size: [5.8, 3.3], color: RED, strength: 0.8 })),
  { at: [23.6, 18.2, PYLON.z], facing: 'all', size: [2, 2], color: AMBER, strength: 0.7 },
  ...([[NORTH, 0, -3.4], [SOUTH, 0, 3.4], [EAST, 3.6, 0]] as const).map(([facing, dx, dz]): LightPanel => ({ at: [27.6 + dx, 25.5, PYLON.z + dz], facing, size: [5, 7], color: GREEN, strength: 0.4 })),
];

export const PICKLE_ROCKET_SOLIDS: readonly BuildingBlock[] = [
  { x0: SHOP.west + 0.1, x1: SHOP.east - 0.1, back: SHOP.north + 0.1, front: SHOP.south - 0.1, top: 12 },
  // 折板屋頂當成一片平的。
  { x0: -ROOF.half + 0.2, x1: ROOF.half - 0.2, back: ROOF.north + 0.2, front: ROOF.south - 0.2, base: 14, top: 16.4 },
  // 取餐窗、屋頂的圍板、正門上方的燈箱、高招牌的燈箱。
  { x0: -9, x1: 3, back: -64.3, front: SHOP.north, top: 10 },
  { x0: -15.1, x1: -0.2, back: -51, front: -30, base: 16, top: 21.2 },
  { x0: -13.2, x1: 13.2, back: 2.3, front: 3, base: 19.7, top: 24 },
  { x0: PYLON.x - PYLON_SIGN.half, x1: PYLON.x + PYLON_SIGN.half, back: PYLON.z - PYLON_SIGN.out, front: PYLON.z + PYLON_SIGN.out, base: PYLON_SIGN.y0, top: PYLON_SIGN.y1 },
  // 西邊的垃圾間。
  { x0: -28.9, x1: -18, back: -54.4, front: -42, top: 6.2 },
];
