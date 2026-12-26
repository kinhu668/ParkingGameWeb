// 2-2 晚上的市區北側六棟（nightNorth.ts）共用的：霓虹管與被它照亮的鐵皮、立在牆外的雙面招牌、弧形的門窗頂、店裡的地板與牆。
// 都朝 +Z 做：x 就是關卡的 x、人行道的頂面是 y = 0、牆面是 z = 0。單位是英尺。
import { CircleGeometry, LatheGeometry, PlaneGeometry, Shape, ShapeGeometry, Triangle, Vector2, Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import type { LightPanel } from '../render/lightBake';
import { EAST, place, WEST, type AlleyParts } from './alleyKit';
import { glowPanel, sashWindow, type Sash, type WindowLife } from './alleyWindows';
import { bulbs, dim } from './cinemaKit';
import { lit, type Lamp } from './cinemaLobby';
import { glowing, plain, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import { block, lerp, only, type Point } from './partShapes';
import { lettering, type Lettering } from './signLetters';
import { airConditioner, downspout, panel, roofVent, type BuildingBlock, type BuildingOptions } from './storefrontKit';
import { pipe, strokesOf } from './tubes';
import { polygons, shade } from './victorianHouse';

/** 正在做的這一棟：零件往哪裡放、畫質與開不開燈、亂數。 */
export interface Shop {
  readonly parts: AlleyParts;
  readonly options: BuildingOptions;
  readonly low: boolean;
  readonly rng: Rng;
}

/** 一棟樓：模型、擋鏡頭的盒子，與晚上的燈、擋光的牆（門口挖進去的地方燈光照得到）。 */
export interface NightBuilding {
  readonly build: (shop: Shop) => void;
  readonly blocks: readonly BuildingBlock[];
  readonly lights: readonly LightPanel[];
  readonly solids: readonly BuildingBlock[];
}

/** 每一棟往後都是 49 英尺深。 */
export const BACK = -49;
/** 整塊的樓：正面在 z = 0。 */
export const massOf = (x0: number, x1: number, top: number): BuildingBlock => ({ x0, x1, front: 0, back: BACK, top });

/** 牆上往裡退的門口。 */
interface Hollow {
  readonly x0: number;
  readonly x1: number;
  readonly top: number;
  readonly deep: number;
}

/** 門口挖空的樓：門口兩旁、門口後面、門口上面各一塊。 */
export const hollowed = (mass: BuildingBlock, { x0, x1, top, deep }: Hollow): BuildingBlock[] => [
  { ...mass, x1: x0 },
  { ...mass, x0: x1 },
  { ...mass, x0, x1, front: -deep },
  { ...mass, x0, x1, back: -deep, base: top },
];

export type Spot = readonly [x: number, y: number];

/** 店裡與燈管都只從街上（+Z 那一邊）看得到：背對著街的三角形拿掉。 */
export function frontOnly(geometry: BufferGeometry): BufferGeometry {
  const [index, positions] = [geometry.getIndex(), geometry.getAttribute('position')];
  const [corners, normal] = [new Triangle(), new Vector3()];
  const kept: number[] = [];
  for (let at = 0; at < (index?.count ?? 0); at += 3) {
    const [a, b, c] = [index?.getX(at) ?? 0, index?.getX(at + 1) ?? 0, index?.getX(at + 2) ?? 0];
    corners.setFromAttributeAndIndices(positions, a, b, c);
    if (corners.getNormal(normal).z > -0.45) {
      kept.push(a, b, c);
    }
  }
  return geometry.setIndex(kept);
}

// ── 形狀 ─────────────────────────────────────────────────────────────────

/** 貼著後面的一塊：背面不畫。 */
export const solid = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number): BufferGeometry =>
  only(block(x0, x1, y0, y1, z0, z1, color), 'front', 'left', 'right', 'up', 'down');
/** 橫的長條：兩端看不到。 */
export const strip = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number): BufferGeometry =>
  only(block(x0, x1, y0, y1, z0, z1, color), 'front', 'up', 'down');
/** 直的長條：上下兩端看不到。 */
export const post = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number): BufferGeometry =>
  only(block(x0, x1, y0, y1, z0, z1, color), 'front', 'left', 'right');

