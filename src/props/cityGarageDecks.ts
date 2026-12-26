// 2-2 停車場大樓的樓上：三層有頂的停車層，從胸牆與上一層之間的開口看進去；最上面是露天的屋頂。
// 街上只看得到天花板、柱子、欄杆與車的上半截。燈光自己算（cityGarageKit.ts 的 underLamps），開口外面的東西才用場地光。
import type { BufferGeometry } from 'three';
import { parkedCar, type CarShape } from './cityGarageCars';
import { BLUE, CONCRETE, DECKS, exitSign, grid, lamp, LEFT, RIGHT, ROOF, TOWER_X, underLamps, WHITE_PAINT, YELLOW, ZINC, type Deck, type Lamps, type Words } from './cityGarageKit';
import { glowing } from './interiorKit';
import { block, only, shade, type Point } from './partShapes';
import { panel, tube, type BuildingOptions, type Parts } from './storefrontKit';
import { pipe } from './tubes';

const [X0, X1] = [LEFT + 0.7, TOWER_X];
/** 往裡畫到多深：越高的樓層，街上看得到的天花板越淺。 */
const DEPTHS = [40, 26, 18] as const;
/** 一排燈管（一支 8 ft，沿著 X）；離天花板多遠。 */
const TUBE_XS = [-17.4, -5.2, 7] as const;
const TUBE_ZS = [-6.4, -19.5, -32.5] as const;
const DROP_FT = 0.85;
const COLUMN_XS = [-22.4, -12.9, 13.3] as const;

/** 第幾層、x、車型、顏色；車頭朝著街。 */
const CARS: readonly (readonly [level: number, x: number, shape: CarShape, paint: number])[] = [
  [0, -17.6, 'crossover', 0x8d1f1b],
  [0, -7.6, 'sedan', 0xc9cccb],
  [0, 1, 'van', 0x2f4f77],
  [0, 9.4, 'crossover', 0x24272b],
  [1, -17.6, 'sedan', 0x8f959a],
  [1, -7.9, 'crossover', 0xd4d3cd],
  [1, 0.6, 'hatch', 0x5f1c1a],
  [1, 9.2, 'van', 0x9a9484],
  [2, -17.6, 'van', 0xcfd0cd],
  [2, -7.8, 'sedan', 0x6b2a22],
  [2, 1, 'crossover', 0x6f767c],
  [2, 9.3, 'hatch', 0x31506e],
];
/** 屋頂的車；後面那一排街上看不到，只有 high 畫。 */
const ROOF_CARS: readonly (readonly [x: number, z: number, shape: CarShape, paint: number])[] = [
  [-17.95, -2.6, 'crossover', 0x3b4c63],
  [-9.05, -2.6, 'hatch', 0x9a9484],
  [-0.15, -2.6, 'sedan', 0x7f1d1a],
  [8.75, -2.6, 'van', 0xcfd0cd],
  [-17.95, -31, 'sedan', 0x8f959a],
  [-9.05, -31, 'van', 0x2f4f77],
  [-0.15, -31, 'crossover', 0x24272b],
  [8.75, -31, 'sedan', 0xc9cccb],
];

/** 停在第一層最裡面的車，車尾朝著街：從前一排的空隙看得到；最後一台只有 high 畫。 */
const REAR_CARS: readonly (readonly [x: number, shape: CarShape, paint: number])[] = [
  [-10.4, 'van', 0x6f1a18],
  [-3.4, 'sedan', 0x33373b],
  [5.4, 'crossover', 0xb9bcbd],
];
/** 街燈照在最外面一排柱子上的光。 */
const STREET: Omit<Lamps, 'power' | 'fill'> = { at: [[LEFT + 1, 20, 7], [24, 14, 26]], tint: [1.08, 0.98, 0.83] };

