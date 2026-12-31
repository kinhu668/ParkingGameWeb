// 街邊建築的共用零件：牆與開口、鋁框玻璃、門、招牌、雨遮、屋頂的設備、門口的擺設，以及把零件依材質合併成網格。
// 店面（storefront.ts、plazaStores.ts）、餐館、量販店的門面都用這一套。
// 單位是英尺，最後整組換成公尺。本地座標：正面的外緣是 z = 0、朝 +Z；x 往看的人的右手邊；y = 0 是店前走道的頂面。
import {
  BufferGeometry,
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshNormalMaterial,
  MeshStandardMaterial,
  NoBlending,
  Vector3,
  type Material,
  type MeshPhysicalMaterial,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Rng } from '../core/rng';
import { ftToM } from '../core/units';
import { createScenerySurface } from '../materials/surfaceMaterial';
import { AMBIENT_OCCLUSION_MATERIAL, SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import type { VehicleDetail } from '../render/quality';
import { createLeafMaterial, createLeafOcclusionMaterial, shrub } from './foliage';
import { createInteriorMaterial, createStorefrontGlass, glowing } from './interiorKit';
import { createBinGeometry, tinted } from './lotProps';
import { occluderBox, registerCameraBlockers, registerOccluders } from './occluders';
import { bar, block, cylinder, drips, only, polygons, shade, type Point } from './partShapes';
import { flatNumber, lettering } from './signLetters';
import { createWireMaterial } from './wires';

/**
 * 一種材質一個網格。trim 是烤漆的金屬（窗框、雨遮、招牌的外框、壓頂），metal 是舊的、掉漆的鐵件，steel 是拋光的不鏽鋼（照得出四周）；
 * enamel 是亮面的（琺瑯板、釉面磚），matte 是布、木頭、塑膠與招牌的底板；letters 是招牌的立體字；inside 是不受場景光影響的店內、燈泡與霓虹；wires 是電線（wires.ts）。
 */
const KINDS = ['stucco', 'brick', 'stone', 'gravel', 'trim', 'metal', 'steel', 'enamel', 'matte', 'letters', 'inside', 'glass', 'leaves', 'stains', 'wires'] as const;
type Kind = (typeof KINDS)[number];
export type Parts = Record<Kind, BufferGeometry[]>;

export const ALUMINIUM = 0x8d877b;
export const DARK_STEEL = 0x25292b;
export const MEMBRANE = 0xbdb8aa;

// ── 牆、窗、門 ───────────────────────────────────────────────────────────

/** 朝 +Z 的一片矩形。 */
export function panel(x0: number, x1: number, y0: number, y1: number, z: number, color: number): BufferGeometry {
  return polygons([[new Vector3(x0, y0, z), new Vector3(x1, y0, z), new Vector3(x1, y1, z), new Vector3(x0, y1, z)]], color);
}

/** 直立的圓管（沒有上下兩個圓面），底在 y。 */
export function tube(top: number, bottom: number, height: number, x: number, y: number, z: number, color: number, segments: number): BufferGeometry {
  return tinted(new CylinderGeometry(top, bottom, height, segments, 1, true).translate(x, y + height / 2, z), color);
}

/** 朝上的一片圓。 */
export function disc(radius: number, x: number, y: number, z: number, color: number, segments: number): BufferGeometry {
  return tinted(new CircleGeometry(radius, segments).rotateX(-Math.PI / 2).translate(x, y, z), color);
}

/** 牆上的一個洞：左、右、下、上。 */
export type Opening = readonly [number, number, number, number];

/** 朝 +Z 的一片牆，扣掉開口；開口四周往裡有 reveal 那麼深的側面。頂點落在開口的邊上，雨遮下的陰影漸層才畫得出來。 */
export function wall(
  [x0, x1, y0, y1]: Opening,
  z: number,
  color: number,
  openings: readonly Opening[] = [],
  reveal = 1.4,
): BufferGeometry {
  const cuts = (values: readonly number[]): number[] => [...new Set(values)].sort((a, b) => a - b);
  const xs = cuts([x0, x1, ...openings.flatMap(([left, right]) => [left, right])]);
  const ys = cuts([y0, y1, ...openings.flatMap(([, , low, high]) => [low, high])]);
  const faces: Vector3[][] = [];
  const at = (x: number, y: number, back = 0): Vector3 => new Vector3(x, y, z - back);
  for (const [column, left] of xs.slice(0, -1).entries()) {
    const right = xs[column + 1] ?? left;
    for (const [row, low] of ys.slice(0, -1).entries()) {
      const high = ys[row + 1] ?? low;
      const open = openings.some(([a, b, c, d]) => left >= a && right <= b && low >= c && high <= d);
      if (!open) {
        faces.push([at(left, low), at(right, low), at(right, high), at(left, high)]);
      }
    }
  }
  for (const [a, b, c, d] of openings) {
    faces.push(
      [at(a, c), at(a, c, reveal), at(a, d, reveal), at(a, d)],
      [at(b, c, reveal), at(b, c), at(b, d), at(b, d, reveal)],
      [at(a, d, reveal), at(b, d, reveal), at(b, d), at(a, d)],
    );
    // 窗台；門沒有，那裡是地面。
    if (c > y0) {
      faces.push([at(a, c), at(b, c), at(b, c, reveal), at(a, c, reveal)]);
    }
  }
  return polygons(faces, color);
}

/** 粉刷牆的分割縫：一條細的暗線。 */
export function joint(x0: number, x1: number, y0: number, y1: number, z: number, wallColor: number): BufferGeometry {
  return panel(x0, x1, y0, y1, z + 0.012, shade(wallColor, 0.5));
}

/** 牆腳的石塊：一皮一皮錯縫，每塊深淺不同；縫露出後面比較暗的底。 */
export function stoneBase(
  [x0, x1, height]: readonly [number, number, number],
  z0: number,
  z1: number,
  color: number,
  detail: VehicleDetail,
  rng: Rng,
): BufferGeometry[] {
  const parts = [only(block(x0 + 0.03, x1 - 0.03, 0, height, z0, z1 - 0.05, shade(color, 0.55)), 'front', 'left', 'right')];
  const courses = Math.max(1, Math.round(height / 0.68));
  const tall = height / courses;
  const length = detail === 'low' ? x1 - x0 : 1.36;
  for (let course = 0; course < courses; course += 1) {
    for (let x = x0 - (course % 2) * length * 0.5; x < x1 - 0.05; x += length) {
      const [left, right] = [Math.max(x, x0) + 0.02, Math.min(x + length, x1) - 0.02];
      if (right - left > 0.1) {
        const stone = block(left, right, course * tall + 0.02, (course + 1) * tall - 0.02, z0, z1, shade(color, 0.86 + 0.24 * rng()));
        // 轉角的那兩塊看得到側面，中間的只看得到正面。
        parts.push(x <= x0 || x + length >= x1 ? only(stone, 'front', 'left', 'right') : only(stone, 'front'));
      }
    }
  }
  return parts;
}

/** 一片鋁框玻璃：xs 是直的框、ys 是橫的框（都含兩端）。 */
export function glazing(
  parts: Parts,
  z: number,
  xs: readonly number[],
  ys: readonly number[],
  color: number,
  width = 0.2,
  depth = 0.4,
): void {
  const [left, right, low, high] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  parts.glass.push(panel(left, right, low, high, z, 0xffffff));
  for (const x of xs) {
    parts.trim.push(only(block(x - width / 2, x + width / 2, low, high, z - depth / 2, z + depth / 2, color), 'front', 'left', 'right'));
  }
  for (const y of ys) {
    parts.trim.push(only(block(left, right, y - width / 2, y + width / 2, z - depth / 2 + 0.03, z + depth / 2 - 0.03, color), 'front', 'up', 'down'));
  }
}

/** 一扇玻璃門：四邊的框、推桿、直的把手。handleX 是把手那一側的位置。 */
export function glassDoor(parts: Parts, x0: number, x1: number, height: number, z: number, color: number, handleX: number): void {
  const rail = 0.26;
  parts.glass.push(panel(x0, x1, 0, height, z, 0xffffff));
  parts.trim.push(
    only(block(x0, x0 + rail, 0, height, z - 0.1, z + 0.1, color), 'front', 'left', 'right'),
    only(block(x1 - rail, x1, 0, height, z - 0.1, z + 0.1, color), 'front', 'left', 'right'),
    only(block(x0, x1, 0, 0.75, z - 0.09, z + 0.09, color), 'front', 'up'),
    only(block(x0, x1, height - rail, height, z - 0.09, z + 0.09, color), 'front', 'down'),
    only(block(x0 + rail, x1 - rail, 3.35, 3.5, z + 0.12, z + 0.2, 0xb9b7af), 'front', 'up', 'down'),
    only(block(handleX - 0.05, handleX + 0.05, 2.9, 4.4, z + 0.2, z + 0.28, 0xc9c7bf), 'front', 'left', 'right'),
  );
}

// ── 招牌與燈 ─────────────────────────────────────────────────────────────

/** 招牌：乾淨的底板、外框、立體字、上方一排彎頸燈。字只能來自招牌表。 */
export interface SignBoard {
  readonly text: string;
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
  /** 牌面的位置（底板的正面）。 */
  readonly z: number;
  readonly board: number;
  readonly frame: number;
  readonly color: number;
  readonly letterFt: number;
  readonly lamps: number;
}

export function signBoard(parts: Parts, sign: SignBoard, lampsLit: boolean, detail: VehicleDetail): void {
  const { x0, x1, y0, y1, z, frame } = sign;
  const middle = (y0 + y1) / 2;
  parts.matte.push(only(block(x0, x1, y0, y1, z - 0.4, z, sign.board), 'front', 'left', 'right', 'up', 'down'));
  for (const y of [y0, y1 - 0.16]) {
    parts.trim.push(only(block(x0, x1, y, y + 0.16, z, z + 0.1, frame), 'front', 'up', 'down'));
  }
  for (const x of [x0, x1 - 0.16]) {
    parts.trim.push(only(block(x, x + 0.16, y0, y1, z, z + 0.09, frame), 'front', 'left', 'right'));
  }
  parts.letters.push(
    lettering(
      sign.text,
      { x: (x0 + x1) / 2, y: middle - sign.letterFt / 2, z, height: sign.letterFt, depth: 0.28, color: sign.color },
      detail,
    ),
  );
  for (let lamp = 0; lamp < sign.lamps; lamp += 1) {
    gooseneck(parts, x0 + ((x1 - x0) * (lamp + 0.5)) / sign.lamps, y1 + 0.5, z - 0.3, lampsLit, detail);
  }
}

/** 牆上的彎頸燈：底座、往外彎的管子、錐形燈罩與燈泡；伸出不到 1 ft。 */
export function gooseneck(parts: Parts, x: number, y: number, z: number, lampsLit: boolean, detail: VehicleDetail): void {
  const segments = detail === 'low' ? 6 : 10;
  const points: readonly Point[] =
    detail === 'low'
      ? [[x, y, z], [x, y + 0.3, z + 0.88]]
      : [[x, y, z], [x, y + 0.45, z + 0.3], [x, y + 0.45, z + 0.72], [x, y + 0.2, z + 0.88]];
  parts.trim.push(only(block(x - 0.16, x + 0.16, y - 0.2, y + 0.2, z - 0.1, z + 0.06, DARK_STEEL), 'front', 'left', 'right', 'up'));
  for (const [index, from] of points.slice(0, -1).entries()) {
    parts.trim.push(only(bar(from, points[index + 1] ?? from, 0.09, DARK_STEEL), 'left', 'right', 'up', 'down'));
  }
  parts.trim.push(tube(0.1, 0.36, 0.32, x, y - 0.14, z + 0.88, DARK_STEEL, segments));
  parts.inside.push(bulb(0.3, x, y - 0.13, z + 0.88, segments, lampsLit));
}

/** 朝下的一片圓燈：亮的時候是暖白的光，沒亮是灰白的燈罩。 */
export function bulb(radius: number, x: number, y: number, z: number, segments: number, lampsLit: boolean): BufferGeometry {
  const geometry = new CircleGeometry(radius, segments).rotateX(Math.PI / 2).translate(x, y, z);
  return glowing(geometry, lampsLit ? [3.2, 2.5, 1.5] : [0.55, 0.53, 0.48]);
}

// ── 牆上的小東西 ─────────────────────────────────────────────────────────

/** 牆上的水痕：從 y 往下流。 */
export function stain(x: number, width: number, y: number, count: number, reach: number, z: number, seed: number): BufferGeometry {
  return drips(width, y, count, reach, 0, seed).rotateY(Math.PI).translate(x, 0, z + 0.03);
}

/** 落水管：接水斗、管子、固定環、底下的彎頭，兩旁的水痕。 */
export function downspout(parts: Parts, x: number, wallZ: number, top: number, color: number, detail: VehicleDetail): void {
  const z = wallZ + 0.2;
  const pipe = (half: number, y0: number, y1: number, out: number, tone: number): BufferGeometry =>
    only(block(x - half, x + half, y0, y1, wallZ, wallZ + out, shade(color, tone)), 'front', 'left', 'right', 'up', 'down');
  parts.metal.push(
    pipe(0.42, top - 0.7, top, 0.42, 1),
    pipe(0.26, top - 1, top - 0.7, 0.34, 1),
    pipe(0.17, 0.5, top - 1, 0.32, 1),
    bar([x, 0.55, z], [x, 0.16, Math.min(z + 0.3, -0.14)], 0.27, color),
  );
  for (const y of detail === 'low' ? [] : [2.4, top * 0.45, top * 0.75]) {
    parts.metal.push(pipe(0.24, y, y + 0.12, 0.35, 0.8));
  }
  parts.stains.push(
    stain(x, 1.3, top - 0.8, 4, 6, wallZ, Math.round(x * 31) + 7000),
    stain(x, 1.1, 1.7, 4, 1.6, wallZ + 0.005, Math.round(x * 17) + 9000),
  );
}

/** 電表箱：箱子、門片、把手與上下兩根管子。上面那根接到雨棚或線腳底下；停在牆中間的（'elbow'）用一個彎頭轉進牆裡。 */
export function electricalBox(parts: Parts, x: number, y: number, z: number, conduitTop: number, end?: 'elbow'): void {
  const pipe = (from: number, y0: number, y1: number): BufferGeometry =>
    only(block(x + from, x + from + 0.12, y0, y1, z, z + 0.14, 0x8e938f), 'front', 'left', 'right');
  parts.metal.push(
    only(block(x - 0.55, x + 0.55, y, y + 1.9, z, z + 0.42, 0x8e938f), 'front', 'left', 'right', 'up', 'down'),
    only(block(x - 0.47, x + 0.47, y + 0.1, y + 1.8, z + 0.42, z + 0.46, 0x9da29d), 'front', 'left', 'right', 'up'),
    only(block(x + 0.28, x + 0.36, y + 0.8, y + 1.1, z + 0.46, z + 0.5, 0x3a3c3b), 'front'),
    pipe(-0.3, y + 1.9, conduitTop),
    pipe(0.1, 0, y),
  );
  if (end === 'elbow') {
    parts.metal.push(only(block(x - 0.36, x - 0.12, conduitTop - 0.1, conduitTop + 0.32, z, z + 0.25, 0x8e938f), 'front', 'left', 'right', 'up'));
  }
}

/** 牆上的水龍頭。 */
export function hoseBib(parts: Parts, x: number, z: number): void {
  parts.metal.push(
    only(block(x - 0.16, x + 0.16, 1.85, 2.17, z, z + 0.05, 0x8a7a55), 'front', 'up'),
    bar([x, 2, z], [x, 2, z + 0.32], 0.1, 0x9a8450),
    bar([x, 2, z + 0.3], [x, 1.8, z + 0.42], 0.1, 0x9a8450),
    block(x - 0.13, x + 0.13, 2.14, 2.2, z + 0.12, z + 0.36, 0xa3312a),
  );
  parts.stains.push(stain(x, 0.6, 1.8, 3, 1.8, z, Math.round(x * 13) + 400));
}

/** 百葉通風口。 */
export function louver(parts: Parts, x: number, y: number, z: number, width: number, height: number, color: number, detail: VehicleDetail): void {
  const [left, right] = [x - width / 2, x + width / 2];
  parts.metal.push(only(block(left, right, y, y + height, z, z + 0.08, shade(color, 0.45)), 'front', 'left', 'right', 'up', 'down'));
  const pitch = detail === 'low' ? 0.45 : 0.22;
  for (let low = y + 0.05; low < y + height - 0.1; low += pitch) {
    parts.metal.push(only(block(left + 0.08, right - 0.08, low, low + pitch / 2, z + 0.08, z + 0.17, color), 'front', 'up', 'down'));
  }
  parts.stains.push(stain(x, width, y, 3, 2.4, z, Math.round(x * 7) + 60));
}

/** 門牌：淺色的小牌子，深色的號碼。 */
export function addressPlate(parts: Parts, value: number, x: number, y: number, z: number): void {
  const half = 0.13 * String(value).length + 0.12;
  parts.trim.push(panel(x - half, x + half, y, y + 0.55, z + 0.05, 0xe6e0d0), flatNumber(value, x, y + 0.275, z + 0.07, 0.34, 0x2b2a28));
}

// ── 屋頂與雨遮 ───────────────────────────────────────────────────────────

export interface Shell {
  readonly x0: number;
  readonly x1: number;
  readonly back: number;
  /** 正面那一片牆的位置；女兒牆貼在它後面。 */
  readonly front: number;
  /** 兩側與背面的牆從哪個高度開始。 */
  readonly base: number;
  readonly top: number;
  readonly deck: number;
  readonly color: number;
  readonly cap: { readonly height: number; readonly out: number; readonly color: number };
}

/** 一棟的外殼：兩側與背面的牆、屋頂與女兒牆的內側、壓頂。正面的牆有開口，另外做。 */
export function shell(parts: Parts, walls: BufferGeometry[], { x0, x1, back, front, base, top, deck, color, cap }: Shell): void {
  const thick = 0.9;
  const under = top - cap.height;
  const outer = block(x0, x1, base, under, back, front - 0.02, color);
  walls.push(only(outer, 'left', 'right', 'back'));
  // 屋頂的防水層往上翻，貼滿女兒牆的內側。
  const [left, right, far, near] = [x0 + thick, x1 - thick, back + thick, front - thick];
  const lining = shade(MEMBRANE, 0.84);
  parts.gravel.push(
    only(block(left, right, deck - 0.1, deck, far, near, MEMBRANE), 'up'),
    only(block(left - 0.1, left, deck, under, far, near, lining), 'right'),
    only(block(right, right + 0.1, deck, under, far, near, lining), 'left'),
    only(block(left, right, deck, under, far - 0.1, far, lining), 'front'),
    only(block(left, right, deck, under, near, near + 0.1, lining), 'back'),
  );
  const lip = 0.14;
  parts.trim.push(
    block(x0, x1, under, top, near - lip, front + cap.out, cap.color),
    block(x0, x1, under, top, back, far + lip, cap.color),
    block(x0, left + lip, under, top, far + lip, near - lip, cap.color),
    block(right - lip, x1, under, top, far + lip, near - lip, cap.color),
  );
}

/** 屋頂的冷氣機組：底座、機身、面板縫、百葉、進氣罩與頂上兩個風扇。 */
export function airConditioner(parts: Parts, x: number, y: number, z: number, length: number, detail: VehicleDetail): void {
  const [half, wide, tall] = [length / 2, 2.2, 3.5];
  const body = 0xc4c5be;
  const low = y + 0.9;
  parts.stone.push(only(block(x - half + 0.2, x + half - 0.2, y, low, z - wide + 0.2, z + wide - 0.2, 0xa9a498), 'front', 'left', 'right', 'back'));
  parts.metal.push(
    block(x - half, x + half, low, low + tall, z - wide, z + wide, body),
    only(block(x - half - 0.08, x + half + 0.08, low + tall, low + tall + 0.1, z - wide - 0.08, z + wide + 0.08, shade(body, 1.08)), 'front', 'left', 'right', 'up'),
    // 端面的進氣罩。
    only(block(x - half - 0.9, x - half, low + 1.3, low + 2.9, z - wide + 0.4, z + wide - 0.4, shade(body, 0.92)), 'front', 'left', 'up', 'down'),
    ...[x - half * 0.35, x + half * 0.3].map((px) => panel(px - 0.03, px + 0.03, low + 0.1, low + tall - 0.1, z + wide + 0.02, 0x7d7f7a)),
  );
  if (detail === 'high') {
    for (let slat = 0; slat < 7; slat += 1) {
      parts.metal.push(panel(x + half * 0.38, x + half * 0.92, low + 0.5 + slat * 0.36, low + 0.66 + slat * 0.36, z + wide + 0.02, 0x6c6f6b));
    }
  }
  const deck = low + tall + 0.1;
  const segments = detail === 'low' ? 7 : 14;
  for (const fx of [x - half * 0.1, x + half * 0.58]) {
    parts.metal.push(
      tube(1.12, 1.16, 0.34, fx, deck, z, 0x8c8f8a, segments),
      disc(1.12, fx, deck + 0.3, z, 0x1f2223, segments),
      only(block(fx - 1.1, fx + 1.1, deck + 0.34, deck + 0.38, z - 0.05, z + 0.05, 0x9ea19c), 'up'),
      only(block(fx - 0.05, fx + 0.05, deck + 0.34, deck + 0.38, z - 1.1, z + 1.1, 0x9ea19c), 'up'),
    );
  }
}

/** 天窗：底座與斜面的半透明罩。 */
export function skylight(parts: Parts, x: number, y: number, z: number): void {
  const [w, d] = [2.4, 4];
  parts.trim.push(only(block(x - w - 0.2, x + w + 0.2, y, y + 0.9, z - d - 0.2, z + d + 0.2, 0xd8d6cc), 'front', 'back', 'left', 'right', 'up'));
  const ridge = (dz: number): Vector3 => new Vector3(x, y + 2, z + dz);
  const eave = (side: number, dz: number): Vector3 => new Vector3(x + side * w, y + 0.9, z + dz);
  parts.matte.push(
    polygons(
      [
        [eave(-1, -d), eave(-1, d), ridge(d - 1), ridge(1 - d)],
        [eave(1, -d), eave(1, d), ridge(d - 1), ridge(1 - d)],
        [eave(-1, d), eave(1, d), ridge(d - 1)],
        [eave(-1, -d), eave(1, -d), ridge(1 - d)],
      ],
      [0xb6c4c8, 0xa4b4ba, 0xacbbc0, 0x9eaeb4],
      new Vector3(x, y, z),
    ),
  );
}

/** 屋頂上的排氣管與通風帽。 */
export function roofVent(parts: Parts, x: number, y: number, z: number, radius: number, detail: VehicleDetail): void {
  const segments = detail === 'low' ? 5 : 10;
  parts.metal.push(
    tube(radius, radius, 1.3, x, y, z, 0xa8aaa5, segments),
    tube(radius * 1.2, radius * 1.9, 0.4, x, y + 1.3, z, 0xb9bbb5, segments),
    disc(radius * 1.2, x, y + 1.7, z, 0xb9bbb5, segments),
  );
}

/** 平的雨遮：板身、正面一片一片的飾板、上緣的收邊、底下的燈。 */
export function flatCanopy(
  parts: Parts,
  [x0, x1]: readonly [number, number],
  [y0, y1]: readonly [number, number],
  [wallZ, frontZ]: readonly [number, number],
  color: number,
  soffit: number,
  lampsLit: boolean,
  detail: VehicleDetail,
): void {
  parts.trim.push(
    only(block(x0, x1, y0, y1, wallZ, frontZ - 0.05, color), 'up', 'left', 'right'),
    only(block(x0, x1, y0 + 0.04, y1, wallZ, frontZ, soffit), 'down'),
    only(block(x0 - 0.04, x1 + 0.04, y1 - 0.12, y1 + 0.04, wallZ, frontZ + 0.03, shade(color, 1.2)), 'front', 'up', 'down', 'left', 'right'),
  );
  const count = Math.max(1, Math.round((x1 - x0) / 5.4));
  const width = (x1 - x0) / count;
  for (let index = 0; index < count; index += 1) {
    const left = x0 + index * width;
    parts.trim.push(only(block(left + 0.03, left + width - 0.03, y0, y1 - 0.12, frontZ - 0.05, frontZ, color), 'front', 'left', 'right', 'down'));
    parts.inside.push(bulb(0.3, left + width / 2, y0 + 0.03, (wallZ + frontZ) / 2, detail === 'low' ? 6 : 10, lampsLit));
  }
}

/**
 * 布雨棚：斜面依骨架分段，兩根骨架之間微微下垂；前面一片垂邊，兩側是三角形，底面看得到布的背面。
 * @param colors 一格一格輪著用的布色（一種 = 素色，兩種 = 條紋）
 */
export function awning(parts: Parts, x0: number, x1: number, colors: readonly [number, ...number[]], detail: VehicleDetail): void {
  const [color] = colors;
  const [backY, backZ, frontY, frontZ, valance] = [12.3, -1.05, 9.95, 3.1, 0.85];
  const bays = Math.max(2, Math.round((x1 - x0) / (detail === 'low' ? 4 : 2.1)));
  const faces: Vector3[][] = [];
  const tones: number[] = [];
  const at = (x: number, t: number, sag: number): Vector3 =>
    new Vector3(x, backY + (frontY - backY) * t - sag, backZ + (frontZ - backZ) * t);
  const hem = (x: number): Vector3 => new Vector3(x, frontY - valance, frontZ + 0.02);
  for (let bay = 0; bay < bays; bay += 1) {
    const [a, b] = [x0 + ((x1 - x0) * bay) / bays, x0 + ((x1 - x0) * (bay + 1)) / bays];
    const middle = (a + b) / 2;
    const cloth = colors[bay % colors.length] ?? color;
    const tone = 1 + 0.05 * ((bay % 2) * 2 - 1);
    for (const [left, right, sagLeft, sagRight] of [[a, middle, 0, 0.11], [middle, b, 0.11, 0]] as const) {
      const [topLeft, topRight, midLeft, midRight] = [at(left, 0, 0), at(right, 0, 0), at(left, 0.5, sagLeft), at(right, 0.5, sagRight)];
      const [lowLeft, lowRight] = [at(left, 1, 0), at(right, 1, 0)];
      faces.push(
        [midLeft, midRight, topRight, topLeft],
        [lowLeft, lowRight, midRight, midLeft],
        [hem(left), hem(right), lowRight, lowLeft],
      );
      tones.push(shade(cloth, tone), shade(cloth, tone), shade(cloth, tone * 0.9));
    }
  }
  const [topLeft, topRight, lowLeft, lowRight] = [at(x0, 0, 0.12), at(x1, 0, 0.12), at(x0, 1, 0.12), at(x1, 1, 0.12)];
  faces.push([topLeft, topRight, lowRight, lowLeft], [hem(x1), hem(x0), lowLeft, lowRight]);
  tones.push(shade(color, 0.6), shade(color, 0.6));
  for (const x of [x0, x1]) {
    const side = [at(x, 0, 0), at(x, 1, 0), hem(x), new Vector3(x, frontY, backZ)];
    faces.push(side, [...side].reverse());
    tones.push(shade(color, 0.8), shade(color, 0.6));
  }
  parts.matte.push(
    polygons(faces, tones),
    // 垂邊下緣的白邊。
    panel(x0, x1, frontY - valance, frontY - valance + 0.1, frontZ + 0.03, 0xd9d5c6),
  );
}

// ── 門口的擺設 ───────────────────────────────────────────────────────────

/** 賣報紙的箱子：腳、箱身、玻璃後面一疊報紙、投幣盒。 */
export function newspaperBox(parts: Parts, x: number, color: number): void {
  const shown = ['front', 'left', 'right', 'up'] as const;
  parts.metal.push(
    only(block(x - 0.5, x + 0.5, 0, 0.12, 0.5, 1.7, 0x3a3d3e), ...shown),
    only(block(x - 0.12, x + 0.12, 0.1, 1.2, 1, 1.24, 0x3a3d3e), ...shown),
    only(block(x - 0.78, x + 0.78, 1.2, 3.35, 0.45, 1.8, color), ...shown, 'down'),
    only(block(x - 0.7, x + 0.7, 3.35, 4, 0.5, 1.4, shade(color, 0.85)), ...shown),
    panel(x - 0.6, x + 0.6, 1.95, 3.15, 1.83, 0x16191b),
    only(block(x - 0.3, x + 0.3, 1.45, 1.6, 1.8, 1.92, 0xb9bdbb), ...shown),
    panel(x + 0.35, x + 0.55, 3.5, 3.85, 1.42, 0xb9bdbb),
  );
  parts.matte.push(
    panel(x - 0.5, x + 0.5, 2, 3, 1.84, 0xd9d5ca),
    panel(x - 0.42, x + 0.42, 2.78, 2.92, 1.845, 0x2c2b29),
    panel(x - 0.42, x + 0.05, 2.25, 2.7, 1.845, 0x8d8a83),
  );
}

/** 長椅：木條的椅面與椅背、鑄鐵的腳。 */
export function bench(parts: Parts, x: number): void {
  const wood = 0x7a4e2e;
  const shown = ['front', 'left', 'right', 'up'] as const;
  for (let slat = 0; slat < 5; slat += 1) {
    parts.matte.push(only(block(x - 3, x + 3, 1.42, 1.54, 0.95 + slat * 0.33, 1.2 + slat * 0.33, shade(wood, 0.92 + 0.05 * (slat % 3))), ...shown));
  }
  for (let slat = 0; slat < 4; slat += 1) {
    const [y, z] = [1.75 + slat * 0.38, 0.72 - slat * 0.05];
    parts.matte.push(only(block(x - 3, x + 3, y, y + 0.28, z, z + 0.1, shade(wood, 0.9 + 0.06 * (slat % 2))), ...shown));
  }
  for (const side of [x - 2.6, x + 2.6]) {
    parts.trim.push(
      bar([side, 0, 0.7], [side, 1.42, 0.9], 0.16, DARK_STEEL),
      bar([side, 0, 2.6], [side, 1.42, 2.4], 0.16, DARK_STEEL),
      bar([side, 1.36, 0.8], [side, 1.36, 2.55], 0.14, DARK_STEEL),
      bar([side, 1.36, 0.85], [side, 3.25, 0.5], 0.14, DARK_STEEL),
      bar([side, 2.05, 0.85], [side, 2.05, 2.45], 0.12, DARK_STEEL),
      bar([side, 1.4, 2.4], [side, 2.05, 2.4], 0.12, DARK_STEEL),
    );
  }
}

/** 盆栽：盆子、土與一叢葉子。 */
export function pottedShrub(parts: Parts, x: number, z: number, radius: number, pot: number, leaf: number, detail: VehicleDetail, seed: number): void {
  const height = radius * 1.15;
  const segments = detail === 'low' ? 7 : 14;
  parts.matte.push(
    tube(radius * 0.78, radius * 0.56, height, x, 0, z, pot, segments),
    disc(radius * 0.8, x, height, z, 0x2e2219, segments),
  );
  if (detail === 'high') {
    parts.matte.push(tube(radius * 0.86, radius * 0.86, height * 0.16, x, height * 0.86, z, shade(pot, 1.1), segments));
  }
  parts.leaves.push(shrub(radius * 1.05, x, height + radius * 0.78, z, leaf, detail, seed));
}

/** 咖啡座：圓桌、中柱與底盤，兩旁各一張鐵椅。 */
export function cafeTable(parts: Parts, x: number, detail: VehicleDetail): void {
  const z = 1.85;
  parts.trim.push(
    cylinder(1.08, 1.08, 0.1, x, 2.42, z, 0xb7b4a9, detail === 'low' ? 10 : 20),
    tube(0.08, 0.08, 2.4, x, 0.05, z, DARK_STEEL, 6),
    tube(0.2, 0.72, 0.1, x, 0, z, DARK_STEEL, 10),
  );
  const color = 0x27506f;
  const sides = ['left', 'right', 'up', 'down'] as const;
  const shown = ['front', 'left', 'right', 'up'] as const;
  for (const side of [-1, 1]) {
    const seat = x + side * 1.95;
    parts.trim.push(only(block(seat - 0.65, seat + 0.65, 1.45, 1.53, z - 0.65, z + 0.65, color), ...shown));
    for (const dz of [-0.55, 0.55]) {
      parts.trim.push(
        only(bar([seat - side * 0.55, 1.45, z + dz], [seat - side * 0.62, 0, z + dz * 1.1], 0.08, color), ...sides),
        only(bar([seat + side * 0.75, 0, z + dz * 1.1], [seat + side * 0.62, 1.5, z + dz], 0.08, color), ...sides),
        only(bar([seat + side * 0.62, 1.5, z + dz], [seat + side * 0.8, 2.95, z + dz], 0.08, color), ...sides),
      );
    }
    for (const y of [2, 2.4, 2.8]) {
      const lean = seat + side * (0.62 + (y - 1.5) * 0.124);
      parts.trim.push(only(block(lean - 0.03, lean + 0.03, y, y + 0.2, z - 0.55, z + 0.55, color), ...shown));
    }
  }
}

/** 換瓦斯桶的鐵籠：框架、鐵絲網、兩層鋼瓶。背面離牆 0.4 ft。瓦斯桶要離門 5 ft 以上。 */
export function propaneCage(parts: Parts, x: number, wallZ: number, detail: VehicleDetail): void {
  const [half, back, front, top] = [2.2, wallZ + 0.4, wallZ + 2.8, 5.4];
  const steel = 0xa9adab;
  for (const px of [x - half, x, x + half]) {
    for (const z of [back, front]) {
      parts.metal.push(only(block(px - 0.06, px + 0.06, 0, top, z - 0.06, z + 0.06, steel), 'front', 'left', 'right'));
    }
  }
  for (const y of [0.35, 2.85, top]) {
    parts.metal.push(only(block(x - half, x + half, y - 0.05, y + 0.05, back, front, y === top ? steel : shade(steel, 0.75)), 'front', 'left', 'right', 'up'));
  }
  // 鐵絲網：正面與兩側的細線。
  const step = detail === 'low' ? 1.1 : 0.42;
  for (let px = x - half + step; px < x + half; px += step) {
    parts.metal.push(panel(px - 0.022, px + 0.022, 0.4, top, front, steel));
  }
  for (let y = 0.35 + step; y < top; y += step) {
    parts.metal.push(panel(x - half, x + half, y - 0.02, y + 0.02, front - 0.01, steel));
  }
  for (let z = back + step; z < front; z += step) {
    for (const side of ['left', 'right'] as const) {
      const px = side === 'left' ? x - half : x + half;
      parts.metal.push(only(block(px - 0.02, px + 0.02, 0.4, top, z - 0.022, z + 0.022, steel), side));
    }
  }
  const segments = detail === 'low' ? 5 : 11;
  for (const y of [0.4, 2.9]) {
    for (const px of [-1.62, -0.54, 0.54, 1.62]) {
      const color = px === 0.54 && y > 1 ? 0x8fa6b0 : 0xcfd1ce;
      parts.metal.push(
        tube(0.48, 0.48, 0.95, x + px, y + 0.12, wallZ + 1.9, color, segments),
        tube(0.24, 0.48, 0.24, x + px, y + 1.07, wallZ + 1.9, color, segments),
      );
      if (detail === 'high') {
        parts.metal.push(tube(0.26, 0.26, 0.3, x + px, y + 1.28, wallZ + 1.9, shade(color, 0.8), segments));
      }
    }
  }
  parts.trim.push(only(block(x - 1.1, x + 1.1, top - 0.95, top - 0.2, front + 0.03, front + 0.07, 0xa82a22), 'front', 'left', 'right', 'up', 'down'));
}

/** 垃圾桶：和停車場的同一種；low 只有桶身與蓋子。 */
export function litterBin(parts: Parts, x: number, z: number, detail: VehicleDetail): void {
  if (detail === 'low') {
    parts.metal.push(tube(1, 0.85, 3, x, 0, z, 0x2f5d44, 9), tube(0.5, 1.06, 1, x, 3, z, 0x23282a, 9));
    return;
  }
  const metresToFeet = 1 / ftToM(1);
  parts.metal.push(createBinGeometry().scale(metresToFeet, metresToFeet, metresToFeet).translate(x, 0, z));
}

// ── 合起來 ───────────────────────────────────────────────────────────────

/** 雨遮的範圍與底面的高度：底下的牆與東西照到的天光比較少。 */
export interface Cover {
  readonly x0: number;
  readonly x1: number;
  readonly y: number;
}

/** 雨遮底下只照得到一半的天空：越靠近雨遮越暗，往下漸漸恢復。 */
function shadeUnderCovers(geometry: BufferGeometry, covers: readonly Cover[]): void {
  const positions = geometry.getAttribute('position');
  const colors = geometry.getAttribute('color');
  for (let index = 0; index < positions.count; index += 1) {
    const [x, y] = [positions.getX(index), positions.getY(index)];
    const cover = covers.find(({ x0, x1, y: under }) => x > x0 - 0.05 && x < x1 + 0.05 && y < under + 0.05);
    if (cover !== undefined) {
      const light = 1 - 0.42 * Math.max(0, 1 - (cover.y - y) / 11);
      colors.setXYZ(index, colors.getX(index) * light, colors.getY(index) * light, colors.getZ(index) * light);
    }
  }
}

/** trim 的烤漆：有一點細砂的凹凸。 */
export const TRIM_FINISH = {
  color: 0xffffff,
  roughness: 0.78,
  tileM: 3,
  normalScale: 0.3,
  overlays: { dirt: 0.25, streaks: 0.35 },
  parameters: { vertexColors: true },
} as const;

function createMaterials(detail: VehicleDetail, lampsLit: boolean): Record<Kind, Material> & { readonly leaves: MeshStandardMaterial } {
  const parameters = { vertexColors: true };
  const letters = new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.45,
    emissive: 0xffffff,
    emissiveIntensity: lampsLit ? 0.9 : 0,
    ...parameters,
  });
  // 夜裡字自己亮：亮度跟著頂點顏色，側面才不會跟正面一樣亮。
  letters.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;',
    );
  };
  letters.customProgramCacheKey = () => 'storefrontLetters';
  return {
    stucco: createScenerySurface('plaster', { color: 0xffffff, overlays: { dirt: 0.45, streaks: 0.4 }, parameters }),
    brick: createScenerySurface('brick', { color: 0xffffff, overlayTint: 0.62, parameters }),
    stone: createScenerySurface('concrete', { color: 0xffffff, overlays: { tireMarks: 0, oil: 0 }, parameters }),
    gravel: createScenerySurface('asphaltDry', { color: 0xffffff, overlays: { tireMarks: 0, oil: 0 }, parameters }),
    trim: createScenerySurface('plastic', TRIM_FINISH),
    metal: createScenerySurface('paintedMetal', { color: 0xffffff, overlayTint: 0.6, parameters }),
    steel: new MeshStandardMaterial({ color: 0xffffff, roughness: 0.24, metalness: 1, ...parameters }),
    enamel: new MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, ...parameters }),
    matte: new MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, ...parameters }),
    letters,
    inside: createInteriorMaterial(detail),
    glass: createStorefrontGlass(detail),
    leaves: createLeafMaterial(),
    stains: new MeshStandardMaterial({ color: 0x2e281f, roughness: 1, transparent: true, depthWrite: false, ...parameters }),
    wires: createWireMaterial(),
  };
}

