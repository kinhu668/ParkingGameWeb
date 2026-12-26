// 1-3 先出來的美式餐館：1950 年代的流線型不鏽鋼餐館，後面是加蓋的廚房，左邊一塊露台。玻璃後面的店內在 dinerInterior.ts。
// 單位是英尺，最後整組換成公尺。本地座標：正面的外緣是 z = 0、朝 +Z（停車場）；x 往看的人的右手邊，原點在餐館的中點；
// y = 0 是店前走道的頂面。牆退在 z = 0 後面約 2 ft，門口的玻璃小間往前凸到 z = 0。
// 前面兩個角是圓的：牆上的東西都用「沿著牆的位置 s」來擺，正面的中點是 0、往右為正，過了圓角接著往後走。
import { BufferAttribute, BufferGeometry, CircleGeometry, CylinderGeometry, SphereGeometry, Vector3, type Group } from 'three';
import { createRng, type Rng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { VehicleDetail } from '../render/quality';
import { dinerInterior } from './dinerInterior';
import { glowing, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import { bar, block, cylinder, only, type Point } from './partShapes';
import { lettering } from './signLetters';
import {
  airConditioner,
  assembleBuilding,
  bench,
  createParts,
  DARK_STEEL,
  disc,
  downspout,
  electricalBox,
  gooseneck,
  louver,
  MEMBRANE,
  newspaperBox,
  panel,
  pottedShrub,
  roofVent,
  shell,
  stain,
  tube,
  type BuildingOptions,
  type Parts,
} from './storefrontKit';
import { polygons, shade, shrub } from './victorianHouse';

const STEEL = 0xd2d5d6;
const RED = 0x8e1115;
const CREAM = 0xe6dcc4;
const TURQUOISE = 0x2b8d88;

// ── 牆的平面圖與沿著它拉出來的剖面 ───────────────────────────────────────

/** 正面在 front、半寬 half，兩個前角是 radius 的圓弧，兩側往後。 */
interface Outline {
  readonly middle: number;
  readonly half: number;
  readonly front: number;
  readonly radius: number;
}

/** 餐車的牆面，與門口往前凸的玻璃小間。 */
const BODY: Outline = { middle: 0, half: 35.4, front: -1.9, radius: 5 };
const PORCH: Outline = { middle: -9, half: 4.6, front: -0.25, radius: 1.5 };
/** 圓角從 s = CORNER 到 SIDE，不鏽鋼到 CAR_END（z = CAR_BACK）為止，再過去是廚房。 */
const CORNER = 30.4;
const SIDE = CORNER + 2.5 * Math.PI;
const CAR_BACK = -26;
const CAR_END = SIDE + 19.1;
/** 窗台、窗頂、女兒牆的頂、屋頂。 */
const SILL = 2.7;
const HEAD = 8;
const TOP = 16.2;
const DECK = 13.4;
/** 窗頂上那一排菱形鋼板的上緣。 */
const QUILT = 9.36;

interface Station {
  readonly x: number;
  readonly z: number;
  /** 朝外的方向。 */
  readonly nx: number;
  readonly nz: number;
}

function stationAt({ middle, half, front, radius }: Outline, s: number): Station {
  const side = s < 0 ? -1 : 1;
  const past = Math.abs(s) - (half - radius);
  const angle = Math.min(Math.max(past / radius, 0), Math.PI / 2);
  const [nx, nz] = [side * Math.sin(angle), Math.cos(angle)];
  return {
    x: middle + side * Math.min(Math.abs(s), half - radius) + nx * radius,
    z: front + (nz - 1) * radius - Math.max(0, past - (radius * Math.PI) / 2),
    nx,
    nz,
  };
}

/** 剖面的一段：每一點是離牆多遠、高度、法線（朝外、朝上），從下往上排；段與段之間是稜線。 */
type Strip = readonly (readonly [out: number, y: number, normalOut: number, normalY: number])[];

const flat = (out0: number, y0: number, out1: number, y1: number): Strip => {
  const length = Math.hypot(out1 - out0, y1 - y0);
  const [normalOut, normalY] = [(y1 - y0) / length, (out0 - out1) / length];
  return [[out0, y0, normalOut, normalY], [out1, y1, normalOut, normalY]];
};

/** 圓弧：角度 0 朝外、90 朝上。 */
const arc = (out: number, y: number, radius: number, from: number, to: number, steps: number): Strip =>
  Array.from({ length: steps + 1 }, (_, index) => {
    const angle = ((from + ((to - from) * index) / steps) * Math.PI) / 180;
    return [out + radius * Math.cos(angle), y + radius * Math.sin(angle), Math.cos(angle), Math.sin(angle)] as const;
  });

/** 一排橫的圓棱。 */
function flutes(y0: number, y1: number, count: number, detail: VehicleDetail): Strip[] {
  const rows = detail === 'low' ? Math.ceil(count / 2) : count;
  const half = (y1 - y0) / rows / 2;
  const radius = half / Math.sin(Math.PI / 3);
  return Array.from({ length: rows }, (_, row) => arc(-radius / 2, y0 + (2 * row + 1) * half, radius, -60, 60, detail === 'low' ? 2 : 3));
}

/** 用頂點、法線與三角形組成網格；這些零件都不貼圖，貼圖座標是 0。 */
function meshOf(positions: readonly number[], normals: readonly number[], indices: number[], color: number): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.setIndex(indices);
  return tinted(geometry, color);
}

/** 牆面上 s、離牆 out 的一點。 */
function pointOn(outline: Outline, s: number, y: number, out: number): Vector3 {
  const { x, z, nx, nz } = stationAt(outline, s);
  return new Vector3(x + nx * out, y, z + nz * out);
}

/** 剖面沿著牆從 s0 拉到 s1；圓角上法線是連續的，鋼板才映得出彎的天空。 */
function sweep(outline: Outline, s0: number, s1: number, strips: readonly Strip[], color: number, detail: VehicleDetail): BufferGeometry {
  const bends = detail === 'low' ? 3 : 9;
  const start = outline.half - outline.radius;
  const curve = Array.from({ length: bends + 1 }, (_, index) => start + (outline.radius * Math.PI * index) / (2 * bends));
  const between = [...curve.map((s) => -s).reverse(), ...curve].filter((s) => s > s0 + 0.01 && s < s1 - 0.01);
  const stations = [s0, ...between, s1].map((s) => stationAt(outline, s));
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (const strip of strips) {
    const first = positions.length / 3;
    for (const { x, z, nx, nz } of stations) {
      for (const [out, y, normalOut, normalY] of strip) {
        positions.push(x + nx * out, y, z + nz * out);
        normals.push(nx * normalOut, normalY, nz * normalOut);
      }
    }
    for (let column = 0; column + 1 < stations.length; column += 1) {
      for (let row = 0; row + 1 < strip.length; row += 1) {
        const corner = first + column * strip.length + row;
        const next = corner + strip.length;
        indices.push(corner, next, next + 1, corner, next + 1, corner + 1);
      }
    }
  }
  return meshOf(positions, normals, indices, color);
}

/** 朝 +Z 做好的零件（原點在牆面上）搬到牆上 s 的位置。 */
function mount(outline: Outline, s: number, geometry: BufferGeometry): BufferGeometry {
  const { x, z, nx, nz } = stationAt(outline, s);
  return geometry.rotateY(Math.atan2(nx, nz)).translate(x, 0, z);
}

function mountAll(parts: Parts, unit: Parts, s: number): void {
  for (const kind of Object.keys(unit) as (keyof Parts)[]) {
    parts[kind].push(...unit[kind].map((geometry) => mount(BODY, s, geometry)));
  }
}

/** 菱形壓花的鋼板：每個菱形像小枕頭一樣微微鼓起，法線從中間往四個角慢慢歪出去，反光是軟的，菱形的邊才是一條線。 */
function quilted(x0: number, x1: number, y0: number, y1: number, z: number, columns: number, color: number): BufferGeometry {
  const wide = (x1 - x0) / columns;
  const middle = (y0 + y1) / 2;
  const positions: number[] = [];
  const normals: number[] = [];
  for (let column = 0; column < columns; column += 1) {
    const [a, m, b] = [0, 0.5, 1].map((t) => x0 + (column + t) * wide) as [number, number, number];
    // 每一片三角形：菱形的中心，再兩個角；上下兩排是切成一半的菱形，中心在板子的邊上。
    for (const [center, ...corners] of [
      [[m, middle], [a, middle], [m, y0]], [[m, middle], [m, y0], [b, middle]], [[m, middle], [b, middle], [m, y1]], [[m, middle], [m, y1], [a, middle]],
      [[a, y0], [m, y0], [a, middle]], [[b, y0], [b, middle], [m, y0]], [[b, y1], [m, y1], [b, middle]], [[a, y1], [a, middle], [m, y1]],
    ] as const) {
      positions.push(center[0], center[1], z + 0.03);
      normals.push(0, 0, 1);
      for (const [x, y] of corners) {
        const tilt = new Vector3(x - center[0], y - center[1], 0).setLength(0.2).setZ(1).normalize();
        positions.push(x, y, z);
        normals.push(tilt.x, tilt.y, tilt.z);
      }
    }
  }
  return meshOf(positions, normals, Array.from({ length: positions.length / 3 }, (_, index) => index), color);
}

/** 玻璃：法線越往下越朝地面，映到的是暗的柏油而不是亮的天空，店裡才看得清楚。 */
function pane(x0: number, x1: number, y0: number, y1: number, z: number): BufferGeometry {
  const geometry = panel(x0, x1, y0, y1, z, 0xffffff);
  const [positions, normals] = [geometry.getAttribute('position'), geometry.getAttribute('normal')];
  for (let index = 0; index < positions.count; index += 1) {
    const tilt = positions.getY(index) > y0 ? 0.05 : 0.17;
    normals.setXYZ(index, 0, -Math.sin(tilt), Math.cos(tilt));
  }
  return geometry;
}

/** 直的半圓棱，朝 +Z。 */
function reed(x: number, y0: number, y1: number, z: number, radius: number, color: number, detail: VehicleDetail): BufferGeometry {
  const half = new CylinderGeometry(radius, radius, y1 - y0, detail === 'low' ? 3 : 6, 1, true, -Math.PI / 2, Math.PI);
  return tinted(half.translate(x, (y0 + y1) / 2, z), color);
}

/** 順著一串點走的細圓管（每一段都不能正對 Z）：霓虹管、門把。 */
function pipe(points: readonly Vector3[], closed: boolean, radius: number, color: number, sides: number): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const count = points.length;
  const pointAt = (index: number): Vector3 => points[closed ? (index + count) % count : Math.min(Math.max(index, 0), count - 1)] ?? new Vector3();
  for (let index = 0; index < count; index += 1) {
    const along = pointAt(index + 1).clone().sub(pointAt(index - 1)).normalize();
    const across = new Vector3(-along.y, along.x, 0).normalize();
    const out = along.clone().cross(across);
    for (let side = 0; side < sides; side += 1) {
      const angle = (side / sides) * Math.PI * 2;
      const normal = across.clone().multiplyScalar(Math.cos(angle)).addScaledVector(out, Math.sin(angle));
      const { x, y, z } = pointAt(index);
      positions.push(x + normal.x * radius, y + normal.y * radius, z + normal.z * radius);
      normals.push(normal.x, normal.y, normal.z);
    }
  }
  for (let index = 0; index < (closed ? count : count - 1); index += 1) {
    const [a, b] = [index * sides, ((index + 1) % count) * sides];
    for (let side = 0; side < sides; side += 1) {
      const next = (side + 1) % sides;
      indices.push(a + side, a + next, b + next, a + side, b + next, b + side);
    }
  }
  return meshOf(positions, normals, indices, color);
}

