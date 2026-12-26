// 電影院門口的廣場（cinemaFront.ts）：圓角的售票亭、紅地毯與圍繩、壁燈、盆栽與長椅。用關卡的座標（英尺），廣場的地面是 floor。
import { CircleGeometry, CylinderGeometry, LatheGeometry, PlaneGeometry, Vector2, Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { tinge } from './backyardHouses';
import { BRASS, bulbs, dim, glowSheet, GRANITE, halfRound, IVORY, neonTube, outOf, OXBLOOD, pointAt, polished, roundedFront, sweep, walkAlong } from './cinemaKit';
import { lit, person, type Lamp } from './cinemaLobby';
import { glowing, item, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import { block, only, type Point } from './partShapes';
import { lettering } from './signLetters';
import { addParts, bench, createParts, panel, pottedShrub, tube, type BuildingBlock, type BuildingOptions, type Parts } from './storefrontKit';
import { pipe } from './tubes';
import { polygons, shade } from './victorianHouse';

const VELVET = 0x8e1420;
/** 磨亮的黃銅的底色：明暗由 polished 算。 */
const SHINY = shade(BRASS, 1.35);

// ── 售票亭 ───────────────────────────────────────────────────────────────

/** 檯面與玻璃的上緣。 */
const COUNTER_FT = 3.7;
const LINTEL_FT = 7.2;
const BOOTH_LAMPS: readonly Lamp[] = [
  { at: [77, 7, -33.2], light: [1.7, 1.12, 0.58], reach: 3.2 },
  { at: [75.4, 5, -32.4], light: [0.5, 0.34, 0.18], reach: 2.5 },
];

/** 玻璃後面：亮的後牆、價目表、收銀機與售票員。 */
function boothRoom(parts: Parts, { x0, x1, back, front }: BuildingBlock, floor: number, { detail, lampsLit }: BuildingOptions): void {
  const low = detail === 'low';
  const power = lampsLit ? (low ? 0.75 : 1.2) : 0.4;
  const middle = (x0 + x1) / 2;
  const [left, right, wall] = [x0 + 0.35, x1 - 0.35, back + 0.3];
  parts.inside.push(
    glowSheet(left, right, COUNTER_FT - 0.2, LINTEL_FT, wall, 6, 4, (u, v): Rgb => {
      const lamp = power * (0.22 + 0.6 * Math.max(0, 1 - Math.hypot((u - 0.5) * 1.5, (v - 0.9) * 0.9)));
      return [1.15 * lamp, 0.74 * lamp, 0.36 * lamp];
    }),
    glowing(only(block(left, right, LINTEL_FT - 0.08, LINTEL_FT - 0.05, wall, front - 0.6, 0), 'down'), dim([1.9, 1.3, 0.68], power)),
  );
  // 價目表與一張小海報。
  for (const [x, wide, color] of [[middle - 1.7, 0.62, [0.05, 0.16, 0.13]], [middle + 1.75, 0.5, [0.62, 0.1, 0.05]]] as const) {
    parts.inside.push(glowing(panel(x - wide, x + wide, 4.9, 6.7, wall + 0.02, 0), dim(color, power)));
    for (const y of [5.1, 5.4, 5.7, 6, 6.35]) {
      parts.inside.push(glowing(panel(x - wide * 0.75, x + wide * (y > 6.2 ? 0.75 : 0.35), y, y + (y > 6.2 ? 0.2 : 0.1), wall + 0.03, 0), dim([1.3, 1.08, 0.72], power)));
    }
  }
  parts.inside.push(
    ...lit(
      [
        item(left, right, COUNTER_FT - 0.12, COUNTER_FT, wall, front - 0.4, 0x6a3a22),
        item(middle - 2.2, middle - 1.2, COUNTER_FT, COUNTER_FT + 0.55, front - 2.4, front - 1.4, 0x3a2a20),
        item(middle - 2.1, middle - 1.3, COUNTER_FT + 0.55, COUNTER_FT + 1.05, front - 2.4, front - 1.9, 0xb08d4a),
        // 紅背心與領結。
        item(middle - 0.32, middle + 0.52, 3.2, 4.85, front - 2.86, front - 2.76, 0x8f161b),
        item(middle - 0.02, middle + 0.22, 5.2, 5.32, front - 2.9, front - 2.8, 0x14100f),
        ...person({ x: middle + 0.1, z: front - 3.1, turn: 0, tall: 1, shirt: 0xe0d3b8, pants: 0x1b1b1e, hair: 0x24150e }, floor, low),
      ],
      power,
      BOOTH_LAMPS,
    ),
  );
  parts.enamel.push(only(block(middle + 0.9, middle + 1.5, COUNTER_FT, COUNTER_FT + 0.3, front - 1.6, front - 1.1, BRASS), 'front', 'left', 'right', 'up'));
}

/** 售票亭：黑石踢腳、酒紅琺瑯鑲黃銅條、三面玻璃，頂上一圈小燈泡與霓虹。 */
export function ticketBooth(parts: Parts, box: BuildingBlock, floor: number, tickets: string, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const { x0, x1, back, front, top } = box;
  const [steps, round] = low ? [3, 2] : [7, 4];
  const edge = roundedFront(x0 + 0.16, x1 - 0.16, back, front - 0.16, 1.5, steps);
  parts.enamel.push(
    sweep(edge, [[-0.05, 0], [-0.05, floor + 0.45]], GRANITE),
    sweep(edge, [[0, floor + 0.45], [0, COUNTER_FT - 0.1]], OXBLOOD),
    sweep(edge, [[0.02, LINTEL_FT + 0.1], [0.02, 8.5], [-0.3, 8.56], [-0.3, top]], OXBLOOD),
    polygons([edge.map((station) => pointAt(station, -0.3, top))], OXBLOOD, new Vector3((x0 + x1) / 2, 0, (back + front) / 2)),
    polished(sweep(edge, [[-0.25, COUNTER_FT - 0.1], [0.16, COUNTER_FT - 0.1], [0.16, COUNTER_FT + 0.03], [-0.25, COUNTER_FT + 0.03]], SHINY)),
    polished(sweep(edge, [[-0.12, LINTEL_FT - 0.06], [0.16, LINTEL_FT - 0.06], [0.16, LINTEL_FT + 0.1], [0.02, LINTEL_FT + 0.1]], SHINY)),
    ...(low ? [2.05] : [1.45, 2.05, 2.65]).map((y) => polished(sweep(edge, halfRound(0, y, 0.06, round), SHINY, true))),
    polished(sweep(edge, halfRound(0.02, 8.46, 0.07, round), SHINY, true)),
  );
  parts.glass.push(sweep(edge, [[-0.08, COUNTER_FT + 0.03], [-0.08, LINTEL_FT - 0.06]], 0xffffff));
  const corners = [0, 1, steps + 1, steps + 2, 2 * steps + 2, 2 * steps + 3].flatMap((index) => edge[index] ?? []).map((station) => pointAt(station, -0.08, 0));
  const middle = (x0 + x1) / 2;
  for (const { x, z } of [...corners, { x: middle - 1.25, z: front - 0.24 }, { x: middle + 1.25, z: front - 0.24 }]) {
    parts.enamel.push(tube(0.055, 0.055, LINTEL_FT - COUNTER_FT, x, COUNTER_FT, z, BRASS, low ? 3 : 6));
  }
  // 說話的銅片（上面一圈小孔，在售票員旁邊，不擋臉）與遞票的銅盤。
  const [speakX, speakY] = [middle - 0.66, 4.7];
  parts.enamel.push(
    tinted(new CircleGeometry(0.22, low ? 6 : 14).translate(speakX, speakY, front - 0.21), BRASS),
    ...(low ? [] : Array.from({ length: 7 }, (_, hole) => {
      const [angle, reach] = [(hole * Math.PI) / 3, hole === 6 ? 0 : 0.13];
      return tinted(new CircleGeometry(0.03, 5).translate(speakX + reach * Math.cos(angle), speakY + reach * Math.sin(angle), front - 0.2), 0x1c130c);
    })),
    only(block(middle - 0.55, middle + 0.55, COUNTER_FT + 0.03, COUNTER_FT + 0.08, front - 0.75, front - 0.12, shade(BRASS, 1.2)), 'front', 'left', 'right', 'up'),
  );
  parts.letters.push(lettering(tickets, { x: middle, y: LINTEL_FT + 0.32, z: front - 0.14, height: 0.74, depth: 0.07, color: 0xf3dfae, tracking: 0.2 }, options.detail));
  parts.inside.push(
    neonTube(edge.map((station) => pointAt(station, -0.17, 8.76)), 0.055, 'sea', options),
    bulbs(walkAlong(edge, low ? 1.3 : 0.62).map((station) => ({ point: pointAt(station, 0.16, LINTEL_FT + 0.02), out: outOf(station) })), low ? 0.1 : 0.065, options),
  );
  boothRoom(parts, box, floor, options);
}

// ── 紅地毯與圍繩 ─────────────────────────────────────────────────────────

/** 紅地毯：踩過的絨毛深淺不一，兩邊一條金線。 */
export function redCarpet(parts: Parts, [x0, x1, back, front]: readonly [number, number, number, number], floor: number, { detail }: BuildingOptions): void {
  const rng = createRng(0x2ed);
  const [columns, rows] = detail === 'low' ? [4, 7] : [9, 24];
  const pile = new PlaneGeometry(x1 - x0, front - back, columns, rows).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, floor + 0.05, (back + front) / 2);
  parts.matte.push(
    // 中間踩得比較舊。
    tinge(tinted(pile, 0xa0141c), (x) => (0.78 + 0.3 * rng()) * (1 - 0.16 * Math.exp(-(((x - (x0 + x1) / 2) / 1.6) ** 2)))),
    only(block(x0, x1, floor, floor + 0.05, back, front, 0x5c0d12), 'front', 'left', 'right'),
    ...[x0 + 0.3, x1 - 0.46].map((x) => only(block(x, x + 0.16, floor, floor + 0.056, back, front, 0xc79a45), 'up')),
  );
}

/** 地毯兩旁的銅柱，柱子之間垂著酒紅的絨繩。 */
export function ropeStands(parts: Parts, xs: readonly number[], [first, last]: readonly [number, number], floor: number, { detail }: BuildingOptions): void {
  const low = detail === 'low';
  const count = low ? 4 : 5;
  const profile = low
    ? [[0.52, 0], [0.08, 0.18], [0.08, 2.95], [0.19, 3.17], [0, 3.38]]
    : [[0.58, 0], [0.58, 0.07], [0.4, 0.17], [0.075, 0.32], [0.075, 2.8], [0.13, 2.84], [0.07, 2.98], [0.18, 3.16], [0.14, 3.36], [0, 3.42]];
  for (const x of xs) {
    const zs = Array.from({ length: count }, (_, index) => first + ((last - first) * index) / (count - 1));
    for (const [index, z] of zs.entries()) {
      parts.enamel.push(polished(tinted(new LatheGeometry(profile.map(([radius = 0, y = 0]) => new Vector2(radius, y)), low ? 4 : 12).translate(x, floor, z), SHINY)));
      const next = zs[index + 1];
      if (next !== undefined) {
        const points = low ? 4 : 11;
        const rope = Array.from({ length: points }, (_, step): Point => {
          const t = step / (points - 1);
          return [x, floor + 2.88 - 3.1 * t * (1 - t), z + (next - z) * t];
        });
        parts.matte.push(pipe(rope, 0.075, VELVET, low ? 3 : 6, 'open'));
      }
    }
  }
}

// ── 牆邊 ─────────────────────────────────────────────────────────────────

/** 壁燈：半圓的雪花石燈罩，三道黃銅箍。牆面在 z。 */
export function sconce(parts: Parts, x: number, y: number, z: number, { detail, lampsLit }: BuildingOptions): void {
  const low = detail === 'low';
  const half = (radius: number, height: number, from: number): BufferGeometry =>
    new CylinderGeometry(radius, radius * 0.86, height, low ? 4 : 9, 1, true, -Math.PI / 2, Math.PI).translate(x, from + height / 2, z);
  parts.inside.push(glowing(tinted(half(0.44, 2.4, y), 0xffffff), lampsLit ? [2.5, 1.72, 0.86] : [0.6, 0.57, 0.5]));
  for (const dy of [-0.14, 1.12, 2.36]) {
    parts.enamel.push(tinted(half(dy > 0 ? 0.52 : 0.46, 0.16, y + dy), BRASS));
  }
  parts.enamel.push(tinted(half(0.24, 0.5, y - 0.62), BRASS), only(block(x - 0.62, x + 0.62, y - 0.9, y + 3, z, z + 0.06, IVORY), 'front', 'left', 'right', 'up', 'down'));
}

/** 玻璃前面的盆栽與長椅。wall 是牆面的 z。 */
export function planters(parts: Parts, pots: readonly number[], benches: readonly number[], wall: number, floor: number, { detail }: BuildingOptions): void {
  const unit = createParts();
  for (const [index, x] of pots.entries()) {
    pottedShrub(unit, x, 1.5, 1.05, 0x23262a, 0x3f6a35, detail, 810 + index);
  }
  for (const x of benches) {
    bench(unit, x);
  }
  addParts(parts, unit, (piece) => piece.translate(0, floor, wall));
}