/** 每一棟建築的產生器都收這些。 */
export interface BuildingOptions {
  /** low：字沒有側面、小東西少、窗格較疏。 */
  readonly detail: VehicleDetail;
  /** 天黑了：招牌的字與牆上的燈亮著。 */
  readonly lampsLit: boolean;
  /** 斜坡關：沿著本地的 +X 每走 1 ft，門口的地面高多少（原點那裡是 0）；不給 = 平地。 */
  readonly rise?: number;
}

/** 一種材質一疊空的零件。 */
export function createParts(): Parts {
  return Object.fromEntries(KINDS.map((kind) => [kind, [] as BufferGeometry[]])) as Parts;
}

/** 把另外做好的一組零件併進來：move 把每一片搬到定位（直接改那一片；同一組要擺好幾次就先複製）。 */
export function addParts<K extends string>(
  parts: Readonly<Record<K, BufferGeometry[]>>,
  added: Readonly<Record<K, BufferGeometry[]>>,
  move: (piece: BufferGeometry) => BufferGeometry,
): void {
  for (const kind of Object.keys(added) as K[]) {
    parts[kind].push(...added[kind].map(move));
  }
}

const glassOf = (building: Group): Mesh<BufferGeometry, MeshPhysicalMaterial> | undefined =>
  building.children.find((child): child is Mesh<BufferGeometry, MeshPhysicalMaterial> => child.name === `${building.name}:glass`);

