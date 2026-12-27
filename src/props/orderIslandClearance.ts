// 4-7 點餐車道入口的限高桿：島上一根鋼柱、兩支橫桿，每條車道上用鍊子吊一塊黃黑條紋的牌子。
// 牌子的下緣離柏油剛好 9 ft（島面比柏油高半英尺）。單位英尺，朝 +Z、中心在原點；y = 0 是島面。
import { Vector3, type BufferGeometry } from 'three';
import { place, turned, type AlleyParts } from './alleyKit';
import { bar, block, only, polygons, rod, shade } from './partShapes';
import { lettering } from './signLetters';
import { tube, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';

/** 橫桿多高、牌子的上下緣、牌子的中心離島多遠、半長。 */
export const CLEARANCE = { arm: 11.2, y0: 8.52, y1: 9.3, x: 7.5, half: 4 } as const;
const YELLOW = 0xdba514;
const BLACK = 0x1a1b1c;

/** 一面（朝 +Z）：中間黃底黑字，兩端黃黑斜紋。 */
function face(parts: AlleyParts, text: string, options: BuildingOptions): void {
  const { y0, y1, half } = CLEARANCE;
  const z = 0.1;
  const [plain, high, pitch] = [2.55, y1 - y0, 0.52];
  const stripes: Vector3[][] = [];
  const colors: number[] = [];
  for (const side of [-1, 1]) {
    for (let index = 0; plain + index * pitch < half - 0.01; index += 1) {
      // 斜的一條：兩端切齊牌子的邊。
      const clip = (value: number): number => side * Math.min(half, Math.max(plain, value));
      const at = plain + index * pitch;
      const corners = [[clip(at - high / 2), y0], [clip(at + pitch - high / 2), y0], [clip(at + pitch + high / 2), y1], [clip(at + high / 2), y1]] as const;
      const line = corners.map(([x, y]) => new Vector3(x, y, z));
      stripes.push(side > 0 ? line : line.reverse());
      colors.push(index % 2 === 0 ? BLACK : YELLOW);
    }
  }
  parts.trim.push(polygons([[new Vector3(-half, y0, z - 0.02), new Vector3(half, y0, z - 0.02), new Vector3(half, y1, z - 0.02), new Vector3(-half, y1, z - 0.02)]], YELLOW), polygons(stripes, colors));
  parts.letters.push(lettering(text, { x: 0, y: y0 + 0.17, z, height: 0.44, depth: 0, color: 0x15120c }, options.detail));
}

/** 一段鍊子：扁的鏈環，一個直、一個橫。 */
function chain(x: number, y0: number, y1: number, low: boolean): BufferGeometry[] {
  if (low) {
    return [bar([x, y0, 0], [x, y1, 0], 0.07, 0x8f9492)];
  }
  const count = Math.round((y1 - y0) / 0.21);
  return Array.from({ length: count }, (_, index) => {
    const ring = pipe([[-0.055, -0.1, 0], [0.055, -0.1, 0], [0.075, 0.02, 0], [0.055, 0.14, 0], [-0.055, 0.14, 0], [-0.075, 0.02, 0]], 0.02, 0x8f9492, 3, 'joined');
    return ring.rotateY(index % 2 === 0 ? 0 : Math.PI / 2).translate(x, y0 + 0.08 + index * 0.21, 0);
  });
}

/** 島上的柱子。 */
export function mast(parts: AlleyParts, low: boolean): void {
  const sides = low ? 8 : 18;
  parts.metal.push(turned([[0.36, 0], [0.34, 1.2], [0.27, 1.3], [0.24, 11.6], [0.12, 11.8], [0, 11.84]], 0, 0.3, 0, YELLOW, sides));
  // 底下漆成黑黃相間的一段。
  parts.trim.push(...[1.7, 2.5, 3.3].map((y) => tube(0.275, 0.28, 0.4, 0, y, 0, BLACK, sides)));
  parts.metal.push(only(block(-0.6, 0.6, 0.45, 0.56, -0.6, 0.6, 0x6f7472), 'front', 'back', 'left', 'right', 'up'));
}

/** 車道上方的部分：兩支橫桿、拉桿、鍊子與牌子。 */
export function hangingBars(parts: AlleyParts, text: string, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const { arm, y0, y1, x, half } = CLEARANCE;
  for (const side of [-1, 1]) {
    parts.metal.push(rod([side * 0.15, arm, 0], [side * (x + half - 0.4), arm + 0.1, 0], 0.13, 0.09, YELLOW, low ? 5 : 10), rod([side * 0.1, 11.95, 0], [side * 6.4, arm + 0.1, 0], 0.03, 0.03, 0x7d8280, 4));
    const centre = side * x;
    const board = only(block(-half, half, y0, y1, -0.08, 0.08, shade(YELLOW, 0.85)), 'left', 'right', 'up', 'down');
    parts.trim.push(board.translate(centre, 0, 0));
    for (const dx of [-half + 0.7, half - 0.7]) {
      parts.metal.push(...chain(centre + dx, y1, arm + 0.02, low));
    }
    for (const turn of [0, Math.PI]) {
      place(parts, turn, centre, 0, (front) => face(front, text, options));
    }
  }
}
