// 日本世界的灰盒子：真的模型做好之前先站在那裡，位置與大小是定案的（docs/web-japan-plan.md）。做好一個就換掉一個，最後刪掉這個檔。
import { Box3, BufferGeometry, Group } from 'three';
import { block } from './partShapes';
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
const each = <T, Made extends Thing>(values: readonly T[], make: (value: T, index: number) => Made): Made[] => values.map(make);
const every = (from: number, step: number, count: number): number[] => Array.from({ length: count }, (_, index) => from + index * step);

// ── 5-3 ──
export const createShowaSouth = draft('showaSouth', each(every(-190, 26, 15), (x, index) => [x, x + 25.5, 0, 19 + 4 * (index % 3), -32, 0, [0x5f8574, 0xd9c9a6, 0x6a4a34][index % 3]]));
