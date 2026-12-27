// 2-5 北側擋土牆上的七棟木屋（1900 年代的加州山坡），與兩頭遠處簡單的幾棟。擺在哪裡、階梯與車庫在 rainHomes.ts、rainWalls.ts。
// 每一棟的本地座標：x 從西邊的地界往東、z = 0 是房子的前緣、y = 0 是一樓的地板；單位是英尺。
import { Color, Vector3, type BufferGeometry } from 'three';
import { WEST, turned } from './alleyKit';
import { hipRoof } from './alleyNeighbours';
import { shingles, tinge, type Lamp, type Slope } from './backyardHouses';
import { plain, type Rgb } from './interiorKit';
import { bracket, circle } from './northKit';
import { bar, block, lerp, only, polygons, shade, type Point } from './partShapes';
import { quad, spread, type Spot } from './plazaStores';
import {
  addWindow,
  along,
  at,
  BLUESTONE,
  chimney,
  clad,
  drainPipe,
  edges,
  facade,
  FIELDSTONE,
  frontDoor,
  grid,
  profileRoof,
  put,
  railing,
  rubble,
  under,
  wallLamp,
  warmed,
  type Face,
  type Look,
  type Pool,
  type RainParts,
  type Rubble,
  type Skin,
  type Trim,
  type WindowPlan,
} from './rainKit';
import { electricalBox, panel, stain, tube } from './storefrontKit';
import { meshOf } from './tubes';

/** 一棟房子的基地。 */
export interface Site {
  /** 屋前的土在本地 x 那裡多高（一樓的地板是 0，都在土的上面）。 */
  readonly ground: (x: number) => number;
  /** 車庫的屋頂（那一戶的平台）多高；沒有車庫就是 -Infinity。 */
  readonly terrace: number;
  /** 從街上上來的樓梯，最上面一階停在本地的哪個 z；沒有樓梯的房子用不到。 */
  readonly landing: number;
}

const linear = (hex: number): Rgb => {
  const { r, g, b } = new Color(hex);
  return [r, g, b];
};

// ── 每一棟都有的 ─────────────────────────────────────────────────────────

/** 一樓地板以下露出來的磚砌基礎：沿著平面圖（從外面看由左到右），下緣跟著斜坡埋進土裡。 */
function brickBase(parts: RainParts, path: readonly Spot[], ground: Site['ground'], top: number, color: number): void {
  const faces = edges(path).map(([[ax, az], [bx, bz]]) => [at(ax, ground(ax) - 0.4, az), at(bx, ground(bx) - 0.4, bz), at(bx, top, bz), at(ax, top, az)]);
  parts.brick.push(tinge(polygons(faces, color), (x, y) => (y < ground(x) + 0.1 ? 0.62 : 1)));
}

/** 基礎用的，澆出來的仿石塊。 */
const CAST_BLOCK: Rubble = { palette: [0x77736a, 0x6d6a63, 0x807b70], mortar: 0x4a4842, size: [1.35, 0.66], relief: 0.07 };

/** 石砌的基礎：只有靠街的這一段一塊一塊做，往後面看不到的是一片平的。 */
function stoneBase(parts: RainParts, path: readonly Spot[], ground: Site['ground'], top: number, style: Rubble, look: Look): void {
  for (const [[ax, az], [bx, bz]] of edges(path)) {
    along(parts, [ax, az], [bx, bz], (side, length) => {
      const base = (x: number): number => ground(lerp(ax, bx, x / length)) - 0.4;
      const near = az < NEAR_FT ? Math.min(length, NEAR_FT - az) : 0;
      if (near > 0) {
        side.rock.push(polygons([[at(0, base(0), 0), at(near, base(near), 0), at(near, top, 0), at(0, top, 0)]], style.palette[0] ?? style.mortar));
      }
      if (bz > NEAR_FT && near < length) {
        rubble(side.rock, [near, length], top, base, style, look);
      }
    });
  }
}

/** 整面寬的門廊底下的基礎：階梯的開口是 x 8 到 14；門廊地板有封邊，基礎停在它的下面，後面的基礎頂到牆。 */
function porchBase(build: (path: readonly Spot[], top: number) => void, [x0, x1]: Spot, wall: number): void {
  build([[x0, -38], [x0, wall]], 0);
  build([[x0, wall], [x0, -0.1], [8, -0.1]], -0.6);
  build([[14, -0.1], [x1, -0.1], [x1, wall]], -0.6);
  build([[x1, wall], [x1, -38]], 0);
}

/** 房子的側面只有靠街的這一段（本地 z 大於它）看得清楚。 */
const NEAR_FT = -15;

/** 朝西的側牆：從 back 到 front；窗的 x 從 NEAR_FT 算起。 */
function flank(parts: RainParts, x: number, back: number, front: number, face: Face, look: Look): void {
  const { y, skin, trim } = face;
  facade(parts, [x, back], [x, NEAR_FT], { y, skin, trim }, { ...look, detail: 'low' });
  facade(parts, [x, NEAR_FT], [x, front], { ...face, corners: 'right' }, look);
}

/** 門廊的地板：幾塊矩形的木板，正面是凸出來的板頭與底下的封邊（edge）。燈照得到的地方比較亮。 */
function deck(parts: RainParts, rects: readonly (readonly [x0: number, x1: number, z0: number, z1: number])[], color: number, edge: number, pools: readonly Pool[], { detail }: Look): void {
  const tone = linear(color);
  for (const [left, right, z0, z1] of rects) {
    // 比底下的基礎寬一點點，兩片才不會互相閃。
    const [x0, x1] = [left - 0.02, right + 0.02];
    const cells: Spot = detail === 'low' ? [2, 2] : [Math.ceil((x1 - x0) / 1.6), Math.ceil((z1 - z0) / 1.6)];
    parts.trim.push(
      warmed(grid([at(x0, 0, z1), at(x1, 0, z1), at(x1, 0, z0), at(x0, 0, z0)], cells, () => tone), pools),
      only(block(x0, x1, -0.7, 0, z0, z1, z1 < -0.5 ? shade(color, 0.8) : shade(edge, 0.86)), 'front', 'left', 'right'),
    );
    if (detail === 'high') {
      parts.trim.push(only(block(x0, x1, -0.13, 0.005, z1 - 0.1, z1 + 0.12, shade(color, 0.9)), 'front', 'up', 'down', 'left', 'right'));
    }
  }
}

/** 門廊的天花板：朝下的一片，被燈照亮。 */
function ceiling(parts: RainParts, [x0, x1]: Spot, [z0, z1]: Spot, y: number, color: number, pools: readonly Pool[], { detail }: Look): void {
  const tone = linear(color);
  const cells: Spot = detail === 'low' ? [4, 2] : [Math.ceil((x1 - x0) / 1.4), Math.ceil((z1 - z0) / 1.4)];
  parts.trim.push(warmed(grid([at(x0, y, z0), at(x1, y, z0), at(x1, y, z1), at(x0, y, z1)], cells, () => tone), pools));
}

/** 四面都看得到的方料：柱子、壓頂。 */
const post = (...box: Parameters<typeof block>): BufferGeometry => only(block(...box), 'front', 'left', 'right', 'back');
const beam = (...box: Parameters<typeof block>): BufferGeometry => only(block(...box), 'front', 'left', 'right', 'back', 'up', 'down');

/** 平面圖上圍著 (cx, cz) 的正八角形的第 index 個角；角度由 +X 往 +Z 轉。 */
const octagon = (cx: number, cz: number, radius: number, index: number): Spot => {
  const angle = Math.PI / 8 + (index * Math.PI) / 4;
  return [cx + radius * Math.cos(angle), cz + radius * Math.sin(angle)];
};

/** 方柱：柱腳、柱身、柱頭；half 是柱身的半寬。 */
function boxedPost(parts: RainParts, x: number, z: number, [y0, y1]: Spot, half: number, color: number): void {
  parts.trim.push(
    post(x - half, x + half, y0, y1, z - half, z + half, color),
    beam(x - half - 0.12, x + half + 0.12, y0, y0 + 0.4, z - half - 0.12, z + half + 0.12, color),
    beam(x - half - 0.12, x + half + 0.12, y1 - 0.45, y1, z - half - 0.12, z + half + 0.12, color),
  );
}

/** 掛著的門廊燈與它照亮的範圍（給 deck、ceiling、facade）。 */
const poolsAt = (x: number, y: number, z: number, lampsLit: boolean, strength = 2.6): { pools: Pool[]; lamps: Lamp[] } =>
  lampsLit ? { pools: [[x, y, z + 0.8, 4.2, strength]], lamps: [[x, y, 3.4, strength]] } : { pools: [], lamps: [] };

/** 垂直的雨水管：牆角的一根，附兩個固定環，牆上一道水痕。 */
function cornerPipe(parts: RainParts, eave: Point, wallAt: Spot, bottom: number, color: number, { detail, rng }: Look): void {
  drainPipe(parts, eave, wallAt, bottom, color);
  const [x, z] = wallAt;
  if (detail === 'high') {
    for (const t of [0.12, 0.45, 0.8]) {
      const y = lerp(bottom, eave[1] - 1.5, t);
      parts.metal.push(beam(x - 0.18, x + 0.18, y, y + 0.12, z - 0.18, z + 0.18, shade(color, 0.8)));
    }
    parts.stains.push(stain(x, 1.1, eave[1] - 1.6, 4, 7, z + 0.02, Math.round(1e5 * rng())));
  }
}

