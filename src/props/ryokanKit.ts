// 5-5 溫泉旅館（onsenInn*.ts、onsenEast*.ts）共用的：燻黑的木骨架、糊紙的拉窗與紙上的人影、外廊與細欄杆、簷下的圓燈、側面的石灰牆。
// 屋頂在 ryokanRoof.ts。單位是英尺；每一面都朝 +Z 做，牆面在 z = 0。
import { CatmullRomCurve3, SphereGeometry, Vector3, type BufferGeometry } from 'three';
import { timber } from './backyardHouses';
import { noise } from './beachProfile';
import { dim } from './cinemaKit';
import { glowing, plain, type Rgb } from './interiorKit';
import { cutout } from './nightNorthKit';
import { chamber, emptyRoom, furnish, quad, sheet, spread } from './nightSouthKit';
import { block, only, polygons, shade, type BoxFace, type Point } from './partShapes';
import type { Spot } from './plazaStores';
import { createShowaParts, planks, powerOf, whole, type ShowaShop } from './showaKit';
import { icicles, SNOW, snowCap } from './snowKit';
import { addParts, type Opening } from './storefrontKit';

/** 燻黑的柱子與梁、格子的細木、石灰的牆、塗白的椽頭。 */
export const [SOOT, BARS, LIME, CHALK] = [0x3d2c21, 0x35261b, 0xcfc3aa, 0xd6cebc] as const;

/** 木料看得到的面：正面，近看才有的 more。 */
const facesOf = (low: boolean, ...more: readonly BoxFace[]): BoxFace[] => (low ? ['front'] : ['front', ...more]);

// ── 糊紙的拉窗 ───────────────────────────────────────────────────────────

/** 紙後面多亮：同一間客房的燈，跨過好幾扇紙門還是連著的。 */
export type Glow = (x: number, y: number) => number;
/** 一間客房的燈：在 (x, y)，照 reach 那麼遠，牆角還剩四分之一。 */
export const lampBehind = (x: number, y: number, bright: number, reach = 5.5): Glow => (px, py) =>
  bright * (0.26 + 0.94 / (1 + ((px - x) ** 2 + 1.5 * (py - y) ** 2) / reach ** 2));
/** 沒開燈的房間：紙上只有外面雪地的一點藍光。 */
export const UNLIT: Glow = () => 0;

/** 電燈泡從和紙後面透出來的顏色：越暗越橘；沒開燈的紙只有一點藍。 */
const papered = (light: number): Rgb => {
  const dusk = Math.max(0, 1 - 3 * light);
  return [0.02 * dusk + 1.15 * light, 0.027 * dusk + 0.56 * light ** 1.14, 0.045 * dusk + 0.165 * light ** 1.6];
};

/** 每一個頂點照自己的位置給亮度。 */
export function lightUp(geometry: BufferGeometry, at: (x: number, y: number) => Rgb): BufferGeometry {
  const [positions, colors] = [geometry.getAttribute('position'), geometry.getAttribute('color')];
  for (let index = 0; index < positions.count; index += 1) {
    colors.setXYZ(index, ...at(positions.getX(index), positions.getY(index)));
  }
  return plain(geometry);
}

export interface Shoji {
  readonly leaves?: number;
  /** 腰板以上分成幾欄幾列。 */
  readonly grid?: Spot;
  /** 底下的木腰板多高。 */
  readonly kick?: number;
  readonly color?: number;
  /** 推開的那一扇：疊到左邊那一扇後面，看得到房間。 */
  readonly slid?: number;
  /** 兩扇在同一個平面上：紙上有跨過兩扇的人影。 */
  readonly flush?: true;
}
/** 紙在拉窗的正面後面多深。 */
const PAPER_BACK = 0.16;

