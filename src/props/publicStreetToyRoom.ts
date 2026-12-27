// 3-1 對街 TIN ACORN TOYS 玻璃後面的店內：櫥窗裡的木頭火車、錫機器人、熊、娃娃屋，天花板下吊著風箏與飛機，後面一整牆的盒子。
// 零件與材質在 interiorKit.ts；座標與 publicStreetToys.ts 相同（英尺，牆面 z = 0）。只從外面看，背面與底面不畫。
import type { BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { dot, face, GROCERY, item, lightRoom, stocked, turned } from './interiorKit';
import type { Shop } from './nightNorthKit';
import { customer, floorAndCeiling, pendants, sidePanel, small } from './northShopRooms';
import { shade } from './partShapes';
import { round } from './plazaInterior';
import { spread, type Spot } from './plazaStores';
import { patch } from './publicStreetKit';
import { TOYS, TOY_SHOP } from './publicStreetToys';

const [RED, BLUE, YELLOW, GREEN, WOOD, CREAM] = [0xb53a2c, 0x2f6186, 0xdba53a, 0x4d8258, 0xc79a62, 0xeadfc6];
const cycle = (index: number): number => [RED, YELLOW, BLUE, GREEN, CREAM][index % 5] ?? RED;

/** 坐著的布偶熊；size 是頭的半徑。 */
function bear(x: number, y: number, z: number, size: number, color: number, detail: VehicleDetail): BufferGeometry[] {
  /** 頭與身體圓一點，手腳小，邊少一點。 */
  const ball = (dx: number, dy: number, dz: number, radius: number, tone: number): BufferGeometry =>
    detail === 'low'
      ? dot(x + dx * size, y + dy * size, z + (dz + radius) * size, radius * size, shade(color, tone), 6)
      : turned(spread(-90, 90, radius > 0.6 ? 5 : 3).map((angle): Spot => [radius * size * Math.cos((angle * Math.PI) / 180) + 0.001, y + (dy + radius * Math.sin((angle * Math.PI) / 180)) * size]), x + dx * size, z + dz * size, shade(color, tone), radius > 0.6 ? 9 : 6);
  return [
    ball(0, 1.05, 0, 1.15, 0.95),
    ball(0, 2.75, 0.1, 1, 1.05),
    ball(-0.95, 0.4, 0.75, 0.5, 1),
    ball(0.95, 0.4, 0.75, 0.5, 1),
    ...[-1, 1].flatMap((side) => [
      dot(x + side * 0.75 * size, y + 3.6 * size, z, 0.4 * size, shade(color, 0.9), 7),
      ...(detail === 'low' ? [] : [ball(side * 1.05, 1.5, 0.35, 0.42, 0.9), dot(x + side * 0.36 * size, y + 2.95 * size, z + 1.04 * size, 0.12 * size, 0x1d1815, 5)]),
    ]),
    dot(x, y + 2.5 * size, z + 1.13 * size, 0.42 * size, shade(color, 1.35), detail === 'low' ? 5 : 8),
    dot(x, y + 2.66 * size, z + 1.16 * size, 0.15 * size, 0x1d1815, 5),
  ];
}

/** 木頭火車：車頭與幾節車廂，往左開。 */
function train(x: number, y: number, z: number, cars: number, detail: VehicleDetail): BufferGeometry[] {
  const wheels = (left: number, right: number, radius: number): BufferGeometry[] => [left + radius, right - radius].map((at) => dot(at, y + radius, z + 0.42, radius, 0x2d2724, detail === 'low' ? 6 : 10));
  return [
    item(x, x + 1.9, y + 0.24, y + 0.42, z - 0.38, z + 0.38, WOOD),
    round(0.34, 0.34, 1.15, 0, 0, 0, RED, detail === 'low' ? 4 : 8).rotateZ(-Math.PI / 2).translate(x + 0.05, y + 0.78, z),
    dot(x + 0.03, y + 0.78, z + 0.3, 0.05, YELLOW, 5),
    item(x + 1.15, x + 1.85, y + 0.42, y + 1.5, z - 0.36, z + 0.36, BLUE),
    face(x + 1.28, x + 1.72, y + 0.95, y + 1.32, z + 0.37, CREAM),
    item(x + 1.05, x + 1.95, y + 1.5, y + 1.6, z - 0.44, z + 0.44, RED),
    round(0.12, 0.09, 0.5, x + 0.35, y + 1.05, z, 0x2d2724, 5),
    ...wheels(x + 0.05, x + 1.9, 0.27),
    ...Array.from({ length: cars }, (_, car) => {
      const left = x + 2.15 + car * 1.75;
      return [
        item(left, left + 1.5, y + 0.24, y + 0.38, z - 0.36, z + 0.36, WOOD),
        item(left + 0.06, left + 1.44, y + 0.38, y + 1 - 0.15 * (car % 2), z - 0.34, z + 0.34, cycle(car + 1)),
        ...(detail === 'low' ? [] : [0.3, 0.75, 1.2].map((dx, load) => round(0.2, 0.2, 0.42, left + dx, y + 0.85, z - 0.05, cycle(car + load + 3), 6))),
        ...wheels(left + 0.12, left + 1.4, 0.2),
      ];
    }).flat(),
  ];
}

/** 上發條的錫機器人。 */
function robot(x: number, y: number, z: number): BufferGeometry[] {
  const tin = 0x8fa0a6;
  return [
    ...[-0.36, 0.08].map((dx) => item(x + dx, x + dx + 0.28, y, y + 0.7, z - 0.15, z + 0.2, shade(tin, 0.75))),
    item(x - 0.5, x + 0.5, y + 0.7, y + 1.75, z - 0.25, z + 0.25, tin),
    item(x - 0.34, x + 0.34, y + 1.85, y + 2.45, z - 0.22, z + 0.22, shade(tin, 1.1)),
    face(x - 0.3, x + 0.3, y + 0.95, y + 1.45, z + 0.27, RED),
    ...[-0.16, 0, 0.16].map((dx, index) => dot(x + dx, y + 1.2, z + 0.29, 0.06, [YELLOW, CREAM, GREEN][index] ?? CREAM, 6)),
    ...[-0.15, 0.15].map((dx) => dot(x + dx, y + 2.2, z + 0.24, 0.085, YELLOW, 6)),
    ...[-1, 1].map((side) => item(x + side * 0.64 - 0.12, x + side * 0.64 + 0.12, y + 0.85, y + 1.65, z - 0.12, z + 0.16, shade(tin, 0.85))),
    face(x - 0.02, x + 0.02, y + 2.45, y + 2.8, z, 0x3a3d3f),
    dot(x, y + 2.84, z, 0.08, RED, 6),
  ];
}

/** 斜屋頂的娃娃屋：正面打開，四個房間四種壁紙。 */
function dollHouse(x: number, y: number, z: number): BufferGeometry[] {
  const [half, high] = [1.35, 1.9];
  return [
    item(x - half, x + half, y, y + high, z - 0.8, z, CREAM),
    patch([[x - half - 0.2, y + high], [x + half + 0.2, y + high], [x, y + high + 1.15]], z + 0.06, 0x7a3b33),
    patch([[x - half * 0.62, y + high + 0.08], [x + half * 0.62, y + high + 0.08], [x, y + high + 0.82]], z + 0.08, 0xd9c79c),
    ...[[-1, 0, 0x6f97a0], [0, 0, 0xd7a08a], [-1, 1, 0xc9b25e], [0, 1, 0x86a07a]].flatMap(([column = 0, row = 0, paper = 0]) => {
      const [left, foot] = [x + column * half + 0.08, y + 0.1 + row * 0.92];
      return [face(left, left + half - 0.16, foot, foot + 0.78, z + 0.02, paper), face(left + 0.2, left + 0.62, foot, foot + 0.3, z + 0.04, shade(paper, 0.5)), face(left + 0.82, left + 1.02, foot + 0.35, foot + 0.62, z + 0.04, CREAM)];
    }),
  ];
}

/** 吊在天花板下的菱形風箏與尾巴。 */
const kite = (x: number, y: number, z: number, size: number, [first, second]: readonly [number, number]): BufferGeometry[] => [
  patch([[x - size * 0.7, y], [x, y - size], [x, y + size * 0.72]], z, first),
  patch([[x, y - size], [x + size * 0.7, y], [x, y + size * 0.72]], z, second),
  ...[1, 2, 3].map((knot) => patch([[x + 0.12 * (knot % 2) - 0.14, y - size - knot * 0.34], [x + 0.12 * (knot % 2) + 0.14, y - size - knot * 0.34 - 0.08], [x + 0.12 * (knot % 2) + 0.12, y - size - knot * 0.34 + 0.12]], z, knot % 2 === 0 ? first : second)),
];

/** 吊著的雙翼飛機。 */
const biplane = (x: number, y: number, z: number, color: number): BufferGeometry[] => [
  patch([[x - 1.1, y - 0.1], [x + 0.9, y - 0.22], [x + 1.15, y], [x + 0.9, y + 0.2], [x - 1.1, y + 0.12]], z, color),
  patch([[x - 1.25, y], [x - 0.85, y], [x - 1, y + 0.5], [x - 1.25, y + 0.5]], z + 0.02, YELLOW),
  item(x - 0.1, x + 0.6, y + 0.36, y + 0.42, z - 1.2, z + 1.2, CREAM),
  item(x - 0.1, x + 0.6, y - 0.26, y - 0.2, z - 1.2, z + 1.2, CREAM),
  dot(x + 1.16, y, z + 0.05, 0.16, 0x2d2724, 6),
];

export function toysRoom({ parts, options: { detail }, low }: Shop): void {
  const [x0, x1, back, ceiling, front] = [TOYS.x0 + 1.2, TOYS.x1 - 1.2, -17, 10.6, -0.85];
  const { mouth, door, doorZ } = TOY_SHOP;
  const [sage, floor] = [0x93a88a, 0x94714a];
  const plans: Spot[][] = [
    [[x0, back], [x0, doorZ], [x1, doorZ], [x1, back]],
    [[x0, doorZ], [x0, front], [mouth[0], front], [door[0], doorZ]],
    [[door[1], doorZ], [mouth[1], front], [x1, front], [x1, doorZ]],
  ];
  const child = (x: number, z: number, look: Parameters<typeof customer>[2]): BufferGeometry[] => customer(0, 0, look, detail).map((piece) => piece.scale(0.62, 0.62, 0.62).translate(x, 0, z));
  const solid = [
    ...plans.flatMap((plan) => floorAndCeiling(plan, ceiling, floor, CREAM)),
    face(x0, x1, 0, ceiling, back, sage),
    sidePanel('right', x0, [0, ceiling], [back, front], sage),
    sidePanel('left', x1, [0, ceiling], [back, front], sage),
    // 後牆與兩側的架子：一整面的盒子。
    ...[1.2, 3.6, 6].flatMap((y, index) => [
      stocked([x0 + 0.6, back + 1.1], [x1 - 0.6, back + 1.1], y, 2, GROCERY + ((index * 2) % 4), 0.17 + 0.31 * index),
      small(detail, x0 + 0.4, x1 - 0.4, y - 0.12, y, back, back + 1.2, WOOD),
      stocked([x1 - 0.9, back + 1], [x1 - 0.9, -6], y, 2, GROCERY + ((index + 1) % 4), 0.4 + 0.2 * index),
      stocked([x0 + 0.9, -6], [x0 + 0.9, back + 1], y, 2, GROCERY + ((index + 2) % 4), 0.05 + 0.27 * index),
    ]),
    // 中間的矮桌：積木與盒子疊成塔。
    ...[-57, -34].flatMap((x, table) => [
      item(x - 2.6, x + 2.6, 0, 2.3, -10.4, -8, shade(WOOD, 0.75)),
      ...(low ? [] : [0, 1, 2, 3, 4, 5, 6]).map((block) => {
        const [level, along] = [block < 4 ? 0 : block < 6 ? 1 : 2, block < 4 ? block : block < 6 ? block - 3.5 : 1.5];
        return item(x - 1.7 + along * 0.95, x - 0.85 + along * 0.95, 2.3 + level * 0.85, 3.12 + level * 0.85, -9.4, -8.6, cycle(block + table * 2));
      }),
    ]),
    // 櫃檯、店員、大人帶著小孩。
    item(-49.4, -42.4, 0, 3.2, -14, -12.2, TEAL_COUNTER),
    item(-49.6, -42.2, 3.2, 3.34, -14.1, -12, WOOD),
    item(-44.4, -43.2, 3.34, 4.2, -13.5, -12.8, 0x3a3d3e),
    ...customer(-46.6, -15.2, { coat: 0xb5633a, apron: 0x36505a, hair: 0x8a8378 }, 'low'),
    ...customer(-38.9, -6.6, { coat: 0x4a5f7a, away: true, hair: 0x4a2f1c }, detail),
    ...child(-37.4, -6.2, { coat: YELLOW, away: true, hair: 0x6b4526 }),
    ...customer(-53.6, -6.8, { coat: 0x7d4650, hair: 0x2a1d16 }, 'low'),
    // 兩邊的櫥窗台：右邊火車、機器人、熊、積木塔。
    item(x0, mouth[0], 0, 1.9, -3.9, front, WOOD),
    item(mouth[1], x1, 0, 1.9, -3.9, front, WOOD),
    ...train(-41, 1.9, -1.65, low ? 2 : 3, detail),
    ...(low ? [] : robot(-32.6, 1.9, -1.9)),
    ...bear(-30.4, 1.9, -2.5, 0.52, 0x9a6b42, detail),
    ...(low ? [] : bear(-28.7, 1.9, -1.9, 0.34, 0xd8c7a0, detail)),
    ...(low ? [] : [[-36.6, 0, RED], [-35.8, 0, YELLOW], [-36.3, 1, BLUE], [-35.7, 1, CREAM], [-36.05, 2, GREEN], [-35.95, 3, RED]]).map(([x = 0, level = 0, color = 0]) => item(x - 0.38, x + 0.38, 1.9 + level * 0.76, 2.64 + level * 0.76, -3.4, -2.7, color)),
    // 左邊娃娃屋、大熊、直排的木偶兵。
    ...dollHouse(-60.9, 1.9, -1.9),
    ...bear(-56.6, 1.9, -2.6, 0.74, 0x7a5233, detail),
    ...(low ? [] : [-54, -53, -52, -51]).flatMap((x, index) => [
      round(0.2, 0.24, 0.85, x, 1.9, -2, index % 2 === 0 ? BLUE : RED, 5),
      round(0.17, 0.17, 0.34, x, 2.75, -2, 0xe2b98f, 5),
      round(0.18, 0.19, 0.4, x, 3.05, -2, 0x26262a, 5),
    ]),
    // 天花板下面。
    ...kite(-38.6, 7.6, -2.4, 1.05, [RED, YELLOW]),
    ...(low ? [] : kite(-29.2, 7.9, -2.8, 0.9, [BLUE, CREAM])),
    ...kite(-58.8, 7.7, -2.6, 1, [GREEN, YELLOW]),
    ...(low ? [] : [...biplane(-33.8, 7.7, -2.6, RED), ...biplane(-53.6, 7.4, -2.8, BLUE)]),
  ];
  const lamps = pendants((low ? [-58, -34] : [-60.5, -53, -45, -37, -29.5]).map((x) => [x, 8.1, -7] as const), 0.7, ceiling, YELLOW, [2.6, 2, 1.15], detail);
  parts.inside.push(...lightRoom([...solid, ...lamps.solid], [1.42, 1.2, 0.88], back), ...lamps.lights);
}

/** 櫃檯：店面的藍綠色，亮一點。 */
const TEAL_COUNTER = 0x4a6a74;
