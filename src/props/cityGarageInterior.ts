// 2-2 停車場大樓從車道開口看進去的一樓：柱子、樑、管線、燈管，左邊往上的坡道，停滿的車。
// z −45 以前吃場地光（自己一份細的格子，見 CITY_GARAGE_ROOM）；再往裡是烘好明暗的最後一排車與後牆。
import { Vector3, type BufferGeometry } from 'three';
import { parkedCar, SHAPES, type CarShape } from './cityGarageCars';
import { BOOTH, garageIsland, ISLAND } from './cityGarageIsland';
import { BLUE, CLEAR, CONCRETE, exitSign, grid, grime, hazard, lamp, LEFT, RIGHT, ROOM, runs, SIDES, smudge, underLamps, WHITE_PAINT, ZINC, type Lamps, type Words } from './cityGarageKit';
import { CURB_HEIGHT_FT } from '../sites/curbPath';
import { glowing, plain, type Rgb } from './interiorKit';
import { block, only, polygons, shade, type Point } from './partShapes';
import { lettering } from './signLetters';
import { panel, tube, type BuildingBlock, type BuildingOptions, type Parts } from './storefrontKit';
import { pipe } from './tubes';

/** 牆的裡面：兩側的外牆、開口後面左右兩間房間的側牆與深度。 */
const [WEST, EAST] = [LEFT + 0.5, RIGHT - 0.5];
const SIDE_ROOM = { x: 12.4, left: -11, right: -12.4 } as const;
const FLOOR_Y = 0.03;
/** 樑：在柱子的位置橫過去。 */
const BEAM_ZS = [-14.5, -32.5] as const;
const BEAM = { bottom: 9.3, half: 0.75 } as const;
const COLUMN_X = 13;
/** 色帶多高。 */
const BAND = 3.7;

/** 燈管（一支 8 ft，沿著 X）。 */
const TUBE_Y = 10.1;
export const GROUND_TUBES: readonly { readonly x: number; readonly z: number }[] = [
  ...[-8.4, -23.5, -38.6].flatMap((z) => [-6.8, 6.8].map((x) => ({ x, z }))),
  { x: 21.5, z: -23.5 },
  { x: 21.5, z: -38.6 },
  { x: -19, z: -18.5 },
  { x: -19, z: -43.6 },
];
/** 最後一段的燈管：只照烘好的那一段。 */
const REAR_TUBES: readonly { readonly x: number; readonly z: number }[] = [-7, 7, 21].map((x) => ({ x, z: -50 }));
export { TUBE_Y as GROUND_TUBE_Y };
/** 開口底下的嵌燈在哪兩個 x。 */
export const HEADER_XS = [-6.8, 6.8] as const;

/** 坡道：從哪裡開始往上、每英尺升多少、右邊的矮牆。 */
const RAMP = { start: -12.5, slope: 0.137, x: -14.4, curb: 2.9 } as const;
const rampY = (z: number): number => Math.max(0, (RAMP.start - z) * RAMP.slope);

/** 右邊車格的車（車身橫著停）：z、車型、顏色、車頭朝外。 */
const SIDE_CARS: readonly (readonly [z: number, shape: CarShape, paint: number, noseOut: boolean])[] = [
  [-19.6, 'crossover', 0x6d1816, false],
  [-27.8, 'sedan', 0xb9bcbd, true],
  [-38.2, 'van', 0x3c5a7c, false],
];
/** 最裡面那一排，車頭朝著入口。 */
const REAR_CARS: readonly (readonly [x: number, shape: CarShape, paint: number])[] = [
  [-8.9, 'crossover', 0xd2d1cb],
  [-0.4, 'sedan', 0x7a1b18],
  [8.3, 'hatch', 0x8d9499],
  [17.2, 'crossover', 0x22262b],
];
const REAR_NOSE_Z = -40;
/** 橫著停的車靠牆的那一頭。 */
const SIDE_CAR_X = 29.1;

