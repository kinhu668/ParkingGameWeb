// 2-4 坡街兩頭的遠處房子（duskHomes.ts）：近看不到，只要遠遠地看是一棟一棟不同的樓——凸窗、簷口、亮著的窗與屋頂上的東西。
// 單位是英尺，座標見 duskKit.ts。
import { createRng, type Rng } from '../core/rng';
import { along, BACK, blockOf, floorsOf, homeLight, homeOf, ledge, lotOn, repeat, type Street } from './duskKit';
import { glowing, pick, plain } from './interiorKit';
import { molding } from './northKit';
import { block, lerp, only, shade } from './partShapes';
import { rail, spread, thin, slab, type Spot } from './plazaStores';
import { panel, roofVent, skylight, stain, type BuildingBlock, type Opening } from './storefrontKit';

export interface FarRow {
  readonly x0: number;
  readonly x1: number;
  readonly houses: number;
  /** 屋頂比門前的人行道高多少（docs/site-plans/2-4.jpg）、幾層樓、一層多高；剩下的是車庫那一層。 */
  readonly height: number;
  readonly storeys: number;
  readonly storey: number;
  readonly seed: number;
  /** 對著路口的那一頭：最後一棟的側牆也要有窗。 */
  readonly end?: 'left' | 'right';
  /** 一棟一種牆色，照順序輪。 */
  readonly bodies: readonly number[];
}

const TRIMS = [0xeadfc6, 0xf1e8d6, 0xd9ccb2] as const;

/** 正面的樣子；數字是從低的那一頭往上坡走的比例。車庫在第一座凸窗底下，大門在最後一排窗底下。 */
interface Front {
  readonly bays: readonly number[];
  readonly half: number;
  readonly columns: readonly number[];
}

const FLAT: Front = { bays: [], half: 0, columns: [0.2, 0.5, 0.8] };
const FRONTS: readonly Front[] = [{ bays: [0.24, 0.76], half: 4.3, columns: [0.5] }, { bays: [0.34], half: 5, columns: [0.8] }, FLAT, { bays: [0.36], half: 5.6, columns: [0.82] }];

/** 遠處的一扇窗：窗框、房間與玻璃三片，貼在 z 的牆面上；high 多了突出來的窗台與窗楣。 */
function farWindow(street: Street, [a, b, c, d]: Opening, trim: number, rng: Rng, z = 0): void {
  const { parts, detail } = street;
  const middle = (c + d) / 2;
  parts.trim.push(panel(a - 0.25, b + 0.25, c - 0.3, d + 0.25, z + 0.03, trim), rail(a, b, middle - 0.1, middle + 0.1, z + 0.08, z + 0.1, trim));
  parts.inside.push(glowing(panel(a, b, c, d, z + 0.05, 0xffffff), homeLight(street, homeOf(rng, 0.38))));
  parts.glass.push(panel(a, b, c, d, z + 0.08, 0xffffff));
  if (detail === 'high') {
    parts.trim.push(rail(a - 0.4, b + 0.4, c - 0.5, c - 0.2, 0, 0.36, trim), rail(a - 0.4, b + 0.4, d + 0.2, d + 0.5, 0, 0.3, trim));
  }
}