/** 平面上的一片，可以是凹的（逆時針），朝 +Z。 */
export const cutout = (outline: readonly Spot[], z: number, color: number): BufferGeometry =>
  tinted(new ShapeGeometry(new Shape(outline.map(([x, y]) => new Vector2(x, y)))).translate(0, 0, z), color);

/** 輪廓（逆時針）從 z0 拉到 z1 的側面。 */
export const rim = (outline: readonly Spot[], z0: number, z1: number, color: number): BufferGeometry =>
  polygons(
    outline.map(([x, y], index) => {
      const [nextX, nextY] = outline[(index + 1) % outline.length] ?? [x, y];
      return [new Vector3(x, y, z0), new Vector3(nextX, nextY, z0), new Vector3(nextX, nextY, z1), new Vector3(x, y, z1)];
    }),
    color,
  );

/** 橢圓上的一段（角度 0 朝 +X、90 朝上）。 */
export const oval = (x: number, y: number, rx: number, ry: number, from: number, to: number, steps: number): Spot[] =>
  Array.from({ length: steps + 1 }, (_, index) => {
    const angle = ((from + ((to - from) * index) / steps) * Math.PI) / 180;
    return [x + rx * Math.cos(angle), y + ry * Math.sin(angle)] as const;
  });

/**
 * 弧形的開口頂：矩形的洞開到 crown，這裡把弧線以上補回牆面，加上弧的底面。
 * @param deep 底面往裡多深
 */
export function archHead(x0: number, x1: number, spring: number, crown: number, z: number, deep: number, color: number, steps: number): BufferGeometry {
  const line = oval((x0 + x1) / 2, spring, (x1 - x0) / 2, crown - spring, 180, 0, steps);
  const faces = line.slice(1).flatMap(([bx, by], index) => {
    const [ax, ay] = line[index] ?? [bx, by];
    const at = (x: number, y: number, back = 0): Vector3 => new Vector3(x, y, z - back);
    return [
      [at(ax, ay), at(bx, by), at(bx, crown), at(ax, crown)],
      [at(ax, ay), at(ax, ay, deep), at(bx, by, deep), at(bx, by)],
    ];
  });
  return polygons(faces, color);
}

/** 沿著弧一塊一塊的拱石：內緣在弧上，往外 wide，凸出牆面 out。 */
export function archRing(x0: number, x1: number, spring: number, crown: number, wide: number, z: number, out: number, colors: readonly number[], steps: number): BufferGeometry {
  const [x, half, rise] = [(x0 + x1) / 2, (x1 - x0) / 2, crown - spring];
  const inner = oval(x, spring, half, rise, 180, 0, steps);
  const outer = oval(x, spring, half + wide, rise + wide, 180, 0, steps);
  const faces: Vector3[][] = [];
  const paints: number[] = [];
  for (let index = 0; index < steps; index += 1) {
    const corner = (line: readonly Spot[], at: number, front: number): Vector3 => new Vector3(line[at]?.[0] ?? 0, line[at]?.[1] ?? 0, z + front);
    const color = colors[index % colors.length] ?? 0;
    faces.push(
      [corner(inner, index, out), corner(inner, index + 1, out), corner(outer, index + 1, out), corner(outer, index, out)],
      [corner(outer, index, out), corner(outer, index + 1, out), corner(outer, index + 1, 0), corner(outer, index, 0)],
      [corner(inner, index, 0), corner(inner, index + 1, 0), corner(inner, index + 1, out), corner(inner, index, out)],
    );
    paints.push(color, color, color);
  }
  return polygons(faces, paints);
}

// ── 每一棟都有的 ─────────────────────────────────────────────────────────

/** 屋頂上的冷氣與通風管；低細節只有冷氣的機身，從街上看不到屋頂。 */
export function rooftop(
  { parts, options, low }: Shop,
  deck: number,
  units: readonly (readonly [x: number, z: number, length: number])[],
  vents: readonly (readonly [x: number, z: number, radius: number])[],
): void {
  for (const [x, z, length] of units) {
    if (low) {
      parts.metal.push(only(block(x - length / 2, x + length / 2, deck, deck + 4.4, z - 2.2, z + 2.2, 0xc4c5be), 'front', 'back', 'left', 'right', 'up'));
    } else {
      airConditioner(parts, x, deck, z, length, options.detail);
    }
  }
  for (const [x, z, radius] of low ? [] : vents) {
    roofVent(parts, x, deck, z, radius, options.detail);
  }
}

