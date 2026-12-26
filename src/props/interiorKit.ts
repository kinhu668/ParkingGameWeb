// 玻璃後面看得到的店內的共用零件：房間、排滿貨的層架、燈管、海報，以及店內與玻璃的材質。各間店在自己的檔案裡擺。
// 都是真的幾何，所以走過去時會有前後的視差；店裡有自己的燈，材質不受場景的光影響，明暗直接烘在頂點顏色裡。
// 貨品是一張用固定種子畫出來的貼圖：一層一層的盒子、罐子、瓶子與袋子，沒有文字、沒有品牌。
// 單位是英尺，座標與建築相同（+Z 朝外，玻璃在 z ≈ −2）。只從玻璃外面看，所以背面與底面都不畫。
import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  CustomBlending,
  DataTexture,
  LatheGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
  Vector2,
} from 'three';
import { createRng, type Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { tinted } from './lotProps';
import { block, only } from './partShapes';

export type Rgb = readonly [number, number, number];

// ── 貨品貼圖 ─────────────────────────────────────────────────────────────

export const GOODS_SEED = 0x60d5;
/** 貼圖由下往上分成 10 條，一條是一層貨架；橫向一輪 12 ft，一層高 1.15 ft。 */
const STRIPS = 10;
export const STRIP_WIDTH_FT = 12;
export const SHELF_FT = 1.15;
/** 各條的內容：五層雜貨、兩層油漆與五金、佔兩條的工具板、一條蔬果。蔬果那一條的右端留一塊白的，給沒有貨的東西取樣。 */
export const GROCERY = 0;
export const PAINT = 5;
export const PEGBOARD = 7;
export const PRODUCE = 9;
const WHITE_UV = [0.985, 0.95] as const;

const GROCERY_COLORS: readonly Rgb[] = [
  [178, 36, 30], [214, 160, 48], [58, 104, 58], [40, 76, 132], [238, 230, 212], [202, 98, 36], [112, 66, 42], [128, 38, 72],
  [66, 134, 136], [246, 244, 238], [226, 198, 110], [150, 30, 34], [206, 190, 160], [90, 62, 44], [232, 226, 214], [168, 126, 78],
  [34, 58, 96], [220, 120, 60],
];
const HARDWARE_COLORS: readonly Rgb[] = [
  [206, 204, 196], [172, 42, 34], [216, 160, 40], [46, 78, 116], [222, 218, 208], [74, 76, 78], [194, 92, 32], [62, 96, 66], [180, 160, 128],
];
const PRODUCE_COLORS: readonly Rgb[] = [
  [176, 30, 28], [96, 140, 44], [226, 128, 30], [232, 196, 60], [122, 160, 70], [196, 56, 40], [92, 44, 84], [150, 104, 60],
];

/** 矩形裡一點的顏色：u 往右、v 往上（0–1）；undefined = 這一點不畫（瓶頸兩旁、工具的輪廓外）。 */
type Fill = (u: number, v: number) => Rgb | undefined;

export const pick = <T,>(rng: Rng, items: readonly T[], fallback: T): T => items[Math.floor(rng() * items.length)] ?? fallback;

const scaled = (color: Rgb, scale: number): Rgb => [color[0] * scale, color[1] * scale, color[2] * scale];

/** 一件貨的樣子：盒子、罐子、瓶子或袋子，底色加一塊標籤，標籤上幾道深色的橫線當作字。 */
function product(rng: Rng, color: Rgb, label: Rgb): Fill {
  const kind = rng();
  const low = 0.16 + 0.2 * rng();
  const high = low + 0.25 + 0.25 * rng();
  const lines = 2 + Math.floor(rng() * 3);
  const face = (u: number, v: number, margin: number): Rgb => {
    if (v < low || v > high || Math.abs(u - 0.5) > 0.5 - margin) {
      return v > 0.9 ? label : color;
    }
    const line = (((v - low) / (high - low)) * lines) % 1;
    return line > 0.35 && line < 0.62 && Math.abs(u - 0.5) < 0.28 ? scaled(label, 0.5) : label;
  };
  if (kind < 0.45) {
    return (u, v) => scaled(face(u, v, 0.12), u < 0.06 || u > 0.94 ? 0.6 : 0.88 + 0.12 * v);
  }
  if (kind < 0.68) {
    // 罐子：左右暗、中間亮，上下是金屬邊。
    return (u, v) => {
      const round = 0.42 + 0.62 * Math.sqrt(Math.max(0, 1 - (2 * u - 0.9) ** 2));
      return scaled(v < 0.05 || v > 0.93 ? [150, 148, 142] : face(u, v, 0), round);
    };
  }
  if (kind < 0.88) {
    // 瓶子：上面是瓶頸與瓶蓋。
    return (u, v) => {
      const out = Math.abs(2 * u - 1);
      if (v > 0.68 && out > (v > 0.84 ? 0.45 : 0.95 - (v - 0.68) * 3.2)) {
        return undefined;
      }
      return scaled(v > 0.88 ? label : face(u, v, 0), 0.5 + 0.55 * Math.sqrt(1 - out * out));
    };
  }
  // 袋子：表面有皺褶。
  return (u, v) => scaled(face(u, v, 0.18), (0.84 + 0.16 * Math.sin(u * 13 + 5 * Math.sin(v * 7))) * (u < 0.06 || u > 0.94 ? 0.6 : 1));
}

/** 貨品貼圖的像素（RGBA，由下往上）。 */
function goodsTexels(sizePx: number): Uint8Array<ArrayBuffer> {
  const rng = createRng(GOODS_SEED);
  const data = new Uint8Array(sizePx * sizePx * 4).fill(255);
  const paint = (x0: number, x1: number, y0: number, y1: number, fill: Fill): void => {
    for (let row = Math.round(y0 * sizePx); row < Math.round(y1 * sizePx); row += 1) {
      for (let column = Math.round(x0 * sizePx); column < Math.round(x1 * sizePx); column += 1) {
        const u = Math.min(1, Math.max(0, ((column + 0.5) / sizePx - x0) / (x1 - x0)));
        const v = Math.min(1, Math.max(0, ((row + 0.5) / sizePx - y0) / (y1 - y0)));
        const color = fill(u, v);
        if (color !== undefined) {
          const offset = (row * sizePx + column) * 4;
          data[offset] = Math.min(255, color[0]);
          data[offset + 1] = Math.min(255, color[1]);
          data[offset + 2] = Math.min(255, color[2]);
        }
      }
    }
  };
  const strip = 1 / STRIPS;

  // 貨架：暗的背板、一組一組相同的貨（越靠近上面那層板越暗）、淺色的層板邊與價格牌。
  for (let shelf = GROCERY; shelf < PEGBOARD; shelf += 1) {
    const y0 = shelf * strip;
    const hardware = shelf >= PAINT;
    const colors = hardware ? HARDWARE_COLORS : GROCERY_COLORS;
    // 最下面那一層擺大件。
    const bulk = hardware || shelf === GROCERY ? 1.45 : 1;
    paint(0, 1, y0, y0 + strip, (_u, v) => scaled([48, 40, 32], 1 - 0.7 * v));
    for (let x = 0.002; x < 0.985; ) {
      const width = (0.013 + 0.018 * rng()) * bulk;
      const height = Math.min(0.84, (0.4 + 0.42 * rng()) * (bulk > 1 ? 1.15 : 1));
      const fill = product(rng, pick(rng, colors, [200, 40, 34]), pick(rng, colors, [240, 232, 212]));
      const count = 2 + Math.floor(rng() * 4);
      for (let item = 0; item < count && x + width < 0.999; item += 1) {
        // 偶爾缺貨：露出後面的背板。
        if (rng() > 0.05) {
          const bright = 0.86 + 0.14 * rng();
          paint(x, x + width * 0.95, y0 + 0.12 * strip, y0 + (0.12 + height) * strip, (u, v) => {
            const color = fill(u, v);
            return color === undefined ? undefined : scaled(color, bright * (1.06 - 0.62 * Math.max(0, v * height - 0.42)));
          });
        }
        x += width;
      }
      x += 0.003 * rng();
    }
    paint(0, 1, y0, y0 + 0.1 * strip, (u, v) => {
      const tag = (u * 64) % 1;
      const special = Math.floor(u * 64) % 7 === 3;
      return tag > 0.25 && tag < 0.72 && v > 0.15 ? (special ? [220, 170, 44] : [240, 238, 230]) : [150, 143, 130];
    });
  }

  // 工具板：打洞的木板上掛著一把一把的工具（柄加頭）。
  const board = PEGBOARD * strip;
  paint(0, 1, board, PRODUCE * strip, (u, v) =>
    (u * 144) % 1 < 0.2 && (v * 28) % 1 < 0.2 ? [84, 64, 46] : [170, 140, 100],
  );
  for (const row of [0.05, 0.53]) {
    for (let x = 0.01; x < 0.95; ) {
      const width = 0.012 + 0.026 * rng();
      const height = 0.26 + 0.17 * rng();
      const grip = pick(rng, HARDWARE_COLORS, [180, 40, 32]);
      const split = 0.35 + 0.35 * rng();
      const slim = 0.24 + 0.3 * rng();
      paint(x, x + width, board + row * 2 * strip, board + (row + height) * 2 * strip, (u, v) => {
        const out = Math.abs(2 * u - 1);
        if (v < split) {
          return out < slim ? grip : undefined;
        }
        return out < 1 - 0.6 * (v - split) ? scaled([140, 142, 142], 0.6 + 0.6 * u) : undefined;
      });
      x += width + 0.006 + 0.01 * rng();
    }
  }

  // 蔬果：一格一種，圓的果子一排一排錯開疊著。
  const bins = PRODUCE * strip;
  for (let x = 0, bin = 0; x < 0.95; bin += 1) {
    const width = Math.min(0.95 - x, 0.1 + 0.05 * rng());
    const color = PRODUCE_COLORS[bin % PRODUCE_COLORS.length] ?? [176, 30, 28];
    const across = Math.max(1, Math.round((width * STRIP_WIDTH_FT) / 0.24));
    paint(x, x + width, bins, bins + strip, (u, v) => {
      if (u < 0.03 || u > 0.97) {
        return [92, 70, 46];
      }
      const rows = v * 5.5;
      const du = ((u * across + (Math.floor(rows) % 2) * 0.5) % 1) * 2 - 1;
      const dv = (rows % 1) * 2 - 1;
      const round = 1 - du * du - dv * dv;
      return scaled(color, round <= 0 ? 0.3 : 0.55 + 0.5 * Math.sqrt(round) + 0.2 * Math.max(0, dv - du - 0.4));
    });
    x += width;
  }
  return data;
}

/** 貨品的貼圖每種畫質一張，全部的店共用。 */
const goodsTextures = new Map<VehicleDetail, DataTexture>();

function goodsTexture(detail: VehicleDetail): DataTexture {
  const made = goodsTextures.get(detail);
  if (made !== undefined) {
    return made;
  }
  const sizePx = detail === 'low' ? 512 : 1024;
  const texture = new DataTexture(goodsTexels(sizePx), sizePx, sizePx, RGBAFormat);
  texture.wrapS = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  goodsTextures.set(detail, texture);
  return texture;
}

/** 店內的材質：不受場景的光影響，貨品貼圖乘上頂點顏色。 */
export function createInteriorMaterial(detail: VehicleDetail): MeshBasicMaterial {
  return new MeshBasicMaterial({ map: goodsTexture(detail), vertexColors: true });
}

/**
 * 店面的玻璃：後面的店內看得到、但暗一截，上面疊著停車場與天空的倒影（倒影不因透明而變淡）。
 * 真的白天，外面比店裡亮幾十倍，玻璃只反射幾 % 也很明顯；畫面上兩邊差不多亮，所以倒影放大。
 * low 只有天空的環境貼圖（沒有拍下四周，見 localReflection.ts），放大只會是一片白霧：照原本的反射率。
 */
export function createStorefrontGlass(detail: 'low' | 'high'): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({
    color: 0x000000,
    roughness: 0.04,
    metalness: 0,
    ior: 1.6,
    specularIntensity: detail === 'high' ? 9 : 1,
    transparent: true,
    opacity: detail === 'high' ? 0.5 : 0.2,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
  });
}

