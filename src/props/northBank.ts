// 2-1 東端街角的銀行：灰石砌的小神廟——兩根有凹槽的半圓柱、刻著行名的橫帶、三角楣上一枚橡實硬幣。
// 厚重的銅門上面是一面銅格窗；街角的鐵架上掛著兩面的鐘；面向橫街的東牆是壁柱與三扇高窗。店內在 northShopRooms.ts。單位是英尺。
import { Vector3 } from 'three';
import { createRng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { VehicleDetail } from '../render/quality';
import { ashlar, bracket, circle, emblem, molding, relief, reveals, roofing, rooftopUnit } from './northKit';
import { bankRoom } from './northShopRooms';
import { bar, block, only } from './partShapes';
import { place, post, rail, sash, slab, spread, thin, type Spot } from './plazaStores';
import { lettering } from './signLetters';
import { addressPlate, createParts, downspout, louver, panel, roofVent, shell, skylight, stain, tube, type BuildingOptions, type Parts } from './storefrontKit';
import { polygons, shade } from './victorianHouse';

/** 東牆比基地的邊往裡 1.1 ft，簷口才有地方挑出去。 */
const [X0, X1, BACK, DECK] = [82, 106.9, -46, 20.6];
const CENTER = (X0 + X1) / 2;
/** 壁柱與橫帶的面、牆面。 */
const [FRONT, WALL] = [-0.3, -1.35];
const STONE = 0xbcb6a8;
/** 柱子後面的牆整天在影子裡，只有偏藍的天光：石頭先調暖、調亮。 */
const SHADED = 0xe0caae;
const GRANITE = 0x827d74;
const BRONZE = 0x5d4a33;
const BRASS = 0xc9a768;
const [BASE, ARCHITRAVE, FRIEZE, CORNICE] = [2.3, 18.8, 20, 21.9];
const COLUMN = 5.3;
const DOOR = 2.3;
const SIDES = [-1, 1] as const;
/** 正面右半邊的牆腳在平面圖上的折線：離中線多遠、z。 */
const FOOT: readonly Spot[] = [[DOOR + 0.75, WALL], [COLUMN - 1.42, WALL], [COLUMN - 1.42, 0.2], [COLUMN + 1.42, 0.2], [COLUMN + 1.42, WALL], [9.4, WALL], [9.4, FRONT], [12.45, FRONT], [12.45, -2]];

const span = (side: -1 | 1, from: number, to: number): Spot => (side === 1 ? [CENTER + from, CENTER + to] : [CENTER - to, CENTER - from]);

/** 半圓柱：柱礎、往上收一點的有凹槽柱身、圓盤形的柱頭。 */
function column(parts: Parts, x: number, detail: VehicleDetail): void {
  const low = detail === 'low';
  const z = WALL + 0.15;
  const flutes = low ? 5 : 9;
  const ring = (radius: number, y: number): Vector3[] =>
    spread(Math.PI, 0, low ? 6 : flutes * 3).map((angle, index) => {
      const reach = radius * (low || index % 3 === 0 ? 1 : 0.93);
      return new Vector3(x + Math.cos(angle) * reach, y, z + Math.sin(angle) * reach);
    });
  const [bottom, top] = [ring(1.12, 3.2), ring(0.98, 17.5)];
  parts.trim.push(polygons(bottom.slice(0, -1).map((from, index) => [from, bottom[index + 1] ?? from, top[index + 1] ?? from, top[index] ?? from]), STONE));
  const half = (inner: number, outer: number, y0: number, y1: number): void => {
    const path = spread(Math.PI, 0, low ? 6 : 14).map((angle): Spot => [x + Math.cos(angle), z + Math.sin(angle)]);
    parts.trim.push(molding(path, [[inner - 1, y0], [outer - 1, y1]], shade(STONE, 1.03)));
  };
  half(1.36, 1.36, 2.55, 2.85);
  half(1.36, 1.16, 2.85, 3.2);
  half(1, 1.32, 17.5, 17.95);
  parts.trim.push(slab(x - 1.42, x + 1.42, BASE, 2.55, WALL, z + 1.4, STONE), slab(x - 1.36, x + 1.36, 17.95, ARCHITRAVE, WALL, z + 1.32, STONE));
}

/** 正面：兩端的方柱、半圓柱、窄窗、銅門與上面的格窗。 */
function front(parts: Parts, detail: VehicleDetail): void {
  const low = detail === 'low';
  const rng = createRng(0xacc0);
  const stone: Spot = low ? [6, 3.3] : [2.5, 1.5];
  const [doorTop, grille0, grille1] = [9.4, 11.7, 17.4];
  for (const side of SIDES) {
    const [a, b] = span(side, 9.4, 12.45);
    const [n0, n1] = span(side, 7.1, 8.8);
    parts.trim.push(
      ashlar([a, b, BASE, ARCHITRAVE], FRONT, STONE, stone, rng),
      only(block(a, b, BASE, ARCHITRAVE, -2.4, FRONT - 0.02, STONE), 'left', 'right'),
      slab(a - 0.05, b + 0.05, 17.6, ARCHITRAVE, WALL, FRONT + 0.14, shade(STONE, 1.04)),
      ashlar([...span(side, 5.8, 7.1), BASE, ARCHITRAVE], WALL, SHADED, stone, rng),
      ashlar([...span(side, 8.8, 9.4), BASE, ARCHITRAVE], WALL, SHADED, stone, rng),
      ashlar([n0, n1, BASE, 4.6], WALL, SHADED, stone, rng),
      ashlar([n0, n1, 15.6, ARCHITRAVE], WALL, SHADED, stone, rng),
      ashlar([...span(side, DOOR + 0.75, 4.8), BASE, ARCHITRAVE], WALL, SHADED, stone, rng),
      reveals([n0, n1, 4.6, 15.6], WALL, 0.7, shade(SHADED, 0.95)),
      slab(n0 - 0.15, n1 + 0.15, 4.35, 4.62, WALL - 0.5, WALL + 0.2, shade(STONE, 1.05)),
      // 門框與托著門楣的兩個托座。
      slab(...span(side, DOOR, DOOR + 0.75), 0, 10.2, WALL - 0.8, WALL + 0.3, shade(STONE, 1.03)),
      bracket(...span(side, DOOR + 0.12, DOOR + 0.62), WALL + 0.3, [[0.1, 9.2], [0.2, 9.5], [0.24, 9.9], [0.62, 10.3]], shade(STONE, 1.05)),
    );
    sash(parts, WALL - 0.45, [n0 + 0.06, n1 - 0.06], spread(4.65, 15.5, 5), BRONZE, 0.16, 0.24, detail);
    column(parts, CENTER + side * COLUMN, detail);
    // 花崗石的牆腳：從門邊走到牆角，柱子下面往外凸出一座基座。
    const foot = FOOT.map(([out, z]): Spot => [CENTER + side * out, z]);
    parts.stone.push(molding(side === 1 ? foot : foot.reverse(), [[0.3, 0], [0.3, 1.95], [0, BASE]], GRANITE));
  }
  // 門楣與它上面的簷。
  const [d0, d1] = [CENTER - DOOR, CENTER + DOOR];
  parts.trim.push(
    ashlar([d0 - 0.75, d1 + 0.75, 11.1, grille0], WALL, SHADED, [8, 1], rng),
    ashlar([d0 - 0.75, d1 + 0.75, grille1, ARCHITRAVE], WALL, SHADED, [3, 1.4], rng),
    slab(d0, d1, doorTop, 10.3, WALL - 0.8, WALL + 0.24, shade(STONE, 1.03)),
    molding(
      [[d0 - 0.8, WALL - 0.1], [d0 - 0.8, WALL + 0.3], [d1 + 0.8, WALL + 0.3], [d1 + 0.8, WALL - 0.1]],
      [[0, 10.2], [0.12, 10.3], [0.12, 10.5], [0.72, 10.7], [0.72, 10.9], [0, 11.15]],
      shade(STONE, 1.05),
    ),
  );
  // 兩扇銅門：一格一格鼓起來的方釘板。
  const z = WALL - 0.7;
  for (const side of SIDES) {
    const [a, b] = span(side, 0.02, DOOR);
    parts.trim.push(slab(a, b, 0.05, doorTop, z - 0.2, z, BRONZE));
    for (const [row, y] of spread(0.4, doorTop - 0.3, 5).slice(0, -1).entries()) {
      const half = (doorTop - 0.7) / 10 - 0.12;
      parts.trim.push(relief([[-0.86, -half], [0.86, -half], [0.86, half], [-0.86, half]], [(a + b) / 2, y + 0.12 + half], z + 0.02, row === 2 ? 0.1 : 0.24, shade(BRONZE, 1.25)));
    }
    const knob = CENTER + side * 0.32;
    parts.steel.push(slab(knob - 0.06, knob + 0.06, 3.3, 5.1, z + 0.12, z + 0.26, BRASS));
  }
  // 兩扇門中間的縫後面有一條擋板，不會透光。
  parts.trim.push(panel(CENTER - 0.05, CENTER + 0.05, 0.05, doorTop, z - 0.08, shade(BRONZE, 0.4)));
  // 門上的銅格窗：直格加兩道斜格。
  const [g0, g1] = [d0 - 0.35, d1 + 0.35];
  parts.trim.push(...[d0 - 0.75, g1].map((x) => panel(x, x + 0.4, grille0, grille1, WALL, SHADED)), reveals([g0, g1, grille0, grille1], WALL, 0.8, shade(SHADED, 0.95)));
  sash(parts, WALL - 0.55, spread(g0 + 0.08, g1 - 0.08, 4), spread(grille0 + 0.08, grille1 - 0.08, 4), BRONZE, 0.15, 0.3, detail);
  if (!low) {
    const [wide, tall] = [(g1 - g0) / 4, (grille1 - grille0) / 4];
    for (const [column0, x] of spread(g0, g1, 4).slice(0, -1).entries()) {
      for (const [row, y] of spread(grille0, grille1, 4).slice(0, -1).entries()) {
        const up = (column0 + row) % 2 === 0;
        parts.trim.push(only(bar([x, up ? y : y + tall, WALL - 0.38], [x + wide, up ? y + tall : y, WALL - 0.38], 0.07, BRONZE), 'left', 'right', 'up'));
      }
    }
  }
  parts.trim.push(only(block(X0, X1, ARCHITRAVE - 0.02, ARCHITRAVE, WALL - 0.6, FRONT, STONE), 'down'));
  parts.stains.push(...SIDES.map((side) => stain(CENTER + side * 7.95, 2, 4.35, 4, 2, WALL, 1000 + side)));
  addressPlate(parts, CENTER + 3.7, 6.6, WALL);
}

/** 橫帶、簷口、齒飾與三角楣；從西邊轉 3 ft、東邊一路走到底。 */
function crown(parts: Parts, detail: VehicleDetail): void {
  const low = detail === 'low';
  const rng = createRng(0xacc1);
  const plan: readonly Spot[] = [[X0, -4], [X0, FRONT], [X1, FRONT], [X1, BACK]];
  const light = shade(STONE, 1.05);
  parts.trim.push(
    molding(plan, low ? [[0, ARCHITRAVE], [0, 19.75], [0.16, 19.8], [0, FRIEZE]] : [[0, ARCHITRAVE], [0, 19.25], [0.07, 19.25], [0.07, 19.7], [0.17, 19.78], [0.17, 19.92], [0, FRIEZE]], light),
    ashlar([X0, X1, FRIEZE, CORNICE], FRONT, STONE, low ? [12.45, 2] : [4.15, 1.9], rng),
    only(block(X0, X1, FRIEZE, CORNICE, BACK, FRONT - 0.02, STONE), 'right'),
    only(block(X0, X1, ARCHITRAVE, CORNICE, -4, FRONT - 0.02, STONE), 'left'),
    molding(
      plan,
      low
        ? [[0.1, CORNICE], [0.3, 22.3], [0.9, 22.4], [1.04, 22.95], [0, 23.2]]
        : [[0, CORNICE], [0.12, CORNICE], [0.12, 22.32], [0.8, 22.32], [0.8, 22.66], [0.92, 22.72], [1.04, 22.92], [1.04, 23], [0, 23.2]],
      light,
    ),
  );
  if (!low) {
    parts.trim.push(...spread(X0 + 0.3, X1 - 0.3, 41).map((x) => only(block(x - 0.17, x + 0.17, 22.04, 22.32, FRONT + 0.1, FRONT + 0.42, light), 'front', 'right', 'down')));
  }
  parts.letters.push(lettering(signText('post_office', 'PENNY OAK SAVINGS BANK'), { x: CENTER, y: 20.4, z: FRONT, height: 1.14, depth: 0.16, color: 0x3f3527 }, detail));

  // 三角楣：斜簷、裡面往後退的牆、一枚橡實的硬幣。
  const [eave, peak] = [23.05, 27.15];
  const back = -2.2;
  const rake: readonly Spot[] = low
    ? [[0.05, 0], [0.8, 0.1], [1.04, 0.72], [back - FRONT, 0.86]]
    : [[0.05, 0], [0.12, 0], [0.12, 0.2], [0.8, 0.24], [0.8, 0.5], [0.92, 0.56], [1.04, 0.74], [1.04, 0.8], [back - FRONT, 0.86]];
  const [west, east] = [X0 - 1.04, X1 + 1.04];
  const slope: Vector3[][] = [];
  for (const [index, [out, up]] of rake.slice(1).entries()) {
    const [out0, up0] = rake[index] ?? [out, up];
    const at = (x: number, y: number, reach: number, rise: number): Vector3 => new Vector3(x, y + rise, FRONT + reach);
    slope.push(
      [at(west, eave, out0, up0), at(CENTER, peak, out0, up0), at(CENTER, peak, out, up), at(west, eave, out, up)],
      [at(CENTER, peak, out0, up0), at(east, eave, out0, up0), at(east, eave, out, up), at(CENTER, peak, out, up)],
    );
  }
  const wall = (z: number): Vector3[] => [new Vector3(west, eave, z), new Vector3(east, eave, z), new Vector3(CENTER, peak + 0.4, z)];
  // 兩頭的斷面：下緣一路接到橫的簷口上，不留縫；從後上角看得到剖面的每一點。
  const profile: readonly Spot[] = [[back - FRONT, 0.86], [back - FRONT, -0.05], [0.8, -0.05], ...rake.slice(0, -1).filter(([out]) => out >= 0.8)];
  const cut = (x: number): Vector3[] => profile.map(([out, up]) => new Vector3(x, eave + up, FRONT + out));
  parts.trim.push(polygons([...slope, wall(FRONT - 0.15), wall(back).reverse(), cut(west), cut(east).reverse()], [...slope.map(() => light), STONE, shade(STONE, 0.9), light, light]));
  const coin: Spot = [CENTER, 24.85];
  const z = FRONT - 0.13;
  parts.trim.push(
    emblem(circle(1.32, low ? 12 : 30), coin, z, 0.12, light, detail),
    emblem(circle(1.12, low ? 12 : 30), coin, z + 0.12, 0.04, shade(STONE, 0.9), detail),
    // 橡實：果實、帽子與小梗。
    emblem([[0, -0.72], [0.3, -0.42], [0.42, 0], [0.42, 0.12], [-0.42, 0.12], [-0.42, 0], [-0.3, -0.42]], coin, z + 0.16, 0.1, light, detail),
    emblem([[-0.52, -0.18], [0.52, -0.18], [0.36, 0.16], [0.08, 0.28], [0.06, 0.5], [-0.06, 0.5], [-0.08, 0.28], [-0.36, 0.16]], [CENTER, coin[1] + 0.32], z + 0.16, 0.16, shade(light, 1.05), detail),
    ...SIDES.flatMap((side) => [1.9, 3.1, 4.3].map((from) => relief([[-0.5, -0.06], [0, -0.22], [0.5, -0.06], [0.5, 0.06], [0, 0.22], [-0.5, 0.06]], [CENTER + side * from, 24.1], z, 0.1, light))),
  );
  // 東牆有窗，殼只做橫帶以上；下面補西邊與背面。簷口上面再一圈石頭的矮牆。
  const brick = 0xb9a48f;
  parts.brick.push(only(block(X0, X1, 0, FRIEZE, BACK, back, brick), 'left', 'back'));
  parts.trim.push(molding(plan, [[-0.12, 23.1], [-0.12, 23.95], [-1, 23.95]], STONE));
  shell(parts, parts.brick, { x0: X0 + 0.02, x1: X1 - 0.02, back: BACK, front: back + 0.02, base: FRIEZE, top: 23.9, deck: DECK, color: brick, cap: { height: 0.3, out: 0, color: 0xa7a194 } });
  parts.stains.push(stain(CENTER, 22, CORNICE, low ? 4 : 14, 1.2, FRONT, 1010));
}

/** 東牆：局部座標 x 從正面往裡，z = 0 是壁柱的面。 */
function eastWall(parts: Parts, detail: VehicleDetail): void {
  const low = detail === 'low';
  const local = createParts();
  const rng = createRng(0xacc2);
  const wallZ = -0.4;
  const stone: Spot = low ? [9, 5.5] : [3.2, 1.65];
  const windows = [[5.4, 10.8], [17, 22.4], [28.6, 34]] as const;
  const [sill, head] = [4.6, 16];
  const deep = -BACK;
  // 牆面：窗與窗之間、窗上與窗下。
  const edges = [-FRONT, ...windows.flatMap(([a, b]) => [a, b]), deep];
  for (let index = 0; index < edges.length; index += 2) {
    local.trim.push(ashlar([edges[index] ?? 0, edges[index + 1] ?? deep, BASE, ARCHITRAVE], wallZ, STONE, stone, rng));
  }
  for (const [index, [a, b]] of windows.entries()) {
    local.trim.push(
      ashlar([a, b, BASE, sill], wallZ, STONE, stone, rng),
      ashlar([a, b, head, ARCHITRAVE], wallZ, STONE, stone, rng),
      reveals([a, b, sill, head], wallZ, 0.6, shade(STONE, 0.93)),
      slab(a - 0.3, b + 0.3, sill - 0.32, sill, wallZ - 0.6, wallZ + 0.26, shade(STONE, 1.05)),
      slab(a - 0.3, b + 0.3, head, head + 0.42, wallZ - 0.1, wallZ + 0.2, shade(STONE, 1.03)),
    );
    sash(local, wallZ - 0.5, spread(a + 0.08, b - 0.08, 3), [sill + 0.08, 7.4, 10.2, 13, head - 0.08], BRONZE, 0.16, 0.26, detail);
    local.stains.push(stain((a + b) / 2, b - a, sill - 0.32, 5, 1.9, wallZ, 1020 + index));
  }
  for (const x of [[-FRONT, 3.2], [12.8, 15], [24.4, 26.6], [36, 38.2], [43.6, deep]] as const) {
    local.trim.push(slab(x[0], x[1], BASE, ARCHITRAVE, wallZ, 0, STONE), slab(x[0] - 0.06, x[1] + 0.06, 17.6, ARCHITRAVE, wallZ, 0.12, shade(STONE, 1.04)));
  }
  // 壁柱之間往裡退：上面的橫帶有底面，下面的石腳有頂面。
  local.trim.push(only(block(-FRONT, deep, ARCHITRAVE, ARCHITRAVE + 0.05, wallZ, 0.02, STONE), 'down'), only(block(-FRONT, deep, BASE - 0.05, BASE, wallZ, 0, STONE), 'up'));
  local.stone.push(molding([[-FRONT, 0], [deep, 0]], [[0.3, 0], [0.3, 1.95], [0, BASE]], GRANITE));
  // 夜間投幣口、送貨門、通風口與落水管。
  local.trim.push(
    slab(39, 42.4, 0.05, 7.4, wallZ - 0.1, wallZ + 0.1, 0x4f5450),
    thin(detail, rail, 38.8, 42.6, 7.4, 7.75, wallZ, wallZ + 0.22, shade(STONE, 1.05)),
    thin(detail, post, 39.3, 42.1, 0.4, 7, wallZ + 0.1, wallZ + 0.14, 0x5b615c),
    slab(23, 24.1, 3.4, 4.7, wallZ, wallZ + 0.1, 0x9b9684),
    slab(23.12, 23.98, 4, 4.5, wallZ + 0.1, wallZ + 0.16, 0x6f6b5e),
  );
  louver(local, 40.7, 12.6, wallZ, 2.4, 1.7, 0x86857c, detail);
  downspout(local, 35.4, wallZ, ARCHITRAVE, 0x6b6458, detail);
  place(parts, local, [X1, 0], [X1, BACK]);
}

/** 街角的兩面鐘：鐵架、銅殼、朝著街道兩頭的鐘面，九點零五分。 */
function clock(parts: Parts, x: number, detail: VehicleDetail): void {
  const low = detail === 'low';
  const [y, z, radius, half] = [13.4, 1.85, 1.12, 0.26];
  const ring = spread(0, Math.PI * 2, low ? 12 : 28).slice(0, -1);
  const at = (side: number, angle: number, reach: number, out: number): Vector3 => new Vector3(x + side * (half + out), y + Math.cos(angle) * reach, z - side * Math.sin(angle) * reach);
  const rim = ring.map((angle, index) => {
    const next = ring[(index + 1) % ring.length] ?? angle;
    return [at(1, angle, radius + 0.12, 0.06), at(-1, -angle, radius + 0.12, 0.06), at(-1, -next, radius + 0.12, 0.06), at(1, next, radius + 0.12, 0.06)];
  });
  parts.trim.push(polygons(rim, BRONZE));
  for (const side of SIDES) {
    // 從那一面看，順時針是正的角度。
    const flat = (reach: number, out: number): Vector3[] => ring.map((angle) => at(side, angle, reach, out)).reverse();
    // 鐘面上的一筆：從離中心 near 到 far，兩頭各張開多少角度。
    const mark = (angle: number, [near, spreadNear]: Spot, [far, spreadFar]: Spot, out: number): Vector3[] =>
      [at(side, angle - spreadNear, near, out), at(side, angle - spreadFar, far, out), at(side, angle + spreadFar, far, out), at(side, angle + spreadNear, near, out)].reverse();
    const ticks = low ? [] : spread(0, Math.PI * 2, 12).slice(0, -1).map((angle) => mark(angle, [0.84, 0.035], [1, 0.035], 0.08));
    const hands = [mark((5 / 60) * Math.PI * 2, [0.12, 0.5], [0.86, 0.05 / 0.86], 0.09), mark((9 + 5 / 60) * (Math.PI / 6), [0.12, 0.5], [0.58, 0.06 / 0.58], 0.09)];
    parts.trim.push(polygons([flat(radius + 0.12, 0.06), flat(radius - 0.02, 0.07), ...ticks, ...hands], [BRONZE, 0xe9e2cc, ...[...ticks, ...hands].map(() => 0x2b2620)]));
  }
  parts.metal.push(
    slab(x - 0.3, x + 0.3, 11.6, 15.6, FRONT, FRONT + 0.14, 0x2c2a28),
    bar([x, 15.1, FRONT], [x, 15.1, z + 0.1], 0.16, 0x2c2a28),
    bar([x, 12, FRONT + 0.1], [x, 12.5, z - 0.6], 0.12, 0x2c2a28),
    bar([x, 14.5, z], [x, 15.1, z], 0.18, 0x2c2a28),
  );
  parts.trim.push(tube(0.02, 0.2, 0.5, x, 15.15, z, BRONZE, low ? 5 : 8), tube(0.2, 0.04, 0.42, x, y - radius - 0.5, z, BRONZE, low ? 5 : 8));
}

export function savingsBank(parts: Parts, { detail }: BuildingOptions): void {
  front(parts, detail);
  crown(parts, detail);
  eastWall(parts, detail);
  clock(parts, X1 - 0.95, detail);
  roofing(parts, [X0, X1], [BACK, -2.2], DECK, 0xaaa496, detail);
  rooftopUnit(parts, 92, DECK, -32, 9, detail);
  skylight(parts, 100, DECK, -18);
  roofVent(parts, 87, DECK, -14, 0.4, detail);
  parts.inside.push(...bankRoom([X0 + 0.7, X1 - 1.1], detail));
}
