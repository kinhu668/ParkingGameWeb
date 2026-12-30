// 4-6 的航廈與登機廊（airfield.ts）：一格一格的摺板屋頂浮在整面玻璃上，裡面是亮著暖光的大廳——
// 柱子、招牌、店面、站在窗邊的人；底下一層是行李與機務，停機坪的燈照著。登機口有空橋接到飛機。
// 大廳離玩家 220–400 ft、地板比眼睛高：看得到的多半是天花板、柱頭與靠窗的人影，明暗直接畫在頂點顏色裡。
import { Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { glint, litInside, paint, PIER, shining, STANDS, TERMINAL, VEIL, veil, windowWall, type FieldParts, type Stand } from './airfieldKit';
import { JETS } from './airfieldNight';
import type { Rgb } from './interiorKit';
import { block, cylinder, only, polygons, rod, shade } from './partShapes';
import { flatNumber } from './signLetters';
import { panel, tube } from './storefrontKit';

const CONCRETE = 0x8f8c84;
const CLADDING = 0x7a8084;
const EDGE = 0xa4a8a9;
const ROOF = 0x4c5256;
const CEILING = 0xc7a67c;
const YELLOW = 0xd9a21a;

/** 大廳的燈：暖白。 */
const HALL: Rgb = [1, 0.79, 0.52];

const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);

/** 屋裡的東西：自己的顏色乘上燈光；light 可以每一點不同。 */
function lamped(geometry: BufferGeometry, light: number | ((at: Vector3) => number)): BufferGeometry {
  const [positions, colors] = [geometry.getAttribute('position'), geometry.getAttribute('color')];
  const at = new Vector3();
  for (let index = 0; index < positions.count; index += 1) {
    const bright = typeof light === 'number' ? light : light(at.fromBufferAttribute(positions, index));
    colors.setXYZ(index, colors.getX(index) * bright * HALL[0], colors.getY(index) * bright * HALL[1], colors.getZ(index) * bright * HALL[2]);
  }
  return litInside(geometry);
}

/** 兩點之間的方箱：底面的中線從 from 到 to。 */
export function duct(from: Vector3, to: Vector3, wide: number, high: number, color: number): BufferGeometry {
  const side = V(to.z - from.z, 0, from.x - to.x).setLength(wide / 2);
  const at = (end: Vector3, way: number, up: number): Vector3 => end.clone().addScaledVector(side, way).add(V(0, up, 0));
  const ring = (end: Vector3): Vector3[] => [at(end, -1, 0), at(end, 1, 0), at(end, 1, high), at(end, -1, high)];
  const [near, far] = [ring(from), ring(to)];
  const sides = near.map((point, index) => [point, near[(index + 1) % 4] ?? point, far[(index + 1) % 4] ?? point, far[index] ?? point]);
  return polygons([...sides, near, far], color, from.clone().lerp(to, 0.5).add(V(0, high / 2, 0)));
}

// ── 人與家具：對著亮的大廳都只是剪影 ─────────────────────────────────────

/** 站在窗邊的人：一片朝 +Z 的剪影，肩膀、腿與頭；有的拖著登機箱。 */
function traveller(x: number, floor: number, z: number, rng: Rng): BufferGeometry[] {
  const tall = 5.1 + 1.1 * rng();
  const half = 0.62 + 0.25 * rng();
  const body = [V(-0.3 * half, 0, 0), V(0.5 * half, 0, 0), V(0.75 * half, 0.45 * tall, 0), V(half, 0.78 * tall, 0), V(0.45 * half, 0.86 * tall, 0), V(-0.5 * half, 0.86 * tall, 0), V(-half, 0.76 * tall, 0), V(-0.8 * half, 0.45 * tall, 0)];
  const head = Array.from({ length: 7 }, (_, index) => V(0.42 * Math.sin((-index * 2 * Math.PI) / 7), 0.93 * tall + 0.45 * Math.cos((-index * 2 * Math.PI) / 7), 0));
  const cloth = [0x2a3038, 0x4a2f2a, 0x31402f, 0x6a5b48, 0x1f2430][Math.floor(5 * rng())] ?? 0x2a3038;
  const figure = [polygons([body], cloth), polygons([head], 0x5a4030)];
  if (rng() < 0.4) {
    figure.push(panel(half + 0.3, half + 1.6, 0.1, 2.2, 0, 0x23262b));
  }
  return figure.map((piece) => lamped(piece.translate(x, floor, z), 0.22));
}

