// 2-5 北側沿著人行道的一整排：每一戶不同的擋土牆、從人行道上來的階梯、挖在牆裡的兩間車庫、牆後面種東西的平台。
// 座標同 rainHomes.ts：z = 0 是牆的正面，sill(x) 是那裡人行道的高度；單位是英尺。
import { Vector3, type BufferGeometry } from 'three';
import { bent, EAST, WEST } from './alleyKit';
import { grain, tinge } from './backyardHouses';
import { glowing, PAINT, plain, stocked } from './interiorKit';
import { tinted } from './lotProps';
import { block, lerp, mixed, only, polygons, shade, type Point } from './partShapes';
import { quad, spread, type Spot } from './plazaStores';
import { at, BLUESTONE, createRainParts, FIELDSTONE, flight, grid, profileRoof, put, railing, rubble, skew, wallLamp, warmed, type Look, type Pool, type RainParts, type Rubble, type Sill } from './rainKit';
import { conifer, fallenLeaves, fern, hydrangea, ivy, LEAF, rosemary } from './rainPlants';
import { addParts, addressPlate, bulb, panel, stain, tube } from './storefrontKit';
import { pipe } from './tubes';
import { shrub } from './foliage';

const WALL_FT = 6;
const THICK_FT = 1.5;
/** 牆後面的土比牆頂低多少。 */
export const SOIL_FT = WALL_FT - 0.35;

const noise = (x: number, z: number): number => Math.sin(x * 1.7 + z * 0.9) * Math.sin(x * 0.63 - z * 1.3 + 1.1);

// ── 擋土牆 ───────────────────────────────────────────────────────────────

type WallKind = 'rubble' | 'bluestone' | 'boards' | 'brick' | 'clinker';

/** 每一戶的牆：東西兩端與砌法。階梯與車庫的開口在兩段之間。 */
const RUNS: readonly (readonly [x0: number, x1: number, kind: WallKind])[] = [
  [-126, -106, 'rubble'],
  [-101.4, -92, 'rubble'],
  [-92, -84, 'boards'],
  [-78, -58, 'boards'],
  [-58, -50, 'brick'],
  [-44, -24, 'brick'],
  [-14, -4, 'rubble'],
  [2, 10, 'rubble'],
  [10, 24.4, 'clinker'],
  [39, 44, 'clinker'],
  [44, 52, 'boards'],
  [58, 76, 'boards'],
  [76, 101, 'bluestone'],
];

/** 一段一段往上的牆，每一段大約多長；清水模的牆頂順著坡斜上去，不分段。 */
const STEP_FT: Readonly<Record<Exclude<WallKind, 'boards'>, number>> = { rubble: 8.6, bluestone: 8.6, brick: 9.6, clinker: 9.6 };

/** 跟著坡一段一段往上的牆：每一段的兩端與平的牆頂。 */
const steps = (x0: number, x1: number, sill: Sill, wide: number): { a: number; b: number; top: number }[] => {
  const stops = spread(x0, x1, Math.max(1, Math.round((x1 - x0) / wide)));
  return stops.slice(1).map((b, index) => {
    const a = stops[index] ?? b;
    return { a, b, top: sill((a + b) / 2) + WALL_FT };
  });
};

/** 亂石牆：平的石板壓頂；每一段比前一段高出來的那一截，朝下坡的端面也要砌。 */
function stoneWall(parts: RainParts, [x0, x1]: Spot, sill: Sill, style: Rubble, look: Look): void {
  const { detail, rng } = look;
  const base = (x: number): number => sill(x) - 0.15;
  let before = sill(x0) + 2;
  for (const { a, b, top } of steps(x0, x1, sill, STEP_FT.rubble)) {
    rubble(parts.rock, [a, b], top - 0.3, base, style, look);
    put(parts, [a, 0, 0], WEST, (side) => rubble(side.rock, [-THICK_FT, 0], top - 0.3, () => Math.min(before, top - 1.6), { ...style, size: [1.4, 0.7] }, look));
    before = top;
    for (let x = a - 0.12; x < b; ) {
      const next = b - x < (detail === 'low' ? 6 : 3.4) ? b : x + (detail === 'low' ? 4 : 1.7 + 1.5 * rng());
      const drop = 0.05 * rng();
      parts.rock.push(only(block(x + 0.02, next - 0.02, top - 0.32, top - drop, -THICK_FT - 0.1, 0.12 + 0.1 * rng(), shade(style.palette[1] ?? 0x7a7265, 0.86 + 0.24 * rng())), 'front', 'up', 'left', 'down', ...(detail === 'low' ? [] : (['right'] as const))));
      x = next;
    }
  }
}

/** 清水模的牆：頂端順著坡斜上去；一條一條的模板印子、伸縮縫、洩水孔與它底下的水垢。 */
function concreteWall(parts: RainParts, [x0, x1]: Spot, sill: Sill, { detail, rng }: Look): void {
  const low = detail === 'low';
  const color = 0x7b776d;
  const courses = low ? 3 : 11;
  const [faces, tones]: [Vector3[][], number[]] = [[], []];
  const bottom = -0.15;
  for (let course = 0; course < courses; course += 1) {
    const [down, up] = [lerp(bottom, WALL_FT - 0.4, course / courses), lerp(bottom, WALL_FT - 0.4, (course + 1) / courses)];
    for (let x = x0; x < x1 - 0.01; ) {
      const next = x1 - x < 9 ? x1 : x + 5 + 5 * rng();
      const out = low ? 0 : 0.045 * rng();
      // 牆頂與牆腳潮，長了苔。
      const wet = Math.max(0, 1 - course / (courses * 0.22)) + 0.8 * Math.max(0, (course + 1) / courses - 0.84) * 6;
      faces.push([at(x, sill(x) + down, out), at(next, sill(next) + down, out), at(next, sill(next) + up, out), at(x, sill(x) + up, out)]);
      tones.push(shade(mixed(color, 0x4c5140, Math.min(0.55, 0.5 * wet)), 0.88 + 0.2 * rng()));
      if (!low) {
        faces.push([at(x, sill(x) + up, out), at(next, sill(next) + up, out), at(next, sill(next) + up, -0.05), at(x, sill(x) + up, -0.05)]);
        tones.push(shade(color, 0.6));
      }
      x = next;
    }
  }
  const [ledge, crest] = [sill(x0) + WALL_FT - 2.6, sill(x0) + WALL_FT];
  parts.rock.push(
    polygons([[at(x0, sill(x0) + bottom, -0.05), at(x1, sill(x1) + bottom, -0.05), at(x1, sill(x1) + WALL_FT - 0.3, -0.05), at(x0, sill(x0) + WALL_FT - 0.3, -0.05)]], shade(color, 0.45)),
    // 比西邊的鄰居高出來的那一截端面。
    polygons([[at(x0, ledge, -THICK_FT), at(x0, ledge, 0), at(x0, crest, 0), at(x0, crest, -THICK_FT)]], shade(color, 0.8)),
    polygons(faces, tones),
    skew([x0 - 0.1, sill(x0 - 0.1) + WALL_FT], [x1 + 0.1, sill(x1 + 0.1) + WALL_FT], 0.42, -THICK_FT - 0.1, 0.18, 0x6f6c61),
  );
  for (const x of spread(x0, x1, Math.max(1, Math.round((x1 - x0) / 5))).slice(1, -1)) {
    const y = sill(x) + 1.15;
    parts.matte.push(panel(x - 0.13, x + 0.13, y, y + 0.26, 0.06, 0x100f0d));
    parts.stains.push(stain(x, 0.3, y + 0.05, low ? 2 : 5, 1.2, 0.05, Math.round(1e5 * rng())));
  }
  for (const x of spread(x0, x1, Math.max(1, Math.round((x1 - x0) / 2.6))).slice(1, -1)) {
    parts.stains.push(stain(x, 2.2, sill(x) + WALL_FT - 0.55, low ? 2 : 5, 4.6, 0.05, Math.round(1e5 * rng())));
  }
}

