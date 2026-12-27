// 3-4 的甲板：兩個半層與四條坡道的地面，和上面幾十年的痕跡：輪跡、轉進坡道的胎痕、機油、灌了黑膠的裂縫、補過的方塊、地漏。
// 車開得到的地方，地上的東西都不能高過 0.05 ft；關卡畫的白線在 0.02 ft。
import type { BufferGeometry, Mesh } from 'three';
import { createRng, type Rng } from '../core/rng';
import { DRAW_ORDER } from '../render/drawOrder';
import { blot, smear } from './alleyKit';
import { drain, tread } from './apartmentBasementFloor';
import { crack } from './cityGarageKit';
import { createDeckSurface } from './garageRooftopConcrete';
import { BETWEEN, DOWNSTAIRS, EAST, NORTH, PROFILE, RAMP_END, rampY, RISE, SOUTH, WEST } from './garageRooftopKit';
import { block, only, strip } from './partShapes';
import { PAINT_COLORS, paintArrow } from './paving';
import { assembleBuilding, createParts, resurface, type BuildingBlock, type BuildingOptions, type Parts } from './storefrontKit';

/** 樓板：x0、z0、x1、z1，北半層與南半層。坡道的地方是空的；樓梯間裡面有自己的地板，樓梯從那裡往下。 */
const DECKS = [
  { rect: [WEST, NORTH, 4.75, -RAMP_END], y: RISE },
  { rect: [23, NORTH, EAST, -RAMP_END], y: RISE },
  { rect: [4.75, -36, 23, -RAMP_END], y: RISE },
  { rect: [8, -39.6, 15, -36], y: RISE },
  ...[[WEST, -76], [-50, -6], [20, EAST]].flatMap(([x0 = 0, x1 = 0]) => [
    { rect: [x0, -RAMP_END, x1, 0], y: RISE },
    { rect: [x0, 0, x1, RAMP_END], y: 0 },
  ]),
  { rect: [WEST, RAMP_END, EAST, SOUTH], y: 0 },
] as const;

/** 樓板擋光的盒子。 */
export const SLABS: readonly BuildingBlock[] = DECKS.map(({ rect: [x0 = 0, z0 = 0, x1 = 0, z1 = 0], y }) => ({ x0, x1, back: z0, front: z1, base: y - 1, top: y - 0.05 }));

/** 兩個半層與四條坡道的地面，一個網格。 */
export function createDeck(): Mesh {
  const parts = createParts();
  parts.stone.push(
    ...DECKS.map(({ rect: [x0, z0, x1, z1], y }) => strip(x0, x1, [[z1, y], [z0, y]], 0xffffff)),
    ...BETWEEN.map(([x0, x1]) => strip(x0, x1, PROFILE, 0xffffff)),
    ...DOWNSTAIRS.map(([x0, x1]) => strip(x0, x1, PROFILE.map(([z, y]) => [z, -y] as const), 0xffffff)),
  );
  const deck = resurface(assembleBuilding('rooftopFloor', parts, { detail: 'low', lampsLit: false, blocks: [] }), 'stone', createDeckSurface()).children[0] as Mesh;
  deck.removeFromParent();
  deck.name = 'rooftopFloor';
  deck.renderOrder = DRAW_ORDER.paving;
  return deck;
}

// ── 地上的痕跡 ───────────────────────────────────────────────────────────

/** 貼在地上的一層離地多高。 */
const FILM = 0.045;

/** 地面在這裡多高。坡道兩邊多算 0.4 ft：貼著牆腳的灰有一點伸進牆裡，那一邊也要跟著坡道。 */
function deckY(x: number, z: number): number {
  const on = (ramps: readonly (readonly [number, number])[]): boolean => Math.abs(z) < RAMP_END && ramps.some(([x0, x1]) => x > x0 - 0.4 && x < x1 + 0.4);
  return on(BETWEEN) ? rampY(z) : on(DOWNSTAIRS) ? -rampY(z) : z < 0 ? RISE : 0;
}

/** 在平地上做好的，每一點抬到那裡的地面。 */
function drape(geometry: BufferGeometry): BufferGeometry {
  const at = geometry.getAttribute('position');
  for (let index = 0; index < at.count; index += 1) {
    at.setY(index, at.getY(index) + deckY(at.getX(index), at.getZ(index)));
  }
  return geometry;
}

/** 一台車轉彎的兩道胎痕：繞著 (x, z)、從 from 轉到 to（度；0 = 東、90 = 南）。 */
const turn = (x: number, z: number, radius: number, from: number, to: number, strength: number, steps: number): BufferGeometry[] =>
  [-2.4, 2.4].map((wheel) =>
    tread(
      Array.from({ length: steps + 1 }, (_, index) => {
        const angle = ((from + ((to - from) * index) / steps) * Math.PI) / 180;
        return [x + (radius + wheel) * Math.cos(angle), z + (radius + wheel) * Math.sin(angle)] as const;
      }),
      strength,
    ),
  );

