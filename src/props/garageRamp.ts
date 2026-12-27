// 錯層車庫的坡道：坡道的側牆、上半層邊緣的擋土牆、坡道面（掃毛水泥、人字形的防滑淺溝、輪胎磨黑的輪跡）與頭尾的警示漆，
// 以及擋住高低落差的矮牆。
// 地坪本身（兩層與坡道面）是車庫外殼的地板沿著坡道折起來的（garageShell.ts）；矮牆是障礙物，有碰撞。
import { BufferAttribute, BufferGeometry, Color, MathUtils, Vector3 } from 'three';
import { createRng } from '../core/rng';
import { mToFt } from '../core/units';
import type { BoundsFt } from '../level/collision';
import { assemble, box, type Point } from './partShapes';

const CONCRETE = 0xa7a59e;
const CONCRETE_LIGHT = 0xb9b6ad;
const CONCRETE_DARK = 0x8f8d86;
/** 牆腳與矮牆底部的髒污。 */
const GRIME = 0x5f5d57;
const HAZARD_YELLOW = 0xd9ae22;
const HAZARD_BLACK = 0x1c1c1e;
/** 磨舊的黃漆：稜角上露出底下的水泥。 */
const YELLOW_WORN = 0xc2ab66;
const RUBBER = 0x2a2b2d;
const RUBBER_WORN = 0x4a4b4c;
/** 踢腳：與四周的牆同一色（garageShell.ts 的 WALL_BANDS）。 */
const SKIRTING = 0x33383c;

/** 矮牆高（英尺）。 */
export const PARAPET_HEIGHT_FT = 3;

/** 一片四邊形（沒有索引）：四個角從正面看逆時針，每個角一個顏色；其中兩個角可以重合。 */
function quad(corners: readonly [Point, Point, Point, Point], colors: readonly [number, number, number, number]): BufferGeometry {
  const [a, b, c, d] = corners.map((corner) => new Vector3(...corner)) as [Vector3, Vector3, Vector3, Vector3];
  const normal = c.clone().sub(a).cross(d.clone().sub(b)).normalize().toArray();
  const order = [0, 1, 2, 0, 2, 3] as const;
  const uvs = [[0, 0], [1, 0], [1, 1], [0, 1]] as const;
  const attribute = (rows: readonly (readonly number[])[]): BufferAttribute =>
    new BufferAttribute(new Float32Array(rows.flat()), rows[0]?.length ?? 0);
  return new BufferGeometry()
    .setAttribute('position', attribute(order.map((index) => corners[index])))
    .setAttribute('normal', attribute(order.map(() => normal)))
    .setAttribute('uv', attribute(order.map((index) => uvs[index])))
    .setAttribute('color', attribute(order.map((index) => new Color(colors[index]).toArray())));
}

function mix(from: number, to: number, t: number): number {
  return new Color(from).lerp(new Color(to), t).getHex();
}

// ── 矮牆 ─────────────────────────────────────────────────────────────

/** 矮牆的半邊剖面，由下往上一段一段：[半寬, 高度] 到 [半寬, 高度]、下緣與上緣的顏色。 */
const PARAPET_PROFILE = [
  // 深色的底座。
  { from: [0.35, 0], to: [0.35, 0.3], colors: [GRIME, CONCRETE_DARK] },
  { from: [0.35, 0.3], to: [0.29, 0.38], colors: [CONCRETE_DARK, CONCRETE_DARK] },
  // 牆身：越靠近地面越髒。
  { from: [0.29, 0.38], to: [0.29, 1.3], colors: [GRIME, CONCRETE], painted: true },
  // 橡膠防撞條，上下倒角。
  { from: [0.29, 1.3], to: [0.345, 1.38], colors: [RUBBER, RUBBER] },
  { from: [0.345, 1.38], to: [0.345, 1.74], colors: [RUBBER, RUBBER] },
  { from: [0.345, 1.74], to: [0.29, 1.82], colors: [RUBBER_WORN, RUBBER_WORN] },
  { from: [0.29, 1.82], to: [0.29, 2.5], colors: [CONCRETE, CONCRETE_DARK], painted: true },
  // 壓頂：底下挑出一點（滴水），黃漆的側面，上緣磨舊的倒角。
  { from: [0.29, 2.5], to: [0.345, 2.54], colors: [GRIME, GRIME] },
  { from: [0.345, 2.54], to: [0.345, 2.84], colors: [HAZARD_YELLOW, HAZARD_YELLOW] },
  { from: [0.345, 2.84], to: [0.25, PARAPET_HEIGHT_FT], colors: [YELLOW_WORN, HAZARD_YELLOW] },
] as const;

