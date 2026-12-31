// 櫻花的貼圖：照真的大小一朵一朵畫（五瓣、瓣尖有缺口、花心微紅），十幾朵結成一球，再一球一球沿著小枝長成一段花枝。
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, SRGBColorSpace } from 'three';
import { createRng, type Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { coveredMipmaps, type MipLevel } from './foliage';
import { lerp } from './partShapes';

/** 大圖分成 2 × 2 格：左邊兩格各畫一段開滿的花枝，右邊兩格各畫上下兩段疏的小枝。枝條都從左邊往右長。 */
type Cell = readonly [column: 0 | 1, row: 0 | 1];
const CELLS: readonly Cell[] = [[0, 0], [1, 0], [0, 1], [1, 1]];
/** 一段花枝在大圖上的範圍（0–1）；高是寬的 tall 倍。 */
export interface BlossomPatch {
  readonly u: number;
  readonly v: number;
  readonly tall: number;
}
export const FULL_BOUGHS: readonly BlossomPatch[] = [{ u: 0, v: 0, tall: 1 }, { u: 0, v: 0.5, tall: 1 }];
export const LOOSE_BOUGHS: readonly BlossomPatch[] = [0, 0.25, 0.5, 0.75].map((v) => ({ u: 0.5, v, tall: 0.5 }));
/** 一格是多寬的東西（英尺）：葉片做成這個大小，花才是真的大小。 */
const TILE_FT = 3;

/** 一格幾個像素；一朵花的半徑、一球花的半徑、小枝上隔多遠結一球（英尺）。 */
const TILE_PX = { low: 256, high: 512 } as const;
const FLOWER_FT = 0.058;
const PUFF_FT = 0.155;
const NODE_FT = 0.21;
const GOLDEN = 2.39996;

type Rgb = readonly [number, number, number];
type Spot = readonly [x: number, y: number];
const PETAL: Rgb = [255, 251, 252];
const BLUSH: Rgb = [253, 238, 241];
/** 一球與一球之間的深處：粉褐色，不是灰的。 */
const SHADED: Rgb = [150, 117, 125];
/** 花心：剛開的偏黃綠，開久了轉紅；大半都很淡，遠看才不會變成一粒一粒的紅點。 */
const EYES: readonly Rgb[] = [[218, 128, 144], [234, 180, 184], [240, 208, 194], [242, 218, 206], [246, 226, 218]];
const POLLEN: Rgb = [244, 214, 170];
const STALK: Rgb = [176, 124, 112];
const TWIG: Rgb = [62, 45, 42];
const TWIG_LIT: Rgb = [140, 112, 100];

interface Tile {
  readonly data: Uint8Array;
  readonly sizePx: number;
  readonly pxPerFt: number;
}

const between = (from: Rgb, to: Rgb, t: number): Rgb => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t];

/** 把 (x, y) 附近 reach 以內的每個像素問過一遍；at 給的是離中心幾個 reach，回傳顏色或不畫。單位是英尺。 */
function stamp({ data, sizePx, pxPerFt }: Tile, x: number, y: number, reach: number, at: (dx: number, dy: number) => Rgb | undefined): void {
  const [column0, column1] = [Math.max(0, Math.floor((x - reach) * pxPerFt)), Math.min(sizePx - 1, Math.ceil((x + reach) * pxPerFt))];
  const [row0, row1] = [Math.max(0, Math.floor((y - reach) * pxPerFt)), Math.min(sizePx - 1, Math.ceil((y + reach) * pxPerFt))];
  for (let row = row0; row <= row1; row += 1) {
    for (let column = column0; column <= column1; column += 1) {
      const color = at(((column + 0.5) / pxPerFt - x) / reach, ((row + 0.5) / pxPerFt - y) / reach);
      if (color !== undefined) {
        const offset = (row * sizePx + column) * 4;
        [data[offset], data[offset + 1], data[offset + 2], data[offset + 3]] = [...color, 255];
      }
    }
  }
}

