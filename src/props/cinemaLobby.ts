// 電影院玻璃大廳的店內（cinemaFront.ts）：花紋地毯、賣爆米花的長櫃台、菜單燈箱、往影廳的門、吊燈與幾個客人。
// 大廳靠吊燈與燈箱照亮：每個頂點依離燈的遠近與角度算明暗，烘在頂點顏色裡（和 dinerInterior.ts 同一種做法）。
// 用關卡的座標（英尺）；只從南邊的玻璃外面看，所以朝北的面不畫。
import { CircleGeometry, LatheGeometry, PlaneGeometry, SphereGeometry, Vector2, Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { dim, neonTube } from './cinemaKit';
import { glowing, GOODS_SEED, item, plain, stocked, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import { block, only, rod, type Point } from './partShapes';
import { panel, type BuildingOptions } from './storefrontKit';
import { polygons, shade } from './victorianHouse';

/** 大廳的範圍：玻璃後面到後牆、地板到天花板。 */
const ROOM = { x0: 42.2, x1: 117.8, front: -39.7, back: -66, floor: 0.5, top: 13.3 } as const;
const COUNTER = { x0: 62, x1: 98, front: -56.4, back: -59.2, top: 4 } as const;
/** 吊燈的位置。 */
const CHANDELIERS = [54, 80, 106].map((x) => ({ x, z: -48.5 }));

const GOLD = 0xd3a24a;
const WINE = 0x7c1a1e;
const VELVET = 0x8e1420;
const PARCHMENT = 0xe2c999;
const TEAL = 0x2d7f7a;

export interface Lamp {
  readonly at: Point;
  readonly light: Rgb;
  /** 照度減半的距離（英尺）。 */
  readonly reach: number;
}

const warm: Rgb = [1.15, 0.72, 0.36];
const LAMPS: readonly Lamp[] = [
  ...CHANDELIERS.map(({ x, z }): Lamp => ({ at: [x, 10, z], light: warm, reach: 10 })),
  // 菜單燈箱與後檯、櫃台裡的燈。
  ...[65, 75, 85, 95].map((x): Lamp => ({ at: [x, 8.4, -63.4], light: [1, 0.78, 0.46], reach: 5 })),
  ...[66, 80, 94].map((x): Lamp => ({ at: [x, 3.6, -55], light: [0.55, 0.42, 0.24], reach: 3.4 })),
  // 西牆門上的燈與四周的燈槽。
  ...[-45, -52, -59].map((z): Lamp => ({ at: [45.2, 11, z], light: [0.9, 0.52, 0.24], reach: 5 })),
  ...[50, 70, 90, 110].map((x): Lamp => ({ at: [x, 12.4, -42.6], light: [0.5, 0.31, 0.15], reach: 7 })),
];

/** solid 由燈照亮，lights 自己發光。 */
interface Room {
  readonly solid: BufferGeometry[];
  readonly lights: BufferGeometry[];
  readonly low: boolean;
  /** 圓的東西切成幾邊。 */
  readonly sides: number;
  /** 發光的東西開燈時是 1，白天暗一些。 */
  readonly power: number;
  readonly rng: Rng;
}

/** 每個頂點依燈的遠近與角度算明暗，乘進頂點顏色。 */
export function lit(parts: readonly BufferGeometry[], power: number, lamps: readonly Lamp[]): BufferGeometry[] {
  for (const part of parts) {
    const [positions, normals, colors] = [part.getAttribute('position'), part.getAttribute('normal'), part.getAttribute('color')];
    for (let index = 0; index < positions.count; index += 1) {
      const [x, y, z] = [positions.getX(index), positions.getY(index), positions.getZ(index)];
      const sum = [0.1, 0.062, 0.034];
      for (const { at, light, reach } of lamps) {
        const [dx, dy, dz] = [at[0] - x, at[1] - y, at[2] - z];
        const distance = Math.hypot(dx, dy, dz) + 0.01;
        const facing = Math.max(0.12, (normals.getX(index) * dx + normals.getY(index) * dy + normals.getZ(index) * dz) / distance);
        const amount = facing / (1 + (distance * distance) / (reach * reach));
        light.forEach((value, channel) => {
          sum[channel] = (sum[channel] ?? 0) + value * amount;
        });
      }
      const [red = 0, green = 0, blue = 0] = sum;
      colors.setXYZ(index, colors.getX(index) * red * power, colors.getY(index) * green * power, colors.getZ(index) * blue * power);
    }
  }
  return [...parts];
}

function glow({ lights, power }: Room, geometry: BufferGeometry, [red, green, blue]: Rgb): void {
  lights.push(glowing(geometry, [red * power, green * power, blue * power]));
}

/** 朝 +Z 的一片牆，分成幾格，光的漸層才畫得出來。 */
const sheet = (x0: number, x1: number, y0: number, y1: number, z: number, color: number, columns = 1, rows = 1): BufferGeometry =>
  plain(tinted(new PlaneGeometry(x1 - x0, y1 - y0, columns, rows).translate((x0 + x1) / 2, (y0 + y1) / 2, z), color));

/** 朝上的地板、朝下的天花板。 */
const level = (x0: number, x1: number, z0: number, z1: number, y: number, color: number, columns: number, rows: number, up: boolean): BufferGeometry =>
  plain(tinted(new PlaneGeometry(x1 - x0, z1 - z0, columns, rows).rotateX(up ? -Math.PI / 2 : Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2), color));

const dot = (x: number, y: number, z: number, radius: number, color: number, segments: number, from = 0, to = Math.PI * 2): BufferGeometry =>
  plain(tinted(new CircleGeometry(radius, segments, from, to).translate(x, y, z), color));

/** 打褶的布幕，朝 +Z：一折往前、一折往後，沒有縫。 */
function drapes(x0: number, x1: number, y0: number, y1: number, z: number, pleats: number, color: number): BufferGeometry {
  const at = (index: number, y: number): Vector3 => new Vector3(x0 + ((x1 - x0) * index) / pleats, y, z + 0.26 * (index % 2));
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  for (let index = 0; index < pleats; index += 1) {
    for (const [low, high] of [[y0, (y0 + y1) / 2], [(y0 + y1) / 2, y1]] as const) {
      faces.push([at(index, low), at(index + 1, low), at(index + 1, high), at(index, high)]);
      colors.push(shade(color, (index % 2 === 0 ? 1.12 : 0.5) * (0.92 + 0.16 * Math.sin(index * 2.3))));
    }
  }
  return plain(polygons(faces, colors));
}

/** 車出來的圓東西：[半徑, 高度] 由下往上。 */
const turned = (profile: readonly (readonly [number, number])[], x: number, z: number, color: number, segments: number): BufferGeometry =>
  plain(tinted(new LatheGeometry(profile.map(([radius, y]) => new Vector2(radius, y)), segments).translate(x, 0, z), color));

// ── 地板、天花板、吊燈 ───────────────────────────────────────────────────

/** 酒紅的地毯：一排一排錯開的扇形，金邊、藍綠的心。 */
function carpet({ solid, low }: Room): void {
  const { x0, x1, front, back, floor } = ROOM;
  // 進門先是一條磨石子，再來才是地毯。
  const edge = front - 3.4;
  solid.push(level(x0, x1, edge, front, floor, 0xcbbd9d, low ? 8 : 24, 1, true), level(x0, x1, edge - 0.35, edge, floor + 0.01, GOLD, 12, 1, true), level(x0, x1, back, edge - 0.35, floor, WINE, low ? 10 : 30, low ? 4 : 9, true));
  const size = low ? 5.4 : 2.7;
  const fans: Vector3[][] = [];
  const colors: number[] = [];
  const steps = low ? 3 : 5;
  for (let row = 0, z = edge - 0.5; z - size / 2 > (low ? -55 : -56); row += 1, z -= size / 2) {
    for (let x = x0 + (row % 2) * size * 0.5; x < x1 - size * 0.5; x += size) {
      for (const [scale, color] of low ? ([[0.46, GOLD], [0.38, WINE], [0.2, TEAL]] as const) : ([[0.47, GOLD], [0.42, 0x4d0f16], [0.29, TEAL], [0.13, GOLD]] as const)) {
        fans.push(
          Array.from({ length: steps + 1 }, (_, index) => {
            const angle = (index / steps) * Math.PI;
            return new Vector3(x + size / 2 + size * scale * Math.cos(angle), floor + 0.02 + 0.004 * (1 - scale), z - size / 2 + size * scale * (1 - Math.sin(angle)) - size * scale);
          }),
        );
        colors.push(color);
      }
    }
  }
  solid.push(plain(polygons(fans, colors, new Vector3(80, -100, -50))));
}

/** 天花板：一圈一圈往上收的燈槽。 */
function vault(room: Room): void {
  const { solid, low } = room;
  const { x0, x1, front, back, top } = ROOM;
  solid.push(level(x0, x1, back, front, top, 0xd8c7a2, low ? 8 : 20, low ? 3 : 7, false));
  for (const [inset, y] of [[2.6, top - 0.1], [5.2, top - 0.2]] as const) {
    const [left, right, near, far] = [x0 + inset, x1 - inset, front - inset, back + inset];
    // 燈槽從南邊看得到的是北邊那一道的立面；底面都亮著。
    for (const [a, b, c, d] of [[left, right, near - 0.45, near], [left, right, far, far + 0.45], [left, left + 0.45, far, near], [right - 0.45, right, far, near]] as const) {
      glow(room, only(block(a, b, y - 0.06, y, c, d, 0), 'down', 'front'), [1.9, 1.15, 0.45]);
    }
  }
}

/** 三層的吊燈：金色的圈，一圈玻璃棒。 */
function chandelier(room: Room, x: number, z: number): void {
  const { solid, low, sides } = room;
  solid.push(turned([[0.05, 11.4], [0.05, ROOM.top]], x, z, GOLD, 4), turned([[0.02, 8.2], [0.22, 8.4], [0.1, 8.75]], x, z, GOLD, sides));
  for (const [radius, y, high] of [[0.95, 8.75, 0.75], [1.75, 9.55, 0.85], [2.6, 10.5, 0.95]] as const) {
    const rods = low ? 8 : 28;
    const [bright, dull]: [Vector3[][], Vector3[][]] = [[], []];
    for (let index = 0; index < rods; index += 1) {
      const [a, b] = [index, index + 1].map((step) => (step * 2 * Math.PI) / rods) as [number, number];
      const at = (angle: number, height: number): Vector3 => new Vector3(x + radius * Math.sin(angle), height, z + radius * Math.cos(angle));
      const face = [at(a, y), at(b, y), at(b, y + high), at(a, y + high)];
      (index % 2 === 0 ? bright : dull).push(Math.cos((a + b) / 2) >= 0 ? face : face.reverse());
    }
    // 低細節沒有泛光，暗一點才分得出一根一根的玻璃棒。
    glow(room, polygons(bright, 0), dim([2.7, 1.8, 0.8], low ? 0.55 : 1));
    glow(room, polygons(dull, 0), dim([1.5, 0.92, 0.36], low ? 0.42 : 1));
    solid.push(turned([[radius + 0.05, y + high], [radius + 0.1, y + high + 0.1], [radius + 0.05, y + high + 0.2]], x, z, GOLD, low ? sides : 18));
  }
}

// ── 往影廳的門（西牆）────────────────────────────────────────────────────

/** 西牆，朝 +Z 做好（x 是離南端多遠），最後轉過去朝東。 */
function auditoriumDoors(room: Room, options: BuildingOptions): void {
  const { low, power, rng, sides } = room;
  const wall: Room = { ...room, solid: [], lights: [], rng };
  const { floor, top } = ROOM;
  const long = ROOM.front - ROOM.back;
  wall.solid.push(sheet(0, long, floor, top, 0, PARCHMENT, low ? 6 : 14, low ? 3 : 6), sheet(0, long, floor, floor + 3, 0.05, WINE, low ? 6 : 14, 1), sheet(0, long, floor + 3, floor + 3.15, 0.08, GOLD, 8, 1));
  for (const middle of [7.2, 18.6]) {
    // 門框是三層往裡收的金邊，門上是扇形的燈。
    for (const [grow, color] of [[0.9, GOLD], [0.62, WINE], [0.32, GOLD]] as const) {
      wall.solid.push(sheet(middle - 3 - grow, middle + 3 + grow, floor, floor + 7.6 + grow, 0.1 + (0.9 - grow) * 0.1, color, 2, 3));
    }
    for (const side of [-1, 1]) {
      const [a, b] = side < 0 ? [middle - 2.95, middle - 0.04] : [middle + 0.04, middle + 2.95];
      const center = (a + b) / 2;
      wall.solid.push(sheet(a, b, floor, floor + 7.5, 0.2, 0x7b1420, 2, 3), dot(center, floor + 5.2, 0.23, 0.66, GOLD, low ? sides : 24), sheet(middle + side * 0.32 - 0.09, middle + side * 0.32 + 0.09, floor + 2.9, floor + 4.6, 0.26, 0xf0d28a));
      glow(wall, dot(center, floor + 5.2, 0.25, 0.52, 0, low ? sides : 24), [0.35, 0.16, 0.08]);
      // 釦子：軟墊門。
      for (let row = 0; !low && row < 7; row += 1) {
        for (let column = 0; column < 4; column += 1) {
          const [bx, by] = [a + 0.35 + column * 0.73, floor + 0.6 + row * 1.02];
          if (Math.hypot(bx - center, by - floor - 5.2) > 0.85) {
            wall.solid.push(dot(bx, by, 0.22, 0.07, 0xf0c878, 5));
          }
        }
      }
    }
    for (let ray = 0; ray < 9; ray += 1) {
      const [from, to] = [ray, ray + 0.8].map((step) => (step * Math.PI) / 9) as [number, number];
      const at = (angle: number, reach: number): Vector3 => new Vector3(middle + reach * Math.cos(angle), floor + 8.7 + reach * 0.86 * Math.sin(angle), 0.12);
      glow(wall, polygons([[at(from, 0.6), at(from, 2.9), at(to, 2.9), at(to, 0.6)]], 0), ray % 2 === 0 ? [2.1, 1.2, 0.42] : [1.3, 0.34, 0.12]);
    }
    wall.lights.push(neonTube(Array.from({ length: low ? 7 : 17 }, (_, index) => {
      const angle = (index / (low ? 6 : 16)) * Math.PI;
      return new Vector3(middle + 3.15 * Math.cos(angle), floor + 8.7 + 2.72 * Math.sin(angle), 0.2);
    }), 0.05, 'red', options));
  }
  // 兩道門之間與兩邊：收起來的絲絨布幕。
  for (const [a, b] of [[0.2, 2.9], [11.5, 14.4], [22.9, long]] as const) {
    wall.solid.push(drapes(a, b, floor + 0.1, top - 0.5, 0.25, low ? 6 : 14, VELVET), sheet(a - 0.1, b + 0.1, floor + 4.6, floor + 4.95, 0.55, GOLD));
  }
  const place = (piece: BufferGeometry): BufferGeometry => piece.rotateY(Math.PI / 2).translate(ROOM.x0, 0, ROOM.front);
  room.solid.push(...wall.solid.map(place));
  room.lights.push(...wall.lights.map(place));
  // 東牆：整面都是布幕。
  room.solid.push(drapes(0, long, floor, top, 0, low ? 14 : 44, VELVET).rotateY(-Math.PI / 2).translate(ROOM.x1, 0, ROOM.back));
  glow({ ...room, power }, only(block(ROOM.x1 - 0.12, ROOM.x1, top - 0.6, top - 0.45, ROOM.back, ROOM.front, 0), 'left', 'down'), [1.6, 0.95, 0.38]);
}

// ── 賣爆米花的櫃台 ───────────────────────────────────────────────────────

/** 爆米花機：紅色的架子、亮著的玻璃箱、堆成小山的爆米花、頂上一圈小燈泡。底在 y。 */
function popcornMachine(room: Room, x: number, y: number, z: number): void {
  const { solid, low, sides, rng } = room;
  const [half, deep, high] = [1.5, 1.1, 2.7];
  solid.push(
    item(x - half - 0.1, x + half + 0.1, y, y + 0.75, z - deep, z + deep, 0xb3191d),
    item(x - half - 0.1, x + half + 0.1, y + 0.75, y + 0.84, z - deep, z + deep + 0.04, GOLD),
    item(x - half - 0.1, x + half + 0.1, y + 0.8 + high, y + 1.5 + high, z - deep, z + deep, 0xb3191d),
    sheet(x - half - 0.12, x + half + 0.12, y + 0.86 + high, y + 0.96 + high, z + deep + 0.03, GOLD),
    ...[-1, 1].map((side) => item(x + side * half - 0.08, x + side * half + 0.08, y + 0.8, y + 0.8 + high, z + deep - 0.16, z + deep, GOLD)),
  );
  glow(room, panel(x - half, x + half, y + 0.84, y + 0.8 + high, z - deep + 0.1, 0), [2.1, 1.25, 0.38]);
  glow(room, only(block(x - half, x - half + 0.02, y + 0.84, y + 0.8 + high, z - deep, z + deep - 0.1, 0), 'right'), [1.5, 0.86, 0.25]);
  // 鍋子與爆米花。
  solid.push(turned([[0.38, y + 2.55], [0.42, y + 3.05], [0.1, y + 3.15], [0.05, y + 3.5]], x, z, 0x8f9390, sides));
  const kernels = low ? 6 : 38;
  for (let index = 0; index < kernels; index += 1) {
    const [across, deepAt] = [2 * rng() - 1, rng()];
    const size = (low ? 0.3 : 0.15) * (0.8 + 0.5 * rng());
    const heap = y + 0.86 + (0.95 - 0.75 * across * across) * (1 - 0.5 * deepAt) * (0.55 + 0.45 * rng());
    const tone = 0.75 + 0.5 * rng();
    glow(room, new SphereGeometry(size, 4, 2).translate(x + across * (half - 0.16), heap, z + 0.7 * deepAt * deep), [1.75 * tone, 1.35 * tone, 0.68 * tone]);
  }
  for (let index = 0; index < (low ? 4 : 7); index += 1) {
    glow(room, dot(x - half + 0.2 + (index * (2 * half - 0.4)) / (low ? 3 : 6), y + 1.18 + high, z + deep + 0.05, 0.11, 0, 6), [4.4, 2.9, 1.2]);
  }
}

/** 菜單燈箱：一行一行的線，遠看像字；旁邊一格圖。 */
function menuBoards(room: Room, x0: number, x1: number, y: number, z: number): void {
  const { rng, low } = room;
  const count = 6;
  const wide = (x1 - x0) / count;
  for (let index = 0; index < count; index += 1) {
    const [a, b] = [x0 + index * wide + 0.12, x0 + (index + 1) * wide - 0.12];
    glow(room, panel(a, b, y, y + 2.5, z, 0), [1.7, 1.28, 0.7]);
    glow(room, panel(a, b, y + 1.98, y + 2.5, z + 0.02, 0), index % 2 === 0 ? [0.95, 0.06, 0.04] : [0.05, 0.42, 0.38]);
    const picture = index % 3 === 1 ? a + 1.15 : b - 1.15;
    // 圖：一桶爆米花或一杯汽水。
    glow(room, polygons([[new Vector3(picture - 0.42, y + 0.25, z + 0.03), new Vector3(picture + 0.42, y + 0.25, z + 0.03), new Vector3(picture + 0.62, y + 1.2, z + 0.03), new Vector3(picture - 0.62, y + 1.2, z + 0.03)]], 0), index % 2 === 0 ? [1.1, 0.08, 0.05] : [0.08, 0.35, 0.7]);
    glow(room, dot(picture, y + 1.2, z + 0.035, 0.6, 0, 8, 0, Math.PI), index % 2 === 0 ? [2, 1.5, 0.62] : [0.5, 0.16, 0.08]);
    const from = index % 3 === 1 ? a + 2.3 : a + 0.3;
    for (let line = 0; line < (low ? 3 : 5); line += 1) {
      const at = y + 0.24 + line * (low ? 0.6 : 0.33);
      glow(room, panel(from, from + 1.1 + 0.9 * rng(), at, at + 0.1, z + 0.02, 0), [0.22, 0.09, 0.05]);
      glow(room, panel(from + 2.5, from + 2.9, at, at + 0.1, z + 0.02, 0), [0.7, 0.05, 0.03]);
    }
  }
}

/** 後牆兩頭的壁畫：海上的日出，一道一道的光芒與三層浪。 */
function sunburst({ solid, low }: Room, x: number, z: number): void {
  const [half, base, top] = [7, 3.9, 12.3];
  solid.push(sheet(x - half - 0.25, x + half + 0.25, base - 0.25, top + 0.25, z, GOLD), sheet(x - half, x + half, base, top, z + 0.02, 0x9c3a22, low ? 2 : 6, low ? 2 : 4));
  const rays = 13;
  const sun = base + 2.1;
  // 一道光芒碰到框為止。
  const edge = (angle: number, out: number): Vector3 => {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const reach = Math.min(Math.abs(cos) < 0.01 ? Infinity : half / Math.abs(cos), sin < 0.01 ? Infinity : (top - sun) / sin);
    return new Vector3(x + cos * reach, sun + sin * reach, z + out);
  };
  for (let ray = 0; ray < rays; ray += 2) {
    const [from, to] = [ray, ray + 1].map((step) => (step * Math.PI) / rays) as [number, number];
    solid.push(plain(polygons([[new Vector3(x, sun, z + 0.04), edge(from, 0.04), edge(to, 0.04)]], ray % 4 === 0 ? 0xf0b653 : 0xe08a3a)));
  }
  solid.push(dot(x, sun, z + 0.06, 1.9, 0xf7dc9a, low ? 8 : 20, 0, Math.PI));
  const waves = low ? 4 : 7;
  for (const [row, color] of [0x1f6f72, 0x17555e, 0x0f3b48].entries()) {
    const y = sun - 0.15 - row * 0.7;
    solid.push(sheet(x - half, x + half, base, y, z + 0.07 + row * 0.02, color, low ? 1 : 4, 1));
    for (let index = 0; index < waves; index += 1) {
      const wide = (2 * half) / waves;
      solid.push(dot(x - half + (index + 0.5) * wide, y, z + 0.075 + row * 0.02, wide / 2, color, low ? 4 : 8, 0, Math.PI));
    }
  }
}

function concession(room: Room, options: BuildingOptions): void {
  const { solid, low, rng, sides } = room;
  const { floor, back } = ROOM;
  const { x0, x1, front, back: rear, top } = COUNTER;
  // 櫃台：酒紅的底、金色的橫條、亮著的玻璃櫥窗擺滿糖果。
  solid.push(
    item(x0, x1, floor, top - 0.2, rear, front, 0x5d1318),
    item(x0 - 0.25, x1 + 0.25, top - 0.2, top, rear - 0.1, front + 0.3, 0x2a1a14),
    sheet(x0 - 0.25, x1 + 0.25, top - 0.22, top + 0.02, front + 0.32, GOLD, 12, 1),
    ...[0.22, 0.42].map((y) => sheet(x0, x1, floor + y, floor + y + 0.09, front + 0.05, GOLD, 12, 1)),
  );
  const cases = 6;
  const wide = (x1 - x0) / cases;
  for (let index = 0; index < cases; index += 1) {
    const [a, b] = [x0 + index * wide + 0.25, x0 + (index + 1) * wide - 0.25];
    glow(room, panel(a, b, floor + 0.72, top - 0.32, front + 0.03, 0), [0.75, 0.46, 0.18]);
    const goods = stocked([a, front + 0.05], [b, front + 0.05], floor + 0.74, low ? 1 : 2, index % 4, 0.13 * index);
    const colors = goods.getAttribute('color');
    for (let corner = 0; corner < colors.count; corner += 1) {
      colors.setXYZ(corner, 1.35 * room.power, 1.08 * room.power, 0.74 * room.power);
    }
    room.lights.push(goods);
    glow(room, panel(a, b, top - 0.4, top - 0.32, front + 0.06, 0), [3, 2.2, 1.1]);
  }
  // 後檯與後牆：層架、汽水機、菜單燈箱。
  solid.push(
    sheet(ROOM.x0, ROOM.x1, floor, ROOM.top, back, PARCHMENT, low ? 14 : 34, low ? 3 : 7),
    sheet(ROOM.x0, 59, floor, floor + 3, back + 0.05, WINE, 6, 1),
    sheet(101, ROOM.x1, floor, floor + 3, back + 0.05, WINE, 6, 1),
    sheet(59.6, 100.4, floor, ROOM.top - 0.9, back + 0.1, 0x3b1a18, low ? 8 : 20, 4),
    item(60, 100, floor, 3.6, back, back + 2.2, 0x6b2a20),
    item(59.8, 100.2, 3.6, 3.75, back, back + 2.35, 0xb8b2a2),
    ...[59.6, 100.4].map((x) => turned([[0.75, floor], [0.75, ROOM.top]], x, back + 0.6, GOLD, sides)),
  );
  sunburst(room, 51, back + 0.12);
  sunburst(room, 109.4, back + 0.12);
  menuBoards(room, 61, 99, 8.5, back + 0.6);
  room.lights.push(neonTube([new Vector3(61, 11.35, back + 0.7), new Vector3(99, 11.35, back + 0.7)], 0.07, 'red', options), neonTube([new Vector3(61, 8.25, back + 0.7), new Vector3(99, 8.25, back + 0.7)], 0.05, 'gold', options));
  for (const [a, b, offset] of low ? [] : ([[61, 68.4, 0.1], [91.6, 99, 0.55]] as const)) {
    const shelves = stocked([a, back + 0.9], [b, back + 0.9], 4.1, 3, 1, offset);
    const colors = shelves.getAttribute('color');
    for (let corner = 0; corner < colors.count; corner += 1) {
      colors.setXYZ(corner, 0.95 * room.power, 0.72 * room.power, 0.44 * room.power);
    }
    room.lights.push(shelves);
  }
  // 汽水機：一排發亮的口味牌與杯子。
  solid.push(item(74.6, 85.4, 3.75, 7.4, back, back + 1.5, 0x9a9d99), item(74.4, 85.6, 7.4, 7.7, back, back + 1.7, 0xc9ccc7));
  for (let index = 0; index < 8; index += 1) {
    const x = 75.5 + index * 1.29;
    glow(room, panel(x - 0.52, x + 0.52, 5.9, 7.1, back + 1.55, 0), ([[1.5, 0.12, 0.08], [0.9, 0.5, 0.05], [0.12, 0.75, 0.3], [0.1, 0.35, 1.1]] as const)[index % 4] ?? [1, 1, 1]);
    if (!low) {
      solid.push(item(x - 0.16, x + 0.16, 5.2, 5.8, back + 1.5, back + 1.75, 0x2c2d2d), turned([[0.13, 3.76], [0.19, 4.3]], x, back + 1.9, index % 2 === 0 ? 0xd8d2c2 : 0xb3241c, sides));
    }
  }
  popcornMachine(room, 71.5, 3.75, back + 1.3);
  popcornMachine(room, 88.5, 3.75, back + 1.3);
  popcornMachine(room, 64.4, top, front - 1.3);
  // 檯面上的東西：收銀機、一疊紙桶、吸管筒。
  for (const x of [70.2, 80, 89.8]) {
    solid.push(item(x - 0.55, x + 0.55, top, top + 0.45, front - 1.6, front - 0.6, 0x2b2c2d), item(x - 0.45, x + 0.45, top + 0.45, top + 1.15, front - 1.5, front - 1.35, 0x232425));
    glow(room, panel(x - 0.36, x + 0.36, top + 0.55, top + 1.05, front - 1.33, 0), [0.4, 0.62, 0.6]);
  }
  for (const x of low ? [74, 85] : [73, 74, 75, 84, 85, 92.6, 93.5]) {
    solid.push(turned([[0.26, top], [0.4, top + 0.85 + 0.5 * rng()]], x, front - 1, 0xc42a22, sides), turned([[0.27, top + 0.24], [0.33, top + 0.5]], x, front - 0.985, 0xeadfc6, sides));
  }
}

// ── 人 ───────────────────────────────────────────────────────────────────

export interface Person {
  readonly x: number;
  readonly z: number;
  /** 0 = 面向南（玻璃）。 */
  readonly turn: number;
  /** 5.8 ft 的幾倍高。 */
  readonly tall: number;
  readonly shirt: number;
  readonly pants: number;
  readonly hair: number;
}

/** 站著的人：腿、上衣、手臂、頭與頭髮。 */
export function person({ x, z, turn, tall, shirt, pants, hair }: Person, floor: number, low: boolean): BufferGeometry[] {
  const sides = low ? 5 : 8;
  const limb = low ? 3 : 5;
  const ball = (rx: number, ry: number, rz: number, dx: number, y: number, dz: number, color: number): BufferGeometry =>
    tinted(new SphereGeometry(1, sides, low ? 3 : 5).scale(rx, ry, rz).translate(dx, y, dz), color);
  const skin = 0x9a6a4a;
  const pieces = [
    tinted(new LatheGeometry([[0.48, 2.65], [0.46, 3.2], [0.56, 3.9], [0.64, 4.4], [0.5, 4.68], [0.17, 4.85], [0.15, 5.05]].map(([radius = 0, y = 0]) => new Vector2(radius, y)), sides).scale(1, 1, 0.58), shirt),
    ball(0.27, 0.36, 0.31, 0, 5.32, 0.03, skin),
    ball(0.3, 0.33, 0.33, 0, 5.43, -0.05, hair),
    ...[-1, 1].flatMap((side) => [
      rod([side * 0.24, 2.85, 0], [side * 0.3, 0.12, side * 0.12], 0.25, 0.14, pants, sides),
      rod([side * 0.66, 4.42, 0], [side * 0.74, 3.35, 0.06], 0.14, 0.11, shirt, limb),
      rod([side * 0.74, 3.35, 0.06], [side * 0.5, 2.95, 0.5], 0.1, 0.08, skin, limb),
      ball(0.15, 0.1, 0.28, side * 0.3, 0.1, side * 0.12 + 0.1, 0x1c1614),
    ]),
  ];
  return pieces.map((piece) => plain(piece.scale(tall, tall, tall).rotateY(turn).translate(x, floor, z)));
}

/** 買爆米花的、剛進門的、櫃台後面的。 */
const CROWD: readonly Person[] = [
  { x: 68.6, z: -54.6, turn: Math.PI, tall: 1, shirt: 0x2f4a63, pants: 0x20242c, hair: 0x1c1310 },
  { x: 77.4, z: -54.4, turn: Math.PI - 0.2, tall: 0.97, shirt: 0x8d3b2c, pants: 0x2b3548, hair: 0x3a2314 },
  { x: 79.2, z: -54.5, turn: Math.PI + 0.3, tall: 1.04, shirt: 0x3f5c3a, pants: 0x3c3026, hair: 0x120d0b },
  { x: 74, z: -60.6, turn: 0, tall: 1, shirt: 0xb3191d, pants: 0x1b1b1e, hair: 0x1d1410 },
  { x: 52.6, z: -49.6, turn: 1.2, tall: 1.02, shirt: 0xb58a3a, pants: 0x22262e, hair: 0x24170f },
  { x: 54.4, z: -50.6, turn: 1.35, tall: 0.95, shirt: 0x5a2f55, pants: 0x16181d, hair: 0x5a3a1e },
  { x: 84.4, z: -60.6, turn: 0.15, tall: 0.96, shirt: 0xb3191d, pants: 0x1b1b1e, hair: 0x4a2c17 },
  { x: 88, z: -54.3, turn: Math.PI, tall: 0.9, shirt: 0xc8c0ae, pants: 0x2c3a55, hair: 0x2a1a10 },
  { x: 97, z: -47.6, turn: -2.2, tall: 1.03, shirt: 0x27323e, pants: 0x3a332a, hair: 0x15100d },
];

export function cinemaLobby(options: BuildingOptions): BufferGeometry[] {
  const { lampsLit, detail } = options;
  const low = detail === 'low';
  // 高畫質的玻璃會吃掉一半的光（interiorKit.ts 的 createStorefrontGlass）。
  const power = lampsLit ? (low ? 0.72 : 1.25) : 0.4;
  const room: Room = { solid: [], lights: [], low, sides: low ? 6 : 12, power, rng: createRng(GOODS_SEED + 31) };
  carpet(room);
  vault(room);
  auditoriumDoors(room, options);
  concession(room, options);
  for (const { x, z } of CHANDELIERS) {
    chandelier(room, x, z);
  }
  for (const one of low ? CROWD.slice(0, 2) : CROWD) {
    room.solid.push(...person(one, ROOM.floor, low));
  }
  return [...lit(room.solid, power * 0.85, LAMPS), ...room.lights];
}