/** 擋光的盒子：與畫出來的一樣大。 */
export const GROUND_SOLIDS: readonly BuildingBlock[] = [
  { x0: LEFT, x1: -SIDE_ROOM.x, front: 0, back: SIDE_ROOM.left, top: CLEAR },
  { x0: SIDE_ROOM.x, x1: RIGHT, front: -2.6, back: SIDE_ROOM.right, top: CLEAR },
  { x0: LEFT, x1: WEST, front: SIDE_ROOM.left, back: -51, top: CLEAR },
  { x0: EAST, x1: RIGHT, front: SIDE_ROOM.right, back: -51, top: CLEAR },
  { x0: LEFT, x1: RAMP.x, front: ROOM.back, back: -51, top: CLEAR },
  ...BEAM_ZS.map((z): BuildingBlock => ({ x0: WEST, x1: EAST, front: z + BEAM.half, back: z - BEAM.half, base: BEAM.bottom, top: CLEAR })),
  ...BEAM_ZS.flatMap((z) => [-1, 1].map((side): BuildingBlock => ({ x0: side * COLUMN_X - 1, x1: side * COLUMN_X + 1, front: z + 1, back: z - 1, top: BEAM.bottom }))),
  // 坡道與它的矮牆：一階一階的。
  ...[-21, -33].flatMap((z): BuildingBlock[] => [
    { x0: WEST, x1: RAMP.x, front: z, back: z - 12, top: rampY(z) },
    { x0: RAMP.x, x1: RAMP.x + 0.5, front: z, back: z - 12, top: rampY(z) + RAMP.curb },
  ]),
  { x0: -ISLAND.half, x1: ISLAND.half, front: ISLAND.front, back: ISLAND.back, top: ISLAND.top },
  BOOTH,
  ...SIDE_CARS.map(([z, shape]): BuildingBlock => ({ x0: SIDE_CAR_X - SHAPES[shape].length, x1: SIDE_CAR_X, front: z + 2.8, back: z - 2.8, base: 0.6, top: SHAPES[shape].roof - 0.7 })),
  ...REAR_CARS.map(([x, shape]): BuildingBlock => ({ x0: x - 2.8, x1: x + 2.8, front: REAR_NOSE_Z, back: -51, base: 0.6, top: SHAPES[shape].roof - 1 })),
];

// ── 房子本身 ─────────────────────────────────────────────────────────────

/** 一面漆過的牆：下面藍色的色帶、一道白線、上面的白漆。從 from 沿著 along 走，朝 along × 上。 */
function paintedWall(parts: Parts, from: readonly [number, number], along: readonly [number, number], top: number): void {
  const strip = (y0: number, y1: number, color: number): BufferGeometry => grid([from[0], y0, from[1]], [along[0], 0, along[1]], [0, y1 - y0, 0], 1, 1, color);
  parts.stucco.push(strip(-0.1, 0.5, 0x3d3f41), strip(0.5, BAND, BLUE), strip(BAND, BAND + 0.22, 0xd8d6cc), strip(BAND + 0.22, top, WHITE_PAINT));
}

/** 柱子：白漆、藍色的色帶、四個角的黃黑橡膠護角。 */
function column(parts: Parts, x: number, z: number, detail: BuildingOptions['detail']): void {
  const shown = ['front', 'left', 'right'] as const;
  const at = (y0: number, y1: number, color: number, out = 0): BufferGeometry => only(block(x - 1 - out, x + 1 + out, y0, y1, z - 1 - out, z + 1 + out, color), ...shown);
  parts.stucco.push(at(0, 0.45, 0x3a3b3c), at(0.45, 4.6, BLUE), at(4.6, 4.8, 0xd8d6cc), at(4.8, BEAM.bottom, WHITE_PAINT));
  const [wide, y0, y1] = [0.36, 0.2, 3.9];
  const pitch = detail === 'low' ? 1.9 : 0.95;
  for (const turn of [0, Math.PI / 2, -Math.PI / 2]) {
    for (const side of [-1, 1]) {
      const [a, b] = side < 0 ? [-1.02, -1.02 + wide] : [1.02 - wide, 1.02];
      parts.matte.push(hazard([a, b, y0, y1], 1.03, pitch, 1.6 * side).rotateY(turn).translate(x, 0, z));
    }
  }
}

