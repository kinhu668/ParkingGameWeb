// 5-5 的雪代橋與河的兩岸：1926 年那種石拱橋（照真的溫泉街的橋），橋頭張開、四根親柱上各一盞瓦斯燈；
// 兩岸是粗石的護岸與花崗岩的欄杆，街邊的欄杆上又是一盞一盞的燈，南北兩頭各一座給人走的木橋（onsenFootbridge.ts）。
// 座標是關卡的英尺，橋的中線在 z = 0、北 = −Z。車碰得到的地方跟 src/levels/w5_l05.json 的 wall 一樣。
import { Group, Mesh, Vector3, type BufferGeometry, type Material } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng';
import { ftToM } from '../core/units';
import { addSnowOver } from '../materials/snowCover';
import type { LightPanel } from '../render/lightBake';
import { ONSEN_BANK, ONSEN_LIT, ONSEN_STREET } from '../sites/onsenStreet';
import { tinge } from './backyardHouses';
import { noise, ramp } from './beachProfile';
import { cloth, eased, solid } from './furnitureShapes';
import { createGasLamps } from './gasLamp';
import { createSigns, fillBox, flat, write, type SignFace } from './japanSigns';
import { FOOTBRIDGES, FOOTBRIDGE_LAMPS, footbridgeParts } from './onsenFootbridge';
import { snowDome } from './onsenSnowbanks';
import { courses, createGranite, GRANITE, ledge, lowWall, riverWall, rubbleMaterial, stones, upright, type Face, type Mason, type Plan, type Quad } from './onsenStone';
import { lerp, polygons, shade, type Point } from './partShapes';
import { snowCap, snowy } from './snowKit';
import { assembleBuilding, createParts, resurface, type BuildingOptions, type Parts } from './storefrontKit';

const BANK = ONSEN_BANK;
/** 河底；水面在 −7。 */
const [BOTTOM, WATER] = [-8.5, -7];
/** 兩岸做到這裡。 */
const END = 229.6;
/** 橋的護欄：離橋的中線多遠、多厚、頂面多高，直的一段從哪裡到哪裡。 */
const RAIL = { off: 5.906, thick: 0.984, top: 3.05, x0: 4.593, x1: 34.449 } as const;
/** 四根親柱的中心；半寬、柱頂。 */
const POSTS = [[-0.164, 11.925], [37.566, 10.116]] as const;
const POST = { half: 0.656, top: 3.67 } as const;
/** 橋頭張開的護欄：從直的一段的端點斜到親柱；它底下的翼牆往下到河底，接到岸與橋的側面。 */
const FLARES = [
  { inner: [4.92, RAIL.off], outer: [-0.394, 11.483], bank: [0, 11.78], pier: [5.13, 6.4] },
  { inner: [34.121, RAIL.off], outer: [37.795, 9.678], bank: [BANK, 9.98], pier: [33.91, 6.4] },
] as const;
/** 拱：圓心、內半徑、拱石多厚、半邊張開幾度；拱腳以下是直的。 */
const ARCH = { x: 19.52, y: -23.27, radius: 21.67, ring: 1.05, half: 0.6786 } as const;
/** 拱腳離正中央多遠。 */
const FOOT = ARCH.radius * Math.sin(ARCH.half);

/** 街邊欄杆的中線與頂面；燈的中心離墩子多高。 */
const STREET = { x: -0.41, thick: 0.82, top: 2.95, lamp: 7.7 } as const;
const [YARD_X, YARD_END] = [37.812, 39.37] as const;
/** 街邊的燈，由南往北。 */
const BANK_LAMPS = [101.7, 70.54, 39.37, -24.6, -55.8, -86.94, -118.1] as const;
/** 親柱上的燈，中心離柱頂多高。 */
const POST_LAMP = 5.68;

const WARM = 0xffd6a2;
export const ONSEN_BRIDGE_LIGHTS: readonly LightPanel[] = [
  // 更北邊的兩盞在算光的範圍外面，只看得到燈亮著。
  ...BANK_LAMPS.filter((z) => z > ONSEN_LIT[1]).map(
    (z): LightPanel => ({ at: [STREET.x, STREET.top + 0.17 + STREET.lamp, z], facing: 'all', size: [1.18, 1.18], color: WARM, strength: 1.5 }),
  ),
  ...POSTS.flatMap(([x, z]) => [z, -z].map((at): LightPanel => ({ at: [x, POST.top + POST_LAMP, at], facing: 'all', size: [1.18, 1.18], color: WARM, strength: 1.15 }))),
];