/** 山牆下的斜撐：貼著牆的直料、水平的樑頭、中間的斜料。 */
function kneeBrace(parts: RainParts, x: number, y: number, wall: number, out: number, color: number): void {
  const round = ['left', 'right', 'up', 'down'] as const;
  parts.trim.push(
    only(bar([x, y - 0.25, wall], [x, y - 0.25, wall + out], 0.5, color), ...round, 'front'),
    only(bar([x, y - 2.5, wall + 0.12], [x, y - 0.35, wall + out - 0.5], 0.4, color), ...round),
    only(block(x - 0.22, x + 0.22, y - 3, y - 0.4, wall, wall + 0.36, color), 'front', 'left', 'right', 'down'),
  );
}

// ── 四方屋（Foursquare）：寬門廊、大屋簷 ─────────────────────────────────

function foursquare(parts: RainParts, { ground, landing }: Site, look: Look): void {
  const { detail, lampsLit, rng } = look;
  const low = detail === 'low';
  const skin: Skin = { kind: 'boards', color: 0x7d846c };
  const trim: Trim = { color: 0xcdc7b4, sash: 0x39483c, width: 0.42 };
  const [x0, x1, wall] = [1.4, 32.6, -9.6];
  const { pools, lamps } = poolsAt(8.2, 6.4, wall, lampsLit);
  const second: WindowPlan[] = [
    { at: [2.6, 11.9, 5.8, 5], sashes: 2, lights: [3, 2, 0.42], life: 'shade' },
    { at: [11.6, 13.2, 2.6, 3.4], lights: [3, 3, 1], life: 'stained' },
    { at: [18, 11.9, 9, 5], sashes: 3, lights: [3, 2, 0.42], life: 'drapes' },
  ];
  facade(parts, [x0, wall], [x1, wall], {
    y: [0, 18.9], skin, trim, corners: 'both', lamps,
    holes: [[8, 11.4, 0, 7.2]],
    windows: [{ at: [2, 2.6, 3.2, 4.8], lights: [3, 2, 0.42], life: 'lace' }, { at: [15.6, 1.8, 11.6, 6], sashes: 3, lights: [4, 2, 0.32], life: 'room' }, ...second],
  }, look);
  put(parts, [x0, 0, wall], 0, (side) => {
    frontDoor(side, [8, 11.4, 0, 7.2], 0x5a3524, trim, look);
    wallLamp(side, 6.9, 6.2, 0.55, look);
  });
  flank(parts, x0, -38, wall, { y: [0, 18.9], skin, trim, windows: [{ at: [1.4, 11.9, 3, 5], lights: [3, 2, 0.42], life: 'drapes' }] }, look);
  facade(parts, [x1, wall], [x1, -38], { y: [0, 18.9], skin, trim }, { ...look, detail: 'low' });
  // 樓板的腰線。
  parts.trim.push(beam(x0 - 0.12, x1 + 0.12, 10.9, 11.4, wall, wall + 0.22, trim.color));
  porchBase((path, top) => brickBase(parts, path, ground, top, 0x6d4438), [x0, x1], wall);
  // 門廊：矮牆、方柱、大樑、天花板、單斜的屋頂。
  const front = -0.35;
  deck(parts, [[x0, 8, wall, 0], [14, x1, wall, 0], [8, 14, wall, landing]], 0x565c58, trim.color, pools, look);
  for (const [a, b] of [[[x0 + 0.35, wall], [x0 + 0.35, front + 0.35]], [[x0, front + 0.35], [8, front + 0.35]], [[14, front + 0.35], [x1, front + 0.35]]] as const) {
    along(parts, a, b, (side, length) => {
      clad(side, [-0.65, 2.6], () => [0, length], skin, [], look);
      side.trim.push(beam(-0.1, length + 0.1, 2.6, 2.8, -0.8, 0.12, trim.color), only(block(0, length, 0, 2.6, -0.72, 0.08, shade(skin.color, 0.7)), 'back', 'left', 'right'));
    });
  }
  const posts = [1.95, 7.5, 14.5, 23.3, 32.05];
  posts.forEach((x) => boxedPost(parts, x, front, [2.8, 8.7], 0.42, trim.color));
  parts.trim.push(
    beam(x0, x1, 8.7, 9.7, front - 0.42, front + 0.42, trim.color),
    ...[x0, x1 - 0.8].map((x) => beam(x, x + 0.8, 8.7, 9.7, wall, front - 0.42, trim.color)),
  );
  ceiling(parts, [x0, x1], [wall, front], 9.1, 0xa9b4a8, pools, look);
  const [eaveY, eaveZ, topY] = [9.75, 1.7, 11.3];
  const inner = eaveZ - wall;
  const roof: Slope[] = [
    [at(0.1, eaveY, eaveZ), at(33.9, eaveY, eaveZ), at(33.9 - inner, topY, wall), at(0.1 + inner, topY, wall)],
    [at(0.1, eaveY, wall), at(0.1, eaveY, eaveZ), at(0.1 + inner, topY, wall), at(0.1 + inner, topY, wall)],
  ];
  const slate: readonly [number, number] = [0x44433f, 0x53504a];
  parts.gravel.push(...roof.map((slope) => shingles(slope, slate, low ? [2.6, 20] : [0.9, 5], rng)));
  parts.trim.push(
    only(block(0.1, 33.9, eaveY - 0.42, eaveY + 0.04, eaveZ, eaveZ + 0.42, trim.color), 'front', 'down', 'left', 'right'),
    only(block(-0.3, 0.1, eaveY - 0.42, eaveY + 0.04, wall, eaveZ + 0.42, trim.color), 'left', 'right', 'down'),
    only(block(0.1, 33.9, eaveY - 0.3, eaveY - 0.28, wall, eaveZ, shade(trim.color, 0.85)), 'down'),
    ...spread(1.4, 32.6, low ? 9 : 20).map((x) => only(block(x - 0.1, x + 0.1, eaveY - 0.62, eaveY - 0.25, front, eaveZ - 0.05, shade(trim.color, 0.92)), 'front', 'left', 'down', ...(low ? [] : (['right'] as const)))),
  );
  // 大屋頂：簷下的托木、屋頂窗、煙囪。
  hipRoof(parts, [0.1, 33.9, -40.8, wall + 2.7], 19.1, 0.56, slate, trim.color, low ? 2.6 : 0.95, rng);
  parts.trim.push(...spread(2, 32, low ? 8 : 16).map((x) => only(block(x - 0.14, x + 0.14, 18.2, 18.75, wall, wall + 2.3, trim.color), 'front', 'left', 'down', ...(low ? [] : (['right'] as const)))));
  const dormer = wall - 4;
  facade(parts, [11.6, dormer], [22.4, dormer], { y: [22.4, 26.2], skin, trim, windows: [{ at: [1.2, 0.5 + 22.6, 8.4, 2.5], sashes: 3, lights: [2, 2, 1], life: 'lace' }] }, look);
  facade(parts, [11.6, dormer - 7], [11.6, dormer], { y: [20.5, 26.2], skin, trim }, look);
  hipRoof(parts, [10.4, 23.6, dormer - 10, dormer + 1.3], 26.3, 0.36, slate, trim.color, low ? 2.6 : 0.95, rng);
  chimney(parts, [25.4, 28], [-26, -23.6], [20, 32.5], 0x7a4a3b, 2, look);
  cornerPipe(parts, [0.4, 18.9, wall + 2.6], [x0 - 0.2, wall - 0.6], ground(x0) + 0.2, shade(trim.color, 0.85), look);
  cornerPipe(parts, [33.4, eaveY, eaveZ + 0.2], [x1 + 0.05, 0.14], ground(x1) + 0.2, shade(trim.color, 0.85), look);
  put(parts, [0, ground(20), -0.1], 0, (side) => electricalBox(side, 29.6, 1.1, 0, 4.2, 'elbow'));
  // 門廊屋頂朝東的斜面與水槽。
  parts.gravel.push(shingles([at(33.9, eaveY, eaveZ), at(33.9, eaveY, wall), at(33.9 - inner, topY, wall), at(33.9 - inner, topY, wall)], slate, low ? [2.6, 20] : [0.9, 5], rng));
  parts.trim.push(only(block(33.9, 34.3, eaveY - 0.42, eaveY + 0.04, wall, eaveZ + 0.42, trim.color), 'left', 'right', 'down'));
}

// ── 安妮女王式：陡山牆、兩層的斜角凸窗、車木的門廊 ───────────────────────