// ── 燈 ───────────────────────────────────────────────────────────────────

/** 亮著的顏色比 1 亮很多才會泛光。 */
const NEON = {
  red: [15, 1, 0.35],
  turquoise: [0.2, 5.4, 4.4],
  white: [5.8, 4.1, 2],
} as const satisfies Record<string, Rgb>;
type NeonColor = keyof typeof NEON;

/** 沒亮的霓虹管是灰白的玻璃；低細節的畫質沒有泛光，太亮只會變成白的，調暗才看得出顏色。 */
function neon(color: NeonColor, lampsLit: boolean, detail: VehicleDetail): Rgb {
  const [red, green, blue] = NEON[color];
  const power = detail === 'low' ? 0.45 : 1;
  return lampsLit ? [red * power, green * power, blue * power] : [0.6, 0.58, 0.55];
}

const bulbLight = (lampsLit: boolean): Rgb => (lampsLit ? [5, 3.5, 1.8] : [0.62, 0.59, 0.52]);

// ── 餐車的牆 ─────────────────────────────────────────────────────────────

/** 窗的位置：兩端的 s 與分成幾片；後面不是客席的那幾扇拉著百葉窗。 */
const BAYS = [
  { s0: -56.4, s1: -50, lites: 2, blinds: true },
  { s0: -44.4, s1: -39.4, lites: 1, blinds: false },
  { s0: -29.35, s1: -14.65, lites: 3, blinds: false },
  { s0: -3.35, s1: 6.85, lites: 2, blinds: false },
  { s0: 7.9, s1: 18.1, lites: 2, blinds: false },
  { s0: 19.15, s1: 29.35, lites: 2, blinds: false },
  { s0: 39.4, s1: 44.6, lites: 1, blinds: false },
  { s0: 45.8, s1: 50.4, lites: 1, blinds: true },
  { s0: 51.6, s1: 56.2, lites: 1, blinds: true },
] as const;
/** 窗與窗、窗與門之間的柱子。 */
const PIERS = [
  [-CAR_END, -56.4], [-50, -48.8], [-45.6, -44.4], [-39.4, -SIDE], [-CORNER, -29.35], [-14.65, -13.6], [-4.4, -3.35],
  [6.85, 7.9], [18.1, 19.15], [29.35, CORNER], [SIDE, 39.4], [44.6, 45.8], [50.4, 51.6], [56.2, CAR_END],
] as const;
/** 往露台的側門。 */
const SIDE_DOOR = [-48.8, -45.6] as const;
/** 牆腳與窗台：讓開側門與正門。 */
const BASE_RUNS = [[-CAR_END, SIDE_DOOR[0]], [SIDE_DOOR[1], -13.6], [-4.4, CAR_END]] as const;

/** 牆腳：黑的踢腳、黑白相間的小磁磚、不鏽鋼的窗台。低細節只畫黑的磚，白的是底。 */
function base(parts: Parts, detail: VehicleDetail, rng: Rng): void {
  const [low, high] = [0.36, 2.36];
  const rows = detail === 'low' ? 3 : 5;
  const size = (high - low) / rows;
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  for (const [s0, s1] of BASE_RUNS) {
    const columns = Math.round((s1 - s0) / size);
    const step = (s1 - s0) / columns;
    parts.enamel.push(sweep(BODY, s0, s1, [flat(-0.08, 0, -0.08, low)], 0x161617, detail));
    if (detail === 'low') {
      parts.enamel.push(sweep(BODY, s0, s1, [flat(0, low, 0, high)], 0xd8d4c8, detail));
    } else {
      parts.matte.push(sweep(BODY, s0, s1, [flat(0, low, 0, high)], 0x77736a, detail));
    }
    parts.steel.push(
      sweep(BODY, s0, s1, [flat(0, high, 0.22, high), arc(0.17, high + 0.12, 0.12, -70, 50, detail === 'low' ? 2 : 4), flat(0.24, high + 0.22, -0.5, SILL + 0.03)], STEEL, detail),
    );
    for (let column = 0; column < columns; column += 1) {
      for (let row = detail === 'low' ? column % 2 : 0; row < rows; row += detail === 'low' ? 2 : 1) {
        // 每一塊歪一點點、深淺差一點點：反光才會碎成一塊一塊的。
        const at = (s: number, y: number): Vector3 => pointOn(BODY, s, y, 0.045 + 0.012 * rng());
        const [a, b] = [s0 + column * step + 0.014, s0 + (column + 1) * step - 0.014];
        const [c, d] = [low + row * size + 0.014, low + (row + 1) * size - 0.014];
        faces.push([at(a, c), at(b, c), at(b, d), at(a, d)]);
        // 越靠近地面越髒。
        colors.push(shade((column + row) % 2 === 0 ? 0x18181a : 0xe2dfd4, (0.9 + 0.14 * rng()) * Math.min(1, 0.8 + 0.1 * row)));
      }
    }
  }
  parts.enamel.push(polygons(faces, colors));
}

