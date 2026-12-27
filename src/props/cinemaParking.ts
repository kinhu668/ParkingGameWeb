// 電影院（cinemaHall.ts）樓下的停車場：水泥柱、頂棚底下的樑與管線、海報牆、樓梯間。用關卡的座標（英尺），y = 0 是柏油。
// 10 ft 以下的東西不能伸出碰撞盒：柱子剛好 2 × 2 ft，樓梯間的牆往後退一點，管子與欄板才放得下。
import { CircleGeometry, Color, CylinderGeometry, Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng, type Rng } from '../core/rng';
import { tinge } from './backyardHouses';
import { BRASS, BRONZE, glowSheet, GRANITE, IVORY, OXBLOOD } from './cinemaKit';
import { printed } from './cinemaSigns';
import { glowing, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import { posterArt, type MovieTitle } from './moviePosters';
import { bar, block, only, polygons, prism, shade, type Point } from './partShapes';
import { addParts, bench, bulb, createParts, DARK_STEEL, electricalBox, litterBin, louver, panel, stain, tube, type BuildingBlock, type BuildingOptions, type Parts } from './storefrontKit';
import { pipe } from './tubes';

const CONCRETE = 0xa9a294;
const YELLOW = 0xd9a516;
const SEAFOAM = 0x5f9a8b;

// ── 柱子 ─────────────────────────────────────────────────────────────────

/** 黃漆漆到多高；四個角削掉多少。 */
const GUARD_FT = 3.4;
export const CHAMFER = 0.1;
const octagon = (half: number): [number, number][] => {
  const inner = half - CHAMFER;
  return [[-inner, half], [inner, half], [half, inner], [half, -inner], [inner, -half], [-inner, -half], [-half, -inner], [-half, inner]];
};
/** 2 × 2 ft 柱子的一段，角削掉一點。 */
export const shaft = (y0: number, y1: number, color: number, out = 0): BufferGeometry => prism(octagon(1 + out), y0, y1, color);

/** 黃漆上沾到、磨掉了幾成（0–1）的顏色。 */
const worn = (mark: number, amount: number): number => new Color(YELLOW).lerp(new Color(mark), amount).getHex();

/** 保險桿刮過的一片：一束細長、兩頭尖、斷斷續續的橫線，微微往一邊斜。 */
export function scuff(rng: Rng, x0: number, x1: number, y: number, high: number, z: number, mark: number, lines: number): BufferGeometry {
  const slant = 0.05 * (rng() - 0.5);
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  for (let line = 0; line < lines; line += 1) {
    // 中間的線比較長、比較粗。
    const off = lines === 1 ? 0 : (2 * line) / (lines - 1) - 1;
    const middle = 1 - 0.55 * Math.abs(off);
    const long = (x1 - x0) * middle * (0.45 + 0.55 * rng());
    const left = x0 + (x1 - x0 - long) * rng();
    // 不到半格：同一片的線不會疊在一起閃。
    const half = (high / lines) * middle * (0.22 + 0.27 * rng());
    const at = (t: number, up: number): Vector3 => new Vector3(left + long * t, y + (off * high) / 2 + slant * long * t + up, z);
    const [thick, thin] = [0.2 + 0.3 * rng(), 0.55 + 0.3 * rng()];
    faces.push([at(0, 0), at(thick, -half), at(thin, -half * 0.8), at(1, 0), at(thin, half), at(thick, half * 0.7)]);
    colors.push(worn(mark, 0.4 + 0.5 * rng()));
  }
  return polygons(faces, colors);
}

/** 轉角碰掉的一塊漆與水泥：邊緣不整齊，跨過削角，兩邊的面各一片。 */
export function chip(rng: Rng, y: number, high: number, bites: number): BufferGeometry {
  const [inner, out] = [1 - CHAMFER, 1.02];
  const heights = Array.from({ length: bites + 1 }, (_, index) => y - high / 2 + (high * (index + (index % bites === 0 ? 0 : 0.5 * (rng() - 0.5)))) / bites);
  const faces: Vector3[][] = [[new Vector3(inner, heights[0] ?? y, out), new Vector3(out, heights[0] ?? y, inner), new Vector3(out, heights[bites] ?? y, inner), new Vector3(inner, heights[bites] ?? y, out)]];
  const colors = [shade(CONCRETE, 1.12)];
  for (const side of [0, 1]) {
    const reach = (0.1 + 0.16 * rng()) * Math.min(1, high / 0.3);
    const depths = heights.map((_, index) => (index % bites === 0 ? 0 : reach * (0.4 + 0.6 * rng())));
    const at = (index: number, back: number): Vector3 => (side === 0 ? new Vector3(inner - back, heights[index], out) : new Vector3(out, heights[index], inner - back));
    for (let bite = 0; bite < bites; bite += 1) {
      const [from, to] = [depths[bite] ?? 0, depths[bite + 1] ?? 0];
      // 頭尾收成一點：那裡是三角形。
      const face = [at(bite, 0), at(bite + 1, 0), ...(to > 0 ? [at(bite + 1, to)] : []), ...(from > 0 ? [at(bite, from)] : [])];
      faces.push(side === 0 ? face : face.reverse());
      colors.push(shade(CONCRETE, (side === 0 ? 1 : 0.86) * (0.9 + 0.2 * rng())));
    }
  }
  return polygons(faces, colors);
}

/** 一根柱子（英尺，底在 y = 0）：水泥的模板縫與鐵絲孔、黃漆、刮痕、碰掉的角、腳邊的髒。 */
export function columnGeometry(top: number, { detail }: Pick<BuildingOptions, 'detail'>): BufferGeometry {
  const low = detail === 'low';
  const rng = createRng(0xc01);
  const parts = [
    tinge(shaft(GUARD_FT, top, CONCRETE), (_x, y) => (y > top - 0.5 ? 0.86 : 1)),
    tinge(shaft(0, 0.7, YELLOW), (_x, y) => (y < 0.1 ? 0.42 : 0.94)),
    shaft(0.7, GUARD_FT, YELLOW),
    // 漆的上緣、模板縫。
    ...[GUARD_FT, ...(low ? [6.9] : [5.15, 6.9, 8.65])].map((y, index) => shaft(y - 0.015, y + 0.015, shade(index === 0 ? YELLOW : CONCRETE, 0.62), 0.004)),
  ];
  // 停車的保險桿高度最常刮到：露出水泥的、黑膠的、別人車上的白漆與紅漆。[高度, 多寬, 顏色]
  const marks = [[1.5, 0.3, 0x2a2624], [2.1, 0.22, 0xc9c4ba], [1.05, 0.26, 0x9b9588], [2.6, 0.12, 0x7a231c], [0.72, 0.12, 0x2a2624], [1.8, 0.16, 0x9b9588]] as const;
  for (let side = 0; side < 4; side += 1) {
    const turn = (side * Math.PI) / 2;
    const face: BufferGeometry[] = [];
    // 一片一層，疊到的地方才不會閃。
    for (const [layer, [y, high, mark]] of marks.filter((_, index) => (low ? index === side % 3 : index === side || rng() < 0.55)).entries()) {
      const from = -0.86 + 0.6 * rng();
      face.push(scuff(rng, from, Math.min(0.88, from + 0.7 + 0.9 * rng()), y + 0.2 * rng(), high, 1.004 + 0.0025 * layer, mark, low ? 3 : 7));
    }
    for (const y of low ? [] : [4.25, 6.05, 7.8, 9.5]) {
      face.push(...[-0.52, 0.52].map((x) => tinted(new CircleGeometry(0.045, 6).translate(x, y, 1.004), shade(CONCRETE, 0.32))));
    }
    for (let index = 0; index < (low ? 1 : 4); index += 1) {
      face.push(chip(rng, 0.4 + index * 0.75 + 0.4 * rng(), 0.12 + 0.5 * rng() ** 2, low ? 2 : 5));
    }
    parts.push(...face.map((piece) => piece.rotateY(turn)));
  }
  return mergeGeometries(parts);
}

// ── 頂棚底下 ─────────────────────────────────────────────────────────────

/** 日光燈：白鐵的燈座、往兩邊斜的反光罩、兩支燈管。最低 10 ft。 */
function tubeLight(parts: Parts, x: number, z: number, top: number, options: BuildingOptions, rng: Rng): void {
  const low = options.detail === 'low';
  const white = 0xd8d9d2;
  parts.trim.push(
    only(block(x - 4, x + 4, top - 0.2, top, z - 0.17, z + 0.17, white), 'front', 'back', 'left', 'right'),
    ...[-4.02, 3.94].map((dx) => only(block(x + dx, x + dx + 0.08, top - 0.46, top - 0.1, z - 0.36, z + 0.36, white), 'front', 'back', 'left', 'right', 'down')),
  );
  // 每一支舊得不一樣：偏綠、偏暖、偏暗。
  const age = 0.86 + 0.2 * rng();
  const tone: Rgb = options.lampsLit ? [3 * age, 3.15 * age * (0.98 + 0.05 * rng()), 2.8 * age * (0.9 + 0.14 * rng())] : [0.7, 0.71, 0.68];
  const wing = ([1, -1] as const).map((side) => {
    const [a, b] = [new Vector3(-3.94, top - 0.2, side * 0.16), new Vector3(-3.94, top - 0.36, side * 0.42)];
    const corners = [a, b, b.clone().setX(3.94), a.clone().setX(3.94)];
    return side > 0 ? corners.reverse() : corners;
  });
  const reflector = glowing(polygons(wing, 0xffffff), options.lampsLit ? [1.15 * age, 1.18 * age, 1.08 * age] : [0.5, 0.5, 0.47]);
  parts.inside.push(reflector.translate(x, 0, z));
  parts.trim.push(polygons(wing.map((face) => [...face].reverse().map((point) => point.clone().add(new Vector3(x, 0.01, z)))), white));
  for (const side of [-0.13, 0.13]) {
    const glass = new CylinderGeometry(0.065, 0.065, 7.8, low ? 4 : 8, 1, true).rotateZ(Math.PI / 2).translate(x, top - 0.3, z + side);
    parts.inside.push(glowing(tinted(glass, 0xffffff), tone));
  }
}

export interface Ceiling {
  /** 樓板的範圍與高度。 */
  readonly slab: Pick<BuildingBlock, 'x0' | 'x1' | 'back' | 'front'> & { readonly y: number };
  readonly tubes: readonly { readonly x: number; readonly z: number }[];
  readonly columnRows: readonly number[];
}

/** 樓板底面、沿著柱子的兩道樑、日光燈、電管、紅色的消防灑水管。全部在 10 ft 以上。 */
export function ceiling(parts: Parts, { slab: { x0, x1, back, front, y }, tubes, columnRows }: Ceiling, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const rng = createRng(0x7b);
  const slab = 0xc4beb2;
  // 一塊一塊的模板，深淺差一點。
  const [columns, rows] = low ? [12, 3] : [25, 7];
  const [wide, deep] = [(x1 - x0) / columns, (front - back) / rows];
  const boards: Vector3[][] = [];
  const tones: number[] = [];
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      const [a, b, c, d] = [x0 + column * wide, x0 + (column + 1) * wide, back + row * deep, back + (row + 1) * deep];
      boards.push([new Vector3(a, y, c), new Vector3(b, y, c), new Vector3(b, y, d), new Vector3(a, y, d)]);
      tones.push(shade(slab, 0.9 + 0.12 * rng()));
    }
  }
  parts.stone.push(polygons(boards, tones));
  for (let column = 1; !low && column < columns; column += 1) {
    const x = x0 + column * wide;
    parts.stone.push(only(block(x - 0.02, x + 0.02, y - 0.012, y, back, front, shade(slab, 0.6)), 'down'));
  }
  for (const z of columnRows) {
    // 東端縮進柱子裡一點，不跟柱面齊平。
    parts.stone.push(only(block(x0, x1 - 0.05, y - 0.46, y, z - 0.85, z + 0.85, shade(slab, 0.94)), 'front', 'back', 'down', 'left', 'right'));
    for (let x = x0 + 8; !low && x < x1; x += 8) {
      parts.stone.push(only(block(x - 0.018, x + 0.018, y - 0.47, y - 0.46, z - 0.85, z + 0.85, shade(slab, 0.55)), 'down'));
    }
  }
  for (const { x, z } of tubes) {
    tubeLight(parts, x, z, y, options, rng);
  }
  const run = (from: Point, to: Point, radius: number, color: number): void => {
    parts.metal.push(pipe([from, to], radius, color, low ? 4 : 7, 'open'));
  };
  const zinc = 0x8f9490;
  const red = 0x9c241c;
  // 灑水：一根主管、往北的支管與黃銅的灑水頭。
  run([x0, y - 0.22, -20.6], [x1, y - 0.22, -20.6], 0.11, red);
  for (let x = x0 + 5; x < x1; x += 11.6) {
    run([x, y - 0.16, -20.6], [x, y - 0.16, -30.6], 0.06, red);
    for (const z of [-20.6, -27.6]) {
      parts.metal.push(tube(0.035, 0.035, 0.2, x, y - 0.42, z, 0xa8893f, 5), tube(0.1, 0.1, 0.02, x, y - 0.46, z, 0xc7a552, low ? 5 : 8));
    }
    if (!low) {
      parts.metal.push(tube(0.15, 0.15, 0.16, x, y - 0.3, -20.6, shade(red, 0.8), 8));
    }
  }
  // 電管：一條沿著中間那排燈，接線盒分到每一盞。
  run([x0, y - 0.07, -25.1], [x1, y - 0.07, -25.1], 0.045, zinc);
  run([x0, y - 0.07, -13.75], [x1, y - 0.07, -13.75], 0.045, zinc);
  for (const { x, z } of low ? [] : tubes) {
    const main = z < -30 ? undefined : z < -20 ? -25.1 : -13.75;
    if (main !== undefined) {
      run([x + 2.6, y - 0.07, main], [x + 2.6, y - 0.07, z], 0.035, zinc);
      parts.metal.push(only(block(x + 2.45, x + 2.75, y - 0.2, y, main - 0.15, main + 0.15, zinc), 'front', 'back', 'left', 'right', 'down'));
    }
  }
  // 樓上洗手間的排水管。
  for (const x of [-34, 24.5]) {
    run([x, y - 0.29, back], [x, y - 0.24, -17.4], 0.16, 0x4b4e4c);
    for (const z of low ? [] : [-37, -29, -22]) {
      run([x, y - 0.27, z - 0.07], [x, y - 0.27, z + 0.07], 0.2, 0x3c3f3d);
    }
  }
}

