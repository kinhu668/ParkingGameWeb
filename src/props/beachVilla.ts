// 4-3 崖頂的房子（beachVillas.ts）共用的零件：一塊一塊的量體、屋頂、架在柱子上的露台、欄杆、煙囪。
// 每一棟在自己的座標裡做：x 往右、正面朝 +Z（看海的那一面），y = 0 是崖頂的地面。單位是英尺。
import { Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { siding, timber } from './backyardHouses';
import { facet, plasterWall, windowAt, type House, type WindowLook } from './bayHouseKit';
import { plank } from './beachBluffToe';
import { block, only, polygons, shade, type Point } from './partShapes';
import { spread, type Spot } from './plazaStores';
import { chimney, createRainParts, profileRoof, under, type RainParts } from './rainKit';
import { addParts, type Opening } from './storefrontKit';

interface VillaParts extends RainParts {
  readonly pane: BufferGeometry[];
}

const createVillaParts = (): VillaParts => ({ ...createRainParts(), pane: [] });

/** 正在蓋的這一棟。 */
export interface Villa extends House {
  readonly parts: VillaParts;
  /** 這一點的地面多高（崖頂是 0，往山壁那邊低下去）：露台的柱子站在上面。 */
  readonly footing: (x: number, z: number) => number;
}

export const createVilla = (detail: VehicleDetail, lampsLit: boolean, seed: number, footing: Villa['footing']): Villa => ({
  parts: createVillaParts(),
  solids: [],
  detail,
  lampsLit,
  rng: createRng(seed),
  wide: 0,
  top: 0,
  beside: [0, 0],
  ground: () => 0,
  foot: -1,
  footing,
});

/** 以 (x, z) 為原點、+Z 轉到 turn 那個方向，另外做一組再搬回來。 */
export function turned(villa: Villa, [x, z]: Spot, turn: number, build: (side: Villa) => void): void {
  const parts = createVillaParts();
  build({ ...villa, parts });
  addParts(villa.parts, parts, (piece) => piece.rotateY(turn).translate(x, 0, z));
}

/** 牆的做法與顏色（bayHouseKit.ts 的 boardWall 那一種）。 */
export interface Skin {
  readonly build: (house: House, area: Opening, color: number, holes?: readonly Opening[], gaps?: readonly Opening[]) => void;
  readonly color: number;
}

/** 四面牆的一塊；每一面的窗從外面看由左到右。 */
export interface Mass {
  readonly x: Spot;
  /** 後面、前面。 */
  readonly z: Spot;
  readonly y: Spot;
  readonly skin: Skin;
  readonly look: WindowLook;
  readonly south?: readonly Opening[];
  readonly east?: readonly Opening[];
  readonly north?: readonly Opening[];
  readonly west?: readonly Opening[];
}

export function mass(villa: Villa, { x: [x0, x1], z: [z0, z1], y: [y0, y1], skin, look, south = [], east = [], north = [], west = [] }: Mass): void {
  const sides: readonly (readonly [Spot, Spot, readonly Opening[]])[] = [
    [[x0, z1], [x1, z1], south],
    [[x1, z1], [x1, z0], east],
    [[x1, z0], [x0, z0], north],
    [[x0, z0], [x0, z1], west],
  ];
  for (const [from, to, holes] of sides) {
    facet(villa, from, to, (side) => {
      skin.build(side, [0, side.wide, y0, y1], skin.color, holes);
      holes.forEach((hole) => windowAt(side, hole, look));
    });
  }
}

/** 直的木板牆：一片一片寬窄不同，碰到窗就斷開。 */
export function uprightWall({ parts, detail, rng }: House, [x0, x1, y0, y1]: Opening, color: number, holes: readonly Opening[] = []): void {
  const wide = detail === 'low' ? 3 : 0.92;
  const edges = [x0, x1, ...holes.flatMap(([a, b]) => [a, b])].sort((a, b) => a - b);
  const stops = edges.flatMap((edge, index) => {
    const next = edges[index + 1] ?? edge;
    return next - edge < 0.02 ? [] : spread(edge, next, Math.max(1, Math.round((next - edge) / wide))).slice(0, -1);
  });
  stops.forEach((left, index) => {
    const right = stops[index + 1] ?? x1;
    const cut = holes.filter(([a, b]) => (left + right) / 2 > a && (left + right) / 2 < b).sort((a, b) => a[2] - b[2]);
    const spans = [y0, ...cut.flatMap(([, , c, d]) => [c, d]), y1];
    for (let span = 0; span < spans.length; span += 2) {
      const [low, high] = [spans[span] ?? y0, spans[span + 1] ?? y1];
      if (high - low > 0.02) {
        // 一片前一片後，前面的寬一點，蓋住接縫。
        const proud = index % 2;
        parts.wood.push(timber([left - 0.02 * proud, right + 0.02 * proud], [low, high], [-0.1, 0.02 + 0.03 * proud], color, rng, 'front'));
      }
    }
  });
  parts.trim.push(...holes.map(([a, b, c, d]) => only(block(a - 0.02, b + 0.02, c - 0.02, d + 0.02, -0.5, 0, shade(color, 0.6)), 'left', 'right', 'up', 'down')));
}

/** 平屋頂：一片往外伸的板，四周深色的封板，上面鋪碎石。 */
export function flatLid({ parts }: House, [x0, x1]: Spot, [z0, z1]: Spot, y: number, [thick, out]: Spot, fascia: number, gravel = 0xa39d90): void {
  const [a, b, c, d] = [x0 - out, x1 + out, z0 - out, z1 + out];
  parts.trim.push(only(block(a, b, y, y + thick, c, d, fascia), 'front', 'back', 'left', 'right'), only(block(a, b, y, y + thick, c, d, 0xb9ae9b), 'down'), only(block(a, b, y + thick - 0.1, y + thick, c, d, fascia), 'up'));
  parts.gravel.push(only(block(a + 0.4, b - 0.4, y + thick, y + thick + 0.05, c + 0.4, d - 0.4, gravel), 'up'));
}

/** 人字屋頂的房子：牆頂以上的部分（屋頂與前後兩塊三角形的山牆）。 */
export interface GableTop {
  /** 牆的左右、後前。 */
  readonly x: Spot;
  readonly z: Spot;
  /** 牆頂、屋脊；屋簷往外伸多少（兩側、前後）。 */
  readonly eave: number;
  readonly ridge: number;
  readonly over: Spot;
  readonly tiles: readonly [number, number];
  readonly trim: number;
  readonly skin: Skin;
  /** 正面山牆上的窗。 */
  readonly front?: readonly Opening[];
  readonly look: WindowLook;
  readonly tails?: number;
}

export function gableTop(villa: Villa, { x: [x0, x1], z: [z0, z1], eave, ridge, over: [side, end], tiles, trim, skin, front = [], look, tails = 0 }: GableTop): void {
  const { parts, detail, rng } = villa;
  const middle = (x0 + x1) / 2;
  const pitch = (ridge - eave) / (middle - x0);
  // 瓦面比牆頂高一個屋頂的厚度，往外伸的地方順著斜面低下去。
  const lift = 0.45;
  const outline: Spot[] = [[x0 - side, eave + lift - side * pitch], [middle, ridge + lift], [x1 + side, eave + lift - side * pitch]];
  profileRoof(parts, { outline, back: z0 - end, front: z1 + end, colors: tiles, trim, soffit: 0xb7ad9b, barge: 0.75, tails }, villa);
  // 後面的封簷板。
  parts.trim.push(...[[outline[1], outline[0]], [outline[2], outline[1]]].map(([a = [0, 0], b = [0, 0]]) => polygons([[new Vector3(a[0], a[1] - 0.75, z0 - end), new Vector3(b[0], b[1] - 0.75, z0 - end), new Vector3(b[0], b[1] + 0.1, z0 - end), new Vector3(a[0], a[1] + 0.1, z0 - end)]], trim)));
  const span = under(outline, x0, x1);
  for (const [z, turn, holes] of [[z1, 0, front], [z0, Math.PI, []]] as const) {
    turned(villa, [turn === 0 ? 0 : x0 + x1, z], turn, (face) => {
      // 灰泥的山牆是平的一片；木板的一條一條接下去。
      if (skin.build === plasterWall) {
        face.parts.stucco.push(polygons([[new Vector3(x0, eave, 0), new Vector3(x1, eave, 0), new Vector3(middle, ridge, 0)]], skin.color));
      } else {
        face.parts.trim.push(siding([eave, ridge - 0.05], span, skin.color, holes, detail, rng, []));
      }
      holes.forEach((hole) => windowAt(face, hole, look));
    });
  }
}

/** 單斜的屋頂：前後（或後前）一高一低，四邊往外伸；底下的三角形側牆由 shedFill 補。 */
export function shedRoof({ parts, detail, rng }: Villa, [x0, x1]: Spot, [z0, z1]: Spot, [back, front]: Spot, out: number, tone: number, fascia: number): void {
  const slope = (front - back) / (z1 - z0);
  const [a, b, c, d] = [x0 - out, x1 + out, z0 - out, z1 + out];
  const top = (z: number): number => back + slope * (z - z0) + 0.7;
  const at = (x: number, z: number, drop = 0): Vector3 => new Vector3(x, top(z) - drop, z);
  const seams = detail === 'low' ? [] : spread(a + 1.2, b - 1.2, Math.round((b - a) / 1.7));
  const thick = 0.75;
  parts.gravel.push(polygons([[at(a, d), at(b, d), at(b, c), at(a, c)]], tone));
  // 直立縫的鐵皮：一道一道凸起的縫。
  parts.metal.push(...seams.map((x) => polygons([[at(x - 0.05, d, -0.12), at(x + 0.05, d, -0.12), at(x + 0.05, c, -0.12), at(x - 0.05, c, -0.12)]], shade(tone, 0.94 + 0.12 * rng()))));
  parts.trim.push(
    polygons([[at(a, c, thick), at(b, c, thick), at(b, d, thick), at(a, d, thick)]], 0xb0a48f),
    polygons([
      [at(a, d, thick), at(b, d, thick), at(b, d, -0.05), at(a, d, -0.05)],
      [at(b, c, thick), at(a, c, thick), at(a, c, -0.05), at(b, c, -0.05)],
      [at(b, d, thick), at(b, c, thick), at(b, c, -0.05), at(b, d, -0.05)],
      [at(a, c, thick), at(a, d, thick), at(a, d, -0.05), at(a, c, -0.05)],
    ], fascia),
  );
}

/** 單斜屋頂底下兩側的三角形（或梯形）牆，與高的那一面多出來的牆。 */
export function shedFill({ parts }: Villa, [x0, x1]: Spot, [z0, z1]: Spot, eave: number, [back, front]: Spot, color: number): void {
  const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
  const high = Math.max(back, front);
  const wedge = (x: number): Vector3[] => (front > back ? [at(x, eave, z1), at(x, eave, z0), at(x, front, z1)] : [at(x, eave, z1), at(x, eave, z0), at(x, back, z0)]);
  parts.stucco.push(
    polygons([wedge(x1), wedge(x0).reverse()], color),
    polygons([front > back ? [at(x0, eave, z1), at(x1, eave, z1), at(x1, high, z1), at(x0, high, z1)] : [at(x1, eave, z0), at(x0, eave, z0), at(x0, high, z0), at(x1, high, z0)]], color),
  );
}

export type Rail = 'glass' | 'bars' | 'boards';

/** 欄杆：玻璃的（鋁柱夾一片一片的玻璃）、細直桿的、木板的；a、b 是腳下的兩端。 */
export function railing({ parts, detail, rng }: House, [ax, az]: Spot, [bx, bz]: Spot, y: number, kind: Rail, color: number): void {
  const long = Math.hypot(bx - ax, bz - az);
  const bays = Math.max(1, Math.round(long / 5));
  const at = (t: number, up: number): Point => [ax + (bx - ax) * t, y + up, az + (bz - az) * t];
  const into = kind === 'boards' ? parts.wood : kind === 'glass' ? parts.metal : parts.trim;
  const bit = (a: Point, b: Point, size: Spot): BufferGeometry => plank(a, b, size, color, rng);
  into.push(bit(at(0, 3.45), at(1, 3.45), [kind === 'glass' ? 0.2 : 0.4, 0.13]));
  for (const t of spread(0, 1, bays)) {
    into.push(bit(at(t, -0.6), at(t + 0.0005, 3.4), kind === 'glass' ? [0.14, 0.2] : [0.32, 0.32]));
  }
  if (kind === 'glass') {
    for (let bay = 0; bay < bays; bay += 1) {
      const [a, b] = [at((bay + 0.03) / bays, 0), at((bay + 0.97) / bays, 0)];
      const corners = [new Vector3(a[0], y + 0.25, a[2]), new Vector3(b[0], y + 0.25, b[2]), new Vector3(b[0], y + 3.3, b[2]), new Vector3(a[0], y + 3.3, a[2])];
      parts.glass.push(polygons([corners], 0xffffff));
    }
    return;
  }
  into.push(bit(at(0, 0.4), at(1, 0.4), [0.2, 0.22]));
  if (kind === 'boards') {
    into.push(...(detail === 'low' ? [1.9] : [1.15, 1.9, 2.65]).map((up) => bit(at(0, up), at(1, up), [0.12, 0.42])));
    return;
  }
  // 細直桿離鏡頭七、八十呎以上：一根一片，朝外；high 連背面一起畫。
  const half = 0.055 / long;
  const pickets = spread(0, 1, Math.round(long / (detail === 'low' ? 1 : 0.55))).slice(1, -1).map((t) => [at(t - half, 0.5), at(t + half, 0.5), at(t + half, 3.4), at(t - half, 3.4)].map((point) => new Vector3(...point)));
  into.push(polygons(detail === 'low' ? pickets : pickets.flatMap((face) => [face, [...face].reverse()]), color));
}

/** 露台：木板、邊樑、站到地面的柱子與斜撐，三面欄杆（靠房子的那一面是空的）。 */
export function deck(villa: Villa, [x0, x1]: Spot, [z0, z1]: Spot, y: number, rail: Rail, color: number, beam: number): void {
  const { parts, detail, rng, footing } = villa;
  const rows = detail === 'low' ? 1 : Math.max(2, Math.round((z1 - z0) / 1.1));
  for (const [index, z] of spread(z0, z1, rows).slice(0, -1).entries()) {
    parts.wood.push(timber([x0, x1], [y - 0.14, y - (index % 2) * 0.01], [z + 0.02, z + (z1 - z0) / rows - 0.02], color, rng, 'up', 'down', 'front', 'left', 'right'));
  }
  parts.wood.push(timber([x0, x1], [y - 1, y - 0.14], [z1 - 0.25, z1 - 0.02], beam, rng), ...[x0, x1 - 0.25].map((x) => timber([x, x + 0.25], [y - 1, y - 0.14], [z0, z1 - 0.25], beam, rng, 'left', 'right', 'down')));
  const bents = spread(x0 + 0.8, x1 - 0.8, Math.max(1, Math.round((x1 - x0) / 11)));
  for (const [index, x] of bents.entries()) {
    const ground = footing(x, z1 - 0.8);
    parts.wood.push(timber([x - 0.27, x + 0.27], [ground - 1, y - 1], [z1 - 1.07, z1 - 0.53], beam, rng, 'front', 'back', 'left', 'right'));
    const next = bents[index + 1];
    // 站在山壁上的柱子很高，中間打斜撐；底下是門口的不打。
    if (next !== undefined && ground < -3) {
      parts.wood.push(plank([x, ground + 1, z1 - 0.6], [next, y - 1.4, z1 - 0.6], [0.16, 0.5], beam, rng), plank([x, y - 1.4, z1 - 0.75], [next, footing(next, z1 - 0.8) + 1, z1 - 0.75], [0.16, 0.5], beam, rng));
    }
  }
  const tone = rail === 'glass' ? 0x9ea2a1 : color;
  railing(villa, [x0 + 0.15, z1 - 0.15], [x1 - 0.15, z1 - 0.15], y, rail, tone);
  railing(villa, [x1 - 0.15, z1 - 0.15], [x1 - 0.15, z0], y, rail, tone);
  railing(villa, [x0 + 0.15, z0], [x0 + 0.15, z1 - 0.15], y, rail, tone);
}

/** 煙囪：磚的有凸出的幾皮與陶管（rainKit.ts）；灰泥的方方一塊，頂上一個鐵帽子。 */
export function stack(villa: Villa, [x0, x1]: Spot, [z0, z1]: Spot, [y0, y1]: Spot, color: number, brick: boolean): void {
  if (brick) {
    chimney(villa.parts, [x0, x1], [z0, z1], [y0, y1], color, 2, villa);
    return;
  }
  const sides = ['front', 'back', 'left', 'right'] as const;
  villa.parts.stucco.push(only(block(x0, x1, y0, y1, z0, z1, color), ...sides, 'up'), only(block(x0 - 0.15, x1 + 0.15, y1 - 0.5, y1 - 0.05, z0 - 0.15, z1 + 0.15, shade(color, 0.92)), ...sides, 'up', 'down'));
  villa.parts.metal.push(
    only(block(x0 + 0.5, x1 - 0.5, y1, y1 + 0.8, z0 + 0.5, z1 - 0.5, 0x3d3a37), ...sides),
    only(block(x0 + 0.1, x1 - 0.1, y1 + 0.8, y1 + 0.95, z0 + 0.1, z1 - 0.1, 0x56524d), ...sides, 'up', 'down'),
  );
}

/** 平屋頂上的太陽能板：一排一排斜斜地朝南。 */
export function solarPanels({ parts, detail }: House, [x0, x1]: Spot, z: number, y: number, rows: number): void {
  for (let row = 0; row < rows; row += 1) {
    const front = z - row * 4.6;
    const at = (x: number, t: number): Vector3 => new Vector3(x, y + 0.3 + 1.1 * t, front - 3 * t);
    for (const [a, b] of spread(x0, x1, detail === 'low' ? 1 : Math.round((x1 - x0) / 5.4)).slice(1).map((right, index, all) => [index === 0 ? x0 : (all[index - 1] ?? x0), right] as const)) {
      parts.metal.push(polygons([[at(a + 0.06, 0), at(b - 0.06, 0), at(b - 0.06, 1), at(a + 0.06, 1)], [at(b - 0.06, 0), at(a + 0.06, 0), at(a + 0.06, 1), at(b - 0.06, 1)]], [0x27313f, 0x8b8d8c]));
    }
  }
}
