// 2-5 雨中陡街兩側（rainHomes.ts）共用的零件：把一面牆擺到定位、雨淋板與木瓦、亮著燈的窗、屋頂、欄杆、台階、亂石牆。
// 一律朝 +Z 做：牆面在 z = 0、x 往看的人的右手邊。單位是英尺。
import { BufferAttribute, Mesh, Vector3, type BufferGeometry, type Group, type MeshStandardMaterial } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Rng } from '../core/rng';
import { ftToM } from '../core/units';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { VehicleDetail } from '../render/quality';
import { assembleAlley, createAlleyParts, createAlleyWood, type AlleyParts } from './alleyKit';
import { lampGlow, shingles, tinge, type Lamp, type Slope } from './backyardHouses';
import { lantern } from './homeGarage';
import { glowing, pick, plain, type Rgb } from './interiorKit';
import { bar, block, lerp, only, polygons, shade, type Point } from './partShapes';
import { quad, sash, spread, type Spot } from './plazaStores';
import { addParts, bulb, panel, stain, tube, wall, type Opening } from './storefrontKit';
import { meshOf } from './tubes';

/** 後巷那一套材質，加上這條街自己的：天然的石頭與沒有模板縫的水泥、泥土與草地。 */
export interface RainParts extends AlleyParts {
  readonly rock: BufferGeometry[];
  readonly earth: BufferGeometry[];
}

export const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);

export const createRainParts = (): RainParts => ({ ...createAlleyParts(), rock: [], earth: [] });

/** 染色的木瓦與木料，不是漆的：貼圖裡「漆剝落」的地方壓暗，深色的牆才不會一點一點發白。 */
function createStainedWood(): MeshStandardMaterial {
  const material = createAlleyWood();
  const compile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    shader.uniforms.uSurfOverTint = { value: 0.3 };
  };
  return material;
}

