// 車道上的兩個棧板（clubSide.ts）與收貨口用到的棧板、紙箱。車子貼著它們開過去，所以是真的棧板：三根縱樑、上七片下五片的木條。
// 南邊那個卸了一半：膜割開了、手推車靠在箱子上；北邊那個還整個包著。兩個都不超出關卡裡的盒子。
// 單位是英尺；棧板的中心在原點、底在 y = 0，寬的一邊（40 吋）沿 x，長的一邊（48 吋）沿 z。
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { createRng, type Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { timber } from './backyardHouses';
import { knob } from './clubFront';
import { place, type SideParts } from './clubSideKit';
import { pick } from './interiorKit';
import { bar, block, lerp, only, polygons, shade, type BoxFace, type Point } from './partShapes';
import type { BuildingBlock } from './storefrontKit';
import { pipe } from './tubes';

type Span = readonly [number, number];

/** 棧板的一半寬、一半長、面板的高度。 */
const [HALF_X, HALF_Z, DECK] = [1.665, 2, 0.405];
const WOODS = [0xb59a72, 0xa68a63, 0xc2a981, 0x96795a, 0xa99a84] as const;
const KRAFT = [0xa9845a, 0xb08c62, 0x9f7b52, 0xb39268] as const;
const TAPE = 0xc6a878;
/** 印的字、貼的標籤、標籤上的條碼各浮在紙箱外面多少：遠遠看不會閃，又都還在膜的裡面。 */
const [INK, LABEL, BARCODE] = [0.022, 0.034, 0.05];

/** 一個棧板。plain：疊在一起的空棧板，中間的東西看不到，只畫外圍。 */
export function pallet(parts: SideParts, detail: VehicleDetail, rng: Rng, plain = false): void {
  const wood = pick(rng, WOODS, WOODS[0]);
  const board = (x: Span, y: Span, z: Span, ...faces: readonly BoxFace[]): void => {
    parts.wood.push(timber(x, y, z, wood, rng, ...faces));
  };
  const around = ['front', 'back', 'left', 'right'] as const;
  if (detail === 'low') {
    board([-HALF_X, HALF_X], [0.35, DECK], [-HALF_Z, HALF_Z], ...around, 'up');
    for (const x of [-1.6, 0, 1.6]) {
      board([x - 0.063, x + 0.063], [0, 0.35], [-HALF_Z, HALF_Z], ...around);
    }
    return;
  }
  // 上面七片：兩頭的寬；下面五片。
  for (const [index, middle] of [-1.77, -1.17, -0.585, 0, 0.585, 1.17, 1.77].entries()) {
    const half = index === 0 || index === 6 ? 0.23 : 0.145;
    const slip = 0.03 * (rng() - 0.5);
    board([-HALF_X + slip, HALF_X + slip], [0.35, DECK], [middle - half, middle + half], ...around, 'up');
  }
  for (const middle of plain ? [-1.77, 1.77] : [-1.77, -0.7, 0, 0.7, 1.77]) {
    const half = Math.abs(middle) > 1 ? 0.23 : 0.145;
    board([-HALF_X, HALF_X], [0, 0.055], [middle - half, middle + half], 'front', 'back', 'left', 'right', 'up');
  }
  // 縱樑：下面有兩個缺口，堆高機從旁邊也叉得進去。
  for (const x of [-1.6, 0, 1.6]) {
    const side = [x - 0.063, x + 0.063] as const;
    if (plain && x === 0) {
      board(side, [0.055, 0.35], [-HALF_Z, HALF_Z], 'front', 'back');
      continue;
    }
    board(side, [0.18, 0.35], [-HALF_Z, HALF_Z], ...around, 'down');
    for (const [z0, z1] of [[-HALF_Z, -1.5], [-0.75, 0.75], [1.5, HALF_Z]] as const) {
      board(side, [0.055, 0.18], [z0, z1], ...around);
    }
  }
}

/** 紙箱的一面：u 往右、v 往上，各以呎計；從這一面的左下角算。 */
interface CartonFace {
  readonly origin: Vector3;
  readonly right: Vector3;
  readonly wide: number;
  readonly high: number;
}

const FACES = { front: [1, 0, 0], back: [-1, 0, 0], right: [0, 0, -1], left: [0, 0, 1] } as const satisfies Partial<Record<BoxFace, Point>>;
type Side = keyof typeof FACES;

function faceOf(side: Side, [x0, x1]: Span, y0: number, y1: number, [z0, z1]: Span): CartonFace {
  const corner = { front: [x0, z1], back: [x1, z0], right: [x1, z1], left: [x0, z0] }[side] as unknown as Span;
  return { origin: new Vector3(corner[0], y0, corner[1]), right: new Vector3(...FACES[side]), wide: side === 'front' || side === 'back' ? x1 - x0 : z1 - z0, high: y1 - y0 };
}

/** 印在箱子上的東西：膠帶、兩個向上的箭頭、一行看不清楚的字、提把的洞、貼歪的標籤與條碼；一批貨用一種墨。 */
function print({ origin, right, wide, high }: CartonFace, ink: number, rng: Rng): BufferGeometry {
  const out = right.clone().cross(new Vector3(0, 1, 0));
  const at = (u: number, v: number, lift: number): Vector3 => origin.clone().addScaledVector(right, u).add(new Vector3(0, v, 0)).addScaledVector(out, lift);
  const patch = (u: number, v: number, w: number, h: number, lift: number): Vector3[] => [at(u, v, lift), at(u + w, v, lift), at(u + w, v + h, lift), at(u, v + h, lift)];
  const faces: Vector3[][] = [patch(wide / 2 - 0.1, high - 0.24, 0.2, 0.24, INK)];
  const colors = [TAPE];
  const add = (face: Vector3[], tone: number): void => {
    faces.push(face);
    colors.push(tone);
  };
  const mirrored = rng() < 0.4;
  // 有提把洞的那一面不印箭頭，標籤也不貼在洞上。
  const handle = wide < 1.5 && high > 0.95 && rng() < 0.45;
  if (handle) {
    const [u, v] = [wide / 2, high * 0.66];
    const hole = [[-0.16, -0.03], [-0.13, -0.05], [0.13, -0.05], [0.16, -0.03], [0.16, 0.03], [0.13, 0.05], [-0.13, 0.05], [-0.16, 0.03]] as const;
    add(hole.map(([du, dv]) => at(u + du, v + dv, INK)), 0x1c140d);
  } else if (rng() < 0.55) {
    const [u, v] = [mirrored ? 0.12 : wide - 0.42, high * (0.46 + 0.1 * rng())];
    for (const shift of [0, 0.17]) {
      add([at(u + shift - 0.02, v + 0.14, INK), at(u + shift + 0.12, v + 0.14, INK), at(u + shift + 0.05, v + 0.25, INK)], ink);
      add(patch(u + shift + 0.03, v, 0.04, 0.14, INK), ink);
    }
    add(patch(u - 0.02, v - 0.06, 0.31, 0.025, INK), ink);
  }
  if (rng() < 0.6) {
    const [u, v] = [mirrored ? wide * 0.5 : 0.1, high * (0.14 + 0.1 * rng())];
    add(patch(u, v, wide * (0.26 + 0.18 * rng()), 0.06, INK), ink);
    add(patch(u, v + 0.11, wide * (0.16 + 0.18 * rng()), 0.04, INK), ink);
  }
  if (!handle && rng() < 0.45) {
    // 標籤貼在箭頭的另一邊。
    const [u, v] = [mirrored ? wide - 0.52 - 0.1 * rng() : 0.1 + 0.12 * rng(), high * (0.44 + 0.14 * rng())];
    add(patch(u, v, 0.4, 0.3, LABEL), 0xd9d5c9);
    for (const bar of [0.04, 0.09, 0.12, 0.18, 0.23, 0.26, 0.31]) {
      add(patch(u + bar, v + 0.04, 0.02 + 0.015 * rng(), 0.12, BARCODE), 0x2b2a28);
    }
    add(patch(u + 0.04, v + 0.21, 0.24, 0.03, BARCODE), 0x6a6862);
  }
  return polygons(faces, colors);
}

/** 一個紙箱，只畫外面看得到的面（sides）；top：上面也看得到，中間一條封箱膠帶。ink 是印在上面的墨。 */
export function carton(parts: SideParts, x: Span, [y0, y1]: Span, z: Span, color: number, rng: Rng, detail: VehicleDetail, sides: readonly Side[], top: boolean, ink = 0x47351f): void {
  const gap = 0.012 + 0.012 * rng();
  const inset = ([from, to]: Span): Span => [from + gap, to - gap];
  const [ax, az] = [inset(x), inset(z)];
  const paper = shade(color, 0.9 + 0.2 * rng());
  parts.matte.push(only(block(ax[0], ax[1], y0 + 0.01, y1 - (top ? 0.03 : 0.008), az[0], az[1], paper), ...sides, ...(top ? (['up'] as const) : [])));
  if (top) {
    const middle = (ax[0] + ax[1]) / 2;
    parts.matte.push(only(block(middle - 0.1, middle + 0.1, y1 - 0.02, y1, az[0], az[1], TAPE), 'up'));
  }
  if (detail === 'high') {
    parts.matte.push(...sides.map((side) => print(faceOf(side, ax, y0, y1 - 0.01, az), ink, rng)));
  }
}

/** 一層紙箱：多高、左右與前後從哪裡切開（0–1）、紙與墨的顏色。 */
interface Layer {
  readonly high: number;
  readonly across: readonly number[];
  readonly along: readonly number[];
  readonly color: number;
  readonly ink?: number;
}

/** 一疊紙箱：一層一層換排法，像疊磚；只畫外圍的箱子。裡面一塊深色的，箱縫才是暗的。回傳頂面的高度。 */
function stack(parts: SideParts, [x0, x1]: Span, [z0, z1]: Span, bottom: number, layers: readonly Layer[], detail: VehicleDetail, rng: Rng): number {
  let y = bottom;
  for (const [level, { high, across, along, color, ink }] of layers.entries()) {
    const slip = 0.03 * (rng() - 0.5);
    for (const [column, a] of across.slice(0, -1).entries()) {
      for (const [row, c] of along.slice(0, -1).entries()) {
        const x = [lerp(x0, x1, a) + slip, lerp(x0, x1, across[column + 1] ?? 1) + slip] as const;
        const z = [lerp(z0, z1, c), lerp(z0, z1, along[row + 1] ?? 1)] as const;
        const sides: Side[] = [];
        if (column === 0) sides.push('left');
        if (column === across.length - 2) sides.push('right');
        if (row === 0) sides.push('back');
        if (row === along.length - 2) sides.push('front');
        const top = level === layers.length - 1;
        if (sides.length > 0 || top) {
          carton(parts, x, [y, y + high], z, color, rng, detail, sides, top, ink);
        }
      }
    }
    y += high;
  }
  parts.matte.push(only(block(x0 + 0.06, x1 - 0.06, bottom, y - 0.03, z0 + 0.06, z1 - 0.06, 0x3a2c1e), 'front', 'back', 'left', 'right'));
  return y;
}

/**
 * 一片收縮膜：一格一格的網，法線一行一行往左右歪，太陽照到才有一道一道直的反光。
 * @param at 網上的一點（u 沿著繞的方向、v 往上，0–1）
 * @param strength 那一點有多白
 */
function film(columns: number, rows: number, at: (u: number, v: number) => Point, strength: (u: number, v: number) => number, rng: Rng): BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (let column = 0; column <= columns; column += 1) {
    for (let row = 0; row <= rows; row += 1) {
      const [u, v] = [column / columns, row / rows];
      positions.push(...at(u, v));
      colors.push(1, 1, 1, strength(u, v));
      if (column < columns && row < rows) {
        const a = column * (rows + 1) + row;
        indices.push(a, a + rows + 1, a + rows + 2, a, a + rows + 2, a + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const normals = geometry.getAttribute('normal');
  const alpha = geometry.getAttribute('color');
  const up = new Vector3(0, 1, 0);
  for (let column = 0; column <= columns; column += 1) {
    const [lean, streak] = [(rng() - 0.5) * 1.5, 0.45 + 1.1 * rng()];
    for (let row = 0; row <= rows; row += 1) {
      const index = column * (rows + 1) + row;
      const normal = new Vector3().fromBufferAttribute(normals, index).applyAxisAngle(up, lean + (rng() - 0.5) * 0.5);
      normal.y += (rng() - 0.32) * 0.8;
      normal.normalize();
      normals.setXYZ(index, normal.x, normal.y, normal.z);
      alpha.setW(index, alpha.getW(index) * streak);
    }
  }
  return geometry;
}

/** 繞著一疊貨走一圈的路（四個角磨圓）：給 0–1，回傳 x、z。 */
function around([x0, x1]: Span, [z0, z1]: Span): (u: number) => Span {
  const cut = 0.09;
  const corners = [[x1 - cut, z1], [x1, z1 - cut], [x1, z0 + cut], [x1 - cut, z0], [x0 + cut, z0], [x0, z0 + cut], [x0, z1 - cut], [x0 + cut, z1]] as const;
  const lengths = corners.map(([x, z], index) => {
    const [nextX, nextZ] = corners[(index + 1) % corners.length] ?? [x, z];
    return Math.hypot(nextX - x, nextZ - z);
  });
  const total = lengths.reduce((sum, length) => sum + length, 0);
  return (u) => {
    let left = (u % 1) * total;
    for (const [index, length] of lengths.entries()) {
      if (left <= length) {
        const [a, b] = [corners[index] ?? corners[0], corners[(index + 1) % corners.length] ?? corners[0]];
        return [lerp(a[0], b[0], left / length), lerp(a[1], b[1], left / length)];
      }
      left -= length;
    }
    return corners[0];
  };
}

/** 膜斜斜地一圈一圈往上繞：疊到兩層的地方比較白。 */
const spiral = (u: number, v: number): number => {
  const turn = (v * 5.2 - u + 6) % 1;
  return turn < 0.24 ? 0.24 : 0.11;
};

/** 整個包著的一板貨。 */
function wrapped(parts: SideParts, detail: VehicleDetail, rng: Rng): void {
  pallet(parts, detail, rng);
  const [x, z] = [[-1.6, 1.6], [-1.9, 1.9]] as const;
  const thirds = [0, 1 / 3, 2 / 3, 1];
  const top = stack(
    parts,
    x,
    z,
    DECK,
    [
      { high: 1.05, across: [0, 0.5, 1], along: thirds, color: KRAFT[0] },
      { high: 1.05, across: [0, 0.42, 1], along: [0, 0.5, 1], color: KRAFT[1], ink: 0x8a3226 },
      { high: 0.86, across: [0, 0.5, 1], along: [0, 0.25, 0.5, 0.75, 1], color: 0xb9b8ad, ink: 0x2f5686 },
      { high: 1.05, across: [0, 0.5, 1], along: thirds, color: KRAFT[3] },
      { high: 0.7, across: thirds, along: [0, 0.4, 1], color: KRAFT[2] },
    ],
    detail,
    rng,
  );
  const path = around([-1.68, 1.68], [-1.975, 1.975]);
  const [columns, rows] = detail === 'low' ? [16, 2] : [52, 10];
  const hug = (u: number, v: number): Point => {
    const [px, pz] = path(u);
    const pull = 1 - 0.012 * Math.sin(v * 21 + u * 40);
    return [px * pull, lerp(0.22, top + 0.02, v), pz * pull];
  };
  parts.film.push(
    film(columns, rows, hug, spiral, rng),
    // 上緣往裡折的一圈。
    film(columns, 1, (u, v) => {
      const [px, pz] = path(u);
      const fold = 1 - v * (0.16 + 0.05 * Math.sin(u * 60));
      return [px * fold, top + 0.02 + 0.03 * v, pz * fold];
    }, (_, v) => 0.3 * (1 - v), rng),
  );
}

/** 手推車：兩根彎過去當把手的鋼管、橫檔、墊在箱子下面的鐵板、兩個胎。站在棧板上，微微靠著箱子（−Z）。 */
function handTruck(parts: SideParts, x: number, z: number, detail: VehicleDetail): void {
  const [red, dark] = [0xa5352a, 0x202224];
  const sides = detail === 'low' ? 5 : 8;
  const lean = (y: number): number => z - (y - DECK) * 0.045;
  const at = (dx: number, y: number, out = 0): Point => [x + dx, y, lean(y) + out];
  const left = [at(-0.52, DECK + 0.12), at(-0.52, 4.05), at(-0.46, 4.28, 0.06), at(-0.3, 4.46, 0.2)];
  const right = [at(0.3, 4.46, 0.2), at(0.46, 4.28, 0.06), at(0.52, 4.05), at(0.52, DECK + 0.12)];
  parts.trim.push(
    pipe([...left, ...right], 0.05, red, sides, 'open'),
    ...[1, 1.75, 2.5, 3.3].map((y) => bar(at(-0.5, y), at(0.5, y), 0.07, red)),
    bar(at(0, 1), at(0, 3.3), 0.06, red),
    only(block(x - 0.62, x + 0.62, DECK + 0.02, DECK + 0.06, z - 0.62, z + 0.04, 0x8d9190), 'up', 'back', 'left', 'right'),
    only(block(x - 0.62, x + 0.62, DECK + 0.02, DECK + 0.42, z - 0.02, z + 0.03, 0x8d9190), 'front', 'back', 'left', 'right', 'up'),
    pipe([at(-0.3, 4.46, 0.2), at(0.3, 4.46, 0.2)], 0.065, dark, sides),
  );
  const [axle, radius] = [DECK + 0.4, 0.4];
  for (const side of [-1, 1]) {
    const wheel = (r: number, from: number, to: number, color: number): BufferGeometry =>
      knob(0, 0, from, to, r, color, detail === 'low' ? 9 : 18).rotateY((side * Math.PI) / 2).translate(x + side * 0.56, axle, z + 0.42);
    parts.matte.push(wheel(radius, 0, 0.26, dark));
    parts.trim.push(wheel(radius * 0.56, 0.02, 0.275, 0xb9b6aa));
    parts.trim.push(
      bar([x + side * 0.5, axle, z + 0.42], [x + side * 0.5, 1.75, lean(1.75)], 0.06, red),
      bar([x + side * 0.5, axle, z + 0.42], [x + side * 0.5, DECK + 0.25, z], 0.06, red),
    );
  }
  parts.trim.push(bar([x - 0.58, axle, z + 0.42], [x + 0.58, axle, z + 0.42], 0.06, 0x6d7070));
}

/** 卸了一半的一板貨：北半還疊著，膜從割開的地方垂下來；南半剩一個箱子與手推車。 */
function halfUnloaded(parts: SideParts, detail: VehicleDetail, rng: Rng): void {
  pallet(parts, detail, rng);
  const [x, z] = [[-1.6, 1.6], [-1.9, 0.06]] as const;
  const top = stack(
    parts,
    x,
    z,
    DECK,
    [
      { high: 1.1, across: [0, 0.5, 1], along: [0, 0.5, 1], color: KRAFT[1] },
      { high: 1.1, across: [0, 1 / 3, 2 / 3, 1], along: [0, 0.5, 1], color: KRAFT[0] },
      { high: 1.1, across: [0, 0.5, 1], along: [0, 0.5, 1], color: KRAFT[1] },
    ],
    detail,
    rng,
  );
  // 還沒搬走的那個被拉歪了一點；旁邊先放一個在最上面。
  carton(parts, [-1.52, 0.02], [DECK, DECK + 1.1], [0.5, 1.5], KRAFT[2], rng, detail, ['front', 'left', 'right', 'back'], true);
  carton(parts, [-1.3, 0.3], [top - 0.03, top + 0.77], [-1.6, -0.5], 0x9fa99a, rng, detail, ['front', 'left', 'right', 'back'], true);
  handTruck(parts, 0.88, 0.78, detail);

  const [columns, rows] = detail === 'low' ? [9, 2] : [30, 8];
  const path = around([-1.68, 1.68], [-1.975, 0.12]);
  // 割開以後還掛在南面的上緣、垂下來的一片：一道一道直的皺褶。
  const hanging = (u: number, v: number): Point => [
    lerp(-1.62, -0.15, u),
    lerp(top - 1.35 - 0.45 * Math.sin(u * 5), top + 0.03, v),
    0.11 + 0.035 * Math.sin(u * 23 + v * 3) + 0.05 * Math.sin(v * 5),
  ];
  // 從東南角繞過北邊到西南角就停：南面割開了，割口的邊鬆鬆地翹著。
  const loose = (u: number): number => Math.max(0, 1 - Math.min(u, 1 - u) * 14);
  parts.film.push(
    film(columns, rows, (u, v) => {
      const [px, pz] = path(u * 0.7);
      return [px * (1 - 0.02 * loose(u)), lerp(0.24, top + 0.02 - 0.5 * loose(u) * rng(), v), pz + 0.12 * loose(u) * Math.sin(v * 9 + u * 30)];
    }, (u, v) => spiral(u, v) + 0.1 * loose(u), rng),
    film(detail === 'low' ? 3 : 12, detail === 'low' ? 2 : 7, hanging, (u, v) => (0.16 + 0.1 * v) * Math.min(1, 5 * (1 - u) + 0.3), rng),
  );
}

/** 車道上的兩個；位置照關卡的 pallet：卸了一半的、還包著的。 */
const [OPENED, SEALED] = [[9.5, 0, 5], [9.5, 0, -4]] as const satisfies readonly Point[];
/** 擋鏡頭的方塊：疊起來比車高。 */
export const PALLET_BLOCKS: readonly BuildingBlock[] = [OPENED, SEALED].map(([x, , z]) => ({
  x0: x - 1.7,
  x1: x + 1.7,
  front: z + HALF_Z,
  back: z - HALF_Z,
  top: 5.1,
}));

export function lanePallets(parts: SideParts, detail: VehicleDetail): void {
  place(parts, 0, OPENED, (side) => halfUnloaded(side, detail, createRng(0x4e1)));
  place(parts, 0, SEALED, (side) => wrapped(side, detail, createRng(0x4e2)));
}

/** 收貨口旁邊疊著等人來收的空棧板，每一個都歪一點。 */
export function emptyPallets(parts: SideParts, [x, y, z]: Point, count: number, detail: VehicleDetail, rng: Rng): void {
  for (let level = 0; level < count; level += 1) {
    const spot: Point = [x + 0.16 * (rng() - 0.5), y + level * (DECK + 0.004), z + 0.2 * (rng() - 0.5)];
    place(parts, Math.PI / 2 + 0.05 * (rng() - 0.5), spot, (side) => pallet(side, detail, rng, level < count - 1));
  }
}
