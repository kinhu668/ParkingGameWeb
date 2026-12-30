// 4-6 票亭島的雨棚：四根方鋼柱從島上長出來，兩邊懸臂蓋住進出兩條車道；底下一盞一盞的嵌燈，前後的收邊上是發光的字。
// 棚子自己一組（roof）：車開到底下、或從正上方看的時候整個看穿。
import type { BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { bent, EAST, place, WEST, type AlleyParts } from './alleyKit';
import { arrow, AROUND, BLACK, BLUE, CABIN, CANOPY, LANE_Y, lit, REFLECTIVE, round, YELLOW } from './airportBoothKit';
import { grid, runs, underLamps, type Lamps } from './cityGarageKit';
import { block, only, shade } from './partShapes';
import { lettering } from './signLetters';
import { panel, tube, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';

const { x0: LEFT, x1: RIGHT, z0: NORTH, z1: SOUTH, under: UNDER, roof: ROOF, top: TOP } = CANOPY;
const ALUMINIUM_EDGE = 0xc3c6c4;
/** 上緣的鋁邊伸出收邊多少。 */
const EDGE = 0.34;
/** 收邊的藍鋁板從多高到多高；上下各一道鋁邊。 */
const BAND = [UNDER + 0.2, TOP - 0.28] as const;

/** 嵌燈的位置：每條車道兩排、各兩盞。 */
export const CANOPY_LAMPS = [-12.4, -6.2, 6, 11.2].flatMap((z) => [0.9, 7.3].map((x) => [x, z] as const));
export const CANOPY_LAMP_Y = UNDER - 0.1;
/** 收邊上的牌子：兩面的中心（z）。 */
export const SIGNS = { exit: -10.4, pay: -4.1, shut: 8, name: -0.9, enter: 10.6, keepOut: -12.2 } as const;

export interface CanopyWords {
  readonly name: string;
  readonly exit: string;
  readonly pay: string;
}

/** 四根柱子站在島上：底板、螺栓、下半截漆成黃的；東北那一根旁邊是落水管。 */
export function canopyColumns(parts: AlleyParts, detail: VehicleDetail): void {
  const half = 0.25;
  for (const x of [CABIN.x0 - 1.1, CABIN.x1 + 1.1]) {
    for (const z of [-1.38, 1.38]) {
      const column = (y0: number, y1: number, out: number, color: number): BufferGeometry =>
        only(block(x - half - out, x + half + out, y0, y1, z - half - out, z + half + out, color), ...AROUND, 'up');
      parts.trim.push(column(0, UNDER, 0, 0x8b8f8e), column(0.07, 3.3, 0.012, YELLOW), column(2.2, 2.55, 0.02, REFLECTIVE), column(1.1, 1.45, 0.02, REFLECTIVE));
      parts.metal.push(column(0, 0.07, 0.16, 0x7d817f), column(UNDER - 0.12, UNDER, 0.14, 0x9da19f));
      if (detail === 'high') {
        for (const [dx, dz] of [[-0.33, -0.33], [0.33, -0.33], [0.33, 0.33], [-0.33, 0.33]] as const) {
          parts.metal.push(tube(0.035, 0.035, 0.1, x + dx, 0.07, z + dz, 0x5d615f, 6));
        }
      }
    }
  }
  const [x, z] = [CABIN.x1 + 1.1 + half + 0.13, -1.38];
  parts.metal.push(pipe(bent([[x, UNDER, z], [x, 0.75, z], [x + 0.42, 0.3, z]], 0.3, detail === 'low' ? 1 : 4), 0.12, 0xb9bcba, detail === 'low' ? 5 : 10, 'open'));
  for (const y of [4.6, 9.4]) {
    parts.metal.push(only(block(x - 0.16, x + 0.16, y, y + 0.1, z - 0.16, z + 0.16, 0x8d918f), ...AROUND, 'up', 'down'));
  }
}

/** 一面收邊，朝 +Z、中心在 x = 0：鋁板一片一片的，下緣一條燈線；上緣的鋁邊伸出來，底下一條燈從上往下把藍色的板子照亮。 */
function fascia(parts: AlleyParts, long: number, seed: number, options: BuildingOptions): void {
  const rng = createRng(seed);
  const [low, high] = BAND;
  const half = long / 2;
  const count = Math.round(long / 5);
  // 燈條離板子只有 2 in：光自己算在頂點上，場地光的格子沒有這麼細。
  const strip: Lamps = { at: Array.from({ length: count }, (_, index) => [-half + ((index + 0.5) * long) / count, high + 0.5, 1.1] as const), power: options.lampsLit ? 2.6 : 0, fill: 0.16, tint: [0.9, 1, 1.1] };
  parts.inside.push(
    ...Array.from({ length: count }, (_, index) => {
      const left = -half + (index * long) / count;
      return underLamps(grid([left + 0.025, low, 0], [long / count - 0.05, 0, 0], [0, high - low, 0], 1, 4, shade(BLUE, 0.94 + 0.1 * rng())), strip);
    }),
  );
  parts.trim.push(
    panel(-half, half, low, high, -0.04, 0x14202b),
    only(block(-half - 0.05, half + 0.05, UNDER - 0.06, low, -0.35, 0.05, ALUMINIUM_EDGE), 'front', 'up', 'down', 'back'),
    only(block(-half - EDGE, half + EDGE, high, TOP, -0.42, EDGE, shade(ALUMINIUM_EDGE, 0.7)), 'front', 'up', 'down'),
    // 女兒牆的內側。
    only(block(-half, half, ROOF - 0.05, high, -0.42, -0.4, 0x8f9391), 'back'),
  );
  parts.inside.push(
    lit(panel(-half, half, low + 0.03, low + 0.11, 0.015, 0), options, [0.85, 1.05, 1.25]),
    lit(only(block(-half, half, high - 0.03, high - 0.01, EDGE - 0.14, EDGE - 0.05, 0), 'down', 'front', 'back'), options, [1.6, 1.8, 2]),
  );
}

/** 天花板：一條一條的白鋼板，接縫是暗的；燈是方的，一格一格的透鏡。照亮它的是車道上反射回來的光。 */
function soffit(parts: AlleyParts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const bounce: Lamps = { at: CANOPY_LAMPS.map(([x, z]) => [x, LANE_Y, z] as const), power: options.lampsLit ? 34 : 0, fill: options.lampsLit ? 0.1 : 0.14, tint: [0.96, 0.98, 1] };
  parts.inside.push(underLamps(grid([LEFT + 0.3, UNDER, NORTH + 0.3], [RIGHT - LEFT - 0.6, 0, 0], [0, 0, SOUTH - NORTH - 0.6], low ? 3 : 6, low ? 8 : 15, 0xcfcfc8), bounce));
  const pitch = low ? 3 : 1;
  for (let z = NORTH + 1; z < SOUTH - 0.5; z += pitch) {
    parts.inside.push(underLamps(only(block(LEFT + 0.3, RIGHT - 0.3, UNDER - 0.025, UNDER, z - 0.02, z + 0.02, 0x7f817c), 'down'), bounce));
  }
  for (const [x, z] of CANOPY_LAMPS) {
    const [halfX, halfZ, y] = [1.15, 0.8, CANOPY_LAMP_Y];
    parts.trim.push(only(block(x - halfX, x + halfX, y, UNDER, z - halfZ, z + halfZ, 0xb9bcba), ...AROUND, 'down'));
    parts.inside.push(lit(only(block(x - halfX + 0.12, x + halfX - 0.12, y - 0.02, y, z - halfZ + 0.12, z + halfZ - 0.12, 0), 'down'), options, [1.5, 1.62, 1.7]));
    for (const [dx, dz] of low ? [] : ([[-0.66, -0.34], [0, -0.34], [0.66, -0.34], [-0.66, 0.34], [0, 0.34], [0.66, 0.34]] as const)) {
      parts.inside.push(lit(only(block(x + dx - 0.25, x + dx + 0.25, y - 0.04, y - 0.02, z + dz - 0.24, z + dz + 0.24, 0), 'down'), options, [5.6, 6, 6.3]));
    }
  }
}

/** 屋面：直立鎖縫的鋼板，接線盒與電線管；空拍鏡頭看得到。 */
function roof(parts: AlleyParts, detail: VehicleDetail): void {
  const deck = 0x8b908f;
  parts.trim.push(grid([LEFT + 0.4, ROOF, SOUTH - 0.4], [RIGHT - LEFT - 0.8, 0, 0], [0, 0, NORTH - SOUTH + 0.8], 2, 6, deck));
  const pitch = detail === 'low' ? 3 : 1.5;
  for (let z = NORTH + 1.3; z < SOUTH - 0.8; z += pitch) {
    parts.trim.push(only(block(LEFT + 0.4, RIGHT - 0.4, ROOF, ROOF + 0.14, z - 0.04, z + 0.04, shade(deck, 1.12)), 'front', 'back', 'up'));
  }
  const [x, z, y] = [4.6, -0.6, ROOF];
  parts.metal.push(
    only(block(x - 0.8, x + 0.8, y + 0.15, y + 0.95, z - 0.45, z + 0.45, 0x9da19f), ...AROUND, 'up'),
    only(block(x + 2.2, x + 2.8, y + 0.1, y + 0.5, z + 5.6, z + 6.2, 0x8d918f), ...AROUND, 'up'),
    pipe(bent([[x + 0.8, y + 0.4, z], [x + 2.5, y + 0.4, z], [x + 2.5, y + 0.3, z + 5.6]], 0.4, detail === 'low' ? 1 : 4), 0.06, 0xaeb1af, detail === 'low' ? 4 : 7, 'open'),
  );
}

/** 收邊上的一塊燈箱，中心在 (0, 收邊的正中間)：黑框、亮的面。 */
function lightBox(parts: AlleyParts, wide: number, high: number, face: readonly [number, number, number], options: BuildingOptions): number {
  const middle = (BAND[0] + BAND[1]) / 2;
  parts.trim.push(only(block(-wide / 2, wide / 2, middle - high / 2, middle + high / 2, 0, 0.3, BLACK), 'front', 'left', 'right', 'up', 'down'));
  parts.inside.push(lit(grid([-wide / 2 + 0.08, middle - high / 2 + 0.08, 0.31], [wide - 0.16, 0, 0], [0, high - 0.16, 0], 3, 1, 0), options, face));
  return middle;
}

/** 車道的號誌：綠色的箭頭，或紅底一道白的圓牌。 */
function laneSignal(parts: AlleyParts, open: boolean, options: BuildingOptions): void {
  const middle = lightBox(parts, 1.9, 1.6, open ? [0.012, 0.02, 0.016] : [0.02, 0.012, 0.012], options);
  const sides = options.detail === 'low' ? 14 : 28;
  if (open) {
    parts.inside.push(lit(arrow(0, middle - 0.6, 0.33, 1.2, 0, 0), options, [0.12, 2.3, 0.75]));
  } else {
    parts.inside.push(
      lit(round(0, middle, 0.33, 0.66, 0, sides), options, [1.9, 0.09, 0.05]),
      lit(panel(-0.46, 0.46, middle - 0.12, middle + 0.12, 0.35, 0), options, [2.1, 2, 1.85]),
    );
  }
}

export function canopy(parts: AlleyParts, { name, exit, pay }: CanopyWords, options: BuildingOptions): void {
  const { detail } = options;
  const [middleX, middleZ] = [(LEFT + RIGHT) / 2, (NORTH + SOUTH) / 2];
  place(parts, EAST, RIGHT, middleZ, (side) => { fascia(side, SOUTH - NORTH, 0x46a1, options); });
  place(parts, WEST, LEFT, middleZ, (side) => { fascia(side, SOUTH - NORTH, 0x46a2, options); });
  place(parts, 0, middleX, SOUTH, (side) => { fascia(side, RIGHT - LEFT, 0x46a3, options); });
  place(parts, Math.PI, middleX, NORTH, (side) => { fascia(side, RIGHT - LEFT, 0x46a4, options); });
  soffit(parts, options);
  roof(parts, detail);

  // 裡面（東）這一側是黃底黑字：往外開的人看的。
  const amber = [1.35, 0.86, 0.1] as const;
  const word = (text: string, x: number, y: number, height: number): BufferGeometry => lettering(text, { x, y, z: 0.33, height, depth: 0, color: BLACK }, detail);
  place(parts, EAST, RIGHT, SIGNS.exit, (side) => {
    const middle = lightBox(side, 6.4, 1.6, amber, options);
    side.trim.push(word(exit, 0, middle - 0.55, 1.1), arrow(-2.4, middle - 0.55, 0.33, 1.1, 0, BLACK), arrow(2.4, middle - 0.55, 0.33, 1.1, 0, BLACK));
  });
  place(parts, EAST, RIGHT, SIGNS.pay, (side) => {
    const middle = lightBox(side, 5.3, 1.6, [1.25, 1.27, 1.22], options);
    side.trim.push(word(pay, 0.42, middle - 0.32, 0.64), arrow(-2.28, middle - 0.42, 0.33, 0.95, -38, BLACK));
  });
  place(parts, EAST, RIGHT, SIGNS.shut, (side) => { laneSignal(side, false, options); });

  // 街上（西）那一側：停車場的名字，兩頭是進場的綠箭頭與出場的「不准進」。
  place(parts, WEST, LEFT, SIGNS.name, (side) => {
    // 立體字：深藍的側面，正面自己亮；手機上只有亮的那一面，貼在板子上。
    const at = { x: 0, y: (BAND[0] + BAND[1]) / 2 - 0.64, height: 1.28, color: shade(BLUE, 0.35) } as const;
    const deep = detail === 'low' ? 0 : 0.2;
    if (deep > 0) {
      side.trim.push(lettering(name, { ...at, z: 0, depth: deep }, detail));
    }
    side.inside.push(lit(lettering(name, { ...at, z: deep + 0.025, depth: 0 }, detail), options, [1.75, 1.72, 1.6]));
  });
  place(parts, WEST, LEFT, SIGNS.enter, (side) => { laneSignal(side, true, options); });
  place(parts, WEST, LEFT, SIGNS.keepOut, (side) => { laneSignal(side, false, options); });
}

/** 收邊上的雨痕：不能跟著棚子一起看穿，放在島的那一組。 */
export function canopyStains(parts: AlleyParts, detail: VehicleDetail): void {
  const count = detail === 'low' ? 5 : 26;
  const half = (SOUTH - NORTH) / 2;
  for (const [turn, x, seed] of [[EAST, RIGHT, 61], [WEST, LEFT, 73]] as const) {
    place(parts, turn, x, (NORTH + SOUTH) / 2, (side) => { side.stains.push(runs([-half + 0.4, half - 0.4], TOP - 0.02, count, 1.5, 0.075, seed)); });
  }
}