function queenAnne(parts: RainParts, { ground, landing }: Site, look: Look): void {
  const { detail, lampsLit, rng } = look;
  const low = detail === 'low';
  const boards: Skin = { kind: 'boards', color: 0x606b75 };
  const scales: Skin = { kind: 'scales', color: 0x75808a, second: 0x68737e };
  const trim: Trim = { color: 0xd5d0c0, sash: 0x5f2926, width: 0.42 };
  const wine = 0x64302c;
  const slate: readonly [number, number] = [0x474349, 0x575157];
  // 右邊：斜角的凸窗，兩層。
  const bay: readonly Spot[] = [[15, -3.1], [18.6, 0.4], [29, 0.4], [32.6, -3.1]];
  const lights = [3, 2, 0.4] as const;
  const sides: readonly (readonly WindowPlan[])[] = [
    [{ at: [1.15, 1.7, 2.7, 6.3], lights, life: 'drapes' }, { at: [1.15, 11.9, 2.7, 5.6], lights, life: 'shade' }],
    [{ at: [2.1, 1.7, 6.2, 6.3], lights: [6, 2, 0.28], life: 'room' }, { at: [2.1, 11.9, 6.2, 5.6], sashes: 2, lights, life: 'drapes' }],
    [{ at: [1.15, 1.7, 2.7, 6.3], lights, life: 'lace' }, { at: [1.15, 11.9, 2.7, 5.6], lights, life: 'dark' }],
  ];
  for (const [index, [a, b]] of edges(bay).entries()) {
    facade(parts, a, b, { y: [0, 19.4], skin: boards, trim, windows: sides[index] ?? [], corners: 'both' }, look);
    along(parts, a, b, (side, length) => {
      // 兩層樓之間的嵌板與線腳。
      side.trim.push(
        beam(-0.1, length + 0.1, 9.1, 9.4, 0, 0.42, trim.color),
        beam(-0.05, length + 0.05, 9.4, 10.6, 0, 0.16, shade(boards.color, 1.12)),
        beam(-0.1, length + 0.1, 10.6, 10.9, 0, 0.34, trim.color),
        beam(-0.1, length + 0.1, 18.7, 19.4, 0, 0.26, trim.color),
        // 牆腳的裡面墊一道深色的：凸窗的角才不會漏光。
        panel(0, length, -0.1, 0.5, -0.04, 0x1b1a18),
      );
      const count = Math.max(1, Math.round(length / 2.4));
      side.trim.push(...spread(0.3, length - 0.3, count).slice(0, -1).map((x) => only(block(x + 0.15, x + (length - 0.6) / count - 0.15, 9.6, 10.4, 0.16, 0.26, wine), 'front', 'left', 'up')));
    });
  }
  // 比牆板的下緣高一點點：從街上往上看才沒有縫。
  stoneBase(parts, [...bay], ground, 0.05, CAST_BLOCK, look);
  facade(parts, [32.6, -3.1], [32.6, -38], { y: [0, 20.9], skin: boards, trim }, { ...look, detail: 'low' });
  // 山牆：蓋在凸窗的上面，兩個角有鋸花的托架。
  const outline: readonly Spot[] = [[13.4, 19.3], [23.8, 31.5], [34.2, 19.3]];
  const face = 0.9;
  parts.trim.push(only(block(14.6, 33, 19.3, 19.42, -3.2, face, shade(trim.color, 0.72)), 'down'), beam(14.5, 33.1, 19.2, 20.1, face - 0.1, face + 0.2, trim.color));
  put(parts, [0, 0, face], 0, (side) => {
    clad(side, [20.1, 31], under(outline, 14.6, 33), scales, [[21.5, 26.1, 22, 26.4]], look);
    addWindow(side, { at: [21.5, 22, 4.6, 4.4], sashes: 2, lights: [3, 3, 0.55], life: 'shade' }, [15, 32], trim, look);
    // 山尖的扇形板與橫木。
    const fan = spread(0, Math.PI, low ? 5 : 11);
    side.trim.push(
      polygons(fan.slice(1).map((angle, index) => {
        const from = fan[index] ?? angle;
        return [at(23.8, 27.6, 0.16), at(23.8 + 1.9 * Math.cos(from), 27.6 + 1.6 * Math.sin(from), 0.16), at(23.8 + 1.9 * Math.cos(angle), 27.6 + 1.6 * Math.sin(angle), 0.16)];
      }), fan.slice(1).map((_, index) => (index % 2 === 0 ? trim.color : wine))),
      beam(20.8, 26.8, 27.3, 27.6, 0.1, 1.2, trim.color),
      beam(23.65, 23.95, 27.6, 31, 0.9, 1.2, trim.color),
    );
  });
  for (const x of [14.9, 32.7]) {
    parts.trim.push(
      bracket(x - 0.14, x + 0.14, -1.9, [[0.05, 16], [0.5, 16.2], [0.9, 17.2], [2, 18], [2.7, 19.3]], trim.color),
      turned([[0.02, 17.6], [0.2, 17.9], [0.12, 18.2], [0.26, 18.6], [0.26, 19.2]], x, 0, face - 0.15, trim.color, low ? 5 : 8),
    );
  }
  profileRoof(parts, { outline, back: -38, front: 2.1, colors: slate, trim: trim.color, soffit: 0xb7b2a2, barge: 0.95 }, look);
  // 左邊：門廊後面的兩層，屋脊與街道平行；朝西的山牆對著開上來的車。
  const wall = -9.6;
  const { pools, lamps } = poolsAt(7.2, 6.6, wall, lampsLit);
  facade(parts, [15, wall], [15, -3.1], { y: [0, 20.9], skin: boards, trim, lamps: lamps.map(([, y, reach, strength]) => [-4.5, y, reach, strength]) }, look);
  facade(parts, [1.2, wall], [15, wall], {
    y: [0, 19.4], skin: boards, trim, lamps, corners: 'both', holes: [[7.8, 11.2, 0, 7.4]],
    windows: [{ at: [1.4, 1.9, 4, 5.6], lights, life: 'lace' }, { at: [2.2, 12.4, 2.9, 5], lights, life: 'drapes' }, { at: [7.8, 12.4, 2.9, 5], lights, life: 'shade' }],
  }, look);
  put(parts, [1.2, 0, wall], 0, (side) => {
    frontDoor(side, [7.8, 11.2, 0, 7.4], wine, trim, look);
    wallLamp(side, 6.6, 6.3, 0.55, look);
  });
  const [ridgeZ, ridgeY, eaveY] = [-20, 30.2, 19.3];
  flank(parts, 1.2, -31, wall, { y: [0, 19.4], skin: boards, trim, windows: [{ at: [1.3, 12.2, 2.8, 5.2], lights, life: 'drapes' }] }, look);
  put(parts, [0, 0, 0], WEST, (side) => {
    // 朝西的本地座標：x 是關卡的 z，z 是西邊。
    const roof: readonly Spot[] = [[ridgeZ - 12.6, eaveY], [ridgeZ, ridgeY], [ridgeZ + 12.6, eaveY]];
    put(side, [0, 0, -1.2], 0, (gable) => {
      clad(gable, [19.6, 29.8], under(roof, -31, wall), scales, [[-21.4, -18.6, 21.6, 25]], look);
      addWindow(gable, { at: [-21.4, 21.6, 2.8, 3.4], lights: [3, 3, 0.5], life: 'shade' }, [-26, -14], trim, look);
      gable.trim.push(beam(-31, wall, 19.1, 19.7, 0, 0.24, trim.color));
    });
    profileRoof(side, { outline: roof, back: -22, front: -0.1, colors: slate, trim: trim.color, soffit: 0xb7b2a2, barge: 0.8 }, look);
  });
  chimney(parts, [3.4, 5.8], [-15.2, -12.8], [18, 34.6], 0x7d4538, 2, look);
  // 門廊：車木柱、簷下一排小車木、斜屋頂與入口的小山牆。
  const front = -0.7;
  deck(parts, [[1.2, 8, wall, 0], [14, 15.2, wall, 0], [8, 14, wall, landing]], 0x5d5148, trim.color, pools, look);
  stoneBase(parts, [[1.2, -31], [1.2, wall]], ground, 0, CAST_BLOCK, look);
  stoneBase(parts, [[1.2, wall], [1.2, -0.1], [8, -0.1]], ground, -0.6, CAST_BLOCK, look);
  const spindle = [[0.3, 0], [0.3, 2.7], [0.18, 2.9], [0.24, 3.3], [0.13, 4.1], [0.15, 5.6], [0.24, 6.1], [0.14, 6.5], [0.28, 6.8], [0.28, 9.2]] as const;
  for (const x of [1.7, 7.6, 14.4]) {
    parts.trim.push(turned(low ? [[0.24, 0], [0.24, 9.2]] : [...spindle], x, 0, front, trim.color, low ? 5 : 8));
    for (const side of [-1, 1]) {
      parts.trim.push(only(bar([x + side * 0.15, 7, front], [x + side * 1.3, 8, front], 0.2, wine), 'left', 'right', 'up', 'down', 'front', 'back'));
    }
  }
  parts.trim.push(beam(1.4, 15, 9.1, 9.9, front - 0.3, front + 0.3, trim.color), beam(1.4, 2, 9.1, 9.9, wall, front, trim.color), beam(1.5, 14.8, 7.9, 8.1, front - 0.12, front + 0.12, trim.color));
  parts.trim.push(...spread(1.9, 14.4, low ? 14 : 36).map((x) => post(x - 0.06, x + 0.06, 8.1, 9.1, front - 0.06, front + 0.06, shade(trim.color, 0.94))));
  railing(parts, [1.9, 0, front], [7.4, 0, front], 2.7, trim.color, look, { gap: 0.42 });
  railing(parts, [1.7, 0, wall], [1.7, 0, front - 0.2], 2.7, trim.color, look, { gap: 0.42 });
  ceiling(parts, [1.4, 15], [wall, front], 9.3, 0x9db0b8, pools, look);
  const [porchY, porchZ] = [10, 1.2];
  parts.gravel.push(shingles([at(0.4, porchY, porchZ), at(15.2, porchY, porchZ), at(15.2, 12, wall), at(0.4, 12, wall)], slate, low ? [2.6, 20] : [0.9, 5], rng));
  parts.trim.push(
    only(block(0.4, 15.2, porchY - 0.45, porchY + 0.04, porchZ, porchZ + 0.4, trim.color), 'front', 'down', 'left'),
    only(block(0.4, 15.2, porchY - 0.3, porchY - 0.28, wall, porchZ, shade(trim.color, 0.8)), 'down'),
    polygons([[at(0.4, porchY - 0.4, wall), at(0.4, porchY - 0.4, porchZ), at(0.4, porchY, porchZ), at(0.4, 12, wall)]], shade(trim.color, 0.86)),
  );
  const small: readonly Spot[] = [[7, 9.9], [11, 13.1], [15, 9.9]];
  put(parts, [0, 0, 0.9], 0, (side) => clad(side, [10, 12.8], under(small, 7.4, 14.6), scales, [], look));
  profileRoof(parts, { outline: small, back: -7, front: 1.7, colors: slate, trim: trim.color, soffit: 0xb7b2a2, barge: 0.5 }, look);
  cornerPipe(parts, [0.8, 19.2, wall + 1.3], [1, wall - 0.5], ground(1) + 0.2, shade(trim.color, 0.85), look);
  cornerPipe(parts, [33.6, 19.1, -1.6], [32.75, -3.4], ground(33) + 0.2, shade(trim.color, 0.85), look);
  // 前牆往上接到屋簷底下。
  facade(parts, [1.2, wall], [15, wall], { y: [19.4, 20.9], skin: boards, trim }, look);
}