/** 矮牆側面沿長度的蹭痕：貼在 x 上的長條（只有長條拉長之後還像蹭痕）。 */
const PARAPET_SCUFFS = [
  { x: 0.293, y: 0.95, height: 0.05, fromZ: -3.9, toZ: -1.6, color: RUBBER_WORN },
  { x: 0.293, y: 1.12, height: 0.03, fromZ: -3.2, toZ: -0.4, color: RUBBER },
  { x: 0.293, y: 2.02, height: 0.04, fromZ: 0.8, toZ: 2.9, color: RUBBER_WORN },
  { x: 0.35, y: 1.5, height: 0.05, fromZ: -4.2, toZ: 0.6, color: RUBBER_WORN },
  { x: 0.35, y: 1.6, height: 0.03, fromZ: 1.4, toZ: 4.1, color: CONCRETE_DARK },
  { x: 0.35, y: 2.6, height: 0.05, fromZ: -4.4, toZ: -2.1, color: YELLOW_WORN },
  { x: 0.35, y: 2.72, height: 0.04, fromZ: 0.3, toZ: 3.4, color: CONCRETE_DARK },
] as const;

/**
 * 矮牆的幾何（公尺，底面在 y = 0）：0.7 × 10 ft，長度方向 = 本地 Z，由關卡的 size 拉長成 2–4 倍，
 * 所以細節都做在剖面上；兩端漆成黃色，端面上有黑色斜紋。
 */
export function createGarageParapetGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const halfLength = 5;
  // 端面縮進去一點，斜紋貼在最外面。
  const endZ = halfLength - 0.01;
  const paintZ = endZ - 0.3;
  for (const segment of PARAPET_PROFILE) {
    const [[lowX, lowY], [highX, highY]] = [segment.from, segment.to];
    const painted = 'painted' in segment;
    for (const [fromZ, toZ, end] of [[-endZ, -paintZ, true], [-paintZ, paintZ, false], [paintZ, endZ, true]] as const) {
      const [low, high] = painted && end ? [YELLOW_WORN, HAZARD_YELLOW] : segment.colors;
      parts.push(
        quad([[lowX, lowY, toZ], [lowX, lowY, fromZ], [highX, highY, fromZ], [highX, highY, toZ]], [low, low, high, high]),
        quad([[-lowX, lowY, fromZ], [-lowX, lowY, toZ], [-highX, highY, toZ], [-highX, highY, fromZ]], [low, low, high, high]),
      );
    }
    const [low, high] = lowY < 0.38 ? segment.colors : [HAZARD_YELLOW, HAZARD_YELLOW];
    for (const side of [-1, 1]) {
      const z = side * endZ;
      parts.push(
        quad(
          [[-side * lowX, lowY, z], [side * lowX, lowY, z], [side * highX, highY, z], [-side * highX, highY, z]],
          [low, low, high, high],
        ),
      );
    }
  }
  const top = (halfWidth: number, y: number, fromZ: number, toZ: number, x: number, color: number): BufferGeometry =>
    quad(
      [[x - halfWidth, y, toZ], [x + halfWidth, y, toZ], [x + halfWidth, y, fromZ], [x - halfWidth, y, fromZ]],
      [color, color, color, color],
    );
  parts.push(
    top(0.25, PARAPET_HEIGHT_FT, -endZ, endZ, 0, HAZARD_YELLOW),
    // 頂面磨掉漆的長條。
    top(0.05, PARAPET_HEIGHT_FT + 0.005, -4.1, -1.2, 0.12, YELLOW_WORN),
    top(0.03, PARAPET_HEIGHT_FT + 0.005, -0.6, 3.6, -0.14, YELLOW_WORN),
    top(0.02, PARAPET_HEIGHT_FT + 0.005, 1.1, 2.7, 0.06, CONCRETE_DARK),
  );
  for (const side of [-1, 1]) {
    // 端面的斜紋，每一道都整條落在牆身的範圍裡。
    for (let y = 0.42; y < 2.2; y += 0.56) {
      const [left, right, z] = [-side * 0.29, side * 0.29, side * halfLength];
      parts.push(
        quad(
          [[left, y, z], [right, y + 0.4, z], [right, y + 0.68, z], [left, y + 0.28, z]],
          [HAZARD_BLACK, HAZARD_BLACK, HAZARD_BLACK, HAZARD_BLACK],
        ),
      );
    }
    for (const { x, y, height, fromZ, toZ, color } of PARAPET_SCUFFS) {
      // 另一面的蹭痕轉半圈，兩面才不會一樣。
      const [near, far] = [side * toZ, side * fromZ];
      parts.push(
        quad(
          [[side * x, y, near], [side * x, y, far], [side * x, y + height, far], [side * x, y + height, near]],
          [color, color, color, color],
        ),
      );
    }
  }
  return assemble(parts);
}

