// 店面玻璃後面看得到的店內（storefront.ts 用）：超市的貨架與結帳台、五金行的櫥窗、洗衣店的機器、咖啡館的吧台。
// 都是真的幾何，所以走過去時會有前後的視差；店裡有自己的燈，材質不受場景的光影響，明暗直接烘在頂點顏色裡。
// 貨品是一張用固定種子畫出來的貼圖：一層一層的盒子、罐子、瓶子與袋子，沒有文字、沒有品牌。
// 單位是英尺，座標與 storefront.ts 相同（+Z 朝停車場，玻璃在 z ≈ −2）。只從玻璃外面看，所以背面與底面都不畫。
import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  CylinderGeometry,
  CustomBlending,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  RepeatWrapping,
  RGBAFormat,
  RingGeometry,
  SRGBColorSpace,
} from 'three';
import { createRng, type Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { tinted } from './lotProps';
import { block, only } from './partShapes';

type Rgb = readonly [number, number, number];

// ── 貨品貼圖 ─────────────────────────────────────────────────────────────

const GOODS_SEED = 0x60d5;
/** 貼圖由下往上分成 10 條，一條是一層貨架；橫向一輪 12 ft，一層高 1.15 ft。 */
const STRIPS = 10;
const STRIP_WIDTH_FT = 12;
const SHELF_FT = 1.15;
/** 各條的內容：五層雜貨、兩層油漆與五金、佔兩條的工具板、一條蔬果。蔬果那一條的右端留一塊白的，給沒有貨的東西取樣。 */
const GROCERY = 0;
const PAINT = 5;
const PEGBOARD = 7;
const PRODUCE = 9;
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

const pick = <T,>(rng: Rng, items: readonly T[], fallback: T): T => items[Math.floor(rng() * items.length)] ?? fallback;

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
export function goodsTexels(sizePx: number): Uint8Array<ArrayBuffer> {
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

/** 店內的材質：不受場景的光影響，貨品貼圖乘上頂點顏色。 */
export function createInteriorMaterial(detail: VehicleDetail): MeshBasicMaterial {
  const sizePx = detail === 'low' ? 512 : 1024;
  const texture = new DataTexture(goodsTexels(sizePx), sizePx, sizePx, RGBAFormat);
  texture.wrapS = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return new MeshBasicMaterial({ map: texture, vertexColors: true });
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
function plain(geometry: BufferGeometry): BufferGeometry {
  const uv = geometry.getAttribute('uv');
  for (let index = 0; index < uv.count; index += 1) {
    uv.setXY(index, ...WHITE_UV);
  }
  return geometry;
}

/** 店裡的一塊：只有從外面看得到的四個面。 */
function item(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number): BufferGeometry {
  return plain(only(block(x0, x1, y0, y1, z0, z1, color), 'front', 'up', 'left', 'right'));
}

/** 貼在別的東西前面的一片：只有正面。 */
function face(x0: number, x1: number, y0: number, y1: number, z: number, color: number): BufferGeometry {
  return plain(only(block(x0, x1, y0, y1, z - 0.01, z, color), 'front'));
}

/**
 * 一面排滿貨的架子：從正面看由左 (ax, az) 到右 (bx, bz)，底在 y、共 rows 層。
 * @param strip 從貼圖的第幾條開始取
 * @param offset 0–1：從那一條的哪裡開始，相鄰的架子才不會一樣
 * @param lean 上緣比下緣往裡退多少（斜著擺的蔬果）
 */
function stocked(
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
function lightRoom(parts: readonly BufferGeometry[], light: Rgb, backZ: number): BufferGeometry[] {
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

/** 天花板下的一段燈管。 */
function tube(x: number, y: number, z: number, length: number, light: Rgb): BufferGeometry {
  return glowing(only(block(x - length / 2, x + length / 2, y, y + 0.15, z - 0.32, z + 0.32, 0xffffff), 'front', 'down'), light);
}

interface Room {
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
function roomShell({ x0, x1, frontZ, backZ, ceiling, floorColor, wallColor, ceilingColor }: Room): BufferGeometry[] {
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

// ── 四間店 ───────────────────────────────────────────────────────────────

/** 一座雙面貨架：兩側與面向玻璃的端架都排滿貨，頂上一片層板。 */
function gondola(x: number, frontZ: number, backZ: number, offset: number): BufferGeometry[] {
  const half = 1.6;
  const base = 0.4;
  const top = base + 5 * SHELF_FT;
  return [
    stocked([x - half, frontZ], [x + half, frontZ], base, 5, GROCERY, offset),
    stocked([x - half, backZ], [x - half, frontZ], base, 5, GROCERY, offset + 0.31),
    stocked([x + half, frontZ], [x + half, backZ], base, 5, GROCERY, offset + 0.67),
    item(x - half, x + half, 0, base, backZ, frontZ, 0x4a443c),
    item(x - half - 0.06, x + half + 0.06, top, top + 0.12, backZ, frontZ + 0.06, 0xcfc8b8),
  ];
}

/** 超市：橫的幾排燈管、九座貨架、結帳台、靠窗的蔬果與特價堆、沿後牆的冷藏櫃。 */
export function marketInterior(detail: VehicleDetail): BufferGeometry[] {
  const rng = createRng(GOODS_SEED + 1);
  const [half, backZ] = [33.6, -40];
  const parts = roomShell({
    x0: -half,
    x1: half,
    frontZ: -2.6,
    backZ,
    ceiling: 11.4,
    floorColor: 0xc0b096,
    wallColor: 0xe0d2b4,
    ceilingColor: 0xb9ac94,
  });
  const lights: BufferGeometry[] = [];
  const warm: Rgb = [2.9, 2.05, 1.05];
  for (let z = -5; z > backZ + 2; z -= 6) {
    if (detail === 'low') {
      lights.push(tube(0, 10.2, z, 62, warm));
    } else {
      for (let x = -30; x <= 30; x += 6) {
        lights.push(tube(x, 10.2, z, 4.6, warm));
      }
    }
  }
  for (let x = -30; x <= 30; x += 7.5) {
    parts.push(...gondola(x, -15, -35, rng()));
    // 走道上方的吊牌：色塊，沒有字。
    parts.push(face(x + 2.4, x + 5.1, 7.6, 8.5, -16, 0x8c2620), face(x + 2.7, x + 4.8, 7.95, 8.1, -15.98, 0xf0e6d0));
  }
  // 後牆：冷藏櫃與上方的色帶。
  parts.push(
    stocked([-half, backZ + 1.6], [half, backZ + 1.6], 0.5, 5, GROCERY, 0.4),
    face(-half, half, 0, 0.5, backZ + 1.6, 0x3a3631),
    face(-half, half, 6.25, 7.4, backZ + 1.65, 0x8c2620),
    face(-half, half, 6.4, 6.52, backZ + 1.67, 0xe8dcc0),
    item(-half, half, 7.4, 7.5, backZ, backZ + 1.65, 0xcfc4ac),
  );
  // 結帳台：檯面、輸送帶、收銀機、亮著的號碼燈箱。
  for (const x of [-26, -12.5, -8, -3.5, 1, 25]) {
    parts.push(
      item(x - 1, x + 1, 0, 2.9, -13.2, -6.8, 0x7a4632),
      item(x - 1.1, x + 1.1, 2.9, 3.05, -13.3, -6.7, 0x2c2a28),
      item(x - 0.4, x + 0.8, 3.05, 4.2, -12, -11.2, 0x3a3733),
      face(x + 0.74, x + 0.86, 2.9, 7.2, -12.4, 0xb8b2a4),
    );
    lights.push(glowing(only(block(x + 0.4, x + 1.25, 7.1, 7.85, -12.5, -12.3, 0xffffff), 'front'), [1.9, 1.5, 0.85]));
  }
  // 靠窗：蔬果的斜台與兩階的特價堆，都裝在木箱裡。
  for (const [x, width, fresh] of [
    [-23.6, 4.8, false],
    [-11.8, 4.4, true],
    [-6.6, 4.8, true],
    [-1.2, 4.6, false],
    [3.6, 3.6, true],
    [22.6, 3.8, false],
    [28.4, 4.8, true],
  ] as const) {
    const [left, right] = [x - width / 2, x + width / 2];
    parts.push(item(left, right, 0, 1.25, -7.6, -4.4, 0x7a5c3c), face(left, right, 0.55, 0.62, -4.38, 0x4e3a26));
    if (fresh) {
      parts.push(
        stocked([left, -4.5], [right, -4.5], 1.25, 1, PRODUCE, rng() * (0.94 - width / STRIP_WIDTH_FT), 1),
        stocked([left, -5.5], [right, -5.5], 1.95, 1, PRODUCE, rng() * (0.94 - width / STRIP_WIDTH_FT), 1),
        item(left, right, 0, 2.65, -7.6, -6.5, 0x7a5c3c),
      );
    } else {
      parts.push(
        stocked([left, -4.7], [right, -4.7], 1.25, 1, GROCERY, rng()),
        stocked([left, -5.8], [right, -5.8], 2.4, 1, GROCERY + 3, rng()),
        item(left, right, 0, 2.38, -7.6, -4.72, 0x5a4632),
        item(left, right, 0, 3.5, -7.6, -5.82, 0x5a4632),
      );
    }
  }
  return [...lightRoom(parts, [1.35, 0.88, 0.44], backZ), ...lights];
}

/** 疊成山的油漆罐：下面多、上面少；只有朝外的半圈。 */
function paintCans(x: number, y: number, z: number, count: number, detail: VehicleDetail, rng: Rng): BufferGeometry[] {
  const cans: BufferGeometry[] = [];
  const segments = detail === 'low' ? 3 : 6;
  const ring = (radius: number, height: number): BufferGeometry =>
    new CylinderGeometry(radius, radius, height, segments, 1, true, -Math.PI / 2, Math.PI);
  for (let row = count; row > 0; row -= 1) {
    const base = y + (count - row) * 0.64;
    for (let index = 0; index < row; index += 1) {
      const cx = x + (index - (row - 1) / 2) * 0.62;
      const color = pick(rng, [0xb5382c, 0x2f5f8c, 0xd9a02c, 0x3f7a4a, 0xe8e4d8], 0xb5382c);
      cans.push(
        plain(tinted(ring(0.29, 0.6).translate(cx, base + 0.3, z), 0xbfbeb8)),
        plain(tinted(ring(0.3, 0.36).translate(cx, base + 0.3, z), color)),
      );
      if (detail === 'high') {
        cans.push(plain(tinted(new CircleGeometry(0.29, 8).rotateX(-Math.PI / 2).translate(cx, base + 0.6, z), 0xcfcec8)));
      }
    }
  }
  return cans;
}

/** 五金行：櫥窗台上的油漆罐與工具箱、吊著的鏟子與耙子、後面一排貨架與掛滿工具的牆。 */
export function hardwareInterior(windows: readonly (readonly [number, number])[], detail: VehicleDetail): BufferGeometry[] {
  const rng = createRng(GOODS_SEED + 2);
  const backZ = -20;
  const parts = roomShell({
    x0: -88,
    x1: -35.4,
    frontZ: -2.3,
    backZ,
    ceiling: 11.5,
    floorColor: 0x8a7558,
    wallColor: 0xa88f6a,
    ceilingColor: 0x5c5246,
  });
  const lights: BufferGeometry[] = [];
  for (const [left, right] of windows) {
    const middle = (left + right) / 2;
    parts.push(item(left, right, 1.9, 2.4, -4.9, -2.4, 0x7d6242));
    for (let x = left + 1.6; x < right - 1; x += 3.1) {
      if (rng() < 0.62) {
        parts.push(...paintCans(x, 2.4, -3.2 - rng() * 0.6, detail === 'low' ? 3 : 4, detail, rng));
      } else {
        const color = pick(rng, [0xa8281f, 0xd48a1e, 0x2f4f6e], 0xa8281f);
        parts.push(
          item(x - 0.95, x + 0.95, 2.4, 3.3, -3.75, -2.85, color),
          item(x - 0.75, x + 0.95, 3.3, 4, -3.8, -3, 0x4a4a48),
          item(x - 0.4, x + 0.4, 4.1, 4.22, -3.46, -3.34, 0x1f1f1f),
        );
      }
    }
    // 吊在橫桿上的長柄工具。
    parts.push(face(left + 0.3, right - 0.3, 9, 9.12, -3.7, 0x2a2826));
    for (let x = left + 1; x < right - 0.7; x += detail === 'low' ? 2.6 : 1.35) {
      const handle = 2.6 + rng() * 0.8;
      const head = pick(rng, [0x9ea2a4, 0xa8301f, 0x2f5a3c, 0xd0a030], 0x9ea2a4);
      parts.push(
        face(x - 0.07, x + 0.07, 9.05 - handle, 9.05, -3.7, 0xd2a868),
        face(x - 0.3 - 0.14 * rng(), x + 0.3 + 0.14 * rng(), 8.3 - handle, 9.1 - handle, -3.68, head),
      );
    }
    const offset = rng() * 0.3;
    parts.push(
      stocked([left - 1, -8.5], [right + 1, -8.5], 0.4, 2, PAINT, rng()),
      stocked([left - 1, -8.5], [right + 1, -8.5], 0.4 + 2 * SHELF_FT, 2, PAINT, rng()),
      stocked([left - 1, -8.5], [right + 1, -8.5], 0.4 + 4 * SHELF_FT, 1, PAINT, rng()),
      stocked([left - 1, backZ + 0.1], [right + 1, backZ + 0.1], 5.2, 2, PEGBOARD, offset),
      stocked([left - 1, backZ + 0.1], [right + 1, backZ + 0.1], 5.2 + 2 * SHELF_FT, 2, PEGBOARD, offset + 0.4),
    );
    for (const x of [left + 2.4, middle, right - 2.4]) {
      lights.push(tube(x, 9.7, -6, 2, [2.4, 1.75, 0.95]));
    }
  }
  return [...lightRoom(parts, [1.05, 0.72, 0.4], backZ), ...lights];
}

/** 自助洗衣店：後牆上下兩排圓門、燈管、摺衣桌與一排塑膠椅。 */
export function laundryInterior(detail: VehicleDetail): BufferGeometry[] {
  const rng = createRng(GOODS_SEED + 4);
  const [x0, x1, z] = [35.6, 68.4, -13];
  const parts = roomShell({
    x0,
    x1,
    frontZ: -2.3,
    backZ: z - 1,
    ceiling: 10.6,
    floorColor: 0xa9b4b2,
    wallColor: 0xd6e2de,
    ceilingColor: 0xb9c4c2,
  });
  const segments = detail === 'low' ? 8 : 18;
  // 一排機器共用機身與控制面板，每台一扇圓門：金屬圈、深色玻璃、一點反光。
  for (const [y, height, radius] of [[0.4, 3.05, 0.84], [3.5, 3.05, 0.92]] as const) {
    parts.push(
      item(x0, x1, y, y + height, z - 0.8, z, 0xeef0ee),
      face(x0, x1, y + height * 0.85, y + height * 0.98, z + 0.03, 0x45525a),
    );
    for (let x = x0 + 1.6; x < x1 - 1; x += 2.42) {
      const middle = y + height * 0.45;
      parts.push(
        face(x + 1.18, x + 1.24, y, y + height, z + 0.04, 0x6c7678),
        face(x + 0.35, x + 0.8, y + height * 0.89, y + height * 0.95, z + 0.05, 0x9fd8cc),
        plain(tinted(new RingGeometry(radius * 0.68, radius, segments).translate(x, middle, z + 0.08), 0x9aa5a8)),
        plain(tinted(new CircleGeometry(radius * 0.7, segments).translate(x, middle, z + 0.06), 0x18242a)),
      );
      if (detail === 'high') {
        // 圓窗裡的衣服。
        const cloth = pick(rng, [0x5a7480, 0x8a5a54, 0x9a9484, 0x47566e], 0x5a7480);
        parts.push(plain(tinted(new CircleGeometry(radius * 0.42, 9).translate(x - radius * 0.1, middle - radius * 0.2, z + 0.09), cloth)));
      }
    }
  }
  parts.push(
    // 機器上方的色帶。
    face(x0, x1, 6.8, 7.7, z - 0.5, 0x2c8a92),
    item(42.5, 50.5, 2.75, 2.95, -8.7, -6.1, 0xf0ece0),
    item(43, 50, 0, 2.75, -7.5, -7.3, 0x8a9698),
  );
  for (let x = 52.4; x < 56.6; x += 1.9) {
    parts.push(
      item(x - 0.75, x + 0.75, 1.5, 1.64, -5.1, -3.7, 0xd9713a),
      item(x - 0.75, x + 0.75, 1.7, 3.2, -5.2, -5.05, 0xd9713a),
      face(x - 0.06, x + 0.06, 0, 1.5, -3.9, 0x8a9092),
    );
  }
  const lights = [-5, -8.5, -12].map((row) => tube((x0 + x1) / 2, 10.1, row, x1 - x0 - 3, [1.85, 1.95, 1.9]));
  return [...lightRoom(parts, [0.86, 0.86, 0.74], z), ...lights];
}

/** 咖啡館：木牆裙、吧台與亮著的糕點櫃、背後的層架與菜單板、牆上的畫、靠窗的桌椅、一排吊燈。 */
export function cafeInterior(detail: VehicleDetail): BufferGeometry[] {
  const rng = createRng(GOODS_SEED + 3);
  const [x0, x1, backZ] = [69.8, 102.4, -14];
  const segments = detail === 'low' ? 6 : 12;
  const parts = roomShell({
    x0,
    x1,
    frontZ: -2.3,
    backZ,
    ceiling: 10.8,
    floorColor: 0x8a6240,
    wallColor: 0xe0c090,
    ceilingColor: 0x6a5440,
  });
  parts.push(
    // 牆裙：一片一片的木板。
    face(x0, x1, 0, 3.6, backZ + 0.05, 0x8a5a34),
    face(x0, x1, 3.6, 3.75, backZ + 0.1, 0x5a3820),
    item(83, 101.5, 0, 3.3, -10.7, -8.5, 0x2f5470),
    item(82.8, 101.7, 3.3, 3.5, -10.9, -8.3, 0xd2a56c),
    // 層架上的杯子與瓶子。
    stocked([84.5, backZ + 0.9], [101, backZ + 0.9], 3.8, 1, GROCERY + 4, 0.2),
    stocked([84.5, backZ + 0.9], [101, backZ + 0.9], 5.1, 1, GROCERY + 1, 0.6),
    face(84.5, 101, 3.7, 3.8, backZ + 0.92, 0x5a3820),
    // 咖啡機。
    item(88.6, 91.2, 3.5, 4.9, -10.4, -9.2, 0xc9cccc),
    item(88.8, 91, 4.9, 5.2, -10.4, -9.2, 0x8f2a20),
  );
  for (let x = x0 + 1.5; x < x1; x += 1.5) {
    parts.push(face(x, x + 0.06, 0, 3.6, backZ + 0.07, 0x5a3820));
  }
  // 菜單板：深色板子上一行一行淺色的線。
  for (const x of [86.6, 91.2, 95.8]) {
    parts.push(face(x - 2, x + 2, 6.7, 9, backZ + 0.6, 0x26241f));
    for (let line = 0; line < 5; line += 1) {
      parts.push(face(x - 1.7, x - 0.2 + 1.4 * rng(), 7 + line * 0.38, 7.12 + line * 0.38, backZ + 0.62, 0xe6dcc2));
    }
  }
  // 左邊牆上的畫：深色的框、兩塊顏色。
  for (const [x, width, sky, land] of [[72.4, 2.2, 0x7fa6b8, 0x4f6a3c], [76, 2.8, 0xd9b05a, 0x9a4a2c], [79.8, 2, 0xc9c2ac, 0x2f5470]] as const) {
    parts.push(
      face(x - width / 2, x + width / 2, 5, 5 + width * 0.8, backZ + 0.08, 0x2a1c12),
      face(x - width / 2 + 0.15, x + width / 2 - 0.15, 5.15, 4.85 + width * 0.8, backZ + 0.1, sky),
      face(x - width / 2 + 0.15, x + width / 2 - 0.15, 5.15, 5.1 + width * 0.35, backZ + 0.12, land),
    );
  }
  for (const x of [73.6, 79.4, 92.4, 98.6]) {
    parts.push(
      plain(tinted(new CylinderGeometry(1.15, 1.15, 0.12, segments + 4).translate(x, 2.56, -4.6), 0xc99a60)),
      face(x - 0.1, x + 0.1, 0, 2.5, -4.6, 0x2a2622),
    );
    for (const side of [-1, 1]) {
      const seat = x + side * 1.9;
      const back = seat + side * 0.55;
      parts.push(
        item(seat - 0.6, seat + 0.6, 1.5, 1.62, -5.2, -4, 0x6a4326),
        item(back - 0.06, back + 0.06, 1.6, 3.2, -5.2, -4, 0x6a4326),
      );
      if (detail === 'high') {
        parts.push(face(seat - 0.45, seat - 0.35, 0, 1.5, -4.1, 0x3a2a1c), face(seat + 0.35, seat + 0.45, 0, 1.5, -4.1, 0x3a2a1c));
      }
    }
  }
  // 糕點櫃：亮著燈的玻璃櫃，兩層點心。
  const lights: BufferGeometry[] = [glowing(only(block(93.3, 99.5, 4.85, 4.95, -8.5, -8.3, 0xffffff), 'front'), [3, 2.1, 1])];
  for (const y of [3.6, 4.24]) {
    for (let x = 93.5; x < 99.2; x += 0.66) {
      lights.push(face(x, x + 0.5, y + 0.05, y + 0.26 + 0.14 * rng(), -8.32, pick(rng, [0xd9a45a, 0x8a4f26, 0xe8d2a4, 0xb5553a, 0xc98a3c], 0xd9a45a)));
    }
    lights.push(face(93.3, 99.5, y, y + 0.05, -8.31, 0xb9a88a));
  }
  parts.push(item(93.3, 99.5, 3.5, 4.86, -9.6, -8.36, 0x6b4a2c));
  for (let x = 72.5; x < 101.5; x += 4.1) {
    parts.push(
      face(x - 0.025, x + 0.025, 8, 10.8, -4.8, 0x1d1a17),
      plain(tinted(new CylinderGeometry(0.1, 0.66, 0.66, segments, 1, true).translate(x, 7.8, -4.8), 0x2a5a7c)),
    );
    lights.push(glowing(new CylinderGeometry(0.3, 0.34, 0.24, segments, 1, true).translate(x, 7.42, -4.8), [4, 2.7, 1.2]));
  }
  return [...lightRoom(parts, [1.15, 0.72, 0.36], backZ), ...lights];
}