// ── 工匠風的山屋：低斜度的大山牆、陽台、卵石柱 ───────────────────────────

/** 熟鐵燒過頭的磚（clinker）：顏色深淺差很多，零星幾塊凸出來。 */
function clinker(parts: RainParts, [x0, x1]: Spot, [y0, y1]: Spot, z: number, { detail, rng }: Look): void {
  const count = detail === 'low' ? 0 : Math.round((x1 - x0) * (y1 - y0) * 0.5);
  for (let index = 0; index < count; index += 1) {
    const [x, y] = [lerp(x0, x1 - 0.7, rng()), y0 + Math.floor(rng() * ((y1 - y0) / 0.25 - 1)) * 0.25];
    parts.brick.push(only(block(x, x + 0.68, y, y + 0.22, z, z + 0.05 + 0.08 * rng(), shade(0x5a3a33, 0.55 + 0.9 * rng())), 'front', 'left', 'up', 'down'));
  }
}

function craftsman(parts: RainParts, { ground, terrace, landing }: Site, look: Look): void {
  const { detail, lampsLit } = look;
  const low = detail === 'low';
  const shakes: Skin = { kind: 'shakes', color: 0x7a5137, second: 0x65432e };
  const trim: Trim = { color: 0x36443a, sash: 0xb9ae8e, width: 0.46 };
  const slate: readonly [number, number] = [0x3f3c36, 0x4c4840];
  const outline: readonly Spot[] = [[-0.3, 21.7], [17, 29.5], [34.3, 21.7]];
  const lights = [3, 2, 0.36] as const;
  // 一樓：左邊凸出來的客廳，右邊是門廊。
  facade(parts, [1.5, -2], [18, -2], { y: [0, 9.9], skin: shakes, trim, windows: [{ at: [4.6, 2.6, 10.6, 5.3], sashes: 4, lights, life: 'books' }] }, look);
  flank(parts, 1.5, -40, -2, { y: [0, 9.9], skin: shakes, trim, windows: [{ at: [6.4, 3, 2.6, 3.4], lights, life: 'lace' }] }, look);
  flank(parts, 1.5, -40, -4, { y: [9.9, 22], skin: shakes, trim, windows: [{ at: [3.6, 11.8, 5, 4.8], sashes: 2, lights, life: 'drapes' }] }, look);
  facade(parts, [32.5, -4], [32.5, -40], { y: [0, 22], skin: shakes, trim, corners: 'both' }, { ...look, detail: 'low' });
  const wall = -10;
  const { pools, lamps } = poolsAt(20.2, 6.5, wall, lampsLit);
  facade(parts, [18, wall], [32.5, wall], { y: [0, 9.9], skin: shakes, trim, lamps, holes: [[3.2, 6.9, 0, 7.2]], windows: [{ at: [8.6, 2.6, 4.6, 5], sashes: 2, lights, life: 'room' }] }, look);
  // 門廊的兩側：西邊是客廳的牆，東邊是外牆的裡面。
  parts.wood.push(polygons([[at(18, 0, -2), at(18, 0, wall), at(18, 9.9, wall), at(18, 9.9, -2)], [at(32.4, 0, wall), at(32.4, 0, -4), at(32.4, 9.5, -4), at(32.4, 9.5, wall)]], shade(shakes.color, 0.8)));
  put(parts, [18, 0, wall], 0, (side) => {
    frontDoor(side, [3.2, 6.9, 0, 7.2], 0x6b4526, trim, look);
    wallLamp(side, 2, 6.2, 0.55, look);
  });
  // 車庫屋頂上的東西從平台開始，不然會從車庫的天花板垂下來。
  const above = (x: number): number => Math.max(ground(x), terrace + 0.3);
  // 側牆的石頭是平的一片：凸出來的石頭從車庫裡看得到背面。
  stoneBase(parts, [[1.5, -40], [1.5, -3]], ground, 0, FIELDSTONE, { ...look, detail: 'low' });
  stoneBase(parts, [[1.5, -3], [1.5, -2], [10, -2]], above, 0, FIELDSTONE, look);
  stoneBase(parts, [[10, -2], [18, -2], [18, -0.2], [20, -0.2]], ground, 0, FIELDSTONE, look);
  stoneBase(parts, [[26, -0.2], [32.5, -0.2]], ground, 0, FIELDSTONE, look);
  deck(parts, [[18, 20, wall, 0], [26, 32.5, wall, 0], [20, 26, wall, landing]], 0x4f4339, trim.color, pools, look);
  ceiling(parts, [18, 32.5], [wall, -0.4], 9.5, 0x8a5f3c, pools, look);
  // 卵石的柱腳、往上收的木柱、大樑。
  for (const [a, b] of [[18.1, 20], [26, 27.6], [30.6, 32.6]] as const) {
    const middle = (a + b) / 2;
    stonePier(parts, [a, b], [-1.9, 0.1], [ground(middle) - 0.4, 3.9], look);
    parts.trim.push(polygons(tapered(middle, -0.9, [4.2, 8.5], [0.62, 0.42]), trim.color));
  }
  parts.trim.push(
    beam(17.6, 33, 8.5, 9.7, -1.35, -0.45, trim.color),
    ...spread(18.4, 32.2, low ? 6 : 11).map((x) => only(block(x - 0.16, x + 0.16, 9.7, 10.15, -3, 0.35, trim.color), 'front', 'left', 'right', 'up', 'down')),
  );
  railing(parts, [27.7, 0, -0.9], [30.5, 0, -0.9], 3, trim.color, look, { gap: 0.8, width: 0.5 });
  // 二樓與陽台。
  facade(parts, [1.5, -4], [32.5, -4], {
    y: [9.9, 19], skin: shakes, trim, corners: 'both',
    windows: [{ at: [4.2, 11.8, 2.8, 5], lights, life: 'drapes' }, { at: [9.4, 11, 11.4, 6.2], sashes: 4, lights: [2, 4, 1], life: 'room' }, { at: [24.4, 11.8, 5.2, 5], sashes: 2, lights, life: 'shade' }],
  }, look);
  parts.trim.push(beam(1.2, 32.8, 18.8, 19.3, -4, -3.7, trim.color), only(block(1.5, 18, 9.8, 10.1, -4, -1.7, shade(trim.color, 0.9)), 'front', 'left', 'up', 'down'));
  const [b0, b1, out] = [7.6, 25.4, -0.5];
  parts.trim.push(
    beam(b0, b1, 10.1, 10.45, -4, out, trim.color),
    ...spread(b0 + 0.4, b1 - 0.4, low ? 6 : 12).map((x) => only(block(x - 0.17, x + 0.17, 9.6, 10.1, -4, out + 0.35, trim.color), 'front', 'left', 'down', ...(low ? [] : (['right'] as const)))),
  );
  for (const [from, to] of [[[b0 + 0.2, 10.45, out - 0.2], [b1 - 0.2, 10.45, out - 0.2]], [[b0 + 0.2, 10.45, -4], [b0 + 0.2, 10.45, out - 0.2]], [[b1 - 0.2, 10.45, -4], [b1 - 0.2, 10.45, out - 0.2]]] as const) {
    railing(parts, from, to, 3, trim.color, look, { gap: 0.74, width: 0.5 });
  }
  for (const x of [b0 + 0.2, (b0 + b1) / 2, b1 - 0.2]) {
    parts.trim.push(post(x - 0.24, x + 0.24, 10.4, 13.8, out - 0.44, out + 0.04, trim.color));
  }
  // 閣樓的三扇小窗、大屋簷底下的檁條與斜撐、山尖的木桁架。
  put(parts, [0, 0, -4], 0, (side) => {
    clad(side, [19.3, 29.1], under(outline, 1.5, 32.5), { ...shakes, color: 0x6d4a34, second: 0x5b3e2c }, [[12.6, 21.4, 21, 24.4]], look);
    addWindow(side, { at: [12.6, 21, 8.8, 3.4], sashes: 3, lights: [2, 2, 1], life: 'lace' }, [6, 28], trim, look);
  });
  profileRoof(parts, { outline, back: -41, front: 1.9, colors: slate, trim: trim.color, soffit: 0x5d4532, barge: 0.85, tails: 1.6 }, look);
  for (const x of [9.4, 24.6, 31.8]) {
    kneeBrace(parts, x, 29.5 - Math.abs(17 - x) * 0.451 - 0.45, -4, 5.7, trim.color);
  }
  parts.trim.push(
    beam(16.75, 17.25, 25.6, 29, 1.3, 1.75, trim.color),
    beam(10.6, 23.4, 25.8, 26.3, 1.3, 1.7, trim.color),
    beam(16.75, 17.25, 28.5, 29, -4, 1.7, trim.color),
  );
  // 前牆上的磚煙囪：下寬上窄。
  parts.brick.push(
    post(1, 4.3, above(2) - 0.4, 11.4, -3, -0.3, 0x5f3b33),
    post(1.4, 3.9, 11.4, 33.6, -4.2, -0.5, 0x5f3b33),
    polygons([[at(1, 11.4, -0.3), at(4.3, 11.4, -0.3), at(3.9, 12.6, -0.5), at(1.4, 12.6, -0.5)], [at(1, 11.4, -3), at(1, 11.4, -0.3), at(1.4, 12.6, -0.5), at(1.4, 12.6, -3)]], 0x553530),
    beam(1.1, 4.2, 32.5, 33.1, -4.5, -0.2, 0x4d302b),
  );
  clinker(parts, [1, 4.3], [above(2), 11.2], -0.3, look);
  clinker(parts, [1.4, 3.9], [12.8, 22], -0.5, look);
  parts.stucco.push(beam(1, 4.3, 33.6, 33.9, -4.6, -0.1, 0x6f6a61));
  cornerPipe(parts, [-0.5, 21.5, -2.2], [1.3, -2.6], above(1) - 0.1, 0x4d5a4c, look);
  cornerPipe(parts, [34.5, 21.5, -3.2], [32.65, -4.4], ground(33) + 0.2, 0x4d5a4c, look);
}