// ── 店裡的零件 ───────────────────────────────────────────────────────────

/** 沒有貨的東西：貼圖座標全部指到那塊白的。 */
export function plain(geometry: BufferGeometry): BufferGeometry {
  const uv = geometry.getAttribute('uv');
  for (let index = 0; index < uv.count; index += 1) {
    uv.setXY(index, ...WHITE_UV);
  }
  return geometry;
}

/** 店裡的一塊：只有從外面看得到的四個面。 */
export function item(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number): BufferGeometry {
  return plain(only(block(x0, x1, y0, y1, z0, z1, color), 'front', 'up', 'left', 'right'));
}

/** 貼在別的東西前面的一片：只有正面。 */
export function face(x0: number, x1: number, y0: number, y1: number, z: number, color: number): BufferGeometry {
  return plain(only(block(x0, x1, y0, y1, z - 0.01, z, color), 'front'));
}

/**
 * 一面排滿貨的架子：從正面看由左 (ax, az) 到右 (bx, bz)，底在 y、共 rows 層。
 * @param strip 從貼圖的第幾條開始取
 * @param offset 0–1：從那一條的哪裡開始，相鄰的架子才不會一樣
 * @param lean 上緣比下緣往裡退多少（斜著擺的蔬果）
 */
export function stocked(
  [ax, az]: readonly [number, number],
  [bx, bz]: readonly [number, number],
  y: number,
  rows: number,
  strip: number,
  offset: number,
  lean = 0,
): BufferGeometry {
  const length = Math.hypot(bx - ax, bz - az);
  const top = y + rows * SHELF_FT * (lean > 0 ? 0.6 : 1);
  const [nx, nz] = [-(bz - az) / length, (bx - ax) / length];
  const normal = [nx, 0, nz];
  const u1 = offset + length / STRIP_WIDTH_FT;
  const [v0, v1] = [strip / STRIPS + 0.0005, (strip + rows) / STRIPS - 0.0005];
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array([ax, y, az, bx, y, bz, bx - nx * lean, top, bz - nz * lean, ax - nx * lean, top, az - nz * lean]), 3),
  );
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array([...normal, ...normal, ...normal, ...normal]), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array([offset, v0, u1, v0, u1, v1, offset, v1]), 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  return tinted(geometry, 0xffffff);
}

