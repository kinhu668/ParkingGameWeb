// 5-1 茶園自己畫的貼圖：茶葉、土與草的顆粒、日本瓦。每種細節只畫一次；沒有 DOM 也跑得起來。
import { Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, RGBAFormat, SRGBColorSpace } from 'three';
import { createRng } from '../core/rng';
import { createNoise } from './fujiRelief';

export type Rgb = readonly [number, number, number];

export const linear = (hex: number): Rgb => {
  const { r, g, b } = new Color(hex);
  return [r, g, b];
};

/** 上下左右都接得起來的貼圖。 */
export function paintedTexture(data: Uint8Array, size: number, srgb: boolean): DataTexture {
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

const made = new Map<string, DataTexture>();
/** 同一張只畫一次。 */
export function once(key: string, paint: () => DataTexture): DataTexture {
  const texture = made.get(key) ?? paint();
  made.set(key, texture);
  return texture;
}

/** 茶葉的貼圖一格幾英尺。 */
export const TEA_TILE_FT = 4;

/** 剪過的茶樹表面：一片疊一片的小葉子。底色由頂點給；外面的葉子比較亮，凹凸也用同一張。 */
export const paintTea = (size: number): DataTexture =>
  once(`tea ${size}`, () => {
    const rng = createRng(0x7ea);
    const data = new Uint8Array(4 * size * size);
    for (let at = 0; at < data.length; at += 4) {
      data.set([42, 48, 36, 255], at);
    }
    const count = 1900;
    const perFt = size / TEA_TILE_FT;
    for (let leaf = 0; leaf < count; leaf += 1) {
      // 先畫裡面的（暗），後畫外面的；最後的一百多片是剛冒出來的嫩芽，黃綠、小、最亮。
      const out = leaf / count;
      const bud = out > 0.86;
      const long = (bud ? 0.075 + 0.045 * rng() : 0.1 + 0.055 * rng()) * perFt;
      const wide = long * (bud ? 0.36 : 0.44 + 0.1 * rng());
      const [middleX, middleY, turn] = [rng() * size, rng() * size, rng() * 2 * Math.PI];
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      const tone = (0.34 + 0.52 * out) * (0.86 + 0.28 * rng());
      const warm = bud ? 1.12 : 0.9 + 0.2 * rng();
      const reach = Math.ceil(long);
      for (let row = -reach; row <= reach; row += 1) {
        for (let column = -reach; column <= reach; column += 1) {
          const along = (column * cos + row * sin) / long;
          const across = (row * cos - column * sin) / wide;
          const edge = (1 - along * along) * (1 - 0.3 * along) - Math.abs(across);
          if (edge <= 0) {
            continue;
          }
          const [x, y] = [(Math.floor(middleX) + column + 2 * size) % size, (Math.floor(middleY) + row + 2 * size) % size];
          // 葉子沿著中肋摺起來：一半亮、一半暗；中肋淺一點，邊上暗一圈。
          const fold = 1 + 0.16 * Math.sign(across) * Math.min(1, Math.abs(across) * 4);
          const vein = Math.abs(across) < 0.1 ? 1.12 : 1;
          const light = tone * fold * vein * (0.6 + 0.4 * Math.min(1, edge * 5));
          const at = 4 * (y * size + x);
          data[at] = 255 * Math.min(1, light * warm);
          data[at + 1] = 255 * Math.min(1, light);
          data[at + 2] = 255 * Math.min(1, light * (bud ? 0.62 : 0.8));
        }
      }
    }
    return paintedTexture(data, size, true);
  });

/** 近看的顆粒：土（R）、草（G），與大一點的一塊一塊深淺（B）；平均都在 0.5 左右。 */
export const paintEarth = (size: number): DataTexture =>
  once(`earth ${size}`, () => {
    const rng = createRng(0xea7);
    const [broad, small] = [createNoise(0xe5, 8), createNoise(0xe6, 32)];
    const cloud = (x: number, y: number): number => 0.5 + 0.3 * broad((8 * x) / size, (8 * y) / size) + 0.2 * small((32 * x) / size, (32 * y) / size);
    const data = new Uint8Array(4 * size * size).fill(255);
    const wrap = (value: number): number => ((Math.round(value) % size) + size) % size;
    const scale = size / 512;
    for (let at = 0; at < size * size; at += 1) {
      data[4 * at] = 255 * (0.42 + 0.12 * rng());
      data[4 * at + 1] = 255 * (0.26 + 0.1 * rng());
      data[4 * at + 2] = 255 * cloud(at % size, Math.floor(at / size));
    }
    // 土塊、小石子：左上亮、右下暗的小圓點。
    for (let clod = 0; clod < 5200; clod += 1) {
      const [x, y, radius, tone] = [rng() * size, rng() * size, (1 + 5 * rng() ** 3) * scale, 0.36 + 0.34 * rng()];
      for (let dy = -radius; dy <= radius; dy += 1) {
        for (let dx = -radius; dx <= radius; dx += 1) {
          if (dx * dx + dy * dy <= radius * radius) {
            data[4 * (wrap(y + dy) * size + wrap(x + dx))] = 255 * (tone - (0.12 * (dx + dy)) / radius);
          }
        }
      }
    }
    // 草：短短的葉片密密疊著，根暗尖亮，一叢一叢深淺不同；土裡也有一些枯草。
    const blades = 0.12 * size * size;
    for (let blade = 0; blade < blades; blade += 1) {
      const [x, y, turn, long] = [rng() * size, rng() * size, rng() * 2 * Math.PI, (4 + 9 * rng()) * scale];
      const tone = 0.2 + 0.36 * cloud(x, y) + 0.24 * rng();
      for (let t = 0; t < long; t += 0.8) {
        const at = 4 * (wrap(y + Math.sin(turn) * t) * size + wrap(x + Math.cos(turn) * t));
        data[at + 1] = 255 * Math.min(1, tone * (0.7 + (0.6 * t) / long));
        if (blade % 40 === 0) {
          data[at] = 255 * (0.6 + 0.14 * rng());
        }
      }
    }
    return paintedTexture(data, size, false);
  });

/** 日本瓦的貼圖：一張有幾英尺寬、幾英尺高（沿著屋面），一排幾片、疊幾皮。 */
export const TILE_SHEET = { wide: 6.96, high: 6.16, count: 8 } as const;

/** 棧瓦：每一片左邊凹、右邊鼓起一條，上面一皮壓著下面一皮。U 往右、V 往上坡。 */
export const paintKawara = (size: number): DataTexture =>
  once(`kawara ${size}`, () => {
    const rng = createRng(0x6a3);
    const { count } = TILE_SHEET;
    const tones = Array.from({ length: count * count }, () => 0.88 + 0.22 * rng());
    const data = new Uint8Array(4 * size * size).fill(255);
    for (let row = 0; row < size; row += 1) {
      for (let column = 0; column < size; column += 1) {
        const [across, up] = [(column * count) / size, (row * count) / size];
        const [u, v] = [across % 1, up % 1];
        const roll = u > 0.62;
        const t = roll ? (u - 0.62) / 0.38 : u / 0.62;
        const height = roll ? 0.35 + 0.65 * Math.sin(Math.PI * t) : 0.35 * (2 * t - 1) ** 2;
        // 下緣迎著光，上緣在上面那一皮的影子裡。
        const lap = v > 0.88 ? 0.42 : v < 0.1 ? 1.14 : 1;
        const light = (0.5 + 0.4 * height + (roll ? 0.1 * Math.cos(Math.PI * t) : 0)) * lap * (tones[Math.floor(up) * count + Math.floor(across)] ?? 1);
        data.fill(255 * Math.min(1, light), 4 * (row * size + column), 4 * (row * size + column) + 3);
      }
    }
    return paintedTexture(data, size, true);
  });
