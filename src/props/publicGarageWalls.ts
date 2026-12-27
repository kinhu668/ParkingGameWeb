// 3-1 裡面的牆（剖面以下）：車道兩邊跟著坡道走的牆、停車那半層四面的牆與矮牆。
// 清水模（publicGarageConcrete.ts）上面一道藍色的引導線、水漬、裂縫、保險桿與後視鏡刮出來的痕跡。
// 車開得到的地方，6 ft 以下不能凸出牆面 0.05 ft 以上。
import { CircleGeometry, RingGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { EAST, film, place, WEST, type AlleyParts } from './alleyKit';
import { flakes, patch, scratches } from './apartmentBasementWalls';
import { crack, hazard, runs, smudge } from './cityGarageKit';
import { glowing } from './interiorKit';
import { tinted } from './lotProps';
import { block, only, polygons, shade } from './partShapes';
import {
  BEAM, BLUE, boxOf, CAP, CUT, DOOR, ELEVATOR, FRONT, groundAt, HIGH_WALLS, INSIDE, LOW_TOP, LOW_WALLS, LOBBY_WINDOW, NICHE, onWall, PAY_STATION, RAMP, RISE, ROOMS, UP_FOOT, UP_TOP, UP_WALL, upAt,
} from './publicGarageKit';
import { lettering } from './signLetters';
import { panel, type BuildingBlock, type BuildingOptions } from './storefrontKit';

/** 藍色的引導線離地多高：上緣跟柱子腳的藍漆一樣高，一路帶到電梯。 */
const STRIPE = [3.2, 3.7] as const;
const WHITE = 0xe9e7df;
/** 刮到露出來的水泥與底漆。 */
const GOUGED = [0x9a958a, 0xdad6cb, 0x868176, 0x5c5850] as const;

/** 牆上從 from 到 to 的一段，扣掉洞的那一截。 */
const around = (hole: BuildingBlock | undefined, from: number, to: number): (readonly [number, number])[] =>
  (hole === undefined ? ([[from, to]] as const) : ([[from, Math.min(to, hole.base ?? 0)], [Math.max(from, hole.top), to]] as const)).filter(([low, high]) => low < high);

// ── 車道兩邊 ─────────────────────────────────────────────────────────────

/** 一邊的牆：色帶跟著坡道走，扣掉牆上的洞（都在平的那一段，從 base 到 top）。牆腳一直到坡道的板子底下，接縫才不漏光。 */
function passage(parts: AlleyParts, side: 1 | -1, holes: readonly BuildingBlock[]): void {
  const cuts = [FRONT, ...holes.flatMap(({ front, back }) => [front, back]), ...RAMP.map(([z]) => z)].sort((a, b) => b - a);
  const behind = new Vector3(side * 40, 5, 45);
  for (const [index, south] of cuts.slice(0, -1).entries()) {
    const north = cuts[index + 1] ?? south;
    const hole = holes.find(({ back, front }) => north >= back && south <= front);
    const point = (z: number, up: number): Vector3 => new Vector3(side * DOOR, up === 0 ? 0 : Math.min(up + groundAt(z), CUT), z);
    const band = (from: number, to: number, color: number): BufferGeometry[] =>
      around(hole, from, to).map(([low, high]) => polygons([[point(south, low), point(north, low), point(north, high), point(south, high)]], color, behind));
    parts.stone.push(...band(0, STRIPE[0], INSIDE), ...band(...STRIPE, BLUE), ...band(STRIPE[1], CUT, INSIDE));
  }
}

/** 牆腳的髒：輪胎甩上來的水與灰，底下深、上緣高高低低淡到沒有。breaks 是一定要有點的地方（坡度變的地方）。 */
function foot(rng: Rng, x0: number, x1: number, high: number, strength: number, low: boolean, breaks: readonly number[] = []): BufferGeometry {
  const count = Math.max(2, Math.round((x1 - x0) / (low ? 7 : 3)));
  const stops = [...Array.from({ length: count + 1 }, (_, index) => x0 + ((x1 - x0) * index) / count), ...breaks.filter((x) => x > x0 && x < x1)].sort((a, b) => a - b);
  const points = stops.flatMap((x) => {
    const [reach, dark] = [high * (0.45 + 0.9 * rng() ** 1.4), strength * (0.6 + 0.6 * rng())];
    return [[x, 0.01, 0.025, dark], [x, reach, 0.025, 0]] as const;
  });
  return film(points, [0, 0, 1], stops.slice(1).flatMap((_, cell) => [0, 2, 3, 0, 3, 1].map((corner) => 2 * cell + corner)));
}

/** 牆上漆的箭頭：藍底白字的一塊，跟引導線接在一起。way 1 往牆面的右邊。 */
function arrow(wall: AlleyParts, x: number, way: 1 | -1): void {
  const [y, z] = [(STRIPE[0] + STRIPE[1]) / 2, 0.02];
  const at = (u: number, v: number): Vector3 => new Vector3(x + way * u, y + v, z + 0.02);
  const faces = [[at(-1.7, -0.17), at(0.7, -0.17), at(0.7, 0.17), at(-1.7, 0.17)], [at(0.7, -0.55), at(1.75, 0), at(0.7, 0.55)]];
  wall.stone.push(panel(x - 2.5, x + 2.5, y - 0.85, y + 0.85, z, BLUE));
  wall.trim.push(polygons(faces.map((face) => (way > 0 ? face : [...face].reverse())), WHITE));
}

/** 一處擦撞：抹開的黑、裡面幾道長長短短的膠痕，兩頭淡掉。y 是離地多高。 */
function scrape(wall: AlleyParts, rng: Rng, x: number, y: number, wide: number, low: boolean): void {
  wall.stains.push(smudge([x, y, 0.028], [wide, 0.05 * (rng() - 0.5), 0], [0, 0.16 + 0.08 * rng(), 0], low ? 0.34 : 0.26, low ? 5 : 8));
  if (low) {
    return;
  }
  // 水痕橫過來放：從一頭往另一頭拖。
  const way = rng() < 0.5 ? 1 : -1;
  const drag = runs([-0.2, 0.2], 0, 4, 1.7 * wide, 0, Math.floor(1e6 * rng())).scale(0.4, 1, 1).rotateZ(way * (Math.PI / 2 + 0.03 * (rng() - 0.5)));
  wall.stains.push(drag.translate(x - way * 0.8 * wide, y, 0.034));
}

/** 車道兩邊牆上舊的痕跡：[z, 離地多高, 一半多長]；1.6 ft 上下是保險桿，3.4 是後視鏡。 */
const SCRAPES = {
  west: [[52.4, 1.5, 1.7], [46.4, 3.45, 1.3], [38, 1.7, 2.2], [24.5, 3.4, 1.1], [12.4, 1.55, 1.6], [2.6, 1.9, 1.4], [78, 1.4, 1.2]],
  east: [[86.4, 1.6, 1.5], [68.4, 1.5, 1.1], [56.6, 3.42, 1.5], [49, 1.6, 2.1], [33, 3.5, 1.2], [18.8, 1.6, 2.4], [4.4, 1.5, 1.6]],
} as const;

function passageMarks(parts: AlleyParts, side: 1 | -1, holes: readonly BuildingBlock[], low: boolean): void {
  // 牆面的 x：西牆是 −z，東牆是 z。
  onWall(parts, side, 0, true, (wall) => {
    const rng = createRng(0x51 + side);
    // 牆腳的髒在落地的洞斷開，從窗台底下過去。
    const between = [...holes.filter(({ base }) => base === undefined).map(({ back, front }) => [back, front] as const), [FRONT, FRONT] as const].sort((a, b) => a[0] - b[0]);
    let from = 0;
    for (const [back, front] of between) {
      const [a, b] = [Math.min(side * from, side * back), Math.max(side * from, side * back)];
      wall.stains.push(foot(rng, a, b, 0.95, 0.5, low, RAMP.map(([z]) => side * z)));
      from = front;
    }
    for (const [z, y, wide] of SCRAPES[side < 0 ? 'west' : 'east'].slice(0, low ? 4 : 7)) {
      scrape(wall, rng, side * z, y, wide, low);
    }
    if (!low) {
      // 引導線上碰掉的漆、補過的兩塊、乾縮的裂縫。
      wall.trim.push(patch(rng, side * 41.5, 5.6, 1.5, 1.1, 0xb4afa4), patch(rng, side * (side > 0 ? 15 : 28), 1.2, 1.2, 0.8, 0xada89d));
      wall.matte.push(crack([[side * 30.4, 0.1], [side * 30.2, 1.6], [side * 30.7, 2.9], [side * 30.5, 4.7], [side * 30.9, 5.6]], 0.03, 0.028, 0x4a4640));
    }
  });
  // 水從模板縫滲出來：從 8 ft 那道縫往下流。
  onWall(parts, side, FRONT, false, (wall) => {
    const stretches = side < 0 ? ([[69, 74], [48, 54], [84, 87]] as const) : ([[52, 58], [64, 69], [84, 88]] as const);
    const at = (z: number): number => side * (z - FRONT);
    wall.stains.push(...stretches.map(([a, b], index) => runs([Math.min(at(a), at(b)), Math.max(at(a), at(b))], 7.98, low ? 1 : 4, 4.2, 0.026, 310 + 10 * index + side)));
  });
}

// ── 停車的那半層 ─────────────────────────────────────────────────────────

/** 一面平的牆（真的高度）：引導線畫在 holes 之間；洞從 base 到 top。 */
function flat(wall: AlleyParts, [x0, x1]: readonly [number, number], [base, top]: readonly [number, number], holes: readonly BuildingBlock[] = []): void {
  const cuts = [x0, x1, ...holes.flatMap((hole) => [hole.x0, hole.x1])].sort((a, b) => a - b);
  const [low, high] = [RISE + STRIPE[0], RISE + STRIPE[1]];
  for (const [index, left] of cuts.slice(0, -1).entries()) {
    const right = cuts[index + 1] ?? left;
    const hole = holes.find((gap) => left >= gap.x0 && right <= gap.x1);
    for (const [from, to, color] of [[base, low, INSIDE], [low, high, BLUE], [high, top, INSIDE]] as const) {
      wall.stone.push(...around(hole, from, to).map(([a, b]) => panel(left, right, a, b, 0, color)));
    }
  }
}

/** 保險桿頂到牆的地方：每一格後面一處。 */
function bumpers(wall: AlleyParts, rng: Rng, xs: readonly number[], low: boolean): void {
  for (const x of low ? xs.slice(0, 2) : xs) {
    scrape(wall, rng, x + 1.6 * (rng() - 0.5), RISE + 1.4 + 0.5 * rng(), 0.9 + 1.1 * rng(), low);
  }
}

/** 轉角包的鋼板：黃黑斜紋，掉漆的地方露出鐵。x 是轉角，way 是牆往哪邊去；y 從地面算。 */
export function cornerGuard(wall: AlleyParts, rng: Rng, x: number, way: 1 | -1, y: number, high: number, low: boolean): void {
  const [a, b] = [Math.min(x, x + way * 0.42), Math.max(x, x + way * 0.42)];
  wall.trim.push(only(block(a, b, y + 0.1, y + high, 0, 0.022, 0x4a4d4e), 'front', 'left', 'right', 'up'), hazard([a + 0.01, b - 0.01, y + 0.12, y + high - 0.02], 0.03, low ? 1.3 : 0.8, way * 0.9));
  if (!low) {
    wall.matte.push(flakes(rng, x, way, 5).translate(0, y, 0.012), scratches(rng, [a, b], y + 1.7, 0.7, GOUGED, 4).translate(0, 0, 0.012));
  }
}

function deckWalls(parts: AlleyParts, low: boolean): void {
  const rng = createRng(0x3d);
  // 北牆：正中間漆一個大大的樓層號碼，從坡道上來第一眼就看到。
  place(parts, 0, 0, -67, (wall) => {
    flat(wall, [-59, 33], [RISE, BEAM]);
    wall.trim.push(
      tinted(new CircleGeometry(1.6, low ? 16 : 40).translate(-6.5, 10.9, 0.02), BLUE),
      tinted(new RingGeometry(1.56, 1.72, low ? 16 : 40).translate(-6.5, 10.9, 0.045), WHITE),
      lettering('1', { x: -6.45, y: 9.95, z: 0.045, height: 1.9, depth: 0, color: WHITE }, low ? 'low' : 'high'),
    );
    wall.stains.push(foot(rng, -59, 31, 1, 0.5, low).translate(0, RISE, 0), runs([-28, -14], 11.98, low ? 2 : 8, 5, 0.026, 331), runs([9, 26], 11.98, low ? 1 : 6, 4.4, 0.026, 332));
    bumpers(wall, rng, [-18, -3.4, 12.6, 24.5], low);
    if (!low) {
      wall.matte.push(crack([[4.6, 5.1], [4.9, 7], [4.5, 8.6], [5.2, 10.2], [5, 11.4], [5.5, 13.3]], 0.03, 0.028, 0x4a4640), crack([[-39.5, 13.3], [-39.2, 11.8], [-39.9, 10.4], [-39.6, 9.3]], 0.03, 0.024, 0x4a4640));
    }
  });
  // 往樓上那條坡道外側的牆：底邊跟著坡道爬，爬到剖面為止。
  const reach = UP_FOOT + ((BEAM - RISE) / (UP_TOP[1] - RISE)) * (UP_TOP[0] - UP_FOOT);
  parts.stone.push(polygons([[new Vector3(-59, RISE, UP_FOOT), new Vector3(-59, RISE, -67), new Vector3(-59, BEAM, -67), new Vector3(-59, BEAM, reach)]], INSIDE));
  // 南牆：西邊靠著第一格車位，東邊是電梯與繳費機。跟車道的牆一樣一直到樓板底下。
  place(parts, Math.PI, 0, 0, (wall) => {
    const mirrored = ({ x0, x1, ...rest }: BuildingBlock): BuildingBlock => ({ ...rest, x0: -x1, x1: -x0 });
    flat(wall, [DOOR, 33], [0, CUT]);
    flat(wall, [-33, -DOOR], [0, CUT], [ELEVATOR, PAY_STATION].map(mirrored));
    wall.stains.push(foot(rng, DOOR, 31, 0.9, 0.46, low).translate(0, RISE, 0), foot(rng, -31, -20.2, 0.7, 0.36, low).translate(0, RISE, 0), runs([24, 32], 7.98, low ? 1 : 4, 2.6, 0.026, 341));
    bumpers(wall, rng, [18.4], low);
    cornerGuard(wall, rng, DOOR, 1, RISE, 4, low);
    cornerGuard(wall, rng, -DOOR, -1, RISE, 4, low);
  });
  // 矮牆：車位前面的兩道，頂上抹圓的壓頂顏色淺一點；轉角磕過。
  for (const wall of LOW_WALLS) {
    parts.stone.push(boxOf(wall, INSIDE, 'left', 'right', 'front', 'back'), boxOf({ ...wall, base: LOW_TOP - 0.1 }, shade(INSIDE, 1.06), 'up'));
  }
  place(parts, WEST, 31, 0, (wall) => {
    wall.stains.push(foot(rng, -67, 0, 0.9, 0.44, low).translate(0, RISE, 0), runs([-60, -6], LOW_TOP - 0.02, low ? 3 : 14, 2.2, 0.026, 351));
    bumpers(wall, rng, [-12.5, -21.5, -30.5, -39.5, -48.5, -57.5], low);
  });
  place(parts, EAST, -31, 0, (wall) => {
    wall.stains.push(foot(rng, 0, 37, 0.9, 0.44, low).translate(0, RISE, 0), runs([3, 35], LOW_TOP - 0.02, low ? 2 : 8, 2.2, 0.026, 352));
    bumpers(wall, rng, [5.5, 14.5, 23.5, 32.5], low);
  });
  // 車位南邊那道厚牆：朝車位、朝北、朝走道的一頭。
  place(parts, 0, 0, UP_WALL, (wall) => {
    wall.stains.push(foot(rng, -31, -DOOR, 0.8, 0.4, low).translate(0, RISE, 0));
    scrape(wall, rng, -17.6, RISE + 1.7, 2.2, low);
  });
  place(parts, Math.PI, 0, UP_FOOT, (wall) => {
    wall.stains.push(foot(rng, DOOR, 31, 0.9, 0.44, low).translate(0, RISE, 0), runs([15, 29], LOW_TOP - 0.02, low ? 1 : 5, 2, 0.026, 353));
    scrape(wall, rng, 20, RISE + 1.6, 2.6, low);
  });
  place(parts, EAST, -DOOR, UP_FOOT + 2, (wall) => {
    wall.trim.push(only(block(-2, 2, RISE + 0.15, RISE + 2.6, 0, 0.01, 0x4a4d4e), 'front', 'left', 'right', 'up'), hazard([-1.98, 1.98, RISE + 0.17, RISE + 2.58], 0.018, 1.3));
    scrape(wall, rng, 0.4, RISE + 1.5, 1.4, low);
  });
}

export function garageWalls(parts: AlleyParts, { detail }: BuildingOptions): void {
  const low = detail === 'low';
  for (const [side, holes] of [[-1, [NICHE]], [1, [LOBBY_WINDOW]]] as const) {
    passage(parts, side, holes);
    passageMarks(parts, side, holes, low);
  }
  onWall(parts, 1, 60.2, true, (wall) => arrow(wall, 0, -1));
  onWall(parts, -1, 71.5, true, (wall) => arrow(wall, 0, -1));
  deckWalls(parts, low);
  // 外牆的背面，與房間、外牆的切面。
  const cut = (wall: BuildingBlock, top: number): BufferGeometry => glowing(boxOf({ ...wall, base: top - 0.1, top }, 0, 'up'), CAP);
  parts.stone.push(...HIGH_WALLS.map((wall) => boxOf({ ...wall, top: BEAM }, INSIDE, 'left', 'back')));
  parts.inside.push(...ROOMS.map((wall) => cut(wall, CUT)), ...HIGH_WALLS.map((wall) => cut(wall, BEAM)));
  // 往樓上的坡道朝東的側面：北段高過矮牆，照得到燈。南段與南端高過房間的剖面，樓上藏起來才看得到：
  // 那裡沒有光，跟切面一樣自己發光，亮一階才看得出是凸上來的、不是一個坑。
  const [top, high] = UP_TOP;
  const side = (south: number, north: number, base: number, color: number): BufferGeometry =>
    polygons([[new Vector3(-33, base, south), new Vector3(-33, base, north), new Vector3(-33, upAt(north), north), new Vector3(-33, upAt(south), south)]], color);
  parts.stone.push(side(0, UP_FOOT, 4, INSIDE));
  parts.inside.push(...[side(top, 0, CUT, 0), boxOf({ x0: -59, x1: -33, back: top - 1, front: top, base: CUT, top: high }, 0, 'front')].map((face) => glowing(face, [0.085, 0.087, 0.09])));
}
