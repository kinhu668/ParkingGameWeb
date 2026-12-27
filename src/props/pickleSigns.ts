// PICKLE ROCKET 屋頂上的兩塊招牌：正門上方架高的綠色燈箱（朝停車場），與東邊屋簷上一個一個站著的霓虹字（朝點餐車道）。
import { Vector3 } from 'three';
import { createRng } from '../core/rng';
import { EAST, place, turned, type AlleyParts } from './alleyKit';
import { tinge } from './backyardHouses';
import { bulbs, glowSheet, dim } from './cinemaKit';
import { frameTube } from './neonTubes';
import { neonTube, neonWord, slab, spread } from './nightSouthKit';
import { bar, block, only, rod, shade, type Point } from './partShapes';
import { CHROME, CREAM, RED, ROOF, roofAt, WHITE } from './pickleKit';
import { lettering } from './signLetters';
import type { BuildingOptions } from './storefrontKit';

/** 正門上方的燈箱。 */
const BOARD = { half: 13.3, y0: 19.7, y1: 24, back: 2.3, front: 3.1 } as const;
/** 屋簷上的字：離店的中線多遠、字底多高、字高；中心在牆的哪裡（z）。 */
export const EAVE_SIGN = { x: ROOF.half - 0.25, y: 13.1, height: 2.35, z: -27.5, half: 10.6 } as const;

/** 星芒：一支一支長短不同的細桿，尖端是燈泡。 */
function starburst(parts: AlleyParts, [x, y, z]: Point, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const rng = createRng(0x57a2);
  const count = low ? 9 : 15;
  const tips = Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2 + 0.2 * rng();
    const reach = index % 2 === 0 ? 2.1 + 0.5 * rng() : 1.2 + 0.3 * rng();
    const out = new Vector3(Math.cos(angle), Math.sin(angle), 0.5 * (rng() - 0.4)).normalize();
    return { point: new Vector3(x, y, z).addScaledVector(out, reach), out };
  });
  parts.steel.push(...tips.map(({ point }) => rod([x, y, z], point.toArray(), 0.055, 0.03, CHROME, low ? 3 : 5)));
  parts.enamel.push(turned([[0, -0.42], [0.3, -0.3], [0.42, 0], [0.3, 0.3], [0, 0.42]], x, y, z, RED, low ? 6 : 12));
  parts.inside.push(bulbs(tips, 0.17, options));
}

/** 正門上方：綠色的燈箱、奶油色的字、一圈紅色霓虹；兩根柱子從折板上來，後面有斜撐。 */
function frontBoard(parts: AlleyParts, name: string, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const { half, y0, y1, back, front } = BOARD;
  parts.trim.push(only(block(-half, half, y0, y1, back, front, WHITE), 'left', 'right', 'up', 'down', 'back'));
  parts.steel.push(slab(-half - 0.08, half + 0.08, y0 - 0.08, y0 + 0.14, front - 0.2, front + 0.1, CHROME), slab(-half - 0.08, half + 0.08, y1 - 0.14, y1 + 0.08, front - 0.2, front + 0.1, CHROME));
  parts.steel.push(...[-1, 1].map((side) => slab(side * half - 0.12, side * half + 0.12, y0, y1, front - 0.2, front + 0.1, CHROME)));
  // 燈箱裡是一排直的燈管：每隔一段亮一點，四邊暗。
  parts.inside.push(
    glowSheet(-half, half, y0, y1, front, low ? 12 : 36, low ? 2 : 4, (u, v) =>
      dim([0.03, 0.21, 0.055], (options.lampsLit ? 1 : 0.45) * (0.75 + 0.2 * Math.cos(u * 12 * Math.PI) + 0.75 * Math.sin(v * Math.PI))),
    ),
  );
  parts.letters.push(lettering(name, { x: 0, y: y0 + 0.82, z: front + 0.05, height: 2.66, depth: 0.3, color: 0xf0e4c6 }, options.detail));
  const { points } = frameTube(-half + 0.34, half - 0.34, y0 + 0.36, y1 - 0.36, 0.4, options.detail);
  parts.inside.push(neonTube(points.map(([x, y]): Point => [x, y, front + 0.16]), 0.065, 'red', options, true));
  for (const side of [-1, 1]) {
    const x = side * 8.4;
    parts.trim.push(
      block(x - 0.22, x + 0.22, roofAt(x) - 0.5, y1 - 0.3, back - 0.5, back, WHITE),
      bar([x, y1 - 0.8, back - 0.25], [x, roofAt(x), back - 7], 0.26, shade(WHITE, 0.92)),
      bar([x, y0 + 0.3, back - 0.25], [x, roofAt(x) + 0.4, back - 3.6], 0.2, shade(WHITE, 0.92)),
    );
  }
  // 背面：鐵皮的接縫與檢修門。
  parts.trim.push(...spread(-half, half, 6).slice(1, -1).map((x) => only(block(x - 0.06, x + 0.06, y0, y1, back - 0.07, back, shade(WHITE, 0.7)), 'back', 'left', 'right')));
  starburst(parts, [-half - 0.2, y1 + 0.5, front + 0.3], options);
}

/** 東邊屋簷上的字：紅色琺瑯的字殼，正面嵌著白色的霓虹管，站在兩道鋼管上，往後撐到折板。 */
function eaveLetters(parts: AlleyParts, name: string, options: BuildingOptions): void {
  const { x, y, z, height, half } = EAVE_SIGN;
  place(parts, EAST, x, z, (side) => {
    side.enamel.push(lettering(name, { x: 0, y, z: 0.02, height, depth: 0.3, color: RED }, options.detail));
    // 暖白的管子，不要亮到把紅色的字殼蓋掉。
    side.inside.push(...neonWord(name, 0, y, 0.42, height, 'white', options, 0.13).map((tube) => tinge(tube, () => [0.56, 0.45, 0.31])));
    for (const up of [0.45, 1.8]) {
      const reach = ROOF.half - x + (y + up - ROOF.valley) / ((ROOF.ridge - ROOF.valley) / (ROOF.half - 19.1667));
      side.trim.push(only(block(-half - 0.3, half + 0.3, y + up - 0.06, y + up + 0.06, -0.14, 0, CREAM), 'front', 'up', 'down', 'back'));
      for (const at of spread(-half + 0.4, half - 0.4, options.detail === 'low' ? 3 : 6)) {
        side.trim.push(only(block(at - 0.05, at + 0.05, y + up - 0.05, y + up + 0.05, -reach - 0.1, -0.14, CREAM), 'left', 'right', 'up', 'down'));
      }
    }
  });
}

export function roofSigns(parts: AlleyParts, name: string, options: BuildingOptions): void {
  frontBoard(parts, name, options);
  eaveLetters(parts, name, options);
}