/** 磚牆：一段一段往上，每一段的接頭有磚墩；牆頂是一排立著的磚。 */
function brickWall(parts: RainParts, [x0, x1]: Spot, sill: Sill, clinkers: boolean, { detail, rng }: Look): void {
  const low = detail === 'low';
  const color = clinkers ? 0x5a3a32 : 0x7c4436;
  const sections = steps(x0, x1, sill, STEP_FT.brick);
  const foot = (x: number): number => sill(x) - 0.15;
  for (const { a, b, top } of sections) {
    parts.brick.push(
      // 切成小格：旁邊的燈才照得出漸層。
      tinge(tinted(grid([at(a, foot(a), 0), at(b, foot(b), 0), at(b, top - 0.36, 0), at(a, top - 0.36, 0)], low ? [3, 2] : [8, 5], () => [1, 1, 1]), color), (x, y) => 0.62 + 0.38 * Math.min(1, (y - sill(x)) / 1.4)),
      // 比前一段高出來的端面；第一段的端面是磚墩。
      ...(a > x0 ? [only(block(a, b, top - 2.2, top - 0.36, -THICK_FT, 0, color), 'left')] : []),
    );
    const count = low ? Math.round((b - a) / 3) : Math.round((b - a) / 0.31);
    for (const x of spread(a, b, count).slice(0, -1)) {
      const wide = (b - a) / count;
      parts.brick.push(only(block(x + (low ? 0 : 0.02), x + wide - (low ? 0 : 0.02), top - 0.36, top - 0.03 * rng(), -THICK_FT - 0.08, 0.1, shade(color, 0.7 + 0.5 * rng())), 'front', 'up', 'left', 'down', ...(low ? [] : (['right'] as const))));
    }
    if (clinkers && !low) {
      // 燒過頭的磚：凸出來、顏色發黑發紫。
      for (let index = 0; index < (b - a) * 4.5; index += 1) {
        const x = lerp(a, b - 0.7, rng());
        const y = Math.round(lerp(sill(x) + 0.7, top - 0.7, rng()) / 0.25) * 0.25;
        parts.brick.push(only(block(x, x + 0.66, y, y + 0.22, 0, 0.04 + 0.1 * rng(), shade(0x5a3a33, 0.45 + 1 * rng())), 'front', 'left', 'up', 'down'));
      }
    }
    parts.stains.push(stain((a + b) / 2, b - a - 0.8, top - 0.4, low ? 4 : 12, 4, 0.02, Math.round(1e5 * rng())));
  }
  for (const [index, { a, top }] of [...sections, { a: x1 - 1.5, top: sections.at(-1)?.top ?? 0 }].entries()) {
    const left = index === 0 ? a : index === sections.length ? a : a - 0.75;
    const sides = ['front', 'left', 'right'] as const;
    parts.brick.push(only(block(left, left + 1.5, foot(left), top + 0.35, -THICK_FT, 0.16, shade(color, 0.94)), ...sides, 'back'));
    parts.rock.push(only(block(left - 0.14, left + 1.64, top + 0.35, top + 0.68, -THICK_FT - 0.14, 0.32, 0x8b8372), ...sides, 'back', 'up', 'down'));
  }
}

// ── 平台：土與草木 ───────────────────────────────────────────────────────

type Plant = 'ivy' | 'fern' | 'rosemary' | 'hydrangea' | 'conifer' | 'shrub';
/** 種在哪裡（x、z）、多大；ivy 與 rosemary 的第三個數是垂多長、size 是從 x 往東多寬。 */
const PLANTS: readonly (readonly [kind: Plant, x: number, z: number, size: number, hang?: number])[] = [
  ['ivy', -124, 0, 16, 3.4], ['shrub', -98, -3.4, 1.6], ['conifer', -109, -4, 5],
  ['rosemary', -91.6, 0, 6.6, 1.9], ['fern', -86.4, -2.6, 1.5], ['fern', -89.6, -3.2, 1.7],
  ['ivy', -73.6, 0, 9.4, 4.2], ['hydrangea', -65.6, -3.2, 1.5], ['hydrangea', -62.6, -3.4, 1.35], ['fern', -68.6, -2.4, 1.4], ['fern', -60, -2.2, 1.3],
  ['fern', -56.6, -2.6, 1.6], ['shrub', -53, -3.2, 1.25], ['rosemary', -57.2, 0, 4.4, 1.3],
  ['hydrangea', -41.6, -2.8, 1.45], ['fern', -38.6, -2.2, 1.5], ['ivy', -37, 0, 11.4, 2.6], ['shrub', -34.6, -3, 1.5], ['fern', -30, -2.4, 1.6], ['conifer', -26.4, -3, 4.2],
  ['fern', -12.6, -2.4, 1.5], ['ivy', -13.6, 0, 6.4, 3.2], ['shrub', -9.4, -3, 1.5], ['fern', -6, -2.3, 1.5],
  ['fern', 3.6, -2.4, 1.5], ['hydrangea', 7, -3, 1.4], ['rosemary', 4.8, 0, 4.6, 1.7],
  ['ivy', 11, 0, 8, 3.8], ['conifer', 13, -3.2, 5.4], ['shrub', 17.4, -2.8, 1.4], ['fern', 19.4, -2.3, 1.4], ['rosemary', 18.4, 0, 5.2, 2.1], ['hydrangea', 22.4, -3, 1.4],
  ['shrub', 41.4, -2.8, 1.35], ['ivy', 39.6, 0, 4, 2.4],
  ['fern', 46, -2.5, 1.5], ['hydrangea', 49.4, -2.8, 1.35], ['ivy', 62.6, 0, 8.6, 3], ['shrub', 64, -3, 1.6], ['fern', 69, -2.4, 1.5], ['hydrangea', 72.6, -3, 1.4],
  ['conifer', 79.4, -3.2, 5.6], ['ivy', 82, 0, 13, 2.6], ['shrub', 86, -3, 1.6], ['fern', 90.6, -2.4, 1.5], ['fern', 97.6, -2.6, 1.6],
];