/** 靠窗的一排椅子。 */
const seats = (x0: number, x1: number, floor: number, z: number): BufferGeometry[] => [
  lamped(only(block(x0, x1, floor + 1.2, floor + 2.9, z - 0.4, z, 0x2c3138), 'front', 'up'), 0.25),
  lamped(only(block(x0, x1, floor + 0.9, floor + 1.4, z - 2, z - 0.4, 0x2c3138), 'up'), 0.4),
];

/** 掛在天花板下面的登機口牌子：黃底黑字的號碼，旁邊一片深藍的時刻表。朝 +Z。 */
function gateSign(parts: FieldParts, number: number, x: number, y: number, z: number): void {
  parts.solid.push(
    shining(panel(x - 2.7, x + 0.4, y, y + 2.9, z, 0), [0.95, 0.62, 0.06]),
    shining(panel(x + 0.6, x + 5.6, y, y + 2.9, z, 0), [0.03, 0.08, 0.2]),
    shining(flatNumber(number, x - 1.15, y + 1.45, z + 0.3, 2, 0), [0.02, 0.018, 0.012]),
    ...[0.55, 1.2, 1.85].map((row, index) => shining(panel(x + 1, x + 4.9 - 0.7 * index, y + row, y + row + 0.34, z + 0.3, 0), [0.5, 0.52, 0.4])),
  );
}

// ── 航廈 ─────────────────────────────────────────────────────────────────

const BAY = 32;
const BAYS = (TERMINAL.east - TERMINAL.west) / BAY;
/** 屋頂往停機坪伸出來多遠；大廳的後牆。 */
const EAVE = TERMINAL.front + 21;
const SHOPS_Z = TERMINAL.front - 62;

/** 一片摺板：谷線從 a、脊線從 b（或反過來），沿著 z 從 near 到 far；上面是金屬，下面是木頭的天花板。 */
function plate(parts: FieldParts, [ax, ay]: readonly [number, number], [bx, by]: readonly [number, number]): void {
  const thick = 1.5;
  const { front, back } = TERMINAL;
  const quad = (z0: number, z1: number, drop: number): Vector3[] => [V(ax, ay - drop, z0), V(bx, by - drop, z0), V(bx, by - drop, z1), V(ax, ay - drop, z1)];
  parts.solid.push(
    paint(polygons([quad(EAVE, back, 0)], ROOF), 0.35),
    // 前緣的收邊。
    paint(polygons([[V(ax, ay - thick, EAVE), V(bx, by - thick, EAVE), V(bx, by, EAVE), V(ax, ay, EAVE)]], EDGE), 0.4),
    // 伸出來的底面：大廳的光往上照，越靠近玻璃越亮。
    lamped(polygons([[...quad(EAVE, front, thick)].reverse()], CEILING), ({ z }) => (z > front + 1 ? 0.1 : 0.42)),
    lamped(polygons([[...quad(front, SHOPS_Z, thick)].reverse()], CEILING), ({ z }) => (z > front - 1 ? 0.62 : 0.34)),
    // 木頭的樑：一片摺板兩根，從大廳裡一直伸到屋簷。
    ...[0.32, 0.68].map((t) => {
      const [x, y] = [ax + (bx - ax) * t, ay + (by - ay) * t - thick - 0.5];
      return lamped(polygons([[V(x - 0.45, y, SHOPS_Z), V(x + 0.45, y, SHOPS_Z), V(x + 0.45, y, EAVE - 0.6), V(x - 0.45, y, EAVE - 0.6)]], 0x7d5f40), 0.3);
    }),
  );
}