/** a、b 之間的牆面，背對 inside 那一點。 */
function outward(a: Plan, b: Plan, inside: Plan): Face {
  const toward = (b[0] - a[0]) * (inside[1] - a[1]) - (b[1] - a[1]) * (inside[0] - a[0]);
  return toward > 0 ? upright(b, a) : upright(a, b);
}
const apart = (a: Plan, b: Plan): number => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** 泡過水的石頭：越靠近水越暗、越綠。 */
const damp = (geometry: BufferGeometry): BufferGeometry =>
  tinge(geometry, (_x, y) => {
    const wet = 1 - ramp(WATER - 0.2, WATER + 2.6, y);
    return [1 - 0.62 * wet, 1 - 0.52 * wet, 1 - 0.64 * wet];
  });

/** 橋的側面：拱石一塊一塊排成扇形，剩下的地方是一層一層的方石，順著拱切斜。u 從牆面的左端量。 */
function spandrel(long: number, low: boolean): { readonly ring: Quad[]; readonly wall: Quad[] } {
  const middle = long / 2;
  const { y: center, radius, ring, half } = ARCH;
  const count = low ? 11 : 21;
  const on = (angle: number, r: number): [number, number] => [middle + r * Math.sin(angle), center + r * Math.cos(angle)];
  const voussoirs = Array.from({ length: count }, (_, index): Quad => {
    const [a, b] = [index, index + 1].map((at) => lerp(-half, half, at / count)) as [number, number];
    // 正中央的拱心石高一截。
    const outer = radius + ring + (index === (count - 1) / 2 ? 0.12 : 0);
    return [on(a, radius), on(b, radius), on(b, outer), on(a, outer)];
  });
  const crown = radius + ring;
  /** 拱石的外緣在這個高度離中線多遠、離中線這麼遠的地方多高。 */
  const reach = (y: number): number => Math.sqrt(Math.max(0, crown ** 2 - (y - center) ** 2));
  const height = (u: number): number => center + Math.sqrt(Math.max(0, crown ** 2 - (u - middle) ** 2));
  const levels = low ? [BOTTOM, -5.5, -3.5, -1.5] : [BOTTOM, -7, -5.5, -4.5, -3.5, -2.5, -1.5];
  const wall: Quad[] = [];
  const both = (quad: Quad): void => {
    const [a, b, c, d] = quad.map(([u, y]) => [long - u, y] as const) as [Quad[0], Quad[0], Quad[0], Quad[0]];
    wall.push(quad, [b, a, d, c]);
  };
  levels.slice(1).forEach((top, index) => {
    const bottom = levels[index] ?? BOTTOM;
    const jamb = middle - FOOT;
    const [end0, end1] = [bottom < -5.5 ? jamb : middle - reach(bottom), top < -5.4 ? jamb : middle - reach(top)];
    const pieces = Math.max(1, Math.round(end0 / (low ? 4 : 2.1)));
    const cuts = Array.from({ length: pieces }, (_, piece) => (piece / pieces) * end0 * (piece > 0 && index % 2 === 0 ? 1.12 : 1));
    cuts.forEach((u, piece) => {
      const next = cuts[piece + 1];
      both(next === undefined ? [[u, bottom], [end0, bottom], [end1, top], [u, top]] : [[u, bottom], [next, bottom], [next, top], [u, top]]);
    });
  });
  // 最上面一層跨過拱頂：底邊順著拱，太薄的地方就只剩拱石。
  const [from, top] = [-1.5, -0.42];
  const across = low ? 8 : 14;
  for (let piece = 0; piece < across; piece += 1) {
    const [u0, u1] = [piece, piece + 1].map((at) => (at / across) * long) as [number, number];
    const [y0, y1] = [u0, u1].map((u) => Math.min(top - 0.13, Math.max(from, height(u)))) as [number, number];
    if (Math.min(y0, y1) < top - 0.3) {
      wall.push([[u0, y0], [u1, y1], [u1, top], [u0, top]]);
    }
  }
  return { ring: voussoirs, wall };
}