/** 落水管；低細節只有接水斗與管子。 */
export function spout({ parts, options, low }: Shop, x: number, wallZ: number, top: number, color: number): void {
  if (low) {
    parts.metal.push(post(x - 0.17, x + 0.17, 0.2, top, wallZ, wallZ + 0.32, color), solid(x - 0.42, x + 0.42, top - 0.7, top, wallZ, wallZ + 0.42, color));
  } else {
    downspout(parts, x, wallZ, top, color, options.detail);
  }
}

// ── 樓上的窗 ─────────────────────────────────────────────────────────────

/** 遠看的窗，亮著的樣子：下緣與上緣的亮度。 */
const FAR_ROOMS: Record<Exclude<WindowLife, 'dark'>, readonly [Rgb, Rgb]> = {
  blind: [[0.66, 0.36, 0.11], [0.24, 0.12, 0.035]],
  curtain: [[0.4, 0.19, 0.06], [0.56, 0.29, 0.09]],
  room: [[0.24, 0.12, 0.04], [0.6, 0.32, 0.11]],
  tv: [[0.16, 0.25, 0.42], [0.06, 0.1, 0.18]],
  frosted: [[0.34, 0.18, 0.06], [0.74, 0.42, 0.15]],
};

/** 樓上一扇上下拉的窗與石頭的窗台；低細節只有窗框與兩塊玻璃。 */
export function upperWindow({ parts, options, low, rng }: Shop, sash: Sash, stone: number): void {
  const { x0, x1, y0, y1, life, frame, deep = 0.38 } = sash;
  const sill = block(x0 - 0.28, x1 + 0.28, y0 - 0.34, y0, -deep, 0.28, stone);
  parts.stone.push(low ? only(sill, 'front') : only(sill, 'front', 'left', 'right', 'up', 'down'));
  if (!low) {
    sashWindow(parts, sash, options.lampsLit, options.detail, rng);
    return;
  }
  parts.trim.push(panel(x0, x1, y0, y1, -deep, frame));
  const middle = (y0 + y1) / 2;
  for (const [bottom, top] of [[y0 + 0.22, middle - 0.08], [middle + 0.08, y1 - 0.18]] as const) {
    if (life === 'dark') {
      parts.enamel.push(panel(x0 + 0.17, x1 - 0.17, bottom, top, 0.02 - deep, 0x0b0e13));
    } else {
      const [from, to] = FAR_ROOMS[life];
      const tone = (y: number): Rgb => {
        const t = (y - y0) / (y1 - y0);
        return dim([lerp(from[0], to[0], t), lerp(from[1], to[1], t), lerp(from[2], to[2], t)], options.lampsLit ? 1.2 : 0.4);
      };
      parts.inside.push(glowPanel(x0 + 0.17, x1 - 0.17, bottom, top, 0.02 - deep, tone(bottom), tone(top)));
    }
  }
}

// ── 霓虹 ─────────────────────────────────────────────────────────────────

/** 雨棚底板的一排排燈泡：高細節是往下鼓的半顆球；低細節只有一片，斜著朝街上才看得到。 */
export function soffitBulbs(at: readonly Vector3[], radius: number, options: BuildingOptions): BufferGeometry {
  const out = options.detail === 'low' ? new Vector3(-0.4, -0.75, 0.5).normalize() : new Vector3(0, -1, 0);
  const geometry = bulbs(at.map((point) => ({ point, out })), radius, options);
  // bulbs 的法線一律朝上，從底下看環境光遮蔽會把它們塗黑。
  const normals = geometry.getAttribute('normal');
  for (let index = 0; index < normals.count; index += 1) {
    normals.setXYZ(index, 0, -1, 0);
  }
  return geometry;
}