function concourse(parts: FieldParts, detail: VehicleDetail): void {
  const { front, west, floor, valley, ridge } = TERMINAL;
  const rng = createRng(0x7e41);
  const low = detail === 'low';
  const shops: readonly Rgb[] = [[0.9, 0.55, 0.22], [0.32, 0.5, 0.62], [0.78, 0.66, 0.44], [0.62, 0.2, 0.14], [0.36, 0.56, 0.36], [0.85, 0.74, 0.55]];
  for (let bay = 0; bay < BAYS; bay += 1) {
    const [x0, middle, x1] = [west + bay * BAY, west + (bay + 0.5) * BAY, west + (bay + 1) * BAY];
    plate(parts, [x0, valley], [middle, ridge]);
    plate(parts, [middle, ridge], [x1, valley]);
    // 玻璃：每一格兩片梯形，窗框由材質畫。
    for (const [a, high, b, top] of [[x0, valley - 1.5, middle, ridge - 1.5], [middle, ridge - 1.5, x1, valley - 1.5]] as const) {
      parts.haze.push(veil([V(a, floor + 0.4, front), V(b, floor + 0.4, front), V(b, top, front), V(a, high, front)].map((point) => point.toArray()), [[a, 0], [b, 0], [b, top - floor], [a, high - floor]], [1, 1, 1], VEIL.pane));
    }
    // 脊線下面的一條燈；柱子站在谷線下，頂上分成兩根斜撐。
    parts.solid.push(shining(panel(middle - 0.7, middle + 0.7, 0, 58, 0, 0).rotateX(Math.PI / 2).translate(0, ridge - 2.3, front - 60), [1.5, 1.2, 0.82]));
    for (const z of low ? [front - 14] : [front - 14, front - 42]) {
      parts.solid.push(
        lamped(tube(0.95, 0.95, 15, x0, floor, z, 0xb9b4a8, low ? 6 : 10), ({ y }) => 0.16 + 0.014 * (y - floor)),
        ...[-1, 1].map((side) => lamped(rod([x0, floor + 14.6, z], [x0 + side * 8.6, valley + 2.6, z], 0.5, 0.4, 0xb9b4a8, 5), 0.42)),
      );
    }
    // 屋簷的斜柱，從樓板的邊撐出去。
    parts.solid.push(paint(rod([x0, floor - 0.4, front + 1.2], [x0, valley - 1.4, EAVE - 3], 0.42, 0.42, EDGE, low ? 4 : 8), 0.5));

    // 後面的店：一間一種顏色的燈，招牌底下一條亮的；上面是素牆。
    const color = shops[Math.floor(shops.length * rng())] ?? shops[0];
    const [left, right] = [x0 + 1.5 + 3 * rng(), x1 - 1.5 - 3 * rng()];
    const [r, g, b] = color ?? [1, 1, 1];
    const glow = 0.5 + 0.4 * rng();
    parts.solid.push(
      lamped(panel(x0, x1, floor, valley - 1.5, SHOPS_Z, 0xa39a8a), ({ y }) => 0.3 + 0.008 * (y - floor)),
      lamped(polygons([[V(x0, valley - 1.5, SHOPS_Z), V(x1, valley - 1.5, SHOPS_Z), V(middle, ridge - 1.5, SHOPS_Z)]], 0xa39a8a), 0.5),
      shining(panel(left, right, floor, floor + 8.6, SHOPS_Z + 0.4, 0), [r * glow, g * glow, b * glow]),
      shining(panel(left, right, floor + 8.6, floor + 11.2, SHOPS_Z + 1.2, 0), [r * 0.22, g * 0.22, b * 0.22]),
      shining(panel(left + 2, left + 2 + (right - left) * (0.35 + 0.3 * rng()), floor + 9.3, floor + 10.5, SHOPS_Z + 1.6, 0), [1.05, 0.92, 0.72]),
      // 店裡的架子與櫃台擋掉下半截的光。
      ...(low ? [] : [0.12, 0.38, 0.66].map((at) => shining(panel(left + at * (right - left), left + (at + 0.2) * (right - left), floor, floor + 3 + 2.6 * rng(), SHOPS_Z + 0.8, 0), [r * 0.12, g * 0.1, b * 0.09]))),
    );
    // 靠窗的椅子與人。
    if (bay % 3 !== 1) {
      parts.solid.push(...seats(x0 + 3, x0 + 14, floor, front - 5), ...(low ? [] : seats(x0 + 17, x1 - 3, floor, front - 5.4)));
    }
    for (let person = 0; person < (low ? 2 : 3 + Math.floor(3 * rng())); person += 1) {
      parts.solid.push(...traveller(x0 + 1 + (BAY - 2) * rng(), floor, front - 2.5 - 26 * rng() ** 2, rng));
    }
  }
  parts.solid.push(lamped(only(block(west, TERMINAL.east, floor - 0.4, floor + 0.3, SHOPS_Z, front, 0x5d5850), 'up'), 0.42));
  for (const [number, x] of [[12, -40], [14, 24], [16, 88], [20, 232], [22, 276]] as const) {
    gateSign(parts, number, x, floor + 13, front - 12);
  }
}

