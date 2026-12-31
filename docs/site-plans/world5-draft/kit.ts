// 草模房子共用的小零件（英尺，本地座標：正面 z = 0 朝 +Z、y = 0 是走道頂面）。
import { Group, Vector3, type BufferGeometry } from 'three';
import { assembleBuilding, createParts, glazing, panel, wall, type BuildingBlock, type BuildingOptions, type Opening, type Parts } from '/@repo/src/props/storefrontKit.ts';
import { block, only, polygons, shade } from '/@repo/src/props/partShapes.ts';
import { lettering } from '/@repo/src/props/signLetters.ts';
import { face, fluorescent, glowing, item, lightRoom, plain, roomShell, stocked, type Rgb } from '/@repo/src/props/interiorKit.ts';
import { CURB_HEIGHT_FT } from '/@repo/src/sites/curbPath.ts';

export type { Parts, BuildingOptions, BuildingBlock, Rgb };
export const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
/** 一棟：draw 畫零件，回傳擋鏡頭的方塊。turn = 整棟轉幾度（90 = 正面朝東）。 */
export const house = (name: string, draw: (p: Parts, o: BuildingOptions) => BuildingBlock[], baseFt = CURB_HEIGHT_FT, turn = 0, shift: readonly [number, number] = [0, 0]) => ({
  baseFt,
  create: (o: BuildingOptions): Group => {
    const p = createParts(), blocks = draw(p, o), g = assembleBuilding(name, p, { ...o, blocks }), outer = new Group();
    g.rotation.y = (turn * Math.PI) / 180; g.position.set(shift[0] * 0.3048, 0, shift[1] * 0.3048); outer.add(g); outer.name = `${name}Draft`; return outer;
  },
});
/** 兩面都看得到的一組面。 */
export const both = (faces: Vector3[][], color: number): BufferGeometry => polygons([...faces, ...faces.map((f) => [...f].reverse())], color);
export const solid = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number): BufferGeometry => block(x0, x1, y0, y1, z0, z1, color);
export const letters = (p: Parts, o: BuildingOptions, text: string, x: number, y: number, z: number, height: number, color: number, depth = 0.25, tracking = 0.13): void => { p.letters.push(lettering(text, { x, y, z, height, depth, color, tracking }, o.detail)); };
export const WARM: Rgb = [2.5, 1.95, 1.2], COOL: Rgb = [1.7, 1.75, 1.68];
/** 玻璃後面亮著的房間：貨架一排一排。 */
export function room(p: Parts, x0: number, x1: number, front: number, back: number, ceiling: number, light: Rgb, { floor = 0xb9ab92, walls = 0xd9cdb4, ceil = 0xbdb29c, shelves = true, y = 0 } = {}): void {
  const parts = roomShell({ x0, x1, frontZ: front, backZ: back, ceiling, floorColor: floor, wallColor: walls, ceilingColor: ceil });
  if (shelves) {
    parts.push(stocked([x0 + 0.6, back + 1.4], [x1 - 0.6, back + 1.4], 0.5, 5, 0, Math.abs(x1 * 0.13) % 1));
    for (let x = x0 + 5, i = 0; x < x1 - 4; x += 8, i += 1) parts.push(item(x - 1.3, x + 1.3, 0, 5.2, back + 8, front - 7, 0xb8ad98), stocked([x - 1.3, front - 6.98], [x + 1.3, front - 6.98], 0.4, 4, 0, (i * 0.37) % 1));
  }
  const lamps: BufferGeometry[] = [];
  for (let z = front - 4; z > back + 3; z -= 8) for (let x = x0 + 4; x < x1 - 2; x += 9) lamps.push(fluorescent(x, ceiling - 0.4, z, 5, [light[0] * 1.3, light[1] * 1.3, light[2] * 1.3]));
  p.inside.push(...[...lightRoom(parts, light, back), ...lamps].map((g) => g.translate(0, y, 0)));
}
/** 牆＋一個個洞；窗洞退 0.7 ft 裝鋁框玻璃。 */
export function facade(p: Parts, kind: 'stucco' | 'brick' | 'stone', span: Opening, z: number, color: number, windows: readonly Opening[], frame: number, pane = 4, doors: readonly Opening[] = []): void {
  p[kind].push(wall(span, z, color, [...windows, ...doors], 0.9));
  for (const [x0, x1, y0, y1] of windows) {
    const cols = Math.max(1, Math.round((x1 - x0) / pane)), rows = y1 - y0 > 6.5 ? [y0, y1 - 2.4, y1] : [y0, y1];
    glazing(p, z - 0.7, Array.from({ length: cols + 1 }, (_, i) => x0 + ((x1 - x0) * i) / cols), rows, frame, 0.22, 0.4);
  }
}
/** 樓上的窗後面：有的亮、有的暗。 */
export const lit = (p: Parts, [x0, x1, y0, y1]: Opening, z: number, on: boolean): void => { p.inside.push(on ? glowing(panel(x0, x1, y0, y1, z - 1.6, 0xffffff), [2.1, 1.45, 0.7]) : face(x0, x1, y0, y1, z - 1.6, 0x191d22)); };
/** 沿著 (z, y) 的折線、從 x0 拉到 x1 的一片。 */
export const sweepX = (x0: number, x1: number, line: readonly (readonly [number, number])[], color: number | ((i: number) => number)): BufferGeometry[] =>
  line.slice(1).map(([z, y], i) => { const [z0, y0] = line[i]!; return both([[V(x0, y0, z0), V(x1, y0, z0), V(x1, y, z), V(x0, y, z)]], typeof color === 'number' ? color : color(i)); });
export { block, face, glowing, only, panel, plain, polygons, shade, wall, glazing };
