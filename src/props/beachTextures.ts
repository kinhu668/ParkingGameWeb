// 4-3 的著色器用的三張小貼圖，固定種子、CPU 算一次、四邊接得起來：
//   沙：RG = 踩過的沙面往 x、z 的坡度，B = 凹處暗、沙粒深淺，A = 大片的深淺
//   海：RG = 風浪往 x、z 的坡度，B = 浪高，A = 泡沫的網（照名次拉平：大於 1 − c 的地方剛好佔 c 那麼多）
//   岩：RG = 砂岩裂面的坡度，B = 縫裡暗，A = 大片的深淺（也用來拉成一層一層的岩層）
// 不用著色器現算雜訊：貼圖有 mipmap，遠處不會閃，也便宜。
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three';
import { createRng, type Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { clamp01, ramp } from './beachProfile';

/** 邊長（像素，2 的次方）：手機用小的，少算四分之三。 */
const SIZES: Readonly<Record<VehicleDetail, number>> = { low: 128, high: 256 };
/** 正方形的一張，一個像素一個數字。 */
interface Field {
  readonly size: number;
  readonly values: Float32Array;
}

function fieldOf(size: number, at: (x: number, y: number) => number): Field {
  const values = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      values[y * size + x] = at(x, y);
    }
  }
  return { size, values };
}

/** 讀一格；超出邊緣就繞到另一邊。 */
const texel = ({ size, values }: Field, x: number, y: number): number => values[(y & (size - 1)) * size + (x & (size - 1))] ?? 0;

/** 幾層四邊接得起來的平滑雜訊照權重相加，大約在 ±0.5；cells 是一邊幾個格點。 */
function layers(rng: Rng, size: number, parts: readonly (readonly [cells: number, weight: number])[]): Field {
  const lattices = parts.map(([cells, weight]) => ({ cells, weight, points: Float32Array.from({ length: cells * cells }, () => rng() - 0.5) }));
  return fieldOf(size, (px, py) => {
    let sum = 0;
    for (const { cells, weight, points } of lattices) {
      const [x, y] = [(px / size) * cells, (py / size) * cells];
      const [column, row] = [Math.floor(x), Math.floor(y)];
      const [tx, ty] = [ramp(0, 1, x - column), ramp(0, 1, y - row)];
      const [low, high] = [(row % cells) * cells, ((row + 1) % cells) * cells];
      const [left, right] = [column % cells, (column + 1) % cells];
      const top = (points[low + left] ?? 0) * (1 - tx) + (points[low + right] ?? 0) * tx;
      const bottom = (points[high + left] ?? 0) * (1 - tx) + (points[high + right] ?? 0) * tx;
      sum += weight * (top * (1 - ty) + bottom * ty);
    }
    return sum;
  });
}

/** 換成名次（0 到 1）：每一種深淺佔的面積一樣大。 */
function ranked({ size, values }: Field): Field {
  const order = Uint32Array.from(values.keys()).sort((a, b) => (values[a] ?? 0) - (values[b] ?? 0));
  const ranks = new Float32Array(values.length);
  order.forEach((index, rank) => {
    ranks[index] = rank / values.length;
  });
  return { size, values: ranks };
}