/** 底層：行李與機務。凹進去一點的水泥牆，捲門、小門、亮著的行李口、壁燈，兩端是實牆。 */
function groundFloor(parts: FieldParts, detail: VehicleDetail): void {
  const { front, back, west, east, floor, valley } = TERMINAL;
  const rng = createRng(0x90d);
  const wall = front - 5;
  parts.solid.push(
    paint(panel(west, east, 0, floor - 2, wall, CONCRETE), 0.05),
    // 樓板的邊與底面。
    paint(only(block(west - 1, east + 1, floor - 2.2, floor + 0.4, wall - 1, front + 1.4, EDGE), 'front', 'down', 'left', 'right'), 0.3),
    paint(only(block(west, east, 0, valley - 1.5, back, front - 1, CLADDING), 'left', 'right', 'back'), 0.2),
  );
  for (let x = west + 9; x < east - 8; x += 15 + 5 * rng()) {
    const kind = rng();
    if (kind < 0.36) {
      // 捲門。
      parts.solid.push(
        paint(panel(x - 5, x + 5, 0, 10.4, wall + 0.3, 0x5e666b), 0.2),
        ...(detail === 'low' ? [] : [2.6, 5.2, 7.8].map((y) => paint(panel(x - 5, x + 5, y, y + 0.35, wall + 0.6, 0x3f4549), 0.2))),
      );
    } else if (kind < 0.7) {
      // 開著的行李口：裡面是亮的，掛著塑膠門簾。
      parts.solid.push(
        lamped(panel(x - 6, x + 6, 0, 10.4, wall + 0.3, 0x9aa39c), ({ y }) => 0.16 + 0.05 * y),
        lamped(panel(x - 6, x + 6, 8.6, 9.3, wall + 0.6, 0xf2f0e4), 1.2),
        ...[-4.4, -0.6, 2.9].map((at) => lamped(panel(x + at, x + at + 2.4, 0, 2.2 + 3 * rng(), wall + 0.9, 0x39424a), 0.24)),
      );
    } else {
      parts.solid.push(paint(panel(x - 1.6, x + 1.6, 0, 7.2, wall + 0.3, 0x46525c), 0.2));
      parts.glints.push(glint([x, 9.4, wall + 1.4], 0.28, [1.7, 1.25, 0.7]));
    }
    if (detail === 'high') {
      parts.solid.push(paint(only(block(x + 7.2, x + 8.4, 0, floor - 2.2, wall, wall + 1.2, shade(CONCRETE, 0.86)), 'front', 'left', 'right'), 0.05));
    }
  }
}

/** 屋頂上的機房與排氣口：壓在摺板後面。 */
function rooftop(parts: FieldParts): void {
  const { ridge, back } = TERMINAL;
  for (const [x, wide, high] of [[-52, 34, 8], [40, 22, 11], [168, 58, 9], [262, 26, 7]] as const) {
    parts.solid.push(paint(only(block(x - wide / 2, x + wide / 2, ridge - 9, ridge + high, back + 4, back + 34, CLADDING), 'front', 'left', 'right', 'up'), 0.15));
    for (let slat = 1.5; slat < high - 1; slat += 1.6) {
      parts.solid.push(paint(panel(x - wide * 0.4, x - wide * 0.05, ridge + slat, ridge + slat + 0.8, back + 34.4, shade(CLADDING, 0.45)), 0.1));
    }
  }
}

// ── 登機廊 ───────────────────────────────────────────────────────────────

const PIER_BAYS = 6;
const PIER_BAY = (PIER.south - TERMINAL.front) / PIER_BAYS;