function structure(parts: Parts, options: BuildingOptions): void {
  const { detail } = options;
  const low = detail === 'low';
  const slab = 0xb4b1a7;
  parts.stone.push(
    only(block(WEST, EAST, -0.1, FLOOR_Y, ROOM.back, -3.15, 0x86837b), 'up'),
    // 天花板：坡道上面開著。
    only(block(RAMP.x, EAST, CLEAR, CLEAR + 0.2, ROOM.back, ROOM.front, slab), 'down'),
    only(block(WEST, RAMP.x, CLEAR, CLEAR + 0.2, -25, SIDE_ROOM.left, slab), 'down'),
  );
  // 開口後面左右兩間房間的側牆、兩側的外牆、坡道盡頭的牆。
  paintedWall(parts, [-SIDE_ROOM.x, ROOM.front], [0, SIDE_ROOM.left - ROOM.front], CLEAR);
  paintedWall(parts, [SIDE_ROOM.x, SIDE_ROOM.right], [0, ROOM.front - SIDE_ROOM.right], CLEAR);
  paintedWall(parts, [WEST, SIDE_ROOM.left], [0, ROOM.back - SIDE_ROOM.left], CLEAR);
  paintedWall(parts, [EAST, ROOM.back], [0, SIDE_ROOM.right - ROOM.back], CLEAR);
  // 坡道盡頭的牆：往裡一點點，正好在界線上就查不到這間房間的光。
  const end = ROOM.back + 0.03;
  parts.stucco.push(panel(WEST, RAMP.x + 0.5, 0, CLEAR, end, WHITE_PAINT), panel(WEST, RAMP.x + 0.5, rampY(end), rampY(end) + BAND, end + 0.01, BLUE));
  // 坡道上面開著，看得到樓上的樓板底；比房間的光還高，明暗自己算。
  const [wide, deep, up] = [RAMP.x + 0.5 - WEST, -25 - end, 2.15];
  const lamps: Lamps = {
    at: GROUND_TUBES.filter(({ x }) => x < RAMP.x).flatMap(({ x, z }) => [-2.5, 2.5].map((dx): Point => [x + dx, TUBE_Y, z])),
    power: options.lampsLit ? 9 : 0,
    fill: options.lampsLit ? 0.13 : 0.03,
    tint: [0.94, 0.99, 1.03],
  };
  const cells = low ? 3 : 8;
  parts.inside.push(
    ...[
      grid([WEST, CLEAR + up, end], [wide, 0, 0], [0, 0, deep], 4, cells, slab),
      grid([WEST, CLEAR, -25], [0, 0, -deep], [0, up, 0], cells, 1, WHITE_PAINT),
      grid([RAMP.x + 0.5, CLEAR, end], [0, 0, deep], [0, up, 0], cells, 1, slab),
      grid([WEST, CLEAR, end], [wide, 0, 0], [0, up, 0], low ? 2 : 4, 1, WHITE_PAINT),
      grid([WEST + wide, CLEAR, -25], [-wide, 0, 0], [0, up, 0], low ? 2 : 4, 1, slab),
    ].map((piece) => underLamps(piece, lamps)),
  );
  for (const z of BEAM_ZS) {
    const from = z > -25 ? WEST : RAMP.x + 0.5;
    parts.stone.push(only(block(from, EAST, BEAM.bottom, CLEAR, z - BEAM.half, z + BEAM.half, shade(slab, 1.04)), 'front', 'down', 'back', 'left'));
    for (const side of [-1, 1]) {
      column(parts, side * COLUMN_X, z, detail);
    }
    if (!low) {
      for (let x = from + 4; x < EAST; x += 4) {
        parts.matte.push(panel(x - 0.012, x + 0.012, BEAM.bottom, CLEAR, z + BEAM.half + 0.008, shade(slab, 0.55)));
      }
    }
  }
  // 最後一段前面的樑：前後兩種燈光在這裡接起來。
  parts.stone.push(only(block(RAMP.x + 0.5, EAST, BEAM.bottom + 0.7, CLEAR, ROOM.back, ROOM.back + 0.9, slab), 'front', 'down'));
}

