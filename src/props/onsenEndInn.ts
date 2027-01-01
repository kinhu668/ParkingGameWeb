// 5-5 街的北端：一間四層樓的木造旅館把路堵住，一排一排的紙門都亮著，三層陽台與屋頂積著雪；
// 旁邊的河從一道石砌的攔砂壩流下來，南邊的下游有一座公路橋。都離得遠：做出看得到的那幾面就好。單位是英尺，座標是關卡的。
import { Vector3, type BufferGeometry } from 'three';
import { mToFt } from '../core/units';
import { turned } from './alleyKit';
import { tinge } from './backyardHouses';
import { glowing, type Rgb } from './interiorKit';
import { level, quad, sheet, spread } from './nightSouthKit';
import { GRANITE, type Mason } from './onsenStone';
import { block, only, polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { roofSnow, SNOW, snowCap } from './snowKit';
import type { BuildingOptions, Parts } from './storefrontKit';

/** 正面在哪裡、多寬多深；自己的座標：正面朝 +Z、牆面在 z = 0、中間是 x = 0。 */
const AT = { x: mToFt(-7.25), z: mToFt(-64) } as const;
const [HALF, DEEP] = [mToFt(15.5) / 2, mToFt(9)];
/** 各層的地板；最後一個是屋簷，屋脊再高多少。 */
const FLOORS = [10.83, 20.18, 29.53] as const;
const [EAVE, RISE] = [38.88, 11.8];
const BAYS = 8;
export const INN_BLOCK = { x0: AT.x - HALF, x1: AT.x + HALF, front: AT.z, back: AT.z - DEEP, top: EAVE + RISE / 2 } as const;

const [DARK, PLASTER, NAVY] = [0x3d2b1f, 0xb9ad92, 0x26345a];
/** 每一層四間房，一間兩個開間：紙門後面的燈有的亮、有的暗，有兩間沒開。 */
const ROOMS = [[1, 0.86, 1.08, 0.94], [0.92, 1.1, 0.05, 1], [1.04, 0.05, 0.9, 1.06]] as const;
const PAPER: Rgb = [1.12, 0.64, 0.25];

/** 自己亮著的東西；fall 是離燈遠近的明暗。 */
type Light = (piece: BufferGeometry, rgb: Rgb, scale: number, fall?: (x: number, y: number) => number) => void;

/** 人字屋頂正面的兩片破風板：從兩邊的簷口到屋脊。 */
const barge = (out: number, [eaves, peak]: Spot, tall: number, z: number): Vector3[][] =>
  [-1, 1].map((side) => {
    const corners = [new Vector3(side * out, eaves - tall, z), new Vector3(0, peak - tall, z), new Vector3(0, peak, z), new Vector3(side * out, eaves, z)];
    return side < 0 ? corners : corners.reverse();
  });

export function endInn(parts: Parts, { low, rng }: Mason, options: BuildingOptions): void {
  const inn: Parts = { ...parts, matte: [], stone: [], inside: [], gravel: [] };
  const power = options.lampsLit ? 1 : 0.4;
  const xs = spread(-HALF, HALF, BAYS);
  /** 一片一片朝前的木頭；離得遠，前後要隔開多一點才不會閃。 */
  const boards = (quads: Vector3[][], color: number): void => {
    inn.matte.push(polygons(quads, quads.map(() => shade(color, 0.85 + 0.3 * rng()))));
  };
  const light: Light = (piece, rgb, scale, fall = () => 1) => {
    inn.inside.push(tinge(glowing(piece, [rgb[0] * scale, rgb[1] * scale, rgb[2] * scale]), fall));
  };
  /** 一間房亮著的紙：靠近燈的地方亮一點。 */
  const paper = (x0: number, x1: number, y0: number, y1: number, z: number, scale: number): void => {
    const lamp = x0 + (x1 - x0) * (0.3 + 0.4 * rng());
    light(sheet(x0, x1, y0, y1, z, 0xffffff, low ? 2 : 4, 2), PAPER, scale * power, (x, y) => 1.12 - 0.032 * Math.hypot(x - lamp, 1.6 * (y1 - 1 - y)));
  };

  inn.matte.push(only(block(-HALF, HALF, 0, EAVE, -DEEP, 0, PLASTER), 'front', 'back', 'left', 'right'));
  // ── 樓上三層：紙門、木框、陽台 ──
  FLOORS.forEach((floor, storey) => {
    const [foot, head, rail] = [floor + 0.55, floor + 6.7, floor + 3];
    (ROOMS[storey] ?? []).forEach((scale, room) => {
      const [x0, x1] = [xs[2 * room] ?? 0, xs[2 * room + 2] ?? 0];
      paper(x0, x1, foot, head, 0.3, scale);
      light(sheet(x0, x1, floor + 7.1, floor + 8.1, 0.3, 0xffffff), PAPER, 0.5 * scale * power);
      if (!low) {
        // 紙門的木格背著光。
        const cells = spread(x0, x1, 6).slice(0, -1).flatMap((x) => [quad(x + 0.66, x + 0.74, foot, head, 0.6), quad(x + 1.38, x + 1.46, foot, head, 0.6)]);
        const lines = [1, 2, 3].map((row) => quad(x0, x1, foot + (row * (head - foot)) / 4 - 0.04, foot + (row * (head - foot)) / 4 + 0.04, 0.6));
        light(polygons([...cells, ...lines, quad(x0, x1, foot, foot + 0.6, 0.6)], 0xffffff), [0.36, 0.17, 0.06], scale * power);
      }
    });
    boards([
      ...xs.map((x) => quad(x - 0.3, x + 0.3, floor, floor + 9.2, 0.9)),
      ...spread(-HALF, HALF, low ? BAYS * 2 : BAYS * 3).filter((_, index) => index % (low ? 2 : 3) !== 0).map((x) => quad(x - 0.11, x + 0.11, foot, head, 0.85)),
      quad(-HALF, HALF, head, floor + 7.1, 0.88), quad(-HALF, HALF, floor + 8.1, floor + 8.5, 0.88),
    ], DARK);
    // 陽台：地板、柱子、扶手、一根一根的欄杆。窗裡的光照亮地板與上一層的底面。
    inn.matte.push(
      only(block(-HALF - 0.4, HALF + 0.4, floor - 0.5, floor, 0, 3.4, DARK), 'front', 'up', 'left', 'right'),
      only(block(-HALF - 0.4, HALF + 0.4, rail - 0.2, rail, 3.1, 3.35, DARK), 'front', 'up', 'down', 'left', 'right'),
      ...xs.map((x) => only(block(x - 0.2, x + 0.2, floor, floor + 9, 3, 3.3, shade(DARK, 0.8 + 0.3 * rng())), 'front', 'left', 'right')),
    );
    boards(spread(-HALF, HALF, low ? 24 : 72).map((x) => quad(x - 0.09, x + 0.09, floor, rail - 0.2, 3.2)), DARK);
    light(level(-HALF, HALF, 0, 3.3, floor - 0.52, 0xffffff, 1, 1, false), PAPER, 0.1 * power);
    light(level(-HALF, HALF, 0.9, 3, floor + 0.3, 0xffffff, 1, 1), PAPER, 0.12 * power);
    for (const [y, wide] of ([[rail, 0.42], [floor, 0.6]] as const).slice(0, low ? 1 : 2)) {
      inn.gravel.push(snowCap({ low: true, rng }, [[-HALF - 0.4, y, 3.21], [HALF + 0.4, y, 3.21]], wide, 0.38));
    }
  });
  // ── 一樓：石頭的牆腳、格子窗、中間的玄關 ──
  inn.stone.push(only(block(-HALF - 0.2, HALF + 0.2, 0, 1.4, 0, 0.7, GRANITE), 'front', 'up', 'left', 'right'));
  for (const [first, last] of [[0, 3], [5, 8]] as const) {
    const [x0, x1] = [xs[first] ?? 0, xs[last] ?? 0];
    paper(x0, x1, 2.2, 8.2, 0.3, 0.82);
    boards([
      ...spread(x0, x1, 3).map((x) => quad(x - 0.3, x + 0.3, 1.4, 10.3, 0.92)),
      ...spread(x0, x1, low ? 12 : 39).map((x) => quad(x - 0.09, x + 0.09, 2.2, 8.2, 0.7)), quad(x0, x1, 8.2, 8.7, 0.9), quad(x0, x1, 1.4, 2.2, 0.9),
    ], DARK);
  }
  const [left, right] = [xs[3] ?? 0, xs[5] ?? 0];
  light(sheet(left, right, 0.3, 9.4, 0.3, 0xffffff, 4, 3), [1.5, 1.02, 0.52], 0.95 * power, (x, y) => 1.15 - 0.05 * Math.hypot(x, y - 8));
  boards([-1, 1].flatMap((side) => [quad(side * 3.2 - 0.12, side * 3.2 + 0.12, 0.3, 9, 0.7), quad(side * 6.2 - 0.35, side * 6.2 + 0.35, 0.3, 10.3, 0.95)]), DARK);
  // 玄關的唐破風用一個小人字頂代替，下面掛著暖簾與兩盞燈籠。
  const porch: readonly Spot[] = [[-9.4, 9.5], [0, 12.9], [9.4, 9.5]];
  inn.gravel.push(roofSnow({ low, rng }, { along: 'z', span: [3.6, 9.4], line: porch, thick: 1.05 }));
  inn.matte.push(
    polygons(barge(9.4, [9.5, 12.9], 1.1, 9.2), shade(DARK, 1.3)),
    ...[-1, 1].map((side) => only(block(side * 7.6 - 0.36, side * 7.6 + 0.36, 0, 10, 8, 8.7, DARK), 'front', 'left', 'right')),
    only(block(-7.6, 7.6, 8.4, 9.3, 8.1, 8.6, DARK), 'front', 'down', 'up'),
    ...[-1, 0, 1].map((side) => only(block(side * 4.6 - 2.2, side * 4.6 + 2.2, 5.6, 8.4, 8, 8.1, NAVY), 'front', 'back')),
    ...[-1, 0, 1].map((side) => {
      const round = (turn: number): Vector3 => new Vector3(side * 4.6 + 0.8 * Math.cos(turn), 7 + 0.8 * Math.sin(turn), 8.4);
      return polygons([Array.from({ length: 10 }, (_, index) => round((index * Math.PI) / 5))], 0xd9d2c0);
    }),
  );
  for (const side of [-1, 1]) {
    light(turned([[0.32, 0], [0.66, 0.35], [0.74, 0.95], [0.66, 1.55], [0.32, 1.9]], side * 9, 5.9, 8.4, 0xffffff, low ? 6 : 10), [2.1, 1.35, 0.62], power);
  }
  gable(inn, { low, rng }, light, power);
  eastWall(inn, { low, rng }, light, power);
  for (const kind of ['matte', 'stone', 'inside', 'gravel'] as const) {
    parts[kind].push(...inn[kind].map((piece) => piece.translate(AT.x, 0, AT.z)));
  }
}

/** 山牆與屋頂：露出來的樑柱、兩扇亮著的小窗、破風板、簷底、厚厚的雪。 */
function gable(inn: Parts, { low, rng }: Mason, light: Light, power: number): void {
  const [out, front] = [HALF + 3.4, 5];
  const at = (x: number): number => EAVE + RISE * (1 - Math.abs(x) / HALF);
  const face = (points: readonly Spot[], z: number): Vector3[] => points.map(([x, y]) => new Vector3(x, y, z));
  inn.matte.push(
    polygons([face([[-HALF, EAVE], [HALF, EAVE], [0, at(0)]], 0)], PLASTER),
    polygons([face([[HALF, EAVE], [-HALF, EAVE], [0, at(0)]], -DEEP)], PLASTER),
    polygons([
      ...[-0.66, -0.33, 0, 0.33, 0.66].map((t) => quad(t * HALF - 0.32, t * HALF + 0.32, EAVE, at(t * HALF) - 0.4, 0.4)),
      quad(-HALF, HALF, EAVE - 0.5, EAVE + 0.4, 0.6), quad(-0.56 * HALF, 0.56 * HALF, EAVE + 0.42 * RISE, EAVE + 0.42 * RISE + 0.6, 0.5),
      ...barge(out, [at(out), at(0)], 1.6, front),
    ], shade(DARK, 1.15)),
  );
  for (const side of [-1, 1]) {
    // 簷底：窗裡的光往上照。
    const under = [new Vector3(side * out, at(out) - 0.1, front), new Vector3(0, at(0) - 0.1, front), new Vector3(0, at(0) - 0.1, 0), new Vector3(side * out, at(out) - 0.1, 0)];
    light(polygons([side < 0 ? under.reverse() : under], 0xffffff), PAPER, 0.035 * power);
    light(sheet(side * 4.2 - 1.5, side * 4.2 + 1.5, EAVE + 1.1, EAVE + 4, 0.35, 0xffffff), PAPER, 0.8 * power);
  }
  inn.gravel.push(roofSnow({ low, rng }, { along: 'z', span: [-DEEP - 2.4, front + 0.3], line: [[-out, at(out)], [0, at(0)], [out, at(out)]], thick: 1.9 }));
}

/** 朝河的東牆：灰泥牆露出樑柱，一扇一扇的小窗。 */
function eastWall(inn: Parts, { low, rng }: Mason, light: Light, power: number): void {
  const [turn, move] = [Math.PI / 2, HALF];
  const put = (piece: BufferGeometry): BufferGeometry => piece.rotateY(turn).translate(move, 0, 0);
  const zs = spread(0.2, DEEP - 0.2, 4);
  inn.matte.push(put(polygons([
    ...zs.map((z) => quad(z - 0.3, z + 0.3, 0, EAVE, 0.45)),
    ...[1.2, ...FLOORS, EAVE - 0.7].map((y) => quad(0, DEEP, y - 0.35, y + 0.35, 0.5)),
  ], shade(DARK, 1.05))));
  [1.6, ...FLOORS].forEach((floor) => {
    for (const [index, z] of zs.slice(0, -1).entries()) {
      if (rng() < 0.8) {
        const [z0, z1, y0, y1] = [z + 1.9, z + 5.6, floor + 2.7, floor + 6.4];
        light(put(sheet(z0, z1, y0, y1, 0.35, 0xffffff)), PAPER, (rng() < 0.78 ? 0.7 + 0.35 * rng() : 0.05) * power);
        inn.matte.push(put(polygons([
          quad((z0 + z1) / 2 - 0.09, (z0 + z1) / 2 + 0.09, y0, y1, 0.7),
          ...(low ? [] : [quad(z0, z1, (y0 + y1) / 2 - 0.07, (y0 + y1) / 2 + 0.07, 0.7), quad(z0 - 0.25, z1 + 0.25, y0 - 0.25, y0, 0.75)]),
        ], shade(DARK, 0.9 + 0.05 * index))));
      }
    }
  });
}

/** 河的兩頭。北：石砌的攔砂壩，水從中間的缺口落下來；南：一座公路橋。 */
export function riverEnds(parts: Parts, { low, rng }: Mason): void {
  const [north, south, west, east] = [-262, 252, -3, 41];
  const crest: readonly Spot[] = [[west, 6.4], [9.5, 5.6], [12, 1.6], [26, 1.6], [28.5, 5.8], [east, 6.6]];
  // 壩面往後斜；一層一層的石頭。
  const rows = low ? 3 : 7;
  const topAt = (x: number): number => {
    const next = crest.findIndex(([at]) => at >= x);
    const [[x0, y0], [x1, y1]] = [crest[Math.max(0, next - 1)] ?? [0, 0], crest[Math.max(0, next)] ?? [0, 0]];
    return x1 === x0 ? y1 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  };
  const face = (x: number, y: number): Vector3 => new Vector3(x, y, north + 0.22 * (6 - y));
  const stones: Vector3[][] = [];
  for (let row = 0; row < rows; row += 1) {
    const [y0, y1] = [-8 + (15 * row) / rows, -8 + (15 * (row + 1)) / rows];
    for (let x = west; x < east - 0.1;) {
      const next = Math.min(east, x + (low ? 11 : 2.6 + 2.4 * rng()));
      const [a, b] = [Math.min(y1, topAt(x)), Math.min(y1, topAt(next))];
      if (a > y0 + 0.3 && b > y0 + 0.3) {
        stones.push([face(x, y0), face(next, y0), face(next, b), face(x, a)]);
      }
      x = next;
    }
  }
  parts.stone.push(polygons(stones, stones.map(() => shade(GRANITE, 0.5 + 0.3 * rng()))));
  // 落下來的水：一道一道白的。
  const falls = spread(12.4, 25.6, low ? 5 : 16);
  parts.matte.push(polygons(falls.slice(1).flatMap((x, index) => {
    const [from, y] = [falls[index] ?? 0, 1.5 - 0.2 * rng()];
    return [[new Vector3(from, -7.3, north + 3.6), new Vector3(x - 0.12, -7.3, north + 3.6), new Vector3(x - 0.12, y, north + 1.5), new Vector3(from, y, north + 1.5)]];
  }), falls.slice(1).map(() => shade(0xb9c6d6, 0.6 + 0.4 * rng()))));
  parts.gravel.push(
    snowCap({ low: true, rng }, [[west, 6.3, north + 0.4], [9.4, 5.5, north + 0.4]], 3.4, 1.3),
    snowCap({ low: true, rng }, [[28.6, 5.7, north + 0.4], [east, 6.5, north + 0.4]], 3.4, 1.3),
    // 壩後面的河床也是雪。
    only(block(west - 14, east + 14, -9, 1.2, north - 40, north, SNOW), 'up'),
  );
  // 公路橋：兩道鋼筋混凝土的梁、欄杆、雪。
  parts.stone.push(
    block(-6, 44, -2.4, 0.3, south, south + 14, shade(GRANITE, 0.8)),
    ...[south + 0.2, south + 13].map((z) => block(-6, 44, 0.3, 3.2, z, z + 0.8, shade(GRANITE, 1.02))),
    ...[-6, 37.6].map((x) => block(x, x + 6, -9, 0.2, south - 2, south + 16, shade(GRANITE, 0.62))),
  );
  parts.gravel.push(
    ...[south + 0.6, south + 13.4].map((z) => snowCap({ low: true, rng }, [[-6, 3.18, z], [44, 3.18, z]], 1.1, 0.7)),
    only(block(-6, 44, 0.2, 0.42, south + 1, south + 13, SNOW), 'up'),
  );
}
