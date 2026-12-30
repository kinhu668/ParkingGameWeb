// 4-3 沙灘上的東西：遮陽傘、浴巾、躺椅、冰桶、衝浪板、排球網、垃圾桶。每一堆是一家人留下的，沒有兩堆一樣；人都下水去了。
// 座標是關卡的英尺；高度問 ground（沙面網格的高度），東西才貼著沙。
import { Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng, type Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { turned } from './alleyKit';
import { ramp } from './beachProfile';
import { crisp, sheet, type BeachParts } from './beachKit';
import { bar, block, lerp, only, shade, type Point } from './partShapes';
import { spread } from './plazaStores';
import { tube } from './storefrontKit';
import { pipe } from './tubes';
import { wire } from './wires';

type Ground = (x: number, z: number) => number;
type Spot = readonly [x: number, z: number];

/** 繞 Y 轉、搬到沙上；lift 是離沙多高。 */
const settle = (pieces: readonly BufferGeometry[], [x, z]: Spot, turn: number, ground: Ground, lift = 0): BufferGeometry[] =>
  pieces.map((piece) => piece.rotateY(turn).translate(x, ground(x, z) + lift, z));

const tubing = (from: Point, to: Point, thick: number, color: number): BufferGeometry => only(bar(from, to, thick, color), 'left', 'right', 'up', 'down');

// ── 衝浪板 ───────────────────────────────────────────────────────────────

/** 板子的顏色：底色、中間一條線（半寬）、橫的一段。 */
interface BoardPaint {
  readonly base: number;
  readonly line: readonly [color: number, half: number];
  readonly band: readonly [color: number, from: number, to: number];
}

/** 衝浪板、救生板：兩頭收的長橢圓，中間厚兩邊薄，板頭（+X）翹起來。長沿著 X、板面朝上，中心在原點。 */
export function boardShape(long: number, wide: number, thick: number, { base, line: [line, half], band: [band, from, to] }: BoardPaint, detail: VehicleDetail): BufferGeometry {
  const [along, across] = detail === 'high' ? [16, 4] : [7, 2];
  const [us, vs] = [crisp(spread(0, 1, along), [from, to]), crisp(spread(-1, 1, across), [-half, half])];
  const rows = (side: number): Vector3[][] =>
    vs.map(({ at: v }) =>
      us.map(({ at: u }) => {
        const plan = Math.max(0.03, Math.sin(Math.PI * Math.min(1, u ** 0.86)) ** 0.52);
        const rocker = 0.055 * long * Math.max(0, u - 0.55) ** 2 * 4 + 0.02 * long * Math.max(0, 0.25 - u);
        return new Vector3((u - 0.5) * long, rocker + side * (thick / 2) * Math.sqrt(Math.max(0, 1 - v * v)) * plan ** 0.6, (v * plan * wide) / 2);
      }),
    );
  const color = (row: number, column: number): number => {
    const [u, v] = [us[column]?.tone ?? 0, vs[row]?.tone ?? 0];
    return Math.abs(v) < half ? line : u > from && u < to ? band : base;
  };
  // 板底的排反過來，面才朝下。
  return mergeGeometries([sheet(rows(1), color), sheet(rows(-1).reverse(), (row, column) => color(vs.length - 1 - row, column))]);
}

// ── 傘 ───────────────────────────────────────────────────────────────────

export interface UmbrellaLook {
  readonly radius: number;
  /** 輪著用的兩個顏色。 */
  readonly colors: readonly [number, number];
  /** 往哪裡斜、斜多少（弧度）；太陽在西邊。 */
  readonly tilt: readonly [toward: number, by: number];
}

/** 沙灘傘：八片布，每一片在肋與肋之間繃緊、邊上往裡彎一點，下面垂一圈；桿子插在沙裡，傘面往太陽斜。 */
function umbrella(parts: BeachParts, spot: Spot, { radius, colors, tilt: [toward, by] }: UmbrellaLook, ground: Ground, detail: VehicleDetail, rng: Rng): void {
  const high = detail === 'high';
  const [top, rise] = [6.6 + 0.8 * rng(), radius * 0.33];
  const spin = rng();
  const rings = high ? [0.03, 0.4, 0.75, 1] : [0.03, 1];
  // 從大到小：sheet 的正面才朝外。
  const sides = high ? [1, 0.5, 0] : [1, 0];
  const lean = (point: Vector3): Vector3 => point.applyAxisAngle(new Vector3(Math.sin(toward), 0, -Math.cos(toward)), by);
  const at = (panel: number, side: number, t: number, drop = 0): Vector3 => {
    const angle = ((panel + side + spin) / 8) * Math.PI * 2;
    const reach = radius * t * (1 - 0.06 * Math.sin(Math.PI * side) * t);
    return lean(new Vector3(Math.cos(angle) * reach, top - rise * (0.3 * t + 0.7 * t * t) - drop - 0.05 * Math.sin(Math.PI * side) * t, Math.sin(angle) * reach));
  };
  const cloth: BufferGeometry[] = [];
  for (let panel = 0; panel < 8; panel += 1) {
    const color = colors[panel % 2] ?? 0xffffff;
    cloth.push(sheet(rings.map((t) => sides.map((side) => at(panel, side, t))), color, 0.72));
    if (high) {
      cloth.push(sheet([0, 0.36].map((drop) => sides.map((side) => at(panel, side, 1, drop * (0.8 + 0.2 * Math.sin(Math.PI * side))))), shade(color, 0.94), 0.8));
    }
  }
  const pole = [lean(new Vector3(0, -1, 0)), lean(new Vector3(0, top + 0.12, 0))].map((point): Point => [point.x, point.y, point.z]);
  const [foot = [0, 0, 0], tip = [0, 0, 0]] = pole;
  parts.matte.push(...settle(cloth, spot, 0, ground));
  parts.trim.push(...settle([high ? pipe([foot, tip], 0.07, 0xd8d5ca, 6) : tubing(foot, tip, 0.13, 0xd8d5ca)], spot, 0, ground));
}

// ── 毯子、椅子、冰桶 ─────────────────────────────────────────────────────

/** 一條浴巾：照著沙面起伏，邊上皺起來；條紋沿著長邊一段一段。 */
function towel(parts: BeachParts, [x, z]: Spot, turn: number, colors: readonly number[], ground: Ground, detail: VehicleDetail, rng: Rng): void {
  const [long, wide] = [5.3 + 0.7 * rng(), 2.5 + 0.5 * rng()];
  const [columns, rows] = detail === 'high' ? [10, 5] : [4, 2];
  const seed = rng() * 9;
  const lift = detail === 'high' ? 0.05 : 0.09;
  // 花色重複兩次。
  const stripes = colors.length * 2;
  const us = crisp(spread(-0.5, 0.5, columns), spread(-0.5, 0.5, stripes).slice(1, -1));
  const points = spread(-0.5, 0.5, rows).map((v) =>
    us.map(({ at: u }) => {
      const [dx, dz] = [u * long + 0.12 * Math.sin(v * 9 + seed), v * wide + 0.1 * Math.sin(u * 11 + seed)];
      const [px, pz] = [x + dx * Math.cos(turn) + dz * Math.sin(turn), z - dx * Math.sin(turn) + dz * Math.cos(turn)];
      return new Vector3(px, ground(px, pz) + lift + 0.06 * Math.max(0, Math.sin(u * 17 + v * 5 + seed)), pz);
    }),
  );
  parts.matte.push(sheet(points, (_row, column) => colors[Math.floor(((us[column]?.tone ?? 0) + 0.5) * stripes * 0.9999) % colors.length] ?? 0xffffff));
}

/** 低的沙灘椅：鋁管的架子，椅面與椅背是一片會垂的布。 */
function beachChair(parts: BeachParts, spot: Spot, turn: number, color: number, ground: Ground, detail: VehicleDetail): void {
  const [half, tube0] = [0.95, 0xb9bcb8];
  const frame = [-half, half].flatMap((x) => [
    tubing([x, 0.02, -0.75], [x, 0.78, 0.95], 0.09, tube0),
    tubing([x, 0.02, 0.8], [x, 1.35, -0.7], 0.09, tube0),
    tubing([x, 0.6, 0.35], [x, 2.55, -1.25], 0.09, tube0),
    block(x - 0.11, x + 0.11, 1.32, 1.42, -0.85, 0.65, 0x8a6a45),
  ]);
  const bars = detail === 'high' ? [tubing([-half, 2.55, -1.25], [half, 2.55, -1.25], 0.09, tube0), tubing([-half, 0.78, 0.95], [half, 0.78, 0.95], 0.09, tube0), tubing([-half, 0.04, -0.75], [half, 0.04, -0.75], 0.09, tube0)] : [];
  const sling = (from: readonly [number, number], to: readonly [number, number], sag: number): BufferGeometry =>
    sheet(spread(0, 1, detail === 'high' ? 3 : 1).map((v) => [-half + 0.04, 0, half - 0.04].map((x) => new Vector3(x, lerp(from[0], to[0], v) - sag * Math.sin(Math.PI * v) - (x === 0 ? 0.05 : 0), lerp(from[1], to[1], v)))), color, 0.75);
  parts.trim.push(...settle([...frame, ...bars], spot, turn, ground));
  parts.matte.push(...settle([sling([2.5, -1.2], [0.66, 0.3], 0.1), sling([0.66, 0.3], [0.8, 0.95], 0.08)], spot, turn, ground));
}

/** 冰桶：有顏色的桶身、白的蓋子、兩邊的提把。 */
function cooler(parts: BeachParts, spot: Spot, turn: number, color: number, ground: Ground): void {
  parts.enamel.push(
    ...settle(
      [
        only(block(-0.95, 0.95, -0.1, 1.05, -0.55, 0.55, color), 'front', 'back', 'left', 'right'),
        block(-1, 1, 1.05, 1.3, -0.6, 0.6, 0xdedbd0),
        block(-1.06, -0.95, 0.72, 0.84, -0.3, 0.3, 0xdedbd0),
        block(0.95, 1.06, 0.72, 0.84, -0.3, 0.3, 0xdedbd0),
      ],
      spot,
      turn,
      ground,
    ),
  );
}

/** 插在沙裡的衝浪板：板尾朝下，歪歪的。 */
function standingBoard(parts: BeachParts, spot: Spot, turn: number, long: number, base: number, stripe: number, ground: Ground, detail: VehicleDetail): void {
  const paint: BoardPaint = { base, line: [shade(base, 0.6), 0.05], band: [stripe, 0.6, 0.7] };
  // 板面朝北：從停車場看得到花色。
  parts.enamel.push(...settle([boardShape(long, 1.75, 0.24, paint, detail).rotateZ(Math.PI / 2 - 0.12).translate(0, long / 2 - 0.75, 0)], spot, turn - Math.PI / 2, ground));
}

/** 帆布袋：底寬口窄，口是塌的，兩條提帶倒向一邊。 */
function bag(parts: BeachParts, spot: Spot, turn: number, color: number, ground: Ground, detail: VehicleDetail): void {
  const ring = (y: number, half: number, deep: number, sag: number): Vector3[] =>
    [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]].map(([dx = 0, dz = 0]) => new Vector3(dx * half, y - (dx === 0 ? sag : 0), dz * deep));
  const body = sheet([ring(-0.1, 0.8, 0.36, 0), ring(0.45, 0.86, 0.42, 0), ring(1.05, 0.74, 0.16, 0.14)].reverse().map((row) => row.reverse()), color, 0.5);
  const strap = (z: number, lean: number): BufferGeometry => pipe([[-0.36, 0.7, z * 1.4], [-0.3, 1.25, z + lean * 0.6], [0, 1.42, z + lean], [0.3, 1.25, z + lean * 0.6], [0.36, 0.7, z * 1.4]], 0.045, shade(color, 0.6), 4, 'open');
  parts.matte.push(...settle([body, ...(detail === 'high' ? [strap(0.24, 0.5), strap(-0.24, 0.1)] : [])], spot, turn, ground));
}