export function assembleRain(name: string, { rock, earth, wood, ...alley }: RainParts, options: Parameters<typeof assembleAlley>[2]): Group {
  const group = assembleAlley(name, { ...alley, wood: [] }, options);
  const parameters = { vertexColors: true };
  const materials = {
    rock: createScenerySurface('plaster', { color: 0xffffff, roughness: 0.86, normalScale: 1.1, overlays: { dirt: 0.5, streaks: 0.5 }, parameters }),
    // 草與土會吸水，不會像石頭那樣整片反光。
    earth: createScenerySurface('mulch', { color: 0xffffff, wetResponse: 0.15, parameters }),
    wood: createStainedWood(),
  };
  for (const [kind, pieces] of [['rock', rock], ['earth', earth], ['wood', wood]] as const) {
    if (pieces.length > 0) {
      const mesh = new Mesh(mergeGeometries(pieces).scale(ftToM(1), ftToM(1), ftToM(1)), materials[kind]);
      mesh.name = `${name}:${kind}`;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }
  return group;
}

/** 人行道（或別的一條線）在 x 那裡多高。 */
export type Sill = (x: number) => number;

/** 每一個零件都要的三樣：細節、燈亮不亮、這一棟自己的亂數。 */
export interface Look {
  readonly detail: VehicleDetail;
  readonly lampsLit: boolean;
  readonly rng: Rng;
}

/** 折線的每一段：起點與終點。 */
export const edges = (path: readonly Spot[]): (readonly [Spot, Spot])[] => path.slice(1).map((to, index) => [path[index] ?? to, to] as const);

/** 朝 +Z 做好的一組：繞 Y 轉 turn，搬到定位。 */
export function put(parts: RainParts, [x, y, z]: Point, turn: number, build: (side: RainParts) => void): void {
  const side = createRainParts();
  build(side);
  addParts(parts, side, (piece) => piece.rotateY(turn).translate(x, y, z));
}

/** 平面圖上從 a 到 b 的一面（從外面看由左到右）。 */
export function along(parts: RainParts, [ax, az]: Spot, [bx, bz]: Spot, build: (side: RainParts, length: number) => void): void {
  put(parts, [ax, 0, az], Math.atan2(az - bz, bx - ax), (side) => build(side, Math.hypot(bx - ax, bz - az)));
}

/** 正面看是斜的一根料：上緣從左邊的 a 到右邊的 b，往下 drop，前後從 z0 到 z1；背面看不到。 */
export function skew([ax, ay]: Spot, [bx, by]: Spot, drop: number, z0: number, z1: number, color: number): BufferGeometry {
  return polygons(
    [
      [at(ax, ay - drop, z1), at(bx, by - drop, z1), at(bx, by, z1), at(ax, ay, z1)],
      [at(ax, ay - drop, z0), at(bx, by - drop, z0), at(bx, by - drop, z1), at(ax, ay - drop, z1)],
      [at(ax, ay - drop, z0), at(ax, ay - drop, z1), at(ax, ay, z1), at(ax, ay, z0)],
      [at(bx, by - drop, z1), at(bx, by - drop, z0), at(bx, by, z0), at(bx, by, z1)],
      [at(ax, ay, z1), at(bx, by, z1), at(bx, by, z0), at(ax, ay, z0)],
    ],
    color,
  );
}

/** 一盞燈照亮的四周：離燈越近越亮、越暖。牆上的燈不是真的光源，亮度畫在頂點顏色裡。 */
export type Pool = readonly [x: number, y: number, z: number, reach: number, strength: number];

export function warmed(geometry: BufferGeometry, pools: readonly Pool[]): BufferGeometry {
  return tinge(geometry, (x, y, z) => {
    const light = pools.reduce((sum, [px, py, pz, reach, strength]) => sum + strength / (1 + ((x - px) ** 2 + (y - py) ** 2 + (z - pz) ** 2) / reach ** 2) ** 2, 0);
    return [1 + light, 1 + 0.66 * light, 1 + 0.3 * light];
  });
}

// ── 牆板 ─────────────────────────────────────────────────────────────────

/** 每個高度，牆的左右兩端（山牆越往上越窄）。 */
export type Span = (y: number) => Spot;

/** 牆面的做法：橫的雨淋板、一片一片的木瓦、下緣是圓弧的魚鱗瓦、粉刷。second 是木瓦的另一種深淺。 */
export interface Skin {
  readonly kind: 'boards' | 'shakes' | 'scales' | 'plaster';
  readonly color: number;
  readonly second?: number;
}

/** 下緣凸出多少；一排多高、一片大約多寬。 */
const COURSES = {
  boards: { lip: 0.08, high: [0.5, 11], low: [1.25, 60], into: 'trim' },
  shakes: { lip: 0.1, high: [0.62, 1.05], low: [1.5, 4.5], into: 'wood' },
  scales: { lip: 0.1, high: [0.6, 0.74], low: [1.2, 3], into: 'trim' },
  plaster: { lip: 0, high: [2.4, 9], low: [4, 60], into: 'stucco' },
} as const;

/** [a, b] 扣掉開口剩下的幾段。 */
const outside = (a: number, b: number, holes: readonly Opening[]): Spot[] =>
  holes.reduce<Spot[]>((left, [x0, x1]) => left.flatMap(([from, to]): Spot[] => (x1 <= from || x0 >= to ? [[from, to]] : [[from, x0] as const, [x1, to] as const].filter(([c, d]) => d - c > 0.01))), [[a, b]]);

/** 一排一排疊上去的牆面：下緣凸出、底下一道暗線，上緣在上一排的影子裡；碰到開口就斷開，山牆的斜邊剛好切齊。 */
export function clad(parts: RainParts, [y0, y1]: Spot, span: Span, { kind, color, second = color }: Skin, openings: readonly Opening[], { detail, rng }: Look, lamps: readonly Lamp[] = []): void {
  const { into, [detail]: [course, piece] } = COURSES[kind];
  // low 只畫深淺：凸出來的下緣要多一片底面才不會從下面看穿。
  const lip = detail === 'low' ? Math.min(0.012, COURSES[kind].lip) : COURSES[kind].lip;
  const rows = Math.max(1, Math.round((y1 - y0) / course));
  const tall = (y1 - y0) / rows;
  const [faces, tones, shifts]: [Vector3[][], number[], number[]] = [[], [], []];
  const add = (corners: readonly Vector3[], tone: number, shift: number): void => {
    const kept = corners.filter((corner, index) => corner.distanceToSquared(corners[(index + 1) % corners.length] ?? corner) > 1e-5);
    if (kept.length > 2) {
      faces.push(kept);
      tones.push(tone);
      shifts.push(shift);
    }
  };
  const rounded = kind === 'scales' && detail === 'high';
  for (let row = 0; row < rows; row += 1) {
    const [bottom, top] = [y0 + row * tall, y0 + (row + 1) * tall];
    const out = (y: number): number => lip * (0.1 + 0.9 * Math.max(0, (top - y) / tall));
    const cuts = [bottom, ...[...new Set(openings.flatMap(([, , low, high]) => [low, high]))].filter((y) => y > bottom + 0.03 && y < top - 0.03).sort((a, b) => a - b), top];
    const [left, right] = [Math.min(span(bottom)[0], span(top)[0]), Math.max(span(bottom)[1], span(top)[1])];
    const bands = cuts.slice(0, -1).map((low, index) => {
      const high = cuts[index + 1] ?? low;
      const middle = (low + high) / 2;
      return { low, high, holes: openings.filter(([, , c, d]) => middle > c && middle < d) };
    });
    for (let x = left - (rounded ? (row % 2) * 0.5 : rng()) * piece; x < right; ) {
      const next = x + piece * (rounded ? 1 : 0.55 + 0.9 * rng());
      const tone = shade(rng() < 0.5 ? color : second, 0.92 + 0.14 * rng());
      const shift = 1 + 38 * rng();
      const sag = kind === 'shakes' ? 0.05 * rng() : 0;
      for (const { low, high, holes } of bands) {
        const [[lowLeft, lowRight], [highLeft, highRight]] = [span(low), span(high)];
        for (const [a, b] of outside(x, next, holes)) {
          const at = (at0: number, y: number, [from, to]: Spot): Vector3 => new Vector3(Math.min(Math.max(at0, from), to), y, out(y));
          const foot = low === bottom ? low - (detail === 'low' && row > 0 ? 0.05 : sag) : low;
          // 魚鱗瓦：每一片往上多伸半排，墊在上一排圓角的後面；上面是窗就不伸。
          const under = rounded && !openings.some(([x0, x1, c, d]) => b > x0 && a < x1 && high > c - 0.01 && high < d) ? Math.min(y1, high + tall * 0.45) : high;
          const ends: Spot = [Math.max(a, span(under)[0]), Math.min(b, span(under)[1])];
          if (rounded && row > 0 && b - a > piece * 0.95 && a > lowLeft && b < lowRight && a > highLeft && b < highRight) {
            add([[a, 0.42], [a + 0.12, 0.13], [(a + b) / 2, 0], [b - 0.12, 0.13], [b, 0.42]].map(([px = 0, up = 0]) => new Vector3(px, low + up * tall, out(low + up * tall))).concat([new Vector3(ends[1], under, 0.004), new Vector3(ends[0], under, 0.004)]), tone, shift);
          } else if (under > high) {
            add([at(a, foot, [lowLeft, lowRight]), at(b, foot, [lowLeft, lowRight]), new Vector3(Math.max(ends[1], ends[0]), under, 0.004), new Vector3(ends[0], under, 0.004)], tone, shift);
          } else {
            add([at(a, foot, [lowLeft, lowRight]), at(b, foot, [lowLeft, lowRight]), at(b, high, [highLeft, highRight]), at(a, high, [highLeft, highRight])], tone, shift);
          }
        }
      }
      x = next;
    }
    if (lip > 0 && !rounded && detail === 'high') {
      const [from, to] = span(bottom);
      for (const [a, b] of outside(from, to, bands[0]?.holes ?? [])) {
        add([new Vector3(a, bottom, 0), new Vector3(b, bottom, 0), new Vector3(b, bottom, lip), new Vector3(a, bottom, lip)], shade(color, 0.34), 1);
      }
    }
  }
  const geometry = tinge(polygons(faces, tones), (x, y, z) => {
    const [r, g, b] = lampGlow(lamps, x, y);
    // 簷下與牆腳比較暗；每一片的上緣在上一排的影子裡。
    const dirt = (1 - 0.3 * Math.max(0, 1 - (y1 - y) / 1.6) - 0.16 * Math.max(0, 1 - (y - y0) / 2)) * (lip === 0 ? 1 : 0.68 + 0.38 * (z / lip));
    return [r * dirt, g * dirt, b * dirt];
  });
  if (into === 'wood') {
    // 木紋是直的，每一片取不同的地方（createWoodMaterial 讀貼圖座標）。
    const uv = geometry.getAttribute('uv');
    let vertex = 0;
    for (const [index, face] of faces.entries()) {
      for (const _corner of face) {
        uv.setXY(vertex, shifts[index] ?? 1, Math.PI / 2);
        vertex += 1;
      }
    }
  }
  parts[into].push(geometry);
}

// ── 窗 ───────────────────────────────────────────────────────────────────

/** 窗裡的樣子：關燈、拉下的捲簾、拉上的窗簾、半開的窗簾、看得進去的房間、有書架的房間、彩色玻璃。 */
export type Life = 'dark' | 'shade' | 'lace' | 'drapes' | 'room' | 'books' | 'stained';

/** 鎢絲燈的幾種燈色；牆面、窗簾的顏色（比例）。 */
const TUNGSTEN: Rgb = [1, 0.6, 0.25];
const HUES: readonly Rgb[] = [TUNGSTEN, [1, 0.52, 0.18], [1, 0.7, 0.38], [1, 0.64, 0.3]];
const WALLPAPERS: readonly Rgb[] = [[0.95, 0.86, 0.66], [0.62, 0.7, 0.5], [0.78, 0.54, 0.42], [0.86, 0.74, 0.56]];
const SPINES: readonly Rgb[] = [[0.5, 0.12, 0.08], [0.12, 0.2, 0.3], [0.55, 0.42, 0.2], [0.16, 0.26, 0.14], [0.42, 0.34, 0.26], [0.3, 0.1, 0.16]];
const LEADED: readonly Rgb[] = [[1.5, 0.85, 0.22], [1.1, 0.14, 0.05], [0.24, 0.7, 0.2], [0.14, 0.36, 0.95], [1.5, 1.2, 0.6], [1.4, 0.55, 0.1]];

const times = ([a, b, c]: Rgb, [d, e, f]: Rgb, by: number): Rgb => [a * d * by, b * e * by, c * f * by];

/** 切成幾格的一片：四個角從左下起逆時針，每一點的顏色由 tone 給（燈光的漸層要有頂點才畫得出來）。 */
export function grid([a, b, c, d]: Slope, [columns, rows]: Spot, tone: (point: Vector3, u: number, v: number) => Rgb): BufferGeometry {
  const normal = b.clone().sub(a).cross(d.clone().sub(a)).normalize();
  const [positions, normals, colors, indices]: [number[], number[], number[], number[]] = [[], [], [], []];
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      const [u, v] = [column / columns, row / rows];
      const point = a.clone().lerp(b, u).lerp(d.clone().lerp(c, u), v);
      positions.push(point.x, point.y, point.z);
      normals.push(normal.x, normal.y, normal.z);
      colors.push(...tone(point, u, v));
      if (row < rows && column < columns) {
        const corner = row * (columns + 1) + column;
        indices.push(corner, corner + 1, corner + columns + 2, corner, corner + columns + 2, corner + columns + 1);
      }
    }
  }
  return meshOf(positions, normals, indices, 0xffffff).setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
}

