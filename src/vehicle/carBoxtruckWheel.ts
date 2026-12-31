// 兩噸箱型貨車的 16 吋鋼圈輪子。前輪與後軸裡面的那一顆是同一個零件：盤面往外鼓，五個圓孔、五顆大螺帽；
// 後軸外面的那一顆反過來裝，盤面深深凹在裡面，它不會轉向，做成車身的零件。輪軸沿本地 X、外側面朝 +X。
import { CircleGeometry, CylinderGeometry, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { REAR_AXLE_Z } from './carBoxtruckShape';
import { merged, normalized, steps } from './carFittings';
import { asHole, disc, spread, turned } from './carKeitruckWheel';
import { bothSides, type Place } from './carModelKit';
import type { CarModelWheel } from './carModelParts';
import type { Uv } from './carSurferKit';
import { createDecal, disc as circle, sheetGeometry, type Pieces } from './vanSheet';

const SIZE = { radiusM: 0.347, widthM: 0.2, rimRadiusM: 0.221 } as const;
/** 右前輪、右後裡面與外面那一顆的輪心 x。 */
export const WHEEL_X = { front: 0.735, rear: 0.6, outer: 0.828 } as const;

/** 盤面的斜坡 [往外多遠, 半徑]：一顆往外鼓，反過來裝的那一顆往裡凹。 */
const FLANK = [[0.067, 0.202], [0.103, 0.142]] as const;
const DISH = [[-0.05, 0.194], [-0.1, 0.122]] as const;

/** 斜坡上的五個圓孔。 */
function createHoles([[fromM, outerM], [toM, innerM]]: readonly [Uv, Uv]): BufferGeometry {
  const slope = (toM - fromM) / (innerM - outerM);
  const size = Math.hypot(1, slope);
  // u 是繞輪軸的角度，v 是半徑。
  const onSlope: Place = (turn, radius, proudM) => {
    const r = radius - (proudM * slope) / size;
    return [fromM + slope * (radius - outerM) + proudM / size, r * Math.cos(turn), r * Math.sin(turn)];
  };
  return asHole(sheetGeometry(steps(0, 2 * Math.PI, 5).slice(1).flatMap((turn) => createDecal(onSlope, circle(turn, 0.5 * (outerM + innerM) - 0.003, 0.165, 0.02, 8), 0.002))));
}

export function createTruckWheel(detail: VehicleDetail): Omit<CarModelWheel, 'centers'> {
  const high = detail === 'high';
  const around = high ? 24 : 16;
  return {
    ...SIZE,
    rimColor: 0xc3c7c9,
    // 孔與輪轂四周的凹槽是黑的，跟輪胎併在一起。
    tire: merged([
      turned(high ? [[-0.1, 0.27], [-0.076, 0.345], [0.07, 0.347], [0.092, 0.328], [0.1, 0.285], [0.085, 0.221]] : [[-0.1, 0.27], [-0.076, 0.347], [0.076, 0.347], [0.1, 0.285], [0.085, 0.221]], around),
      normalized(new CircleGeometry(0.27, high ? 12 : 8).rotateY(-Math.PI / 2).translate(-0.1, 0, 0)),
      asHole(disc(0.075, 8, [0.098, 0, 0])),
      ...(high ? [createHoles(FLANK)] : []),
    ]),
    rim: merged(
      high
        ? [
            turned([[0.085, 0.231], [0.095, 0.226], [0.093, 0.216], [0.063, 0.203]], around),
            turned([...FLANK, [0.112, 0.13], [0.115, 0.12], [0.115, 0.063]], around),
            turned([[0.098, 0.043], [0.128, 0.04], [0.134, 0.033]], 8),
            disc(0.033, 8, [0.134, 0, 0]),
            ...spread(5, 0.1, 0.126, 0.63).flatMap(([x, y, z]) => [normalized(new CylinderGeometry(0.0155, 0.0185, 0.024, 6, 1, true).rotateZ(-Math.PI / 2).translate(x, y, z)), disc(0.0155, 6, [x + 0.012, y, z])]),
          ]
        : [turned([[0.094, 0.228], [0.067, 0.202], [0.11, 0.128]], around), turned([[0.107, 0.142], [0.115, 0.06]], 8)],
    ),
  };
}

/** 後軸外面的那兩顆：輪胎、看得到底的輪圈與往裡凹的盤面。中間的螺帽是裡面那一顆露出來的。 */
export function createOuterWheels(detail: VehicleDetail): Pieces {
  const high = detail === 'high';
  const around = high ? 24 : 16;
  const placed = (geometry: BufferGeometry): BufferGeometry => bothSides(geometry.translate(WHEEL_X.outer, SIZE.radiusM, REAR_AXLE_Z));
  return [
    // 第一圈是兩顆輪胎之間的溝，一直接到裡面那一顆。
    ['trim', placed(merged([
      turned(high ? [[-0.13, 0.3], [-0.08, 0.342], [0.07, 0.347], [0.092, 0.328], [0.1, 0.285], [0.085, 0.221]] : [[-0.13, 0.3], [-0.08, 0.342], [0.076, 0.347], [0.1, 0.285], [0.085, 0.221]], around),
      ...(high ? [createHoles(DISH)] : []),
    ]))],
    ['chrome', placed(merged(
      high
        ? [turned([[0.085, 0.231], [0.095, 0.226], [0.092, 0.214], [0.06, 0.207]], around), turned([[0.06, 0.208], [0.05, 0.198], [-0.05, 0.194]], around), turned(DISH, around)]
        : [turned([[0.094, 0.228], [-0.1, 0.14]], around)],
    ))],
  ];
}