/** 店裡的燈光：每一面照朝向給明暗（燈在天花板），乘上燈色；越往裡越暗一點。 */
export function lightRoom(parts: readonly BufferGeometry[], light: Rgb, backZ: number): BufferGeometry[] {
  for (const part of parts) {
    const positions = part.getAttribute('position');
    const normals = part.getAttribute('normal');
    const colors = part.getAttribute('color');
    for (let index = 0; index < positions.count; index += 1) {
      const up = normals.getY(index);
      const facing = up > 0.5 ? 1.15 : up < -0.5 ? 0.55 : 0.68 + 0.27 * Math.abs(normals.getZ(index));
      const height = 0.55 + 0.45 * Math.min(1, positions.getY(index) / 7);
      const deep = 1 - 0.3 * Math.min(1, positions.getZ(index) / backZ);
      const scale = facing * height * deep;
      colors.setXYZ(
        index,
        colors.getX(index) * scale * light[0],
        colors.getY(index) * scale * light[1],
        colors.getZ(index) * scale * light[2],
      );
    }
  }
  return [...parts];
}

/** 發光的東西（燈管、燈泡、燈箱）：頂點顏色直接是亮度，不再乘店裡的燈光。 */
export function glowing(geometry: BufferGeometry, light: Rgb): BufferGeometry {
  const count = geometry.getAttribute('position').count;
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(Array.from({ length: count }, () => light).flat()), 3));
  return plain(geometry);
}

