// 4-6 的塔台（airfield.ts）：149 ft。直的水泥塔身、往外張開的設備層、一圈走道，頂上是往外斜的玻璃塔台——
// 晚上裡面的燈調得很暗，只看得到天花板的一點暖光、一圈螢幕與值班的人影；屋頂上是天線與紅色的障礙燈。
import { Vector3 } from 'three';
import type { VehicleDetail } from '../render/quality';
import { glint, litInside, paint, shining, TOWER, VEIL, veil, type FieldParts } from './airfieldKit';
import { block, cylinder, only, polygons, rod, shade } from './partShapes';
import { disc, panel, tube } from './storefrontKit';

const CONCRETE = 0x9c988e;
const METAL = 0x8d9295;
const DARK = 0x1c1f22;

const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);

export function tower(parts: FieldParts, detail: VehicleDetail): void {
  const low = detail === 'low';
  const { x, z, floor, top } = TOWER;
  const sides = low ? 12 : 24;
  /** 塔台是十邊形，一個面正對停車場。 */
  const corners = 10;
  const around = (radius: number, y: number, index: number): Vector3 => {
    const angle = ((index + 0.5) / corners) * 2 * Math.PI;
    return V(x + radius * Math.sin(angle), y, z + radius * Math.cos(angle));
  };
  const ring = (count: number): number[] => Array.from({ length: count }, (_, index) => index);

  parts.solid.push(
    // 塔身：四根凸出來的壁柱，模板的橫縫。
    paint(tube(8.2, 9.8, floor - 18, x, 0, z, CONCRETE, sides), 0.08),
    ...ring(4).map((index) => paint(only(block(-1.7, 1.7, 0, floor - 17, 7.4, 10.2, shade(CONCRETE, 1.08)), 'front', 'left', 'right').rotateY(((index + 0.5) * Math.PI) / 2).translate(x, 0, z), 0.08)),
    ...(low ? [] : ring(8).map((index) => paint(tube(9.75 - 0.19 * index, 9.78 - 0.19 * index, 0.5, x, 9 + 12.5 * index, z, shade(CONCRETE, 0.7), sides), 0.05))),
    // 往外張開的設備層與百葉窗。
    paint(tube(16.4, 8.4, 11, x, floor - 18, z, shade(CONCRETE, 0.94), sides), 0.12),
    paint(tube(16.4, 16.4, 5.4, x, floor - 7, z, METAL, sides), 0.3),
    ...(low ? [2] : [0.9, 2, 3.1]).map((up) => paint(tube(16.55, 16.55, 0.55, x, floor - 7 + up, z, DARK, sides), 0.2)),
    // 走道與欄杆。
    paint(cylinder(19.6, 19.2, 0.9, x, floor - 1.6, z, METAL, sides), 0.25),
    ...[1.2, 2.4, 3.6].slice(low ? 2 : 0).map((up) => paint(tube(19.4, 19.4, 0.2, x, floor - 0.7 + up, z, METAL, sides), 0.3)),
    ...(low ? [] : ring(24).map((index) => paint(tube(0.09, 0.09, 3.6, x + 19.4 * Math.cos((index * Math.PI) / 12), floor - 0.7, z + 19.4 * Math.sin((index * Math.PI) / 12), METAL, 4), 0.3))),
  );

  // 樓梯間的窗：一層一個，朝停車場。
  for (const index of ring(low ? 4 : 8)) {
    const y = 13 + (low ? 25 : 12.5) * index;
    parts.solid.push(litInside(panel(x - 0.9, x + 0.9, y, y + 4.4, z + 10 - 0.0148 * y, 0xcfa468)));
  }

  // 塔台：玻璃往外斜 15°，中間是桌子與螢幕，天花板有一點暖光。
  const [sill, head] = [floor + 2.6, top - 7];
  for (const index of ring(corners)) {
    const [a, b, c, d] = [around(14.4, sill, index), around(14.4, sill, index + 1), around(17.6, head, index + 1), around(17.6, head, index)];
    parts.solid.push(
      paint(rod(a.toArray(), d.toArray(), 0.26, 0.26, DARK, 4), 0.4),
      paint(polygons([[around(14.3, floor - 0.7, index), around(14.3, floor - 0.7, index + 1), b, a]], METAL), 0.3),
      // 螢幕：桌子的邊緣露出一點藍的、綠的、琥珀色的光。
      shining(polygons([[a, b, b.clone().lerp(V(x, sill, z), 0.14).setY(sill + 1.5), a.clone().lerp(V(x, sill, z), 0.14).setY(sill + 1.5)].map((point) => point.clone().lerp(V(x, point.y, z), 0.1))], 0), [[0.05, 0.13, 0.2], [0.04, 0.16, 0.1], [0.2, 0.12, 0.03]][index % 3] as [number, number, number]),
    );
    parts.haze.push(veil([a, b, c, d].map((point) => point.toArray()), [[1, 1], [4, 1], [4, 7], [1, 7]], [1, 1, 1], VEIL.pane));
  }
  parts.solid.push(
    // 天花板朝下的那一面，與中間的樓梯口。
    litInside(cylinder(17.4, 17.4, 0.2, x, head - 0.1, z, 0x7a5f43, corners)),
    litInside(tube(3.2, 3.2, head - sill, x, sill, z, 0x3d3226, 10)),
    paint(cylinder(20.4, 18.6, 1.7, x, head, z, METAL, sides), 0.3),
    paint(cylinder(16.5, 20.2, 1.6, x, head + 1.7, z, shade(METAL, 0.72), sides), 0.2),
    paint(disc(16.5, x, head + 3.3, z, shade(METAL, 0.6), sides), 0.2),
    // 站著的兩個人、坐著的一個人。
    ...[[-6.4, 8.6, 5.6], [4.8, 9.6, 5.9], [9.6, 6.2, 4.2]].flatMap(([dx = 0, dz = 0, tall = 0]) => [
      litInside(cylinder(0.75, 0.6, tall - 1, x + dx, floor + 0.4, z + dz, 0x0b0c0e, 6)),
      litInside(cylinder(0.35, 0.42, 0.9, x + dx, floor + tall - 0.5, z + dz, 0x0f0c0a, 6)),
    ]),
  );

  // 屋頂：天線、雷達的球罩、避雷針、紅燈。
  const roof = head + 3.3;
  parts.solid.push(
    paint(cylinder(3.4, 3.4, 3.4, x + 4, roof, z - 3, METAL, low ? 8 : 14), 0.2),
    paint(tube(0.42, 0.6, 14, x, roof, z, 0x9b3a2c, 6), 0.3),
    paint(tube(0.1, 0.16, 9, x, roof + 14, z, METAL, 4), 0.3),
    ...[[-9, 6, 8], [-11, -4, 10], [8, 9, 7], [11, 2, 11], [2, -12, 9]].slice(low ? 3 : 0).map(([dx = 0, dz = 0, high = 0]) => paint(tube(0.09, 0.14, high, x + dx, roof, z + dz, METAL, 4), 0.3)),
  );
  parts.glints.push(
    glint([x, roof + 23.4, z], 0.5, [7, 0.35, 0.18]),
    glint([x - 18.4, head + 2.2, z + 6], 0.34, [4.5, 0.25, 0.12]),
    glint([x + 18.4, head + 2.2, z + 6], 0.34, [4.5, 0.25, 0.12]),
    // 設備層底下照著塔身的兩盞。
    glint([x - 11.5, floor - 8.2, z + 12], 0.3, [1.6, 1.2, 0.72]),
    glint([x + 11.5, floor - 8.2, z + 12], 0.3, [1.6, 1.2, 0.72]),
  );
}
