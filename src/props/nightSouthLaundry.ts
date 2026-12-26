// 2-2 的自助洗衣 Midnight Suds：五〇年代的灰泥方盒子，鋁框大玻璃、扁平的鋁雨棚，棚頂上立著一排霓虹字、月亮與泡泡；冷白的日光燈照著一排一排的滾筒洗衣機。
// 單位是英尺，座標與整排建築相同（nightSouth.ts）。
import { Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { LightPanel } from '../render/lightBake';
import { arc, turned, type AlleyParts } from './alleyKit';
import { dim } from './cinemaKit';
import type { Lamp } from './cinemaLobby';
import { fluorescent, glowing, GROCERY, pick, stocked } from './interiorKit';
import { bar, block, only, type BoxFace, type Point } from './partShapes';
import { lettering } from './signLetters';
import { addressPlate, airConditioner, glassDoor, panel, roofVent, shell, stain, wall, type BuildingBlock, type BuildingOptions } from './storefrontKit';
import { chamber, crate, emptyRoom, furnish, neonTube, neonWord, post, quad, rail, round, sash, sheet, side, slab, spread, type Room } from './nightSouthKit';
import { polygons, shade } from './victorianHouse';

const [X0, X1, TOP] = [4, 30, 20];
const WALL_Z = -0.3;
const SHOP = { x0: 5.4, x1: 28.6, sill: 1.2, door: 7.7, head: 9.6, z: -0.8 } as const;
const DOOR = { x0: 21.4, x1: 27.4 } as const;
const CANOPY = { y0: 10.35, y1: 11, front: 3.7 } as const;
const SIGN = { y: 11.75, height: 1.95, z: 2.75 } as const;

const STUCCO = 0xc9c4b0;
const TEAL = 0x3f7f80;
const ALU = 0xa9adad;

export const LAUNDRY_SOLIDS: readonly BuildingBlock[] = [{ x0: X0, x1: X1, front: 0, back: -49, top: TOP }];

export const LAUNDRY_LIGHTS: readonly LightPanel[] = [
  { at: [(SHOP.x0 + SHOP.x1) / 2, 5.4, 0.15], facing: 180, size: [SHOP.x1 - SHOP.x0, 7.8], color: 0xdcebff, strength: 1.35 },
  // 雨棚底下的日光燈，棚頂上的霓虹字照著後面的浪板。
  { at: [17, CANOPY.y0 - 0.15, 1.7], facing: 'down', size: [23, 2.2], color: 0xdcebff, strength: 0.8 },
  { at: [17, 12.8, SIGN.z - 0.3], facing: 0, size: [23, 2], color: 0x5aa8ff, strength: 0.8 },
];

/** 小方磚：暗的灰縫上一格一格深淺不同的釉面磚。 */
function tiles([x0, x1, y0, y1]: readonly [number, number, number, number], z: number, size: number, color: number, rng: Rng): BufferGeometry {
  const [columns, rows] = [Math.max(1, Math.round((x1 - x0) / size)), Math.max(1, Math.round((y1 - y0) / size))];
  const [wide, tall] = [(x1 - x0) / columns, (y1 - y0) / rows];
  const faces = [quad(x0, x1, y0, y1, z - 0.01)];
  const colors = [shade(color, 0.45)];
  for (let cell = 0; cell < columns * rows; cell += 1) {
    const [x, y] = [x0 + (cell % columns) * wide, y0 + Math.floor(cell / columns) * tall];
    faces.push(quad(x + 0.02, x + wide - 0.02, y + 0.02, y + tall - 0.02, z));
    colors.push(shade(color, 0.82 + 0.36 * rng()));
  }
  return polygons(faces, colors);
}

/** 塑膠殼的椅子：背朝 +Z，圓角的椅背、椅面、四支細腳。直的 bar 朝 +Z 的面叫 down、朝 −Z 的叫 up；legs 是椅腳要畫的面。 */
function chair(x: number, z: number, color: number, low: boolean, legs: readonly BoxFace[] = low ? ['down'] : ['down', 'left', 'right']): BufferGeometry[] {
  const back: (readonly [number, number])[] = low
    ? [[-0.66, 1.6], [0.66, 1.6], [0.6, 2.9], [-0.6, 2.9]]
    : [[-0.55, 1.55], [0.55, 1.55], [0.68, 1.8], [0.66, 2.62], [0.52, 2.88], [0.28, 2.96], [-0.28, 2.96], [-0.52, 2.88], [-0.66, 2.62], [-0.68, 1.8]];
  const at = (out: number) => back.map(([dx, y]) => new Vector3(x + dx, y, z + out + 0.1 * (y - 1.5)));
  return [
    polygons([at(0), at(-0.06).reverse()], [color, shade(color, 0.9)]),
    crate(x - 0.64, x + 0.64, 1.42, 1.52, z - 1.25, z - 0.02, color),
    ...[-0.52, 0.52].flatMap((dx) => [z - 1.1, z - 0.1].map((foot) => only(bar([x + dx * 1.12, 0, foot], [x + dx, 1.42, foot], 0.06, 0xb9bdbd), ...legs))),
  ];
}

// ── 正面 ─────────────────────────────────────────────────────────────────

function front(parts: AlleyParts, options: BuildingOptions, rng: Rng): void {
  const low = options.detail === 'low';
  const size = low ? 1 : 0.42;
  // 兩端貼磚的柱、窗下的磚。
  for (const [a, b] of [[X0, SHOP.x0], [SHOP.x1, X1]] as const) {
    parts.enamel.push(tiles([a, b, 0.4, CANOPY.y0], 0, size, TEAL, rng));
    parts.trim.push(only(block(a, b, 0.4, CANOPY.y0, SHOP.z, -0.01, shade(TEAL, 0.6)), 'left', 'right'));
    parts.stone.push(slab(a, b, 0, 0.4, SHOP.z, 0.04, 0x5f5f5b));
  }
  parts.enamel.push(tiles([SHOP.x0, DOOR.x0, 0.3, SHOP.sill - 0.12], WALL_Z, size, TEAL, rng));
  parts.stone.push(slab(SHOP.x0, DOOR.x0, 0, 0.3, SHOP.z, WALL_Z + 0.03, 0x5f5f5b));
  parts.trim.push(
    slab(SHOP.x0, DOOR.x0, SHOP.sill - 0.12, SHOP.sill, SHOP.z, WALL_Z + 0.12, ALU),
    rail(SHOP.x0, SHOP.x1, SHOP.head, CANOPY.y0, SHOP.z, WALL_Z, shade(ALU, 0.85)),
  );
  sash(parts, SHOP.z, spread(SHOP.x0 + 0.08, DOOR.x0, 3), [SHOP.sill + 0.06, SHOP.door, SHOP.head - 0.06], ALU, 0.16, 0.36, low);
  sash(parts, SHOP.z, [DOOR.x0, DOOR.x1], [SHOP.door, SHOP.head - 0.06], ALU, 0.16, 0.36, low);
  sash(parts, SHOP.z, [DOOR.x1, SHOP.x1 - 0.08], [0.06, SHOP.door, SHOP.head - 0.06], ALU, 0.16, 0.36, low);
  const middle = (DOOR.x0 + DOOR.x1) / 2;
  glassDoor(parts, DOOR.x0 + 0.08, middle - 0.02, SHOP.door - 0.1, SHOP.z, ALU, middle - 0.45);
  glassDoor(parts, middle + 0.02, DOOR.x1 - 0.08, SHOP.door - 0.1, SHOP.z, ALU, middle + 0.45);
  // 門上兩張貼紙（只有圖）：營業中的方塊與禁菸的紅圈。
  if (!low) {
    parts.matte.push(panel(middle + 0.5, middle + 1.1, 4.7, 5.5, SHOP.z + 0.02, 0xe7e2d2), panel(middle + 0.58, middle + 1.02, 5.05, 5.42, SHOP.z + 0.03, 0x2e6f8e), round(middle + 1.7, 5.1, SHOP.z + 0.02, 0.28, 0xb03a2c, 14), round(middle + 1.7, 5.1, SHOP.z + 0.03, 0.2, 0xe7e2d2, 14));
  }
  addressPlate(parts, 4.7, 7.4, 0.01);
  // 有人把一張椅子留在門外。
  parts.enamel.push(...chair(0, 0, 0xc8682f, low, ['up', 'left', 'right']).map((piece) => piece.rotateY(Math.PI + 0.35).translate(19.4, 0, 0.55)));
}

/** 扁平的鋁雨棚：三道凸線的邊、底下的日光燈、牆上斜拉的鋼條；棚頂上立著霓虹字、月亮與泡泡。 */
function canopy(parts: AlleyParts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const { y0, y1, front: out } = CANOPY;
  const [left, right] = [X0 + 0.35, X1 - 0.35];
  const light = options.lampsLit ? dim([2, 2.35, 2.8], low ? 0.62 : 1) : ([0.7, 0.72, 0.74] as const);
  parts.trim.push(
    only(block(left, right, y0, y1, WALL_Z, out, ALU), 'front', 'left', 'right', 'up'),
    only(block(left, right, y0, y1, WALL_Z, out, 0xe4e4dc), 'down'),
    ...(low ? [0.24] : [0.08, 0.28, 0.48]).map((up) => slab(left - 0.03, right + 0.03, y0 + up, y0 + up + 0.08, out, out + 0.05, shade(ALU, 1.2))),
  );
  for (const x of spread(left + 2.6, right - 2.6, 4)) {
    parts.inside.push(fluorescent(x, y0 - 0.15, 1.7, 4, light));
  }
  for (const x of [left + 0.7, 12.6, 21.4, right - 0.7]) {
    parts.steel.push(only(bar([x, 15.6, WALL_Z], [x, y1, out - 0.7], 0.08, 0x8d9191), 'left', 'right', 'up', 'down'), slab(x - 0.16, x + 0.16, 15.4, 15.8, WALL_Z, WALL_Z + 0.1, 0x8d9191));
  }
  // 字：深藍綠的鐵皮字，前面一圈霓虹；後面一根橫桿與短柱。
  const { y, z, height } = SIGN;
  const text = signText('city_street', 'MIDNIGHT SUDS');
  parts.letters.push(lettering(text, { x: 17, y, z, height, depth: 0.3, color: 0x24595f }, options.detail));
  parts.inside.push(...neonWord(text, 17, y, z + 0.36, height, 'blue', options, 0.13));
  parts.metal.push(rail(8.2, 25.8, y - 0.12, y, z - 0.05, z + 0.2, 0x35393a), rail(8.2, 25.8, y + 1.2, y + 1.3, z - 0.1, z, 0x35393a), ...spread(8.6, 25.4, 5).map((x) => only(block(x - 0.05, x + 0.05, y1, y + 1.9, z - 0.12, z, 0x35393a), 'front', 'left', 'right', 'back')));
  // 月亮：外弧與往右移的內弧；右端一串泡泡從字尾往上飄，越飄越大，大的裡面有一道反光。
  const steps = low ? 8 : 16;
  const moon = [6.35, 13.05] as const;
  const crescent: Point[] = [...arc(moon[0], moon[1], z + 0.2, 1.25, 48, 312, steps), ...arc(moon[0] + 0.62, moon[1], z + 0.2, 0.95, 283, 77, steps)];
  parts.inside.push(neonTube(crescent, 0.07, 'amber', options, true));
  for (const [x, up, radius] of [[26.55, 12.05, 0.2], [27.2, 12.75, 0.34], [28.3, 13.55, 0.6], [28.75, 12.35, 0.24]] as const) {
    parts.inside.push(neonTube(arc(x, up, z + 0.2, radius, 0, 360, low ? 8 : 14).slice(1), 0.05, 'ice', options, true));
    parts.metal.push(only(block(x - 0.03, x + 0.03, y1, up - radius, z, z + 0.06, 0x35393a), 'front', 'left', 'right'));
    if (radius > 0.3 && !low) {
      parts.inside.push(neonTube(arc(x, up, z + 0.2, radius * 0.62, 105, 170, 4), 0.035, 'ice', options));
    }
  }
  parts.metal.push(only(block(moon[0] - 0.36, moon[0] - 0.28, y1, moon[1] - 1.15, z, z + 0.08, 0x35393a), 'front', 'left', 'right'));
}

/** 雨棚以上：灰泥牆，中間一片凹進去的直浪板。 */
function upper(parts: AlleyParts, { detail }: BuildingOptions): void {
  const low = detail === 'low';
  const [a, b, c, d] = [SHOP.x0 + 0.2, SHOP.x1 - 0.2, CANOPY.y1 - 0.1, 17.4];
  parts.stucco.push(wall([X0, X1, CANOPY.y0, TOP - 0.3], 0, STUCCO, [[a, b, c, d]], 0.5));
  parts.metal.push(panel(a, b, c, d, -0.5, shade(TEAL, 0.75)));
  for (const x of spread(a + 0.4, b - 0.4, low ? 18 : 40)) {
    parts.metal.push(only(block(x - 0.13, x + 0.13, c, d, -0.5, -0.36, TEAL), 'front', 'left', 'right'));
  }
  parts.trim.push(slab(a - 0.14, b + 0.14, d, d + 0.16, -0.3, 0.07, ALU), ...[a - 0.14, b].map((x) => slab(x, x + 0.14, c, d, -0.3, 0.07, ALU)));
  parts.stains.push(stain(10, 11, TOP - 0.35, low ? 3 : 7, 2.2, 0, 311), stain(24, 10, TOP - 0.35, low ? 3 : 6, 1.8, 0, 312));
}

/** 屋頂：一排烘衣機的排氣管、冷氣。 */
function roof(parts: AlleyParts, { detail }: BuildingOptions): void {
  const deck = 17.4;
  shell(parts, parts.stucco, { x0: X0, x1: X1, back: -49, front: 0, base: 0, top: TOP, deck, color: shade(STUCCO, 0.9), cap: { height: 0.3, out: 0.06, color: ALU } });
  const sides = detail === 'low' ? 4 : 8;
  for (const x of spread(7, 22, detail === 'low' ? 3 : 6)) {
    parts.metal.push(turned([[0.42, 0], [0.42, 2.2], [0.68, 2.62]], x, deck, -20.6, 0xb4b8b8, sides));
  }
  airConditioner(parts, 17, deck, -34, 7, detail);
  roofVent(parts, 26, deck, -12, 0.45, detail);
}

// ── 店裡 ─────────────────────────────────────────────────────────────────

const ROOM = { x0: 4.8, x1: 29.2, top: 10.1, back: -21 } as const;
const TUBES = [-4.6, -10.4, -16.4].flatMap((z) => [8.8, 17, 25.2].map((x) => ({ x, z })));
const LAMPS: readonly Lamp[] = TUBES.map(({ x, z }): Lamp => ({ at: [x, 9.3, z], light: [0.5, 0.57, 0.64], reach: 5.6 }));
const CLOTHES = [0xb8452f, 0x3a5f8f, 0xd9b04a, 0xe6e0d2, 0x5c7d5a, 0x7a3f6a, 0x2c3038] as const;

/** 一台機器的正面，朝 +Z、左下角在原點：機身、操作面板、圓門（鍍鉻的圈、暗的玻璃、裡面的衣服）。 */
function machine({ low, rng, lights, power }: Room, [wide, tall]: readonly [number, number], body: number, band: number, place: (piece: BufferGeometry) => BufferGeometry): BufferGeometry[] {
  const [x, y, radius, sides] = [wide / 2, tall * 0.42, Math.min(wide, tall) * 0.33, low ? 7 : 12];
  const cloth = pick(rng, CLOTHES, 0xb8452f);
  const tumble = 6.28 * rng();
  if (!low || rng() < 0.5) {
    lights.push(place(glowing(panel(wide * 0.62, wide * 0.84, tall * 0.86, tall * 0.92, 0.03, 0), rng() < 0.6 ? dim([0.2, 1.7, 0.5], power) : dim([1.9, 0.35, 0.15], power))));
  }
  return [
    panel(0.03, wide - 0.03, 0.12, tall, 0, body),
    panel(0.08, wide - 0.08, tall * 0.8, tall * 0.96, 0.01, band),
    round(x, y, 0.02, radius * 1.22, 0xc9cfd1, sides),
    round(x, y, 0.03, radius * 1.02, 0x1a2228, sides),
    round(x, y, 0.04, radius * 0.94, shade(cloth, 0.75), low ? 3 : 6, tumble, 3.4),
    round(x, y, 0.05, radius * 0.6, shade(pick(rng, CLOTHES, 0xe6e0d2), 0.85), low ? 3 : 5, tumble + 1.1, 2.4),
    ...(low ? [] : [round(x - radius * 0.3, y + radius * 0.34, 0.06, radius * 0.24, 0x8fa4b0, 3, 0.6, 2.2), panel(x + radius * 1.02, x + radius * 1.26, y - 0.14, y + 0.14, 0.07, 0x8d9496), panel(wide * 0.16, wide * 0.24, tall * 0.85, tall * 0.91, 0.02, 0xd9dcda), panel(wide * 0.32, wide * 0.4, tall * 0.85, tall * 0.91, 0.02, 0xd9dcda)]),
  ].map(place);
}

function interior(parts: AlleyParts, options: BuildingOptions): void {
  const room = emptyRoom(options, 0x5d5);
  const { solid, goods, lights, low, power, rng } = room;
  const { x0, x1, top, back } = ROOM;
  chamber(room, [x0, x1, 0.02, top], [back, SHOP.z - 0.15], 0xb9c4c0, 0xc6cdc6, 0xb8bdbc);
  // 棋盤格的地磚。
  const tile = low ? 3.2 : 1.6;
  const dark: Vector3[][] = [];
  for (let row = 0; row < Math.floor((SHOP.z - 0.2 - back) / tile); row += 1) {
    for (let column = row % 2; column < Math.floor((x1 - x0) / tile); column += 2) {
      const [x, z] = [x0 + column * tile, back + row * tile];
      dark.push([new Vector3(x, 0.03, z + tile), new Vector3(x + tile, 0.03, z + tile), new Vector3(x + tile, 0.03, z), new Vector3(x, 0.03, z)]);
    }
  }
  solid.push(polygons(dark, 0x4f8a90));
  // 後牆：兩層的烘衣機；上面三道彩色的條紋一路轉到左邊的牆上。
  const dryers = low ? 6 : 8;
  for (let index = 0; index < dryers * 2; index += 1) {
    const wide = 18.4 / dryers;
    const [x, y] = [x0 + 0.5 + (index % dryers) * wide, index < dryers ? 0.1 : 3.55];
    solid.push(...machine(room, [wide, 3.4], 0xa9afb0, 0x2f5f73, (piece) => piece.translate(x, y, back + 1.4)));
  }
  solid.push(sheet(x0 + 0.5, x0 + 18.9, 7, 7.3, back + 1.4, 0x8d9496, low ? 3 : 8, 1));
  for (const [y, color] of [[7.55, 0xd9772f], [8.05, 0xe0b04a], [8.55, 0x2f8f8a]] as const) {
    solid.push(sheet(x0, x1, y, y + 0.42, back + 0.05, color, low ? 4 : 10, 1), side(x0 + 0.04, back, SHOP.z - 0.2, y, y + 0.42, color, low ? 4 : 9, 1, 1));
  }
  // 左邊牆上漆的大泡泡：淡藍綠的圓，裡面一個角落的反光。
  for (const [z, y, radius] of [[-3.4, 5.2, 0.95], [-5.6, 6.3, 0.55], [-7.4, 4.9, 0.7], [-9.9, 5.9, 1.1], [-12.6, 5, 0.5]] as const) {
    const paint = (out: number, scale: number, color: number, dz = 0, dy = 0): BufferGeometry => round(0, 0, 0, radius * scale, color, low ? 8 : 18).rotateY(Math.PI / 2).translate(x0 + out, y + dy * radius, z + dz * radius);
    solid.push(paint(0.04, 1, 0x6fb0b4), paint(0.05, 0.88, 0xa8cfd0), paint(0.06, 0.2, 0xe6eeea, 0.42, 0.42));
  }
  // 左邊的牆：一排洗衣機，台面上放著洗衣籃與洗衣精。
  const along = low ? 5 : 7;
  for (let index = 0; index < along; index += 1) {
    const wide = 16.4 / along;
    solid.push(...machine(room, [wide, 3.4], 0xe2e4e0, 0x2f8f8a, (piece) => piece.rotateY(Math.PI / 2).translate(x0 + 2.4, 0, -2 - index * wide)));
  }
  solid.push(crate(x0, x0 + 2.42, 3.4, 3.46, -18.4, -1.98, 0xd5d8d4), sheet(x0, x0 + 2.4, 0, 3.4, -1.98, 0xc9ccc8));
  // 中島：朝著街的一排洗衣機，後面靠著摺衣服的檯子。
  const [island, islandZ, count] = [9.6, -9.6, low ? 4 : 6];
  for (let index = 0; index < count; index += 1) {
    const wide = 12.6 / count;
    solid.push(...machine(room, [wide, 3.3], 0xe2e4e0, 0xd9772f, (piece) => piece.translate(island + index * wide, 0, islandZ)));
  }
  solid.push(crate(island - 0.1, island + 12.7, 3.3, 3.42, islandZ - 5, islandZ + 0.12, 0xe9e6da), side(island + 12.6, islandZ - 5, islandZ, 0, 3.3, 0xb9bdba, 1, 1, 1), side(island, islandZ - 5, islandZ, 0, 3.3, 0xb9bdba, 1, 1, -1));
  // 檯子上摺好的毛巾、一籃衣服、洗衣精。
  for (const [index, x] of [10.6, 12, 13.3, 17.4, 20.8].entries()) {
    const layers = low ? 2 : 3 + (index % 3);
    for (let layer = 0; layer < layers; layer += 1) {
      const thick = low ? 0.42 : 0.24;
      solid.push(crate(x - 0.5 + 0.04 * rng(), x + 0.5 - 0.04 * rng(), 3.42 + layer * thick, 3.42 + (layer + 0.9) * thick, islandZ - 1.7, islandZ - 0.7, pick(rng, CLOTHES, 0xe6e0d2)));
    }
  }
  solid.push(crate(14.9, 16.4, 3.42, 4.3, islandZ - 1.9, islandZ - 0.8, 0x2f6fa8), crate(15.05, 16.25, 4.3, 4.62, islandZ - 1.7, islandZ - 1, 0xe6e0d2), crate(18.8, 19.2, 3.42, 4.3, islandZ - 1.3, islandZ - 1, 0xd9772f), crate(18.88, 19.12, 4.3, 4.46, islandZ - 1.26, islandZ - 1.04, 0xe6e0d2));
  // 靠窗的一排椅子、有吊桿的洗衣推車。
  for (const [index, x] of [8.6, 10.2, 11.8, 13.4].entries()) {
    solid.push(...chair(x, -2, index % 2 === 0 ? 0xd9772f : 0x2f8f8a, low));
  }
  const [cart, cartZ] = [18.6, -4.6];
  const wire = (from: Point, to: Point): BufferGeometry => only(bar(from, to, 0.07, 0xc3c9ca), 'left', 'right', 'up', 'down');
  solid.push(
    ...[-1, 1].flatMap((end) => [wire([cart + end, 0.4, cartZ], [cart + end, 6, cartZ]), wire([cart + end, 1.4, cartZ - 0.7], [cart + end, 1.4, cartZ + 0.7]), wire([cart + end, 2.7, cartZ - 0.7], [cart + end, 2.7, cartZ + 0.7])]),
    ...[-0.7, 0.7].flatMap((dz) => [1.4, 2.7].map((y) => wire([cart - 1, y, cartZ + dz], [cart + 1, y, cartZ + dz]))),
    wire([cart - 1, 6, cartZ], [cart + 1, 6, cartZ]),
    crate(cart - 0.95, cart + 0.95, 1.4, 2.4, cartZ - 0.65, cartZ + 0.65, 0x7d8f98),
    crate(cart - 0.8, cart + 0.7, 2.4, 2.9, cartZ - 0.5, cartZ + 0.5, 0xe6e0d2),
    ...[-0.7, -0.25, 0.2, 0.62].map((dx, index) => sheet(cart + dx - 0.2, cart + dx + 0.2, 3.6 + 0.2 * (index % 2), 5.85, cartZ + 0.02 * index, CLOTHES[index * 2] ?? 0xb8452f)),
  );
  // 右後面的販賣機、換零錢機；右牆的公布欄與海報。
  const [vend0, vend1, vendZ] = [24.8, 28.4, back + 2.6];
  solid.push(crate(vend0, vend1, 0, 6.6, back, vendZ, 0x274d6b));
  const snacks = stocked([vend0 + 0.2, vendZ + 0.02], [vend1 - 1, vendZ + 0.02], 1.7, 4, GROCERY, 0.15);
  const paint = snacks.getAttribute('color');
  for (let corner = 0; corner < paint.count; corner += 1) {
    paint.setXYZ(corner, 1.3 * power, 1.3 * power, 1.3 * power);
  }
  lights.push(snacks, glowing(panel(vend0 + 0.1, vend1 - 0.1, 5.9, 6.5, vendZ + 0.02, 0), dim([1.7, 0.5, 1], power)), glowing(panel(vend1 - 0.8, vend1 - 0.25, 3.6, 4.4, vendZ + 0.02, 0), dim([0.4, 1.5, 1.7], power)));
  for (const [z, y0, y1, color] of [[-5.4, 4, 7, 0xb98a52], [-9.6, 4.2, 7.2, 0x2f6fa8], [-13.4, 4, 6.8, 0xd9772f]] as const) {
    solid.push(side(x1 - 0.05, z - 1.3, z + 1.3, y0, y1, color, 1, 1, -1), side(x1 - 0.08, z - 0.9, z + 0.3, y0 + 0.6, y1 - 0.5, 0xe6e0d2, 1, 1, -1));
  }
  // 天花板的格子與日光燈。
  for (const z of spread(back, -2, low ? 4 : 9)) {
    solid.push(only(block(x0, x1, top - 0.03, top, z - 0.04, z + 0.04, 0x8d9290), 'down'));
  }
  for (const { x, z } of TUBES) {
    lights.push(fluorescent(x, top - 0.2, z, 5.4, dim([1.7, 1.95, 2.2], power)));
  }
  goods.push(stocked([x0 + 0.9, -12.4], [x0 + 0.9, -15.6], 3.5, 1, GROCERY + 2, 0.3));
  // 櫥窗裡的霓虹：OPEN 在上、24 HOURS 在下，外面一圈框。
  const [first = '', ...rest] = signText('city_street', 'OPEN 24 HOURS').split(' ');
  const [x, z] = [18.75, SHOP.z - 0.45];
  lights.push(
    ...neonWord(first, x, 6.2, z, 0.95, 'red', options),
    ...neonWord(rest.join(' '), x, 5.2, z, 0.58, 'blue', options),
    neonTube([[x - 2.1, 4.85, z], [x + 2.1, 4.85, z], [x + 2.1, 7.45, z], [x - 2.1, 7.45, z]], 0.05, 'blue', options, true),
  );
  // 霓虹後面一塊黑的壓克力板，字才讀得清楚。
  solid.push(sheet(x - 2.25, x + 2.25, 4.7, 7.6, z - 0.08, 0x0b0d10), ...[-1.6, 1.6].map((dx) => post(x + dx - 0.015, x + dx + 0.015, 7.6, top, z - 0.02, z, 0x55595a)));
  furnish(parts, room, LAMPS);
}

export function midnightSuds(parts: AlleyParts, options: BuildingOptions): void {
  const rng = createRng(0x51d5);
  front(parts, options, rng);
  canopy(parts, options);
  upper(parts, options);
  roof(parts, options);
  interior(parts, options);
}