function pier(parts: FieldParts, detail: VehicleDetail): void {
  const { west, east, south, valley, ridge } = PIER;
  const { front, floor } = TERMINAL;
  const rng = createRng(0x91e2);
  const low = detail === 'low';
  const [thick, eave] = [1.3, 6];
  /** 摺板的線：最南邊那一片往上翹出去，蓋住端牆前面。 */
  const folds: (readonly [z: number, y: number])[] = [[south + 11, ridge - 1.6]];
  for (let bay = 0; bay < PIER_BAYS; bay += 1) {
    folds.push([south - bay * PIER_BAY, valley], [south - (bay + 0.5) * PIER_BAY, ridge]);
  }
  folds.push([front, valley]);
  for (const [index, [z0, y0]] of folds.slice(0, -1).entries()) {
    const [z1, y1] = folds[index + 1] ?? [z0, y0];
    const quad = (x0: number, x1: number, drop: number): Vector3[] => [V(x0, y0 - drop, z0), V(x1, y0 - drop, z0), V(x1, y1 - drop, z1), V(x0, y1 - drop, z1)];
    const edge = (x: number): Vector3[] => [V(x, y0 - thick, z0), V(x, y0, z0), V(x, y1, z1), V(x, y1 - thick, z1)];
    const outside = index === 0;
    parts.solid.push(
      paint(polygons([quad(west - eave, east + eave, 0)], ROOF), 0.35),
      paint(polygons([edge(west - eave)], EDGE, V((west + east) / 2, y0, z0)), 0.4),
      paint(polygons([edge(east + eave)], EDGE, V((west + east) / 2, y0, z0)), 0.4),
      lamped(polygons([[...quad(west - eave, east + eave, thick)].reverse()], CEILING), outside ? 0.2 : 0.5),
    );
    if (outside) {
      parts.solid.push(paint(panel(west - eave, east + eave, y0 - thick, y0, z0, EDGE), 0.4));
      continue;
    }
    // 兩側的玻璃。
    for (const [x, way] of [[west, -1], [east, 1]] as const) {
      const corners = [V(x, floor + 0.4, z0), V(x, floor + 0.4, z1), V(x, y1 - thick, z1), V(x, y0 - thick, z0)];
      const marks: (readonly [number, number])[] = [[z0, 0], [z1, 0], [z1, y1 - floor], [z0, y0 - floor]];
      parts.haze.push(veil((way > 0 ? corners : [...corners].reverse()).map((point) => point.toArray()), way > 0 ? marks : [...marks].reverse(), [1, 1, 1], VEIL.pane));
    }
  }
  parts.haze.push(veil([[west, floor + 0.4, south], [east, floor + 0.4, south], [east, valley - thick, south], [west, valley - thick, south]], [[0, 0], [east - west, 0], [east - west, valley - floor], [0, valley - floor]], [1, 1, 1], VEIL.pane));

  // 裡面：中間一排柱子、兩長條燈、電動步道的扶手、登機櫃台與靠窗的人。
  parts.solid.push(
    lamped(only(block(west, east, floor - 0.4, floor + 0.3, front, south, 0x5d5850), 'up'), 0.42),
    ...[west + 14, east - 14].map((x) => shining(panel(x - 0.5, x + 0.5, 0, south - front - 6, 0, 0).rotateX(Math.PI / 2).translate(0, valley - thick - 0.4, front), [1.5, 1.2, 0.82])),
  );
  for (let bay = 0; bay < PIER_BAYS; bay += 1) {
    const z = south - (bay + 1) * PIER_BAY;
    if (bay < PIER_BAYS - 1) {
      parts.solid.push(lamped(tube(1, 1, valley - thick - floor, (west + east) / 2, floor, z, 0xb9b4a8, low ? 6 : 10), ({ y }) => 0.2 + 0.016 * (y - floor)));
    }
    parts.solid.push(
      ...seats(west + 4, west + 17, floor, z + 9),
      ...(low ? [] : seats(east - 18, east - 5, floor, z + 7)),
      lamped(only(block(west + 3, west + 8, floor, floor + 3.8, z + 16, z + 18, 0x6b4a30), 'front', 'left', 'right', 'up'), 0.5),
    );
    for (let person = 0; person < (low ? 1 : 3); person += 1) {
      parts.solid.push(...traveller(west + 3 + 42 * rng(), floor, z + 2 + 22 * rng(), rng));
    }
  }
  for (const [number, x, z] of [[17, west + 8, south - 34], [19, east - 13, south - 22]] as const) {
    gateSign(parts, number, x, floor + 9.6, z);
  }

  // 底下一層往裡縮：機務的辦公室，幾扇亮著的窗；一根一根的柱子撐著上面。
  const [left, right, face] = [west + 5, east - 5, south - 6];
  parts.solid.push(
    paint(only(block(left, right, 0, floor - 2, front, face, CONCRETE), 'front', 'left', 'right'), 0.05),
    paint(only(block(west - 1, east + 1, floor - 2.2, floor + 0.4, front, south + 1, EDGE), 'front', 'left', 'right', 'down'), 0.3),
    lamped(panel(left + 4, left + 13, 3.4, 8, face + 0.3, 0xd9d2bd), 0.5),
    lamped(panel(left + 15, left + 21, 3.4, 8, face + 0.3, 0xd9d2bd), 0.16),
    paint(panel(right - 13, right - 3, 0, 10.4, face + 0.3, 0x5e666b), 0.2),
    paint(panel(left + 23.4, left + 26.6, 0, 7.2, face + 0.3, 0x46525c), 0.2),
    ...[3.3, 8].map((y) => paint(panel(left + 3.6, left + 21.4, y, y + 0.4, face + 0.6, 0x2c3134), 0.2)),
  );
  for (const x of [west + 2, (west + east) / 2, east - 2]) {
    for (let z = south - 2; z > front + 10; z -= low ? 2 * PIER_BAY : PIER_BAY) {
      parts.solid.push(paint(tube(1.1, 1.1, floor - 2, x, 0, z, shade(CONCRETE, 1.08), low ? 6 : 12), 0.05));
    }
  }
  parts.glints.push(glint([left + 25, 9.2, face + 1.4], 0.28, [1.7, 1.25, 0.7]), glint([right - 8, 11.8, face + 1.4], 0.28, [1.7, 1.25, 0.7]));
}