// ── 海報牆 ───────────────────────────────────────────────────────────────

/** 海報的燈箱：古銅色的框、一圈亮的內緣、背光的海報；底邊中點在 (x, y)，牆面在 z = 0。 */
export function posterCase(parts: Parts, x: number, y: number, title: MovieTitle, options: BuildingOptions): void {
  const [half, high, deep, bar4] = [2, 5.4, 0.34, 0.17];
  const sides = ['front', 'left', 'right', 'up', 'down'] as const;
  parts.trim.push(
    only(block(x - half - bar4, x + half + bar4, y + high, y + high + bar4 + 0.05, 0, deep + 0.05, BRONZE), ...sides),
    only(block(x - half - bar4, x + half + bar4, y - bar4, y, 0, deep, BRONZE), ...sides),
    only(block(x - half - bar4, x - half, y, y + high, 0, deep, BRONZE), 'front', 'left', 'right'),
    only(block(x + half, x + half + bar4, y, y + high, 0, deep, BRONZE), 'front', 'left', 'right'),
  );
  // 拋光的內緣，中間一把鎖。
  for (const [a, b, c, d] of [[-half, half, high - 0.06, high], [-half, half, 0, 0.06], [-half, 0.06 - half, 0, high], [half - 0.06, half, 0, high]] as const) {
    parts.trim.push(only(block(x + a, x + b, y + c, y + d, 0, deep + 0.03, BRASS), ...sides));
  }
  parts.inside.push(posterArt(title, 2 * half - 0.12, high - 0.12, 0.13, 1.05, options).translate(x, y + 0.06, deep - 0.16));
}

