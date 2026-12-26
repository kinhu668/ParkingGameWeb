// 一塊地上的東西：擋土牆與平台、門前的石階、維多利亞式的房子（docs/web-c3-plan.md §9）。全部用程式組出來，頂點顏色。
// 單位是英尺。本地座標：原點在正面（人行道內緣）的中點、y = 0 是平台；+X 是面向街道時的右手邊、−Z 朝街道、+Z 往後院。
// 房子完全水平、垂直；只有伸到地底下的地基與石階的級數跟著坡度變。
import { ConeGeometry, BufferAttribute, BufferGeometry, Color, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { VehicleDetail } from '../render/quality';
import { tinted } from './lotProps';
import { createRng } from '../core/rng';
import { createLeafCluster } from './foliage';
import { bar, box, cylinder } from './partShapes';
import { windowPane } from './windowGlass';
import { LOT_DEPTH_FT, type VictorianLot, type VictorianPalette } from './victorianRow';

/**
 * 一塊地的零件：上漆的木頭、屋頂與山牆的瓦片、石頭、玻璃、葉子；fine 是上漆的小東西（窗套、雨淋板、托架），與 painted
 * 同一個材質但不投影。stains 是貼在牆前面的半透明水痕（頂點顏色帶透明度）。
 */
export interface LotParts {
  readonly painted: BufferGeometry[];
  readonly fine: BufferGeometry[];
  readonly roof: BufferGeometry[];
  readonly stone: BufferGeometry[];
  readonly glass: BufferGeometry[];
  readonly leaves: BufferGeometry[];
  readonly stains: BufferGeometry[];
}

/** 正面牆離人行道多遠；門廊與石階在這一段裡。 */
export const HOUSE_SETBACK_FT = 12;
export const PORCH_FT = 4;
/** 主樓層、二樓的地板與屋簷的高度。 */
const FIRST_FLOOR_FT = 4;
const SECOND_FLOOR_FT = 15;
const EAVE_FT = 25.5;
const BAY_DEPTH_FT = 3;
/** 門廊那一側佔多寬；其餘是凸窗。 */
const ENTRY_FT = 9;
const STAIR_WIDTH_FT = 5;
const RISER_FT = 0.68;

const STONE = [0xb8b1a2, 0xa79d8c, 0xc4b9a4] as const;
const STEP_COLOR = 0xc9c2b4;
const ROOF_COLORS = [0x4a4d55, 0x57504c, 0x3f474c] as const;
const FLOWER_COLOR = 0xc8607e;
const LEAF_COLORS = [0x4f7a3c, 0x5f8a45, 0x476e3a, FLOWER_COLOR, 0x557f3f] as const;

type Outline = readonly (readonly [number, number])[];

/** 凸多邊形（x, z）從 y0 拉到 y1 的柱體，每一面的法線是平的。 */
export function prism(outline: Outline, y0: number, y1: number, color: number): BufferGeometry {
  const middleX = outline.reduce((sum, [x]) => sum + x, 0) / outline.length;
  const middleZ = outline.reduce((sum, [, z]) => sum + z, 0) / outline.length;
  const faces: Vector3[][] = outline.map(([x, z], index) => {
    const [nextX, nextZ] = outline[(index + 1) % outline.length] ?? [x, z];
    return [new Vector3(x, y0, z), new Vector3(nextX, y0, nextZ), new Vector3(nextX, y1, nextZ), new Vector3(x, y1, z)];
  });
  faces.push(
    outline.map(([x, z]) => new Vector3(x, y0, z)),
    outline.map(([x, z]) => new Vector3(x, y1, z)),
  );
  return polygons(faces, color, new Vector3(middleX, (y0 + y1) / 2, middleZ));
}

/** 凸多邊形（x, y）從 z0 拉到 z1：山牆、屋頂板、石階的側牆。 */
function slab(outline: Outline, z0: number, z1: number, color: number): BufferGeometry {
  return prism(outline.map(([x, y]) => [x, -y] as const), z0, z1, color).rotateX(Math.PI / 2);
}

/** 一組凸多邊形面（color 可以每一面不同）。給 inside 時每一面都朝離開它的方向；不給就照頂點的順序（逆時針是正面）。 */
export function polygons(
  faces: readonly (readonly Vector3[])[],
  color: number | readonly number[],
  inside?: Vector3,
): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const paint = new Color();
  for (const [faceIndex, face] of faces.entries()) {
    const [a, b, c] = face;
    if (a === undefined || b === undefined || c === undefined) {
      continue;
    }
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    const flipped = inside !== undefined && normal.dot(a.clone().sub(inside)) < 0;
    if (flipped) {
      normal.negate();
    }
    const first = positions.length / 3;
    paint.setHex(typeof color === 'number' ? color : (color[faceIndex] ?? 0xffffff));
    for (const point of face) {
      positions.push(point.x, point.y, point.z);
      normals.push(normal.x, normal.y, normal.z);
      colors.push(paint.r, paint.g, paint.b);
    }
    for (let index = 1; index + 1 < face.length; index += 1) {
      indices.push(first, first + (flipped ? index + 1 : index), first + (flipped ? index : index + 1));
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  geometry.setIndex(indices);
  return geometry;
}

/** 曬舊的漆：依這棟房子的新舊往灰米色褪一點，再暗一點。 */
function faded(color: number, age: number): number {
  return new Color(color).lerp(new Color(0xa89f8e), 0.12 + 0.2 * age).multiplyScalar(0.94 - 0.12 * age).getHex();
}

/** 顏色乘上明暗。 */
export function shade(color: number, scale: number): number {
  const channel = (shift: number): number => Math.min(255, Math.round(((color >> shift) & 255) * scale)) << shift;
  return channel(16) | channel(8) | channel(0);
}

/** 兩個顏色之間。 */
export const mixed = (from: number, to: number, t: number): number => new Color(from).lerp(new Color(to), t).getHex();

/**
 * 橫的雨淋板：沿著牆的平面圖（從左到右，外面在 −Z 那一側）一條一條疊上去，下緣凸出、底下一道暗線。
 * 每一塊板子的深淺略有不同；牆腳與簷下積灰，比較暗。
 * @param seed 決定每塊板子的深淺與接縫
 * @param jointed 長的板子在中間隨意接一次（近看才需要）
 */
function clapboards(
  path: Outline,
  y0: number,
  y1: number,
  exposure: number,
  color: number,
  seed: number,
  jointed: boolean,
): BufferGeometry {
  const lipFt = 0.15;
  const rng = createRng(seed);
  const paints: number[] = [];
  const unders: number[] = [];
  const boards: Vector3[][] = [];
  const lips: Vector3[][] = [];
  const courses = Math.round((y1 - y0) / exposure);
  const height = (y1 - y0) / courses;
  for (let course = 0; course < courses; course += 1) {
    const low = y0 + course * height;
    const high = low + height;
    const grime = 1 - 0.2 * Math.max(0, 1 - (low - y0) / 2.4) - 0.14 * Math.max(0, 1 - (y1 - high) / 1.8);
    for (let index = 0; index + 1 < path.length; index += 1) {
      const [ax, az] = path[index] ?? [0, 0];
      const [bx, bz] = path[index + 1] ?? [0, 0];
      const length = Math.hypot(bx - ax, bz - az);
      // 牆的外法線：從左走到右時的右手邊（−Z）。
      const nx = (bz - az) / length;
      const nz = -(bx - ax) / length;
      const at = (t: number, y: number, out: number): Vector3 =>
        new Vector3(ax + (bx - ax) * t + nx * out, y, az + (bz - az) * t + nz * out);
      const back = 0.02;
      const joint = 0.25 + 0.5 * rng();
      const spans = jointed && length > 6 ? [[0, joint], [joint, 1]] as const : [[0, 1]] as const;
      for (const [from, to] of spans) {
        boards.push([at(to, low, lipFt), at(from, low, lipFt), at(from, high, back), at(to, high, back)]);
        lips.push([at(to, low, back), at(from, low, back), at(from, low, lipFt), at(to, low, lipFt)]);
        // 少數幾塊是後來換過或特別舊的。
        const odd = rng() < 0.06 ? 0.16 * (rng() * 2 - 1) : 0;
        const tone = grime * (1 + 0.07 * (rng() * 2 - 1) + odd);
        paints.push(shade(color, tone));
        unders.push(shade(color, 0.45 * tone));
      }
    }
  }
  const inside = new Vector3(0, y1 + 500, 1000);
  return mergeGeometries([polygons(boards, paints, inside), polygons(lips, unders, inside)]);
}

/** 把一組零件從牆面座標（原點在牆面上、−Z 朝外）擺到房子上：中心 (x, z)、朝外的方向繞 Y 轉 turnRad。 */
function mount(parts: readonly BufferGeometry[], x: number, z: number, turnRad: number): void {
  for (const part of parts) {
    part.rotateY(turnRad).translate(x, 0, z);
  }
}

/**
 * 從 y 往下流的幾道水痕：牆面座標（−Z 朝外），上緣最深、往下淡掉。長短與位置由 seed 決定。
 * @param out 離牆面多遠（要在雨淋板的下緣外面）
 */
export function drips(width: number, y: number, count: number, reach: number, out: number, seed: number): BufferGeometry {
  const rng = createRng(seed);
  const positions = new Float32Array(count * 12);
  const normals = new Float32Array(count * 12);
  const colors = new Float32Array(count * 16);
  const indices: number[] = [];
  for (let drip = 0; drip < count; drip += 1) {
    const x = (rng() - 0.5) * width;
    const half = 0.08 + 0.22 * rng();
    const bottom = y - reach * (0.3 + 0.7 * rng());
    const strength = 0.18 + 0.27 * rng();
    // 順序：右下、左下、左上、右上（從外面看是逆時針）。
    [[x + half * 0.5, bottom, 0], [x - half * 0.5, bottom, 0], [x - half, y, strength], [x + half, y, strength]].forEach(
      ([px = 0, py = 0, alpha = 0], corner) => {
        const vertex = drip * 4 + corner;
        positions.set([px, py, -out], vertex * 3);
        normals.set([0, 0, -1], vertex * 3);
        colors.set([1, 1, 1, alpha], vertex * 4);
      },
    );
    const first = drip * 4;
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(normals, 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 4));
  geometry.setIndex(indices);
  return geometry;
}

interface WindowSpec {
  readonly x: number;
  readonly z: number;
  readonly turnRad?: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** 窗頂的裝飾：平的窗楣、三角楣，或弧形的窗楣。 */
  readonly crown?: 'flat' | 'pediment' | 'arch';
  /** 窗簾拉下多少（0–1）。 */
  readonly blind: number;
}

/** 一扇上下拉窗：玻璃、深色窗框、淺色的窗套、窗台與窗楣。 */
function addWindow(out: LotParts, palette: VictorianPalette, spec: WindowSpec): void {
  const { y, width, height } = spec;
  const half = width / 2;
  const seed = Math.abs(Math.sin(spec.x * 12.9 + spec.y * 78.2 + spec.z * 37.7 + palette.body * 0.013));
  const glass = windowPane(width, height, 0, y, -0.17, seed, spec.blind);
  const trim = [
    // 窗套比玻璃凸出一截：玻璃看起來是縮在裡面的。
    box(0.45, height, 0.66, -half - 0.2, y, -0.24, palette.trim),
    box(0.45, height, 0.66, half + 0.2, y, -0.24, palette.trim),
    box(width + 1.3, 0.35, 0.75, 0, y - 0.35, -0.2, palette.trim),
    box(width + 0.9, 0.6, 0.7, 0, y + height, -0.26, palette.trim),
    box(width + 1.5, 0.25, 0.95, 0, y + height + 0.6, -0.25, palette.trim),
    // 上下兩扇的框。
    box(width, 0.22, 0.26, 0, y + height * 0.5 - 0.1, -0.12, palette.accent),
    box(width, 0.2, 0.24, 0, y, -0.12, palette.accent),
    box(width, 0.2, 0.24, 0, y + height - 0.2, -0.12, palette.accent),
  ];
  if (spec.crown === 'pediment') {
    const top = y + height + 0.85;
    trim.push(slab([[-half - 0.8, top], [half + 0.8, top], [0, top + 1.1]], -0.7, 0, palette.trim));
  } else if (spec.crown === 'arch') {
    // 弧形的窗楣，中間一塊拱心石。
    const top = y + height + 0.85;
    const arc = (reach: number, rise: number): [number, number][] =>
      Array.from({ length: 9 }, (_, index) => {
        const angle = (index / 8) * Math.PI;
        return [Math.cos(angle) * reach, top + Math.sin(angle) * rise];
      });
    trim.push(
      slab(arc(half + 0.75, 1.15), -0.7, 0, palette.trim),
      slab(arc(half + 0.2, 0.75), -0.78, -0.7, palette.accent),
      box(0.45, 1.3, 0.3, 0, top + 0.05, -0.75, palette.trim),
    );
  }
  const stain = drips(width + 1, y - 0.35, 4, 3.2, 0.2, Math.abs(spec.x * 971 + spec.y * 3571 + spec.z * 131));
  mount([glass, stain, ...trim], spec.x, spec.z, spec.turnRad ?? 0);
  out.stains.push(stain);
  out.glass.push(glass);
  out.fine.push(...trim);
}

/** 挑檐下的一排托架。 */
function addBrackets(out: LotParts, from: number, to: number, z: number, top: number, spacing: number, color: number): void {
  const count = Math.max(2, Math.round((to - from) / spacing));
  for (let index = 0; index <= count; index += 1) {
    const x = from + ((to - from) * index) / count;
    out.fine.push(box(0.34, 1.3, 0.5, x, top - 1.3, z - 0.25, color), box(0.34, 0.6, 1.1, x, top - 0.6, z - 0.55, color));
  }
}

/** 一叢灌木：葉團乘上顏色。開花的那幾叢只有一部分是花，其餘還是綠葉。 */
export function shrub(
  radius: number,
  x: number,
  y: number,
  z: number,
  color: number,
  detail: VehicleDetail,
  seed: number,
): BufferGeometry {
  const rng = createRng(seed);
  const geometry = createLeafCluster(rng, detail === 'low' ? { cards: 22, cardSize: 1, clumps: 1 } : { cards: 46, cardSize: 0.72, clumps: 1 });
  const colors = geometry.getAttribute('color');
  const paint = new Color(color);
  const leaf = new Color(LEAF_COLORS[0]);
  for (let index = 0; index < colors.count; index += 4) {
    const { r, g, b } = color === FLOWER_COLOR && rng() < 0.55 ? leaf : paint;
    for (let corner = index; corner < index + 4; corner += 1) {
      colors.setXYZ(corner, colors.getX(corner) * r, colors.getY(corner) * g, colors.getZ(corner) * b);
    }
  }
  return geometry.scale(radius, radius * (0.85 + 0.35 * rng()), radius).translate(x, y, z);
}

/** 車庫（英尺，本地座標）：門的地板比門前最高的人行道高一點點，屋頂是凸窗前面的露台。 */
export function garageOf(
  lot: VictorianLot,
): { readonly centerX: number; readonly widthFt: number; readonly floorFt: number; readonly topFt: number } | undefined {
  if (!lot.garage) {
    return undefined;
  }
  const widthFt = 10;
  // 下坡那一側，離平台的落差最大。
  const centerX = Math.sign(lot.groundSlope) * -(lot.widthFt / 2 - widthFt / 2);
  const floorFt = lot.groundFt - lot.baseFt + lot.groundSlope * centerX + (Math.abs(lot.groundSlope) * widthFt) / 2 + 0.05;
  return { centerX, widthFt, floorFt, topFt: Math.min(floorFt + 7.9, 5.3) };
}

/** 車庫：門框、分格的捲門、門上一排小窗，屋頂的露台與欄杆。 */
function addGarage(out: LotParts, lot: VictorianLot, foot: number, detail: VehicleDetail): void {
  const garage = garageOf(lot);
  if (garage === undefined) {
    return;
  }
  const { centerX, widthFt, floorFt, topFt } = garage;
  const { palette, variant } = lot;
  const doorWidth = widthFt - 1.6;
  const doorTop = topFt - 0.9;
  const color = (variant * 31) % 1 < 0.5 ? palette.trim : palette.accent;
  out.painted.push(
    box(widthFt, topFt - foot, HOUSE_SETBACK_FT - 0.5, centerX, foot, HOUSE_SETBACK_FT / 2 + 0.25, shade(palette.body, 0.72)),
    box(widthFt, 0.9, 0.7, centerX, doorTop, 0.35, palette.trim),
    box(widthFt + 0.2, 0.35, HOUSE_SETBACK_FT + 0.1, centerX, topFt, HOUSE_SETBACK_FT / 2 - 0.05, palette.trim),
    box(widthFt, 0.3, 0.3, centerX, topFt + 2.9, 0.25, palette.trim),
  );
  out.stone.push(box(widthFt, floorFt - foot, 0.7, centerX, foot, 0.35, STEP_COLOR));
  for (const side of [-1, 1]) {
    out.painted.push(
      box(0.8, doorTop - floorFt, 0.7, centerX + side * (widthFt / 2 - 0.4), floorFt, 0.35, palette.trim),
      box(0.5, 3.4, 0.5, centerX + side * (widthFt / 2 - 0.25), topFt, 0.25, palette.trim),
    );
  }
  out.fine.push(box(doorWidth, doorTop - floorFt, 0.12, centerX, floorFt, 0.46, shade(color, 0.8)));
  // 捲門分四段：上面一段是小窗，其餘凸出來的門板。
  const rows = 4;
  const rowFt = (doorTop - floorFt) / rows;
  const columns = detail === 'low' ? 2 : 4;
  const cell = doorWidth / columns;
  for (let column = 0; column < columns; column += 1) {
    const x = centerX - doorWidth / 2 + (column + 0.5) * cell;
    for (let row = 0; row < rows - 1; row += 1) {
      out.fine.push(box(cell - 0.35, rowFt - 0.3, 0.08, x, floorFt + row * rowFt + 0.15, 0.37, color));
    }
    out.glass.push(windowPane(cell - 0.5, rowFt - 0.6, x, floorFt + (rows - 1) * rowFt + 0.3, 0.38, variant, 0));
  }
  const balusters = Math.round(widthFt / (detail === 'low' ? 1.6 : 0.7));
  for (let index = 1; index < balusters; index += 1) {
    out.fine.push(box(0.18, 2.6, 0.18, centerX - widthFt / 2 + (index * widthFt) / balusters, topFt + 0.35, 0.25, palette.trim));
  }
  const stain = drips(doorWidth, doorTop + 0.1, 5, 2.4, -0.3, variant * 1e6 + 7).translate(centerX, 0, 0);
  out.stains.push(stain);
}

/** 門牌的數字：七段，從左上起順時針是 a b c d e f，中間是 g。 */
const DIGIT_SEGMENTS = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'] as const;

/** 門牌：淺色的底板上三、四個深色數字，朝 −Z；(x, y, z) 是底板正面的中心。 */
function houseNumber(value: number, x: number, y: number, z: number): BufferGeometry[] {
  const digits = [...String(value)];
  const [width, height, line] = [0.36, 0.72, 0.1];
  const pitch = 0.56;
  const parts = [box(digits.length * pitch + 0.3, height + 0.36, 0.08, x, y - height / 2 - 0.18, z + 0.05, 0xe9e2cf)];
  digits.forEach((digit, index) => {
    // 從外面看左邊是 +X。
    const center = x + ((digits.length - 1) / 2 - index) * pitch;
    const segments = {
      a: [0, height / 2, true], b: [-1, height / 4, false], c: [-1, -height / 4, false], d: [0, -height / 2, true],
      e: [1, -height / 4, false], f: [1, height / 4, false], g: [0, 0, true],
    } as const;
    for (const segment of DIGIT_SEGMENTS[Number(digit)] ?? '') {
      const [across, up, flat] = segments[segment as keyof typeof segments];
      const tall = flat ? line : height / 2 + line;
      parts.push(
        box(flat ? width + line : line, tall, 0.05, center + (across * width) / 2, y + up - tall / 2, z - 0.01, 0x26221e),
      );
    }
  });
  return parts;
}

/** 擋土牆、平台與草木。stairX 是石階的中心（花園沒有石階）。 */
function addTerrace(out: LotParts, lot: VictorianLot, foot: number, stairX: number | undefined, detail: VehicleDetail): void {
  const half = lot.widthFt / 2;
  const stone = STONE[Math.floor(lot.variant * STONE.length)] ?? STONE[0];
  const leftEnd = stairX === undefined ? half : stairX - STAIR_WIDTH_FT / 2 - 0.7;
  const rightStart = stairX === undefined ? half : stairX + STAIR_WIDTH_FT / 2 + 0.7;
  // 車庫佔掉下坡那一端的擋土牆。
  const garage = garageOf(lot);
  const leftStart = garage !== undefined && garage.centerX < 0 ? -half + garage.widthFt : -half;
  const rightEnd = garage !== undefined && garage.centerX > 0 ? half - garage.widthFt : half;
  const houseFront = HOUSE_SETBACK_FT - PORCH_FT;
  out.stone.push(box(lot.widthFt, -foot, LOT_DEPTH_FT - houseFront, 0, foot, (LOT_DEPTH_FT + houseFront) / 2, stone));
  for (const [from, to] of [[leftStart, leftEnd], [rightStart, rightEnd]] as const) {
    const width = to - from;
    if (width < 0.6) {
      continue;
    }
    const middle = (from + to) / 2;
    out.stone.push(
      box(width, -foot, houseFront, middle, foot, houseFront / 2, stone),
      // 牆頂的壓條：水平的一道亮線，與斜的人行道夾出一個楔形。
      box(width, 0.45, 1.1, middle, -0.1, 0.4, shade(stone, 1.18)),
    );
    const stains = drips(width - 0.6, -0.1, Math.ceil(width * 0.9), 2.6, 0.03, lot.variant * 1e6 + middle);
    out.stains.push(stains.translate(middle, 0, 0));
    const plants = Math.floor(width / (detail === 'low' ? 3.4 : 1.7));
    for (let index = 0; index < plants; index += 1) {
      const draw = (lot.variant * 97 + index * 0.618 + from) % 1;
      const radius = 0.8 + 0.35 * Math.abs(draw);
      const color = LEAF_COLORS[(index + Math.floor(lot.variant * 40)) % LEAF_COLORS.length] ?? LEAF_COLORS[0];
      out.leaves.push(
        shrub(radius * 1.25, from + ((index + 0.5) * width) / plants, 0.6, 2.2 + 0.5 * (index % 2), color, detail, lot.variant * 1e6 + index),
      );
    }
  }
}

/** 門前的石階、側牆與扶手。 */
function addStoop(out: LotParts, lot: VictorianLot, foot: number, stairX: number): void {
  const stone = STONE[Math.floor(lot.variant * STONE.length)] ?? STONE[0];
  const run = HOUSE_SETBACK_FT - PORCH_FT;
  // 石階腳下最高的那一點人行道（上坡那一側）：第一階從那裡算起，整個踏面都在人行道上面。
  const ground = lot.groundFt - lot.baseFt + lot.groundSlope * stairX + (Math.abs(lot.groundSlope) * STAIR_WIDTH_FT) / 2;
  const rise = FIRST_FLOOR_FT - ground;
  const steps = Math.ceil(rise / RISER_FT);
  for (let step = 0; step < steps; step += 1) {
    const z0 = (step * run) / steps;
    const top = ground + ((step + 1) * rise) / steps;
    out.stone.push(box(STAIR_WIDTH_FT, top - foot, run - z0, stairX, foot, (run + z0) / 2, STEP_COLOR));
  }
  for (const side of [-1, 1]) {
    const x = stairX + side * (STAIR_WIDTH_FT / 2 + 0.35);
    const wall = slab([[0, foot], [run + 0.2, foot], [run + 0.2, FIRST_FLOOR_FT + 0.5], [0, ground + 1.2]], -0.35, 0.35, stone);
    // slab 的輪廓在 (x, y)；轉 −90° 之後沿著 +Z 往後院走。
    out.stone.push(wall.rotateY(-Math.PI / 2).translate(x, 0, 0));
    const { trim } = lot.palette;
    out.painted.push(
      box(0.55, 3.6, 0.55, x, ground + 0.9, 0.45, trim),
      bar([x, ground + 4.1, 0.45], [x, FIRST_FLOOR_FT + 3.3, run + 0.3], 0.3, trim),
    );
    for (let index = 1; index < 7; index += 1) {
      const t = index / 7;
      const y = ground + 1.1 + t * (FIRST_FLOOR_FT - ground - 0.7);
      out.painted.push(box(0.16, 2.9, 0.16, x, y, 0.45 + t * (run - 0.15), trim));
    }
  }
}

/** 門廊：柱子、簷部、三角楣與大門。 */
function addPorch(out: LotParts, palette: VictorianPalette, x: number, width: number): void {
  const front = HOUSE_SETBACK_FT - PORCH_FT;
  const wall = HOUSE_SETBACK_FT;
  const middle = (front + wall) / 2;
  const beam = FIRST_FLOOR_FT + 8.2;
  const { trim, accent } = palette;
  out.painted.push(
    box(width - 0.3, FIRST_FLOOR_FT - 0.4, PORCH_FT - 0.3, x, 0, middle, shade(palette.body, 0.72)),
    box(width, 0.4, PORCH_FT, x, FIRST_FLOOR_FT - 0.4, middle, trim),
  );
  for (const side of [-1, 1]) {
    const columnX = x + side * (width / 2 - 0.55);
    out.painted.push(
      box(0.95, 0.9, 0.95, columnX, FIRST_FLOOR_FT, front + 0.55, trim),
      cylinder(0.27, 0.34, 6.6, columnX, FIRST_FLOOR_FT + 0.9, front + 0.55, trim, 10),
      box(0.95, 0.7, 0.95, columnX, beam - 0.7, front + 0.55, trim),
      // 柱頭兩側的弧形托架，用斜撐代替。
      bar([columnX, beam - 1.7, front + 0.5], [columnX - side * 1.5, beam - 0.1, front + 0.5], 0.24, accent),
    );
  }
  const half = width / 2;
  out.painted.push(
    box(width, 1, PORCH_FT, x, beam, middle, trim),
    box(width + 0.05, 0.3, 0.2, x, beam + 0.35, front - 0.06, accent),
    box(width + 0.7, 0.35, PORCH_FT + 0.5, x, beam + 1, middle - 0.25, trim),
    slab([[x - half - 0.3, beam + 1.35], [x + half + 0.3, beam + 1.35], [x, beam + 3.9]], front - 0.3, wall, trim),
    slab([[x - half + 1, beam + 1.6], [x + half - 1, beam + 1.6], [x, beam + 3.3]], front - 0.42, front - 0.3, accent),
    // 大門：深色的雙扇門、淺色的門套。
    box(5.4, 7.7, 0.3, x, FIRST_FLOOR_FT, wall - 0.12, trim),
    box(3.8, 6.2, 0.3, x, FIRST_FLOOR_FT, wall - 0.3, accent),
    box(0.12, 6.2, 0.1, x, FIRST_FLOOR_FT, wall - 0.48, shade(accent, 0.6)),
  );
  out.glass.push(
    windowPane(3.8, 0.9, x, FIRST_FLOOR_FT + 6.4, wall - 0.4, 0.3, 0),
    windowPane(1.1, 2.6, x - 0.95, FIRST_FLOOR_FT + 3, wall - 0.51, 0.3, 0),
    windowPane(1.1, 2.6, x + 0.95, FIRST_FLOOR_FT + 3, wall - 0.51, 0.3, 0),
  );
}

/** 凸窗的平面圖（從左到右）：兩側斜 45°、正面平。 */
function bayOutline(centerX: number, outerWidth: number, grow = 0): [number, number][] {
  const half = outerWidth / 2 + grow;
  const front = HOUSE_SETBACK_FT - BAY_DEPTH_FT - grow;
  return [
    [centerX - half, HOUSE_SETBACK_FT],
    [centerX - half + BAY_DEPTH_FT, front],
    [centerX + half - BAY_DEPTH_FT, front],
    [centerX + half, HOUSE_SETBACK_FT],
  ];
}

/** 陡山牆：木瓦、屋頂板、封簷板、放射狀的浮雕與閣樓的窗。 */
function addGable(out: LotParts, lot: VictorianLot, half: number, roof: number, detail: VehicleDetail): void {
  const { palette } = lot;
  const wall = HOUSE_SETBACK_FT;
  const height = half * 1.3;
  const apex = EAVE_FT + height;
  out.roof.push(
    slab([[-half, EAVE_FT], [half, EAVE_FT], [0, apex]], wall, LOT_DEPTH_FT - 1, palette.shingle),
  );
  for (const side of [-1, 1]) {
    /** 沿著屋頂斜面的一塊板：厚 thick、上緣高出屋脊線 lift、往外挑 overhang。 */
    const plank = (lift: number, thick: number, overhang: number, z0: number, z1: number, color: number): BufferGeometry => {
      const outX = side * (half + overhang);
      const outY = EAVE_FT - (overhang * height) / half + lift;
      return slab([[0, apex + lift], [outX, outY], [outX, outY - thick], [0, apex + lift - thick]], z0, z1, color);
    };
    out.roof.push(plank(0.75, 0.75, 0.8, wall - 2, LOT_DEPTH_FT - 0.5, roof));
    out.painted.push(
      plank(0.55, 1.5, 0.75, wall - 2.3, wall - 1.9, palette.trim),
      plank(-1.0, 0.35, 0.3, wall - 2.2, wall - 1.95, palette.accent),
    );
  }
  // 山牆底的橫帶與托架。
  out.painted.push(
    box(2 * half + 0.6, 0.9, 1.5, 0, EAVE_FT - 0.3, wall - 0.7, palette.trim),
    box(0.5, 2.6, 0.5, 0, apex - 0.2, wall - 2.1, palette.trim),
  );
  addBrackets(out, -half + 0.5, half - 0.5, wall, EAVE_FT - 0.3, detail === 'low' ? 5 : 2.2, palette.accent);
  // 放射狀的木條，像太陽。
  const sunY = EAVE_FT + height * 0.62;
  for (let ray = 0; ray < 7; ray += 1) {
    const angle = ((ray + 0.5) / 7) * Math.PI;
    const reach = ray === 3 ? 2.7 : 2.1;
    out.painted.push(
      bar([0, sunY, wall - 0.3], [Math.cos(angle) * reach, sunY + Math.sin(angle) * reach, wall - 0.3], 0.3, palette.trim),
    );
  }
  out.painted.push(box(5.6, 0.4, 0.7, 0, sunY - 0.4, wall - 0.3, palette.trim));
  for (const [x, width, windowHeight] of [[-2.7, 1.6, 4], [0, 2.3, 4.6], [2.7, 1.6, 4]] as const) {
    addWindow(out, palette, { x, z: wall, y: EAVE_FT + 2, width, height: windowHeight, blind: 0 });
  }
}

/** 平屋頂：女兒牆前面一道厚重的簷口，中間一塊小三角楣。 */
function addCornice(out: LotParts, lot: VictorianLot, half: number, bayX: number, bayWidth: number, detail: VehicleDetail): void {
  const { trim, accent, body } = lot.palette;
  const wall = HOUSE_SETBACK_FT;
  const top = EAVE_FT + 3.4;
  const width = 2 * half;
  out.painted.push(
    box(width, top - EAVE_FT, LOT_DEPTH_FT - 1 - wall, 0, EAVE_FT, (LOT_DEPTH_FT - 1 + wall) / 2, body),
    box(width + 0.2, 2.2, 0.5, 0, EAVE_FT + 0.4, wall - 0.2, trim),
    box(width + 0.7, 0.55, 2.6, 0, top - 0.5, wall - 1, trim),
    box(width + 0.4, 0.4, 2, 0, top - 0.9, wall - 0.8, accent),
    box(width + 0.5, 0.35, 0.8, 0, EAVE_FT, wall - 0.3, trim),
    prism(bayOutline(bayX, bayWidth, 1.1), top - 0.5, top + 0.1, trim),
    prism(bayOutline(bayX, bayWidth, 0.3), EAVE_FT, top - 0.5, trim),
  );
  addBrackets(out, -half + 0.5, half - 0.5, wall - 0.4, top - 0.9, detail === 'low' ? 5 : 1.9, accent);
  addBrackets(
    out,
    bayX - bayWidth / 2 + BAY_DEPTH_FT + 0.2,
    bayX + bayWidth / 2 - BAY_DEPTH_FT - 0.2,
    wall - BAY_DEPTH_FT - 0.3,
    top - 0.5,
    2,
    accent,
  );
  out.painted.push(
    slab([[bayX - 4.4, top + 0.1], [bayX + 4.4, top + 0.1], [bayX, top + 3.2]], wall - 3.6, wall - 2.6, trim),
    slab([[bayX - 2.9, top + 0.45], [bayX + 2.9, top + 0.45], [bayX, top + 2.5]], wall - 3.75, wall - 3.6, accent),
  );
}

/** 轉角的塔樓：凸窗往上長成八角塔，尖屋頂。後面的房子是一道較低的山牆。 */
function addTurret(out: LotParts, lot: VictorianLot, bayX: number, bayWidth: number, roof: number): void {
  const { palette } = lot;
  const radius = bayWidth / 2 - 0.4;
  const centerZ = HOUSE_SETBACK_FT + radius * 0.92 - BAY_DEPTH_FT;
  const octagon = (r: number): [number, number][] =>
    Array.from({ length: 8 }, (_, index) => {
      const angle = ((index + 0.5) / 8) * 2 * Math.PI;
      return [bayX + (r * Math.cos(angle)) / Math.cos(Math.PI / 8), centerZ + (r * Math.sin(angle)) / Math.cos(Math.PI / 8)];
    });
  const top = EAVE_FT + 7.5;
  const flat = radius * 0.92;
  out.roof.push(
    prism(octagon(flat), EAVE_FT - 0.5, top, palette.shingle),
    tinted(new ConeGeometry(flat + 1.3, 11, 8).rotateY(Math.PI / 8).translate(bayX, top + 5.9, centerZ), roof),
  );
  out.painted.push(
    prism(octagon(flat + 0.6), EAVE_FT - 0.5, EAVE_FT + 0.4, palette.trim),
    prism(octagon(flat + 0.4), top - 0.9, top - 0.3, palette.accent),
    prism(octagon(flat + 1), top - 0.3, top + 0.4, palette.trim),
    box(0.3, 2.4, 0.3, bayX, top + 11, centerZ, palette.trim),
  );
  for (const turn of [-1, 0, 1]) {
    const angle = (turn * Math.PI) / 4;
    addWindow(out, palette, {
      x: bayX - Math.sin(angle) * flat,
      z: centerZ - Math.cos(angle) * flat,
      turnRad: angle,
      y: EAVE_FT + 1.6,
      width: 2.2,
      height: 3.6,
      blind: 0,
    });
  }
}

function addHouse(out: LotParts, lot: VictorianLot, entrySide: number, detail: VehicleDetail): void {
  const { palette, variant } = lot;
  const half = lot.widthFt / 2 - 0.25;
  const wall = HOUSE_SETBACK_FT;
  const depth = LOT_DEPTH_FT - 1 - wall;
  const roof = ROOF_COLORS[Math.floor(variant * 7) % ROOF_COLORS.length] ?? ROOF_COLORS[0];
  const entryX = entrySide * (half - ENTRY_FT / 2);
  const bayWidth = Math.min(2 * half - ENTRY_FT - 1.4, 13.5);
  const bayX = -entrySide * (half - (2 * half - ENTRY_FT) / 2);
  const bay = bayOutline(bayX, bayWidth);
  const outline: Outline = [[-half, wall], ...bay, [half, wall]];

  // 牆：半地下室是一截較深的底座，上面是雨淋板。
  const base = shade(palette.body, 0.72);
  out.painted.push(
    box(2 * half, FIRST_FLOOR_FT, depth, 0, 0, wall + depth / 2, base),
    prism(bay, 0, FIRST_FLOOR_FT, base),
    box(2 * half, EAVE_FT - FIRST_FLOOR_FT, depth, 0, FIRST_FLOOR_FT, wall + depth / 2, palette.body),
    prism(bay, FIRST_FLOOR_FT, EAVE_FT, palette.body),
  );
  out.fine.push(clapboards(outline, FIRST_FLOOR_FT, EAVE_FT - 0.4, detail === 'low' ? 1.6 : 0.9, palette.body, variant * 1e6, detail === 'high'));
  // 轉角板與每一層樓的橫帶：水平線一路繞過凸窗。
  for (const side of [-1, 1]) {
    out.painted.push(box(0.7, EAVE_FT - FIRST_FLOOR_FT, 0.5, side * (half - 0.35), FIRST_FLOOR_FT, wall - 0.12, palette.trim));
  }
  for (const [x, z] of bay.slice(1, 3)) {
    out.painted.push(cylinder(0.24, 0.24, EAVE_FT - FIRST_FLOOR_FT, x ?? 0, FIRST_FLOOR_FT, z ?? 0, palette.trim, 6));
  }
  for (const [y, height, grow] of [[FIRST_FLOOR_FT - 0.4, 0.55, 0.3], [SECOND_FLOOR_FT - 1.1, 0.7, 0.2], [SECOND_FLOOR_FT - 0.4, 0.3, 0.55]] as const) {
    out.painted.push(
      box(2 * half + 0.1, height, 2 * grow, 0, y, wall, palette.trim),
      prism(bayOutline(bayX, bayWidth, grow), y, y + height, palette.trim),
    );
  }
  // 二樓橫帶底下的一排齒飾。
  if (detail === 'high') {
    for (const [index, [ax, az]] of outline.slice(0, -1).entries()) {
      const [bx, bz] = outline[index + 1] ?? [ax, az];
      const length = Math.hypot(bx - ax, bz - az);
      const teeth = Array.from({ length: Math.floor(length / 0.9) }, (_, tooth) =>
        box(0.4, 0.4, 0.3, (tooth + 0.5) * 0.9 - length / 2, SECOND_FLOOR_FT - 1.5, -0.3, palette.trim),
      );
      mount(teeth, (ax + bx) / 2, (az + bz) / 2, -Math.atan2(bz - az, bx - ax));
      out.fine.push(...teeth);
    }
  }
  // 凸窗上下兩層各三扇，斜面朝外 45°。
  const slant = Math.PI / 4;
  for (const [floor, y, height] of [[0, FIRST_FLOOR_FT + 2.2, 6.2], [1, SECOND_FLOOR_FT + 2, 5.8]] as const) {
    addWindow(out, palette, {
      x: bayX, z: wall - BAY_DEPTH_FT, y, width: Math.min(3.4, bayWidth - 2 * BAY_DEPTH_FT - 1.6), height,
      crown: floor === 0 ? 'flat' : (variant * 5) % 1 < 0.5 ? 'arch' : 'pediment', blind: (variant * 13 + floor * 0.4) % 1,
    });
    for (const side of [-1, 1]) {
      addWindow(out, palette, {
        x: bayX + side * (bayWidth / 2 - BAY_DEPTH_FT / 2), z: wall - BAY_DEPTH_FT / 2, turnRad: -side * slant,
        y, width: 2, height, blind: (variant * 29 + floor * 0.3 + side * 0.2 + 1) % 1,
      });
    }
  }
  // 二樓門廊上方的一對窗、半地下室的小窗。
  for (const offset of [-1.75, 1.75]) {
    addWindow(out, palette, {
      x: entryX + offset, z: wall, y: SECOND_FLOOR_FT + 2.6, width: 2.1, height: 5.2, blind: (variant * 17) % 1,
    });
  }
  addWindow(out, palette, { x: bayX, z: wall - BAY_DEPTH_FT, y: 1.1, width: 3, height: 1.7, blind: 0 });
  addPorch(out, palette, entryX, ENTRY_FT - 0.8);
  // 旁邊沒有房子的側牆：雨淋板與兩層窗。
  for (const side of lot.openSides) {
    const boards = clapboards(
      [[-depth / 2, 0], [depth / 2, 0]], FIRST_FLOOR_FT, EAVE_FT - 0.4, detail === 'low' ? 1.6 : 0.9, palette.body,
      variant * 1e6 + side, detail === 'high',
    );
    mount([boards], side * half, wall + depth / 2, (-side * Math.PI) / 2);
    out.fine.push(boards);
    for (const y of [FIRST_FLOOR_FT + 2.4, SECOND_FLOOR_FT + 2.2]) {
      for (const back of [6, 16, 27]) {
        addWindow(out, palette, {
          x: side * half, z: wall + back, turnRad: (-side * Math.PI) / 2, y, width: 2.6, height: 5.4,
          blind: (variant * 11 + back * 0.07) % 1,
        });
      }
    }
  }

  if (lot.roof === 'cornice') {
    addCornice(out, lot, half, bayX, bayWidth, detail);
    return;
  }
  addGable(out, lot, half, roof, detail);
  if (lot.roof === 'turret') {
    addTurret(out, lot, bayX, bayWidth, roof);
  } else {
    // 凸窗自己的小屋頂，收在山牆底下。
    out.painted.push(
      prism(bayOutline(bayX, bayWidth, 0.7), EAVE_FT - 0.4, EAVE_FT + 0.3, palette.trim),
    );
    out.roof.push(prism(bayOutline(bayX, bayWidth, 0.2), EAVE_FT + 0.3, EAVE_FT + 0.7, roof));
  }
  // 煙囪。
  out.stone.push(box(2, 9, 2.4, entrySide * half * 0.55, EAVE_FT + 4, 34, 0x9a5b48));
}

/** 花園：兩層水平的草坪平台，後面高一階。 */
function addGarden(out: LotParts, lot: VictorianLot, foot: number, detail: VehicleDetail): void {
  addTerrace(out, lot, foot, undefined, detail);
  const stone = STONE[Math.floor(lot.variant * STONE.length)] ?? STONE[0];
  const lawn = 0x5d7f42;
  const step = 16;
  out.painted.push(
    box(lot.widthFt - 0.6, 0.25, step - 1, 0, 0, (step + 1) / 2 + 0.6, lawn),
    box(lot.widthFt - 0.6, 0.25, LOT_DEPTH_FT - step - 1, 0, 2.2, (LOT_DEPTH_FT + step + 1) / 2, lawn),
  );
  out.stone.push(box(lot.widthFt, 2.4, LOT_DEPTH_FT - step, 0, 0, (LOT_DEPTH_FT + step) / 2, stone));
}

/** 一塊地的全部零件（英尺，本地座標；y = 0 是平台）。 */
export function victorianLotParts(fresh: VictorianLot, detail: VehicleDetail): LotParts {
  const age = (fresh.variant * 7.3) % 1;
  const { body, trim, accent, shingle } = fresh.palette;
  const lot: VictorianLot = {
    ...fresh,
    palette: { body: faded(body, age), trim: faded(trim, age), accent: faded(accent, age), shingle: faded(shingle, age) },
  };
  const out: LotParts = { painted: [], fine: [], roof: [], stone: [], glass: [], leaves: [], stains: [] };
  const foot = lot.footFt - lot.baseFt;
  if (lot.kind === 'garden') {
    addGarden(out, lot, foot, detail);
    return out;
  }
  // 大門開在上坡那一側（石階比較短），凸窗在下坡那一側。
  const entrySide = lot.groundSlope < 0 ? -1 : 1;
  const stairX = entrySide * (lot.widthFt / 2 - 0.25 - ENTRY_FT / 2);
  addTerrace(out, lot, foot, stairX, detail);
  addStoop(out, lot, foot, stairX);
  addHouse(out, lot, entrySide, detail);
  addGarage(out, lot, foot, detail);
  // 門牌釘在門廊的簷部，信箱掛在門邊。北側是雙號、南側是單號，往下坡越來越大。
  const number = 2 * Math.round((lot.xFt + 400) / 12.5) * 2 + 700 + (lot.facingDeg === 180 ? 0 : 1);
  if (detail === 'high') {
    out.fine.push(...houseNumber(number, stairX, FIRST_FLOOR_FT + 8.75, HOUSE_SETBACK_FT - PORCH_FT - 0.25));
  }
  out.fine.push(box(1, 1.3, 0.4, stairX + entrySide * 3.2, FIRST_FLOOR_FT + 3.6, HOUSE_SETBACK_FT - 0.3, 0x2c2f33));
  return out;
}
