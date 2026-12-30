// 送土的平板貨車載的東西：還沒卸的三棧板（一袋一袋的土、樹皮、堆肥）、束緊的織帶、摺起來的帆布。單位是公尺，車頭朝 −Z。
import { Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import { strap } from '../props/furnitureShapes';
import { block, only, shade } from '../props/partShapes';
import { lettering } from '../props/signLetters';
import { merged, normalized, steps } from './carFittings';
import { BAG, BAG_KINDS, createBag, type BagKind } from './truckBags';
import { BED_HALF_M, DECK_Y, pick } from './truckBed';

/** 棧板 48 × 40 英寸，長邊順著車身；一半的尺寸與高度。 */
const PALLET = { halfXM: 0.497, halfZM: 0.6, highM: 0.14 } as const;
/** 一層疊上去多高：上下兩袋互相壓進去，比一袋薄。 */
const LAYER_M = 0.123;

interface Stack {
  readonly kind: BagKind;
  readonly x: number;
  readonly z: number;
  readonly layers: number;
  /** 最上面一層還剩幾袋。 */
  readonly left: number;
}
const [bark, soil, compost]: readonly [Stack, Stack, Stack] = [
  { kind: 'bark', x: 0.52, z: -0.34, layers: 8, left: 5 },
  { kind: 'soil', x: -0.52, z: -0.34, layers: 6, left: 5 },
  { kind: 'compost', x: -0.5, z: 0.98, layers: 3, left: 3 },
];
const STACKS = [bark, soil, compost];
const topOf = ({ layers }: Stack): number => DECK_Y + PALLET.highM + layers * LAYER_M;

/** 三根縱樑（外側兩根的底下各挖兩個讓堆高機叉進來的缺口）、上下的板子；上面的板子只看得到端頭。 */
function createPallet(x: number, z: number, rng: Rng, high: boolean): BufferGeometry[] {
  const color = pick(rng, [0x8f7657, 0x786955, 0x9c7f58]);
  const { halfXM, halfZM, highM } = PALLET;
  const slab = (y0: number, y1: number, scale: number): BufferGeometry => only(block(x - halfXM, x + halfXM, y0, y1, z - halfZM, z + halfZM, shade(color, scale)), 'left', 'right', 'front', 'back', 'up');
  if (!high) {
    return [slab(DECK_Y + 0.004, DECK_Y + highM, 0.8)];
  }
  const stringer = (side: number, y0: number, y1: number, from: number, to: number): BufferGeometry =>
    only(block(x + side * (halfXM - 0.02) - 0.019, x + side * (halfXM - 0.02) + 0.019, DECK_Y + y0, DECK_Y + y1, z + from, z + to, shade(color, 0.85)), 'left', 'right', 'front', 'back', 'down');
  return [
    slab(DECK_Y + highM - 0.018, DECK_Y + highM, 1.05),
    stringer(0, 0.018, highM - 0.018, -halfZM, halfZM),
    ...[-1, 1].flatMap((side) => [stringer(side, 0.06, highM - 0.018, -halfZM, halfZM), ...[[-halfZM, -0.45], [-0.22, 0.22], [0.45, halfZM]].map(([from = 0, to = 0]) => stringer(side, 0.018, 0.06, from, to))]),
    ...[-0.53, 0, 0.53].map((at) => only(block(x - halfXM, x + halfXM, DECK_Y + 0.002, DECK_Y + 0.018, z + at - 0.05, z + at + 0.05, color), 'left', 'right', 'front', 'back', 'up')),
  ];
}

/** 疊好的一棧板：一層五袋，兩袋順著長邊、三袋橫過來，上下層交錯；只做從外面看得到的那幾面。 */
function createStack(stack: Stack, rng: Rng, high: boolean): BufferGeometry[] {
  const { kind, x, z, layers, left } = stack;
  const neighbour = STACKS.find((other) => other !== stack && other.z === z);
  const beside = neighbour === undefined ? 0 : topOf(neighbour);
  const bags = Array.from({ length: layers }, (_, layer) => {
    const side = layer % 2 === 0 ? 1 : -1;
    const spots = [[0.2 * side, -0.396, 0], [0.2 * side, 0.396, 0], [0.2 * side, 0, 0], [-0.3 * side, -0.3, 1], [-0.3 * side, 0.3, 1]] as const;
    const top = layer === layers - 1;
    // 上面沒有東西壓著：最上層，與最上層沒擺滿時的下一層。
    const open = top || (layer === layers - 2 && left < 5);
    return spots.slice(0, top ? left : 5).flatMap(([across, along, lengthwise]) => {
      const at = new Vector3(x + across + 0.012 * (rng() - 0.5), DECK_Y + PALLET.highM + layer * LAYER_M, z + along + 0.012 * (rng() - 0.5));
      return createBag({ kind, at, turn: (lengthwise * Math.PI) / 2 + 0.05 * (rng() - 0.5) }, rng, high, (center, out) => {
        const outer = (from: number, half: number, way: number): boolean => Math.abs(from) > half - 0.12 && way * Math.sign(from) > 0.25;
        // 兩棧板並排，貼在一起的那兩面看不到，比旁邊高出來的才看得到。
        const hidden = Math.abs(center.x) < 0.1 && center.y < beside;
        return (open && out.y > -0.2) || (!hidden && (outer(center.x - x, PALLET.halfXM, out.x) || outer(center.z - z, PALLET.halfZM, out.z)));
      });
    });
  }).flat();
  // 袋子中間看不到的地方：一塊深色的，不會從縫裡看穿。
  const core = block(x - 0.42, x + 0.42, DECK_Y + PALLET.highM, topOf(stack) - (left < 5 ? 1.5 : 0.5) * LAYER_M, z - 0.52, z + 0.52, shade(BAG_KINDS[kind].film, 0.45));
  return [...createPallet(x, z, rng, high), ...bags, only(core, 'left', 'right', 'front', 'back', 'up')];
}

/** 印在袋子側邊那一條色帶上的字，朝左；layer 是第幾層、end 是前面（−1）還是後面（1）那一袋。 */
function printOnBag(text: string, { kind, x, z }: Stack, layer: number, end: number): BufferGeometry {
  return lettering(text, { x: 0, y: -0.018, z: 0, height: 0.036, depth: 0, color: shade(BAG_KINDS[kind].film, 0.8) }, 'low')
    .rotateY(-Math.PI / 2)
    .translate(x - 0.3 - BAG.halfWideM + 0.004, DECK_Y + PALLET.highM + layer * LAYER_M + BAG.thickM / 2, z + 0.3 * end);
}

/** 一條拉緊的織帶：從一邊的側樑拉過貨的頂上，到另一邊，只靠在凸出來的邊角上，中間是直的；points 是 [x, y]。 */
const createStrap = (z: number, points: readonly (readonly [number, number])[], color: number): BufferGeometry =>
  strap(points.map(([x, y]) => [x, y] as const), 0.006, -0.025, 0.025, color).rotateY(Math.PI / 2).translate(0, 0, z);

/** 棘輪扳手：織帶在左邊側樑上收緊的地方。 */
const createRatchet = (y: number, z: number): BufferGeometry[] => [block(-1.062, -1.03, y - 0.05, y + 0.05, z - 0.032, z + 0.032, 0x74777a), block(-1.066, -1.05, y + 0.02, y + 0.12, z - 0.022, z + 0.022, 0x9b2b20)];

export function createFlatbedLoad(rng: Rng, high: boolean): BufferGeometry {
  const [right, left, rear] = [topOf(bark), topOf(soil), topOf(compost)];
  const [yellow, edge, frontStraps] = [0xb8871f, BED_HALF_M + 0.006, [-0.8, 0.12]];
  const over = (z: number): BufferGeometry =>
    createStrap(z, [[-edge, 0.9], [-edge, 1], [-1.045, left - 0.03], [-1, left + 0.035], [0.03, right + 0.03], [0.1, right + 0.046], [0.96, right + 0.046], [1, right + 0.03], [1.045, right - 0.04], [edge, 1], [edge, 0.9]], yellow);
  // 摺好的帆布：一層一層，邊沒有對齊。
  const tarp = [[0, 0.62, 0.36, 0], [0.05, 0.6, 0.35, 0.03], [0.1, 0.57, 0.33, -0.04]].slice(0, high ? 3 : 1).map(([up = 0, long = 0, wide = 0, turn = 0], index) =>
    only(block(-long / 2, long / 2, 0, high ? 0.047 : 0.14, -wide / 2, wide / 2, shade(0x2b5079, [0.85, 1.05, 0.95][index] ?? 1)), 'left', 'right', 'front', 'back', 'up').rotateY(0.12 + turn).translate(0.47, DECK_Y + up, 0.58),
  );
  return merged(
    [
      ...STACKS.flatMap((stack) => createStack(stack, rng, high)),
      ...(high ? [printOnBag('LOAMWORTH', soil, 0, 1), printOnBag('POTTING SOIL', soil, 2, -1), printOnBag('LOAMWORTH', soil, 4, -1), printOnBag('POTTING SOIL', soil, 4, 1), printOnBag('COMPOST', compost, 0, -1), printOnBag('LOAMWORTH', compost, 0, 1)] : []),
      ...frontStraps.flatMap((z) => [over(z), ...createRatchet(1.16, z)]),
      createStrap(0.98, [[-edge, 0.9], [-edge, 1], [-1.045, rear - 0.16], [-1, rear - 0.085], [-0.5, rear + 0.046], [-0.1, rear + 0.046], [0, rear + 0.01], [edge, 1.012], [edge, 0.9]], yellow),
      ...createRatchet(1.14, 0.98),
      ...tarp,
      // 綁帆布的黑色鬆緊繩。
      ...(high ? steps(-0.16, 0.16, 1).map((along) => only(block(-0.008, 0.008, 0, 0.156, -0.19, 0.19, 0x1c1d1e), 'left', 'right', 'front', 'back', 'up').rotateY(0.12).translate(0.47 + along, DECK_Y, 0.58)) : []),
    ].map(normalized),
  );
}