/** 一格糊紙的拉窗：一扇前、一扇後；細格子背著光，只剩暗暗的褐色。z 是前面那一扇的正面，紙最後面在 z − 0.27。 */
export function shoji(shop: ShowaShop, [x0, x1, y0, y1]: Opening, z: number, glow: Glow, { leaves = 2, grid = [3, 6], kick = 0.9, color = BARS, slid, flush }: Shoji = {}): void {
  const { parts, low, rng } = shop;
  const power = powerOf(shop);
  // low：幾扇畫成一整片，扇與扇之間一根粗的直框。
  const [count, joined] = low && slid === undefined ? [1, leaves] : [leaves, 1];
  const each = (x1 - x0) / count;
  const [frame, bars]: [Vector3[][], Vector3[][]] = [[], []];
  const [side, half] = low ? [0.16, 0.034] : [0.12, 0.024];
  for (let leaf = 0; leaf < count; leaf += 1) {
    const from = x0 + (leaf - (leaf === slid ? 0.9 : 0)) * each;
    const [a, b, front] = [from, from + each, z - (leaf % 2 === 0 || flush === true ? 0 : 0.11)];
    const [left, right, foot, head] = [a + side, b - side, y0 + kick, y1 - side];
    frame.push(quad(a, left, y0, y1, front), quad(right, b, y0, y1, front), quad(left, right, head, y1, front), quad(left, right, y0, foot, front - 0.01));
    const [columns, rows] = low ? [2, Math.max(2, Math.round(grid[1] / 2))] : grid;
    const stiles = spread(a, b, joined);
    frame.push(...stiles.slice(1, -1).map((x) => quad(x - side, x + side, foot, head, front)));
    bars.push(
      ...stiles.slice(1).flatMap((to, index) => spread(stiles[index] ?? a, to, columns).slice(1, -1)).map((x) => quad(x - half, x + half, foot, head, front - 0.02)),
      ...spread(foot, head, rows).slice(1, -1).map((y) => quad(left, right, y - half, y + half, front - 0.024)),
    );
    if (!low) {
      // 腰板的上緣一道橫木，手指扣著拉的凹槽。
      const pull = leaf % 2 === 0 ? b - 0.09 : a + 0.03;
      frame.push(quad(left, right, foot - 0.1, foot, front + 0.02), quad(pull, pull + 0.06, y0 + 2.4, y0 + 2.75, front + 0.01));
    }
    // 紙一直到框的後面：斜著看才不會從框的旁邊看穿。
    const paper = sheet(a + 0.03, b - 0.03, y0, y1, front - PAPER_BACK, 0, 2, low ? 1 : 3);
    parts.inside.push(lightUp(paper, (x, y) => papered(glow(x, y) * power)));
  }
  parts.wood.push(planks(frame, color, Math.PI / 2, rng, 0.2));
  parts.inside.push(lightUp(polygons(bars, 0), (x, y) => {
    const light = 0.01 + 0.15 * glow(x, y) * power;
    return [light, 0.52 * light, 0.24 * light];
  }));
}

/** 氣窗：柱子之間、拉窗上面的一條，直的細格子後面透著同一間房的光。 */
export function ranma(shop: ShowaShop, [x0, x1, y0, y1]: Opening, z: number, glow: Glow, plain = false): void {
  const { parts, low, rng } = shop;
  const count = plain ? 2 : Math.round((x1 - x0) / (low ? 1.4 : 0.42));
  const half = low ? 0.09 : 0.045;
  parts.inside.push(lightUp(sheet(x0, x1, y0, y1, z - 0.1, 0, low ? 1 : 3), (x, y) => papered(0.72 * glow(x, y) * powerOf(shop))));
  parts.wood.push(planks([
    ...spread(x0, x1, count).slice(1, -1).map((x) => quad(x - half, x + half, y0, y1, z)),
    ...(low ? [] : [quad(x0, x1, (y0 + y1) / 2 - 0.04, (y0 + y1) / 2 + 0.04, z + 0.01)]),
  ], BARS, Math.PI / 2, rng, 0.2));
}

// ── 紙上的人影 ───────────────────────────────────────────────────────────

