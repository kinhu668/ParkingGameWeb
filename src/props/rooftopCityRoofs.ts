// 頂樓四周的城市：站在屋頂上的東西。從車庫的頂樓看出去，天際線就是它們的剪影：
// 木水塔、樓梯間、冷氣機組、風管、通風帽、煙囪、天線與紅色的航空警示燈。y 都是屋頂的高度。
import { SphereGeometry, type BufferGeometry } from 'three';
import { bare, shining } from '../materials/cityWindows';
import type { VehicleDetail } from '../render/quality';
import { glowing, type Rgb } from './interiorKit';
import { bar, block, only, shade, type Point } from './partShapes';
import { lump, UPRIGHT } from './rooftopCityKit';
import { airConditioner, createParts, disc, roofVent, tube, type Parts } from './storefrontKit';

const STEEL = 0x4b4a48;

/** 街邊建築那一套（storefrontKit.ts）的設備，照樣搬到城市的屋頂上。 */
function borrowed(city: BufferGeometry[], build: (parts: Parts) => void): void {
  const parts = createParts();
  build(parts);
  city.push(...Object.values(parts).flat().map((piece) => bare(piece)));
}

/** 一盞燈：亮的那一塊，與牆上由上往下淡掉的光（朝 +Z）。 */
const lampGlow: Rgb = [2.2, 1.6, 0.9];
function washed(x0: number, x1: number, y0: number, y1: number, z: number, top: Rgb, bottom: Rgb): BufferGeometry {
  const sheet = glowing(only(block(x0, x1, y0, y1, z - 0.02, z, 0xffffff), 'front'), top);
  const [positions, colors] = [sheet.getAttribute('position'), sheet.getAttribute('color')];
  for (let index = 0; index < positions.count; index += 1) {
    if (positions.getY(index) < (y0 + y1) / 2) {
      colors.setXYZ(index, ...bottom);
    }
  }
  return shining(sheet);
}

/** 紐約式的木水塔：鐵架、一圈一圈鐵箍的木桶、尖頂，中間一根水管。 */
export function waterTank(city: BufferGeometry[], x: number, y: number, z: number, detail: VehicleDetail): void {
  const segments = detail === 'low' ? 9 : 18;
  const [foot, legs, tall, radius] = [3.9, 10, 10.5, 5];
  const deck = y + legs;
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
  for (const [index, [sx, sz]] of corners.entries()) {
    city.push(bare(bar([x + sx * foot, y, z + sz * foot], [x + sx * (foot - 0.5), deck, z + sz * (foot - 0.5)], 0.5, STEEL)));
    const [nx, nz] = corners[(index + 1) % 4] ?? [sx, sz];
    const at = (cx: number, cz: number, h: number): Point => [x + cx * (foot - 0.05 * h), y + h, z + cz * (foot - 0.05 * h)];
    city.push(bare(bar(at(sx, sz, legs * 0.5), at(nx, nz, legs * 0.5), 0.26, STEEL)));
    if (detail === 'high') {
      city.push(bare(bar(at(sx, sz, 0.4), at(nx, nz, legs * 0.5), 0.14, STEEL)), bare(bar(at(nx, nz, legs * 0.5), at(sx, sz, legs), 0.14, STEEL)));
    }
  }
  const wood = 0x7b6a5a;
  city.push(
    lump(x - 5.2, x + 5.2, deck, deck + 0.7, z - 5.2, z + 5.2, 0x4a4038, ...UPRIGHT, 'down', 'up'),
    bare(tube(radius * 0.95, radius, tall, x, deck + 0.7, z, wood, segments)),
    bare(tube(0.12, radius * 1.1, 3.6, x, deck + 0.7 + tall, z, 0x4d463f, segments)),
    bare(tube(0.45, 0.45, legs, x, y, z, 0x6a6a66, 6)),
  );
  for (const share of detail === 'low' ? [] : [0.04, 0.16, 0.3, 0.46, 0.64, 0.84]) {
    const hoop = radius * (1 - 0.05 * share) + 0.05;
    city.push(bare(tube(hoop, hoop, 0.16, x, deck + 0.7 + tall * share, z, 0x35312e, segments)));
  }
}

/** 通到屋頂的樓梯間：磚房、鐵門、門上的燈照亮半面牆。門朝南（+Z）。 */
export function bulkhead(city: BufferGeometry[], x: number, y: number, z: number, wide: number, deep: number, paint: number): void {
  const [x0, x1, front, high] = [x - wide / 2, x + wide / 2, z + deep / 2, 9];
  city.push(
    bare(only(block(x0, x1, y, y + high, z - deep / 2, front, paint), ...UPRIGHT), 'brick'),
    lump(x0 - 0.4, x1 + 0.4, y + high, y + high + 0.5, z - deep / 2 - 0.4, front + 0.4, 0x5c5852, ...UPRIGHT, 'up', 'down'),
    washed(x - 2.6, x + 2.6, y, y + 8.4, front + 0.05, [0.34, 0.2, 0.09], [0.03, 0.018, 0.012]),
    lump(x - 1.5, x + 1.5, y, y + 7, front, front + 0.12, 0x5f6a66, 'front', 'left', 'right', 'up'),
    shining(glowing(only(block(x - 0.35, x + 0.35, y + 7.5, y + 8, front, front + 0.5, 0xffffff), 'front', 'left', 'right', 'down'), lampGlow)),
  );
}

