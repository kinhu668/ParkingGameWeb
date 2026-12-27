// 4-7 點餐島的菜單燈箱：三格（漢堡、奶昔、點心），頂上一片跟店一樣的小折板屋頂。
// 每一格是一片壓克力：標題、一張大照片、四樣東西的名字與價錢、底下兩張小照片；後面的燈管照得不均勻。
// 背面是白色琺瑯板、檢修門與一句 THANK YOU。朝 +Z、中心在原點、y = 0 是島面。
import type { BufferGeometry } from 'three';
import type { AlleyParts } from './alleyKit';
import { dim, glowSheet } from './cinemaKit';
import { eased } from './furnitureShapes';
import { glowing, type Rgb } from './interiorKit';
import { slab, spread } from './nightSouthKit';
import { bar, block, only, shade, type Point } from './partShapes';
import { badge, dish, type Dish } from './pickleFood';
import { CHROME, CREAM, facet, GREEN, neonPipe, RED, WHITE } from './pickleKit';
import { lettering } from './signLetters';
import { panel, type BuildingOptions } from './storefrontKit';

/** 一格菜單：標題、四樣東西與價錢（美元、美分）、大照片與底下兩張小的。 */
export interface MenuPanel {
  readonly title: string;
  readonly items: readonly (readonly [name: string, dollars: number, cents: number])[];
  readonly hero: Dish;
  readonly pair: readonly [Dish, Dish];
}

/** 半寬、燈箱的上下緣、燈箱的前後。 */
export const BOARD = { half: 2.85, y0: 2.2, y1: 7.72, back: -0.28, front: 0.1 } as const;
const TITLE_COLORS: readonly Rgb[] = [[1.25, 0.12, 0.05], [0.13, 0.62, 0.3], [1.2, 0.5, 0.05]];
const INK: Rgb = [0.1, 0.035, 0.02];

/** 印在燈箱上的字：靠左（side −1）或靠右（1）對齊 x。一英寸多高的小字，弧線用粗的就夠圓。 */
function print(text: string, x: number, y: number, z: number, height: number, light: Rgb, side: -1 | 0 | 1, options: BuildingOptions): BufferGeometry {
  const line = glowing(lettering(text, { x: 0, y, z, height, depth: 0, color: 0, tracking: 0.16 }, height < 0.2 ? 'low' : options.detail), light);
  line.computeBoundingBox();
  const { min, max } = line.boundingBox ?? { min: { x: 0 }, max: { x: 0 } };
  return line.translate(x - (side < 0 ? min.x : side > 0 ? max.x : 0), 0, 0);
}

/** 一格菜單。left、right 是這一格的兩邊；power 是後面的燈多亮。 */
function menu(parts: AlleyParts, { title, items, hero, pair }: MenuPanel, [left, right]: readonly [number, number], color: Rgb, power: number, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const { y0, y1, front } = BOARD;
  const [bottom, top, x] = [y0 + 0.14, y1 - 0.14, (left + right) / 2];
  parts.inside.push(
    // 兩支直的燈管：中間亮、兩側與上下暗。
    glowSheet(left, right, bottom, top, front, low ? 2 : 6, low ? 3 : 10, (u, v) => dim([1.02, 0.86, 0.58], power * (0.62 + 0.32 * Math.sin(u * Math.PI) + 0.16 * Math.sin(v * Math.PI) - 0.08 * Math.cos(u * 4 * Math.PI)))),
    glowSheet(left, right, top - 0.62, top, front + 0.02, 4, 1, (u) => dim(color, power * (0.7 + 0.4 * Math.sin(u * Math.PI)))),
    print(title, x, top - 0.44, front + 0.04, 0.26, dim([1.6, 1.4, 0.95], power), 0, options),
    ...dish(hero, x, top - 1.42, front + 0.02, 1.32, 1.05 * power, low),
    ...pair.flatMap((kind, index) => dish(kind, x + (index - 0.5) * 0.86, bottom + 0.5, front + 0.02, 0.78, 1.05 * power, low)),
    // 底下那一格的色塊。
    glowSheet(left, right, bottom, bottom + 1.02, front + 0.01, 4, 1, (u) => dim(color, power * (0.4 + 0.25 * Math.sin(u * Math.PI)))),
  );
  for (const [line, [name, dollars, cents]] of items.entries()) {
    const y = top - 2.6 - line * 0.36;
    const [ink, red] = [dim(INK, power), dim([0.8, 0.05, 0.02], power)];
    // low 只有一條線代表名字、一個整數的價錢。
    parts.inside.push(
      low ? glowing(panel(left + 0.14, left + 0.14 + name.length * 0.084, y + 0.02, y + 0.12, front + 0.02, 0), ink) : print(name, left + 0.14, y, front + 0.02, 0.115, ink, -1, options),
      print(String(dollars), right - (low ? 0.1 : 0.25), y - 0.01, front + 0.02, 0.19, red, 1, options),
      ...(low ? [] : [print(String(cents), right - 0.1, y + 0.06, front + 0.02, 0.1, red, 1, options)]),
      glowing(panel(left + 0.14, right - 0.1, y - 0.1, y - 0.085, front + 0.02, 0), dim([0.45, 0.28, 0.14], power)),
    );
  }
}

