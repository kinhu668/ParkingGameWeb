// 4-5 餐廳街兩排兩層樓（diningSouth.ts、diningNorth.ts）共用的：簷口、樓上住家的窗、店面的櫥窗與氣窗、往裡退的門口、
// 上樓的門、招牌、掛在牆外的小招牌與雨棚。
// 單位是英尺；每一棟都朝 +Z 做，牆面在 z = 0、y = 0 是人行道的頂面。
import { Vector3, type BufferGeometry, type Group } from 'three';
import { createRng } from '../core/rng';
import { ENVIRONMENT_SIGNS, signText } from '../level/environmentSigns';
import { assembleAlley, createAlleyParts, turned } from './alleyKit';
import { glowPanel } from './alleyWindows';
import { dim } from './cinemaKit';
import { glowing, plain, type Rgb } from './interiorKit';
import { archPoints, between, clothAwning, corbels, signArm, type Cloth } from './mainSouthKit';
import { cutout, rim, type NightBuilding, type Shop } from './nightNorthKit';
import { along, bothSides, panelDoor, post, quad, rail, sash, signLamp, slab, spread, thinned } from './nightSouthKit';
import { molding } from './northKit';
import { block, only, polygons, shade, type Point } from './partShapes';
import type { Spot } from './plazaStores';
import { plate, steelSash } from './publicStreetKit';
import { lettering } from './signLetters';
import { dimGlassAtNight, panel, type BuildingBlock, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';

/** 一棟樓：模型、擋鏡頭的盒子、晚上的燈與擋光的牆。 */
export type House = NightBuilding;
export type Sign = (typeof ENVIRONMENT_SIGNS)['city_street']['secondary'][number];

/** 把一排房子合併成一個模型；每一棟有自己的亂數，改了一棟，別棟的磚色不會跟著變。 */
export function diningRow(name: string, row: readonly House[], seed: number, options: BuildingOptions): Group {
  const parts = createAlleyParts();
  const low = options.detail === 'low';
  for (const [index, { build }] of row.entries()) {
    build({ parts, options, low, rng: createRng(seed + index * 97) });
  }
  if (low) {
    for (const pieces of Object.values(parts)) {
      pieces.forEach(thinned);
    }
  }
  return dimGlassAtNight(assembleAlley(name, parts, { ...options, blocks: row.flatMap(({ blocks }) => blocks) }), options);
}

/** 往後 60 英尺，接到基地的後院。 */
const BACK = -60;
export const massOf = (x0: number, x1: number, top: number): BuildingBlock => ({ x0, x1, front: 0, back: BACK, top });
/** 山牆與後牆用的便宜磚，比正面的面磚淡、髒。 */
export const COMMON_BRICK = 0x9c7a62;
const BRASS = 0xc9a45c;
const IRON = 0x22211f;

/** 開燈時的亮度；白天店裡只剩一點光。 */
export const powerOf = ({ options: { lampsLit } }: Shop): number => (lampsLit ? 1 : 0.36);

// ── 簷口與線腳 ───────────────────────────────────────────────────────────

/** 沿著正面的線腳，兩端轉回牆面；整條都在 x0–x1 裡，不會伸到隔壁。profile 由下往上：凸出多少、多高。 */
export function cornice([x0, x1]: Spot, profile: readonly Spot[], color: number | readonly number[], z = 0): BufferGeometry {
  const reach = Math.max(...profile.map(([out]) => out));
  return molding([[x0 + reach, z - 0.4], [x0 + reach, z], [x1 - reach, z], [x1 - reach, z - 0.4]], profile, color);
}

/** 簷下一排托座或齒飾；low 比較疏。 */
export function dentils({ low }: Shop, [x0, x1]: Spot, pitch: number, heights: Spot, out: number, width: number, color: number, z = 0): BufferGeometry {
  const count = Math.max(1, Math.round((x1 - x0) / (low ? pitch * 2.2 : pitch)));
  return corbels(spread(x0, x1, count), heights, z, out, low ? width * 1.6 : width, color);
}

/** 一階一階高起來的女兒牆：每一階是 [x0, x1, 頂]，由寬到窄；前後兩面都有牆，每一階戴著壓頂。 */
export function stepped(walls: BufferGeometry[], caps: BufferGeometry[], base: number, levels: readonly (readonly [x0: number, x1: number, top: number])[], color: number, cap: number): void {
  for (const [index, [x0, x1, top]] of levels.entries()) {
    const over = index === 0 ? 0 : 0.14;
    walls.push(only(block(x0, x1, levels[index - 1]?.[2] ?? base, top, -0.9, 0, color), 'front', 'left', 'right', 'back'));
    caps.push(only(block(x0 - over, x1 + over, top, top + 0.3, -1.05, 0.18, cap), 'front', 'back', 'left', 'right', 'up', 'down'));
  }
}

/** 屋頂上看得到的煙囪：磚身、往外疊一圈的頂、兩個陶管。 */
export function chimney({ parts, low }: Shop, x: number, z: number, from: number, top: number, color: number): void {
  const side = (half: number, y0: number, y1: number, tone: number): BufferGeometry => only(block(x - half, x + half, y0, y1, z - half * 0.72, z + half * 0.72, shade(color, tone)), 'front', 'back', 'left', 'right', 'up');
  parts.brick.push(side(1.3, from, top - 0.9, 1), side(1.45, top - 0.9, top - 0.35, 0.92), side(1.32, top - 0.35, top, 0.8));
  for (const dx of low ? [] : [-0.55, 0.55]) {
    parts.matte.push(turned([[0.3, 0], [0.26, 0.9], [0.33, 0.94], [0.33, 1.1], [0.2, 1.1], [0.2, 0.7]], x + dx, top, z, 0x9b5a3c, 9));
  }
}

// ── 樓上的住家 ───────────────────────────────────────────────────────────

/** 自己發光的東西整個乘上一種光：頂點顏色可以超過 1。 */
export function lamplit(geometry: BufferGeometry, [red, green, blue]: Rgb): BufferGeometry {
  const colors = geometry.getAttribute('color');
  for (let index = 0; index < colors.count; index += 1) {
    colors.setXYZ(index, colors.getX(index) * red, colors.getY(index) * green, colors.getZ(index) * blue);
  }
  return plain(geometry);
}

/** 四個角各自一種亮度的一片（逆時針）。 */
function fade(corners: readonly Vector3[], lights: readonly Rgb[]): BufferGeometry {
  const face = polygons([corners], 0xffffff);
  const colors = face.getAttribute('color');
  lights.forEach((light, index) => colors.setXYZ(index, ...light));
  return plain(face);
}

/** 窗裡的樣子：亮著的房間、放下捲簾、還沒開燈。 */
export type Home = 'lamp' | 'blind' | 'dark';

/** 樓上的一扇上下拉的窗：x0、x1、y0、y1 是牆上的洞。 */
interface Flat {
  readonly hole: readonly [x0: number, x1: number, y0: number, y1: number];
  readonly life: Home;
  readonly frame: number;
  /** 窗簾的顏色；不給就沒有掛。 */
  readonly curtain?: number;
  /** 房間的牆色乘在燈光上，一戶一戶才不一樣。 */
  readonly tint?: Rgb;
  /** 每一扇直的窗格分幾欄。 */
  readonly columns?: number;
  /** 鐵窗：整扇在同一個面上，分幾欄幾列；不給就是上下拉的木窗。 */
  readonly steel?: Spot;
}
/** 窗框退進牆面多深；low 的牆沒有挖洞，窗貼在外面。 */
export const FLAT_DEEP = 0.42;
const LAMP: Rgb = [1.55, 0.8, 0.27];

/** 上下拉的木窗：上面那扇在外、下面那扇退進去一點。 */
function woodSash({ parts }: Shop, [x0, x1, y0, y1]: Flat['hole'], columns: number, frame: number): void {
  const [upper, lower, stile, middle] = [0.02 - FLAT_DEEP, -FLAT_DEEP - 0.1, 0.17, (y0 + y1) / 2];
  const bars = columns > 1 ? spread(x0 + stile, x1 - stile, columns).slice(1, -1) : [];
  parts.trim.push(
    polygons(
      [
        quad(x0, x0 + stile, y0, y1, upper),
        quad(x1 - stile, x1, y0, y1, upper),
        quad(x0 + stile, x1 - stile, y1 - 0.2, y1, upper),
        quad(x0 + stile, x1 - stile, middle - 0.07, middle + 0.07, upper),
        quad(x0 + stile, x1 - stile, y0, y0 + 0.24, lower),
        quad(x0 + stile, x1 - stile, middle - 0.1, middle + 0.04, lower),
        ...bars.map((x) => quad(x - 0.035, x + 0.035, middle, y1 - 0.2, upper - 0.02)),
      ],
      frame,
    ),
  );
  parts.glass.push(panel(x0 + stile, x1 - stile, middle, y1 - 0.2, upper - 0.05, 0xffffff), panel(x0 + stile, x1 - stile, y0 + 0.24, middle, lower - 0.05, 0xffffff));
}

/** 一扇窗與後面的房間：從街上往上看，看得到的是天花板與後牆的上半。 */
export function flat(shop: Shop, { hole: [x0, x1, y0, y1], life, frame, curtain, tint = [1, 1, 1], columns = 1, steel }: Flat): void {
  const { parts, low, rng } = shop;
  const power = powerOf(shop) * (0.8 + 0.4 * rng());
  const middle = (y0 + y1) / 2;
  const tone = (by: number): Rgb => (life === 'dark' ? dim([0.09, 0.105, 0.14], by) : [LAMP[0] * tint[0] * by * power, LAMP[1] * tint[1] * by * power, LAMP[2] * tint[2] * by * power]);
  if (low) {
    const z = 0.1;
    const cloth = life === 'blind' ? 0.75 : 0.42;
    parts.trim.push(panel(x0, x1, y0, y1, z, frame));
    for (const [from, to] of [[y0 + 0.24, middle - 0.09], [middle + 0.09, y1 - 0.2]] as const) {
      parts.inside.push(glowPanel(x0 + 0.2, x1 - 0.2, from, to, z + 0.05, tone(from < middle ? cloth : cloth * 1.2), tone(from < middle ? cloth * 1.2 : cloth * 1.7)));
    }
    parts.glass.push(panel(x0 + 0.2, x1 - 0.2, y0 + 0.24, y1 - 0.2, z + 0.1, 0xffffff));
    return;
  }
  const z = -FLAT_DEEP;
  if (steel === undefined) {
    woodSash(shop, [x0, x1, y0, y1], columns, frame);
  } else {
    steelSash(shop, { hole: [x0, x1, y0, y1], z, columns: steel[0], rows: steel[1], color: frame });
  }
  const [left, right, back, head] = [x0 - 0.9, x1 + 0.9, z - 5.5, y1 + 0.5];
  const near = z - 0.3;
  const at = (x: number, y: number, deep: number): Vector3 => new Vector3(x, y, deep);
  // 燈在房間中間偏後：後牆的上半與天花板的後半最亮。
  parts.inside.push(
    fade([at(left, y0 - 0.5, back), at(right, y0 - 0.5, back), at(right, head, back), at(left, head, back)], [tone(0.34), tone(0.42), tone(1.02), tone(0.88)]),
    fade([at(left, head, near), at(left, head, back), at(right, head, back), at(right, head, near)], [tone(0.42), tone(1.15), tone(1.28), tone(0.5)]),
    fade([at(left, y0 - 0.5, near), at(left, y0 - 0.5, back), at(left, head, back), at(left, head, near)], [tone(0.2), tone(0.32), tone(0.7), tone(0.34)]),
    fade([at(right, y0 - 0.5, back), at(right, y0 - 0.5, near), at(right, head, near), at(right, head, back)], [tone(0.36), tone(0.22), tone(0.36), tone(0.76)]),
  );
  if (life === 'lamp') {
    // 天花板的吸頂燈，或窗邊一盞立燈。
    const x = x0 + (x1 - x0) * (0.3 + 0.4 * rng());
    const [y, shape] = rng() < 0.5 ? [head - 0.42, [[0.1, 0], [0.42, 0.12], [0.46, 0.3], [0.3, 0.42]] as const] : [y0 + 1.5, [[0.5, 0], [0.3, 0.75], [0.02, 0.75]] as const];
    parts.inside.push(glowing(turned(shape, x, y, z - 2.6, 0, 8), dim([2.7, 1.75, 0.85], power)));
  }
  if (life === 'blind') {
    // 捲簾透光，下緣露出一截房間。
    const hem = y0 + (y1 - y0) * (0.08 + 0.34 * rng());
    parts.inside.push(glowPanel(x0, x1, hem, y1, z - 0.26, tone(0.98), tone(0.52)), glowPanel(x0, x1, hem, hem + 0.1, z - 0.24, tone(0.38)));
  }
  if (curtain !== undefined) {
    const folds = 5;
    const wide = (x1 - x0) * 0.27;
    // 背光的布：靠房間那一面的光透過來，折子一深一淺。
    const [faces, colors]: [Vector3[][], number[]] = [[], []];
    for (const [from, sign] of [[x0, 1], [x1, -1]] as const) {
      for (let fold = 0; fold < folds; fold += 1) {
        const [a, b] = [from + (sign * wide * fold) / folds, from + (sign * wide * (fold + 1)) / folds];
        faces.push(quad(Math.min(a, b), Math.max(a, b), y0, y1, z - 0.34 - 0.06 * (fold % 2)));
        colors.push(shade(curtain, (fold % 2 === 0 ? 1 : 0.62) * (0.9 + 0.2 * rng())));
      }
    }
    parts.inside.push(lamplit(polygons(faces, colors), life === 'dark' ? [0.13, 0.145, 0.18] : tone(0.62)));
  }
}

/** 弧形窗頂的木頭邊：跟著磚拱的底緣彎。 */
export const archCasing = ([x0, x1]: Spot, [spring, crown]: Spot, wide: number, z: number, color: number, steps: number): BufferGeometry =>
  polygons(between(archPoints([x0, x1], spring - wide, crown - spring, steps), archPoints([x0, x1], spring, crown - spring, steps), z), color);

/** 窗台：前緣厚、底下一道滴水的陰影。 */
export const sill = ({ low }: Shop, [x0, x1]: Spot, y: number, color: number, out = 0.26): BufferGeometry =>
  only(block(x0 - 0.28, x1 + 0.28, y - 0.34, y, -FLAT_DEEP, out, color), 'front', 'up', 'down', ...(low ? [] : (['left', 'right'] as const)));

// ── 店面 ─────────────────────────────────────────────────────────────────

/** 小方格的瓷磚面：縫是後面比較暗的底；colorOf 給第幾欄、第幾列的顏色。 */
export function tiled([x0, x1]: Spot, [y0, y1]: Spot, z: number, size: number, grout: number, colorOf: (column: number, row: number) => number): BufferGeometry {
  const [xs, ys] = [spread(x0, x1, Math.max(1, Math.round((x1 - x0) / size))), spread(y0, y1, Math.max(1, Math.round((y1 - y0) / size)))];
  const [faces, colors] = [[quad(x0, x1, y0, y1, z - 0.02)], [grout]];
  for (const [row, bottom] of ys.slice(0, -1).entries()) {
    for (const [column, left] of xs.slice(0, -1).entries()) {
      faces.push(quad(left + 0.02, (xs[column + 1] ?? left) - 0.02, bottom + 0.02, (ys[row + 1] ?? bottom) - 0.02, z));
      colors.push(colorOf(column, row));
    }
  }
  return polygons(faces, colors);
}

export interface Display {
  readonly panes: number;
  /** 窗下牆的頂、大玻璃的上緣。 */
  readonly sill: number;
  readonly glass: number;
  readonly paint: number;
  /** 窗下牆貼的瓷磚：顏色與大小；不給就是木頭的嵌板。 */
  readonly tile?: { readonly size: number; readonly color: (column: number, row: number) => number } | undefined;
}

/** 平面圖上 from → to（從外面看由左到右）的一段櫥窗：石腳、窗下牆、窗台、大玻璃。 */
export function display({ parts, low }: Shop, from: Spot, to: Spot, { panes, sill: top, glass, paint, tile }: Display): void {
  along(parts, from, to, (part, length) => {
    const cells = spread(0, length, panes);
    part.stone.push(rail(0, length, 0, 0.3, -0.4, 0.05, 0x5e584e));
    if (tile !== undefined) {
      part.enamel.push(tiled([0, length], [0.3, top - 0.18], 0, low ? tile.size * 2 : tile.size, 0x8c877c, tile.color));
    } else {
      part.trim.push(rail(0, length, 0.3, top - 0.18, -0.3, -0.09, shade(paint, 0.72)), ...[[0.3, 0.58], [top - 0.42, top - 0.18]].map(([a = 0, b = 0]) => rail(0, length, a, b, -0.09, 0, paint)));
      for (const [index, x] of cells.entries()) {
        const next = cells[index + 1];
        part.trim.push(post(Math.max(0, x - 0.17), Math.min(length, x + 0.17), 0.58, top - 0.42, -0.09, 0, paint));
        if (next !== undefined) {
          part.trim.push(slab(x + 0.38, next - 0.38, 0.8, top - 0.62, -0.09, -0.02, shade(paint, 1.16)));
        }
      }
    }
    part.trim.push(rail(0, length, top - 0.18, top, -0.62, 0.15, shade(paint, 1.22)));
    sash(part, -0.3, spread(0.08, length - 0.08, panes), [top + 0.06, glass - 0.05], paint, 0.16, 0.28, low);
  });
}

/** 大玻璃上面的一排氣窗；prism 是一小格一小格的稜鏡玻璃，把天光折進店裡深處，晚上整條透著店裡的光。 */
export function transom(shop: Shop, [x0, x1]: Spot, [y0, y1]: Spot, z: number, paint: number, panes: number, prism: boolean): void {
  const { parts, low, rng } = shop;
  parts.trim.push(rail(x0, x1, y0 - 0.05, y0 + 0.24, z - 0.3, z + 0.34, paint), rail(x0, x1, y1 - 0.2, y1, z - 0.3, z + 0.3, paint));
  sash(parts, z, spread(x0 + 0.06, x1 - 0.06, panes), [y0 + 0.24, y1 - 0.2], paint, 0.13, 0.24, low);
  if (!prism) {
    return;
  }
  const size = low ? 0.9 : 0.36;
  const [columns, rows] = [Math.round((x1 - x0) / size), Math.max(2, Math.round((y1 - y0 - 0.44) / size))];
  const [xs, ys] = [spread(x0, x1, columns), spread(y0 + 0.24, y1 - 0.2, rows)];
  const [faces, colors] = [[quad(x0, x1, y0, y1, z - 0.12)], [0x33291f]];
  const power = powerOf(shop);
  for (const [row, bottom] of ys.slice(0, -1).entries()) {
    for (const [column, left] of xs.slice(0, -1).entries()) {
      faces.push(quad(left + 0.022, (xs[column + 1] ?? left) - 0.022, bottom + 0.022, (ys[row + 1] ?? bottom) - 0.022, z - 0.08));
      // 百年的老玻璃有幾塊曬成淡紫色。
      colors.push(shade(rng() < 0.1 ? 0xb98a96 : 0xdc9a4a, 0.6 + 0.34 * rng() + 0.14 * Math.sin(column * 0.31)));
    }
  }
  parts.inside.push(lamplit(polygons(faces, colors), [1.75 * power, 1.6 * power, 1.45 * power]));
}

/** 乳白的圓球燈，用一根桿子吊在 ceiling 下面。 */
export function globe(shop: Shop, x: number, y: number, z: number, radius: number, ceiling: number): void {
  const { parts, low } = shop;
  const [sides, light] = [low ? 6 : 18, dim([2.9, 2, 1.05], powerOf(shop))];
  const ball = turned((low ? [-90, -50, -15, 20, 55, 78] : [-90, -60, -30, 0, 28, 54, 78]).map((angle) => [Math.max(0.01, radius * Math.cos((angle * Math.PI) / 180)), radius * Math.sin((angle * Math.PI) / 180)] as const), x, y, z, 0, sides);
  const glow = glowing(ball, light);
  const [positions, colors] = [glow.getAttribute('position'), glow.getAttribute('color')];
  for (let index = 0; index < positions.count; index += 1) {
    colors.setXYZ(index, ...dim(light, 1 - 0.28 * Math.max(0, (positions.getY(index) - y) / radius)));
  }
  parts.inside.push(glow);
  parts.metal.push(turned([[0.04, radius * 0.9], [0.13, radius * 0.95], [0.1, radius * 1.15], [0.025, radius * 1.2], [0.025, ceiling - y - 0.08], [0.17, ceiling - y - 0.05], [0.17, ceiling - y]], x, y, z, 0x6d5834, low ? 4 : 8));
}

/** 往裡退的門口：兩側斜進去的櫥窗、中間的門、小磁磚的地、天花板下的圓燈。 */
interface Entry {
  readonly mouth: Spot;
  readonly door: Spot;
  readonly deep: number;
  readonly head: number;
  readonly sill: number;
  readonly paint: number;
  /** 地磚的底色與花色。 */
  readonly floor: Spot;
  readonly tile?: Display['tile'];
}

export function entry(shop: Shop, { mouth: [x0, x1], door: [d0, d1], deep, head, sill: top, paint, floor: [field, dots], tile }: Entry): void {
  const { parts, low } = shop;
  const look: Display = { panes: 1, sill: top, glass: head, paint, tile };
  display(shop, [x0, -0.12], [d0 - 0.2, -deep], look);
  display(shop, [d1 + 0.2, -deep], [x1, -0.12], look);
  parts.trim.push(plate([[x0, -deep - 0.3], [x0, 0], [x1, 0], [x1, -deep - 0.3]], head, 0xcfc3a8, 'down'));
  const size = low ? 1.2 : 0.42;
  const [columns, rows] = [Math.round((x1 - x0) / size), Math.round((deep + 0.02) / size)];
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const [left, right, back, front] = [x0 + (column * (x1 - x0)) / columns, x0 + ((column + 1) * (x1 - x0)) / columns, -(row + 1) * (deep / rows), -row * (deep / rows)];
      faces.push([new Vector3(left, 0.03, front), new Vector3(right, 0.03, front), new Vector3(right, 0.03, back), new Vector3(left, 0.03, back)]);
      const border = row === 0 || row === rows - 1 || column === 0 || column === columns - 1;
      colors.push(shade(border || (row % 3 === 1 && column % 3 === 1) ? dots : field, 0.9 + 0.14 * ((row * 7 + column * 3) % 4) * 0.33));
    }
  }
  parts.enamel.push(polygons(faces, colors));
  panelDoor(parts, [d0, d1], 7.3, -deep, paint, d1 - 0.36);
  // 門楣上的小氣窗與兩旁的門框。
  parts.trim.push(...[d0 - 0.2, d1].map((x) => post(x, x + 0.2, 0, head, -deep - 0.12, -deep + 0.08, shade(paint, 0.9))), rail(d0, d1, 7.3, 7.55, -deep - 0.12, -deep + 0.08, paint));
  parts.glass.push(panel(d0, d1, 7.55, head, -deep, 0xffffff));
  parts.steel.push(rail(d0, d1, 0.03, 0.1, -deep - 0.1, -deep + 0.2, 0xa9a08c));
  globe(shop, (d0 + d1) / 2, head - 0.95, -deep * 0.5, 0.3, head);
}