const BLOOMS = [0x7c86a0, 0x9a7d8c, 0x8a90a0];

function terrace(parts: RainParts, sill: Sill, look: Look): void {
  const { detail, rng } = look;
  const crests = RUNS.flatMap(([x0, x1, kind]) => (kind === 'boards' ? [] : steps(x0, x1, sill, STEP_FT[kind])));
  /** 緊貼著牆的土比那一段的牆頂低，往房子慢慢回到坡面。 */
  const soil = (x: number, z: number): number => {
    const natural = sill(x) + SOIL_FT + 0.14 * noise(x, z);
    const edge = Math.min(...crests.filter(({ a, b }) => x > a - 0.8 && x < b + 0.8).map(({ top }) => top - 0.3));
    return Math.min(natural, edge + Math.max(0, -z - 2) * 0.35);
  };
  for (const [x0, x1] of [...RUNS, ...DOORS.map(({ x }) => [x, x + DOOR_FT] as const)]) {
    const cells: Spot = detail === 'low' ? [Math.ceil((x1 - x0) / 5), 2] : [Math.ceil((x1 - x0) / 1.4), 6];
    const bed = grid([at(x0, 0, -THICK_FT + 0.1), at(x1, 0, -THICK_FT + 0.1), at(x1, 0, -9), at(x0, 0, -9)], cells, ({ x, z }) => {
      const light = 0.85 + 0.3 * noise(z * 2.1, x);
      return [0.05 * light, 0.035 * light, 0.024 * light];
    });
    const spots = bed.getAttribute('position');
    for (let index = 0; index < spots.count; index += 1) {
      spots.setY(index, soil(spots.getX(index), spots.getZ(index)));
    }
    const rim = spread(x0, x1, cells[0]);
    parts.earth.push(bed, polygons(rim.slice(1).map((b, index) => {
      const [a, z] = [rim[index] ?? b, -THICK_FT + 0.1];
      return [at(a, soil(a, z) - 1.6, z), at(b, soil(b, z) - 1.6, z), at(b, soil(b, z), z), at(a, soil(a, z), z)];
    }), 0x3a2e21));
    const leaves = Array.from({ length: detail === 'low' ? Math.round((x1 - x0) * 0.5) : Math.round((x1 - x0) * 2.4) }, (): Spot => [lerp(x0 + 0.3, x1 - 0.3, rng()), -1.8 - 4 * rng()]);
    parts.matte.push(fallenLeaves(leaves, soil, 0.34, rng));
  }
  const top = (x: number): number => sill(x) + WALL_FT + 0.1;
  for (const [index, [kind, x, z, size, hang = 2]] of PLANTS.entries()) {
    const y = soil(x, z);
    const color = LEAF[index % LEAF.length] ?? 0x3f5a30;
    if (kind === 'ivy') {
      ivy(parts, [x, x + size], top, 0.05, hang, color, look);
    } else if (kind === 'rosemary') {
      rosemary(parts, [x, x + size], top, 0.05, hang, look);
    } else if (kind === 'fern') {
      fern(parts, x, y, z, size, shade(color, 1.15), look);
    } else if (kind === 'hydrangea') {
      hydrangea(parts, x, y, z, size, BLOOMS[index % BLOOMS.length] ?? 0x7c86a0, look);
    } else if (kind === 'conifer') {
      conifer(parts, x, y, z, size, look);
    } else {
      parts.leaves.push(shrub(size, x, y + size * 0.75, z, color, detail, 500 + index));
    }
  }
}

/** 牆裡的小門：門洞的西緣、門牌、門框的磚色與門的漆色。沒有大階梯的那幾戶從這裡進去，樓梯在平台的土底下，通到地下室。 */
interface WallDoor {
  readonly x: number;
  readonly number: number;
  readonly brick: number;
  readonly paint: number;
}
const DOORS: readonly WallDoor[] = [
  { x: -106, number: 1412, brick: 0x6e5a4a, paint: 0x2f4038 },
  { x: 24.4, number: 1436, brick: 0x5f3d34, paint: 0x37493c },
];
const DOOR_FT = 4.6;

/** 朝 +Z 的一座門：磚砌的門框、拱形的門洞、厚木板門與鐵件、小小的瓦頂、一盞燈。 */
function wallDoor(parts: RainParts, { x, number, brick, paint }: WallDoor, sill: Sill, look: Look): void {
  const { detail, rng } = look;
  const low = detail === 'low';
  const [x1, left, right] = [x + DOOR_FT, x + 0.75, x + DOOR_FT - 0.75];
  const floor = Math.max(sill(left), sill(right)) + 0.04;
  const [spring, top, front, back] = [floor + 5.3, floor + 7.9, 0.2, -0.65];
  const [middle, half] = [(left + right) / 2, (right - left) / 2];
  const crown = (px: number): number => spring + 1.35 * Math.sqrt(Math.max(0, 1 - ((px - middle) / half) ** 2));
  const arch = spread(-1, 1, low ? 4 : 8).map((t): Spot => {
    const px = middle + half * Math.sin((t * Math.PI) / 2);
    return [px, crown(px)];
  });
  const foot = (px: number): number => sill(px) - 0.15;
  const jamb = (a: number, b: number): Vector3[] => [at(a, foot(a), front), at(b, foot(b), front), at(b, top, front), at(a, top, front)];
  const pairs = arch.slice(1).map((to, index) => [arch[index] ?? to, to] as const);
  parts.brick.push(
    polygons([jamb(x, left), jamb(right, x1), ...pairs.map(([[ax, ay], [bx, by]]) => [at(ax, ay, front), at(bx, by, front), at(bx, top, front), at(ax, top, front)])], brick),
    // 門洞的內側：暗一點。
    polygons([
      [at(left, foot(left), front), at(left, foot(left), back), at(left, spring, back), at(left, spring, front)],
      [at(right, foot(right), back), at(right, foot(right), front), at(right, spring, front), at(right, spring, back)],
      ...pairs.map(([[ax, ay], [bx, by]]) => [at(ax, ay, back), at(bx, by, back), at(bx, by, front), at(ax, ay, front)]),
    ], shade(brick, 0.62)),
    // 立砌的一圈拱磚。
    polygons(
      pairs.flatMap(([[ax, ay], [bx, by]]) => {
        const out = ([px, py]: Spot): Vector3 => at(middle + (px - middle) * 1.24, spring + (py - spring) * 1.4 + 0.02, front + 0.05);
        return [[at(ax, ay, front + 0.05), at(bx, by, front + 0.05), out([bx, by]), out([ax, ay])]];
      }),
      pairs.map((_, index) => shade(brick, low ? 1.25 : index % 2 === 0 ? 1.35 : 1.1)),
    ),
    // 門框外面的兩側。
    polygons([
      [at(x, foot(x), -THICK_FT - 0.2), at(x, foot(x), front), at(x, top, front), at(x, top, -THICK_FT - 0.2)],
      [at(x1, foot(x1), front), at(x1, foot(x1), -THICK_FT - 0.2), at(x1, top, -THICK_FT - 0.2), at(x1, top, front)],
    ], brick),
  );
  parts.rock.push(only(block(left, right, Math.min(foot(left), foot(right)), floor, back, 0, 0x827c70), 'front', 'up'));
  // 門板：一條一條，頂端跟著拱。
  const planks = spread(left, right, low ? 4 : 7);
  parts.wood.push(
    grain(polygons(
      planks.slice(1).map((b, index) => {
        const a = planks[index] ?? b;
        const [from, to] = [a + 0.02, b - 0.02];
        return [at(from, floor + 0.05, back), at(to, floor + 0.05, back), at(to, crown(to), back), at((from + to) / 2, crown((from + to) / 2), back), at(from, crown(from), back)];
      }),
      planks.slice(1).map(() => shade(paint, 0.8 + 0.4 * rng())),
    ), Math.PI / 2, rng),
  );
  // 比門洞寬：斜著看，門板邊上的縫才不會透光。
  parts.matte.push(panel(left - 0.2, right + 0.2, floor, spring + 1.4, back - 0.03, 0x0b0b0a));
  parts.enamel.push(
    ...[1.1, 4.4].map((up) => only(block(left + 0.05, right - 0.7, floor + up, floor + up + 0.2, back, back + 0.06, 0x1a1b1c), 'front', 'up')),
    only(block(right - 0.5, right - 0.34, floor + 2.8, floor + 3.5, back, back + 0.12, 0x1a1b1c), 'front', 'left', 'up'),
  );
  profileRoof(parts, { outline: [[x - 0.6, top - 0.15], [middle, top + 1.5], [x1 + 0.6, top - 0.15]], back: -THICK_FT - 0.6, front: front + 0.75, colors: [0x4e4238, 0x5e5044], trim: 0x3a2a1f, soffit: 0x4b382b, barge: 0.4 }, look);
  parts.stucco.push(polygons([[at(x, top, front), at(x1, top, front), at(middle, top + 1.05, front)]], 0xb7a883));
  wallLamp(parts, x - 0.55, floor + 5.3, 0.5, look);
  addressPlate(parts, number, middle, floor + 7.98, front + 0.06);
}