/** 發光的零件放進房間：顏色乘上開燈的程度。 */
export function glow({ lights, power }: { readonly lights: BufferGeometry[]; readonly power: number }, geometry: BufferGeometry, [red, green, blue]: Rgb): void {
  lights.push(glowing(geometry, [red * power, green * power, blue * power]));
}

/** 朝 +Z 的一片牆，分成幾格，燈光的漸層才畫得出來。 */
export const sheet = (x0: number, x1: number, y0: number, y1: number, z: number, color: number, columns = 1, rows = 1): BufferGeometry =>
  plain(tinted(new PlaneGeometry(x1 - x0, y1 - y0, columns, rows).translate((x0 + x1) / 2, (y0 + y1) / 2, z), color));

/** 朝 +Z 的圓片，或一塊扇形。 */
export const dot = (x: number, y: number, z: number, radius: number, color: number, segments: number, from = 0, to = Math.PI * 2): BufferGeometry =>
  plain(tinted(new CircleGeometry(radius, segments, from, to).translate(x, y, z), color));

/** 掛鐘的兩根針：早上九點五分。reach 是分針多長。 */
export const clockHands = (x: number, y: number, z: number, reach: number, color: number): BufferGeometry[] =>
  [[5 / 60, 1], [9.08 / 12, 0.68]].map(([turn = 0, share = 1]) => face(-0.04 * reach, 0.04 * reach, 0, share * reach, 0, color).rotateZ(-turn * Math.PI * 2).translate(x, y, z));

