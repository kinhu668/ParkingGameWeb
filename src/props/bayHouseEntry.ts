// 2-3 彩色排屋（bayHomes.ts）的門口：斜坡上的石階、欄杆、退進去的門廊、大門，與車庫（斜的混凝土坡道、三種門）。
// 單位是英尺；座標見 bayHouseKit.ts。
import { Vector3, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { extruded, facet, pairs, sunkPanel, type House } from './bayHouseKit';
import { reveals } from './northKit';
import { bar, block, lerp, only, polygons, shade, type Point } from './partShapes';
import { post, quad, rail, slab, spread, thin, type Spot } from './plazaStores';
import { panel, stain, wall, type Opening } from './storefrontKit';
import { windowPane } from './windowGlass';

// ── 門口 ─────────────────────────────────────────────────────────────────

interface Steps {
  readonly x0: number;
  readonly x1: number;
  /** 門檻的高度、最上面那一階的前緣。 */
  readonly floor: number;
  readonly lip: number;
  readonly color: number;
  readonly tread?: number;
}

/**
 * 門前的石階：從水平的門檻一階一階下到斜的人行道，級數照高的那一頭算；低的那一頭多出來的一截，再一階斜斜沒進地裡。
 * @returns 每一階的前緣與高度，由上往下
 */
function steps({ parts, detail, ground, foot }: House, { x0, x1, floor, lip, color, tread = 1 }: Steps): Spot[] {
  const [high, low] = [Math.max(ground(x0), ground(x1)), Math.min(ground(x0), ground(x1))];
  const risers = Math.max(1, Math.round((floor - high) / 0.6));
  const riser = (floor - high) / risers;
  const treads = Array.from({ length: risers + (high - low > 0.2 ? 1 : 0) }, (_, index): Spot => [lip + index * tread, floor - index * riser + (index === risers ? 0.01 : 0)]);
  for (const [index, [front, y]] of treads.entries()) {
    const back = index === 0 ? front - 0.6 : front - tread;
    parts.stone.push(
      only(block(x0, x1, foot, y - 0.14, back, front - 0.07, shade(color, 0.82)), 'front', 'left', 'right'),
      detail === 'low'
        ? only(block(x0, x1, y - 0.14, y, back, front, color), 'front', 'up')
        : only(block(x0, x1, y - 0.14, y, back, front, shade(color, 0.96 + 0.08 * Math.sin(index * 2.4))), 'front', 'up', 'left', 'right', 'down'),
    );
  }
  return treads;
}

/** 欄杆：從 from 到 to 的扶手與下橫料，中間一根一根的直桿。 */
export function railing(kind: BufferGeometry[], from: Point, to: Point, height: number, gap: number, thick: number, color: number, detail: VehicleDetail): void {
  const up = ([x, y, z]: Point, rise: number): Point => [x, y + rise, z];
  const length = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const count = Math.max(1, Math.round(length / (detail === 'low' ? gap * 2 : gap)));
  const sides = ['left', 'right', 'up', 'down'] as const;
  kind.push(only(bar(up(from, height), up(to, height), thick * 2, color), ...sides), only(bar(up(from, 0.35), up(to, 0.35), thick * 1.4, color), ...sides));
  for (const t of spread(0, 1, count)) {
    const at: Point = [lerp(from[0], to[0], t), lerp(from[1], to[1], t), lerp(from[2], to[2], t)];
    kind.push(only(block(at[0] - thick / 2, at[0] + thick / 2, at[1], at[1] + height, at[2] - thick / 2, at[2] + thick / 2, color), 'front', 'left', 'right'));
  }
}

export interface Entrance {
  /** 牆上的洞：左、右、頂；底下一路到地基。 */
  readonly x0: number;
  readonly x1: number;
  readonly top: number;
  /** 門檻的高度、最上面那一階的前緣、門往裡退到哪裡。 */
  readonly floor: number;
  readonly lip: number;
  readonly back: number;
  /** 門口裡面的牆、石階。 */
  readonly lining: number;
  readonly stone: number;
  readonly doors: readonly Opening[];
  readonly tread?: number;
  /** 石階的左右；不給就跟門口一樣寬。 */
  readonly stairs?: Spot;
  /** 門口四周的飾板；不給就沒有。 */
  readonly casing?: number;
  /** 洞口是圓拱的話，拱有多厚：兩側的嵌板從它後面開始。 */
  readonly arch?: number;
}

export const entryHole = ({ foot }: House, { x0, x1, top }: Entrance): Opening => [x0, x1, foot, top];

/** 牆上退進去的一格：兩側與天花板、留著門洞的後牆。 */
export function niche({ parts }: House, opening: Opening, back: number, color: number, doors: readonly Opening[]): void {
  parts.trim.push(reveals(opening, 0, -back, color), wall(opening, back, shade(color, 0.95), doors, 0.1));
}

/** 退進去的門口：兩側（有嵌板）與天花板、留著門洞的後牆、地板與下到人行道的石階。牆上的洞是牆自己留的。 */
export function entrance(house: House, entry: Entrance): Spot[] {
  const { parts, foot, detail } = house;
  const { x0, x1, top, floor, lip, back, lining: color, stone, doors, tread = 1, stairs = [x0, x1], casing, arch = 0 } = entry;
  niche(house, [x0, x1, foot, top], back, color, doors);
  parts.stone.push(only(block(x0, x1, floor - 0.1, floor, back, lip - 0.5, stone), 'up'));
  if (detail === 'high') {
    for (const [from, to] of [[[x0, 0], [x0, back]], [[x1, back], [x1, 0]]] as const) {
      facet(house, from, to, (side) => {
        const [low, high, edge] = [floor + 0.3, top - 0.5, arch + 0.4];
        for (const [a, b] of [[low, low + 2.6], [low + 2.9, high]] as const) {
          sunkPanel(side, [edge, side.wide - edge, a, b], 0, shade(color, 0.94), shade(color, 1.04));
        }
      });
    }
  }
  if (casing !== undefined) {
    doorCasing(house, [x0, x1, foot, top], casing);
  }
  return steps(house, { x0: stairs[0], x1: stairs[1], floor, lip, color: stone, tread });
}

/** 牆上開口兩旁與上面的飾板，蓋住木板切斷的地方。 */
function doorCasing({ parts, detail }: House, [x0, x1, y0, y1]: Opening, color: number): void {
  parts.trim.push(
    ...[[x0 - 0.42, x0 + 0.01], [x1 - 0.01, x1 + 0.42]].map(([left = 0, right = 0]) => thin(detail, post, left, right, y0, y1 - 0.3, 0, 0.18, color)),
    slab(x0 - 0.42, x1 + 0.42, y1 - 0.3, y1 + 0.36, 0, 0.2, color),
  );
}

const IRON = 0x2b2d2e;

/** 石階從哪裡到哪裡，與階鼻連成的那條斜線；treads 是 entrance 回傳的。 */
function slopeOf(treads: readonly Spot[]): { readonly begin: number; readonly end: number; readonly low: number; readonly nose: (z: number) => number } {
  const [[begin, floor], [end, low]] = [treads[0] ?? [0, 0], treads.at(-1) ?? [0, 0]];
  return { begin, end, low, nose: (z) => lerp(floor, low, Math.max(0, z - begin) / (end - begin)) };
}

/** 石階邊的鐵扶手，離階鼻 2.9 ft；柱腳比階鼻高 foot（站在矮牆上），或低一階（站在石階上）。 */
export function handrail({ parts }: House, x: number, treads: readonly Spot[], foot = -0.6): void {
  const { begin, end, nose } = slopeOf(treads);
  const [from, to] = [Math.max(0, begin) + 0.2, end - 0.2];
  const top = (z: number): number => nose(z) + 2.9;
  parts.metal.push(
    bar([x, top(from), from], [x, top(to), to], 0.14, IRON),
    ...[from, (from + to) / 2, to].map((z) => only(block(x - 0.05, x + 0.05, nose(z) + foot, top(z), z - 0.05, z + 0.05, IRON), 'front', 'left', 'right')),
  );
}

/** 石階兩旁的矮牆：頂面順著石階斜下去，最前面是一根方墩；四階以上，牆頂再加一道鐵扶手。 */
export function stepWall(house: House, x0: number, x1: number, treads: readonly Spot[], color: number): void {
  const { parts, foot, detail } = house;
  const { begin, end, low, nose } = slopeOf(treads);
  const up = 1.1;
  const [near, stop] = [Math.max(0, begin), end - 0.4];
  const along = [-0.1, ...(near > 0.05 ? [near] : []), stop].map((z): Spot => [z, nose(z) + up]);
  parts.stucco.push(
    extruded(x0, x1, [[-0.1, foot], ...along, [stop, foot]], color),
    only(block(x0 - 0.12, x1 + 0.12, foot, low + up + 0.8, end - 0.7, end + 0.2, color), 'front', 'back', 'left', 'right'),
  );
  parts.stone.push(slab(x0 - 0.22, x1 + 0.22, low + up + 0.8, low + up + 1, end - 0.8, end + 0.3, shade(color, 1.1)));
  if (treads.length >= 4) {
    handrail(house, (x0 + x1) / 2, treads, up);
  }
  if (detail === 'high') {
    const cap = pairs(along).map(([[z0, y0], [z1, y1]]) => extruded(x0 - 0.08, x1 + 0.08, [[z0, y0], [z0, y0 + 0.14], [z1, y1 + 0.14], [z1, y1]], shade(color, 1.1)));
    parts.stone.push(...cap);
  }
}

interface DoorLook {
  readonly color: number;
  readonly trim: number;
  /** 上半截的玻璃多高的地方開始（從門檻算）；不給就是整片木板。 */
  readonly glass?: number;
  /** 門的上面一格氣窗多高。 */
  readonly transom?: number;
}

/** 一扇大門（門面在 z）：門框、嵌板、上半截的玻璃、氣窗、門把與信箱口。 */
export function frontDoor(house: House, [x0, x1, y0, y1]: Opening, z: number, { color, trim, glass, transom = 0 }: DoorLook): void {
  const { parts, detail, rng } = house;
  const [head, stile, center] = [y1 - transom, 0.42, (x0 + x1) / 2];
  const brass = 0xc9b27a;
  parts.trim.push(
    thin(detail, post, x0 - 0.3, x0, y0, y1, z - 0.05, z + 0.24, trim),
    thin(detail, post, x1, x1 + 0.3, y0, y1, z - 0.05, z + 0.24, trim),
    thin(detail, slab, x0 - 0.3, x1 + 0.3, y1, y1 + 0.34, z - 0.05, z + 0.3, trim),
  );
  if (transom > 0) {
    parts.trim.push(rail(x0, x1, head, head + 0.18, z - 0.05, z + 0.16, trim));
    parts.pane.push(windowPane(x1 - x0, transom - 0.18, -center, head + 0.18, -z, rng(), 0).rotateY(Math.PI));
  }
  const bottom = glass === undefined ? head - 0.4 : y0 + glass;
  const pane: Opening = [x0 + stile, x1 - stile, bottom, head - stile];
  parts.trim.push(wall([x0, x1, y0, head], z, color, glass === undefined ? [] : [pane], 0.12));
  if (glass !== undefined) {
    parts.pane.push(windowPane(pane[1] - pane[0], pane[3] - pane[2], -center, pane[2], -(z - 0.1), rng(), rng()).rotateY(Math.PI));
  }
  const rows = glass === undefined ? [[0.5, 2.5], [2.9, head - y0 - 0.5]] : [[0.5, (glass ?? 3) - 0.3]];
  for (const [low = 0, high = 0] of rows) {
    for (const [a, b] of [[x0 + 0.34, center - 0.1], [center + 0.1, x1 - 0.34]] as const) {
      parts.trim.push(thin(detail, slab, a, b, y0 + low, y0 + high, z, z + 0.05, shade(color, 1.16)));
    }
  }
  if (detail === 'high') {
    parts.metal.push(
      slab(x1 - 0.3, x1 - 0.14, y0 + 2.9, y0 + 3.5, z, z + 0.16, brass),
      slab(x0 + 0.1, x1 - 0.1, y0 + 0.06, y0 + 0.42, z, z + 0.03, brass),
      slab(center - 0.4, center + 0.4, y0 + 2.55, y0 + 2.76, z + 0.05, z + 0.1, brass),
    );
  }
}

// ── 車庫 ─────────────────────────────────────────────────────────────────

export interface Garage {
  readonly x0: number;
  readonly x1: number;
  readonly height: number;
  /** 門：嵌板的捲門、對開的木門、一條一條的捲門。 */
  readonly style: 'panels' | 'carriage' | 'slats';
  readonly color: number;
  readonly trim: number;
}

/** 門往裡退多深。 */
const GARAGE_BACK = -2.6;
const garageFloor = (house: House, { x0, x1 }: Garage): number => house.ground((x0 + x1) / 2) + 0.05;
/** 牆上留給車庫的洞。 */
export const garageHole = (house: House, garage: Garage): Opening => [garage.x0, garage.x1, house.foot, garageFloor(house, garage) + garage.height];

/** 車庫：水平的門檻、從斜的人行道扭到門檻的混凝土斜面、門前的排水溝、退在裡面的門。牆上的洞是牆自己留的。 */
export function garageBay(house: House, garage: Garage): void {
  const { parts, detail, ground, rng } = house;
  const { x0, x1, height, style, color, trim } = garage;
  const floor = garageFloor(house, garage);
  const [back, top, center] = [GARAGE_BACK, floor + height, (x0 + x1) / 2];
  const [columns, rows] = detail === 'low' ? [4, 2] : [8, 5];
  // 斜面：z = 0 那條邊就是人行道，越往裡越平。
  const at = (column: number, row: number): Vector3 => {
    const [x, t] = [lerp(x0, x1, column / columns), row / rows];
    return new Vector3(x, lerp(ground(x), floor, t * t * (3 - 2 * t)), back * t);
  };
  const cells = Array.from({ length: columns * rows }, (_, index) => [index % columns, Math.floor(index / columns)] as const);
  parts.stone.push(
    polygons(cells.map(([column, row]) => [at(column, row), at(column + 1, row), at(column + 1, row + 1), at(column, row + 1)]), cells.map(() => shade(0xbdb6a8, 0.95 + 0.08 * rng()))),
  );
  parts.metal.push(only(block(x0 + 0.1, x1 - 0.1, floor - 0.1, floor + 0.03, back + 0.08, back + 0.42, 0x55575a), 'up', 'front'));
  doorCasing(house, [x0, x1, house.foot, top], trim);
  // 兩側與天花板、門框與門楣。
  parts.trim.push(
    reveals([x0, x1, house.foot, top], 0, -back, shade(trim, 0.92)),
    post(x0, x0 + 0.34, floor - 0.05, top, back - 0.1, back + 0.3, trim),
    post(x1 - 0.34, x1, floor - 0.05, top, back - 0.1, back + 0.3, trim),
    rail(x0, x1, top - 0.4, top, back - 0.1, back + 0.3, trim),
  );
  const door: Opening = [x0 + 0.34, x1 - 0.34, floor + 0.03, top - 0.4];
  parts.trim.push(panel(...door, back, shade(color, 0.72)));
  if (style === 'carriage') {
    carriageDoors(house, door, color);
  } else if (style === 'slats') {
    const lines = spread(door[2], door[3], detail === 'low' ? 8 : 18);
    parts.trim.push(...pairs(lines).map(([y0, y1]) => only(block(door[0], door[1], y0 + 0.03, y1 - 0.03, back, back + 0.07, shade(color, 0.96 + 0.06 * rng())), 'front', 'up', 'down')));
  } else {
    panelDoor(house, door, color);
  }
  if (detail === 'high') {
    parts.metal.push(slab(center - 0.3, center + 0.3, floor + 1.4, floor + 1.5, back + 0.1, back + 0.22, 0x4a4b4a));
    parts.stains.push(stain(center, x1 - x0 - 1, floor + 0.9, 5, 0.9, back + 0.12, Math.round(5000 * rng())));
  }
}

/** 四段的嵌板捲門，最上面一段是小窗。 */
function panelDoor(house: House, [x0, x1, y0, y1]: Opening, color: number): void {
  const { parts, detail, rng } = house;
  const back = GARAGE_BACK;
  const xs = spread(x0, x1, 4);
  for (const [row, [low, high]] of pairs(spread(y0, y1, 4)).entries()) {
    parts.trim.push(rail(x0, x1, low + 0.02, high - 0.02, back, back + 0.06, color));
    for (const [left, right] of pairs(xs)) {
      const cell: Opening = [left + 0.22, right - 0.22, low + 0.26, high - 0.26];
      if (row === 3) {
        parts.pane.push(windowPane(cell[1] - cell[0], cell[3] - cell[2], -(left + right) / 2, cell[2], -(back + 0.08), rng(), 0).rotateY(Math.PI));
      } else {
        parts.trim.push(thin(detail, slab, ...cell, back + 0.06, back + 0.11, shade(color, 1.06)));
      }
    }
  }
}

/** 對開的木門：直的木板、四邊的框、斜撐，上面一排小窗。 */
function carriageDoors(house: House, [x0, x1, y0, y1]: Opening, color: number): void {
  const { parts, detail, rng } = house;
  const back = GARAGE_BACK;
  const middle = (x0 + x1) / 2;
  const light = y1 - 1.7;
  for (const [left, right, lean] of [[x0, middle - 0.03, 1], [middle + 0.03, x1, -1]] as const) {
    const boards = spread(left, right, detail === 'low' ? 3 : 7);
    parts.trim.push(
      polygons(pairs(boards).map(([a, b]) => quad(a + 0.02, b - 0.02, y0, y1, back + 0.05)), pairs(boards).map(() => shade(color, 0.86 + 0.16 * rng()))),
      ...[y0, light - 0.16, y1 - 0.3].map((y) => thin(detail, rail, left, right, y, y + 0.32, back + 0.05, back + 0.13, color)),
      ...[left, right - 0.34].map((x) => thin(detail, post, x, x + 0.34, y0, y1, back + 0.05, back + 0.14, color)),
      only(bar([lean > 0 ? left + 0.3 : right - 0.3, y0 + 0.3, back + 0.08], [lean > 0 ? right - 0.3 : left + 0.3, light - 0.1, back + 0.08], 0.26, color), 'left', 'right', 'up', 'down'),
    );
    for (const [a, b] of pairs(spread(left + 0.34, right - 0.34, 3))) {
      parts.pane.push(windowPane(b - a - 0.14, 1.12, -(a + b) / 2, light + 0.2, -(back + 0.09), rng(), 0).rotateY(Math.PI));
    }
  }
}