/** 門後面亮著的樓梯間：兩側的牆、往裡一階一階升上去的樓梯。 */
function stairwell(shop: Shop, [x0, x1]: Spot, front: number, head: number): void {
  const { parts, low } = shop;
  const power = powerOf(shop);
  const [steps, deep, rise] = [low ? 4 : 11, 8, head - 0.6];
  const at = (x: number, y: number, t: number): Vector3 => new Vector3(x, y, front - deep * t);
  const glow = (by: number): Rgb => dim([1.25, 0.78, 0.36], by * power);
  parts.inside.push(
    fade([at(x0, 0, 0), at(x0, 0, 1), at(x0, head, 1), at(x0, head, 0)], [glow(0.35), glow(0.6), glow(1), glow(0.55)]),
    fade([at(x1, 0, 1), at(x1, 0, 0), at(x1, head, 0), at(x1, head, 1)], [glow(0.55), glow(0.32), glow(0.5), glow(0.9)]),
    fade([at(x0, 0, 1), at(x1, 0, 1), at(x1, head, 1), at(x0, head, 1)], [glow(0.7), glow(0.7), glow(1.1), glow(1.1)]),
    fade([at(x0, head, 0), at(x0, head, 1), at(x1, head, 1), at(x1, head, 0)], [glow(0.5), glow(1.1), glow(1.1), glow(0.5)]),
  );
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  for (let step = 0; step < steps; step += 1) {
    const [t0, t1, y0, y1] = [0.12 + (0.86 * step) / steps, 0.12 + (0.86 * (step + 1)) / steps, (rise * step) / steps, (rise * (step + 1)) / steps];
    faces.push([at(x0, y0, t0), at(x1, y0, t0), at(x1, y1, t0), at(x0, y1, t0)], [at(x0, y1, t0), at(x1, y1, t0), at(x1, y1, t1), at(x0, y1, t1)]);
    colors.push(0xb9a17a, 0x6b4326);
  }
  faces.push([at(x0, 0.02, 0), at(x1, 0.02, 0), at(x1, 0.02, 0.12), at(x0, 0.02, 0.12)]);
  colors.push(0x5a3c26);
  parts.inside.push(lamplit(polygons(faces, colors), dim([1.2, 0.86, 0.52], power)));
}

