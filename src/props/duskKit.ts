// 2-4 黃昏坡街兩側的房子（duskHomes.ts）共用的零件：亮著燈或暗著的窗、凸窗、簷口、車庫口、門口的石階、鐵梯與外殼。
// 單位是英尺；座標與 storefrontKit.ts 相同（正面 z = 0、朝 +Z，x 往看的人的右手邊，y = 0 是 x = 0 那裡的人行道）。
// 街是斜的，房子是直的：人行道在 x 那裡多高一律問 sill(x)；樓板、窗台、簷口與屋頂都是水平的。
import { Box3, Color, Vector3, type BufferAttribute, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import type { AlleyParts } from './alleyKit';
import { tinge } from './backyardHouses';
import { dim, glowSheet } from './cinemaKit';
import { platform, railing, rungs, stair } from './fireEscape';
import { glowing, pick, plain, type Rgb } from './interiorKit';
import { bracket, molding, reveals, roofing } from './northKit';
import { bar, block, lerp, only, polygons, shade, type Point } from './partShapes';
import { crate, place, post, quad, rail, sash, slab, spread, thin, type Spot } from './plazaStores';
import { addParts, createParts, disc, panel, shell, stain, tube, wall, type BuildingBlock, type BuildingOptions, type Opening, type Parts, type Shell } from './storefrontKit';

/** 蓋一棟房子要用到的東西：零件往哪裡放、牆腳的人行道在 x 那裡多高、畫質與有沒有開燈。 */
export interface Street extends BuildingOptions {
  readonly parts: Parts;
  readonly sill: (x: number) => number;
}

/** 房子往後多深。 */
export const BACK = -46;

/** 一塊地：左右兩面側牆、牆腳（門前最低的人行道再往下一點）與屋頂的頂。 */
export interface Lot {
  readonly x0: number;
  readonly x1: number;
  readonly foot: number;
  readonly top: number;
}

/** @param height 屋頂比這塊地中間的人行道高多少 */
export const lotOn = ({ sill }: Street, x0: number, x1: number, height: number): Lot => ({ x0, x1, foot: under(sill, x0, x1), top: sill((x0 + x1) / 2) + height });

/** x0 到 x1 之間最低的人行道，再往下一點。 */
export const under = (sill: Street['sill'], x0: number, x1: number): number => Math.min(sill(x0), sill(x1)) - 0.15;

/** 擋鏡頭的方塊：一塊地一個，從牆腳到屋頂。 */
export const blockOf = ({ x0, x1, foot, top }: Lot): BuildingBlock => ({ x0, x1, front: 0, back: BACK, base: foot, top });

/** 在平面圖上 from → to 的那一段牆上蓋東西：build 裡的 x 從 0 到那一段的長，牆面在 z = 0。 */
export function along(street: Street, from: Spot, to: Spot, build: (side: Street, length: number) => void): void {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const side = { ...street, parts: createParts(), sill: (x: number) => street.sill(lerp(from[0], to[0], x / length)) };
  build(side, length);
  place(street.parts, side.parts, from, to);
}

/** 套件裡站在 y = 0 的東西（門、水龍頭、盆栽…）：做好再抬到 y。 */
export function raised(parts: Parts, y: number, build: (local: Parts) => void): void {
  const local = createParts();
  build(local);
  addParts(parts, local, (piece) => piece.translate(0, y, 0));
}

/** 為平地做的桌椅、盆栽擺到斜的人行道上：每一塊照自己中間的 x 落到那裡的高度。 */
export function settled({ parts, sill }: Street, build: (local: Parts) => void): void {
  const local = createParts();
  build(local);
  addParts(parts, local, (piece) => piece.translate(0, sill(new Box3().setFromBufferAttribute(piece.getAttribute('position') as BufferAttribute).getCenter(new Vector3()).x), 0));
}

// ── 窗 ───────────────────────────────────────────────────────────────────

/** 窗後的一間房：開著的燈（沒開是 undefined）、窗簾的布、捲簾放下來多少（0–1）。 */
export interface Home {
  readonly light: Rgb | undefined;
  readonly curtain: number;
  readonly blind: number;
}

/** 窗框：上下推拉的木窗、分成小格的鋼窗、中間一大片兩旁窄窄的觀景窗。 */
export interface Glazing {
  readonly frame: number;
  readonly kind: 'hung' | 'steel' | 'picture';
}

/** 家裡的燈：鎢絲的琥珀色、暖白、玫瑰色的燈罩、只留一盞小燈。low 沒有泛光，太亮只會變成白的，用的時候調暗（homeLight）。 */
const LAMPS: readonly Rgb[] = [[3.6, 1.35, 0.2], [3.2, 1.45, 0.34], [3.3, 1.05, 0.24], [2.3, 0.82, 0.12]];
const CURTAINS = [0xd9ccb0, 0xe6dfd0, 0xb98a5c, 0x93a08c, 0xa8604a, 0xc9b27a, 0x8c7f98] as const;
/** 沒開燈的房間：只有窗外的天光。 */
const GLOOM: Rgb = [0.17, 0.145, 0.15];
const ROOM_DEEP = 1.7;

/** 這扇窗後面的光：開著的燈，或窗外的天光。 */
export const homeLight = ({ detail, lampsLit }: Street, { light }: Pick<Home, 'light'>): Rgb => (lampsLit && light !== undefined ? dim(light, detail === 'low' ? 0.62 : 1) : GLOOM);

/** 隨手挑一間房；lit 是開著燈的機率。 */
export const homeOf = (rng: Rng, lit = 0.36): Home => {
  const on = rng() < lit;
  return { light: on ? pick(rng, LAMPS, GLOOM) : undefined, curtain: pick(rng, CURTAINS, 0xd9ccb0), blind: rng() < 0.45 ? 0.18 + 0.4 * rng() : 0 };
};

/** 窗台上的東西：幾塊凸的剪影，寬高以英尺計，底在窗台。 */
const THINGS: readonly (readonly (readonly [color: number, outline: readonly Spot[]])[])[] = [
  // 盆栽
  [
    [0x8a4a32, [[-0.24, 0], [0.24, 0], [0.32, 0.5], [-0.32, 0.5]]],
    [0x4a6b3a, [[-0.06, 0.45], [0.02, 0.45], [-0.42, 1.5], [-0.62, 1.2]]],
    [0x557a42, [[-0.04, 0.45], [0.06, 0.45], [0.16, 1.85], [-0.1, 1.8]]],
    [0x43623a, [[0, 0.45], [0.08, 0.45], [0.66, 1.15], [0.44, 1.45]]],
  ],
  // 坐著的貓
  [
    [0x2c2522, [[-0.34, 0], [0.34, 0], [0.3, 0.5], [0.14, 0.95], [-0.14, 0.95], [-0.32, 0.5]]],
    [0x2c2522, [[-0.21, 0.9], [0.21, 0.9], [0.24, 1.18], [0.12, 1.34], [-0.12, 1.34], [-0.24, 1.18]]],
    [0x2c2522, [[-0.23, 1.2], [-0.08, 1.32], [-0.2, 1.54]]],
    [0x2c2522, [[0.08, 1.32], [0.23, 1.2], [0.2, 1.54]]],
  ],
  // 花瓶
  [
    [0x5f7f8c, [[-0.16, 0], [0.16, 0], [0.24, 0.35], [0.12, 0.72], [-0.12, 0.72], [-0.24, 0.35]]],
    [0x4a6b3a, [[-0.03, 0.7], [0.03, 0.7], [0.03, 1.25], [-0.03, 1.25]]],
    [0xc25b4a, [[-0.3, 1.1], [0, 1.02], [0.3, 1.14], [0.24, 1.5], [-0.1, 1.58], [-0.34, 1.4]]],
  ],
];

/** 玻璃後面的房間：亮的靠近檯燈那一帶最亮，暗的只看得到窗簾；深 1.7 ft 的盒子，斜著看進去也不會穿幫。 */
function room(street: Street, opening: Opening, z: number, { light, curtain, blind }: Home, rng: Rng): void {
  const { parts, detail, lampsLit } = street;
  const [x0, x1, y0, y1] = opening;
  const [wide, tall, low] = [x1 - x0, y1 - y0, detail === 'low'];
  const lit = lampsLit && light !== undefined;
  const glow = homeLight(street, { light });
  const [lampU, lampY] = [0.2 + 0.6 * rng(), y0 + Math.min(1.9, tall * 0.38) + 0.5 * rng()];
  const lampX = x0 + lampU * wide;
  const near = (x: number, y: number): number => (lit ? 0.24 + 0.86 * Math.exp(-((x - lampX) ** 2 + 0.7 * (y - lampY - 0.5) ** 2) / 4.5) : 0.75);
  const cells = low ? 2 : 4;
  parts.inside.push(
    glowSheet(x0, x1, y0, y1, z - ROOM_DEEP, cells, cells, (u, v) => dim(glow, near(x0 + u * wide, y0 + v * tall))),
    plain(tinge(reveals(opening, z, ROOM_DEEP, 0xffffff), (x, y) => dim(glow, near(x, y) * 0.62))),
  );
  // 窗簾：兩旁各一片，折子一深一淺；燈光從後面透過來。
  const folds = low ? 2 : 4;
  const width = wide * (0.17 + 0.12 * rng());
  const strips = [x0, x1 - width].flatMap((left) => spread(left, left + width, folds).slice(0, -1));
  const cloth = polygons(strips.map((x) => quad(x, x + width / folds, y0, y1, z - 0.42)), strips.map((_, index) => shade(curtain, index % 2 === 0 ? 1 : 0.7)));
  parts.inside.push(plain(tinge(cloth, (x, y) => dim(glow, lit ? 0.2 + 0.5 * near(x, y) : 1.15))));
  if (blind > 0) {
    parts.inside.push(plain(tinge(panel(x0, x1, y1 - blind * tall, y1, z - 0.3, 0xe2d6ba), (x, y) => dim(glow, lit ? 0.3 + 0.55 * near(x, y) : 1.3))));
  }
  if (light !== undefined) {
    const at = (dx: number, dy: number): Vector3 => new Vector3(lampX + dx, lampY + dy, z - 1.2);
    parts.inside.push(
      glowing(polygons([[at(-0.46, 0), at(0.46, 0), at(0.28, 0.66), at(-0.28, 0.66)]], 0xffffff), dim(glow, lit ? 1.55 : 1.5)),
      glowing(polygons([quad(lampX - 0.06, lampX + 0.06, y0, lampY, z - 1.22)], 0xffffff), dim(glow, 0.12)),
    );
  } else if (wide > 1.9 && rng() < 0.5) {
    // 低細節不畫，亂數照抽：兩種細節亮著的窗才會是同一批。
    const [x, thing] = [x0 + wide * (0.36 + 0.28 * rng()), pick(rng, THINGS, [])];
    if (!low) {
      parts.inside.push(plain(tinge(polygons(thing.map(([, outline]) => outline.map(([u, v]) => new Vector3(x + u, y0 + 0.08 + v, z - 0.24))), thing.map(([color]) => color)), () => dim(GLOOM, 1.9))));
    }
  }
}

/** 一扇窗：窗框、玻璃與後面的房間。z 是玻璃的位置；開口要先在牆上挖好，牆厚做到玻璃後面 0.1 ft。 */
export function homeWindow(street: Street, opening: Opening, z: number, { frame, kind }: Glazing, home: Home, rng: Rng): void {
  const { parts, detail } = street;
  const [x0, x1, y0, y1] = opening;
  const inner = z - 0.1;
  if (kind === 'hung') {
    const middle = lerp(y0, y1, 0.52);
    sash(parts, z, [x0 + 0.07, x1 - 0.07], [middle, y1 - 0.07], frame, 0.17, 0.16, detail);
    sash(parts, inner, [x0 + 0.07, x1 - 0.07], [y0 + 0.07, middle + 0.05], frame, 0.17, 0.16, detail);
  } else if (kind === 'steel') {
    const [columns, rows] = [Math.max(2, Math.round((x1 - x0) / 1.55)), Math.max(2, Math.round((y1 - y0) / 1.5))];
    sash(parts, z, spread(x0 + 0.05, x1 - 0.05, columns), spread(y0 + 0.05, y1 - 0.05, rows), frame, 0.1, 0.14, detail);
  } else {
    const flank = (x1 - x0) * 0.21;
    sash(parts, z, [x0 + 0.08, x0 + flank, x1 - flank, x1 - 0.08], [y0 + 0.08, y1 - 0.08], frame, 0.2, 0.2, detail);
  }
  room(street, opening, inner, home, rng);
}

/** 木造的窗套：兩側的板子、窗頭的橫板與小簷、突出來的窗台。 */
export function casing(parts: Parts, [x0, x1, y0, y1]: Opening, color: number, detail: Street['detail'], side = 0.4): void {
  const [left, right] = [x0 - side - 0.14, x1 + side + 0.14];
  parts.trim.push(
    thin(detail, post, x0 - side, x0, y0, y1, 0, 0.14, color),
    thin(detail, post, x1, x1 + side, y0, y1, 0, 0.14, color),
    thin(detail, rail, x0 - side, x1 + side, y1, y1 + 0.55, 0, 0.18, color),
    slab(left, right, y1 + 0.55, y1 + 0.74, 0, 0.44, shade(color, 1.04)),
    slab(left, right, y0 - 0.26, y0 + 0.03, -0.2, 0.36, shade(color, 1.04)),
  );
}

/** 磚牆或石牆的窗：石頭窗台、上面一道石楣與中間的拱心石。 */
export function lintel(parts: Parts, [x0, x1, y0, y1]: Opening, color: number, detail: Street['detail']): void {
  const middle = (x0 + x1) / 2;
  parts.stone.push(
    slab(x0 - 0.3, x1 + 0.3, y0 - 0.4, y0 + 0.03, -0.3, 0.26, color),
    thin(detail, slab, x0 - 0.42, x1 + 0.42, y1, y1 + 0.82, 0, 0.1, color),
    thin(detail, slab, middle - 0.3, middle + 0.3, y1 - 0.06, y1 + 1.02, 0, 0.24, shade(color, 1.05)),
  );
}

/** 開口左右兩側的牆厚；拱的頂是 archHead。 */
export const jambs = ([x0, x1, y0, y1]: Opening, deep: number, color: number): BufferGeometry[] => [
  only(block(x0 - 0.1, x0, y0, y1, -deep, 0, color), 'right'),
  only(block(x1, x1 + 0.1, y0, y1, -deep, 0, color), 'left'),
];

/** 方的開口上半修成圓拱：兩邊補平的牆與彎的內側。spring 是拱腳，head 是開口的頂。 */
export function archHead([x0, x1]: Spot, spring: number, head: number, z: number, deep: number, color: number, detail: Street['detail']): BufferGeometry {
  const [half, rise] = [(x1 - x0) / 2, head - 0.06 - spring];
  const points = spread(Math.PI, 0, detail === 'low' ? 6 : 12).map((angle): Spot => [x0 + half + half * Math.cos(angle), spring + rise * Math.sin(angle)]);
  const at = ([x, y]: Spot, back = 0): Vector3 => new Vector3(x, y, z - back);
  return polygons(
    points.slice(1).flatMap((to, index) => {
      const from = points[index] ?? to;
      return [
        [at(from), at(to), at([to[0], head]), at([from[0], head])],
        [at(from, deep), at(to, deep), at(to), at(from)],
      ];
    }),
    color,
  );
}

/** 拱圈：一塊一塊的拱石，深淺略有不同，中間那一塊大一點。 */
export function voussoirs([x0, x1]: Spot, spring: number, rise: number, wide: number, z: number, color: number, count: number): BufferGeometry {
  const half = (x1 - x0) / 2;
  const at = (angle: number, out: number, front: number): Vector3 =>
    new Vector3(x0 + half + (half + out) * Math.cos(angle), spring + (rise + out) * Math.sin(angle), z + front);
  const angles = spread(Math.PI, 0, count);
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  angles.slice(1).forEach((to, index) => {
    const [from, key] = [angles[index] ?? to, index === (count - 1) / 2];
    const [out, front] = key ? [wide + 0.3, 0.2] : [wide, 0.12];
    faces.push([at(from, 0, front), at(to, 0, front), at(to, out, front), at(from, out, front)], [at(from, out, front), at(to, out, front), at(to, out, 0), at(from, out, 0)], [at(from, 0, 0), at(to, 0, 0), at(to, 0, front), at(from, 0, front)]);
    colors.push(shade(color, index % 2 === 0 ? 1 : 0.92), shade(color, 1.04), shade(color, 0.8));
  });
  return polygons(faces, colors);
}

/** 灰泥牆上的圓拱窗：窗、開口的牆厚、一圈拱石與窗台。z 是玻璃離牆面多深。 */
export function archWindow(street: Street, opening: Opening, z: number, { glazing, body, trim }: { readonly glazing: Glazing; readonly body: number; readonly trim: number }, home: Home, rng: Rng): void {
  const { parts, detail } = street;
  const [a, b, c, d] = opening;
  const spring = d - (b - a) / 2;
  homeWindow(street, opening, -z, glazing, home, rng);
  parts.stucco.push(archHead([a, b], spring, d, 0, z + 0.1, body, detail), ...jambs([a, b, c, spring], z + 0.1, body));
  parts.stone.push(voussoirs([a, b], spring, d - 0.06 - spring, 0.42, 0, trim, detail === 'low' ? 5 : 11), slab(a - 0.3, b + 0.3, c - 0.34, c + 0.03, -z - 0.1, 0.3, trim));
}

/** 牆腳的小窗：玻璃退在牆裡，外面一排鐵條。 */
export function barredWindow(street: Street, opening: Opening, glazing: Glazing, home: Home, rng: Rng): void {
  homeWindow(street, opening, -0.4, glazing, home, rng);
  const [a, b, c, d] = opening;
  street.parts.metal.push(...spread(a, b, street.detail === 'low' ? 4 : 7).slice(1, -1).map((x) => post(x - 0.04, x + 0.04, c, d, -0.2, -0.12, 0x2b2826)));
}

// ── 牆腳、門口與車庫 ─────────────────────────────────────────────────────

/** 一皮一皮的石塊，從上緣 y1 往下對齊、錯縫，每塊深淺不同；開口的上下緣要落在皮縫上（courseLine）。 */
export function masonry([x0, x1, y0, y1]: Opening, z: number, color: number, openings: readonly Opening[], [long, tall]: Spot, rng: Rng): BufferGeometry[] {
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  for (let course = 0; y1 - course * tall > y0 + 0.02; course += 1) {
    const [low, high] = [Math.max(y0, y1 - (course + 1) * tall), y1 - course * tall];
    const holes = openings.filter(([, , c, d]) => d > low + 0.05 && c < high - 0.05).sort((a, b) => a[0] - b[0]);
    const stops = [x0, ...holes.flatMap(([a, b]) => [a, b]), x1];
    for (let index = 0; index + 1 < stops.length; index += 2) {
      const [from, to] = [stops[index] ?? x0, stops[index + 1] ?? x1];
      const first = Math.floor((from - x0) / long - (course % 2) / 2);
      for (let x = x0 + (first + (course % 2) / 2) * long; x < to - 0.1; x += long) {
        const [left, right] = [Math.max(x, from), Math.min(x + long, to)];
        if (right - left > 0.1) {
          faces.push(quad(left + 0.025, right - 0.025, low + 0.025, high - 0.025, z));
          colors.push(shade(color, 0.9 + 0.17 * rng()));
        }
      }
    }
  }
  return [wall([x0, x1, y0, y1], z - 0.05, shade(color, 0.5), openings, 0.02), polygons(faces, colors)];
}

/** 從 top 往下數，離 y 最近的皮縫。 */
export const courseLine = (top: number, tall: number, y: number): number => top - Math.round((top - y) / tall) * tall;

/** 門口的開口：門檻是水平的，不低於門前最高的人行道；底在最低的人行道底下。 */
export interface Doorway {
  readonly x0: number;
  readonly x1: number;
  readonly bottom: number;
  readonly level: number;
  readonly head: number;
}

/** @param step 門檻比門前最高的人行道再高多少 */
export const doorwayAt = ({ sill }: Street, x0: number, x1: number, high: number, step = 0.12): Doorway => {
  const level = Math.max(sill(x0), sill(x1)) + step;
  return { x0, x1, bottom: under(sill, x0, x1), level, head: level + high };
};

export const holeOf = ({ x0, x1, bottom, head }: Doorway): Opening => [x0, x1, bottom, head];

/** 門前的石階：每一階都水平，從最低的人行道做上來；往上坡的那一頭自己埋進坡裡。deep 是門檻往裡多深；門廊（porch）自己鋪地，不用給。回傳上到門檻要幾階。 */
export function steps({ parts, sill, detail }: Street, { x0, x1, bottom, level }: Doorway, front: number, color: number, deep = 0): number {
  const low = Math.min(sill(x0), sill(x1));
  const count = Math.max(0, Math.ceil((level - low) / 0.62) - 1);
  const riser = (level - low) / (count + 1);
  parts.stone.push(panel(x0, x1, bottom, level + 0.02, front, shade(color, 0.86)));
  if (deep > 0) {
    parts.stone.push(only(block(x0, x1, bottom, level + 0.02, front - deep, front, color), 'up', 'left', 'right'));
  }
  for (let step = 1; step <= count; step += 1) {
    const [near, y] = [front + step, level - step * riser];
    parts.stone.push(crate(x0, x1, bottom + 0.05, y, near - 1, near, shade(color, step % 2 === 0 ? 0.95 : 1.02)));
    if (detail === 'high') {
      parts.stone.push(rail(x0, x1, y - 0.1, y + 0.01, near - 0.02, near + 0.07, shade(color, 1.08)));
    }
  }
  return count + 1;
}

/** 門口那一圈牆有多厚，照的是外面的光；再往裡才是門口裡的燈。 */
export const JAMB = 0.5;
/** 門口裡面往上的一階多高、多深。 */
const [INNER_RISER, INNER_TREAD] = [0.6, 0.95];

/** 門口裡面的牆、牆裙與地面的顏色。 */
export interface Finish {
  readonly walls: number;
  readonly dado: number;
  readonly floor: number;
}

/**
 * 門口裡面：地面（可以往上走幾階）、兩側、天花板與後牆，照頂上那盞燈亮起來；牆的下半是牆裙，跟著樓梯往上。
 * @param spring 圓拱的門口：拱腳多高
 * @param handrail 牆上加一道扶手
 * @returns 最裡面那一段地面的高度
 */
export function porch({ parts, lampsLit, detail }: Street, { x0, x1, level, head }: Doorway, deep: number, { walls, dado, floor }: Finish, light: Rgb, { stairs = 0, spring, handrail = false }: { readonly stairs?: number; readonly spring?: number; readonly handrail?: boolean } = {}): number {
  const low = detail === 'low';
  const [middle, half, lamp] = [(x0 + x1) / 2, (x1 - x0) / 2, head - 1.8];
  /** 一片格子，每個角照離燈多遠上色；at 是 u、v（0–1）在哪裡，從看得到的那一面看是逆時針。 */
  const sheet = (at: (u: number, v: number) => Vector3, columns: number, rows: number, color: number): BufferGeometry => {
    const [us, vs] = [spread(0, 1, columns), spread(0, 1, rows)];
    const faces = us.slice(1).flatMap((u, column) =>
      vs.slice(1).map((v, row) => {
        const [left, bottom] = [us[column] ?? 0, vs[row] ?? 0];
        return [at(left, bottom), at(u, bottom), at(u, v), at(left, v)];
      }),
    );
    const { r, g, b } = new Color(color);
    const [red, green, blue] = lampsLit ? light : [0.3, 0.27, 0.28];
    return plain(
      tinge(polygons(faces, 0xffffff), (x, y, z) => {
        const fall = lampsLit ? 0.2 + 0.85 * Math.exp(-((x - middle) ** 2 + 0.45 * (y - lamp) ** 2 + 0.6 * (z + 1.6) ** 2) / 10) : 1;
        return [r * red * fall, g * green * fall, b * blue * fall];
      }),
    );
  };
  const back = (t: number): number => lerp(-JAMB, -deep, t);
  const rim = (t: number): number => level + 3 + stairs * INNER_RISER * t;
  /** 一面牆：牆裙與上面的灰泥；top 是牆的頂，rise 是牆裙的上緣。 */
  const side = (at: (u: number, y: number) => Vector3, rise: (u: number) => number, top: number): BufferGeometry[] => [
    sheet((u, v) => at(u, lerp(level, rise(u), v)), low ? 1 : 4, low ? 1 : 2, dado),
    sheet((u, v) => at(u, lerp(rise(u), top, v)), low ? 1 : 4, low ? 1 : 4, walls),
  ];
  const ceiling = (u: number, v: number): Vector3 => {
    const angle = Math.PI * (1 - u);
    return spring === undefined ? new Vector3(lerp(x0, x1, u), head, back(1 - v)) : new Vector3(middle + half * Math.cos(angle), spring + (head - 0.06 - spring) * Math.sin(angle), back(1 - v));
  };
  parts.inside.push(
    ...side((u, y) => new Vector3(x0, y, back(u)), rim, spring ?? head),
    ...side((u, y) => new Vector3(x1, y, back(1 - u)), (u) => rim(1 - u), spring ?? head),
    ...side((u, y) => new Vector3(lerp(x0, x1, u), y, -deep), () => rim(1), head),
    sheet(ceiling, spring === undefined ? (low ? 1 : 4) : low ? 6 : 12, low ? 1 : 3, walls),
    ...Array.from({ length: stairs + 1 }, (_, step): BufferGeometry[] => {
      const [y, near, far] = [level + 0.02 + step * INNER_RISER, step === 0 ? 0 : -0.7 - (step - 1) * INNER_TREAD, step === stairs ? -deep : -0.7 - step * INNER_TREAD];
      const columns = low ? 1 : 3;
      const tread = sheet((u, v) => new Vector3(lerp(x0, x1, u), y, lerp(near, far, v)), columns, 1, floor);
      return step === 0 ? [tread] : [tread, sheet((u, v) => new Vector3(lerp(x0, x1, u), y - INNER_RISER * (1 - v), near), columns, 1, shade(floor, 0.62))];
    }).flat(),
  );
  const landing = level + stairs * INNER_RISER;
  if (handrail) {
    // 右邊的牆上一道鐵扶手：離階鼻 2.9 ft，到頂之後再往前平伸 1 ft。
    const [x, far, iron] = [x1 - 0.24, -0.7 - (stairs - 1) * INNER_TREAD, 0x2a2622];
    const points = [-0.35, far, far - 1].map((z): Point => [x, landing + 2.9 - Math.max(0, z - far) * (INNER_RISER / INNER_TREAD), z]);
    parts.metal.push(
      ...points.slice(1).map((to, index) => bar(points[index] ?? to, to, 0.13, iron)),
      ...points.slice(1).map(([, y, z]) => only(block(x, x1, y - 0.18, y - 0.06, z + 0.1, z + 0.18, iron), 'front', 'down', 'up')),
    );
  }
  return landing;
}

/** 天花板吊下來的燈籠：鍊子、鐵框與亮的燈身。 */
export function hangingLantern({ parts, lampsLit, detail }: Street, x: number, y: number, z: number, ceiling: number, size = 0.34): void {
  const sides = detail === 'low' ? 4 : 6;
  const iron = 0x2a2622;
  parts.metal.push(
    thin(detail, post, x - 0.025, x + 0.025, y + size * 3.1, ceiling, z - 0.02, z + 0.02, iron),
    tube(size * 0.25, size * 1.2, size * 0.8, x, y + size * 2.4, z, iron, sides),
    tube(size * 1.05, size * 0.5, size * 0.4, x, y - size * 0.35, z, iron, sides),
  );
  parts.inside.push(glowing(tube(size, size * 0.86, size * 2.4, x, y, z, 0xffffff, sides), lampsLit ? [3.4, 2.4, 1.2] : [0.7, 0.62, 0.46]), glowing(disc(size * 0.9, x, y + size * 2.38, z, 0xffffff, sides), [0.3, 0.24, 0.16]));
}

/** 車庫口：正對車庫坡道，10 ft 的坡道中間開 8.8 ft。 */
export const garageAt = ({ sill }: Street, west: number, high: number): Doorway => {
  const [x0, x1, level] = [west + 0.6, west + 9.4, sill(west + 5)];
  return { x0, x1, bottom: under(sill, x0, x1), level, head: level + high };
};

export interface GarageDoor {
  readonly paint: number;
  readonly jamb: number;
  /** 一格一格的嵌板、直的木板、橫的線條。 */
  readonly kind: 'panels' | 'boards' | 'lines';
}

/** 退在牆裡的車庫：門檻是水平的，從斜的人行道到門檻是一片扭過來的水泥坡。 */
export function garage(street: Street, door: Doorway, { paint, jamb, kind }: GarageDoor): void {
  const { parts, sill, detail } = street;
  const { x0, x1, level, head } = door;
  const [deep, low] = [2.6, detail === 'low'];
  const at = (x: number, t: number): Vector3 => new Vector3(x, lerp(sill(x), level + 0.05, t), -deep * t);
  const [xs, ts] = [spread(x0, x1, low ? 3 : 6), low ? [0, 1] : [0, 0.5, 1]];
  const apron = xs.slice(1).flatMap((right, column) =>
    ts.slice(1).map((far, row) => {
      const [left, near] = [xs[column] ?? right, ts[row] ?? far];
      return [at(left, near), at(right, near), at(right, far), at(left, far)];
    }),
  );
  parts.stone.push(polygons(apron, apron.map((_, index) => shade(0x9a948a, 0.94 + 0.05 * (index % 3)))), reveals(holeOf(door), 0, deep + 0.1, jamb));
  const z = -deep;
  const bottom = level + 0.1;
  parts.trim.push(panel(x0, x1, level - 0.12, bottom, z, 0x1c1a19), panel(x0, x1, bottom, head, z, shade(paint, kind === 'panels' ? 0.82 : 0.66)));
  const rows = spread(bottom, head, 4);
  if (kind === 'boards') {
    const boards = spread(x0, x1, low ? 7 : 13);
    parts.trim.push(...boards.slice(1).map((right, index) => thin(detail, post, (boards[index] ?? right) + 0.03, right - 0.03, bottom, head, z, z + 0.08, shade(paint, 0.94 + 0.05 * (index % 3)))));
    parts.trim.push(...[0.12, 0.5, 0.86].map((t) => rail(x0, x1, lerp(bottom, head, t), lerp(bottom, head, t) + 0.36, z + 0.08, z + 0.16, paint)));
  } else if (kind === 'lines') {
    const lines = spread(bottom, head, low ? 5 : 11);
    parts.trim.push(...lines.slice(1).map((high, index) => thin(detail, rail, x0, x1, (lines[index] ?? high) + 0.04, high - 0.04, z, z + 0.09, shade(paint, 0.96 + 0.04 * (index % 2)))));
  } else {
    const columns = spread(x0, x1, 4);
    for (const [row, y] of rows.slice(0, -1).entries()) {
      for (const [column, left] of columns.slice(0, -1).entries()) {
        const [right, high] = [columns[column + 1] ?? left, rows[row + 1] ?? y];
        if (row === 3) {
          // 最上面一排是玻璃。
          sash(parts, z + 0.06, [left + 0.2, right - 0.2], [y + 0.28, high - 0.3], paint, 0.1, 0.1, detail);
          parts.inside.push(glowing(panel(left + 0.15, right - 0.15, y + 0.2, high - 0.2, z + 0.02, 0xffffff), [0.09, 0.08, 0.08]));
        } else {
          parts.trim.push(thin(detail, slab, left + 0.2, right - 0.2, y + 0.18, high - 0.18, z, z + 0.09, paint));
        }
      }
    }
  }
  parts.metal.push(slab((x0 + x1) / 2 - 0.3, (x0 + x1) / 2 + 0.3, bottom + 2.6, bottom + 2.75, z + 0.08, z + 0.24, 0x8d8a80));
  parts.stains.push(stain((x0 + x1) / 2, x1 - x0, head, low ? 3 : 7, 1.6, z + 0.12, Math.round(x0 * 17) + 90));
}

// ── 凸窗與簷口 ───────────────────────────────────────────────────────────

export interface Bay {
  /** 平面圖：從左邊貼著牆的一點，到右邊貼著牆的一點。 */
  readonly plan: readonly Spot[];
  /** 每一面開幾扇窗。 */
  readonly windows: readonly number[];
  readonly skin: 'stucco' | 'trim';
  readonly color: number;
  readonly trim: number;
  readonly glazing: Glazing;
  /** 窗下不是鑲板，是三道橫線。 */
  readonly bands?: boolean;
  /** 底下的托座在牆上往下多長：正下方有車庫口就短一點，不能掛到洞口裡。 */
  readonly drop?: number;
}

/** 凸窗後面的牆要挖空：凸窗不深，亮著的房間會伸到牆面後頭。bottom、top 是凸窗最低的樓板與最高的天花板。 */
export const behind = (plan: readonly Spot[], bottom: number, top: number): Opening => [(plan[0]?.[0] ?? 0) + 0.2, (plan.at(-1)?.[0] ?? 0) - 0.2, bottom, top];

/** 三面的凸窗：每一層一圈窗，窗下是鑲板，窗台與窗頭各一道線腳；底下一圈一圈收回牆上。同一層是同一戶，燈一起亮。 */
export function bayWindow(street: Street, { plan, windows, skin, color, trim, glazing, bands = false, drop = 1.9 }: Bay, floors: readonly number[], storey: number, rng: Rng): void {
  const { parts, detail } = street;
  const [bottom = 0] = floors;
  // 收到離牆面一點點為止：收到底，方的凸窗側面會縮成一條線。
  const out = 0.94 * Math.max(...plan.map(([, z]) => z));
  const corbel = detail === 'low' ? [[1, 1], [0.45, 0.45], [0, 0.17], [0, 0]] : [[1, 1], [0.86, 0.82], [0.5, 0.53], [0.14, 0.33], [0.08, 0.33], [0, 0.19], [0, 0]];
  parts.trim.push(molding(plan, corbel.map(([back = 0, down = 0]): Spot => [-back * out, bottom - down * drop]), shade(trim, 0.94)));
  for (const floor of floors) {
    const home = homeOf(rng);
    const [low, high] = [floor + 2.55, floor + storey - 1.55];
    plan.slice(1).forEach((to, index) => {
      const count = windows[index] ?? 1;
      along(street, plan[index] ?? to, to, (side, length) => {
        const cells = spread(0.34, length - 0.34, count);
        // 相鄰兩面的房間在轉角疊在一起：每一面高低差一點點，地板與天花板才不會閃。
        const nudge = 0.012 * index;
        const openings = cells.slice(1).map((right, cell): Opening => [(cells[cell] ?? 0) + 0.16, right - 0.16, low + nudge, high - nudge]);
        side.parts[skin].push(wall([0, length, floor, floor + storey], 0, color, openings, 0.3));
        for (const opening of openings) {
          homeWindow(side, opening, -0.2, glazing, home, rng);
        }
        if (!bands) {
          side.parts.trim.push(
            ...[0, length - 0.3].map((x) => thin(detail, post, x, x + 0.3, floor, floor + storey, 0, 0.1, trim)),
            ...openings.map(([a, b]) => thin(detail, slab, a + 0.1, b - 0.1, floor + 0.72, low - 0.62, 0, 0.1, shade(trim, 0.95))),
          );
        }
      });
    });
    parts.trim.push(
      molding(plan, [[0, low - 0.4], [0.26, low - 0.26], [0.34, low - 0.24], [0.34, low - 0.08], [0, low]], trim),
      molding(plan, [[0, high + 0.12], [0.14, high + 0.14], [0.2, high + 0.42], [0.36, high + 0.5], [0.36, high + 0.62], [0, high + 0.7]], trim),
      ...(bands ? [0.5, 1, 1.5].map((y) => molding(plan, [[0, floor + y], [0.1, floor + y], [0.1, floor + y + 0.2], [0, floor + y + 0.2]], trim)) : []),
    );
  }
}

/** 沿著平面圖的每一段平均擺幾個一樣的小東西；build 在本地座標（牆面 z = 0）的 x 做一個。 */
export function repeat(street: Street, plan: readonly Spot[], pitch: number, build: (parts: Parts, x: number) => void): void {
  plan.slice(1).forEach((to, index) =>
    along(street, plan[index] ?? to, to, (side, length) => {
      const stops = spread(0, length, Math.max(1, Math.round(length / pitch)));
      stops.slice(1).forEach((right, at) => build(side.parts, (right + (stops[at] ?? right)) / 2));
    }),
  );
}

/** 停在牆邊的線腳：跟 molding 一樣，兩端再照剖面補起來，從旁邊看才不是空的。 */
export function ledge(path: readonly Spot[], profile: readonly Spot[], color: number | readonly number[]): BufferGeometry[] {
  const strips = profile.slice(1).flatMap((high, step): Spot[][] => {
    // 貼牆的地方留一點點寬，才不會有縮成一條線的面。
    const [[r0, y0], [r1, y1]] = [profile[step] ?? high, high];
    return y1 - y0 < 0.01 ? [] : [[[0, y0], [Math.max(0.01, r0), y0], [Math.max(0.01, r1), y1], [0, y1]]];
  });
  const cap = ([x, z]: Spot, next: Spot, side: 1 | -1): Vector3[][] => {
    const [dx, dz] = [side * (next[0] - x), side * (next[1] - z)];
    const long = Math.hypot(dx, dz);
    return strips.map((strip) => (side === 1 ? strip : [...strip].reverse()).map(([out, y]) => new Vector3(x - (dz * out) / long, y, z + (dx * out) / long)));
  };
  const [first = [0, 0], second = [0, 0]] = path;
  const [last = [0, 0], before = [0, 0]] = [...path].reverse();
  return [molding(path, profile, color), polygons([...cap(first, second, 1), ...cap(last, before, -1)], typeof color === 'number' ? color : (color[0] ?? 0xffffff))];
}

export interface Cornice {
  readonly color: number;
  /** 托座後面那一條飾帶。 */
  readonly frieze: number;
  readonly out: number;
  /** 托座的寬與間距。 */
  readonly wide: number;
  readonly pitch: number;
}

/** 木造或鐵皮的大簷口：一道額枋線腳、一排托座、挑出去的簷板；沿著正面走，繞過凸窗。top 是女兒牆的頂，簷板剛好蓋過它的壓頂。 */
export function cornice(street: Street, plan: readonly Spot[], top: number, { color, frieze, out, wide, pitch }: Cornice): void {
  street.parts.trim.push(
    ...ledge(plan, [[0, top - 3], [0.2, top - 2.94], [0.2, top - 2.66], [0.06, top - 2.6], [0.06, top - 1.1]], [color, color, color, frieze]),
    ...ledge(plan, [[0, top - 1.16], [out - 0.5, top - 1.16], [out - 0.5, top - 0.82], [out - 0.32, top - 0.76], [out - 0.08, top - 0.3], [out, top - 0.3], [out, top + 0.03], [-1.2, top + 0.03]], [shade(color, 0.86), color, color, color, color, shade(color, 1.04), shade(color, 0.92)]),
  );
  repeat(street, plan, street.detail === 'low' ? pitch * 1.9 : pitch, (parts, x) => {
    parts.trim.push(bracket(x - wide / 2, x + wide / 2, 0, [[0.1, top - 2.5], [0.3, top - 2.2], [out * 0.42, top - 1.72], [out - 0.7, top - 1.5], [out - 0.7, top - 1.16]], shade(color, 0.97)));
  });
}

/** 平面圖圍起來的一片平頂（凸窗的頂）。 */
export const lid = (plan: readonly Spot[], y: number, color: number): BufferGeometry => polygons([plan.map(([x, z]) => new Vector3(x, y, z))], color);

// ── 外殼與鐵件 ───────────────────────────────────────────────────────────

export interface HouseShell {
  readonly skin: 'stucco' | 'brick' | 'trim';
  readonly color: number;
  readonly roof: number;
  readonly cap: Shell['cap'];
  /** 屋頂比女兒牆的頂低多少。 */
  readonly parapet: number;
}

/** 側牆、背牆、女兒牆與屋頂；正面另外做。open 是面向橫街、要開窗的那一面側牆：女兒牆以下留給呼叫的人做。 */
export function houseShell({ parts, detail }: Street, { x0, x1, foot, top }: Lot, { skin, color, roof, cap, parapet }: HouseShell, open?: 'left' | 'right'): void {
  const deck = top - parapet;
  shell(parts, parts[skin], { x0, x1, back: BACK, front: 0, base: open === undefined ? foot : deck, top, deck, color, cap });
  if (open !== undefined) {
    parts[skin].push(only(block(x0, x1, foot, deck, BACK, -0.02, color), 'back', open === 'left' ? 'right' : 'left'));
  }
  roofing(parts, [x0, x1], [BACK, 0], deck, roof, detail);
}

/** 高出鄰居的那一截側牆：貼著鄰居屋頂的一道鐵皮泛水與水痕；build 再加窗。side 是鄰居在哪一邊，next 是鄰居的屋頂。 */
export function flank(street: Street, { x0, x1, top }: Lot, side: 'left' | 'right', next: number, build: (wall: Street, length: number) => void): void {
  const [from, to]: [Spot, Spot] = side === 'left' ? [[x0, BACK], [x0, 0]] : [[x1, 0], [x1, BACK]];
  along(street, from, to, (wallSide, length) => {
    const { parts, detail } = wallSide;
    parts.metal.push(thin(detail, rail, 0, length, next - 0.3, next + 0.55, 0, 0.06, 0x8b8a82));
    parts.stains.push(stain(length / 2, length - 1.5, top - 0.4, detail === 'low' ? 5 : 14, 5, 0.01, Math.round(x0 * 13) + 500), stain(length / 2, length - 1.5, next + 2.4, detail === 'low' ? 4 : 10, 2.2, 0.01, Math.round(x0 * 7) + 900));
    build(wallSide, length);
  });
}

/** 防火梯的零件都推進 metal：fireEscape.ts 是後巷的材質分法。 */
const iron = (parts: Parts): AlleyParts => ({ ...parts, wood: [], slab: [], rust: parts.metal });

/** 正面的鐵製防火梯：每一層一座平台與欄杆，中間的斜梯左右交替；最下面掛著收起來的吊梯，最上面一座爬梯翻過女兒牆。 */
export function ironEscape({ parts, detail }: Street, [x0, x1]: Spot, floors: readonly number[], roof: number): void {
  const metal = iron(parts);
  const [wallZ, front] = [0.15, 3.65];
  for (const [level, y] of floors.entries()) {
    platform(metal, [x0, x1], y, [x0 + 0.4, x1 - 0.4], detail);
    railing(metal, [x0, y, front], [x1, y, front], detail, true);
    railing(metal, [x0, y, wallZ], [x0, y, front], detail, true);
    railing(metal, [x1, y, wallZ], [x1, y, front], detail, true);
    const above = floors[level + 1];
    if (above !== undefined) {
      const [from, to] = level % 2 === 0 ? [x1 - 1.2, x0 + 3.4] : [x0 + 1.2, x1 - 3.4];
      stair(metal, [from, y], [to, above], [front - 1.9, front - 0.2], detail);
    }
  }
  const [lowest, highest] = [floors[0] ?? 0, floors[floors.length - 1] ?? 0];
  rungs(metal, x0 + 1.3, [lowest - 1.6, lowest + 7], front + 0.12, 1.5, detail);
  rungs(metal, x0 + 1.6, [highest, roof + 1.4], 0.7, 1.4, detail);
}

/** 小鐵陽台：一片薄薄的水泥板、三面欄杆。 */
export function ironBalcony({ parts, detail }: Street, [x0, x1]: Spot, y: number, out: number, color: number): void {
  const metal = iron(parts);
  parts.stone.push(only(block(x0, x1, y - 0.32, y, 0, out, color), 'front', 'left', 'right', 'up', 'down'));
  railing(metal, [x0 + 0.08, y, out - 0.1], [x1 - 0.08, y, out - 0.1], detail, true);
  railing(metal, [x0 + 0.08, y, 0.05], [x0 + 0.08, y, out - 0.1], detail, true);
  railing(metal, [x1 - 0.08, y, 0.05], [x1 - 0.08, y, out - 0.1], detail, true);
}

// ── 樓層與側牆的窗 ───────────────────────────────────────────────────────

/** 由下往上每一層樓板的高度：最上面一層的天花板在 ceiling。 */
export const floorsOf = (ceiling: number, storey: number, count: number): number[] => spread(ceiling - storey * count, ceiling, count).slice(0, -1);

/** 貼在牆面上的窗（側牆與遠處的房子）：牆上不挖洞，暗暗的房間或亮著的簾子就貼在玻璃後面。 */
export function flatWindow(street: Street, [x0, x1, y0, y1]: Opening, trim: number, { light, curtain }: Home): void {
  const { parts, detail } = street;
  const glow = dim(homeLight(street, { light }), 0.85);
  const middle = (y0 + y1) / 2;
  parts.inside.push(plain(tinge(panel(x0, x1, y0, y1, 0.04, shade(curtain, 0.8)), (_x, y) => dim(glow, y > middle ? 1 : 0.7))));
  sash(parts, 0.12, [x0 + 0.06, x1 - 0.06], [y0 + 0.06, middle, y1 - 0.06], trim, 0.17, 0.14, detail);
  parts.trim.push(slab(x0 - 0.2, x1 + 0.2, y0 - 0.24, y0, 0, 0.3, trim), thin(detail, slab, x0 - 0.2, x1 + 0.2, y1, y1 + 0.24, 0, 0.24, trim));
}