/** 窗：玻璃縮在鋼框裡，細的直框是半圓的鋼條，上面一排可以推開的氣窗。 */
function windowBay(parts: Parts, { s0, s1, lites, blinds }: (typeof BAYS)[number], lampsLit: boolean, detail: VehicleDetail): void {
  const bay = createParts();
  const half = (s1 - s0) / 2;
  const glassZ = -0.42;
  bay.glass.push(pane(-half, half, SILL, HEAD, glassZ));
  if (blinds) {
    const [slat, gap] = lampsLit ? ([[2.6, 1.75, 0.85], [0.9, 0.5, 0.2]] as const) : ([[0.42, 0.38, 0.3], [0.12, 0.1, 0.08]] as const);
    bay.inside.push(glowing(panel(-half, half, SILL, HEAD, glassZ - 0.3, 0), gap));
    for (let y = SILL; y < HEAD - 0.2; y += detail === 'low' ? 0.44 : 0.22) {
      bay.inside.push(glowing(panel(-half, half, y, y + (detail === 'low' ? 0.31 : 0.155), glassZ - 0.25, 0), slat));
    }
  }
  for (let index = 0; index <= lites; index += 1) {
    bay.steel.push(reed(-half + (2 * half * index) / lites, SILL, HEAD, glassZ + 0.04, index % lites === 0 ? 0.16 : 0.085, STEEL, detail));
  }
  for (const [y, thick] of [[SILL + 0.05, 0.09], [6.86, 0.06], [HEAD - 0.06, 0.1]] as const) {
    const rail = block(-half, half, y - thick, y + thick, glassZ - 0.05, glassZ + 0.12, STEEL);
    bay.steel.push(detail === 'low' ? only(rail, 'front') : only(rail, 'front', 'up', 'down'));
  }
  mountAll(parts, bay, (s0 + s1) / 2);
}

/** 窗與窗之間：直的圓棱不鏽鋼，兩側收進窗框。 */
function pier(parts: Parts, s0: number, s1: number, detail: VehicleDetail): void {
  const width = s1 - s0;
  const count = Math.max(1, Math.round(width / (detail === 'low' ? 0.55 : 0.36)));
  const radius = width / count / 2;
  const unit = createParts();
  unit.steel.push(only(block(-width / 2, width / 2, SILL - 0.05, HEAD, -0.5, 0, STEEL), 'left', 'right'));
  for (let index = 0; index < count; index += 1) {
    unit.steel.push(reed(-width / 2 + (2 * index + 1) * radius, SILL - 0.05, HEAD, 0, radius, shade(STEEL, 0.95), detail).scale(1, 1, 0.7));
  }
  mountAll(parts, unit, (s0 + s1) / 2);
}

/** 玻璃磚：灰縫、每一塊中間亮四周暗；高細節的表面再疊一層往外鼓的玻璃，每一塊映到的天空都不一樣。 */
function glassBlocks(parts: Parts, outline: Outline, s0: number, s1: number, y0: number, y1: number, lampsLit: boolean, detail: VehicleDetail, rng: Rng): void {
  const size = detail === 'low' ? 1.3 : 0.65;
  const [columns, rows] = [Math.round((s1 - s0) / size), Math.round((y1 - y0) / size)];
  const [wide, tall] = [(s1 - s0) / columns, (y1 - y0) / rows];
  // 低細節的磚大，平的磚面會切進圓角裡，灰縫要退後一點。
  const grout = detail === 'low' ? -0.24 : -0.12;
  parts.matte.push(sweep(outline, s0, s1, [flat(grout, y0, grout, y1)], 0x8b877d, detail));
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      const middle = stationAt(outline, s0 + (column + 0.5) * wide);
      const light = 0.6 + 0.6 * rng();
      const corners = [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
      const points = corners.map(([u, v]) => pointOn(outline, s0 + (column + 0.5 + u * 0.46) * wide, y0 + (row + 0.5 + v * 0.46) * tall, u === 0 ? 0.03 : -0.05));
      const normals = corners.map(([u, v]) => new Vector3(middle.nx + 0.15 * u * middle.nz, 0.15 * v - 0.06, middle.nz - 0.15 * u * middle.nx).normalize());
      const geometry = meshOf(points.flatMap((point) => point.toArray()), normals.flatMap((normal) => normal.toArray()), [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1], 0xffffff);
      if (detail === 'high') {
        parts.glass.push(geometry.clone());
      }
      const warm: Rgb = lampsLit ? [1.9, 1.25, 0.62] : [0.4, 0.44, 0.41];
      const core = glowing(geometry, warm);
      const colors = core.getAttribute('color');
      for (let index = 0; index < 5; index += 1) {
        const scale = light * (index === 0 ? 1.15 : 0.42);
        colors.setXYZ(index, warm[0] * scale, warm[1] * scale, warm[2] * scale);
      }
      parts.inside.push(core);
    }
  }
}

/** 窗頂以上：不鏽鋼的圓棱、紅色琺瑯板、壓頂，一片一片的鋼板之間有縫；兩道霓虹管沿著女兒牆繞過圓角。 */
function crown(parts: Parts, lampsLit: boolean, detail: VehicleDetail, rng: Rng): void {
  const steps = detail === 'low' ? 2 : 4;
  const upper = [
    ...flutes(12.25, 13.15, 3, detail),
    arc(0.02, 13.22, 0.09, -90, 90, steps),
    arc(0.02, 14.42, 0.09, -90, 90, steps),
    ...flutes(14.5, 15.4, 3, detail),
    // 壓頂：往外挑出去、圓的邊、往裡斜一點。
    flat(0, 15.4, 0.34, 15.62),
    arc(0.3, 15.88, 0.26, -80, 70, steps + 1),
    flat(0.39, 16.13, -0.95, TOP),
    flat(-0.95, TOP, -0.95, 15.8),
  ];
  const bead = arc(0.02, HEAD + 0.12, 0.12, -90, 90, steps);
  const side = [bead, flat(0, HEAD + 0.24, 0, QUILT), ...flutes(QUILT, 12.25, 8, detail)];
  // 雨棚底下：小圓燈後面是菱形壓花的一排（低細節是平的），再上去是大的圓棱。
  const front = [bead, ...(detail === 'low' ? [flat(0, HEAD + 0.24, 0, QUILT)] : []), ...flutes(QUILT, 12.25, 5, detail)];
  const panels = detail === 'low' ? 4 : 10;
  const joints = [-CAR_END, -48, -SIDE, ...Array.from({ length: panels + 1 }, (_, index) => -CORNER + (2 * CORNER * index) / panels), SIDE, 48, CAR_END];
  parts.metal.push(sweep(BODY, -CAR_END, CAR_END, [flat(-0.04, HEAD, -0.04, 15.6)], 0x26282a, detail));
  for (const [index, from] of joints.slice(0, -1).entries()) {
    const [s0, s1] = [from + 0.02, (joints[index + 1] ?? from) - 0.02];
    const behindAwning = Math.abs(s0 + s1) / 2 < CORNER;
    parts.steel.push(sweep(BODY, s0, s1, [...(behindAwning ? front : side), ...upper], shade(STEEL, 0.92 + 0.12 * rng()), detail));
    parts.enamel.push(sweep(BODY, s0, s1, [arc(-3.2, 13.82, 3.26, -9, 9, steps)], shade(RED, 0.94 + 0.12 * rng()), detail));
  }
  if (detail === 'high') {
    parts.steel.push(quilted(-CORNER, CORNER, HEAD + 0.24, QUILT, BODY.front, 72, STEEL));
  }
  neonLine(parts, 13.82, 0.24, 'red', lampsLit, detail);
  neonLine(parts, 15.32, 0.3, 'turquoise', lampsLit, detail);
}