// ── 側牆與擋土牆 ───────────────────────────────────────────────────────

/** 牆面（英尺）：一塊模板大約多寬、髒污到多高、踢腳與頂緣的板邊。 */
const WALL_FT = { panel: 7, grime: 1.3, skirting: 0.45, edge: 0.42 };

/**
 * 一面水泥牆朝外的那一面：模板接縫、繫桿孔、頂緣凸出的樓板邊（底下一道滴水的髒線與水痕）、踢腳。
 * @param origin 從正面看左下角
 * @param right 從正面看往右的方向（場地上的單位向量）
 * @param heights 左端與右端的高度，中間是直線
 */
function wallFace(
  origin: { readonly x: number; readonly z: number },
  right: { readonly x: number; readonly z: number },
  length: number,
  heights: readonly [number, number],
): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  const at = (u: number, y: number, out: number): Point => [
    origin.x + right.x * u - right.z * out,
    y,
    origin.z + right.z * u + right.x * out,
  ];
  const heightAt = (u: number): number => MathUtils.lerp(heights[0], heights[1], u / length);
  /** 左右兩端各從 low 到 high 的一片，貼在牆面外 out 的地方。 */
  const patch = (
    [fromU, toU]: readonly [number, number],
    low: (u: number) => number,
    high: (u: number) => number,
    out: number,
    colors: readonly [number, number, number, number],
  ): BufferGeometry =>
    quad([at(fromU, low(fromU), out), at(toU, low(toU), out), at(toU, high(toU), out), at(fromU, high(fromU), out)], colors);
  /** 凸出牆面 out 的一條，連同看得到的上緣與下緣。 */
  const band = (
    span: readonly [number, number],
    low: (u: number) => number,
    high: (u: number) => number,
    out: number,
    color: number,
  ): BufferGeometry[] => {
    const [fromU, toU] = span;
    const colors = [color, color, color, color] as const;
    return [
      patch(span, low, high, out, colors),
      quad([at(fromU, high(fromU), out), at(toU, high(toU), out), at(toU, high(toU), 0), at(fromU, high(fromU), 0)], colors),
      quad([at(fromU, low(fromU), 0), at(toU, low(toU), 0), at(toU, low(toU), out), at(fromU, low(fromU), out)], colors),
    ];
  };
  const ground = (): number => 0;
  const upTo = (limit: number) => (u: number): number => Math.min(limit, heightAt(u));
  const underEdge = (u: number): number => Math.max(heightAt(u) - WALL_FT.edge, 0);
  const rng = createRng(Math.round(length * 10));

  const count = Math.max(1, Math.round(length / WALL_FT.panel));
  for (let index = 0; index < count; index += 1) {
    const span = [(index * length) / count, ((index + 1) * length) / count] as const;
    const [fromU, toU] = span;
    const grimeTop = upTo(WALL_FT.grime);
    const [topLeft, topRight] = [fromU, toU].map((u) => mix(GRIME, CONCRETE, grimeTop(u) / WALL_FT.grime)) as [number, number];
    parts.push(
      patch(span, ground, grimeTop, 0, [GRIME, GRIME, topRight, topLeft]),
      patch(span, grimeTop, heightAt, 0, [topLeft, topRight, CONCRETE, CONCRETE]),
      ...band(span, ground, upTo(WALL_FT.skirting), 0.05, SKIRTING),
      ...band(span, underEdge, (u) => Math.max(heightAt(u) - 0.01, 0), 0.1, CONCRETE_LIGHT),
      patch(span, (u) => Math.max(underEdge(u) - 0.09, 0), underEdge, 0.012, [CONCRETE_DARK, CONCRETE_DARK, GRIME, GRIME]),
    );
    if (index > 0) {
      parts.push(patch([fromU - 0.035, fromU + 0.035], ground, underEdge, 0.015, [GRIME, GRIME, GRIME, GRIME]));
    }
    // 繫桿孔：每塊模板兩行兩列，六角形的小凹點。
    for (const u of [0.25, 0.75].map((t) => MathUtils.lerp(fromU, toU, t))) {
      for (const y of [1.7, 3.6].filter((row) => row < underEdge(u) - 0.3)) {
        const colors = [GRIME, GRIME, GRIME, GRIME] as const;
        const half = (tip: number): BufferGeometry =>
          quad(
            [at(u - 0.04, y - tip, 0.012), at(u + 0.04, y - tip, 0.012), at(u + 0.08, y, 0.012), at(u - 0.08, y, 0.012)],
            colors,
          );
        const lower = half(0.07);
        const upper = quad(
          [at(u - 0.08, y, 0.012), at(u + 0.08, y, 0.012), at(u + 0.04, y + 0.07, 0.012), at(u - 0.04, y + 0.07, 0.012)],
          colors,
        );
        parts.push(lower, upper);
      }
    }
    // 從樓板邊往下流的水痕，往下淡回水泥的顏色。
    for (let streak = 0; streak < 3; streak += 1) {
      const u = MathUtils.lerp(fromU + 0.3, toU - 0.5, rng());
      const drop = 0.6 + rng() * 1.2;
      if (underEdge(u) - drop > WALL_FT.grime) {
        parts.push(
          patch([u, u + 0.08 + rng() * 0.16], (at) => underEdge(at) - drop, underEdge, 0.008, [
            CONCRETE,
            CONCRETE,
            CONCRETE_DARK,
            CONCRETE_DARK,
          ]),
        );
      }
    }
  }
  // 坡道底牆低於髒污的高度，有些片壓成一條線（沒有法線），拿掉。
  return parts.filter((part) => new Vector3().fromBufferAttribute(part.getAttribute('normal'), 0).lengthSq() > 0);
}

