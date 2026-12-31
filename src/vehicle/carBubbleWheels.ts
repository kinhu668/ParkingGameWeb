// 圓頂小車的十吋小輪子：胎壁高高的窄輪胎、象牙色的鋼圈、鍍鉻的輪轂蓋。輪軸沿 X、外側面朝 +X、中心在原點。
// 鋼圈是烤漆的，算在車身的 accent 分區（輪胎與鍍鉻的輪轂蓋才是「輪子」）。
import type { BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { merged, steps } from './carFittings';
import { sheet, softened, type Uv } from './carSurferKit';
import type { WheelSize } from './carWheel';
import { FacetBuilder, type Outward, type Point3 } from './facetBuilder';

export const BUBBLE_WHEEL: WheelSize = { radiusM: 0.245, widthM: 0.122, rimRadiusM: 0.138 };
/** 一圈的段數是 4 的倍數：最低點與前後兩端剛好在輪胎的半徑上。 */
const SEGMENTS = { high: 28, low: 16 } as const satisfies Record<VehicleDetail, number>;

/** [沿輪軸的位置, 半徑] 的一條輪廓繞輪軸轉一圈。 */
export function turned(profile: readonly Uv[], segments: number, outward: Outward = [1, 0, 0]): BufferGeometry {
  return softened(
    sheet(profile.map(([axialM, radiusM]) => steps(0, 2 * Math.PI, segments).map((angleRad): Point3 => [axialM, radiusM * Math.cos(angleRad), radiusM * Math.sin(angleRad)])), outward),
    35,
  );
}

/** 輪胎：[沿輪軸, 半徑]，從外側的胎唇到內側；胎面上兩道溝。 */
const TIRE = {
  high: [
    [0.044, 0.138], [0.0605, 0.166], [0.0595, 0.205], [0.047, 0.2375], [0.0195, 0.2447], [0.0155, 0.2385], [0.0115, 0.245],
    [-0.0115, 0.245], [-0.0155, 0.2385], [-0.0195, 0.2447], [-0.047, 0.2375], [-0.061, 0.17],
  ],
  low: [[0.044, 0.138], [0.061, 0.182], [0.044, 0.245], [-0.044, 0.245], [-0.061, 0.182]],
} as const satisfies Record<VehicleDetail, readonly Uv[]>;

/** 鋼圈：翻出來的胎唇、一道深槽，再鼓起來到輪轂蓋底下。 */
const DISC = {
  high: [[0.043, 0.142], [0.054, 0.136], [0.03, 0.122], [0.027, 0.112], [0.042, 0.082]],
  low: [[0.053, 0.139], [0.028, 0.118], [0.042, 0.08]],
} as const satisfies Record<VehicleDetail, readonly Uv[]>;

/** 輪轂蓋：鼓鼓的鍍鉻帽子，中間再凸起一小圈。 */
const CAP = {
  high: [[0.037, 0.087], [0.049, 0.081], [0.0595, 0.055], [0.0635, 0.025], [0.0645, 0]],
  low: [[0.038, 0.086], [0.056, 0.058], [0.0635, 0]],
} as const satisfies Record<VehicleDetail, readonly Uv[]>;

export function createBubbleWheel(detail: VehicleDetail): Record<'tire' | 'disc' | 'cap', BufferGeometry> {
  const segments = SEGMENTS[detail];
  const back = steps(0, 2 * Math.PI, 12).slice(1).map((angleRad): Point3 => [-0.05, 0.19 * Math.cos(angleRad), 0.19 * Math.sin(angleRad)]);
  return {
    // 內側封起來：從輪拱裡面看得到輪子的背面。
    tire: merged([turned(TIRE[detail], segments), new FacetBuilder().fan(back, [-0.05, 0, 0], [-1, 0, 0]).build()]),
    disc: turned(DISC[detail], segments),
    cap: turned(CAP[detail], detail === 'high' ? 18 : 8),
  };
}