/** 牆面的磁磚：黑的踢腳、一塊一塊的海沫綠、黑白的收邊。牆面在 z = 0。 */
function tiles(parts: Parts, x0: number, x1: number, y0: number, options: BuildingOptions, rng: Rng): void {
  const low = options.detail === 'low';
  const [size, rows] = low ? [1.2, 2] : [0.6, 4];
  const columns = Math.round((x1 - x0) / size);
  const wide = (x1 - x0) / columns;
  const tall = 2.3 / rows;
  parts.enamel.push(panel(x0, x1, y0, y0 + 0.45, 0.05, GRANITE), panel(x0, x1, y0 + 2.79, y0 + 2.95, 0.06, GRANITE));
  parts.matte.push(panel(x0, x1, y0 + 0.4, y0 + 2.8, 0.02, 0x3d4a45));
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      const [a, b, c, d] = [x0 + column * wide + 0.012, x0 + (column + 1) * wide - 0.012, y0 + 0.47 + row * tall, y0 + 0.45 + (row + 1) * tall];
      // 每一塊歪一點點，反光才會碎。
      const [near, far] = [0.045 + 0.008 * rng(), 0.045 + 0.008 * rng()];
      faces.push([new Vector3(a, c, near), new Vector3(b, c, far), new Vector3(b, d, near), new Vector3(a, d, far)]);
      colors.push(shade(SEAFOAM, (0.86 + 0.22 * rng()) * (row === 0 ? 0.86 : 1)));
    }
  }
  parts.enamel.push(polygons(faces, colors));
}