/** 橋身：側面、拱底、翼牆、橋邊的線腳。 */
function bridgeBody({ stone, gravel }: Parts, mason: Mason): void {
  const { low, rng } = mason;
  const [west, east] = FLARES;
  const long = east.pier[0] - west.pier[0];
  const wallLevels = low ? [BOTTOM, -5.5, -2.8, -0.42] : [BOTTOM, -7, -5.5, -4.2, -2.9, -1.6, -0.42];
  for (const side of [-1, 1]) {
    const face = outward([west.pier[0], side * west.pier[1]], [east.pier[0], side * east.pier[1]], [ARCH.x, 0]);
    const out = face.along.clone().cross(face.up);
    const proud = (by: number): Face => ({ ...face, at: face.at.clone().addScaledVector(out, by) });
    const { ring, wall } = spandrel(long, low);
    stone.push(damp(stones(proud(0.07), ring, shade(GRANITE, 1.12), mason, 0.045, 0.06)), damp(stones(face, wall, GRANITE, mason)));
    // 石縫後面墊一片暗的：兩邊的拱腳是直的，中間順著拱。
    const under = (u: number): number => ARCH.y + Math.sqrt((ARCH.radius + 0.4) ** 2 - (u - long / 2) ** 2);
    const cuts = Array.from({ length: 13 }, (_, cut) => lerp(long / 2 - FOOT, long / 2 + FOOT, cut / 12));
    const strips = [
      [0, cuts[0] ?? 0, BOTTOM, BOTTOM],
      [cuts[12] ?? 0, long, BOTTOM, BOTTOM],
      ...cuts.slice(1).map((u1, index) => [cuts[index] ?? 0, u1, under(cuts[index] ?? 0), under(u1)]),
    ] as const;
    stone.push(polygons(strips.map(([u0 = 0, u1 = 0, y0 = 0, y1 = 0]) => (
      ([[u0, y0], [u1, y1], [u1, 0], [u0, 0]] as const).map(([u, y]) => proud(-0.03).at.addScaledVector(face.along, u).setY(y))
    )), 0x26282a));
    // 兩邊的翼牆，與沿著翼牆、橋的側面走一圈的線腳（上面一道雪）。
    const [westEnd, westPier, eastPier, eastEnd] = [west.bank, west.pier, east.pier, east.bank].map(([x, z]): Plan => [x, side * z]) as [Plan, Plan, Plan, Plan];
    for (const [a, b, deck] of [[westEnd, westPier, [0, 0]], [westPier, eastPier, [ARCH.x, 0]], [eastPier, eastEnd, [BANK, 0]]] as const) {
      const edge = outward(a, b, deck);
      const away = edge.along.clone().cross(edge.up).multiplyScalar(0.12);
      if (a !== westPier) {
        stone.push(damp(stones(edge, courses(apart(a, b), wallLevels, low ? [4, 6] : [1.7, 3], rng), GRANITE, mason)));
      }
      stone.push(...ledge(edge, apart(a, b), [-0.2, 0.22], [-0.42, 0.02], 4.2, mason, shade(GRANITE, 1.1)));
      if (!low) {
        gravel.push(snowCap(mason, [a, b].map(([x, z]): Point => [x + away.x, 0.02, z + away.z]), 0.28, 0.2));
      }
    }
  }
  // 拱底：一節一節的石頭，背著光。
  const ribs = low ? 7 : 21;
  const barrel = Array.from({ length: ribs }, (_, rib) => {
    const [a, b] = [rib, rib + 1].map((at) => lerp(-ARCH.half, ARCH.half, at / ribs)) as [number, number];
    const on = (angle: number, z: number): Vector3 => new Vector3(ARCH.x + ARCH.radius * Math.sin(angle), ARCH.y + ARCH.radius * Math.cos(angle), z);
    return [on(a, -6.42), on(b, -6.42), on(b, 6.42), on(a, 6.42)];
  });
  const jambs = [-1, 1].map((side) => {
    const x = ARCH.x + side * FOOT;
    const corners = ([[BOTTOM, -6.42], [BOTTOM, 6.42], [-6.3, 6.42], [-6.3, -6.42]] as const).map(([y, z]) => new Vector3(x, y, z));
    return side < 0 ? corners.reverse() : corners;
  });
  stone.push(damp(polygons([...barrel, ...jambs], [...barrel, ...jambs].map(() => shade(GRANITE, 0.5 + 0.2 * rng())))));
}