/** 沿著牆的一道霓虹：一節 8 ft，節與節之間是折進牆裡的電極。 */
function neonLine(parts: Parts, y: number, out: number, color: NeonColor, lampsLit: boolean, detail: VehicleDetail): void {
  const count = Math.round((2 * CAR_END) / 8);
  const length = (2 * CAR_END - 0.4) / count;
  for (let index = 0; index <= count; index += 1) {
    const s = -CAR_END + 0.2 + index * length;
    const holder = block(-0.09, 0.09, y - 0.1, y + 0.1, 0, out + 0.03, 0x4a4d4e);
    parts.metal.push(mount(BODY, s, detail === 'low' ? only(holder, 'front') : only(holder, 'front', 'left', 'right', 'up', 'down')));
    if (index < count) {
      const ring = arc(out, y, detail === 'low' ? 0.08 : 0.062, -180, 180, detail === 'low' ? 3 : 6);
      parts.inside.push(glowing(sweep(BODY, s + 0.12, s + length - 0.12, [ring], 0xffffff, detail), neon(color, lampsLit, detail)));
    }
  }
  if (detail === 'high') {
    neonGleam(parts, y, out, color, lampsLit, detail);
  }
}

/** 燈管上下的圓棱與壓頂的圓邊：高度、圓心離牆多遠、半徑。 */
const RIDGES = [
  [12.4, -0.087, 0.173], [12.7, -0.087, 0.173], [13, -0.087, 0.173], [14.65, -0.087, 0.173], [14.95, -0.087, 0.173], [15.88, 0.3, 0.26],
] as const;

/**
 * 霓虹燈映在拋光圓棱上的倒影：一道棱上一條細線，位置是從停車場看過去映得到燈管的角度，離燈管越遠越暗。
 * 沒開燈時要看不出來：朝上的地方映的是天空，朝下的是地面。
 */
function neonGleam(parts: Parts, y: number, out: number, color: NeonColor, lampsLit: boolean, detail: VehicleDetail): void {
  for (const [ridge, center, radius] of RIDGES) {
    const distance = Math.abs(y - ridge);
    if (distance > 1.5) {
      continue;
    }
    const facing = (Math.atan2(y - ridge, out - center - 0.1) * 90) / Math.PI - 5;
    const strip = arc(center, ridge, radius + 0.022, facing - 8, facing + 8, 1);
    const strength = 0.13 / (0.4 + distance);
    const [red, green, blue] = NEON[color];
    const dull: Rgb = facing > 0 ? [0.4, 0.44, 0.5] : [0.09, 0.09, 0.1];
    parts.inside.push(glowing(sweep(BODY, -CAR_END, CAR_END, [strip], 0xffffff, detail), lampsLit ? [0.2 + red * strength, 0.2 + green * strength, 0.2 + blue * strength] : dull));
  }
}

/** 掛在窗子裡的霓虹招牌：一杯冒著熱氣的咖啡，用兩條細鍊吊著。隔著玻璃看，所以再亮一倍。 */
function windowNeon(parts: Parts, x: number, y: number, lampsLit: boolean, detail: VehicleDetail): void {
  const z = BODY.front - 0.62;
  const draw = (color: NeonColor, closed: boolean, points: readonly (readonly [number, number])[]): void => {
    const [red, green, blue] = neon(color, lampsLit, detail);
    const line = points.map(([dx, dy]) => new Vector3(x + dx, y + dy, z));
    parts.inside.push(glowing(pipe(line, closed, 0.035, 0xffffff, detail === 'low' ? 3 : 5), [red * 2, green * 2, blue * 2]));
  };
  draw('red', true, [[-0.62, 0], [0.62, 0], [0.55, -0.42], [0.3, -0.72], [-0.3, -0.72], [-0.55, -0.42]]);
  draw('red', false, [[0.62, -0.08], [0.88, -0.14], [0.88, -0.4], [0.55, -0.48]]);
  draw('red', false, [[-0.8, -0.86], [0.8, -0.861]]);
  for (const dx of [-0.3, 0, 0.3]) {
    draw('turquoise', false, Array.from({ length: 8 }, (_, index) => [dx + 0.07 * Math.sin(index * 0.95), 0.16 + index * 0.09] as const));
  }
  for (const dx of [-0.6, 0.6]) {
    parts.metal.push(only(block(x + dx - 0.012, x + dx + 0.012, y, HEAD, z - 0.02, z, 0x3a3d3e), 'front'));
  }
}

/** 往露台的側門：鋼門上一扇圓窗，上面一盞壁燈。 */
function sideDoor(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const door = createParts();
  const half = (SIDE_DOOR[1] - SIDE_DOOR[0]) / 2;
  const segments = detail === 'low' ? 10 : 20;
  const ring = Array.from({ length: segments }, (_, index) => {
    const angle = (index / segments) * Math.PI * 2;
    return new Vector3(0.62 * Math.cos(angle), 5.1 + 0.62 * Math.sin(angle), -0.16);
  });
  door.steel.push(
    only(block(-half, half, 7.1, HEAD, -0.4, 0, STEEL), 'front', 'down'),
    only(block(-half, -half + 0.2, 0, 7.1, -0.4, 0.05, STEEL), 'front', 'left', 'right'),
    only(block(half - 0.2, half, 0, 7.1, -0.4, 0.05, STEEL), 'front', 'left', 'right'),
    only(block(-half + 0.2, half - 0.2, 0.05, 1, -0.3, -0.16, shade(STEEL, 0.9)), 'front', 'up'),
    pipe(ring, true, 0.07, STEEL, detail === 'low' ? 4 : 6),
    only(block(half - 0.75, half - 0.6, 3.1, 4.1, -0.2, 0.02, STEEL), 'front', 'left', 'right', 'up', 'down'),
  );
  door.enamel.push(only(block(-half + 0.2, half - 0.2, 0.05, 7.1, -0.3, -0.22, RED), 'front'));
  door.inside.push(
    glowing(polygons([ring.map(({ x, y }) => new Vector3(x, y, -0.19))], 0xffffff), lampsLit ? [1.7, 1.15, 0.6] : [0.2, 0.17, 0.14]),
    glowing(new SphereGeometry(0.2, detail === 'low' ? 5 : 8, detail === 'low' ? 3 : 5).translate(0, 8.75, 0.3), bulbLight(lampsLit)),
  );
  door.metal.push(only(block(-0.1, 0.1, 8.7, 9.1, 0, 0.3, DARK_STEEL), 'front', 'left', 'right', 'up'));
  mountAll(parts, door, (SIDE_DOOR[0] + SIDE_DOOR[1]) / 2);
}

function walls(parts: Parts, lampsLit: boolean, detail: VehicleDetail, rng: Rng): void {
  base(parts, detail, rng);
  for (const bay of BAYS) {
    windowBay(parts, bay, lampsLit, detail);
  }
  for (const [s0, s1] of PIERS) {
    pier(parts, s0, s1, detail);
  }
  glassBlocks(parts, BODY, -SIDE, -CORNER, SILL, HEAD, lampsLit, detail, rng);
  glassBlocks(parts, BODY, CORNER, SIDE, SILL, HEAD, lampsLit, detail, rng);
  sideDoor(parts, lampsLit, detail);
  windowNeon(parts, 21.7, 5.7, lampsLit, detail);
  crown(parts, lampsLit, detail, rng);
  // 窗頂一排乳白的小圓燈，裝在菱形的正中間，讓開門口的小間。
  const pitch = (2 * CORNER) / 72;
  for (let column = 1.5; column < 72; column += 3) {
    const x = -CORNER + column * pitch;
    if (x < -14 || x > -4) {
      const globe = detail === 'low' ? new CircleGeometry(0.18, 7) : new SphereGeometry(0.18, 7, 4);
      parts.steel.push(tinted(new CircleGeometry(0.27, detail === 'low' ? 7 : 10).translate(x, 8.8, BODY.front + 0.09), STEEL));
      parts.inside.push(glowing(globe.translate(x, 8.8, BODY.front + 0.22), bulbLight(lampsLit)));
    }
  }
  // 圓角外面到走道邊緣之間的水泥地。
  for (const side of [-1, 1] as const) {
    const [a, b] = side < 0 ? [-36, -29] : [29, 36];
    parts.stone.push(only(block(a, b, -0.15, 0.02, -8.4, -3.15, 0xa7a297), 'up', side < 0 ? 'left' : 'right'));
  }
}