/**
 * 晚上的店面玻璃：interiorKit.ts 的 createStorefrontGlass 是照白天調的；晚上店裡比街上亮，倒影要淡，店裡也才不會暗一截。
 * 低細節只映得到藍色的天空，要更淡，紅色的牆才不會變成桃紅。
 */
const NIGHT_GLASS = { high: { specularIntensity: 3, opacity: 0.25 }, low: { specularIntensity: 0.25, opacity: 0.2 } } as const;
export function dimGlassAtNight(building: Group, { detail, lampsLit }: BuildingOptions): Group {
  if (lampsLit) {
    glassOf(building)?.material.setValues(NIGHT_GLASS[detail]);
  }
  return building;
}

/**
 * 白天沿著街開，玻璃幾乎都是斜著看。createStorefrontGlass 把倒影放大九倍，斜角會變成一整片白：
 * 改成正面反射三成、斜角最多跟鏡子一樣亮；也不那麼光滑，近看才不會看到倒影貼圖的一格一格。
 * 一樓直立的玻璃，法線再往下傾一點：照到的是馬路與對街，不是亮的天空。
 */
export function streetGlass(building: Group, detail: VehicleDetail): Group {
  const glass = glassOf(building);
  if (glass === undefined) {
    return building;
  }
  if (detail === 'high') {
    glass.material.setValues({ ior: 3.2, specularIntensity: 1, roughness: 0.12 });
  }
  const [positions, normals] = [glass.geometry.getAttribute('position'), glass.geometry.getAttribute('normal')];
  for (let index = 0; index < normals.count; index += 1) {
    if (positions.getY(index) < ftToM(12) && Math.abs(normals.getY(index)) < 0.01) {
      const tilted = new Vector3(normals.getX(index), -0.15, normals.getZ(index)).normalize();
      normals.setXYZ(index, tilted.x, tilted.y, tilted.z);
    }
  }
  return building;
}

