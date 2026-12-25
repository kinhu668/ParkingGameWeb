// 停車場盡頭的一排店面（第 1 關）：左邊紅磚的五金行、中間的超市、右邊的洗衣店與咖啡館。全部用程式組出來，
// 依材質合併成一種一個網格，顏色在頂點上。玻璃後面的店內在 storefrontInterior.ts。
// 單位是英尺，最後整組換成公尺。本地座標：正面的外緣是 z = 0、朝 +Z（停車場）；x 往看的人的右手邊，原點在整排的中點；
// y = 0 是店前走道的頂面。除了雨遮（最多伸出 6 ft、底面離地 9 ft 以上）與招牌（最多 1 ft），牆上的東西都不超過 z = 0。
// 走道由關卡鋪：牆、門與櫥窗退在 z = 0 後面最多 3 ft，走道要鋪到那裡；店前的擺設都在 z = 3 ft 以內。
import {
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Vector3,
  type Material,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng, type Rng } from '../core/rng';
import { ftToM } from '../core/units';
import { signText } from '../level/environmentSigns';
import { createScenerySurface } from '../materials/surfaceMaterial';
import { SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import type { VehicleDetail } from '../render/quality';
import { createLeafMaterial } from './foliage';
import { createBinGeometry, tinted } from './lotProps';
import { shoppingCartParts } from './obstacleMeshes';
import { occluderBox, registerCameraBlockers } from './occluders';
import { bar, block, cylinder, only, type Point } from './partShapes';
import {
  cafeInterior,
  createInteriorMaterial,
  createStorefrontGlass,
  glowing,
  hardwareInterior,
  laundryInterior,
  marketInterior,
  poster,
} from './storefrontInterior';
import { drips, polygons, shade, shrub } from './victorianHouse';

/**
 * 一種材質一個網格。trim 是烤漆的金屬（窗框、雨遮、招牌的外框、壓頂），metal 是舊的、掉漆的鐵件；matte 是布、木頭、塑膠與招牌的底板；
 * letters 是招牌的立體字；inside 是不受場景光影響的店內與燈泡。
 */
const KINDS = ['stucco', 'brick', 'stone', 'gravel', 'trim', 'metal', 'matte', 'letters', 'inside', 'glass', 'leaves', 'stains'] as const;
type Kind = (typeof KINDS)[number];
type Parts = Record<Kind, BufferGeometry[]>;

/** 每一棟往後多深，以及三棟的範圍與高度（擋鏡頭的方塊也用這張表）。 */
const DEPTH_FT = 45;
const HARDWARE = { x0: -103.5, x1: -34.5, top: 19, deck: 16 } as const;
const MARKET = { x0: -34.5, x1: 34.5, top: 21, deck: 18 } as const;
const TENANTS = { x0: 34.5, x1: 103.5, top: 17.5, deck: 14.8 } as const;
/** 超市中間高起來的那一段。 */
const RAISED = { half: 18.5, top: 26, deck: 23.4, back: -14 } as const;

/** 雨遮的範圍：底下的牆與東西照到的天光比較少（shadeUnderCovers）。 */
const COVERS = [
  { x0: -85.4, x1: -36, y: 10.2 },
  { x0: -30.6, x1: -18.5, y: 10 },
  { x0: -16.4, x1: 16.4, y: 10.2 },
  { x0: 18.5, x1: 33, y: 10 },
  { x0: 36.6, x1: 67.4, y: 9.7 },
  { x0: 71.2, x1: 101.8, y: 9.9 },
] as const;

const ALUMINIUM = 0x8d877b;
const DARK_STEEL = 0x25292b;
const MEMBRANE = 0xbdb8aa;

// ── 共用的形狀 ───────────────────────────────────────────────────────────

/** 朝 +Z 的一片矩形。 */
function panel(x0: number, x1: number, y0: number, y1: number, z: number, color: number): BufferGeometry {
  return polygons([[new Vector3(x0, y0, z), new Vector3(x1, y0, z), new Vector3(x1, y1, z), new Vector3(x0, y1, z)]], color);
}

/** 直立的圓管（沒有上下兩個圓面），底在 y。 */
function tube(top: number, bottom: number, height: number, x: number, y: number, z: number, color: number, segments: number): BufferGeometry {
  return tinted(new CylinderGeometry(top, bottom, height, segments, 1, true).translate(x, y + height / 2, z), color);
}

/** 朝上的一片圓。 */
function disc(radius: number, x: number, y: number, z: number, color: number, segments: number): BufferGeometry {
  return tinted(new CircleGeometry(radius, segments).rotateX(-Math.PI / 2).translate(x, y, z), color);
}

/** 牆上的一個洞：左、右、下、上。 */
type Opening = readonly [number, number, number, number];

/** 朝 +Z 的一片牆，扣掉開口；開口四周往裡有 reveal 那麼深的側面。頂點落在開口的邊上，雨遮下的陰影漸層才畫得出來。 */
function wall(
  [x0, x1, y0, y1]: Opening,
  z: number,
  color: number,
  openings: readonly Opening[] = [],
  reveal = 1.4,
): BufferGeometry {
  const cuts = (values: readonly number[]): number[] => [...new Set(values)].sort((a, b) => a - b);
  const xs = cuts([x0, x1, ...openings.flatMap(([left, right]) => [left, right])]);
  const ys = cuts([y0, y1, ...openings.flatMap(([, , low, high]) => [low, high])]);
  const faces: Vector3[][] = [];
  const at = (x: number, y: number, back = 0): Vector3 => new Vector3(x, y, z - back);
  for (const [column, left] of xs.slice(0, -1).entries()) {
    const right = xs[column + 1] ?? left;
    for (const [row, low] of ys.slice(0, -1).entries()) {
      const high = ys[row + 1] ?? low;
      const open = openings.some(([a, b, c, d]) => left >= a && right <= b && low >= c && high <= d);
      if (!open) {
        faces.push([at(left, low), at(right, low), at(right, high), at(left, high)]);
      }
    }
  }
  for (const [a, b, c, d] of openings) {
    faces.push(
      [at(a, c), at(a, c, reveal), at(a, d, reveal), at(a, d)],
      [at(b, c, reveal), at(b, c), at(b, d), at(b, d, reveal)],
      [at(a, d, reveal), at(b, d, reveal), at(b, d), at(a, d)],
      [at(a, c), at(b, c), at(b, c, reveal), at(a, c, reveal)],
    );
  }
  return polygons(faces, color);
}

/** 粉刷牆的分割縫：一條細的暗線。 */
function joint(x0: number, x1: number, y0: number, y1: number, z: number, wallColor: number): BufferGeometry {
  return panel(x0, x1, y0, y1, z + 0.012, shade(wallColor, 0.5));
}

/** 牆腳的石塊：一皮一皮錯縫，每塊深淺不同；縫露出後面比較暗的底。 */
function stoneBase(
  [x0, x1, height]: readonly [number, number, number],
  z0: number,
  z1: number,
  color: number,
  detail: VehicleDetail,
  rng: Rng,
): BufferGeometry[] {
  const parts = [only(block(x0 + 0.03, x1 - 0.03, 0, height, z0, z1 - 0.05, shade(color, 0.55)), 'front', 'left', 'right')];
  const courses = Math.max(1, Math.round(height / 0.68));
  const tall = height / courses;
  const length = detail === 'low' ? x1 - x0 : 1.36;
  for (let course = 0; course < courses; course += 1) {
    for (let x = x0 - (course % 2) * length * 0.5; x < x1 - 0.05; x += length) {
      const [left, right] = [Math.max(x, x0) + 0.02, Math.min(x + length, x1) - 0.02];
      if (right - left > 0.1) {
        const stone = block(left, right, course * tall + 0.02, (course + 1) * tall - 0.02, z0, z1, shade(color, 0.86 + 0.24 * rng()));
        // 轉角的那兩塊看得到側面，中間的只看得到正面。
        parts.push(x <= x0 || x + length >= x1 ? only(stone, 'front', 'left', 'right') : only(stone, 'front'));
      }
    }
  }
  return parts;
}

/** 一片鋁框玻璃：xs 是直的框、ys 是橫的框（都含兩端）。 */
function glazing(
  parts: Parts,
  z: number,
  xs: readonly number[],
  ys: readonly number[],
  color: number,
  width = 0.2,
  depth = 0.4,
): void {
  const [left, right, low, high] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  parts.glass.push(panel(left, right, low, high, z, 0xffffff));
  for (const x of xs) {
    parts.trim.push(only(block(x - width / 2, x + width / 2, low, high, z - depth / 2, z + depth / 2, color), 'front', 'left', 'right'));
  }
  for (const y of ys) {
    parts.trim.push(only(block(left, right, y - width / 2, y + width / 2, z - depth / 2 + 0.03, z + depth / 2 - 0.03, color), 'front', 'up', 'down'));
  }
}

/** 一扇玻璃門：四邊的框、推桿、直的把手。handleX 是把手那一側的位置。 */
function glassDoor(parts: Parts, x0: number, x1: number, height: number, z: number, color: number, handleX: number): void {
  const rail = 0.26;
  parts.glass.push(panel(x0, x1, 0, height, z, 0xffffff));
  parts.trim.push(
    only(block(x0, x0 + rail, 0, height, z - 0.1, z + 0.1, color), 'front', 'left', 'right'),
    only(block(x1 - rail, x1, 0, height, z - 0.1, z + 0.1, color), 'front', 'left', 'right'),
    only(block(x0, x1, 0, 0.75, z - 0.09, z + 0.09, color), 'front', 'up'),
    only(block(x0, x1, height - rail, height, z - 0.09, z + 0.09, color), 'front', 'down'),
    only(block(x0 + rail, x1 - rail, 3.35, 3.5, z + 0.12, z + 0.2, 0xb9b7af), 'front', 'up', 'down'),
    only(block(handleX - 0.05, handleX + 0.05, 2.9, 4.4, z + 0.2, z + 0.28, 0xc9c7bf), 'front', 'left', 'right'),
  );
}

// ── 招牌的立體字 ─────────────────────────────────────────────────────────

/** 一道筆畫：中心線上的點（字高 = 1）。兩個點的是直筆或斜筆，更多點的是彎的。 */
type Stroke = readonly (readonly [number, number])[];

interface Glyph {
  readonly width: number;
  readonly strokes: readonly Stroke[];
}

/** 用得到的字母：粗的、略窄的無襯線體。steps 是半圓分成幾段。 */
function glyphTable(steps: number): Readonly<Record<string, Glyph>> {
  const bend = (x: number, y: number, rx: number, ry: number, from: number, to: number): [number, number][] =>
    Array.from({ length: steps + 1 }, (_, index) => {
      const angle = ((from + ((to - from) * index) / steps) * Math.PI) / 180;
      return [x + rx * Math.cos(angle), y + ry * Math.sin(angle)];
    });
  const stem: Stroke = [[0.1, 0], [0.1, 1]];
  const flat = (y: number, to: number): Stroke => [[0.02, y], [to, y]];
  /** 從直筆往右凸出的半圈（B、D、P、R）。 */
  const bowl = (low: number, high: number, reach: number, rx: number): Stroke => [
    [0.05, high],
    ...bend(reach, (low + high) / 2, rx, (high - low) / 2, 90, -90),
    [0.05, low],
  ];
  const [low, high] = [0.09, 0.91];
  const upper = bend(0.31, 0.66, 0.21, 0.25, 0, 180);
  const under = bend(0.31, 0.34, 0.21, 0.25, 180, 360);
  return {
    A: { width: 0.72, strokes: [[[0.11, 0], [0.36, 1]], [[0.61, 0], [0.36, 1]], [[0.2, 0.25], [0.52, 0.25]]] },
    B: { width: 0.63, strokes: [stem, bowl(0.5, high, 0.32, 0.19), bowl(low, 0.5, 0.32, 0.21)] },
    C: { width: 0.61, strokes: [[...upper, ...under]] },
    D: { width: 0.64, strokes: [stem, [[0.05, high], ...bend(0.3, 0.64, 0.24, 0.27, 90, 0), ...bend(0.3, 0.36, 0.24, 0.27, 0, -90), [0.05, low]]] },
    E: { width: 0.54, strokes: [stem, flat(high, 0.52), flat(0.5, 0.47), flat(low, 0.52)] },
    F: { width: 0.53, strokes: [stem, flat(high, 0.52), flat(0.48, 0.46)] },
    H: { width: 0.63, strokes: [stem, [[0.53, 0], [0.53, 1]], flat(0.5, 0.6)] },
    I: { width: 0.2, strokes: [stem] },
    K: { width: 0.66, strokes: [stem, [[0.13, 0.32], [0.54, 1]], [[0.55, 0], [0.29, 0.6]]] },
    L: { width: 0.52, strokes: [stem, flat(low, 0.51)] },
    M: { width: 0.82, strokes: [stem, [[0.72, 0], [0.72, 1]], [[0.12, 1], [0.41, 0.2]], [[0.7, 1], [0.41, 0.2]]] },
    N: { width: 0.65, strokes: [stem, [[0.55, 0], [0.55, 1]], [[0.12, 1], [0.53, 0]]] },
    O: { width: 0.62, strokes: [[...upper, ...under, [0.52, 0.66]]] },
    P: { width: 0.61, strokes: [stem, bowl(0.44, high, 0.31, 0.2)] },
    R: { width: 0.64, strokes: [stem, bowl(0.46, high, 0.31, 0.2), [[0.53, 0], [0.32, 0.5]]] },
    S: {
      width: 0.61,
      strokes: [[[0.51, 0.68], ...bend(0.305, 0.705, 0.205, 0.205, 0, 270), ...bend(0.305, 0.295, 0.205, 0.205, 90, -180).slice(1), [0.1, 0.32]]],
    },
    T: { width: 0.58, strokes: [flat(high, 0.56), [[0.29, 0], [0.29, 1]]] },
    U: { width: 0.62, strokes: [[[0.1, 1], ...under, [0.52, 1]]] },
    W: { width: 0.94, strokes: [[[0.1, 1], [0.28, 0]], [[0.47, 0.9], [0.28, 0]], [[0.47, 0.9], [0.66, 0]], [[0.84, 1], [0.66, 0]]] },
    "'": { width: 0.2, strokes: [[[0.1, 0.66], [0.1, 1]]] },
    ' ': { width: 0.3, strokes: [] },
  };
}

interface Lettering {
  /** 橫向的中心、字底、貼著的牌面。 */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly height: number;
  readonly depth: number;
  readonly color: number;
  /** 字距（字高的倍數）。 */
  readonly tracking?: number;
}

/** 一行立體字；low 只有正面。 */
function lettering(text: string, { x, y, z, height, depth, color, tracking = 0.13 }: Lettering, detail: VehicleDetail): BufferGeometry {
  const table = glyphTable(detail === 'low' ? 4 : 10);
  const glyphs = [...text].map((letter): Glyph => {
    const glyph = table[letter];
    if (glyph === undefined) {
      throw new Error(`字母表裡沒有「${letter}」（招牌「${text}」）`);
    }
    return glyph;
  });
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  const edge = shade(color, 0.45);
  const total = glyphs.reduce((sum, { width }) => sum + width + tracking, -tracking);
  let pen = -total / 2;
  for (const { width, strokes } of glyphs) {
    for (const stroke of strokes) {
      // 每個點往兩側推出半個筆畫寬；兩點的筆畫上下是水平切口。
      const sides = stroke.map(([px, py], index) => {
        const [ax, ay] = stroke[Math.max(0, index - 1)] ?? [px, py];
        const [bx, by] = stroke[Math.min(stroke.length - 1, index + 1)] ?? [px, py];
        const length = Math.hypot(bx - ax, by - ay);
        const slanted = stroke.length === 2 && by !== ay;
        const nx = slanted ? -Math.sign(by - ay) : -(by - ay) / length;
        const ny = slanted ? 0 : (bx - ax) / length;
        const at = (side: number, out: number): Vector3 =>
          new Vector3(x + (pen + px + side * nx * 0.105) * height, y + (py + side * ny * 0.09) * height, z + out);
        return { left: at(1, depth), right: at(-1, depth), leftBack: at(1, 0), rightBack: at(-1, 0) };
      });
      for (const [index, from] of sides.slice(0, -1).entries()) {
        const to = sides[index + 1] ?? from;
        faces.push([from.right, to.right, to.left, from.left]);
        colors.push(color);
        if (detail === 'high') {
          faces.push([to.leftBack, from.leftBack, from.left, to.left], [from.rightBack, to.rightBack, to.right, from.right]);
          colors.push(edge, edge);
        }
      }
      const [first, last] = [sides[0], sides[sides.length - 1]];
      if (detail === 'high' && first !== undefined && last !== undefined) {
        faces.push([first.leftBack, first.rightBack, first.right, first.left], [last.rightBack, last.leftBack, last.left, last.right]);
        colors.push(edge, edge);
      }
    }
    pen += width + tracking;
  }
  return polygons(faces, colors);
}

/** 招牌：乾淨的底板、外框、立體字、上方一排彎頸燈。字只能來自招牌表。 */
interface SignBoard {
  readonly text: string;
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
  /** 牌面的位置（底板的正面）。 */
  readonly z: number;
  readonly board: number;
  readonly frame: number;
  readonly color: number;
  readonly letterFt: number;
  readonly lamps: number;
}

function signBoard(parts: Parts, sign: SignBoard, lampsLit: boolean, detail: VehicleDetail): void {
  const { x0, x1, y0, y1, z, frame } = sign;
  const middle = (y0 + y1) / 2;
  parts.matte.push(only(block(x0, x1, y0, y1, z - 0.4, z, sign.board), 'front', 'left', 'right', 'up', 'down'));
  for (const y of [y0, y1 - 0.16]) {
    parts.trim.push(only(block(x0, x1, y, y + 0.16, z, z + 0.1, frame), 'front', 'up', 'down'));
  }
  for (const x of [x0, x1 - 0.16]) {
    parts.trim.push(only(block(x, x + 0.16, y0, y1, z, z + 0.09, frame), 'front', 'left', 'right'));
  }
  parts.letters.push(
    lettering(
      sign.text,
      { x: (x0 + x1) / 2, y: middle - sign.letterFt / 2, z, height: sign.letterFt, depth: 0.28, color: sign.color },
      detail,
    ),
  );
  for (let lamp = 0; lamp < sign.lamps; lamp += 1) {
    gooseneck(parts, x0 + ((x1 - x0) * (lamp + 0.5)) / sign.lamps, y1 + 0.5, z - 0.3, lampsLit, detail);
  }
}

/** 牆上的彎頸燈：底座、往外彎的管子、錐形燈罩與燈泡；伸出不到 1 ft。 */
function gooseneck(parts: Parts, x: number, y: number, z: number, lampsLit: boolean, detail: VehicleDetail): void {
  const segments = detail === 'low' ? 6 : 10;
  const points: readonly Point[] =
    detail === 'low'
      ? [[x, y, z], [x, y + 0.3, z + 0.88]]
      : [[x, y, z], [x, y + 0.45, z + 0.3], [x, y + 0.45, z + 0.72], [x, y + 0.2, z + 0.88]];
  parts.trim.push(only(block(x - 0.16, x + 0.16, y - 0.2, y + 0.2, z - 0.1, z + 0.06, DARK_STEEL), 'front', 'left', 'right', 'up'));
  for (const [index, from] of points.slice(0, -1).entries()) {
    parts.trim.push(only(bar(from, points[index + 1] ?? from, 0.09, DARK_STEEL), 'left', 'right', 'up', 'down'));
  }
  parts.trim.push(tube(0.1, 0.36, 0.32, x, y - 0.14, z + 0.88, DARK_STEEL, segments));
  parts.inside.push(bulb(0.3, x, y - 0.13, z + 0.88, segments, lampsLit));
}

/** 朝下的一片圓燈：亮的時候是暖白的光，沒亮是灰白的燈罩。 */
function bulb(radius: number, x: number, y: number, z: number, segments: number, lampsLit: boolean): BufferGeometry {
  const geometry = new CircleGeometry(radius, segments).rotateX(Math.PI / 2).translate(x, y, z);
  return glowing(geometry, lampsLit ? [3.2, 2.5, 1.5] : [0.55, 0.53, 0.48]);
}

// ── 牆上的小東西 ─────────────────────────────────────────────────────────

/** 牆上的水痕：從 y 往下流。 */
function stain(x: number, width: number, y: number, count: number, reach: number, z: number, seed: number): BufferGeometry {
  return drips(width, y, count, reach, 0, seed).rotateY(Math.PI).translate(x, 0, z + 0.03);
}

/** 落水管：接水斗、管子、固定環、底下的彎頭，兩旁的水痕。 */
function downspout(parts: Parts, x: number, wallZ: number, top: number, color: number, detail: VehicleDetail): void {
  const z = wallZ + 0.2;
  const pipe = (half: number, y0: number, y1: number, out: number, tone: number): BufferGeometry =>
    only(block(x - half, x + half, y0, y1, wallZ, wallZ + out, shade(color, tone)), 'front', 'left', 'right', 'up', 'down');
  parts.metal.push(
    pipe(0.42, top - 0.7, top, 0.42, 1),
    pipe(0.26, top - 1, top - 0.7, 0.34, 1),
    pipe(0.17, 0.5, top - 1, 0.32, 1),
    bar([x, 0.55, z], [x, 0.16, Math.min(z + 0.3, -0.14)], 0.27, color),
  );
  for (const y of detail === 'low' ? [] : [2.4, top * 0.45, top * 0.75]) {
    parts.metal.push(pipe(0.24, y, y + 0.12, 0.35, 0.8));
  }
  parts.stains.push(
    stain(x, 1.3, top - 0.8, 4, 6, wallZ, Math.round(x * 31) + 7000),
    stain(x, 1.1, 1.7, 4, 1.6, wallZ + 0.005, Math.round(x * 17) + 9000),
  );
}

/** 電表箱：箱子、門片、把手與上下兩根管子。 */
function electricalBox(parts: Parts, x: number, y: number, z: number, conduitTop: number): void {
  const pipe = (from: number, y0: number, y1: number): BufferGeometry =>
    only(block(x + from, x + from + 0.12, y0, y1, z, z + 0.14, 0x8e938f), 'front', 'left', 'right');
  parts.metal.push(
    only(block(x - 0.55, x + 0.55, y, y + 1.9, z, z + 0.42, 0x8e938f), 'front', 'left', 'right', 'up', 'down'),
    only(block(x - 0.47, x + 0.47, y + 0.1, y + 1.8, z + 0.42, z + 0.46, 0x9da29d), 'front', 'left', 'right', 'up'),
    only(block(x + 0.28, x + 0.36, y + 0.8, y + 1.1, z + 0.46, z + 0.5, 0x3a3c3b), 'front'),
    pipe(-0.3, y + 1.9, conduitTop),
    pipe(0.1, 0, y),
  );
}

/** 牆上的水龍頭。 */
function hoseBib(parts: Parts, x: number, z: number): void {
  parts.metal.push(
    only(block(x - 0.16, x + 0.16, 1.85, 2.17, z, z + 0.05, 0x8a7a55), 'front', 'up'),
    bar([x, 2, z], [x, 2, z + 0.32], 0.1, 0x9a8450),
    bar([x, 2, z + 0.3], [x, 1.8, z + 0.42], 0.1, 0x9a8450),
    block(x - 0.13, x + 0.13, 2.14, 2.2, z + 0.12, z + 0.36, 0xa3312a),
  );
  parts.stains.push(stain(x, 0.6, 1.8, 3, 1.8, z, Math.round(x * 13) + 400));
}

/** 百葉通風口。 */
function louver(parts: Parts, x: number, y: number, z: number, width: number, height: number, color: number, detail: VehicleDetail): void {
  const [left, right] = [x - width / 2, x + width / 2];
  parts.metal.push(only(block(left, right, y, y + height, z, z + 0.08, shade(color, 0.45)), 'front', 'left', 'right', 'up', 'down'));
  const pitch = detail === 'low' ? 0.45 : 0.22;
  for (let low = y + 0.05; low < y + height - 0.1; low += pitch) {
    parts.metal.push(only(block(left + 0.08, right - 0.08, low, low + pitch / 2, z + 0.08, z + 0.17, color), 'front', 'up', 'down'));
  }
  parts.stains.push(stain(x, width, y, 3, 2.4, z, Math.round(x * 7) + 60));
}

/** 門牌：一塊淺色的小牌子，三道深色的刻痕代表號碼。 */
function addressPlate(parts: Parts, x: number, y: number, z: number): void {
  parts.trim.push(
    only(block(x - 0.5, x + 0.5, y, y + 0.55, z, z + 0.06, 0xe6e0d0), 'front', 'left', 'right', 'up', 'down'),
    ...[-0.25, 0, 0.25].map((dx) => panel(x + dx - 0.05, x + dx + 0.05, y + 0.13, y + 0.42, z + 0.07, 0x2b2a28)),
  );
}

// ── 屋頂 ─────────────────────────────────────────────────────────────────

interface Shell {
  readonly x0: number;
  readonly x1: number;
  readonly back: number;
  /** 正面那一片牆的位置；女兒牆貼在它後面。 */
  readonly front: number;
  /** 兩側與背面的牆從哪個高度開始。 */
  readonly base: number;
  readonly top: number;
  readonly deck: number;
  readonly color: number;
  readonly cap: { readonly height: number; readonly out: number; readonly color: number };
}

/** 一棟的外殼：兩側與背面的牆、屋頂與女兒牆的內側、壓頂。正面的牆有開口，另外做。 */
function shell(parts: Parts, walls: BufferGeometry[], { x0, x1, back, front, base, top, deck, color, cap }: Shell): void {
  const thick = 0.9;
  const under = top - cap.height;
  const outer = block(x0, x1, base, under, back, front - 0.02, color);
  walls.push(only(outer, 'left', 'right', 'back'));
  // 屋頂的防水層往上翻，貼滿女兒牆的內側。
  const [left, right, far, near] = [x0 + thick, x1 - thick, back + thick, front - thick];
  const lining = shade(MEMBRANE, 0.84);
  parts.gravel.push(
    only(block(left, right, deck - 0.1, deck, far, near, MEMBRANE), 'up'),
    only(block(left - 0.1, left, deck, under, far, near, lining), 'right'),
    only(block(right, right + 0.1, deck, under, far, near, lining), 'left'),
    only(block(left, right, deck, under, far - 0.1, far, lining), 'front'),
    only(block(left, right, deck, under, near, near + 0.1, lining), 'back'),
  );
  const lip = 0.14;
  parts.trim.push(
    block(x0, x1, under, top, near - lip, front + cap.out, cap.color),
    block(x0, x1, under, top, back, far + lip, cap.color),
    block(x0, left + lip, under, top, far + lip, near - lip, cap.color),
    block(right - lip, x1, under, top, far + lip, near - lip, cap.color),
  );
}

/** 屋頂的冷氣機組：底座、機身、面板縫、百葉、進氣罩與頂上兩個風扇。 */
function airConditioner(parts: Parts, x: number, y: number, z: number, length: number, detail: VehicleDetail): void {
  const [half, wide, tall] = [length / 2, 2.2, 3.5];
  const body = 0xc4c5be;
  const low = y + 0.9;
  parts.stone.push(only(block(x - half + 0.2, x + half - 0.2, y, low, z - wide + 0.2, z + wide - 0.2, 0xa9a498), 'front', 'left', 'right', 'back'));
  parts.metal.push(
    block(x - half, x + half, low, low + tall, z - wide, z + wide, body),
    only(block(x - half - 0.08, x + half + 0.08, low + tall, low + tall + 0.1, z - wide - 0.08, z + wide + 0.08, shade(body, 1.08)), 'front', 'left', 'right', 'up'),
    // 端面的進氣罩。
    only(block(x - half - 0.9, x - half, low + 1.3, low + 2.9, z - wide + 0.4, z + wide - 0.4, shade(body, 0.92)), 'front', 'left', 'up', 'down'),
    ...[x - half * 0.35, x + half * 0.3].map((px) => panel(px - 0.03, px + 0.03, low + 0.1, low + tall - 0.1, z + wide + 0.02, 0x7d7f7a)),
  );
  if (detail === 'high') {
    for (let slat = 0; slat < 7; slat += 1) {
      parts.metal.push(panel(x + half * 0.38, x + half * 0.92, low + 0.5 + slat * 0.36, low + 0.66 + slat * 0.36, z + wide + 0.02, 0x6c6f6b));
    }
  }
  const deck = low + tall + 0.1;
  const segments = detail === 'low' ? 7 : 14;
  for (const fx of [x - half * 0.1, x + half * 0.58]) {
    parts.metal.push(
      tube(1.12, 1.16, 0.34, fx, deck, z, 0x8c8f8a, segments),
      disc(1.12, fx, deck + 0.3, z, 0x1f2223, segments),
      only(block(fx - 1.1, fx + 1.1, deck + 0.34, deck + 0.38, z - 0.05, z + 0.05, 0x9ea19c), 'up'),
      only(block(fx - 0.05, fx + 0.05, deck + 0.34, deck + 0.38, z - 1.1, z + 1.1, 0x9ea19c), 'up'),
    );
  }
}

/** 天窗：底座與斜面的半透明罩。 */
function skylight(parts: Parts, x: number, y: number, z: number): void {
  const [w, d] = [2.4, 4];
  parts.trim.push(only(block(x - w - 0.2, x + w + 0.2, y, y + 0.9, z - d - 0.2, z + d + 0.2, 0xd8d6cc), 'front', 'back', 'left', 'right', 'up'));
  const ridge = (dz: number): Vector3 => new Vector3(x, y + 2, z + dz);
  const eave = (side: number, dz: number): Vector3 => new Vector3(x + side * w, y + 0.9, z + dz);
  parts.matte.push(
    polygons(
      [
        [eave(-1, -d), eave(-1, d), ridge(d - 1), ridge(1 - d)],
        [eave(1, -d), eave(1, d), ridge(d - 1), ridge(1 - d)],
        [eave(-1, d), eave(1, d), ridge(d - 1)],
        [eave(-1, -d), eave(1, -d), ridge(1 - d)],
      ],
      [0xb6c4c8, 0xa4b4ba, 0xacbbc0, 0x9eaeb4],
      new Vector3(x, y, z),
    ),
  );
}

/** 屋頂上的排氣管與通風帽。 */
function roofVent(parts: Parts, x: number, y: number, z: number, radius: number, detail: VehicleDetail): void {
  const segments = detail === 'low' ? 5 : 10;
  parts.metal.push(
    tube(radius, radius, 1.3, x, y, z, 0xa8aaa5, segments),
    tube(radius * 1.2, radius * 1.9, 0.4, x, y + 1.3, z, 0xb9bbb5, segments),
    disc(radius * 1.2, x, y + 1.7, z, 0xb9bbb5, segments),
  );
}

function roofs(parts: Parts, detail: VehicleDetail): void {
  for (const [x, y, z, length] of [
    [-90, HARDWARE.deck, -24, 7],
    [-55, HARDWARE.deck, -16, 8],
    [-26, MARKET.deck, -20, 9],
    [2, MARKET.deck, -34, 10],
    [26, MARKET.deck, -24, 9],
    [52, TENANTS.deck, -18, 8],
    [90, TENANTS.deck, -26, 7],
  ] as const) {
    airConditioner(parts, x, y, z, length, detail);
    // 走到後牆的管線。
    parts.metal.push(only(bar([x + 1, y + 0.35, z - 2], [x + 1, y + 0.35, -DEPTH_FT + 1], 0.16, 0x9a8348), 'left', 'right', 'up'));
  }
  skylight(parts, -12, MARKET.deck, -29);
  skylight(parts, 14, MARKET.deck, -29);
  for (const [x, y, z, radius] of [
    [-97, HARDWARE.deck, -10, 0.4],
    [-73, HARDWARE.deck, -30, 0.55],
    [-42, HARDWARE.deck, -32, 0.4],
    [-29, MARKET.deck, -36, 0.5],
    [21, MARKET.deck, -38, 0.5],
    [31, MARKET.deck, -10, 0.35],
    [42, TENANTS.deck, -30, 0.55],
    [47, TENANTS.deck, -30, 0.55],
    [74, TENANTS.deck, -12, 0.4],
    [97, TENANTS.deck, -14, 0.9],
  ] as const) {
    roofVent(parts, x, y, z, radius, detail);
  }
  // 防水層的接縫。
  for (const { x0, x1, deck } of [HARDWARE, MARKET, TENANTS]) {
    for (let x = x0 + 9; x < x1 - 4; x += 8.6) {
      parts.gravel.push(only(block(x, x + 0.4, deck, deck + 0.02, -DEPTH_FT + 1, -3, shade(MEMBRANE, 0.74)), 'up'));
    }
  }
}

// ── 三棟建築 ─────────────────────────────────────────────────────────────

/** 平的雨遮：板身、正面一片一片的飾板、上緣的收邊、底下的燈。 */
function flatCanopy(
  parts: Parts,
  [x0, x1]: readonly [number, number],
  [y0, y1]: readonly [number, number],
  [wallZ, frontZ]: readonly [number, number],
  color: number,
  soffit: number,
  lampsLit: boolean,
  detail: VehicleDetail,
): void {
  parts.trim.push(
    only(block(x0, x1, y0, y1, wallZ, frontZ - 0.05, color), 'up', 'left', 'right'),
    only(block(x0, x1, y0 + 0.04, y1, wallZ, frontZ, soffit), 'down'),
    only(block(x0 - 0.04, x1 + 0.04, y1 - 0.12, y1 + 0.04, wallZ, frontZ + 0.03, shade(color, 1.2)), 'front', 'up', 'down', 'left', 'right'),
  );
  const count = Math.max(1, Math.round((x1 - x0) / 5.4));
  const width = (x1 - x0) / count;
  for (let index = 0; index < count; index += 1) {
    const left = x0 + index * width;
    parts.trim.push(only(block(left + 0.03, left + width - 0.03, y0, y1 - 0.12, frontZ - 0.05, frontZ, color), 'front', 'left', 'right', 'down'));
    parts.inside.push(bulb(0.3, left + width / 2, y0 + 0.03, (wallZ + frontZ) / 2, detail === 'low' ? 6 : 10, lampsLit));
  }
}

const MARKET_STUCCO = 0xd2c5ae;
const MARKET_TRIM = 0xc0b199;
const MARKET_STONE = 0x877862;
const MARKET_RED = 0x7a0f15;
const BRONZE = 0x3f362f;

/** 超市：中間高起來的門面、兩翼、紅色雨遮、整面的玻璃與內縮的自動門。 */
function market(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const rng = createRng(0x3a71);
  const wingZ = -1.5;
  const { half, top, deck, back } = RAISED;
  shell(parts, parts.stucco, {
    ...MARKET,
    back: -DEPTH_FT,
    front: wingZ,
    base: 0,
    color: MARKET_STUCCO,
    cap: { height: 0.5, out: 0.45, color: 0x5b5047 },
  });
  shell(parts, parts.stucco, {
    x0: -half,
    x1: half,
    back,
    front: -0.9,
    base: MARKET.deck,
    top,
    deck,
    color: MARKET_STUCCO,
    cap: { height: 0.45, out: 0.9, color: 0x5b5047 },
  });

  // 兩翼：窗下的石牆腳、分割縫、尾端的壁柱、窗上一片紅色的窄雨遮。
  for (const { x0, x1, open } of [
    { x0: -34.5, x1: -half, open: [-27.4, -20.2, 2.9, 9.7] },
    { x0: half, x1: 34.5, open: [20.2, 31.6, 2.9, 9.7] },
  ] as const) {
    const [left, right, sill, head] = open;
    const outer = x0 < 0 ? x0 : x1 - 2.2;
    const middle = (x0 + x1) / 2;
    parts.stucco.push(
      wall([x0, x1, 0, 20.5], wingZ, MARKET_STUCCO, [open]),
      only(block(outer, outer + 2.2, 2.9, 10, wingZ, -0.95, MARKET_TRIM), 'front', 'left', 'right'),
      only(block(outer, outer + 2.2, 10, 19.6, wingZ, -0.95, MARKET_TRIM), 'front', 'left', 'right'),
      only(block(x0, x1, 19.6, 20.5, wingZ, -1.2, MARKET_TRIM), 'front', 'down'),
      joint(x0, x1, 12.6, 12.72, wingZ, MARKET_STUCCO),
      joint(x0, x1, 16.2, 16.28, wingZ, MARKET_STUCCO),
      joint(middle - 0.04, middle + 0.04, 12.7, 19.6, wingZ, MARKET_STUCCO),
    );
    parts.stone.push(
      ...stoneBase([x0, x1, 2.7], wingZ - 0.2, -1.15, MARKET_STONE, detail, rng),
      ...stoneBase([outer - 0.1, outer + 2.3, 2.7], wingZ - 0.2, -0.75, MARKET_STONE, detail, rng),
      only(block(x0, x1, 2.7, 2.92, wingZ - 0.4, -1.02, 0xb7ab96), 'front', 'up', 'down'),
      only(block(outer - 0.15, outer + 2.35, 2.7, 2.92, wingZ - 0.4, -0.65, 0xb7ab96), 'front', 'up', 'down', 'left', 'right'),
    );
    const count = Math.round((right - left) / 3.7);
    glazing(
      parts,
      -2.5,
      Array.from({ length: count + 1 }, (_, index) => left + 0.1 + ((right - left - 0.2) * index) / count),
      [sill + 0.1, 7.7, head - 0.1],
      ALUMINIUM,
    );
    flatCanopy(parts, x0 < 0 ? [-30.4, -half] : [half, 32.9], [10, 10.6], [wingZ, 1.6], MARKET_RED, 0xcfc6b4, lampsLit, detail);
    parts.stains.push(
      stain((left + right) / 2, right - left, sill - 0.2, 5, 1.8, -1.15, 210 + Math.round(x0)),
      stain(middle, 15, 19.5, 9, 3.6, wingZ, 310 + Math.round(x0)),
    );
  }

  // 中間：兩根大壁柱、門楣以上的牆、兩階的檐口。
  const inner = 14.6;
  for (const [a, b] of [[-half, -inner], [inner, half]] as const) {
    parts.stucco.push(
      only(block(a, b, 4.3, 10.2, -3.4, -0.5, MARKET_STUCCO), 'front', 'left', 'right'),
      only(block(a, b, 10.2, 24.2, -3.4, -0.5, MARKET_STUCCO), 'front', 'left', 'right'),
      joint(a, b, 12.3, 12.42, -0.5, MARKET_STUCCO),
    );
    parts.stone.push(
      ...stoneBase([a - 0.12, b + 0.12, 4.1], -3.5, -0.32, MARKET_STONE, detail, rng),
      only(block(a - 0.2, b + 0.2, 4.1, 4.34, -3.55, -0.2, 0xb7ab96), 'front', 'up', 'down', 'left', 'right'),
    );
    parts.stains.push(stain((a + b) / 2, 3.4, 24, 5, 5, -0.5, 77 + Math.round(a)));
  }
  parts.stucco.push(
    only(block(-inner, inner, 10.2, 24.2, -3.2, -0.9, MARKET_STUCCO), 'front', 'down'),
    only(block(-half - 0.15, half + 0.15, 24.2, 24.7, -3.2, -0.3, MARKET_TRIM), 'front', 'down', 'left', 'right'),
    only(block(-half - 0.3, half + 0.3, 24.7, 25.55, -3.2, -0.1, MARKET_TRIM), 'front', 'down', 'left', 'right'),
  );
  flatCanopy(parts, [-16.4, 16.4], [10.2, 11.6], [-0.9, 5], MARKET_RED, 0xd9d2c2, lampsLit, detail);

  // 招牌：深色的面板佔滿兩根壁柱之間，兩行字。
  const [sign0, sign1] = [12.9, 22.8];
  parts.matte.push(panel(-14.3, 14.3, sign0, sign1, -0.55, 0x2f1c13));
  for (let y = sign0 + 1.65; y < sign1 - 0.5; y += 1.65) {
    parts.matte.push(panel(-14.3, 14.3, y, y + 0.05, -0.54, 0x160c08));
  }
  for (const [a, b, c, d] of [
    [-14.55, 14.55, sign0 - 0.22, sign0],
    [-14.55, 14.55, sign1, sign1 + 0.22],
    [-14.55, -14.3, sign0, sign1],
    [14.3, 14.55, sign0, sign1],
  ] as const) {
    parts.trim.push(only(block(a, b, c, d, -0.9, -0.4, 0x7a6a56), 'front', 'up', 'down', 'left', 'right'));
  }
  const name = signText('open_lot', 'MAPLE HOLLOW MARKET');
  const split = name.lastIndexOf(' ');
  const letters = { x: 0, z: -0.55, depth: 0.32, color: 0xf4efe2 };
  parts.letters.push(
    lettering(name.slice(0, split), { ...letters, y: 18.35, height: 2.8 }, detail),
    lettering(name.slice(split + 1), { ...letters, y: 14.55, height: 2.2, tracking: 0.42 }, detail),
  );
  for (const side of [-1, 1]) {
    parts.trim.push(only(block(side * 10.5 - 1.9, side * 10.5 + 1.9, 15.52, 15.76, -0.55, -0.4, 0xa81e24), 'front', 'up', 'down', 'left', 'right'));
  }
  for (const x of [-10.5, -3.5, 3.5, 10.5]) {
    gooseneck(parts, x, 23.4, -0.9, lampsLit, detail);
  }

  // 整面的玻璃：直框、門楣上的氣窗分得比較密；右邊是內縮的自動門。
  const [glassZ, doorZ] = [-2.6, -6];
  const [door0, door1] = [6, 14];
  const low = 0.42;
  const transoms = detail === 'low' ? 5 : 15;
  glazing(parts, glassZ, [-14.5, -10.4, -6.3, -2.2, 1.9, door0], [low, 8.1], ALUMINIUM);
  glazing(parts, glassZ, [door1, 14.5], [low, 8.1], ALUMINIUM);
  glazing(parts, glassZ, Array.from({ length: transoms }, (_, index) => -14.5 + (29 * index) / (transoms - 1)), [8.1, 10.1], ALUMINIUM);
  parts.trim.push(
    only(block(-14.6, door0, 0, low, glassZ - 0.24, glassZ + 0.24, shade(ALUMINIUM, 0.7)), 'front', 'up', 'right'),
    only(block(door0, door1, 8.1, 8.9, glassZ - 0.3, glassZ + 0.3, BRONZE), 'front', 'down'),
    only(block(9.4, 10.6, 8.3, 8.6, glassZ + 0.3, glassZ + 0.42, 0x141414), 'front', 'down'),
  );
  parts.matte.push(
    only(block(door0, door1, 0, 0.05, doorZ, glassZ + 1.4, 0x2b2825), 'up', 'front'),
    only(block(door0, door1, 8.1, 8.2, doorZ, glassZ, 0x3a342f), 'down'),
  );
  for (const x of [door0, door1]) {
    // 兩側的玻璃朝門口裡面。
    const corners = [new Vector3(x, 0, doorZ), new Vector3(x, 0, glassZ), new Vector3(x, 8.1, glassZ), new Vector3(x, 8.1, doorZ)];
    parts.glass.push(polygons([x === door1 ? corners : corners.reverse()], 0xffffff));
    const side = x === door1 ? 'left' : 'right';
    parts.trim.push(
      only(block(x - 0.1, x + 0.1, 0, 8.1, doorZ - 0.1, doorZ + 0.1, BRONZE), 'front', side),
      only(block(x - 0.08, x + 0.08, 0, 1, doorZ, glassZ, BRONZE), side, 'up'),
      only(block(x - 0.08, x + 0.08, 4, 4.3, doorZ, glassZ, BRONZE), side),
    );
  }
  for (const [a, b, handle] of [[6.1, 8, 7.8], [8, 9.98, 9.8], [10.02, 12, 10.2], [12, 13.9, 12.2]] as const) {
    glassDoor(parts, a, b, 7.9, doorZ, BRONZE, handle);
  }
  // 門後再一層玻璃：內縮的門口看起來比旁邊的櫥窗暗。
  parts.glass.push(panel(door0, door1, 0, 7.9, doorZ - 0.3, 0xffffff));
  parts.stone.push(only(block(-inner, inner, -0.02, 0.06, -3, -0.4, 0x9b9486), 'up', 'front'));
  parts.inside.push(
    ...poster(-12.5, 2.6, glassZ - 0.12, 2.2, [0xeee4cc, 0x9c1c22, 0xe0a832], 0.12),
    ...poster(-8.4, 2.2, glassZ - 0.12, 2.5, [0xb8261f, 0xf0e2bc, 0xf0c04a], 0.45),
    ...poster(3.9, 2.4, glassZ - 0.12, 2.3, [0x2f6242, 0xeee4cc, 0xe9dfc6], 0.7),
    ...poster(29.7, 3.7, -2.62, 2, [0xe2b23c, 0x7c1c18, 0xf6efdc], 0.3),
  );

  downspout(parts, -19.3, wingZ, 19, 0x8d8068, detail);
  downspout(parts, 19.3, wingZ, 19, 0x8d8068, detail);
  hoseBib(parts, -33.4, -0.75);
  electricalBox(parts, -31.4, 7.2, wingZ, 9.6);
  louver(parts, -26, 17, wingZ, 2.4, 1.4, 0xb5a88e, detail);
  louver(parts, 26, 17, wingZ, 2.4, 1.4, 0xb5a88e, detail);
  addressPlate(parts, 16.5, 7.6, -0.5);
}

const BRICK = 0x844a30;
const BRICK_DARK = 0x6c3823;
const SILL = 0xa89f8f;

/** 五金行：紅磚、磚柱分成四格、深色鋼窗、捲門、平的鐵雨遮、磚砌的檐口。 */
function hardware(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const rng = createRng(0x9b1c);
  const wallZ = -1.05;
  const { x0, x1 } = HARDWARE;
  shell(parts, parts.brick, {
    ...HARDWARE,
    back: -DEPTH_FT,
    front: wallZ,
    base: 0,
    color: BRICK,
    cap: { height: 0.42, out: 1.05, color: 0x8f8778 },
  });
  const roll: Opening = [-100.4, -90, 0, 10];
  const left: Opening = [-83.8, -71.4, 2.4, 9.8];
  const entry: Opening = [-66.4, -54.2, 0, 9.8];
  const right: Opening = [-49.4, -37, 2.4, 9.8];
  parts.brick.push(wall([x0, x1, 0, 18.6], wallZ, BRICK, [roll, left, entry, right], 1.1));

  // 磚柱與檐口：一階一階往外挑，最上面一排磚齒。
  for (const [a, b] of [[-103.5, -101.6], [-87.6, -85.4], [-70, -67.8], [-52.8, -50.6], [-36.4, -34.5]] as const) {
    parts.brick.push(
      only(block(a, b, 0, 10.2, wallZ, -0.62, BRICK_DARK), 'front', 'left', 'right'),
      only(block(a, b, 10.2, 16.4, wallZ, -0.62, BRICK_DARK), 'front', 'left', 'right'),
    );
    parts.stone.push(only(block(Math.max(x0, a - 0.08), Math.min(x1, b + 0.08), 0, 1.1, wallZ, -0.52, SILL), 'front', 'left', 'right', 'up'));
  }
  for (const [y0, y1, z] of [[16.4, 16.75, -0.72], [16.75, 17.1, -0.56], [17.7, 18.6, -0.3]] as const) {
    parts.brick.push(only(block(x0, x1, y0, y1, wallZ, z, BRICK_DARK), 'front', 'down', 'left', 'right'));
  }
  for (let x = x0 + 0.3; detail === 'high' && x < x1 - 0.52; x += 1.05) {
    parts.brick.push(only(block(x, x + 0.52, 17.1, 17.7, wallZ, -0.42, BRICK), 'front', 'left', 'right'));
  }
  // 開口上方一排立著砌的磚。
  for (const [a, b, , head] of [roll, left, entry, right]) {
    parts.stone.push(only(block(a - 0.5, b + 0.5, head, head + 0.72, wallZ, wallZ + 0.03, 0x5b4a40), 'front'));
    for (let x = a - 0.5; detail === 'high' && x < b + 0.45; x += 0.235) {
      parts.stone.push(only(block(x + 0.015, x + 0.22, head + 0.01, head + 0.7, wallZ, wallZ + 0.08, shade(BRICK, 0.9 + 0.35 * rng())), 'front', 'down'));
    }
  }

  // 窗：水泥窗台、鋼窗的細格子。
  for (const [a, b, sill, head] of [left, right]) {
    parts.stone.push(only(block(a - 0.4, b + 0.4, sill - 0.35, sill + 0.05, wallZ - 1.1, wallZ + 0.3, SILL), 'front', 'up', 'down', 'left', 'right'));
    steelWindow(parts, a, b, sill, head, detail);
    parts.stains.push(stain((a + b) / 2, b - a, sill - 0.3, 7, 2.2, wallZ, 800 + Math.round(a)));
  }
  const [entry0, entry1, , entryHead] = entry;
  const jamb = -60.8;
  steelWindow(parts, entry0, jamb, 2.4, entryHead, detail);
  parts.brick.push(only(block(entry0, jamb, 0, 2.2, wallZ - 1, wallZ - 0.35, BRICK_DARK), 'front', 'right'));
  parts.stone.push(
    only(block(entry0, jamb + 0.1, 2.2, 2.42, wallZ - 1, wallZ - 0.2, SILL), 'front', 'up', 'right'),
    only(block(jamb, entry1, -0.02, 0.09, -2.4, -0.7, 0x8f897d), 'front', 'up'),
  );
  glazing(parts, -2.05, [jamb + 0.1, -57.45, entry1 - 0.1], [7.6, entryHead - 0.1], DARK_STEEL, 0.22);
  parts.trim.push(only(block(jamb - 0.1, jamb + 0.2, 0, entryHead, -2.3, -1.75, DARK_STEEL), 'front', 'left', 'right'));
  glassDoor(parts, -60.5, -57.5, 7.5, -2.05, DARK_STEEL, -57.95);
  glassDoor(parts, -57.4, -54.4, 7.5, -2.05, DARK_STEEL, -56.95);

  // 捲門：一節一節的門片（上半朝下、下半朝上，才有明暗），兩側滑軌與底條。
  const [roll0, roll1, , rollHead] = roll;
  const slats = detail === 'low' ? 14 : 24;
  const step = (rollHead - 0.3) / slats;
  const slatFaces: Vector3[][] = [];
  for (let slat = 0; slat < slats; slat += 1) {
    const bottom = 0.3 + slat * step;
    const strip = (y0: number, z0: number, y1: number, z1: number): Vector3[] => [
      new Vector3(roll0, y0, z0),
      new Vector3(roll1, y0, z0),
      new Vector3(roll1, y1, z1),
      new Vector3(roll0, y1, z1),
    ];
    slatFaces.push(strip(bottom, -2.06, bottom + step * 0.6, -2), strip(bottom + step * 0.6, -2, bottom + step, -2.06));
  }
  parts.metal.push(
    polygons(slatFaces, 0x7d8482),
    only(block(roll0, roll1, 0, 0.32, -2.12, -1.9, 0x4b5355), 'front', 'up'),
    only(block(roll0, roll0 + 0.3, 0, rollHead, -2.1, -1.75, DARK_STEEL), 'front', 'right'),
    only(block(roll1 - 0.3, roll1, 0, rollHead, -2.1, -1.75, DARK_STEEL), 'front', 'left'),
    only(block(roll0, roll1, rollHead - 0.8, rollHead, -2.1, -1.6, 0x545c5e), 'front', 'down'),
    only(block(-95.6, -94.8, 1.1, 1.25, -1.98, -1.85, 0x1e2021), 'front', 'up', 'down'),
  );
  // 門兩側防撞的矮鋼柱（黃色），貼著牆。
  for (const x of [-100.9, -89.5]) {
    parts.metal.push(tube(0.26, 0.26, 3.2, x, 0, -0.34, 0xc0922a, 10), disc(0.26, x, 3.2, -0.34, 0xc0922a, 10));
  }

  flatCanopy(parts, [-85.4, -36], [10.2, 10.85], [wallZ, 4.4], 0x2b3032, 0x5b6164, lampsLit, detail);
  if (detail === 'high') {
    // 拉住雨遮的斜桿。
    for (const x of [-84, -77.4, -43.6, -37.4]) {
      parts.trim.push(
        only(bar([x, 10.85, 3.9], [x, 15.6, -0.7], 0.12, DARK_STEEL), 'left', 'right', 'up', 'down'),
        only(block(x - 0.25, x + 0.25, 15.3, 15.9, wallZ, -0.62, DARK_STEEL), 'front', 'left', 'right', 'up'),
      );
    }
  }
  signBoard(
    parts,
    {
      text: signText('open_lot', "HANK'S HARDWARE"),
      x0: -74.6,
      x1: -46.4,
      y0: 11.9,
      y1: 15.5,
      z: 0.05,
      board: 0x1d2224,
      frame: 0xa87c34,
      color: 0xecd7a6,
      letterFt: 2.25,
      lamps: 5,
    },
    lampsLit,
    detail,
  );
  gooseneck(parts, -95.2, 11.6, wallZ, lampsLit, detail);
  louver(parts, -95.2, 13.6, wallZ, 3.2, 1.8, 0x6b6f6e, detail);
  downspout(parts, -86.5, -0.62, 16.2, 0x4a4f50, detail);
  downspout(parts, -35.4, -0.62, 16.2, 0x4a4f50, detail);
  electricalBox(parts, -88.7, 4.2, wallZ, 9.8);
  addressPlate(parts, -51.7, 7.2, -0.62);
  parts.stains.push(stain(-94, 18, 16.3, 11, 3.6, wallZ, 91), stain(-60, 46, 16.3, 20, 1.2, wallZ, 92));
}

/** 鋼窗：細的格子，外框與中柱較粗。 */
function steelWindow(parts: Parts, x0: number, x1: number, y0: number, y1: number, detail: VehicleDetail): void {
  const columns = Math.max(2, Math.round((x1 - x0) / (detail === 'low' ? 3 : 1.75)));
  const rows = detail === 'low' ? 2 : 4;
  const xs = Array.from({ length: columns + 1 }, (_, index) => x0 + ((x1 - x0) * index) / columns);
  const ys = Array.from({ length: rows + 1 }, (_, index) => y0 + ((y1 - y0) * index) / rows);
  glazing(parts, -2.05, xs, ys, DARK_STEEL, 0.11, 0.24);
  for (const x of [x0 + 0.1, (x0 + x1) / 2, x1 - 0.1]) {
    parts.trim.push(only(block(x - 0.12, x + 0.12, y0, y1, -2.25, -1.85, DARK_STEEL), 'front', 'left', 'right'));
  }
  for (const y of [y0 + 0.05, y1 - 0.25]) {
    parts.trim.push(only(block(x0, x1, y, y + 0.22, -2.24, -1.86, DARK_STEEL), 'front', 'up', 'down'));
  }
}

const TENANT_STUCCO = 0x99a08c;
const TENANT_TRIM = 0xd0cfbf;

/** 洗衣店與咖啡館：同一棟較矮的粉刷牆，左邊白鋁框與平雨遮，右邊藍色布雨棚。 */
function tenants(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const wallZ = -1.1;
  const { x0, x1 } = TENANTS;
  shell(parts, parts.stucco, {
    ...TENANTS,
    back: -DEPTH_FT,
    front: wallZ,
    base: 0,
    color: TENANT_STUCCO,
    cap: { height: 0.4, out: 1.1, color: 0x626860 },
  });
  const laundry: Opening = [37.2, 66.8, 0, 9.5];
  const cafe: Opening = [71.6, 101.4, 0, 9.5];
  parts.stucco.push(
    wall([x0, x1, 0, 17.1], wallZ, TENANT_STUCCO, [laundry, cafe]),
    only(block(x0, x1, 15.9, 16.4, wallZ, -0.75, TENANT_TRIM), 'front', 'down', 'left', 'right'),
    only(block(x0, x1, 16.4, 17.1, wallZ, -0.4, TENANT_TRIM), 'front', 'down', 'left', 'right'),
    ...[52, 86.5].map((x) => joint(x - 0.04, x + 0.04, 11, 15.9, wallZ, TENANT_STUCCO)),
  );
  for (const [a, b] of [[34.5, 36.7], [67.3, 71.1], [101.9, 103.5]] as const) {
    parts.stucco.push(
      only(block(a, b, 0.9, 9.7, wallZ, -0.7, TENANT_TRIM), 'front', 'left', 'right'),
      only(block(a, b, 9.7, 15.9, wallZ, -0.7, TENANT_TRIM), 'front', 'left', 'right'),
    );
    parts.stone.push(only(block(a, b, 0, 0.95, wallZ, -0.6, 0x7d7b72), 'front', 'left', 'right', 'up'));
  }

  // 洗衣店：白色磁磚的窗台、鋁框、雙扇門。
  const glassZ = -2.2;
  const white = 0xcfd2cc;
  const [wash0, wash1, , washHead] = laundry;
  const [washDoor0, washDoor1] = [57, 63.4];
  for (const [a, b] of [[wash0, washDoor0], [washDoor1, wash1]] as const) {
    parts.matte.push(
      only(block(a, b, 0, 1.7, glassZ - 0.4, wallZ - 0.4, 0xd6dcd6), 'front', 'up', 'left', 'right'),
      panel(a, b, 1.3, 1.5, wallZ - 0.38, 0x2c8a92),
    );
    // 磁磚的縫。
    for (let x = a + 1; detail === 'high' && x < b - 0.4; x += 1) {
      parts.matte.push(panel(x - 0.015, x + 0.015, 0, 1.3, wallZ - 0.385, 0x9aa39e));
    }
  }
  glazing(parts, glassZ, [37.3, 42.2, 47.1, 52, washDoor0], [1.75, 7.6, washHead - 0.1], white);
  glazing(parts, glassZ, [washDoor1, wash1 - 0.1], [1.75, 7.6, washHead - 0.1], white);
  glazing(parts, glassZ, [washDoor0, 60.2, washDoor1], [7.6, washHead - 0.1], white);
  glassDoor(parts, washDoor0 + 0.1, 60.15, 7.5, glassZ, white, 59.7);
  glassDoor(parts, 60.25, washDoor1 - 0.1, 7.5, glassZ, white, 60.7);
  parts.stone.push(only(block(washDoor0, washDoor1, -0.02, 0.08, glassZ - 0.3, wallZ + 0.2, 0x8f897d), 'front', 'up'));
  parts.inside.push(...poster(39.7, 2.8, glassZ - 0.12, 1.8, [0x2c8a92, 0xf2f2ea, 0xf0c04a], 0.85));
  flatCanopy(parts, [36.6, 67.4], [9.7, 10.2], [wallZ, 3], 0xc9cdc6, 0xdededa, lampsLit, detail);
  signBoard(
    parts,
    {
      text: signText('open_lot', 'SUDS LAUNDROMAT'),
      x0: 40.4,
      x1: 63.6,
      y0: 11.4,
      y1: 14.6,
      z: -0.35,
      board: 0x17606a,
      frame: 0xd9dbd2,
      color: 0xf4f3ea,
      letterFt: 1.85,
      lamps: 4,
    },
    lampsLit,
    detail,
  );

  // 咖啡館：深藍的木窗台、門、布雨棚。
  const navy = 0x213c54;
  const [cafe0, cafe1, , cafeHead] = cafe;
  const [cafeDoor0, cafeDoor1] = [84.2, 88.8];
  for (const [a, b] of [[cafe0, cafeDoor0], [cafeDoor1, cafe1]] as const) {
    const width = (b - a) / 4;
    parts.matte.push(
      only(block(a, b, 0, 2, glassZ - 0.4, wallZ - 0.4, navy), 'front', 'left', 'right'),
      only(block(a, b, 2, 2.16, glassZ - 0.4, wallZ - 0.2, 0xcfc7b2), 'front', 'up', 'down', 'left', 'right'),
      ...(detail === 'low' ? [] : [0, 1, 2, 3]).map((index) =>
        only(
          block(a + index * width + 0.3, a + (index + 1) * width - 0.3, 0.4, 1.6, wallZ - 0.4, wallZ - 0.32, shade(navy, 1.3)),
          'front',
          'up',
          'left',
          'right',
        ),
      ),
    );
    glazing(parts, glassZ, [a + 0.1, (a * 2 + b) / 3, (a + 2 * b) / 3, b - 0.1], [2.2, 7.4, cafeHead - 0.1], navy, 0.24);
  }
  glazing(parts, glassZ, [cafeDoor0, cafeDoor1], [7.5, cafeHead - 0.1], navy, 0.24);
  glassDoor(parts, cafeDoor0 + 0.3, cafeDoor1 - 0.3, 7.4, glassZ - 0.2, navy, cafeDoor1 - 0.9);
  parts.stone.push(only(block(cafeDoor0, cafeDoor1, -0.02, 0.09, glassZ - 0.4, wallZ + 0.2, 0x8f897d), 'front', 'up'));
  parts.inside.push(...poster(99.6, 3, glassZ - 0.12, 1.5, [0xf0e4c8, 0x24415a, 0x8a5230], 0.55));
  for (const [a, b] of [[71.2, 83.6], [83.9, 89.1], [89.4, 101.8]] as const) {
    awning(parts, a, b, detail);
  }
  signBoard(
    parts,
    {
      text: signText('open_lot', 'BLUE KETTLE CAFE'),
      x0: 75.4,
      x1: 97.6,
      y0: 12.7,
      y1: 15.5,
      z: -0.45,
      board: 0x172a3b,
      frame: 0xcdbd92,
      color: 0xf2e5c8,
      letterFt: 1.55,
      lamps: 4,
    },
    lampsLit,
    detail,
  );
  downspout(parts, 69.2, -0.7, 15.7, 0xb0b3a5, detail);
  downspout(parts, 102.7, -0.7, 15.7, 0xb0b3a5, detail);
  louver(parts, 37.9, 12.2, wallZ, 1.8, 1.3, 0x858d80, detail);
  addressPlate(parts, 70.2, 7.4, -0.7);
  parts.stains.push(stain(52, 32, 15.8, 14, 2.6, wallZ, 131), stain(86, 30, 15.8, 12, 2.4, wallZ, 132));
}

/** 布雨棚：斜面依骨架分段，兩根骨架之間微微下垂；前面一片垂邊，兩側是三角形，底面看得到布的背面。 */
function awning(parts: Parts, x0: number, x1: number, detail: VehicleDetail): void {
  const color = 0x234f80;
  const [backY, backZ, frontY, frontZ, valance] = [12.3, -1.05, 9.95, 3.1, 0.85];
  const bays = Math.max(2, Math.round((x1 - x0) / (detail === 'low' ? 4 : 2.1)));
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  const at = (x: number, t: number, sag: number): Vector3 =>
    new Vector3(x, backY + (frontY - backY) * t - sag, backZ + (frontZ - backZ) * t);
  const hem = (x: number): Vector3 => new Vector3(x, frontY - valance, frontZ + 0.02);
  for (let bay = 0; bay < bays; bay += 1) {
    const [a, b] = [x0 + ((x1 - x0) * bay) / bays, x0 + ((x1 - x0) * (bay + 1)) / bays];
    const middle = (a + b) / 2;
    const tone = 1 + 0.05 * ((bay % 2) * 2 - 1);
    for (const [left, right, sagLeft, sagRight] of [[a, middle, 0, 0.11], [middle, b, 0.11, 0]] as const) {
      const [topLeft, topRight, midLeft, midRight] = [at(left, 0, 0), at(right, 0, 0), at(left, 0.5, sagLeft), at(right, 0.5, sagRight)];
      const [lowLeft, lowRight] = [at(left, 1, 0), at(right, 1, 0)];
      faces.push(
        [midLeft, midRight, topRight, topLeft],
        [lowLeft, lowRight, midRight, midLeft],
        [hem(left), hem(right), lowRight, lowLeft],
      );
      colors.push(shade(color, tone), shade(color, tone), shade(color, tone * 0.9));
    }
  }
  const [topLeft, topRight, lowLeft, lowRight] = [at(x0, 0, 0.12), at(x1, 0, 0.12), at(x0, 1, 0.12), at(x1, 1, 0.12)];
  faces.push([topLeft, topRight, lowRight, lowLeft], [hem(x1), hem(x0), lowLeft, lowRight]);
  colors.push(shade(color, 0.6), shade(color, 0.6));
  for (const x of [x0, x1]) {
    const side = [at(x, 0, 0), at(x, 1, 0), hem(x), new Vector3(x, frontY, backZ)];
    faces.push(side, [...side].reverse());
    colors.push(shade(color, 0.8), shade(color, 0.6));
  }
  parts.matte.push(
    polygons(faces, colors),
    // 垂邊下緣的白邊。
    panel(x0, x1, frontY - valance, frontY - valance + 0.1, frontZ + 0.03, 0xd9d5c6),
  );
}

// ── 走道上的東西（z 在 0 到 3 ft 之間；走道本身是關卡做的）─────────────────────────────────

/** 冰櫃：兩扇門、直的把手、上面一條寫著 ICE 的燈箱。 */
function iceChest(parts: Parts, x: number, detail: VehicleDetail): void {
  const [w, front] = [2.7, 2.7];
  const shown = ['front', 'left', 'right', 'up'] as const;
  parts.trim.push(
    only(block(x - w, x + w, 0, 0.35, 0.3, front - 0.15, 0x2c2f31), ...shown),
    only(block(x - w, x + w, 0.35, 5.5, 0.2, front, 0xd5dada), ...shown),
    only(block(x - w - 0.04, x + w + 0.04, 5.5, 6.75, 0.2, front + 0.06, 0x24528a), ...shown, 'down'),
    only(block(x - 0.05, x + 0.05, 0.5, 5.4, front, front + 0.03, 0x55595a), 'front'),
  );
  for (const side of [-1, 1]) {
    const middle = x + side * w * 0.5;
    const half = w * 0.46;
    parts.trim.push(
      only(block(middle - half, middle + half, 0.6, 5.3, front, front + 0.12, 0xe2e6e4), ...shown),
      panel(middle - half, middle + half, 1.2, 1.9, front + 0.13, 0x4f8fbd),
      only(block(x + side * 0.29 - 0.05, x + side * 0.29 + 0.05, 2.2, 3.9, front + 0.12, front + 0.28, 0x8a9092), ...shown),
    );
  }
  parts.letters.push(
    lettering(signText('open_lot', 'ICE'), { x, y: 5.68, z: front + 0.06, height: 0.9, depth: 0.05, color: 0xffffff, tracking: 0.3 }, detail),
  );
}

/** 換瓦斯桶的鐵籠：框架、鐵絲網、兩層鋼瓶。 */
function propaneCage(parts: Parts, x: number, detail: VehicleDetail): void {
  const [half, back, front, top] = [2.2, 0.4, 2.8, 5.4];
  const steel = 0xa9adab;
  for (const px of [x - half, x, x + half]) {
    for (const z of [back, front]) {
      parts.metal.push(only(block(px - 0.06, px + 0.06, 0, top, z - 0.06, z + 0.06, steel), 'front', 'left', 'right'));
    }
  }
  for (const y of [0.35, 2.85, top]) {
    parts.metal.push(only(block(x - half, x + half, y - 0.05, y + 0.05, back, front, y === top ? steel : shade(steel, 0.75)), 'front', 'left', 'right', 'up'));
  }
  // 鐵絲網：正面與兩側的細線。
  const step = detail === 'low' ? 1.1 : 0.42;
  for (let px = x - half + step; px < x + half; px += step) {
    parts.metal.push(panel(px - 0.022, px + 0.022, 0.4, top, front, steel));
  }
  for (let y = 0.35 + step; y < top; y += step) {
    parts.metal.push(panel(x - half, x + half, y - 0.02, y + 0.02, front - 0.01, steel));
  }
  for (let z = back + step; z < front; z += step) {
    for (const side of ['left', 'right'] as const) {
      const px = side === 'left' ? x - half : x + half;
      parts.metal.push(only(block(px - 0.02, px + 0.02, 0.4, top, z - 0.022, z + 0.022, steel), side));
    }
  }
  const segments = detail === 'low' ? 5 : 11;
  for (const y of [0.4, 2.9]) {
    for (const px of [-1.62, -0.54, 0.54, 1.62]) {
      const color = px === 0.54 && y > 1 ? 0x8fa6b0 : 0xcfd1ce;
      parts.metal.push(
        tube(0.48, 0.48, 0.95, x + px, y + 0.12, 1.9, color, segments),
        tube(0.24, 0.48, 0.24, x + px, y + 1.07, 1.9, color, segments),
      );
      if (detail === 'high') {
        parts.metal.push(tube(0.26, 0.26, 0.3, x + px, y + 1.28, 1.9, shade(color, 0.8), segments));
      }
    }
  }
  parts.trim.push(only(block(x - 1.1, x + 1.1, top - 0.95, top - 0.2, front + 0.03, front + 0.07, 0xa82a22), 'front', 'left', 'right', 'up', 'down'));
}

/** 賣報紙的箱子：腳、箱身、玻璃後面一疊報紙、投幣盒。 */
function newspaperBox(parts: Parts, x: number, color: number): void {
  const shown = ['front', 'left', 'right', 'up'] as const;
  parts.metal.push(
    only(block(x - 0.5, x + 0.5, 0, 0.12, 0.5, 1.7, 0x3a3d3e), ...shown),
    only(block(x - 0.12, x + 0.12, 0.1, 1.2, 1, 1.24, 0x3a3d3e), ...shown),
    only(block(x - 0.78, x + 0.78, 1.2, 3.35, 0.45, 1.8, color), ...shown, 'down'),
    only(block(x - 0.7, x + 0.7, 3.35, 4, 0.5, 1.4, shade(color, 0.85)), ...shown),
    panel(x - 0.6, x + 0.6, 1.95, 3.15, 1.83, 0x16191b),
    only(block(x - 0.3, x + 0.3, 1.45, 1.6, 1.8, 1.92, 0xb9bdbb), ...shown),
    panel(x + 0.35, x + 0.55, 3.5, 3.85, 1.42, 0xb9bdbb),
  );
  parts.matte.push(
    panel(x - 0.5, x + 0.5, 2, 3, 1.84, 0xd9d5ca),
    panel(x - 0.42, x + 0.42, 2.78, 2.92, 1.845, 0x2c2b29),
    panel(x - 0.42, x + 0.05, 2.25, 2.7, 1.845, 0x8d8a83),
  );
}

/** 長椅：木條的椅面與椅背、鑄鐵的腳。 */
function bench(parts: Parts, x: number): void {
  const wood = 0x7a4e2e;
  const shown = ['front', 'left', 'right', 'up'] as const;
  for (let slat = 0; slat < 5; slat += 1) {
    parts.matte.push(only(block(x - 3, x + 3, 1.42, 1.54, 0.95 + slat * 0.33, 1.2 + slat * 0.33, shade(wood, 0.92 + 0.05 * (slat % 3))), ...shown));
  }
  for (let slat = 0; slat < 4; slat += 1) {
    const [y, z] = [1.75 + slat * 0.38, 0.72 - slat * 0.05];
    parts.matte.push(only(block(x - 3, x + 3, y, y + 0.28, z, z + 0.1, shade(wood, 0.9 + 0.06 * (slat % 2))), ...shown));
  }
  for (const side of [x - 2.6, x + 2.6]) {
    parts.trim.push(
      bar([side, 0, 0.7], [side, 1.42, 0.9], 0.16, DARK_STEEL),
      bar([side, 0, 2.6], [side, 1.42, 2.4], 0.16, DARK_STEEL),
      bar([side, 1.36, 0.8], [side, 1.36, 2.55], 0.14, DARK_STEEL),
      bar([side, 1.36, 0.85], [side, 3.25, 0.5], 0.14, DARK_STEEL),
      bar([side, 2.05, 0.85], [side, 2.05, 2.45], 0.12, DARK_STEEL),
      bar([side, 1.4, 2.4], [side, 2.05, 2.4], 0.12, DARK_STEEL),
    );
  }
}

/** 一袋土：中間鼓、兩端的封口扁，正面往外鼓；朝上的那一面有一塊淺色的標籤。 */
function soilBag(x: number, y: number, z: number, turn: number, color: number, detail: VehicleDetail): BufferGeometry {
  // 沿長邊的八個位置；標籤的兩條邊各有兩排重疊的頂點（一排袋子的顏色、一排標籤的顏色），邊緣才是俐落的。
  const along = [-0.5, -0.44, -0.27, -0.27, 0.27, 0.27, 0.44, 0.5];
  const geometry = tinted(detail === 'low' ? new BoxGeometry(1, 1, 1) : new BoxGeometry(1, 1, 1, 7, 2, 3), color);
  const positions = geometry.getAttribute('position');
  const normals = geometry.getAttribute('normal');
  const colors = geometry.getAttribute('color');
  const label = new Color(0xd8cba4);
  for (let index = 0; index < positions.count; index += 1) {
    const column = Math.round((positions.getX(index) + 0.5) * 7);
    const [px, py, pz] = [along[column] ?? 0, positions.getY(index), positions.getZ(index)];
    if (normals.getY(index) > 0.5 && (column === 3 || column === 4)) {
      colors.setXYZ(index, label.r, label.g, label.b);
    }
    const thick = (1 - 0.8 * (2 * px) ** 6) * (1 - 0.45 * (2 * pz) ** 4);
    positions.setXYZ(index, px * 2.1, py * 0.56 * thick, pz * (py === 0 ? 1.5 : 1.3) * (1 - 0.12 * (2 * px) ** 4));
  }
  geometry.computeVertexNormals();
  return geometry.rotateY(turn).translate(x, y + 0.26, z);
}

/** 盆栽：盆子、土與一叢葉子。 */
function pottedShrub(parts: Parts, x: number, z: number, radius: number, pot: number, leaf: number, detail: VehicleDetail, seed: number): void {
  const height = radius * 1.15;
  const segments = detail === 'low' ? 7 : 14;
  parts.matte.push(
    tube(radius * 0.78, radius * 0.56, height, x, 0, z, pot, segments),
    disc(radius * 0.8, x, height, z, 0x2e2219, segments),
  );
  if (detail === 'high') {
    parts.matte.push(tube(radius * 0.86, radius * 0.86, height * 0.16, x, height * 0.86, z, shade(pot, 1.1), segments));
  }
  parts.leaves.push(shrub(radius * 1.05, x, height + radius * 0.78, z, leaf, detail, seed));
}

/** 咖啡座：圓桌、中柱與底盤，兩旁各一張鐵椅。 */
function cafeTable(parts: Parts, x: number, detail: VehicleDetail): void {
  const z = 1.85;
  parts.trim.push(
    cylinder(1.08, 1.08, 0.1, x, 2.42, z, 0xb7b4a9, detail === 'low' ? 10 : 20),
    tube(0.08, 0.08, 2.4, x, 0.05, z, DARK_STEEL, 6),
    tube(0.2, 0.72, 0.1, x, 0, z, DARK_STEEL, 10),
  );
  const color = 0x27506f;
  const sides = ['left', 'right', 'up', 'down'] as const;
  const shown = ['front', 'left', 'right', 'up'] as const;
  for (const side of [-1, 1]) {
    const seat = x + side * 1.95;
    parts.trim.push(only(block(seat - 0.65, seat + 0.65, 1.45, 1.53, z - 0.65, z + 0.65, color), ...shown));
    for (const dz of [-0.55, 0.55]) {
      parts.trim.push(
        only(bar([seat - side * 0.55, 1.45, z + dz], [seat - side * 0.62, 0, z + dz * 1.1], 0.08, color), ...sides),
        only(bar([seat + side * 0.75, 0, z + dz * 1.1], [seat + side * 0.62, 1.5, z + dz], 0.08, color), ...sides),
        only(bar([seat + side * 0.62, 1.5, z + dz], [seat + side * 0.8, 2.95, z + dz], 0.08, color), ...sides),
      );
    }
    for (const y of [2, 2.4, 2.8]) {
      const lean = seat + side * (0.62 + (y - 1.5) * 0.124);
      parts.trim.push(only(block(lean - 0.03, lean + 0.03, y, y + 0.2, z - 0.55, z + 0.55, color), ...shown));
    }
  }
}

/** 棧板上的土袋與靠在磚柱上的木板。 */
function lumberAndSoil(parts: Parts, detail: VehicleDetail, rng: Rng): void {
  const wood = 0x94744c;
  for (const z of [0.7, 1.75, 2.8]) {
    parts.matte.push(only(block(-76, -70.4, 0, 0.32, z - 0.15, z + 0.15, shade(wood, 0.8)), 'front', 'left', 'right'));
  }
  for (let plank = 0; plank < 6; plank += 1) {
    parts.matte.push(only(block(-76, -70.4, 0.32, 0.4, 0.45 + plank * 0.44, 0.78 + plank * 0.44, wood), 'front', 'left', 'right', 'up'));
  }
  // 三疊：每一疊是同一種，高度不同；後排只有最上面看得到。
  for (const [x, layers, color] of [[-75, 4, 0x2f5a33], [-72.95, 5, 0x6a3518], [-70.95, 3, 0x2b4a68]] as const) {
    for (let layer = 0; layer < layers; layer += 1) {
      for (const z of layer === layers - 1 ? [2.15, 0.85] : [2.15]) {
        const tone = shade(color, 0.85 + 0.3 * rng());
        parts.matte.push(soilBag(x + (rng() - 0.5) * 0.2, 0.38 + layer * 0.47, z, (rng() - 0.5) * 0.16, tone, detail));
      }
    }
  }
  for (let plank = 0; plank < 5; plank += 1) {
    const length = 8.4 + 1.5 * rng();
    const foot = 1.5 + 0.4 * rng();
    const lean = Math.asin((foot + 0.5) / length);
    parts.matte.push(
      block(-0.23, 0.23, 0, length, -0.07, 0.07, shade(0xa8804c, 0.78 + 0.34 * rng()))
        .rotateX(-lean)
        .translate(-69.7 + plank * 0.52, 0.05, foot),
    );
  }
}

function walkway(parts: Parts, detail: VehicleDetail): void {
  const rng = createRng(0x71c5);
  propaneCage(parts, -79.5, detail);
  lumberAndSoil(parts, detail, rng);
  for (const [index, x] of [-49.2, -46.9, -44.5, -42.2, -39.8].entries()) {
    const leaf = [0x4f7a3c, 0x5f8a45, 0x6d8a3a][index % 3] ?? 0x4f7a3c;
    pottedShrub(parts, x, 1.5, 0.82 + 0.14 * rng(), index % 2 === 0 ? 0x8e5234 : 0x33302c, leaf, detail, 40 + index);
  }

  iceChest(parts, -29.9, detail);
  newspaperBox(parts, -25.8, 0x1f4576);
  newspaperBox(parts, -24, 0xb58a20);
  if (detail === 'low') {
    parts.metal.push(tube(1, 0.85, 3, -16.4, 0, 1.2, 0x2f5d44, 9), tube(0.5, 1.06, 1, -16.4, 3, 1.2, 0x23282a, 9));
  } else {
    const metresToFeet = 1 / ftToM(1);
    parts.metal.push(createBinGeometry().scale(metresToFeet, metresToFeet, metresToFeet).translate(-16.4, 0, 1.2));
  }
  // 套在一起的推車：車頭朝右，把手靠門。鐵絲太細，看不到兩端；low 沒有輪子。
  for (let cart = 0; cart < (detail === 'low' ? 2 : 10); cart += 1) {
    for (const part of shoppingCartParts(1.5, -17.2 - cart * 0.88)) {
      const wire = part.getIndex()?.count === 36;
      if (wire || detail === 'high') {
        parts.trim.push((wire ? only(part, 'left', 'right', 'up', 'down') : part).rotateY(-Math.PI / 2));
      }
    }
  }

  bench(parts, 48);
  cafeTable(parts, 77.6, detail);
  cafeTable(parts, 95.4, detail);
  for (const [index, x] of [82.6, 90.4].entries()) {
    pottedShrub(parts, x, 1.3, 1.1, 0x2d3f50, 0x4a7440, detail, 60 + index);
  }
}

// ── 合起來 ───────────────────────────────────────────────────────────────

/** 雨遮底下只照得到一半的天空：越靠近雨遮越暗，往下漸漸恢復。 */
function shadeUnderCovers(geometry: BufferGeometry): void {
  const positions = geometry.getAttribute('position');
  const colors = geometry.getAttribute('color');
  for (let index = 0; index < positions.count; index += 1) {
    const [x, y] = [positions.getX(index), positions.getY(index)];
    const cover = COVERS.find(({ x0, x1, y: under }) => x > x0 - 0.05 && x < x1 + 0.05 && y < under + 0.05);
    if (cover !== undefined) {
      const light = 1 - 0.42 * Math.max(0, 1 - (cover.y - y) / 11);
      colors.setXYZ(index, colors.getX(index) * light, colors.getY(index) * light, colors.getZ(index) * light);
    }
  }
}

function createMaterials(detail: VehicleDetail, lampsLit: boolean): Record<Kind, Material> {
  const parameters = { vertexColors: true };
  const letters = new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.45,
    emissive: 0xffffff,
    emissiveIntensity: lampsLit ? 0.9 : 0,
    ...parameters,
  });
  // 夜裡字自己亮：亮度跟著頂點顏色，側面才不會跟正面一樣亮。
  letters.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;',
    );
  };
  letters.customProgramCacheKey = () => 'storefrontLetters';
  return {
    stucco: createScenerySurface('plaster', { color: 0xffffff, overlays: { dirt: 0.45, streaks: 0.4 }, parameters }),
    brick: createScenerySurface('brick', { color: 0xffffff, overlayTint: 0.62, parameters }),
    stone: createScenerySurface('concrete', { color: 0xffffff, overlays: { tireMarks: 0, oil: 0 }, parameters }),
    gravel: createScenerySurface('asphaltDry', { color: 0xffffff, overlays: { tireMarks: 0, oil: 0 }, parameters }),
    trim: createScenerySurface('plastic', {
      color: 0xffffff,
      roughness: 0.78,
      tileM: 3,
      normalScale: 0.3,
      overlays: { dirt: 0.25, streaks: 0.35 },
      parameters,
    }),
    metal: createScenerySurface('paintedMetal', { color: 0xffffff, overlayTint: 0.6, parameters }),
    matte: new MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, ...parameters }),
    letters,
    inside: createInteriorMaterial(detail),
    glass: createStorefrontGlass(detail),
    leaves: createLeafMaterial(),
    stains: new MeshStandardMaterial({ color: 0x2e281f, roughness: 1, transparent: true, depthWrite: false, ...parameters }),
  };
}

