// 輕型卡車貨斗底下的東西：大樑、後輪的輪拱、擋泥板、備胎、油箱與黑色的護蓋、後軸。
import { CircleGeometry, CylinderGeometry, LatheGeometry, Vector2, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { box, merged, normalized } from './carFittings';
import { folded } from './carKeitruckShell';
import { bothSides } from './carModelKit';
import { blockOf, tube } from './carSurferKit';
import { FacetBuilder, type Point3 } from './facetBuilder';
import { roundedBox, type Pieces } from './vanSheet';

/** 後輪拱的兩隻腳與頂：[z, y]，輪子那一側的線。 */
const HOUSE = [[0.802, 0.477], [0.885, 0.607], [1.222, 0.607], [1.348, 0.487]] as const;

/** 後輪拱：外面兩隻斜的腳，裡面一片折過去的板子；板子的背面在貨斗底下的暗處，是黑的。 */
function createWheelhouse(): Pieces {
  const leg = (outline: readonly (readonly [number, number])[]): BufferGeometry => folded('x', outline.map(([z, y]) => [-z, y]), 0.7, 0.722);
  const at = (x: number): Point3[] => HOUSE.map(([z, y]): Point3 => [x, y, z]);
  const plate = (facing: 1 | -1): BufferGeometry => new FacetBuilder().grid([at(0.71), at(0.5)], ({ y, z }) => [0, facing * (0.4 - y), facing * (1.05 - z)]).build();
  return [
    ['paint', bothSides(merged([leg([[0.745, 0.48], [0.802, 0.477], [0.885, 0.612], [0.815, 0.612]]), leg([[1.348, 0.487], [1.385, 0.487], [1.3, 0.612], [1.222, 0.612]]), plate(1)]))],
    ['trim', bothSides(plate(-1))],
  ];
}

/** 橫躺在車尾底下的備胎，與托著它的鐵桿、兩根吊架。 */
function createSpare(detail: VehicleDetail): Pieces {
  const high = detail === 'high';
  const profile = high ? [[0.12, -0.06], [0.2, -0.068], [0.252, -0.046], [0.264, 0], [0.252, 0.046], [0.2, 0.068], [0.12, 0.06]] : [[0.12, -0.06], [0.25, -0.05], [0.25, 0.05], [0.12, 0.06]];
  const tire = normalized(new LatheGeometry(profile.map(([radius = 0, up = 0]) => new Vector2(radius, up)), high ? 20 : 10));
  const rod: Point3[] = [[-0.36, 0.3, 1.66], [-0.345, 0.246, 1.66], [0, 0.243, 1.66], [0.045, 0.29, 1.662], [0.1, 0.3, 1.664]];
  return [
    ['trim', merged([tire.translate(-0.14, 0.316, 1.385), normalized(new CircleGeometry(0.13, 8).rotateX(-Math.PI / 2).translate(-0.14, 0.374, 1.385))])],
    ...(high ? ([['paint', merged([tube(rod, 0.007, 4), box([0.032, 0.17, 0.026], [-0.262, 0.47, 1.62]), box([0.026, 0.13, 0.026], [-0.162, 0.49, 1.62])])]] satisfies Pieces) : []),
  ];
}

/** 駕駛室後面、框架底下的一塊鐵片，中間一個方孔：孔後面是黑的，右邊的孔裡是加油口。 */
function createBracket(): BufferGeometry {
  const ring = (z0: number, z1: number, y0: number, y1: number, x: number): Point3[] => {
    const loop = roundedBox(z0, z1, y0, y1, 0.018, 1).map(([z, y]): Point3 => [x, y, z]);
    return [...loop, ...loop.slice(0, 1)];
  };
  const [outer, inner] = [ring(-0.27, 0.026, 0.457, 0.612, 0.722), ring(-0.2, -0.04, 0.498, 0.572, 0.722)];
  return new FacetBuilder()
    .grid([outer, inner], [1, 0, 0])
    .grid([inner, inner.map(([x, y, z]): Point3 => [x - 0.02, y, z])], ({ y, z }) => [0, 0.535 - y, -0.12 - z])
    .grid([outer, outer.map(([x, y, z]): Point3 => [x - 0.02, y, z])], ({ y, z }) => [0, y - 0.535, z + 0.12])
    .build();
}

export function createKeitruckChassis(detail: VehicleDetail): Pieces {
  const high = detail === 'high';
  // 大樑從駕駛室底下往後抬高，跨過後軸。
  const rail = folded('x', [[0.34, 0.37], [0.1, 0.37], [-0.28, 0.53], [-1.655, 0.53], [-1.655, 0.61], [-0.24, 0.61], [0.14, 0.46], [0.34, 0.46]], 0.36, 0.415);
  const cover = folded('x', [[-0.02, 0.258], [-0.83, 0.258], [-0.83, 0.52], [-0.4, 0.535], [-0.1, 0.42]], -0.5, -0.24);
  const axle = normalized(new CylinderGeometry(0.036, 0.036, 1.1, high ? 7 : 5, 1, true).rotateZ(Math.PI / 2).translate(0, 0.268, 1.053));
  return [
    ['paint', bothSides(rail)],
    ...createWheelhouse(),
    ...createSpare(detail),
    ['trim', merged([
      // 後輪後面的擋泥板。
      bothSides(box([0.185, 0.19, 0.008], [0.64, 0.407, 1.402])),
      cover,
      axle,
      // 左邊的電瓶箱、右邊的油箱。
      blockOf(detail, [0.16, 0.25, 0.31], [-0.61, 0.45, 0.31], 0.018),
      blockOf(detail, [0.34, 0.24, 0.6], [0.51, 0.42, 0.37], 0.05),
      box([1, 0.1, 0.1], [0, 0.56, 1.58]),
      ...(high ? [box([0.13, 0.13, 0.16], [0.05, 0.268, 1.053]), bothSides(folded('x', [[-0.55, 0.42], [-1.05, 0.33], [-1.5, 0.42], [-1.5, 0.445], [-1.05, 0.355], [-0.55, 0.445]], 0.47, 0.52))] : []),
    ])],
    ...(high ? ([['paint', bothSides(createBracket())], ['trim', merged([bothSides(box([0.01, 0.11, 0.2], [0.7, 0.535, -0.12])), normalized(new CylinderGeometry(0.03, 0.03, 0.03, 10).rotateZ(Math.PI / 2).translate(0.714, 0.535, -0.12))])], ['chrome', tube([[-0.6, 0.31, 0.12], [-0.62, 0.285, 0.16], [-0.62, 0.285, 0.4], [-0.6, 0.31, 0.44]], 0.01, 4)]] satisfies Pieces) : []),
    // 排氣管：燻黑的。
    ['trim', normalized(new CylinderGeometry(0.019, 0.019, 0.24, high ? 8 : 5).rotateX(Math.PI / 2).translate(0.44, 0.335, 1.5))],
  ];
}