/** 街角的那兩戶：擋土牆轉進橫街。東邊的青石牆上有一扇小門；對街遠處的那一道是平的。 */
function cornerWalls(parts: RainParts, sill: Sill, look: Look): void {
  const [east, west] = [101, 161];
  const flat: Look = { ...look, detail: 'low' };
  // 轉角的人行道往路口斜下去，牆腳跟著低一點。
  const [foot, top] = [(): number => sill(east) - 0.15, sill(east) + WALL_FT];
  const door: WallDoor = { x: 17.4, number: 1448, brick: 0x565b60, paint: 0x4a2a26 };
  put(parts, [east, 0, 0], EAST, (side) => {
    for (const [a, b] of [[0, door.x], [door.x + DOOR_FT, 46]] as const) {
      rubble(side.rock, [a, b], top - 0.3, foot, BLUESTONE, flat);
      const joints = spread(a, b, Math.round((b - a) / 5.7));
      side.rock.push(
        // 比正面那道牆高的那一截：轉角的端面，與朝院子的背面。
        only(block(a, b, top - 1.7, top - 0.3, -THICK_FT, 0, 0x565a5c), 'left', 'back'),
        ...joints.slice(1).map((end, index) => only(block(joints[index] ?? a, end - 0.03, top - 0.32, top, -THICK_FT - 0.1, 0.16, shade(0x6b6d6b, 0.9 + 0.1 * (index % 3))), 'front', 'left', 'back', 'up', 'down')),
      );
    }
    wallDoor(side, door, () => sill(east), flat);
  });
  parts.rock.push(only(block(west, west + THICK_FT, sill(west) - 0.15, sill(west) + WALL_FT, -46, -THICK_FT, 0x777166), 'left', 'up'), only(block(west - 0.12, west + THICK_FT, sill(west) + WALL_FT - 0.3, sill(west) + WALL_FT + 0.02, -46, 0.12, 0x857f73), 'left', 'up', 'down', 'front'));
}

/** 兩戶中間的窄巷：木板門，後面是暗的。 */
function sideGates(parts: RainParts, sill: Sill, { detail, rng }: Look): void {
  for (const x of [-92, -58, -24, 10, 44, 76]) {
    const [y, z] = [sill(x) + SOIL_FT, -8.4];
    const wood = 0x5b4a3b;
    const count = detail === 'low' ? 2 : 6;
    // 東邊那一戶的車庫就在這裡的話，門的東半邊站在車庫的屋頂上，不然會插進車庫裡。
    const roof = garageRoof(x, x + 1, sill) ?? -Infinity;
    const foot = (px: number): number => Math.max(y - 0.3, px < x - 0.01 ? -Infinity : roof);
    for (const left of spread(x - 1.5, x + 1.5, count).slice(0, -1)) {
      parts.wood.push(only(block(left + 0.02, left + 3 / count - 0.02, foot(left), y + 5.6 + 0.08 * rng(), z, z + 0.1, shade(wood, 0.8 + 0.35 * rng())), 'front', 'left', 'up'));
    }
    parts.wood.push(...[1.2, 4.6].map((up) => only(block(x - 1.5, y + up < roof ? x : x + 1.5, y + up, y + up + 0.4, z + 0.1, z + 0.2, shade(wood, 0.8)), 'front', 'up', 'down')));
    parts.matte.push(panel(x - 1.6, x, y - 0.3, y + 5.5, z - 0.05, 0x0c0c0b), panel(x, x + 1.6, foot(x), y + 5.5, z - 0.05, 0x0c0c0b));
  }
}

// ── 階梯 ─────────────────────────────────────────────────────────────────

const STAIR_FT = 6;
/** 每一道階梯：開口的西緣、門牌、做法。 */
const STAIRS: readonly { readonly x: number; readonly number: number; readonly kind: 'concrete' | 'brick' | 'stone' | 'boards' }[] = [
  { x: -84, number: 1418, kind: 'concrete' },
  { x: -50, number: 1424, kind: 'brick' },
  { x: -4, number: 1430, kind: 'stone' },
  { x: 52, number: 1442, kind: 'boards' },
];
const TREAD_FT = 0.76;

/** 從人行道最低的那一角爬到 floor 要幾階、最上面一階停在哪個 z。 */
export function stairPlan(x: number, floor: number, sill: Sill): { count: number; rise: number; low: number; landing: number } {
  const low = sill(x);
  const count = Math.ceil((floor - low) / 0.665);
  return { count, rise: (floor - low) / count, low, landing: -0.2 - (count - 1) * TREAD_FT };
}