/** 上樓住家的門：半截玻璃的木門、門牌、對講機、信箱口與一盞小燈。number 是門牌。 */
export function stairDoor(shop: Shop, [x0, x1]: Spot, deep: number, head: number, paint: number, number: number): void {
  const { parts, low, options } = shop;
  const [a, b] = [x0 + 0.24, x1 - 0.24];
  panelDoor(parts, [a, b], 7, -deep, paint, a + 0.32);
  parts.trim.push(...[x0, b].map((x) => post(x, x + 0.24, 0, head, -deep - 0.1, -deep + 0.12, shade(paint, 1.12))), rail(x0, x1, head - 0.22, head, -deep - 0.1, -deep + 0.12, shade(paint, 1.12)), rail(a, b, 7, 7.24, -deep - 0.1, -deep + 0.12, shade(paint, 1.12)));
  parts.stone.push(only(block(x0, x1, 0, 0.12, -deep, 0, 0x9a958a), 'up', 'front'));
  stairwell(shop, [x0, x1], -deep - 0.12, head);
  parts.glass.push(panel(a, b, 7.24, head - 0.22, -deep, 0xffffff));
  parts.letters.push(lettering(String(number), { x: (a + b) / 2, y: 7.24 + (head - 7.46) * 0.28, z: -deep + 0.02, height: (head - 7.46) * 0.44, depth: 0, color: 0x33261a }, options.detail));
  if (!low) {
    const side = x1 + 0.42;
    parts.steel.push(slab(side - 0.2, side + 0.2, 4.2, 5, 0, 0.05, 0xb9b3a4), slab((a + b) / 2 - 0.42, (a + b) / 2 + 0.42, 2.7, 2.88, -deep + 0.05, -deep + 0.1, BRASS));
    parts.matte.push(polygons([0, 1, 2, 3].map((row) => quad(side - 0.06, side + 0.1, 4.28 + row * 0.12, 4.35 + row * 0.12, 0.062)), 0x2a2927));
  }
}