/** 車出來的圓東西：[半徑, 高度] 由下往上。 */
export const turned = (profile: readonly (readonly [number, number])[], x: number, z: number, color: number, segments: number): BufferGeometry =>
  plain(tinted(new LatheGeometry(profile.map(([radius, y]) => new Vector2(radius, y)), segments).translate(x, 0, z), color));

/** 天花板下的一段燈管。 */
export function fluorescent(x: number, y: number, z: number, length: number, light: Rgb): BufferGeometry {
  return glowing(only(block(x - length / 2, x + length / 2, y, y + 0.15, z - 0.32, z + 0.32, 0xffffff), 'front', 'down'), light);
}

export interface Room {
  readonly x0: number;
  readonly x1: number;
  /** 玻璃後面與後牆。 */
  readonly frontZ: number;
  readonly backZ: number;
  readonly ceiling: number;
  readonly floorColor: number;
  readonly wallColor: number;
  readonly ceilingColor: number;
}

/** 房間的地板、天花板、後牆與兩側牆，每面都朝裡。 */
export function roomShell({ x0, x1, frontZ, backZ, ceiling, floorColor, wallColor, ceilingColor }: Room): BufferGeometry[] {
  return [
    only(block(x0, x1, -0.1, 0.02, backZ, frontZ, floorColor), 'up'),
    only(block(x0, x1, ceiling, ceiling + 0.1, backZ, frontZ, ceilingColor), 'down'),
    only(block(x0, x1, 0, ceiling, backZ - 0.1, backZ, wallColor), 'front'),
    only(block(x0 - 0.1, x0, 0, ceiling, backZ, frontZ, wallColor), 'right'),
    only(block(x1, x1 + 0.1, 0, ceiling, backZ, frontZ, wallColor), 'left'),
  ].map(plain);
}

/** 玻璃後面的海報：底色、上方一條色帶、中間一格貨品的照片、右下角一塊價格牌；沒有字。 */
export function poster(x: number, y: number, z: number, width: number, colors: readonly [number, number, number], offset: number): BufferGeometry[] {
  const [left, right, height] = [x - width / 2, x + width / 2, width * 1.4];
  const picture = stocked([left + width * 0.1, z + 0.02], [right - width * 0.1, z + 0.02], y + height * 0.3, 1, GROCERY + 2, offset);
  return lightRoom(
    [
      face(left, right, y, y + height, z, colors[0]),
      face(left, right, y + height * 0.78, y + height * 0.95, z + 0.01, colors[1]),
      picture,
      face(left + width * 0.1, x + width * 0.08, y + height * 0.17, y + height * 0.22, z + 0.02, colors[1]),
      face(left + width * 0.1, x - width * 0.05, y + height * 0.08, y + height * 0.12, z + 0.02, colors[1]),
      face(x + width * 0.14, right - width * 0.08, y + height * 0.05, y + height * 0.24, z + 0.02, colors[2]),
    ],
    [0.52, 0.5, 0.46],
    -1000,
  );
}