// ── 一堆一堆的 ───────────────────────────────────────────────────────────

const [RED, YELLOW, NAVY, TEAL, WHITE, GREEN, CORAL, SKY] = [0xb23a2a, 0xe0ac36, 0x24476b, 0x2f8f8a, 0xe0dbcd, 0x4d8a4f, 0xd9694a, 0x5f9fc4];

interface Camp {
  readonly at: Spot;
  readonly umbrella?: Omit<UmbrellaLook, 'tilt'>;
  /** 浴巾：離傘多遠、方向、條紋的顏色。 */
  readonly towels?: readonly (readonly [Spot, number, readonly number[]])[];
  readonly chairs?: readonly (readonly [Spot, number, number])[];
  readonly cooler?: readonly [Spot, number, number];
  readonly bag?: readonly [Spot, number];
}

/** 每一堆的位置避開兩條步道、瞭望台、斜板與排球場；從起點看得到中間那一段浪。 */
const CAMPS: readonly Camp[] = [
  { at: [14, 46.5], umbrella: { radius: 3.7, colors: [RED, WHITE] }, towels: [[[-2.4, 2.4], 1.35, [SKY, WHITE]], [[1.4, 3], 1.7, [YELLOW, WHITE]]], cooler: [[-0.4, -1.8], 0.4, 0x3d6f9a], bag: [[1.9, -0.6], 0x8d6a45] },
  { at: [6.5, 62.5], umbrella: { radius: 3.4, colors: [YELLOW, WHITE] }, chairs: [[[-1.6, 0.6], 0.15, NAVY], [[1.1, 0.4], -0.2, NAVY]], cooler: [[-3.4, 1.4], 0.1, RED] },
  { at: [-15.5, 69.5], umbrella: { radius: 3.3, colors: [SKY, WHITE] }, towels: [[[1.9, 1], 1.5, [YELLOW, WHITE, YELLOW]]], bag: [[-1.4, 0.7], RED] },
  { at: [64.5, 44], umbrella: { radius: 3.6, colors: [GREEN, WHITE] }, towels: [[[1.8, 1.8], 1.2, [NAVY, SKY]], [[4.8, 2.1], 1.42, [WHITE, CORAL]]], chairs: [[[-2.2, 0.4], 0.35, TEAL]] },
  { at: [75.5, 58.5], umbrella: { radius: 3.8, colors: [NAVY, SKY] }, chairs: [[[-1.3, 0.9], 0.1, CORAL], [[1.8, 0.7], -0.25, YELLOW]], cooler: [[3.6, -0.6], 1.2, 0xd8d4c6], bag: [[-2.9, -0.2], 0x3b4a52] },
  { at: [91, 47.5], umbrella: { radius: 3.5, colors: [RED, YELLOW] }, towels: [[[-2.1, 2.2], 1.6, [TEAL, WHITE]]] },
  { at: [101.5, 62], umbrella: { radius: 3.6, colors: [TEAL, WHITE] }, towels: [[[2.2, 1.4], 1.3, [RED, WHITE]], [[-1.4, 2.6], 1.75, [YELLOW]]], cooler: [[-2, -1], 0.7, 0x3d6f9a] },
  { at: [-85.5, 61.5], umbrella: { radius: 3.6, colors: [YELLOW, CORAL] }, towels: [[[-1.9, 1.7], 1.55, [WHITE, NAVY]]], chairs: [[[2.1, 0.5], 0.2, WHITE]] },
  { at: [-97.5, 45.5], umbrella: { radius: 3.4, colors: [WHITE, RED] }, towels: [[[2, 1.8], 1.25, [GREEN, WHITE]]], bag: [[-1.5, 1.2], YELLOW] },
  { at: [-113, 63], umbrella: { radius: 3.7, colors: [TEAL, YELLOW] }, chairs: [[[-1.5, 0.7], 0.05, RED], [[1.3, 0.9], -0.15, RED]], cooler: [[3.1, 0.2], 0.3, RED] },
  { at: [-151, 67.5], umbrella: { radius: 3.5, colors: [CORAL, SKY] }, towels: [[[2.3, 0.9], 1.4, [WHITE, TEAL]]] },
  { at: [133, 66], umbrella: { radius: 3.6, colors: [WHITE, NAVY] }, towels: [[[-2.2, 1.2], 1.65, [CORAL, YELLOW]]], bag: [[1.6, 0.8], 0x6b6f58] },
  // 沒有傘的：兩條浴巾；衝浪的人把板子插在旁邊。
  { at: [36, 45], towels: [[[0, 0], 1.45, [TEAL, TEAL, WHITE]], [[3.4, 0.6], 1.62, [NAVY, WHITE]]], bag: [[1.8, -3.4], 0x2f3b44] },
  { at: [-19.5, 60], towels: [[[0, 0], 1.7, [RED, YELLOW]]] },
];