/** 四個色版（0 到 1）合成一張貼圖。 */
function textureOf(channels: readonly [Field, Field, Field, Field]): DataTexture {
  const [{ size }] = channels;
  const data = new Uint8Array(size * size * 4);
  channels.forEach(({ values }, channel) => {
    values.forEach((value, index) => {
      data[index * 4 + channel] = Math.round(clamp01(value) * 255);
    });
  });
  const texture = new DataTexture(data, size, size);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  // 沙灘與海面都是貼著地平線看的。
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

/** 踩過的沙：滿滿的淺坑互相蓋過去，坑的邊緣稍微鼓起；後踩的蓋掉先踩的。 */
function drawSand(size: number): DataTexture {
  const rng = createRng(0x5a9d);
  const height = layers(rng, size, [[9, 0.6], [22, 0.5], [51, 0.3]]);
  const foot = size / 256;
  for (let print = 0; print < 900; print += 1) {
    const [cx, cy, turn] = [Math.floor(rng() * size), Math.floor(rng() * size), rng() * Math.PI];
    const [long, wide, deep] = [(4.6 + 4 * rng()) * foot, (3.4 + 2 * rng()) * foot, 0.25 + 0.75 * rng() * rng()];
    const [cos, sin, reach] = [Math.cos(turn), Math.sin(turn), Math.ceil(long * 1.7)];
    for (let dy = -reach; dy <= reach; dy += 1) {
      for (let dx = -reach; dx <= reach; dx += 1) {
        const away = Math.hypot((dx * cos + dy * sin) / long, (dy * cos - dx * sin) / wide);
        if (away < 1.7) {
          const index = ((cy + dy) & (size - 1)) * size + ((cx + dx) & (size - 1));
          const pit = -deep * ramp(1.2, 0.2, away) + 0.28 * deep * Math.max(0, 1 - Math.abs(away - 1.25) / 0.45);
          height.values[index] = (height.values[index] ?? 0) * ramp(0.3, 1.4, away) + pit;
        }
      }
    }
  }
  const slope = (dx: number, dy: number): Field => fieldOf(size, (x, y) => 0.5 + 0.5 * foot * (texel(height, x + dx, y + dy) - texel(height, x - dx, y - dy)));
  const tone = fieldOf(size, (x, y) => 0.5 + 0.22 * texel(height, x, y) + 0.1 * (rng() - 0.5));
  const patches = layers(rng, size, [[3, 0.7], [7, 0.45], [15, 0.3]]);
  return textureOf([slope(1, 0), slope(0, 1), tone, fieldOf(size, (x, y) => 0.5 + texel(patches, x, y))]);
}

/** 風浪：四十道方向稍微不同的正弦波，回傳往 x、z 的坡度與浪高。波數是整數，四邊才接得起來。 */
function windWaves(rng: Rng, size: number): readonly [Field, Field, Field] {
  const sine = Float32Array.from({ length: size }, (_, index) => Math.sin((index / size) * 2 * Math.PI));
  const [leanX, leanZ, height] = [new Float32Array(size * size), new Float32Array(size * size), new Float32Array(size * size)];
  for (let wave = 0; wave < 40; wave += 1) {
    const count = 2.2 * 10 ** (wave / 39);
    // 大致往岸上（−z）走，輪流往左右偏。
    const turn = (wave % 2 === 0 ? 1 : -1) * 1.1 * rng() * Math.sqrt(rng());
    const [kx, kz] = [Math.round(count * Math.sin(turn)), Math.round(count * Math.cos(turn))];
    const [phase, tall, steps] = [Math.floor(rng() * size), 0.6 + 0.8 * rng(), Math.hypot(kx, kz)];
    for (let index = 0; index < height.length; index += 1) {
      const at = kx * (index & (size - 1)) + kz * Math.floor(index / size) + phase;
      const lean = (sine[(at + size / 4) & (size - 1)] ?? 0) * tall;
      height[index] = (height[index] ?? 0) + ((sine[at & (size - 1)] ?? 0) * tall) / steps;
      leanX[index] = (leanX[index] ?? 0) + (lean * kx) / steps;
      leanZ[index] = (leanZ[index] ?? 0) + (lean * kz) / steps;
    }
  }
  // 坡度的標準差是 1/6：兩側各留三倍，不會被切掉。
  const spread = 6 * Math.sqrt(leanZ.reduce((sum, value) => sum + value * value, 0) / leanZ.length);
  return [
    { size, values: leanX.map((value) => 0.5 + value / spread) },
    { size, values: leanZ.map((value) => 0.5 + value / spread) },
    { size, values: height.map((value) => 0.5 + 0.16 * value) },
  ];
}

/** Voronoi 的格子：最近的兩個點差多遠，0 是兩格的交界。格子扭過，邊才不是直的。 */
function cellEdges(rng: Rng, size: number, cells: number): Field {
  const points = Float32Array.from({ length: cells * cells * 2 }, () => rng());
  const [bendX, bendY] = [layers(rng, size, [[7, 1], [17, 0.6]]), layers(rng, size, [[7, 1], [17, 0.6]])];
  return fieldOf(size, (px, py) => {
    const x = (px / size) * cells + 0.75 * texel(bendX, px, py) + cells;
    const y = (py / size) * cells + 0.75 * texel(bendY, px, py) + cells;
    let first = 9;
    let second = 9;
    for (let row = Math.floor(y) - 1; row <= Math.floor(y) + 1; row += 1) {
      for (let column = Math.floor(x) - 1; column <= Math.floor(x) + 1; column += 1) {
        const point = 2 * ((row % cells) * cells + (column % cells));
        const [dx, dy] = [column + (points[point] ?? 0) - x, row + (points[point + 1] ?? 0) - y];
        const away = Math.sqrt(dx * dx + dy * dy);
        if (away < first) {
          second = first;
          first = away;
        } else if (away < second) {
          second = away;
        }
      }
    }
    return second - first;
  });
}

/** 泡沫的網：粗的一層格子的邊、細的一層，再加上大片的疏密。 */
function lace(rng: Rng, size: number): Field {
  const [coarse, fine, patches] = [cellEdges(rng, size, 8), cellEdges(rng, size, 21), layers(rng, size, [[4, 1], [30, 0.35]])];
  return ranked(fieldOf(size, (x, y) => -Math.min(texel(coarse, x, y), 0.75) - 0.42 * Math.min(texel(fine, x, y), 0.7) + 0.4 * texel(patches, x, y)));
}

function drawSea(size: number): DataTexture {
  const rng = createRng(0x5ea);
  return textureOf([...windWaves(rng, size), lace(rng, size)]);
}

/** 砂岩：一塊一塊的裂面，表面是顆粒；裂縫不是到處都一樣深。 */
function drawRock(size: number): DataTexture {
  const rng = createRng(0x70c4);
  const [blocks, chips, grit] = [cellEdges(rng, size, 7), cellEdges(rng, size, 19), layers(rng, size, [[6, 1], [14, 0.7], [33, 0.5], [70, 0.35]])];
  const height = fieldOf(size, (x, y) => {
    const rough = texel(grit, x, y);
    return 1.5 * rough + ramp(0, 0.2, texel(blocks, x, y)) * (0.35 + 0.5 * rough) + 0.35 * ramp(0, 0.25, texel(chips, x, y));
  });
  const reach = size / 256;
  const slope = (dx: number, dy: number): Field => fieldOf(size, (x, y) => 0.5 + 0.9 * reach * (texel(height, x + dx, y + dy) - texel(height, x - dx, y - dy)));
  const patches = layers(rng, size, [[3, 0.6], [7, 0.5], [15, 0.4], [31, 0.25]]);
  return textureOf([slope(1, 0), slope(0, 1), fieldOf(size, (x, y) => 0.27 + 0.36 * texel(height, x, y)), fieldOf(size, (x, y) => 0.5 + texel(patches, x, y))]);
}

/** 第一次用到才畫，之後共用同一張。 */
function once(draw: (size: number) => DataTexture): (detail: VehicleDetail) => DataTexture {
  const made = new Map<VehicleDetail, DataTexture>();
  return (detail) => {
    const texture = made.get(detail) ?? draw(SIZES[detail]);
    made.set(detail, texture);
    return texture;
  };
}
export const sandTexture = once(drawSand);
export const seaTexture = once(drawSea);
export const rockTexture = once(drawRock);