/** 門口的玻璃小間：兩側圓的玻璃磚、門楣上三道流線的鋼棱、雙扇的鋼框玻璃門。 */
function porch(parts: Parts, lampsLit: boolean, detail: VehicleDetail, rng: Rng): void {
  // 兩側往後伸進牆裡一點，從旁邊才不會看穿。
  const [jamb, end] = [3.05, 5.9];
  const steps = detail === 'low' ? 2 : 4;
  const { middle, front } = PORCH;
  for (const [s0, s1] of [[-end, -jamb], [jamb, end]] as const) {
    glassBlocks(parts, PORCH, s0, s1, 0.8, 7.9, lampsLit, detail, rng);
    parts.steel.push(sweep(PORCH, s0, s1, [flat(0.03, 0, 0.03, 0.7), arc(0, 0.74, 0.08, -60, 90, 2)], STEEL, detail));
  }
  parts.steel.push(sweep(PORCH, -end, end, [0, 1, 2].map((row) => arc(-0.12, 8.12 + row * 0.36, 0.2, -80, 80, steps)), STEEL, detail));
  parts.enamel.push(sweep(PORCH, -end, end, [flat(-0.05, 7.9, -0.05, 9.02)], RED, detail));
  const doorZ = front - 0.35;
  for (const side of [-1, 1]) {
    const x = middle + side * jamb;
    parts.steel.push(
      reed(x, 0, 7.9, front - 0.05, 0.13, STEEL, detail),
      only(block(x - 0.13, x + 0.13, 0, 7.9, front - 0.7, front - 0.05, STEEL), side < 0 ? 'right' : 'left'),
    );
    // 玻璃磚的灰縫比牆柱退後，中間補一片鋼板，才不會從縫裡看到店內。
    const gap = middle + side * (PORCH.half - 0.13);
    parts.steel.push(only(block(gap - 0.14, gap + 0.14, 0, 7.9, -2.3, -2.18, STEEL), 'front'));
    const [inner, outer] = [middle + side * 0.03, middle + side * 2.92];
    const [a, b] = [Math.min(inner, outer), Math.max(inner, outer)];
    parts.glass.push(pane(a, b, 0.9, 7, doorZ));
    parts.steel.push(
      only(block(a, a + 0.24, 0.05, 7.1, doorZ - 0.08, doorZ + 0.08, STEEL), 'front', 'left', 'right'),
      only(block(b - 0.24, b, 0.05, 7.1, doorZ - 0.08, doorZ + 0.08, STEEL), 'front', 'left', 'right'),
      only(block(a, b, 0.05, 0.95, doorZ - 0.07, doorZ + 0.07, shade(STEEL, 0.92)), 'front', 'up'),
      only(block(a, b, 6.8, 7.1, doorZ - 0.07, doorZ + 0.07, STEEL), 'front', 'down'),
    );
    // 兩扇門的把手各是半個圓，關起來合成一圈。
    const bends = detail === 'low' ? 5 : 10;
    const pull = Array.from({ length: bends + 1 }, (_, index) => {
      const angle = (index / bends - 0.5) * Math.PI;
      return new Vector3(middle + side * (0.16 + 0.72 * Math.cos(angle)), 3.7 + 0.8 * Math.sin(angle), doorZ + 0.2);
    });
    parts.steel.push(pipe(pull, false, 0.055, STEEL, detail === 'low' ? 4 : 6));
  }
  parts.glass.push(pane(middle - jamb, middle + jamb, 7.2, 7.9, doorZ));
  // 小間裡面那一道門的門框。
  for (const [x, half] of [[middle - jamb, 0.2], [middle, 0.14], [middle + jamb, 0.2]] as const) {
    parts.steel.push(only(block(x - half, x + half, 0, 7.3, -5.6, -5.4, STEEL), 'front'));
  }
  parts.steel.push(only(block(middle - jamb, middle + jamb, 7.1, 7.9, -5.6, -5.4, STEEL), 'front'));
  parts.steel.push(only(block(middle - jamb, middle + jamb, 7.1, 7.24, doorZ - 0.1, doorZ + 0.1, STEEL), 'front', 'up', 'down'));
  parts.inside.push(glowing(only(block(middle - jamb, middle + jamb, 7.9, 7.95, -5.4, doorZ - 0.1, 0xffffff), 'down'), lampsLit ? [2.6, 1.9, 1.05] : [0.5, 0.45, 0.38]));
  parts.matte.push(only(block(middle - jamb, middle + jamb, -0.02, 0.05, -5.4, front + 0.05, 0x242221), 'up', 'front'));
}

// ── 雨棚 ─────────────────────────────────────────────────────────────────

/** 紅白條紋的布雨棚：骨架之間微微下垂，前面一排半圓的垂邊；底下看得到鋼管骨架與透著燈光的布。 */
function awning(parts: Parts, lampsLit: boolean, detail: VehicleDetail, rng: Rng): void {
  const [backY, backZ, frontY, frontZ, hem] = [12.3, BODY.front + 0.12, 9.95, 3.85, 9.34];
  const stripes = detail === 'low' ? 32 : 64;
  const bay = (2 * CORNER) / 12;
  const levels = detail === 'low' ? [0, 1] : [0, 0.35, 0.7, 1];
  const at = (x: number, t: number): Vector3 => {
    const sag = 0.55 * t * (1 - t) * Math.abs(Math.sin((Math.PI * (x + CORNER)) / bay));
    return new Vector3(x, backY + (frontY - backY) * t - sag, backZ + (frontZ - backZ) * t);
  };
  const faces: Vector3[][] = [];
  const tones: number[] = [];
  const both = (face: Vector3[], color: number, underside: number): void => {
    faces.push(face, [...face].reverse());
    tones.push(color, shade(color, underside));
  };
  const glow = lampsLit ? 0.95 : 0.6;
  for (let stripe = 0; stripe < stripes; stripe += 1) {
    const [a, b] = [stripe, stripe + 1].map((edge) => -CORNER + (2 * CORNER * edge) / stripes) as [number, number];
    const color = shade(stripe % 2 === 0 ? 0xa3191a : 0xe4dcc8, 0.92 + 0.12 * rng());
    for (const [index, t] of levels.slice(1).entries()) {
      const above = levels[index] ?? 0;
      both([at(a, t), at(b, t), at(b, above), at(a, above)], color, glow);
    }
    const scallop = (detail === 'low' ? [0, 0.5, 1] : [0, 0.17, 0.5, 0.83, 1]).map(
      (u) => new Vector3(a + (b - a) * u, hem - 0.28 * Math.sin(Math.PI * u), frontZ + 0.03),
    );
    both([...scallop, new Vector3(b, frontY, frontZ), new Vector3(a, frontY, frontZ)], shade(color, 0.96), 0.7);
  }
  for (const x of [-CORNER, CORNER]) {
    both([at(x, 0), at(x, 1), new Vector3(x, hem, frontZ), new Vector3(x, 9.6, backZ)], 0x96181a, 0.8);
  }
  parts.matte.push(polygons(faces, tones));
  const tubing = (from: Point, to: Point): void => {
    parts.trim.push(only(bar(from, to, 0.09, 0xa9aba6), 'left', 'right', 'up', 'down'));
  };
  tubing([-CORNER, frontY - 0.1, frontZ - 0.08], [CORNER, frontY - 0.1, frontZ - 0.08]);
  for (let x = -CORNER + 0.08; detail === 'high' && x < CORNER + 0.1; x += bay - 0.013) {
    tubing([x, backY - 0.12, backZ], [x, frontY - 0.12, frontZ - 0.1]);
    // 從牆上的底板往外撐的斜桿。
    tubing([x, 9.62, backZ], [x, frontY - 0.15, frontZ - 0.1]);
    parts.trim.push(only(block(x - 0.14, x + 0.14, 9.4, 9.86, backZ - 0.1, backZ + 0.06, 0xa9aba6), 'front', 'left', 'right', 'up', 'down'));
  }
}

// ── 屋頂與招牌 ───────────────────────────────────────────────────────────