/** 往樓上的坡道：路面、右邊的矮牆、牆上的箭頭。 */
function ramp(parts: Parts, { detail }: BuildingOptions): void {
  const [z0, z1] = [RAMP.start, ROOM.back];
  const at = (x: number, z: number, up: number): Vector3 => new Vector3(x, rampY(z) + up, z);
  const [a, b] = [RAMP.x, RAMP.x + 0.5];
  const below = new Vector3(WEST, -60, z1);
  parts.stone.push(
    polygons([[at(WEST, z0, FLOOR_Y), at(a, z0, FLOOR_Y), at(a, z1, FLOOR_Y), at(WEST, z1, FLOOR_Y)]], 0x8a877f, below),
    // 矮牆朝車道的一面、頂面、朝坡道的一面。
    polygons([[new Vector3(b, 0, z0), new Vector3(b, 0, z1), at(b, z1, RAMP.curb), at(b, z0, RAMP.curb)]], CONCRETE, new Vector3(-50, 0, -30)),
    polygons([[at(a, z0, RAMP.curb), at(b, z0, RAMP.curb), at(b, z1, RAMP.curb), at(a, z1, RAMP.curb)]], 0xc2beb2, below),
    polygons([[at(a, z0, 0), at(a, z1, 0), at(a, z1, RAMP.curb), at(a, z0, RAMP.curb)]], CONCRETE, new Vector3(50, 0, -30)),
    only(block(a, b, 0, RAMP.curb, z0, z0 + 0.4, CONCRETE), 'front', 'right', 'left', 'up'),
  );
  const paint = (points: readonly (readonly [number, number])[], color: number): void => {
    parts.trim.push(polygons([points.map(([z, up]) => at(b + 0.012, z, up))], color, new Vector3(-50, 0, -30)));
  };
  // 順著坡道的藍色色帶、白線，與往上的箭頭。
  paint([[z0, RAMP.curb - 1.5], [z1, RAMP.curb - 1.5], [z1, RAMP.curb - 0.3], [z0, RAMP.curb - 0.3]], BLUE);
  for (const z of detail === 'low' ? [-24, -36] : [-19, -25, -31, -37]) {
    paint([[z + 1.2, RAMP.curb - 1.02], [z - 0.4, RAMP.curb - 1.02], [z - 0.4, RAMP.curb - 0.78], [z + 1.2, RAMP.curb - 0.78]], 0xe4e2d8);
    paint([[z - 0.4, RAMP.curb - 1.28], [z - 1.3, RAMP.curb - 0.9], [z - 0.4, RAMP.curb - 0.52]], 0xe4e2d8);
  }
  parts.metal.push(hazard([a, b, 0.1, RAMP.curb], z0 + 0.41, 0.8));
}

// ── 天花板底下 ───────────────────────────────────────────────────────────

function services(parts: Parts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const sides = low ? 4 : 8;
  const white = 0xd2d3cd;
  // 燈管：吊著的白鐵燈座，底下兩支管子。
  for (const [index, { x, z }] of GROUND_TUBES.entries()) {
    const age = 0.92 + 0.1 * ((index * 7) % 3) / 2;
    parts.trim.push(
      only(block(x - 4.05, x + 4.05, TUBE_Y + 0.12, TUBE_Y + 0.36, z - 0.3, z + 0.3, white), ...SIDES, 'back'),
      ...[-2.8, 2.8].map((dx) => tube(0.03, 0.03, CLEAR - TUBE_Y - 0.36, x + dx, TUBE_Y + 0.36, z, ZINC, 3)),
    );
    for (const side of low ? [0] : [-0.15, 0.15]) {
      const glass = pipe([[x - 3.95, TUBE_Y + 0.02, z + side], [x + 3.95, TUBE_Y + 0.02, z + side]], low ? 0.14 : 0.085, 0xffffff, low ? 4 : 6, 'capped');
      parts.inside.push(glowing(glass, lamp(options, [2.7 * age, 2.95 * age, 3 * age], [0.55, 0.56, 0.56])));
    }
  }
  // 消防灑水：紅色的主管沿著車道，每一格一根支管與灑水頭。
  const red = 0x8e211a;
  const main = { x: 10.9, y: 9 } as const;
  const run = (from: Point, to: Point, radius: number, color: number): void => {
    parts.metal.push(pipe([from, to], radius, color, sides, 'open'));
  };
  run([main.x, main.y, ROOM.front - 0.2], [main.x, main.y, ROOM.back], 0.17, red);
  for (const z of [-11.4, -20, -28.5, -37]) {
    // 最前面的一根停在右邊大廳的牆。
    const reach = z > SIDE_ROOM.right ? SIDE_ROOM.x : EAST;
    run([-12.2, main.y + 0.24, z], [reach, main.y + 0.24, z], 0.075, red);
    parts.metal.push(tube(0.24, 0.24, 0.3, main.x, main.y - 0.1, z, shade(red, 0.8), sides));
    for (const x of (low ? [0, 6] : [-9, -3, 3, 9, 19]).filter((at) => at < reach)) {
      parts.metal.push(tube(0.035, 0.035, 0.3, x, main.y + 0.24, z, 0xa8893f, 4), tube(0.13, 0.13, 0.02, x, main.y + 0.54, z, 0xc7a552, low ? 5 : 8));
    }
  }
  // 樓上來的排水管貼著柱子；電管接到每一排燈。
  for (const z of BEAM_ZS) {
    run([COLUMN_X - 0.6, 0.05, z + 1.22], [COLUMN_X - 0.6, CLEAR, z + 1.22], 0.17, 0x55595a);
    if (!low) {
      for (const y of [2.6, 6.4]) {
        parts.metal.push(tube(0.23, 0.23, 0.16, COLUMN_X - 0.6, y, z + 1.22, 0x45494a, 8));
      }
    }
  }
  run([-1.9, CLEAR - 0.1, ROOM.front], [-1.9, CLEAR - 0.1, ROOM.back], 0.06, ZINC);
  if (!low) {
    run([-1.4, CLEAR - 0.09, ROOM.front], [-1.4, CLEAR - 0.09, ROOM.back], 0.045, ZINC);
    for (const { x, z } of GROUND_TUBES) {
      run([-1.9, CLEAR - 0.06, z], [x, CLEAR - 0.06, z], 0.045, ZINC);
    }
  }
}

