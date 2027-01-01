// 2-3 南側兩棟房子中間的公共階梯花園（bayHomes.ts）：中間一道混凝土石階往上爬三段，兩旁一層一層的花台，頂上是木花架、小門與樹籬。
// 單位是英尺；座標見 bayHouseKit.ts：x = 0 是黃房子的牆（曬得到太陽）、x = 20 是粉紅房子的牆，z 越往後越高。
import { Color, Matrix4, Vector3, type BufferGeometry } from 'three';
import { turned } from './alleyKit';
import { tinge } from './backyardHouses';
import { plant } from './backyards';
import { DEEP, extruded, facet, moved, pairs, type House } from './bayHouseKit';
import { parkedBike } from './bayHouseThings';
import { glowing } from './interiorKit';
import { tinted } from './lotProps';
import { circle, relief } from './northKit';
import { bar, block, lerp, only, polygons, rod, shade, type Point } from './partShapes';
import { post, rail, slab, spread, thin, type Spot } from './plazaStores';
import { panel, stain, tube } from './storefrontKit';
import { growTree } from './treeGrowth';
import { crownGeometry } from './treeLeaves';
import { woodGeometry } from './treeWood';

// ── 高低 ─────────────────────────────────────────────────────────────────

/** 石階的左右；每一段的級數、每一級多高多深。 */
const STAIR: Spot = [7, 13];
const FLIGHT = { steps: 7, riser: 0.55, tread: 1.1 } as const;
const CLIMB = FLIGHT.steps * FLIGHT.riser;
const RUN = FLIGHT.steps * FLIGHT.tread;
/** 三段石階各自從哪裡（z、y）開始；一段的頂到下一段的底是平台。 */
const FLIGHTS: readonly Spot[] = [[-3, 0.25], [-15.4, 0.25 + CLIMB], [-27.8, 0.25 + 2 * CLIMB]];
const TOP = 0.25 + 3 * CLIMB;

/** 四層花台：前後的 z、石階那一側矮牆頂的前後高度。 */
const BEDS: readonly (readonly [front: number, back: number, low: number, high: number])[] = [
  [-0.8, -11.2, 2.1, 4.9],
  [-12, -23.6, 5.6, 8.7],
  [-24.4, -36, 9.4, 12.5],
  [-36.8, -46, 13, 13],
];

/** 那個位置的泥土多高。 */
function soil(z: number): number {
  const [front, back, low, high] = BEDS.find(([, far]) => z >= far) ?? [0, -46, 13, 13];
  return lerp(low, high, Math.min(1, Math.max(0, (front - z) / (front - back)))) - 0.35;
}

// ── 石階、矮牆、扶手 ─────────────────────────────────────────────────────

const CONCRETE = 0xbab3a4;

function stairs({ parts, detail, ground, rng }: House): void {
  const [x0, x1] = STAIR;
  const [columns, rows] = detail === 'low' ? [2, 1] : [6, 3];
  const [first = [-3, 0.25]] = FLIGHTS;
  // 門口的一塊：前緣是斜的人行道，到石階底變成水平。
  const at = (column: number, row: number): Vector3 => {
    const x = lerp(x0, x1, column / columns);
    return new Vector3(x, lerp(ground(x), first[1], row / rows), (first[0] * row) / rows);
  };
  const cells = Array.from({ length: columns * rows }, (_, index) => [index % columns, Math.floor(index / columns)] as const);
  parts.stone.push(polygons(cells.map(([c, r]) => [at(c, r), at(c + 1, r), at(c + 1, r + 1), at(c, r + 1)]), CONCRETE));
  for (const [index, [z, y]] of FLIGHTS.entries()) {
    for (let step = 0; step < FLIGHT.steps; step += 1) {
      const [front, low] = [z - step * FLIGHT.tread, y + step * FLIGHT.riser];
      const tone = shade(CONCRETE, 0.95 + 0.09 * rng());
      parts.stone.push(only(block(x0, x1, low, low + FLIGHT.riser, front - FLIGHT.tread, front, tone), 'up'), panel(x0, x1, low, low + FLIGHT.riser, front, shade(tone, 0.86)));
      if (detail === 'high') {
        parts.stone.push(rail(x0, x1, low + FLIGHT.riser - 0.1, low + FLIGHT.riser + 0.01, front, front + 0.07, shade(tone, 1.06)));
      }
    }
    const back = FLIGHTS[index + 1]?.[0] ?? -46;
    parts.stone.push(only(block(x0, x1, 0, y + CLIMB, back, z - RUN, CONCRETE), 'up'));
    parts.stains.push(stain((x0 + x1) / 2, 5, y + 0.5, 5, 0.5, z, 310 + index));
  }
}