/** 往上收的方柱的四個面：中心 (x, z)、上下的高度、上下的半寬。 */
const tapered = (x: number, z: number, [y0, y1]: Spot, [low, high]: Spot): Vector3[][] =>
  [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([ax = 0, az = 0], index, corners) => {
    const [bx = 0, bz = 0] = corners[(index + 1) % 4] ?? [];
    return [at(x + ax * low, y0, z + az * low), at(x + bx * low, y0, z + bz * low), at(x + bx * high, y1, z + bz * high), at(x + ax * high, y1, z + az * high)];
  });

/** 卵石砌的柱腳與石板壓頂。 */
function stonePier(parts: RainParts, [x0, x1]: Spot, [z0, z1]: Spot, [y0, y1]: Spot, look: Look): void {
  // 朝上坡的那一面只有往回看才看得到。
  const faces: readonly (readonly [Spot, Spot, Look])[] = [[[x0, z0], [x0, z1], look], [[x0, z1], [x1, z1], look], [[x1, z1], [x1, z0], { ...look, detail: 'low' }]];
  for (const [a, b, how] of faces) {
    along(parts, a, b, (side, length) => cobbles(side.rock, [0, length], [y0, y1], how));
  }
  parts.rock.push(beam(x0 - 0.2, x1 + 0.2, y1, y1 + 0.32, z0 - 0.2, z1 + 0.2, 0x7d776b));
}

/** 朝 +Z 的卵石牆面：一顆一顆鼓出來的圓石頭（法線是圓的，不是一片一片的）。 */
function cobbles(kind: BufferGeometry[], [x0, x1]: Spot, [y0, y1]: Spot, { detail, rng }: Look): void {
  const low = detail === 'low';
  const [tall, sides] = low ? [1.3, 5] : [0.68, 6];
  // 由外往裡一圈一圈：半徑的比例、鼓出來的比例、法線往外倒多少、明暗。
  const rings: readonly (readonly [number, number, number, number])[] = low ? [[1, 0, 0.75, 0.75]] : [[1, 0, 0.92, 0.55], [0.7, 0.7, 0.6, 1]];
  const [positions, normals, indices, tones]: [number[], number[], number[], Rgb[]] = [[], [], [], []];
  const rows = Math.max(1, Math.round((y1 - y0) / tall));
  for (let row = 0; row < rows; row += 1) {
    const [bottom, top] = [lerp(y0, y1, row / rows), lerp(y0, y1, (row + 1) / rows)];
    for (let x = x0 - (row % 2) * 0.4; x < x1 - 0.15; ) {
      const next = x + tall * (0.9 + 0.8 * rng());
      const [a, b] = [Math.max(x, x0) + 0.02, Math.min(next, x1) - 0.02];
      if (b - a > 0.15) {
        const [r, g, blue] = linear(shade([0x7a7468, 0x6b675f, 0x847b6a, 0x5f5e5b][Math.floor(rng() * 4)] ?? 0x7a7468, 0.8 + 0.35 * rng()));
        const [cx, cy, wide, high, bulge] = [(a + b) / 2, (bottom + top) / 2, (b - a) / 2, (top - bottom) / 2, 0.14 + 0.1 * rng()];
        const first = positions.length / 3;
        for (const [reach, out, lean, light] of rings) {
          for (const [px, py] of circle(1, sides)) {
            positions.push(cx + px * reach * wide, cy + py * reach * high, 0.01 + out * bulge);
            normals.push(px * lean, py * lean, Math.sqrt(1 - lean * lean));
            tones.push([r * light, g * light, blue * light]);
          }
        }
        const middle = positions.length / 3;
        positions.push(cx, cy, 0.01 + bulge);
        normals.push(0, 0, 1);
        tones.push([r, g, blue]);
        for (let index = first; index < middle; index += 1) {
          const beside = (index - first) % sides === sides - 1 ? index + 1 - sides : index + 1;
          indices.push(...(index + sides < middle ? [index, beside, beside + sides, index, beside + sides, index + sides] : [index, beside, middle]));
        }
      }
      x = next;
    }
  }
  const stones = tinge(meshOf(positions, normals, indices, 0xffffff), (_x, _y, _z, index) => tones[index] ?? 1);
  kind.push(polygons([[at(x0, y0, 0), at(x1, y0, 0), at(x1, y1, 0), at(x0, y1, 0)]], 0x3b3833), stones);
}

// ── 都鐸式：半木構的二樓、兩個高低不同的陡山牆 ───────────────────────────

