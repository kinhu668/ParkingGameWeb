// 3-4 頂樓（garageRooftop.ts）各個檔案共用的尺寸、顏色與小零件。用關卡的座標（英尺）與真的高度：
// z = 0 以南的半層是 y = 0，以北的是 5 ft；北是 −Z。
import { addParts, createParts, type BuildingBlock, type Parts } from './storefrontKit';

export const RISE = 5;
/** 矮牆的內側；坡道的兩端。 */
export const [WEST, EAST, NORTH, SOUTH] = [-78, 34.5, -54, 54] as const;
export const RAMP_END = 18;
/** 矮牆高 3 ft 6 in。 */
export const PARAPET = 3.5;
export const HIGH = RISE + PARAPET;
/** 往樓下的坡道口，上緣的樑底多高。 */
export const HEAD = 3.4;
/** 坡道的折點：從南往北，z 與高度；頭尾各 8 ft 是一半的坡度。往樓下的那兩條往北是下坡，高度相反。 */
export const PROFILE = [
  [RAMP_END, 0],
  [10, RISE / 7],
  [-10, (RISE * 6) / 7],
  [-RAMP_END, RISE],
] as const;
/** 連著兩個半層的坡道、往樓下的坡道。 */
export const BETWEEN = [[-6, 6], [-62, -50]] as const;
export const DOWNSTAIRS = [[8, 20], [-76, -64]] as const;

/** 坡道在 z 的高度（連著兩個半層的那兩條；往樓下的是它的負數）；坡道外面是兩頭的高度。 */
export function rampY(z: number): number {
  const at = Math.min(RAMP_END, Math.max(-RAMP_END, z));
  const next = Math.max(1, PROFILE.findIndex(([end]) => end <= at));
  const [[southZ, southY], [northZ, northY]] = [PROFILE[next - 1] ?? PROFILE[0], PROFILE[next] ?? PROFILE[3]];
  return southY + ((northY - southY) * (southZ - at)) / (southZ - northZ);
}

/** 樓梯與電梯：門往裡退 3 ft，走出來不會直接踩進車道。 */
export const TOWER_TOP = RISE + 13;
export const TOWER: readonly BuildingBlock[] = [
  { x0: 4.75, x1: 8, back: NORTH, front: -36, base: RISE, top: TOWER_TOP },
  { x0: 15, x1: 23, back: NORTH, front: -36, base: RISE, top: TOWER_TOP },
  { x0: 8, x1: 15, back: NORTH, front: -39, base: RISE, top: TOWER_TOP },
  { x0: 8, x1: 15, back: -39, front: -36, base: RISE + 8.2, top: TOWER_TOP },
];

/** 五樓的識別色：深紫。 */
export const VIOLET = 0x54478f;

/** 牆朝哪一邊，從朝南（+Z）轉多少。 */
const TURNS = { south: 0, east: Math.PI / 2, north: Math.PI, west: -Math.PI / 2 } as const;
export type Side = keyof typeof TURNS;

/**
 * 一面牆上的東西：照「牆面是 z = 0、朝 +Z、x 往看的人的右手邊」做好，再轉過去；lift 是地面多高。
 * plane 是牆面在哪裡：朝南、朝北的是 z，朝東、朝西的是 x。轉過以後的 x：朝南的是關卡的 x，朝北 −x，朝西 z，朝東 −z。
 */
export function onWall(parts: Parts, side: Side, plane: number, lift: number, build: (wall: Parts) => void): void {
  const wall = createParts();
  build(wall);
  const flat = side === 'south' || side === 'north';
  addParts(parts, wall, (piece) => piece.rotateY(TURNS[side]).translate(flat ? 0 : plane, lift, flat ? plane : 0));
}