/** 自己發光的一片：顏色就是亮度。 */
const lit = (corners: Slope, cells: Spot, light: (point: Vector3, u: number, v: number) => Rgb): BufferGeometry => plain(grid(corners, cells, light));

/** 牆上的一盞鐵框燈：(x, y) 是玻璃的中心，out 是離牆多遠。low 只有玻璃、蓋子與支架。 */
export function wallLamp(parts: RainParts, x: number, y: number, out: number, { detail, lampsLit }: Look): void {
  const off: Rgb = [0.5, 0.46, 0.36];
  if (detail === 'high') {
    lantern(parts, x, y, out, lampsLit ? [3.6, 2.1, 0.85] : off, detail);
    return;
  }
  // 沒有光暈的畫質：亮度超過 1 只會變成一塊白，所以壓低、留住暖色。
  const iron = 0x17181a;
  parts.inside.push(glowing(only(block(x - 0.19, x + 0.19, y - 0.3, y + 0.27, out - 0.19, out + 0.19, 0xffffff), 'front', 'left', 'right'), lampsLit ? [1.3, 0.86, 0.36] : off));
  parts.trim.push(only(block(x - 0.27, x + 0.27, y + 0.27, y + 0.4, out - 0.27, out + 0.27, iron), 'front', 'left', 'right', 'down'), only(block(x - 0.05, x + 0.05, y + 0.4, y + 0.5, 0, out, iron), 'left', 'right', 'down'));
}

const upright = (x0: number, x1: number, y0: number, y1: number, z: number): Slope => quad(x0, x1, y0, y1, z) as unknown as Slope;

