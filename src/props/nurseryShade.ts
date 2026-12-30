// 遮光網：鍍鋅鋼管的架子上繃著黑網，一格一格垂下來；底下是木條的花台，擺怕曬的繡球、蕨與玉簪。單位是英尺。
import { Vector3 } from 'three';
import { createRng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { timber } from './backyardHouses';
import { cloth } from './furnitureShapes';
import { GRAVEL_Y } from './nurseryBenches';
import { GALVANISED, puddle, sheer, stakeCard, vary, type Look, type NurseryParts } from './nurseryKit';
import { bedding, GREENS, hangingBasket, plasticCan, canTree, type Species } from './nurseryPlants';
import { block, only, rod, shade } from './partShapes';
import { wire } from './wires';

const POSTS_X = [-34, -23, -12, -1] as const;
const POSTS_Z = [-24, -36, -48] as const;
/** 管架的頂；網子掛在它下面一點點。 */
const FRAME_Y = 10.95;
const NET = 0x2b332e;
const NET_ALPHA = 0.66;

const HYDRANGEA: Species = { leaf: [0x5f8a3e, 0x507a36], spread: 0.36, tall: 0.62, bloom: [0x7d8fd0, 0xb06ab0, 0xd886b4, 0x8fa2dc], head: 0.2, heads: 3 };
const IMPATIENS: Species = { leaf: [0x5a8038, 0x4c7132], spread: 0.3, tall: 0.4, bloom: [0xe8e2da, 0xe25a86, 0xe8783c], head: 0.12, heads: 4 };

/** 一格網子：四邊繃在管子上，中間垂下去；靠邊的地方被扣環扯出一道一道的褶子。 */
function panel(parts: NurseryParts, [x0, x1]: readonly [number, number], [z0, z1]: readonly [number, number], { detail, rng }: Look): void {
  const [columns, rows] = detail === 'low' ? [3, 3] : [9, 8];
  const [sag, phase] = [0.5 + 0.4 * rng(), 6 * rng()];
  const at = (u: number, v: number): Vector3 => {
    const [across, along] = [Math.sin(Math.PI * u), Math.sin(Math.PI * v)];
    const pull = (1 - Math.min(1, 5 * Math.min(u, 1 - u))) * Math.abs(Math.sin(v * 15 + phase)) + (1 - Math.min(1, 5 * Math.min(v, 1 - v))) * Math.abs(Math.sin(u * 14 + phase));
    const y = FRAME_Y - 0.1 - sag * across ** 0.7 * (0.35 + 0.65 * along) - 0.16 * pull;
    return new Vector3(x0 + u * (x1 - x0), y, z1 + v * (z0 - z1));
  };
  parts.sheer.push(sheer(cloth(columns, rows, at, NET, false), 'net', NET_ALPHA, (x) => x));
}

/** 網子的邊垂下來一截：下緣是波浪的。from、to 是上緣的兩端；out 是垂直於它、朝外的方向。 */
function skirt(parts: NurseryParts, from: Vector3, to: Vector3, out: Vector3, drop: number, { detail, rng }: Look): void {
  const long = from.distanceTo(to);
  const [columns, phase] = [Math.round(long * (detail === 'low' ? 0.25 : 1.1)), 6 * rng()];
  const at = (u: number, v: number): Vector3 => {
    const fold = Math.sin(u * long * 1.9 + phase) + 0.5 * Math.sin(u * long * 4.3);
    const hang = drop * (0.82 + 0.18 * Math.sin(u * long * 0.55 + phase));
    return from.clone().lerp(to, u).addScaledVector(out, 0.16 * fold * (1 - v)).add(new Vector3(0, -hang * (1 - v), 0));
  };
  parts.sheer.push(sheer(cloth(columns, detail === 'low' ? 1 : 2, at, NET, false), 'net', 0.72, (x, _y, z) => x + z));
}

/** 木條花台：五條 2×6 架在兩座空心磚上。 */
function slatBench(parts: NurseryParts, [x0, x1]: readonly [number, number], z: number, { detail, rng }: Look): number {
  const top = 1.55;
  const slats = detail === 'low' ? [[-1.7, 1.7]] : [-1.44, -0.72, 0, 0.72, 1.44].map((middle) => [middle - 0.3, middle + 0.3]);
  for (const [from = 0, to = 0] of slats) {
    parts.wood.push(timber([x0 - 0.1 * rng(), x1 + 0.1 * rng()], [top - 0.13, top], [z + from, z + to], 0x8d7a63, rng, 'up', 'front', 'left', 'right'));
  }
  for (const x of [x0 + 1, (x0 + x1) / 2, x1 - 1]) {
    for (const at of [z - 1.1, z + 1.1]) {
      for (const [index, high] of detail === 'low' ? [[0, 1.4]] : ([[0, 0.7], [1, 0.7]] as const)) {
        const y = GRAVEL_Y + (index ?? 0) * 0.7;
        const turn = (index ?? 0) * 0.1;
        parts.stone.push(only(block(x - 0.33 - turn, x + 0.33 - turn, y - 0.02, y + (high ?? 0) - 0.03, at - 0.33, at + 0.33, shade(0x9a968d, vary(rng, 0.08))), 'front', 'back', 'left', 'right'));
      }
    }
  }
  return top;
}

export function shadeHouse(parts: NurseryParts, detail: VehicleDetail): void {
  const look: Look = { detail, rng: createRng(0x4a21) };
  const { rng } = look;
  const low = detail === 'low';
  const [west, east] = [POSTS_X[0], POSTS_X[3]];
  const [south, north] = [POSTS_Z[0], POSTS_Z[2]];
  const pipe = (x0: number, z0: number, x1: number, z1: number): void => {
    parts.rust.push(rod([x0, FRAME_Y, z0], [x1, FRAME_Y, z1], 0.08, 0.08, GALVANISED, low ? 4 : 6, 0.05));
  };
  for (const z of POSTS_Z) {
    pipe(west, z, east, z);
  }
  for (const x of POSTS_X) {
    pipe(x, south, x, north);
    for (const z of POSTS_Z) {
      parts.rust.push(rod([x, GRAVEL_Y - 0.03, z], [x, FRAME_Y + 0.12, z], 0.15, 0.15, shade(GALVANISED, vary(rng, 0.06)), low ? 5 : 8));
      if (!low) {
        parts.rust.push(only(block(x - 0.4, x + 0.4, GRAVEL_Y, GRAVEL_Y + 0.05, z - 0.4, z + 0.4, 0x8a8f8c), 'up', 'front', 'back', 'left', 'right'));
      }
    }
  }
  // 外圈的柱子用鋼索拉到地上，跨距中間再兩條鋼索托著網子。
  for (const z of [-29.5, -42.5]) {
    parts.wires.push(wire(new Vector3(west, FRAME_Y - 0.05, z), new Vector3(east, FRAME_Y - 0.05, z), 0.02, 0.25, detail));
  }
  for (const z of POSTS_Z) {
    parts.wires.push(wire(new Vector3(west, FRAME_Y - 0.2, z), new Vector3(west - 3.4, 0.05, z), 0.02, 0, detail));
  }
  for (const [index, x0] of POSTS_X.slice(0, -1).entries()) {
    const x1 = POSTS_X[index + 1] ?? x0;
    for (const [row, z1] of POSTS_Z.slice(0, -1).entries()) {
      panel(parts, [x0 - (index === 0 ? 0.6 : 0.1), x1 + (index === 2 ? 0.7 : 0.15)], [POSTS_Z[row + 1] ?? z1, z1 + (row === 0 ? 0.7 : 0)], look);
    }
  }
  const edge = (x: number, z: number): Vector3 => new Vector3(x, FRAME_Y - 0.1, z);
  skirt(parts, edge(west - 0.6, south + 0.7), edge(east + 0.7, south + 0.7), new Vector3(0, 0, 1), 1.25, look);
  skirt(parts, edge(west - 0.6, north), edge(west - 0.6, south + 0.7), new Vector3(-1, 0, 0), 3.2, look);
  skirt(parts, edge(east + 0.7, south + 0.7), edge(east + 0.7, north), new Vector3(1, 0, 0), 1.1, look);

  // 中間 x −21.5…−16.5 是走到賣店大門的路。
  const rows: readonly (readonly [x: readonly [number, number], z: number, front: Species, back: Species, accent: number])[] = [
    [[-32.6, -22], -30, HYDRANGEA, GREENS.hosta, 0x5f74b8],
    [[-16, -3.4], -30, IMPATIENS, GREENS.fern, 0xc2527c],
    [[-32.6, -22], -40.5, GREENS.fern, GREENS.hosta, 0x4f7d3a],
    [[-16, -3.4], -40.5, HYDRANGEA, GREENS.coleus, 0x5f74b8],
  ];
  for (const [[x0, x1], z, front, back, accent] of rows) {
    const top = slatBench(parts, [x0, x1], z, look);
    parts.matte.push(only(block(x0 + 0.1, x1 - 0.1, top, top + 0.5, z - 1.5, z + 1.5, 0x20251a), 'up', 'front', 'back', 'left', 'right'));
    bedding(parts, [x0, x1], [z - 1.7, z], top + 0.45, back, look, 1.55);
    bedding(parts, [x0, x1], [z, z + 1.7], top + 0.45, front, look, 1.55);
    stakeCard(parts, [x0 + 3 + 3 * rng(), top + 1.35, z + 1.3], [0.5, 0.4], accent, look);
    parts.sheer.push(puddle(x0 + 4 + 4 * rng(), z + 1.8, [2 + rng(), 0.9], GRAVEL_Y + 0.05, look));
  }
  // 掛在前面那根管子上的蕨；路口兩邊各一棵茶花。
  const FERN: Species = { ...GREENS.fern, bloom: GREENS.fern.leaf, head: 0.2 };
  for (const x of [-31, -27.6, -24.4, -14.6, -10, -6.6, -3]) {
    hangingBasket(parts, [x, FRAME_Y - 0.08, south], 1.9 + 0.7 * rng(), FERN, look);
  }
  for (const [x, high] of [[-22.6, 4.6], [-15, 4.2]] as const) {
    canTree(parts, [x, plasticCan(parts, x, -26, GRAVEL_Y, 0.7, 1.1, detail), -26], 'camellia', high, look);
  }
}
