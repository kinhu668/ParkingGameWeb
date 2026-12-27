// 3-4 頂樓的牆：外圈的矮牆、兩個半層中間的牆、坡道兩側的牆。現場灌的水泥（garageRooftopConcrete.ts），上面一圈壓頂，
// 底下是幾十年的水痕、裂縫與鏽水；坡道口的牆頭漆著黃漆，是每台車轉彎時最容易碰到的地方。
// 牆面就是關卡的碰撞盒：車開得到的地方，6 ft 以下凸出來的都不能超過 0.05 ft。
import { Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { flakes, scratches } from './apartmentBasementWalls';
import { tinge } from './backyardHouses';
import { crack, grime, runs, smudge, YELLOW } from './cityGarageKit';
import { EAST, HEAD, HIGH, NORTH, onWall, PARAPET, PROFILE, RAMP_END, rampY, RISE, SOUTH, WEST, type Side } from './garageRooftopKit';
import { block, only, polygons, shade } from './partShapes';
import { panel, type BuildingBlock, type BuildingOptions, type Parts } from './storefrontKit';

const CONCRETE = 0x98958c;
const COPING = 0x9f9b90;
/** 壓頂比牆凸出多少、多厚、上緣斜切多寬。 */
const [LIP, CAP, CUT] = [0.045, 0.25, 0.09];
/** stains 的底色是暗褐；頂點顏色調高就變成鏽水。 */
const RUST = [7.5, 2.7, 1] as const;

/** 外圈的矮牆、兩個半層中間的牆、坡道旁邊的牆（北半層那一段）。 */
export const WALLS: readonly BuildingBlock[] = [
  // 北邊的矮牆底下是樓下那一層的開口，從坡道口看得到外面的街。
  { x0: WEST - 1.5, x1: EAST + 1.5, back: NORTH - 1.5, front: NORTH, base: 2.6, top: HIGH },
  { x0: WEST - 1.5, x1: EAST + 1.5, back: SOUTH, front: SOUTH + 1.5, base: -5, top: PARAPET },
  ...[[WEST - 1.5, WEST], [EAST, EAST + 1.5]].flatMap(([x0 = 0, x1 = 0]) => [
    { x0, x1, back: NORTH, front: 0, base: 0, top: HIGH },
    { x0, x1, back: 0, front: SOUTH, base: -5, top: PARAPET },
  ]),
  ...[[WEST, -76], [-50, -6], [20, EAST]].map(([x0 = 0, x1 = 0]) => ({ x0, x1, back: -0.35, front: 0.35, base: 0, top: HIGH })),
  ...[[-76, -75.3], [-64, -62], [-50.7, -50], [-6.7, -6], [6, 8], [20, 20.7]].map(([x0 = 0, x1 = 0]) => ({ x0, x1, back: -RAMP_END, front: 0, base: -6, top: HIGH })),
  ...[[-76, -64], [8, 20]].map(([x0 = 0, x1 = 0]) => ({ x0, x1, back: -RAMP_END - 0.7, front: -RAMP_END, base: HEAD, top: HIGH })),
  // 南半層：往樓下的坡道外側。
  ...[[-76, -75.3], [20, 20.7]].map(([x0 = 0, x1 = 0]) => ({ x0, x1, back: 0, front: RAMP_END, base: -6, top: PARAPET })),
];
/** 連著兩個半層的坡道：西牆的牆面、東牆的牆面、兩道牆各多厚。 */
const LANES = [[-6, 6, 0.7, 2], [-62, -50.7, 2, 0.7]] as const;
/** 南半層，坡道往上爬的那一側：牆頂跟著坡道，一直高出 3 ft 6 in。 */
export const SLOPED_WALLS = [[-64, -62], [-50.7, -50], [-6.7, -6], [6, 8]] as const;
/** 它們的頂，從南往北。 */
const SLOPE = [...PROFILE.filter(([z]) => z > 0), [0, RISE / 2] as const].map(([z, y]) => [z, y + PARAPET] as const);

type Spot = readonly [along: number, y: number];

/**
 * 壓頂：蓋在牆頂上的一條，上緣四邊斜切；凸出牆面的那一圈從底下看得到，所以底面也要。
 * left、right 是牆的兩側，path 是牆頂順著牆的位置與高度；牆沿著 x 或沿著 z。
 */
function coping([left, right]: readonly [number, number], path: readonly Spot[], way: 'x' | 'z', low: boolean): BufferGeometry[] {
  const [west, east, last] = [left - LIP, right + LIP, path.length - 1];
  const section: readonly Spot[] = low
    ? [[west, 0], [west, CAP], [east, CAP], [east, 0]]
    : [[west, 0], [west, CAP - 0.08], [west + CUT, CAP], [east - CUT, CAP], [east, CAP - 0.08], [east, 0]];
  const ends = low ? [[0, 1, 2, 3]] : [[0, 1, 4, 5], [1, 2, 3, 4]];
  const at = (index: number, corner: number): Vector3 => {
    const [along, y] = path[index] ?? [0, 0];
    const [across, up] = section[corner % section.length] ?? [0, 0];
    // 頭尾兩端的上緣往裡斜。
    const inward = index === 0 || index === last ? Math.sign((path[last - index]?.[0] ?? along) - along) : 0;
    const to = along + (low || up < CAP ? 0 : CUT * inward);
    return way === 'x' ? new Vector3(to, y + up, across) : new Vector3(across, y + up, to);
  };
  return path.slice(1).map((_to, index) => {
    const faces = section.map((_point, corner) => [at(index, corner), at(index + 1, corner), at(index + 1, corner + 1), at(index, corner + 1)]);
    for (const end of [0, last].filter((spot) => spot === index || spot === index + 1)) {
      faces.push(...ends.map((face) => face.map((corner) => at(end, corner))));
    }
    return polygons(faces, COPING, at(index, 0).lerp(at(index + 1, section.length / 2), 0.5));
  });
}

/** 牆身：最上面一小條在壓頂的滴水線底下，一直是暗的。 */
function straight(parts: Parts, { x0, x1, back, front, base = 0, top }: BuildingBlock, low: boolean): void {
  const under = top - 0.09;
  parts.stone.push(
    only(block(x0, x1, base, under, back, front, CONCRETE), 'front', 'back', 'left', 'right'),
    only(block(x0, x1, under, top, back, front, shade(CONCRETE, 0.5)), 'front', 'back', 'left', 'right'),
    ...(x1 - x0 > front - back ? coping([back, front], [[x0 - LIP, top], [x1 + LIP, top]], 'x', low) : coping([x0, x1], [[back - LIP, top], [front + LIP, top]], 'z', low)),
  );
}

/** 頂面跟著坡道的牆：從南往北，坡度一段一段的。 */
function sloped(parts: Parts, [x0, x1]: readonly [number, number], low: boolean): void {
  const inside = new Vector3((x0 + x1) / 2, 0, RAMP_END / 2);
  const face = (points: readonly (readonly [number, number, number])[]): Vector3[] => points.map((point) => new Vector3(...point));
  const sides = SLOPE.slice(1).flatMap(([z, y], index) => {
    const [southZ, southY] = SLOPE[index] ?? [z, y];
    return [x0, x1].map((x) => face([[x, -6, southZ], [x, southY, southZ], [x, y, z], [x, -6, z]]));
  });
  parts.stone.push(
    polygons([...sides, face([[x0, -6, RAMP_END], [x1, -6, RAMP_END], [x1, PARAPET, RAMP_END], [x0, PARAPET, RAMP_END]])], CONCRETE, inside),
    // 北端伸進中間那道牆裡面。
    ...coping([x0, x1], [[RAMP_END + LIP, PARAPET], ...SLOPE.slice(1, -1), [-0.15, RISE / 2 + PARAPET]], 'z', low),
  );
}

// ── 舊的痕跡 ─────────────────────────────────────────────────────────────

const RUBBER = 0x2b2927;
/** 保險桿刮下來的：多半是別人車上的漆與露出來的水泥。 */
const SCRAPES = [0xb3afa4, 0xc9c6bc, RUBBER, 0x7a2a22, 0x33465c] as const;

/** 牆頭的黃漆：漆到壓頂底下，轉角磨掉、碰掉；輪胎的黑印在低處。x0、x1 是漆的兩邊，worn 是哪一邊的轉角會被碰到。 */
function yellowEnd(parts: Parts, side: Side, plane: number, [x0, x1]: readonly [number, number], base: number, worn: readonly (-1 | 1)[], seed: number, low: boolean): void {
  const rng = createRng(seed);
  onWall(parts, side, plane, base, (wall) => {
    wall.matte.push(panel(x0, x1, 0.04, PARAPET - 0.1, 0.02, shade(YELLOW, 0.86)));
    for (const way of worn) {
      wall.matte.push(flakes(rng, way < 0 ? x0 : x1, way < 0 ? 1 : -1, low ? 3 : 9).translate(0, 0, 0.017));
    }
    if (!low) {
      wall.matte.push(scratches(rng, [x0 + 0.03, x1 - 0.03], 1.7 + 0.5 * rng(), 0.5, SCRAPES, 5).translate(0, 0, 0.012));
      wall.stains.push(grime([x0, x1], 0, 0.5, 0.047, 0.6), smudge([(x0 + x1) / 2, 0.8, 0.045], [(x1 - x0) * 0.43, 0, 0], [0, 0.75, 0], 0.55, 12));
    }
  });
}

/** 一條裂縫，底下流出鏽水。 */
function rustyCrack(parts: Parts, side: Side, plane: number, points: readonly Spot[], seed: number, low: boolean): void {
  onWall(parts, side, plane, 0, (wall) => {
    wall.matte.push(crack(points, 0.02, 0.035, 0x3d3933));
    const [x, y] = points[Math.floor(points.length / 2)] ?? [0, 0];
    wall.stains.push(tinge(runs([x - 0.25, x + 0.25], y, low ? 1 : 3, 1.9, 0.035, seed), () => RUST));
  });
}

/** 每一面朝著車的牆：[朝哪邊, 牆面在哪裡, 從哪裡到哪裡, 牆腳多高]；頂都比牆腳高 3 ft 6 in，中間那道朝南的高 8 ft 6 in。 */
const FACES: readonly (readonly [side: Side, plane: number, from: number, to: number, base: number, top: number])[] = [
  ['south', NORTH, WEST, 4.75, RISE, HIGH],
  ['south', NORTH, 23, EAST, RISE, HIGH],
  ['north', SOUTH, -EAST, -WEST, 0, PARAPET],
  ['east', WEST, 0, -NORTH, RISE, HIGH],
  ['east', WEST, -SOUTH, 0, 0, PARAPET],
  ['west', EAST, NORTH, 0, RISE, HIGH],
  ['west', EAST, 0, SOUTH, 0, PARAPET],
  ['north', -0.35, 6, 50, RISE, HIGH],
  ['south', 0.35, -50, -6, 0, HIGH],
  ['south', 0.35, 20.7, EAST, 0, HIGH],
  ['north', -RAMP_END - 0.7, -20, -8, RISE, HIGH],
  ['north', -RAMP_END - 0.7, 64, 76, RISE, HIGH],
];

function weathering(parts: Parts, low: boolean): void {
  FACES.forEach(([side, plane, from, to, base, top], index) => {
    onWall(parts, side, plane, 0, (wall) => {
      const long = to - from;
      wall.stains.push(runs([from + 0.4, to - 0.4], top - 0.02, Math.round(long / (low ? 10 : 2.2)), Math.min(3.2, top - base - 0.3), 0.03, 900 + index));
      if (!low) {
        wall.stains.push(grime([from, to], base, base + 0.8, 0.04, 0.5));
      }
    });
  });
  // 坡道的牆：朝著坡道的那一面，水痕流到路面；車輪蹭出來的黑印在低處，順著坡。
  const rng = createRng(0x34a);
  for (const [x0, x1] of LANES) {
    for (const [side, plane, way] of [['east', x0, -1], ['west', x1, 1]] as const) {
      onWall(parts, side, plane, 0, (wall) => {
        // 朝東的牆 x 是 −z，朝西的是 z。
        wall.stains.push(runs(way < 0 ? [0.5, RAMP_END - 1.2] : [1.2 - RAMP_END, -0.5], HIGH - 0.02, low ? 3 : 13, 4, 0.03, 930 + Math.round(plane)));
        for (const z of [-14, -7.5, 1.5, 9.5, 14].slice(0, low ? 2 : 5)) {
          const [long, slope] = [1.4 + 1.8 * rng(), Math.abs(z) > 10 ? 0.09 : 0.18];
          const y = rampY(z) + 0.75 + 0.5 * rng();
          wall.stains.push(smudge([way * z, y, 0.04], [long, -way * slope * long, 0], [0, 0.13, 0], 0.55, low ? 6 : 12));
          if (!low) {
            wall.matte.push(scratches(rng, [-long * 0.7, long * 0.7], 0, 0.3, SCRAPES, 6).rotateZ(-way * Math.atan(slope)).translate(way * z, y + 0.55, 0.005));
          }
        }
      });
    }
  }
  const cracks: readonly (readonly [Side, number, readonly Spot[]])[] = [
    ['west', 6, [[-12.9, 8.45], [-12.7, 7.8], [-12.95, 7.1], [-12.6, 6.5], [-12.75, 5.6]]],
    ['east', -6, [[5.2, 8.45], [5.45, 7.7], [5.3, 6.9], [5.7, 6.1], [5.55, 5.2]]],
    ['south', NORTH, [[-30.4, 8.45], [-30.1, 7.6], [-30.5, 6.9], [-30.3, 5.9]]],
    ['west', EAST, [[-29.7, 8.45], [-29.4, 7.7], [-29.8, 6.8], [-29.6, 5.7]]],
    ['east', WEST, [[27.2, 8.45], [27.5, 7.5], [27.1, 6.7]]],
    ['south', 0.35, [[-31.2, 8.45], [-30.8, 7.2], [-31.3, 6], [-30.9, 4.7], [-31.4, 3.6]]],
    ['north', SOUTH, [[11.7, 3.45], [11.9, 2.6], [11.5, 1.7], [11.8, 0.6]]],
  ];
  cracks.slice(0, low ? 3 : 7).forEach(([side, plane, points], index) => {
    rustyCrack(parts, side, plane, points, 960 + index, low);
  });
}

/** 空車位的盡頭與坡道口：最常碰到的牆。 */
function bumpedWalls(parts: Parts, low: boolean): void {
  const rng = createRng(0x34b);
  onWall(parts, 'south', NORTH, RISE, (wall) => {
    wall.stains.push(smudge([-0.6, 1.55, 0.045], [2.3, 0.05, 0], [0, 0.2, 0], 0.5, low ? 6 : 14), smudge([0.9, 2.05, 0.05], [1.1, -0.04, 0], [0, 0.1, 0], 0.5, low ? 6 : 12));
    wall.matte.push(scratches(rng, [-2.4, 2.1], 1.75, 0.55, SCRAPES, low ? 4 : 11).translate(0, 0, -0.005));
  });
  // 往樓下的坡道口後面那道牆：正對著走道。
  for (const middle of [-14, 70]) {
    onWall(parts, 'north', -RAMP_END - 0.7, RISE, (wall) => {
      wall.stains.push(smudge([middle - 1.5, 1.4, 0.045], [2.6, 0.08, 0], [0, 0.22, 0], 0.5, low ? 6 : 14));
      wall.matte.push(scratches(rng, [middle - 4.5, middle + 0.8], 1.6, 0.5, SCRAPES, low ? 3 : 9).translate(0, 0, -0.005));
    });
  }
  // 牆頭：[朝哪邊, 牆面, 漆的兩邊, 牆腳, 哪邊的轉角]。北半層的牆頭漆過轉角，漆到坡道裡 1 ft。
  const ends = LANES.flatMap(([x0, x1, west, east]): [Side, number, readonly [number, number], number, readonly (-1 | 1)[]][] => [
    ['north', -RAMP_END, [-x0, -x0 + west], RISE, [-1]],
    ['north', -RAMP_END, [-x1 - east, -x1], RISE, [1]],
    ['east', x0, [RAMP_END - 1, RAMP_END], RISE - 0.09, [1]],
    ['west', x1, [-RAMP_END, 1 - RAMP_END], RISE - 0.09, [-1]],
    ['south', RAMP_END, [x0 - west, x0], 0, [1]],
    ['south', RAMP_END, [x1, x1 + east], 0, [-1]],
  ]);
  ends.push(['south', RAMP_END, [-76, -75.3], 0, [1]], ['south', RAMP_END, [20, 20.7], 0, [-1]]);
  ends.forEach(([side, plane, span, base, worn], index) => {
    yellowEnd(parts, side, plane, span, base, worn, 0x340 + index, low);
  });
}

export function rooftopWalls(parts: Parts, { detail }: BuildingOptions): void {
  const low = detail === 'low';
  for (const wall of WALLS) {
    straight(parts, wall, low);
  }
  for (const wall of SLOPED_WALLS) {
    sloped(parts, wall, low);
  }
  weathering(parts, low);
  bumpedWalls(parts, low);
}