// ── 地上的漆與髒 ─────────────────────────────────────────────────────────

function markings(parts: Parts, { detail }: BuildingOptions): void {
  const low = detail === 'low';
  const white = 0xcfccc0;
  const up = (points: readonly (readonly [number, number])[], color: number): void => {
    parts.matte.push(polygons([points.map(([x, z]) => new Vector3(x, 0.038, z))], color, new Vector3(0, -50, 0)));
  };
  const line = (x0: number, x1: number, z0: number, z1: number, color: number): void => {
    up([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], color);
  };
  // 箭頭：入口往裡、出口往外。
  const arrow = (x: number, z: number, way: 1 | -1): void => {
    up([[x - 0.28, z - way * 3], [x + 0.28, z - way * 3], [x + 0.28, z + way * 0.6], [x - 0.28, z + way * 0.6]], white);
    up([[x - 1.05, z + way * 0.6], [x + 1.05, z + way * 0.6], [x, z + way * 3.2]], white);
  };
  arrow(6.7, -16.6, -1);
  arrow(6.7, -29, -1);
  arrow(-6.7, -24, 1);
  // 中間的雙黃線：漆磨掉的地方斷開。
  for (const [from, to] of [[-14.6, -19.2], [-19.9, -27.4], [-28, -33.8]] as const) {
    for (const x of [-0.28, 0.12]) {
      line(x, x + 0.16, from, to, 0xc79a1e);
    }
  }
  // 感應線圈：地上切出來的一圈細縫。
  for (const [x0, x1, z0, z1] of low ? [] : ([[4, 9.6, -4.6, -8.2], [4, 9.6, -10.6, -13.6], [-9.6, -4, -16.4, -20]] as const)) {
    for (const [a, b, c, d] of [[x0, x1, z0, z0 - 0.05], [x0, x1, z1, z1 - 0.05], [x0, x0 + 0.05, z0, z1], [x1, x1 + 0.05, z0, z1]] as const) {
      line(a, b, c, d, 0x2c2b29);
    }
  }
  // 停車格：右邊一排橫的、最裡面一排直的。
  for (const z of [-15.6, -23.6, -31.6, -33.6, -42.4]) {
    line(14, EAST, z - 0.16, z + 0.16, white);
  }
  for (const x of [-13.4, -4.7, 4, 12.7, 21.4]) {
    line(x - 0.16, x + 0.16, REAR_NOSE_Z + 1.4, ROOM.back, white);
  }
  // 截水溝的鐵柵蓋：接在人行道的鋪面後面。
  parts.metal.push(only(block(-12, 12, -0.1, 0.05, -3.75, -2.95, 0x33373a), 'up'));
  if (!low) {
    for (let x = -11.8; x < 11.9; x += 0.48) {
      parts.metal.push(grid([x, 0.056, -2.99], [0.2, 0, 0], [0, 0, -0.72], 1, 1, 0x6a6f71));
    }
  }
  // 輪胎走過的深色痕跡、停車格裡的油漬。
  for (const x of [4.3, 9, -4.2, -9]) {
    parts.stains.push(smudge([x, 0.045, -21], [0.85, 0, 0], [0, 0, -18], 0.34));
  }
  for (const [x, z, size] of [[6.6, -13, 1.6], [-6.9, -19, 1.3], [7.4, -35, 1.8], [16, -19.6, 1.5], [-0.6, -37, 1.4], [3, -25.4, 1]] as const) {
    parts.stains.push(smudge([x, 0.049, z], [size, 0, 0], [0, 0, -size * 0.8], 0.55));
  }
}