/** 鐵門：門框、門扇、一條推桿、上方亮著的出口燈。底在 (x, y)，牆面在 z = 0。 */
function exitDoor(parts: Parts, x: number, y: number, exit: string, options: BuildingOptions): void {
  const [half, high] = [1.6, 7];
  const paint = 0x4f2a22;
  const sides = ['front', 'left', 'right', 'up', 'down'] as const;
  parts.trim.push(
    only(block(x - half - 0.2, x + half + 0.2, y, y + high + 0.2, 0, 0.1, shade(paint, 0.7)), ...sides),
    only(block(x - half, x + half, y + 0.03, y + high, 0.1, 0.16, paint), ...sides),
    only(block(x - half + 0.25, x + half - 0.25, y + 0.15, y + 0.95, 0.16, 0.18, 0x8d8f8a), ...sides),
    only(block(x - half + 0.2, x + half - 0.2, y + 3.2, y + 3.42, 0.24, 0.36, 0xa9aca8), ...sides),
    ...[-1, 1].map((side) => only(block(x + side * (half - 0.32) - 0.1, x + side * (half - 0.32) + 0.1, y + 3.1, y + 3.52, 0.16, 0.36, 0x7f827f), ...sides)),
    only(block(x - half + 0.3, x - half + 1, y + 6.55, y + 6.8, 0.16, 0.36, 0x7f827f), ...sides),
  );
  // 出口燈：黑殼、綠字。
  parts.trim.push(only(block(x - 0.72, x + 0.72, y + high + 0.45, y + high + 1.25, 0, 0.22, 0x1b1c1c), ...sides));
  parts.inside.push(
    glowing(panel(x - 0.64, x + 0.64, y + high + 0.52, y + high + 1.18, 0.23, 0), options.lampsLit ? [0.02, 0.09, 0.05] : [0.04, 0.05, 0.045]),
    glowing(printed(exit, x, y + high + 0.6, 0.24, 0.5, 0xffffff, options), options.lampsLit ? [0.35, 2.4, 1.1] : [0.3, 0.42, 0.36]),
  );
}