/** 冷氣機組；沿 x 擺，turned = 沿 z。 */
export function coolers(city: BufferGeometry[], spots: readonly (readonly [x: number, z: number, length: number])[], y: number, detail: VehicleDetail): void {
  for (const [x, z, length] of spots) {
    borrowed(city, (parts) => {
      airConditioner(parts, x, y, z, length, detail);
    });
  }
}

/** 通風帽。 */
export function vents(city: BufferGeometry[], spots: readonly (readonly [x: number, z: number])[], y: number, detail: VehicleDetail): void {
  borrowed(city, (parts) => {
    for (const [index, [x, z]] of spots.entries()) {
      roofVent(parts, x, y, z, 0.45 + 0.2 * (index % 3), detail);
    }
  });
}

/** 架在屋頂上的方風管：順著一串點走，一段一段的接縫，底下有腳。 */
export function duct(city: BufferGeometry[], points: readonly (readonly [x: number, z: number])[], y: number, size: number): void {
  const zinc = 0x9b9d99;
  points.slice(1).forEach(([x, z], index) => {
    const [px, pz] = points[index] ?? [x, z];
    const [x0, x1, z0, z1] = [Math.min(x, px) - size / 2, Math.max(x, px) + size / 2, Math.min(z, pz) - size / 2, Math.max(z, pz) + size / 2];
    city.push(lump(x0, x1, y + 1, y + 1 + size, z0, z1, zinc, ...UPRIGHT, 'up'));
    const along = Math.max(x1 - x0, z1 - z0);
    for (let at = 4; at < along - 1; at += 5) {
      const [sx, sz] = x1 - x0 > z1 - z0 ? [x0 + at, (z0 + z1) / 2] : [(x0 + x1) / 2, z0 + at];
      const [hx, hz] = x1 - x0 > z1 - z0 ? [0.12, size / 2 + 0.12] : [size / 2 + 0.12, 0.12];
      city.push(lump(sx - hx, sx + hx, y, y + 1.12 + size, sz - hz, sz + hz, shade(zinc, 0.8), ...UPRIGHT, 'up'));
    }
  });
}

/** 磚煙囪與兩個陶罐。 */
export function chimney(city: BufferGeometry[], x: number, y: number, z: number, high: number, paint: number): void {
  city.push(
    bare(only(block(x - 1.3, x + 1.3, y, y + high, z - 2, z + 2, paint), ...UPRIGHT), 'brick'),
    lump(x - 1.6, x + 1.6, y + high, y + high + 0.6, z - 2.3, z + 2.3, shade(paint, 1.2), ...UPRIGHT, 'up', 'down'),
    ...[-0.9, 0.9].flatMap((dz) => [bare(tube(0.42, 0.5, 1.7, x, y + high + 0.6, z + dz, 0x8a5b44, 8)), bare(disc(0.42, x, y + high + 2.3, z + dz, 0x14100e, 8))]),
  );
}

/** 天線桿：越往上越細，幾根橫的振子；lamp 給了就在頂端亮一顆紅色的航空警示燈。 */
export function antenna(city: BufferGeometry[], x: number, y: number, z: number, high: number, thick: number, lamp: boolean, detail: VehicleDetail): void {
  city.push(bare(bar([x, y, z], [x, y + high * 0.62, z], thick, 0x5a5553)), bare(bar([x, y + high * 0.62, z], [x, y + high, z], thick * 0.55, 0x5a5553)));
  for (const share of detail === 'low' ? [0.7] : [0.55, 0.66, 0.77, 0.88]) {
    const reach = thick * 4 * (1.3 - share);
    city.push(bare(bar([x - reach, y + high * share, z], [x + reach, y + high * share, z], thick * 0.4, 0x5a5553)));
  }
  if (lamp) {
    const [wide, tall] = detail === 'low' ? [5, 4] : [8, 6];
    city.push(shining(glowing(new SphereGeometry(thick * 1.1, wide, tall).translate(x, y + high, z), [3.4, 0.16, 0.1])));
  }
}

/** 底下有人的天窗：一格一格亮著的玻璃。 */
export function litSkylight(city: BufferGeometry[], x: number, y: number, z: number, half: number, long: number): void {
  city.push(lump(x - half - 0.4, x + half + 0.4, y, y + 1.1, z - long - 0.4, z + long + 0.4, 0x6b6a64, ...UPRIGHT, 'up'));
  const panes = Math.round((2 * long) / 3);
  for (let pane = 0; pane < panes; pane += 1) {
    const [z0, z1] = [z - long + (2 * long * pane) / panes + 0.1, z - long + (2 * long * (pane + 1)) / panes - 0.1];
    const warm = 0.75 + 0.25 * Math.sin(pane * 2.4);
    city.push(shining(glowing(only(block(x - half, x + half, y + 1.1, y + 1.2, z0, z1, 0xffffff), 'up'), [0.55 * warm, 0.4 * warm, 0.22 * warm])));
  }
}
