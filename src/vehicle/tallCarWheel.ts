// 高車身日本車的輪子：輪胎、圈緣、中間的蓋子，加上一片片硬邊折面拼成的圈面（鐵圈的塑膠蓋與鋁圈都這樣做，只差折面的位置）。
// 輪軸沿本地 X、外側面朝 +X。四顆輪子佔掉一台車五分之一的面數，每一圈的點數都省著用。
import type { BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { merged, normalized, steps } from './carFittings';
import type { CarModelWheel } from './carModelParts';
import { FacetBuilder, type Point3 } from './facetBuilder';

/** 圈面上的一點：離輪心幾成圈徑、在一個扇區裡轉了幾成、比圈緣深多少。 */
type RimPoint = readonly [radiusShare: number, turnShare: number, depthM: number];
/** 一片四角形：內側兩點、外側兩點，都是由前往後轉。片與片之間沒有東西的地方看進去是黑的。 */
export type RimFacet = readonly [RimPoint, RimPoint, RimPoint, RimPoint];

export interface TallCarWheelStyle {
  readonly radiusM: number;
  readonly widthM: number;
  readonly rimRadiusM: number;
  readonly rimColor: number;
  /** 輪心離車身中線多遠。 */
  readonly xM: number;
  /** 一個扇區的折面，繞一圈重複 sectors 次。 */
  readonly sectors: number;
  readonly facets: Readonly<Record<VehicleDetail, readonly RimFacet[]>>;
  /** 中間的蓋子：半徑佔幾成、邊緣與正中各比圈緣深多少。 */
  readonly hub: readonly [radiusShare: number, edgeM: number, middleM: number];
}

/** 斷面 [軸向, 半徑] 繞輪軸轉一圈；第一段要背對或遠離整圈的中心。 */
function turned(profile: readonly (readonly [number, number])[], segments: number): Point3[][] {
  const angles = steps(0, 2 * Math.PI, segments).slice(1);
  return profile.map(([axialM, radiusM]) => angles.map((angleRad): Point3 => [axialM, radiusM * Math.sin(angleRad), radiusM * Math.cos(angleRad)]));
}

function createTire({ radiusM, widthM, rimRadiusM }: TallCarWheelStyle, detail: VehicleDetail, segments: number): BufferGeometry {
  const half = widthM / 2;
  const wallM = radiusM - rimRadiusM;
  const bead = [0.7 * half, rimRadiusM - 0.004] as const;
  const profile =
    detail === 'high'
      ? ([[-0.8 * half, radiusM], [0.68 * half, radiusM], [0.9 * half, radiusM - 0.012], [half, rimRadiusM + 0.52 * wallM], [0.94 * half, rimRadiusM + 0.14 * wallM], bead] as const)
      : ([[-0.8 * half, radiusM], [0.8 * half, radiusM], [half, rimRadiusM + 0.5 * wallM], bead] as const);
  const rings = turned(profile, segments);
  // 圈面後面一片黑的：從折面之間看進去、從車底看過來都不會穿過去。
  const backing = turned([[-0.45 * half, rimRadiusM + 0.004]], segments / 2)[0] ?? [];
  return new FacetBuilder().loop(rings).fan(rings[0] ?? [], [-half, 0, 0], [-1, 0, 0]).fan(backing, [-0.45 * half, 0, 0], [1, 0, 0]).build();
}

function createRim({ widthM, rimRadiusM, sectors, facets, hub }: TallCarWheelStyle, detail: VehicleDetail, segments: number): BufferGeometry {
  const high = detail === 'high';
  const lipXM = 0.41 * widthM;
  const builder = new FacetBuilder();
  // 圈緣：一圈細細的亮邊，再往裡收。
  const lip = [[lipXM + 0.001, rimRadiusM + 0.003], [lipXM + 0.006, rimRadiusM - 0.004], [lipXM - 0.012, rimRadiusM - 0.012]] as const;
  builder.loop(turned(high ? lip : [[lipXM + 0.004, rimRadiusM + 0.003], lip[2]], segments));

  const sectorRad = (2 * Math.PI) / sectors;
  for (let sector = 0; sector < sectors; sector += 1) {
    const at = ([share, turnShare, depthM]: RimPoint): Point3 => {
      const angleRad = (sector + turnShare) * sectorRad;
      return [lipXM - depthM, share * rimRadiusM * Math.cos(angleRad), share * rimRadiusM * Math.sin(angleRad)];
    };
    for (const [innerFrom, innerTo, outerFrom, outerTo] of facets[detail]) {
      builder.grid([[at(innerFrom), at(innerTo)], [at(outerFrom), at(outerTo)]], [1, 0, 0]);
    }
  }

  const [hubShare, edgeM, middleM] = hub;
  const cap = turned(([[1, edgeM], [0.72, middleM]] as const).map(([share, depthM]) => [lipXM - depthM, share * hubShare * rimRadiusM]), high ? 16 : 8);
  builder.loop(cap).fan(cap.at(-1) ?? [], [lipXM - middleM + 0.002, 0, 0], [1, 0, 0]);
  return normalized(builder.build());
}

export function createTallCarWheel(style: TallCarWheelStyle, axlesZM: readonly [number, number], detail: VehicleDetail): CarModelWheel {
  // 4 的倍數：胎面的最低點才剛好著地。
  const segments = detail === 'high' ? 28 : 12;
  return {
    radiusM: style.radiusM,
    widthM: style.widthM,
    rimRadiusM: style.rimRadiusM,
    rimColor: style.rimColor,
    tire: merged([createTire(style, detail, segments)]),
    rim: createRim(style, detail, segments),
    centers: [
      [style.xM, style.radiusM, axlesZM[0]],
      [style.xM, style.radiusM, axlesZM[1]],
    ],
  };
}