export interface PosterWall {
  readonly x0: number;
  readonly x1: number;
  /** 牆面、走道的高度、牆頂。 */
  readonly z: number;
  readonly floor: number;
  readonly top: number;
  readonly cases: readonly { readonly x: number; readonly title: MovieTitle }[];
  readonly doorX: number;
  readonly exit: string;
}

/** 有頂的走道後面那一面牆：下半是磁磚，上半是米白的灰泥，三道酒紅的橫線；海報燈箱，中間是消防箱、長椅、垃圾桶。 */
export function posterWall(parts: Parts, { x0, x1, z, floor, top, cases, doorX, exit }: PosterWall, options: BuildingOptions): void {
  const wall = createParts();
  const rng = createRng(0x31a);
  const low = options.detail === 'low';
  const cream = 0xd8cbab;
  const plaster = panel(x0, x1, 0, top, 0, cream);
  wall.stucco.push(plaster);
  const doorEdge = [doorX - 1.8, doorX + 1.8] as const;
  tiles(wall, x0, doorEdge[0], floor, options, rng);
  tiles(wall, doorEdge[1], x1, floor, options, rng);
  for (const y of [9.25, 9.5, 9.75]) {
    wall.trim.push(only(block(x0, x1, y, y + 0.1, 0, 0.07, OXBLOOD), 'front', 'up', 'down'));
  }
  exitDoor(wall, doorX, floor, exit, options);
  for (const { x, title } of cases) {
    posterCase(wall, x, 3, title, options);
  }
  // 燈箱之間：兩側收圓的壁柱。
  for (const [index, { x }] of cases.entries()) {
    const middle = x + ((cases[index + 1]?.x ?? x + 10.4) - x) / 2;
    if (index + 1 < cases.length) {
      for (const dx of low ? [0] : [-0.32, 0, 0.32]) {
        wall.trim.push(tinted(new CylinderGeometry(0.15, 0.15, 5.75, low ? 3 : 6, 1, true, -Math.PI / 2, Math.PI).translate(middle + dx, 6.35, 0), IVORY));
      }
    }
  }
  const sides = ['front', 'left', 'right', 'up', 'down'] as const;
  // 消防箱：紅框、暗的玻璃、裡面的滅火器。
  const boxX = 7.4;
  wall.trim.push(only(block(boxX - 0.6, boxX + 0.6, 3.9, 6, 0, 0.3, 0xa0201a), ...sides));
  wall.enamel.push(panel(boxX - 0.46, boxX + 0.46, 4.05, 5.85, 0.31, 0x1a1412));
  wall.trim.push(tube(0.2, 0.2, 1.05, boxX, 4.2, 0.2, 0xc42a20, low ? 5 : 10), tube(0.05, 0.12, 0.16, boxX, 5.25, 0.2, 0x202122, 6));
  electricalBox(wall, 27.6, 3.6, 0, 9.2);
  louver(wall, -38.1, 7.1, 0, 1.7, 1.3, 0xb8ad92, options.detail);
  // 垃圾桶與長椅站在走道上。
  const onWalk = createParts();
  litterBin(onWalk, -26.2, 1.6, options.detail);
  litterBin(onWalk, 15.4, 1.6, options.detail);
  bench(onWalk, -15.6);
  bench(onWalk, 5.4);
  addParts(wall, onWalk, (piece) => piece.translate(0, floor, 0));
  wall.stains.push(
    ...[-46.8, -26, 15.6, 26].map((x, index) => stain(x, 2.2, 9.2, 3, 2.6, 0, 300 + index)),
    ...[-36, -5, 20, 34].map((x, index) => stain(x, 3, floor + 0.6, 4, 0.5, 0.06, 340 + index)),
  );
  addParts(parts, wall, (piece) => piece.translate(0, 0, z));
}