/**
 * 一整排店面（公尺，本地座標見檔頭）。
 * @param options.detail low：字沒有側面、推車與葉子少、窗格較疏
 * @param options.lampsLit 天黑了：招牌的字與牆上的燈亮著
 */
export function createStorefrontRow({ detail, lampsLit }: { detail: VehicleDetail; lampsLit: boolean }): Group {
  const parts = Object.fromEntries(KINDS.map((kind) => [kind, [] as BufferGeometry[]])) as Parts;
  hardware(parts, lampsLit, detail);
  market(parts, lampsLit, detail);
  tenants(parts, lampsLit, detail);
  roofs(parts, detail);
  walkway(parts, detail);
  parts.inside.push(
    ...hardwareInterior([[-83.6, -71.6], [-66.2, -54.4], [-49.2, -37.2]], detail),
    ...marketInterior(detail),
    ...laundryInterior(detail),
    ...cafeInterior(detail),
  );

  const group = new Group();
  group.name = 'storefrontRow';
  const materials = createMaterials(detail, lampsLit);
  const scale = ftToM(1);
  for (const kind of KINDS) {
    const geometry = mergeGeometries(parts[kind]);
    const solid = kind !== 'inside' && kind !== 'glass' && kind !== 'stains';
    if (solid) {
      shadeUnderCovers(geometry);
    }
    const mesh = new Mesh(geometry.scale(scale, scale, scale), materials[kind]);
    mesh.name = `storefront:${kind}`;
    mesh.castShadow = solid;
    mesh.receiveShadow = solid || kind === 'stains';
    // 玻璃後面才是要算遮蔽的東西；鏤空的葉子在那一遍會變成整片的方塊，水痕沒有實體表面。
    mesh.userData[SKIP_AMBIENT_OCCLUSION] = kind === 'glass' || kind === 'leaves' || kind === 'stains';
    group.add(mesh);
  }

  registerCameraBlockers(
    group,
    [HARDWARE, MARKET, TENANTS].map(({ x0, x1, top }) =>
      occluderBox(
        { x: ftToM((x0 + x1) / 2), y: ftToM(top / 2), z: ftToM(-DEPTH_FT / 2) },
        { x: ftToM(x1 - x0), y: ftToM(top), z: ftToM(DEPTH_FT) },
      ),
    ),
  );
  return group;
}
