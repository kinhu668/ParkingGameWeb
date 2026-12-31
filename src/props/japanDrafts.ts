// 日本世界的灰盒子：真的模型做好之前先站在那裡，位置與大小是定案的（docs/web-japan-plan.md）。做好一個就換掉一個，最後刪掉這個檔。
import { Box3, BufferGeometry, Group } from 'three';
import { block, cylinder } from './partShapes';
import { assembleBuilding, createParts, type BuildingOptions } from './storefrontKit';

/** 兩端的座標：東西、上下、南北（模型自己的座標，英尺）。 */
type Box = readonly [x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color?: number | undefined];

type Thing = Box | BufferGeometry;

const shapes = (things: readonly Thing[]): BufferGeometry[] =>
  things.map((thing) => {
    if (thing instanceof BufferGeometry) {
      return thing.clone();
    }
    const [x0, x1, y0, y1, z0, z1, color = 0xb7ada0] = thing;
    return block(x0, x1, y0, y1, z0, z1, color);
  });

/** houses 擋鏡頭；thin（圍籬、柱子、樹）不擋，擋到車的時候淡掉。 */
const draft = (name: string, houses: readonly Box[], thin: readonly Thing[] = []) => (options: BuildingOptions): Group => {
  const group = new Group();
  group.name = name;
  if (houses.length > 0) {
    const parts = createParts();
    parts.stucco.push(...shapes(houses));
    group.add(assembleBuilding(`${name}Houses`, parts, { ...options, blocks: houses.map(([x0, x1, base, top, back, front]) => ({ x0, x1, front, back, base, top })) }));
  }
  if (thin.length > 0) {
    const parts = createParts();
    parts.stucco.push(...shapes(thin));
    const blocks = parts.stucco.map((geometry) => {
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox ?? new Box3();
      return { x0: min.x, x1: max.x, base: min.y, top: max.y, back: min.z, front: max.z };
    });
    group.add(assembleBuilding(`${name}Thin`, parts, { ...options, blocks, thin: true }));
  }
  return group;
};
const pole = (x: number, z: number, diameter: number, height: number, color = 0x7d8285): BufferGeometry => cylinder(diameter / 2, diameter / 2, height, x, 0, z, color, 16);
const each = <T, Made extends Thing>(values: readonly T[], make: (value: T, index: number) => Made): Made[] => values.map(make);
const every = (from: number, step: number, count: number): number[] => Array.from({ length: count }, (_, index) => from + index * step);

// ── 5-2（店：正面朝東，自己的 x 往北） ──
export const createRiverShops = draft('riverShops', each([[-104, 30, 24], [-73.5, 26, 27], [-47, 32, 22], [-14.5, 28, 30], [14, 30, 25], [44.5, 34, 29], [79, 28, 23]] as const, ([x, width, height], index) => [x, x + width, 0, height, -40, 0, [0xa4553f, 0xd9ceb8, 0x9d978a][index % 3]]));
export const createRiverStreet = draft('riverStreet', [], [
  pole(-15.3, 26, 0.2, 9),
  [-15.36, -15.24, 6.4, 8.8, 24.9, 27.1, 0x1f4f9c],
  pole(-15.3, -39.6, 0.2, 9),
  [-16.5, -15, 0.5, 5.2, 17.2, 18.8, 0xe8e8e2],
  pole(8.9, 38, 0.25, 9),
  ...each(every(-98, 26, 9), (z) => pole(8.9, z, 0.35, 12, 0x2a2420)),
  [8.8, 9, 10.6, 10.7, -98, 110, 0x2a2420],
]);

// ── 5-3 ──
export const createShowaSouth = draft('showaSouth', each(every(-190, 26, 15), (x, index) => [x, x + 25.5, 0, 19 + 4 * (index % 3), -32, 0, [0x5f8574, 0xd9c9a6, 0x6a4a34][index % 3]]));