/** 花台的牆與泥土：每一層前面一道橫牆，石階旁一道跟著往上斜的牆；牆頂都有一條壓頂。 */
function terraces({ parts, foot, detail }: House): void {
  const wallColor = 0xc6b99f;
  const cap = shade(CONCRETE, 1.08);
  for (const [index, [front, back, low, high]] of BEDS.entries()) {
    const under = index === 0 ? foot : low - 5;
    for (const [outer, inner] of [[0, STAIR[0]], [20, STAIR[1]]] as const) {
      const [left, right] = [Math.min(outer, inner), Math.max(outer, inner)];
      const cheek: Spot = outer === 0 ? [inner - 0.7, inner] : [inner, inner + 0.7];
      parts.stucco.push(
        only(block(left, right, under, low - 0.2, front, front + 0.8, wallColor), 'front', 'left', 'right', 'up'),
        extruded(cheek[0], cheek[1], [[back, under], [back, high - 0.2], [front, low - 0.2], [front, under]], wallColor),
      );
      parts.stone.push(
        slab(left, right, low - 0.2, low, front - 0.1, front + 0.9, cap),
        extruded(cheek[0] - 0.08, cheek[1] + 0.08, [[back, high - 0.2], [back, high], [front, low], [front, low - 0.2]], cap),
      );
      const dirt = (x: number, z: number): Vector3 => new Vector3(x, soil(z), z);
      const [a, b] = outer === 0 ? [0, cheek[0]] : [cheek[1], 20];
      const zs = spread(front, back, detail === 'low' ? 1 : 4);
      parts.matte.push(tinge(polygons(pairs(zs).map(([near, far]) => [dirt(a, near), dirt(b, near), dirt(b, far), dirt(a, far)]), detail === 'low' ? 0x56643a : 0x6e5943), (x, _y, z) => 0.85 + 0.25 * Math.sin(x * 3.1 + z * 2.3)));
      parts.stains.push(stain((left + right) / 2, right - left - 1, low - 0.25, 6, 1.6, front + 0.8, 520 + index * 7 + outer));
    }
  }
  // 入口兩旁的方墩。
  for (const x of [STAIR[0] - 0.45, STAIR[1] + 0.45]) {
    parts.stucco.push(only(block(x - 0.65, x + 0.65, foot, 3.1, -1.15, 0.1, wallColor), 'front', 'back', 'left', 'right'));
    parts.stone.push(only(block(x - 0.8, x + 0.8, 3.1, 3.35, -1.3, 0.25, cap), 'front', 'back', 'left', 'right', 'up', 'down'));
  }
}

/** 石階兩旁的鐵管扶手，沿著階鼻的斜線走，平台上是平的。 */
function handrails({ parts, detail, foot }: House): void {
  const color = 0x3c4a48;
  const pipe = (from: Point, to: Point, radius: number): BufferGeometry => (detail === 'low' ? only(bar(from, to, radius * 2, color), 'left', 'right', 'up', 'down') : rod(from, to, radius, radius, color, 7));
  const line = FLIGHTS.flatMap(([z, y]): Spot[] => [[z + FLIGHT.tread, y], [z - RUN + FLIGHT.tread, y + CLIMB]]);
  const nose: readonly Spot[] = [...line, [-37.4, TOP]];
  for (const x of [STAIR[0] + 0.3, STAIR[1] - 0.3]) {
    for (const [[z0, y0], [z1, y1]] of pairs(nose)) {
      const count = Math.max(1, Math.round((z0 - z1) / 4.2));
      for (const rise of detail === 'low' ? [2.9] : [2.9, 1.5]) {
        parts.metal.push(pipe([x, y0 + rise, z0], [x, y1 + rise, z1], rise > 2 ? 0.085 : 0.06));
      }
      for (const t of spread(0, 1, count).slice(0, -1)) {
        const [y, z] = [lerp(y0, y1, t), lerp(z0, z1, t)];
        parts.metal.push(pipe([x, Math.max(foot, y - 0.5), z], [x, y + 2.9, z], 0.075));
      }
    }
  }
}