// ── 樓梯間 ───────────────────────────────────────────────────────────────

/** 樓梯間的窗：玻璃磚後面亮著燈，看得到樓梯斜斜的影子。 */
function stairWindow(parts: Parts, x0: number, x1: number, y0: number, y1: number, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const size = low ? 1.1 : 0.55;
  const [columns, rows] = [Math.round((x1 - x0) / size), Math.round((y1 - y0) / size)];
  const [wide, tall] = [(x1 - x0) / columns, (y1 - y0) / rows];
  const rng = createRng(0x9d);
  const power = options.lampsLit ? 1 : 0.35;
  parts.inside.push(glowing(panel(x0, x1, y0, y1, 0.02, 0), [0.2 * power, 0.16 * power, 0.1 * power]));
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      const [u, v] = [(column + 0.5) / columns, (row + 0.5) / rows];
      // 梯段從左下往右上，下面是暗的；燈在右上角。
      const climb = v - (0.1 + 0.62 * u);
      const stair = Math.abs(climb) < 0.09 ? 0.22 : climb < 0 ? 0.55 : 1;
      const lamp = 0.65 + 0.9 * Math.max(0, 1 - Math.hypot(u - 0.72, (v - 0.86) * 1.2) * 1.8);
      const tone = power * stair * lamp * (0.88 + 0.24 * rng());
      const [a, b] = [x0 + column * wide + 0.03, y0 + row * tall + 0.03];
      parts.inside.push(glowSheet(a, a + wide - 0.06, b, b + tall - 0.06, 0.06, low ? 1 : 2, low ? 1 : 2, (s, t): Rgb => {
        const bulge = low ? 1 : s === 0.5 && t === 0.5 ? 1.12 : 0.86;
        return [1.5 * tone * bulge, 1.12 * tone * bulge, 0.62 * tone * bulge];
      }));
    }
  }
  for (const [a, b, c, d] of [[x0 - 0.3, x1 + 0.3, y0 - 0.3, y0], [x0 - 0.3, x1 + 0.3, y1, y1 + 0.3], [x0 - 0.3, x0, y0, y1], [x1, x1 + 0.3, y0, y1]] as const) {
    parts.trim.push(only(block(a, b, c, d, 0, 0.28, IVORY), 'front', 'left', 'right', 'up', 'down'));
  }
}