export function beachCamps(parts: BeachParts, ground: Ground, detail: VehicleDetail): void {
  CAMPS.forEach((camp, index) => {
    const rng = createRng(0xb0a7 + index * 131);
    const near = ([dx, dz]: Spot): Spot => [camp.at[0] + dx, camp.at[1] + dz];
    if (camp.umbrella !== undefined) {
      umbrella(parts, camp.at, { ...camp.umbrella, tilt: [Math.PI + 0.8 * (rng() - 0.6), 0.1 + 0.16 * rng()] }, ground, detail, rng);
    }
    camp.towels?.forEach(([spot, turn, colors]) => towel(parts, near(spot), turn + 0.16 * (rng() - 0.5), colors, ground, detail, rng));
    camp.chairs?.forEach(([spot, turn, color]) => beachChair(parts, near(spot), turn, color, ground, detail));
    if (camp.cooler !== undefined) {
      cooler(parts, near(camp.cooler[0]), camp.cooler[1], camp.cooler[2], ground);
    }
    if (camp.bag !== undefined) {
      bag(parts, near(camp.bag[0]), rng() * 3, camp.bag[1], ground, detail);
    }
  });
  standingBoard(parts, [39.6, 46.8], 0.5, 6.4, 0xdcd6c4, 0x2f8f8a, ground, detail);
  // 排球場的線在 x = −21.75：插在線外。
  standingBoard(parts, [-18.4, 63.9], -0.35, 9, 0xd9c48f, 0xb23a2a, ground, detail);
  standingBoard(parts, [-20.3, 63.2], 0.2, 6, 0x9fc3c9, 0xe0dbcd, ground, detail);
}