/** 直直的兩道輪跡，沿著 x、經過每一個 z；坡道的折點上要有一點，才貼得住坡面。 */
const lane = (x: number, along: readonly number[], strength: number): BufferGeometry[] => [-2.4, 2.4].map((wheel) => tread(along.map((z) => [x + wheel, z] as const), strength));

type Path = readonly (readonly [x: number, z: number])[];

/** 灌過黑膠的裂縫：沿著 path 走，一路往兩旁歪。 */
function sealed(path: Path, wide: number, rng: Rng, low: boolean): BufferGeometry {
  const points = path.flatMap(([x, z], index) => {
    const [nextX, nextZ] = path[index + 1] ?? [x, z];
    const long = Math.hypot(nextX - x, nextZ - z);
    const bits = low ? 1 : Math.max(1, Math.round(long / 0.8));
    return Array.from({ length: bits }, (_, bit) => {
      const [share, off] = [bit / bits, bit === 0 ? 0 : (0.3 * (rng() - 0.5)) / long];
      return [x + (nextX - x) * share - (nextZ - z) * off, -(z + (nextZ - z) * share + (nextX - x) * off)] as const;
    });
  });
  return crack(points, 0.03, wide, 0x3a3732).rotateX(-Math.PI / 2);
}

const CRACKS: readonly (readonly [path: Path, wide: number])[] = [
  [[[-49.6, -35.2], [-47.1, -33.4], [-46.4, -31.3], [-43.4, -29.6], [-42.7, -27.2], [-39.9, -25.7], [-39.6, -23.4], [-37.6, -21.6]], 0.055],
  [[[8.2, -34], [10.5, -31.6], [13.2, -31], [15.4, -28.1], [18.9, -27.4], [21.3, -24.6], [25.6, -23.9]], 0.06],
  [[[30.6, 20.4], [27.4, 22.8], [24.9, 22.6], [21.8, 25.9], [17.6, 26.8], [15.2, 29.7], [11.6, 30.4], [9.9, 33.2]], 0.06],
  [[[-9.5, 34.6], [-12.2, 31.6], [-15.8, 31.1], [-18.3, 27.7], [-22.4, 27.3], [-24.2, 24], [-28.7, 22.9], [-30.8, 20.2]], 0.055],
  [[[-20.4, -35], [-18.6, -33.4], [-17.4, -31.2], [-14.6, -29.8], [-13.9, -27.5], [-11.4, -26.4], [-10.6, -24]], 0.05],
  [[[15.4, -28.1], [14.9, -25.2], [16.3, -22.5]], 0.04],
  [[[-70, -34.8], [-67.6, -31.2], [-68.4, -28.8], [-66, -25.7], [-65.8, -22]], 0.055],
  [[[-22.4, 27.3], [-23.4, 30.4], [-22.6, 33.3]], 0.04],
  [[[-44.3, 33.7], [-47.6, 31.4], [-49.4, 27.6], [-53.2, 26.2], [-55.9, 22.6]], 0.055],
];
/** 補過的方塊：[x0, x1, z0, z1, 顏色]；不能碰到白線。 */
const PATCHES = [[-29.6, -25.4, -32.4, -29.2, 0x6e6c67], [2.6, 5.4, -31.6, -27.2, 0x74716a], [-39.4, -35, 28.6, 32.2, 0x74726c], [19.4, 23.6, 30.4, 33.4, 0x93918a]] as const;
/** 坡道兩側的牆腳，灰土積成一條的地方；開得上去的兩條在前面。 */
const RAMP_EDGES_X = [-61.8, -50.9, -5.8, 5.8, -75.1, -64.2, 8.2, 19.8] as const;
/** 地漏：在每個半層最低的地方；周圍總有一圈水漬。 */
const DRAINS = [[-22.6, -20.4], [27.6, -33], [-63, 20.6], [-20.2, 33.4], [30.6, 31.8]] as const;
/** 機油：[x, z, 半徑, 濃淡]。 */
const OIL = [
  [0.4, -47.6, 0.8, 0.5], [-0.5, -50.1, 0.4, 0.55], [-8.2, -35.2, 0.6, 0.42], [-25.8, -34, 0.9, 0.45], [28.2, -34.6, 0.7, 0.5], [-41.8, -21.2, 0.5, 0.45], [-3.1, -23.6, 0.5, 0.42], [9.6, -23.4, 0.9, 0.36], [-52, -25.5, 0.7, 0.36],
  [-68.4, 33.4, 0.8, 0.45], [-29.4, 19.8, 0.6, 0.5], [-10.6, 20.4, 0.9, 0.45], [1.2, 33.2, 0.7, 0.5], [-34.6, 33.8, 0.5, 0.45], [12.6, 23.4, 0.6, 0.4], [-45.3, 20.3, 0.7, 0.42], [16.6, 34.4, 0.6, 0.42],
] as const;

