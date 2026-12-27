// 3-1 的地：入口的平地、坡道、停車的那半層、往樓上的坡道；兩道截水溝、輪擋、開進開出磨出來的輪跡、轉彎的胎痕、機油。
// 車開得到的地方，地上的東西不能高過 0.05 ft；場地畫的白線在 0.02 ft，這裡的都疊在它上面。
import type { BufferGeometry, Mesh } from 'three';
import { createRng } from '../core/rng';
import { DRAW_ORDER } from '../render/drawOrder';
import type { VehicleDetail } from '../render/quality';
import { blot, film, type AlleyParts } from './alleyKit';
import { crack } from './cityGarageKit';
import { block, only, shade, strip } from './partShapes';
import { SLAB_LIFT_FT } from './paving';
import { createBroomed } from './publicGarageConcrete';
import { DOOR, FRONT, groundAt, NICHE, onGround, RAMP, RISE, UP_FOOT, UP_TOP } from './publicGarageKit';
import { assembleBuilding, createParts } from './storefrontKit';

/** 地板：入口的平地與旁邊凹進去的一格、坡道、停車的那半層、往樓上的坡道看得到的一段。 */
const FLOORS: readonly (readonly [x0: number, x1: number, points: readonly (readonly [number, number])[]])[] = [
  [-DOOR, DOOR, [[FRONT, SLAB_LIFT_FT], [45.7, SLAB_LIFT_FT]]],
  [NICHE.x0, NICHE.x1, [[NICHE.front, SLAB_LIFT_FT], [NICHE.back, SLAB_LIFT_FT]]],
  [-DOOR, DOOR, RAMP],
  [-31, 31, [[0, RISE], [-67, RISE]]],
  [-33, -31, [[UP_FOOT, RISE], [-67, RISE]]],
  [-59, -33, [UP_TOP, [UP_FOOT, RISE], [-67, RISE]]],
];

export function createFloor(detail: VehicleDetail): Mesh {
  const parts = createParts();
  parts.stone.push(...FLOORS.map(([x0, x1, points]) => strip(x0, x1, points, 0xffffff)));
  const floor = assembleBuilding('publicGarageFloor', parts, { detail: 'low', lampsLit: false, blocks: [] }).children[0] as Mesh;
  floor.material = createBroomed(detail);
  floor.removeFromParent();
  floor.name = 'publicGarageFloor';
  floor.renderOrder = DRAW_ORDER.paving;
  return floor;
}

// ── 髒 ───────────────────────────────────────────────────────────────────

const FILM_Y = 0.042;
type Spot = readonly [x: number, z: number];

/** 順著 path 的一條帶子：中間 half 寬是 strength，再往外 soft 淡掉；fade 是沿路的濃淡（0–1）。跟著坡道走。 */
function trail(path: readonly Spot[], half: number, soft: number, strength: number, fade: (t: number) => number): BufferGeometry {
  const points = path.flatMap(([x, z], index) => {
    const [[ax, az], [bx, bz]] = [path[index - 1] ?? [x, z], path[index + 1] ?? [x, z]];
    const long = Math.hypot(bx - ax, bz - az);
    const [outX, outZ] = [(bz - az) / long, (ax - bx) / long];
    const dark = strength * fade(index / (path.length - 1));
    return [-half - soft, -half, half, half + soft].map((out) => {
      const [px, pz] = [x + outX * out, z + outZ * out];
      return [px, groundAt(pz) + FILM_Y, pz, Math.abs(out) > half ? 0 : dark] as const;
    });
  });
  const cells = path.slice(1).flatMap((_, row) => [0, 1, 2].map((column) => row * 4 + column));
  return film(points, [0, 1, 0], cells.flatMap((at) => [at, at + 4, at + 5, at, at + 5, at + 1]));
}

/** 直直的一段路，坡度變的地方要有點。 */
const straight = (x: number, z0: number, z1: number): Spot[] => [z0, ...RAMP.map(([z]) => z).filter((z) => z < Math.max(z0, z1) && z > Math.min(z0, z1)).sort((a, b) => (z1 > z0 ? a - b : b - a)), z1].map((z) => [x, z]);
/** 頭尾淡掉。 */
const hump = (t: number): number => Math.sin(Math.PI * t);
/** 只有頭尾的一小段淡掉。 */
const steady = (t: number): number => Math.min(1, 9 * t, 9 * (1 - t));

/** 車輪離車子中心線多遠。 */
const WHEEL = 2.35;

/** 從走道轉進車格的兩道後輪：從車道 x 往北開，轉 90 度進 side 那一邊、中心在 z 的車格。 */
function turnIn(side: 1 | -1, x: number, z: number, radius: number, strength: number, steps: number): BufferGeometry[] {
  return [-WHEEL, WHEEL].map((wheel) => {
    const reach = radius + wheel;
    const path = Array.from({ length: steps + 1 }, (_, index): Spot => {
      const angle = (Math.PI / 2) * (index / steps);
      return [x + side * (radius - reach * Math.cos(angle)), z + radius - reach * Math.sin(angle)];
    });
    return trail(path, 0.2, 0.1, strength, hump);
  });
}