function farHouse(street: Street, [x0, x1]: Spot, { height, storeys, storey, bodies }: FarRow, index: number, rng: Rng, end?: 'left' | 'right'): BuildingBlock {
  const { parts, sill, detail, lampsLit } = street;
  const lot = lotOn(street, x0, x1, height - 1 + 2 * rng());
  const { foot, top } = lot;
  const [body, trim] = [bodies[index % bodies.length] ?? 0xe3cfa6, pick(rng, TRIMS, 0xeadfc6)];
  const { bays, half, columns } = FRONTS[index % FRONTS.length] ?? FLAT;
  const floors = floorsOf(top - 2.8, storey, storeys);
  const [first = 0] = floors;
  const at = (t: number): number => (sill(1) > sill(-1) ? lerp(x0, x1, t) : lerp(x1, x0, t));
  // 牆與屋頂；牆腳深一點，中間一道線，跟著轉過路口那一角。
  const edge: readonly Spot[] = [...(end === 'left' ? [[x0, BACK] as const] : []), [x0, 0], [x1, 0], ...(end === 'right' ? [[x1, BACK] as const] : [])];
  parts.stucco.push(only(block(x0, x1, foot, top, BACK, 0, body), 'front', 'left', 'right', 'back'), molding(edge, [[0.1, foot], [0.1, first - 0.4]], shade(body, 0.74)));
  parts.gravel.push(panel(x0, x1, 0, -BACK, 0, shade(0x9c968b, 0.86 + 0.2 * rng())).rotateX(-Math.PI / 2).translate(0, top - 0.02, 0));
  parts.trim.push(...ledge(edge, [[0, first - 0.5], [0.24, first - 0.44], [0.24, first - 0.1], [0, first]], trim));
  // 凸窗與單排的窗；凸窗的側面只有朝著街中間的那一面看得到。
  const slant = rng() < 0.6 ? 1.6 : 0.02;
  for (const x of bays.map(at)) {
    const [left, from, to, right]: [Spot, Spot, Spot, Spot] = [[x - half, 0], [x - half + slant, 2.5], [x + half - slant, 2.5], [x + half, 0]];
    parts.stucco.push(molding([left, from, to, right], [[-2.2, first - 1.5], [0, first - 0.1], [0, top - 1]], shade(body, 1.06)));
    for (const floor of floors) {
      along(street, x > 0 ? left : to, x > 0 ? from : right, (side, length) => farWindow(side, [0.55, length - 0.55, floor + 2.7, floor + 7.8], trim, rng));
      along(street, from, to, (side, length) => {
        const cells = spread(0.4, length - 0.4, detail === 'low' ? 2 : 3);
        for (const [cell, stop] of cells.slice(1).entries()) {
          farWindow(side, [(cells[cell] ?? stop) + 0.25, stop - 0.25, floor + 2.7, floor + 7.8], trim, rng);
        }
      });
    }
  }
  const door = at(columns.at(-1) ?? 0.5);
  const step = Math.max(sill(door - 1.9), sill(door + 1.9)) + 0.1;
  for (const [x, floor] of columns.flatMap((t) => floors.map((y) => [at(t), y] as const))) {
    if (x !== door || floor + 2 > step + 7.8) {
      farWindow(street, [x - 1.6, x + 1.6, floor + 2.8, floor + 7.6], trim, rng);
    }
  }
  // 大門：門框裡亮著燈，門檻跟著坡；車庫：一片深色的門。
  parts.trim.push(only(block(door - 1.9, door + 1.9, Math.min(sill(door - 1.9), sill(door + 1.9)) - 0.1, step + 7.8, 0, 0.34, trim), 'front', 'left', 'right', 'up'));
  parts.inside.push(glowing(panel(door - 1.5, door + 1.5, step, step + 7.4, 0.36, 0xffffff), lampsLit ? [0.95, 0.5, 0.18] : [0.2, 0.18, 0.17]));
  parts.matte.push(panel(door - 1, door + 1, step, step + 6.4, 0.38, 0x4a3426));
  const car = at(bays[0] ?? 0.28);
  const lintel = Math.min(sill(car) + 7, first - (bays.length > 0 ? 1.8 : 0.9));
  parts.trim.push(panel(car - 4.2, car + 4.2, sill(car), lintel, 0.12, shade(body, 0.45)));
  // 簷口：平的底，凸窗頂到它為止。
  const out = bays.length > 0 ? 2.8 : 1.8;
  parts.trim.push(...ledge(edge, [[0, top - 2.2], [0.22, top - 2.1], [0.22, top - 1], [out, top - 1], [out, top + 0.1], [-0.6, top + 0.1]], [trim, shade(trim, 0.92), shade(trim, 0.8), trim, trim]));
  if (detail === 'high') {
    parts.trim.push(...spread(sill(car) + 0.2, lintel, 4).slice(0, -1).map((y) => rail(car - 4, car + 4, y, y + 1.3, 0.12, 0.2, shade(body, 0.52))));
    repeat(street, edge, 2.2, (local, x) => local.trim.push(only(block(x - 0.2, x + 0.2, top - 1.8, top - 1, 0.2, out - 0.4, trim), 'front', 'left', 'right', 'down')));
    parts.stains.push(stain((x0 + x1) / 2, x1 - x0 - 2, top - 2.2, 7, 3, 0, Math.round(x0)));
  }
  // 對著路口的側牆：每一層一排窗，牆腳也有。
  if (end !== undefined) {
    const [from, to]: [Spot, Spot] = end === 'left' ? [[x0, BACK], [x0, 0]] : [[x1, 0], [x1, BACK]];
    along(street, from, to, (side, length) => {
      for (const x of spread(5, length - 5, 5)) {
        for (const floor of floors) {
          farWindow(side, [x - 1.5, x + 1.5, floor + 2.8, floor + 7.6], trim, rng);
        }
        farWindow(side, [x - 1.7, x + 1.7, side.sill(0) + 1.8, first - 1.4], trim, rng, 0.1);
      }
    });
  }
  // 屋頂：樓梯間、天窗與通風管。
  const hut = lerp(x0, x1, 0.3 + 0.4 * rng());
  parts.stucco.push(only(block(hut - 3.5, hut + 3.5, top - 0.05, top + 6, -34, -25, shade(body, 0.92)), 'front', 'left', 'right', 'up', 'back'));
  parts.inside.push(plain(panel(hut - 1, hut + 1, top, top + 5, -24.96, 0x2a2522)));
  if (detail === 'high') {
    skylight(parts, hut + (hut > (x0 + x1) / 2 ? -9 : 9), top, -14);
    roofVent(parts, hut, top, -12, 0.5, detail);
    parts.trim.push(thin(detail, slab, hut - 3.7, hut + 3.7, top + 6, top + 6.2, -34.2, -24.8, trim));
  }
  return blockOf(lot);
}

/** 一整排，每棟一樣寬。 */
export const farRow = (row: FarRow): ((street: Street) => BuildingBlock)[] => {
  const walls = spread(row.x0, row.x1, row.houses);
  const last = row.end === 'left' ? 0 : row.houses - 1;
  return walls.slice(1).map((right, index) => (street) => farHouse(street, [walls[index] ?? right, right], row, index, createRng(row.seed + index), index === last ? row.end : undefined));
};
