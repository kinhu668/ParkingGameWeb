// 3-1 進出兩條車道中間的票亭島：磨掉漆的緣石、票亭、入口的取票機、出口的驗票機、抬起來與放下來的兩根柵欄、防撞柱。
// 島是一塊碰撞（x ±2、z 48…84）：上面的東西不能超出去。票亭裡面自己發光（inside）。
import { CircleGeometry, CylinderGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { EAST, place, turned, WEST, type AlleyParts } from './alleyKit';
import { tinge } from './backyardHouses';
import { grid, hazard, SIDES, underLamps, type Lamps } from './cityGarageKit';
import { glowing, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import { block, lerp, only, polygons, shade, type BoxFace } from './partShapes';
import { AROUND, BLACK, BLUE, BOOTH, ISLAND, YELLOW } from './publicGarageKit';
import { panel, tube, type BuildingBlock, type BuildingOptions } from './storefrontKit';
import { meshOf, pipe } from './tubes';

const TOP_Y = ISLAND.top;
const STEEL = 0xdad8cf;
const FRAME = 0x8f9493;
const DARK = 0x24282a;

// ── 圓角的長方體 ─────────────────────────────────────────────────────────

/** 圓角長方形的一圈點與往外的方向；長邊每隔 spacing 多一點，顏色才能一段深一段淺。 */
function rim({ x0, x1, back, front }: BuildingBlock, radius: number, steps: number, spacing: number): (readonly [x: number, z: number, nx: number, nz: number])[] {
  const corners = [[x1 - radius, front - radius], [x0 + radius, front - radius], [x0 + radius, back + radius], [x1 - radius, back + radius]] as const;
  return corners.flatMap(([cx, cz], corner) => {
    const arc = Array.from({ length: steps + 1 }, (_, step) => {
      const angle = (Math.PI / 2) * (corner + step / steps);
      const [nx, nz] = [Math.cos(angle), Math.sin(angle)];
      return [cx + radius * nx, cz + radius * nz, nx, nz] as const;
    });
    const [from, next] = [arc[steps], corners[(corner + 1) % 4]];
    if (from === undefined || next === undefined) {
      return arc;
    }
    const [x, z, nx, nz] = from;
    const [toX, toZ] = [next[0] + radius * nx, next[1] + radius * nz];
    const cuts = Math.round(Math.hypot(toX - x, toZ - z) / spacing);
    return [...arc, ...Array.from({ length: Math.max(0, cuts - 1) }, (_, cut) => [x + ((toX - x) * (cut + 1)) / cuts, z + ((toZ - z) * (cut + 1)) / cuts, nx, nz] as const)];
  });
}

/**
 * 圓角長方體的外皮：profile 是由下往上、由外往內的 [往內縮多少, 高度]，最後一圈裡面封起來。
 * @param paint 第幾段、第幾點的顏色；不給就是同一個顏色
 */
export function rounded(box: BuildingBlock, radius: number, steps: number, profile: readonly (readonly [inset: number, y: number])[], color: number, paint?: (band: number, x: number, z: number) => number, spacing = 1e3): BufferGeometry[] {
  const outline = rim(box, radius, steps, spacing);
  const at = ([x, z, nx, nz]: readonly [number, number, number, number], [inset, y]: readonly [number, number]): readonly [number, number, number] => [x - nx * inset, y, z - nz * inset];
  const bands = profile.slice(1).map((upper, band) => {
    const lower = profile[band] ?? upper;
    const [run, up] = [upper[0] - lower[0], upper[1] - lower[1]];
    const long = Math.hypot(run, up);
    const positions = outline.flatMap((point) => [...at(point, lower), ...at(point, upper)]);
    const normals = outline.flatMap(([, , nx, nz]) => { const normal = [(nx * up) / long, run / long, (nz * up) / long]; return [...normal, ...normal]; });
    const indices = outline.flatMap((_, index) => {
      const [a, b] = [2 * index, 2 * ((index + 1) % outline.length)];
      return [a, a + 1, b + 1, a, b + 1, b];
    });
    const skin = meshOf(positions, normals, indices, color);
    return paint === undefined ? skin : tinge(skin, (x, _y, z) => paint(band, x, z));
  });
  const last = profile[profile.length - 1] ?? [0, 0];
  const lid = outline.flatMap((point) => at(point, last));
  return [...bands, meshOf(lid, outline.flatMap(() => [0, 1, 0]), outline.slice(2).flatMap((_, index) => [0, index + 2, index + 1]), color)];
}

// ── 島 ───────────────────────────────────────────────────────────────────

function kerb(parts: AlleyParts, low: boolean): void {
  const rng = createRng(0x15);
  const worn = Array.from({ length: 64 }, () => rng());
  /** 漆掉了幾成：一段一段不一樣，兩頭被車輪輾得最兇。 */
  const bare = (x: number, z: number, band: number): number => {
    const noise = worn[Math.abs(Math.round(z * 1.3 + x * 7 + band * 11)) % 64] ?? 0.5;
    return Math.min(1, noise ** 2.2 * 0.85 + (z > 82.6 || z < 49.4 ? 0.3 : 0));
  };
  const outline = low ? ([[0, 0], [0, 0.4], [0.12, TOP_Y], [0.5, TOP_Y]] as const) : ([[0, 0], [0, 0.4], [0.05, 0.475], [0.12, TOP_Y], [0.5, TOP_Y]] as const);
  const bands = rounded(ISLAND, 0.7, low ? 3 : 7, outline, 0xffffff, undefined, low ? 5 : 1.7);
  // 黃漆磨到露出水泥；底下一截是輪胎擦上去的黑。
  const paint = (band: number) => (x: number, y: number, z: number): Rgb => {
    const gone = bare(x, z, band);
    const dark = y < 0.05 ? 0.42 : 1 - 0.25 * gone;
    return [dark * lerp(0.6, 0.42, gone), dark * lerp(0.355, 0.39, gone), dark * lerp(0.014, 0.34, gone)];
  };
  parts.stone.push(...bands.map((skin, band) => tinge(skin, band < outline.length - 1 ? paint(band) : () => [0.4, 0.38, 0.335])));
}

/** 防撞的鋼管柱：黃漆、圓頂、兩圈反光、腳邊一圈剝掉的漆。 */
function bollard(parts: AlleyParts, x: number, z: number, low: boolean): void {
  const sides = low ? 6 : 14;
  parts.trim.push(
    turned(low ? [[0.27, 0], [0.27, 3.05], [0.19, 3.2], [0.001, 3.27]] : [[0.27, 0], [0.27, 3.05], [0.24, 3.16], [0.14, 3.24], [0.001, 3.27]], x, TOP_Y, z, YELLOW, sides),
    ...(low ? [] : [tube(0.284, 0.284, 0.16, x, TOP_Y, z, 0x5d5a52, sides)]),
    ...[2.25, 2.68].map((y) => tube(0.284, 0.284, 0.2, x, TOP_Y + y, z, 0xe9e7df, sides)),
  );
}

// ── 票亭 ─────────────────────────────────────────────────────────────────

const [SILL, HEAD] = [3.72, 7.25];

function booth(parts: AlleyParts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const { x0, x1, back, front, top } = BOOTH;
  const ring = (y0: number, y1: number, out: number, color: number, ...more: readonly BoxFace[]): BufferGeometry => only(block(x0 - out, x1 + out, y0, y1, back - out, front + out, color), ...AROUND, ...more);
  // 踢腳、烤漆鋼板、跟牆上同一個高度的藍線、窗台、窗楣。
  parts.trim.push(ring(TOP_Y, TOP_Y + 0.22, -0.05, DARK), ring(TOP_Y + 0.22, SILL - 0.08, 0, STEEL), ring(3.2, 3.6, 0.008, BLUE), ring(HEAD, top - 0.62, 0, STEEL));
  parts.steel.push(ring(SILL - 0.08, SILL, 0.05, 0xb5b7b4, 'up', 'down'));
  // 屋頂：圓角的藍色封板，滴水線縮進去。
  parts.trim.push(
    ...rounded({ x0: -1.94, x1: 1.94, back: back - 0.34, front: front + 0.34, top }, 0.4, low ? 2 : 6, low ? [[0, top - 0.64], [0, top - 0.08], [0.12, top]] : [[0.1, top - 0.68], [0, top - 0.6], [0, top - 0.12], [0.06, top - 0.04], [0.16, top]], BLUE),
    only(block(-1.85, 1.85, top - 0.7, top - 0.66, back - 0.25, front + 0.25, 0xc9c7bd), 'down'),
  );
  // 鋼板的折縫與鉚釘線。
  if (!low) {
    for (const z of [back + 3, back + 6]) {
      parts.trim.push(...[x0 - 0.006, x1].map((x) => only(block(x, x + 0.006, TOP_Y + 0.26, 3.2, z - 0.012, z + 0.012, 0x6d706d), 'left', 'right')));
    }
  }
  // 窗框：四個角柱、長邊各兩根窗梃。
  const posts = [back, back + 3, back + 6, front];
  for (const x of [x0, x1]) {
    for (const [index, z] of posts.entries()) {
      const [half, end] = [index % 3 === 0 ? 0.11 : 0.055, index === 0 ? 0.11 : index === 3 ? -0.11 : 0];
      parts.metal.push(only(block(x < 0 ? x : x - 0.14, x < 0 ? x + 0.14 : x, SILL, HEAD, z + end - half, z + end + half, FRAME), ...AROUND));
    }
  }
  // 玻璃：兩頭各一片；長邊各三片，入口那邊中間的一片推開著，收錢的窗口。
  const side = (x: number, z0: number, z1: number): BufferGeometry => {
    const way = Math.sign(x);
    return grid(way > 0 ? [x, SILL, z1] : [x, SILL, z0], [0, 0, way > 0 ? z0 - z1 : z1 - z0], [0, HEAD - SILL, 0], 1, 1, 0xffffff);
  };
  parts.glass.push(
    panel(x0 + 0.14, x1 - 0.14, SILL, HEAD, front - 0.07, 0xffffff),
    grid([x1 - 0.14, SILL, back + 0.07], [0.28 - 2 * x1, 0, 0], [0, HEAD - SILL, 0], 1, 1, 0xffffff),
    side(x1 - 0.06, back + 0.2, back + 3), side(x1 - 0.11, back + 0.7, back + 3.5), side(x1 - 0.06, back + 6, front - 0.2),
    side(x0 + 0.06, back + 0.2, back + 3), side(x0 + 0.06, back + 3, back + 6), side(x0 + 0.06, back + 6, front - 0.2),
  );
  parts.metal.push(...[SILL, HEAD - 0.12].flatMap((y) => [x0, x1 - 0.12].map((x) => only(block(x, x + 0.12, y, y + 0.12, back + 0.2, front - 0.2, FRAME), 'left', 'right', 'up', 'down'))));
  parts.metal.push(only(block(x1 - 0.13, x1 - 0.09, SILL, HEAD, back + 3.44, back + 3.54, 0xb9bcba), ...AROUND), only(block(x1 - 0.02, x1 + 0.28, SILL - 0.03, SILL + 0.03, back + 3.3, back + 5.8, 0xc2c4c1), ...AROUND, 'up', 'down'));
  // 北端窗下的窗型冷氣：機身、百葉。
  const [acLeft, acRight, acBack] = [-0.95, 0.75, back - 0.62];
  parts.metal.push(only(block(acLeft, acRight, 1.5, 2.75, acBack, back, 0xc9c8c0), ...AROUND, 'up', 'down'));
  for (let slat = 0; slat < (low ? 3 : 8); slat += 1) {
    const [pitch, y] = [low ? 0.34 : 0.13, 1.6];
    parts.metal.push(only(block(acLeft + 0.1, acRight - 0.1, y + slat * pitch, y + slat * pitch + pitch * 0.45, acBack - 0.02, acBack, 0x55585a), 'back', 'up', 'down'));
  }
  boothInside(parts, options);
}

/** 票亭裡面：從四面的窗戶都看得到，所以每一樣都是整塊的。 */
function boothInside(parts: AlleyParts, { detail, lampsLit }: BuildingOptions): void {
  const low = detail === 'low';
  const { x0, x1, back, front } = BOOTH;
  const [counter, floor] = [3.45, TOP_Y + 0.2];
  const warm: Lamps = { at: [[0, HEAD - 0.25, 73], [0, HEAD - 0.25, 76.4], [0.85, 4.7, 76.9]], power: lampsLit ? 5 : 0, fill: lampsLit ? 0.2 : 0.12, tint: [1.12, 0.93, 0.68] };
  const [left, right, north, south] = [x0 + 0.13, x1 - 0.13, back + 0.13, front - 0.13];
  const wood = 0x84674a;
  const rng = createRng(0xb0);
  const things = [
    // 牆的裡面、地板、天花板。
    grid([left, floor, south], [0, 0, north - south], [0, SILL - floor, 0], 3, 2, 0xb8b3a5),
    grid([right, floor, north], [0, 0, south - north], [0, SILL - floor, 0], 3, 2, 0xb8b3a5),
    grid([left, floor, north], [right - left, 0, 0], [0, SILL - floor, 0], 2, 2, 0xb8b3a5),
    grid([right, floor, south], [left - right, 0, 0], [0, SILL - floor, 0], 2, 2, 0xb8b3a5),
    grid([left, floor, south], [right - left, 0, 0], [0, 0, north - south], 2, 3, 0x57534c),
    grid([left, HEAD - 0.02, north], [right - left, 0, 0], [0, 0, south - north], 2, 6, 0xdcd8cc),
    // L 形的檯面。
    block(right - 0.95, right, counter - 0.12, counter, back + 1.4, south, wood),
    block(left, right - 0.95, counter - 0.12, counter, front - 1.35, south, wood),
    block(right - 0.9, right - 0.84, floor, counter - 0.12, back + 1.5, back + 1.6, 0x4e4a43),
    // 收銀機：抽屜、機身、斜的鍵盤、朝車道的小螢幕。
    block(0.62, 1.3, counter, counter + 0.32, 74.2, 75.5, 0x2c2f31),
    block(0.7, 1.24, counter + 0.32, counter + 0.62, 74.4, 75.3, 0x3a3e40),
    block(1.16, 1.22, counter + 0.62, counter + 1.2, 74.5, 75.2, 0x1e2123),
    // 監視畫面的螢幕：背對街。
    block(-0.75, 0.55, counter + 0.32, counter + 1.22, 78.42, 78.52, 0x1c1f21),
    block(-0.2, 0, counter, counter + 0.4, 78.44, 78.54, 0x1c1f21),
    block(-0.4, 0.2, counter, counter + 0.04, 78.25, 78.6, 0x1c1f21),
    // 高腳椅：中柱、五爪、椅面與椅背，背上披著外套。
    tinted(new CylinderGeometry(0.06, 0.06, 1.7, 5, 1, true).translate(-0.25, floor + 0.95, 75.4), 0x6a6e70),
    ...(low ? [] : [tinted(new CylinderGeometry(0.62, 0.7, 0.1, 10).translate(-0.25, floor + 0.1, 75.4), 0x33373a)]),
    tinted(new CylinderGeometry(0.68, 0.62, 0.22, low ? 7 : 14).translate(-0.25, floor + 1.9, 75.4), 0x23272b),
    block(-0.95, -0.83, floor + 2.3, floor + 3.7, 74.8, 76, 0x23272b),
    block(-1.02, -0.78, floor + 2.75, floor + 3.8, 74.72, 76.08, 0x39506a),
    // 桌燈的燈罩、掛在窗梃上的夾板。
    tinted(new CylinderGeometry(0.07, 0.24, 0.24, low ? 6 : 14, 1, true).translate(0.86, counter + 1.3, 76.9), 0x2e5b49),
    block(right - 0.03, right, 5.2, 6.05, 78.05, 78.65, 0xe8e2cf),
  ];
  if (!low) {
    things.push(
      // 桌燈的底座與臂、保溫瓶、紙杯、一疊票根、電話、鑰匙板。
      tinted(new CylinderGeometry(0.2, 0.22, 0.05, 10).translate(1.1, counter + 0.03, 77.3), DARK),
      pipe([[1.1, counter, 77.3], [1.15, counter + 1.1, 77.5], [0.92, counter + 1.36, 77]], 0.03, DARK, 5, 'open'),
      tinted(new CylinderGeometry(0.12, 0.13, 0.75, 10).translate(0.95, counter + 0.38, 72.3), 0x3f6f5b),
      tinted(new CylinderGeometry(0.13, 0.1, 0.32, 10).translate(0.8, counter + 0.16, 73.4), 0xe6e1d4),
      ...[0, 1, 2].map((sheet) => block(-1.2 + 0.06 * rng(), -0.75 + 0.06 * rng(), counter + 0.03 * sheet, counter + 0.03 * sheet + 0.025, 77.9 + 0.1 * rng(), 78.5, [0xefeadb, 0xe6d38a, 0xe9e4d6][sheet] ?? 0xefeadb)),
      block(0.9, 1.35, counter, counter + 0.16, 71.8, 72, 0xd8d3c4),
      block(left, left + 0.05, 4.2, 5.4, 72.4, 73.6, 0x7a5c3e),
      ...Array.from({ length: 12 }, (_, key) => only(block(left + 0.05, left + 0.075, 4.95 - 0.5 * Math.floor(key / 6), 5.17 - 0.5 * Math.floor(key / 6), 72.52 + 0.18 * (key % 6), 72.58 + 0.18 * (key % 6), [0xc9a94c, 0xbfc3c4, 0xa33a2c][key % 3] ?? 0xc9a94c), 'right')),
    );
  }
  const lit = (on: Rgb): Rgb => (lampsLit ? on : [on[0] * 0.15, on[1] * 0.15, on[2] * 0.15]);
  parts.inside.push(
    ...things.map((piece) => underLamps(piece, warm)),
    // 天花板的兩片燈、桌燈的燈泡、螢幕。
    ...[73, 76.4].map((z) => glowing(only(block(-0.5, 0.5, HEAD - 0.1, HEAD - 0.05, z - 0.75, z + 0.75, 0), 'down', ...AROUND), lit([1.9, 1.62, 1.12]))),
    glowing(tinted(new CircleGeometry(0.2, low ? 6 : 14).rotateX(Math.PI / 2).translate(0.86, counter + 1.2, 76.9), 0), lit([3.4, 2.5, 1.2])),
    glowing(grid([0.5, counter + 0.38, 78.41], [-1.2, 0, 0], [0, 0.78, 0], 1, 1, 0), lit([0.24, 0.36, 0.46])),
    ...(low ? [] : [[-0.62, 0.42], [-0.05, 0.42], [-0.62, 0.82], [-0.05, 0.82]].map(([x = 0, y = 0], index) => glowing(grid([x + 0.52, counter + y, 78.4], [-0.5, 0, 0], [0, 0.32, 0], 1, 1, 0), lit([0.3 + 0.1 * (index % 2), 0.4 + 0.06 * index, 0.42])))),
    glowing(grid([1.23, counter + 0.72, 75.1], [0, 0, -0.5], [0, 0.4, 0], 1, 1, 0), lit([0.2, 1.1, 0.5])),
  );
}

// ── 機器與柵欄 ───────────────────────────────────────────────────────────

/** 一台機器的樣子；照朝 +Z 做：正面在 z = 0、往後 0.85 ft。 */
function machine(parts: AlleyParts, pays: boolean, { detail, lampsLit }: BuildingOptions): void {
  const low = detail === 'low';
  const lit = (piece: BufferGeometry, on: Rgb): BufferGeometry => glowing(piece, lampsLit ? on : [on[0] * 0.12, on[1] * 0.12, on[2] * 0.12]);
  const [half, deep] = [0.78, 0.83];
  const shell = (y0: number, y1: number, wide: number, z0: number, z1: number, color: number): BufferGeometry => only(block(-wide, wide, TOP_Y + y0, TOP_Y + y1, z0, z1, color), ...AROUND, 'up');
  // 底座、腳、機身、往前斜的面板與遮陽的帽簷。
  parts.trim.push(shell(0, 0.08, half, -deep, 0, 0x5d5a52), shell(0.08, 2.35, half - 0.14, 0.1 - deep, -0.1, BLUE), shell(2.35, 4.1, half, -deep, -0.06, STEEL));
  parts.trim.push(
    polygons(
      [
        [new Vector3(-half, TOP_Y + 4.1, -0.06), new Vector3(half, TOP_Y + 4.1, -0.06), new Vector3(half, TOP_Y + 4.32, 0), new Vector3(-half, TOP_Y + 4.32, 0)],
        [new Vector3(-half, TOP_Y + 4.32, 0), new Vector3(half, TOP_Y + 4.32, 0), new Vector3(half, TOP_Y + 4.32, -deep), new Vector3(-half, TOP_Y + 4.32, -deep)],
        ...[-1, 1].map((side) => [new Vector3(side * half, TOP_Y + 4.1, -deep), new Vector3(side * half, TOP_Y + 4.1, -0.06), new Vector3(side * half, TOP_Y + 4.32, 0), new Vector3(side * half, TOP_Y + 4.32, -deep)]),
        [new Vector3(-half, TOP_Y + 4.1, -deep), new Vector3(half, TOP_Y + 4.1, -deep), new Vector3(half, TOP_Y + 4.32, -deep), new Vector3(-half, TOP_Y + 4.32, -deep)],
      ],
      BLUE,
      new Vector3(0, TOP_Y + 4.2, -deep / 2),
    ),
  );
  const face = -0.05;
  const plate = (x0: number, x1: number, y0: number, y1: number, out: number, color: number): BufferGeometry => panel(x0, x1, TOP_Y + y0, TOP_Y + y1, face + out, color);
  parts.steel.push(plate(-0.66, 0.66, 2.45, 4.02, 0, 0x9da1a2));
  parts.trim.push(plate(-0.5, 0.5, 3.3, 3.95, 0.008, 0x0c0e10));
  parts.inside.push(
    lit(plate(-0.44, 0.44, 3.36, 3.89, 0.016, 0), pays ? [0.1, 0.3, 0.52] : [0.06, 0.36, 0.3]),
    lit(plate(-0.36, 0.2, 3.7, 3.78, 0.022, 0), [1.1, 1.25, 1.3]),
    lit(plate(-0.36, 0.34, 3.54, 3.59, 0.022, 0), [0.6, 0.75, 0.8]),
    lit(plate(-0.36, 0.06, 3.43, 3.48, 0.022, 0), [0.6, 0.75, 0.8]),
    // 票口一圈會亮的框。
    lit(plate(0.02, 0.52, 2.62, 2.7, 0.01, 0), [1.7, 1.15, 0.25]),
  );
  parts.trim.push(plate(0.05, 0.49, 2.64, 2.68, 0.02, 0x050606), plate(-0.54, -0.24, 2.56, 3.14, 0.008, 0x1d2022));
  // 大顆的按鈕（取票）或信用卡與紙鈔口（付錢）。
  const button = tinted(new CircleGeometry(0.13, low ? 11 : 16).translate(0.27, TOP_Y + 2.96, face + 0.045), 0);
  parts.inside.push(lit(button, pays ? [1.5, 0.12, 0.08] : [0.12, 1.5, 0.4]));
  if (!low) {
    for (let hole = 0; hole < 15; hole += 1) {
      const [x, y] = [-0.49 + 0.05 * (hole % 5), 2.98 + 0.05 * Math.floor(hole / 5)];
      parts.trim.push(plate(x, x + 0.025, y, y + 0.025, 0.012, 0x050606));
    }
    parts.trim.push(plate(-0.5, -0.28, 2.6, 2.86, 0.012, 0x3f4547), plate(-0.47, -0.31, 2.72, 2.74, 0.016, 0x050606));
    // 腳上的一塊白圈：靠這邊停。
    parts.trim.push(tinted(new CircleGeometry(0.32, 20).translate(0, TOP_Y + 1.6, -0.08), 0xe9e7df), tinted(new CircleGeometry(0.25, 20).translate(0, TOP_Y + 1.6, -0.06), BLUE));
  }
}

/** 柵欄的機箱：圓角、斜頂蓋、檢修門。桿子掛在它旁邊的軸上。 */
function gateBox(parts: AlleyParts, x: number, z: number, low: boolean): void {
  const box: BuildingBlock = { x0: x - 0.34, x1: x + 0.34, back: z - 0.55, front: z + 0.55, top: 0 };
  parts.trim.push(
    ...rounded(box, 0.12, low ? 1 : 4, [[0, TOP_Y + 0.08], [0, TOP_Y + 3.35]], YELLOW),
    ...rounded({ ...box, x0: box.x0 - 0.03, x1: box.x1 + 0.03, back: box.back - 0.03, front: box.front + 0.03 }, 0.14, low ? 1 : 4, [[0, TOP_Y + 3.35], [0, TOP_Y + 3.46], [0.09, TOP_Y + 3.56]], DARK),
    only(block(x - 0.42, x + 0.42, TOP_Y, TOP_Y + 0.08, z - 0.63, z + 0.63, 0x5d5a52), ...AROUND, 'up'),
  );
  const out = Math.sign(x);
  const door = out > 0 ? EAST : WEST;
  place(parts, door, x + out * 0.352, z, (side) => {
    side.trim.push(panel(-0.38, 0.38, TOP_Y + 0.4, TOP_Y + 2.7, 0, shade(YELLOW, 0.92)), hazard([-0.38, 0.38, TOP_Y + 0.42, TOP_Y + 1.02], 0.008, 0.42));
    side.steel.push(panel(0.24, 0.31, TOP_Y + 1.6, TOP_Y + 1.78, 0.012, 0xb9bcba));
  });
}

/** 柵欄的桿子：鋁擠型包著泡棉，一段紅一段白；從 from 往 way 伸出去 length。 */
function arm(parts: AlleyParts, from: Vector3, way: Vector3, across: Vector3, length: number, options: BuildingOptions): void {
  const [half, thick, count] = [0.19, 0.12, options.detail === 'low' ? 6 : 10];
  const out = way.clone().cross(across);
  const at = (t: number, u: number, v: number): Vector3 => from.clone().addScaledVector(way, t).addScaledVector(across, u).addScaledVector(out, v);
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  // 斷面切掉四個角。
  const section = options.detail === 'low'
    ? ([[-half, -thick], [half, -thick], [half, thick], [-half, thick]] as const)
    : ([[-half, -0.07], [-0.13, -thick], [0.13, -thick], [half, -0.07], [half, 0.07], [0.13, thick], [-0.13, thick], [-half, 0.07]] as const);
  for (let piece = 0; piece < count; piece += 1) {
    const [a, b] = [(length * piece) / count, (length * (piece + 1)) / count];
    for (const [index, [u, v]] of section.entries()) {
      const [nextU, nextV] = section[(index + 1) % section.length] ?? [u, v];
      faces.push([at(a, u, v), at(b, u, v), at(b, nextU, nextV), at(a, nextU, nextV)]);
      colors.push(piece % 2 === 0 ? 0xb3231c : 0xe9e7df);
    }
  }
  faces.push(section.map(([u, v]) => at(length, u, v)));
  colors.push(BLACK);
  parts.trim.push(polygons(faces, colors, at(length / 2, 0, 0)));
  // 每一段接縫上一顆小紅燈，兩面都看得到。
  for (let piece = 1; piece < count; piece += options.detail === 'low' ? 3 : 2) {
    for (const side of [-1, 1]) {
      const middle = at((length * piece) / count, 0, side * (thick + 0.012));
      const dot = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a = 0, b = 0]) => middle.clone().addScaledVector(way, 0.05 * a).addScaledVector(across, 0.05 * b));
      parts.inside.push(glowing(polygons([dot], 0xffffff, at((length * piece) / count, 0, 0)), options.lampsLit ? [1.4, 0.04, 0.02] : [0.2, 0.02, 0.02]));
    }
  }
}

