// 頂樓四周的城市：貼在牆上的東西。簷口、腰線、防火梯、窗型冷氣、陽台。
// 都照「牆面是 z = 0、朝 +Z、x 往看的人的右手邊」做好，再用 Front.place 貼到樓的那一面。
import type { BufferGeometry } from 'three';
import { bare } from '../materials/cityWindows';
import type { VehicleDetail } from '../render/quality';
import { bar, shade } from './partShapes';
import { lump, type Front } from './rooftopCityKit';

const IRON = 0x2f2b29;

/** 一條腰線：從 y 往上 high，凸出 out；兩端也凸出去，轉角才接得起來。 */
export function belt(city: BufferGeometry[], { wide, place }: Front, y: number, high: number, out: number, color: number): void {
  city.push(place(lump(-wide / 2 - out, wide / 2 + out, y, y + high, -0.2, out, color, 'front', 'up', 'down', 'left', 'right')));
}

/** 簷口：三階越往上凸得越多，底下一排托座。頂在 top。 */
export function cornice(city: BufferGeometry[], front: Front, top: number, out: number, color: number, detail: VehicleDetail): void {
  belt(city, front, top - 0.55, 0.55, out, color);
  belt(city, front, top - 1.15, 0.6, out * 0.72, shade(color, 0.92));
  belt(city, front, top - 3.4, 0.5, out * 0.22, color);
  if (detail === 'low') {
    return;
  }
  const count = Math.round(front.wide / 3.4);
  for (let index = 0; index <= count; index += 1) {
    const x = (index / count - 0.5) * (front.wide - 0.9);
    city.push(front.place(lump(x - 0.33, x + 0.33, top - 2.7, top - 1.15, 0, out * 0.62, shade(color, 0.96), 'front', 'left', 'right', 'down')));
  }
}

/** 防火梯：每層一個鐵平台與欄杆，中間的樓梯一層往左、一層往右。floors 是各層平台的高度，由下往上。 */
export function fireEscape(city: BufferGeometry[], { place }: Front, x: number, floors: readonly number[], detail: VehicleDetail): void {
  const [half, deep, rail] = [5, 3.4, 3.1];
  floors.forEach((y, index) => {
    const parts = [lump(x - half, x + half, y - 0.22, y, 0, deep, IRON, 'front', 'up', 'down', 'left', 'right')];
    for (const up of detail === 'low' ? [rail] : [rail, rail * 0.52]) {
      parts.push(
        lump(x - half, x + half, y + up - 0.13, y + up, deep - 0.13, deep, IRON, 'front', 'up', 'down'),
        lump(x - half, x - half + 0.13, y + up - 0.13, y + up, 0, deep, IRON, 'left', 'right', 'up'),
        lump(x + half - 0.13, x + half, y + up - 0.13, y + up, 0, deep, IRON, 'left', 'right', 'up'),
      );
    }
    const pitch = detail === 'low' ? 5 : 1.25;
    for (let post = x - half; post <= x + half + 0.01; post += pitch) {
      parts.push(lump(post - 0.05, post + 0.05, y, y + rail, deep - 0.1, deep, IRON, 'front', 'left', 'right'));
    }
    // 兩根斜撐撐在平台下面。
    for (const side of [-1, 1]) {
      parts.push(bare(bar([x + side * (half - 0.4), y - 0.2, deep - 0.3], [x + side * (half - 0.4), y - 2.6, 0], 0.16, IRON)));
    }
    const above = floors[index + 1];
    if (above !== undefined) {
      const way = index % 2 === 0 ? 1 : -1;
      const [from, to] = [x - way * (half - 1), x + way * (half - 2.6)];
      for (const z of [1.1, 2.7]) {
        parts.push(bare(bar([from, y, z], [to, above, z], 0.2, IRON)));
      }
      const steps = detail === 'low' ? 0 : 9;
      for (let step = 1; step <= steps; step += 1) {
        const t = step / (steps + 1);
        const [sx, sy] = [from + (to - from) * t, y + (above - y) * t];
        parts.push(lump(sx - 0.36, sx + 0.36, sy - 0.05, sy + 0.05, 1.1, 2.7, shade(IRON, 1.3), 'front', 'up', 'down'));
      }
    }
    city.push(...parts.map(place));
  });
}

/** 窗台上的窗型冷氣：機身、正面的格柵、下面滴水的痕跡交給煤煙。 */
export function windowUnits(city: BufferGeometry[], front: Front, sill: number, cells: readonly (readonly [column: number, row: number, shift?: number])[]): void {
  for (const [column, row, shift = 0] of cells) {
    const [x, floor] = front.cell(column, row);
    const y = floor + sill;
    city.push(
      front.place(lump(x + shift - 1.05, x + shift + 1.05, y, y + 1.35, -0.3, 1.15, 0xa8a69c, 'front', 'left', 'right', 'up', 'down')),
      front.place(lump(x + shift - 0.92, x + shift + 0.92, y + 0.14, y + 1.2, 1.15, 1.17, 0x55564f, 'front')),
    );
  }
}

/** 陽台：樓板、半人高的欄板與扶手。 */
export function balcony(city: BufferGeometry[], { place }: Front, x0: number, x1: number, y: number, deep: number, slab: number, panel: number): void {
  city.push(
    place(lump(x0, x1, y - 0.6, y, 0, deep, slab, 'front', 'up', 'down', 'left', 'right')),
    place(lump(x0 + 0.1, x1 - 0.1, y + 0.2, y + 3.3, deep - 0.2, deep - 0.1, panel, 'front', 'back')),
    place(lump(x0 + 0.1, x0 + 0.2, y + 0.2, y + 3.3, 0, deep - 0.1, panel, 'left', 'right')),
    place(lump(x1 - 0.2, x1 - 0.1, y + 0.2, y + 3.3, 0, deep - 0.1, panel, 'left', 'right')),
    place(lump(x0, x1, y + 3.3, y + 3.45, deep - 0.3, deep, 0x4a4e50, 'front', 'up', 'down')),
  );
}