const lampsOf = ({ ceiling }: Deck, depth: number, { lampsLit }: BuildingOptions): Lamps => ({
  at: TUBE_ZS.filter((z) => z > -depth).flatMap((z) => TUBE_XS.flatMap((x) => [-3, 0, 3].map((dx): Point => [x + dx, ceiling - DROP_FT, z]))),
  power: lampsLit ? 7.5 : 0,
  // 沒開燈是白天：從胸牆上面透進來的天光。
  fill: lampsLit ? 0.1 : 0.085,
  tint: [0.92, 0.99, 1.02],
});

/** 開口裡的一層。 */
function deckInterior(parts: Parts, deck: Deck, level: number, exit: string, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const depth = DEPTHS[level] ?? 18;
  const lamps = lampsOf(deck, depth, options);
  const step = low ? 5.4 : 2.7;
  const [columns, rows] = [Math.round((X1 - X0) / step), Math.round(depth / step)];
  const { floor, ceiling, high } = deck;
  const wide = X1 - X0;
  const slab = 0xb9b6ac;
  const baked: BufferGeometry[] = [
    // 天花板、地板、後牆與兩側的牆。
    grid([X0, ceiling, -depth], [wide, 0, 0], [0, 0, depth - 0.8], columns, rows, slab),
    grid([X0, floor, -0.9], [wide, 0, 0], [0, 0, 0.9 - depth], Math.ceil(columns / 2), Math.ceil(rows / 2), 0x7c7a74),
    grid([X0, floor, -depth], [wide, 0, 0], [0, 3.6, 0], Math.ceil(columns / 2), 1, BLUE),
    grid([X0, floor + 3.6, -depth], [wide, 0, 0], [0, ceiling - floor - 3.6, 0], Math.ceil(columns / 2), 2, WHITE_PAINT),
    grid([X0, floor, 0], [0, 0, -depth], [0, ceiling - floor, 0], Math.ceil(rows / 2), 3, WHITE_PAINT),
    grid([X1, floor, -depth], [0, 0, depth], [0, ceiling - floor, 0], Math.ceil(rows / 2), 3, WHITE_PAINT),
  ];
  // 往裡走的樑：底面與上一層的胸牆一樣低，兩側受光。
  for (const x of COLUMN_XS) {
    const [a, b, long] = [x - 0.7, x + 0.7, depth - 1];
    const cells = Math.ceil(rows / 2);
    baked.push(
      grid([a, high, -depth], [b - a, 0, 0], [0, 0, long], 1, cells, slab),
      grid([a, high, -depth], [0, 0, long], [0, ceiling - high, 0], cells, 1, slab),
      grid([b, high, -1], [0, 0, -long], [0, ceiling - high, 0], cells, 1, slab),
      // 柱子。
      ...[-1.1, -18.6].filter((z) => z > -depth).flatMap((z) => [
        ...(z < -9 ? [grid([x - 0.85, floor, z], [1.7, 0, 0], [0, high - floor, 0], 1, 3, WHITE_PAINT)] : []),
        grid([x + 0.85, floor, z], [0, 0, -1.7], [0, high - floor, 0], 1, 3, WHITE_PAINT),
        grid([x - 0.85, floor, z - 1.7], [0, 0, 1.7], [0, high - floor, 0], 1, 3, WHITE_PAINT),
      ]),
    );
  }
  // 左邊盡頭的牆從外面看得到的厚度。
  parts.stone.push(panel(LEFT, X0, deck.rail, high, 0, CONCRETE));
  // 灑水的紅管從樑底下橫過去。
  for (const z of low ? [-9.6] : [-9.6, -22]) {
    baked.push(pipe([[X0, high - 0.16, z], [X1, high - 0.16, z]], 0.11, 0x8e211a, low ? 3 : 6, 'open'));
  }
  parts.inside.push(
    ...baked.map((piece) => underLamps(piece, lamps)),
    // 最外面一排柱子朝街的那一面。
    ...COLUMN_XS.map((x) => underLamps(grid([x - 0.85, floor, -1.1], [1.7, 0, 0], [0, high - floor, 0], 1, 4, WHITE_PAINT), { ...STREET, power: options.lampsLit ? 24 : 0, fill: 0.08 })),
    // 往樓梯間的綠燈。
    ...exitSign(exit, options).map((piece) => piece.rotateY(-0.5).translate(X1 - 2.4, high - 1.5, -5)),
  );
  // 燈管與白鐵的燈座。
  for (const z of TUBE_ZS.filter((at) => at > -depth)) {
    for (const [index, x] of TUBE_XS.entries()) {
      // 有一支快壞了，比較暗。
      const age = level === 1 && index === 0 ? 0.35 : 0.94 + 0.06 * ((index + level) % 2);
      parts.inside.push(
        glowing(only(block(x - 4, x + 4, ceiling - DROP_FT, ceiling - DROP_FT + 0.17, z - 0.24, z + 0.24, 0xffffff), 'front', 'down', 'left', 'right'), lamp(options, [2.5 * age, 2.75 * age, 2.85 * age], [0.35, 0.36, 0.37])),
        underLamps(only(block(x - 4.05, x + 4.05, ceiling - DROP_FT + 0.17, ceiling - DROP_FT + 0.42, z - 0.3, z + 0.3, 0xd5d6d0), 'front', 'left', 'right'), { ...lamps, fill: 0.35 }),
      );
    }
  }
  // 車。
  for (const [at, x, shape, paint] of CARS) {
    if (at === level) {
      const car = parkedCar(shape, paint, options, false);
      parts.inside.push(...car.gloss.map((piece) => underLamps(piece.translate(x, floor, -2.5), { ...lamps, fill: lamps.fill * 1.5 }, 0.3)), ...car.glow.map((piece) => piece.translate(x, floor, -2.5)));
    }
  }
}