/** 擋鏡頭的方塊：建築的實心部分，從地面到屋頂；伸出店面的雨棚自己一塊，從底面（base）開始。 */
export interface BuildingBlock {
  readonly x0: number;
  readonly x1: number;
  /** 正面與背面。 */
  readonly front: number;
  readonly back: number;
  readonly base?: number;
  readonly top: number;
}

/**
 * 把零件依材質合併成網格（公尺，本地座標見檔頭）。
 * @param name 群組的名字；網格叫 `name:材質`
 */
export function assembleBuilding(
  name: string,
  parts: Parts,
  { detail, lampsLit, covers = [], blocks, roof = false, thin = false }: BuildingOptions & {
    readonly covers?: readonly Cover[];
    readonly blocks: readonly BuildingBlock[];
    /** 車開得到它底下的屋頂或樓上：不擋鏡頭，擋住車的時候整個看穿（occluders.ts）。不要有玻璃與水痕。 */
    readonly roof?: boolean;
    /** 圍籬、矮牆、招牌柱：不擋鏡頭，擋住車的時候整組淡掉。一樣不要有玻璃與水痕。 */
    readonly thin?: boolean;
  },
): Group {
  const group = new Group();
  group.name = name;
  const materials = createMaterials(detail, lampsLit);
  const scale = ftToM(1);
  for (const kind of KINDS) {
    if (parts[kind].length === 0) {
      continue;
    }
    const geometry = mergeGeometries(parts[kind]);
    const seeThrough = kind === 'glass' || kind === 'stains' || kind === 'wires';
    const solid = kind !== 'inside' && !seeThrough;
    if (solid) {
      shadeUnderCovers(geometry, covers);
    }
    const mesh = new Mesh(geometry.scale(scale, scale, scale), materials[kind]);
    mesh.name = `${name}:${kind}`;
    mesh.castShadow = solid;
    // 屋頂與後牆只有朝外的一面：兩面都投影，陽光才不會從背後穿過店面。
    materials[kind].shadowSide = DoubleSide;
    mesh.receiveShadow = solid || kind === 'stains';
    // 玻璃後面才是要算遮蔽的東西；水痕沒有實體表面，電線太細。
    mesh.userData[SKIP_AMBIENT_OCCLUSION] = seeThrough;
    if (kind === 'leaves') {
      mesh.userData[AMBIENT_OCCLUSION_MATERIAL] = createLeafOcclusionMaterial(materials.leaves);
    } else if (kind === 'inside') {
      // 室內自己發光，不吃環境光遮蔽（法線那一遍的 A 寫 0）：不然窗框邊會有一圈雜點。
      mesh.userData[AMBIENT_OCCLUSION_MATERIAL] = new MeshNormalMaterial({ opacity: 0, blending: NoBlending, allowOverride: false });
    }
    group.add(mesh);
  }
  const boxes = blocks.map(({ x0, x1, front, back, base = 0, top }) =>
    occluderBox(
      { x: ftToM((x0 + x1) / 2), y: ftToM((base + top) / 2), z: ftToM((front + back) / 2) },
      { x: ftToM(x1 - x0), y: ftToM(top - base), z: ftToM(front - back) },
    ),
  );
  if (roof || thin) {
    registerOccluders(group, [{ boxes, parts: [], meshes: group.children as Mesh[], passable: true, roof }]);
  } else {
    registerCameraBlockers(group, boxes);
  }
  return group;
}

/** 把一組模型裡的一種料（assembleBuilding 的 `name:材質`）換成別的材質。 */
export function resurface(group: Group, kind: string, material: Material): Group {
  const mesh = group.getObjectByName(`${group.name}:${kind}`);
  if (mesh instanceof Mesh) {
    mesh.material = material;
  }
  return group;
}