// ── 排球場 ───────────────────────────────────────────────────────────────

/** 沙灘排球網：與海岸垂直，兩邊打球的人才不會面對太陽。網頂 7 ft 11⅝ in；柱子包著護墊，四條拉繩釘在沙裡；場地的線是藍色的織帶。 */
export function volleyballNet(parts: BeachParts, [x, z]: Spot, ground: Ground, detail: VehicleDetail): void {
  const [half, reach, top, tall] = [15.5, 14, 7.97, 3.28];
  const level = ground(x, z);
  const sides = detail === 'high' ? 9 : 5;
  const at = (dx: number, up: number, dz: number): Point => [x + dx, level + up, z + dz];
  const line = (a: Point, b: Point, radius: number): void => {
    parts.wires.push(wire(new Vector3(...a), new Vector3(...b), radius, 0.02, detail));
  };
  for (const side of [-1, 1]) {
    const pz = z + side * half;
    parts.trim.push(tube(0.15, 0.15, 9.6, x, level - 1, pz, 0x4a5358, sides));
    parts.matte.push(tube(0.4, 0.4, 5.9, x, level - 0.1, pz, 0x2c5c93, sides), tube(0.16, 0.4, 0.12, x, level + 5.8, pz, 0x24507f, sides));
    for (const dx of [-5.2, 5.2]) {
      const [sx, sz] = [x + dx, pz + side * 4.4];
      line(at(0, 8.4, side * half), [sx, ground(sx, sz) + 0.1, sz], 0.025);
      parts.metal.push(tubing([sx, ground(sx, sz) + 0.4, sz], [sx - dx * 0.05, ground(sx, sz) - 0.5, sz - side * 0.2], 0.1, 0xa9a69b));
    }
    line(at(0, top, side * half), at(0, top, side * reach), 0.03);
    line(at(0, top - tall, side * half), at(0, top - tall, side * reach), 0.03);
    // 網子兩端的直帶。
    parts.matte.push(block(x - 0.03, x + 0.03, level + top - tall, level + top, pz - side * 1.6, pz - side * 1.42, 0xd7b23a));
  }
  // 上下兩條寬帶，中間微微垂下來；中間是一格一格的繩子。
  const sag = (dz: number): number => -0.16 * (1 - (dz / reach) ** 2);
  const steps = spread(-reach, reach, detail === 'high' ? 8 : 3);
  for (const [up, wide] of [[top - 0.24, 0.24], [top - tall, 0.2]] as const) {
    const band = (side: number): Vector3[][] => [wide, 0].map((lift) => steps.map((dz) => new Vector3(x + side * 0.03, level + up + lift + sag(dz), z + dz)));
    parts.matte.push(sheet(band(-1), 0xe0b63c), sheet(band(1).reverse(), 0xe0b63c));
  }
  if (detail === 'high') {
    // 直的繩子差一點點就不是鉛直的：wires.ts 的線不能剛好朝正上方。
    for (const dz of spread(-reach, reach, 56)) {
      parts.wires.push(wire(new Vector3(x, level + top - tall + 0.1 + sag(dz), z + dz), new Vector3(x + 0.02, level + top - 0.1 + sag(dz), z + dz), 0.012, 0, 'low'));
    }
    for (const up of spread(top - tall + 0.2, top - 0.24, 6).slice(1, -1)) {
      parts.wires.push(wire(new Vector3(x, level + up, z - reach), new Vector3(x, level + up, z + reach), 0.012, 0.16, detail));
    }
  }
  const [long, wide] = [26.25, 13.1];
  const tape = (a: Spot, b: Spot): void => {
    const along = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const count = Math.ceil(along / (detail === 'high' ? 3 : 7));
    const [nx, nz] = [(-(b[1] - a[1]) / along) * 0.11, ((b[0] - a[0]) / along) * 0.11];
    const lift = detail === 'high' ? 0.045 : 0.08;
    const edge = (side: number): Vector3[] =>
      spread(0, 1, count).map((t) => {
        const [px, pz] = [x + lerp(a[0], b[0], t) + nx * side, z + lerp(a[1], b[1], t) + nz * side];
        return new Vector3(px, ground(px, pz) + lift, pz);
      });
    parts.matte.push(sheet([edge(-1), edge(1)], 0x2f62a0));
  };
  tape([-long, -wide], [long, -wide]);
  tape([-long, wide], [long, wide]);
  tape([-long, -wide], [-long, wide]);
  tape([long, -wide], [long, wide]);
}