/** 第一層最裡面的車：只露出一小塊，用簡單的。 */
function rearCars(parts: Parts, deck: Deck, options: BuildingOptions): void {
  const lamps = lampsOf(deck, DEPTHS[0], options);
  for (const [x, shape, paint] of options.detail === 'low' ? REAR_CARS.slice(0, 2) : REAR_CARS) {
    const car = parkedCar(shape, paint, { ...options, detail: 'low' }, false);
    parts.inside.push(...car.gloss.map((piece) => underLamps(piece.rotateY(Math.PI).translate(x, deck.floor, -39.4), lamps, 0.3)));
  }
}

/** 胸牆上的欄杆：三根橫的鋼管與立柱。 */
function railing(parts: Parts, x0: number, x1: number, y: number, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const color = shade(ZINC, 1.1);
  const z = -0.4;
  for (const [index, up] of (low ? [1.1, 1.9] : [0.6, 1.25, 1.9]).entries()) {
    parts.trim.push(pipe([[x0, y + up, z], [x1, y + up, z]], up > 1.8 ? 0.085 : 0.05, index % 2 === 0 ? color : shade(color, 0.92), low ? 3 : 6, 'open'));
  }
  const count = Math.max(1, Math.round((x1 - x0) / 6.4));
  for (let post = 0; post <= count; post += 1) {
    const x = x0 + 0.1 + ((x1 - x0 - 0.2) * post) / count;
    parts.trim.push(tube(0.07, 0.07, 1.9, x, y, z, color, low ? 3 : 6));
    if (!low) {
      parts.trim.push(only(block(x - 0.2, x + 0.2, y, y + 0.05, z - 0.2, z + 0.2, color), 'front', 'left', 'right', 'up'));
    }
  }
}

