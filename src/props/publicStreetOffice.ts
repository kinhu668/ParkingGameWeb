// 3-1 對街最高的一棟：五層的石灰石辦公樓。一樓一皮一皮的粗石與墨綠的雨棚，中間是兩根圓柱的大門；
// 二到四樓的壁柱之間是成對的窗，樓板的位置夾著暗綠的銅板；頂樓一排三扇的小窗，上面是帶齒的簷口。
// 東邊的山牆高出隔壁十幾英尺，早上曬得到太陽。座標見 publicStreetKit.ts；這一棟在 x 50…112。
import type { BufferGeometry } from 'three';
import { place, streaks, WEST } from './alleyKit';
import { face, fluorescent, item, lightRoom } from './interiorKit';
import { clothAwning } from './mainSouthKit';
import { post, solid, strip, type Shop } from './nightNorthKit';
import { circle, emblem, flutedPath, molding, reveals } from './northKit';
import { customer, floorAndCeiling, pendants, sidePanel, small } from './northShopRooms';
import { block, only, shade } from './partShapes';
import { round } from './plazaInterior';
import { spread, wallLantern, type Spot } from './plazaStores';
import { darkRooms, DEPTH, facade, footing, inset, roof, sashWindow, steelSash } from './publicStreetKit';
import { flatNumber } from './signLetters';
import { glassDoor, panel, tube, wall, type Opening } from './storefrontKit';

const [X0, X1, TOP] = [50, 112, 54];
const [STONE, GRANITE, COMMON, BRONZE, PATINA, AWNING] = [0xd2c5a9, 0x8d867b, 0xb59a7a, 0x33403a, 0x4d6055, 0x2e4c3b];
/** 五個開間：壁柱之間 9.2 英尺寬。 */
const BAYS = Array.from({ length: 5 }, (_, index) => 53.6 + index * 11.4).map((left) => [left, left + 9.2] as const);
const PILASTERS = BAYS.slice(0, -1).map(([, right]) => [right, right + 2.2] as const);
/** 二、三、四樓的窗。 */
const FLOORS = [[16.3, 22.6], [25.9, 31.9], [35.1, 40.8]] as const;
const DOOR = [77.6, 84.4] as const;
/** 一樓的窗：第三個開間是大門。 */
const SHOPS = BAYS.filter((_, index) => index !== 2).map(([a, b]) => [a + 0.8, b - 0.8] as const);
const GLASS_Z = -1;
export const OFFICE_COVERS = SHOPS.map(([a, b]) => ({ x0: a - 0.5, x1: b + 0.5, y: 9.6 }));

/** 線腳在兩側折回去多深。 */
const around = (back: number): Spot[] => [[X0, back], [X0, 0], [X1, 0], [X1, back]];

