// 2-2 的停車場大樓（cityGarage.ts）共用的尺寸、顏色與小零件。
// 本地座標（英尺）：原點在車道開口的正中央，正面是 z = 0、朝 +Z；y = 0 是路面，人行道的頂面在 CURB_HEIGHT_FT。
// 樓上幾層、樓梯間、最裡面那一排車都不在場地光（render/lightBake.ts）的範圍裡：燈光自己算，烘在頂點顏色上，放進 inside。
import { BufferAttribute, Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { glowing, plain, type Rgb } from './interiorKit';
import { block, only, type Point } from './partShapes';
import { lettering } from './signLetters';
import type { BuildingOptions } from './storefrontKit';
import { meshOf } from './tubes';
import { polygons } from './victorianHouse';

export const LEFT = -24;
export const RIGHT = 30;
/** 車道的開口：左右各多寬、淨高。 */
export const HALF_OPENING = 12;
export const CLEAR = 11.5;
/** 女兒牆的頂。 */
export const ROOF = 46;
/** 樓梯間從哪個 x 開始；胸牆停在它前面，中間一道縫。 */
export const TOWER_X = 17.6;
/** 地下一樓的裡面：開口後面 3 ft 起的房間（自己一份細的光），再往裡是烘好的最後一段。 */
export const ROOM = { front: -3, back: -45, end: -55.6 } as const;

const BAND_FT = 3.8;
const STOREY_FT = 10.25;
export interface Deck {
  /** 胸牆的底、頂，上一層胸牆的底。 */
  readonly low: number;
  readonly rail: number;
  readonly high: number;
  /** 樓板的頂面與上面那一層樓板的底面。 */
  readonly floor: number;
  readonly ceiling: number;
}
/** 樓上：三層有頂的，最後一個是屋頂。 */
export const DECKS: readonly Deck[] = [0, 1, 2, 3].map((level) => {
  const low = CLEAR + level * STOREY_FT;
  return { low, rail: Math.min(low + BAND_FT, ROOF), high: low + STOREY_FT, floor: low + 2.2, ceiling: low + STOREY_FT + 1.55 };
});

export const CONCRETE = 0xa39d92;
export const WHITE_PAINT = 0xbdbcb3;
/** 識別色：牆腳的色帶、招牌、票亭。 */
export const BLUE = 0x1f4f86;
export const YELLOW = 0xd9a516;
export const BLACK = 0x17181a;
export const ZINC = 0x969a98;

export const SIDES = ['front', 'left', 'right', 'up', 'down'] as const;

/** 整棟用到的字（每一個只跟招牌表要一次，見 cityGarage.ts）。 */
export interface Words {
  readonly name: string;
  readonly full: string;
  readonly enter: string;
  readonly exit: string;
  readonly clearance: string;
}

// ── 自己算的燈光 ─────────────────────────────────────────────────────────

/** 一組燈管：管子上的取樣點、一點有多亮、牆與地面反射回來的光。 */
export interface Lamps {
  readonly at: readonly Point[];
  readonly power: number;
  readonly fill: number;
  readonly tint: Rgb;
}

/** 很近的地方也不會無限亮。 */
const SOFT = 5;
/** 反光往哪裡看得到：街上的鏡頭。 */
const VIEW = new Vector3(0.05, -0.1, 0.99).normalize();

/** 把燈光乘進頂點顏色。gloss 是車漆：再加上一點朝鏡頭反射過來的光。 */
export function underLamps(geometry: BufferGeometry, { at, power, fill, tint }: Lamps, gloss = 0): BufferGeometry {
  const positions = geometry.getAttribute('position');
  const normals = geometry.getAttribute('normal');
  const colors = geometry.getAttribute('color');
  const [normal, way, mirrored] = [new Vector3(), new Vector3(), new Vector3()];
  for (let index = 0; index < positions.count; index += 1) {
    normal.fromBufferAttribute(normals, index);
    mirrored.copy(normal).multiplyScalar(2 * normal.dot(VIEW)).sub(VIEW);
    let light = fill;
    let shine = 0;
    for (const [x, y, z] of at) {
      way.set(x - positions.getX(index), y - positions.getY(index), z - positions.getZ(index));
      const squared = way.lengthSq();
      way.multiplyScalar(1 / Math.sqrt(squared + 1e-6));
      light += (power * Math.max(0, normal.dot(way))) / (squared + SOFT);
      shine += (gloss * power * Math.max(0, mirrored.dot(way)) ** 20) / (squared + 4 * SOFT);
    }
    colors.setXYZ(
      index,
      (colors.getX(index) * light + shine) * tint[0],
      (colors.getY(index) * light + shine) * tint[1],
      (colors.getZ(index) * light + shine) * tint[2],
    );
  }
  return plain(geometry);
}

/** 自己發光的東西沒開燈時的樣子。 */
export const lamp = ({ lampsLit }: Pick<BuildingOptions, 'lampsLit'>, on: Rgb, off: Rgb): Rgb => (lampsLit ? on : off);

// ── 形狀 ─────────────────────────────────────────────────────────────────

const vec = (point: Point): Vector3 => new Vector3(...point);

/** 平行四邊形切成小格（燈光的漸層要有頂點才畫得出來）：從 corner 沿著 u、v 兩邊，朝 u × v。 */
export function grid(corner: Point, u: Point, v: Point, columns: number, rows: number, color: number): BufferGeometry {
  const [from, across, along] = [vec(corner), vec(u), vec(v)];
  const normal = across.clone().cross(along).normalize().toArray();
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      positions.push(...from.clone().addScaledVector(across, column / columns).addScaledVector(along, row / rows).toArray());
      normals.push(...normal);
      if (row < rows && column < columns) {
        const first = row * (columns + 1) + column;
        const above = first + columns + 1;
        indices.push(first, first + 1, above + 1, first, above + 1, above);
      }
    }
  }
  return meshOf(positions, normals, indices, color);
}