/** 管子的亮度：大於 1 的在高畫質會暈開。 */
export const NEON = {
  red: [9, 0.75, 0.25],
  amber: [8, 3, 0.4],
  gold: [7.5, 4.7, 0.9],
  green: [0.5, 6, 1.3],
  teal: [0.25, 5, 4],
  blue: [0.7, 2, 9],
  pink: [8.5, 1.1, 3.2],
  white: [5.4, 4.4, 3],
} as const satisfies Record<string, Rgb>;

/** 一根管子的中心線；closed 頭尾相接。 */
export interface Tube {
  readonly points: readonly Point[];
  readonly light: Rgb;
  readonly closed?: boolean;
}

/** 低細節的畫質沒有泛光：太亮只會變成白的，調暗才看得出顏色。沒通電是灰白的玻璃。 */
const neonLight = ({ options, low }: Shop, light: Rgb): Rgb => (options.lampsLit ? dim(light, low ? 0.42 : 1) : [0.6, 0.58, 0.55]);

/** 畫出管子：自己發光、看不出明暗，三角形的斷面就夠了，朝裡的那一面不畫。 */
export function neon(shop: Shop, tubes: readonly Tube[], radius = 0.07): void {
  const { parts, low } = shop;
  for (const { points, light, closed = false } of tubes) {
    parts.inside.push(glowing(frontOnly(pipe(points, radius * (low ? 1.5 : 1.15), 0xffffff, 3, closed ? 'joined' : 'open')), neonLight(shop, light)));
  }
}

/** 彎的地方每轉大約 25 度才留一個點。 */
function thinned(points: readonly Vector3[], closed: boolean): Vector3[] {
  let turned = 0;
  return points.filter((point, index) => {
    const [before, after] = [points[index - 1], points[index + 1]];
    if (before === undefined || after === undefined) {
      return !closed || index === 0 || turned > 0.2;
    }
    turned += point.clone().sub(before).angleTo(after.clone().sub(point));
    if (turned < 0.44) {
      return false;
    }
    turned = 0;
    return true;
  });
}

/** 一行霓虹字；低細節是平的發光字。回傳管子的中心線，給 glowOn 照亮後面的鐵皮。 */
export function neonText(shop: Shop, text: string, where: Omit<Lettering, 'depth' | 'color'>, light: Rgb, radius = where.height * 0.034): Tube[] {
  const letters = lettering(text, { ...where, depth: 0, color: 0xffffff }, shop.options.detail);
  const tubes = strokesOf(letters, where.height * 0.08).map(({ points, closed }): Tube => ({ points: thinned(points, closed).map((point) => point.toArray()), closed, light }));
  if (shop.low) {
    shop.parts.inside.push(glowing(letters, neonLight(shop, light)));
  } else {
    neon(shop, tubes, radius);
  }
  return tubes;
}

/**
 * 被管子照亮的鐵皮：離管子越近越亮，底色是這一片原來的頂點顏色。幾何要切得夠細。
 * @param spread 光暈多寬（英尺）
 */
export function glowOn({ parts, options, low }: Shop, geometry: BufferGeometry, tubes: readonly Tube[], spread = 0.3): void {
  const positions = geometry.getAttribute('position');
  const colors = geometry.getAttribute('color');
  const lines = tubes.map(({ points, light, closed = false }) => ({
    light: dim(light, low ? 0.6 : 1),
    segments: points.slice(closed ? 0 : 1).map((to, index) => [points[closed ? (index + points.length - 1) % points.length : index] ?? to, to] as const),
  }));
  for (let index = 0; index < positions.count; index += 1) {
    const [x, y, z] = [positions.getX(index), positions.getY(index), positions.getZ(index)];
    const paint = [colors.getX(index), colors.getY(index), colors.getZ(index)];
    const sum = paint.map((value) => value * (options.lampsLit ? 0.03 : 0.6));
    for (const { light, segments } of options.lampsLit ? lines : []) {
      let nearest = Infinity;
      for (const [[ax, ay, az], [bx, by, bz]] of segments) {
        const [dx, dy, dz] = [bx - ax, by - ay, bz - az];
        const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz || 1)));
        nearest = Math.min(nearest, (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2 + (z - az - t * dz) ** 2);
      }
      const near = (spread * spread) / (spread * spread + nearest);
      light.forEach((value, channel) => {
        // 漆再暗也會被近處的管子照亮一點。
        sum[channel] = (sum[channel] ?? 0) + value * near * (0.012 + 0.2 * (paint[channel] ?? 0));
      });
    }
    colors.setXYZ(index, sum[0] ?? 0, sum[1] ?? 0, sum[2] ?? 0);
  }
  parts.inside.push(plain(geometry));
}