/** 橋上的護欄：一格一格的短柱托著圓邊的壓頂，每隔一段一根實心的；兩頭是張開的砌石牆，接到親柱。 */
function railings({ stone, gravel }: Parts, mason: Mason): void {
  const { low, rng } = mason;
  const { off, thick, top, x0, x1 } = RAIL;
  const chunk = solid(low ? 'low' : 'high');
  const half = thick / 2;
  const [foot, under] = [0.6, top - 0.7];
  for (const side of [-1, 1]) {
    const z = side * off;
    const face = upright([x0, z], [x1, z]);
    stone.push(...ledge(face, x1 - x0, [-half, half], [0, foot], 5, mason, GRANITE), ...ledge(face, x1 - x0, [-half, half], [under, top], 5, mason, shade(GRANITE, 1.1)));
    const piers = [0, 1, 2, 3].map((pier) => lerp(x0 + 0.55, x1 - 0.55, pier / 3));
    piers.forEach((x, pier) => {
      stone.push(chunk(x - 0.55, x + 0.55, foot, under, z - half + 0.04, z + half - 0.04, 0.06, shade(GRANITE, 0.92 + 0.2 * rng())));
      const next = piers[pier + 1];
      if (next === undefined) {
        return;
      }
      const count = 6;
      for (let baluster = 1; baluster < count; baluster += 1) {
        const at = lerp(x + 0.55, next - 0.55, baluster / count);
        stone.push(chunk(at - 0.26, at + 0.26, foot, under, z - 0.3, z + 0.3, 0.07, shade(GRANITE, 0.9 + 0.24 * rng())));
      }
    });
    const [west, east] = FLARES.map(({ inner, outer }) => [[inner[0], side * inner[1]], [outer[0], side * outer[1]]] as const) as [readonly [Plan, Plan], readonly [Plan, Plan]];
    stone.push(...[west, east].flatMap(([from, to]) => lowWall(from, to, thick, top, mason)));
    // 雪從一根親柱連到另一根。
    const line = [west[1], west[0], east[0], east[1]].map(([x, at]): Point => [x, top, at]);
    gravel.push(snowCap(mason, line, 0.92, 0.46));
  }
}

/** 親柱：三層石頭、一塊蓋石、一墩雪；朝河的兩面一直下到水裡。 */
function posts({ stone, gravel }: Parts, mason: Mason): void {
  const { low, rng } = mason;
  const { half, top } = POST;
  const inset = half - 0.056;
  for (const [x, away] of POSTS) {
    for (const z of [away, -away]) {
      const river = Math.sign(BANK / 2 - x);
      const corners = ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).map(([dx, dz]): Plan => [x + dx * inset, z + dz * inset]);
      corners.forEach((from, index) => {
        const face = upright(from, corners[(index + 1) % 4] ?? from);
        const out = face.along.clone().cross(face.up);
        const wet = out.x * river > 0.5 || out.z * Math.sign(z) > 0.5;
        const levels = [...(wet ? (low ? [BOTTOM, -4] : [BOTTOM, -7, -5.4, -3.6, -1.8]) : []), 0, 1.02, 2.12, 3.22];
        stone.push(damp(stones(face, courses(2 * inset, levels, [3, 3], rng), shade(GRANITE, 1.04), mason)));
      });
      stone.push(eased(x - half, x + half, 3.2, top, z - half, z + half, 0.1, shade(GRANITE, 1.16)));
      gravel.push(snowDome(mason, [x, top, z], [POST.half + 0.06, POST.half + 0.04], 0.64, 20));
    }
  }
}

/** 一段欄杆：墩子之間是矮牆，墩子高一點；雪一路蓋過去。 */
function bankRail({ stone, gravel }: Parts, x: number, stops: readonly number[], mason: Mason): void {
  const { thick, top } = STREET;
  const half = 0.58;
  const crest: Point[] = [];
  stops.forEach((z, index) => {
    const next = stops[index + 1];
    if (index > 0 && next !== undefined) {
      stone.push(eased(x - thick / 2, x + thick / 2, 0, top + 0.17, z - half, z + half, 0.07, shade(GRANITE, 0.98 + 0.16 * mason.rng())));
      crest.push([x, top, z - half - 0.2], [x, top + 0.17, z - half], [x, top + 0.17, z + half], [x, top, z + half + 0.2]);
    } else {
      crest.push([x, top, z]);
    }
    if (next !== undefined) {
      stone.push(...lowWall([x, z + (index > 0 ? half : 0)], [x, next - (index + 2 < stops.length ? half : 0)], thick, top, mason));
    }
  });
  gravel.push(snowCap(mason, crest, thick - 0.04, 0.44));
}