/** 門柱上的郵箱：鐵皮的箱身、圓頂、小旗。 */
function mailbox(parts: RainParts, x: number, y: number, color: number, { detail }: Look): void {
  const shown = ['front', 'left', 'right', 'down', 'up'] as const;
  parts.metal.push(only(block(x - 0.42, x + 0.42, y, y + 0.95, 0, 0.42, color), ...shown), only(block(x - 0.46, x + 0.46, y + 0.95, y + 1.03, 0, 0.48, shade(color, 0.85)), ...shown));
  if (detail === 'high') {
    parts.metal.push(only(block(x - 0.3, x + 0.3, y + 0.66, y + 0.74, 0.42, 0.46, 0x15161a), 'front'), only(block(x + 0.44, x + 0.5, y + 0.4, y + 1.2, 0.1, 0.2, 0x8e2b22), 'front', 'right', 'left', 'up'));
  }
}

function stairway(parts: RainParts, { x, number, kind }: (typeof STAIRS)[number], floor: number, sill: Sill, look: Look): void {
  const { detail, lampsLit, rng } = look;
  const low = detail === 'low';
  const [x0, x1] = [x, x + STAIR_FT];
  const { count, rise, low: foot, landing } = stairPlan(x, floor, sill);
  const paint = { concrete: 0x85817a, brick: 0x7a4437, stone: 0x77736a, boards: 0x6b685f }[kind];
  // 開口裡的地面接著人行道的斜面；最下面幾階從這裡長出來。
  parts.rock.push(polygons([[at(x0, sill(x0), 0), at(x1, sill(x1), 0), at(x1, sill(x1), -2.4), at(x0, sill(x0), -2.4)]], 0x86827a));
  const lampX = x1 + 0.9;
  const lamp: Pool[] = lampsLit ? [[x1 - 0.2, sill(x1) + 7, 0.4, 3.6, 1.5]] : [];
  const treads: BufferGeometry[] = [];
  // 最上面一階是門廊地板自己的封邊（rainHouses.ts 的 deck，0.7 ft 高），兩側的牆也只到它底下。
  const deck = floor - 0.7;
  flight(treads, [x0, x1], -0.2, foot + rise, count - 1, [rise, TREAD_FT], paint);
  parts[kind === 'brick' ? 'brick' : 'rock'].push(...treads.map((step) => warmed(step, lamp)));
  // 兩旁的牆：前面擋著平台的土，後面是門廊的地板。
  const cheek = kind === 'brick' ? parts.brick : parts.rock;
  const edge = kind === 'concrete' || kind === 'boards' ? 0x74716a : kind === 'brick' ? 0x74443a : 0x67625a;
  for (const [px, facing] of [[x0, 1], [x1, -1]] as const) {
    const wallTop = sill(px) + WALL_FT + 0.02;
    // 比擋土牆的端面往裡一點點，兩片才不會互相閃。
    const inner = px + facing * 0.02;
    const side = (z0: number, z1: number, top: number): Vector3[] => {
      const corners = [at(inner, sill(px) - 0.15, z0), at(inner, sill(px) - 0.15, z1), at(inner, top, z1), at(inner, top, z0)];
      return facing > 0 ? corners.reverse() : corners;
    };
    // 朝上坡、朝下坡的兩面各切成幾格，燈光的漸層才畫得出來。
    for (const [z0, z1] of [[-1.2, 0], [-2.6, -1.2], [-4.2, -2.6], [-6, -4.2]] as const) {
      cheek.push(warmed(polygons([side(z0, z1, wallTop)], edge), lamp));
    }
    const outer = px - facing * 0.45;
    const back = [at(outer, wallTop - 2.5, -6), at(outer, wallTop - 2.5, -THICK_FT), at(outer, wallTop, -THICK_FT), at(outer, wallTop, -6)];
    // 背著階梯的那一面：牆頂比隔壁的平台高出來的一截、門廊底下的一截。
    const behind = [facing > 0 ? back : back.reverse(), quad(Math.min(px, outer), Math.max(px, outer), wallTop - 2.5, wallTop, -THICK_FT), side(-THICK_FT, 0, wallTop).reverse(), side(landing, -6, deck).reverse()];
    cheek.push(polygons([side(landing, -6, deck)], shade(edge, 0.8)), polygons(behind, shade(edge, 0.75)));
    parts.rock.push(only(block(px - (facing > 0 ? 0.55 : 0.1), px + (facing > 0 ? 0.1 : 0.55), wallTop - 0.02, wallTop + 0.24, -6, -THICK_FT, 0x7b7568), 'front', 'left', 'right', 'up', 'down'));
  }
  // 扶手。
  const rail = (px: number): Point[] => [[px, foot + rise + 2.3, -0.35], [px, foot + rise + 3.05, -0.5], [px, floor + 2.95, landing + 0.3], [px, floor + 2.95, landing - 1]];
  const iron = 0x23272a;
  for (const px of [x0 + 0.42, x1 - 0.42]) {
    const path = rail(px);
    parts.trim.push(pipe(low ? path : bent(path, 0.4, 3), 0.075, iron, low ? 3 : 6));
    for (const t of spread(0, 1, low ? 3 : 6)) {
      const step = Math.round(t * (count - 1));
      const [y, z] = [foot + (step + 1) * rise, -0.2 - step * TREAD_FT - 0.4];
      parts.trim.push(tube(0.05, 0.05, 2.95, px, y, z, iron, low ? 3 : 5));
    }
  }
  // 矮門：開著，靠在上坡那一側的牆上。
  const gate = kind === 'stone' ? 0x5b4430 : kind === 'brick' ? 0xc9c2b0 : 0x23272a;
  if (kind !== 'concrete') {
    const y = sill(x1) + 0.5;
    parts.trim.push(...spread(-3, -0.4, low ? 4 : 9).map((z) => only(block(x1 - 0.2, x1 - 0.12, y, y + 3 - (kind === 'stone' ? 0 : 0.3 * Math.sin(((z + 0.4) / 2.6) * Math.PI)) * -1, z - 0.09, z + 0.09, gate), 'left', 'front', 'back', 'up')));
    parts.trim.push(...[0.5, 2.3].map((up) => only(block(x1 - 0.12, x1 - 0.04, y + up, y + up + 0.22, -3.1, -0.3, shade(gate, 0.9)), 'left', 'front', 'up')));
  }
  // 上坡那一側的牆面：郵箱、門牌、燈。
  put(parts, [0, sill(lampX), 0.06], 0, (side) => {
    wallLamp(side, lampX, 5.1, 0.55, look);
    mailbox(side, lampX + 1.5, 3.4, kind === 'boards' ? 0x2c3d33 : 0x1f2326, look);
    // 亂石牆的石頭會凸出來：門牌釘在石頭的前面。
    addressPlate(side, number, lampX + 1.9, 4.68, kind === 'stone' ? 0.12 : 0);
  });
  parts.matte.push(fallenLeaves(Array.from({ length: low ? 6 : 22 }, (): Spot => [lerp(x0 + 0.3, x1 - 0.3, rng() ** 0.6), -0.1 - 1.2 * rng()]), (px) => sill(px), 0.3, rng));
}