/** 凸多邊形只留 x 在 limit 的 side 那一邊的部分；疊在一起的點只留一個。 */
function clip(points: readonly (readonly [number, number])[], limit: number, side: 1 | -1): (readonly [number, number])[] {
  const inside = ([x]: readonly [number, number]): boolean => side * (x - limit) >= 0;
  const kept = points.flatMap((from, index) => {
    const to = points[(index + 1) % points.length] ?? from;
    const cut = [limit, from[1] + ((to[1] - from[1]) * (limit - from[0])) / (to[0] - from[0] || 1)] as const;
    return [...(inside(from) ? [from] : []), ...(inside(from) === inside(to) ? [] : [cut])];
  });
  return kept.filter(([x, y], index) => {
    const [nx, ny] = kept[(index + 1) % kept.length] ?? [x, y];
    return Math.hypot(nx - x, ny - y) > 1e-3;
  });
}

/** 朝 +Z 的一片黃黑斜紋。 */
export function hazard([x0, x1, y0, y1]: readonly [number, number, number, number], z: number, pitch: number, lean = 1): BufferGeometry {
  const slant = (y1 - y0) * lean;
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  const count = Math.ceil((x1 - x0 + Math.abs(slant)) / pitch) + 2;
  for (let index = 0; index < count; index += 1) {
    const x = x0 - Math.max(0, slant) + (index - 1) * pitch;
    for (const [from, color] of [[0, YELLOW], [pitch / 2, BLACK]] as const) {
      const strip = [[x + from, y0], [x + from + pitch / 2, y0], [x + from + pitch / 2 + slant, y1], [x + from + slant, y1]] as const;
      const face = clip(clip(strip, x0, 1), x1, -1);
      if (face.length > 2) {
        faces.push(face.map(([px, py]) => new Vector3(px, py, z)));
        colors.push(color);
      }
    }
  }
  return polygons(faces, colors);
}

/** 地上或牆上的一塊髒：中間深、邊緣淡到沒有。u、v 是兩個半徑，朝 u × v。 */
export function smudge(middle: Point, u: Point, v: Point, strength: number, sides = 10): BufferGeometry {
  const [center, across, along] = [vec(middle), vec(u), vec(v)];
  const normal = across.clone().cross(along).normalize().toArray();
  const rings = [[0.5, strength], [1, 0]] as const;
  const positions = [...center.toArray()];
  const alphas = [strength];
  const indices: number[] = [];
  for (const [ring, [reach, alpha]] of rings.entries()) {
    for (let side = 0; side < sides; side += 1) {
      const angle = (side / sides) * Math.PI * 2;
      // 邊緣不是正圓。
      const wobble = reach * (1 + 0.16 * Math.sin(3 * angle + middle[0] * 7 + middle[2] * 3));
      positions.push(...center.clone().addScaledVector(across, Math.cos(angle) * wobble).addScaledVector(along, Math.sin(angle) * wobble).toArray());
      alphas.push(alpha);
      const next = (side + 1) % sides;
      const [near, far] = [1 + (ring - 1) * sides, 1 + ring * sides];
      if (ring === 0) {
        indices.push(0, far + side, far + next);
      } else {
        indices.push(near + side, far + side, far + next, near + side, far + next, near + next);
      }
    }
  }
  return stainOf(positions, alphas.flatMap(() => normal), indices, alphas);
}