function tudor(parts: RainParts, { ground }: Site, look: Look): void {
  const { detail, lampsLit, rng } = look;
  const low = detail === 'low';
  const stucco: Skin = { kind: 'plaster', color: 0xcbbb95 };
  const timber = 0x3a2a1f;
  const trim: Trim = { color: timber, sash: 0x2c2620, width: 0.4 };
  const slate: readonly [number, number] = [0x4e4238, 0x5e5044];
  const leaded = [3, 4, 1] as const;
  // 一樓：磚腳、左邊的凸窗、右邊通往車庫屋頂平台的玻璃門。
  const { lamps } = poolsAt(17.4, 6.4, 0, lampsLit, 2.2);
  facade(parts, [1.4, -2], [32.6, -2], {
    y: [0, 10.3], skin: stucco, trim, lamps, holes: [[3.4, 13.2, 1, 8.7]],
    windows: [{ at: [18.6, 0.12, 3.9, 7.2], sashes: 2, lights: [2, 5, 1], life: 'drapes' }, { at: [24.4, 0.12, 3.9, 7.2], sashes: 2, lights: [2, 5, 1], life: 'room' }],
  }, look);
  put(parts, [1.4, 0, -2], 0, (side) => {
    side.brick.push(beam(0, 3.4, 0, 2.5, 0, 0.12, 0x69443a), beam(13.2, 17.6, 0, 2.5, 0, 0.12, 0x69443a), beam(29.2, 31.2, 0, 2.5, 0, 0.12, 0x69443a));
    side.stone.push(...[[0, 3.4], [13.2, 17.6], [29.2, 31.2]].map(([a = 0, b = 0]) => beam(a, b, 2.5, 2.72, 0, 0.24, 0x8d8371)));
    wallLamp(side, 23.45, 6.1, 0.55, look);
  });
  brickBase(parts, [[1.4, -40], [1.4, -1.9], [32.6, -1.9], [32.6, -40]], ground, 0.02, 0x5f3d34);
  clinker(parts, [1.6, 13], [ground(1.4), 0], -1.9, look);
  const oriel: readonly Spot[] = [[4.6, -2], [6.8, 0.1], [12.6, 0.1], [14.8, -2]];
  for (const [index, [a, b]] of edges(oriel).entries()) {
    const window: WindowPlan = index === 1 ? { at: [0.4, 2.9, 5, 4.7], sashes: 3, lights: leaded, life: 'room' } : { at: [0.37, 2.9, 2.3, 4.7], lights: leaded, life: 'drapes' };
    facade(parts, a, b, { y: [0.9, 8.6], skin: stucco, trim, windows: [window] }, look);
  }
  const lid = oriel.map(([x, z]): Spot => [x + (x < 9.7 ? -0.25 : 0.25), z + (z > -1 ? 0.35 : 0)]);
  // 披簷的上緣貼著牆：靠牆的兩端直接收到牆上，只有外面的兩個角有上緣的點。
  const ridge = ([x, z]: Spot): Vector3[] => (z > -1 ? [at(lerp(x, 9.7, 0.35), 9.7, -2)] : []);
  parts.metal.push(
    polygons(
      [...edges(lid).map(([a, b]) => [at(a[0], 8.6, a[1]), at(b[0], 8.6, b[1]), ...ridge(b), ...ridge(a)]), lid.map(([x, z]) => at(x, 8.58, z)).reverse()],
      0x4c6b5f,
    ),
  );
  parts.trim.push(polygons([oriel.map(([x, z]) => at(x, 0.9, z)).reverse()], shade(timber, 1.2)), ...[5.6, 9.7, 13.8].map((x) => bracket(x - 0.18, x + 0.18, -2, [[0.1, -0.9], [0.4, -0.7], [0.7, 0], [1.8, 0.9]], timber)));
  // 二樓往外挑：一排樑頭、木架、灰泥。
  const face = -0.6;
  const upper: WindowPlan[] = [
    { at: [5, 13.2, 9, 4.6], sashes: 4, lights: leaded, life: 'drapes' },
    { at: [21.6, 13.2, 7.2, 4.6], sashes: 3, lights: leaded, life: 'lace' },
  ];
  facade(parts, [1.2, face], [32.8, face], { y: [10.9, 19.6], skin: stucco, trim, windows: upper }, look);
  // 二樓的側牆比一樓外面 0.2 ft：一樓的往上伸到它後面，從坡下很陡地往上看才不會看穿。
  flank(parts, 1.4, -34, -2, { y: [0, 12.8], skin: stucco, trim }, look);
  flank(parts, 1.2, -34, face, { y: [9.7, 19.6], skin: stucco, trim, windows: [{ at: [6.6, 13.4, 4.4, 4.2], sashes: 2, lights: leaded, life: 'shade' }] }, look);
  facade(parts, [32.6, -2], [32.6, -34], { y: [0, 12.8], skin: stucco, trim }, { ...look, detail: 'low' });
  facade(parts, [32.8, face], [32.8, -34], { y: [9.7, 19.6], skin: stucco, trim }, { ...look, detail: 'low' });
  const wood = (x0: number, x1: number, y0: number, y1: number, z: number): BufferGeometry => only(block(x0, x1, y0, y1, z, z + 0.14, shade(timber, 0.85 + 0.3 * rng())), 'front', 'left', ...(low ? [] : (['right', 'up', 'down'] as const)));
  parts.wood.push(
    beam(1, 33, 10, 10.9, -2.2, face + 0.2, timber),
    ...spread(1.8, 32.2, low ? 10 : 19).map((x) => only(block(x - 0.22, x + 0.22, 9.55, 10, -2, face + 0.45, shade(timber, 0.85)), 'front', 'left', 'right', 'down')),
    wood(1.2, 32.8, 18.9, 19.6, face),
    wood(1.2, 32.8, 12.6, 13, face),
  );
  const studs = [1.2, 3.3, 5.7, 15.6, 17.8, 20, 22.3, 30.4, 32.3];
  for (const x of studs) {
    parts.wood.push(wood(x, x + 0.5, 10.9, 18.9, face));
  }
  for (const x of spread(6.2, 14.8, 4).slice(1).concat(spread(22.8, 29.9, 3).slice(1))) {
    parts.wood.push(wood(x - 0.25, x + 0.25, 10.9, 12.6, face));
  }
  // 兩個山牆：左大右小，各自再往外挑一點。
  const gables: readonly { readonly outline: readonly [Spot, Spot, Spot]; readonly z: number; readonly window: WindowPlan }[] = [
    { outline: [[-0.1, 19.6], [10.7, 31.5], [21.5, 19.6]], z: 0, window: { at: [8.2, 22, 5, 3.8], sashes: 2, lights: leaded, life: 'shade' } },
    { outline: [[19.4, 19.6], [26.7, 27.6], [34, 19.6]], z: -0.4, window: { at: [25.3, 21.2, 2.8, 3], lights: leaded, life: 'dark' } },
  ];
  for (const { outline: [first, peak, last], z, window } of gables) {
    const outline = [first, peak, last];
    const span = under(outline, first[0] + 1.2, last[0] - 1.2);
    const [x, y, wide, tall] = window.at;
    put(parts, [0, 0, z], 0, (side) => {
      clad(side, [19.6, peak[1] - 0.5], span, stucco, [[x, x + wide, y, y + tall]], look);
      addWindow(side, window, [x - 2, x + wide + 2], trim, look);
      side.wood.push(wood(first[0] + 1.2, last[0] - 1.2, 19.4, 20.2, 0.02), wood(...span(y - 0.6), y - 0.6, y - 0.1, 0));
      const step = low ? 3.4 : 1.95;
      for (let stud = peak[0] % step; stud < last[0] - 2; stud += step) {
        const top = peak[1] - Math.abs(stud - peak[0]) * 1.1 - 0.6;
        const holed = stud > x - 0.7 && stud < x + wide + 0.7;
        if (stud > first[0] + 1.8 && top > 20.6) {
          side.wood.push(...(holed ? [wood(stud - 0.22, stud + 0.22, y + tall + 0.6, Math.max(top, y + tall + 0.7), 0)] : [wood(stud - 0.22, stud + 0.22, 20.2, top, 0)]));
        }
      }
    });
    profileRoof(parts, { outline, back: -18, front: z + 1.5, colors: slate, trim: timber, soffit: 0x8f8468, barge: 0.9 }, look);
  }
  // 後面與街道平行的主屋頂；西邊的山牆對著開上來的車。
  put(parts, [0, 0, 0], WEST, (side) => {
    const roof: readonly Spot[] = [[-35, 19.6], [-18, 29.8], [-1, 19.6]];
    put(side, [0, 0, -1.2], 0, (gable) => clad(gable, [19.6, 29.2], under(roof, -34, -0.6), stucco, [], look));
    put(side, [0, 0, -32.8], Math.PI, (gable) => clad(gable, [19.6, 29.2], (y) => under(roof, -34, -0.6)(y).map((x) => -x).reverse() as unknown as Spot, stucco, [], { ...look, detail: 'low' }));
    profileRoof(side, { outline: roof, back: -33.6, front: -0.1, colors: slate, trim: timber, soffit: 0x8f8468, barge: 0.8 }, look);
  });
  chimney(parts, [19.2, 22.4], [-9, -6.6], [20, 35.4], 0x6b4236, 3, look);
  clinker(parts, [19.2, 22.4], [25, 33.6], -6.6, look);
  cornerPipe(parts, [20.4, 19.4, 0.4], [20.3, face + 0.16], ground(20) + 0.2, 0x3d4a45, look);
  cornerPipe(parts, [0.2, 19.4, -1.4], [1, -2.2], ground(1) + 0.2, 0x3d4a45, look);
}

// ── 荷蘭殖民式：折線形的大山牆蓋在門廊上 ─────────────────────────────────

function dutchColonial(parts: RainParts, { ground, landing }: Site, look: Look): void {
  const { detail, lampsLit, rng } = look;
  const low = detail === 'low';
  const shakes: Skin = { kind: 'shakes', color: 0x888f78, second: 0x757c67 };
  const trim: Trim = { color: 0xd8d2be, sash: 0xd8d2be, width: 0.44 };
  const shutter = 0x2d3f33;
  const slate: readonly [number, number] = [0x45474a, 0x54565a];
  const outline: readonly Spot[] = [[-0.2, 10.2], [4.6, 21.4], [16, 28.7], [27.4, 21.4], [32.2, 10.2]];
  const [wall, front] = [-9.6, -0.7];
  const lights = [3, 2, 0.5] as const;
  const { pools, lamps } = poolsAt(8.2, 6.4, wall, lampsLit);
  facade(parts, [1.2, wall], [30.8, wall], {
    y: [0, 9.4], skin: { ...shakes, kind: 'boards' }, trim, corners: 'both', lamps, holes: [[8, 11.6, 0, 7.2]],
    windows: [{ at: [2, 2.2, 3.6, 5.2], lights, life: 'drapes' }, { at: [15.4, 1.8, 4, 5.7], lights, life: 'room' }, { at: [22.4, 1.8, 4, 5.7], lights, life: 'books' }],
  }, look);
  put(parts, [1.2, 0, wall], 0, (side) => {
    frontDoor(side, [8, 11.6, 0, 7.2], 0x6e211d, trim, look);
    wallLamp(side, 7, 6.2, 0.55, look);
  });
  facade(parts, [1.2, -38], [1.2, wall], { y: [0, 13.1], skin: shakes, trim, corners: 'right' }, { ...look, detail: 'low' });
  facade(parts, [30.8, wall], [30.8, -38], { y: [0, 13.1], skin: shakes, trim }, { ...look, detail: 'low' });
  porchBase((path, top) => stoneBase(parts, path, ground, top, FIELDSTONE, look), [1.2, 30.8], wall);
  deck(parts, [[1.2, 8, wall, 0], [14, 30.8, wall, 0], [8, 14, wall, landing]], 0x5a5a55, trim.color, pools, look);
  ceiling(parts, [1.2, 30.8], [wall, front], 9, 0xa8b7ba, pools, look);
  for (const [a, b] of [[[1.55, wall], [1.55, 0]], [[1.2, 0], [8, 0]], [[14, 0], [30.8, 0]]] as const) {
    along(parts, a, b, (side, length) => {
      clad(side, [-0.65, 2.5], () => [0, length], shakes, [], look);
      side.trim.push(beam(-0.1, length + 0.1, 2.5, 2.72, -0.95, 0.14, trim.color), only(block(0, length, 0, 2.5, -0.8, 0.1, shade(shakes.color, 0.7)), 'back', 'left', 'right'));
    });
  }
  // 托斯卡柱。
  const shaft = low ? [[0.5, 2.7], [0.42, 8.4]] as const : [[0.62, 2.7], [0.62, 2.95], [0.5, 3.1], [0.5, 4.6], [0.42, 7.9], [0.42, 8], [0.56, 8.15], [0.56, 8.4]] as const;
  for (const x of [1.9, 7.4, 14.6, 22.4, 30.1]) {
    parts.trim.push(turned([...shaft], x, 0, front + 0.1, trim.color, low ? 7 : 14));
  }
  parts.trim.push(beam(1.2, 30.8, 8.4, 9.7, front - 0.35, front + 0.45, trim.color), ...[1.2, 30].map((x) => beam(x, x + 0.8, 8.4, 9.7, wall, front - 0.35, trim.color)));
  // 二樓蓋出來的正面，底下一道窄窄的小簷。
  const face = -0.2;
  const span = under(outline, 1.2, 30.8);
  parts.gravel.push(shingles([at(-0.2, 9.8, 1.5), at(32.2, 9.8, 1.5), at(31.4, 11.2, face), at(0.6, 11.2, face)], slate, low ? [2.6, 20] : [0.8, 5], rng));
  parts.trim.push(
    only(block(-0.2, 32.2, 9.4, 9.84, 1.5, 1.9, trim.color), 'front', 'down', 'left', 'right'),
    only(block(-0.2, 32.2, 9.5, 9.52, front, 1.5, shade(trim.color, 0.82)), 'down'),
    // 小簷的兩端。
    polygons([[at(0.6, 9.5, face), at(-0.2, 9.5, 1.5), at(-0.2, 9.8, 1.5), at(0.6, 11.2, face)], [at(32.2, 9.5, 1.5), at(31.4, 9.5, face), at(31.4, 11.2, face), at(32.2, 9.8, 1.5)]], shade(trim.color, 0.86)),
  );
  const windows: WindowPlan[] = [
    { at: [6.4, 12.4, 3.2, 5.4], lights, life: 'shade' },
    { at: [13, 12.4, 6, 5.4], sashes: 2, lights, life: 'drapes' },
    { at: [22.4, 12.4, 3.2, 5.4], lights, life: 'lace' },
    { at: [12.1, 21, 1.9, 3.4], lights: [2, 3, 1], life: 'lace' },
    { at: [14.6, 21, 2.8, 4.4], lights: [3, 4, 1], life: 'lace' },
    { at: [18, 21, 1.9, 3.4], lights: [2, 3, 1], life: 'lace' },
  ];
  put(parts, [0, 0, face], 0, (side) => {
    clad(side, [11, 28.2], span, shakes, windows.map(({ at: [x, y, wide, tall] }) => [x, x + wide, y, y + tall] as const), look);
    for (const plan of windows) {
      addWindow(side, plan, [3, 29], trim, look);
    }
    // 百葉窗板。
    for (const x of [4.4, 10.1, 20.4, 26.1]) {
      side.trim.push(only(block(x, x + 1.5, 12.3, 18.1, 0.02, 0.2, shutter), 'front', 'left', 'right', 'up', 'down'));
      side.trim.push(...spread(12.6, 17.8, low ? 4 : 17).slice(0, -1).map((y) => only(block(x + 0.2, x + 1.3, y, y + 0.17, 0.2, 0.26, shade(shutter, 1.25)), 'front', 'up')));
    }
    side.trim.push(beam(...span(20), 19.4, 20, 0, 0.3, trim.color), beam(14.3, 17.7, 25.6, 26.1, 0, 0.4, trim.color));
  });
  profileRoof(parts, { outline, back: -39, front: 1, colors: slate, trim: trim.color, soffit: 0xb9b4a4, barge: 0.8 }, look);
  chimney(parts, [24, 26.6], [-20, -17.4], [20, 33], 0x74453a, 2, look);
  cornerPipe(parts, [31.8, 9.6, 1.6], [31, 0.06], ground(31) + 0.2, shade(trim.color, 0.85), look);
  cornerPipe(parts, [-0.1, 10, -1.5], [1.05, -1.8], ground(1) + 0.2, shade(trim.color, 0.85), look);
  // 門廊上面、大山牆兩側的牆。
  for (const [a, b] of [[[1.2, wall], [1.2, face]], [[30.8, face], [30.8, wall]]] as const) {
    facade(parts, a, b, { y: [9.7, 13.1], skin: shakes, trim }, { ...look, detail: 'low' });
  }
}

