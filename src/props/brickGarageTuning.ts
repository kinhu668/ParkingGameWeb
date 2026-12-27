// 3-2 改裝店裡面：兩柱舉升機、工作檯、工具車、零件架、書桌、布旗與海報。單位是英尺，y = 0 是地面。
// 店的裡面是 x 11…27、z −27…29；從走道隔著玻璃看，也從上面看。
import { Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { createAlleyParts, EAST, place, WEST, type AlleyParts } from './alleyKit';
import { FLOOR_CAR, LIFTED_CAR } from './brickGarageCars';
import { airCompressor, alloyWheel, bucketChair, engineHoist, engineStand, exhaust, jackStand, trolleyJack } from './brickGarageEngine';
import { roundel, SIDES } from './brickGarageKit';
import { pegboard, toolChest } from './garageThings';
import { glowing, pick, type Rgb } from './interiorKit';
import { bar, block, only, polygons, prism, rod, shade } from './partShapes';
import { disc, panel, stain, tube, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';

const BLUE = 0x2a62a0;
const STEEL = 0x8d9396;

/** 擺在地上或桌上的方塊：底面看不到，不畫。 */
const lump = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number): BufferGeometry => only(block(x0, x1, y0, y1, z0, z1, color), ...SIDES, 'up');

// ── 舉升機 ───────────────────────────────────────────────────────────────

/** 舉升機柱子的位置與高度；車底的頂點離地多高。 */
const LIFT = { west: 15.6, east: 22.4, z: LIFTED_CAR.z, top: 9 } as const;
const PAD_Y = LIFTED_CAR.y + 0.5;

/** 兩柱舉升機：槽形的柱子、滑座、四支伸縮的托臂與橡膠頂墊、動力箱、地上蓋著油管的蓋板。 */
function lift(parts: AlleyParts, low: boolean): void {
  const { west, east, z, top } = LIFT;
  const sides = low ? 6 : 14;
  for (const [x, side] of [[west, 1], [east, -1]] as const) {
    // side：車在哪一邊；柱子的開口朝著車。
    const back = x - side * 0.4;
    const wall = (from: number, to: number, z0: number, z1: number, color: number): void =>
      void parts.trim.push(lump(Math.min(back + side * from, back + side * to), Math.max(back + side * from, back + side * to), 0.06, top, z0, z1, color));
    wall(0, 0.09, z - 0.55, z + 0.55, BLUE);
    wall(0.09, 0.8, z - 0.55, z - 0.46, shade(BLUE, 0.94));
    wall(0.09, 0.8, z + 0.46, z + 0.55, shade(BLUE, 0.94));
    wall(0.71, 0.8, z - 0.46, z - 0.26, BLUE);
    wall(0.71, 0.8, z + 0.26, z + 0.46, BLUE);
    parts.metal.push(lump(x - 0.75, x + 0.75, 0, 0.07, z - 0.9, z + 0.9, 0x3a4a5c));
    for (const [dx, dz] of low ? [] : ([[-0.6, -0.75], [0.6, -0.75], [-0.6, 0.75], [0.6, 0.75], [-0.6, 0], [0.6, 0]] as const)) {
      parts.metal.push(tube(0.05, 0.05, 0.1, x + dx, 0.07, z + dz, STEEL, 6));
    }
    // 滑座與托臂。
    const inner = back + side * 0.45;
    parts.metal.push(block(inner - 0.26, inner + 0.26, PAD_Y - 0.62, PAD_Y + 1.5, z - 0.44, z + 0.44, 0x4a5158));
    const hinge = back + side * 0.92;
    parts.trim.push(block(Math.min(inner, hinge) - 0.02, Math.max(inner, hinge) + 0.14, PAD_Y - 0.6, PAD_Y - 0.24, z - 0.6, z + 0.6, BLUE));
    for (const along of [-1, 1]) {
      const pad = [LIFTED_CAR.x - side * 2.3, z + along * 2.55] as const;
      const [from, to] = [new Vector3(hinge, PAD_Y - 0.42, z + along * 0.42), new Vector3(pad[0], PAD_Y - 0.42, pad[1])];
      const middle = from.clone().lerp(to, 0.58);
      parts.trim.push(bar(from.toArray(), middle.toArray(), 0.3, BLUE), bar(middle.clone().lerp(from, 0.15).toArray(), to.toArray(), 0.21, 0x9aa0a4));
      parts.metal.push(tube(0.09, 0.09, 0.3, pad[0], PAD_Y - 0.42, pad[1], STEEL, sides));
      parts.matte.push(tube(0.22, 0.22, 0.09, pad[0], PAD_Y - 0.09, pad[1], 0x1a1a1a, sides));
    }
    parts.trim.push(only(block(back - side * 0.012 - 0.002, back - side * 0.012 + 0.002, 5.2, 6, z - 0.3, z + 0.3, 0xd8b52a), side > 0 ? 'left' : 'right'));
  }
  // 地上的蓋板：兩邊斜下去。
  parts.metal.push(
    prism([[west + 0.8, z - 0.72], [east - 0.8, z - 0.72], [east - 0.8, z + 0.72], [west + 0.8, z + 0.72]], 0, 0.035, 0x6b7176),
    prism([[west + 0.8, z - 0.5], [east - 0.8, z - 0.5], [east - 0.8, z + 0.5], [west + 0.8, z + 0.5]], 0.035, 0.12, 0x7d8387),
  );
  // 動力箱：馬達、油箱、操作的把手；油管往上。
  const [unit, out] = [east + 0.42, 0.62];
  parts.metal.push(tube(0.27, 0.27, 0.95, unit + out / 2, 5.6, z, 0x6a7075, sides), tube(0.2, 0.27, 0.12, unit + out / 2, 6.55, z, 0x4a4f54, sides));
  parts.trim.push(
    block(unit, unit + out, 4.5, 5.45, z - 0.3, z + 0.3, 0x1f2224),
    block(unit + 0.05, unit + out + 0.03, 5.45, 5.62, z - 0.27, z + 0.27, 0x8d9396),
    bar([unit + 0.5, 5.52, z + 0.27], [unit + 0.5, 5.2, z + 0.62], 0.05, 0xa3231c),
  );
  parts.matte.push(pipe([[unit + 0.2, 5.5, z - 0.3], [unit + 0.15, 5.7, z - 0.45], [unit + 0.02, 6.4, z - 0.42], [unit - 0.1, 6.6, z - 0.3]], 0.04, 0x141414, low ? 3 : 6));
}

/** 車底下：接油盤、漏斗形的廢油桶、拆下來的排氣管。 */
function underLift(parts: AlleyParts, low: boolean): void {
  const { x, z } = LIFTED_CAR;
  const tray = [[x - 1.1, z + 1.5], [x + 1.3, z + 1.5], [x + 1.3, z + 3.3], [x - 1.1, z + 3.3]] as const;
  parts.matte.push(polygons([tray.map(([a, b]) => new Vector3(a, 0.09, b)).reverse()], 0x121212));
  for (const [index, [a, b]] of tray.entries()) {
    const [c, d] = tray[(index + 1) % 4] ?? [a, b];
    parts.matte.push(bar([a, 0.13, b], [c, 0.13, d], 0.12, 0x26282a));
  }
  const sides = low ? 8 : 16;
  parts.trim.push(tube(0.62, 0.62, 1.5, x + 0.4, 0.28, z - 3.2, 0xa3231c, sides), disc(0.62, x + 0.4, 1.78, z - 3.2, 0x6e1a15, sides));
  parts.metal.push(tube(0.09, 0.09, 1.3, x + 0.4, 1.78, z - 3.2, STEEL, low ? 5 : 10), tube(0.78, 0.16, 0.4, x + 0.4, 3.05, z - 3.2, 0x2a2c2e, sides));
  if (!low) {
    place(parts, 0.12, x - 1.6, z + 0.2, (side) => exhaust(side));
  }
}

// ── 靠牆的東西 ───────────────────────────────────────────────────────────

/** 工作檯：厚木板的檯面、角鐵的腳、下層的雜物；上面有虎鉗、砂輪機、渦輪與幾瓶油。朝 +Z，牆在 z = 0。 */
function workbench(parts: AlleyParts, wide: number, low: boolean, rng: Rng): void {
  const sides = low ? 6 : 12;
  const half = wide / 2;
  const [top, depth] = [3, 2.1];
  const boards = low ? 1 : 4;
  for (let board = 0; board < boards; board += 1) {
    const z = 0.05 + (board * (depth - 0.05)) / boards;
    parts.matte.push(only(block(-half, half, top - 0.18, top, z, z + (depth - 0.05) / boards - 0.015, shade(0x8d6a42, 0.82 + 0.26 * rng())), 'up', 'front', 'left', 'right', 'down'));
  }
  for (const x of [-half + 0.1, 0, half - 0.2]) {
    parts.trim.push(...[0.12, depth - 0.2].map((z) => only(block(x, x + 0.1, 0, top - 0.18, z, z + 0.1, 0x3f4a48), ...SIDES)));
  }
  parts.trim.push(only(block(-half, half, top - 0.42, top - 0.18, depth - 0.14, depth - 0.06, 0x3f4a48), 'front', 'down'));
  parts.matte.push(only(block(-half + 0.05, half - 0.05, 0.7, 0.78, 0.1, depth - 0.15, 0x6b5136), 'up', 'front'));
  // 下層：紙箱、塑膠盒、機油桶。
  for (let x = -half + 0.5; x < half - 1.1; x += 1.25 + 0.5 * rng()) {
    const [w, h] = [0.8 + 0.4 * rng(), 0.6 + 0.8 * rng()];
    parts.matte.push(lump(x, x + w, 0.78, 0.78 + h, 0.35, depth - 0.35 - 0.3 * rng(), pick(rng, [0x9a7850, 0xa3845a, 0x2f4a63, 0x5b5f5d, 0x8c2a22], 0x9a7850)));
  }
  // 虎鉗。
  const vice = half - 1.1;
  parts.metal.push(
    tube(0.26, 0.3, 0.14, vice, top, depth - 0.45, 0x2f4d66, sides),
    block(vice - 0.2, vice + 0.2, top + 0.14, top + 0.5, depth - 0.85, depth - 0.25, 0x35566f),
    block(vice - 0.27, vice + 0.27, top + 0.4, top + 0.66, depth - 0.42, depth - 0.3, 0x2a4458),
    block(vice - 0.27, vice + 0.27, top + 0.4, top + 0.66, depth - 0.22, depth - 0.1, 0x2a4458),
  );
  // 桌上的渦輪：兩個蝸殼。
  parts.metal.push(
    rod([0.2, top + 0.3, 1], [0.42, top + 0.3, 1], 0.28, 0.28, 0xa4a8aa, sides),
    rod([0.42, top + 0.3, 1], [0.66, top + 0.3, 1], 0.12, 0.12, 0x5a5e61, sides),
    rod([0.66, top + 0.3, 1], [0.86, top + 0.3, 1], 0.25, 0.25, 0x7a5a42, sides),
  );
  if (low) {
    return;
  }
  parts.metal.push(rod([vice, top + 0.3, depth - 0.25], [vice, top + 0.3, depth + 0.24], 0.05, 0.05, STEEL, sides), rod([vice - 0.26, top + 0.26, depth + 0.2], [vice + 0.26, top + 0.34, depth + 0.2], 0.03, 0.03, STEEL, 5));
  // 砂輪機。
  const grinder = -half + 0.9;
  parts.metal.push(
    rod([grinder - 0.3, top + 0.42, 0.9], [grinder + 0.3, top + 0.42, 0.9], 0.2, 0.2, 0x3d5a4a, sides),
    block(grinder - 0.12, grinder + 0.12, top, top + 0.25, 0.7, 1.1, 0x2c4437),
    ...[-1, 1].map((side) => rod([grinder + side * 0.42, top + 0.42, 0.9], [grinder + side * 0.52, top + 0.42, 0.9], 0.27, 0.27, 0x8a8478, sides)),
  );
  for (const [index, color] of [0x23405f, 0xb0302a, 0xcaa02c, 0x26282a].entries()) {
    const [x, z] = [-half + 1.9 + index * 0.36, 0.42 + 0.1 * (index % 2)];
    parts.enamel.push(tube(0.13, 0.13, 0.5, x, top, z, color, sides), tube(0.05, 0.07, 0.12, x, top + 0.5, z, 0x1c1c1c, 6));
  }
  coilovers(parts, 1.7, top);
}

/** 檯面上立著一對絞牙避震器：黃色的彈簧繞著深色的筒身。 */
function coilovers(parts: AlleyParts, x: number, y: number): void {
  for (const dx of [0, 0.62]) {
    const turns = Array.from({ length: 25 }, (_, step): [number, number, number] => {
      const angle = (step / 24) * Math.PI * 2 * 4;
      return [x + dx + 0.17 * Math.cos(angle), y + 0.62 + (0.62 * step) / 24, 1 + 0.17 * Math.sin(angle)];
    });
    parts.metal.push(tube(0.1, 0.1, 0.72, x + dx, y, 1, 0x3a3d40, 8), tube(0.035, 0.035, 0.66, x + dx, y + 0.72, 1, 0xc9cccd, 6), tube(0.21, 0.21, 0.05, x + dx, y + 0.56, 1, 0xa88a3a, 10), tube(0.24, 0.24, 0.07, x + dx, y + 1.27, 1, 0x2a2c2e, 10));
    parts.enamel.push(pipe(turns, 0.028, 0xc9a01e, 4));
  }
}

/** 零件架：四層，上面是大小不一的紙箱、機油鐵罐。朝 +Z；背面也看得到（隔著玻璃）。 */
export function partsShelf(parts: AlleyParts, wide: number, low: boolean, rng: Rng): void {
  const depth = 1.5;
  const half = wide / 2;
  const frame = 0x4c5559;
  for (const x of [-half, -0.05, half - 0.1]) {
    parts.trim.push(...[0.03, depth - 0.1].map((z) => only(block(x, x + 0.1, 0, 6.4, z, z + 0.08, frame), ...SIDES)));
  }
  const levels = [0.4, 1.9, 3.5, 5] as const;
  for (const [index, y] of levels.entries()) {
    parts.trim.push(only(block(-half, half, y - 0.1, y, 0, depth, shade(frame, 1.15)), 'front', 'back', 'up', 'down', ...(low ? [] : (['left', 'right'] as const))));
    const room = (levels[index + 1] ?? 6.6) - y - 0.25;
    let x = -half + 0.18;
    while (x < half - 0.6) {
      const cans = !low && rng() < 0.3;
      const w = cans ? 1.1 : (low ? 1.3 : 0.7) + 0.8 * rng();
      if (x + w > half - 0.14) {
        break;
      }
      if (cans) {
        // 一排四方的機油鐵罐。
        const color = pick(rng, [0xb0302a, 0x23405f, 0xcaa02c, 0x2f5d43], 0xb0302a);
        for (let can = 0; can < 3; can += 1) {
          const left = x + can * 0.36;
          parts.enamel.push(lump(left, left + 0.32, y, y + 0.85, 0.5, 1.2, shade(color, 0.92 + 0.12 * rng())), panel(left + 0.05, left + 0.27, y + 0.22, y + 0.62, 1.206, 0xd9d2bd));
        }
      } else {
        const h = Math.min(room, 0.5 + rng() * room);
        const tone = shade(pick(rng, [0x9a7850, 0xa88a60, 0x8c6c46, 0xb5b0a2, 0x2f4a63], 0x9a7850), 0.86 + 0.24 * rng());
        const face = depth - 0.12 - 0.35 * rng();
        parts.matte.push(lump(x, x + w, y, y + h, 0.2, face, tone));
        if (!low) {
          parts.matte.push(panel(x + 0.12, x + Math.min(w - 0.12, 0.6), y + h * 0.35, y + h * 0.75, face + 0.006, pick(rng, [0xd9d2bd, 0xa3231c, 0xcaa02c], 0xd9d2bd)));
        }
      }
      x += w + 0.06 + 0.12 * rng();
    }
  }
}

/** 書桌：木頭桌面、鐵抽屜、螢幕（調車的轉速圖）、鍵盤、一疊單子、馬克杯。朝 +Z，牆在 z = 0。 */
function desk(parts: AlleyParts, low: boolean): void {
  parts.matte.push(only(block(-2, 2, 2.35, 2.48, 0.05, 2.1, 0x9a7650), ...SIDES, 'up', 'down'));
  parts.trim.push(only(block(-1.9, -0.8, 0.1, 2.35, 0.15, 1.95, 0x5b666a), ...SIDES), only(block(1.8, 1.9, 0, 2.35, 0.15, 1.95, 0x5b666a), ...SIDES));
  const screen = createAlleyParts();
  screen.trim.push(block(-0.85, 0.85, 0, 1.05, -0.06, 0, 0x17191b), block(-0.09, 0.09, -0.5, 0.2, -0.12, -0.06, 0x17191b), block(-0.35, 0.35, -0.5, -0.46, -0.3, 0.2, 0x17191b));
  screen.inside.push(glowing(panel(-0.79, 0.79, 0.07, 0.99, 0.006, 0xffffff), [0.12, 0.2, 0.32]));
  const curve = (base: number, light: Rgb): void => {
    const at = (index: number, up: number): Vector3 => new Vector3(-0.68 + index * 0.17, base + 0.32 * Math.sin((index / 8) * 2.3) - 0.1 + up, 0.012);
    screen.inside.push(glowing(polygons(Array.from({ length: 8 }, (_, index) => [at(index, 0), at(index + 1, 0), at(index + 1, 0.035), at(index, 0.035)]), 0xffffff), light));
  };
  curve(0.32, [0.3, 1.2, 0.6]);
  curve(0.5, [1.4, 0.7, 0.2]);
  for (const kind of ['trim', 'inside'] as const) {
    parts[kind].push(...screen[kind].map((piece) => piece.rotateX(-0.08).translate(0.35, 2.98, 0.75)));
  }
  parts.matte.push(lump(-0.35, 0.95, 2.48, 2.53, 1.25, 1.7, 0x202224), lump(-1.7, -0.92, 2.48, 2.56, 0.8, 1.75, 0xd9d5c8));
  if (!low) {
    parts.trim.push(...[0.25, 0.95, 1.65].map((y) => only(block(-1.84, -0.86, y, y + 0.62, 1.95, 1.99, 0x67747a), 'front', 'up', 'down', 'left', 'right')));
    parts.enamel.push(tube(0.14, 0.13, 0.32, 1.45, 2.48, 1.3, 0x2f5d6b, 12));
  }
}

// ── 掛著的東西 ───────────────────────────────────────────────────────────

/** 三角旗：一條垂下來的線，一面一面換顏色。 */
function pennants(parts: AlleyParts, from: Vector3, to: Vector3, sag: number, count: number): void {
  const at = (t: number): Vector3 => from.clone().lerp(to, t).setY(from.y + (to.y - from.y) * t - 4 * sag * t * (1 - t));
  const colors = [0xc9302a, 0xe0a81e, 0x2c5f9e, 0xd8d3c4, 0x2f7a4f];
  const faces: Vector3[][] = [];
  const tones: number[] = [];
  for (let flag = 0; flag < count; flag += 1) {
    const [a, b] = [at((flag + 0.12) / count), at((flag + 0.88) / count)];
    const tip = a.clone().lerp(b, 0.5).add(new Vector3(0, -0.72, 0));
    faces.push([a, tip, b], [b, tip, a]);
    tones.push(colors[flag % colors.length] ?? 0xc9302a, shade(colors[flag % colors.length] ?? 0xc9302a, 0.8));
  }
  parts.matte.push(polygons(faces, tones), pipe(Array.from({ length: 13 }, (_, index) => at(index / 12).toArray()), 0.015, 0x3a3630, 3, 'open'));
}

/** 疊起來的平面圖案：以 (x, y) 為中心、朝 +Z；[多凸出來, 顏色, 外框的點（逆時針）]。 */
function picture(parts: AlleyParts, x: number, y: number, shapes: readonly (readonly [out: number, color: number, outline: readonly (readonly [number, number])[]])[]): void {
  parts.matte.push(...shapes.map(([out, color, outline]) => polygons([outline.map(([u, v]) => new Vector3(x + u, y + v, out))], color)));
}
const rect = (x0: number, x1: number, y0: number, y1: number): readonly (readonly [number, number])[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** 北面招牌背後的鐵板上掛的布旗：紅太陽、山、一台車的側影，沒有字。朝 +Z，中心在 (0, y)。 */
function banner(parts: AlleyParts, y: number): void {
  const paint = 0xd8a11a;
  picture(parts, 0, y, [
    [0, 0x1d2733, rect(-5, 5, -0.97, 0.97)],
    [0.06, 0x51626f, [[-5, -0.97], [0.4, -0.97], [-1.5, 0.23], [-2.1, 0.23]]],
    [0.08, 0xd9dcdc, [[-2.1, 0.23], [-2.42, -0.01], [-2, 0.07], [-1.8, -0.06], [-1.5, 0.06], [-1.16, 0], [-1.5, 0.23]]],
    // 車的側影：低低的車頭、溜背、小尾翼。
    [0.06, paint, [[0.6, -0.67], [4.6, -0.67], [4.6, -0.32], [4.25, -0.1], [0.75, -0.27], [0.6, -0.42]]],
    [0.08, paint, [[1.7, -0.22], [4.25, -0.12], [3.4, 0.26], [2.6, 0.26]]],
    [0.1, 0x26323d, [[1.95, -0.17], [3.75, -0.1], [3.3, 0.16], [2.65, 0.16]]],
    [0.08, paint, [[4.1, 0.06], [4.75, 0.1], [4.75, 0.18], [4.1, 0.14]]],
  ]);
  parts.matte.push(roundel(0.72, -2.3, y + 0.03, 0.03, 0xc23a2c, 20), ...[1.35, 3.95].flatMap((x) => [roundel(0.24, x, y - 0.66, 0.12, 0x101214, 14), roundel(0.14, x, y - 0.66, 0.14, 0x9aa0a4, 10)]));
}

/** 釘在木柱上的月曆：上半是夕陽下的山路，下半是一格一格的日子。朝 +Z，中心在 (0, y)。 */
function calendar(parts: AlleyParts, y: number): void {
  picture(parts, 0, y, [
    [0.02, 0xdcd6c6, rect(-0.5, 0.5, -0.78, 0.78)],
    [0.04, 0xd9824a, rect(-0.45, 0.45, 0, 0.73)],
    [0.06, 0x3a3f52, [[-0.45, 0], [0.45, 0], [0.45, 0.24], [0.16, 0.46], [-0.1, 0.3], [-0.28, 0.4], [-0.45, 0.22]]],
    [0.08, 0xd8d3c4, [[-0.3, 0.06], [0.28, 0.06], [0.28, 0.13], [0.12, 0.16], [0.04, 0.23], [-0.14, 0.23], [-0.22, 0.15], [-0.3, 0.12]]],
    [0.04, 0xa3231c, rect(-0.45, 0.45, -0.13, -0.03)],
  ]);
  const days = Array.from({ length: 31 }, (_, day) => {
    const [x, up] = [-0.39 + ((day + 2) % 7) * 0.128, y - 0.22 - Math.floor((day + 2) / 7) * 0.12];
    return [new Vector3(x, up - 0.055, 0.04), new Vector3(x + 0.05, up - 0.055, 0.04), new Vector3(x + 0.05, up, 0.04), new Vector3(x, up, 0.04)];
  });
  parts.matte.push(polygons(days, days.map((_, day) => ((day + 2) % 7 === 0 ? 0xa3231c : 0x3a3a3c))));
}

/** 海報：月夜裡一條彎來彎去的山路，兩點車尾燈。朝 +Z，中心在 (0, y)。 */
function poster(parts: AlleyParts, y: number): void {
  picture(parts, 0, y, [
    [0.02, 0xc9c3b2, rect(-0.5, 0.5, -0.8, 0.8)],
    [0.04, 0x1b2a44, rect(-0.45, 0.45, -0.75, 0.75)],
    [0.06, 0x101a28, [[-0.45, -0.75], [0.45, -0.75], [0.45, 0.1], [0.2, 0.3], [-0.05, 0.12], [-0.3, 0.38], [-0.45, 0.2]]],
    [0.08, 0x59606c, [[-0.34, -0.75], [0.1, -0.75], [0.16, -0.42], [-0.02, -0.4]]],
    [0.08, 0x59606c, [[-0.02, -0.4], [0.16, -0.42], [-0.12, -0.12], [-0.2, -0.13]]],
    [0.08, 0x59606c, [[-0.2, -0.13], [-0.12, -0.12], [0.2, 0.12], [0.16, 0.13]]],
    [0.1, 0xd2382a, rect(-0.1, -0.05, -0.62, -0.57)],
    [0.1, 0xd2382a, rect(0.01, 0.06, -0.62, -0.57)],
  ]);
  parts.matte.push(roundel(0.12, 0.22, y + 0.5, 0.06, 0xe3dcc0, 14));
}

export function tuningInside(parts: AlleyParts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const rng = createRng(0x3220);
  lift(parts, low);
  underLift(parts, low);
  // 東邊窗下一排工具車（背對走道），上面擺著罐子。
  for (const z of [2.6, 7.1, 11.6]) {
    place(parts, WEST, 26.7, z, (side) => toolChest(side, [-2.1, 2.1], 2.05, options.detail));
  }
  place(parts, EAST, 11.15, -1, (side) => {
    workbench(side, 10, low, rng);
    pegboard(side, [-3.9, 3.9], [4.35, 7.5], options.detail, rng);
    // 洞洞板的背面：從西邊的走道隔著窗子看得到。
    side.matte.push(only(block(-3.98, 3.98, 4.27, 7.58, -0.16, -0.15, 0x8a6c48), 'back'));
  });
  place(parts, EAST, 11.1, 13, (side) => {
    partsShelf(side, 8.6, low, rng);
    if (!low) {
      for (const x of [-3.1, 3]) {
        alloyWheel(side, (piece) => piece.rotateZ(Math.PI / 2).scale(0.72, 0.72, 0.72).translate(x, 6.35, 0.78), x < 0 ? 0xb8862d : 0xb9bcbd, 6, true);
      }
    }
  });
  place(parts, EAST, 11.1, 23.6, (side) => desk(side, low));
  place(parts, -2.2, 14.6, 23.8, (side) => bucketChair(side, low));
  // 北邊：引擎、吊車、空壓機、靠牆的一組鋁圈。
  place(parts, 0.35, 14.4, -22.6, (side) => engineStand(side, low));
  place(parts, 2.5, 19.6, -22, (side) => engineHoist(side, low));
  place(parts, Math.PI / 2, 25.6, -22.6, (side) => airCompressor(side, low));
  for (const [index, x] of (low ? [12.4, 14.6] : [12.4, 14.6, 16.8]).entries()) {
    alloyWheel(parts, (piece) => piece.rotateX(0.4 * index).rotateY(-Math.PI / 2).rotateX(-0.2).translate(x, 1, -26.35), 0xb8862d, 8, low);
  }
  pennants(parts, new Vector3(11, 8.8, 0.4), new Vector3(27, 8.8, 0.4), 0.5, 14);
  pennants(parts, new Vector3(11, 8.8, 26.6), new Vector3(11, 8.8, 9), 0.4, 14);
  place(parts, 0, 19, -27.34, (side) => banner(side, 7.72));
  place(parts, EAST, 11.15, -9, (side) => poster(side, 5.7));
  place(parts, EAST, 11.15, 9, (side) => calendar(side, 5.6));
  if (low) {
    return;
  }
  // 藍車：頂車架、千斤頂；地上躺著一支排氣管。
  for (const x of [FLOOR_CAR.x - 2.2, FLOOR_CAR.x + 2.2]) {
    jackStand(parts, x, FLOOR_CAR.z - 2.9, 0.8);
  }
  place(parts, Math.PI - 0.25, 21.2, 4.6, (side) => trolleyJack(side));
  place(parts, 0, 16, 24.7, (side) => exhaust(side));
  // 滴在地板上的油。
  for (const [x, z, seed] of [[19, -9.5, 1], [17.6, 13, 2], [14.5, -20, 3]] as const) {
    parts.stains.push(stain(0, 1.4, 0, 6, 1.3, 0.01, seed).rotateX(-Math.PI / 2).translate(x, 0.02, z));
  }
}