/** 圓滑的輪廓：控制點由下往上逆時針一圈。 */
type Outline = readonly Spot[];
const HEAD: Outline = [[0.12, 2.2], [0.34, 2.34], [0.4, 2.5], [0.34, 2.74], [0.12, 2.9], [-0.14, 2.86], [-0.27, 2.66], [-0.22, 2.4], [-0.08, 2.22]];
const BUN: Outline = [[-0.22, 2.66], [-0.2, 2.86], [-0.34, 2.96], [-0.48, 2.86], [-0.44, 2.7]];
const KNEELING: Outline = [
  [-0.95, 0], [1.05, 0], [1.22, 0.22], [1.05, 0.5], [0.5, 0.68], [0.46, 1.2], [0.42, 1.75], [0.2, 2.08], [0.12, 2.32], [-0.08, 2.32], [-0.14, 2.1], [-0.44, 1.86],
  [-0.6, 1.2], [-0.62, 0.66], [-0.98, 0.34],
];
/** 倒茶：袖子往前伸，手裡一把急須，矮桌上兩只茶杯。 */
const POURING: readonly Outline[] = [
  KNEELING, HEAD, BUN,
  [[-0.1, 1.95], [0.1, 1.42], [0.62, 1.06], [1.02, 1.2], [1.42, 1.5], [1.4, 1.66], [1.1, 1.6], [0.62, 1.6], [0.3, 1.98]],
  [[1.36, 1.46], [1.62, 1.4], [1.84, 1.5], [2.14, 1.42], [2.18, 1.5], [1.9, 1.7], [1.78, 1.8], [1.62, 1.86], [1.44, 1.78]],
  [[1.75, 0.78], [3.7, 0.78], [3.7, 0.9], [1.75, 0.9]],
  [[2.06, 0.88], [2.28, 0.88], [2.32, 1.12], [2.02, 1.12]],
  [[3.1, 0.88], [3.32, 0.88], [3.36, 1.12], [3.06, 1.12]],
];
/** 梳頭：長髮放下來，一隻手舉到頭的後面。 */
const COMBING: readonly Outline[] = [
  KNEELING, HEAD,
  [[-0.2, 2.9], [-0.42, 2.6], [-0.62, 2], [-0.78, 1.3], [-0.7, 0.95], [-0.44, 1.05], [-0.3, 1.7], [-0.02, 2.3], [0.06, 2.84]],
  [[0.12, 1.86], [0.5, 1.9], [0.94, 2.16], [1, 2.34], [0.6, 2.66], [0.16, 3.06], [-0.1, 3.1], [-0.02, 2.94], [0.36, 2.6], [0.56, 2.36], [0.28, 2.2], [0.06, 2.12]],
];
export type Figure = 'pouring' | 'combing' | 'guest';
const FIGURES: Readonly<Record<Figure, readonly Outline[]>> = { pouring: POURING, combing: COMBING, guest: [KNEELING, HEAD] };

/** 坐在燈與紙中間的人：暗的一片，邊緣一圈淡掉。[x, y, z] 是膝蓋那裡的地板，z 是拉窗的正面；flip −1 朝左。 */
export function silhouette(shop: ShowaShop, figure: Figure, [x, y, z]: Point, flip: 1 | -1, glow: Glow): void {
  const power = powerOf(shop);
  const tone = (share: number) => (px: number, py: number): Rgb => papered(glow(px, py) * power * share);
  for (const outline of FIGURES[figure]) {
    const curve = new CatmullRomCurve3(outline.map(([px, py]) => new Vector3(x + flip * px, y + py, 0)), true, 'catmullrom', 0.35);
    const loop = curve.getPoints(outline.length * (shop.low ? 1 : 3)).slice(0, -1);
    const line = flip > 0 ? loop : loop.reverse();
    const [solid, soft] = [z - PAPER_BACK + 0.08, z - PAPER_BACK + 0.05];
    shop.parts.inside.push(lightUp(cutout(line.map((point): Spot => [point.x, point.y]), solid, 0), tone(0.36)));
    const outer = line.map((point, index) => {
      const along = (line[(index + 1) % line.length] ?? point).clone().sub(line.at(index - 1) ?? point).normalize();
      return new Vector3(point.x + along.y * 0.09, point.y - along.x * 0.09, soft);
    });
    const ring = lightUp(polygons(line.map((point, index) => {
      const next = (index + 1) % line.length;
      const lift = (at: Vector3 | undefined): Vector3 => new Vector3(at?.x, at?.y, soft);
      return [lift(point), outer[index] ?? point, outer[next] ?? point, lift(line[next])];
    }), 0), tone(1));
    const colors = ring.getAttribute('color');
    const positions = ring.getAttribute('position');
    for (let index = 0; index < colors.count; index += 1) {
      if (index % 4 === 0 || index % 4 === 3) {
        colors.setXYZ(index, ...tone(0.36)(positions.getX(index), positions.getY(index)));
      }
    }
    shop.parts.inside.push(ring);
  }
}

// ── 拉開的那一扇後面的客房 ───────────────────────────────────────────────