// ── 轉角的角樓 ───────────────────────────────────────────────────────────

function cornerTower(parts: RainParts, { ground }: Site, look: Look): void {
  const { detail, lampsLit, rng } = look;
  const low = detail === 'low';
  const boards: Skin = { kind: 'boards', color: 0x5f6a72 };
  const scales: Skin = { kind: 'scales', color: 0x707a82, second: 0x616b74 };
  const trim: Trim = { color: 0xc9c3b2, sash: 0x3a2622, width: 0.42 };
  const slate: readonly [number, number] = [0x3e4146, 0x4d5055];
  const lights = [2, 2, 0.5] as const;
  const { lamps } = poolsAt(3, 6.4, 0, lampsLit, 1.6);
  facade(parts, [1.2, -4], [17, -4], {
    y: [0, 19.6], skin: boards, trim, corners: 'both', lamps,
    windows: [{ at: [4.4, 1.9, 7.4, 6], sashes: 3, lights: [3, 2, 0.3], life: 'room' }, { at: [2.6, 12.2, 3.2, 5.2], lights, life: 'shade' }, { at: [9, 12.2, 3.2, 5.2], lights, life: 'lace' }],
  }, look);
  flank(parts, 1.2, -38, -4, { y: [0, 19.6], skin: boards, trim, windows: [{ at: [4, 12.2, 3.2, 5.2], lights, life: 'drapes' }] }, look);
  facade(parts, [23.8, -6.9], [23.8, -38], {
    y: [-0.6, 19.6], skin: boards, trim,
    windows: [{ at: [5.1, 2, 3.2, 5.6], lights, life: 'drapes' }, { at: [15, 2, 7.6, 5.6], sashes: 3, lights, life: 'room' }, { at: [6.1, 12.2, 3.2, 5.2], lights, life: 'lace' }, { at: [13.4, 14, 2.2, 3.2], lights, life: 'stained' }, { at: [19.4, 12.2, 3.2, 5.2], lights, life: 'shade' }],
  }, { ...look, detail: 'low' });
  parts.trim.push(beam(1, 17, 10, 10.6, -4, -3.7, trim.color), beam(1, 18, 18.7, 19.6, -4, -3.7, trim.color));
  stoneBase(parts, [[1.2, -38], [1.2, -3.95], [18, -3.95]], ground, 0, BLUESTONE, look);
  hipRoof(parts, [-0.1, 25.1, -39.5, -2.2], 19.9, 0.62, slate, trim.color, low ? 2.6 : 0.95, rng);
  parts.trim.push(...spread(2, 15, low ? 5 : 9).map((x) => bracket(x - 0.14, x + 0.14, -4, [[0.1, 18.2], [0.5, 18.4], [0.7, 19], [1.6, 19.5]], trim.color)));
  // 屋頂窗。
  const small: readonly Spot[] = [[3.2, 23.6], [7.4, 28.2], [11.6, 23.6]];
  put(parts, [0, 0, -6.4], 0, (side) => {
    clad(side, [21.4, 27.8], (y) => (y < 24 ? [4.2, 10.6] : under(small, 4.2, 10.6)(y)), scales, [[5.8, 9, 22.4, 25.4]], look);
    addWindow(side, { at: [5.8, 22.4, 3.2, 3], sashes: 2, lights: [2, 2, 1], life: 'shade' }, [4.2, 10.6], trim, look);
  });
  profileRoof(parts, { outline: small, back: -15, front: -5.2, colors: slate, trim: trim.color, soffit: 0xa8a394, barge: 0.6 }, look);
  // 角樓：八角形，錐形的屋頂。
  const [cx, cz, radius, depth] = [19.9, -5, 4.7, 8.2];
  const lives = ['drapes', 'room', 'lace', 'shade', 'dark'] as const;
  // 從外面看由左到右，角度是由大到小。
  for (const [index, side] of [4, 3, 2, 1, 0].entries()) {
    const [a, b] = [octagon(cx, cz, radius, side), octagon(cx, cz, radius, side - 1)];
    const wide = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const x = (wide - 2.3) / 2;
    facade(parts, a, b, {
      y: [0, 9.8], skin: boards, trim, corners: 'both',
      windows: [{ at: [x, 1.9, 2.3, 6], lights, life: lives[index] ?? 'lace', depth }],
    }, look);
    facade(parts, a, b, { y: [10.6, 19.2], skin: scales, trim, corners: 'both', windows: [{ at: [x, 12.2, 2.3, 5.2], lights, life: lives[(index + 2) % 5] ?? 'lace', depth }] }, look);
    along(parts, a, b, (piece, length) => {
      piece.trim.push(beam(-0.1, length + 0.1, 9.8, 10.6, 0, 0.3, trim.color), beam(-0.05, length + 0.05, 19.2, 20.8, 0, 0.18, trim.color), beam(-0.2, length + 0.2, 20.4, 20.8, 0, 0.7, trim.color));
    });
    stoneBase(parts, [a, b], ground, 0, BLUESTONE, look);
  }
  // 沒有窗的一面，接到東牆。
  facade(parts, octagon(cx, cz, radius, -1), octagon(cx, cz, radius, -2), { y: [-0.6, 20.8], skin: boards, trim }, { ...look, detail: 'low' });
  const eave = Array.from({ length: 8 }, (_, index) => octagon(cx, cz, radius + 1.35, index));
  const tip = at(cx, 34.6, cz);
  for (const [index, [ax, az]] of eave.entries()) {
    const [bx, bz] = eave[(index + 7) % 8] ?? [ax, az];
    parts.gravel.push(shingles([at(ax, 20.8, az), at(bx, 20.8, bz), tip, tip], slate, low ? [2.6, 20] : [0.8, 2], rng));
  }
  parts.trim.push(
    polygons([eave.map(([x, z]) => at(x, 20.78, z))], shade(trim.color, 0.75)),
    // 角樓的底：從人行道往上看，屋裡的光才不會從石基上面的縫漏出來。
    polygons([Array.from({ length: 8 }, (_, index) => octagon(cx, cz, radius - 0.02, index)).map(([x, z]) => at(x, 0.02, z))], 0x1b1714),
    turned([[0.3, 0], [0.16, 0.4], [0.3, 0.8], [0.1, 1.1], [0.05, 2.6], [0.01, 2.7]], cx, 34.2, cz, 0x4c6b5f, low ? 5 : 8),
  );
  cornerPipe(parts, [0.3, 19.7, -2.1], [1, -4.5], ground(1) + 0.2, shade(trim.color, 0.85), look);
}

// ── 灣區第一代的木瓦屋：一整面陡山牆 ─────────────────────────────────────

