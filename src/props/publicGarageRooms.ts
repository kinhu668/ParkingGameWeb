// 3-1 街面玻璃後面的兩間：咖啡館（天花板掛滿打開的傘、牆上一支大湯匙）與停車場的大廳（樓梯、通往電梯的走廊、繳費機）。
// 自己發光（inside）：每個頂點照裡面的燈算明暗，靠窗的一截再加上外面的天光。座標是街面的：z = 0 是玻璃那面牆，往裡是負的。
// 鏡頭最近也在 25 ft 以外、隔著玻璃，圓的東西不必太細。
import { CircleGeometry, ConeGeometry, CylinderGeometry, SphereGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { tinge } from './backyardHouses';
import { person, type Person } from './cinemaLobby';
import { grid, underLamps, type Lamps } from './cityGarageKit';
import { glowing, GROCERY, stocked, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import { block, only, polygons, shade } from './partShapes';
import { BLUE, FRONT, LOBBY_WINDOW, YELLOW } from './publicGarageKit';
import { panel, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';

interface Shell {
  readonly x0: number;
  readonly x1: number;
  readonly back: number;
  readonly floor: number;
  readonly top: number;
}

/** 玻璃透進來的天光：越靠近窗越亮、越冷。 */
const daylight = (piece: BufferGeometry, strength: number): BufferGeometry =>
  tinge(piece, (_x, _y, z): Rgb => {
    const more = strength * Math.exp(Math.min(0, z + 0.6) / 2.6);
    return [1 + 0.8 * more, 1 + more, 1 + 1.25 * more];
  });

/** 一格一格的地磚，兩種顏色交錯。 */
function tiles({ x0, x1, back, floor }: Shell, front: number, size: number, colors: readonly [number, number]): BufferGeometry {
  const faces: Vector3[][] = [];
  const tones: number[] = [];
  const rng = createRng(0x71);
  const [columns, rows] = [Math.round((x1 - x0) / size), Math.round((front - back) / size)];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const [a, b] = [x0 + ((x1 - x0) * column) / columns, x0 + ((x1 - x0) * (column + 1)) / columns];
      const [near, far] = [front - ((front - back) * row) / rows, front - ((front - back) * (row + 1)) / rows];
      faces.push([new Vector3(a, floor, near), new Vector3(b, floor, near), new Vector3(b, floor, far), new Vector3(a, floor, far)]);
      tones.push(shade(colors[(row + column) % 2] ?? 0, 0.92 + 0.16 * rng()));
    }
  }
  return polygons(faces, tones);
}

/** 圓的：桌面、椅面、桶子（底下不畫）。 */
const round = (radius: number, x: number, y0: number, y1: number, z: number, color: number, sides: number): BufferGeometry[] => [
  tinted(new CylinderGeometry(radius, radius, y1 - y0, sides, 1, true).translate(x, (y0 + y1) / 2, z), color),
  tinted(new CircleGeometry(radius, sides).rotateX(-Math.PI / 2).translate(x, y1, z), color),
];
/** 細的桿子。 */
const post = (radius: number, x: number, y0: number, y1: number, z: number, color: number, sides: number): BufferGeometry => tinted(new CylinderGeometry(radius, radius, y1 - y0, sides, 1, true).translate(x, (y0 + y1) / 2, z), color);

/** 盆栽：一圈往外垂的長葉子。 */
function plant(x: number, z: number, floor: number, tall: number, low: boolean): BufferGeometry[] {
  const rng = createRng(Math.round(Math.abs(x) * 10));
  const count = low ? 6 : 15;
  const leaves = Array.from({ length: count }, (_, index) => {
    const [angle, long, up] = [index * 2.4, (0.5 + 0.3 * rng()) * tall * 0.62, floor + 1.4 + tall * (0.25 + 0.5 * (index / count))];
    const at = (out: number, y: number, side: number): Vector3 => new Vector3(x + Math.cos(angle) * out - Math.sin(angle) * side, y, z + Math.sin(angle) * out + Math.cos(angle) * side);
    return [at(0.05, up - 0.5, 0), at(long * 0.55, up + 0.25, 0.2), at(long, up - 0.12, 0), at(long * 0.55, up + 0.25, -0.2)];
  });
  return [
    tinted(new CylinderGeometry(0.62, 0.46, 1.3, low ? 6 : 12, 1, true).translate(x, floor + 0.65, z), 0xb9b2a2),
    post(0.05, x, floor + 1.1, floor + 1.2 + tall * 0.7, z, 0x5b4a34, 3),
    polygons([...leaves, ...leaves.map((leaf) => [...leaf].reverse())], [...leaves, ...leaves].map((_, index) => shade(0x3f7440, 0.8 + 0.5 * ((index * 7) % 5) * 0.2))),
  ];
}

// ── 咖啡館 ───────────────────────────────────────────────────────────────

const CAFE: Shell = { x0: -58.35, x1: -25.65, back: -17, floor: 0.5, top: 9.45 };
const PENDANTS = [-54.4, -50, -45.6, -41.2, -36.8] as const;

/** 打開的傘：一片一片的布，兩種顏色輪流，底下看得到彎的把手；掛在天花板。 */
function umbrella(x: number, y: number, z: number, radius: number, colors: readonly [number, number], low: boolean): BufferGeometry[] {
  const [ribs, high] = [low ? 6 : 8, radius * 0.52];
  const at = (index: number, out: number, up: number): Vector3 => new Vector3(x + Math.cos((index / ribs) * 2 * Math.PI) * out, y + up, z + Math.sin((index / ribs) * 2 * Math.PI) * out);
  const [faces, tones]: [Vector3[][], number[]] = [[], []];
  for (let rib = 0; rib < ribs; rib += 1) {
    const color = colors[rib % 2] ?? 0;
    const shoulder = [at(rib, radius * 0.6, high * 0.72), at(rib + 1, radius * 0.6, high * 0.72)] as const;
    // 低畫質一片布一個三角形。
    const cloth = low
      ? [[new Vector3(x, y + high, z), at(rib + 1, radius, 0), at(rib, radius, 0)]]
      : [[shoulder[0], shoulder[1], at(rib + 1, radius, 0), at(rib, radius, 0)], [new Vector3(x, y + high, z), shoulder[1], shoulder[0]]];
    faces.push(...cloth, ...cloth.map((face) => [...face].reverse()));
    tones.push(...cloth.map(() => color), ...cloth.map(() => shade(color, 0.62)));
  }
  return [polygons(faces, tones), pipe([[x, CAFE.top, z], [x, y - radius * 0.62, z], [x + 0.1, y - radius * 0.74, z], [x + 0.22, y - radius * 0.62, z]], 0.028, 0x6a4a2c, 3, 'open')];
}

const UMBRELLAS: readonly (readonly [x: number, y: number, z: number, radius: number, a: number, b: number])[] = [
  [-55.4, 7.7, -3.4, 1.7, 0xc23a2b, 0xeadfc6],
  [-47.8, 7.6, -3, 1.65, 0xe0a628, 0xe0a628],
  [-38.6, 7.8, -5.4, 1.7, 0x7d2f55, 0xb8567f],
  [-34.6, 8.3, -3, 1.55, 0x2d3f72, 0xeadfc6],
  [-30.8, 7.7, -5.4, 1.7, 0xd9702a, 0xd9702a],
  [-51.6, 8.3, -5.8, 1.5, 0x2f6f8f, 0x2f6f8f],
  [-44.2, 8.35, -6.2, 1.5, 0x3b7a55, 0xeadfc6],
];

/** 圓桌與兩張椅子；桌上兩個杯子。 */
function table(x: number, z: number, low: boolean): BufferGeometry[] {
  const { floor } = CAFE;
  const [sides, dark] = [low ? 6 : 12, 0x3b2817];
  const chair = (side: 1 | -1): BufferGeometry[] => [
    ...round(0.6, x + side * 1.75, floor + 1.42, floor + 1.54, z, 0x5d3d23, low ? 5 : 8),
    ...[-0.4, 0.4].map((dz) => post(0.05, x + side * 2.2, floor, floor + 2.9, z + dz, dark, 3)),
    only(block(x + side * 2.22 - 0.05, x + side * 2.22 + 0.05, floor + 2.4, floor + 2.95, z - 0.45, z + 0.45, dark), 'front', 'left', 'right'),
    ...(low ? [] : [-0.4, 0.4].map((dz) => post(0.05, x + side * 1.35, floor, floor + 1.45, z + dz, dark, 3))),
  ];
  return [
    ...round(1.1, x, floor + 2.35, floor + 2.45, z, 0x8a6238, sides),
    post(0.09, x, floor, floor + 2.35, z, 0x25282a, 4),
    ...chair(1),
    ...chair(-1),
    ...(low ? [] : [[-0.45, 0.3, 0xe9e4d6], [0.4, -0.25, 0xb34a32]].map(([dx = 0, dz = 0, color = 0]) => post(0.15, x + dx, floor + 2.45, floor + 2.72, z + dz, color, 5))),
  ];
}

const PASTRIES: readonly [Rgb, Rgb, Rgb] = [[0.8, 0.42, 0.14], [0.9, 0.68, 0.4], [0.5, 0.2, 0.1]];
const GUESTS: readonly (Person & { readonly sits: boolean })[] = [
  { x: -43.4, z: -8.6, turn: Math.PI, tall: 1.04, shirt: 0x4b5a3c, pants: 0x27303f, hair: 0x3a2a1c, sits: false },
  { x: -31.6, z: -3.6, turn: -Math.PI / 2, tall: 0.98, shirt: 0x2f5d74, pants: 0x1f232b, hair: 0x17120e, sits: true },
  { x: -48.8, z: -3.7, turn: -Math.PI / 2, tall: 1.03, shirt: 0xc8cbd0, pants: 0x3b3a36, hair: 0x5a3b20, sits: true },
  { x: -47.4, z: -14, turn: 0, tall: 1, shirt: 0xe4dfd2, pants: 0x23282c, hair: 0x6b4a2c, sits: false },
];

/** 坐著的：站著的人往下沉一截；腿在櫥窗的矮牆後面，從街上看不到，不畫。 */
const seated = (who: Person): BufferGeometry[] =>
  person(who, CAFE.floor - 1.25, true).filter((piece) => {
    piece.computeBoundingBox();
    return (piece.boundingBox?.min.y ?? 0) > CAFE.floor;
  });

export function cafe({ detail, lampsLit }: BuildingOptions): BufferGeometry[] {
  const low = detail === 'low';
  const { x0, x1, back, floor, top } = CAFE;
  const [wide, deep, dado] = [x1 - x0, -0.5 - back, 4];
  const lamps: Lamps = {
    at: [...PENDANTS.map((x) => [x, 6.7, -10.6] as const), [-31, 8.6, -9], [-29, 8.6, -14]],
    power: lampsLit ? 9 : 0,
    fill: lampsLit ? 0.2 : 0.12,
    tint: [1.16, 0.93, 0.66],
  };
  const [columns, rows] = low ? [4, 2] : [9, 5];
  const [from, to, face, high] = [-56, -36.6, -10.4, 4];
  const solid = [
    tiles(CAFE, -0.5, low ? 4.1 : 2.06, [0xd9cfb8, 0x3d5a4c]),
    grid([x0, top, back], [wide, 0, 0], [0, 0, deep], columns, rows, 0x5d584e),
    // 牆的下半截漆綠的，上半截米色的。
    ...([[floor, dado, 0x2f5a49], [dado, top, 0xe2d6ba]] as const).flatMap(([y0, y1, color]) => [
      grid([x0, y0, back], [wide, 0, 0], [0, y1 - y0, 0], columns, 1, color),
      grid([x0, y0, -0.5], [0, 0, -deep], [0, y1 - y0, 0], rows, 1, color),
      grid([x1, y0, back], [0, 0, deep], [0, y1 - y0, 0], rows, 1, color),
    ]),
    // 櫃台：檯面、一格一格的面板、後面的矮櫃。
    only(block(from, to, floor, high - 0.18, face - 2.2, face, 0x2f5a49), 'front', 'right'),
    only(block(from - 0.12, to + 0.12, high - 0.18, high, face - 2.3, face + 0.2, 0xd8d2c4), 'front', 'right', 'up'),
    ...(low ? [] : Array.from({ length: 8 }, (_, index) => panel(from + 0.3 + index * 2.4, from + 2.3 + index * 2.4, floor + 0.7, high - 0.6, face + 0.03, 0x3d6f5a))),
    only(block(from, to, floor, 3.6, back, back + 1.5, 0x4b3524), 'front', 'up'),
    // 義式咖啡機、磨豆機、收銀機。
    only(block(-54.6, -51.4, high, high + 1.35, face - 1.7, face - 0.4, 0xb9bcba), 'front', 'left', 'right', 'up'),
    panel(-54.4, -51.6, high + 0.2, high + 0.72, face - 0.38, 0x1b1d1e),
    ...(low ? [] : [-53.9, -53, -52.1].map((x) => post(0.13, x, high + 0.5, high + 0.86, face - 0.24, 0x2a2c2d, 5))),
    post(0.26, -50.6, high, high + 1.7, face - 1, 0x33373a, low ? 4 : 8),
    only(block(-39.6, -38.4, high, high + 1.1, face - 1.4, face - 0.5, 0x2b2f31), 'front', 'left', 'right', 'up'),
    ...UMBRELLAS.slice(0, low ? 5 : 7).flatMap(([x, y, z, radius, a, b]) => umbrella(x, y, z, radius, [a, b], low)),
    ...[[-33.4, -3.6], [-47, -3.7], [-54.2, -3.7]].slice(0, low ? 1 : 3).flatMap(([x = 0, z = 0]) => table(x, z, low)),
    ...(low ? [] : plant(-26.6, -2, floor, 4.4, low)),
    ...GUESTS.slice(0, low ? 1 : 4).flatMap(({ sits, ...who }) => (sits ? seated(who) : person(who, floor, true))),
    // 牆上的大湯匙。
    tinted(new SphereGeometry(1, low ? 8 : 14, low ? 3 : 6).scale(1.5, 0.95, 0.24).translate(-33.8, 6.9, back + 0.1), 0xd6a53e),
    only(block(-32.4, -27.2, 6.78, 7.02, back, back + 0.16, 0xd6a53e), 'front', 'up', 'down', 'right'),
    // 三塊菜單黑板。
    ...[-54.8, -48.4, -42].map((x) => only(block(x, x + 5.6, 7, 9, back, back + 0.12, 0x23282a), 'front', 'left', 'right', 'down')),
  ];
  const on = (light: Rgb): Rgb => (lampsLit ? light : [light[0] * 0.12, light[1] * 0.12, light[2] * 0.12]);
  const chalk = [-54.8, -48.4, -42].flatMap((x, board) =>
    Array.from({ length: low ? 3 : 6 }, (_, line) => {
      const [y, long] = [8.72 - line * (low ? 0.6 : 0.28), 1.5 + ((line * 5 + board * 3) % 4) * 0.42];
      return [panel(x + 0.3, x + 0.3 + long, y - 0.07, y, back + 0.14, 0), panel(x + 4.7, x + 5.2, y - 0.07, y, back + 0.14, 0)];
    }).flat(),
  );
  return [
    ...solid.map((piece) => daylight(underLamps(piece, lamps), 0.7)),
    // 後牆架上的罐子與杯子。
    ...[4.1, 5.35].map((y, row) => tinge(stocked([-55.6, back + 0.3], [-37, back + 0.3], y, 1, GROCERY + row, 0.3 + row), () => on([0.62, 0.5, 0.34]))),
    ...[5.3, 6.55].map((y) => underLamps(only(block(-55.8, -36.8, y, y + 0.07, back, back + 0.5, 0x6b4b2e), 'front', 'up'), lamps)),
    ...chalk.map((piece) => glowing(piece, on([0.62, 0.6, 0.52]))),
    // 吊燈、玻璃櫃裡的點心。
    ...PENDANTS.flatMap((x) => [
      glowing(tinted(new CircleGeometry(0.36, low ? 6 : 10).rotateX(Math.PI / 2).translate(x, 6.72, -10.6), 0), on([3.2, 2.35, 1.2])),
      underLamps(tinted(new ConeGeometry(0.52, 0.55, low ? 6 : 10, 1, true).translate(x, 6.98, -10.6), 0xb98a3a), { ...lamps, fill: 0.6 }),
      underLamps(post(0.018, x, 7.2, top, -10.6, 0x26282a, 3), lamps),
    ]),
    glowing(only(block(-45.6, -41, high, high + 1.5, face - 1.5, face - 0.2, 0), 'front', 'right'), on([0.85, 0.62, 0.34])),
    ...(low ? [] : Array.from({ length: 14 }, (_, index) => {
      const [x, y] = [-45.3 + (index % 7) * 0.62, high + 0.12 + 0.72 * Math.floor(index / 7)];
      return glowing(panel(x, x + 0.44, y, y + 0.24, face - 0.14, 0), on(PASTRIES[index % 3] ?? PASTRIES[0]));
    })),
  ];
}

// ── 大廳 ─────────────────────────────────────────────────────────────────

const LOBBY: Shell = { x0: 13.5, x1: 32.7, back: -19.2, floor: 0.5, top: 9.42 };
/** 天花板的方燈。 */
const PANELS = [[18, -4.4], [25.6, -4.4], [18, -11.6], [16.6, -16.4]] as const;

/** 往樓上的樓梯：正對著街，一階一階往裡爬，黃色的止滑條，兩邊的扶手。 */
function stairs(low: boolean): BufferGeometry[] {
  const [x0, x1, start, rise, run, count] = [23.4, 29.6, -7.6, 0.6, 0.98, 14];
  const pieces: BufferGeometry[] = [];
  for (let step = 0; step < count; step += 1) {
    const [y, z] = [LOBBY.floor + step * rise, start - step * run];
    pieces.push(
      panel(x0, x1, y, y + rise, z, 0xb7b3a8),
      only(block(x0, x1, y + rise - 0.02, y + rise, z - run, z, 0x8f8b81), 'up'),
      only(block(x0, x1, y + rise - 0.09, y + rise + 0.012, z - 0.14, z + 0.012, YELLOW), 'front', ...(low ? [] : (['up'] as const))),
    );
  }
  for (const [x, inner] of [[x0, -1], [x1, 1]] as const) {
    // 梯邊的牆從地板封到樓梯上面 1 ft，扶手跟著樓梯斜，都到天花板為止：再上去就穿出剖面了。
    const at = (step: number, up: number): Vector3 => new Vector3(x, LOBBY.floor + step * rise + up, start - step * run);
    const end = (up: number): number => Math.min(count, (LOBBY.top - LOBBY.floor - up) / rise);
    const stringer = [at(0, 0), at(end(1), 0).setY(LOBBY.floor), at(end(1), 1), at(0, 1)];
    pieces.push(polygons([inner < 0 ? stringer : [...stringer].reverse(), inner < 0 ? [...stringer].reverse() : stringer], 0xcfccc1));
    const rail = (up: number, radius: number): BufferGeometry => pipe([at(-0.6, up).toArray(), at(end(up), up).toArray()], radius, 0xb9bcba, low ? 3 : 6, 'open');
    pieces.push(rail(3.4, 0.09), rail(2.1, 0.045), ...[0, 4, 8].map((step) => post(0.055, x, LOBBY.floor + step * rise, LOBBY.floor + step * rise + 3.4, start - step * run, 0x9ba09f, low ? 3 : 5)));
  }
  return pieces;
}

/** 背對著街：一個在繳費，一個正在上樓（站在第三階）。 */
const WAITING: readonly (Person & { readonly y: number })[] = [
  { x: 21.3, y: 0.5, z: -16.4, turn: Math.PI, tall: 1.02, shirt: 0x6f7f8c, pants: 0x2a2f3d, hair: 0x241a12 },
  { x: 27.6, y: 2.3, z: -10.05, turn: Math.PI, tall: 0.97, shirt: 0x8a5a48, pants: 0x33353a, hair: 0x4a3220 },
];

export function lobby({ detail, lampsLit }: BuildingOptions): BufferGeometry[] {
  const low = detail === 'low';
  const { x0, x1, back, floor, top } = LOBBY;
  const lamps: Lamps = { at: PANELS.map(([x, z]) => [x, top - 0.3, z] as const), power: lampsLit ? 15 : 0, fill: lampsLit ? 0.24 : 0.12, tint: [1, 0.98, 0.92] };
  const white = 0xd9d6cb;
  // 往電梯的走廊：後牆上的開口、裡面更暗的一段、盡頭是跟樓上一樣的黃色門框。
  const [open0, open1, high, end] = [14.6, 19.4, 7.7, -27];
  const steel = (from: number, to: number): BufferGeometry => tinge(grid([from, floor, end + 0.04], [to - from, 0, 0], [0, 6.6, 0], low ? 1 : 6, 1, 0xa9adab), (x) => 0.9 + 0.14 * Math.sin(x * 9));
  /** 樓梯爬進去的那一段比後牆深。 */
  const [well0, well1, well] = [23.4, 29.6, back - 2.3];
  const solid = [
    tiles(LOBBY, -0.5, low ? 6.4 : 3.2, [0xb7b2a6, 0xaaa598]),
    grid([x0, top, back], [x1 - x0, 0, 0], [0, 0, -0.5 - back], low ? 3 : 7, low ? 2 : 7, 0xe2dfd6),
    // 後牆在走廊與樓梯的兩邊；一道藍色的帶子。
    ...([[x0, open0], [open1, well0], [well1, x1]] as const).flatMap(([a, b]) => ([[floor, 3.2, white], [3.2, 3.7, BLUE], [3.7, top, white]] as const).map(([y0, y1, color]) => grid([a, y0, back], [b - a, 0, 0], [0, y1 - y0, 0], 1, y1 - y0 > 1 ? 2 : 1, color))),
    grid([open0, high, back], [open1 - open0, 0, 0], [0, top - high, 0], 2, 1, white),
    grid([well0, floor, well], [well1 - well0, 0, 0], [0, top - floor, 0], 2, 2, white),
    grid([well0, floor, back], [0, 0, well - back], [0, top - floor, 0], 1, 2, white),
    grid([well1, floor, well], [0, 0, back - well], [0, top - floor, 0], 1, 2, white),
    grid([well0, top, well], [well1 - well0, 0, 0], [0, 0, back - well], 2, 1, white),
    // 東邊的矮牆、西邊到車道的那面牆（窗的上下兩段；窗畫在 publicGaragePassage.ts）。
    grid([x1, floor, back], [0, 0, 3.4], [0, top - floor, 0], 1, 2, white),
    grid([x0, floor, -0.5], [0, 0, -7], [0, top - floor, 0], 3, 2, white),
    ...([[floor, LOBBY_WINDOW.base ?? 0], [LOBBY_WINDOW.top, top]] as const).map(([y0, y1]) => grid([x0, y0, LOBBY_WINDOW.front - FRONT], [0, 0, LOBBY_WINDOW.back - LOBBY_WINDOW.front], [0, y1 - y0, 0], 3, 1, white)),
    // 走廊。
    grid([open0, floor, back], [open1 - open0, 0, 0], [0, 0, end - back], 2, 3, 0x9d998e),
    grid([open0, high, end], [open1 - open0, 0, 0], [0, 0, back - end], 2, 3, white),
    grid([open0, floor, back], [0, 0, end - back], [0, high - floor, 0], 3, 1, white),
    grid([open1, floor, end], [0, 0, back - end], [0, high - floor, 0], 3, 1, white),
    panel(open0, open1, floor, high, end, 0xdba51c),
    steel(15.3, 16.98),
    steel(17.02, 18.7),
    ...stairs(low),
    // 繳費機、長椅、樓層的牌子、盆栽、垃圾桶。
    only(block(20.4, 22.4, floor, 6.6, back, back + 1.2, BLUE), 'front', 'left', 'right', 'up'),
    panel(20.6, 22.2, floor + 2.7, 6.1, back + 1.22, 0xc9ccca),
    only(block(30.6, 32.4, floor + 1.35, floor + 1.55, -14.6, -8.4, 0x9a7446), 'front', 'left', 'up'),
    ...[-14.2, -8.8].map((z) => only(block(30.8, 32.2, floor, floor + 1.35, z - 0.1, z + 0.1, 0x33383a), 'front', 'left')),
    ...plant(31.4, -2.2, floor, 4.6, low),
    ...round(0.6, 20.3, floor, floor + 2.4, -10.4, 0x5a6062, low ? 6 : 12),
    only(block(x0, x0 + 0.1, 4, 7.6, -5.6, -2.2, 0x1d3c63), 'right'),
    ...(low ? [] : WAITING.flatMap(({ y, ...who }) => person(who, y, false))),
  ];
  const on = (light: Rgb): Rgb => (lampsLit ? light : [light[0] * 0.15, light[1] * 0.15, light[2] * 0.15]);
  return [
    ...solid.map((piece) => daylight(underLamps(piece, lamps), 0.8)),
    ...PANELS.map(([x, z]) => glowing(only(block(x - 1.9, x + 1.9, top - 0.08, top - 0.04, z - 0.9, z + 0.9, 0), 'down', 'front'), on([2, 2.05, 1.98]))),
    glowing(panel(20.85, 21.95, 4.6, 5.6, back + 1.24, 0), on([0.16, 0.5, 0.72])),
    glowing(only(block(15.4, 18.6, high - 0.06, high - 0.03, end + 0.6, end + 2, 0), 'down', 'front'), on([2.1, 1.8, 1.2])),
    // 牌子上一行一行的字。
    ...(low ? [] : Array.from({ length: 6 }, (_, line) => glowing(only(block(x0 + 0.1, x0 + 0.12, 7.1 - line * 0.5, 7.24 - line * 0.5, -4.9 - 0.3 * (line % 3), -2.6, 0), 'right'), on([0.7, 0.72, 0.74])))),
  ];
}
