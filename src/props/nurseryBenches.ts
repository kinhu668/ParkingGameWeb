// 店前面的花台：兩排、每排四座，一塊一塊不同顏色的草花；後排的架子上掛著吊盆；再後面一排種在桶子裡的樹。單位是英尺。
import { Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { timber } from './backyardHouses';
import { BLACK_PLASTIC, CREAM, FERN_GREEN, GALVANISED, pickOne, puddle, stakeCard, vary, type Look, type NurseryParts } from './nurseryKit';
import { bedding, canTree, FLOWERS, GREENS, hangingBasket, plasticCan, potRow, type Species, type TreeKind } from './nurseryPlants';
import { block, only, rod, shade, type Point } from './partShapes';
import { lettering } from './signLetters';
import { disc } from './storefrontKit';
import { wire } from './wires';

/** 碎石的面。 */
export const GRAVEL_Y = 0.06;

interface Bench {
  readonly x: readonly [number, number];
  readonly z: number;
  readonly top: number;
  /** 北半邊、南半邊種什麼。 */
  readonly north: Species;
  readonly south: Species;
  readonly accents: readonly [number, number];
  readonly pot: number;
  /** 上面掛的吊盆。 */
  readonly baskets?: readonly [Species, ...Species[]];
}

const [PURPLE, ORANGE, LEAF] = [0x7a4f9a, 0xd98a2a, 0x4f7d3a];
const BENCHES: readonly Bench[] = [
  { x: [-31, -17], z: -4, top: 2.2, north: GREENS.succulent, south: FLOWERS.marigold, accents: [LEAF, ORANGE], pot: 0x8c5136 },
  { x: [-13, 1], z: -4, top: 2.26, north: GREENS.basil, south: FLOWERS.zinnia, accents: [LEAF, ORANGE], pot: BLACK_PLASTIC },
  { x: [5, 19], z: -4, top: 2.16, north: GREENS.sage, south: FLOWERS.gazania, accents: [LEAF, ORANGE], pot: 0x3c4a35 },
  { x: [22, 35], z: -4, top: 2.22, north: GREENS.hosta, south: FLOWERS.viola, accents: [LEAF, ORANGE], pot: BLACK_PLASTIC },
  { x: [-31, -17], z: -12, top: 2.24, north: FLOWERS.petunia, south: GREENS.fern, accents: [PURPLE, LEAF], pot: BLACK_PLASTIC, baskets: [FLOWERS.petunia, FLOWERS.geranium] },
  { x: [-13, 1], z: -12, top: 2.18, north: FLOWERS.lavender, south: GREENS.coleus, accents: [PURPLE, LEAF], pot: 0x3c4a35, baskets: [FLOWERS.geranium, FLOWERS.gazania] },
  { x: [5, 19], z: -12, top: 2.25, north: FLOWERS.geranium, south: GREENS.ivy, accents: [PURPLE, LEAF], pot: 0x8c5136, baskets: [FLOWERS.petunia, FLOWERS.viola] },
  { x: [22, 35], z: -12, top: 2.2, north: FLOWERS.salvia, south: GREENS.boxwood, accents: [PURPLE, LEAF], pot: BLACK_PLASTIC, baskets: [FLOWERS.zinnia, FLOWERS.petunia] },
];
/** 吊盆的橫管有多高。 */
const RAIL_Y = 7.6;

/** 鍍鋅鋼管。 */
const pipe = (from: Point, to: Point, radius: number, { detail }: Look): ReturnType<typeof rod> => rod(from, to, radius, radius, GALVANISED, detail === 'low' ? 4 : 6, 0.01);

/** 一座花台：鋼管腳、鋁的邊框、上面一盆挨著一盆。 */
function bench(parts: NurseryParts, { x: [x0, x1], z, top, north, south, accents, pot }: Bench, look: Look): void {
  const { detail, rng } = look;
  const low = detail === 'low';
  const [z0, z1] = [z - 2, z + 2];
  parts.metal.push(only(block(x0, x1, top - 0.2, top, z0, z1, 0x9a9b96), 'front', 'back', 'left', 'right', 'down'));
  // 盆子之間看下去是黑的托盤與土；low 的盆子少，上面塗成暗的葉子色，才不像空的。
  const tray = (color: number): BufferGeometry => block(x0 + 0.06, x1 - 0.06, top, top + 0.34, z0 + 0.22, z1 - 0.22, color);
  parts.matte.push(only(tray(low ? 0x34442a : 0x262c1b), 'up'), only(tray(0x262c1b), 'front', 'back', 'left', 'right'));
  const legs = low ? 3 : 4;
  for (let leg = 0; leg < legs; leg += 1) {
    const x = x0 + 0.7 + (leg / (legs - 1)) * (x1 - x0 - 1.4);
    for (const at of [z0 + 0.35, z1 - 0.35]) {
      parts.rust.push(pipe([x, GRAVEL_Y - 0.03, at], [x, top - 0.1, at], 0.07, look));
    }
    if (!low) {
      parts.rust.push(pipe([x, 0.72, z0 + 0.35], [x, 0.72, z1 - 0.35], 0.055, look));
    }
  }
  const [y, middle] = [top + 0.3, z + 0.1 * (rng() - 0.5)];
  bedding(parts, [x0 + 0.1, x1 - 0.1], [z0 + 0.06, middle - 0.04], y, north, look);
  bedding(parts, [x0 + 0.1, x1 - 0.1], [middle + 0.04, z1 - 0.06], y, south, look);
  // 最外圈看得到盆子。
  const apart = low ? 1.15 : 0.6;
  const count = Math.round((x1 - x0 - 0.2) / apart);
  const along = Array.from({ length: count }, (_, index): Point => [x0 + 0.1 + ((index + 0.5) / count) * (x1 - x0 - 0.2), top, z1 - 0.26]);
  const deep = low ? 3 : 6;
  const across = Array.from({ length: deep }, (_, index): Point => [x0 + 0.26, top, z0 + ((index + 0.5) / deep) * 4]);
  const size: [number, number, number] = low ? [0.42, 0.34, 0.38] : [0.235, 0.17, 0.38];
  parts.trim.push(
    potRow(along, size, pot, 0, low ? 2 : 4),
    potRow(across, size, shade(pot, 0.9), -Math.PI / 2, low ? 2 : 3),
    potRow(across.map(([, py, pz]): Point => [x1 - 0.26, py, pz]), size, shade(pot, 0.9), Math.PI / 2, low ? 2 : 3),
  );
  if (!low) {
    parts.trim.push(potRow(along.map(([px, py]): Point => [px, py, z0 + 0.26]), size, shade(pot, 0.85), Math.PI, 2));
  }
  for (const [side, accent] of [[-1, accents[0]], [1, accents[1]]] as const) {
    for (const share of low ? [0.3] : [0.18, 0.66]) {
      const sideZ = z + side * (side > 0 ? 1.72 : 0.5);
      stakeCard(parts, [x0 + (share + 0.1 * rng()) * (x1 - x0), y + 0.75, sideZ], [0.42, 0.34], accent, look);
    }
  }
  // 滴灌的黑管掛在邊框底下；滴下來的水在碎石上積成一灘。
  parts.wires.push(wire(new Vector3(x0 + 0.2, top - 0.26, z1 - 0.1), new Vector3(x1 - 0.2, top - 0.26, z1 - 0.1), 0.035, 0.12, detail));
  for (let index = 0; index < (low ? 1 : 2); index += 1) {
    parts.sheer.push(puddle(x0 + 3 + 7 * index + 2 * rng(), z + 1.2 * (rng() - 0.3), [1.5 + rng(), 0.8 + 0.6 * rng()], GRAVEL_Y + 0.05, look));
  }
}

/** 後排花台上面的架子，一盆一盆掛著。 */
function rack(parts: NurseryParts, { x: [x0, x1], z }: Bench, kinds: readonly [Species, ...Species[]], look: Look): void {
  for (const x of [x0 - 0.25, (x0 + x1) / 2, x1 + 0.25]) {
    parts.rust.push(pipe([x, GRAVEL_Y - 0.03, z], [x, RAIL_Y, z], 0.08, look));
  }
  parts.rust.push(pipe([x0 - 0.5, RAIL_Y, z], [x1 + 0.5, RAIL_Y, z], 0.07, look));
  const count = 6;
  for (let index = 0; index < count; index += 1) {
    if (look.rng() < 0.08) {
      continue;
    }
    const x = x0 + 1.1 + (index / (count - 1)) * (x1 - x0 - 2.2) + 0.2 * (look.rng() - 0.5);
    hangingBasket(parts, [x, RAIL_Y - 0.05, z], 1.35 + 0.2 * look.rng(), kinds[Math.floor((index / count) * kinds.length)] ?? kinds[0], look);
  }
}

/** 花台後面的一排樹；x 36–47 是留給推車的路。 */
const TREES: readonly (readonly [x: number, kind: TreeKind, high: number])[] = [
  [-31.4, 'cypress', 8.6],
  [-28.8, 'cypress', 8],
  [-26.2, 'cypress', 8.9],
  [-21.4, 'orange', 5.6],
  [-16.8, 'maple', 6.2],
  [-12.2, 'lemon', 5.2],
  [-7.4, 'camellia', 4.4],
  [-3.2, 'greenMaple', 6.6],
  [8.2, 'olive', 6.4],
  [12.6, 'orange', 5.2],
  [22.4, 'camellia', 4.8],
  [27, 'lemon', 5.7],
  [32, 'greenMaple', 6],
];

function trees(parts: NurseryParts, look: Look): void {
  const { detail, rng } = look;
  for (const [x, kind, high] of TREES) {
    const z = -19.6 + 0.7 * (rng() - 0.5);
    const boxed = kind === 'maple' || kind === 'greenMaple';
    if (!boxed) {
      const wide = kind === 'cypress' ? 0.62 : 0.74;
      canTree(parts, [x, plasticCan(parts, x, z, GRAVEL_Y, wide, 1.22, detail, pickOne(rng, [BLACK_PLASTIC, 0x2f3a30])), z], kind, high, look);
      continue;
    }
    // 杉木箱：四片板、上下兩道箍。
    const [half, tall] = [0.95, 1.5];
    parts.wood.push(timber([x - half, x + half], [GRAVEL_Y, tall], [z - half, z + half], 0x8c6440, rng, 'front', 'back', 'left', 'right'));
    for (const y of detail === 'low' ? [] : [0.3, 1.2]) {
      parts.wood.push(timber([x - half - 0.05, x + half + 0.05], [y, y + 0.16], [z - half - 0.05, z + half + 0.05], 0x6f4e32, rng));
    }
    parts.matte.push(only(block(x - half, x + half, tall - 0.2, tall - 0.12, z - half, z + half, 0x33261b), 'up'));
    canTree(parts, [x, tall - 0.12, z], kind, high, look);
  }
}

/** 直接放在碎石上的大盆：入口旁邊一排開花的、玻璃溫室牆腳一塊黃楊。 */
const GROUPS: readonly (readonly [x: readonly [number, number], z: readonly [number, number], kind: Species])[] = [
  [[49.7, 54.7], [-1.9, -0.5], FLOWERS.geranium],
  [[55, 59.2], [-1.9, -0.5], FLOWERS.salvia],
  [[30.4, 38], [-26, -23.4], GREENS.boxwood],
];

function potGroup(parts: NurseryParts, [x0, x1]: readonly [number, number], [z0, z1]: readonly [number, number], kind: Species, look: Look): void {
  const low = look.detail === 'low';
  const grown = 1.75;
  // 與 bedding 同一種排法：一盆一棵。
  const apart = grown * (low ? 1.15 : 0.6);
  const [columns, rows] = [Math.round((x1 - x0) / apart), Math.max(1, Math.round((z1 - z0) / apart))];
  const spots = Array.from({ length: columns * rows }, (_, index): Point => [x0 + (((index % columns) + 0.5) / columns) * (x1 - x0), GRAVEL_Y, z0 + ((Math.floor(index / columns) + 0.5) / rows) * (z1 - z0)]);
  const size: [number, number, number] = [low ? 0.62 : 0.44, low ? 0.52 : 0.37, 0.8];
  parts.trim.push(potRow(spots, size, BLACK_PLASTIC, 0, low ? 3 : 5), potRow(spots, size, BLACK_PLASTIC, Math.PI, low ? 3 : 5));
  parts.matte.push(...spots.map(([x, y, z]) => disc(size[0] * 0.98, x, y + 0.72, z, 0x33261b, low ? 6 : 10)));
  bedding(parts, [x0, x1], [z0, z1], GRAVEL_Y + 0.72, kind, look, grown);
}

/** 掛在吊盆架子上面的木牌。 */
function sign(parts: NurseryParts, text: string, x: number, z: number, { detail, rng }: Look): void {
  const [y0, y1] = [RAIL_Y + 0.14, RAIL_Y + 1.14];
  parts.wood.push(timber([x - 3.6, x + 3.6], [y0, y1], [z - 0.05, z + 0.05], CREAM, rng));
  parts.letters.push(lettering(text, { x, y: y0 + 0.24, z: z + 0.06, height: 0.52, depth: 0.04, color: FERN_GREEN }, detail));
}

export function benches(parts: NurseryParts, perennials: string, detail: VehicleDetail): void {
  const look: Look = { detail, rng: createRng(0x4a11) };
  for (const one of BENCHES) {
    bench(parts, one, look);
    if (one.baskets !== undefined) {
      rack(parts, one, one.baskets, look);
    }
  }
  sign(parts, perennials, 28.5, -12, look);
  trees(parts, look);
  for (const [x, z, kind] of GROUPS) {
    potGroup(parts, x, z, kind, look);
  }
  // 花台底下塞的空盆：一疊一疊倒著的。
  for (const [x, z] of [[-27, -11.6], [-3.4, -3.8], [15.6, -12.2], [30.4, -4.4]] as const) {
    for (let index = 0; index < (detail === 'low' ? 1 : 3); index += 1) {
      const [px, high] = [x + 0.62 * index, 0.5 + 0.5 * look.rng()];
      parts.trim.push(rod([px, GRAVEL_Y, z + 0.3 * look.rng()], [px + 0.04, GRAVEL_Y + high, z + 0.3 * look.rng()], 0.28, 0.2, shade(0x3a332c, vary(look.rng, 0.2)), detail === 'low' ? 5 : 8));
    }
  }
}