// ── 空橋 ─────────────────────────────────────────────────────────────────

/** 登機門的門檻多高。 */
const SILL = { narrow: 11.2, wide: 15.9 } as const;

/** 前艙左邊的門在哪裡，與那一側朝外的方向。 */
function doorOf({ x, z, headingDeg, size }: Stand): { readonly at: Vector3; readonly out: Vector3 } {
  const heading = (headingDeg * Math.PI) / 180;
  const [ahead, out] = [V(Math.sin(heading), 0, -Math.cos(heading)), V(-Math.cos(heading), 0, -Math.sin(heading))];
  const { long, radius } = JETS[size];
  return { at: V(x, SILL[size], z).addScaledVector(ahead, -0.135 * long).addScaledVector(out, radius - 0.4), out };
}

/** 空橋：牆邊的圓塔、兩節伸縮的通道（一排亮著的窗）、會轉的機頭與貼著機身的篷子、底下有輪子的腳、下到地面的梯子。 */
function jetBridge(parts: FieldParts, stand: Stand, [wallX, wallZ]: readonly [number, number], [hubX, hubZ]: readonly [number, number], number: number, detail: VehicleDetail): void {
  const low = detail === 'low';
  const { at: door, out } = doorOf(stand);
  const cab = door.clone().addScaledVector(out, 8.4);
  const hub = V(hubX, TERMINAL.floor, hubZ);
  const along = (t: number, up = 0): Vector3 => hub.clone().lerp(cab, t).add(V(0, up, 0));
  const skin = 0x9ea3a5;
  const sides = low ? 10 : 20;
  parts.solid.push(
    paint(duct(V(wallX, TERMINAL.floor, wallZ), hub, 9, 9, CLADDING), 0.25),
    paint(cylinder(7, 7, 11, hubX, hub.y - 1, hubZ, skin, sides), 0.3),
    paint(tube(1.9, 1.9, hub.y - 1, hubX, 0, hubZ, shade(skin, 0.7), low ? 6 : 12), 0.2),
    paint(duct(along(0.12), along(0.62), 10, 10, skin), 0.3),
    paint(duct(along(0.5, 0.5), along(0.93, 0.3), 8.8, 8.8, shade(skin, 1.12)), 0.3),
    paint(cylinder(5.9, 5.9, 10, cab.x, cab.y - 0.8, cab.z, skin, sides), 0.3),
    // 篷子：黑色的風琴褶，貼到機身上。
    paint(duct(cab.clone().addScaledVector(out, -3.6), door.clone().addScaledVector(out, -0.3), 8.4, 8.9, 0x23262a), 0.1),
  );
  // 窗：兩側一格一格；還有機頭前面操作員的窗。
  const way = cab.clone().sub(hub).setY(0).normalize();
  const side = V(way.z, 0, -way.x);
  const long = hub.distanceTo(cab);
  for (const [from, to, half, up] of [[0.2, 0.6, 5.06, 3.4], [0.64, 0.86, 4.46, 3.6]] as const) {
    const count = Math.max(1, Math.round(((to - from) * long) / (low ? 9 : 5)));
    for (let index = 0; index < count; index += 1) {
      const [a, b] = [along(from + ((to - from) * (index + 0.12)) / count, up), along(from + ((to - from) * (index + 0.88)) / count, up)];
      for (const turn of [-1, 1]) {
        const [p, q] = [a.clone().addScaledVector(side, turn * half), b.clone().addScaledVector(side, turn * half)];
        const lift = V(0, 3.2, 0);
        parts.solid.push(lamped(polygons([[p, q, q.clone().add(lift), p.clone().add(lift)]], 0xd8d0bc, a.clone().lerp(b, 0.5)), 0.42 + 0.12 * Math.sin(index * 7 + turn)));
      }
    }
  }
  // 驅動腳：橫樑兩端各一根柱、底下兩個輪子；警示的黃漆。
  const leg = along(0.78);
  for (const turn of [-1, 1]) {
    const foot = leg.clone().addScaledVector(side, turn * 6);
    parts.solid.push(paint(only(block(foot.x - 0.5, foot.x + 0.5, 2.2, leg.y + 6, foot.z - 0.5, foot.z + 0.5, 0x83888a), 'front', 'back', 'left', 'right'), 0.3), paint(cylinder(1.5, 1.5, 1.2, 0, -0.6, 0, 0x15171a, low ? 8 : 14).rotateX(Math.PI / 2).rotateY(Math.atan2(way.x, way.z)).translate(foot.x, 1.5, foot.z), 0.1));
  }
  parts.solid.push(paint(duct(leg.clone().addScaledVector(side, -6.6).setY(1.6), leg.clone().addScaledVector(side, 6.6).setY(1.6), 1.4, 1.4, YELLOW), 0.3), paint(duct(leg.clone().addScaledVector(side, -6.4).setY(leg.y - 1.2), leg.clone().addScaledVector(side, 6.4).setY(leg.y - 1.2), 1.2, 1.2, 0x83888a), 0.3));
  if (!low) {
    // 下到停機坪的梯子：兩根斜樑、踏板、欄杆。
    const [top, foot] = [cab.clone().addScaledVector(side, 5.4).addScaledVector(way, -1), cab.clone().addScaledVector(side, 6.2).addScaledVector(way, -18).setY(0.3)];
    parts.solid.push(paint(duct(foot, top, 3, 0.7, 0x74797b), 0.2));
    for (const rail of [-1.5, 1.5]) {
      const shift = side.clone().multiplyScalar(rail).add(V(0, 3.6, 0));
      parts.solid.push(paint(rod(foot.clone().add(shift).toArray(), top.clone().add(shift).toArray(), 0.09, 0.09, YELLOW, 4), 0.2));
    }
  }
  // 圓塔朝南的登機口號碼：飛行員從滑行道上看的，黃底黑字。
  parts.solid.push(shining(panel(hubX - 3.4, hubX + 3.4, hub.y + 3.2, hub.y + 8, hubZ + 7.2, 0), [0.62, 0.4, 0.04]), shining(flatNumber(number, hubX, hub.y + 5.6, hubZ + 7.5, 3.4, 0), [0.012, 0.011, 0.01]));
  parts.glints.push(glint([cab.x, cab.y - 1.4, cab.z], 0.4, [2.6, 2.2, 1.5]));
}

export function terminal(parts: FieldParts, detail: VehicleDetail): void {
  concourse(parts, detail);
  groundFloor(parts, detail);
  rooftop(parts);
  pier(parts, detail);
  const [first, second, third] = STANDS;
  if (first !== undefined && second !== undefined && third !== undefined) {
    jetBridge(parts, first, [PIER.west, -270], [PIER.west - 13, -266], 17, detail);
    jetBridge(parts, second, [-50, TERMINAL.front], [-47, TERMINAL.front + 14], 12, detail);
    jetBridge(parts, third, [PIER.east, -218], [PIER.east + 13, -214], 19, detail);
  }
  // 航廈西端的牆：幾層樓的辦公室，有的還亮著。
  parts.solid.push(windowWall([-94, -6, TERMINAL.floor + 1, TERMINAL.valley - 3], 0, CLADDING, 11, 2, 5).rotateY(-Math.PI / 2).translate(TERMINAL.west - 0.4, 0, TERMINAL.front));
}