/** 一間榻榻米的房間：從街上抬頭看，看到的是天花板的竿緣、紙燈、砂壁與掛軸。 */
export function guestRoom(shop: ShowaShop, [x0, x1, y0, y1]: Opening, front: number, seed: number): void {
  const room = emptyRoom(shop.options, seed);
  const { solid, lights, low, power } = room;
  const [back, middle] = [front - 8, (x0 + x1) / 2];
  chamber(room, [x0, x1, y0, y1], [back, front], 0xa89a76, 0xc0a482, 0x86694c);
  const lamp: Point = [middle + 0.4, y1 - 1.7, front - 3.4];
  solid.push(
    // 掛軸、柱子、天花板下的長押；天花板的細木條。
    sheet(middle - 1, middle + 0.1, y0 + 1.3, y1 - 1.5, back + 0.05, 0xe6dcc4), sheet(middle - 0.78, middle - 0.12, y0 + 2.2, y1 - 2.3, back + 0.07, 0x6b7466),
    sheet(middle + 1.1, middle + 1.4, y0, y1, back + 0.06, 0x5a3b24), sheet(x0, x1, y1 - 1.35, y1 - 1.1, back + 0.08, 0x5a3b24),
    ...(low ? [] : spread(back, front, 5).slice(1, -1).map((z) => only(block(x0, x1, y1 - 0.09, y1, z - 0.05, z + 0.05, 0x5a3b24), 'down', 'front'))),
    only(block(lamp[0] - 0.03, lamp[0] + 0.03, lamp[1] + 0.5, y1, lamp[2] - 0.03, lamp[2] + 0.03, 0x1c1512), 'front', 'left', 'right'),
    ...[-0.72, 0.64, -0.04].map((a) =>
      only(block(lamp[0] + a, lamp[0] + a + 0.08, lamp[1], lamp[1] + 0.5, lamp[2] + 0.62, lamp[2] + 0.74, 0x4a2f1c), 'front', 'down')),
  );
  const lampshade = block(lamp[0] - 0.68, lamp[0] + 0.68, lamp[1] + 0.02, lamp[1] + 0.48, lamp[2] - 0.68, lamp[2] + 0.66, 0);
  lights.push(glowing(only(lampshade, 'front', 'left', 'right', 'down'), dim([2.1, 1.45, 0.72], power)));
  furnish(shop.parts, room, [{ at: [lamp[0], lamp[1] - 0.4, lamp[2]], light: [1.6, 1.05, 0.52], reach: 6 }]);
}

/** 一間客房：從第幾間到第幾間，燈多亮。 */
export interface Guest {
  readonly bays: Spot;
  /** 0 是沒開燈。 */
  readonly bright: number;
  /** 哪一間的拉窗推開著，看得到房裡。 */
  readonly open?: number;
  /** 紙上的人影：在第幾間、往右偏多少、朝哪邊。 */
  readonly figure?: readonly [kind: Figure, bay: number, shift: number, flip: 1 | -1];
}
export interface Storey {
  /** 柱子的中心線，含兩端。 */
  readonly posts: readonly number[];
  /** 地板多高；top 是上一層（或簷底）的底。 */
  readonly deck: number;
  readonly top: number;
  readonly rooms: readonly Guest[];
  readonly grid: Spot;
  readonly seed: number;
  /** 遠處的房子在 low：氣窗只剩一根格子。 */
  readonly plain?: boolean;
}

