// 5-2 兩岸的護岸：一塊一塊砌起來的石牆、壓頂、墨綠色的欄杆，與對岸的人行道、單行道。座標是關卡的英尺。
// 石牆是一張 38.4 ft 長的貼圖：每一塊石頭的大小深淺都不同，有洩水孔、水流下來的痕跡，水面上一道青苔。
import {
  BufferAttribute, BufferGeometry, Color, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, RGBAFormat, RepeatWrapping, SRGBColorSpace,
} from 'three';
import { createRng, type Rng } from '../core/rng';
import { ftToM } from '../core/units';
import type { VehicleDetail } from '../render/quality';
import { CURB_HEIGHT_FT } from '../sites/curbPath';
import { block, lerp, mixed, only, shade } from './partShapes';
import type { Parts } from './storefrontKit';

/** 河（src/sites/riverside.ts）：兩面牆的頂端在這裡，往下微微斜出去；水面在 −8.4 ft。 */
export const RIVER = { near: 14.6, far: 56, water: -8.4, bottom: -9 } as const;
/** 朱紅色的橋佔的南北範圍：欄杆與壓頂在這裡斷開。 */
export const FOOTBRIDGE = { north: -121, south: -109 } as const;
/** 兩岸做到這裡（南北都是）：再過去是橫過來的街（riverEnds.ts）。 */
export const BANKS_END = 238;
/** 河在這裡轉彎：正面一道一樣的石牆。 */
export const BEND = 318;

const TILE = { long: 38.4, tall: 9.6 } as const;
const TILE_PX = { low: [512, 128], high: [1024, 256] } as const satisfies Readonly<Record<VehicleDetail, readonly [number, number]>>;
const COURSES = 8;
const STONES = [0xa09a8d, 0xaca598, 0x938d81, 0xb3ac9e, 0x8a857b, 0xa3967c, 0x9a9488];
const MORTAR = 0x6a645a;
const MOSS = 0x55603a;

/** 一塊石頭：左右兩端（英尺）、底色、凸出來多少（0–1）。 */
interface Stone {
  readonly from: number;
  readonly to: number;
  readonly color: Color;
  readonly rise: number;
}

function course(rng: Rng): Stone[] {
  const stones: Stone[] = [];
  const start = 1.2 + 1.8 * rng();
  for (let from = start; from < start + TILE.long - 0.01;) {
    const left = start + TILE.long - from;
    const to = from + (left < 3.6 ? left : 1.5 + 1.9 * rng());
    const color = new Color(STONES[Math.floor(rng() * STONES.length)] ?? 0xa09a8d).multiplyScalar(0.84 + 0.3 * rng());
    stones.push({ from, to, color, rise: rng() });
    from = to;
  }
  return stones;
}