/** 字的每一筆的中心線：立體字正面的一片片四邊形，左右兩邊的中點連起來就是。 */
function strokesOf(letters: BufferGeometry): Vector3[][] {
  const positions = letters.getAttribute('position');
  const normals = letters.getAttribute('normal');
  const strokes: Vector3[][] = [];
  const middle = (a: number, b: number): Vector3 => new Vector3().fromBufferAttribute(positions, a).add(new Vector3().fromBufferAttribute(positions, b)).multiplyScalar(0.5);
  for (let corner = 0; corner < positions.count; corner += 4) {
    if (normals.getZ(corner) > 0.9) {
      const [from, to] = [middle(corner, corner + 3), middle(corner + 1, corner + 2)];
      const last = strokes[strokes.length - 1];
      if (last?.[last.length - 1]?.distanceTo(from) === 0) {
        last.push(to);
      } else {
        strokes.push([from, to]);
      }
    }
  }
  return strokes;
}

const SIGN_Z = -5;

/** 屋頂上的招牌：店名的鐵皮字裡面走霓虹管，左邊一個八片的風車，全部立在鋼架上。 */
function roofSign(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const name = signText('open_lot', 'PINWHEEL DINER');
  const split = name.indexOf(' ');
  const sides = detail === 'low' ? 3 : 5;
  for (const { text, y, height, tracking, color, light } of [
    { text: name.slice(0, split), y: 24.6, height: 3.6, tracking: 0.13, color: 0x9a1518, light: 'red' },
    { text: name.slice(split + 1), y: 18.7, height: 4.7, tracking: 0.32, color: 0x1f7f7c, light: 'turquoise' },
  ] as const) {
    const letters = lettering(text, { x: 22.7, y, z: SIGN_Z, height, depth: 0.5, color, tracking }, detail);
    parts.letters.push(letters);
    for (const stroke of strokesOf(letters)) {
      // 管子的兩端離筆畫的邊一截。
      const [first, second] = [stroke[0], stroke[1]];
      const [last, before] = [stroke[stroke.length - 1], stroke[stroke.length - 2]];
      if (first === undefined || second === undefined || last === undefined || before === undefined) {
        continue;
      }
      const inset = height * 0.085;
      const start = first.clone().add(second.clone().sub(first).setLength(inset));
      const finish = last.clone().add(before.clone().sub(last).setLength(inset));
      const line = [start, ...stroke.slice(1, -1), finish].map((point) => point.setZ(SIGN_Z + 0.6));
      parts.inside.push(glowing(pipe(line, false, 0.075, 0xffffff, sides), neon(light, lampsLit, detail)));
    }
  }
  pinwheel(parts, 6.4, 23.5, lampsLit, detail);
  signFrame(parts, detail);
}

/**
 * 風車：八片像紙風車那樣折過來的鐵皮，每一片外圍一圈霓虹。
 * 每一片的前緣是從軸心到尖端的直線；亮的一半從前緣捲起來，暗的一半是捲到後面的葉片，一直到下一片的前面。
 */
function pinwheel(parts: Parts, cx: number, cy: number, lampsLit: boolean, detail: VehicleDetail): void {
  const radius = 5.2;
  const low = detail === 'low';
  const curl = low ? ([[0.66, 14, 0.5], [0.3, 21, 0.5]] as const) : ([[0.84, 7, 0.28], [0.66, 14, 0.5], [0.46, 19, 0.62], [0.26, 21, 0.5]] as const);
  const rim = low ? ([[0.86, 20], [0.7, 39]] as const) : ([[0.95, 10], [0.88, 20], [0.79, 30], [0.68, 39]] as const);
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  for (let blade = 0; blade < 8; blade += 1) {
    const at = (reach: number, degrees: number, lift: number): Vector3 => {
      const angle = ((blade * 45 + 8 + degrees) * Math.PI) / 180;
      return new Vector3(cx + radius * reach * Math.cos(angle), cy + radius * reach * Math.sin(angle), SIGN_Z + 0.2 + lift);
    };
    const [hub, tip, corner] = [at(0.1, 4, 0.3), at(1, 0, 0.1), at(0.32, 40, 0)];
    const fold = curl.map(([reach, degrees, lift]) => at(reach, degrees, lift));
    const edge = rim.map(([reach, degrees]) => at(reach, degrees, 0));
    const [color, light] = ([[0xb3181b, 'red'], [0xf0e6cf, 'white'], [0x27958f, 'turquoise'], [0xf0e6cf, 'white']] as const)[blade % 4] ?? [CREAM, 'white'];
    const back = [tip, ...edge, corner, hub];
    faces.push([hub, tip, ...fold], back.map((point) => point.clone().setZ(SIGN_Z + 0.16)), [...back].reverse());
    colors.push(color, shade(color, 0.42), shade(color, 0.3));
    const outline = [hub, tip, ...edge, corner].map((point) => point.clone().setZ(point.z + 0.14));
    parts.inside.push(glowing(pipe(outline, true, 0.07, 0xffffff, low ? 3 : 5), neon(light, lampsLit, detail)));
  }
  parts.letters.push(
    polygons(faces, colors),
    tinted(new CylinderGeometry(0.55, 0.8, 0.5, low ? 8 : 16).rotateX(Math.PI / 2).translate(cx, cy, SIGN_Z + 0.95), 0xc9a23c),
  );
}

/** 招牌的鋼架：立柱、橫樑、後面的斜撐，每一腳都有底板。 */
function signFrame(parts: Parts, detail: VehicleDetail): void {
  const color = 0x565b5d;
  const back = SIGN_Z - 0.2;
  const member = (from: Point, to: Point, thick: number): void => {
    parts.metal.push(only(bar(from, to, thick, color), 'left', 'right', 'up', 'down'));
  };
  const posts = [5, 7.8, 13.2, 19.5, 25.8, 32.2];
  for (const x of posts) {
    const top = x < 10 ? 25 : 28.5;
    member([x, DECK, back], [x, top, back], 0.3);
    member([x, top - 3, back], [x, DECK, back - 8.5], 0.22);
    if (detail === 'high') {
      member([x, 19, back], [x, 18.6, back - 4.6], 0.16);
    }
    for (const z of [back, back - 8.5]) {
      parts.metal.push(only(block(x - 0.55, x + 0.55, DECK, DECK + 0.14, z - 0.55, z + 0.55, shade(color, 0.8)), 'front', 'left', 'right', 'back', 'up'));
    }
  }
  for (const y of [18.45, 23.75, 24.35, 28.45]) {
    member([12.4, y, back + 0.1], [33, y, back + 0.1], 0.2);
  }
  member([4.6, 23.5, back], [13.2, 23.5, back], 0.24);
  member([4.6, 18.45, back], [13.2, 18.45, back], 0.2);
  for (let index = 0; detail === 'high' && index + 1 < posts.length; index += 1) {
    const [a, b] = [posts[index] ?? 0, posts[index + 1] ?? 0];
    if (index !== 1) {
      member([a, DECK + 0.3, back - 0.1], [b, 18.4, back - 0.1], 0.13);
      member([b, DECK + 0.3, back - 0.16], [a, 18.4, back - 0.16], 0.13);
    }
  }
}

/** 廚房的排油煙風扇：底座、頸、往上吹的圓帽。 */
function exhaustFan(parts: Parts, x: number, y: number, z: number, radius: number, detail: VehicleDetail): void {
  const segments = detail === 'low' ? 8 : 16;
  const color = 0xb3b7b5;
  parts.metal.push(
    only(block(x - radius, x + radius, y, y + 0.9, z - radius, z + radius, shade(color, 0.8)), 'front', 'back', 'left', 'right', 'up'),
    tube(radius * 0.72, radius * 0.72, 0.5, x, y + 0.9, z, shade(color, 0.7), segments),
    tube(radius * 1.12, radius * 1.02, 0.75, x, y + 1.4, z, color, segments),
    tube(radius * 0.5, radius * 1.12, 0.42, x, y + 2.15, z, shade(color, 1.08), segments),
    disc(radius * 0.5, x, y + 2.57, z, shade(color, 1.1), segments),
  );
}