// ── 車與最後一段 ─────────────────────────────────────────────────────────

function parked(parts: Parts, options: BuildingOptions): void {
  for (const [z, shape, paint, noseOut] of SIDE_CARS) {
    const car = parkedCar(shape, paint, options, true);
    // 橫著停：車頭朝車道，或車尾朝車道。
    const lay = (piece: BufferGeometry): BufferGeometry =>
      noseOut ? piece.rotateY(-Math.PI / 2).translate(SIDE_CAR_X - SHAPES[shape].length, 0, z) : piece.rotateY(Math.PI / 2).translate(SIDE_CAR_X, 0, z);
    parts.enamel.push(...car.gloss.map(lay));
    parts.matte.push(...car.dull.map(lay));
    parts.inside.push(...car.glow.map(lay));
  }
}

/** 最裡面：地板、天花板、後牆、燈管與一排車頭朝外的車。明暗自己算。 */
function rearBay(parts: Parts, exit: string, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const [x0, x1, near, far] = [RAMP.x + 0.5, EAST, ROOM.back, ROOM.end + 0.2];
  const [wide, deep] = [x1 - x0, near - far];
  const [columns, rows] = low ? [7, 2] : [16, 4];
  const lamps: Lamps = {
    at: [...REAR_TUBES, ...GROUND_TUBES.filter(({ x, z }) => z < -30 && x > RAMP.x)].flatMap(({ x, z }) => [-3, 0, 3].map((dx): Point => [x + dx, TUBE_Y, z])),
    power: options.lampsLit ? 8 : 0,
    fill: options.lampsLit ? 0.1 : 0.05,
    tint: [0.86, 0.95, 1.06],
  };
  const wall = far + 0.02;
  const pipes = [
    // 後牆上的管線：灑水的紅色主管、兩根電管、往下的排水管與一排配電箱。
    pipe([[x0, 8.5, wall + 0.35], [x1, 8.5, wall + 0.35]], 0.17, 0x8e211a, low ? 4 : 8, 'open'),
    ...[9.15, 9.45].map((y) => pipe([[x0, y, wall + 0.12], [x1, y, wall + 0.12]], 0.07, ZINC, 4, 'open')),
    ...[-5.2, 13].map((x) => pipe([[x, 0, wall + 0.3], [x, CLEAR, wall + 0.3]], 0.2, 0x6d7274, low ? 4 : 8, 'open')),
    ...[8.6, 10, 11.2].map((x, index) => only(block(x, x + 1, 4.6, 6.4 + 0.3 * index, wall, wall + 0.35, 0x9aa09d), ...SIDES)),
    // 漆在牆上的字與箭頭：往左邊的車道出去。
    lettering(exit, { x: 3.4, y: 5.6, z: wall, height: 1.75, depth: 0, color: BLUE }, options.detail),
    polygons([[[-3.6, 6.2], [0.2, 6.2], [0.2, 6.75], [-3.6, 6.75]], [[-4.9, 6.475], [-3.5, 5.6], [-3.5, 7.35]]].map((face) => face.map(([x = 0, y = 0]) => new Vector3(x, y, wall))), BLUE),
  ];
  const shell = [
    grid([x0, FLOOR_Y, near], [wide, 0, 0], [0, 0, -deep], columns, rows, 0x86837b),
    grid([x0, CLEAR, far], [wide, 0, 0], [0, 0, deep], columns, rows, 0xb4b1a7),
    grid([x0, 0, far], [wide, 0, 0], [0, BAND, 0], columns, 2, BLUE),
    grid([x0, BAND, far], [wide, 0, 0], [0, 0.22, 0], columns, 1, 0xd8d6cc),
    grid([x0, BAND + 0.22, far], [wide, 0, 0], [0, CLEAR - BAND - 0.22, 0], columns, 3, WHITE_PAINT),
    grid([x0, 0, near], [0, 0, -deep], [0, CLEAR, 0], 3, 3, WHITE_PAINT),
    grid([x1, 0, far], [0, 0, deep], [0, CLEAR, 0], 3, 3, WHITE_PAINT),
  ];
  for (const [x, shape, paint] of REAR_CARS) {
    const car = parkedCar(shape, paint, options, true);
    parts.inside.push(...car.gloss.map((piece) => underLamps(piece.translate(x, 0, REAR_NOSE_Z), lamps, 0.35)), ...car.dull.map((piece) => underLamps(piece.translate(x, 0, REAR_NOSE_Z), lamps)), ...car.glow.map((piece) => piece.translate(x, 0, REAR_NOSE_Z)));
  }
  parts.inside.push(...[...shell, ...pipes].map((piece) => underLamps(piece, lamps)));
  for (const { x, z } of REAR_TUBES) {
    parts.inside.push(
      glowing(only(block(x - 4, x + 4, TUBE_Y - 0.08, TUBE_Y + 0.1, z - 0.24, z + 0.24, 0), 'front', 'down', 'left', 'right'), lamp(options, [2.5, 2.75, 2.85], [0.5, 0.52, 0.53])),
      plain(only(block(x - 4.05, x + 4.05, TUBE_Y + 0.1, TUBE_Y + 0.34, z - 0.3, z + 0.3, 0x8c8d88), 'front', 'left', 'right')),
    );
  }
}