/** 第一個平台旁的老街燈：鑄鐵的燈柱、一顆乳白的燈球。 */
function streetLamp({ parts, detail, lampsLit }: House, x: number, y: number, z: number): void {
  const [iron, sides] = [0x2c3a36, detail === 'low' ? 6 : 12];
  parts.metal.push(
    turned(detail === 'low' ? [[0.55, 0], [0.4, 0.9], [0.2, 1.6], [0.13, 8.4], [0.26, 8.7]] : [[0.58, 0], [0.58, 0.3], [0.44, 0.45], [0.4, 1.1], [0.5, 1.25], [0.28, 1.5], [0.2, 2], [0.24, 2.1], [0.19, 2.25], [0.13, 7.6], [0.24, 7.75], [0.14, 7.95], [0.2, 8.5], [0.36, 8.75], [0.36, 8.85]], x, y, z, iron, sides),
    turned([[0.3, 10.35], [0.16, 10.5], [0.1, 10.7], [0.02, 11.1]], x, y, z, iron, sides),
    only(block(x - 0.75, x + 0.75, y + 7.68, y + 7.8, z - 0.05, z + 0.05, iron), 'front', 'back', 'up', 'down'),
  );
  parts.inside.push(glowing(turned([[0.28, 8.85], [0.5, 9.2], [0.56, 9.6], [0.47, 10], [0.3, 10.35]], x, y, z, 0xffffff, sides), lampsLit ? [3, 2.4, 1.5] : [0.55, 0.54, 0.48]));
}

// ── 植物 ─────────────────────────────────────────────────────────────────

interface Blades {
  readonly count: number;
  readonly reach: number;
  readonly wide: number;
  /** 往下彎多少：龍舌蘭直挺挺的，蕨類整片垂下來。 */
  readonly droop: number;
  readonly colors: readonly [number, number];
}

/** 一叢從中心往外長的長葉。葉子中間凹下去，正反兩面都看得到。 */
function blades({ parts, detail, rng }: House, [x, y, z]: Point, { count, reach, wide, droop, colors }: Blades): void {
  const [leaves, segments] = detail === 'low' ? [Math.ceil(count * 0.6), 2] : [count, droop > 0.5 ? 3 : 2];
  const [faces, tones]: [Vector3[][], number[]] = [[], []];
  for (let index = 0; index < leaves; index += 1) {
    const [turn, lift, long] = [index * 2.4 + 0.5 * rng(), lerp(1.3, 0.3, index / leaves), reach * (0.8 + 0.3 * rng())];
    const at = (t: number, side: number): Vector3 => {
      const [out, half] = [long * t * Math.cos(lift), wide * Math.sin(Math.PI * (0.18 + 0.82 * t)) * side];
      const up = long * (t * Math.sin(lift) - droop * t * t) + Math.abs(half) * 0.45;
      return new Vector3(x + Math.cos(turn) * out - Math.sin(turn) * half, y + up, z + Math.sin(turn) * out + Math.cos(turn) * half);
    };
    for (const [from, to] of pairs(spread(0, 1, segments))) {
      for (const side of [-1, 1]) {
        const corners = to === 1 ? [at(from, 0), at(from, side), at(1, 0)] : [at(from, 0), at(from, side), at(to, side), at(to, 0)];
        const tone = shade(colors[index % 2] ?? colors[0], (0.75 + 0.35 * to) * (side > 0 ? 1 : 0.88));
        faces.push(corners);
        tones.push(tone);
        if (detail === 'high') {
          faces.push([...corners].reverse());
          tones.push(shade(tone, 0.8));
        }
      }
    }
  }
  parts.matte.push(polygons(faces, tones));
}

const AGAVE = { count: 17, reach: 1.7, wide: 0.24, droop: 0.12, colors: [0x8fa89b, 0x7d998e] } as const;
const FERN = { count: 13, reach: 2, wide: 0.2, droop: 0.75, colors: [0x5f8a3e, 0x71994a] } as const;