/** 一朵花。turn 是花朝哪邊側過去，lean 是側多少（0 = 正對著，1 = 只看到側面）；tone 是整朵的明暗（0 = 在最深處，1 = 最亮）。 */
function paintFlower(tile: Tile, [x, y]: Spot, radius: number, turn: number, lean: number, tone: number, rng: Rng): void {
  const [cos, sin, squash] = [Math.cos(turn), Math.sin(turn), Math.max(0.35, Math.sqrt(1 - lean * lean))];
  const [spin, eye, blush] = [rng() * 6, EYES[Math.floor(rng() * EYES.length)] ?? PETAL, 0.25 + 0.6 * rng()];
  stamp(tile, x, y, radius, (dx, dy) => {
    const [along, across] = [(dx * cos + dy * sin) / squash, dy * cos - dx * sin];
    const out = Math.hypot(along, across);
    // 一瓣佔一圈的五分之一；side 是離瓣的中線多遠（0–1）。
    const petal = (Math.atan2(across, along) + spin) / (0.4 * Math.PI);
    const side = Math.abs(petal - Math.round(petal)) * 2;
    if (out > 1 - 0.44 * side ** 2.6 - 0.15 * Math.max(0, 1 - side * 4)) {
      return undefined;
    }
    const stamen = petal * 2 + 0.25;
    const pollen = out < 0.46 && out > 0.34 && Math.abs(stamen - Math.round(stamen)) < 0.12;
    const color = out < 0.24 ? between(eye, PETAL, (out / 0.24) ** 2) : pollen ? POLLEN : between(PETAL, BLUSH, blush * out * out);
    // 瓣與瓣交界的地方壓在下面，暗一點。
    return between(SHADED, color, Math.min(1, tone * (1 - 0.35 * Math.max(0, side - 0.7) * out)));
  });
}

/** 一段細細的枝或花梗。 */
function paintStick(tile: Tile, [x0, y0]: Spot, [x1, y1]: Spot, half: number, dark: Rgb, lit: Rgb): void {
  const beads = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (half * 0.8));
  for (let bead = 0; bead <= beads; bead += 1) {
    const t = bead / beads;
    stamp(tile, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, half, (dx, dy) => (dx * dx + dy * dy > 1 ? undefined : between(dark, lit, Math.max(0, dy) * 0.6)));
  }
}

/**
 * 一球花：外圈的側著開、壓在下面，中間的正對著人；縫裡墊著影子裡的花瓣，不是洞。
 * 有兩三朵的花梗長一點，伸到球的外面：輪廓才不是圓的。tone 是整球的明暗（0–1）。
 */
function paintPuff(tile: Tile, [x, y]: Spot, tone: number, rng: Rng): void {
  const [radius, phase, flowers] = [PUFF_FT * (0.7 + 0.5 * rng()), rng() * 6, 10 + Math.floor(rng() * 5)];
  const shadow = between(SHADED, PETAL, tone * 0.55);
  stamp(tile, x, y, radius * 0.72, (dx, dy) => (dx * dx + dy * dy < 1 ? shadow : undefined));
  for (let flower = 0; flower < flowers; flower += 1) {
    const stray = flower < 3;
    const out = stray ? 1.05 + 0.35 * rng() : Math.sqrt(1 - (flower - 2.6) / (flowers - 3)) * (0.8 + 0.3 * rng());
    const turn = flower * GOLDEN + phase + 0.7 * rng();
    const at: Spot = [x + Math.cos(turn) * radius * out * 0.88, y + Math.sin(turn) * radius * out * 0.88];
    if (stray) {
      paintStick(tile, [lerp(x, at[0], 0.7), lerp(y, at[1], 0.7)], at, 0.006, STALK, STALK);
    }
    const bright = tone * (1.08 - 0.3 * Math.min(1, out)) + 0.12 * rng();
    paintFlower(tile, at, FLOWER_FT * (0.84 + 0.28 * rng()), turn + rng() - 0.5, Math.min(0.92, out * (0.55 + 0.4 * rng())), bright, rng);
  }
}

interface Twig {
  readonly from: Spot;
  readonly to: Spot;
  readonly half: number;
}

/**
 * 一段花枝。小枝從左邊中間長出來，左右交替分叉、歪歪扭扭；花球結在節上，有深有淺：
 * 底下的在暗處，枝條壓在中間，最上面的最亮。縫裡看得到黑黑的枝條與更深的一層。
 */