/** 一樓：花崗石腳、五皮有深縫的粗石、窗上的平拱與楔石、大門兩旁的圓柱。 */
function base(shop: Shop): void {
  const { parts, low, rng, options: { detail, lampsLit } } = shop;
  const holes = BAYS.map(([a, b], index): Opening => (index === 2 ? [DOOR[0], DOOR[1], 0, 10.9] : [a + 0.8, b - 0.8, 2.6, 10.9]));
  // 縫的底：比石頭的正面退進去一點。
  parts.stone.push(wall([X0, X1, 0, 14], -0.02, shade(STONE, 0.66), holes, 1));
  const edges = [X0, ...holes.flatMap(([a, b]) => [a, b]), X1];
  const piers = edges.flatMap((from, index) => (index % 2 === 0 ? [[from, edges[index + 1] ?? from] as const] : []));
  const rows = spread(2.6, 10.9, 5);
  const rock = (a: number, b: number, c: number, d: number, out: number): BufferGeometry => {
    const shape = block(a, b, c + 0.06, d - 0.06, -0.02, out, shade(STONE, 0.95 + 0.09 * rng()));
    return low ? only(shape, 'front') : only(shape, 'front', 'left', 'right', 'up', 'down');
  };
  for (const [a, b] of piers) {
    parts.stone.push(...footing(shop, [a, b, 2.5], -0.4, 0.26, GRANITE), ...rows.slice(0, -1).map((y, index) => rock(a, b, y, rows[index + 1] ?? y, 0.14)));
  }
  // 窗上面那一皮：斜縫的平拱用一塊一塊的石頭表示，中間的楔石比較凸。
  for (const [a, b] of BAYS) {
    parts.stone.push(...spread(a + 0.4, b - 0.4, low ? 3 : 5).slice(0, -1).map((x, index, all) => rock(x + 0.03, x + 8.4 / all.length - 0.03, 10.9, 12.7, index * 2 === all.length - 1 ? 0.32 : 0.14)));
  }
  for (const [a, b] of [[X0, BAYS[0]?.[0] ?? X0], ...PILASTERS, [BAYS[4]?.[1] ?? X1, X1]] as const) {
    parts.stone.push(rock(a === X0 ? a : a - 0.36, b === X1 ? b : b + 0.36, 10.9, 12.7, 0.14));
  }
  parts.stone.push(molding(around(-2.5), [[0.02, 12.7], [0.34, 12.8], [0.34, 13.2], [0.62, 13.45], [0.66, 13.8], [0.05, 14]], STONE));

  // 櫥窗：青銅的框、下面一塊嵌板；墨綠的雨棚。
  for (const [index, [a, b]] of SHOPS.entries()) {
    parts.stone.push(strip(a - 0.2, b + 0.2, 2.25, 2.6, GLASS_Z, 0.36, shade(STONE, 0.94)));
    steelSash(shop, { hole: [a, b, 2.6, 8.4], z: GLASS_Z, columns: 3, rows: 1, color: BRONZE });
    steelSash(shop, { hole: [a, b, 8.4, 10.9], z: GLASS_Z, columns: 3, rows: 1, color: BRONZE });
    clothAwning(parts, { x0: a - 0.5, x1: b + 0.5, wall: [11.1, 0.16], edge: [8.95, 3.7], valance: 0.75, stripe: 2.2, colors: [AWNING, index % 2 === 0 ? AWNING : shade(AWNING, 1.06)], scalloped: false }, detail);
  }

  // 大門：往裡退的門斗、兩根圓柱扛著一段簷部，上面是門牌。
  const [a, b] = DOOR;
  const [middle, back] = [(a + b) / 2, -2.6];
  parts.trim.push(reveals([a, b, 0, 10.9], -1, -1 - back, 0x9c8f76));
  parts.stone.push(only(block(a, b, 0, 0.05, back, 0.2, 0xb0a48c), 'up'));
  for (const [left, right, handle] of [[a + 0.8, middle, middle - 0.4], [middle, b - 0.8, middle + 0.4]] as const) {
    glassDoor(parts, left, right, 7.6, back, 0x7a5a34, handle);
  }
  parts.trim.push(post(a, a + 0.8, 0, 7.8, back - 0.1, back + 0.12, 0x5d4630), post(b - 0.8, b, 0, 7.8, back - 0.1, back + 0.12, 0x5d4630), strip(a, b, 7.6, 7.95, back - 0.1, back + 0.2, 0x5d4630));
  steelSash(shop, { hole: [a, b, 7.95, 10.9], z: back, columns: 7, rows: 1, color: 0x5d4630 });
  for (const x of [a - 0.75, b + 0.75]) {
    const sides = low ? 6 : 16;
    parts.stone.push(
      solid(x - 0.82, x + 0.82, 0, 1.5, 0, 1.62, GRANITE),
      tube(0.72, 0.76, 0.3, x, 1.5, 0.84, STONE, sides),
      tube(0.5, 0.6, 8.2, x, 1.8, 0.84, STONE, sides),
      tube(0.74, 0.52, 0.42, x, 10, 0.84, STONE, sides),
      solid(x - 0.76, x + 0.76, 10.42, 10.75, 0, 1.6, STONE),
    );
  }
  const porch: Spot[] = [[a - 1.7, 0], [a - 1.7, 1.55], [b + 1.7, 1.55], [b + 1.7, 0]];
  parts.stone.push(
    molding(porch, [[-0.1, 10.75], [0, 10.75], [0, 11.3], [0.08, 11.35], [0.08, 12.3], [0.3, 12.5], [0.55, 12.6], [0.6, 13], [-1.5, 13.15]], STONE),
    only(block(a - 1.6, b + 1.6, 10.76, 10.8, 0, 1.5, shade(STONE, 0.8)), 'down'),
  );
  parts.letters.push(flatNumber(230, middle, 11.45, 1.66, 0.72, 0x4a3b26));
  for (const x of low ? [] : [a - 2.35, b + 2.35]) {
    wallLantern(parts, x, 6.4, 0.14, lampsLit, detail);
  }
}