/** 樓上的一層：柱子、整排的拉窗與氣窗、上面一條石灰的小壁。rooms 沒提到的那幾間空著。 */
export function storey(shop: ShowaShop, { posts, deck, top, rooms, grid, seed, plain }: Storey): void {
  const { parts, low, rng } = shop;
  const post = (index: number): number => posts[index] ?? 0;
  const [left, right, sill, head] = [post(0), posts.at(-1) ?? 0, deck + 0.14, deck + 6.3];
  const [lintel, high, band] = [head + 0.3, head + 1.42, top - 0.78];
  const beam = (y0: number, y1: number, z: number): void => {
    parts.wood.push(timber([left, right], [y0, y1], [-0.34, z], SOOT, rng, 'front', 'down', ...(low ? [] : (['up'] as const))));
  };
  parts.wood.push(
    ...posts.map((x) => timber([x - 0.21, x + 0.21], [deck, top], [-0.34, 0.1], SOOT, rng, ...facesOf(low, 'left', 'right'))),
    timber([left, right], [deck, sill], [-0.34, 0.06], SOOT, rng, ...facesOf(low, 'up')),
  );
  beam(head, lintel, 0.05);
  beam(high, high + 0.3, 0.05);
  beam(band, top, 0.12);
  // 柱子後面墊一片暗的：斜著看，縫裡才不會看到房子另一邊的天空。推開的那一間空著。
  const gap = rooms.find(({ open }) => open !== undefined)?.open;
  const sheets: readonly Spot[] = gap === undefined ? [[left, right]] : [[left, post(gap) + 0.1], [post(gap + 1) - 0.1, right]];
  parts.stucco.push(polygons(sheets.filter(([a, b]) => b > a).map(([a, b]) => quad(a, b, deck, top, -0.38)), 0x17100b));
  for (const { bays: [from, to], bright, open, figure } of rooms) {
    const glow = bright === 0 ? UNLIT : lampBehind((post(from) + post(to)) / 2 + 1.6 * (rng() - 0.5), deck + 5, bright, 5.2);
    for (let bay = from; bay < to; bay += 1) {
      const [x0, x1] = [post(bay) + 0.21, post(bay + 1) - 0.21];
      const drawn = figure !== undefined && (figure[1] === bay || (figure[0] === 'pouring' && figure[1] + 1 === bay));
      shoji(shop, [x0, x1, sill, head], -0.06, glow, { grid, ...(open === bay ? { slid: 1 } : {}), ...(drawn ? { flush: true } : {}) });
      ranma(shop, [x0, x1, lintel, high], -0.1, glow, plain);
      lime(shop, [x0, x1, high + 0.3, band], -0.06);
      if (open === bay) {
        guestRoom(shop, [x0 - 2.4, x1 + 2.4, deck, head + 0.4], -0.4, seed);
      }
    }
    if (figure !== undefined) {
      const [kind, bay, shift, flip] = figure;
      silhouette(shop, kind, [post(bay) + shift, sill + 0.86, -0.06], flip, glow);
    }
  }
}

// ── 外廊 ─────────────────────────────────────────────────────────────────

export interface Gallery {
  readonly x: Spot;
  /** 地板面多高、伸出多少；上一層（或簷底）多高，細柱頂到那裡。 */
  readonly deck: number;
  readonly out: number;
  readonly top: number;
  readonly posts: readonly number[];
  /** 細欄杆一根隔多遠。 */
  readonly pitch?: number;
  /** 欄杆上的雪多厚。 */
  readonly snow: number;
  /** 哪幾頭轉回牆上。 */
  readonly ends?: readonly ('left' | 'right')[];
  /** 遠處的房子在 low：腕木少一半，欄杆疏一點，地板邊上沒有雪。 */
  readonly plain?: boolean;
  /** 被玄關的屋頂蓋住的一段：地板邊上沒有雪，也不結冰柱。 */
  readonly dry?: Spot;
}

const RAIL = 2.85;

