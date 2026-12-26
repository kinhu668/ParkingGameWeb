// 2-2 停車場大樓的外面：一條一條的水泥胸牆、車道兩旁的牆與門、右邊亮著燈的大廳與它上面的樓梯間、看不到的那幾面牆。
// 1960 年代的清水混凝土：模板縫、水痕、裂縫、補過的地方；整修時加的是玻璃、招牌與黃黑的護角。
import { Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { bulbs } from './cinemaKit';
import { BLACK, BLUE, CLEAR, CONCRETE, crack, DECKS, grid, grime, HALF_OPENING, hazard, lamp, LEFT, RIGHT, ROOF, ROOM, runs, SIDES, TOWER_X, underLamps, YELLOW, ZINC, type Lamps, type Words } from './cityGarageKit';
import { CURB_HEIGHT_FT } from './curbs';
import { face, glowing, item } from './interiorKit';
import { bar, block, only, type Point } from './partShapes';
import { lettering } from './signLetters';
import { downspout, electricalBox, glazing, joint, louver, panel, tube, wall, type BuildingOptions, type Parts } from './storefrontKit';
import { pipe } from './tubes';
import { polygons, shade } from './victorianHouse';

/** 樓梯間：從大廳上面開始凸出來，比屋頂高一截。 */
export const TOWER = { x0: TOWER_X, x1: RIGHT, base: CLEAR, top: 53.8, front: 1.4, back: -14 } as const;
const STUCCO = 0xc2bba9;
/** 樓梯間正面的玻璃。 */
const STAIR_GLASS = { x0: 20.3, x1: 26, y0: 15.6, y1: 51 } as const;
/** 大廳的玻璃退在樓梯間底下。 */
export const LOBBY = { x0: 18.4, x1: 29.4, z: -2.4, back: -11.6, head: 10.3, floor: CURB_HEIGHT_FT } as const;
/** 左邊的小門與它上面的燈。 */
const DOOR = { x0: -19.7, x1: -16.3, top: 7.5 } as const;
export const DOOR_LAMP = { x: (DOOR.x0 + DOOR.x1) / 2, y: 8.9, out: 0.95 } as const;

// ── 胸牆 ─────────────────────────────────────────────────────────────────

/** 一條胸牆：一塊一塊澆的，深淺不同；上下各一道滴水線，縫下面有水痕。 */
function spandrel(parts: Parts, y0: number, y1: number, level: number, options: BuildingOptions, rng: Rng): void {
  const [x0, x1] = [LEFT, TOWER_X];
  const low = options.detail === 'low';
  const pour = (x1 - x0) / 5;
  // 越高越照不到街燈：顏色調亮一點，夜裡才看得出是水泥。
  const color = shade(CONCRETE, 1 + 0.1 * level);
  for (let index = 0; index < 5; index += 1) {
    const [a, b] = [x0 + index * pour, x0 + (index + 1) * pour];
    const tone = shade(color, 0.93 + 0.12 * rng());
    parts.stone.push(panel(a, b, y0, y1, 0, tone));
    if (index > 0) {
      parts.matte.push(joint(a - 0.04, a + 0.04, y0, y1, 0, color));
    }
    if (!low) {
      // 模板的縫與固定孔。
      for (const [t, tall] of [[1 / 3, 0.022], [2 / 3, 0.022]] as const) {
        parts.matte.push(joint(a + pour * t - tall / 2, a + pour * t + tall / 2, y0 + 0.4, y1 - 0.4, -0.004, shade(color, 1.5)));
      }
      for (const t of [1 / 6, 1 / 2, 5 / 6]) {
        for (const y of [y0 + 1.1, y1 - 1.1]) {
          parts.matte.push(panel(a + pour * t - 0.055, a + pour * t + 0.055, y - 0.055, y + 0.055, 0.008, shade(color, 0.42)));
        }
      }
    }
    if (!low || level < 2) {
      parts.stains.push(
        grime([a, b], y1, y1 - 0.7, 0.018, 0.3),
        runs([a + 0.35, a + 1.4], y1, low ? 2 : 8, 3.6, 0.02, 100 * level + index), runs([a + 0.3, b - 0.3], y1, low ? 3 : 16, 2.4, 0.02, 100 * level + index + 50),
      );
    }
  }
  for (const y of [y0 + 0.36, y1 - 0.36]) {
    parts.matte.push(joint(x0, x1, y - 0.035, y + 0.035, 0, color));
  }
  parts.stone.push(only(block(x0, x1, y0, y1, -0.85, 0, shade(color, 0.96)), 'up', 'down'));
  if (low) {
    return;
  }
  // 裂縫，與補過的一塊。
  for (let index = 0; index < 3; index += 1) {
    const x = x0 + 3 + (x1 - x0 - 6) * rng();
    const from = rng() < 0.5 ? y1 : y1 - 0.8;
    const points = Array.from({ length: 6 }, (_, step) => [x + 0.5 * (rng() - 0.5) + step * 0.12, from - step * (0.3 + 0.2 * rng())] as const);
    parts.matte.push(crack(points, 0.009, 0.035, shade(color, 0.4)));
  }
  const patch = x0 + 4 + (x1 - x0 - 9) * rng();
  parts.stone.push(panel(patch, patch + 1.4 + rng(), y0 + 0.5, y0 + 1.3 + 0.8 * rng(), 0.006, shade(color, 1.13)));
}

/** 牆角的黃黑鐵護角：正面一片、開口裡面一片。side 是哪一邊的牆（−1 左、1 右）。 */
function cornerGuard(parts: Parts, side: -1 | 1): void {
  const [y0, y1, wide] = [0.12, 4.7, 0.62];
  const front = side > 0 ? ([HALF_OPENING, HALF_OPENING + wide, y0, y1] as const) : ([-HALF_OPENING - wide, -HALF_OPENING, y0, y1] as const);
  const inner = side > 0 ? ([-wide, 0, y0, y1] as const) : ([0, wide, y0, y1] as const);
  parts.metal.push(
    hazard(front, 0.04, 1.05, side),
    hazard(inner, 0.04, 1.05, side).rotateY((-side * Math.PI) / 2).translate(side * HALF_OPENING, 0, 0),
    only(block(front[0], front[1], y1, y1 + 0.03, 0, 0.04, YELLOW), 'up', 'front'),
  );
}

/** 開口左右的牆、開口的側面與底面。 */
function groundWalls(parts: Parts, options: BuildingOptions, rng: Rng): void {
  const low = options.detail === 'low';
  const color = CONCRETE;
  const door: readonly [number, number, number, number] = [DOOR.x0, DOOR.x1, -0.1, DOOR.top];
  parts.stone.push(
    wall([LEFT, -HALF_OPENING, -0.1, CLEAR], 0, color, [door], 0.55),
    panel(HALF_OPENING, TOWER_X, -0.1, CLEAR, 0, shade(color, 1.04)),
    // 開口的兩側與底面。
    only(block(-HALF_OPENING - 1, -HALF_OPENING, -0.1, CLEAR, ROOM.front, 0, color), 'right'),
    only(block(HALF_OPENING, HALF_OPENING + 1, -0.1, CLEAR, ROOM.front, 0, color), 'left'),
    only(block(-HALF_OPENING, HALF_OPENING, CLEAR, CLEAR + 1, ROOM.front, 0, shade(color, 1.1)), 'down'),
  );
  cornerGuard(parts, -1);
  cornerGuard(parts, 1);
  if (!low) {
    // 一條一條木模板的印子。
    for (let y = 1.15; y < CLEAR - 0.2; y += 0.94) {
      const tone = shade(color, 1.35 + 0.2 * rng());
      parts.matte.push(
        joint(LEFT, DOOR.x0, y, y + 0.02, -0.006, tone),
        joint(DOOR.x1, -HALF_OPENING - (y < 4.8 ? 0.62 : 0), y, y + 0.02, -0.006, tone),
        joint(HALF_OPENING + (y < 4.8 ? 0.62 : 0), TOWER_X, y, y + 0.02, -0.006, tone),
        ...(y > DOOR.top ? [joint(DOOR.x0, DOOR.x1, y, y + 0.02, -0.006, tone)] : []),
      );
    }
    parts.matte.push(crack([[-14.4, 8.7], [-14.1, 7.9], [-14.5, 7.1], [-14.2, 6.2], [-14.5, 5.6]], 0.01, 0.04, shade(color, 0.4)));
  }
  // 牆腳濺上去的泥，縫底下的水痕。
  for (const [a, b] of [[LEFT, DOOR.x0], [DOOR.x1, -HALF_OPENING], [HALF_OPENING, TOWER_X]] as const) {
    parts.stains.push(grime([a, b], 0, 1.7, 0.02, 0.42), runs([a + 0.4, b - 0.4], CLEAR, low ? 5 : 16, 4.4, 0.02, Math.round(a * 13) + 800));
  }

  // 小門：鐵門、框、鎖、一小塊夾絲玻璃（裡面亮著）、門檻。
  const paint = 0x3a5a6e;
  const [a, b] = [DOOR.x0, DOOR.x1];
  parts.trim.push(
    only(block(a + 0.2, b - 0.2, CURB_HEIGHT_FT - 0.12, DOOR.top - 0.2, -0.5, -0.4, paint), 'front'),
    only(block(a, a + 0.22, 0.2, DOOR.top, -0.5, -0.28, shade(paint, 0.7)), 'front', 'right'),
    only(block(b - 0.22, b, 0.2, DOOR.top, -0.5, -0.28, shade(paint, 0.7)), 'front', 'left'),
    only(block(a, b, DOOR.top - 0.22, DOOR.top, -0.5, -0.28, shade(paint, 0.7)), 'front', 'down'),
    only(block(a + 0.4, b - 0.4, 0.55, 1.35, -0.4, -0.38, 0x8d918f), 'front'),
  );
  parts.steel.push(only(block(b - 0.75, b - 0.6, 3.3, 3.75, -0.4, -0.18, 0xb9bdbb), ...SIDES), only(block(b - 0.95, b - 0.6, 3.6, 3.7, -0.25, -0.18, 0xb9bdbb), ...SIDES));
  parts.inside.push(glowing(panel(a + 0.65, a + 1.25, 4.6, 6.4, -0.385, 0), lamp(options, [0.62, 0.58, 0.46], [0.08, 0.09, 0.09])));
  if (!low) {
    for (let step = 1; step < 4; step += 1) {
      parts.matte.push(panel(a + 0.65, a + 1.25, 4.6 + step * 0.45 - 0.012, 4.6 + step * 0.45 + 0.012, -0.38, BLACK));
    }
  }
  parts.stone.push(only(block(a - 0.1, b + 0.1, -0.1, CURB_HEIGHT_FT + 0.04, -0.55, 0.12, shade(color, 0.86)), 'front', 'up', 'left', 'right'));

  // 門上的暖色燈：鑄鐵的燈座、玻璃罩、鐵籠。
  const { x, y, out } = DOOR_LAMP;
  parts.metal.push(
    only(block(x - 0.32, x + 0.32, y + 0.05, y + 0.75, 0, 0.12, 0x2f3436), ...SIDES),
    pipe([[x, y + 0.4, 0.1], [x, y + 0.5, 0.5], [x, y + 0.42, out]], 0.075, 0x2f3436, low ? 4 : 7, 'open'),
    tube(0.12, 0.62, 0.34, x, y + 0.08, out, 0x2f3436, low ? 7 : 14),
  );
  parts.inside.push(bulbs([{ point: new Vector3(x, y + 0.14, out), out: new Vector3(0, -1, 0) }], 0.24, options));

  // 開口右上角的攝影機，對著車道。
  parts.trim.push(
    only(block(12.5, 12.9, 10.5, 10.9, 0, 0.12, 0x8d9190), ...SIDES),
    only(bar([12.7, 10.7, 0.1], [12.7, 10.55, 0.5], 0.1, 0x8d9190), 'left', 'right', 'up', 'down'),
    ...[block(-0.17, 0.17, -0.15, 0.17, -0.5, 0.5, 0xd4d5cf), block(-0.12, 0.12, -0.1, 0.1, 0.5, 0.53, 0x101214)].map((piece) => piece.rotateX(0.3).rotateY(-0.7).translate(12.6, 10.4, 0.72)),
  );

  // 通風口、消防車接水的銅頭、電箱與管子。
  louver(parts, -22, 7.6, 0, 2.6, 2.2, 0x7e8380, options.detail);
  electricalBox(parts, -14.9, 3.7, 0, CLEAR);
  downspout(parts, -23.2, 0, CLEAR + 0.2, 0x6f7371, options.detail);
  parts.metal.push(only(block(-22.4, -20.8, 2.1, 3.05, 0, 0.1, 0x7c1d17), ...SIDES));
  for (const px of [-22, -21.2]) {
    parts.steel.push(
      tube(0.2, 0.2, 0.34, 0, 0, 0, 0xb08a3c, low ? 6 : 12).rotateX(Math.PI / 2).translate(px, 2.6, 0.1),
      tube(0.27, 0.27, 0.12, 0, 0, 0, 0xc79f4a, low ? 6 : 12).rotateX(Math.PI / 2).translate(px, 2.6, 0.38),
    );
    parts.metal.push(only(block(px - 0.2, px + 0.2, 2.4, 2.8, 0.4, 0.5, 0x8d6c2c), ...SIDES));
  }
}

// ── 右邊：大廳與樓梯間 ───────────────────────────────────────────────────

/** 玻璃後面的大廳：電梯、往上的樓梯、繳費機、天花板的燈。 */
function lobby(parts: Parts, options: BuildingOptions): void {
  const { x0, x1, z, back, head, floor } = LOBBY;
  const low = options.detail === 'low';
  const frame = 0x9da1a0;
  // 門口的地面、兩側的牆、底下的燈。
  parts.stone.push(
    only(block(TOWER_X, RIGHT, -0.1, floor + 0.01, z - 0.2, 0, 0x9b968a), 'up'),
    only(block(TOWER_X, x0, -0.1, CLEAR, z, 0, CONCRETE), 'front', 'right'),
    only(block(x1, RIGHT, -0.1, CLEAR, z, 0, CONCRETE), 'front', 'left'),
  );
  parts.trim.push(only(block(TOWER_X, RIGHT, CLEAR, CLEAR + 0.4, z - 0.2, TOWER.front, 0xcfcabb), 'down'), only(block(x0, x1, head, CLEAR, z - 0.1, z + 0.1, frame), 'front', 'down'));
  const xs = [x0, 21.1, 23.9, 26.7, x1];
  glazing(parts, z, xs, [floor + 0.05, 7.8, head], frame, 0.2, 0.36);
  parts.trim.push(
    only(block(21.1, 26.7, 7.55, 8.05, z + 0.1, z + 0.32, frame), ...SIDES),
    ...[23.6, 24.2].map((x) => only(block(x - 0.05, x + 0.05, 3.2, 5.4, z + 0.22, z + 0.32, 0xd0d3d1), ...SIDES)),
  );
  // 玻璃上防撞的圓點。
  parts.matte.push(...Array.from({ length: low ? 10 : 21 }, (_, index) => 18.8 + index * (low ? 1.06 : 0.51)).map((x) => panel(x - 0.07, x + 0.07, 4.9, 5.04, z + 0.02, 0xc9ccca)));

  const [west, wide, deep] = [x0 - 0.7, x1 - x0 + 1.2, z - back];
  const [columns, rows] = low ? [4, 3] : [10, 7];
  const inner = [
    grid([west, 0.02, z], [wide, 0, 0], [0, 0, -deep], columns, rows, 0x8f8a80),
    grid([west, 0, back], [wide, 0, 0], [0, 3.4, 0], columns, 2, 0x2b5f8e),
    grid([west, 3.4, back], [wide, 0, 0], [0, head - 3.4, 0], columns, rows, 0xd2cdbf),
    grid([west, 0, z], [0, 0, -deep], [0, head, 0], rows, rows, 0xc9c4b6),
    grid([west + wide, 0, back], [0, 0, deep], [0, head, 0], rows, rows, 0xc9c4b6),
    grid([west, head - 0.15, back], [wide, 0, 0], [0, 0, deep], columns, 3, 0xe2dfd4),
    // 電梯：框、兩扇不鏽鋼門、按鈕板。
    item(24.9, 28.9, 0, 7.7, back, back + 0.2, 0x54585a),
    face(25.2, 26.88, 0.05, 7.4, back + 0.22, 0xb4b9ba),
    face(26.92, 28.6, 0.05, 7.4, back + 0.22, 0xa9aeb0),
    face(24.2, 24.6, 3.2, 4.3, back + 0.05, 0x9ea3a4),
    // 繳費機。
    item(19, 20.7, 0, 5.6, -7.4, -6.2, 0x1f4f86),
    face(19.15, 20.55, 0.4, 2.6, -6.18, 0xc3c7c8),
    // 長椅、垃圾桶、牆上的樓層圖。
    item(27.6, 29.4, 1.2, 1.4, -8.6, -4.6, 0x6b4c33),
    ...[-8, -5.4].map((pz) => item(27.9, 29.2, 0, 1.2, pz, pz + 0.22, 0x3b4043)),
    item(21.6, 22.6, 0, 2.7, back + 0.4, back + 1.4, 0x3b4043),
    face(21, 23.4, 3.8, 6.8, back + 0.06, 0xeceae2),
    ...[0, 1, 2, 3].map((row) => face(21.2, 23.2, 4 + row * 0.66, 4.45 + row * 0.66, back + 0.07, [0x2f6f9f, 0x4f8f5a, 0xc88a2c, 0xb04a34][row] ?? 0)),
    // 往上的樓梯：從右往左上去，前面一片矮牆。
    polygons([[new Vector3(18, 5.2, -9.4), new Vector3(18, 8.6, -9.4), new Vector3(20.6, 5.7, -9.4), new Vector3(24, 2.9, -9.4), new Vector3(24, 0, -9.4)].reverse()], 0xc4beb0),
  ];
  // 梯子的樣子要從外面看得到：扶手。
  inner.push(only(bar([23.9, 3.2, -9.35], [18, 8.9, -9.35], 0.14, 0x2e3335), 'left', 'right', 'up', 'down'));
  const panels = [-4.6, -8.4].flatMap((pz) => [20.6, 24.4, 28].map((x) => [x, pz] as const));
  const lamps: Lamps = { at: panels.map(([x, pz]): Point => [x, head - 0.5, pz]), power: options.lampsLit ? 15 : 0, fill: options.lampsLit ? 0.2 : 0.1, tint: [1.08, 0.98, 0.82] };
  const lit = inner.map((piece) => underLamps(piece, lamps));
  const glow = [
    ...panels.map(([x, pz]) => glowing(only(block(x - 1.2, x + 1.2, head - 0.2, head - 0.16, pz - 0.55, pz + 0.55, 0), 'down', 'front'), lamp(options, [2.5, 2.35, 2], [0.4, 0.4, 0.38]))),
    glowing(face(19.35, 20.35, 3.7, 4.7, -6.17, 0), lamp(options, [0.55, 1.15, 1.7], [0.05, 0.06, 0.07])),
    glowing(face(19.45, 20.25, 4.35, 4.55, -6.16, 0), lamp(options, [1.6, 1.7, 1.7], [0.06, 0.06, 0.06])),
    glowing(face(19, 20.7, 5.05, 5.6, -6.17, 0), lamp(options, [1.5, 1.5, 1.4], [0.3, 0.3, 0.3])),
    glowing(face(26.4, 27.4, 7.95, 8.35, back + 0.22, 0), lamp(options, [2.6, 0.9, 0.12], [0.08, 0.05, 0.03])),
    glowing(face(24.32, 24.48, 3.6, 3.76, back + 0.08, 0), lamp(options, [2.4, 1.6, 0.5], [0.3, 0.3, 0.3])),
  ];
  parts.inside.push(...[...lit, ...glow].map((piece) => piece.translate(0, floor, 0)));
  // 屋簷下的三盞嵌燈。
  for (const x of [19.9, 23.9, 27.9]) {
    parts.inside.push(glowing(grid([x - 0.35, CLEAR - 0.02, -0.75], [0.7, 0, 0], [0, 0, 0.7], 1, 1, 0), lamp(options, [3, 2.6, 1.9], [0.5, 0.5, 0.45])));
  }
}

/** 樓梯間：抹平的牆、一長條玻璃，裡面一折一折往上的樓梯。 */
function tower(parts: Parts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const { x0, x1, base, top, front, back } = TOWER;
  const { x0: g0, x1: g1, y0, y1 } = STAIR_GLASS;
  const roofLine = ROOF - 1.6;
  parts.stucco.push(
    wall([x0, x1, base, top], front, STUCCO, [[g0, g1, y0, y1]], 0.8),
    only(block(x0, x0 + 1, base, top, 0, front, STUCCO), 'left'),
    only(block(x0, x0 + 1, roofLine, top, back, 0, STUCCO), 'left'),
    only(block(x1 - 1, x1, base, top, -0.4, front, STUCCO), 'right'),
    only(block(x1 - 1, x1, ROOF - 1, top, back, 0, STUCCO), 'right'),
    only(block(x0, x1, roofLine, top, back, back + 1, STUCCO), 'back'),
  );
  parts.gravel.push(only(block(x0, x1, top - 0.1, top - 0.06, back, front, 0x8f8c84), 'up'));
  const cap = 0x3a3f42;
  parts.trim.push(
    block(x0 - 0.12, x1, top - 0.05, top + 0.18, front - 0.5, front + 0.12, cap),
    only(block(x0 - 0.12, x0 + 0.3, top - 0.05, top + 0.18, back, front, cap), 'left', 'up', 'right'),
    only(block(x1 - 0.3, x1, top - 0.05, top + 0.18, back, front, cap), 'left', 'up', 'right'),
  );
  // 分割縫、水痕。
  for (const { low: y } of DECKS.slice(1)) {
    for (const [a, b] of [[x0, g0 - 0.1], [g1 + 0.1, x1]] as const) {
      parts.matte.push(joint(a, b, y - 0.03, y + 0.03, front, STUCCO));
    }
  }
  parts.stains.push(runs([x0, g0], top - 0.1, low ? 4 : 12, 9, front + 0.02, 911), runs([g1, x1], top - 0.1, low ? 4 : 14, 11, front + 0.02, 912), runs([g0, g1], y0 - 0.1, low ? 4 : 12, 1.6, front + 0.02, 913));

  // 玻璃：一層四格。
  const pane = (y1 - y0) / (low ? 7 : 10);
  const rows = Array.from({ length: low ? 8 : 11 }, (_, index) => y0 + index * pane);
  glazing(parts, front - 0.6, low ? [g0, g1] : [g0, (g0 + g1) / 2, g1], rows, 0x4a5054, 0.16, 0.3);

  const [left, right, near, far] = [x0 + 0.5, x1 - 0.5, 0.3, -8.6];
  const half = (DECKS[1]?.low ?? 0) / 2 - (DECKS[0]?.low ?? 0) / 2;
  const first = DECKS[0]?.floor ?? 0;
  /** 每半層一個平台：高度、在哪一邊。 */
  const landings = Array.from({ length: 8 }, (_, index) => ({ y: first + index * half, side: index % 2 === 0 ? 1 : -1 }));
  /** 平台上面的燈管多高；最上面一支在天花板底下。 */
  const lampY = (y: number): number => Math.min(y + 4.2, top - 1.6);
  const lamps: Lamps = {
    at: landings.map(({ y }): Point => [(g0 + g1) / 2, lampY(y), far + 1]),
    power: options.lampsLit ? 17 : 0,
    fill: options.lampsLit ? 0.16 : 0.03,
    tint: [1.02, 0.96, 0.82],
  };
  const stairs: BufferGeometry[] = [
    grid([left, base + 0.4, far], [right - left, 0, 0], [0, top - base - 1, 0], low ? 2 : 5, low ? 10 : 24, 0xcfc9ba),
    grid([left, base + 0.4, near], [0, 0, far - near], [0, top - base - 1, 0], 2, low ? 8 : 16, 0xc6c0b1),
    grid([right, base + 0.4, far], [0, 0, near - far], [0, top - base - 1, 0], 2, low ? 8 : 16, 0xc6c0b1),
    grid([left, top - 0.7, far], [right - left, 0, 0], [0, 0, near - far], 4, 3, 0xc6c0b1),
  ];
  for (const [index, { y, side }] of landings.entries()) {
    // 平台，與往上的一段：雙數的在前面、單數的在後面；最上面的平台就是屋頂。
    const [z0, z1] = side > 0 ? [-3.9, -0.4] : [far, -4.7];
    stairs.push(only(block(side > 0 ? 27.4 : left, side > 0 ? right : 18.9, y - 0.7, y + 0.02, far, z1, 0xb7b1a2), 'front', 'down', 'left', 'right', 'up'));
    if (index < landings.length - 1) {
      const [from, to] = [23.15 + side * 4.3, 23.15 - side * 4.3];
      const slab = (up: number): readonly [Vector3, Vector3, Vector3, Vector3] => [new Vector3(from, y + up, z1), new Vector3(from, y + up, z0), new Vector3(to, y + half + up, z0), new Vector3(to, y + half + up, z1)];
      const [under, over] = [slab(-0.75), slab(0.05)];
      stairs.push(
        polygons([[...under], [...over]], [0xb7b1a2, 0x8d887d], new Vector3((from + to) / 2, y + half / 2 - 0.35, (z0 + z1) / 2)),
        polygons([[under[0], under[3], over[3], over[0]]], BLUE, new Vector3((from + to) / 2, y + half / 2, z1 - 9)),
        ...[1.6, 3.1].map((up) => only(bar([from, y + up, z1 - 0.1], [to, y + half + up, z1 - 0.1], up > 2 ? 0.14 : 0.07, 0x2b3032), 'left', 'right', 'up', 'down')),
      );
    }
    parts.inside.push(glowing(only(block(21.1, 25.2, lampY(y), lampY(y) + 0.22, far + 0.02, far + 0.4, 0), 'front', 'down', 'up'), lamp(options, [2.7, 2.6, 2.2], [0.4, 0.4, 0.38])));
  }
  parts.inside.push(...stairs.map((piece) => underLamps(piece, lamps)));
}

// ── 看不到車道的那幾面 ───────────────────────────────────────────────────

/** 兩側與背面的牆、女兒牆的壓頂。 */
function shellOf(parts: Parts, name: string, options: BuildingOptions): void {
  const color = shade(CONCRETE, 1.05);
  // 縫與水痕貼在牆的外面，牆往內縮一點點，整棟才不超出範圍。
  const [west, east] = [LEFT + 0.04, RIGHT - 0.04];
  parts.stone.push(only(block(west, east, -0.1, ROOF, ROOM.end, 0, color), 'left', 'right', 'back'));
  const cap = 0x8b8f8d;
  parts.trim.push(
    only(block(LEFT, TOWER_X, ROOF - 0.12, ROOF, -0.95, 0.1, cap), 'front', 'up', 'down', 'back'),
    only(block(LEFT, LEFT + 0.9, ROOF - 0.12, ROOF, ROOM.end, 0, cap), 'left', 'right', 'up'),
    only(block(RIGHT - 0.9, RIGHT, ROOF - 0.12, ROOF, ROOM.end, TOWER.back, cap), 'left', 'right', 'up'),
    only(block(LEFT, RIGHT, ROOF - 0.12, ROOF, ROOM.end, -48.2, cap), 'front', 'back', 'up'),
  );
  // 隔壁屋頂上面露出來的牆：樓板的邊、水痕。
  for (const { low: y } of DECKS.slice(1)) {
    parts.matte.push(
      joint(ROOM.end, 0, y - 0.05, y + 0.05, 0, color).rotateY(-Math.PI / 2).translate(west, 0, 0),
      joint(ROOM.end, 0, y - 0.05, y + 0.05, 0, color).rotateY(Math.PI / 2).translate(east, 0, ROOM.end),
    );
  }
  if (options.detail === 'high') {
    for (const z of [-8, -21, -33, -46]) {
      parts.stains.push(runs([-4, 4], ROOF - 0.1, 14, 13, 0.02, 600 - Math.round(z)).rotateY(-Math.PI / 2).translate(west, 0, z));
    }
  }
  // 從街的另一頭看得到的那一面：早年漆上去的字，掉了色。
  const faded = shade(CONCRETE, 1.42);
  const side = (piece: BufferGeometry): BufferGeometry => piece.rotateY(-Math.PI / 2).translate(west - 0.012, 0, 0);
  parts.matte.push(
    side(lettering(name, { x: -21, y: 34.2, z: 0, height: 3.5, depth: 0, color: faded }, options.detail)),
    ...[32.6, 39.1].map((y) => side(panel(-38.5, -3.5, y, y + 0.35, 0, faded))),
  );
  parts.metal.push(pipe([[LEFT + 0.4, ROOF - 1.2, -1.2], [LEFT + 0.4, ROOF - 1.2, -30]], 0.05, ZINC, 3, 'open'));
}

/** 整個外面。 */
export function garageFront(parts: Parts, { name }: Words, options: BuildingOptions): void {
  const rng = createRng(0x22a);
  for (const [level, { low, rail }] of DECKS.entries()) {
    spandrel(parts, low, rail, level, options, rng);
  }
  groundWalls(parts, options, rng);
  lobby(parts, options);
  tower(parts, options);
  shellOf(parts, name, options);
}