/** 一根柵欄：機箱、從機箱側面伸出來的軸、桿子與另一頭的配重。side 是機箱在桿子的北邊（−1）還是南邊。 */
function gate(parts: AlleyParts, [x, z]: readonly [number, number], side: 1 | -1, way: Vector3, across: Vector3, length: number, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const pivot = new Vector3(x, 3.2, z);
  gateBox(parts, x, z + side * 0.78, low);
  parts.metal.push(tinted(new CylinderGeometry(0.2, 0.2, 0.42, low ? 7 : 16).rotateX(Math.PI / 2).translate(x, pivot.y, z + side * 0.03), 0x4a4f51));
  arm(parts, pivot.clone().addScaledVector(way, 0.16), way, across, length, options);
  const [from, to] = [pivot.clone(), pivot.clone().addScaledVector(way, -0.72)];
  const [halfX, halfY] = [Math.abs(across.x) * 0.2, Math.abs(across.y) * 0.2];
  parts.metal.push(only(block(Math.min(from.x, to.x) - halfX, Math.max(from.x, to.x) + halfX, Math.min(from.y, to.y) - halfY, Math.max(from.y, to.y) + halfY, z - 0.13, z + 0.13, 0x3b4042), ...SIDES, 'back'));
}

export function ticketIsland(parts: AlleyParts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  kerb(parts, low);
  booth(parts, options);
  for (const [x, z] of low ? ([[1.35, 80.4], [-1.35, 80.4]] as const) : ([[1.35, 80.4], [-1.35, 80.4], [1.35, 68.4], [-1.35, 68.4]] as const)) {
    bollard(parts, x, z, low);
  }
  // 島頭：黃黑斜紋的警告牌。開進來的車從右邊過，斜紋往右下。
  parts.metal.push(tube(0.07, 0.07, 4.5, 0, TOP_Y, 82.9, 0x8d9294, low ? 5 : 8));
  parts.trim.push(only(block(-0.5, 0.5, 2.2, 5.05, 82.98, 83.02, 0x6d706d), ...AROUND, 'up'), hazard([-0.48, 0.48, 2.22, 5.03], 83.03, 0.72, -1), only(block(-0.5, 0.5, 2.2, 5.05, 82.95, 82.98, 0x8d9294), 'back'));
  // 取票機朝入口車道；驗票機在出口的桿子前面，開出去的人先付錢桿子才抬。
  place(parts, EAST, 1.95, 61.8, (side) => { machine(side, false, options); });
  place(parts, WEST, -1.95, 50.6, (side) => { machine(side, true, options); });
  // 入口的桿子抬著、出口的放下來。
  const [up, west, east] = [new Vector3(0, 1, 0), new Vector3(-1, 0, 0), new Vector3(1, 0, 0)];
  gate(parts, [1.5, 55.25], 1, up, east, 9.4, options);
  gate(parts, [-1.5, 54.25], -1, west, up, 9.84, options);
  // 桿子中間的圓牌：紅底一道白，不准進。
  for (const side of [-1, 1]) {
    const z = 54.25 + side * 0.15;
    parts.trim.push(tinted(new CircleGeometry(0.62, low ? 20 : 28).rotateY(side > 0 ? 0 : Math.PI).translate(-6.7, 3.2, z), 0xb3231c), only(block(-7.12, -6.28, 3.1, 3.3, Math.min(z, z + side * 0.025), Math.max(z, z + side * 0.025), 0xe9e7df), side > 0 ? 'front' : 'back'));
  }
}
