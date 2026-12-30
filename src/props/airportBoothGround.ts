// 4-6 票亭島旁邊的地面與進口的價目牌：柏油上切出來的感應線圈、車停下來付錢的地方滴的油，都是薄薄的一層；
// 價目牌站在進場車道南邊的花圃裡，朝街（西）。
import { type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { blot, place, trail, WEST, type AlleyParts } from './alleyKit';
import { AROUND, BLUE, LANE_Y, lit, PAY_X, TICKET_X } from './airportBoothKit';
import type { Rgb } from './interiorKit';
import { block, only, shade } from './partShapes';
import { lettering } from './signLetters';
import { panel, type BuildingOptions } from './storefrontKit';

/** 車道中間的 z（本地）：出場、進場。 */
const EXIT_LANE = -8.7;
const ENTRY_LANE = 7.7;

/** 八角形的感應線圈：切縫灌了瀝青，比旁邊的路面黑；引線切到島邊。 */
function loop(parts: AlleyParts, x: number, z: number, toIsland: number): void {
  const y = LANE_Y + 0.022;
  const [halfX, halfZ, cut] = [2.6, 3.4, 0.7];
  const ring = [[-halfX, cut - halfZ], [cut - halfX, -halfZ], [halfX - cut, -halfZ], [halfX, cut - halfZ], [halfX, halfZ - cut], [halfX - cut, halfZ], [cut - halfX, halfZ], [-halfX, halfZ - cut]] as const;
  const steady = (): number => 1;
  for (const [index, from] of ring.entries()) {
    const to = ring[(index + 1) % ring.length] ?? from;
    parts.stains.push(trail([[x + from[0], z + from[1]], [x + to[0], z + to[1]]], y, [0.05, 0.04], 0.75, steady));
  }
  parts.stains.push(trail([[x + halfX, z], [x + halfX + 0.8, z + Math.sign(toIsland - z) * 1.2], [x + halfX + 0.8, toIsland]], y, [0.05, 0.04], 0.75, steady));
}

export function laneGround(parts: AlleyParts, detail: VehicleDetail): void {
  loop(parts, -1.4, EXIT_LANE, -2.1);
  loop(parts, 24.2, ENTRY_LANE, 2.1);
  const rng = createRng(0x99);
  const y = LANE_Y + 0.024;
  for (const [x, z, count] of [[PAY_X + 1.5, EXIT_LANE + 0.4, 9], [TICKET_X - 1.6, ENTRY_LANE - 0.3, 8]] as const) {
    for (let drop = 0; drop < (detail === 'low' ? 2 : count); drop += 1) {
      parts.stains.push(blot(x + 5 * (rng() - 0.5), z + 1.9 * (rng() - 0.5), 0.3 + 1.1 * rng() ** 2, y, 0.25 + 0.3 * rng(), rng));
    }
  }
}

export interface RateWords {
  readonly title: string;
  /** 每一列的說明，跟 PRICES 對起來。 */
  readonly rows: readonly string[];
}
const PRICES = ['6', '28', '149', '149'] as const;
/** 價目牌的中心；板子的底與頂。 */
export const RATES = { x: -10.4, z: 16.6, half: 2.6, low: 2.9, high: 8.1 } as const;

const BACKING = 0x3d4345;

/** 錢的符號：S 中間一豎（字母表裡沒有）。 */
function dollars(price: string, right: number, y: number, z: number, height: number, detail: VehicleDetail): BufferGeometry[] {
  const wide = 0.72 * height * price.length;
  const sign = right - wide - 0.36 * height;
  return [
    lettering(price, { x: right - wide / 2, y, z, height, depth: 0, color: 0xffffff }, detail),
    lettering('S', { x: sign, y, z, height, depth: 0, color: 0xffffff }, detail),
    panel(sign - 0.045 * height, sign + 0.045 * height, y - 0.13 * height, y + 1.13 * height, z + 0.012, 0xffffff),
  ];
}

export function ratesBoard(parts: AlleyParts, { title, rows }: RateWords, options: BuildingOptions): void {
  const { x, z, half, low, high } = RATES;
  const [left, right] = [-half, half];
  place(parts, WEST, x, z, (side) => {
    for (const post of [left + 0.45, right - 0.45]) {
      side.metal.push(only(block(post - 0.13, post + 0.13, -0.15, high - 0.05, -0.62, -0.36, BACKING), ...AROUND, 'up'));
      side.stone.push(only(block(post - 0.42, post + 0.42, -0.15, 0.16, -0.91, -0.07, 0x8b877d), ...AROUND, 'up'));
    }
    side.trim.push(
      // 牌子的背面朝停車場：跟柱子一樣漆深灰，不搶票亭的亮。
      only(block(left, right, low, high, -0.36, 0, shade(BLUE, 0.55)), 'front', 'left', 'right', 'up', 'down'),
      only(block(left, right, low, high, -0.36, 0, BACKING), 'back'),
      ...[low + 0.9, high - 0.9].map((y) => only(block(left + 0.1, right - 0.1, y, y + 0.16, -0.46, -0.36, shade(BACKING, 1.25)), 'back', 'up', 'down')),
    );
    const on = (geometry: BufferGeometry, color: Rgb): void => { side.inside.push(lit(geometry, options, color)); };
    on(panel(left + 0.14, right - 0.14, low + 0.14, high - 0.14, 0.02, 0), [0.03, 0.085, 0.16]);
    on(panel(left + 0.14, right - 0.14, high - 1.2, high - 0.14, 0.05, 0), [1.15, 0.72, 0.07]);
    on(lettering(title, { x: 0, y: high - 0.98, z: 0.08, height: 0.62, depth: 0, color: 0 }, options.detail), [0.02, 0.02, 0.02]);
    for (const [row, words] of rows.entries()) {
      const y = high - 1.95 - row * 0.86;
      const text = lettering(words, { x: 0, y, z: 0.05, height: 0.3, depth: 0, color: 0 }, options.detail);
      // 說明靠左、價錢靠右。
      text.computeBoundingBox();
      on(text.translate(left + 0.36 - (text.boundingBox?.min.x ?? 0), 0, 0), [1.05, 1.08, 1.1]);
      for (const piece of dollars(PRICES[row] ?? '', right - 0.36, y - 0.04, 0.05, 0.4, options.detail)) {
        on(piece, [1.3, 1.05, 0.35]);
      }
      on(panel(left + 0.3, right - 0.3, y - 0.27, y - 0.24, 0.05, 0), [0.12, 0.22, 0.34]);
    }
  });
}