/** 看得進去的房間：天花板、後牆、兩側的牆、吊燈與牆上的畫。街上是往上看的，天花板最重要。左右不超出這一面牆（within）。 */
function room(parts: RainParts, [x0, x1, y0, y1]: Opening, within: Spot, depth: number, hue: Rgb, power: number, books: boolean, { detail, rng }: Look): void {
  const low = detail === 'low';
  const [more, wider] = [rng(), rng()];
  const [left, right] = [Math.max(within[0] + 0.1, x0 - 1 - 2 * more), Math.min(within[1] - 0.1, x1 + 1.5 + 2 * wider)];
  // 相鄰的房間會疊在一起：天花板的高度各差一點點，才不會互相閃。
  const [ceiling, back, front] = [y1 + 0.55 + 0.1 * more, -Math.min(depth, 7 + 3 * rng()), -0.3];
  const bottom = y0 - 0.4;
  const lamp = new Vector3(lerp(x0, x1, 0.3 + 0.4 * rng()), ceiling - 1.45, back * 0.5);
  const paint = pick(rng, WALLPAPERS, TUNGSTEN);
  const light = (tone: Rgb) => (point: Vector3): Rgb => times(tone, hue, power * (0.24 + 1.9 / (1 + point.distanceToSquared(lamp) / 8)));
  const [wide, deep] = low ? [1, 1] : [5, 3];
  parts.inside.push(
    lit([at(left, ceiling, front), at(left, ceiling, back), at(right, ceiling, back), at(right, ceiling, front)], [deep, wide], light([0.95, 0.9, 0.8])),
    lit(upright(left, right, bottom, ceiling, back), [wide, low ? 1 : 2], light(paint)),
    lit([at(right, bottom, back), at(right, bottom, front), at(right, ceiling, front), at(right, ceiling, back)], [deep, low ? 1 : 2], light(times(paint, [0.8, 0.8, 0.8], 1))),
    lit([at(left, bottom, front), at(left, bottom, back), at(left, ceiling, back), at(left, ceiling, front)], [1, 1], light(times(paint, [0.7, 0.7, 0.7], 1))),
    // 吊燈：燈罩與朝下的燈面。
    glowing(tube(0.2, 0.52, 0.42, lamp.x, lamp.y, lamp.z, 0xffffff, low ? 5 : 9), [2.6 * power * hue[0], 2.6 * power * hue[1], 2.6 * power * hue[2]]),
    bulb(0.5, lamp.x, lamp.y + 0.02, lamp.z, low ? 5 : 9, power > 0.5),
  );
  if (books) {
    // 右手邊那面牆的書架：上坡開的車看得到的就是這一面。
    const shelves = low ? 2 : 4;
    const wall = right - 0.6;
    for (let shelf = 0; shelf < shelves; shelf += 1) {
      const [y, tall] = [bottom + 0.4 + ((ceiling - bottom - 0.8) * shelf) / shelves, (ceiling - bottom - 0.8) / shelves];
      const count = low ? 3 : 11;
      for (const z of spread(back + 0.2, front - 0.8, count).slice(0, -1)) {
        const next = z + ((front - back - 1) / count) * 0.94;
        const height = tall * (0.62 + 0.28 * rng());
        parts.inside.push(lit([at(wall, y, z), at(wall, y, next), at(wall, y + height, next), at(wall, y + height, z)], [1, 1], light(pick(rng, SPINES, hue))));
      }
      parts.inside.push(lit([at(wall - 0.02, y - 0.12, back), at(wall - 0.02, y - 0.12, front - 0.5), at(wall - 0.02, y, front - 0.5), at(wall - 0.02, y, back)], [1, 1], light([0.36, 0.22, 0.12])));
    }
    return;
  }
  // 後牆與右牆上的畫。
  const [px, py] = [lerp(x0, x1, 0.72), lerp(y0, y1, 0.42)];
  parts.inside.push(
    lit(upright(px - 0.8, px + 0.8, py, py + 1.5, back + 0.03), [1, 1], light([0.24, 0.13, 0.07])),
    lit(upright(px - 0.62, px + 0.62, py + 0.18, py + 1.32, back + 0.05), [1, 1], light([0.5, 0.56, 0.5])),
    lit([at(right - 0.03, py, back * 0.62), at(right - 0.03, py, back * 0.62 + 1.7), at(right - 0.03, py + 1.5, back * 0.62 + 1.7), at(right - 0.03, py + 1.5, back * 0.62)], [1, 1], light([0.26, 0.16, 0.1])),
  );
}

/** 窗洞後面的東西；沒開燈（白天）時每一片都暗。hole 的四邊多蓋 0.3 ft，斜著看也不會露出縫。 */
function behind(parts: RainParts, hole: Opening, within: Spot, life: Life, look: Look, depth = Infinity): void {
  const { detail, lampsLit, rng } = look;
  const low = detail === 'low';
  const [x0, x1, y0, y1] = [hole[0] - 0.3, hole[1] + 0.3, hole[2] - 0.3, hole[3] + 0.3];
  const [wide, tall] = [x1 - x0, y1 - y0];
  const hue = pick(rng, HUES, TUNGSTEN);
  const power = (lampsLit ? 1 : 0.2) * (0.82 + 0.4 * rng());
  const lamp = new Vector3(lerp(x0, x1, 0.25 + 0.5 * rng()), lerp(y0, y1, 0.35 + 0.4 * rng()), 0);
  const fall = (point: Vector3): number => 0.42 + 1.15 / (1 + ((point.x - lamp.x) ** 2 + 0.7 * (point.y - lamp.y) ** 2) / 3);
  /** 打摺的布：一褶亮、一褶暗；後面的燈透過來。 */
  const cloth = (a: number, b: number, z: number, tone: Rgb): BufferGeometry => {
    const folds = Math.max(2, Math.round((b - a) / (low ? 0.8 : 0.34))) * 2;
    return lit(upright(a, b, y0, y1, z), [folds, low ? 1 : 2], (point, u) => times(tone, hue, power * fall(point) * (Math.round(u * folds) % 2 === 0 ? 0.62 : 1.08)));
  };
  if (life === 'dark') {
    parts.enamel.push(panel(x0, x1, y0, y1, -0.75, 0x0b0e13));
    const drawn = wide * (0.16 + 0.12 * rng());
    for (const [a, b] of [[x0, x0 + drawn], [x1 - drawn, x1]] as const) {
      const folds = low ? 2 : 5;
      parts.matte.push(polygons(spread(a, b, folds).slice(0, -1).map((x) => quad(x, x + (b - a) / folds, y0, y1, -0.44)), spread(0, folds - 1, folds - 1).map((fold) => (fold % 2 === 0 ? 0x59564c : 0x757063))));
    }
  } else if (life === 'shade') {
    const hem = y0 + 0.3 + (tall - 0.6) * (0.12 + 0.4 * rng());
    parts.inside.push(
      lit(upright(x0, x1, hem, y1, -0.4), low ? [2, 1] : [4, 3], (point) => times([1.05, 0.92, 0.72], hue, power * fall(point) * 0.92)),
      lit(upright(x0, x1, y0, hem, -0.6), low ? [2, 1] : [4, 1], (point) => times([1.15, 1, 0.9], hue, power * (0.5 + fall(point)))),
      lit(upright(x0, x1, hem, hem + 0.09, -0.39), [1, 1], () => times([0.35, 0.3, 0.2], hue, power)),
    );
  } else if (life === 'lace') {
    parts.inside.push(cloth(x0, x1, -0.42, [1.02, 0.95, 0.82]));
  } else if (life === 'stained') {
    const [columns, rows] = [Math.max(2, Math.round(wide / (low ? 1.4 : 0.55))), Math.max(2, Math.round(tall / (low ? 1.4 : 0.62)))];
    for (const x of spread(x0, x1, columns).slice(0, -1)) {
      for (const y of spread(y0, y1, rows).slice(0, -1)) {
        const tone = times(pick(rng, LEADED, hue), [1, 1, 1], power * (0.7 + 0.5 * rng()));
        parts.inside.push(lit(upright(x + 0.03, x + wide / columns - 0.03, y + 0.03, y + tall / rows - 0.03, -0.38), [1, 1], () => tone));
      }
    }
    parts.enamel.push(panel(x0, x1, y0, y1, -0.42, 0x15120f));
  } else {
    room(parts, hole, within, depth, hue, power, life === 'books', look);
    const drawn = (hole[1] - hole[0]) * (life === 'drapes' ? 0.3 : 0.14);
    const tone = pick(rng, WALLPAPERS, hue);
    parts.inside.push(cloth(x0, hole[0] + drawn, -0.36, tone), cloth(hole[1] - drawn, x1, -0.36, tone));
  }
}