/** 兩岸：欄杆、牆頂的線腳與雪、牆腳水邊的雪。 */
function banks(parts: Parts, mason: Mason): void {
  const { stone, gravel } = parts;
  const { low, rng } = mason;
  const coarse = { low: true, rng };
  const [north, south] = FOOTBRIDGES;
  const gate = 4.3;
  bankRail(parts, STREET.x, [12.55, 24, 39.37, 54.95, 70.54, 86.1, 101.7, 115, south - gate], mason);
  bankRail(parts, STREET.x, [north + gate, -86.94, -71.4, -55.8, -40.2, -24.6, -12.55], mason);
  bankRail(parts, STREET.x, [south + gate, 160, 184, 207, END], coarse);
  bankRail(parts, STREET.x, [-END, -196, -172, -148, -118.1, north - gate], coarse);
  bankRail(parts, YARD_X, [10.75, 25, YARD_END], mason);
  bankRail(parts, YARD_X, [-YARD_END, -25, -10.75], mason);
  const edge = shade(GRANITE, 0.9);
  for (const side of [-1, 1]) {
    // [牆面、牆後面、從哪裡到哪裡、石條往裡多深、雪離牆面多遠、多寬、多厚]：旅館的欄杆再過去，牆頂空著，雪積得厚。
    for (const [x, behind, near, far, deep, away, wide, high] of [
      [0, -9, 12.6, END, 0.1, 0.12, 0.3, 0.24], [BANK, 50, 10.8, YARD_END, 0.1, 0.12, 0.3, 0.24], [BANK, 50, YARD_END + 0.4, END, 1, -0.3, 0.95, 0.5],
    ] as const) {
      const run = [[x, side * near], [x, side * far]] as const;
      stone.push(...ledge(outward(...run, [behind, 0]), far - near, [-deep, 0.2], [-0.5, 0.02], 7, coarse, edge));
      if (!low || deep > 0.5) {
        gravel.push(snowCap(coarse, run.map(([, z]): Point => [x + (x === 0 ? away : -away), 0.02, z]), wide, high));
      }
    }
  }
  for (const side of [-1, 1]) {
    gravel.push(waterline(0, 1, side, mason), waterline(BANK, -1, side, mason));
  }
}

/** 牆腳貼著水的雪：寬寬窄窄的一條，窄到沒有的地方沉在水裡。out 是河在哪一邊，side 是橋的北邊（−1）或南邊。 */
function waterline(x: number, out: -1 | 1, side: number, { low, rng }: Mason): BufferGeometry {
  const seed = Math.floor(rng() * 1e6);
  const [first, last] = out * side > 0 ? [13, 150] : [150, 13];
  return cloth(low ? 36 : 130, low ? 2 : 4, (u, v) => {
    const z = side * lerp(first, last, u);
    const reach = 2.1 * (noise(z / 5.7, 2, seed) - 0.45) + 0.7 * (noise(z / 1.6, 5, seed) - 0.5);
    const tall = 0.42 * ramp(0, 0.6, reach) * (0.7 + 0.6 * noise(z / 2.3, 8, seed));
    return new Vector3(x + out * Math.max(0.06, reach) * v, WATER - 0.12 + (tall + 0.06) * (1 - v ** 2.6), z);
  }, 0x8f97a4, false);
}

/** 橋面：一塊一塊的石板，兩頭跟著橋口張開，伸到路面底下一點（接縫才不會露出來）。面朝上，往右是東、往上是北。 */
function deckSlabs(mason: Mason): BufferGeometry[] {
  const { low, rng } = mason;
  const [west, east] = FLARES;
  /** 石板鋪到護欄底下。 */
  const reach = (x: number): number => {
    const line = ([from, z0]: Plan, [to, z1]: Plan): number => lerp(z0, z1, Math.min(1, Math.max(0, (x - from) / (to - from))));
    return x < west.inner[0] ? line(west.outer, west.inner) : line(east.inner, east.outer);
  };
  const quads: Quad[] = [];
  const rows = low ? 9 : 19;
  for (let row = 0; row < rows; row += 1) {
    const [x0, x1] = [lerp(-0.08, BANK + 0.08, row / rows), lerp(-0.08, BANK + 0.08, (row + 1) / rows)] as const;
    const [end0, end1] = [reach(x0), reach(x1)];
    const across = Math.max(2, Math.round((end0 + end1) / (low ? 5.4 : 2.7)));
    const shift = row % 2 === 0 ? 0 : 0.5;
    const cuts = Array.from({ length: across + 1 }, (_, cut) => (cut + shift + (cut === 0 ? 0 : 0.2 * (rng() - 0.5))) / across).filter((cut) => cut > 0.05 && cut < 0.95);
    [0, ...cuts].forEach((from, index) => {
      const to = cuts[index] ?? 1;
      const at = (end: number, t: number): number => lerp(-end, end, t);
      quads.push([[x0, at(end0, from)], [x1, at(end1, from)], [x1, at(end1, to)], [x0, at(end0, to)]]);
    });
  }
  const face: Face = { at: new Vector3(0, -0.035, 0), along: new Vector3(1, 0, 0), up: new Vector3(0, 0, -1) };
  // 石板的縫裡是暗的。
  const bed = [0, west.inner[0], east.inner[0], BANK].flatMap((x1, index, all) => {
    const x0 = all[index - 1];
    return x0 === undefined ? [] : [([[x0, 1], [x1, 1], [x1, -1], [x0, -1]] as const).map(([x, side]) => new Vector3(x, -0.07, side * reach(x)))];
  });
  return [stones(face, quads, 0x74777a, mason, 0.05, 0.028), polygons(bed, 0x232527)];
}