/** 開口裡面左右兩面牆上的東西：滅火器箱、立管、電管、凸面鏡、樓梯門上的綠燈；水痕與保險桿刮過的黑印。 */
function wallThings(parts: Parts, exit: string, options: BuildingOptions): void {
  const low = options.detail === 'low';
  // 左牆朝 +X、右牆朝 −X：在 z = 0 的平面上畫好再轉過去；平面上的 x 是離開口多遠（左牆往裡是 +，右牆往裡是 −）。
  const left = (piece: BufferGeometry): BufferGeometry => piece.rotateY(Math.PI / 2).translate(-SIDE_ROOM.x, 0, 0);
  const right = (piece: BufferGeometry): BufferGeometry => piece.rotateY(-Math.PI / 2).translate(SIDE_ROOM.x, 0, 0);
  const red = 0x9c1f18;
  parts.trim.push(
    ...[
      only(block(4.5, 5.9, 3.95, 6.25, 0, 0.42, red), ...SIDES),
      panel(4.68, 5.72, 4.13, 6.07, 0.43, 0x2a2e30),
      tube(0.2, 0.2, 1.25, 5.2, 4.3, 0.3, 0xc2352b, low ? 5 : 10),
      only(block(8, 8.8, 4.4, 5.8, 0, 0.3, 0x9aa09d), ...SIDES),
    ].map(left),
  );
  parts.metal.push(
    ...[
      pipe([[9.7, 0, 0.3], [9.7, CLEAR, 0.3]], 0.2, 0x8e211a, low ? 4 : 9, 'open'),
      tube(0.42, 0.42, 0.08, 0, 0, 0, red, low ? 6 : 12).rotateX(Math.PI / 2).translate(9.7, 3.9, 0.6),
      pipe([[8.4, 5.8, 0.12], [8.4, CLEAR, 0.12]], 0.06, ZINC, 4, 'open'),
    ].map(left),
  );
  parts.stains.push(
    ...[
      runs([3.2, 11], CLEAR, low ? 6 : 22, 5.6, 0.02, 3101),
      smudge([6.4, 1.7, 0.03], [2.7, 0.1, 0], [0, 0.34, 0], 0.55),
      smudge([9.4, 2.2, 0.03], [1.5, -0.08, 0], [0, 0.2, 0], 0.5),
      grime([3, 11], 0, 1.5, 0.025, 0.6),
    ].map(left),
    ...[runs([-12, -3.2], CLEAR, low ? 6 : 22, 5.6, 0.02, 3102), smudge([-6.6, 1.9, 0.03], [2.9, 0.1, 0], [0, 0.32, 0], 0.55), grime([-12.4, -3], 0, 1.5, 0.025, 0.6)].map(right),
  );
  // 坡道口的凸面鏡：橘色的框，上半映著天花板與燈管，下半是車道。
  const [segments, size] = [low ? 10 : 24, 0.95];
  const at = (angle: number, radius: number, z: number): Vector3 => new Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, z);
  const hang = (piece: BufferGeometry): BufferGeometry => piece.rotateX(0.12).rotateY(0.3).translate(-11.4, 8.15, BEAM_ZS[0] + 1.35);
  const bright = (tone: number): Rgb => lamp(options, [tone * 0.94, tone, tone * 1.04], [0.05, 0.055, 0.06]);
  const rim: Vector3[][] = [];
  for (let index = 0; index < segments; index += 1) {
    const [a, b] = [(index / segments) * Math.PI * 2, ((index + 1) / segments) * Math.PI * 2];
    const up = Math.sin((a + b) / 2);
    parts.inside.push(hang(glowing(polygons([[at(a, 0, 0.1), at(a, size, 0), at(b, size, 0)]], 0xffffff), bright(up > 0 ? 0.3 + 0.3 * up : 0.2 + 0.1 * up))));
    rim.push([at(a, size, 0.05), at(a, size + 0.16, 0.05), at(b, size + 0.16, 0.05), at(b, size, 0.05)]);
  }
  parts.trim.push(hang(polygons(rim, 0xd0581a)), hang(tube(0.05, 0.05, 1.6, 0, size, -0.1, ZINC, 4)));
  parts.inside.push(...([[-0.52, 0.5, 0.5, 0.57, 1.7], [-0.3, 0.55, 0.28, 0.32, 1.1], [-0.75, 0.7, -0.06, 0.02, 0.05], [-0.3, 0.02, -0.4, 0.02, 0.06]] as const).map(([x0, x1, y0, y1, tone]) => hang(glowing(panel(x0, x1, y0, y1, 0.11, 0), bright(tone)))));
  // 往大廳的門：在右牆上，門上一盞綠燈。
  parts.trim.push(...[only(block(-10.8, -7.5, 0.1, 7.2, 0, 0.12, 0x39566b), 'front', 'left', 'right', 'up'), panel(-10.4, -9.7, 4.4, 6.2, 0.13, 0x11161a)].map(right));
  parts.inside.push(...exitSign(exit, options).map((piece) => right(piece.translate(-9.15, 7.75, 0.24))));
}