/** 牆腳掃不到的灰：從牆往外 wide 淡掉。outward 是牆的外側往哪邊。 */
function dust(from: Spot, to: Spot, outward: Spot, wide: number, strength: number, cell: number, rng: () => number): BufferGeometry {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const cells = Math.ceil(long / cell);
  const points = Array.from({ length: cells + 1 }, (_, index) => {
    const t = index / cells;
    const [x, z] = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
    const reach = wide * (0.55 + 0.75 * rng());
    return ([[0, strength * (0.7 + 0.5 * rng())], [reach, 0]] as const).map(([out, dark]) => {
      const [px, pz] = [x + outward[0] * out, z + outward[1] * out];
      return [px, groundAt(pz) + FILM_Y, pz, dark] as const;
    });
  }).flat();
  // 朝上的那一面要看牆在哪一邊決定三角形的順序。
  const turns = (to[0] - from[0]) * outward[1] - (to[1] - from[1]) * outward[0] > 0;
  return film(points, [0, 1, 0], Array.from({ length: cells }, (_, cell) => 2 * cell).flatMap((at) => (turns ? [at, at + 1, at + 3, at, at + 3, at + 2] : [at, at + 3, at + 1, at, at + 2, at + 3])));
}

/** 橫過車道的截水溝：角鋼的框、一節 2 ft 的鑄鐵格柵，跟地面一樣平。 */
function trench(z: number, low: boolean): BufferGeometry[] {
  const [half, steel, iron] = [0.5, 0x6d6a62, 0x3f3e3a];
  const plate = (x0: number, x1: number, z0: number, z1: number, up: number, color: number): BufferGeometry => only(block(x0, x1, 0, up, z + z0, z + z1, color), 'up');
  const pieces = [plate(0.02 - DOOR, DOOR - 0.02, -half - 0.09, half + 0.09, 0.025, steel)];
  for (let x = -DOOR; x < DOOR; x += 2) {
    pieces.push(plate(x + 0.03, x + 1.97, -half, half, 0.036, shade(iron, x % 4 === 1 ? 1.12 : 1)));
    // 格柵的洞：兩排，順著車走的方向。
    for (let slot = 0; slot < (low ? 0 : 7); slot += 1) {
      const at = x + 0.2 + slot * 0.25;
      pieces.push(plate(at, at + 0.12, -0.42, -0.05, 0.047, 0x070707), plate(at, at + 0.12, 0.05, 0.42, 0.047, 0x070707));
    }
    if (low) {
      pieces.push(plate(x + 0.15, x + 1.85, -0.4, 0.4, 0.047, 0x1b1a18));
    }
  }
  return pieces;
}

/** 樓板、坡道跟房間那幾道牆之間的伸縮縫：貼著牆腳一條黑的橡膠止水條。 */
function seals(): BufferGeometry[] {
  const wide = 0.22;
  const strips = [
    ...[-DOOR, DOOR - wide].flatMap((x) => RAMP.slice(1).map(([z], index) => [x, x + wide, z, RAMP[index]?.[0] ?? z])),
    ...[[-31, -DOOR], [DOOR, 31]].map(([x0 = 0, x1 = 0]) => [x0, x1, -wide, 0]),
  ];
  return strips.map(([x0 = 0, x1 = 0, z0 = 0, z1 = 0]) => onGround(only(block(x0, x1, 0, 0.034, z0, z1, 0x191a1a), 'up')));
}

/** 東邊靠外牆的車格有輪擋（預鑄水泥塊）：各在哪些 z。空著的那一格、通道、最北邊的空地旁邊不放：車開得到的地方不能有 0.05 ft 高的東西。 */
const STOPS = [-21.5, -30.5, -39.5, -48.5] as const;