/** 百子蓮：一叢往外垂的長葉，中間幾枝花莖頂著一顆藍色的花球。 */
function agapanthus(house: House, [x, y, z]: Point): void {
  const { parts, detail, rng } = house;
  blades(house, [x, y, z], { count: 11, reach: 1.7, wide: 0.14, droop: 0.6, colors: [0x55793a, 0x66883f] });
  for (const turn of detail === 'low' ? [1, 4] : [0.4, 1.9, 3.1, 4.5]) {
    const [cx, cz, top] = [x + 0.6 * Math.cos(turn), z + 0.6 * Math.sin(turn), y + 2 + 0.7 * rng()];
    parts.matte.push(only(bar([x, y, z], [cx, top, cz], 0.07, 0x66803c), 'left', 'right', 'up', 'down'));
    plant(parts, { at: [cx, top, cz], reach: [0.4, 0.36, 0.4], leaf: 0x8a97c6 }, detail, rng);
  }
}

const [LEAF, OLIVE, DEEP_GREEN, LIME] = [0x55703a, 0x6f8048, 0x446030, 0x74903e];
const [ORANGE, LILAC, RED, PINK, WHITE, BLUE, YELLOW, MAGENTA] = [0xdc8a3a, 0x9488b4, 0xb9403c, 0xcf7c92, 0xe6e0d0, 0x90a0c6, 0xd2ac48, 0xb8326e];

/** 一叢一叢的草花與灌木：位置、大小（左右、高、前後）、葉、花。高度照泥土。 */
const SHRUBS: readonly (readonly [x: number, z: number, wide: number, tall: number, deep: number, leaf: number, flower?: number])[] = [
  // 第一層左邊：從牆頂垂下來的金蓮花，石階旁一排薰衣草，靠牆的天竺葵。
  [1.4, -0.5, 1.3, 0.6, 0.7, LIME, ORANGE], [3.5, -0.45, 1.4, 0.65, 0.75, LIME, ORANGE], [5.1, -2.9, 0.9, 1, 0.9, OLIVE, LILAC], [5.3, -4.8, 0.95, 1.1, 1, OLIVE, LILAC],
  [0.9, -4.9, 0.9, 1, 1, LEAF, RED], [3.4, -5.4, 1.1, 0.8, 0.9, DEEP_GREEN], [1.2, -10.2, 1.2, 1.5, 1.1, DEEP_GREEN], [5.1, -9.9, 1.1, 1, 1, LEAF, PINK],
  // 第一層右邊。
  [18.4, -0.5, 1.4, 0.55, 0.7, LIME, ORANGE], [14.8, -4.4, 0.9, 0.9, 1, LEAF, WHITE], [15.2, -6.3, 1, 1, 1, LEAF, WHITE], [19, -4.8, 0.9, 1.2, 1, DEEP_GREEN], [18.7, -9.8, 1.2, 1.4, 1.1, DEEP_GREEN, PINK],
  // 第二層：繡球、杜鵑。
  [1.3, -12.9, 1.2, 1.2, 1, DEEP_GREEN, BLUE], [3.6, -13.2, 1.2, 1.1, 1, DEEP_GREEN, BLUE], [5.2, -15.6, 0.9, 0.8, 1, LIME], [1.2, -20.4, 1.4, 2, 1.5, DEEP_GREEN], [4.9, -22.3, 1.1, 1, 1, LEAF, PINK],
  [14.9, -13, 1.1, 0.9, 0.9, LEAF, YELLOW], [18.2, -13.8, 1.5, 1.6, 1.3, DEEP_GREEN, BLUE], [15.1, -18.8, 1.1, 1, 1.2, LIME], [18.4, -20.4, 1.6, 2.1, 1.6, DEEP_GREEN],
  // 第三層：大一點的灌木。
  [1.9, -25.8, 1.7, 1.8, 1.3, DEEP_GREEN, PINK], [4.9, -26.2, 1.2, 1.1, 1.1, LEAF, WHITE], [2.2, -31.6, 2, 2.4, 2, LEAF], [5.2, -33, 1, 1.1, 1.3, OLIVE, LILAC],
  [15, -26, 1.2, 1.1, 1.1, LEAF, RED], [18, -27.8, 1.9, 2.3, 1.9, DEEP_GREEN], [16.6, -33, 2.2, 2, 1.9, LEAF, PINK],
];