export function deckMarks(parts: Parts, { detail }: BuildingOptions): void {
  const low = detail === 'low';
  const rng = createRng(0x34d);
  const steps = low ? 6 : 12;
  parts.stains.push(
    ...[
      // 走道上每天壓過的兩道輪跡、矮牆腳下掃不到的灰。
      ...[-27, 27].flatMap((z) => [-2.5, 2.5].map((wheel) => smear([WEST + 3, EAST - 2], [z + wheel - 1, z + wheel + 1], FILM, 0.13, 0.9))),
      smear([WEST, EAST], [NORTH, NORTH + 2.4], FILM, 0.4, 1.2),
      smear([WEST, EAST], [SOUTH - 2.4, SOUTH], FILM, 0.4, 1.2),
      // 四條坡道的進出：右轉進、右轉出；直直停進空車位的。
      ...turn(-15, -12, 15, -90, 0, 0.34, steps),
      ...turn(-41, -12, 15, -180, -90, 0.3, steps),
      ...turn(-41, 12, 15, 180, 90, 0.34, steps),
      ...turn(-15, 12, 15, 0, 90, 0.3, steps),
      ...turn(-1, 12, 15, 0, 90, 0.32, steps),
      ...turn(-55, 12, 15, 180, 90, 0.32, steps),
      ...lane(0, [-50, -38, -26, -18.4], 0.24),
      ...[...BETWEEN, ...DOWNSTAIRS].flatMap(([x0, x1]) => lane((x0 + x1) / 2, [-17.8, -10, 0, 10, 17.8], 0.32)),
      ...RAMP_EDGES_X.slice(0, low ? 4 : 8).map((x) => tread([-17.9, -10, 10, 17.9].map((z) => [x, z] as const), 0.6)),
      ...(low ? [] : [...turn(-22, -40, 12, -180, -262, 0.3, 9), ...turn(-43, -39.4, 12.6, -180, -258, 0.26, 9), ...turn(20, -40.5, 11, 0, 84, 0.26, 9), ...turn(-46.5, 40, 12, 180, 262, 0.3, 9), ...turn(-12, 40.4, 12.4, 180, 264, 0.26, 9), ...turn(13, 40, 12, 0, -80, 0.24, 9)]),
      ...OIL.slice(0, low ? 3 : 17).map(([x, z, radius, strength]) => blot(x, z, radius, FILM, strength, rng)),
      ...DRAINS.slice(0, low ? 1 : 5).map(([x, z]) => blot(x, z, 2.6, FILM, 0.42, rng)),
    ].map(drape),
  );
  const flat = (x0: number, x1: number, z0: number, z1: number, color: number): BufferGeometry => drape(only(block(x0, x1, -0.1, 0.025, z0, z1, color), 'up'));
  for (const [x0, x1, z0, z1, color] of PATCHES) {
    parts.stone.push(flat(x0, x1, z0, z1, color));
    // 鋸開的邊灌著黑膠。
    const [saw, tar] = [0.07, 0x2b2a27];
    parts.matte.push(flat(x0 - saw, x1 + saw, z0 - saw, z0, tar), flat(x0 - saw, x1 + saw, z1, z1 + saw, tar), flat(x0 - saw, x0, z0, z1, tar), flat(x1, x1 + saw, z0, z1, tar));
  }
  parts.matte.push(
    ...[
      ...DRAINS.flatMap(([x, z]) => drain(x, z)),
      ...CRACKS.slice(0, low ? 4 : 9).map(([path, wide]) => sealed(path, wide, rng, low)),
      // 西邊的坡道往樓下開（往北），東邊的從樓下上來（往南）。
      ...DOWNSTAIRS.map(([x0, x1]) => paintArrow({ kind: 'arrow', x: (x0 + x1) / 2, z: 0, headingDeg: x0 < 0 ? 0 : 180 }, PAINT_COLORS.white)),
    ].map(drape),
    // 坡道兩頭的伸縮縫：兩條角鐵夾著黑膠。
    ...[...BETWEEN, ...DOWNSTAIRS].flatMap(([x0, x1], index) =>
      [-RAMP_END, RAMP_END].map((z) => {
        const y = index < 2 ? rampY(z) : -rampY(z);
        return only(block(x0, x1, y - 0.1, y + 0.03, z - 0.06, z + 0.06, 0x151514), 'up');
      }),
    ),
  );
  parts.metal.push(
    ...[...BETWEEN, ...DOWNSTAIRS].flatMap(([x0, x1], index) =>
      [-RAMP_END, RAMP_END].flatMap((z) => {
        const y = index < 2 ? rampY(z) : -rampY(z);
        return [-0.13, 0.13].map((dz) => only(block(x0, x1, y - 0.1, y + 0.03, z + dz - 0.06, z + dz + 0.06, 0x7b766c), 'up'));
      }),
    ),
  );
}