/** 牆上的圓壁燈：底座、玻璃罩、外面三道圈。 */
function bulkhead(parts: Parts, x: number, y: number, options: BuildingOptions): void {
  const sides = options.detail === 'low' ? 6 : 12;
  parts.trim.push(tinted(new CylinderGeometry(0.42, 0.46, 0.14, sides).rotateX(Math.PI / 2).translate(x, y, 0.07), DARK_STEEL));
  parts.inside.push(glowing(tinted(new CylinderGeometry(0.2, 0.34, 0.26, sides).rotateX(Math.PI / 2).translate(x, y, 0.26), 0xffffff), options.lampsLit ? [3.4, 2.5, 1.3] : [0.55, 0.53, 0.47]));
  parts.trim.push(only(block(x - 0.5, x + 0.5, y + 0.36, y + 0.44, 0, 0.5, DARK_STEEL), 'front', 'left', 'right', 'up', 'down'));
}

export interface StairTower {
  readonly box: BuildingBlock;
  readonly door: number;
  readonly lamp: number;
  readonly window: readonly [number, number];
  readonly floor: number;
  readonly exit: string;
}

/** 樓梯間：南面是門、壁燈與玻璃磚窗；東面貼著最後一格車格，下半漆黃、有擦撞的痕跡與一條橡膠護條。 */
export function stairTower(parts: Parts, { box: { x0, x1, back, front, top }, door, lamp, window, floor, exit }: StairTower, options: BuildingOptions): void {
  const rng = createRng(0x57a);
  const cream = 0xcfc09c;
  const low = options.detail === 'low';
  const south = createParts();
  south.stucco.push(panel(x0, x1, 0, top, 0, cream));
  south.stone.push(only(block(x0, door - 1.8, 0, 1.35, 0, 0.1, 0x6d675c), 'front', 'up', 'right'), only(block(door + 1.8, x1, 0, 1.35, 0, 0.1, 0x6d675c), 'front', 'up', 'left', 'right'));
  for (const y of [9.25, 9.5, 9.75]) {
    south.trim.push(only(block(x0, x1, y, y + 0.1, 0, 0.07, OXBLOOD), 'front', 'up', 'down'));
  }
  exitDoor(south, door, floor, exit, options);
  stairWindow(south, window[0], window[1], 2.6, 8.7, options);
  bulkhead(south, lamp, 7.4, options);
  electricalBox(south, x0 + 2.3, 2.6, 0, 9.2);
  south.stains.push(stain((window[0] + window[1]) / 2, window[1] - window[0], 2.3, 5, 1.3, 0, 511), stain(door - 0.4, 1.6, 9.2, 3, 1.4, 0, 512));
  addParts(parts, south, (piece) => piece.translate(0, 0, front));

  // 東面：朝 +Z 做好，z 往左右；轉過去之後左邊是南。
  const east = createParts();
  const [left, right] = [-front, -back];
  east.stone.push(tinge(panel(left, right, 0, GUARD_FT, 0, YELLOW), (_x, y) => (y < 0.1 ? 0.45 : 0.95)));
  east.stucco.push(panel(left, right, GUARD_FT, top, 0, cream));
  east.matte.push(only(block(left + 0.4, right - 8, 1.75, 2.2, 0, 0.2, 0x191919), 'front', 'up', 'down', 'left', 'right'));
  for (let x = left + 1.4; x < right - 8; x += 3) {
    east.metal.push(tinted(new CircleGeometry(0.07, 6).translate(x, 1.97, 0.205), 0x8c8f8c));
  }
  for (let index = 0; index < (low ? 4 : 13); index += 1) {
    const from = left + 0.5 + 11 * rng();
    const y = index % 3 === 0 ? 0.8 + 0.7 * rng() : 2.4 + 0.7 * rng();
    east.stone.push(scuff(rng, from, from + 0.9 + 2.4 * rng(), y, 0.1 + 0.24 * rng(), 0.01 + 0.0025 * index, [0x9b9588, 0x2a2624, 0xc9c4ba, 0x7a231c][index % 4] ?? CONCRETE, low ? 3 : 7));
  }
  east.trim.push(panel(left, right, GUARD_FT - 0.03, GUARD_FT + 0.03, 0.01, shade(YELLOW, 0.6)));
  // 沿著牆往上的電管與開關盒。
  east.metal.push(
    only(block(left + 1.9, left + 2.02, 3.9, top, 0, 0.12, 0x8f9490), 'front', 'left', 'right'),
    only(block(left + 1.72, left + 2.2, 3.5, 4.2, 0, 0.2, 0x8f9490), 'front', 'left', 'right', 'up', 'down'),
  );
  east.stains.push(stain(left + 7, 3, 9.8, 4, 3, 0, 521), stain(left + 13, 2, 9.8, 3, 2, 0, 522));
  addParts(parts, east, (piece) => piece.rotateY(Math.PI / 2).translate(x1, 0, 0));

  // 西面與後面的花圃相連：只有灰泥與踢腳。
  parts.stucco.push(only(block(x0, x0 + 1, 0, top, back, front, cream), 'left'));
  parts.stone.push(only(block(x0 - 0.1, x0 + 1, 0, 1.35, back, front, 0x6d675c), 'left', 'up', 'front'));
}

/** 牆面上的一盞小燈與它的長桿（影廳外牆的洗牆燈用）。 */
export function armLamp(parts: Parts, x: number, y: number, z: number, reach: number, options: BuildingOptions): void {
  const low = options.detail === 'low';
  parts.trim.push(
    only(bar([x, y, z], [x, y + 0.12, z + reach], 0.1, DARK_STEEL), 'left', 'right', 'up', 'down'),
    only(block(x - 0.2, x + 0.2, y - 0.2, y + 0.2, z, z + 0.08, DARK_STEEL), 'front', 'left', 'right', 'up', 'down'),
    tube(0.16, 0.42, 0.42, x, y - 0.16, z + reach, DARK_STEEL, low ? 6 : 10),
  );
  parts.inside.push(bulb(0.34, x, y - 0.15, z + reach, low ? 6 : 10, options.lampsLit));
}