/** 爬在牆上的藤：離街多遠、多高、左右與上下多大、葉、花。 */
type Vine = readonly (readonly [back: number, y: number, wide: number, tall: number, leaf: number, flower?: number])[];
/** 黃房子的牆：九重葛從第一層的泥土爬到二樓窗下，越高越曬得到太陽。 */
const BOUGAINVILLEA: Vine = [
  [4.8, 11, 2.8, 2.5, LEAF, MAGENTA], [8.8, 11.8, 3.1, 2.6, LEAF, MAGENTA], [6.2, 14.2, 3.8, 2.6, LEAF, 0xc4447e], [11.8, 14.8, 3.2, 2.3, LEAF, MAGENTA],
  [2.8, 15.6, 2.3, 2, LEAF, 0xc4447e], [9.2, 17.2, 3.6, 1.7, LEAF, 0xc4447e], [14.6, 17, 2.4, 1.6, LEAF], [7.6, 9, 1.9, 1.8, LEAF],
];
/** 粉紅房子的牆：素馨，葉子多、白花少；離街的距離從後面算。 */
const JASMINE: Vine = [[27.4, 12.6, 2.4, 3, DEEP_GREEN], [30, 14.6, 2.6, 2.4, DEEP_GREEN, WHITE]];

/** low 的葉片少，後面墊一塊暗的才蓋得住牆。 */
function climbing({ parts, detail, rng }: House, vine: Vine): void {
  for (const [x, y, wide, tall, leaf, flower] of detail === 'low' ? [...vine, ...vine] : vine) {
    plant(parts, { at: [x, y, 0.35], reach: [wide, tall, 0.65], leaf, ...(flower === undefined ? {} : { flower }) }, detail, rng);
  }
  if (detail === 'low') {
    parts.matte.push(...vine.map(([x, y, wide, tall, leaf, flower]) => relief(circle(0.72, 7).map(([a, b]): Spot => [a * wide, b * tall]), [x, y], 0.05, 0.2, shade(flower ?? leaf, 0.72))));
  }
}

/** 小樹：樹腳的位置、樹冠的中心與大小、葉子的顏色。 */
const TREES: readonly (readonly [at: Point, crown: Point, reach: Point, leaf: number])[] = [
  [[3, soil(-17.6) - 0.2, -17.6], [4.3, 18.2, -17.4], [4.3, 3.7, 4.4], 0x7a9440],
  [[16.9, soil(-8.2) - 0.2, -8.2], [15.4, 14.4, -8.8], [4.2, 3.4, 4.1], 0x66803a],
  // 頂上三棵連成一片，把視線關起來。
  [[4, TOP, -43.6], [4.2, 22, -43.6], [4.6, 5, 2.6], 0x74883e],
  [[11.4, TOP, -44.4], [10.8, 25, -43.8], [5.2, 5.4, 2.6], 0x66803a],
  [[17, TOP, -43.6], [16.8, 21.8, -43.6], [4, 4.8, 2.6], 0x5b7634],
];