// ── 招牌與雨棚 ───────────────────────────────────────────────────────────

export interface Fascia {
  readonly text: Sign;
  readonly box: readonly [x0: number, x1: number, y0: number, y1: number];
  readonly board: number;
  readonly ink: number;
  /** 字高、字距。 */
  readonly height: number;
  readonly tracking?: number;
  /** 上面的彎頸燈站在哪裡；燈嘴離牆 LAMP_OUT、比招牌高 LAMP_UP。 */
  readonly lamps: readonly number[];
  readonly shell?: number;
  /** 掛招牌的牆面在哪裡。 */
  readonly z?: number;
}
export const [LAMP_OUT, LAMP_UP] = [1.35, 0.5];
export const WARM: Rgb = [2.3, 1.5, 0.72];

/** 店面上面的招牌板：木板、上下的線腳、立體字，上面一排彎頸燈。 */
export function fascia({ parts, low, options }: Shop, { text, box: [x0, x1, y0, y1], board, ink, height, tracking = 0.2, lamps, shell = IRON, z = 0 }: Fascia): void {
  parts.trim.push(
    slab(x0, x1, y0, y1, z, z + 0.12, board),
    cornice([x0, x1], [[0.12, y1 - 0.2], [0.2, y1 - 0.16], [0.34, y1 + 0.02], [0.34, y1 + 0.12], [0, y1 + 0.14]], shade(board, 1.18), z),
    slab(x0, x1, y0, y0 + 0.14, z + 0.12, z + 0.2, shade(board, 1.18)),
  );
  if (!low) {
    // 沿著板子四周的一道細金線。
    const [a, b, c, d] = [x0 + 0.32, x1 - 0.32, y0 + 0.3, y1 - 0.36];
    const line = z + 0.14;
    parts.enamel.push(polygons([quad(a, b, c, c + 0.045, line), quad(a, b, d - 0.045, d, line), quad(a, a + 0.045, c, d, line), quad(b - 0.045, b, c, d, line)], shade(ink, 0.82)));
  }
  parts.letters.push(lettering(signText('city_street', text), { x: (x0 + x1) / 2, y: (y0 + y1 - 0.06 - height) / 2, z: z + 0.12, height, depth: low ? 0.04 : 0.12, color: ink, tracking }, options.detail));
  for (const x of lamps) {
    signLamp(parts, x, y1 + LAMP_UP, z, LAMP_OUT, shell, WARM, options);
  }
}

