// 倒 U 形的腳踏車架，鎖著一輛城市車（前面有鐵絲籃）。
// 單位是英尺，車架與車都沿著 x（車頭朝 +X），y = 0 是人行道的頂面。
import { Matrix4, Vector3, type BufferGeometry } from 'three';
import { arc, bent, turned } from './alleyKit';
import { createFurnitureParts, GALVANISED, oval, skin, strap, tapered, type FurnitureParts } from './furnitureShapes';
import { bar, only, rod, type Point } from './partShapes';
import { addParts, disc, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';
import { polygons, shade } from './victorianHouse';

const [RUBBER, CHROME, FRAME, BLACK] = [0x1c1d1d, 0xb4b8b6, 0x35585a, 0x222425];
const WHEEL = 1.13;
/** 車架上的點（x, y）：後軸、五通、座管頂、頭管上下、前軸。 */
const BIKE = { rear: [-1.72, WHEEL], crank: [-0.3, 0.93], seat: [-0.8, 2.6], head: [1.02, 2.8], crown: [1.16, 2.34], front: [1.7, WHEEL] } as const;
type Flat = readonly [x: number, y: number];

const at = ([x, y]: Flat, z = 0): Point => [x, y, z];
/** 細的鐵絲與輻條：三面的管子、兩端不封。 */
const wire = (from: Point, to: Point, radius: number, color: number): BufferGeometry => pipe([from, to], radius, color, 3, 'open');
const between = ([ax, ay]: Flat, [bx, by]: Flat, t: number): Flat => [ax + (bx - ax) * t, ay + (by - ay) * t];

/** 一個輪子：輪胎、輪圈、輻條、花鼓。 */
function wheel(parts: FurnitureParts, [x, y]: Flat, low: boolean): void {
  const hoop = (radius: number, thick: number, color: number, steps: number, sides: number): BufferGeometry =>
    pipe(Array.from({ length: steps }, (_, step) => [x + radius * Math.cos((step / steps) * Math.PI * 2), y + radius * Math.sin((step / steps) * Math.PI * 2), 0] as const), thick, color, sides, 'joined');
  parts.matte.push(hoop(WHEEL - 0.06, 0.06, RUBBER, low ? 13 : 24, low ? 3 : 4));
  if (!low) {
    parts.rust.push(hoop(WHEEL - 0.14, 0.035, CHROME, 24, 3), rod([x, y, -0.13], [x, y, 0.13], 0.06, 0.06, CHROME, 6));
  }
  const spokes = low ? 4 : 16;
  for (let spoke = 0; spoke < spokes; spoke += 1) {
    const angle = (spoke / spokes) * Math.PI * (low ? 1 : 2) + 0.2;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    // low 的輻條是從這邊穿到對面的一根；high 的輪流從花鼓的兩側出來。
    const [from, hub] = [low ? -(WHEEL - 0.1) : 0.05, low ? 0 : spoke % 2 === 0 ? 0.1 : -0.1];
    parts.rust.push(wire([x + cos * from, y + sin * from, hub], [x + cos * (WHEEL - 0.12), y + sin * (WHEEL - 0.12), 0], 0.009, CHROME));
  }
}

/** 擋泥板：沿著輪子外圍的一條弧，兩端是角度。 */
const fender = ([x, y]: Flat, from: number, to: number, low: boolean): BufferGeometry =>
  strap(arc(x, y, 0, WHEEL + 0.06, from, to, low ? 3 : 8).map(([px, py]) => [px, py] as const), 0.02, -0.09, 0.09, shade(FRAME, 0.9)).rotateY(Math.PI / 2);

/** 前面的鐵絲籃：上寬下窄，幾圈橫的、一排直的。 */
function basket(parts: FurnitureParts, low: boolean): void {
  const [bottom, top] = [2.62, 3.32];
  const corners = (t: number): Vector3[] => {
    const [x0, x1, half, y] = [1.36 - 0.06 * t, 2.02 + 0.16 * t, 0.4 + 0.1 * t, bottom + (top - bottom) * t];
    return [new Vector3(x0, y, -half), new Vector3(x1, y, -half), new Vector3(x1, y, half), new Vector3(x0, y, half)];
  };
  const [low4, high4] = [corners(0), corners(1)];
  const strand = (a: Vector3, b: Vector3, radius: number): void => {
    parts.matte.push(wire(a.toArray(), b.toArray(), radius, BLACK));
  };
  for (const t of low ? [0, 1] : [0, 0.5, 1]) {
    const hoop = corners(t);
    hoop.forEach((corner, index) => strand(corner, hoop[(index + 1) % 4] ?? corner, t === 1 ? 0.024 : 0.012));
  }
  low4.forEach((corner, side) => {
    const [next, up, upNext] = [low4[(side + 1) % 4] ?? corner, high4[side] ?? corner, high4[(side + 1) % 4] ?? corner];
    const count = low ? 1 : side % 2 === 0 ? 4 : 6;
    for (let index = 0; index < count; index += 1) {
      const t = index / count;
      strand(corner.clone().lerp(next, t), up.clone().lerp(upNext, t), 0.011);
    }
  });
  for (let index = 1; index < (low ? 1 : 5); index += 1) {
    const t = index / 5;
    const [a, b, c, d] = low4;
    if (a !== undefined && b !== undefined && c !== undefined && d !== undefined) {
      strand(a.clone().lerp(d, t), b.clone().lerp(c, t), 0.011);
    }
  }
}

/** 跟著龍頭轉的那一半：前輪、前叉、龍頭、把手、籃子、前燈。 */
function frontHalf(low: boolean): FurnitureParts {
  const parts = createFurnitureParts();
  const { head, crown, front } = BIKE;
  wheel(parts, front, low);
  parts.trim.push(fender(front, low ? 20 : 12, 168, low));
  for (const side of [-1, 1]) {
    const z = side * 0.17;
    parts.enamel.push(low ? wire(at(crown, z * 0.6), at(front, z), 0.04, FRAME) : tapered([at(crown, z * 0.55), [1.31, 1.85, z], [1.48, 1.4, z], at(front, z)], 0.055, 0.03, FRAME, 5, 'open'));
  }
  const stem: Flat = [head[0] - 0.09, head[1] + 0.34];
  parts.rust.push(rod(at(head), at(stem), 0.045, 0.045, CHROME, low ? 3 : 6), rod(at(stem), [stem[0] + 0.24, stem[1] + 0.06, 0], 0.04, 0.04, CHROME, low ? 3 : 6));
  // 往後彎的把手。
  const grips: Point[] = [[0.66, 3.32, -0.86], [0.98, 3.3, -0.78], [1.17, 3.2, -0.3], [1.17, 3.2, 0.3], [0.98, 3.3, 0.78], [0.66, 3.32, 0.86]];
  parts.rust.push(pipe(low ? grips : bent(grips, 0.2, 2), 0.034, CHROME, low ? 3 : 4, 'open'));
  for (const side of [-1, 1]) {
    parts.matte.push(rod([0.95, 3.302, side * 0.79], [0.64, 3.322, side * 0.866], 0.05, 0.05, RUBBER, low ? 3 : 6));
  }
  basket(parts, low);
  if (!low) {
    parts.rust.push(rod([1.95, 2.52, 0], [2.08, 2.52, 0], 0.09, 0.1, CHROME, 9), rod([1.5, 2.6, 0], [1.96, 2.53, 0], 0.02, 0.02, CHROME, 4), wire([1.42, 2.62, 0.3], [1.68, 1.2, 0.2], 0.012, CHROME), wire([1.42, 2.62, -0.3], [1.68, 1.2, -0.2], 0.012, CHROME));
    parts.enamel.push(disc(0.085, 0, 0, 0, 0xc9cdc6, 9).rotateZ(-Math.PI / 2).translate(2.084, 2.52, 0));
  }
  return parts;
}

/** 腳踏車：輪子著地、車身在 z = 0 的平面上。 */
function bicycle(low: boolean): FurnitureParts {
  const parts = createFurnitureParts();
  const { rear, crank, seat, head, crown } = BIKE;
  const sides = low ? 3 : 6;
  const tubeOf = (from: Point, to: Point, radius: number): void => {
    parts.enamel.push(pipe([from, to], radius, FRAME, sides, 'open'));
  };
  wheel(parts, rear, low);
  parts.trim.push(fender(rear, 15, low ? 160 : 190, low));
  tubeOf(at(between(head, crown, 0.25)), at(between(seat, crank, 0.06)), 0.05);
  tubeOf(at(between(head, crown, 0.85)), at(crank), 0.062);
  tubeOf(at(seat), at(crank), 0.055);
  tubeOf(at(between(crown, head, -0.1)), at(between(crown, head, 1.08)), 0.068);
  for (const z of [-0.15, 0.15]) {
    tubeOf(at(crank, z * 0.5), at(rear, z), 0.034);
    tubeOf(at(between(seat, crank, 0.05), z * 0.4), at(rear, z), 0.028);
  }
  // 座桿與坐墊：後面寬、前面窄。
  const saddle: Point = [seat[0] - 0.13, seat[1] + 0.52, 0];
  parts.rust.push(rod(at(seat), saddle, 0.043, 0.043, CHROME, low ? 3 : 6));
  const cushion = low ? ([[-0.42, 0.06, 0.27], [0.05, 0.07, 0.16], [0.5, 0.03, 0.06]] as const) : ([[-0.46, 0.03, 0.16], [-0.4, 0.075, 0.27], [-0.18, 0.085, 0.27], [0.08, 0.07, 0.13], [0.42, 0.055, 0.08], [0.5, 0.02, 0.04]] as const);
  parts.matte.push(
    skin(
      cushion.map(([dx, high, half]) => oval(0, 0, 0, high, half, 2.6, low ? 5 : 8).map((point) => new Vector3(saddle[0] + dx, saddle[1] + 0.07 + point.x + 0.05 * (dx < 0 ? -dx : 0), point.z))),
      0x3a2a20,
    ),
  );
  // 大盤、曲柄、踏板與鏈蓋。
  const [cx, cy] = crank;
  parts.trim.push(polygons([[new Vector3(cx + 0.36, cy + 0.02, 0.17), new Vector3(cx + 0.3, cy + 0.26, 0.17), new Vector3(cx, cy + 0.36, 0.17), new Vector3(rear[0] + 0.1, rear[1] + 0.17, 0.17), new Vector3(rear[0], rear[1] + 0.04, 0.17), new Vector3(cx, cy + 0.12, 0.17)]], shade(FRAME, 0.9)));
  for (const [side, dx, dy] of [[1, 0.36, -0.42], [-1, -0.36, 0.42]] as const) {
    const [px, py, z] = [cx + dx, cy + dy, side * 0.24];
    parts.rust.push(rod([cx, cy, z * 0.85], [px, py, z], 0.035, 0.028, CHROME, low ? 3 : 5));
    parts.matte.push(only(bar([px - 0.16, py, z + side * 0.2], [px + 0.16, py, z + side * 0.2], low ? 0.1 : 0.09, RUBBER), 'left', 'right', 'up', 'down', 'front', 'back'));
  }
  if (!low) {
    parts.rust.push(turned([[0.31, 0], [0.31, 0.03]], 0, 0, 0, 0x6d716f, 16).rotateX(Math.PI / 2).translate(cx, cy, 0.12), disc(0.31, 0, 0, 0, 0x7b7f7d, 16).rotateX(Math.PI / 2).translate(cx, cy, 0.15), rod([cx, cy, -0.22], [cx, cy, 0.22], 0.05, 0.05, CHROME, 6));
    // 後貨架、側腳架、紅色的反光片。
    const shelf = 2.45;
    for (const z of [-0.2, 0.2]) {
      parts.matte.push(wire([-0.95, shelf, z * 0.7], [-2.35, shelf, z], 0.018, BLACK), wire(at(rear, z * 0.9), [-1.95, shelf, z], 0.014, BLACK));
    }
    for (const x of [-1.25, -1.6, -1.95, -2.33]) {
      parts.matte.push(wire([x, shelf, -0.2], [x, shelf, 0.2], 0.014, BLACK));
    }
    parts.matte.push(rod([-0.62, 0.95, -0.1], [-0.86, 0.03, -0.42], 0.028, 0.024, BLACK, 5));
    parts.enamel.push(only(bar([-2.34, 2.39, 0], [-2.4, 2.39, 0], 0.13, 0x9c1f1a), 'front', 'back', 'left', 'right', 'up', 'down'));
  }
  // 龍頭轉一點：繞著頭管的軸。
  const axis = new Vector3(head[0] - crown[0], head[1] - crown[1], 0).normalize();
  const steer = new Matrix4().makeTranslation(crown[0], crown[1], 0).multiply(new Matrix4().makeRotationAxis(axis, 0.32)).multiply(new Matrix4().makeTranslation(-crown[0], -crown[1], 0));
  addParts(parts, frontHalf(low), (piece) => piece.applyMatrix4(steer));
  return parts;
}

export function bikeRack(parts: FurnitureParts, { detail }: BuildingOptions): void {
  const low = detail === 'low';
  // 倒 U：2 吋的鍍鋅管，兩腳焊在鎖地的圓板上。
  const [half, top, z] = [1.2, 2.95, -0.34];
  parts.rust.push(pipe(bent([[-half, 0, z], [-half, top, z], [half, top, z], [half, 0, z]], 0.62, low ? 2 : 5), 0.095, GALVANISED, low ? 5 : 9, 'open'));
  for (const x of [-half, half]) {
    parts.rust.push(turned(low ? [[0.27, 0.01], [0.1, 0.06]] : [[0.28, 0], [0.28, 0.045], [0.13, 0.05], [0.1, 0.1]], x, 0, z, shade(GALVANISED, 0.82), low ? 5 : 11));
    for (const [dx, dz] of low ? [] : ([[0.19, 0], [-0.095, 0.165], [-0.095, -0.165]] as const)) {
      parts.rust.push(turned([[0.042, 0.045], [0.005, 0.1]], x + dx, 0, z + dz, 0x6f7371, 5));
    }
  }
  // 車靠著架子歪一點，座管與架子之間一把 U 形鎖。
  addParts(parts, bicycle(low), (piece) => piece.rotateX(-0.05).translate(0, 0, 0.13));
  parts.matte.push(pipe(bent([[-1.02, 2.02, 0.2], [-1.02, 2.02, -0.52], [-1.38, 2.02, -0.52], [-1.38, 2.02, 0.2]], 0.14, low ? 1 : 2), 0.03, 0x1a1b1b, low ? 3 : 5, 'open'), rod([-0.94, 2.02, 0.2], [-1.46, 2.02, 0.2], 0.055, 0.055, 0x1f2122, low ? 3 : 6));
}