function planting(house: House): void {
  const { parts, detail, rng } = house;
  // 貼著地長的一層，跟著泥土往上斜。
  if (detail === 'high') {
    for (const [front, back, low, high] of BEDS.slice(0, 3)) {
      const slope = new Matrix4().makeShear(0, 0, 0, 0, 0, (low - high) / (front - back));
      for (const [x, leaf] of [[3.1, 0x5f7a3a], [16.9, 0x54703a]] as const) {
        moved(house, [x, (low + high) / 2 - 0.3, (front + back) / 2], (mat) => {
          plant(mat, { at: [0, 0, 0], reach: [3.3, 0.5, (front - back) / 2 + 0.2], leaf }, detail, rng);
          mat.leaves.forEach((leaves) => leaves.applyMatrix4(slope));
        });
      }
    }
  }
  for (const [x, z, wide, tall, deep, leaf, flower] of SHRUBS) {
    plant(parts, { at: [x, soil(z) + tall * 0.55, z], reach: [wide, tall, deep], leaf, ...(flower === undefined ? {} : { flower }) }, detail, rng);
  }
  facet(house, [0, 0], [0, -DEEP], (side) => climbing(side, BOUGAINVILLEA));
  facet(house, [20, -DEEP], [20, 0], (side) => climbing(side, JASMINE));
  // 九重葛的老莖。
  for (const [y0, z0, y1, z1] of [[3.4, -7.4, 7.6, -7], [7.6, -7, 12.4, -5.2], [7.4, -7.1, 12, -9]] as const) {
    parts.matte.push(rod([0.3, y0, z0], [0.3, y1, z1], 0.13, 0.08, 0x6d5a47, 5));
  }
  for (const [x, z, size] of [[2.3, -2.9, 1], [17.4, -2.9, 0.95], [15.8, -15.8, 0.9], [3.6, -28.8, 1]] as const) {
    blades(house, [x, soil(z), z], { ...AGAVE, reach: AGAVE.reach * size, wide: AGAVE.wide * size });
  }
  for (const [x, z] of [[1.2, -7.4], [3.2, -8], [17.2, -6.2], [1.1, -16.4], [18.2, -16.8], [15.4, -22]] as const) {
    blades(house, [x, soil(z), z], FERN);
  }
  for (const [x, z] of [[5.2, -7.3], [15, -9.6], [5.1, -19.4], [2.9, -23]] as const) {
    agapanthus(house, [x, soil(z), z]);
  }
  // 方墩上的陶盆，各種一株龍舌蘭。
  for (const x of [STAIR[0] - 0.45, STAIR[1] + 0.45]) {
    parts.matte.push(tube(0.62, 0.42, 0.85, x, 3.35, -0.52, 0xb0694a, detail === 'low' ? 7 : 14), tube(0.68, 0.68, 0.16, x, 4.12, -0.52, 0xbd7655, detail === 'low' ? 7 : 14));
    blades(house, [x, 4.15, -0.52], { ...AGAVE, count: 13, reach: 1.15, wide: 0.17 });
  }
  TREES.forEach(([[x, y, z], crown, reach, leaf], index) => {
    const { r, g, b } = new Color(leaf);
    const near = crown[2] > -30;
    const height = crown[1] + reach[1] - y;
    const tree = growTree(0x6a7d + index, 'round', { radius: reach[0], height, base: 1 - (2 * reach[1]) / height, girth: 0.24 });
    const wood = tinted(woodGeometry(tree.boughs, { sides: near ? [7, 4, 3, 0] : [5, 3, 0, 0], stride: 2 }), 0x6d5a47);
    const leaves = crownGeometry(index, 'round', tree, detail === 'low' ? { cards: near ? 115 : 70, cardSize: 0.5 } : { cards: near ? 460 : 280, cardSize: near ? 0.3 : 0.38 });
    // 樹冠不在樹腳的正上方：整棵往那邊斜過去；南北向壓扁，不伸進房子裡。
    const lean = new Matrix4().set(1, (crown[0] - x) / height, 0, x, 0, 1, 0, y, 0, (crown[2] - z) / height, reach[2] / reach[0], z, 0, 0, 0, 1);
    parts.matte.push(wood.applyMatrix4(lean));
    parts.leaves.push(tinge(leaves, () => [r, g, b]).applyMatrix4(lean));
  });
}

// ── 頂上 ─────────────────────────────────────────────────────────────────