/** 牆上的水痕，從 y 往下流：一條一條，中間深、兩側與下面淡掉。朝 +Z。 */
export function runs([x0, x1]: readonly [number, number], y: number, count: number, reach: number, z: number, seed: number): BufferGeometry {
  const rng = createRng(seed);
  const positions: number[] = [];
  const alphas: number[] = [];
  const indices: number[] = [];
  for (let run = 0; run < count; run += 1) {
    const [x, half, long, strength] = [x0 + (x1 - x0) * rng(), 0.07 + 0.26 * rng() ** 2, reach * (0.2 + 0.8 * rng() ** 1.6), 0.2 + 0.36 * rng()];
    const first = positions.length / 3;
    for (const [down, wide, alpha] of [[0, 1, 0.8], [0.3, 0.8, 1], [1, 0.4, 0]] as const) {
      for (const side of [-1, 0, 1]) {
        positions.push(x + side * half * wide, y - down * long, z);
        alphas.push(side === 0 ? alpha * strength : 0);
      }
    }
    for (const row of [0, 3]) {
      for (const column of [0, 1]) {
        const at = first + row + column;
        indices.push(at + 3, at + 4, at + 1, at + 3, at + 1, at);
      }
    }
  }
  return stainOf(positions, alphas.flatMap(() => [0, 0, 1]), indices, alphas);
}

/** 牆腳往上濺的泥、壓頂底下的灰：在 y = dark 最深，到 y = clear 淡掉，邊緣高高低低。朝 +Z。 */
export function grime([x0, x1]: readonly [number, number], dark: number, clear: number, z: number, strength: number): BufferGeometry {
  const cells = Math.max(2, Math.round((x1 - x0) / 1.3));
  const positions: number[] = [];
  const alphas: number[] = [];
  const indices: number[] = [];
  for (let cell = 0; cell <= cells; cell += 1) {
    const x = x0 + ((x1 - x0) * cell) / cells;
    const reach = 0.75 + 0.25 * Math.sin(x * 2.3) + 0.2 * Math.sin(x * 5.1);
    positions.push(x, dark, z, x, dark + (clear - dark) * reach, z);
    alphas.push(cell === 0 || cell === cells ? 0 : strength, 0);
    if (cell < cells) {
      const at = cell * 2;
      indices.push(...(clear > dark ? [at, at + 2, at + 3, at, at + 3, at + 1] : [at + 1, at + 3, at + 2, at + 1, at + 2, at]));
    }
  }
  return stainOf(positions, alphas.flatMap(() => [0, 0, 1]), indices, alphas);
}

/** 半透明的髒（stains）：頂點顏色帶透明度，沒有貼圖座標。 */
function stainOf(positions: readonly number[], normals: readonly number[], indices: number[], alphas: readonly number[]): BufferGeometry {
  const geometry = meshOf(positions, normals, indices, 0xffffff);
  geometry.deleteAttribute('uv');
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(alphas.flatMap((alpha) => [1, 1, 1, alpha])), 4));
  return geometry;
}

/** 牆上的一道裂縫：順著點走的細線，中間粗、兩頭尖；貼在朝 +Z 的牆 z 前面。 */
export function crack(points: readonly (readonly [number, number])[], z: number, wide: number, color: number): BufferGeometry {
  const last = points.length - 1;
  const half = (index: number): number => (index === 0 || index === last ? 0.12 : 1) * (wide / 2);
  return polygons(
    points.slice(0, -1).map(([x, y], index) => {
      const [nx, ny] = points[index + 1] ?? [x, y];
      const length = Math.hypot(nx - x, ny - y) || 1;
      const [ax, ay] = [-(ny - y) / length, (nx - x) / length];
      const [from, to] = [half(index), half(index + 1)];
      return [new Vector3(x - ax * from, y - ay * from, z), new Vector3(nx - ax * to, ny - ay * to, z), new Vector3(nx + ax * to, ny + ay * to, z), new Vector3(x + ax * from, y + ay * from, z)];
    }),
    color,
  );
}

/** 出口上面的綠燈：小燈箱，底邊中心在原點，朝 +Z。 */
export function exitSign(text: string, options: BuildingOptions): BufferGeometry[] {
  return [
    glowing(only(block(-0.72, 0.72, 0, 0.72, -0.22, 0, 0), ...SIDES), lamp(options, [0.016, 0.05, 0.03], [0.02, 0.03, 0.025])),
    glowing(lettering(text, { x: 0, y: 0.13, z: 0.012, height: 0.46, depth: 0, color: 0xffffff }, options.detail), lamp(options, [0.05, 1.15, 0.34], [0.03, 0.14, 0.07])),
  ];
}
