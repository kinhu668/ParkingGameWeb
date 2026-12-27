// 量販店的側牆（clubSide.ts）：轉角的前兩格跟正面（clubFront.ts）一樣是石塊牆腳與預鑄板；過了那根壁柱，後面兩百多呎是便宜的做法——
// 一片 25 ft、灌好再立起來的混凝土板，油漆刷兩色。上面的波浪板、青綠的腰帶、壓頂整條接過來。
// 都在 onWall 裡做：朝 +Z、牆面是 z = 0、x 往北。單位是英尺。
import { Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { bent } from './alleyKit';
import { tinge } from './backyardHouses';
import { BAND, band, BLOCKWORK, CONCRETE, CREAM, DECK, masonry, pier, siding, slab, TOP } from './clubFront';
import { DOORS, FACE, fixed, flat, grime, ground, NORTH, round, SOUTH, WALK_Y, WALL_X, type SideParts } from './clubSideKit';
import { polygons, shade, type Point } from './partShapes';
import { lettering } from './signLetters';
import { panel, stain, type Opening } from './storefrontKit';
import { pipe } from './tubes';

/** 混凝土板的兩道凹線（下面那道也是兩種漆的分界）、板頂。 */
const LINES = [4.2, 8.65] as const;
const HEAD = 13;
/** 凹線的一半寬、斜邊的寬、多深。 */
const [HALF, SLOPE, DEEP] = [0.08, 0.045, 0.07];
const DOWNSPOUT = 0x8b8578;
/** 轉角到第二根壁柱；壁柱以後板與板之間的縫。 */
const CORNER = { from: -SOUTH - 0.42, pier: -87, wall: -68.4, end: -65.8 } as const;
const JOINTS = [CORNER.end, -41, -16, 9, 34, 59, 84, 109, 134, 159, -NORTH] as const;
/** 有直條紋的那幾片（模板裡墊了條紋的襯）。 */
const FLUTED: ReadonlySet<number> = new Set([0, 3, 5]);
/** 屋頂的水從這幾個地方流下來。 */
const DRAINS = [-65, -16, 34, 134] as const;

type Span = readonly [number, number];

/** 橫切成幾列、直切成幾行的牆面，扣掉門洞。 */
function field([x0, x1]: Span, rows: readonly number[], columns: number, color: number, openings: readonly Opening[]): BufferGeometry {
  const [low, high] = [rows[0] ?? 0, rows[rows.length - 1] ?? 0];
  const cuts = (values: readonly number[], from: number, to: number): number[] => [...new Set(values)].filter((value) => value >= from && value <= to).sort((a, b) => a - b);
  const even = Array.from({ length: columns + 1 }, (_, index) => x0 + ((x1 - x0) * index) / columns);
  const xs = cuts([...even, ...openings.flatMap(([left, right]) => [left, right])], x0, x1);
  const ys = cuts([...rows, ...openings.map(([, , , head]) => head)], low, high);
  const faces: Vector3[][] = [];
  for (const [column, a] of xs.slice(0, -1).entries()) {
    const b = xs[column + 1] ?? a;
    for (const [row, c] of ys.slice(0, -1).entries()) {
      const d = ys[row + 1] ?? c;
      if (!openings.some(([left, right, , head]) => a >= left && b <= right && d <= head)) {
        faces.push([new Vector3(a, c, FACE), new Vector3(b, c, FACE), new Vector3(b, d, FACE), new Vector3(a, d, FACE)]);
      }
    }
  }
  return polygons(faces, color);
}

/** 牆腳：雨水濺上來的泥，有的地方高、有的地方低。 */
const splash = (x: number, y: number): number => {
  const high = 0.8 + 1.1 * (0.5 + 0.5 * Math.sin(x * 0.83) * Math.sin(x * 0.31 + 2));
  return 1 - 0.36 * Math.max(0, 1 - y / high);
};

/** 一道橫的凹線：上下兩個斜邊與凹進去的底。 */
function reveal([x0, x1]: Span, y: number, color: number): BufferGeometry {
  const at = (x: number, up: number, back: number): Vector3 => new Vector3(x, y + up, FACE - back);
  const row = (from: number, to: number, back0: number, back1: number): Vector3[] => [at(x0, from, back0), at(x1, from, back0), at(x1, to, back1), at(x0, to, back1)];
  return polygons([row(-HALF, SLOPE - HALF, 0, DEEP), row(SLOPE - HALF, HALF - SLOPE, DEEP, DEEP), row(HALF - SLOPE, HALF, DEEP, 0)], [color, shade(color, 0.72), color]);
}

/** 兩片板之間的縫：兩邊磨斜，中間一條填縫膠。 */
function panelJoint(x: number, y0: number, y1: number, color: number): BufferGeometry {
  const at = (dx: number, y: number, back: number): Vector3 => new Vector3(x + dx, y, FACE - back);
  const column = (a: number, b: number, back0: number, back1: number): Vector3[] => [at(a, y0, back0), at(b, y0, back1), at(b, y1, back1), at(a, y1, back0)];
  return polygons([column(-0.11, -0.05, 0, 0.08), column(-0.05, 0.05, 0.08, 0.08), column(0.05, 0.11, 0.08, 0)], [color, shade(color, 0.62), color]);
}

/** 直條紋：模板裡墊的襯留下來的一條一條，從凹線一路到板頂；low 的疏一點。 */
function flutes([x0, x1]: Span, y0: number, y1: number, color: number, detail: VehicleDetail): BufferGeometry {
  const count = Math.round((x1 - x0) / (detail === 'low' ? 1.5 : 0.5));
  const pitch = (x1 - x0) / count;
  const out = FACE + 0.085;
  const side = 0.06;
  const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
  const faces = Array.from({ length: count }, (_, index) => {
    const [a, b] = [x0 + index * pitch, x0 + (index + 0.56) * pitch];
    return [
      [at(a + side, y0, out), at(b - side, y0, out), at(b - side, y1, out), at(a + side, y1, out)],
      [at(a, y0, FACE), at(a + side, y0, out), at(a + side, y1, out), at(a, y1, FACE)],
      [at(b - side, y0, out), at(b, y0, FACE), at(b, y1, FACE), at(b - side, y1, out)],
      [at(b, y0, FACE), at(b - side, y0, out), at(a + side, y0, out), at(a, y0, FACE)],
    ];
  }).flat();
  return polygons(faces, color);
}

/** 門洞的側面與上緣：看得到混凝土板有多厚。 */
function jamb([x0, x1, , head]: Opening, color: number): BufferGeometry {
  const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
  const back = -0.5;
  const [low, high] = [shade(BLOCKWORK, 0.9), shade(color, 0.92)];
  return polygons(
    [
      [at(x0, 0, FACE), at(x0, 0, back), at(x0, LINES[0], back), at(x0, LINES[0], FACE)],
      [at(x0, LINES[0], FACE), at(x0, LINES[0], back), at(x0, head, back), at(x0, head, FACE)],
      [at(x1, 0, back), at(x1, 0, FACE), at(x1, LINES[0], FACE), at(x1, LINES[0], back)],
      [at(x1, LINES[0], back), at(x1, LINES[0], FACE), at(x1, head, FACE), at(x1, head, back)],
      [at(x0, head, back), at(x1, head, back), at(x1, head, FACE), at(x0, head, FACE)],
    ],
    [low, high, low, high, high],
  );
}

/** 一片立起來的板：三段漆面、兩道凹線、補過的吊點，有的上段是直條紋。 */
function tiltUp(parts: SideParts, index: number, [x0, x1]: Span, openings: readonly Opening[], detail: VehicleDetail, rng: Rng): void {
  const [tan, brown] = [shade(CONCRETE, 0.95 + 0.09 * rng()), shade(BLOCKWORK, 0.98 + 0.1 * rng())];
  const [a, b] = [x0 + 0.11, x1 - 0.11];
  const near = x0 < 60 && detail === 'high';
  const columns = near ? 5 : 1;
  const [first, second] = LINES;
  parts.stone.push(
    tinge(field([a, b], near ? [0, 0.35, 0.95, 2, first - HALF] : [0, 0.9, first - HALF], columns, brown, openings), splash),
    tinge(field([a, b], [first + HALF, second - HALF], columns, tan, openings), (x) => 1 + 0.025 * Math.sin(x * 0.7)),
    tinge(field([a, b], [second + HALF, HEAD], columns, shade(tan, 1.02), openings), (x, y) => 1 + 0.02 * Math.sin(x * 0.9 + y)),
  );
  for (const [y, color] of [[first, tan], [second, tan]] as const) {
    let from = a;
    for (const [left, right] of openings.filter(([, , , head]) => head > y)) {
      parts.stone.push(reveal([from, left], y, color));
      from = right;
    }
    parts.stone.push(reveal([from, b], y, color));
  }
  if (FLUTED.has(index)) {
    parts.stone.push(flutes([a + 0.45, b - 0.45], second + HALF, HEAD, shade(tan, 0.98), detail));
  }
  parts.stone.push(...openings.map((opening) => jamb(opening, tan)));
  if (!near) {
    return;
  }
  // 吊板子的鐵件拆掉以後補起來的圓疤：上下兩排各四個，漆過還是看得出來。
  for (const y of FLUTED.has(index) ? [2.9, 7.4] : [2.9, 11.2]) {
    for (const share of [0.14, 0.38, 0.62, 0.86]) {
      const x = a + (b - a) * share;
      if (!openings.some(([left, right, , head]) => x > left - 0.8 && x < right + 0.8 && y < head + 0.6)) {
        const color = y < first ? brown : tan;
        parts.stone.push(round(x, y, FACE + 0.05, 0.34, shade(color, 0.93 + 0.03 * rng()), 12));
      }
    }
  }
}

/** 蓋掉塗鴉的漆：滾筒刷的一塊一塊，顏色總是差一點。都在空的牆上，不會蓋到牌子。 */
function paintedOver(parts: SideParts): void {
  const z = FACE + 0.08;
  const [brown, tan] = [shade(BLOCKWORK, 0.9), shade(CONCRETE, 0.9)];
  parts.stone.push(
    flat([[-46.8, 0.9], [-43.1, 0.75], [-42.9, 2.5], [-42.2, 2.55], [-42.3, 4], [-47.4, 4.05], [-47.3, 2.2], [-46.9, 2.1]], z, brown),
    flat([[-47.2, 4.36], [-42.4, 4.4], [-42.5, 5.9], [-43.3, 6], [-43.4, 6.7], [-46.4, 6.6], [-46.5, 5.7], [-47.3, 5.6]], z, tan),
    flat([[-21.4, 4.4], [-18.1, 4.36], [-18.2, 5.6], [-18.9, 5.7], [-19, 6.3], [-20.7, 6.2], [-20.8, 5.4], [-21.5, 5.3]], z, shade(CONCRETE, 1.05)),
    flat([[50.2, 1], [55.6, 1.1], [55.5, 3.2], [54.6, 3.3], [54.5, 3.9], [50.9, 3.8], [50.8, 3], [50.1, 2.9]], z, shade(BLOCKWORK, 1.14)),
  );
}

/**
 * 屋頂的水：女兒牆的出水口、集水斗、從腰帶前面繞下來的落水管；到牆腳接進人行道底下的暗溝，溝上蓋著花紋鐵板，水從路緣的洞流出去。
 * 旁邊高兩吋的是溢流口，平常不出水。
 */
function drain(parts: SideParts, x: number, detail: VehicleDetail): void {
  const [sides, steps] = detail === 'low' ? [5, 1] : [9, 3];
  const [out, near] = [1.05, 0.42];
  const line: readonly Point[] = [[x, 25.3, out], [x, 17.9, out], [x, 17.2, near], [x, 0.7, near]];
  const box = (left: number, bottom: number): BufferGeometry[] => [
    fixed(left, left + 1.1, bottom, bottom + 0.66, 0, 0.22, shade(DOWNSPOUT, 0.86)),
    panel(left + 0.12, left + 0.98, bottom + 0.1, bottom + 0.56, 0.24, 0x14171a),
  ];
  parts.metal.push(
    pipe(bent(line, 0.4, steps), 0.19, DOWNSPOUT, sides),
    fixed(x - 0.62, x + 0.62, 25.3, 26.35, 0.12, 1.36, DOWNSPOUT),
    fixed(x - 0.68, x + 0.68, 26.25, 26.4, 0.1, 1.42, shade(DOWNSPOUT, 1.1)),
    // 生鐵的靴管。
    pipe([[x, 1.5, near], [x, 0, near]], 0.25, 0x4d4944, sides),
    ...box(x - 0.55, DECK + 0.05),
    ...box(x + 2.2, DECK + 0.25),
    ...[3.4, 9.6, 15.4].map((y) => fixed(x - 0.32, x + 0.32, y, y + 0.14, 0.1, near + 0.22, shade(DOWNSPOUT, 0.8))),
  );
  const curb = -WALL_X;
  parts.metal.push(
    ground(x - 0.55, x + 0.55, 0.05, near + 0.3, curb - 0.42, 0x6d6a63),
    panel(x - 0.42, x + 0.42, 0.1 - WALK_Y, 0.31 - WALK_Y, curb + 0.04, 0x17130f),
  );
  if (detail === 'high') {
    for (let z = near + 2.1; z < curb - 1; z += 2.4) {
      parts.metal.push(ground(x - 0.55, x + 0.55, 0.08, z, z + 0.05, 0x3c3a36));
    }
  }
  parts.stains.push(
    stain(x + 2.75, 0.9, DECK + 0.2, 4, 1.9, 0.14, 700 + Math.round(x)),
    stain(x + 2.75, 0.9, BAND.top - 0.1, 4, 4.4, 0.61, 720 + Math.round(x)),
    grime([x - 1.6, x + 1.4], [0.02, 2.6], FACE + 0.1, 0.4, 1.1),
  );
}

/** 一整條的水痕：壓頂、腰帶、泛水條底下，隔一段一片，長短不一。 */
function weathering(parts: SideParts, detail: VehicleDetail, rng: Rng): void {
  const step = detail === 'low' ? 24 : 9;
  for (let x = CORNER.end + 4; x < 70; x += step * (0.7 + 0.6 * rng())) {
    const seed = 800 + Math.round(x);
    parts.stains.push(stain(x, 7, TOP - 0.62, 5, 1.6 + 1.6 * rng(), 0.14, seed), stain(x + 3, 6, HEAD - 0.1, 5, 1.2 + 2.4 * rng(), FACE + 0.1, seed + 100));
    if (detail === 'high') {
      parts.stains.push(stain(x + 1, 6, BAND.orange - 0.02, 4, 1 + 1.4 * rng(), 0.14, seed + 200));
    }
  }
}

/** 整面側牆，與腰帶上的店名。 */
export function sideWall(parts: SideParts, name: string, detail: VehicleDetail): void {
  const rng = createRng(0x51de);
  masonry(parts, [[CORNER.pier, -77.8], [-77.8, CORNER.wall]], 0, detail, rng);
  pier(parts, CORNER.from, CORNER.pier, 0, detail, rng);
  pier(parts, CORNER.wall, CORNER.end, 0, detail, rng);
  siding(parts, CORNER.pier, CORNER.wall, 0, detail);
  siding(parts, CORNER.end, -NORTH, 0, detail);
  band(parts, CORNER.from - 0.18, -NORTH, 0);

  const openings = Object.values(DOORS);
  for (const [index, x0] of JOINTS.slice(0, -1).entries()) {
    const x1 = JOINTS[index + 1] ?? x0;
    tiltUp(parts, index, [x0, x1], openings.filter(([left]) => left > x0 && left < x1), detail, rng);
    parts.stone.push(
      panelJoint(x0, 0, LINES[0], shade(BLOCKWORK, 0.95)),
      panelJoint(x0, LINES[0], HEAD, shade(CONCRETE, 0.95)),
      // 凹線在這裡被縫切斷：後面墊一塊暗的，斜著看才不會從缺口看穿。
      ...LINES.map((y) => panel(x0 - 0.7, x0 + 0.7, y - 0.25, y + 0.25, FACE - 0.1, shade(BLOCKWORK, 0.6))),
    );
  }
  // 最北邊那片板沒有下一道縫，補到轉角。
  parts.stone.push(panel(-NORTH - 0.11, -NORTH, 0, HEAD, FACE, shade(CONCRETE, 0.95)));
  if (detail === 'high') {
    paintedOver(parts);
  }
  // 牆與人行道之間的伸縮縫。
  parts.stone.push(ground(CORNER.end, 76, 0.02, FACE, FACE + 0.07, 0x2f2c28));
  // 最北邊那根在碼頭後面，只有空拍看得到。
  for (const x of detail === 'low' ? DRAINS.slice(0, 3) : DRAINS) {
    drain(parts, x, detail);
  }
  // 換過的一片波浪板：漆比旁邊新。
  parts.trim.push(slab([19.2, 25.1, 13.4, 18.3], 0.16, 0xa39e92, 0.02));
  weathering(parts, detail, rng);
  parts.letters.push(lettering(name, { x: -46, y: 19.98, z: 0.6, height: 3.6, depth: 0.42, color: CREAM }, detail));
}
