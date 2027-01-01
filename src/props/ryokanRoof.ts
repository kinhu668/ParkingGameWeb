// 5-5 溫泉旅館共用的屋頂：入母屋（四面都有簷，上半截的兩頭是山牆）與唐破風上面連成一整片的雪，簷底的椽子與軒瓦、山牆的格子與破風板。
// 直的人字屋頂（gableRoof）的雪用 snowKit.ts 的 roofSnow。單位是英尺；正面朝 +Z。
import { Vector3, type BufferGeometry } from 'three';
import { EAST, raked, WEST } from './alleyKit';
import { grain, timber, tinge } from './backyardHouses';
import { noise, ramp } from './beachProfile';
import { cutout } from './nightNorthKit';
import { quad, spread } from './nightSouthKit';
import { lerp, only, polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { CHALK, LIME, SOOT } from './ryokanKit';
import { relief, type Motif } from './ryokanRelief';
import { facing, planks, type ShowaShop } from './showaKit';
import { eaveTiles, smooth } from './showaRoofKit';
import { icicles, roofSnow, SNOW } from './snowKit';
import { meshOf } from './tubes';

/** 屋面的木板多厚：椽子從這裡往下。 */
const DECK = 0.12;
const BOARD = 0x54402f;
const TONE = 0x565c62;

// ── 雪 ───────────────────────────────────────────────────────────────────

/** 簷口鼓出來的一圈：角度 −90 是底，90 是雪的頂面。 */
const noseOf = (low: boolean): number[] => (low ? [-90, 0, 70] : [-90, -45, -5, 35, 68]).map((degrees) => (degrees * Math.PI) / 180);

/** 幾片一排一排的點（從外面看，行往右、列往上）連成一整片雪：同一個位置的點合成一個，轉角與接縫才是平順的。 */
function drift(patches: readonly (readonly (readonly Vector3[])[])[], seed: number): BufferGeometry {
  const found = new Map<string, number>();
  const [positions, indices]: [number[], number[]] = [[], []];
  const indexOf = (point: Vector3): number => {
    const key = point.toArray().map((value) => Math.round(value * 512)).join();
    const index = found.get(key) ?? positions.length / 3;
    if (!found.has(key)) {
      found.set(key, index);
      positions.push(...point.toArray());
    }
    return index;
  };
  for (const rows of patches) {
    const grid = rows.map((row) => row.map(indexOf));
    grid.slice(1).forEach((upper, row) => {
      const lower = grid[row] ?? upper;
      for (let column = 0; column + 1 < lower.length; column += 1) {
        const [a = 0, b = 0, c = 0, d = 0] = [lower[column], lower[column + 1], upper[column + 1], upper[column]];
        for (const corners of [[a, b, c], [a, c, d]]) {
          if (new Set(corners).size === 3) {
            indices.push(...corners);
          }
        }
      }
    });
  }
  const geometry = meshOf(positions, positions, indices, SNOW);
  geometry.computeVertexNormals();
  const normals = geometry.getAttribute('normal');
  // 朝下的那一圈照不到天光。
  return tinge(geometry, (x, y, z, index) => (0.94 + 0.08 * noise(x / 2.4, (y + z) / 2.6, seed)) * (normals.getY(index) < -0.3 ? 0.72 : 1));
}

/** 四面都有簷的屋頂；上半截兩頭是山牆（入母屋）。 */
export interface HipRoof {
  /** 四道簷口圍起來的長方形：左右、後前。 */
  readonly x: Spot;
  readonly z: Spot;
  /** 簷口與屋脊的屋面多高。 */
  readonly eave: number;
  readonly peak: number;
  /** 牆離簷口多遠；山牆離兩側的簷口多遠。 */
  readonly out: number;
  readonly skirt: number;
  readonly snow: number;
}
/** 上半截的屋頂伸出山牆多少。 */
const VERGE = 1.25;

/** 離簷口 far 那麼遠的屋面多高：越往上越陡一點。 */
export function slopeOf({ z: [back, front], eave, peak }: HipRoof): (far: number) => number {
  const run = (front - back) / 2;
  return (far) => eave + (peak - eave) * (0.667 * (far / run) + 0.333 * (far / run) ** 2);
}

/** 入母屋上面一整片的雪：四道簷口鼓出來一圈，隅棟與屋脊都蓋成圓的。 */
export function hipSnow({ low, rng }: ShowaShop, roof: HipRoof): BufferGeometry {
  const { x: [x0, x1], z: [z0, z1], skirt, snow } = roof;
  const seed = Math.floor(rng() * 1e6);
  const at = slopeOf(roof);
  const nose = noseOf(low);
  const [cx, cz, halfX, halfZ] = [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2];
  const wave = (x: number, z: number): number => 0.78 + 0.28 * noise(x / 4.7, z / 3.9, seed) + 0.16 * noise(x / 1.7, z / 1.9, seed + 1);
  /** 雪的頂面：離最近的簷口 far；cross 是離隅棟（兩道簷口一樣遠的那條線）多遠。 */
  const top = (x: number, z: number, far: number, cross: number): number => {
    const round = 0.7 * Math.exp(-((cross / 1.8) ** 2)) * ramp(0, 2.4, far) + 0.8 * Math.exp(-(((halfZ - far) / 1.7) ** 2));
    return at(far - round) + snow * (0.76 + 0.24 * ramp(0, 2.6, far) - 0.3 * (far / halfZ) ** 3) * wave(x, z);
  };
  /** 簷口鼓出來的一點：[x, z] 是簷口，往 [ox, oz] 鼓。 */
  const rim = (x: number, z: number, ox: number, oz: number, angle: number): Vector3 => {
    // 有幾段已經往外滑，垂了下來。
    const slid = ramp(0.5, 0.95, noise((x + z) / 7.9, 8.3, seed + 3));
    const bulge = Math.cos(angle) * snow * (0.25 + 0.36 * noise((x + z) / 2.3, 1.7, seed) + 0.34 * slid);
    const sag = bulge * (0.3 * noise((x - z) / 1.4, 5.1, seed + 2) + 0.55 * slid);
    return new Vector3(x + ox * bulge, at(0) + ((1 + Math.sin(angle)) / 2) * 0.76 * snow * wave(x, z) - sag, z + oz * bulge);
  };
  const lower = low ? [1.4, skirt] : [0.35, 1.1, 2.2, 3.6, 5.2, ...(skirt > 7 ? [6.9] : []), skirt];
  const upper = low ? [skirt + 0.4, halfZ] : [skirt + 0.4, ...spread(skirt + 1.6, halfZ - 1.5, Math.max(1, Math.round((halfZ - skirt - 3) / 2.4))), halfZ - 0.6, halfZ];
  const cells = (length: number): number[] => spread(-1, 1, Math.max(2, Math.round(length / (low ? 11 : 2.2))));

  const long = (side: 1 | -1): Vector3[][] => {
    const columns = cells(2 * halfX);
    const place = (t: number): number => cx + side * t;
    // 兩頭的山牆上，雪也鼓出來一圈；下半截沒有，那幾行收成隅棟上的一點。
    const row = (make: (t: number, curl?: number) => Vector3): Vector3[] => [
      ...nose.map((angle) => make(-1, angle)), ...columns.map((t) => make(t)), ...[...nose].reverse().map((angle) => make(1, angle)),
    ];
    return [
      ...nose.map((angle) => row((t) => rim(place(t * halfX), cz + side * halfZ, Math.abs(t) === 1 ? side * t : 0, side, angle))),
      ...lower.map((far) => row((t) => {
        const [x, z] = [place(t * (halfX - far)), cz + side * (halfZ - far)];
        return new Vector3(x, top(x, z, far, (1 - Math.abs(t)) * (halfX - far)), z);
      })),
      ...upper.map((far) => row((t, curl) => {
        const [x, z] = [place(t * (halfX - skirt + VERGE)), cz + side * (halfZ - far)];
        const high = top(x, z, far, 99);
        return curl === undefined
          ? new Vector3(x, high, z)
          : new Vector3(x + side * t * Math.cos(curl) * 0.3 * snow, lerp(at(far), high, (1 + Math.sin(curl)) / 2), z);
      })),
    ];
  };
  const short = (side: 1 | -1): Vector3[][] => {
    // 從外面看：右邊由前往後，左邊由後往前。
    const columns = cells(2 * halfZ).map((t) => -t);
    const row = (make: (z: number, corner: number) => Vector3, inset: number): Vector3[] =>
      columns.map((t) => make(cz + side * t * (halfZ - inset), Math.abs(t) === 1 ? side * t : 0));
    return [
      ...nose.map((angle) => row((z, corner) => rim(cx + side * halfX, z, side, corner, angle), 0)),
      ...lower.map((far) => row((z) => {
        const x = cx + side * (halfX - far);
        return new Vector3(x, top(x, z, far, halfZ - far - Math.abs(z - cz)), z);
      }, far)),
    ];
  };
  return drift([long(1), short(1), long(-1), short(-1)], seed);
}

/** 唐破風上的雪：順著曲線一整片，前緣與兩端鼓出來。line 是屋面，由左到右的 [x, y]。 */
export function curvedSnow({ low, rng }: ShowaShop, line: readonly Spot[], [back, front]: Spot, thick: number): BufferGeometry {
  const seed = Math.floor(rng() * 1e6);
  const nose = noseOf(low).map((angle) => ({ out: Math.cos(angle) * 0.4 * thick, up: (1 + Math.sin(angle)) / 2 }));
  const wave = (x: number, z: number): number => 0.74 + 0.34 * noise(x / 2.7, z / 2.9, seed) + 0.18 * noise(x / 1.1, z / 1.2, seed + 1);
  const [first, last]: readonly [Spot, Spot] = [line[0] ?? [0, 0], line.at(-1) ?? [0, 0]];
  const columns = [
    ...nose.map(({ out, up }) => ({ x: first[0], y: first[1], out: -out, up })),
    ...line.map(([x, y]) => ({ x, y, out: 0, up: 1 })),
    ...[...nose].reverse().map(({ out, up }) => ({ x: last[0], y: last[1], out, up })),
  ];
  const rows = [
    ...nose.map(({ out, up }) => ({ z: front, out, up })),
    ...spread(front - 0.35, back, Math.max(1, Math.round((front - back) / (low ? 4 : 1.1)))).map((z) => ({ z, out: 0, up: 1 })),
  ];
  return drift([rows.map((row) => columns.map((column) => new Vector3(
    column.x + column.out,
    column.y + Math.min(row.up, column.up) * (row.up < 1 || column.up < 1 ? 0.84 : 1) * thick * wave(column.x, row.z) - 0.25 * row.out * noise(column.x / 0.9, 3.3, seed),
    row.z + row.out,
  )))], seed);
}

// ── 簷 ───────────────────────────────────────────────────────────────────

export interface Eaves {
  /** 牆的兩端；簷子往兩頭再伸 over。 */
  readonly x: Spot;
  readonly over: number;
  /** 轉角的簷子：椽子從隅木出來，越靠近簷角越短。 */
  readonly hipped?: boolean;
  /** 牆線上、簷口的屋面多高，伸出多少。 */
  readonly wall: number;
  readonly edge: number;
  readonly out: number;
  /** 椽子隔多遠；不給就不做椽子（看不到的那幾面）。 */
  readonly pitch?: number;
  /** 腕木的 x：從柱子伸出來，托著出桁。 */
  readonly arms?: readonly number[];
}

/** 一道簷：簷底的板子、一根一根頭上塗白的椽子、托著它們的出桁與腕木、簷口的板子、軒瓦與冰柱。朝 +Z，牆面在 z = 0。 */
export function eaves(shop: ShowaShop, { x: [x0, x1], over, hipped = false, wall, edge, out, pitch, arms = [] }: Eaves): void {
  const { parts, low, rng } = shop;
  const [a, b] = [x0 - over, x1 + over];
  const [inner0, inner1] = hipped ? [x0, x1] : [a, b];
  const line = (z: number): number => lerp(wall, edge, z / out) - DECK;
  parts.wood.push(
    planks([[new Vector3(inner0, line(0), 0), new Vector3(inner1, line(0), 0), new Vector3(b, line(out), out), new Vector3(a, line(out), out)]], BOARD, 0, rng),
    timber([a, b], [edge - DECK - 0.14, edge + 0.02], [out - 0.1, out], SOOT, rng, 'front', 'down'),
  );
  parts.kawara.push(low || pitch === undefined
    ? smooth(polygons([quad(a, b, edge - 0.1, edge + 0.04, out + 0.03)], TONE), a, b)
    : eaveTiles(b - a, TONE, rng).translate(a, edge + 0.03, out));
  if (pitch === undefined) {
    return;
  }
  parts.enamel.push(...(low ? [] : icicles(shop, [a + 0.3, edge - 0.2, out + 0.02], [b - 0.3, edge - 0.2, out + 0.02], [0.2, 2.3], 0.5)));
  const tips: Vector3[][] = [];
  for (const x of spread(a + 0.25, b - 0.25, Math.round((b - a) / (low ? 3.2 * pitch : pitch)))) {
    const from = hipped ? Math.max(0, x0 - x, x - x1) : 0;
    const [end, half, tall] = [out - 0.12, low ? 0.13 : 0.09, 0.27];
    if (end - from > 0.3) {
      const rafter = raked(x, [from, line(from)], [end, line(end)], 2 * half, tall, shade(SOOT, 0.9 + 0.35 * rng()));
      parts.wood.push(grain(only(rafter, 'down', ...(low ? [] : (['left', 'right'] as const))), 0, rng));
      tips.push(quad(x - half, x + half, line(end) - tall, line(end) - 0.01, end + 0.012));
    }
  }
  parts.trim.push(polygons(tips, tips.map(() => shade(CHALK, 0.8 + 0.24 * rng()))));
  // 出桁：離牆六成遠的地方再架一根樑，柱子上伸出來的腕木托著它。
  const z = 0.66 * out;
  const [beam, more] = [line(z) - 0.27, hipped ? z : over * 0.6];
  parts.wood.push(timber([x0 - more, x1 + more], [beam - 0.46, beam], [z - 0.19, z + 0.19], SOOT, rng, 'front', 'down', 'left', 'right'));
  if (arms.length > 0) {
    parts.wood.push(...arms.map((x) => timber([x - 0.17, x + 0.17], [beam - 0.88, beam - 0.46], [0, z + 0.5], SOOT, rng, 'down', ...(low ? [] : (['left', 'right'] as const)))));
    parts.trim.push(polygons(arms.map((x) => quad(x - 0.17, x + 0.17, beam - 0.88, beam - 0.46, z + 0.51)), shade(CHALK, 0.94)));
  }
}

/** 入母屋看不到雪的那一半：四面的簷底、兩頭山牆的格子與灰泥、破風板與懸魚。正面與側面有椽子，後面只有板子。 */
export function hipFrame(shop: ShowaShop, roof: HipRoof, arms: readonly number[]): void {
  const { x: [x0, x1], z: [z0, z1], eave, out, skirt } = roof;
  const at = slopeOf(roof);
  const common = { over: out, hipped: true, wall: at(out), edge: eave, out } as const;
  facing(shop, 0, 0, z1 - out, (front) => {
    eaves(front, { ...common, x: [x0 + out, x1 - out], pitch: 1.12, arms });
  });
  facing(shop, EAST, x1 - out, 0, (right) => {
    eaves(right, { ...common, x: [out - z1, -z0 - out], pitch: 1.4 });
  });
  facing(shop, WEST, x0 + out, 0, (left) => {
    eaves(left, { ...common, x: [z0 + out, z1 - out], pitch: 1.4 });
  });
  facing(shop, Math.PI, 0, z0 + out, (rear) => {
    eaves(rear, { ...common, x: [out - x1, -x0 - out] });
  });
  const half = (z1 - z0) / 2;
  for (const [turn, x, middle] of [[EAST, x1 - skirt, -(z0 + z1) / 2], [WEST, x0 + skirt, (z0 + z1) / 2]] as const) {
    facing(shop, turn, x, 0, (gable) => {
      hipGable(gable, middle, half, skirt, at);
    });
  }
}

const FISH: readonly Spot[] = [
  [0, -1.7], [0.3, -1.2], [0.74, -1], [0.54, -0.6], [0.86, -0.2], [0.44, 0.2], [-0.44, 0.2], [-0.86, -0.2], [-0.54, -0.6], [-0.74, -1], [-0.3, -1.2],
];
/** 懸魚：掛在兩片破風板交會的地方，遮住脊桁的木雕。 */
const fish = ([x, y]: Spot, size: number, z: number): BufferGeometry => cutout(FISH.map(([dx, dy]): Spot => [x + size * dx, y + size * dy]), z, shade(SOOT, 1.7));

/** 入母屋的山牆：灰泥的三角、前面密密的木格子，伸出來的破風板與正中間的懸魚。牆面在 z = 0，正中間是 x = middle。 */
function hipGable({ parts, low, rng }: ShowaShop, middle: number, half: number, skirt: number, at: (far: number) => number): void {
  const fars = spread(skirt, half, low ? 2 : 6);
  /** 屋面的線，往下 drop：由右下往上、過了屋脊再往左下。 */
  const line = (drop: number): Spot[] => [
    ...fars.map((far): Spot => [middle + half - far, at(far) - drop]), ...[...fars].reverse().slice(1).map((far): Spot => [middle - half + far, at(far) - drop]),
  ];
  const foot = at(skirt) - 0.8;
  const wide = half - skirt;
  parts.stucco.push(cutout([[middle - wide, foot], [middle + wide, foot], ...line(0)], 0.02, LIME));
  const bars = spread(middle - wide, middle + wide, low ? 9 : Math.round((2 * wide) / 0.62)).slice(1, -1);
  const roofAt = (x: number): number => at(half - Math.abs(x - middle));
  parts.wood.push(planks([
    ...bars.map((x) => quad(x - 0.1, x + 0.1, foot, roofAt(x) - 0.3, 0.2)),
    ...spread(foot + 1, at(half) - 2.2, low ? 2 : 5).map((y) => {
      const reach = wide * Math.max(0.06, 1 - (y - foot) / (at(half) - foot));
      return quad(middle - reach, middle + reach, y - 0.09, y + 0.09, 0.16);
    }),
  ], SOOT, Math.PI / 2, rng));
  // 破風板兩層，與它跟山牆之間的簷底。
  const [outer, below] = [line(0), line(DECK)];
  const strip = (from: number, to: number, z: number): Vector3[][] => {
    const [high, deep] = [line(from), line(to)];
    return high.slice(1).map(([x, y], index) => {
      const [[px, py], [qx, qy], [rx, ry]] = [high[index] ?? [x, y], deep[index] ?? [x, y], deep[index + 1] ?? [x, y]];
      return [new Vector3(px, py, z), new Vector3(x, y, z), new Vector3(rx, ry, z), new Vector3(qx, qy, z)];
    });
  };
  parts.wood.push(
    planks(strip(0.1, 1.15, VERGE - 0.2), shade(SOOT, 1.2), 0, rng, 0.16),
    planks(strip(-0.02, 0.4, VERGE - 0.1), shade(SOOT, 1.5), 0, rng, 0.16),
    planks(below.slice(1).map(([x, y], index) => {
      const [px, py] = below[index] ?? outer[index] ?? [x, y];
      return [new Vector3(x, y, 0), new Vector3(px, py, 0), new Vector3(px, py, VERGE - 0.2), new Vector3(x, y, VERGE - 0.2)];
    }), BOARD, 0, rng),
  );
  parts.wood.push(fish([middle, at(half) - 1.2], 1, VERGE - 0.12));
}

// ── 人字屋頂 ─────────────────────────────────────────────────────────────

/** 屋脊沿著 x 的人字屋頂；山牆朝 ±X。山牆要朝前面的，用 facing 轉四分之一圈再做。 */
export interface GableRoof {
  /** 牆的範圍：左右、後前。 */
  readonly x: Spot;
  readonly z: Spot;
  /** 屋脊的屋面多高，每走 1 ft 降多少。 */
  readonly peak: number;
  readonly fall: number;
  /** 伸出牆多少。 */
  readonly out: { readonly front: number; readonly rear: number; readonly left: number; readonly right: number };
  readonly snow: number;
  /** 前面的椽子隔多遠；後面看不到，只有板子。 */
  readonly pitch: number;
  readonly arms?: readonly number[];
  /** 看得到的山牆：朝哪邊、灰泥從多高開始（比牆頂的屋面低，兩端才不會縮成一條線）、顏色與上面的鏝繪。 */
  readonly gables: readonly Gable[];
}
interface Gable {
  readonly side: 1 | -1;
  readonly foot: number;
  readonly color: number;
  readonly motif?: Motif;
}

/** 雪、簷、山牆。 */
export function gableRoof(shop: ShowaShop, { x: [x0, x1], z: [z0, z1], peak, fall, out, snow, pitch, arms, gables }: GableRoof): void {
  const middle = (z0 + z1) / 2;
  const half = (z1 - z0) / 2;
  const at = (far: number): number => peak - fall * far;
  const over = Math.min(out.left, out.right);
  const reach = (left: number, right: number): Pick<Eaves, 'x' | 'over'> => ({ x: [left + over, right - over], over });
  facing(shop, 0, 0, z1, (front) => {
    eaves(front, { ...reach(x0 - out.left, x1 + out.right), wall: at(half), edge: at(half + out.front), out: out.front, pitch, ...(arms === undefined ? {} : { arms }) });
  });
  facing(shop, Math.PI, 0, z0, (rear) => {
    eaves(rear, { ...reach(-x1 - out.right, out.left - x0), wall: at(half), edge: at(half + out.rear), out: out.rear });
  });
  shop.parts.gravel.push(roofSnow(shop, {
    along: 'x', span: [x0 - out.left, x1 + out.right], thick: snow, over: 0.45 * snow,
    line: [[z0 - out.rear, at(half + out.rear)], [middle, peak], [z1 + out.front, at(half + out.front)]],
  }));
  for (const gable of gables) {
    const { side } = gable;
    facing(shop, side > 0 ? EAST : WEST, side > 0 ? x1 : x0, 0, (wall) => {
      const [left, right] = side > 0 ? [out.front, out.rear] : [out.rear, out.front];
      gableWall(wall, gable, { middle: -side * middle, half, edges: [half + left, half + right], verge: side > 0 ? out.right : out.left, at });
    });
  }
}

interface GableShape {
  readonly middle: number;
  readonly half: number;
  /** 左右的屋面各伸到離正中間多遠；屋頂伸出這面牆多少。 */
  readonly edges: Spot;
  readonly verge: number;
  readonly at: (far: number) => number;
}

/** 一面山牆，朝 +Z：灰泥、束與貫、鏝繪，伸出來的簷底、桁頭與兩層破風板、懸魚。 */
function gableWall(shop: ShowaShop, { foot, color, motif }: Gable, { middle, half, edges: [left, right], verge, at }: GableShape): void {
  const { parts, low, rng } = shop;
  const roof = (x: number): number => at(Math.abs(x - middle));
  const cuts = spread(middle - half, middle + half, low ? 4 : 12);
  parts.stucco.push(tinge(polygons(cuts.slice(1).map((b, index) => {
    const a = cuts[index] ?? b;
    return [new Vector3(a, foot, 0), new Vector3(b, foot, 0), new Vector3(b, roof(b), 0), new Vector3(a, roof(a), 0)];
  }), color), (x, y) => 0.88 + 0.16 * noise(x / 2.3, y / 2.1, 7)));
  const tie = lerp(foot, at(0), 0.56);
  const struts = spread(middle - half, middle + half, low ? 4 : 6).filter((x) => motif === undefined || Math.abs(x - middle) > 1);
  parts.wood.push(
    timber([middle - half, middle + half], [foot - 0.2, foot + 0.24], [-0.2, 0.18], SOOT, rng, 'front', 'up', 'down'),
    ...struts.map((x) => timber([x - 0.2, x + 0.2], [foot, Math.max(foot + 0.3, roof(x) - 0.3)], [-0.2, 0.12], SOOT, rng, 'front', ...(low ? [] : (['left', 'right'] as const)))),
    timber([middle - half * 0.46, middle + half * 0.46], [tie, tie + 0.4], [-0.2, 0.15], SOOT, rng, 'front', 'up', 'down'),
  );
  if (motif !== undefined) {
    parts.stucco.push(...relief(motif, [middle, lerp(foot, tie, 0.53), 0], (tie - foot) / 5.4, low, rng));
  }
  const slopes: readonly Spot[] = [[middle - left, middle], [middle, middle + right]];
  /** 沿著屋面的一條，正面在 z：從屋面往下 from 到 to。 */
  const strip = (z: number, from: number, to: number): Vector3[][] => slopes.map(([a, b]) => [
    new Vector3(a, roof(a) - to, z), new Vector3(b, roof(b) - to, z), new Vector3(b, roof(b) - from, z), new Vector3(a, roof(a) - from, z),
  ]);
  parts.wood.push(
    planks(slopes.map(([a, b]) => [[a, 0], [b, 0], [b, verge], [a, verge]].map(([x = 0, z = 0]) => new Vector3(x, roof(x) - DECK, z))), BOARD, 0, rng),
    planks(strip(verge - 0.02, 0.06, 1.12), shade(SOOT, 1.3), 0, rng, 0.2), planks(strip(verge + 0.09, -0.04, 0.32), shade(SOOT, 1.6), 0, rng, 0.2),
  );
  // 桁：伸出山牆，托著簷子，頭上塗白。
  const purlins = low ? [] : [0, -half * 0.5, half * 0.5, -half, half].map((far) => middle + far);
  parts.wood.push(...purlins.map((x) => timber([x - 0.22, x + 0.22], [roof(x) - 0.86, roof(x) - DECK - 0.12], [0, verge - 0.3], SOOT, rng, 'left', 'right', 'down')));
  parts.trim.push(...(purlins.length > 0 ? [polygons(purlins.map((x) => quad(x - 0.22, x + 0.22, roof(x) - 0.86, roof(x) - DECK - 0.12, verge - 0.29)), CHALK)] : []));
  parts.wood.push(fish([middle, at(0) - 1.1], 0.8, verge + 0.02));
}