/** 二到四樓：壁柱之間整條退進去，成對的窗中間一根石柱，樓板的位置是暗綠的銅板。 */
function middleFloors(shop: Shop): void {
  const { parts, low, rng, options: { detail } } = shop;
  const recess = BAYS.map(([a, b]): Opening => [a + 0.3, b - 0.3, FLOORS[0][0], FLOORS[2][1]]);
  parts.stone.push(wall([X0, X1, 14, 43.2], 0, STONE, recess, 0.8));
  for (const [bay, [a, b, sill, head]] of recess.entries()) {
    const middle = (a + b) / 2;
    parts.stone.push(post(middle - 0.45, middle + 0.45, sill, head, -0.8, -0.2, shade(STONE, 0.97)));
    for (const [floor, [y0, y1]] of FLOORS.entries()) {
      for (const [pane, [left, right]] of ([[a, middle - 0.45], [middle + 0.45, b]] as const).entries()) {
        // 辦公室的捲簾：同一間的兩扇常常放得一樣低，有的整片拉上，有的推開一點通風。
        const mood = rng();
        const blind = mood < 0.18 ? 0 : mood < 0.3 ? 1 : 0.18 + 0.5 * rng();
        sashWindow(shop, { x0: left, x1: right, y0, y1, frame: BRONZE, deep: 0.7, blind, open: blind < 0.5 && (bay * 2 + floor * 3 + pane) % 7 === 2 ? 1 : 0 });
      }
      const lip = floor === 0 ? 0.24 : -0.02;
      parts.stone.push(low ? panel(a, b, y0 - 0.34, y0, lip, shade(STONE, 0.95)) : strip(a, b, y0 - 0.34, y0, -0.8, lip, shade(STONE, 0.95)));
      const next = FLOORS[floor + 1];
      if (next !== undefined) {
        for (const [left, right] of [[a, middle - 0.45], [middle + 0.45, b]] as const) {
          parts.metal.push(panel(left, right, y1, next[0] - 0.34, -0.5, PATINA));
          if (!low) {
            // 浮雕淺淺的，從街上看不到厚度：上緣亮、下緣暗的邊就夠了。
            const [x, y] = [(left + right) / 2, (y1 + next[0]) / 2 - 0.17];
            parts.metal.push(panel(left + 0.35, right - 0.35, y1 + 0.45, next[0] - 0.8, -0.46, shade(PATINA, 0.7)), panel(left + 0.4, right - 0.4, y1 + 0.52, next[0] - 0.8, -0.42, shade(PATINA, 1.16)), emblem([[-0.95, 0], [0, -0.62], [0.95, 0], [0, 0.62]], [x, y], -0.42, 0.1, shade(PATINA, 1.3), 'low'));
          }
        }
      }
    }
    if (bay % 2 === 1) {
      parts.stains.push(streaks(detail)(middle, 8, FLOORS[0][0] - 0.4, 6, 1.9, 0, 500 + bay));
    }
  }
  darkRooms(shop, [X0 + 0.4, X1 - 0.4, FLOORS[0][0] - 0.3, FLOORS[2][1] + 0.3], -2.6);
  // 壁柱：柱礎、三道凹槽的柱身、柱頭；兩端的寬一點、不刻槽。
  for (const [index, [a, b]] of [[X0, X0 + 3.3], ...PILASTERS, [X1 - 3.3, X1]].entries()) {
    const [left = 0, right = 0] = [a, b];
    const out = 0.5;
    const plan: Spot[] = [[left, 0], [left, out], [right, out], [right, 0]];
    const shaft = low || index === 0 || index === 5 ? plan : flutedPath(left, right, 0, out, 3, detail);
    parts.stone.push(
      molding(shaft, [[0, 15.4], [0, 41.8]], STONE),
      molding(plan, low ? [[0.16, 14], [0.16, 14.8], [0, 15.4]] : [[0.16, 14], [0.16, 14.8], [0.02, 15], [0.1, 15.15], [0, 15.4]], STONE),
      molding(plan, low ? [[0, 41.8], [0.3, 42.6]] : [[0, 41.8], [0.1, 41.85], [0.1, 42], [0.02, 42.05], [0.02, 42.35], [0.26, 42.7], [0.3, 42.75], [0.3, 43.2]], STONE),
    );
  }
}