function shingled(parts: RainParts, { ground }: Site, { lampsLit, rng }: Look): void {
  // 在車子起點的後面，只有開場的空拍掃得到：一律用簡單的做法。
  const look: Look = { detail: 'low', lampsLit, rng };
  const shakes: Skin = { kind: 'shakes', color: 0x674531, second: 0x57402f };
  const trim: Trim = { color: 0x4a3426, sash: 0x8f9a86, width: 0.4 };
  const slate: readonly [number, number] = [0x4a4038, 0x584c42];
  const outline: readonly Spot[] = [[-0.2, 10.4], [17, 30.5], [34.2, 10.4]];
  const lights = [2, 3, 1] as const;
  const face = -2;
  const windows: WindowPlan[] = [
    { at: [14.6, 2.8, 14, 4.6], sashes: 6, lights, life: 'room' },
    { at: [9.4, 12.4, 15.2, 4.2], sashes: 6, lights, life: 'drapes' },
    { at: [14, 21.4, 6, 3.4], sashes: 2, lights, life: 'shade' },
  ];
  put(parts, [0, 0, face], 0, (side) => {
    clad(side, [0, 30], (y) => (y < 9.6 ? [1.2, 32.8] : under(outline, 1.2, 32.8)(y)), shakes, windows.map(({ at: [x, y, wide, tall] }) => [x, x + wide, y, y + tall] as const), look);
    for (const plan of windows) {
      addWindow(side, plan, [1.2, 32.8], trim, look);
    }
    side.trim.push(beam(1.2, 32.8, 10.2, 10.7, 0, 0.3, trim.color));
  });
  facade(parts, [1.2, -38], [1.2, face], { y: [0, 10.6], skin: shakes, trim, corners: 'right' }, look);
  facade(parts, [32.8, face], [32.8, -38], { y: [0, 10.6], skin: shakes, trim, corners: 'both' }, look);
  // 方的凸窗。
  for (const [a, b, wide] of [[[4, face], [4, 0.2], 0], [[4, 0.2], [11.6, 0.2], 6], [[11.6, 0.2], [11.6, face], 0]] as const) {
    facade(parts, a, b, { y: [0.8, 8.6], skin: shakes, trim, windows: wide > 0 ? [{ at: [0.8, 2.8, wide, 4.6], sashes: 3, lights, life: 'lace' }] : [] }, look);
  }
  parts.gravel.push(shingles([at(3.4, 8.5, 0.9), at(12.2, 8.5, 0.9), at(11.6, 10, face), at(4, 10, face)], slate, [1.2, 5], rng));
  parts.trim.push(only(block(3.4, 12.2, 8.2, 8.52, face, 0.9, trim.color), 'front', 'left', 'right', 'down'), only(block(4, 11.6, 0.6, 0.8, face, 0.2, trim.color), 'front', 'left', 'right', 'down'));
  stoneBase(parts, [[1.2, -38], [1.2, -1.95], [32.8, -1.95], [32.8, -38]], ground, 0, FIELDSTONE, look);
  profileRoof(parts, { outline, back: -39, front: 0.6, colors: slate, trim: trim.color, soffit: 0x4b382b, barge: 0.8, tails: 1.4 }, look);
  put(parts, [27.6, 14, -16], 0, (side) => stonePier(side, [0, 3], [-3, 0], [0, 18.6], look));
  cornerPipe(parts, [34, 10.2, -1], [32.95, -2.4], ground(33) + 0.2, 0x4d4a42, look);
}

/** 由西往東的七棟：地界的兩端、從街上上來的階梯（開口的西緣）與怎麼蓋。 */
export const HOUSES: readonly { readonly x0: number; readonly x1: number; readonly stair?: number; readonly build: (parts: RainParts, site: Site, look: Look) => void }[] = [
  { x0: -126, x1: -92, build: shingled },
  { x0: -92, x1: -58, stair: -84, build: foursquare },
  { x0: -58, x1: -24, stair: -50, build: queenAnne },
  { x0: -24, x1: 10, stair: -4, build: craftsman },
  { x0: 10, x1: 44, build: tudor },
  { x0: 44, x1: 76, stair: 52, build: dutchColonial },
  { x0: 76, x1: 101, build: cornerTower },
];

// ── 遠處的房子 ───────────────────────────────────────────────────────────

const FAR: readonly { readonly wall: number; readonly trim: number; readonly roof: number; readonly pitch: number }[] = [
  { wall: 0x8b8168, trim: 0xcfc7b2, roof: 0x4a4540, pitch: 0.9 },
  { wall: 0x65523f, trim: 0x8f9a86, roof: 0x45403a, pitch: 0.5 },
  { wall: 0x86806c, trim: 0xd2ccbc, roof: 0x42444a, pitch: 0 },
  { wall: 0x9a8a78, trim: 0x5a4636, roof: 0x50463e, pitch: 1.15 },
];

/** 遠處的一棟：牆、屋頂、幾扇亮著的窗。kind 挑顏色與屋頂的斜度（0 是四坡）；near 是街口對面的那一棟，牆上有一排一排的雨淋板。 */
export function farHouse(parts: RainParts, kind: number, width: number, { ground }: Site, { lampsLit, rng }: Look, near: boolean): void {
  const { wall, trim, roof, pitch } = FAR[kind % FAR.length] ?? { wall: 0x8b8168, trim: 0xcfc7b2, roof: 0x4a4540, pitch: 0.9 };
  const [x0, x1, eave] = [1.4, width - 1.4, pitch > 0.8 ? 12 : 18.5];
  const peak = eave + (width / 2) * pitch;
  const outline: readonly Spot[] = [[0, eave], [width / 2, peak], [width, eave]];
  const blank = near ? 0 : eave + 0.3;
  parts.stucco.push(
    only(block(x0, x1, ground(0) - 0.4, blank, -38, -1, near ? 0x7a7468 : wall), 'front', 'left', 'right'),
    ...(pitch > 0 ? [polygons([[at(x0, eave, -1), at(x1, eave, -1), at(width / 2, peak - 1.4, -1)]], wall)] : []),
  );
  const power = lampsLit ? 1 : 0.2;
  /** 一扇上下兩片的窗；side 是朝 +Z 的一面牆。 */
  const pane = (side: RainParts, x: number, y: number): void => {
    const tone = rng() < 0.62 ? power * (0.45 + 0.4 * rng()) : 0.02;
    side.trim.push(polygons([quad(x - 1.9, x + 1.9, y - 0.4, y + 5.3, 0.1)], trim));
    side.inside.push(tinge(plain(polygons([quad(x - 1.5, x + 1.5, y, y + 2.3, 0.15), quad(x - 1.5, x + 1.5, y + 2.5, y + 4.8, 0.15)], 0xffffff)), (_x, py) => [tone, tone * 0.62, tone * 0.3].map((part) => part * (py > y + 2.4 ? 1.15 : 0.8)) as unknown as Rgb));
  };
  const tall = pitch > 0.8;
  const planks = (side: RainParts, span: Spot): void => (near ? clad(side, [0, eave], () => span, { kind: 'boards', color: wall }, [], { detail: 'low', lampsLit, rng }) : undefined);
  put(parts, [0, 0, -1], 0, (side) => {
    planks(side, [x0, x1]);
    for (const [row, y] of (tall ? [2.4, 13.4] : [2.4, 12]).entries()) {
      for (const x of spread(x0 + 3, x1 - 3, 3).slice(row === 1 && tall ? 1 : 0, row === 1 && tall ? 3 : 4)) {
        pane(side, x, y);
      }
    }
  });
  // 朝西的側面：對著開上來的車；街口那一棟整面都看得到。
  put(parts, [x0, 0, 0], WEST, (side) => {
    planks(side, [-38, -1]);
    for (const y of tall ? [2.4] : [2.4, 12]) {
      for (const z of [-32, -20, -13, -5]) {
        pane(side, z, y);
      }
    }
    side.trim.push(only(block(-38, -1, eave - 1, eave, 0, 0.2, trim), 'front', 'down'), ...[-38, -1.6].map((z) => only(block(z, z + 0.6, 0, eave, 0, 0.12, trim), 'front')));
  });
  parts.brick.push(post(x0 + 5, x0 + 7.6, eave, peak + 4, -21, -18.4, 0x6d4438));
  if (pitch > 0) {
    const slopes = [[at(0, eave, -39), at(0, eave, 0.6), at(width / 2, peak, 0.6), at(width / 2, peak, -39)], [at(width, eave, 0.6), at(width, eave, -39), at(width / 2, peak, -39), at(width / 2, peak, 0.6)]];
    parts.gravel.push(polygons(slopes, [roof, shade(roof, 0.9)]));
    // 屋簷的底。
    parts.trim.push(polygons(slopes.map((slope) => slope.map(({ x, y, z }) => at(x, y - 0.3, z)).reverse()), shade(trim, 0.6)));
    const barge = (from: Spot, to: Spot): Vector3[] => [at(from[0], from[1] - 0.9, 0.62), at(to[0], to[1] - 0.9, 0.62), at(to[0], to[1] + 0.1, 0.62), at(from[0], from[1] + 0.1, 0.62)];
    parts.trim.push(polygons(edges(outline).map(([from, to]) => barge(from, to)), trim));
  } else {
    hipRoof(parts, [0, width, -39.5, 1.2], eave, 0.5, [roof, roof], trim, 0, rng);
  }
  parts.trim.push(only(block(2, width - 2, 9.4, 10, -1, 1.6, trim), 'front', 'left', 'right', 'up', 'down'), ...spread(3, width - 3, 3).map((x) => tube(0.3, 0.3, 9.4 - ground(x), x, ground(x), 1, trim, 5)));
}