/** 頂上的木花架與小門，兩旁的樹籬，後面幾棵樹把視線關起來。 */
function hilltop(house: House): void {
  const { parts, detail, rng } = house;
  const [paint, z] = [0x3f5a4c, -40.6];
  const [left, right] = [STAIR[0] - 0.3, STAIR[1] + 0.3];
  for (const x of [left, right]) {
    parts.trim.push(...[z, z - 2.4].map((back) => only(block(x - 0.22, x + 0.22, TOP, TOP + 8, back - 0.22, back + 0.22, paint), 'front', 'left', 'right')), only(block(x - 0.12, x + 0.12, TOP + 7.6, TOP + 8.3, z - 3.4, z + 1, paint), 'front', 'left', 'right', 'up', 'down'));
  }
  parts.trim.push(...spread(z + 0.6, z - 3, detail === 'low' ? 3 : 6).map((at) => slab(left - 1, right + 1, TOP + 8.3, TOP + 8.75, at - 0.1, at + 0.1, paint)));
  // 小門：兩扇，直的木條。
  const count = detail === 'low' ? 8 : 15;
  parts.trim.push(
    ...spread(left + 0.4, right - 0.4, count).map((x) => post(x - 0.09, x + 0.09, TOP + 0.25, TOP + 4 + 0.7 * Math.sin((Math.PI * (x - left)) / (right - left)), z - 0.05, z + 0.05, paint)),
    ...[0.7, 3.3].map((y) => thin(detail, rail, left + 0.2, right - 0.2, TOP + y, TOP + y + 0.3, z + 0.05, z + 0.14, paint)),
  );
  for (const [x, wide, high] of [[1.6, 2, 3.4], [4.7, 2, 3.7], [15.3, 2, 3.5], [18.4, 2, 3.7]] as const) {
    plant(parts, { at: [x, TOP + high - 0.8, -41.6], reach: [wide, high, 1.5], leaf: DEEP_GREEN }, detail, rng);
  }
  plant(parts, { at: [10, TOP + 3.4, -45], reach: [4.4, 4, 1.4], leaf: LEAF }, detail, rng);
  plant(parts, { at: [8, TOP + 9.1, -41.6], reach: [2.2, 0.9, 1.5], leaf: LEAF, flower: 0xe9e3d2 }, detail, rng);
  plant(parts, { at: [12, TOP + 9.1, -42], reach: [2.2, 0.8, 1.5], leaf: LEAF, flower: 0xe9e3d2 }, detail, rng);
}

/** 前面矮牆後的換書箱：木柱上一座小房子，玻璃門裡一排書。 */
function bookBox(house: House, x: number, z: number): void {
  moved(house, [x, soil(z), z], (parts) => {
    const teal = 0x3f7d86;
    parts.trim.push(
      only(block(-0.17, 0.17, -0.3, 2.4, -0.17, 0.17, 0xe9e2d2), 'front', 'back', 'left', 'right'),
      only(block(-0.85, 0.85, 2.4, 4, -0.6, 0.55, teal), 'left', 'right', 'back', 'down', 'up'),
      slab(-0.85, 0.85, 2.4, 2.6, 0.45, 0.6, teal),
      slab(-0.85, 0.85, 3.8, 4, 0.45, 0.6, teal),
      ...[-0.85, 0.67].map((left) => post(left, left + 0.18, 2.6, 3.8, 0.45, 0.6, teal)),
      polygons([[new Vector3(-0.85, 4, 0.55), new Vector3(0.85, 4, 0.55), new Vector3(0, 4.75, 0.55)]], 0xe9e2d2),
      polygons([[new Vector3(-1, 3.92, 0.8), new Vector3(0, 4.82, 0.8), new Vector3(0, 4.82, -0.8), new Vector3(-1, 3.92, -0.8)], [new Vector3(0, 4.82, 0.8), new Vector3(1, 3.92, 0.8), new Vector3(1, 3.92, -0.8), new Vector3(0, 4.82, -0.8)]], 0x9a4b36),
    );
    const books = [0xa8483c, 0xd9b45a, 0x3f5f7a, 0xe3ddcf, 0x5f7a4a, 0x7a4a6a, 0xc98a4a, 0x2f3f4a];
    parts.matte.push(panel(-0.68, 0.68, 2.6, 3.8, 0.1, 0x2b221a), ...books.map((color, index) => panel(-0.66 + index * 0.165, -0.51 + index * 0.165, 2.6, 3.3 + 0.12 * ((index * 5) % 4), 0.2, color)));
  });
}

/** 整座花園：x 0–20、z 0–−46。 */
export function stairGarden(house: House): void {
  stairs(house);
  terraces(house);
  handrails(house);
  streetLamp(house, 6.62, soil(-12.6) + 0.3, -12.6);
  planting(house);
  bookBox(house, 15.6, -1.9);
  parkedBike(house, 3.5);
  hilltop(house);
}