/** 樓上的外廊：地板、底下塗白頭的腕木、細欄杆、撐著上一層的細柱，與扶手上、地板邊上的雪。 */
export function gallery(shop: ShowaShop, { x: [x0, x1], deck, out, top, posts, pitch = 0.52, snow, ends = ['left', 'right'], plain = false, dry }: Gallery): void {
  const { parts, low, rng } = shop;
  const line = out - 0.24;
  const above = low ? [] : (['up'] as const);
  parts.wood.push(
    whole(timber([x0, x1], [deck - 0.16, deck], [0, out - 0.1], shade(SOOT, 1.15), rng, 'down', 'up')),
    whole(timber([x0, x1], [deck - 0.44, deck + 0.03], [out - 0.12, out], SOOT, rng, ...facesOf(low, 'down', 'up', 'left', 'right'))),
    timber([x0, x1], [deck + RAIL - 0.2, deck + RAIL], [line - 0.12, line + 0.12], SOOT, rng, 'down', ...facesOf(low, 'back', 'up')),
    timber([x0, x1], [deck + RAIL - 0.62, deck + RAIL - 0.5], [line - 0.06, line + 0.06], SOOT, rng, 'front', ...above),
    timber([x0, x1], [deck + 0.3, deck + 0.44], [line - 0.07, line + 0.07], SOOT, rng, 'front', ...above),
  );
  // 腕木一根一根伸出來，頭上塗白：不塗的話，雪水會從木紋吸進去。
  const arms = spread(x0 + 0.3, x1 - 0.3, Math.round((x1 - x0) / (plain ? 6 : low ? 3.03 : 1.514)));
  parts.wood.push(...arms.map((x) =>
    whole(timber([x - 0.12, x + 0.12], [deck - 0.72, deck - 0.44], [0, out + 0.12], shade(SOOT, 0.9), rng, 'down', ...(low ? [] : (['left', 'right'] as const))))));
  parts.trim.push(polygons(arms.map((x) => quad(x - 0.12, x + 0.12, deck - 0.72, deck - 0.44, out + 0.12)), arms.map(() => shade(CHALK, 0.72 + 0.3 * rng()))));
  // 欄杆：直的一根一根，正面與側面。
  const thin = spread(x0, x1, Math.round((x1 - x0) / (pitch * (plain ? 3.4 : low ? 2.6 : 1)))).slice(1, -1);
  const half = low ? 0.09 : 0.055;
  const [foot, head] = [deck + 0.44, deck + RAIL - 0.62];
  parts.wood.push(planks([
    ...thin.map((x) => quad(x - half, x + half, foot, head, line + 0.03)),
    ...(low ? [] : thin.flatMap((x) => [
      [new Vector3(x + half, foot, line + 0.03), new Vector3(x + half, foot, line - 0.06), new Vector3(x + half, head, line - 0.06), new Vector3(x + half, head, line + 0.03)],
      [new Vector3(x - half, foot, line - 0.06), new Vector3(x - half, foot, line + 0.03), new Vector3(x - half, head, line + 0.03), new Vector3(x - half, head, line - 0.06)],
    ])),
  ], SOOT, Math.PI / 2, rng));
  const tall = posts.filter((x) => x > x0 - 0.01 && x < x1 + 0.01);
  const near = (x: number): number => Math.min(x1 - 0.16, Math.max(x0 + 0.16, x));
  parts.wood.push(
    ...tall.map((x) => whole(timber([near(x) - 0.16, near(x) + 0.16], [deck, top], [line - 0.16, line + 0.16], SOOT, rng, ...facesOf(low, 'back'), 'left', 'right'))),
    whole(timber([x0, x1], [top - 0.4, top], [line - 0.14, line + 0.14], SOOT, rng, 'down', ...facesOf(low, 'back'))),
  );
  for (const end of ends) {
    const x = end === 'left' ? x0 + 0.1 : x1 - 0.1;
    parts.wood.push(
      ...[[RAIL - 0.2, RAIL], ...(low ? [] : [[RAIL - 0.62, RAIL - 0.5], [0.3, 0.44]])].map(([a = 0, b = 0]) =>
        whole(timber([x - 0.08, x + 0.08], [deck + a, deck + b], [0, line], SOOT, rng, 'left', 'right', 'up'))),
      ...spread(0, line, low ? 2 : 5).slice(1, -1).map((z) => whole(only(block(x - 0.05, x + 0.05, foot, head, z - 0.06, z + 0.06, SOOT), 'left', 'right'))),
    );
  }
  // 雪一段一段的：柱子的地方斷開，風吹得到的地方薄。
  const stops = [x0 + 0.05, ...tall.map(near).filter((x) => x > x0 + 0.4 && x < x1 - 0.4), x1 - 0.05];
  const wet: readonly Spot[] = dry === undefined ? [[x0, x1]] : [[x0, dry[0]], [dry[1], x1]];
  for (const [index, to] of stops.slice(1).entries()) {
    const from = (stops[index] ?? x0) + 0.2;
    parts.gravel.push(ledge(shop, [from, deck + RAIL - 0.01, line], [to - 0.2, deck + RAIL - 0.01, line], 0.36, snow * (0.75 + 0.5 * rng())));
    const [left, right] = [from + 0.8 * rng(), to - 0.2 - 0.8 * rng()];
    for (const [a, b] of plain ? [] : wet.map((open) => [Math.max(left, open[0]), Math.min(right, open[1])] as const).filter(([start, end]) => end - start > 1)) {
      parts.gravel.push(ledge(shop, [a, deck + 0.02, out - 0.05], [b, deck + 0.02, out - 0.05], 0.3, snow * 0.7));
    }
  }
  parts.enamel.push(...(low ? [] : wet.flatMap(([a, b]) => icicles(shop, [a + 0.5, deck - 0.42, out - 0.02], [b - 0.5, deck - 0.42, out - 0.02], [0.08, 0.6], 1.1))));
}

/** 欄杆、窗台與小簷上的一條雪，從 from 到 to；low 只有上面與走過去的右手邊，兩片平的。 */
export function ledge(shop: ShowaShop, from: Point, to: Point, wide: number, high: number): BufferGeometry {
  if (!shop.low) {
    return snowCap(shop, [from, to], wide, high);
  }
  const [a, b, up] = [new Vector3(...from), new Vector3(...to), new Vector3(0, 0.85 * high, 0)];
  const right = new Vector3(a.z - b.z, 0, b.x - a.x).setLength(wide / 2);
  const [near0, near1] = [a.clone().add(right), b.clone().add(right)];
  const [high0, high1] = [near0.clone().add(up), near1.clone().add(up)];
  return polygons([[high0, high1, b.clone().sub(right).add(up), a.clone().sub(right).add(up)], [near0, near1, high1, high0]], SNOW);
}

