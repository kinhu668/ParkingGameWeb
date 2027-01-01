// 休息站東北邊的跨海大橋：兩座 76 公尺高的門型塔、扇形的斜張索、箱型樑，橋中央往上拱一點；塔從底下打冷白的光，
// 護欄上一長串小白燈。兩頭的引橋往下走，伸到碼頭與工廠的後面。單位是公尺。
import { Vector3 } from 'three';
import { BRIDGE, HARBOUR, harboured, type Uplight } from '../materials/harbourNight';
import { few } from './airfieldKit';
import { polygons, type Point } from './partShapes';
import { beam, lamp, RED, ribbon, sheet, times, WARM, WHITE, type Skyline } from './restSkylineKit';

const [PYLON, GIRDER, PARAPET, CABLE, CONCRETE] = [0xb4bfca, 0x6b7888, 0xa2acb6, 0xaab8c8, 0x8a8f94] as const;
/** 塔頂、塔腳（水面上的基座頂）多高；兩根柱子離橋中線多遠：底、頂。 */
const [TOP, FOOT, LEG_LOW, LEG_HIGH] = [76, 3.4, 9.4, 7.4] as const;
/** 橋面半寬、樑深。 */
const [HALF, DEEP] = [8.2, 2.3] as const;
/** 變坡：中間是拋物線，離中心這麼遠以外是 4% 的直坡。 */
const CREST = 174;

/** 走了 s（中心 = 0，往東是正的）的地方，路面多高。 */
const deckAt = (s: number): number => {
  const far = Math.abs(s);
  return far < CREST ? 25.2 - (0.02 / CREST) * far * far : 25.2 - 0.02 * CREST - 0.04 * (far - CREST);
};
/** 走了 s、往北偏 off、多高。 */
const at = (s: number, off: number, y: number): Point => {
  const [[x, z], [alongX, alongZ]] = [BRIDGE.at, BRIDGE.along];
  return [x + s * alongX + off * alongZ, y, z + s * alongZ - off * alongX];
};
const every = (from: number, to: number, pitch: number): number[] => Array.from({ length: Math.floor((to - from) / pitch + 1e-6) + 1 }, (_, index) => from + index * pitch);

/** 塔上的光：橋面上與基座上各有一圈投光燈往上照，越高越淡。 */
const floodlit = (y: number): Uplight => {
  const light = y > 24 ? 0.26 + 1.25 * Math.exp(-(y - 24) / 17) : 0.14 + 0.75 * Math.exp(-(y - FOOT) / 8);
  return [0.66 * light, 0.86 * light, 1.12 * light, 1e5];
};

type Section = readonly [off: number, y: number, along: number, across: number];
/** 一段四角的柱子：兩頭的中心與半寬（沿著橋、橫著橋），中間切幾段，光才有漸層。 */
function shaft({ solid }: Skyline, s: number, ends: readonly [Section, Section], cuts: number): void {
  const ring = (t: number): [Vector3, Vector3, Vector3, Vector3] => {
    const [off, y, along, across] = ends[0].map((value, index) => value + ((ends[1][index] ?? value) - value) * t) as [number, number, number, number];
    return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => new Vector3(...at(s + a * along, off + b * across, y))) as [Vector3, Vector3, Vector3, Vector3];
  };
  for (let cut = 0; cut < cuts; cut += 1) {
    const [low, high] = [ring(cut / cuts), ring((cut + 1) / cuts)];
    solid.push(harboured(polygons([0, 1, 2, 3].map((side) => {
      const next = (side + 1) % 4;
      return [low[side], low[next], high[next], high[side]] as Vector3[];
    }), PYLON), HARBOUR.paint, floodlit));
  }
}

function pylon(city: Skyline, s: number): void {
  const { solid, detail } = city;
  const offAt = (y: number): number => LEG_LOW + ((LEG_HIGH - LEG_LOW) * (y - FOOT)) / (TOP - FOOT);
  for (const side of [-1, 1]) {
    shaft(city, s, [[side * offAt(FOOT), FOOT, 2.5, 1.9], [side * offAt(24), 24, 2.2, 1.7]], few(detail, 1, 2));
    shaft(city, s, [[side * offAt(24), 24, 2.2, 1.7], [side * LEG_HIGH, TOP, 1.5, 1.3]], few(detail, 2, 5));
    lamp(city, at(s, side * LEG_HIGH, TOP + 0.9), 0.5, RED);
    lamp(city, at(s, side * offAt(50) - 1.9, 50), 0.34, times(RED, 0.7));
  }
  // 橫樑：橋面底下、中間、塔頂。四面都要看得到底。
  for (const [y, deep] of [[20.6, 2.4], [51.5, 1.9], [72, 2.1]] as const) {
    const [low, high] = [y - deep / 2, y + deep / 2];
    const reach = offAt(y);
    const corner = (a: number, b: number, c: number): Vector3 => new Vector3(...at(s + a * 1.35, b * reach, c));
    solid.push(harboured(polygons([
      [corner(-1, -1, low), corner(1, -1, low), corner(1, 1, low), corner(-1, 1, low)],
      ...[-1, 1].map((a) => [corner(a, -1, low), corner(a, 1, low), corner(a, 1, high), corner(a, -1, high)]),
    ], PYLON, corner(0, 0, y)), HARBOUR.paint, floodlit));
  }
  // 水面上的基座：兩根柱子共用一塊，四角有燈，船才不會撞上來。
  const cap = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => [s + a * 9, b * 15] as const);
  for (const [index, [ahead, off]] of cap.entries()) {
    const [nextAhead, nextOff] = cap[(index + 1) % 4] ?? [0, 0];
    const side = sheet([at(ahead, off, 0), at(nextAhead, nextOff, 0), at(nextAhead, nextOff, FOOT), at(ahead, off, FOOT)], CONCRETE, 1);
    solid.push(harboured(side, HARBOUR.paint, [0.16, 0.2, 0.26, 1e5]));
  }
  lamp(city, at(s - 9, -15, FOOT + 0.8), 0.3, [0.2, 1.5, 0.7]);
  lamp(city, at(s + 9, -15, FOOT + 0.8), 0.3, [1.6, 0.16, 0.08]);
}