const NAME: SignFace['size'] = [0.66, 2.1];
/** 親柱上的銅牌：右邊那根是漢字的橋名，左邊那根是假名。 */
const plate = (text: string): SignFace['paint'] => (pen, w, h) => {
  fillBox(pen, '#34302a', 0, 0, w, h);
  pen.strokeStyle = '#8f7f58';
  pen.lineWidth = w * 0.05;
  pen.strokeRect(w * 0.07, w * 0.07, w * 0.86, h - w * 0.14);
  write(pen, text, [w * 0.16, h * 0.06, w * 0.68, h * 0.88], { color: '#d9c795', font: 'mincho', weight: 700, vertical: true });
};

/** 雪代橋與河的兩岸。 */
export function createOnsenBridge(options: BuildingOptions): Group {
  const { detail } = options;
  const mason: Mason = { low: detail === 'low', rng: createRng(0x1926) };
  const parts = createParts();
  bridgeBody(parts, mason);
  railings(parts, mason);
  posts(parts, mason);
  banks(parts, mason);
  FOOTBRIDGES.forEach((z) => footbridgeParts(parts, z, mason));
  const faces = POSTS.flatMap(([x, z]): SignFace[] => {
    const facing = x < 0 ? 270 : 90;
    const at = x + (x < 0 ? -1 : 1) * (POST.half + 0.012);
    return [[z, '雪代橋'], [-z, 'ゆきしろばし']].map(([south, text]) => ({ size: NAME, shape: flat(NAME, [at, 1.72, Number(south)], facing), paint: plate(String(text)), px: 110 }));
  });
  const group = resurface(snowy(assembleBuilding('onsenBridge', parts, { ...options, blocks: [] }), detail), 'stone', createGranite(detail));

  const scale = ftToM(1);
  const solidMesh = (kind: string, pieces: readonly BufferGeometry[], material: Material): Mesh => {
    const mesh = new Mesh(mergeGeometries([...pieces]).scale(scale, scale, scale), material);
    mesh.name = `onsenBridge:${kind}`;
    [mesh.castShadow, mesh.receiveShadow] = [true, true];
    return mesh;
  };
  const paving = createGranite(detail);
  if (ONSEN_STREET.snow !== undefined) {
    addSnowOver(paving, ONSEN_STREET.snow, 1);
  }
  const { rng } = mason;
  group.add(
    solidMesh('deck', deckSlabs(mason), paving),
    solidMesh('rubble', [
      riverWall([0, END], [0, 11.5], rng), riverWall([0, -11.5], [0, -END], rng),
      riverWall([BANK, -END], [BANK, -9.7], rng), riverWall([BANK, 9.7], [BANK, END], rng),
    ], rubbleMaterial(detail)),
    ...createSigns('onsenBridge', faces, options),
    createGasLamps('onsenBridge', POSTS.flatMap(([x, z]): Point[] => [[x, POST.top, z], [x, POST.top, -z]]), POST_LAMP, options),
    createGasLamps('onsenBridge', BANK_LAMPS.map((z): Point => [STREET.x, STREET.top + 0.17, z]), STREET.lamp, options),
    // 木橋離車道很遠。
    createGasLamps('onsenBridge', FOOTBRIDGE_LAMPS, 4.4, { ...options, detail: 'low' }),
  );
  return group;
}
