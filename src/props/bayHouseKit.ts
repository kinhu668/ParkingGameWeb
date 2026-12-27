// 2-3 彩色排屋（bayHomes.ts）共用的零件：牆板、上下拉窗、凸窗、簷口與托座、屋頂。門口與車庫在 bayHouseEntry.ts。
// 每一棟在自己的座標裡做好再搬到定位：x 從左邊界 0 到右邊界 wide，正面的牆是 z = 0、朝 +Z，
// y = 0 是這塊地正中間的人行道。人行道是斜的（ground），房子完全水平。單位是英尺。
import { Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { createYardParts, shingles, siding, type YardParts } from './backyardHouses';
import { ashlar, bracket, molding, reveals, roofing } from './northKit';
import { block, lerp, only, polygons, shade, type Point } from './partShapes';
import { place, post, quad, rail, slab, spread, thin, type Spot } from './plazaStores';
import { addParts, panel, shell, stain, tube, wall, type BuildingBlock, type Opening } from './storefrontKit';
import { windowPane } from './windowGlass';

/** 套件的零件，加上看得進去的窗玻璃（windowGlass.ts，自己一種材質）。 */
interface HomeParts extends YardParts {
  readonly pane: BufferGeometry[];
}

export const createHomeParts = (): HomeParts => ({ ...createYardParts(), pane: [] });

/** 正在蓋的這一棟。 */
export interface House {
  readonly parts: HomeParts;
  /** 正面伸出牆外的部分（solid），擋跟車鏡頭用。 */
  readonly solids: BuildingBlock[];
  readonly detail: VehicleDetail;
  readonly lampsLit: boolean;
  readonly rng: Rng;
  readonly wide: number;
  /** 正面最高的那一道簷。 */
  readonly top: number;
  /** 兩邊的鄰居蓋住我的側牆到多高（左、右）；沒有鄰居就是 foot，那一面的牆由那一棟自己做。 */
  readonly beside: Spot;
  /** 門口的人行道在 x 那裡多高。 */
  readonly ground: (x: number) => number;
  /** 地基的底：門口最低的地方再往下一點。 */
  readonly foot: number;
}

/** 房子往後面多深。 */
export const DEEP = 46;
/** 線腳的白漆。 */
export const WHITE = 0xf3ede1;
/** 屋瓦一排多高、一片多寬。 */
export const tileSize = (detail: VehicleDetail): Spot => (detail === 'low' ? [2.4, 14] : [0.95, 5]);

// ── 擺放 ─────────────────────────────────────────────────────────────────

/** 折線上前後兩點一組。 */
export const pairs = <T,>(path: readonly T[]): (readonly [T, T])[] => path.slice(1).map((to, index) => [path[index] ?? to, to] as const);

/** 平面圖上從 from 到 to（從外面看由左到右）的一面：在原點朝 +Z 做好，x 從 0 到這一面的長度。 */
export function facet(house: House, from: Spot, to: Spot, build: (side: House) => void): void {
  const parts = createHomeParts();
  const wide = Math.hypot(to[0] - from[0], to[1] - from[1]);
  build({ ...house, parts, solids: [], wide, ground: (x) => house.ground(lerp(from[0], to[0], x / wide)) });
  place(house.parts, parts, from, to);
}

/** 折線的每一面各做一次。 */
export const facets = (house: House, path: readonly Spot[], build: (side: House) => void): void => pairs(path).forEach(([from, to]) => facet(house, from, to, build));

/** 另外做的一組，整組搬到 at。 */
export function moved(house: House, [x, y, z]: Point, build: (parts: HomeParts) => void): void {
  const parts = createHomeParts();
  build(parts);
  addParts(house.parts, parts, (piece) => piece.translate(x, y, z));
}

/** 伸出牆面的一塊（凸窗、門廊的頂、陽台）：跟車鏡頭要停在它前面。離地 9 ft 以下鏡頭碰不到，不算。 */
export const solid = ({ solids }: House, [x0, x1]: Spot, front: number, [low, high]: Spot): void => {
  solids.push({ x0, x1, front, back: 0, base: Math.max(low, 9.1), top: high });
};

// ── 形狀 ─────────────────────────────────────────────────────────────────

/** 從 (x0, y) 到 (x1, y)、中間高出 rise 的圓弧，由左到右；rise 是跨度的一半就是半圓。 */
export function arc(x0: number, x1: number, y: number, rise: number, steps: number): Spot[] {
  const half = (x1 - x0) / 2;
  const radius = (half * half + rise * rise) / (2 * rise);
  const sweep = Math.asin(Math.min(1, half / radius));
  return spread(-sweep, sweep, steps).map((angle): Spot => [x0 + half + Math.sin(angle) * radius, y + rise - radius + Math.cos(angle) * radius]);
}

/** 上下兩條點數一樣的折線中間的面，朝 +Z。 */
export const strip = (low: readonly Spot[], high: readonly Spot[], z: number, color: number): BufferGeometry =>
  polygons(
    pairs(low).map(([[ax, ay], [bx, by]], index) => {
      const [[cx, cy], [dx, dy]] = [high[index + 1] ?? [bx, by], high[index] ?? [ax, ay]];
      return [new Vector3(ax, ay, z), new Vector3(bx, by, z), new Vector3(cx, cy, z), new Vector3(dx, dy, z)];
    }),
    color,
  );

/** 立面上的折線往裡拉出的一條邊：由左到右朝上，由右到左朝下。 */
export const ribbon = (path: readonly Spot[], back: number, front: number, color: number): BufferGeometry =>
  polygons(
    pairs(path).map(([[ax, ay], [bx, by]]) => {
      const [near, far] = bx >= ax ? [front, back] : [back, front];
      return bx >= ax
        ? [new Vector3(ax, ay, near), new Vector3(bx, by, near), new Vector3(bx, by, far), new Vector3(ax, ay, far)]
        : [new Vector3(ax, ay, far), new Vector3(bx, by, far), new Vector3(bx, by, near), new Vector3(ax, ay, near)];
    }),
    color,
  );

/** 弧頂的開口：方洞的上面兩個角補起來，與往裡 deep 的弧形頂面。 */
export function archFill(curve: readonly Spot[], top: number, z: number, deep: number, color: number): BufferGeometry[] {
  return [strip(curve, curve.map(([x]): Spot => [x, top]), z, color), ribbon([...curve].reverse(), z - deep, z, shade(color, 0.86))];
}

/** 拱腳到地面：拱底下兩邊的牆，跟拱一樣厚。 */
export const archJambs = ([x0, x1]: Spot, [foot, spring]: Spot, z: number, deep: number, color: number): BufferGeometry[] => [
  only(block(x0 - 0.1, x0 + 0.02, foot, spring, z - deep, z, color), 'right'),
  only(block(x1 - 0.02, x1 + 0.1, foot, spring, z - deep, z, color), 'left'),
];

/** 一圈一圈的平面折線（從外面看由左到右），由下往上接成面。 */
export function loft(rings: readonly (readonly [path: readonly Spot[], y: number])[], color: number | readonly number[]): BufferGeometry {
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  for (const [step, [[low, y0], [high, y1]]] of pairs(rings).entries()) {
    for (const [index, [[ax, az], [bx, bz]]] of pairs(low).entries()) {
      const [[cx, cz], [dx, dz]] = [high[index + 1] ?? [bx, bz], high[index] ?? [ax, az]];
      const corners = [new Vector3(ax, y0, az), new Vector3(bx, y0, bz), new Vector3(cx, y1, cz), new Vector3(dx, y1, dz)];
      // 收到一點的那一圈：剩下三角形。
      faces.push(Math.hypot(cx - dx, cz - dz) < 0.001 ? corners.slice(0, 3) : corners);
      colors.push(typeof color === 'number' ? color : (color[step] ?? 0xffffff));
    }
  }
  return polygons(faces, colors);
}

/** 側面的輪廓（z、y，從 +X 看逆時針）沿著 X 拉成一塊；每一點都要從第一點看得到。 */
export function extruded(x0: number, x1: number, outline: readonly Spot[], color: number): BufferGeometry {
  const at = (x: number, [z, y]: Spot): Vector3 => new Vector3(x, y, z);
  const rim = pairs<Spot>([...outline, outline[0] ?? [0, 0]]).map(([from, to]) => [at(x1, from), at(x0, from), at(x0, to), at(x1, to)]);
  return polygons([outline.map((point) => at(x1, point)), [...outline].reverse().map((point) => at(x0, point)), ...rim], color);
}

/** 平面折線往中間收：左右收到 squeeze 倍，前後收到 pull 倍。 */
export function shrunk(path: readonly Spot[], squeeze: number, pull: number): Spot[] {
  const [first, last] = [path[0]?.[0] ?? 0, path.at(-1)?.[0] ?? 0];
  const middle = (first + last) / 2;
  return path.map(([x, z]): Spot => [middle + (x - middle) * squeeze, z * pull]);
}

/** 突出牆面的一條：low 只有正面與看得到的那一面（高過頭的看底、低的看頂）。 */
export const ledge = (detail: VehicleDetail, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number): BufferGeometry =>
  detail === 'low' ? only(block(x0, x1, y0, y1, z0, z1, color), 'front', y0 > 9 ? 'down' : 'up') : slab(x0, x1, y0, y1, z0, z1, color);

// ── 牆與窗 ───────────────────────────────────────────────────────────────

/** 雨淋板的牆，扣掉窗洞；gaps 是門口、車庫這些自己有側面的洞。 */
export function boardWall({ parts, detail, rng }: House, [x0, x1, y0, y1]: Opening, color: number, holes: readonly Opening[] = [], gaps: readonly Opening[] = []): void {
  const cut = shade(color, 0.8);
  parts.trim.push(
    siding([y0, y1], () => [x0, x1], color, [...holes, ...gaps], detail, rng, []),
    // low 的木板沒有底面：後面墊一層暗的，板縫才不會透光。
    ...(detail === 'low' ? solidCells([x0, x1, y0, y1], [...holes, ...gaps]).map(([a, b, c, d]) => panel(a, b, c, d, -0.02, shade(color, 0.5))) : []),
    ...holes.map((hole) => reveals(hole, 0, 0.5, shade(color, 0.86))),
    // 洞的兩側：木板切斷的端面；洞頂不足一塊板高的那條縫。
    ...gaps.flatMap(([a, b, c, d]) => [a - 0.02, b].map((x) => post(x, x + 0.02, Math.max(c, y0), Math.min(d, y1), 0, 0.08, cut))),
    ...[...holes, ...gaps].filter(([, , , d]) => d < y1 - 0.1).map(([a, b, , d]) => panel(a, b, d, Math.min(d + 0.6, y1), 0.005, cut)),
  );
}

/** 灰泥的牆，窗洞比木板牆深。 */
export function plasterWall({ parts }: House, area: Opening, color: number, holes: readonly Opening[] = [], gaps: readonly Opening[] = []): void {
  const cells = solidCells(area, [...holes, ...gaps]);
  parts.stucco.push(polygons(cells.map(([a, b, c, d]) => quad(a, b, c, d, 0)), color), ...holes.map((hole) => reveals(hole, 0, 0.7, shade(color, 0.88))));
}

/** 灰泥畫出石縫的牆（一樓的牆座）。 */
export function stoneWall({ parts, detail, rng }: House, area: Opening, color: number, holes: readonly Opening[] = [], gaps: readonly Opening[] = []): void {
  const size = detail === 'low' ? [9, 1.8] as const : [2.7, 1.15] as const;
  parts.stucco.push(...solidCells(area, [...holes, ...gaps]).map((cell) => ashlar(cell, 0, color, size, rng)), ...holes.map((hole) => reveals(hole, 0, 0.7, shade(color, 0.88))));
}

/** 木瓦的牆：一排一排、每一片深淺不同。 */
export function shingleWall({ parts, detail, rng }: House, area: Opening, color: number, holes: readonly Opening[] = [], gaps: readonly Opening[] = []): void {
  const size = detail === 'low' ? [1.2, 7] as const : [0.62, 0.95] as const;
  const at = (x: number, y: number): Vector3 => new Vector3(x, y, 0.02);
  parts.trim.push(
    ...solidCells(area, [...holes, ...gaps]).map(([a, b, c, d]) => shingles([at(a, c), at(b, c), at(b, d), at(a, d)], [shade(color, 0.98), shade(color, 1.06)], size, rng)),
    ...holes.map((hole) => reveals(hole, 0.02, 0.5, shade(color, 0.86))),
  );
}

/** 一片牆扣掉開口剩下的一格一格。 */
function solidCells([x0, x1, y0, y1]: Opening, openings: readonly Opening[]): Opening[] {
  const cuts = (values: readonly number[], from: number, to: number): number[] => [...new Set([from, to, ...values.filter((value) => value > from && value < to)])].sort((a, b) => a - b);
  const [xs, ys] = [cuts(openings.flatMap(([a, b]) => [a, b]), x0, x1), cuts(openings.flatMap(([, , c, d]) => [c, d]), y0, y1)];
  return pairs(ys)
    .flatMap(([low, high]) => pairs(xs).map(([left, right]): Opening => [left, right, low, high]))
    .filter(([left, right, low, high]) => !openings.some(([a, b, c, d]) => left >= a && right <= b && low >= c && high <= d));
}

/** 一面牆連同上面的窗；build 是牆的做法（木板、灰泥、木瓦）。 */
export function windowWall(house: House, build: typeof boardWall, area: Opening, color: number, holes: readonly Opening[], look: WindowLook, gaps: readonly Opening[] = []): void {
  build(house, area, color, holes, gaps);
  holes.forEach((hole) => windowAt(house, hole, look));
}

/** 排成格子的窗洞：每一段左右配每一段上下。 */
export const grid = (spans: readonly Spot[], heights: readonly Spot[]): Opening[] => heights.flatMap(([low, high]) => spans.map(([left, right]): Opening => [left, right, low, high]));

export interface WindowLook {
  /** 窗套與窗扇的顏色。 */
  readonly casing: number;
  readonly sash: number;
  /** 窗套多寬。 */
  readonly width?: number;
  /** 窗頂：只有窗套、上面一道小簷，或小簷上再一個三角楣。 */
  readonly head?: 'plain' | 'cap' | 'gable';
  /** 弧頂的窗：中間比兩邊高多少。 */
  readonly arch?: number;
  /** 上面那扇分成幾格（直的、橫的）；對開窗是整扇。 */
  readonly lights?: Spot;
  /** 對開的窗，不是上下拉的。 */
  readonly casement?: boolean;
}

/** 牆上的一扇窗（牆面 z = 0，洞是牆自己留的）：窗套、窗台、窗頂、窗扇與後面的房間。 */
export function windowAt({ parts, detail, rng }: House, [x0, x1, y0, y1]: Opening, look: WindowLook): void {
  const { casing, sash, width = 0.38, head = 'cap', arch = 0, lights, casement = false } = look;
  const [left, right, center] = [x0 - width, x1 + width, (x0 + x1) / 2];
  const spring = y1 - arch;
  const cap = y1 + width;
  parts.trim.push(
    thin(detail, post, left, x0, y0, spring, 0, 0.18, casing),
    thin(detail, post, x1, right, y0, spring, 0, 0.18, casing),
    // 比牆洞的底高一點點，兩片才不會互相閃。
    ledge(detail, left - 0.14, right + 0.14, y0 - 0.2, y0 + 0.02, -0.3, 0.4, casing),
    thin(detail, slab, left + 0.06, right - 0.06, y0 - 0.55, y0 - 0.2, 0, 0.14, shade(casing, 0.92)),
  );
  if (arch > 0) {
    const steps = detail === 'low' ? 4 : 8;
    const [inner, outer, hood] = [arc(x0, x1, spring, arch, steps), arc(left, right, spring, arch + width, steps), arc(left - 0.1, right + 0.1, spring + 0.1, arch + width + 0.12, steps)];
    parts.trim.push(
      ...archFill(inner, y1 + 0.02, 0.02, 0.3, shade(casing, 0.95)),
      strip(inner, outer, 0.18, casing),
      strip(outer, hood, 0.42, casing),
      ribbon(hood, 0, 0.42, casing),
      ribbon([...outer].reverse(), 0.18, 0.42, shade(casing, 0.85)),
    );
    if (detail === 'high') {
      parts.trim.push(slab(center - 0.22, center + 0.22, y1 - 0.1, cap + 0.3, 0.18, 0.55, casing));
    }
  } else if (head === 'plain') {
    parts.trim.push(thin(detail, slab, left, right, y1, cap, 0, 0.2, casing));
  } else {
    parts.trim.push(
      thin(detail, slab, left, right, y1, cap + 0.12, 0, 0.18, casing),
      ledge(detail, left - 0.16, right + 0.16, cap + 0.12, cap + 0.34, 0, 0.55, casing),
    );
  }
  if (head === 'gable') {
    pediment(parts, [left - 0.16, right + 0.16], cap + 0.34, (right - left) * 0.24, 0.5, 0.17, casing, shade(casing, 0.94));
  }
  // 窗扇：上下拉的窗，上面那片在前、下面那片退後一點，中間重疊；對開的窗是一整片。
  const middle = lerp(y0, y1, 0.5);
  const [front, behind, stile, low] = [-0.1, -0.24, 0.17, casement ? y0 : middle];
  const upper = quadFrame([x0, x1, low, y1], stile, front);
  const lower = casement ? [quad(center - 0.12, center + 0.12, y0, y1, front)] : quadFrame([x0, x1, y0, middle + stile], stile, behind);
  const bars = lights === undefined ? [] : [
    ...spread(x0, x1, lights[0]).slice(1, -1).map((x) => quad(x - 0.04, x + 0.04, low, y1, front - 0.02)),
    ...spread(low, y1, lights[1]).slice(1, -1).map((y) => quad(x0, x1, y - 0.04, y + 0.04, front - 0.02)),
  ];
  parts.trim.push(polygons([...upper, ...lower, ...bars], sash));
  if (detail === 'high') {
    if (!casement) {
      parts.trim.push(only(block(x0, x1, middle - 0.02, middle + stile, behind, front, shade(sash, 0.7)), 'down'));
    }
    parts.stains.push(stain(center, x1 - x0 + width, y0 - 0.22, 3, 2.4, 0.09, Math.round(9000 * rng())));
  }
  const blind = rng();
  parts.pane.push(windowPane(x1 - x0, y1 - y0, -center, y0, 0.34, rng(), blind < 0.35 ? 0 : blind).rotateY(Math.PI));
}

/** 三角楣：底在 y、高 rise、往外凸 out；兩條斜的線腳 thick 厚，中間的板退後一點。 */
export function pediment(parts: HomeParts, [x0, x1]: Spot, y: number, rise: number, out: number, thick: number, trim: number, fill: number): void {
  const center = (x0 + x1) / 2;
  const outline: Spot[] = [[x0, y], [center, y + rise], [x1, y]];
  const inner = outline.map(([x, high], index): Spot => [lerp(x, center, (thick * 1.9) / (center - x0)), index === 1 ? high - thick * 1.25 : high]);
  parts.trim.push(
    polygons([[new Vector3(x0, y, out * 0.6), new Vector3(x1, y, out * 0.6), new Vector3(center, y + rise, out * 0.6)]], fill),
    ribbon(outline, 0, out, trim),
    strip(inner, outline, out, trim),
    ribbon([...inner].reverse(), out * 0.6, out, shade(trim, 0.8)),
  );
}

/** 四邊框的正面，朝 +Z。 */
function quadFrame([x0, x1, y0, y1]: Opening, width: number, z: number): Vector3[][] {
  return [quad(x0, x1, y1 - width, y1, z), quad(x0, x1, y0, y0 + width, z), quad(x0, x0 + width, y0 + width, y1 - width, z), quad(x1 - width, x1, y0 + width, y1 - width, z)];
}

/** 嵌板：一塊底、四周凸起的框，中間一塊再凸一點；low 只有兩層。 */
export function sunkPanel({ parts, detail }: House, [x0, x1, y0, y1]: Opening, z: number, frame: number, fill: number): void {
  const edge = 0.16;
  parts.trim.push(
    thin(detail, slab, x0, x1, y0, y1, z, z + 0.05, frame),
    thin(detail, slab, x0 + edge, x1 - edge, y0 + edge, y1 - edge, z + 0.05, z + 0.1, fill),
  );
}

// ── 凸窗 ─────────────────────────────────────────────────────────────────

/** 凸窗在平面圖上的折線，從左邊的牆到右邊的牆：斜角的、方的。 */
export const angledBay = (x0: number, x1: number, out: number, run = out * 0.8): Spot[] => [[x0, 0], [x0 + run, out], [x1 - run, out], [x1, 0]];
export const squareBay = (x0: number, x1: number, out: number): Spot[] => [[x0, 0], [x0, out], [x1, out], [x1, 0]];

interface BayStorey {
  readonly path: readonly Spot[];
  /** 這一層牆的上下、窗的上下。 */
  readonly wall: Spot;
  readonly glass: Spot;
  readonly body: number;
  /** 窗下嵌板的顏色；不給就沒有嵌板。 */
  readonly inset?: number;
  readonly look: WindowLook;
  /** 一扇窗大約佔多寬。 */
  readonly pitch?: number;
  /** 轉角留多寬；寬的話是一道扁柱，窄的是一根細圓柱。 */
  readonly corner?: number;
  /** 牆是灰泥的（不給就是木板）。 */
  readonly plaster?: boolean;
}

/** 凸窗的一層：每一面一扇窗（寬的那面兩扇以上）、窗下的嵌板、轉角的柱子。 */
export function bayStorey(house: House, { path, wall: [low, high], glass: [sill, head], body, inset, look, pitch = 3.6, corner = 0.2, plaster = false }: BayStorey): void {
  const { parts, detail } = house;
  const { width = 0.38, casing } = look;
  const pilaster = corner > 0.3;
  const [xs, zs] = [path.map(([x]) => x), path.map(([, z]) => z)];
  solid(house, [Math.min(...xs), Math.max(...xs)], Math.max(...zs), [low, high]);
  facets(house, path, (side) => {
    // 扣掉轉角的柱子與窗套，剩不到一呎多的側面就不開窗。
    const count = side.wide - 2 * (corner + width) < 1.2 ? 0 : Math.max(1, Math.round(side.wide / pitch));
    const cell = (side.wide - corner * 2) / count;
    const holes = Array.from({ length: count }, (_, index): Opening => [corner + index * cell + width, corner + (index + 1) * cell - width, sill, head]);
    (plaster ? plasterWall : flushWall)(side, [0, side.wide, low, high], body, holes);
    for (const hole of holes) {
      windowAt(side, hole, look);
      if (inset !== undefined && sill - low > 1.6) {
        sunkPanel(side, [hole[0] - width + 0.06, hole[1] + width - 0.06, low + 0.3, sill - 0.75], 0, casing, inset);
      }
    }
    if (pilaster) {
      side.parts.trim.push(...[0, side.wide - corner].map((x) => thin(detail, post, x, x + corner, low, high, 0, 0.14, casing)));
      if (detail === 'high' && inset !== undefined) {
        side.parts.trim.push(...[0, side.wide - corner].map((x) => panel(x + corner * 0.3, x + corner * 0.7, sill, head, 0.15, inset)));
      }
    }
  });
  if (!pilaster) {
    parts.trim.push(...path.slice(1, -1).map(([x, z]) => tube(0.17, 0.17, high - low, x, low, z, casing, detail === 'low' ? 4 : 8)));
  }
}

/** 凸窗自己的小屋頂：從簷口斜斜收到牆上，一排一排的瓦，簷邊一條封板。 */
export function bayRoof({ parts, detail }: House, path: readonly Spot[], y: number, rise: number, [dark, light]: Spot, trim: number): void {
  const rows = detail === 'low' ? 2 : 5;
  const [outer, inner] = [shrunk(path, 1.12, 1.2), shrunk(path, 0.84, 0.03)];
  const ring = (t: number): Spot[] => outer.map(([x, z], index): Spot => [lerp(x, inner[index]?.[0] ?? x, t), lerp(z, inner[index]?.[1] ?? z, t)]);
  const steps = spread(0, 1, rows);
  parts.gravel.push(loft(steps.map((t) => [ring(t), y + 0.3 + rise * t]), steps.slice(1).map((_, index) => (index % 2 === 0 ? dark : light))));
  parts.trim.push(loft([[path, y - 0.05], [outer, y], [outer, y + 0.3]], [shade(trim, 0.85), trim]));
}

/** 平的木牆（凸窗的每一面都窄，看不出木板）。 */
const flushWall = ({ parts }: House, area: Opening, color: number, holes: readonly Opening[]): void => {
  parts.trim.push(wall(area, 0, color, holes, 0.5));
};

/** 牆腳的石座：頂是水平的，底埋進斜的地裡；碰到門口、車庫就斷開。 */
export function plinth({ parts, wide, foot, detail }: House, top: number, color: number, gaps: readonly Opening[] = []): void {
  const stops = [0, ...[...gaps].sort((a, b) => a[0] - b[0]).flatMap(([a, b]) => [a, b]), wide];
  for (let index = 0; index + 1 < stops.length; index += 2) {
    const [left, right] = [stops[index] ?? 0, stops[index + 1] ?? 0];
    if (right - left > 0.05) {
      parts.stone.push(only(block(left, right, foot, top, 0, 0.2, color), 'front', 'up', ...(detail === 'low' ? [] : ['left', 'right'] as const)));
    }
  }
}

/** 正面兩邊的牆角板；比牆腳的石板往裡一點點，兩片的側面才不會互相閃。 */
export function cornerBoards({ parts, wide }: House, y0: number, y1: number, color: number, width = 0.5): void {
  parts.trim.push(...[0.02, wide - width - 0.02].map((x) => post(x, x + width, y0, y1, 0, 0.17, color)));
}

// ── 線腳與簷口 ───────────────────────────────────────────────────────────

/** 沿著折線的一條線腳：剖面從 y 算起；low 隔一點取一點。 */
export function band({ parts, detail }: House, path: readonly Spot[], profile: readonly Spot[], y: number, color: number): void {
  const kept = detail === 'low' ? profile.filter((_, index) => index % 2 === 0 || index === profile.length - 1) : profile;
  parts.trim.push(molding(path, kept.map(([out, up]): Spot => [out, y + up]), color));
}

/** 樓層之間的腰線。 */
export const BELT: readonly Spot[] = [[0, 0], [0.16, 0], [0.16, 0.34], [0.3, 0.4], [0.42, 0.52], [0.42, 0.66], [0.02, 0.78]];

interface Eaves {
  readonly path: readonly Spot[];
  /** 從哪裡開始、簷頂多高；往外凸多少。 */
  readonly span: Spot;
  readonly out: number;
  /** 線腳、簷板、托座的顏色。 */
  readonly colors: readonly [number, number, number];
  /** 托座大約多遠一個（0 = 沒有）、多寬。 */
  readonly pitch: number;
  readonly width?: number;
  /** 簷下的一排小齒。 */
  readonly dentils?: boolean;
}

/** 簷口：簷板、托座、往外凸的線腳與鐵皮的頂，沿著正面與凸窗走。 */
export function eaves(house: House, { path, span: [from, top], out, colors: [trim, board, corbel], pitch, width = 0.42, dentils = false }: Eaves): void {
  const { parts, detail } = house;
  const [low, under] = [from + 0.34, top - 0.95];
  const full: readonly (readonly [number, number, number])[] = [
    [0, low - 0.34, trim], [0.24, low - 0.28, trim], [0.34, low - 0.08, trim], [0.34, low, trim], [0.12, low + 0.03, board], [0.12, under, shade(trim, 0.9)],
    [out * 0.62, under, trim], [out * 0.62, under + 0.2, trim], [out * 0.82, under + 0.46, trim], [out, under + 0.6, trim], [out, under + 0.8, 0x9a978d], [0, top, 0],
  ];
  const kept = detail === 'low' ? full.filter((_, index) => [0, 3, 4, 5, 9, 10, 11].includes(index)) : full;
  const profile = kept.map(([reach, y]): Spot => [reach, y]);
  parts.trim.push(molding(path, profile, kept.map(([, , color]) => color)));
  // 兩端切平：看得到線腳的剖面。
  const [first, last]: Spot[] = [path[0] ?? [0, 0], path.at(-1) ?? [0, 0]];
  const cap = ([x, z]: Spot = [0, 0]): Vector3[] => [new Vector3(x, top, z), ...profile.slice(0, -1).map(([reach, y]) => new Vector3(x, y, z + reach))];
  parts.trim.push(polygons([cap(first), cap(last).reverse()], shade(trim, 0.9)));
  // 簷頂的蓋板，連同凸窗上面的那一塊；後面是比屋頂高出來的假牆。
  const lid = pairs(path).filter(([[ax], [bx]]) => bx - ax > 0.01).map(([[ax, az], [bx, bz]]) => [new Vector3(ax, top, az), new Vector3(bx, top, bz), new Vector3(bx, top, -0.5), new Vector3(ax, top, -0.5)]);
  parts.trim.push(polygons(lid, 0x9a978d), only(block(first?.[0] ?? 0, last?.[0] ?? 0, top - 3, top, -0.5, 0, shade(board, 0.8)), 'back', 'left', 'right'));
  facets(house, path, (side) => {
    const count = pitch === 0 ? 0 : Math.max(1, Math.round((side.wide - 1) / pitch / (detail === 'low' ? 1.7 : 1)));
    if (count > 0 && side.wide > 1.6) {
      const [y0, tall, reach] = [low + 0.1, under - low - 0.1, out * 0.56];
      const outline: Spot[] = detail === 'low'
        ? [[0.24, y0], [0.42, y0 + tall * 0.5], [reach, under]]
        : [[0.24, y0], [0.36, y0 + tall * 0.14], [0.4, y0 + tall * 0.42], [0.58, y0 + tall * 0.6], [reach * 0.92, y0 + tall * 0.8], [reach, under]];
      side.parts.trim.push(...spread(0.55, side.wide - 0.55, count).map((x) => bracket(x - width / 2, x + width / 2, 0, outline, corbel)));
    }
    if (dentils && detail === 'high') {
      const teeth = Math.round(side.wide / 0.62);
      const step = side.wide / teeth;
      side.parts.trim.push(...Array.from({ length: teeth }, (_, index) => only(block((index + 0.24) * step, (index + 0.76) * step, under - 0.34, under, 0.12, 0.42, trim), 'front', 'left', 'right', 'down')));
    }
  });
}

// ── 屋頂與側牆 ───────────────────────────────────────────────────────────

export interface Gable {
  /** 屋頂的左右、後前（正面伸出去多少）、屋簷與屋脊多高。 */
  readonly span: Spot;
  readonly depth: Spot;
  readonly eave: number;
  readonly ridge: number;
  readonly tiles: readonly [number, number];
  /** 屋頂板底面與背後那塊山牆的顏色。 */
  readonly under: number;
}

/** 山牆朝街的斜屋頂：屋脊在正中間往後走，兩面鋪瓦。正面的山牆另外做。 */
export function gableRoof({ parts, detail, rng }: House, { span: [x0, x1], depth: [back, front], eave, ridge, tiles, under }: Gable): void {
  const middle = (x0 + x1) / 2;
  const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
  const size = tileSize(detail);
  const cap = Math.min(0.3, 0.014 * (x1 - x0));
  const drop = (cap * (ridge - eave)) / (middle - x0) + 0.02;
  parts.gravel.push(
    shingles([at(x0, eave, back), at(x0, eave, front), at(middle, ridge, front), at(middle, ridge, back)], tiles, size, rng),
    shingles([at(x1, eave, front), at(x1, eave, back), at(middle, ridge, back), at(middle, ridge, front)], tiles, size, rng),
    // 屋脊的蓋瓦。
    only(block(middle - cap, middle + cap, ridge - drop, ridge + 0.08, back, front, shade(tiles[0], 0.9)), 'left', 'right', 'up', 'front'),
  );
  const [low, high] = [eave - 0.05, ridge - 0.05];
  parts.trim.push(
    polygons([[at(x0, low, 0), at(middle, high, 0), at(middle, high, front), at(x0, low, front)], [at(middle, high, 0), at(x1, low, 0), at(x1, low, front), at(middle, high, front)]], shade(under, 0.8)),
    polygons([[at(x1, eave, back), at(x0, eave, back), at(middle, ridge, back)]], shade(under, 0.9)),
  );
}

/** 四面都斜的屋頂（塔頂、孟莎頂）：下緣與上緣各一個長方形（左、右、後、前），從 y0 到 y1；中間的平頂壓一圈邊。 */
export function hipRoof({ parts, detail, rng }: House, [x0, x1, z0, z1]: Opening, [a0, a1, b0, b1]: Opening, [y0, y1]: Spot, tiles: readonly [number, number], curb: number): void {
  const [low, high] = [[[x0, z1], [x1, z1], [x1, z0], [x0, z0]], [[a0, b1], [a1, b1], [a1, b0], [a0, b0]]] as const;
  const size = detail === 'low' ? [1.6, 9] as const : [0.62, 2.2] as const;
  for (const side of [0, 1, 2, 3] as const) {
    const next = ((side + 1) % 4) as 0 | 1 | 2 | 3;
    const at = ([x, z]: Spot, y: number): Vector3 => new Vector3(x, y, z);
    parts.gravel.push(shingles([at(low[side], y0), at(low[next], y0), at(high[next], y1), at(high[side], y1)], tiles, size, rng));
  }
  parts.trim.push(block(a0 - 0.2, a1 + 0.2, y1 - 0.05, y1 + 0.22, b0 - 0.2, b1 + 0.2, curb));
}

/** 平屋頂：女兒牆、防水層與背後、兩側的牆。 */
export function flatRoof(house: House, { color, top, tone, cap, front = -0.5 }: { readonly color: number; readonly top: number; readonly tone: number; readonly cap: number; readonly front?: number }): void {
  const { parts, wide, detail } = house;
  const deck = top - 2;
  shell(parts, parts.trim, { x0: 0, x1: wide, back: -DEEP, front, base: deck, top, deck, color: shade(color, 0.9), cap: { height: 0.2, out: 0, color: cap } });
  roofing(parts, [0, wide], [-DEEP, 0], deck, tone, detail);
  sideWalls(house, color, top - 0.2);
}

/** 背後的牆，與露在鄰居屋頂上面的側牆，到 high 為止：木板、牆角板、接著鄰居屋頂的那條鐵皮與水痕。屋裡一片暗的，牆上的細縫才不會透出天空。 */
export function sideWalls(house: House, color: number, high: number): void {
  const { parts, wide, foot, beside } = house;
  parts.trim.push(only(block(0, wide, foot, high, -DEEP, 0, shade(color, 0.9)), 'back'));
  parts.matte.push(panel(0, wide, foot, high - 2.4, -7.5, 0x15120f));
  for (const [index, [from, to]] of ([[[0, -DEEP], [0, 0]], [[wide, 0], [wide, -DEEP]]] as const).entries()) {
    const low = beside[index] ?? foot;
    if (low === foot || high - low < 0.4) {
      continue;
    }
    facet(house, from, to, (side) => {
      boardWall(side, [0, side.wide, low, high], shade(color, 0.96));
      side.parts.metal.push(rail(0, side.wide, low - 0.1, low + 0.5, 0, 0.12, 0x8d8f8a));
      side.parts.trim.push(...[0, side.wide - 0.4].map((x) => thin(side.detail, post, x, x + 0.4, low, high, 0, 0.14, shade(color, 1.08))));
      side.parts.stains.push(...[0.2, 0.5, 0.8].map((t, part) => stain(side.wide * t, 7, high - 0.1, 5, Math.min(5, high - low), 0.09, Math.round(700 * high + part * 91 + index * 17))));
    });
  }
}