/** 斜張索上的光：靠近路面的那一段被路燈與投光燈照得最亮。 */
const cableLight = (y: number): Uplight => (y > 40 ? [0.18, 0.23, 0.3, 1e5] : [0.5, 0.63, 0.8, 1e5]);
/** 斜張索：塔上越高的那一根拉得越遠。 */
function cables({ solid, detail }: Skyline, s: number): void {
  for (const off of few(detail, [-7.6], [-7.6, 7.6])) {
    for (const way of [-1, 1]) {
      for (let index = 0; index < 10; index += 1) {
        const anchor = s + way * (8.5 + 6.1 * index);
        solid.push(ribbon(at(anchor, off, deckAt(anchor)), at(s + way * 1.2, off, 52.5 + 2.25 * index), few(detail, 0.45, 0.34), CABLE, cableLight));
      }
    }
  }
}

export function bridge(city: Skyline): void {
  const { solid, detail } = city;
  const stops = every(BRIDGE.from, 140, few(detail, 25, 12.5));
  for (const [index, s] of stops.slice(0, -1).entries()) {
    const next = stops[index + 1] ?? s;
    // 斷面：南邊的護欄、斜的腹板、底。
    for (const [[offA, downA], [offB, downB], color, light] of [
      [[-HALF, 0.4], [-HALF, -1.1], PARAPET, 0.3],
      [[-4.8, DEEP], [-HALF, 0.4], GIRDER, 0.16],
      [[4.8, DEEP], [-4.8, DEEP], GIRDER, 0.06],
    ] as const) {
      const [here, there] = [deckAt(s), deckAt(next)];
      const face = sheet([at(s, offA, here - downA), at(next, offA, there - downA), at(next, offB, there - downB), at(s, offB, here - downB)], color, next - s);
      solid.push(harboured(face, HARBOUR.paint, [0.8 * light, light, 1.3 * light, 1e5]));
    }
  }
  for (const s of [-BRIDGE.tower, BRIDGE.tower]) {
    pylon(city, s);
    cables(city, s);
  }
  // 引橋的橋墩：一根柱子，頭上一道帽樑。
  for (const s of [...every(-346, -136, 42), 137]) {
    const top = deckAt(s) - DEEP;
    solid.push(
      beam(at(s, 0, 0), at(s, 0, top - 1.8), 4, CONCRETE, [0.1, 0.12, 0.15, 1e5]),
      harboured(sheet([at(s - 1.4, -6, top - 2), at(s + 1.4, -6, top - 2), at(s + 1.4, -6, top), at(s - 1.4, -6, top)], CONCRETE, 1), HARBOUR.paint, [0.12, 0.14, 0.18, 1e5]),
    );
  }
  for (const s of every(BRIDGE.from, BRIDGE.to, BRIDGE.lamps)) {
    lamp(city, at(s, -HALF, deckAt(s) + 1.7), 0.42, times(WHITE, 1.3));
  }
  // 路燈：十公尺高，左右輪流。
  for (const [index, s] of every(-340, 130, 36.8).entries()) {
    const off = index % 2 === 0 ? -HALF : HALF;
    solid.push(ribbon(at(s, off, deckAt(s)), at(s, off, deckAt(s) + 10), 0.3, GIRDER, [0.2, 0.24, 0.3, 1e5]));
    lamp(city, at(s, off * 0.75, deckAt(s) + 10), 0.55, times(WARM, 1.5));
  }
  // 這一刻在橋上的幾台車：往西的看到尾燈，往東的看到頭燈。
  for (const [s, color] of [[-118, WHITE], [-31, RED], [18, WHITE], [26, WHITE], [97, RED]] as const) {
    lamp(city, at(s, -3, deckAt(s) + 1.5), 0.3, times(color, 0.8));
  }
}