/** 掛在樑上的指示牌：藍底白色的箭頭，指向坡道。 */
function wayfinding(parts: Parts): void {
  const [x, y, z] = [-9.2, BEAM.bottom + 0.28, BEAM_ZS[0] + BEAM.half + 0.1];
  parts.trim.push(only(block(x - 2.2, x + 2.2, y, y + 1.25, z - 0.1, z, BLUE), ...SIDES));
  const white = 0xe8e6dc;
  const at = (points: readonly (readonly [number, number])[]): BufferGeometry => polygons([points.map(([dx, dy]) => new Vector3(x + dx, y + 0.62 + dy, z + 0.012))], white, new Vector3(x, y, z - 9));
  parts.trim.push(at([[-0.55, -0.1], [1.6, -0.1], [1.6, 0.1], [-0.55, 0.1]]), at([[-1.6, 0], [-0.5, -0.42], [-0.5, 0.42]]));
}

export function garageInterior(parts: Parts, { exit }: Words, options: BuildingOptions): void {
  structure(parts, options);
  ramp(parts, options);
  services(parts, options);
  markings(parts, options);
  garageIsland(parts, options);
  parked(parts, options);
  rearBay(parts, exit, options);
  wallThings(parts, exit, options);
  wayfinding(parts);
  // 開口底下的兩長條嵌燈（光在 CITY_GARAGE_LIGHTS）。
  for (const x of HEADER_XS) {
    parts.inside.push(glowing(grid([x - 4, CLEAR - 0.03, -1.6], [8, 0, 0], [0, 0, 0.5], 1, 1, 0), lamp(options, [2.6, 2.8, 2.9], [0.55, 0.56, 0.56])));
    parts.trim.push(only(block(x - 4.15, x + 4.15, CLEAR - 0.1, CLEAR, -1.75, -0.95, 0xb8bab6), 'front', 'back', 'left', 'right'));
  }
  parts.stains.push(smudge([0, CURB_HEIGHT_FT + 0.03, -11], [1.2, 0, 0], [0, 0, -2], 0.4));
}