/** 石牆的顏色（RGB）與高低（A：縫最低）；左右接得起來，最下面一列是牆腳。 */
function masonryTexels([wide, tall]: readonly [number, number]): Uint8Array {
  const rng = createRng(0x57a1);
  const courses = Array.from({ length: COURSES }, () => course(rng));
  const wrapped = (distance: number): number => Math.abs(((distance + TILE.long * 1.5) % TILE.long) - TILE.long / 2);
  // 洩水孔：一排每 6.4 ft 一個，上下兩排錯開；孔的底下與壓頂的接縫都有水痕，淺的是滲出來的白華。
  const holes = [2.95, 5.35].flatMap((y, row) => Array.from({ length: 6 }, (_, index) => ({ x: index * 6.4 + 1.6 + row * 3.2, y })));
  const streaks = [
    ...holes.map(({ x, y }) => ({ x, top: y, reach: 2 + 2.6 * rng(), half: 0.14 + 0.16 * rng(), depth: 0.4 + 0.25 * rng() })),
    ...Array.from({ length: 52 }, (_, index) => (
      { x: rng() * TILE.long, top: TILE.tall, reach: 2 + 7.5 * rng() ** 1.4, half: 0.1 + 0.7 * rng() ** 2, depth: index % 7 === 0 ? -0.5 : 0.2 + 0.35 * rng() }
    )),
  ];
  const mossEdge = Array.from({ length: 24 }, () => rng());
  const data = new Uint8Array(wide * tall * 4);
  const color = new Color();
  const [mortar, moss] = [new Color(MORTAR), new Color(MOSS)];
  for (let column = 0; column < wide; column += 1) {
    const x = ((column + 0.5) / wide) * TILE.long;
    const near = streaks.filter((streak) => wrapped(x - streak.x) < streak.half);
    const edge = (x / TILE.long) * mossEdge.length;
    const waver = lerp(mossEdge[Math.floor(edge)] ?? 0, mossEdge[Math.ceil(edge) % mossEdge.length] ?? 0, edge % 1);
    for (let row = 0; row < tall; row += 1) {
      const y = ((row + 0.5) / tall) * TILE.tall;
      const level = Math.min(COURSES - 1, Math.floor((y / TILE.tall) * COURSES));
      const up = (y / TILE.tall) * COURSES - level;
      const at = courses[level]?.find(({ from, to }) => (x >= from && x < to) || (x + TILE.long >= from && x + TILE.long < to));
      const along = at !== undefined && x < at.from ? x + TILE.long : x;
      const inset = at === undefined ? 0 : Math.min(along - at.from, at.to - along, up * 1.2, (1 - up) * 1.2);
      const grain = 0.92 + 0.16 * rng();
      let height = 0.1;
      if (at === undefined || inset < 0.035) {
        color.copy(mortar).multiplyScalar(grain);
      } else {
        // 石頭的邊磨圓了：上緣亮一點、下緣暗一點。
        const rim = Math.max(0, 1 - inset / 0.14);
        color.copy(at.color).multiplyScalar(grain * (1 + rim * (up > 0.5 ? 0.1 : -0.18)));
        height = 0.55 + 0.35 * at.rise - 0.3 * rim + 0.1 * (grain - 1);
      }
      for (const { x: middle, top, reach, half, depth } of near) {
        const down = (top - y) / reach;
        if (down > 0 && down < 1) {
          color.multiplyScalar(1 - depth * (1 - down) * (1 - wrapped(x - middle) / half));
        }
      }
      // 水線：青苔從水面往上爬，越高越零星；貼著水的一截是濕的。
      const above = y - (RIVER.water - RIVER.bottom);
      color.lerp(moss, 0.8 * Math.min(1, Math.max(0, 1.2 - (above + rng() * 0.9) / (1.1 + 1.7 * waver))));
      color.multiplyScalar(above < 0.45 ? 0.62 : 1);
      const hole = holes.reduce((nearest, { x: hx, y: hy }) => Math.min(nearest, Math.hypot(wrapped(x - hx), y - hy)), 9);
      if (hole < 0.17) {
        color.setHex(hole < 0.12 ? 0x14130f : 0x8f8a7f);
        height = hole < 0.12 ? 0 : 0.8;
      }
      color.convertLinearToSRGB();
      data.set([255 * color.r, 255 * color.g, 255 * color.b, 255 * height].map((value) => Math.max(0, Math.min(255, value))), (row * wide + column) * 4);
    }
  }
  return data;
}

function dataTexture(texels: Uint8Array, [wide, tall]: readonly [number, number]): DataTexture {
  const texture = new DataTexture(texels, wide, tall, RGBAFormat);
  texture.wrapS = RepeatWrapping;
  [texture.minFilter, texture.magFilter, texture.generateMipmaps, texture.anisotropy] = [LinearMipmapLinearFilter, LinearFilter, true, 8];
  texture.needsUpdate = true;
  return texture;
}

