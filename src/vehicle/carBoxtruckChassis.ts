// 兩噸箱型貨車貨廂底下的東西：大樑、車軸、油箱（右）、電瓶箱與踏階（左）、兩側的防捲入護欄、後輪的擋泥板、輪擋。
import type { BufferGeometry } from 'three';
import { tinted } from '../props/lotProps';
import type { VehicleDetail } from '../render/quality';
import { ahead, FRONT_AXLE_Z, REAR_AXLE_Z, STEEL } from './carBoxtruckShape';
import { createOuterWheels, WHEEL_X } from './carBoxtruckWheel';
import { box, merged } from './carFittings';
import { folded } from './carKeitruckShell';
import { bothSides } from './carModelKit';
import { blockOf, tube } from './carSurferKit';
import type { Point3 } from './facetBuilder';
import type { Pieces } from './vanSheet';

const span = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): BufferGeometry => box([x1 - x0, y1 - y0, z1 - z0], [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]);

/** 側面的護欄：上下兩根橫管，兩端往裡彎；直的柱子頂端彎進車底。 */
function createGuard(high: boolean): BufferGeometry {
  const [z0, z1] = [ahead(0.53), ahead(2.74)];
  const x = 0.945;
  const rail = (y: number): Point3[] => (high ? [[x - 0.13, y, z0 - 0.06], [x - 0.03, y, z0 - 0.045], [x, y, z0], [x, y, z1], [x - 0.03, y, z1 + 0.045], [x - 0.13, y, z1 + 0.06]] : [[x - 0.1, y, z0 - 0.06], [x, y, z0], [x, y, z1], [x - 0.1, y, z1 + 0.06]]);
  const post = (z: number): Point3[] => [[x - 0.004, 0.375, z], [x - 0.004, 0.7, z], ...(high ? [[x - 0.03, 0.75, z] as const] : []), [x - 0.11, 0.775, z]];
  const sides = high ? 5 : 3;
  return merged([...[0.385, 0.565].map((y) => tube(rail(y), 0.017, sides)), ...[z0 + 0.22, 0.5 * (z0 + z1), z1 - 0.22].map((z) => tube(post(z), 0.02, sides))]);
}

/** 後輪前後的白色吊架與擋泥板。 */
function createRearGuards(): Pieces {
  const at = (z: number): number => REAR_AXLE_Z + z;
  const bracket = (outline: readonly (readonly [z: number, y: number])[]): BufferGeometry => folded('x', outline.map(([z, y]) => [-at(z), y]), 0.86, 0.94);
  return [
    ['cargo', tinted(bothSides(merged([bracket([[-0.62, 0.8], [-0.47, 0.8], [-0.36, 0.64], [-0.43, 0.63]]), bracket([[0.42, 0.63], [0.36, 0.64], [0.45, 0.8], [0.56, 0.8]])])), 0xc4c7c8)],
    ['trim', bothSides(merged([
      // 輪子上方的平板、後面垂下來的膠皮。
      folded('x', [[-at(-0.42), 0.655], [-at(-0.3), 0.755], [-at(0.3), 0.755], [-at(0.42), 0.655], [-at(0.42), 0.67], [-at(0.3), 0.77], [-at(-0.3), 0.77], [-at(-0.42), 0.67]], 0.5, 0.945),
      span(0.5, 0.945, 0.17, 0.66, at(0.425), at(0.435)),
    ]))],
  ];
}

export function createChassis(detail: VehicleDetail): Pieces {
  const high = detail === 'high';
  const spring = (z: number, halfM: number): BufferGeometry => folded('x', [[-z + halfM, 0.5], [-z, 0.4], [-z - halfM, 0.5], [-z - halfM, 0.54], [-z, 0.45], [-z + halfM, 0.54]], 0.41, 0.48);
  const [tankZ0, tankZ1] = [ahead(0.6), ahead(1.32)];
  const tank = blockOf(detail, [0.43, 0.33, tankZ1 - tankZ0], [0.7, 0.575, 0.5 * (tankZ0 + tankZ1)], 0.06);
  /** 輪擋：黃色的楔子，插在護欄後面的架子上。 */
  const chock = (z: number): BufferGeometry => folded('x', [[-z - 0.07, 0.6], [-z + 0.07, 0.6], [-z + 0.06, 0.62], [-z - 0.04, 0.69], [-z - 0.07, 0.69]], 0.79, 0.88);
  return [
    ...createOuterWheels(detail),
    ['cargo', tinted(merged([
      bothSides(span(0.35, 0.42, 0.57, 0.785, ahead(-0.75), 2.82)),
      ...(high ? [-0.9, 0.2, 0.95, 2.1] : [-0.9, 2.1]).map((z) => span(-0.36, 0.36, 0.6, 0.75, z - 0.03, z + 0.03)),
      // 引擎與變速箱、前後軸、差速器、傳動軸。
      span(-0.3, 0.3, 0.36, 0.74, ahead(-0.55), ahead(0.75)),
      tube([[-0.7, 0.33, FRONT_AXLE_Z], [0.7, 0.33, FRONT_AXLE_Z]], 0.045, high ? 6 : 4),
      tube([[-WHEEL_X.rear, 0.347, REAR_AXLE_Z], [WHEEL_X.rear, 0.347, REAR_AXLE_Z]], 0.06, high ? 7 : 4),
      blockOf(detail, [0.3, 0.3, 0.32], [0, 0.35, REAR_AXLE_Z], 0.07),
      ...(high ? [tube([[0, 0.55, ahead(0.7)], [0, 0.4, REAR_AXLE_Z - 0.12]], 0.04, 6), bothSides(merged([spring(REAR_AXLE_Z, 0.6), spring(FRONT_AXLE_Z, 0.5)]))] : []),
    ]), STEEL)],
    ...createRearGuards(),
    ['cargo', tinted(bothSides(createGuard(high)), 0xc9cdce)],
    ['trim', merged([
      tank,
      // 左邊：電瓶箱，後面是工具箱。
      blockOf(detail, [0.36, 0.3, 0.44], [-0.72, 0.6, ahead(0.86)], 0.02),
      blockOf(detail, [0.4, 0.32, 0.62], [-0.72, 0.59, ahead(1.55)], 0.02),
    ])],
    ...(high
      ? ([
          // 油箱的兩條綁帶與加油蓋、電瓶箱上的踏板。
          ['cargo', tinted(merged([
            ...[tankZ0 + 0.17, tankZ1 - 0.17].map((z) => blockOf('low', [0.44, 0.34, 0.03], [0.7, 0.575, z], 0)),
            box([0.3, 0.02, 0.4], [-0.74, 0.76, ahead(0.86)]),
          ]), 0x4d5254)],
          ['chrome', tube([[0.86, 0.72, tankZ0 + 0.09], [0.9, 0.765, tankZ0 + 0.09]], 0.035, 8)],
          ['cargo', tinted(merged([chock(0.3), chock(0.48)]), 0xc08f1f)],
          ['cargo', tinted(box([0.12, 0.012, 0.42], [0.835, 0.592, 0.39]), STEEL)],
          // 小門底下的兩階踏板，架在左邊的護欄上。
          ['cargo', tinted(merged([0.405, 0.585].map((y) => box([0.1, 0.012, 0.42], [-0.915, y, ahead(0.93)]))), 0x8d9193)],
        ] satisfies Pieces)
      : []),
  ];
}
