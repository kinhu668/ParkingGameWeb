// 三輪貨車的九吋小輪子：窄窄的輪胎、黃色的碟形鋼圈、黑色輪轂與一小顆亮亮的油杯。輪軸沿 X、外側面朝 +X、中心在原點。
// 前輪只有一個、在中線上，兩側都看得到：輪胎左右對稱，鋼圈（烤漆，算在車身的 accent）兩側各裝一片。
import type { BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { turned } from './carBubbleWheels';
import { steps } from './carFittings';
import type { Uv } from './carSurferKit';
import type { WheelSize } from './carWheel';
import { FacetBuilder, type Point3 } from './facetBuilder';
import { disc, type Pieces } from './vanSheet';

export const TRIKE_WHEEL: WheelSize = { radiusM: 0.25, widthM: 0.123, rimRadiusM: 0.14 };
/** 一圈的段數是 4 的倍數：最低點與前後兩端剛好在輪胎的半徑上。 */
const SEGMENTS = { high: 24, low: 16 } as const satisfies Record<VehicleDetail, number>;

/** 輪胎的外側半邊：[沿輪軸, 半徑]，從胎唇到胎面；另外半邊對稱。 */
const TIRE = {
  high: [[0.045, 0.138], [0.0605, 0.171], [0.0612, 0.206], [0.047, 0.2375], [0.018, 0.25]],
  low: [[0.0615, 0.142], [0.048, 0.25]],
} as const satisfies Record<VehicleDetail, readonly Uv[]>;
/** 鋼圈：翻出來的胎唇、一道淺槽，再像盤子一樣斜斜地凹到輪轂。 */
const DISH = {
  high: [[0.044, 0.142], [0.0555, 0.1385], [0.0425, 0.124], [0.03, 0.082], [0.03, 0.036]],
  low: [[0.0535, 0.141], [0.0415, 0.122], [0.03, 0.036]],
} as const satisfies Record<VehicleDetail, readonly Uv[]>;
const HUB = { high: [[0.029, 0.041], [0.047, 0.037], [0.051, 0.012]], low: [[0.029, 0.041], [0.05, 0.012]] } as const satisfies Record<VehicleDetail, readonly Uv[]>;
const CAP = { high: [[0.049, 0.018], [0.062, 0.016], [0.067, 0.009], [0.068, 0]], low: [[0.049, 0.018], [0.067, 0]] } as const satisfies Record<VehicleDetail, readonly Uv[]>;

export function createTrikeWheel(detail: VehicleDetail): Record<'tire' | 'cap', BufferGeometry> {
  const half: readonly Uv[] = TIRE[detail];
  return {
    tire: turned([...half, ...half.map(([axialM, radiusM]): Uv => [-axialM, radiusM]).reverse()], SEGMENTS[detail], ({ x, y, z }) => [Math.sign(x), y * 0.01, z * 0.01]),
    cap: turned(CAP[detail], detail === 'high' ? 8 : 6),
  };
}

/** 輪子外側不會跟著輪胎一起畫的部分：黃色的鋼圈、五顆螺帽（尖尖的小錐）、黑色的輪轂。 */
export function createTrikeRim(detail: VehicleDetail): Pieces {
  const nuts = detail === 'high' ? steps(0, 2 * Math.PI, 5).slice(1) : [];
  return [
    ['accent', turned(DISH[detail], SEGMENTS[detail])],
    ['trim', turned(HUB[detail], detail === 'high' ? 12 : 8)],
    ...nuts.map((angleRad): Pieces[number] => {
      const [y, z] = [0.06 * Math.cos(angleRad), 0.06 * Math.sin(angleRad)];
      return ['chrome', new FacetBuilder().fan(disc(y, z, 0.0095, 0.0095, 5).map(([atY, atZ]): Point3 => [0.0295, atY, atZ]), [0.042, y, z], [1, 0, 0]).build()];
    }),
  ];
}