function paintBough(tile: Tile, middle: number, full: boolean, rng: Rng): void {
  const [nodes, twigs]: [Spot[], Twig[]] = [[], []];
  // 左邊是枝條伸進來的地方，另外三邊不能碰到格子的邊。
  const [far, wide] = [TILE_FT - PUFF_FT * 1.6, TILE_FT / (full ? 2 : 4) - PUFF_FT * 1.6];
  const inside = ([x, y]: Spot): boolean => x < far && Math.abs(y - middle) < wide;
  const grow = (from: Spot, turn: number, length: number, half: number, order: number): void => {
    const steps = Math.max(2, Math.round(length / NODE_FT));
    let [at, bend, side] = [from, turn, rng() < 0.5 ? 1 : -1];
    for (let step = 1; step <= steps; step += 1) {
      bend = turn + (bend - turn) * 0.55 + (rng() - 0.5) * 0.6;
      const next: Spot = [at[0] + (Math.cos(bend) * length) / steps, at[1] + (Math.sin(bend) * length) / steps];
      if (!inside(next)) {
        return;
      }
      twigs.push({ from: at, to: next, half: half * (1 - (0.6 * step) / steps) });
      at = next;
      if (order > 0 && step < steps && (full || step % 2 === 0)) {
        side = -side;
        // 靠近根部三分之一的地方分出去的最長，越往枝梢越短：整段花枝是一片葉子的形狀，不是方的。
        const long = (order === 2 ? 1.5 : 0.42) * Math.min(1, 0.45 + (2 * step) / steps, 1.5 * (1 - step / steps)) * (0.6 + 0.5 * rng());
        grow(at, bend + side * (0.6 + 0.35 * rng()), full ? long : long * 0.65, half * 0.62, full ? order - 1 : 0);
      }
      if (order < 2 || step > 1) {
        nodes.push([at[0] + (rng() - 0.5) * 0.14, at[1] + (rng() - 0.5) * 0.14]);
      }
    }
  };
  grow([0, middle], 0, TILE_FT - PUFF_FT * 2, 0.024, 2);
  const puffs = nodes.filter((at) => inside(at) && at[0] > PUFF_FT * 1.6).map((at) => ({ at, depth: rng() })).sort((a, b) => a.depth - b.depth);
  const paint = (from: number, to: number): void =>
    puffs.filter(({ depth }) => depth >= from && depth < to).forEach(({ at, depth }) => paintPuff(tile, at, Math.min(1, 0.2 + 1.15 * depth), rng));
  paint(0, 0.6);
  twigs.forEach(({ from, to, half }) => paintStick(tile, from, to, half, TWIG, TWIG_LIT));
  paint(0.6, 1);
}

/** 大圖的一格（RGBA）；A 是花的形狀，沒有花的地方先塗上花的顏色，縮小時邊緣才不會變黑。 */
export function blossomTexels([column, row]: Cell, sizePx: number): Uint8Array {
  const data = new Uint8Array(sizePx * sizePx * 4);
  for (let offset = 0; offset < data.length; offset += 4) {
    data.set([232, 214, 218, 0], offset);
  }
  const [tile, rng] = [{ data, sizePx, pxPerFt: sizePx / TILE_FT }, createRng(0x5a4a + column * 2 + row)];
  (column === 0 ? [0.5] : [0.25, 0.75]).forEach((middle) => paintBough(tile, TILE_FT * middle, column === 0, rng));
  return data;
}

/** 四格各自縮小（每一格花佔的面積不同），再拼成一張。 */
function atlasLevels(sizePx: number): MipLevel[] {
  const tiles = CELLS.map((cell) => ({ cell, levels: coveredMipmaps(blossomTexels(cell, sizePx), sizePx) }));
  const levels: MipLevel[] = [];
  for (let [size, level] = [sizePx, 0]; size >= 1; size /= 2, level += 1) {
    const data = new Uint8Array(size * size * 16);
    for (const { cell: [column, row], levels: own } of tiles) {
      const from = own[level]?.data ?? new Uint8Array();
      for (let line = 0; line < size; line += 1) {
        data.set(from.subarray(line * size * 4, (line + 1) * size * 4), ((row * size + line) * size * 2 + column * size) * 4);
      }
    }
    levels.push({ data, width: size * 2, height: size * 2 });
  }
  return levels;
}

const textures = new Map<VehicleDetail, DataTexture>();

/** 全部的櫻花共用一張。 */
export function blossomTexture(detail: VehicleDetail): DataTexture {
  const made = textures.get(detail);
  if (made !== undefined) {
    return made;
  }
  const levels = atlasLevels(TILE_PX[detail]);
  const [{ data, width } = { data: null, width: 1 }] = levels;
  const texture = new DataTexture(data, width, width, RGBAFormat);
  texture.mipmaps = levels;
  texture.generateMipmaps = false;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  textures.set(detail, texture);
  return texture;
}