const materials = new Map<VehicleDetail, MeshStandardMaterial>();
/** 石牆；凹凸只有 high 才算。 */
function masonry(detail: VehicleDetail): MeshStandardMaterial {
  const made = materials.get(detail);
  if (made !== undefined) {
    return made;
  }
  const size = TILE_PX[detail];
  const texels = masonryTexels(size);
  const map = dataTexture(texels.map((value, index) => (index % 4 === 3 ? 255 : value)), size);
  map.colorSpace = SRGBColorSpace;
  const material = new MeshStandardMaterial({ map, roughness: 0.95, vertexColors: true, shadowSide: DoubleSide });
  if (detail === 'high') {
    [material.bumpMap, material.bumpScale] = [dataTexture(texels.map((_, index) => texels[index - (index % 4) + 3] ?? 0), size), 1.4];
  }
  materials.set(detail, material);
  return material;
}

/** 看得到河的地方都有牆：兩岸各一道，南北兩頭河轉彎的地方正面一道。from、to 是頂邊的兩端，out 是朝水的方向；light 是水面與對岸反過來的光（背光的多一點）。 */
const WALL_RUNS = [
  { from: [RIVER.near, -BEND], to: [RIVER.near, BEND], out: [1, 0], light: 1.12 },
  { from: [RIVER.far, BEND], to: [RIVER.far, -BEND], out: [-1, 0], light: 1.38 },
  { from: [RIVER.far, -BEND], to: [RIVER.near, -BEND], out: [0, 1], light: 1 },
  { from: [RIVER.near, BEND], to: [RIVER.far, BEND], out: [0, -1], light: 1.3 },
] as const;