/** 屋頂：露天的一層，兩根燈桿、停滿的車、停車格的線。 */
function roofDeck(parts: Parts, deck: Deck, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const { floor } = deck;
  const [x0, x1, back] = [LEFT + 0.8, RIGHT - 0.8, -48.2];
  const poles = [[-13.5, -3.2], [4.3, -3.2]] as const;
  const height = 12.4;
  const lamps: Lamps = {
    at: poles.flatMap(([x, z]) => [-1.2, 1.2].map((dx): Point => [x + dx, floor + height, z - 2])),
    power: options.lampsLit ? 85 : 0,
    // 屋頂白天曬得到太陽。
    fill: options.lampsLit ? 0.035 : 0.62,
    tint: [1, 0.97, 0.88],
  };
  const cell = low ? 9 : 4.5;
  const baked = [
    grid([x0, floor, -0.8], [x1 - x0, 0, 0], [0, 0, back + 0.8], Math.round((x1 - x0) / cell), Math.round(-back / cell), 0x7d7b75),
    // 女兒牆的內側。
    grid([x1, floor, -0.8], [x0 - x1, 0, 0], [0, ROOF - floor, 0], Math.round((x1 - x0) / cell), 1, 0x9a958b),
    grid([x0, floor, back], [x1 - x0, 0, 0], [0, ROOF - floor, 0], 6, 1, 0x9a958b),
    grid([x0, floor, -0.8], [0, 0, back + 0.8], [0, ROOF - floor, 0], 6, 1, 0x9a958b),
    grid([x1, floor, back], [0, 0, -0.8 - back], [0, ROOF - floor, 0], 6, 1, 0x9a958b),
  ];
  for (let x = -22.4; x < 14; x += 8.9) {
    for (const [near, far] of [[-1.2, -18.5], [-30, -47]] as const) {
      baked.push(grid([x - 0.16, floor + 0.03, near], [0.32, 0, 0], [0, 0, far - near], 1, 4, 0xd8d6cc));
    }
  }
  // 燈桿底下漆成黃色的水泥墩。
  baked.push(...poles.map(([x, z]) => only(block(x - 0.7, x + 0.7, floor, floor + 2.2, z - 0.7, z + 0.7, YELLOW), 'front', 'left', 'right', 'up', 'back')));
  for (const [x, z, shape, paint] of low ? ROOF_CARS.slice(0, 4) : ROOF_CARS) {
    baked.push(...parkedCar(shape, paint, { ...options, detail: 'low' }, false).gloss.map((piece) => piece.translate(x, floor, z)));
  }
  parts.inside.push(...baked.map((piece) => underLamps(piece, lamps, 0)));
  for (const [x, z] of poles) {
    const top = floor + height;
    parts.metal.push(
      tube(0.16, 0.24, height - 2, x, floor + 2.2, z, 0x4a4e50, low ? 5 : 10),
      only(block(x - 1.9, x + 1.9, top + 0.1, top + 0.32, z - 0.14, z + 0.14, 0x4a4e50), 'front', 'back', 'up', 'down', 'left', 'right'),
    );
    for (const side of [-1, 1]) {
      const [a, b] = [x + side * 1.2 - 0.7, x + side * 1.2 + 0.7];
      parts.metal.push(block(a, b, top + 0.32, top + 0.62, z - 1.5, z + 0.7, 0x4a4e50));
      parts.inside.push(glowing(only(block(a + 0.12, b - 0.12, top + 0.26, top + 0.32, z - 1.4, z + 0.6, 0xffffff), 'down', 'front', 'left', 'right', 'back'), lamp(options, [3.2, 3, 2.5], [0.5, 0.5, 0.48])));
    }
  }
}

/** 樓上全部。 */
export function upperDecks(parts: Parts, { exit }: Words, options: BuildingOptions): void {
  for (const [level, deck] of DECKS.entries()) {
    railing(parts, LEFT + 0.2, TOWER_X - 0.9, deck.rail, options);
    if (level < DECKS.length - 1) {
      deckInterior(parts, deck, level, exit, options);
    } else {
      roofDeck(parts, deck, options);
    }
    if (level === 0) {
      rearCars(parts, deck, options);
    }
  }
}