export function floorMarks(parts: AlleyParts, detail: VehicleDetail): void {
  const low = detail === 'low';
  const rng = createRng(0x3101);
  const steps = low ? 8 : 14;
  const cell = low ? 9 : 3.4;
  parts.matte.push(...trench(46.7, low), ...trench(87.3, low), ...seals());
  parts.stains.push(
    // 進出兩條車道的輪跡：天天壓，比旁邊暗；下坡在出口的閘桿前面、上坡在坡頂最黑。
    ...[7.5, -7.5].flatMap((lane) => [-WHEEL, WHEEL].map((wheel) => trail(straight(lane + wheel, lane > 0 ? 90 : -6, lane > 0 ? -7 : 89.9), 0.42, 0.5, 0.2, steady))),
    ...[7.5, -7.5].flatMap((lane) =>
      [-WHEEL, WHEEL].flatMap((wheel, index) => [
        trail(straight(lane + wheel + 0.12 * (rng() - 0.5), 47.6 - index, 38), 0.24, 0.12, 0.34, hump),
        trail(straight(lane + wheel + 0.16 * (rng() - 0.5), lane > 0 ? 14 - index : 60, lane > 0 ? -5 : 47), 0.22, 0.12, 0.36, hump),
      ]),
    ),
    // 坡頂轉進兩邊車格的胎痕。
    ...(
      [[-1, 7.4, -14.5, 16.4, 0.4], [-1, 6.2, -5.5, 14.6, 0.3], [1, 1.5, -21.5, 13.6, 0.36], [-1, 5.6, -23.5, 15.6, 0.34], [1, 2.4, -39.5, 12.8, 0.32], [-1, 7, -32.5, 17.6, 0.26], [1, 0.6, -57.5, 15.2, 0.3], [1, 3, -30.5, 13, 0.24], [-1, 8.4, -14.5, 14.8, 0.24]] as const
    )
      .slice(0, low ? 4 : 9)
      .flatMap(([side, x, z, radius, strength]) => turnIn(side, x, z, radius, strength, steps)),
    // 機油：空的那一格引擎停過的地方、在取票機與閘桿前面怠速滴的一串、走道上零星的幾滴。
    ...(
      [[-27.2, -14.2, 1.1, 0.62], [-26.1, -15.4, 0.42, 0.66], [-25.6, -13.6, 0.2, 0.7], [-24.2, -14.8, 0.3, 0.4], [7.3, 57.2, 0.75, 0.5], [7.8, 59.4, 0.3, 0.6], [7.1, 62.6, 0.42, 0.5], [7.6, 66.1, 0.24, 0.55], [7.2, 71.4, 0.34, 0.42], [7.9, 78.6, 0.22, 0.5], [-7.4, 49.4, 0.7, 0.5], [-7.9, 52, 0.26, 0.6], [-7.2, 44.6, 0.3, 0.42], [2.8, -30.4, 0.36, 0.44], [-4.6, -44.2, 0.55, 0.4], [5.6, -57.8, 0.42, 0.42], [-9.4, -52.6, 0.24, 0.5], [16.2, -4.4, 0.4, 0.3]] as const
    )
      .slice(0, low ? 3 : 18)
      .map(([x, z, radius, strength]) => onGround(blot(x, z, radius, FILM_Y, strength, rng))),
    // 牆腳。
    dust([-DOOR, 88.4], [-DOOR, 45.7], [1, 0], 1.1, 0.42, cell, rng),
    dust([-DOOR, 45.7], [-DOOR, 0], [1, 0], 0.9, 0.34, cell, rng),
    dust([DOOR, 88.4], [DOOR, 45.7], [-1, 0], 1.1, 0.42, cell, rng),
    dust([DOOR, 45.7], [DOOR, 0], [-1, 0], 0.9, 0.34, cell, rng),
    dust([-2, 84], [-2, 48], [-1, 0], 0.8, 0.4, cell, rng),
    dust([2, 84], [2, 48], [1, 0], 0.8, 0.4, cell, rng),
    dust([-59, -67], [31, -67], [0, 1], 1.8, 0.5, cell, rng),
    dust([31, 0], [31, -67], [-1, 0], 1.6, 0.44, cell, rng),
    dust([-31, 0], [-31, -37], [1, 0], 1.6, 0.44, cell, rng),
    dust([-31, -37], [-DOOR, -37], [0, 1], 1.3, 0.42, cell, rng),
    dust([-31, 0], [-DOOR, 0], [0, -1], 1.3, 0.42, cell, rng),
    dust([DOOR, 0], [31, 0], [0, -1], 1.3, 0.34, cell, rng),
    dust([-31, UP_FOOT], [-DOOR, UP_FOOT], [0, -1], 1.3, 0.42, cell, rng),
  );
  if (!low) {
    // 停車那半層的兩道乾縮裂縫。
    parts.matte.push(
      ...(
        [
          [[-12.4, 40.6], [-9.8, 41.4], [-7.4, 41], [-4.6, 42.3], [-1.4, 42.1], [1.2, 43.4], [4.8, 43.2], [8.6, 44.6]],
          [[13.6, 62.4], [11.2, 61.1], [9.7, 58.6], [9.9, 55.8], [8.4, 53.2]],
        ] as const
      ).map((line) => crack(line, RISE + 0.047, 0.03, 0x34322e).rotateX(-Math.PI / 2)),
    );
  }
  parts.matte.push(
    ...STOPS.map((z) =>
      only(block(0, 0.5, 0, 0.42, -3, 3, shade(0xa19d92, 0.9 + 0.2 * rng())), 'left', 'up', 'front', 'back')
        .rotateY(0.04 * (rng() - 0.5))
        .translate(28.3 + 0.25 * rng(), RISE, z),
    ),
  );
}