// ── 車庫 ─────────────────────────────────────────────────────────────────

const GARAGE = { wide: 10, high: 8.1, door: -2.9 } as const;
/** 兩間車庫：開口的西緣；open 的那一間左半邊的門開著。 */
const GARAGES = [{ x: -24, open: true }, { x: 29, open: false }] as const;

/** 車庫門柱上的燈在哪個 x。 */
const garageLamp = ({ x, open }: { readonly x: number; readonly open: boolean }): number => (open ? x + GARAGE.wide - 0.38 : x + 0.38);

/** 車庫的門檻：洞口兩端人行道的中間。車庫的屋頂是那一戶的平台。 */
const threshold = (x: number, sill: Sill): number => sill(x + GARAGE.wide / 2) + 0.1;
/** 這一段地界裡的車庫屋頂有多高；沒有車庫就是 undefined。 */
export function garageRoof(x0: number, x1: number, sill: Sill): number | undefined {
  const garage = GARAGES.find(({ x }) => x >= x0 && x < x1);
  return garage === undefined ? undefined : threshold(garage.x, sill) + GARAGE.high;
}

/** 屋裡：貼滿東西的牆、工作檯、紙箱、腳踏車、一顆燈泡。全部自己發光（inside）。 */
function garageRoom(parts: RainParts, [x0, x1]: Spot, floor: number, { detail, lampsLit, rng }: Look): void {
  const low = detail === 'low';
  const [front, back, top] = [GARAGE.door, -19, floor + 7.8];
  const lamp = at(lerp(x0, x1, 0.4), floor + 6.7, -8);
  const power = lampsLit ? 1 : 0.18;
  const tone = (r: number, g: number, b: number) => ({ x, y, z }: Vector3): readonly [number, number, number] => {
    const light = power * (0.1 + 1.5 / (1 + ((x - lamp.x) ** 2 + (y - lamp.y) ** 2 + (z - lamp.z) ** 2) / 26));
    return [r * light, g * 0.68 * light, b * 0.36 * light];
  };
  const cells: Spot = low ? [2, 1] : [6, 3];
  const glow = (...args: Parameters<typeof grid>): BufferGeometry => plain(grid(...args));
  parts.inside.push(
    glow([at(x0, floor + 0.02, front), at(x1, floor + 0.02, front), at(x1, floor + 0.02, back), at(x0, floor + 0.02, back)], [cells[1] + 1, cells[0]], tone(0.5, 0.48, 0.44)),
    glow([at(x0, top, back), at(x1, top, back), at(x1, top, front), at(x0, top, front)], [cells[1], cells[0]], tone(0.5, 0.42, 0.34)),
    glow(quad(x0, x1, floor, top, back) as [Vector3, Vector3, Vector3, Vector3], [4, 2], tone(0.72, 0.66, 0.56)),
    glow([at(x1, floor, back), at(x1, floor, front), at(x1, top, front), at(x1, top, back)], cells, tone(0.62, 0.56, 0.48)),
    glow([at(x0, floor, front), at(x0, floor, back), at(x0, top, back), at(x0, top, front)], cells, tone(0.5, 0.46, 0.4)),
  );
  // 貨架：東牆兩層半、後牆的洞洞板；亮度照位置乘上去。
  const shelves = [stocked([x1 - 1.1, -17], [x1 - 1.1, -4.2], floor + 2.3, 3, PAINT - 4, rng()), stocked([x0 + 0.4, back + 0.6], [x1 - 1.4, back + 0.6], floor + 3.6, 2, PAINT + 2, rng())];
  parts.inside.push(...shelves.map((shelf) => tinge(shelf, (x, y, z) => tone(1.3, 1.5, 1.7)(at(x, y, z)))));
  const thing = (a: number, b: number, y0: number, y1: number, z0: number, z1: number, color: readonly [number, number, number]): void => {
    const piece = plain(only(block(a, b, floor + y0, floor + y1, z0, z1, 0xffffff), 'front', 'left', 'up'));
    const normals = piece.getAttribute('normal');
    parts.inside.push(tinge(piece, (x, y, z, index) => {
      const [r, g, blue] = tone(...color)(at(x, y, z));
      const facing = normals.getY(index) > 0.5 ? 1.25 : normals.getZ(index) > 0.5 ? 0.62 : 0.95;
      return [r * facing, g * facing, blue * facing];
    }));
  };
  for (const y of [2.1, 3.42, 4.58, 5.72]) {
    thing(x1 - 1.4, x1, y, y + 0.16, -17.2, -4, [0.5, 0.34, 0.2]);
  }
  for (const z of [-17.2, -13, -8.6, -4.2]) {
    thing(x1 - 1.4, x1 - 1.24, 0, 7.2, z, z + 0.16, [0.42, 0.3, 0.18]);
  }
  thing(x1 - 2.7, x1 - 0.3, 0, 1.9, -8.2, -5.4, [0.62, 0.46, 0.28]);
  thing(x1 - 2.4, x1 - 0.4, 0, 1.4, -11.4, -9, [0.5, 0.4, 0.3]);
  thing(x1 - 2.3, x1 - 0.5, 1.4, 2.4, -11, -9.2, [0.3, 0.42, 0.5]);
  thing(x0 + 0.6, x1 - 2, 2.9, 3.15, back, back + 2.2, [0.6, 0.4, 0.22]);
  thing(x0 + 0.8, x0 + 3, 0, 2.9, back + 0.4, back + 1.9, [0.4, 0.2, 0.14]);
  thing(x1 - 5.2, x1 - 3.2, 0, 1.7, -17.6, -15.6, [0.62, 0.48, 0.3]);
  thing(x1 - 4.9, x1 - 3.5, 1.7, 2.7, -17.3, -15.9, [0.55, 0.44, 0.3]);
  // 靠東牆的腳踏車：兩個輪子與車架。
  if (!low) {
    const dark = (points: Point[], radius: number, ends: 'capped' | 'joined'): void => {
      parts.inside.push(tinge(glowing(pipe(points, radius, 0xffffff, 4, ends), [1, 1, 1]), (x, y, z) => tone(0.17, 0.09, 0.09)(at(x, y, z))));
    };
    const wheel = (z: number): Point[] => spread(0, Math.PI * 2, 14).slice(0, -1).map((angle): Point => [x1 - 3.1, floor + 1.15 + 1.1 * Math.sin(angle), z + 1.1 * Math.cos(angle)]);
    dark(wheel(-6.4), 0.06, 'joined');
    dark(wheel(-9.9), 0.06, 'joined');
    dark([[x1 - 3.1, floor + 1.15, -9.9], [x1 - 3.1, floor + 1.1, -8.5], [x1 - 3.1, floor + 2.7, -7], [x1 - 3.1, floor + 1.15, -6.4]], 0.07, 'capped');
    dark([[x1 - 3.1, floor + 1.15, -9.9], [x1 - 3.1, floor + 2.7, -8.9], [x1 - 3.1, floor + 2.7, -7]], 0.06, 'capped');
    dark([[x1 - 3.1, floor + 1.1, -8.5], [x1 - 3.1, floor + 3, -9], [x1 - 3.1, floor + 3.05, -9.4]], 0.06, 'capped');
    dark([[x1 - 3.5, floor + 3.3, -6.9], [x1 - 3.1, floor + 3.2, -7], [x1 - 2.7, floor + 3.3, -6.9]], 0.05, 'capped');
  }
  parts.inside.push(
    glowing(tube(0.12, 0.62, 0.42, lamp.x, lamp.y + 0.1, lamp.z, 0xffffff, low ? 6 : 12), [0.5 * power, 0.3 * power, 0.14 * power]),
    bulb(0.58, lamp.x, lamp.y + 0.12, lamp.z, low ? 6 : 12, lampsLit),
    glowing(tube(0.02, 0.02, top - lamp.y - 0.5, lamp.x, lamp.y + 0.5, lamp.z, 0xffffff, 3), [0.05, 0.04, 0.03]),
  );
}