/** 切成小格的一片板子，朝 +Z；cell 大約多大一格。 */
export const board = (x0: number, x1: number, y0: number, y1: number, z: number, color: number, cell: number): BufferGeometry =>
  tinted(new PlaneGeometry(x1 - x0, y1 - y0, Math.max(1, Math.round((x1 - x0) / cell)), Math.max(1, Math.round((y1 - y0) / cell))).translate((x0 + x1) / 2, (y0 + y1) / 2, z), color);

/** 平面上的一片，從中心往外一圈一圈切開，管子的光暈才有深淺；輪廓（逆時針）的每一點都要從中心看得到。 */
export function ringed(outline: readonly Spot[], [cx, cy]: Spot, z: number, color: number, scales: readonly number[]): BufferGeometry {
  const at = ([x, y]: Spot, scale: number): Vector3 => new Vector3(cx + (x - cx) * scale, cy + (y - cy) * scale, z);
  const faces = outline.flatMap((spot, index) => {
    const next = outline[(index + 1) % outline.length] ?? spot;
    return scales.map((scale, ring) => {
      const inner = scales[ring + 1];
      return inner === undefined ? [at(spot, 0), at(spot, scale), at(next, scale)] : [at(spot, inner), at(spot, scale), at(next, scale), at(next, inner)];
    });
  });
  return polygons(faces, color);
}

/** 牆上伸出來照招牌的彎頸燈：細管、鐵罩、往下發亮的圓面。 */
export function neckLamp({ parts, options, low }: Shop, x: number, y: number, out: number, radius: number, color: number): void {
  const sides = low ? 6 : 10;
  const top = y + radius * 0.8;
  const arm: Point[] = low
    ? [[x, top + 0.2, 0], [x, top + 0.6, out * 0.7], [x, top - 0.05, out]]
    : [[x, top - 0.1, 0], [x, top + 0.5, out * 0.35], [x, top + 0.7, out * 0.75], [x, top + 0.5, out], [x, top - 0.05, out]];
  const cone = low ? [[radius, 0], [radius * 0.2, radius * 0.85]] : [[radius, 0], [radius * 0.72, radius * 0.4], [radius * 0.2, radius * 0.85]];
  parts.trim.push(
    pipe(arm, 0.06, color, low ? 3 : 5, 'open'),
    tinted(new LatheGeometry(cone.map(([r = 0, up = 0]) => new Vector2(r, up)), sides).translate(x, y, out), color),
  );
  const face = glowing(new CircleGeometry(radius * 0.96, sides).rotateX(Math.PI / 2).translate(x, y + 0.03, out), options.lampsLit ? [1.7, 1.2, 0.62] : [0.35, 0.32, 0.26]);
  face.getAttribute('color').setXYZ(0, ...((options.lampsLit ? [6, 4.4, 2.3] : [0.5, 0.46, 0.38]) as [number, number, number]));
  parts.inside.push(face);
}

/** 與街垂直的雙面招牌：同一面朝西、朝東各做一次。每一面朝 +Z 做，x = 0 對到 z；outward 是哪一邊離牆比較遠。 */
export function bothSides(shop: Shop, x: number, z: number, thick: number, build: (face: Shop, outward: 1 | -1) => void): void {
  for (const [turn, side] of [[WEST, -1], [EAST, 1]] as const) {
    place(shop.parts, turn, x + (side * thick) / 2, z, (parts) => {
      build({ ...shop, parts }, side < 0 ? 1 : -1);
    });
  }
}

/** 朝 +Z 做好的一面，轉到平面上從 (ax, az) 到 (bx, bz) 的那一段（從外面看由左到右）；x = 0 是中點。 */
export function facet(shop: Shop, [ax, az]: Spot, [bx, bz]: Spot, build: (face: Shop, width: number) => void): void {
  place(shop.parts, -Math.atan2(bz - az, bx - ax), (ax + bx) / 2, (az + bz) / 2, (parts) => {
    build({ ...shop, parts }, Math.hypot(bx - ax, bz - az));
  });
}

