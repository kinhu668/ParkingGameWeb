// 3-2 磚造車庫的木屋頂：東西向的大樑、架在樑上的南北向格柵、屋頂板、天窗。單位是英尺。
// 樑底 16.5 ft；16.3 ft 以下不能有大東西（跟車鏡頭在底下飛），貼著柱子或牆的除外。
import type { BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import type { AlleyParts } from './alleyKit';
import { grain, timber } from './backyardHouses';
import { at, BLACK_IRON, CUT_FACE, frosted, lines, SIDES, WOOD } from './brickGarageKit';
import { BACK, CEILING, DECK, FRONT, GIRDER_TOP, GIRDERS, LEFT, POSTS, RIGHT, ROOF, SHOP_POSTS, SKYLIGHT_TOP, SKYLIGHT_X, SKYLIGHT_Z } from './brickGarageLayout';
import { block, mixed, only, shade } from './partShapes';
import type { BuildingOptions } from './storefrontKit';

const WHITE = 0xcfc9ba;
/** 一根木頭有多舊：大多是同一種深褐色，偶爾一根後來換過的，淺一截。 */
const aged = (color: number, rng: Rng): number => (rng() < 0.05 ? mixed(color, 0xb08d62, 0.55) : color);

/** 樑在柱子上接：每一段自己的深淺。 */
function girders(parts: AlleyParts, rng: Rng): void {
  for (const { x0, x1, back, front, base = 0, top } of GIRDERS) {
    const z = (back + front) / 2;
    const joints = [...POSTS, ...SHOP_POSTS].filter((post) => Math.abs(post.z - z) < 0.6 && post.x > x0 + 2 && post.x < x1 - 2).map(({ x }) => x);
    const ends = [x0, ...joints.sort((a, b) => a - b), x1];
    for (const [index, from] of ends.slice(0, -1).entries()) {
      const to = ends[index + 1] ?? from;
      parts.wood.push(timber([from + 0.01, to - 0.01], [base, top], [back, front], aged(WOOD, rng), rng, 'front', 'back', 'down', 'left', 'right'));
    }
  }
}

/** 天窗的洞（x、z 的範圍）。 */
const OPENINGS = SKYLIGHT_X.flatMap(([x0, x1]) => SKYLIGHT_Z.map(([z0, z1]) => ({ x0, x1, z0, z1 })));
/** 洞的四周一圈雙拼的格柵。 */
const CURB = 0.3;

/** 格柵：每兩根樑之間一段，到了樑上左右錯開搭接（簡化版一根到底）；碰到天窗就斷在洞口的橫料上。 */
function joists(parts: AlleyParts, low: boolean, rng: Rng): void {
  const supports = low ? [BACK, FRONT] : [BACK, -51, -27, -9, 9, 27, 51, FRONT];
  const step = low ? 4 : 2;
  for (let x = LEFT + 1; x < RIGHT; x += step) {
    for (const [bay, from] of supports.slice(0, -1).entries()) {
      const to = supports[bay + 1] ?? from;
      const shift = bay % 2 === 0 ? 0.13 : -0.13;
      const [x0, x1] = [x + shift - 0.125, x + shift + 0.125];
      const color = aged(WOOD, rng);
      // 洞擋住的地方切掉。
      let pieces: [number, number][] = [[from - 0.4, to + 0.4]];
      for (const hole of OPENINGS) {
        if (x1 > hole.x0 - CURB && x0 < hole.x1 + CURB) {
          pieces = pieces.flatMap(([a, b]): [number, number][] =>
            b <= hole.z0 - CURB || a >= hole.z1 + CURB ? [[a, b]] : ([[a, hole.z0 - CURB], [hole.z1 + CURB, b]] as [number, number][]).filter(([c, d]) => d - c > 0.1),
          );
        }
      }
      parts.wood.push(...pieces.map(([a, b]) => timber([x0, x1], [GIRDER_TOP, CEILING], [Math.max(a, BACK), Math.min(b, FRONT)], color, rng, 'left', 'right', 'down')));
    }
  }
}

/** 屋頂板的底面：東西向一條一條，長短不一，接縫看得出來；剛好切到天窗的邊，太陽才不會從縫裡漏進來。 */
function boards(parts: AlleyParts, low: boolean, rng: Rng): void {
  const edges = lines(BACK - 1, FRONT, low ? 5 : 0.8, SKYLIGHT_Z.flat());
  for (const [index, z] of edges.slice(0, -1).entries()) {
    const next = edges[index + 1] ?? z;
    const middle = (z + next) / 2;
    const open = OPENINGS.filter((hole) => middle > hole.z0 && middle < hole.z1);
    let from = LEFT - 0.5;
    while (from < RIGHT + 0.5) {
      const inside = open.find((hole) => from >= hole.x0 - 0.01 && from < hole.x1 - 0.01);
      if (inside !== undefined) {
        from = inside.x1;
        continue;
      }
      const stop = Math.min(RIGHT + 0.5, ...open.filter((hole) => hole.x0 > from + 0.01).map((hole) => hole.x0));
      const length = (low ? 40 : 12) + 14 * rng();
      const to = stop - from < length + 4 ? stop : from + length;
      const tone = aged(mixed(WOOD, 0x8a7358, 0.3 * rng()), rng);
      parts.wood.push(grain(only(block(from, to, CEILING, CEILING + 0.1, z, next, shade(tone, 0.72 + 0.34 * rng())), 'down'), 0, rng));
      from = to;
    }
  }
  // 屋頂的防水層，在板子上面 0.5 ft：少了它，天光與太陽會從板縫、格柵的頂上漏進來。
  parts.wood.push(...DECK.map((area) => grain(at({ ...area, base: ROOF }, CUT_FACE, 'down'), 0, rng)));
}

/** 一格天窗：從格柵的底到木框的頂，四面釘白漆的木板；上面是鋼條與夾鐵絲的毛玻璃，髒的程度每格不同。 */
function skylight(parts: AlleyParts, { x0, x1, z0, z1 }: (typeof OPENINGS)[number], low: boolean, rng: Rng): void {
  const rows = low ? [GIRDER_TOP, SKYLIGHT_TOP] : [GIRDER_TOP, GIRDER_TOP + 0.95, CEILING, SKYLIGHT_TOP];
  for (const [index, y] of rows.slice(0, -1).entries()) {
    const top = rows[index + 1] ?? y;
    // 越往下越髒，頂上貼著玻璃的地方有水漬。
    const paint = (): number => shade(WHITE, (0.8 + 0.08 * index) * (0.92 + 0.12 * rng()));
    parts.wood.push(
      grain(only(block(x0 - 0.1, x0, y, top - 0.012, z0, z1, paint()), 'right'), 0, rng),
      grain(only(block(x1, x1 + 0.1, y, top - 0.012, z0, z1, paint()), 'left'), 0, rng),
      grain(only(block(x0, x1, y, top - 0.012, z0 - 0.1, z0, paint()), 'front'), 0, rng),
      grain(only(block(x0, x1, y, top - 0.012, z1, z1 + 0.1, paint()), 'back'), 0, rng),
    );
  }
  // 洞口四周的橫料（朝洞的那一面釘了白板，不畫）與底下的收邊。
  const lip = GIRDER_TOP - 0.06;
  for (const [a, b, c, d, away] of [[x0 - CURB, x1 + CURB, z0 - CURB, z0, 'back'], [x0 - CURB, x1 + CURB, z1, z1 + CURB, 'front'], [x0 - CURB, x0, z0, z1, 'left'], [x1, x1 + CURB, z0, z1, 'right']] as const) {
    // 左右兩根包到角上，從旁邊才不會看進洞裡。
    const reach = away === 'left' || away === 'right' ? CURB : 0;
    parts.wood.push(timber([a, b], [GIRDER_TOP, CEILING], [c - reach, d + reach], WOOD, rng, away), timber([a, b], [lip, GIRDER_TOP + 0.02], [c, d], shade(WHITE, 0.82), rng, 'down', ...(low ? [] : SIDES)));
  }
  const glass = SKYLIGHT_TOP - 0.05;
  const [columns, count] = [3, Math.max(2, Math.round((z1 - z0) / 4.5))];
  const at = (from: number, to: number, index: number, all: number): number => from + ((to - from) * index) / all;
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < count; row += 1) {
      const [px0, px1, pz0, pz1] = [at(x0, x1, column, columns), at(x0, x1, column + 1, columns), at(z0, z1, row, count), at(z0, z1, row + 1, count)];
      parts.inside.push(pane([px0, px1, pz0, pz1], glass, low, rng));
    }
  }
  // 簡化版的影子一格是 0.25 ft：桿子要粗一點，影子才不會斷成一串點。
  const thick = low ? 0.13 : 0.045;
  const bar = (a: number, b: number, c: number, d: number, high: number): void =>
    void parts.trim.push(only(block(a, b, glass - high, glass, c, d, BLACK_IRON), 'down', ...(low ? [] : b - a > d - c ? (['front', 'back'] as const) : (['left', 'right'] as const))));
  for (let column = 0; column <= columns; column += 1) {
    const x = at(x0, x1, column, columns);
    bar(Math.max(x0, x - thick), Math.min(x1, x + thick), z0, z1, 0.16);
  }
  for (let row = 0; row <= count; row += 1) {
    const z = at(z0, z1, row, count);
    bar(x0, x1, Math.max(z0, z - 0.8 * thick), Math.min(z1, z + 0.8 * thick), 0.1);
  }
}

/** 一片天窗玻璃：有幾片特別髒，有幾片後來換過、偏綠。 */
function pane([x0, x1, z0, z1]: readonly [number, number, number, number], y: number, low: boolean, rng: Rng): BufferGeometry {
  const luck = rng();
  const strength = luck < 0.12 ? 0.62 : 0.94 + 0.2 * rng();
  const light = luck > 0.92 ? ([1.02 * strength, 1.22 * strength, 1.2 * strength] as const) : ([1.12 * strength, 1.24 * strength, 1.38 * strength] as const);
  return frosted(x0, x1, z0, z1, light, low).rotateX(Math.PI / 2).translate(0, y, 0);
}

export function timberRoof(roof: AlleyParts, { detail }: BuildingOptions): void {
  const low = detail === 'low';
  const rng = createRng(0x3230);
  girders(roof, rng);
  joists(roof, low, rng);
  boards(roof, low, rng);
  for (const opening of OPENINGS) {
    skylight(roof, opening, low, rng);
  }
}