/** 石牆：頂端在人行道的高度，牆腳往水裡斜出去。一段一段的深淺略有不同，重複的貼圖才看不出來。 */
export function createRiverWalls(name: string, detail: VehicleDetail): Mesh {
  const rng = createRng(0x3a11);
  const [positions, normals, uvs, colors, indices]: [number[], number[], number[], number[], number[]] = [[], [], [], [], []];
  const [top, batter] = [CURB_HEIGHT_FT, 0.45];
  const slope = Math.hypot(batter, top - RIVER.bottom);
  for (const { from, to, out, light } of WALL_RUNS) {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const pieces = Math.ceil(length / 19.2);
    const offset = rng();
    for (let piece = 0; piece <= pieces; piece += 1) {
      const t = piece / pieces;
      const [x, z] = [lerp(from[0], to[0], t), lerp(from[1], to[1], t)];
      const tone = light * (0.88 + 0.2 * rng());
      for (const low of [true, false]) {
        const away = low ? batter : 0;
        positions.push(x + out[0] * away, low ? RIVER.bottom : top, z + out[1] * away);
        normals.push((out[0] * (top - RIVER.bottom)) / slope, batter / slope, (out[1] * (top - RIVER.bottom)) / slope);
        uvs.push(offset + (t * length) / TILE.long, low ? 0 : (top - RIVER.bottom) / TILE.tall);
        colors.push(tone, tone, tone * 0.985);
      }
      if (piece > 0) {
        const a = positions.length / 3 - 4;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  geometry.setIndex(indices);
  const scale = ftToM(1);
  const mesh = new Mesh(geometry.scale(scale, scale, scale), masonry(detail));
  mesh.name = `${name}:stone`;
  [mesh.castShadow, mesh.receiveShadow] = [true, true];
  return mesh;
}

/** 欄杆：每 6.56 ft 一根方柱、三根橫桿，立在淺色的混凝土壓頂上。 */
export const RAIL_GREEN = 0x2f4f42;
const RAILING = { pitch: 6.56, top: 4.1, rails: [1.85, 2.8, 3.95] } as const;
const COPING = { low: 0.4, top: 0.95, color: 0xb7b1a3 } as const;
/** 壓頂從 x0 到 x1，欄杆的中心在 at。 */
const BANKS = { near: { x0: 13.25, x1: 14.9, at: 13.75 }, far: { x0: 55.7, x1: 57.35, at: 56.85 } } as const;

/** 兩岸的欄杆分成幾段，朱紅色的橋那裡斷開。 */
export const RAIL_RUNS: readonly (readonly [z0: number, z1: number])[] = [[-BANKS_END, FOOTBRIDGE.north - 0.5], [FOOTBRIDGE.south + 0.5, BANKS_END]];

/** 一段壓頂與欄杆；手機的版本少畫看不到的面，對岸的柱子隔一根一根。 */
export function railingParts(parts: Parts, [z0, z1]: readonly [number, number], bank: keyof typeof BANKS, detail: VehicleDetail, rng: Rng): void {
  const { x0, x1, at } = BANKS[bank];
  const high = detail === 'high';
  const spans = 2 * Math.round((z1 - z0) / RAILING.pitch / 2);
  const pitch = (z1 - z0) / spans;
  const group = high ? 1 : 4;
  for (let from = 0; from < spans; from += group) {
    const piece = block(x0, x1, COPING.low, COPING.top, z0 + from * pitch + 0.03, Math.min(z1, z0 + (from + group) * pitch) - 0.03, shade(COPING.color, 0.9 + 0.16 * rng()));
    parts.stone.push(high ? piece : only(piece, 'up', 'left', 'right'));
  }
  for (let post = 0; post <= spans; post += high || bank === 'near' ? 1 : 2) {
    const z = Math.min(z1 - 0.2, Math.max(z0 + 0.2, z0 + post * pitch));
    const piece = block(at - 0.15, at + 0.15, COPING.top, RAILING.top, z - 0.15, z + 0.15, shade(RAIL_GREEN, 0.88 + 0.24 * rng()));
    parts.trim.push(only(piece, 'left', 'right', 'front', 'back', ...(high ? (['up'] as const) : [])));
  }
  // 橫桿一節八格；接頭藏在柱子裡。
  for (let span = 0; span < spans; span += 8) {
    const [from, to] = [z0 + span * pitch, Math.min(z1, z0 + (span + 8) * pitch)];
    RAILING.rails.forEach((y, index) => {
      const half = index === 2 ? 0.12 : 0.085;
      parts.trim.push(only(block(at - half, at + half, y - half, y + half, from, to, shade(RAIL_GREEN, 0.9 + 0.2 * rng())), 'left', 'right', 'up', 'down'));
    });
  }
}

/** 對岸：紅褐色磚的人行道（櫻花種在上面）、單行道、房子前面窄窄的一條走道。 */
const FAR_WALK = { curb: 66, lane: 66.5, laneEnd: 76.4, back: 88 } as const;
const PAVING = 0xb39a86;
export function farWalkParts(parts: Parts, detail: VehicleDetail, rng: Rng): void {
  const { curb, lane, laneEnd, back } = FAR_WALK;
  const step = detail === 'high' ? 6.8 : 34;
  const slab = (x0: number, x1: number, y: number, z0: number, z1: number, color: number, kind: 'stone' | 'gravel' | 'matte'): void => {
    parts[kind].push(only(block(x0, x1, y - 0.2, y, z0, z1, color), 'up'));
  };
  // 磚縫：底下墊一片暗的，兩塊之間露出來。
  slab(57.3, back, CURB_HEIGHT_FT - 0.05, -BANKS_END, BANKS_END, shade(PAVING, 0.72), 'stone');
  for (let z = -BANKS_END; z < BANKS_END - 0.1; z += step) {
    slab(57.3, curb, CURB_HEIGHT_FT, z, z + step - 0.05, shade(PAVING, 0.92 + 0.14 * rng()), 'stone');
    slab(laneEnd + 0.5, back, CURB_HEIGHT_FT, z, z + step - 0.05, shade(mixed(PAVING, 0xb0aa9e, 0.6), 0.92 + 0.14 * rng()), 'stone');
  }
  slab(lane, laneEnd, CURB_HEIGHT_FT + 0.05, -BANKS_END, BANKS_END, 0x5b5854, 'gravel');
  for (const x of [curb + 0.25, laneEnd + 0.25]) {
    slab(x - 0.25, x + 0.25, CURB_HEIGHT_FT + 0.1, -BANKS_END, BANKS_END, 0xaaa599, 'stone');
  }
  for (const x of [lane + 0.7, laneEnd - 0.7]) {
    slab(x - 0.2, x + 0.2, CURB_HEIGHT_FT + 0.1, -BANKS_END, BANKS_END, 0xd9d6cc, 'matte');
  }
}
