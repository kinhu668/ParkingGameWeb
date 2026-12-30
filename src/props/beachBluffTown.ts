// 4-3 崖頂上的那一排房子：哪一種、多大、什麼顏色、站在哪裡；房子之間的棕櫚與樹籬、後面的街、電線桿與電線。
// 房子的做法在 beachVillas.ts。座標是關卡的英尺，崖頂的高度是 PLATEAU。
import { BufferAttribute, Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import type { BeachParts } from './beachKit';
import { PLATEAU, type Cliff } from './beachBluffTerrain';
import { palm, palmTrunk } from './beachPlants';
import { createVilla } from './beachVilla';
import { cottage, midcentury, modern, seventies, shingled, simple, spanish, type Design, type Plan } from './beachVillas';
import { shrub } from './foliage';
import { bar, block, only, polygons, shade } from './partShapes';
import { pinInsulator, transformerCan } from './poleParts';
import { spread, type Spot } from './plazaStores';
import { addParts, tube } from './storefrontKit';
import { wire } from './wires';

interface Home extends Plan {
  readonly design: Design;
  /** 出場時、從停車場看得最清楚的：窗框與木板做細一點。其他的在 low 裡只有外形。 */
  readonly near?: true;
  /** 正面的中點，與正面朝哪裡（0 = 朝南，正的往東轉）。 */
  readonly at: Spot;
  readonly turn: number;
}

const [CEDAR, REDWOOD, BRONZE, WHITE] = [0xa0744f, 0x7d5a44, 0x3b3733, 0xe6e0d2];
const [SLATE, CHAR, CLAY, WEATHERED] = [[0x5d6063, 0x6d7072], [0x46464a, 0x55555a], [0x9c5a3b, 0xb4704b], [0x7a6f62, 0x8b8073]] as const;

/** 崖邊的一排：西邊山壁上的（出場時正對著），與停車場後面的。 */
const HOMES: readonly Home[] = [
  { design: modern, near: true, at: [-191, -73], turn: 0.12, wide: 41, body: 0xe2dccf, trim: BRONZE, accent: CEDAR, tiles: SLATE },
  { design: spanish, near: true, at: [-163, -132], turn: 1.45, wide: 36, body: 0xe6ddca, trim: 0x57402f, accent: 0x9b8f7d, tiles: CLAY },
  { design: seventies, near: true, at: [-163, -190], turn: 1.62, wide: 37, body: REDWOOD, trim: 0x4b3a2d, accent: 0x8e7257, tiles: [0x5f6a66, 0x6c756f] },
  { design: cottage, floors: 2, at: [-249, -66], turn: 0.1, wide: 29, body: 0x9fb4b8, trim: WHITE, accent: 0x93573f, tiles: WEATHERED },
  { design: shingled, floors: 2, at: [-309, -58], turn: 0.08, wide: 30, body: 0x8f8677, trim: WHITE, accent: 0x8d5a45, tiles: CHAR },
  { design: shingled, near: true, at: [-2, -93], turn: -0.06, wide: 31, body: 0x857d70, trim: WHITE, accent: 0x94523c, tiles: SLATE },
  { design: seventies, near: true, at: [49, -92], turn: 0, wide: 35, body: 0x8a6448, trim: 0x46382d, accent: 0xb09a7c, tiles: [0x6a6258, 0x77706a] },
  { design: spanish, floors: 2, at: [97, -91], turn: 0.04, wide: 34, body: 0xdcc7a2, trim: 0x4f3a2b, accent: 0x9b8f7d, tiles: CLAY },
  { design: cottage, floors: 2, at: [139, -88], turn: 0.05, wide: 27, body: 0xc9c79f, trim: WHITE, accent: 0x9a5c44, tiles: SLATE },
  { design: modern, floors: 2, at: [189, -76], turn: 0.16, wide: 39, body: 0xcfc6b4, trim: 0x2f2d2b, accent: 0x8d8a84, tiles: SLATE },
  { design: midcentury, floors: 1, at: [245, -62], turn: 0.18, wide: 44, body: 0x6f8a86, trim: 0xd9d0bd, accent: 0xa08d76, tiles: WEATHERED },
];

/** 後面幾排：沿著崖頂的街；頭一棟連院子都要離街谷的崖邊夠遠。 */
const ROWS: readonly { readonly from: Spot; readonly to: Spot; readonly count: number }[] = [
  { from: [6, -188], to: [560, -176], count: 9 },
  { from: [8, -268], to: [560, -262], count: 8 },
  { from: [-650, -40], to: [-372, -56], count: 5 },
  { from: [-720, -172], to: [-190, -240], count: 9 },
  { from: [-640, -290], to: [-190, -330], count: 7 },
];
const PASTEL = [0xddd5c4, 0xc9b79a, 0xa9b6b2, 0xd2c3a8, 0xb7a58c, 0x97a39c, 0xe0d8c8] as const;

/** 崖頂的街：中線的兩端。 */
const STREETS: readonly (readonly [Spot, Spot])[] = [[[-28, -153], [640, -146]], [[-760, -128], [-222, -148]], [[-222, -148], [-216, -420]]];
/** 電線桿：西邊一路過街到停車場後面的巷子。 */
export const POLES: readonly Spot[] = [[-420, -104], [-330, -108], [-228, -112], [-160, -103], [-38, -128], [73, -131], [165, -129], [262, -124], [372, -120]];

/** 房子之間的棕櫚（x、z、多高），與前幾棵近的。 */
const PALMS: readonly (readonly [number, number, number])[] = [[-160, -78, 27], [-219, -72, 31], [-226, -80, 24], [-181, -160, 30], [-276, -70, 28], [-29, -100, 26], [24, -90, 33], [72, -94, 29], [78, -99, 24], [118, -92, 31], [164, -86, 27], [217, -80, 32], [-172, -212, 28], [300, -70, 30]];
const NEAR_PALMS = [0, 5, 6, 7];
/** 兩家之間的樹籬。 */
const HEDGES: readonly (readonly [Spot, Spot])[] = [[[-216, -76], [-214, -104]], [[-167, -101], [-172, -112]], [[-168, -152], [-198, -158]], [[-268, -66], [-267, -94]], [[26, -96], [27, -122]], [[72, -98], [73, -122]], [[121, -96], [121, -120]], [[163, -90], [161, -118]], [[215, -84], [210, -110]]];

export interface Town {
  /** 看得進去的窗玻璃（windowGlass.ts）。 */
  readonly panes: BufferGeometry[];
  /** 房子的草皮，跟山壁同一種材質。 */
  readonly land: BufferGeometry[];
}

export function bluffTown(parts: BeachParts, cliff: Cliff, { panes, land }: Town, detail: VehicleDetail, lampsLit: boolean): void {
  const rng = createRng(0x70c4);
  const high = detail === 'high';
  const build = ({ design, near, at: [x, z], turn, ...plan }: Home, seed: number): void => {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const footing = (lx: number, lz: number): number => cliff.heightAt(x + (lx - plan.wide / 2) * cos + lz * sin, z - (lx - plan.wide / 2) * sin + lz * cos) - PLATEAU;
    const villa = createVilla(near ? detail : 'low', lampsLit, seed, footing);
    (high || near ? design : simple)(villa, plan);
    const move = (piece: BufferGeometry): BufferGeometry => piece.translate(-plan.wide / 2, 0, 0).rotateY(turn).translate(x, PLATEAU, z);
    const { stucco, brick, stone, gravel, trim, metal, matte, glass, stains, wood, pane } = villa.parts;
    addParts<'stucco' | 'brick' | 'stone' | 'gravel' | 'trim' | 'metal' | 'matte' | 'glass' | 'stains' | 'wood'>(parts, { stucco, brick, stone, gravel, trim, metal, matte, glass, stains, wood }, move);
    panes.push(...pane.map(move));
    // 草皮從正面的牆往後，不會伸到崖外；前面是露台。
    const [back, wide] = [27, plan.wide + 12];
    land.push(lawn([x - back * sin, z - back * cos], [wide, 2 * back - 2], turn));
  };
  HOMES.forEach((home, index) => build(home, 0x300 + index));
  ROWS.forEach(({ from, to, count }, row) => {
    for (const [index, t] of spread(0, 1, (high ? count : Math.ceil(count * 0.6)) - 1).entries()) {
      const pick = <T,>(list: readonly T[]): T => list[Math.floor(rng() * list.length)] as T;
      const at: Spot = [from[0] + (to[0] - from[0]) * t + 9 * (rng() - 0.5), from[1] + (to[1] - from[1]) * t + 7 * (rng() - 0.5)];
      build({ design: simple, at, turn: 0.1 * (rng() - 0.5), wide: 30 + 14 * rng(), body: pick(PASTEL), trim: 0xd9d2c4, accent: CEDAR, tiles: pick([SLATE, CHAR, CLAY, WEATHERED]) }, 0x500 + row * 20 + index);
    }
  });

  for (const [[ax, az], [bx, bz]] of STREETS) {
    const [dx, dz] = [bx - ax, bz - az];
    const long = Math.hypot(dx, dz);
    const strip = (half: number, y: number, color: number): BufferGeometry => {
      const [sx, sz] = [(-dz / long) * half, (dx / long) * half];
      const corners = [[ax + sx, az + sz], [bx + sx, bz + sz], [bx - sx, bz - sz], [ax - sx, az - sz]].map(([x = 0, z = 0]) => new Vector3(x, PLATEAU + y, z));
      return polygons([corners], color);
    };
    parts.stone.push(strip(16, 0.3, 0xb3aea2));
    parts.gravel.push(strip(11, 0.6, 0x6a6966));
  }

  PALMS.forEach(([x, z, height], index) => {
    const fine = high && NEAR_PALMS.includes(index) ? 'high' : 'low';
    const plan = { x, y: PLATEAU, z, height, lean: [2.6 * (rng() - 0.4), 2 * (rng() - 0.5)], skirt: rng() < 0.6 ? 2 + 4 * rng() : 0 } as const;
    parts.trim.push(palmTrunk(fine).applyMatrix4(palm(parts.plants, plan, fine, 0x900 + index)));
  });
  for (const [[ax, az], [bx, bz]] of HEDGES) {
    for (const t of spread(0, 1, Math.round(Math.hypot(bx - ax, bz - az) / (high ? 4.2 : 6.5)))) {
      const size = 2.2 + 1.3 * rng();
      parts.leaves.push(shrub(1, 0, 0, 0, shade(0x5f7a3c, 0.8 + 0.4 * rng()), 'low', Math.floor(rng() * 9000)).scale(size, size * 1.25, size).translate(ax + (bx - ax) * t, PLATEAU + size * 0.9, az + (bz - az) * t));
    }
  }

  POLES.forEach((spot, index) => powerPole(parts, cliff, spot, index, detail));
  // 三條高壓線在橫擔上，下面兩條粗的是低壓與電話線。
  for (const [index, to] of POLES.slice(1).entries()) {
    const from = POLES[index] ?? to;
    const [reach, turn] = [Math.hypot(to[0] - from[0], to[1] - from[1]), Math.atan2(to[1] - from[1], to[0] - from[0])];
    const across: Spot = [-Math.sin(turn), Math.cos(turn)];
    for (const [side, up, radius, sag] of [[-3.6, 34.7, 0.035, 0.018], [0.9, 34.7, 0.035, 0.02], [3.6, 34.7, 0.035, 0.017], [0.5, 27, 0.05, 0.024], [0.5, 23.5, 0.08, 0.028]] as const) {
      const end = ([x, z]: Spot): Vector3 => new Vector3(x + across[0] * side, PLATEAU + up, z + across[1] * side);
      parts.wires.push(wire(end(from), end(to), radius, sag * reach, 'low'));
    }
  }
}

/** 房子四周的草皮：比崖頂高一點點的一片，顏色綠一點。 */
function lawn([x, z]: Spot, [wide, deep]: Spot, turn: number): BufferGeometry {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const corner = (lx: number, lz: number): Vector3 => new Vector3(x + lx * cos + lz * sin, PLATEAU + 0.15, z - lx * sin + lz * cos);
  const corners = [corner(-wide / 2, deep / 2), corner(wide / 2, deep / 2), corner(wide / 2, -deep / 2), corner(-wide / 2, -deep / 2)];
  const patch = polygons([corners], 0x64723a);
  const uv = patch.getAttribute('uv');
  corners.forEach((point, index) => uv.setXY(index, point.x, point.z));
  return patch.setAttribute('bare', new BufferAttribute(new Float32Array([0, 1, 0, 1, 0, 1, 0, 1]), 2));
}

/** 木頭的電線桿：橫擔、三個礙子；隔一根掛一個變壓器。橫擔跟電線垂直。桿頂都一樣高，站在坡上的那一根往下長到土裡。 */
function powerPole(parts: BeachParts, cliff: Cliff, [x, z]: Spot, index: number, detail: VehicleDetail): void {
  const high = detail === 'high';
  const [before, after] = [POLES[index - 1] ?? [x, z], POLES[index + 1] ?? [x, z]];
  const turn = -Math.atan2(after[1] - before[1], after[0] - before[0]) + Math.PI / 2;
  const wood = 0x5d4c3d;
  const foot = cliff.heightAt(x, z) - PLATEAU - 1.5;
  const place = (piece: BufferGeometry): BufferGeometry => piece.rotateY(turn).translate(x, PLATEAU, z);
  parts.trim.push(...[
    tube(0.36, 0.55, 35.6 - foot, 0, foot, 0, wood, high ? 9 : 6),
    block(-4.2, 4.2, 33.6, 33.95, 0.36, 0.72, shade(wood, 1.1)),
    ...[-1, 1].map((side) => only(bar([0, 31.6, 0.4], [side * 2.4, 33.6, 0.5], 0.12, 0x8c908c), 'left', 'right', 'up', 'down')),
    ...[-3.6, 0.9, 3.6].map((side) => pinInsulator(side, 33.95, 0.54, detail)),
  ].map(place));
  if (index % 2 === 1) {
    parts.metal.push(...transformerCan(0, 28.4, 1.15, 'low').map(place));
  }
}