// ── 垃圾桶 ───────────────────────────────────────────────────────────────

/** 五十五加侖的鐵桶當垃圾桶：兩道凸起的箍、翻出來的黑垃圾袋，底下生鏽。 */
export function barrel(parts: BeachParts, [x, z]: Spot, color: number, ground: Ground, detail: VehicleDetail, seed: number): void {
  const rng = createRng(seed);
  const y = ground(x, z) - 0.15;
  const sides = detail === 'high' ? 16 : 7;
  const outline = detail === 'high' ? ([[0.95, 0], [0.95, 0.95], [1.01, 1], [0.95, 1.06], [0.95, 1.95], [1.01, 2], [0.95, 2.06], [0.95, 2.85], [0.99, 2.9]] as const) : ([[0.97, 0], [0.97, 2.9]] as const);
  const drum = turned(outline, 0, 0, 0, color, sides);
  const [positions, colors] = [drum.getAttribute('position'), drum.getAttribute('color')];
  for (let index = 0; index < positions.count; index += 1) {
    // 腳邊生鏽、上面褪色，一塊一塊的。
    const rust = 0.75 * ramp(0.75, 0.05, positions.getY(index) + 0.5 * Math.sin(positions.getX(index) * 7 + positions.getZ(index) * 5));
    colors.setXYZ(index, lerp(colors.getX(index), 0.16, rust), lerp(colors.getY(index), 0.07, rust), lerp(colors.getZ(index), 0.035, rust));
  }
  parts.metal.push(drum.rotateZ(0.05 * (rng() - 0.5)).translate(x, y, z));
  parts.matte.push(turned([[1.06, 2.35 + 0.2 * rng()], [1.04, 2.9], [0.98, 2.99], [0.86, 2.9], [0.6, 2.3], [0.05, 2.2]], x, y, z, 0x1c1d1f, sides));
}
