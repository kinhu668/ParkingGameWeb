// 輕型卡車的 12 吋鋼圈輪子：外圈一道圓唇、中間鼓起的盤面上一圈圓孔、凹進去的輪轂。輪軸沿本地 X、外側面朝 +X。
import { CircleGeometry, CylinderGeometry, LatheGeometry, Vector2, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { merged, normalized } from './carFittings';
import type { CarModelWheel } from './carModelParts';
import type { Point3 } from './facetBuilder';

const SIZE = { radiusM: 0.268, widthM: 0.145, rimRadiusM: 0.17 } as const;

/** 斷面 [往外多遠, 半徑] 繞輪軸轉一圈，由裡往外、再往輪心。 */
export const turned = (profile: readonly (readonly [number, number])[], segments: number): BufferGeometry =>
  normalized(new LatheGeometry(profile.map(([out, radius]) => new Vector2(radius, out)), segments).rotateZ(-Math.PI / 2));
/** 朝外的一片圓。 */
export const disc = (radiusM: number, segments: number, at: Point3): BufferGeometry => normalized(new CircleGeometry(radiusM, segments).rotateY(Math.PI / 2).translate(...at));
/** 圓孔是洞，不是一片灰色的圓：法線朝車子裡面，太陽就照不到。 */
export function asHole(geometry: BufferGeometry): BufferGeometry {
  const normals = geometry.getAttribute('normal');
  for (let vertex = 0; vertex < normals.count; vertex += 1) {
    normals.setXYZ(vertex, -1, 0, 0);
  }
  return geometry;
}
/** 繞輪軸一圈 count 個點（孔、螺帽），從 turn 開始。 */
export const spread = (count: number, radiusM: number, outM: number, turn = 0): Point3[] =>
  Array.from({ length: count }, (_, index) => {
    const angle = turn + (2 * Math.PI * index) / count;
    return [outM, radiusM * Math.cos(angle), radiusM * Math.sin(angle)];
  });

export function createSteelWheel(detail: VehicleDetail): Omit<CarModelWheel, 'centers'> {
  const high = detail === 'high';
  const [around, middle] = high ? [24, 16] : [16, 8];
  const half = SIZE.widthM / 2;
  // 裡側的胎壁看不到，只給兩圈；外側的胎肩要圓。
  const profile = high
    ? ([[-half, 0.2], [-0.05, 0.268], [0.048, 0.268], [0.064, 0.257], [half, 0.224], [0.064, 0.178], [0.056, 0.17]] as const)
    : ([[-half, 0.2], [-0.056, 0.268], [0.056, 0.268], [half, 0.222], [0.058, 0.17]] as const);
  return {
    ...SIZE,
    rimColor: 0xc6cacc,
    // 孔、鏽了的軸頭跟輪胎一樣是黑的，併在一起。
    tire: merged([
      turned(profile, around),
      normalized(new CircleGeometry(0.2, around).rotateY(-Math.PI / 2).translate(-half, 0, 0)),
      ...(high ? spread(14, 0.126, 0.0452).map((at) => asHole(disc(0.0125, 6, at))) : []),
      turned([[0.03, 0.03], [0.054, 0.027]], high ? 8 : 6),
      disc(0.027, high ? 8 : 6, [0.054, 0, 0]),
    ]),
    rim: merged(
      high
        ? [
            turned([[0.06, 0.178], [0.068, 0.1745], [0.066, 0.1665], [0.026, 0.156]], around),
            turned([[0.0255, 0.16], [0.039, 0.142], [0.051, 0.104], [0.05, 0.096], [0.034, 0.082], [0.032, 0.026]], middle),
            ...spread(4, 0.05, 0.036).flatMap((at) => [normalized(new CylinderGeometry(0.0065, 0.0095, 0.01, 5, 1, true).rotateZ(-Math.PI / 2).translate(...at)), disc(0.0065, 5, [at[0] + 0.005, at[1], at[2]])]),
          ]
        : [turned([[0.066, 0.174], [0.03, 0.156], [0.05, 0.1]], around), turned([[0.036, 0.13], [0.049, 0.098], [0.032, 0.08], [0.032, 0.026]], middle)],
    ),
  };
}
