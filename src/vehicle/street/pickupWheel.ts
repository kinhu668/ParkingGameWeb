// 皮卡的輪子：六根成對的輪輻（wheels.ts），外面換成一格一格胎塊的全地形胎。
import type { BufferGeometry } from 'three';
import type { VehicleDetail } from '../../render/quality';
import type { CarModelWheel } from '../carModelParts';
import type { Point3 } from '../facetBuilder';
import { look, PartMesh, turn } from '../hero/partMesh';
import { AXLE_M, WHEEL } from './pickupShape';
import { ALLOY, ALLOY_FLANK, streetWheel } from './wheels';

/** 輪心的 x：胎壁比輪拱的飾邊縮進兩公分。 */
const TRACK_HALF_M = 0.825;
/** 一圈幾個胎塊；胎塊間的溝多深。 */
const BLOCKS = 24;
const GROOVE_M = 0.009;
const RUBBER = look(0xffffff, 1);

export function pickupWheel(detail: VehicleDetail): CarModelWheel {
  const wheel = streetWheel({ ...WHEEL, spokes: 12, pairing: 0.44, spokeHalfM: [0.0175, 0.019], face: ALLOY, flank: ALLOY_FLANK }, TRACK_HALF_M, [-AXLE_M, AXLE_M], detail);
  return detail === 'high' ? { ...wheel, tire: allTerrainTire() } : wheel;
}

/** 胎面與胎肩的胎塊：塊與溝交替，內外兩側錯開半格。 */
function allTerrainTire(): BufferGeometry {
  const { radiusM: outer, widthM, rimRadiusM: rim } = WHEEL;
  const half = widthM / 2;
  const wall = outer - rim;
  // [沿輪軸, 半徑, 溝裡往內縮多少（GROOVE_M 的倍數）, 往前錯開幾格]，由內側的胎唇到外側。
  const rows: readonly (readonly [number, number, number, number])[] = [
    [-half + 0.01, rim, 0, 0], [-half, rim + 0.6 * wall, 0, 0], [-half + 0.02, outer - 0.003, 1, 0], [0, outer, 1, 0.25], [half - 0.03, outer - 0.002, 1, 0.5], [half - 0.008, outer - 0.014, 1, 0.5], [half - 0.001, outer - 0.042, 0.35, 0.5],
    [half, rim + 0.5 * wall, 0, 0.5], [half - 0.01, rim - 0.002, 0, 0.5],
  ];
  const mesh = new PartMesh();
  // 一格四個邊：塊的頭、塊的尾、溝的頭、溝的尾。
  const marks = Array.from({ length: BLOCKS }, (_, i) => [[i, 0], [i + 0.62, 0], [i + 0.7, 1], [i + 0.92, 1]] as const).flat();
  const ring = (row: (typeof rows)[number]): Point3[] => [...marks, [BLOCKS, 0] as const].map(([at, groove]): Point3 => {
    const [x, r, cut, shift] = row;
    const angle = (2 * Math.PI * (at + shift)) / BLOCKS;
    const reach = r - GROOVE_M * cut * groove;
    return [x, reach * Math.cos(angle), reach * Math.sin(angle)];
  });
  mesh.grid(rows.map(ring), RUBBER, { outward: [1, 0, 0] });
  // 輪子朝車底的那一面：一片黑，太陽才不會穿過胎和輻條漏到影子上。
  mesh.revolve([[-half + 0.012, 0, RUBBER], [-half + 0.012, rim, RUBBER]], turn(12));
  const tire = mesh.build();
  tire.deleteAttribute('color');
  tire.deleteAttribute('finish');
  return tire;
}