/** 掛在牆外的小招牌：鐵臂下面一塊兩面都有圖的牌子。outline 以牌子的中心為原點；draw 畫圖（朝 +Z、離原點 0.02 以上）。 */
export function blade({ parts, low, options: { detail } }: Shop, x: number, y: number, z: number, outline: readonly Spot[], [paint, edge]: Spot, draw: () => readonly BufferGeometry[]): void {
  const half = 0.07;
  const top = Math.max(...outline.map(([, up]) => up));
  const wide = Math.max(...outline.map(([along]) => along));
  signArm(parts, x, y + top + 0.42, 0, z + wide * 0.86, detail);
  parts.enamel.push(...bothSides([x, y, z], half, () => [cutout(outline, 0, paint), ...draw()]), rim(outline, -half, half, edge).rotateY(Math.PI / 2).translate(x, y, z));
  for (const at of low ? [] : [-wide * 0.6, wide * 0.6]) {
    parts.metal.push(only(block(x - 0.02, x + 0.02, y + top - 0.12, y + top + 0.4, z + at - 0.02, z + at + 0.02, IRON), 'left', 'right', 'front', 'back'));
  }
}

/** 布雨棚與撐著它的鋼架：前緣一根管子、每隔幾英尺一根斜撐。 */
export function awning({ parts, low, options: { detail } }: Shop, cloth: Cloth): void {
  clothAwning(parts, cloth, detail);
  if (low) {
    return;
  }
  const { x0, x1, wall: [top], edge: [y, z] } = cloth;
  const tube = (points: readonly Point[]): BufferGeometry => pipe(points, 0.04, 0x8f8f8a, 5, 'open');
  parts.metal.push(tube([[x0 + 0.05, y - 0.1, z - 0.08], [x1 - 0.05, y - 0.1, z - 0.08]]));
  for (const x of spread(x0 + 0.12, x1 - 0.12, Math.max(1, Math.round((x1 - x0) / 6)))) {
    parts.metal.push(tube([[x, y - 0.1, z - 0.08], [x, y - 0.06, 0]]), tube([[x, y - 0.1, z - 0.08], [x, (y + top) / 2 + 0.1, 0]]));
  }
}