function roofs(parts: Parts, detail: VehicleDetail): void {
  const inner = [-CAR_END, -SIDE, -36.4, -34.3, -32.3, -CORNER, CORNER, 32.3, 34.3, 36.4, SIDE, CAR_END].map((s) => pointOn(BODY, s, DECK, -0.95));
  parts.gravel.push(
    polygons([inner], MEMBRANE),
    sweep(BODY, -CAR_END, CAR_END, [flat(-0.95, 15.8, -0.95, DECK)], shade(MEMBRANE, 0.82), detail),
  );
  const { half } = BODY;
  parts.steel.push(only(block(-half, half, 15.9, 16.05, CAR_BACK - 0.5, CAR_BACK + 0.5, STEEL), 'up', 'front', 'back'));
  parts.gravel.push(only(block(-half, half, 12, 15.9, CAR_BACK - 0.4, CAR_BACK + 0.4, shade(MEMBRANE, 0.8)), 'front', 'back'));
  shell(parts, parts.stucco, {
    x0: -half,
    x1: half,
    back: -44,
    front: CAR_BACK,
    base: 0,
    top: 14.6,
    deck: 12.6,
    color: 0xcabfa6,
    cap: { height: 0.35, out: 0, color: 0x7f8280 },
  });
  // 廚房朝餐車的那一面牆看不到，但是太陽從後面照過來時，要靠它擋光。
  parts.stucco.push(panel(-half, half, 0, 12.6, CAR_BACK - 0.02, 0x6f6a5f));
  // 紅色的飾帶從餐車接到廚房的兩側，牆腳是一道石材。
  parts.enamel.push(only(block(-half - 0.03, half + 0.03, 13.3, 14.1, -44, CAR_BACK, RED), 'left', 'right'));
  parts.stone.push(only(block(-half - 0.1, half + 0.1, 0, 1.5, -44, CAR_BACK, 0x9a9183), 'left', 'right', 'up'));
  for (let x = -29; x < 34; x += 8.4) {
    parts.gravel.push(
      only(block(x, x + 0.35, DECK, DECK + 0.02, CAR_BACK + 0.6, -3.2, shade(MEMBRANE, 0.76)), 'up'),
      only(block(x + 3, x + 3.35, 12.6, 12.62, -43, CAR_BACK - 1, shade(MEMBRANE, 0.76)), 'up'),
    );
  }
  airConditioner(parts, -16, DECK, -16, 9, detail);
  for (const [x, z, radius] of [[2, -33, 1.5], [9, -33, 1.5], [15.5, -36, 1.1]] as const) {
    exhaustFan(parts, x, 12.6, z, radius, detail);
  }
  const vents = [[-25, DECK, -21, 0.45], [-12, 12.6, -37, 0.5], [-28, DECK, -10, 0.35], [28, DECK, -20, 0.35], [26, 12.6, -39, 0.6]] as const;
  for (const [x, y, z, radius] of detail === 'low' ? vents.slice(0, 2) : vents) {
    roofVent(parts, x, y, z, radius, detail);
  }
  // 風扇吹出來的油漬順著屋面往後流。
  parts.stains.push(stain(0, 15, 0, 14, 6, 0, 417).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(8.5, 12.64, -33.5));
  // 上屋頂的艙口。
  parts.metal.push(only(block(-31, -28, 12.6, 13.6, -41, -37.5, 0xa9aca8), 'front', 'back', 'left', 'right', 'up'));
}

/** 廚房露在露台後面的那一面牆：送貨的鐵門、電表、落水管、通風口。 */
function kitchenSide(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const wall = createParts();
  wall.metal.push(
    only(block(-1.75, 1.75, 0, 7.4, 0, 0.12, 0x5d6362), 'front', 'left', 'right', 'up'),
    only(block(-1.5, 1.5, 0.05, 7.15, 0.12, 0.18, 0x7b817e), 'front', 'left', 'right', 'up'),
    only(block(1, 1.2, 3.2, 3.5, 0.18, 0.4, 0x2a2c2c), 'front', 'left', 'right', 'up'),
  );
  gooseneck(wall, 0, 9.6, 0, lampsLit, detail);
  electricalBox(wall, 5.4, 3.6, 0, 12.4);
  louver(wall, -6.4, 8.6, 0, 2.6, 1.6, 0x9aa09c, detail);
  // 門邊疊著的牛奶箱。
  for (const [x, y, color] of [[-3.4, 0, 0x2f5f8f], [-3.3, 0.95, 0x9c2b24], [-3.45, 1.9, 0x2f5f8f], [-4.7, 0, 0x8a8d88]] as const) {
    wall.matte.push(only(block(x - 0.55, x + 0.55, y, y + 0.9, 0.3, 1.4, color), 'front', 'left', 'right', 'up'));
  }
  downspout(wall, 7.6, 0, 14, 0x8a8f8c, detail);
  wall.stains.push(stain(0, 15, 14.1, 9, 3.2, 0, 611));
  mountAll(parts, wall, -(SIDE + 28));
}

// ── 露台 ─────────────────────────────────────────────────────────────────

/** 1950 年代的鐵皮戶外椅：扇形的椅背、彎管的腳與扶手。朝 +Z 坐。 */
function lawnChair(color: number, detail: VehicleDetail): BufferGeometry[] {
  // 椅背像貝殼：兩邊往前包，中間往後凹。
  const halves = [-1, 1].map((side) => {
    const rim = ([[0, 1.5], [0.62, 1.5], [0.86, 2.35], [0.6, 3], [0, 3.22]] as const).map(([x, y]) => new Vector3(side * x, y, -0.74 + 0.24 * x - (y - 1.5) * 0.28));
    return side < 0 ? rim.reverse() : rim;
  });
  const parts = [
    only(block(-0.78, 0.78, 1.38, 1.46, -0.75, 0.75, color), 'up', 'front', 'left', 'right', 'back'),
    polygons([...halves, ...halves.map((half) => [...half].reverse())], [color, color, shade(color, 0.85), shade(color, 0.85)]),
  ];
  const frame: readonly Point[] =
    detail === 'low'
      ? [[0.86, 0.05, -0.8], [0.86, 2.1, 0.7]]
      : [[0.86, 0.05, -0.85], [0.86, 0.05, 0.8], [0.86, 1.3, 0.95], [0.86, 2.1, 0.7], [0.86, 2.15, -0.85]];
  for (const side of [-1, 1]) {
    for (const [index, [x, y, z]] of frame.slice(0, -1).entries()) {
      const to = frame[index + 1] ?? [x, y, z];
      parts.push(only(bar([side * x, y, z], [side * to[0], to[1], to[2]], 0.09, 0xd8d8d2), 'left', 'right', 'up', 'down'));
    }
  }
  return parts;
}

/** 一張圓桌、一把紅傘、四張椅子。 */
function umbrellaTable(parts: Parts, x: number, z: number, turn: number, detail: VehicleDetail, rng: Rng): void {
  const segments = detail === 'low' ? 8 : 18;
  parts.trim.push(
    cylinder(1.6, 1.6, 0.09, x, 2.36, z, 0xdedbd0, segments),
    tube(0.07, 0.07, 8.9, x, 0, z, 0xc9cac5, 6),
    tube(0.25, 0.95, 0.14, x, 0, z, 0x55595a, segments),
  );
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  const sectors = detail === 'low' ? 6 : 8;
  const at = (sector: number, radius: number, y: number): Vector3 => {
    const angle = turn + (sector / sectors) * Math.PI * 2;
    return new Vector3(x + radius * Math.sin(angle), y, z + radius * Math.cos(angle));
  };
  for (let sector = 0; sector < sectors; sector += 1) {
    const color = shade(0xa51b1c, 0.9 + 0.16 * rng());
    const panels = [
      [at(sector, 1.9, 8.25), at(sector + 1, 1.9, 8.25), at(sector, 0, 8.8)],
      [at(sector, 3.75, 7.25), at(sector + 1, 3.75, 7.25), at(sector + 1, 1.9, 8.25), at(sector, 1.9, 8.25)],
      [at(sector, 3.75, 6.95), at(sector + 0.5, 3.6, 6.74), at(sector + 1, 3.75, 6.95), at(sector + 1, 3.75, 7.25), at(sector, 3.75, 7.25)],
    ];
    for (const [index, face] of panels.entries()) {
      const tone = index === 2 ? 0xe2d9c4 : color;
      faces.push(face, [...face].reverse());
      colors.push(tone, shade(tone, 0.62));
    }
  }
  parts.matte.push(polygons(faces, colors), tube(0.03, 0.09, 0.3, x, 8.78, z, 0xc9cac5, 6));
  for (let chair = 0; chair < (detail === 'low' ? 3 : 4); chair += 1) {
    const angle = turn + 0.6 + (chair * Math.PI) / 2 + (rng() - 0.5) * 0.35;
    const reach = 2.35 + 0.5 * rng();
    const color = [TURQUOISE, CREAM, 0xb0322a, CREAM][(chair + Math.round(x)) & 3] ?? CREAM;
    for (const part of lawnChair(color, detail)) {
      parts.trim.push(part.rotateY(angle + Math.PI).translate(x + Math.sin(angle) * reach, 0, z + Math.cos(angle) * reach));
    }
  }
}