/** 頂樓：一個開間三扇小窗；兩道線腳夾著，最上面是帶齒的簷口與女兒牆。 */
function attic(shop: Shop): void {
  const { parts, low, rng, options: { detail } } = shop;
  const [y0, y1] = [46, 49];
  parts.stone.push(
    molding(around(-2.5), low ? [[0, 43.2], [0.62, 43.2], [0.74, 44.5], [1.25, 45.1], [0, 45.25]] : [[0, 43.2], [0.5, 43.2], [0.62, 43.25], [0.62, 43.9], [0.74, 43.95], [0.74, 44.5], [1.2, 44.85], [1.25, 45.1], [0, 45.25]], STONE),
    facade(shop, [X0, X1, 45.2, 52.2], STONE, BAYS.map(([a, b]): Opening => [a + 0.3, b - 0.3, y0, y1]), 0.7),
  );
  for (const [a, b] of BAYS) {
    const [left, wide] = [a + 0.3, 2.34];
    parts.stone.push(strip(a + 0.1, b - 0.1, y0 - 0.3, y0, -0.7, 0.16, shade(STONE, 0.95)), ...(low ? [] : [1, 2]).map((gap) => post(left + gap * wide + (gap - 1) * 0.79, left + gap * wide + gap * 0.79, y0, y1, -0.7, -0.12, shade(STONE, 0.97))));
    for (const index of [0, 1, 2]) {
      const x = left + index * (wide + 0.79);
      const drop = rng() * 2.4;
      if (low) {
        sashWindow(shop, { x0: x, x1: x + wide, y0, y1, frame: BRONZE, deep: inset(shop, 0.6), blind: drop / 3 });
        continue;
      }
      steelSash(shop, { hole: [x, x + wide, y0, y1], z: -0.6, columns: 2, rows: 1, color: BRONZE });
      parts.inside.push(...(drop > 0.5 ? [face(x, x + wide, y1 - drop, y1, -0.95, 0xa89a7c)] : []));
    }
  }
  darkRooms(shop, [X0 + 0.4, X1 - 0.4, y0 - 0.3, y1 + 0.3], -2.2);
  for (const [a, b] of PILASTERS) {
    parts.stone.push(emblem(circle(0.62, low ? 6 : 14), [(a + b) / 2, 47.5], 0, 0.16, shade(STONE, 1.03), detail));
  }
  parts.stone.push(
    molding(around(-3), low ? [[0, 49.7], [0.26, 50.7], [1.5, 50.75], [2.05, 51.95], [0, 52.2]] : [[0, 49.7], [0.26, 49.75], [0.26, 50.7], [1.5, 50.75], [1.5, 51.15], [1.95, 51.55], [2.05, 51.95], [0, 52.2]], STONE),
    ...(low ? [] : spread(X0 + 0.5, X1 - 0.5, 46).map((x) => only(block(x - 0.36, x + 0.36, 50.05, 50.74, 0.26, 1.02, STONE), 'front', 'left', 'right', 'down'))),
  );
  parts.stains.push(streaks(detail)(81, 58, 53.4, 16, 1.1, 0, 520), streaks(detail)(70, 34, 49.6, 9, 0.8, 0, 521));
}