/** 一扇舊的木板門：框、直板、上面一排小玻璃（裡面亮著）、鐵件。x0–x1 是門扇，z 是門板的正面。 */
function boardDoor(parts: RainParts, [x0, x1]: Spot, [y0, y1]: Spot, z: number, color: number, panes: number, { detail, lampsLit, rng }: Look): void {
  const low = detail === 'low';
  const count = low ? 3 : Math.round((x1 - x0) / 0.42);
  const sill0 = y1 - 2.3;
  for (const x of spread(x0, x1, count).slice(0, -1)) {
    parts.wood.push(only(block(x + 0.015, x + (x1 - x0) / count - 0.015, y0, panes > 0 ? sill0 : y1, z - 0.1, z, shade(color, 0.82 + 0.3 * rng())), 'front', ...(low ? [] : (['left', 'right'] as const))));
  }
  const frame = (a: number, b: number, c: number, d: number): BufferGeometry => only(block(a, b, c, d, z - 0.1, z + 0.09, shade(color, 1.06)), 'front', 'left', 'right', 'up', 'down');
  parts.wood.push(frame(x0, x0 + 0.42, y0, y1), frame(x1 - 0.42, x1, y0, y1), frame(x0 + 0.42, x1 - 0.42, y0, y0 + 0.62), frame(x0 + 0.42, x1 - 0.42, y1 - 0.42, y1), frame(x0 + 0.42, x1 - 0.42, sill0 - 0.42, sill0));
  parts.matte.push(panel(x0, x1, y0, panes > 0 ? sill0 : y1, z - 0.12, 0x0c0b0a));
  if (panes > 0) {
    const xs = spread(x0 + 0.42, x1 - 0.42, panes);
    parts.glass.push(panel(x0 + 0.42, x1 - 0.42, sill0, y1 - 0.42, z - 0.05, 0xffffff));
    parts.trim.push(...xs.slice(1, -1).map((x) => only(block(x - 0.06, x + 0.06, sill0, y1 - 0.42, z - 0.1, z + 0.03, color), 'front', 'left')));
    const power = lampsLit ? 1 : 0.15;
    parts.inside.push(plain(grid(quad(x0 + 0.3, x1 - 0.3, sill0 - 0.1, y1 - 0.3, z - 0.4) as [Vector3, Vector3, Vector3, Vector3], [low ? 2 : 6, 2], ({ x }, _u, v) => {
      const light = power * (0.5 + 0.6 * Math.max(0, 1 - Math.abs(x - lerp(x0, x1, 0.62)) / 3)) * (0.7 + 0.5 * v);
      return [light, light * 0.6, light * 0.27];
    })));
  }
}