/** 小折板屋頂：三折，紅色的鋸齒邊跟著一根霓虹。 */
function littleRoof(parts: AlleyParts, options: BuildingOptions): void {
  const [half, valley, ridge, back, front] = [BOARD.half + 0.08, BOARD.y1 + 0.12, BOARD.y1 + 0.66, -0.42, 0.42];
  const lines = spread(-half, half, 6).map((x, index) => [x, index % 2 === 0 ? valley : ridge] as const);
  for (const [index, [x0, h0]] of lines.slice(0, -1).entries()) {
    const [x1, h1] = lines[index + 1] ?? [x0, h0];
    const plate = (lift: number, up: 1 | -1, color: number): BufferGeometry => facet([[x0, h0 + lift, back], [x1, h1 + lift, back], [x1, h1 + lift, front], [x0, h0 + lift, front]], [0, up, 0], color);
    const edge = (z: number, facing: 1 | -1): BufferGeometry => facet([[x0, h0 - 0.12, z], [x1, h1 - 0.12, z], [x1, h1 + 0.03, z], [x0, h0 + 0.03, z]], [0, 0, facing], RED);
    parts.enamel.push(plate(0, 1, CREAM), plate(-0.12, -1, shade(CREAM, 0.7)), edge(front, 1), edge(back, -1));
  }
  parts.inside.push(neonPipe(lines.map(([x, y]): Point => [x, y - 0.045, front + 0.06]), 0.03, 'red', options));
  parts.steel.push(...[-half + 1, 0, half - 1].map((x) => only(block(x - 0.05, x + 0.05, BOARD.y1, ridge - 0.1, -0.12, 0, CHROME), 'front', 'back', 'left', 'right')));
}

/** 背面：琺瑯板的接縫、兩扇檢修門與鎖、底下的散熱百葉、一句 THANK YOU 與商標。 */
function rear(parts: AlleyParts, thanks: string, options: BuildingOptions): void {
  const { half, y0, y1, back } = BOARD;
  parts.enamel.push(only(block(-half, half, y0, y1, back, BOARD.front - 0.02, WHITE), 'back', 'left', 'right', 'up', 'down'));
  const behind = (pieces: readonly BufferGeometry[]): BufferGeometry[] => pieces.map((piece) => piece.rotateY(Math.PI).translate(0, 0, back));
  parts.enamel.push(...behind([
    ...[-1.42, 1.42].map((x) => slab(x - 1.3, x + 1.3, y0 + 0.75, y1 - 1.35, 0, 0.05, shade(WHITE, 0.94))),
    slab(-half, half, y1 - 1.15, y1 - 0.12, 0, 0.05, GREEN),
    slab(-half, half, y0 + 0.02, y0 + 0.24, 0, 0.05, RED),
    ...badge(options.detail === 'low').map((piece) => piece.translate(0, 4.5, 0.05)),
  ]));
  parts.letters.push(...behind([lettering(thanks, { x: 0, y: y1 - 0.92, z: 0.07, height: 0.58, depth: 0.04, color: 0xe9dcbc }, options.detail)]));
  parts.metal.push(...behind([
    ...[-0.24, 0.24].map((x) => slab(x - 0.05, x + 0.05, 4.2, 4.45, 0.05, 0.1, 0x55595a)),
    ...(options.detail === 'low' ? [] : [-1.9, -0.95, 0.95, 1.9].flatMap((x) => [0, 1, 2].map((row) => slab(x - 0.32, x + 0.32, y0 + 0.36 + row * 0.11, y0 + 0.42 + row * 0.11, 0, 0.04, 0x62676a)))),
  ]));
}