// ── 店裡 ─────────────────────────────────────────────────────────────────

/** 一間店：solid 由 lamps 照亮，lights 自己發光。 */
export interface Interior {
  readonly solid: BufferGeometry[];
  readonly lights: BufferGeometry[];
  /** 發光的東西開燈時是 1，白天暗一些。 */
  readonly power: number;
}
export const createInterior = ({ options }: Shop): Interior => ({ solid: [], lights: [], power: options.lampsLit ? 1 : 0.4 });

/** 低畫質沒有高畫質最後的調色，鮮豔的紅會偏紫、綠會偏藍：越鮮豔的，藍色拿掉越多。灰白的不動。 */
function correctHue(geometry: BufferGeometry): void {
  const colors = geometry.getAttribute('color');
  for (let index = 0; index < colors.count; index += 1) {
    const [red, green, blue] = [colors.getX(index), colors.getY(index), colors.getZ(index)];
    const vivid = (1 - Math.min(red, green) / Math.max(red, green, 0.001)) ** 2;
    colors.setXYZ(index, red, green + 0.07 * vivid * Math.max(0, red - green), blue * (1 - 0.65 * vivid));
  }
}

/** 打上燈，放進這一棟。 */
export function lightUp({ parts, options, low }: Shop, { solid: pieces, lights }: Interior, lamps: readonly Lamp[], power: number): void {
  const rooms = lit(pieces, options.lampsLit ? power : power * 0.45, lamps);
  if (low) {
    rooms.forEach(correctHue);
  }
  parts.inside.push(...rooms, ...lights);
}

const plane = (wide: number, high: number, columns: number, rows: number, color: number): BufferGeometry => plain(tinted(new PlaneGeometry(wide, high, columns, rows), color));

/** 切成小格的地板與天花板，燈光的漸層才畫得出來。 */
export const floorOf = (x0: number, x1: number, z0: number, z1: number, y: number, color: number, columns: number, rows: number): BufferGeometry =>
  plane(x1 - x0, z1 - z0, columns, rows, color).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2);
export const ceilingOf = (x0: number, x1: number, z0: number, z1: number, y: number, color: number, columns: number, rows: number): BufferGeometry =>
  plane(x1 - x0, z1 - z0, columns, rows, color).rotateX(Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2);
/** 店裡左右兩側的牆；towards 是牆面朝哪一邊（−1 朝西）。 */
export const sideOf = (x: number, z0: number, z1: number, y0: number, y1: number, towards: 1 | -1, color: number, columns: number, rows: number): BufferGeometry =>
  plane(z1 - z0, y1 - y0, columns, rows, color).rotateY((towards * Math.PI) / 2).translate(x, (y0 + y1) / 2, (z0 + z1) / 2);

/** 打褶的布幕，朝 +Z：一折往前、一折往後，沒有縫；往前的亮、凹進去的暗。 */
export function pleats(x0: number, x1: number, y0: number, y1: number, z: number, count: number, color: number, deep = 0.24): BufferGeometry {
  const at = (index: number, y: number): Vector3 => new Vector3(x0 + ((x1 - x0) * index) / count, y, z + deep * (index % 2));
  const folds = Array.from({ length: count }, (_, index) => index);
  return plain(
    polygons(
      folds.map((index) => [at(index, y0), at(index + 1, y0), at(index + 1, y1), at(index, y1)]),
      folds.map((index) => shade(color, (index % 2 === 0 ? 1.1 : 0.55) * (0.92 + 0.14 * Math.sin(index * 2.3)))),
    ),
  );
}

/** 朝 +Z 做好的東西掛到朝西（−1）或朝東（1）的牆上：原本的 x 變成 z。 */
export const onSide = (pieces: readonly BufferGeometry[], x: number, z: number, towards: 1 | -1): BufferGeometry[] =>
  pieces.map((piece) => piece.rotateY((towards * Math.PI) / 2).translate(x, 0, z));