/** 舊的車庫外殼（garageShell.ts）畫的坡道：世界 3 換完就跟著外殼一起拿掉。 */
export interface ShellRamp {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly riseM: number;
  readonly up: 1 | -1;
}

/** 坡道的範圍與高差（英尺）。 */
function rampFt(ramp: ShellRamp): { minX: number; maxX: number; minZ: number; maxZ: number; rise: number } {
  return {
    minX: mToFt(ramp.minX),
    maxX: mToFt(ramp.maxX),
    minZ: mToFt(ramp.minZ),
    maxZ: mToFt(ramp.maxZ),
    rise: mToFt(ramp.riseM),
  };
}

/**
 * 坡道的側牆與擋土牆（英尺，世界座標）；四周的牆在坡道那一段的天花板斜上去，牆腳另外補到下半層的地坪。
 * 側牆與擋土牆只有朝下半層的那一面：背面在坡道與上半層的地坪底下，看不到。
 * @param wallFt 四周的牆的厚度
 */
export function rampWalls(ramp: ShellRamp, bounds: BoundsFt, wallFt: number): BufferGeometry[] {
  const { minX, maxX, minZ, maxZ, rise } = rampFt(ramp);
  const { minXFt, maxXFt } = bounds;
  const length = maxZ - minZ;
  const north = ramp.up < 0;
  // 擋土牆朝坡道底的那一邊，從正面看往右是 +X（坡道往北爬）或 −X。
  const retaining = (fromX: number, toX: number): BufferGeometry[] =>
    wallFace({ x: north ? fromX : toX, z: north ? minZ : maxZ }, { x: north ? 1 : -1, z: 0 }, toX - fromX, [rise, rise]);
  const foot = (x: number): BufferGeometry =>
    box(wallFt, rise, length, x, 0, (minZ + maxZ) / 2, CONCRETE).toNonIndexed();
  return [
    ...wallFace({ x: minX, z: minZ }, { x: 0, z: 1 }, length, north ? [rise, 0] : [0, rise]),
    ...wallFace({ x: maxX, z: maxZ }, { x: 0, z: -1 }, length, north ? [0, rise] : [rise, 0]),
    ...retaining(minXFt, minX),
    ...retaining(maxX, maxXFt),
    foot(minXFt - wallFt / 2),
    foot(maxXFt + wallFt / 2),
  ];
}