/** 一串燈：垂下來的電線與一顆一顆的燈泡。 */
function stringLights(parts: Parts, from: Point, to: Point, lampsLit: boolean, detail: VehicleDetail): void {
  const length = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const at = (t: number): Point => [
    from[0] + (to[0] - from[0]) * t,
    from[1] + (to[1] - from[1]) * t - 0.045 * length * 4 * t * (1 - t),
    from[2] + (to[2] - from[2]) * t,
  ];
  const spans = detail === 'low' ? 3 : 9;
  for (let span = 0; span < spans; span += 1) {
    parts.trim.push(only(bar(at(span / spans), at((span + 1) / spans), 0.035, 0x1b1c1c), 'left', 'right', 'up', 'down'));
  }
  const bulbs = Math.round(length / (detail === 'low' ? 3 : 1.7));
  for (let index = 0; index < bulbs; index += 1) {
    const [x, y, z] = at((index + 0.5) / bulbs);
    parts.inside.push(glowing(new SphereGeometry(0.12, detail === 'low' ? 4 : 5, detail === 'low' ? 2 : 3).translate(x, y - 0.2, z), bulbLight(lampsLit)));
    if (detail === 'high') {
      parts.trim.push(only(block(x - 0.05, x + 0.05, y - 0.12, y, z - 0.05, z + 0.05, 0x1b1c1c), 'front', 'left', 'right', 'back'));
    }
  }
}

/** 花槽：粉刷的矮牆、水泥壓頂、修剪過的灌木。 */
function planter(parts: Parts, x0: number, x1: number, z0: number, z1: number, detail: VehicleDetail, rng: Rng): void {
  const color = 0xd3c7ad;
  parts.stucco.push(only(block(x0 + 0.1, x1 - 0.1, 0, 1.5, z0 + 0.1, z1 - 0.1, color), 'front', 'back', 'left', 'right'));
  parts.stone.push(
    only(block(x0, x1, 1.5, 1.68, z1 - 0.35, z1, 0xb3a994), 'front', 'back', 'left', 'right', 'up'),
    only(block(x0, x1, 1.5, 1.68, z0, z0 + 0.35, 0xb3a994), 'front', 'back', 'left', 'right', 'up'),
    only(block(x0, x0 + 0.35, 1.5, 1.68, z0 + 0.35, z1 - 0.35, 0xb3a994), 'left', 'right', 'up'),
    only(block(x1 - 0.35, x1, 1.5, 1.68, z0 + 0.35, z1 - 0.35, 0xb3a994), 'left', 'right', 'up'),
  );
  parts.matte.push(only(block(x0 + 0.35, x1 - 0.35, 1.4, 1.5, z0 + 0.35, z1 - 0.35, 0x33261b), 'up'));
  const step = detail === 'low' ? 3 : 1.5;
  const [wide, deep] = [x1 - x0, z1 - z0];
  const count = Math.round((Math.max(wide, deep) - 0.6) / step);
  for (let index = 0; index < count; index += 1) {
    const along = 0.3 + ((Math.max(wide, deep) - 0.6) * (index + 0.5)) / count;
    // 左邊那一道種得靠裡面一點，葉子才不會伸出基地。
    const [x, z] = wide > deep ? [x0 + along, (z0 + z1) / 2] : [x1 - 0.8, z0 + along];
    const leaf = index % 4 === 1 ? 0xb0392f : [0x4f7a3c, 0x44703a, 0x5f8a45][index % 3] ?? 0x4f7a3c;
    parts.leaves.push(shrub((detail === 'low' ? 0.92 : 0.85) * (0.9 + 0.25 * rng()), x, 2.05, z, leaf, detail, Math.round(x * 13 + z * 7) + 900));
  }
}

function patio(parts: Parts, lampsLit: boolean, detail: VehicleDetail, rng: Rng): void {
  for (const [x, z] of [[-54.6, -18], [-46, -18], [-54.6, -7], [-46, -7]] as const) {
    umbrellaTable(parts, x, z, rng() * 0.8, detail, rng);
  }
  planter(parts, -61, -52.4, -1.7, 0, detail, rng);
  planter(parts, -47.6, -39, -1.7, 0, detail, rng);
  planter(parts, -61, -58.5, -24, -1.7, detail, rng);
  // 後面的矮欄杆。
  for (const y of [1.6, 3.1]) {
    parts.metal.push(only(block(-58.5, -39, y, y + 0.12, -23.86, -23.74, 0x3a4040), 'front', 'back', 'up'));
  }
  for (let x = -58.5; x < -38.9; x += detail === 'low' ? 4.85 : 2.425) {
    parts.metal.push(only(block(x, x + 0.1, 0, 3.1, -23.85, -23.75, 0x3a4040), 'front', 'back', 'left', 'right'));
  }
  const top = 11.4;
  const poles = [[-60.2, -0.8], [-39.8, -0.8], [-60.2, -12], [-60.2, -23.2], [-39.8, -23.2]] as const;
  for (const [x, z] of poles) {
    parts.metal.push(tube(0.07, 0.09, top + 0.3, x, 0, z, 0x2c3131, 6), tube(0.02, 0.13, 0.18, x, top + 0.3, z, 0x2c3131, 6));
  }
  // 繞一圈，中間再斜著拉兩條。
  const lines = [[0, 1], [0, 2], [2, 3], [3, 4], [1, 4], [2, 1], [2, 4]] as const;
  for (const [from, to] of detail === 'low' ? lines.slice(0, 5) : lines) {
    stringLights(parts, [poles[from][0], top, poles[from][1]], [poles[to][0], top, poles[to][1]], lampsLit, detail);
  }
}

/** 門口的東西：兩盆修過的灌木、長椅、賣報紙的箱子。 */
function walkway(parts: Parts, detail: VehicleDetail): void {
  pottedShrub(parts, -15.4, 0.6, 0.95, 0x2a2b2c, 0x44703a, detail, 31);
  pottedShrub(parts, -2.5, 0.6, 0.95, 0x2a2b2c, 0x4f7a3c, detail, 32);
  bench(parts, 12.6);
  newspaperBox(parts, -19.4, 0xa3281f);
  newspaperBox(parts, -21.3, 0x2b5f8a);
}

// ── 合起來 ───────────────────────────────────────────────────────────────

export function createDiner({ detail, lampsLit }: BuildingOptions): Group {
  const parts = createParts();
  const rng = createRng(0xd14e);
  walls(parts, lampsLit, detail, rng);
  porch(parts, lampsLit, detail, rng);
  awning(parts, lampsLit, detail, rng);
  roofs(parts, detail);
  roofSign(parts, lampsLit, detail);
  kitchenSide(parts, lampsLit, detail);
  patio(parts, lampsLit, detail, rng);
  walkway(parts, detail);
  parts.inside.push(...dinerInterior(lampsLit, detail));
  return assembleBuilding('diner', parts, {
    detail,
    lampsLit,
    covers: [{ x0: -CORNER, x1: CORNER, y: 9.4 }],
    blocks: [
      { x0: -36, x1: 36, front: 0, back: -44, top: TOP },
      // 屋頂上的招牌。
      { x0: 1, x1: 35, front: SIGN_Z + 0.8, back: SIGN_Z - 0.6, base: 17, top: 29 },
    ],
  });
}
