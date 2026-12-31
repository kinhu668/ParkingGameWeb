// 2-5 南側：公園的矮石牆、兩根門柱中間的寬石階、牆後面往上的草地（小徑、長椅、飲水台、樹下的土）。
// 座標同 rainHomes.ts 的公園：z = 0 是牆的正面，往 −z 進公園；南側轉了 180°，本地的 x 是關卡的 −x。單位是英尺。
import { Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import { EAST, turned, WEST } from './alleyKit';
import { tinge } from './backyardHouses';
import { sweep } from './cinemaKit';
import { glowing } from './interiorKit';
import { block, lerp, mixed, only, polygons, rod, shade, type Point } from './partShapes';
import { spread, type Spot } from './plazaStores';
import { at, createRainParts, flight, put, rubble, warmed, type Look, type Pool, type RainParts, type Rubble, type Sill } from './rainKit';
import { blades, fallenLeaves, fern, ivy, LEAF, thicket } from './rainPlants';
import { addParts, bench, disc, litterBin, stain, tube, type BuildingBlock } from './storefrontKit';
import { meshOf, pipe } from './tubes';
import { shrub } from './foliage';

/** 整個公園的東西兩端（關卡的 101 到 −300）、階梯的開口、樹幹的位置（樹由場景擺）。 */
const PARK: Spot = [-101, 300];
const STAIR: Spot = [-50, -38];
const TREES: readonly Spot[] = [[-22, -13], [47, -13], [16, -16], [86, -13], [-66, -14], [-2, -31], [66, -31], [-84, -29], [132, -15], [172, -13]];

const WALL_FT = 5.4;
const THICK_FT = 1.5;
/** 階梯兩邊的矮牆，一段一段跟著坡走：車橫在路上、車尾懸到人行道上時，鏡頭要抬高越過它。 */
export const parkWallBlocks = (sill: Sill): BuildingBlock[] =>
  ([[PARK[0], STAIR[0]], [STAIR[1], PARK[1]]] as const).flatMap(([from, to]) => {
    const stops = spread(from, to, Math.round((to - from) / 25));
    return stops.slice(1).map((x1, index) => {
      const x0 = stops[index] ?? x1;
      const base = sill((x0 + x1) / 2);
      return { x0, x1, front: 0, back: -THICK_FT, base, top: base + WALL_FT };
    });
  });
const FIELD: Rubble = { palette: [0x716d62, 0x7d766a, 0x625f58, 0x87806f, 0x6e6455, 0x5b5b57], mortar: 0x45433c, size: [1.55, 0.7], relief: 0.13 };
const MOSS = 0x55633a;

const wave = (x: number, z: number): number => Math.sin(x * 0.21 + z * 0.13) * 0.5 + Math.sin(x * 0.53 - z * 0.37 + 2) * 0.3 + Math.sin(x * 1.3 + z * 0.9 + 4) * 0.2;
/** 0 到 1 的平滑過渡。 */
const ease = (t: number): number => {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
};

// ── 地形 ─────────────────────────────────────────────────────────────────

const STEP = { rise: 0.52, tread: 1.15 } as const;
/** 石階頂的平台到最上面一階後面多遠。 */
const LANDING_FT = 7;

/** 橫街那一側（關卡的 x = 101）的牆面在哪個 x；轉角與石階兩旁的門柱。 */
const RETURN_X = PARK[0] + 0.6;
const PIERS: readonly number[] = [PARK[0] + 1.41, STAIR[0] - 1.15, STAIR[1] + 1.15];
/** 小徑邊的燈柱在哪裡（離樹幹 15 ft 以上，不會插在樹冠裡）、多高；門柱頂端多高。 */
const LAMPS: readonly Spot[] = [[-97, -20.6], [-21, -28.7], [31.5, -21.6], [108, -22.6]];
const POST_FT = 7.8;
const pierTop = (x: number, sill: Sill): number => sill(x) + 6.7;

/** 石階：從人行道最低的那一角（西邊）爬到草地；landing 是最上面一階的 z、top 是它的高度。 */
function stairOf(sill: Sill): { count: number; low: number; top: number; landing: number } {
  const low = sill(STAIR[1]);
  const count = Math.round((sill((STAIR[0] + STAIR[1]) / 2) + 5.2 - low) / STEP.rise);
  return { count, low, top: low + count * STEP.rise, landing: -0.35 - (count - 1) * STEP.tread };
}

/** 草地的高度：牆後面是矮一點的花圃，接著是跟著街道的坡、往南慢慢升高的草地；石階的頂端附近是平的。 */
function terrain(sill: Sill): (x: number, z: number) => number {
  const { top, landing } = stairOf(sill);
  return (x, z) => {
    const back = -z - THICK_FT;
    // 只有 30 ft 長的緩緩起伏：草地的格子畫不出更細的。
    const swell = 0.18 * Math.sin(x * 0.21 + z * 0.13) * ease((back - 2) / 8);
    const open = sill(x) + lerp(4.35, 5.05, ease(back / 4)) + 0.045 * Math.max(0, back - 3) + swell;
    const beside = Math.max(0, Math.abs(x - (STAIR[0] + STAIR[1]) / 2) - 6);
    const near = (1 - ease(beside / 9)) * ease((back - 6) / 5) * (1 - ease((landing - 12 - z) / 14));
    // 橫街那一側的牆是平的：草地從牆後面斜著爬上去，兩個坡圓滑地接起來。
    const bank = sill(PARK[0]) + 4.6 + 0.34 * Math.max(0, x - RETURN_X - THICK_FT);
    return lerp((open + bank - Math.hypot(open - bank, 1)) / 2, top, near);
  };
}

type Height = ReturnType<typeof terrain>;

/** 不等距的格子：越遠越疏；hole 裡面的不畫。 */
function field(xs: readonly number[], zs: readonly number[], height: Height, tone: (x: number, z: number) => number, skip: (x: number, z: number) => boolean): BufferGeometry {
  const positions = zs.flatMap((z) => xs.flatMap((x) => [x, height(x, z), z]));
  const indices: number[] = [];
  for (let row = 0; row + 1 < zs.length; row += 1) {
    for (let column = 0; column + 1 < xs.length; column += 1) {
      if (!skip(((xs[column] ?? 0) + (xs[column + 1] ?? 0)) / 2, ((zs[row] ?? 0) + (zs[row + 1] ?? 0)) / 2)) {
        // zs 往 −z 走：左下、右下、右上、左上。
        const corner = row * xs.length + column;
        indices.push(corner, corner + 1, corner + xs.length + 1, corner, corner + xs.length + 1, corner + xs.length);
      }
    }
  }
  const mesh = meshOf(positions, positions, indices, 0xffffff);
  mesh.computeVertexNormals();
  const normals = mesh.getAttribute('normal');
  for (let index = 0; index < normals.count; index += 1) {
    if (normals.getY(index) < 0.1) {
      // 洞裡面沒有三角形用到的點。
      normals.setXYZ(index, 0, 1, 0);
    }
  }
  const paint = polygons(zs.flatMap((z) => xs.map((x) => [at(x, 0, z), at(x + 1, 0, z), at(x, 0, z - 1)])), zs.flatMap((z) => xs.map((x) => tone(x, z)))).getAttribute('color');
  return tinge(mesh, (_x, _y, _z, index) => [paint.getX(index * 3), paint.getY(index * 3), paint.getZ(index * 3)]);
}

/** 從 from 到 to，每一步的長度由 first 慢慢變成 last。 */
function stretch(from: number, to: number, first: number, last: number): number[] {
  const total = Math.abs(to - from);
  const stops = [from];
  for (let gone = first; gone < total - last * 0.4; gone += lerp(first, last, gone / total)) {
    stops.push(from + Math.sign(to - from) * gone);
  }
  return [...stops, to];
}

/** 草地的格子：近的密、遠的疏。 */
interface Grid {
  readonly xs: readonly number[];
  readonly zs: readonly number[];
}

function lawnGrid(landing: number, low: boolean): Grid {
  const step = low ? 7 : 2.6;
  return {
    xs: [...spread(RETURN_X + THICK_FT - 0.1, STAIR[0], Math.round((STAIR[0] - PARK[0]) / step)), ...spread(STAIR[0], STAIR[1], low ? 2 : 5).slice(1), ...stretch(STAIR[1], PARK[1], step, low ? 60 : 24).slice(1)],
    zs: [-1.4, ...(low ? [-3.6, -7] : [-2.2, -3.2, -4.4, -6, -8, -10]), ...stretch(landing, -399.5, low ? 6 : 2.4, low ? 90 : 40)],
  };
}

/** 畫出來的草地有多高：一格是兩片平的三角形。放在草地上的東西照著它，才不會被蓋住或浮起來。 */
function drawn({ xs, zs }: Grid, height: Height): Height {
  const span = (stops: readonly number[], value: number): Spot => {
    const found = stops.findIndex((stop, index) => index > 0 && (stop - value) * (stop - (stops[index - 1] ?? stop)) >= 0);
    const next = found < 0 ? stops.length - 1 : found;
    return [stops[next - 1] ?? 0, stops[next] ?? 0];
  };
  return (x, z) => {
    const [[x0, x1], [z0, z1]] = [span(xs, x), span(zs, z)];
    const [u, v] = [(x - x0) / (x1 - x0), (z - z0) / (z1 - z0)];
    const [first, last] = [height(x0, z0), height(x1, z1)];
    const side = u > v ? height(x1, z0) : height(x0, z1);
    return first + (side - first) * Math.max(u, v) + (last - side) * Math.min(u, v);
  };
}

function lawn(parts: RainParts, { xs, zs }: Grid, height: Height, landing: number, { detail, rng }: Look): void {
  const low = detail === 'low';
  const grass = (x: number, z: number): number => {
    const patch = 0.5 + 0.5 * wave(x * 1.7, z * 1.7);
    const bare = TREES.reduce((most, [tx, tz]) => Math.max(most, 1 - Math.hypot(x - tx, z - tz) / 8), 0);
    const bed = 1 - ease((-z - 2.2) / 2);
    return shade(mixed(mixed(mixed(0x46582c, 0x5d6b36, patch), 0x3d3323, 0.8 * ease(bare * 1.6)), 0x33291d, 0.9 * bed), 1 - 0.45 * ease((-z - 50) / 90));
  };
  parts.earth.push(field(xs, zs, height, grass, (x, z) => x > STAIR[0] && x < STAIR[1] && z > landing - LANDING_FT + 2));
  // 草葉：牆頭最密，往裡慢慢變疏；石階、樹下的土不長。
  const spots: Point[] = [];
  const wanted = low ? 1500 : 12500;
  while (spots.length < wanted) {
    const [x, back] = [lerp(RETURN_X + 2.2, 150, rng()), 2.4 + 22 * rng() ** 2.2];
    const clear = TREES.every(([tx, tz]) => Math.hypot(x - tx, -back - tz) > 2.6 + 2 * rng());
    if (clear && (x < STAIR[0] - 0.8 || x > STAIR[1] + 0.8)) {
      spots.push([x, height(x, -back) - 0.03, -back]);
    }
  }
  parts.matte.push(blades(spots, low ? 0.62 : 0.42, 0x4e6130, rng));
  const scattered = Array.from({ length: low ? 160 : 1500 }, (): Spot => {
    const tree = TREES[Math.floor(rng() * TREES.length)] ?? [0, 0];
    const [angle, out] = [rng() * Math.PI * 2, 11 * rng() ** 0.7];
    return [tree[0] + Math.cos(angle) * out, Math.min(-2.2, tree[1] + Math.sin(angle) * out)];
  }).filter(([x, z]) => x < STAIR[0] || x > STAIR[1] || z < landing);
  parts.matte.push(fallenLeaves(scattered, height, low ? 0.6 : 0.42, rng));
}

/** 樹下：一圈裸土與幾條半埋著的樹根。 */
function roots(parts: RainParts, height: Height, rng: Rng): void {
  for (const [x, z] of TREES) {
    const rim = spread(0, Math.PI * 2, 22).slice(0, -1).map((angle): Spot => {
      const out = 3.1 + 0.9 * Math.sin(angle * 3 + x) + 0.5 * rng();
      return [x + Math.cos(angle) * out, z + Math.sin(angle) * out];
    });
    const point = ([px, pz]: Spot, t: number): Vector3 => at(lerp(x, px, t), height(lerp(x, px, t), lerp(z, pz, t)) + 0.05 + 0.32 * (1 - t) ** 2, lerp(z, pz, t));
    const rings = [0, 0.35, 0.7, 1];
    const faces = rim.flatMap((from, index) => {
      const to = rim[(index + 1) % rim.length] ?? from;
      return rings.slice(1).map((outer, ring) => [point(to, outer), point(from, outer), point(from, rings[ring] ?? 0), point(to, rings[ring] ?? 0)]);
    });
    parts.earth.push(tinge(polygons(faces, 0x3a2e21), (px, _y, pz) => 0.8 + 0.5 * Math.abs(wave(px * 5, pz * 5))));
    for (let root = 0; root < 7; root += 1) {
      const angle = (root / 7) * Math.PI * 2 + 0.6 * rng();
      const along = (out: number, bend: number): Point => {
        const [px, pz] = [x + Math.cos(angle + bend) * out, z + Math.sin(angle + bend) * out];
        return [px, height(px, pz) + 0.4 * Math.max(0, 1 - out / 2.6), pz];
      };
      const [a, b, c] = [along(0.5, 0), along(1.7, 0.16), along(3.2, 0.34 * (rng() - 0.3))];
      parts.wood.push(rod(a, b, 0.34, 0.24, 0x4c4238, 6, 0.05), rod(b, c, 0.24, 0.07, 0x463c32, 6, 0.05));
    }
  }
}

/** 濕的小徑：順著 path 走，寬 wide；邊上一排矮石。 */
function trail(parts: RainParts, path: readonly Spot[], wide: number, height: Height, { detail, rng }: Look): void {
  // 路面是平的一塊一塊，草地的折線會從中間凸出來：格子越疏，墊得越高。
  const [steps, lift] = detail === 'low' ? [3, 0.27] : [9, 0.14];
  // Catmull–Rom：小徑是平順的彎。
  const line = path.slice(1).flatMap((to, index) => {
    const from = path[index] ?? to;
    const [before, after] = [path[index - 1] ?? from, path[index + 2] ?? to];
    return spread(0, 1, steps).slice(index === 0 ? 0 : 1).map((t): Spot => {
      const mix = (a: number, b: number, c: number, d: number): number => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
      return [mix(before[0], from[0], to[0], after[0]), mix(before[1], from[1], to[1], after[1])];
    });
  });
  const rails = line.map(([x, z], index) => {
    const [[ax, az], [bx, bz]] = [line[Math.max(0, index - 1)] ?? [x, z], line[Math.min(line.length - 1, index + 1)] ?? [x, z]];
    const length = Math.hypot(bx - ax, bz - az);
    return [-1, -0.4, 0.4, 1].map((side) => {
      const [px, pz] = [x - ((bz - az) / length) * side * (wide / 2), z + ((bx - ax) / length) * side * (wide / 2)];
      return at(px, height(px, pz) + lift - 0.05 * Math.abs(side), pz);
    });
  });
  const faces = rails.slice(1).flatMap((next, index) => [0, 1, 2].map((side) => [rails[index]?.[side], rails[index]?.[side + 1], next[side + 1], next[side]].filter((point) => point !== undefined)));
  const paving = polygons(faces, faces.map((_, index) => shade(index % 3 === 1 ? 0x55534e : 0x474640, 0.94 + 0.12 * rng())), at(0, -500, 0));
  // 法線照著草地的坡：濕的路面才不會一格一格各自反光。
  const [spots, normals] = [paving.getAttribute('position'), paving.getAttribute('normal')];
  for (let index = 0; index < spots.count; index += 1) {
    const [x, z] = [spots.getX(index), spots.getZ(index)];
    const up = at(height(x - 2, z) - height(x + 2, z), 4, height(x, z - 2) - height(x, z + 2)).normalize();
    normals.setXYZ(index, up.x, up.y, up.z);
  }
  // 兩邊的側面往下伸進草地裡。
  const curbs = rails.slice(1).flatMap((next, index) => [3, 0].flatMap((side) => {
    const [from, to] = side === 3 ? [rails[index]?.[side], next[side]] : [next[side], rails[index]?.[side]];
    return from === undefined || to === undefined ? [] : [[from.clone().setY(from.y - 0.45), to.clone().setY(to.y - 0.45), to, from]];
  }));
  parts.rock.push(paving, polygons(curbs, 0x3c3a35));
}

// ── 牆與石階 ─────────────────────────────────────────────────────────────

/** 牆的石頭長苔：越靠近牆頂與牆腳越綠。 */
const mossy = (geometry: BufferGeometry, sill: Sill): BufferGeometry =>
  tinge(geometry, (x, y) => {
    const up = y - sill(x);
    const green = 0.55 * Math.max(0, 1 - up / 1.1) + 0.6 * Math.max(0, (up - 3.9) / 1.4) * (0.5 + 0.5 * wave(x * 2.3, y * 3));
    return [1 - 0.32 * green, 1 - 0.08 * green, 1 - 0.42 * green];
  });

/** 圓頂的壓頂石：一塊一塊，朝 +Z 的牆頂，前後各出簷一點。 */
function caps(parts: RainParts, [x0, x1]: Spot, top: number, { detail, rng }: Look): void {
  const low = detail === 'low';
  const half = THICK_FT / 2 + 0.17;
  const profile = spread(0, Math.PI, low ? 4 : 9).map((angle): Spot => [half * Math.cos(angle) - THICK_FT / 2, top + 0.5 * Math.abs(Math.sin(angle)) ** 0.8]);
  for (let x = x0; x < x1 - 0.01; ) {
    const next = x1 - x < 3.8 ? x1 : x + 2.3 + 1.6 * rng();
    const color = shade(mixed(FIELD.palette[Math.floor(rng() * 4)] ?? 0x716d62, MOSS, 0.12 + 0.3 * rng()), 0.95 + 0.2 * rng());
    const [a, b] = [x + 0.03, next - 0.03];
    const stone = sweep([{ x: a, z: 0, nx: 0, nz: 1 }, { x: b, z: 0, nx: 0, nz: 1 }], profile, color, true);
    parts.rock.push(stone, only(block(a, b, top, top + 0.02, -half - THICK_FT / 2, half - THICK_FT / 2, shade(color, 0.6)), 'down'));
    for (const [px, flip] of [[b, true], [a, false]] as const) {
      const end = profile.map(([z, y]) => at(px, y, z));
      // 切面沒有長苔，比頂面淺。
      parts.rock.push(polygons([flip ? end.reverse() : end], shade(color, 1.45)));
    }
    x = next;
  }
}

function wall(parts: RainParts, [x0, x1]: Spot, sill: Sill, wide: number, look: Look): void {
  const base = (x: number): number => sill(x) - 0.15;
  const stops = spread(x0, x1, Math.max(1, Math.round((x1 - x0) / wide)));
  const tops = stops.slice(1).map((b, index) => sill((b + (stops[index] ?? b)) / 2) + WALL_FT - 0.5);
  for (const [index, top] of tops.entries()) {
    const [a, b] = [stops[index] ?? 0, stops[index + 1] ?? 0];
    const stones: BufferGeometry[] = [];
    rubble(stones, [a, b], top, base, FIELD, look);
    parts.rock.push(...stones.map((piece) => mossy(piece, sill)), only(block(a, b, top - 1.6, top, -THICK_FT, 0, shade(FIELD.mortar, 1.1)), 'back'));
    // 朝下坡（關卡的西邊，車開過來的方向）的端面。
    const next = tops[index + 1] ?? sill(b) + 0.4;
    if (next < top - 0.1) {
      put(parts, [b, 0, 0], EAST, (side) => rubble(side.rock, [0, THICK_FT], top, () => Math.max(next - 1, base(b)), { ...FIELD, size: [0.8, 0.6] }, look));
    }
    caps(parts, [Math.max(a - 0.12, x0), Math.min(b + 0.12, x1)], top, look);
    parts.stains.push(stain((a + b) / 2, b - a - 1, top - 0.02, look.detail === 'low' ? 5 : 16, 3.4, 0.16, Math.round(1e5 * look.rng())));
  }
}

/** 銅座上的一顆乳白玻璃球（亮著）；(x, y, z) 是座子的底。 */
function globe(parts: RainParts, [x, foot, z]: Point, radius: number, { detail, lampsLit }: Look): void {
  const low = detail === 'low';
  const y = foot + radius * 1.52;
  parts.trim.push(turned([[0.1, 0.01], [0.52, 0], [0.5, 0.16], [0.24, 0.3], [0.2, 0.42], [0.42, 0.56]], x, foot, z, 0x3e4a42, low ? 6 : 16));
  const ball = turned(spread(-Math.PI / 2, Math.PI / 2, low ? 5 : 14).map((angle): Spot => [Math.max(0.01, radius * Math.cos(angle)), radius * Math.sin(angle)]), x, y, z, 0xffffff, low ? 8 : 24);
  const glow = lampsLit ? 1 : 0.24;
  parts.inside.push(tinge(glowing(ball, [1.75 * glow, 1.2 * glow, 0.62 * glow]), (_px, py) => 0.72 + 0.4 * (1 - Math.abs(py - y) / radius)));
}

/** 門柱：亂石砌的方柱、石板壓頂、一盞球燈。 */
function pier(parts: RainParts, x: number, sill: Sill, look: Look): void {
  const [half, z] = [1.15, -THICK_FT / 2];
  const top = pierTop(x, sill);
  const base = (): number => Math.min(sill(x - half), sill(x + half)) - 0.15;
  for (const [turn, px, pz] of [[0, x - half, z + half], [WEST, x - half, z - half], [EAST, x + half, z + half], [Math.PI, x + half, z - half]] as const) {
    put(parts, [px, 0, pz], turn, (side) => rubble(side.rock, [0, half * 2], top, base, { ...FIELD, size: [1.05, 0.72] }, look));
  }
  const slab = (out: number, y0: number, y1: number, color: number): BufferGeometry => only(block(x - half - out, x + half + out, y0, y1, z - half - out, z + half + out, color), 'front', 'left', 'right', 'back', 'up', 'down');
  parts.rock.push(slab(0.26, top, top + 0.36, 0x7d776a), slab(0.02, top + 0.36, top + 0.56, 0x736d61));
  globe(parts, [x, top + 0.56, z], 0.78, look);
}

/** 小徑邊的燈柱：鑄鐵的柱身，頂上一顆球。 */
function lampPost(parts: RainParts, [x, z]: Spot, height: Height, look: Look): void {
  const y = height(x, z) - 0.1;
  const low = look.detail === 'low';
  parts.rock.push(tube(0.75, 0.75, 0.3, x, y, z, 0x6e6b63, low ? 6 : 12));
  parts.trim.push(turned(low ? [[0.34, 0.3], [0.17, 1.6], [0.13, POST_FT]] : [[0.5, 0.3], [0.5, 0.55], [0.32, 0.8], [0.3, 1.9], [0.2, 2.2], [0.17, 2.6], [0.12, POST_FT]], x, y, z, 0x2c3832, low ? 5 : 10));
  globe(parts, [x, y + POST_FT, z], 0.72, look);
}

function stairs(parts: RainParts, sill: Sill, look: Look): void {
  const { detail, rng } = look;
  const low = detail === 'low';
  const [x0, x1] = STAIR;
  const { count, low: foot, top, landing } = stairOf(sill);
  // 開口裡的地面接著人行道的斜面，石階從裡面長出來；上坡那一側的下面幾階埋在坡裡。
  parts.rock.push(polygons([[at(x0, sill(x0), 0), at(x1, sill(x1), 0), at(x1, sill(x1), -5.4), at(x0, sill(x0), -5.4)]], 0x7c786f));
  const treads: BufferGeometry[] = [];
  // 石塊之間的縫後面墊一道深色的，才不會透光。
  flight(treads, [x0 - 0.04, x1 + 0.04], -0.4, foot + STEP.rise - 0.04, count, [STEP.rise, STEP.tread], 0x45423b);
  for (const [a, b] of low ? [[x0, x1] as const] : ([[x0, x0 + 4.3], [x0 + 4.3, x0 + 8.4], [x0 + 8.4, x1]] as const)) {
    flight(treads, [a + 0.015, b - 0.015], -0.35, foot + STEP.rise, count, [STEP.rise, STEP.tread], shade(0x847e72, 0.92 + 0.14 * rng()));
  }
  parts.rock.push(...treads);
  // 階梯頂的平台：比最上面一階與後面的草地高一點點。
  const pad = top + 0.06;
  parts.rock.push(only(block(x0, x1, top - 0.3, pad, landing - LANDING_FT, landing - 1.1, 0x6c685f), 'front', 'left', 'right', 'up'));
  // 兩側擋土的矮牆與斜的壓頂。
  for (const [px, turn] of [[x0, EAST], [x1, WEST]] as const) {
    const slope = (z: number): number => Math.max(sill(px) + WALL_FT - 0.3, lerp(foot + 1.4, top + 1.2, -z / -landing));
    const from = -THICK_FT;
    put(parts, [px, 0, 0], turn, (side) => {
      const span: Spot = turn === EAST ? [-from, -landing] : [landing, from];
      rubble(side.rock, span, slope(landing), () => sill(px) - 0.1, { ...FIELD, size: [1.3, 0.72] }, look);
    });
    const out = px === x0 ? -1 : 1;
    const [a, b] = [Math.min(px, px + out * 1.1), Math.max(px, px + out * 1.1)];
    const y = slope(landing);
    // 朝草地的那一面與兩端：草地比牆頂低，露出上面一截。
    const shown = sill(px) + 4;
    put(parts, [px + out * 1.1, 0, 0], turn === EAST ? WEST : EAST, (side) => {
      rubble(side.rock, turn === EAST ? [landing, from] : [-from, -landing], y, () => shown, { ...FIELD, size: [1.3, 0.72] }, look);
    });
    parts.rock.push(
      only(block(a, b, shown, y, landing, from, 0x6d675c), 'front', 'back'),
      only(block(a - 0.1, b + 0.1, y - 0.02, y + 0.32, landing - 0.4, from + 0.1, 0x7d776a), 'front', 'left', 'right', 'back', 'up', 'down'),
    );
  }
  // 兩側與中間的鐵扶手。
  const iron = 0x20262a;
  for (const x of [x0 + 0.5, (x0 + x1) / 2, x1 - 0.5]) {
    const line: Point[] = [[x, foot + 1.5 * STEP.rise + 2.9, -0.7], [x, top + 2.9, landing + 0.2], [x, top + 2.9, landing - 1]];
    parts.trim.push(pipe(line, 0.09, iron, low ? 4 : 8));
    for (const step of spread(1, count - 1, low ? 2 : 4)) {
      const k = Math.round(step);
      parts.trim.push(tube(0.07, 0.07, 3.27, x, foot + (k + 1) * STEP.rise - 0.05, -0.35 - (k + 0.45) * STEP.tread, iron, low ? 4 : 7));
    }
  }
  parts.matte.push(fallenLeaves(Array.from({ length: low ? 14 : 70 }, (): Spot => [lerp(x0 + 0.3, x1 - 0.3, rng()), landing - 5 * rng()]), () => pad, 0.4, rng));
  puddle(parts, [x0 + 3.4, pad, landing - 3.4], 4.6, 2.4, look);
  puddle(parts, [x1 - 2.8, pad, landing - 4.6], 3, 1.8, look);
}

/** 橫街那一側：一道平的牆，遠處的簡單一點；牆腳到人行道之間補一條水泥。 */
function returnWall(parts: RainParts, sill: Sill, look: Look): void {
  const foot = sill(PARK[0]);
  put(parts, [RETURN_X, 0, 0], WEST, (side) => {
    wall(side, [-46, -1.9], () => foot, 11, look);
    wall(side, [-399.5, -46], () => foot, 40, { ...look, detail: 'low' });
  });
  // 最靠近轉角的 1.1 ft 跟著人行道的無障礙坡道往下斜。
  const [a, b, bend, back] = [PARK[0], RETURN_X + 0.1, -1.1, -399.5];
  parts.rock.push(polygons([
    [at(a, foot, back), at(a, foot, bend), at(b, foot, bend), at(b, foot, back)],
    [at(a, foot, bend), at(a, foot - 0.09, 0), at(b, foot - 0.09, 0), at(b, foot, bend)],
  ], 0x86827a));
}

/** 平的地方積的一灘水：深色、像鏡子一樣亮。低畫質沒有倒影，亮面會變成一片白，改畫成深色的濕印子。 */
function puddle(parts: RainParts, [x, y, z]: Point, wide: number, deep: number, { detail, rng }: Look): void {
  const low = detail === 'low';
  const level = y + (low ? 0.04 : 0.02);
  const shore = spread(0, Math.PI * 2, low ? 10 : 18).slice(0, -1).map((angle) => {
    const out = 0.7 + 0.2 * Math.sin(2 * angle + x) + 0.14 * Math.sin(5 * angle) + 0.08 * rng();
    return at(x + (Math.cos(angle) * out * wide) / 2, level, z - (Math.sin(angle) * out * deep) / 2);
  });
  // 岸線彎進彎出：從中間往外分成一片一片三角形，每一片才都朝上。
  const fan = shore.map((point, index) => [at(x, level, z), point, shore[(index + 1) % shore.length] ?? point]);
  (low ? parts.rock : parts.enamel).push(polygons(fan, low ? 0x45494a : 0x23282b));
}

// ── 長椅、飲水台、草木 ───────────────────────────────────────────────────

function furniture(parts: RainParts, height: Height, look: Look): void {
  const { detail } = look;
  const low = detail === 'low';
  const shown = ['front', 'left', 'right', 'up'] as const;
  const [bx, bz] = [-8, -29.4];
  const pad = height(bx, bz) + 0.12;
  parts.rock.push(only(block(bx - 4.8, bx + 5.6, pad - 1.6, pad, bz - 0.4, bz + 3.4, 0x6e6b63), ...shown));
  put(parts, [bx, pad, bz], 0, (side) => {
    bench(side, 0);
    litterBin(side, 4.4, 1.4, detail);
  });
  puddle(parts, [bx + 1.2, pad, bz + 2.7], 4.4, 1.2, look);
  // 飲水台：預鑄的石柱、銅盆。
  const [fx, fz] = [-33.6, -18.6];
  const y = height(fx, fz);
  parts.rock.push(only(block(fx - 1.6, fx + 1.6, y - 0.6, y + 0.1, fz - 1.4, fz + 1.4, 0x6e6b63), ...shown), turned([[0.72, 0], [0.7, 0.3], [0.5, 0.5], [0.46, 2.3], [0.72, 2.7], [0.86, 2.95], [0.86, 3.12]], fx, y + 0.1, fz, 0x7c766a, low ? 8 : 16));
  parts.metal.push(disc(0.74, fx, y + 3.16, fz, 0x6d7a70, low ? 8 : 16), pipe([[fx, y + 3.1, fz - 0.4], [fx, y + 3.55, fz - 0.36], [fx, y + 3.55, fz - 0.1]], 0.05, 0x8d8f88, low ? 3 : 6));
}

function planting(parts: RainParts, height: Height, sill: Sill, look: Look): void {
  const { detail, rng } = look;
  const low = detail === 'low';
  const top = (x: number): number => sill(x) + WALL_FT + 0.1;
  // 沿著牆頭：蕨與矮灌木，三三兩兩，垂過牆頂。
  for (let x = PARK[0] + 5; x < 150; x += 3.2 + 7 * rng() ** 2) {
    if (x > STAIR[0] - 4 && x < STAIR[1] + 4) {
      continue;
    }
    const z = -2.4 - 1.4 * rng();
    const color = LEAF[Math.floor(rng() * LEAF.length)] ?? 0x3f5a30;
    if (rng() < 0.6) {
      fern(parts, x, height(x, z), z, 1.3 + 0.6 * rng(), shade(color, 1.15), look);
    } else {
      const size = 1 + 0.6 * rng();
      parts.leaves.push(shrub(size, x, height(x, z) + size * 0.7, z, color, detail, Math.round(1e5 * rng())));
    }
  }
  for (const [x, wide, hang] of [[-94, 9, 2.2], [-31, 6, 1.6], [4, 11, 2.6], [36, 7, 1.7], [70, 13, 2.8], [112, 10, 2.2]] as const) {
    ivy(parts, [x, x + wide], top, 0.05, hang, LEAF[Math.round(wide) % LEAF.length] ?? 0x3f5a30, look);
  }
  // 後面一片暗暗的樹叢：草地沒有一條硬邊。
  const clumps = low ? 30 : 52;
  for (let index = 0; index < clumps; index += 1) {
    const [x, z] = [lerp(-88, 230, (index + rng()) / clumps), -54 - 46 * rng()];
    thicket(parts, x, height(x, z), z, 4.2 + 4.4 * rng(), shade(0x34462c, 0.7 + 0.5 * rng()), look);
  }
}

export function rainParkParts(parts: RainParts, sill: Sill, look: Look): void {
  const { landing } = stairOf(sill);
  const grid = lawnGrid(landing, look.detail === 'low');
  const height = drawn(grid, terrain(sill));
  const near = createRainParts();
  for (const x of PIERS) {
    pier(near, x, sill, look);
  }
  returnWall(near, sill, look);
  wall(near, [(PIERS[0] ?? 0) + 1.15, STAIR[0] - 2.3], sill, 11, look);
  wall(near, [STAIR[1] + 2.3, 150], sill, 11, look);
  stairs(near, sill, look);
  lawn(near, grid, height, landing, look);
  if (look.detail === 'high') {
    roots(near, height, look.rng);
  }
  trail(near, [[-44, landing - 5], [-43.4, -20.5], [-37, -23.6], [-20, -24.6], [6, -25], [40, -25.4], [90, -26], [160, -28]], 5, height, look);
  // 往東的這一條在牆前面轉彎，沿著橫街往裡走。
  trail(near, [[-44.6, landing - 6], [-47, -21.6], [-56, -24], [-72, -22.4], [-86, -21], [-93, -27], [-94.4, -42], [-91, -70], [-82, -110]], 4.4, height, look);
  furniture(near, height, look);
  planting(near, height, sill, look);
  // 球燈不是真的光源：照到的石頭、草、葉子畫亮一點。
  const balls: readonly Point[] = [...PIERS.map((x): Point => [x, pierTop(x, sill) + 1.75, -THICK_FT / 2]), ...LAMPS.map(([x, z]): Point => [x, height(x, z) + POST_FT + 1, z])];
  const pools = look.lampsLit ? balls.map(([x, y, z], index): Pool => (index < PIERS.length ? [x, y, z, 3.3, 1.7] : [x, y - 3, z, 5.2, 2.2])) : [];
  const { stains, inside, ...lit } = near;
  addParts(parts, { ...lit, stains: [], inside: [] }, (piece) => warmed(piece, pools));
  parts.stains.push(...stains);
  parts.inside.push(...inside);
  for (const spot of LAMPS) {
    lampPost(parts, spot, height, look);
  }
  wall(parts, [150, PARK[1] - 0.1], sill, 25, { ...look, detail: 'low' });
}