/** 牆上的一組窗。 */
export interface WindowPlan {
  /** 窗洞的左下角與寬、高。 */
  readonly at: readonly [x: number, y: number, width: number, height: number];
  /** 並排幾扇（不給 = 一扇）。 */
  readonly sashes?: number;
  /** 上面那一片的小格：直的幾格、橫的幾格、佔整扇多高（1 = 整扇往外推的窗）。 */
  readonly lights?: readonly [columns: number, rows: number, share: number];
  readonly life: Life;
  /** 房間最多多深：角樓很窄，不然會從另一邊穿出來。 */
  readonly depth?: number;
}

/** 窗的裝修：窗套的顏色與寬、窗扇的顏色。 */
export interface Trim {
  readonly color: number;
  readonly sash: number;
  readonly width: number;
}

const openingOf = ({ at: [x, y, width, height] }: WindowPlan): Opening => [x, x + width, y, y + height];

/** 窗套、窗楣、窗台、每一扇的框與小格、玻璃、裡面的房間，窗台下的水痕。within 是這一面牆的左右兩端。 */
export function addWindow(parts: RainParts, plan: WindowPlan, within: Spot, { color, sash: frame, width }: Trim, look: Look): void {
  const { detail, rng } = look;
  const { sashes = 1, lights: [columns, rows, share] = [1, 1, 0.5], life, depth } = plan;
  const hole = openingOf(plan);
  const [x0, x1, y0, y1] = hole;
  const low = detail === 'low';
  const [left, right, top] = [x0 - width, x1 + width, y1 + width * 1.15];
  parts.trim.push(
    wall([left, right, y0, top], 0.15, color, [hole], 0.44),
    only(block(left, right, y0, top, 0, 0.15, shade(color, 0.86)), 'left', ...(low ? [] : (['right'] as const))),
    only(block(left - 0.12, right + 0.12, top, top + 0.15, 0, 0.36, color), 'front', 'down', ...(low ? [] : (['left', 'right', 'up'] as const))),
    // 窗台一直做到窗扇底下：從上面看，屋裡的光才不會從縫裡漏出來。
    only(block(left - 0.12, right + 0.12, y0 - 0.2, y0, -0.34, 0.38, color), 'front', 'down', 'up', 'left', ...(low ? [] : (['right'] as const))),
  );
  if (!low) {
    // 窗台下的裙板。
    parts.trim.push(only(block(left + 0.05, right - 0.05, y0 - 0.62, y0 - 0.2, 0, 0.12, shade(color, 0.94)), 'front', 'left', 'right', 'down'));
  }
  const each = (x1 - x0) / sashes;
  const split = y0 + (y1 - y0) * (1 - share);
  for (let index = 0; index < sashes; index += 1) {
    const [a, b] = [x0 + index * each + (index > 0 ? 0.11 : 0), x0 + (index + 1) * each - (index < sashes - 1 ? 0.11 : 0)];
    if (index > 0) {
      parts.trim.push(only(block(a - 0.24, a + 0.02, y0, y1, -0.3, 0.12, color), 'front', 'left', ...(low ? [] : (['right'] as const))));
    }
    // 框的中線在窗洞的邊上：外半邊藏在窗套後面，四個角才不會漏光。
    sash(parts, -0.2, [a, b], [y0, y1], frame, 0.29, 0.16, detail);
    if (share < 1) {
      parts.trim.push(only(block(a, b, split - 0.075, split + 0.075, -0.26, -0.13, frame), 'front', ...(low ? [] : (['up', 'down'] as const))));
    }
    const bars = [
      ...spread(a + 0.14, b - 0.14, columns).slice(1, -1).map((x) => quad(x - 0.035, x + 0.035, split, y1 - 0.1, -0.17)),
      ...spread(split, y1 - 0.1, rows).slice(1, -1).map((y) => quad(a + 0.14, b - 0.14, y - 0.035, y + 0.035, -0.168)),
    ];
    if (bars.length > 0) {
      parts.trim.push(polygons(bars, frame));
    }
  }
  behind(parts, hole, within, life, look, depth);
  parts.stains.push(stain((x0 + x1) / 2, x1 - x0 + width, y0 - 0.2, low ? 2 : 4, 2.6, 0.09, Math.round(1e5 * rng())));
}