function garage(parts: RainParts, { x, open }: (typeof GARAGES)[number], sill: Sill, look: Look): void {
  const { detail, lampsLit, rng } = look;
  const low = detail === 'low';
  const [x0, x1] = [x, x + GARAGE.wide];
  const floor = threshold(x, sill);
  const roof = floor + GARAGE.high;
  const concrete = open ? 0x777269 : 0x827b6e;
  const [left, right] = [x0 + 0.75, x1 - 0.75];
  const lintel = roof - 1.05;
  const foot = (px: number): number => sill(px) - 0.15;
  const pools: Pool[] = lampsLit && open ? [[left + 2.2, floor + 1, GARAGE.door + 0.4, 3.2, 2.4]] : [];
  // 坡道：前緣剛好貼著人行道的斜面，後緣是平的門檻；中間一道截水溝。
  const cells: Spot = low ? [4, 2] : [12, 5];
  const apron = grid([at(x0, 0, 0), at(x1, 0, 0), at(x1, 0, GARAGE.door), at(x0, 0, GARAGE.door)], cells, () => [0.2, 0.19, 0.17]);
  const spots = apron.getAttribute('position');
  for (let index = 0; index < spots.count; index += 1) {
    const t = Math.min(1, spots.getZ(index) / (GARAGE.door + 0.5));
    spots.setY(index, lerp(sill(spots.getX(index)), floor, t));
  }
  apron.computeVertexNormals();
  parts.rock.push(warmed(apron, pools));
  parts.matte.push(only(block(left, right, floor - 0.02, floor + 0.015, GARAGE.door + 0.12, GARAGE.door + 0.45, 0x17181a), 'up'));
  parts.metal.push(...spread(left + 0.1, right - 0.1, low ? 8 : 30).map((px) => only(block(px - 0.035, px + 0.035, floor, floor + 0.03, GARAGE.door + 0.12, GARAGE.door + 0.45, 0x5a5d5c), 'up')));
  // 混凝土的框：兩根柱、橫樑、往裡的側面。
  const jamb = (a: number, b: number): BufferGeometry => polygons([[at(a, foot(a), 0), at(b, foot(b), 0), at(b, lintel, 0), at(a, lintel, 0)]], concrete);
  const reveal = (px: number, faceRight: boolean): BufferGeometry => {
    const corners = [at(px, foot(px), 0), at(px, floor - 0.15, GARAGE.door), at(px, lintel, GARAGE.door), at(px, lintel, 0)];
    return warmed(polygons([faceRight ? corners : corners.reverse()], shade(concrete, 0.8)), pools);
  };
  parts.rock.push(
    jamb(x0, left), jamb(right, x1), reveal(left, true), reveal(right, false),
    only(block(x0, x1, lintel, roof - 0.32, GARAGE.door, 0, concrete), 'front', 'down'),
    // 兩側高出隔壁平台的牆、屋頂平台。
    only(block(x0, x1, foot(x0), roof - 0.32, -9, 0, shade(concrete, 0.94)), 'left', 'right'),
    only(block(x0 - 0.2, x1 + 0.2, roof - 0.32, roof, -9, 0.3, shade(concrete, 0.86)), 'front', 'left', 'right', 'up', 'down'),
  );
  parts.stains.push(stain((x0 + x1) / 2, 9, roof - 0.34, low ? 5 : 14, 2.6, 0, Math.round(1e5 * rng())), stain(x0 + 0.35, 0.3, lintel, 3, 5, 0, 61), stain(x1 - 0.35, 0.3, lintel, 3, 5, 0, 62));
  const z = GARAGE.door;
  const middle = (left + right) / 2;
  if (open) {
    const door: Spot = [floor + 0.04, lintel];
    // 吊軌的兩扇門：西邊那一扇推到東邊那一扇的前面，左半邊看得進去。
    boardDoor(parts, [middle - 0.1, right], door, z - 0.22, 0x5e6a5c, 3, look);
    boardDoor(parts, [middle + 0.35, right + 0.02], door, z + 0.04, 0x64705f, 3, look);
    parts.metal.push(only(block(left, right, lintel - 0.34, lintel - 0.16, z + 0.12, z + 0.26, 0x4a3a30), 'front', 'down'), ...[middle + 1, right - 0.7].map((px) => only(block(px - 0.12, px + 0.12, lintel - 0.75, lintel - 0.1, z + 0.1, z + 0.3, 0x3b3633), 'front', 'left', 'right')));
    garageRoom(parts, [left, right], floor, look);
  } else {
    // 門底到地面、兩扇中間的壓條都不留縫，不然會透出後面的天光。
    const door: Spot = [floor - 0.05, lintel];
    boardDoor(parts, [left, middle - 0.02], door, z, 0x4b2f27, 4, look);
    boardDoor(parts, [middle + 0.02, right], door, z, 0x4b2f27, 4, look);
    parts.wood.push(only(block(middle - 0.1, middle + 0.1, ...door, z, z + 0.13, 0x4b2f27), 'front', 'left', 'right'));
    parts.metal.push(...[-0.35, 0.25].map((dx) => only(block(middle + dx, middle + dx + 0.1, floor + 3.2, floor + 4.1, z + 0.09, z + 0.2, 0x26221f), 'front', 'left', 'right')));
  }
  wallLamp(parts, garageLamp({ x, open }), lintel - 1.3, 0.5, look);
  // 平台的欄杆與花盆。
  const y = roof;
  const rail = open ? 0x36443a : 0x3a2a1f;
  for (const [from, to] of [[[x0 + 0.1, y, 0], [x1 - 0.1, y, 0]], [[x0 + 0.1, y, -8], [x0 + 0.1, y, 0]], [[x1 - 0.1, y, -8], [x1 - 0.1, y, 0]]] as const) {
    railing(parts, from, to, 3, rail, look, open ? { gap: 0.74, width: 0.46 } : { gap: 0.5 });
  }
  parts.trim.push(...[x0 + 0.1, (x0 + x1) / 2, x1 - 0.1].map((px) => only(block(px - 0.2, px + 0.2, y, y + 3.3, -0.2, 0.2, rail), 'front', 'left', 'right', 'back', 'up')));
  for (const [px, pz, size, color] of [[x0 + 1.6, -1.4, 0.85, 0x3f5a30], [x1 - 1.8, -1.5, 1, 0x4a6334], [x0 + 4.4, -1.3, 0.7, 0x55693a]] as const) {
    parts.matte.push(tube(size * 0.8, size * 0.58, size * 1.1, px, y, pz, 0x6d4a3a, low ? 6 : 10));
    parts.leaves.push(shrub(size, px, y + size * 1.7, pz, color, detail, Math.round(px * 7 + 900)));
  }
}

/** 牆腳往東、往西兩頭遠處的牆：簡單的階梯狀。 */
function farWalls(parts: RainParts, sill: Sill): void {
  const lawn = (x0: number, x1: number, front: number): BufferGeometry =>
    polygons([[at(x0, sill(x0) + SOIL_FT, front), at(x1, sill(x1) + SOIL_FT, front), at(x1, sill(x1) + SOIL_FT, -40), at(x0, sill(x0) + SOIL_FT, -40)]], 0x4a5536);
  for (const [x0, x1] of [[-300, -126], [161, 300]] as const) {
    for (const { a, b, top } of steps(x0, x1, sill, 11)) {
      const color = Math.round(a / 11) % 3 === 0 ? 0x6b665c : 0x777166;
      parts.rock.push(only(block(a, b, Math.min(sill(a), sill(b)) - 0.15, top, -THICK_FT, 0, color), 'front', 'left', 'up'), only(block(a, b, top - 0.3, top + 0.02, -THICK_FT, 0.12, shade(color, 1.12)), 'front', 'left', 'up'));
    }
    parts.earth.push(lawn(x0, x1, -THICK_FT));
  }
  // 草地一直鋪到第一棟房子的牆腳。
  parts.earth.push(lawn(-126, -124.6, -8.9));
}

/** floorAt：每一道階梯要爬到多高（那一戶的一樓）。 */
export function rainWalls(parts: RainParts, sill: Sill, floorAt: (x: number) => number, look: Look): void {
  const near = createRainParts();
  for (const [x0, x1, kind] of RUNS) {
    if (kind === 'boards') {
      concreteWall(near, [x0, x1], sill, look);
    } else if (kind === 'brick' || kind === 'clinker') {
      brickWall(near, [x0, x1], sill, kind === 'clinker', look);
    } else {
      stoneWall(near, [x0, x1], sill, kind === 'rubble' ? FIELDSTONE : BLUESTONE, look);
    }
  }
  for (const door of DOORS) {
    wallDoor(near, door, sill, look);
  }
  terrace(near, sill, look);
  // 牆上每一盞燈照亮的一圈；水痕是半透明的薄膜，不必。
  const lamps = [...STAIRS.map(({ x }) => ({ x: x + STAIR_FT + 0.9, up: 5.1 })), ...GARAGES.map((one) => ({ x: garageLamp(one), up: 6 })), ...DOORS.map(({ x }) => ({ x: x - 0.55, up: 5.9 }))];
  const pools = look.lampsLit ? lamps.map(({ x, up }): Pool => [x, sill(x) + up, 0.9, 2.7, 2.2]) : [];
  addParts(parts, near, (piece) => (piece.hasAttribute('uv') ? warmed(piece, pools) : piece));
  sideGates(parts, sill, look);
  for (const stair of STAIRS) {
    stairway(parts, stair, floorAt(stair.x), sill, look);
  }
  for (const one of GARAGES) {
    garage(parts, one, sill, look);
  }
  cornerWalls(parts, sill, look);
  farWalls(parts, sill);
}