// ── 坡道面 ───────────────────────────────────────────────────────────

/** 坡道面（英尺）：輪跡離中線多遠、多寬；防滑溝的間距、寬度、人字的斜度，以及兩側留多寬的平邊。 */
const SURFACE_FT = { track: 2.6, trackHalfWidth: 1.1, spacing: 0.55, groove: 0.09, slant: 0.4, margin: 1.1 };
/** 坡道面與畫在上面的溝、黃線各離地坪多高：錯開地坪的髒斑（garageShell.ts 的 STAIN.lift = 0.02），才不會搶著畫。 */
const LAYER_FT = { concrete: 0.03, marks: 0.042 };
const RAMP_CONCRETE = 0x93928c;
const TYRE_DARK = 0x575755;
/** 防滑溝比旁邊的水泥暗多少（0–1，往黑色混）。 */
const GROOVE_SHADE = 0.25;

/** 坡道面與坡道頭尾的黃線（英尺，照平地擺，之後跟著地坪一起折起來）。 */
export function rampSurfaceMarks(ramp: ShellRamp): BufferGeometry[] {
  const { minX, maxX, minZ, maxZ } = rampFt(ramp);
  const centerX = (minX + maxX) / 2;
  const halfWidth = (maxX - minX) / 2;
  const { track, trackHalfWidth, spacing, groove, slant, margin } = SURFACE_FT;
  /** 離中線 x 的水泥顏色：輪跡上最黑，往兩旁淡掉。 */
  const colorAt = (x: number): number =>
    mix(TYRE_DARK, RAMP_CONCRETE, Math.min(Math.abs(Math.abs(x) - track) / trackHalfWidth, 1));
  /** 橫跨坡道的一條：沿 xs 分段，z 可以跟著 x 走。 */
  const across = (
    xs: readonly number[],
    y: number,
    startZ: (x: number) => number,
    width: number,
    color: (x: number) => number,
  ): BufferGeometry[] =>
    xs.slice(1).map((toX, index) => {
      const fromX = xs[index] ?? toX;
      const corner = (x: number, z: number): Point => [centerX + x, y, z];
      return quad(
        [
          corner(fromX, startZ(fromX) + width),
          corner(toX, startZ(toX) + width),
          corner(toX, startZ(toX)),
          corner(fromX, startZ(fromX)),
        ],
        [color(fromX), color(toX), color(toX), color(fromX)],
      );
    });

  const edges = [track - trackHalfWidth, track, track + trackHalfWidth];
  const mirrored = (xs: readonly number[]): number[] => [...xs.map((x) => -x).reverse(), 0, ...xs];
  const parts = across(mirrored([...edges, halfWidth - 0.1]), LAYER_FT.concrete, () => minZ, maxZ - minZ, colorAt);
  // 防滑溝：人字的尖端朝上坡，整條落在兩道黃線之間。
  const reach = halfWidth - margin;
  const grooveColor = (x: number): number => mix(colorAt(x), 0x000000, GROOVE_SHADE);
  const bottomToTop = (x: number): number => (ramp.up < 0 ? Math.abs(x) : reach - Math.abs(x)) * slant;
  for (let z = minZ + 1.1; z + reach * slant + groove < maxZ - 1.1; z += spacing) {
    parts.push(...across(mirrored([track, reach]), LAYER_FT.marks, (x) => z + bottomToTop(x), groove, grooveColor));
  }
  // 頭尾的黃線：輪跡上的漆被磨掉一些。
  for (const z of [minZ + 0.15, maxZ - 0.65]) {
    parts.push(
      ...across(mirrored([...edges, halfWidth - 0.9]), LAYER_FT.marks, () => z, 0.5, (x) =>
        mix(HAZARD_YELLOW, colorAt(x), Math.abs(Math.abs(x) - track) < 0.01 ? 0.55 : 0.08),
      ),
    );
  }
  return parts;
}