/** 前門：門套、上半截是玻璃的門板（屋裡亮著）、凸起的飾板、把手與投信口；牆要自己留出 hole。 */
export function frontDoor(parts: RainParts, hole: Opening, paint: number, { color }: Trim, look: Look): void {
  const { detail } = look;
  const low = detail === 'low';
  const [x0, x1, y0, y1] = hole;
  const pane: Opening = [x0 + 0.55, x1 - 0.55, y0 + 3.5, y1 - 0.6];
  parts.trim.push(
    wall([x0 - 0.45, x1 + 0.45, y0, y1 + 0.55], 0.15, color, [hole], 0.4),
    only(block(x0 - 0.6, x1 + 0.6, y1 + 0.55, y1 + 0.75, 0, 0.42, color), 'front', 'down', 'up', 'left'),
    wall(hole, -0.24, paint, [pane], 0.12),
  );
  for (const left of [x0 + 0.5, (x0 + x1) / 2 + 0.12]) {
    parts.trim.push(only(block(left, left + (x1 - x0) / 2 - 0.62, y0 + 0.8, y0 + 3, -0.24, -0.17, shade(paint, 1.12)), 'front', ...(low ? [] : (['left', 'right', 'up', 'down'] as const))));
  }
  behind(parts, pane, [pane[0], pane[1]], 'lace', look);
  sash(parts, -0.3, spread(pane[0], pane[1], low ? 1 : 3), [pane[2], lerp(pane[2], pane[3], 0.66), pane[3]], shade(paint, 0.85), 0.08, 0.08, detail);
  if (!low) {
    const brass = 0xb08d4e;
    parts.enamel.push(
      only(block(x1 - 0.34, x1 - 0.18, y0 + 2.9, y0 + 3.6, -0.24, -0.18, brass), 'front', 'left', 'right', 'up'),
      tube(0.07, 0.07, 0.12, x1 - 0.26, y0 + 3.05, -0.08, brass, 6),
      only(block((x0 + x1) / 2 - 0.5, (x0 + x1) / 2 + 0.5, y0 + 3.12, y0 + 3.36, -0.24, -0.16, brass), 'front', 'left', 'right', 'up', 'down'),
    );
  }
}

/** 一面牆：先釘牆板，再裝窗。holes 是另外做的開口（門）。 */
export interface Face {
  /** 下緣與上緣。 */
  readonly y: Spot;
  readonly span?: Span;
  readonly skin: Skin;
  readonly trim: Trim;
  readonly windows?: readonly WindowPlan[];
  readonly holes?: readonly Opening[];
  readonly lamps?: readonly Lamp[];
  /** 牆角的角板：兩端都有，或只有右端（側牆靠街的那一頭）。 */
  readonly corners?: 'both' | 'right';
}

/** 平面圖上從 a 到 b（從外面看由左到右）的一面牆。 */
export function facade(parts: RainParts, a: Spot, b: Spot, { y, span, skin, trim, windows = [], holes = [], lamps, corners }: Face, look: Look): void {
  along(parts, a, b, (side, length) => {
    clad(side, y, span ?? (() => [0, length]), skin, [...windows.map(openingOf), ...holes], look, lamps);
    for (const plan of windows) {
      addWindow(side, plan, [0, length], trim, look);
    }
    // 往外多伸一個板厚，蓋住隔壁那一面的板頭。
    side.trim.push(...(corners === undefined ? [] : corners === 'both' ? [-0.13, length - 0.42] : [length - 0.42]).map((x) => only(block(x, x + 0.55, ...y, 0, 0.13, trim.color), 'front', 'left', 'right')));
  });
}

// ── 屋頂 ─────────────────────────────────────────────────────────────────

/** 屋頂：從正面看的輪廓往後拉。人字、折線形（gambrel）都是它。 */
export interface RoofPlan {
  /** 瓦面的輪廓，由左邊的屋簷到右邊的屋簷。 */
  readonly outline: readonly Spot[];
  readonly back: number;
  readonly front: number;
  readonly colors: readonly [number, number];
  readonly trim: number;
  readonly soffit: number;
  /** 正面封簷板多高。 */
  readonly barge: number;
  /** 兩側露出來的椽尾伸進屋簷多深；0 = 沒有椽尾。 */
  readonly tails?: number;
}

/** 瓦面到牆頂之間：椽子與板子的厚度。 */
const ROOF_FT = 0.4;

/** 屋頂底下的牆：每個高度的左右兩端，不超過 x0、x1。 */
export function under(outline: readonly Spot[], x0: number, x1: number): Span {
  const ridge = outline.reduce((best, [, y], index) => (y > (outline[best]?.[1] ?? 0) ? index : best), 0);
  const reach = (path: readonly Spot[], y: number): number => {
    const next = path.findIndex(([, height]) => height >= y);
    const [to, from] = [path[next] ?? path.at(-1), path[next - 1]];
    return to === undefined ? 0 : from === undefined ? to[0] : lerp(from[0], to[0], (y - from[1]) / (to[1] - from[1]));
  };
  return (y) => [Math.max(x0, reach(outline.slice(0, ridge + 1), y + ROOF_FT)), Math.min(x1, reach([...outline.slice(ridge)].reverse(), y + ROOF_FT))];
}