/** 東邊的山牆：前面兩英尺半是轉過來的石頭，後面是一般的磚；五扇窗，兩扇砌起來了。 */
function eastWall(shop: Shop): void {
  const { parts, low, options: { detail } } = shop;
  place(parts, WEST, X0, 0, (side) => {
    const holes = [-44, -36, -26, -17.4, -9.6].map((u): Opening => [u, u + 3.4, 43.6, 48.8]);
    side.stone.push(wall([-2.5, 0, 38, TOP - 0.5], 0, STONE));
    side.brick.push(facade(shop, [-DEPTH, -2.5, 38, TOP - 0.5], COMMON, holes, 0.42));
    for (const [index, [a, b, c, d]] of holes.entries()) {
      side.stone.push(solid(a - 0.25, b + 0.25, c - 0.36, c, -0.4, 0.16, 0xa79a80), ...(low ? [] : [solid(a - 0.3, b + 0.3, d, d + 0.6, 0, 0.06, 0xa79a80)]));
      if (index === 1 || index === 4) {
        side.brick.push(panel(a, b, c, d, -inset(shop, 0.3), index === 1 ? 0xa3846a : 0xbb9f80));
      } else {
        sashWindow({ ...shop, parts: side }, { x0: a, x1: b, y0: c, y1: d, frame: 0x6d6f68, deep: inset(shop, 0.36), blind: [0.3, 0, 0.62, 0.15][index] ?? 0, tone: 1.5 });
      }
    }
    darkRooms({ ...shop, parts: side }, [-46, -8, 42, 50], -2, 1.4);
    // 煙道：比屋頂高一點的磚柱。
    side.brick.push(only(block(-31.8, -28.4, 38, TOP + 3, -1.6, 0.6, shade(COMMON, 0.92)), 'front', 'back', 'left', 'right'));
    side.stone.push(solid(-32, -28.2, TOP + 3, TOP + 3.4, -1.8, 0.8, 0x9a8f7c));
    side.stains.push(...([[-42, 12, 53.3, 8, 6], [-15, 18, 53.3, 10, 5], [-34, 3, 43.2, 3, 3], [-15.8, 3, 43.2, 3, 3.4]] as const).map(([x, width, y, count, long], index) => streaks(detail)(x, width, y, count, long, 0, 540 + index)));
    side.trim.push(solid(-DEPTH, 0, 40, 40.8, 0, 0.09, 0x8a8c88));
    if (!low) {
      side.metal.push(solid(-22.9, -22.6, 40, TOP - 1, 0, 0.24, 0x8f8f88));
    }
  });
}