/** 整座燈箱；on = false：這條車道今天沒開，燈關著。 */
export function menuBoard(parts: AlleyParts, panels: readonly MenuPanel[], thanks: string, on: boolean, options: BuildingOptions): void {
  const { half, y0, y1, back, front } = BOARD;
  // 關著的壓克力只剩天光：灰灰的一片。
  const power = !on ? 0.2 : options.lampsLit ? 1 : 0.55;
  const edges = spread(-half + 0.08, half - 0.08, panels.length);
  for (const [index, menuPanel] of panels.entries()) {
    menu(parts, menuPanel, [(edges[index] ?? 0) + 0.07, (edges[index + 1] ?? 0) - 0.07], TITLE_COLORS[index] ?? INK, power, options);
  }
  // 框要薄：車從南邊斜著看過來，厚的框會擋住每一行的第一個字。
  parts.steel.push(
    ...edges.map((x) => slab(x - 0.08, x + 0.08, y0, y1, front - 0.02, front + 0.09, CHROME)),
    ...[y0 + 0.07, y1 - 0.07].map((y) => slab(-half, half, y - 0.08, y + 0.08, front - 0.02, front + 0.11, CHROME)),
  );
  rear(parts, thanks, options);
  littleRoof(parts, options);
  // 兩根方柱、底板；電線管從左邊那根進來。
  for (const x of [-1.75, 1.75]) {
    parts.enamel.push(only(block(x - 0.17, x + 0.17, 0, y0, -0.25, 0.09, WHITE), 'front', 'back', 'left', 'right'));
    parts.metal.push(only(block(x - 0.42, x + 0.42, 0, 0.06, -0.5, 0.34, 0x767b79), 'front', 'back', 'left', 'right', 'up'));
  }
  parts.metal.push(bar([-1.3, 0, back + 0.1], [-1.3, y0, back + 0.1], 0.1, 0x8e938f));
}

/** 掛在菜單前面的 CLOSED：紅色的燈箱，兩根吊桿沿著中間的框勾在上緣，不擋標題。 */
export function closedSign(parts: AlleyParts, text: string, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const [half, y0, y1, back, front] = [1.75, 4.5, 5.5, 0.26, 0.46];
  const power = options.lampsLit ? 1 : 0.4;
  parts.enamel.push(low ? block(-half, half, y0, y1, back, front - 0.01, shade(RED, 0.8)) : eased(-half, half, y0, y1, back, front - 0.01, 0.05, shade(RED, 0.8)));
  parts.inside.push(
    glowSheet(-half + 0.08, half - 0.08, y0 + 0.08, y1 - 0.08, front, 6, 2, (u, v) => dim([1.15, 0.07, 0.03], power * (0.55 + 0.6 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI)))),
    print(text, 0, y0 + 0.23, front + 0.02, 0.54, dim([1.9, 1.7, 1.3], power), 0, options),
  );
  parts.metal.push(...[-0.92, 0.92].map((x) => bar([x, y1, 0.36], [x, BOARD.y1 - 0.05, 0.22], 0.05, 0x8b908e)));
}