/** 簷下的圓燈：乳白的玻璃球、銅的燈座與吊桿。[x, y, z] 是球心，top 是掛著它的地方。 */
export function globe({ parts, low, options }: ShowaShop, [x, y, z]: Point, top: number, radius = 0.3): void {
  const light: Rgb = options.lampsLit ? (low ? [1.9, 1.35, 0.72] : [3.1, 2.2, 1.15]) : [0.7, 0.66, 0.56];
  parts.inside.push(glowing(new SphereGeometry(radius, low ? 5 : 14, low ? 3 : 10).translate(x, y, z), light));
  if (!low) {
    parts.enamel.push(
      only(block(x - 0.12, x + 0.12, y + radius * 0.86, y + radius + 0.16, z - 0.12, z + 0.12, 0x5a4326), 'front', 'left', 'right', 'back'),
      only(block(x - 0.03, x + 0.03, y + radius + 0.16, top, z - 0.03, z + 0.03, 0x2a2119), 'front', 'left', 'right'),
    );
  }
}

// ── 側面的牆 ─────────────────────────────────────────────────────────────

/** 牆上的一片石灰：靠近柱子與橫木的地方暗一點，下半截被雪水濺得髒。 */
export function lime(shop: ShowaShop, [x0, x1, y0, y1]: Opening, z: number, color: number = LIME): void {
  const [columns, rows] = shop.low ? [1, 1] : [Math.max(1, Math.round((x1 - x0) / 1.6)), Math.max(1, Math.round((y1 - y0) / 1.6))];
  const seed = Math.floor(shop.rng() * 1e6);
  const face = sheet(x0, x1, y0, y1, z, color, columns, rows);
  const [positions, colors] = [face.getAttribute('position'), face.getAttribute('color')];
  for (let index = 0; index < positions.count; index += 1) {
    const [x, y] = [positions.getX(index), positions.getY(index)];
    const edge = Math.min(x - x0, x1 - x, y1 - y) < 0.05 ? 0.86 : 1;
    const tone = edge * (0.86 + 0.2 * noise(x / 2.1, y / 2.7, seed)) * (y - y0 < 0.4 ? 0.88 : 1);
    colors.setXYZ(index, colors.getX(index) * tone, colors.getY(index) * tone * 0.99, colors.getZ(index) * tone * 0.97);
  }
  shop.parts.stucco.push(face);
}

/** 牆上扣掉窗洞，剩下的上、下、左、右四塊。 */
function around([x0, x1, y0, y1]: Opening, [a, b, c, d]: Opening): Opening[] {
  const pieces: readonly Opening[] = [[x0, x1, y0, c], [x0, x1, d, y1], [x0, a, c, d], [b, x1, c, d]];
  return pieces.filter(([left, right, foot, top]) => right - left > 0.05 && top - foot > 0.05);
}

export interface WallWindow {
  readonly hole: Opening;
  /** 房間的燈多亮；0 是沒開燈。 */
  readonly bright: number;
  /** 窗上一片小簷，積著雪。 */
  readonly hood?: true;
  readonly figure?: Figure;
}