/** 一樓的玻璃後面：大門裡是大廳，兩旁是開著日光燈的辦公室。 */
export function officeRoom({ parts, low, options: { detail } }: Shop): void {
  const [x0, x1, back, front, ceiling] = [X0 + 1, X1 - 1, -15, -1.25, 11.6];
  const [wallColor, wood, leaf] = [0xcfc6b0, 0x7d5c3e, 0x5f7d4e];
  const plant = (x: number, z: number, tall: number): BufferGeometry[] => [
    round(0.55, 0.42, 1.3, x, 2.3, z, 0x8a5a42, low ? 4 : 8),
    ...(low ? [0, 2.2, 4.1] : [0, 0.9, 1.8, 2.7, 3.6, 4.5, 5.4]).map((turn, index) => {
      const [reach, up] = [0.75 + 0.2 * (index % 3), tall * (0.7 + 0.12 * (index % 4))];
      return face(-0.24, 0.24, 0, up, 0, shade(leaf, 0.75 + 0.14 * (index % 4))).rotateZ(-Math.sin(turn) * reach * 0.8).rotateY(0.6 * Math.cos(turn)).translate(x, 3.5, z);
    }),
  ];
  const [a, b] = DOOR;
  const drops = [2.4, 4.3, 1.2, 3.2];
  const solid = [
    ...floorAndCeiling([[x0, back], [x0, front], [a - 0.1, front], [a - 0.1, back]], ceiling, 0x6d675c, 0xd8d2c2),
    ...floorAndCeiling([[a - 0.1, back], [a - 0.1, -2.7], [b + 0.1, -2.7], [b + 0.1, back]], ceiling, 0xa89a80, 0xb8a988),
    ...floorAndCeiling([[b + 0.1, back], [b + 0.1, front], [x1, front], [x1, back]], ceiling, 0x6d675c, 0xd8d2c2),
    face(x0, a, 0, ceiling, back, wallColor),
    face(a, b, 0, ceiling, back, 0x9a7f58),
    face(b, x1, 0, ceiling, back, shade(wallColor, 0.94)),
    ...([['right', x0], ['left', a - 0.1], ['right', a], ['left', b], ['right', b + 0.1], ['left', x1]] as const).map(([side, x]) => sidePanel(side, x, [0, ceiling], [back, front], x === a || x === b ? 0xb59d74 : shade(wallColor, 0.86))),
    // 大廳：電梯門、地毯、櫃檯後面的管理員。
    ...[a + 1.1, b - 3.3].flatMap((x) => [face(x, x + 2.2, 0, 7, back + 0.03, 0xc7a35c), face(x + 1.08, x + 1.12, 0, 7, back + 0.05, 0x5a4526)]),
    small(detail, a + 0.6, a + 2.4, 0, 3.4, -10, -7.4, 0x6f5136),
    // 辦公桌、檔案櫃與門。
    ...[[55, -8], [64.5, -9], [91, -8.4], [101, -9.4]].flatMap(([x = 0, z = 0]) => [
      item(x, x + 5, 2.35, 2.5, z - 1.3, z + 1.3, wood),
      item(x + 0.1, x + 0.4, 0, 2.35, z - 1.2, z + 1.2, shade(wood, 0.7)),
      item(x + 3.4, x + 4.9, 0, 2.35, z - 1.2, z + 1.2, shade(wood, 0.75)),
      ...(low ? [] : [item(x + 1.4, x + 2.9, 2.75, 3.75, z - 0.4, z - 0.25, 0x2b2e30), item(x + 2, x + 2.3, 2.5, 2.8, z - 0.5, z - 0.2, 0x2b2e30), item(x + 3.6, x + 4.5, 2.5, 2.72, z - 0.4, z + 0.5, 0xe0d9c8)]),
    ]),
    ...[[59.6, 3], [71.5, 2], [96, 3], [106, 2]].flatMap(([x = 0, count = 0]) => (low ? [face(x, x + count * 1.5, 0, 4.4, back + 1.6, 0x7b8378)] : Array.from({ length: count }, (_, index) => item(x + index * 1.5, x + 1.44 + index * 1.5, 0, 4.4, back, back + 1.6, index % 2 === 0 ? 0x7b8378 : 0x707a72)))),
    ...[[56.4, 0x6f98a0], [66, 0xb07a4a], [92.5, 0x8a9a62], [103, 0xa05a48]].flatMap(([x = 0, tint = 0]) => [face(x, x + 2.6, 5, 7.1, back + 0.03, 0x3a3029), face(x + 0.14, x + 2.46, 5.14, 6.96, back + 0.05, tint)]),
    ...customer(57.6, -10.6, { coat: 0x40566e, seat: 1.5, hair: 0x3a2a1e }, 'low'),
    ...(low ? [] : customer(94, -11, { coat: 0x9a5a52, hair: 0x8a7a5a, seat: 1.5 }, 'low')),
    ...customer(82.4, -9, { coat: 0x3d4246, away: true }, 'low'),
    // 窗邊的盆栽與百葉窗。
    ...plant(61.2, -2.2, 2.2),
    ...plant(88.9, -2.1, 1.8),
    ...(low ? [] : plant(106.6, -2.4, 2.4)),
    ...SHOPS.flatMap(([left, right], index) => {
      const drop = drops[index] ?? 0;
      return [face(left, right, 10.9 - drop, 10.9, -1.5, 0xd9d0bb), ...(low ? [] : spread(10.9 - drop, 10.7, Math.max(3, Math.round(drop * 2.4))).map((y) => face(left, right, y, y + 0.09, -1.47, 0x9f957f)))];
    }),
  ];
  const tubes = [57, 67, 93, 104].flatMap((x) => (low ? [-7] : [-4.5, -9.5]).flatMap((z) => fluorescent(x, ceiling - 0.05, z, 4, [1.75, 1.8, 1.7])));
  const lamps = pendants([[81, 8.4, -6]], 0.85, ceiling, 0xb98f4a, [2.4, 1.9, 1.15], detail);
  parts.inside.push(...lightRoom([...solid, ...lamps.solid], [1.25, 1.2, 1.05], back), ...tubes, ...lamps.lights);
}

export function office(shop: Shop): void {
  base(shop);
  middleFloors(shop);
  attic(shop);
  eastWall(shop);
  roof(shop, shop.parts.brick, { sides: ['back', 'right'], x0: X0, x1: X1, back: -DEPTH, front: 0, base: 0, top: TOP, deck: 51, color: COMMON, tone: 0xa19c90, cap: { height: 0.5, out: 0.12, color: STONE }, units: [[70, -34, 9], [96, -20, 7]], vents: [[60, -20, 0.6], [104, -38, 0.6], [82, -40, 0.45]] });
}