export function profileRoof(parts: RainParts, { outline, back, front, colors, trim, soffit, barge, tails = 0 }: RoofPlan, { detail, rng }: Look): void {
  const low = detail === 'low';
  const size: Spot = low ? [3.2, 24] : [1.05, 5.5];
  const at = ([x, y]: Spot, z: number, drop = 0): Vector3 => new Vector3(x, y - drop, z);
  for (const [index, to] of outline.slice(1).entries()) {
    const from = outline[index] ?? to;
    const rising = to[1] > from[1];
    const slope: Slope = rising ? [at(from, back), at(from, front), at(to, front), at(to, back)] : [at(to, front), at(to, back), at(from, back), at(from, front)];
    parts.gravel.push(shingles(slope, colors, size, rng));
    parts.trim.push(
      polygons([[...slope].reverse().map((corner) => corner.clone().setY(corner.y - ROOF_FT))], soffit),
      skew(from, to, barge, front - 0.04, front + 0.13, trim),
      // 封簷板上緣壓著瓦的一條。
      skew([from[0], from[1] + 0.1], [to[0], to[1] + 0.1], 0.22, front - 0.04, front + 0.24, shade(trim, 0.92)),
    );
  }
  const [first, second] = outline;
  const [last, before] = [outline.at(-1), outline.at(-2)];
  if (first === undefined || second === undefined || last === undefined || before === undefined) {
    return;
  }
  for (const [eave, up, side] of [[first, second, 1], [last, before, -1]] as const) {
    const pitch = (up[1] - eave[1]) / Math.abs(up[0] - eave[0]);
    // 水槽。
    const [a, b] = [eave[0] - side * 0.42, eave[0]];
    parts.trim.push(only(block(Math.min(a, b), Math.max(a, b), eave[1] - 0.42, eave[1] + 0.02, back, front - 0.1, trim), side > 0 ? 'left' : 'right', 'down', 'front'));
    for (let z = front - 1.6; tails > 0 && z > front - (low ? 9 : 17); z -= low ? 3.6 : 1.8) {
      const inner: Spot = [eave[0] + side * tails, eave[1] - ROOF_FT + tails * pitch];
      const outer: Spot = [eave[0] + side * 0.1, eave[1] - ROOF_FT + 0.1 * pitch];
      parts.trim.push(skew(...((side > 0 ? [outer, inner] : [inner, outer]) as [Spot, Spot]), 0.42, z - 0.1, z + 0.1, shade(trim, 0.9)));
    }
  }
}

/** 落水管：從水槽斜著縮回牆角，沿著牆往下到地面。 */
export function drainPipe(parts: RainParts, eave: Point, wallAt: Spot, bottom: number, color: number): void {
  const [x, y, z] = eave;
  const [wx, wz] = wallAt;
  const bend = y - 1.4;
  for (const [from, to] of [[[x, y - 0.3, z], [wx, bend, wz]], [[wx, bend + 0.05, wz], [wx, bottom, wz]]] as const) {
    parts.metal.push(only(bar(from, to, 0.24, color), 'left', 'right', 'up', 'down'));
  }
}

/** 磚砌的煙囪：凸出的幾皮、壓頂與陶管。 */
export function chimney(parts: RainParts, [x0, x1]: Spot, [z0, z1]: Spot, [y0, y1]: Spot, color: number, pots: number, { detail }: Look): void {
  const sides = ['front', 'left', 'right', 'back'] as const;
  parts.brick.push(only(block(x0, x1, y0, y1, z0, z1, color), ...sides));
  for (const [low, high, out] of [[y1 - 1.5, y1 - 1.2, 0.12], [y1 - 1.2, y1 - 0.5, 0.24]] as const) {
    parts.brick.push(only(block(x0 - out, x1 + out, low, high, z0 - out, z1 + out, shade(color, 0.9)), ...sides, 'down'));
  }
  parts.stucco.push(only(block(x0 - 0.3, x1 + 0.3, y1 - 0.5, y1 - 0.2, z0 - 0.3, z1 + 0.3, 0x6f6a61), ...sides, 'down', 'up'));
  for (let pot = 0; pot < pots; pot += 1) {
    parts.brick.push(tube(0.36, 0.46, 1.5, lerp(x0, x1, (pot + 0.5) / pots), y1 - 0.2, (z0 + z1) / 2, 0x8d5038, detail === 'low' ? 5 : 8));
  }
}

// ── 欄杆與台階 ───────────────────────────────────────────────────────────

/** 欄杆：上下兩道橫木與直的小柱；from、to 是腳下的兩端（樓梯旁邊的是斜的）。 */
export function railing(parts: RainParts, from: Point, to: Point, height: number, color: number, { detail }: Look, { gap = 0.55, width = 0.13 }: { readonly gap?: number; readonly width?: number } = {}): void {
  const lift = ([x, y, z]: Point, by: number): Point => [x, y + by, z];
  const round = ['left', 'right', 'up', 'down'] as const;
  parts.trim.push(
    only(bar(lift(from, height - 0.08), lift(to, height - 0.08), 0.24, color), ...round),
    only(bar(lift(from, 0.34), lift(to, 0.34), 0.17, color), ...round),
  );
  const count = Math.max(2, Math.round(Math.hypot(to[0] - from[0], to[2] - from[2]) / (detail === 'low' ? gap * 2.4 : gap)));
  for (let index = 1; index < count; index += 1) {
    const t = index / count;
    const [x, y, z] = [lerp(from[0], to[0], t), lerp(from[1], to[1], t), lerp(from[2], to[2], t)];
    const half = (width * (detail === 'low' ? 1.5 : 1)) / 2;
    parts.trim.push(only(block(x - half, x + half, y + 0.3, y + height - 0.12, z - half, z + half, shade(color, 0.92)), 'front', 'left', 'right', ...(detail === 'low' ? [] : (['back', 'down'] as const))));
  }
}

/** 一道直的台階往 −Z 爬：每一階都是平的；bottom 是第一階的頂面。最下面幾階會埋進斜斜的人行道裡，露出來的是一塊楔形。 */
export function flight(kind: BufferGeometry[], [x0, x1]: Spot, front: number, bottom: number, count: number, [rise, tread]: Spot, color: number): void {
  for (let step = 0; step < count; step += 1) {
    const [top, z] = [bottom + step * rise, front - step * tread];
    kind.push(tinge(only(block(x0, x1, top - rise - 0.02, top, z - tread - 0.12, z, shade(color, 0.94 + 0.08 * (step % 3))), 'front', 'up'), (_x, y, pz) => (y < top - 0.01 ? 0.62 : pz < z - 0.1 ? 0.8 : 1.06)));
  }
}

// ── 石頭 ─────────────────────────────────────────────────────────────────

/** 亂石牆的石頭：幾種顏色、縫的顏色、一塊大約多長多高、表面凸出多少。 */
export interface Rubble {
  readonly palette: readonly number[];
  readonly mortar: number;
  readonly size: Spot;
  readonly relief: number;
}