/** 牆上的一扇拉窗：木框、糊紙的窗、積了雪的窗台與小簷。洞要先在牆上留好。 */
export function wallWindow(shop: ShowaShop, z: number, { hole, bright, hood, figure }: WallWindow): void {
  const { parts, low, rng } = shop;
  const [x0, x1, y0, y1] = hole;
  const glow = bright === 0 ? UNLIT : lampBehind(x0 + (x1 - x0) * (0.3 + 0.4 * rng()), y1 - 0.6, bright, 3.6);
  const rows = Math.max(2, Math.round((y1 - y0) / 0.86));
  shoji(shop, hole, z - 0.04, glow, { grid: [2, rows], kick: 0.14, ...(figure === undefined ? {} : { flush: true }) });
  if (figure !== undefined) {
    silhouette(shop, figure, [(x0 + x1) / 2 - 0.3, y0 - 0.5, z - 0.04], 1, glow);
  }
  parts.wood.push(
    ...[[x0 - 0.2, x0], [x1, x1 + 0.2]].map(([a = 0, b = 0]) => timber([a, b], [y0 - 0.2, y1 + 0.2], [z - 0.34, z + 0.12], SOOT, rng, ...facesOf(low, 'left', 'right'))),
    timber([x0, x1], [y1, y1 + 0.2], [z - 0.34, z + 0.12], SOOT, rng, ...facesOf(low, 'down')),
    whole(timber([x0 - 0.32, x1 + 0.32], [y0 - 0.2, y0], [z - 0.34, z + 0.4], SOOT, rng, 'down', ...facesOf(low, 'up', 'left', 'right'))),
  );
  parts.gravel.push(ledge(shop, [x0 - 0.26, y0, z + 0.2], [x1 + 0.26, y0, z + 0.2], 0.36, 0.24 + 0.12 * rng()));
  if (hood === true) {
    const top = y1 + 0.62;
    parts.wood.push(
      whole(timber([x0 - 0.5, x1 + 0.5], [top, top + 0.12], [z, z + 0.85], SOOT, rng, 'down', ...facesOf(low, 'up', 'left', 'right'))),
      ...(low ? [] : [x0 - 0.2, x1 + 0.06].map((x) => timber([x, x + 0.14], [top - 0.3, top], [z, z + 0.7], SOOT, rng, 'front', 'left', 'right', 'down'))),
    );
    parts.gravel.push(ledge(shop, [x0 - 0.42, top + 0.12, z + 0.42], [x1 + 0.42, top + 0.12, z + 0.42], 0.88, 0.55 + 0.2 * rng()));
  }
}

/** 柱與貫露在外面的石灰牆：posts、beams 是中心線（含兩端，由小到大），中間一格一格的石灰；窗開在格子裡面。 */
export function timberWall(shop: ShowaShop, posts: readonly number[], beams: readonly number[], z: number, windows: readonly WallWindow[], color: number = LIME, half = 0.2): void {
  const { parts, low, rng } = shop;
  const [left, right, foot, top] = [posts[0] ?? 0, posts.at(-1) ?? 0, beams[0] ?? 0, beams.at(-1) ?? 0];
  for (const [column, x] of posts.slice(0, -1).entries()) {
    for (const [row, y] of beams.slice(0, -1).entries()) {
      const cell: Opening = [x + half, (posts[column + 1] ?? x) - half, y + half * 0.85, (beams[row + 1] ?? y) - half * 0.85];
      const window = windows.find(({ hole: [a, b, c, d] }) => a >= cell[0] && b <= cell[1] && c >= cell[2] && d <= cell[3]);
      for (const piece of window === undefined ? [cell] : around(cell, window.hole)) {
        lime(shop, piece, z - 0.06, color);
      }
    }
  }
  parts.wood.push(
    ...posts.map((x) => timber([x - half, x + half], [foot, top], [z - 0.3, z + 0.05], SOOT, rng, ...facesOf(low, 'left', 'right'))),
    ...beams.map((y) => timber([left, right], [y - half * 0.85, y + half * 0.85], [z - 0.3, z + 0.02], SOOT, rng, ...facesOf(low, 'up', 'down'))),
  );
  for (const window of windows) {
    wallWindow(shop, z, window);
  }
}

/**
 * 高處與河對岸的牆：算燈光的盒子到不了那裡，簷下那幾盞圓燈照亮的樣子直接算進顏色。
 * @param kinds 哪幾種材料照亮；其餘照平常的做
 */
export function lamplit(shop: ShowaShop, lamps: readonly Point[], kinds: readonly ('stucco' | 'trim' | 'wood' | 'gravel')[], build: (side: ShowaShop) => void): void {
  const side: ShowaShop = { ...shop, parts: createShowaParts() };
  build(side);
  for (const kind of kinds) {
    const room = emptyRoom(shop.options, 0);
    room.solid.push(...side.parts[kind].splice(0));
    // 木頭本來就偏紅，燈的橘色要淡一點。
    const light = kind === 'wood' ? ([0.86, 0.84, 0.66] as const) : ([1.4, 1, 0.54] as const);
    furnish(shop.parts, room, [
      ...lamps.map((at) => ({ at, light, reach: 4.6 })),
      // 雪夜的天光：一點藍。
      { at: [0, 900, 900], light: [0.05, 0.075, 0.13], reach: 4000 },
    ]);
  }
  addParts(shop.parts, side.parts, (piece) => piece);
}