/** 田裡撿的石頭、青石：擋土牆與房子的石基都用。 */
export const FIELDSTONE: Rubble = { palette: [0x6d675c, 0x7a7265, 0x5c5953, 0x857a67, 0x6a5f50], mortar: 0x35322d, size: [1.5, 0.72], relief: 0.16 };
export const BLUESTONE: Rubble = { palette: [0x5d6266, 0x6b6d6b, 0x53585c, 0x74716a], mortar: 0x33343a, size: [1.9, 0.62], relief: 0.1 };

/** 平頂的一段亂石牆：兩排兩排往下砌，中間夾著頂兩排的大石頭；base 是牆腳（斜斜的人行道），被它切到的石頭只露出上半截。 */
export function rubble(kind: BufferGeometry[], [x0, x1]: Spot, top: number, base: (x: number) => number, { palette, mortar, size, relief }: Rubble, { detail, rng }: Look): void {
  const [long, tall] = detail === 'low' ? [size[0] * 1.2, size[1] * 1.2] : size;
  const [faces, tones]: [Vector3[][], number[]] = [[], []];
  /** 上下兩條橫縫（不是筆直的）之間的一塊石頭；左右兩條直縫各給下、上兩端的 x。 */
  const stone = ([leftLow, leftHigh]: Spot, [rightLow, rightHigh]: Spot, low: Sill, high: Sill): void => {
    const gap = (): number => 0.02 + 0.035 * rng();
    let [left, right] = [leftLow + gap(), rightLow - gap()];
    const room = (x: number): number => high(x) - 0.16 - base(x);
    const [roomLeft, roomRight] = [room(left), room(right)];
    if (Math.max(roomLeft, roomRight) <= 0) {
      return;
    }
    if (roomRight < 0) {
      right = lerp(left, right, roomLeft / (roomLeft - roomRight));
    } else if (roomLeft < 0) {
      left = lerp(right, left, roomRight / (roomRight - roomLeft));
    }
    if (right - left < 0.2) {
      return;
    }
    const topOf = (x: number): number => high(x) - gap();
    const footOf = (x: number): number => Math.max(low(x) + gap(), base(x));
    const [upLeft, upRight] = [Math.min(leftHigh + gap(), right - 0.1), Math.max(rightHigh - gap(), left + 0.1)];
    const outer = [at(left, footOf(left), 0), at(right, footOf(right), 0), at(Math.min(upRight, right + 0.12), topOf(right), 0), at(Math.max(upLeft, left - 0.12), topOf(left), 0)] as const;
    const height = topOf(left) - footOf(left);
    // 牆腳濺到的泥水。
    const wet = Math.max(0, 1 - (low(left) - base(left)) / 1.4);
    const tone = shade(pick(rng, palette, mortar), (0.82 + 0.34 * rng()) * (1 - 0.24 * wet));
    if (detail === 'low') {
      faces.push(outer.map((corner) => corner.setZ(0.03)));
      tones.push(tone);
      return;
    }
    const [insetX, insetY, out] = [Math.min(0.12, (right - left) * 0.16), Math.min(0.1, height * 0.16), relief * (0.4 + 0.8 * rng())];
    const face = outer.map((corner, index) => at(corner.x + (index === 0 || index === 3 ? 1 : -1) * insetX * (0.5 + 0.9 * rng()), corner.y + (index < 2 ? 1 : -1) * insetY * (0.5 + 0.9 * rng()), out * (0.75 + 0.5 * rng())));
    faces.push(face);
    tones.push(tone);
    for (const [index, light] of [0.7, 0.9, 1.06, 0.92].entries()) {
      const next = (index + 1) % 4;
      const [p, q, r, s] = [outer[index], outer[next], face[next], face[index]];
      if (p !== undefined && q !== undefined && r !== undefined && s !== undefined) {
        faces.push([p, q, r, s]);
        tones.push(shade(tone, light));
      }
    }
  };
  const lowest = Math.min(base(x0), base(x1));
  let before: Sill = () => top;
  const upright = (x: number): Spot => [x, x];
  /** 一排裡 [a, b] 這一段分成 count 塊，中間的直縫有點歪。 */
  const row = (a: number, b: number, low: Sill, high: Sill, count: number): void => {
    let joint = upright(a);
    for (let index = 1; index <= count; index += 1) {
      const x = index === count ? b : lerp(joint[0], b, (0.75 + 0.5 * rng()) / (count - index + 1));
      const lean = 0.16 * (rng() - 0.5);
      const next: Spot = index === count ? upright(b) : [x - lean, x + lean];
      stone(joint, next, low, high);
      joint = next;
    }
  };
  const course = (y: number): Sill => {
    const phase = 9 * rng();
    return (x) => y + 0.045 * Math.sin(1.9 * x + phase) + 0.03 * Math.sin(4.3 * x + phase);
  };
  for (let y = top; y > lowest + 0.1; ) {
    const [first, second] = [tall * (0.7 + 0.7 * rng()), tall * (0.7 + 0.7 * rng())];
    const [middle, bottom, above] = [course(y - first), course(y - first - second), before];
    for (let x = x0; x < x1 - 0.01; ) {
      const jumper = rng() < 0.27;
      const wide = long * (jumper ? 0.8 + 0.6 * rng() : 1.5 + 1.4 * rng());
      const next = x1 - x - wide < long * 0.7 ? x1 : x + wide;
      if (jumper && next - x < long * 1.7) {
        stone(upright(x), upright(next), bottom, above);
      } else {
        const count = Math.max(1, Math.round((next - x) / long));
        row(x, next, middle, above, count);
        row(x, next, bottom, middle, Math.max(1, count + (rng() < 0.45 ? 1 : 0)));
      }
      x = next;
    }
    before = bottom;
    y -= first + second;
  }
  // 低畫質的石頭是浮著的一片：底下那一片灰縫多伸一點，牆角才不會看穿。
  const lap = detail === 'low' ? 0.03 : 0;
  kind.push(polygons([[at(x0 - lap, base(x0), -0.03), at(x1 + lap, base(x1), -0.03), at(x1 + lap, top, -0.03), at(x0 - lap, top, -0.03)], ...faces], [mortar, ...tones]));
}
