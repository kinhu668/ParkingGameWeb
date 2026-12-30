// 衝浪客老休旅車的輪子：胎壁高高的越野胎，五個長孔的老式鋁圈。
// 輪軸沿 X、外側面朝 +X、中心在原點（左側的輪子由 props/parkedCars.ts 轉半圈）。
import type { BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { merged, steps } from './carFittings';
import type { Place } from './carModelKit';
import type { WheelSize } from './carWheel';
import { createWindow, mix, sheet, softened, type Quad } from './carSurferKit';
import { FacetBuilder, type Point3 } from './facetBuilder';

/** 一圈的段數是 4 的倍數：最低點與前後兩端剛好在輪胎的半徑上。 */
const SEGMENTS = { high: 32, low: 12 } as const;
const SLOTS = 5;

/** [沿輪軸的位置, 半徑] 的一條輪廓繞輪軸轉一圈。 */
function turned(profile: readonly (readonly [number, number])[], segments: number): Point3[][] {
  return profile.map(([axialM, radiusM]) =>
    steps(0, 2 * Math.PI, segments).map((angleRad): Point3 => [axialM, radiusM * Math.cos(angleRad), radiusM * Math.sin(angleRad)]),
  );
}

/** 輪圈的正面：從輪胎的胎唇捲進來的亮唇，再往內是微微內凹的盤面。 */
const faceXM = (radiusM: number): number => mix(0.088, 0.066, radiusM / 0.19);

/** 輪胎，以及輪圈長孔後面看得到的深色煞車鼓。 */
function createTire({ radiusM, widthM, rimRadiusM }: WheelSize, detail: VehicleDetail): BufferGeometry {
  const halfM = widthM / 2;
  const wallM = radiusM - rimRadiusM;
  /** [沿輪軸的位置（半寬的比例）, 半徑]，從外側的胎唇到內側。 */
  const profile: readonly (readonly [number, number])[] =
    detail === 'high'
      ? [
          [0.74, rimRadiusM], [0.96, rimRadiusM + 0.22 * wallM], [1, rimRadiusM + 0.52 * wallM], [0.95, radiusM - 0.034],
          [0.82, radiusM - 0.006], [0, radiusM], [-0.82, radiusM - 0.006], [-1, rimRadiusM + 0.5 * wallM],
        ]
      : [
          [0.74, rimRadiusM], [1, rimRadiusM + 0.45 * wallM], [0.86, radiusM - 0.006],
          [0, radiusM], [-0.86, radiusM - 0.006], [-1, rimRadiusM + 0.45 * wallM],
        ];
  const rows = turned(profile.map(([share, atM]) => [share * halfM, atM]), SEGMENTS[detail]);
  /** 一片圓盤。 */
  const disc = (axialM: number, ownRadiusM: number, facing: number): BufferGeometry =>
    new FacetBuilder().fan(turned([[axialM, ownRadiusM]], 12)[0]?.slice(1) ?? [], [axialM, 0, 0], [facing, 0, 0]).build();
  return merged([
    softened(sheet(rows, [1, 0, 0]), 50),
    disc(0.03, rimRadiusM - 0.01, 1),
    // 內側也封起來：從車頭底下看得到輪子的背面。
    disc(-0.9 * halfM, rimRadiusM + 0.6 * wallM, -1),
    ...(detail === 'low' ? [createSlots(0.003)] : []),
  ]);
}

/** low：長孔只是貼在盤面上的五片深色。 */
function createSlots(proudM: number): BufferGeometry {
  const at = (radiusM: number, angleRad: number): Point3 => [
    faceXM(radiusM) + proudM,
    radiusM * Math.cos(angleRad),
    radiusM * Math.sin(angleRad),
  ];
  return merged(
    steps(0, 2 * Math.PI, SLOTS).slice(1).map((middleRad) =>
      sheet([0.092, 0.156].map((radiusM) => [-0.33, 0.33].map((offRad) => at(radiusM, middleRad + offRad))), [1, 0, 0]),
    ),
  );
}

function createRim({ rimRadiusM }: WheelSize, detail: VehicleDetail): BufferGeometry {
  const segments = SEGMENTS[detail];
  const dishM = rimRadiusM - 0.022;
  const lipProfile = [[0.086, rimRadiusM + 0.003], [0.1, rimRadiusM + 0.001], [0.101, rimRadiusM - 0.009], [faceXM(dishM), dishM]] as const;
  const lip = sheet(turned(lipProfile, segments), [1, 0, 0]);
  const hubM = 0.06;
  const capProfile = [[faceXM(hubM), hubM], [0.1, 0.05], [0.116, 0.042], [0.121, 0.02], [0.1215, 0]] as const;
  const cap = sheet(detail === 'high' ? turned(capProfile, 12) : turned(capProfile.slice(2), 8), [1, 0, 0]);
  if (detail === 'low') {
    return softened(merged([lip, sheet(turned([[faceXM(dishM), dishM], [faceXM(0.04), 0.04]], segments), [1, 0, 0]), cap]), 40);
  }
  // 盤面分成五塊，每塊中間挖一個圓角的長孔；u 是沿圓周走的長度（在半徑 meanM 的地方量）。
  const meanM = 0.12;
  const halfM = (Math.PI / SLOTS) * meanM;
  const cell: Quad = [[-halfM, hubM], [halfM, hubM], [halfM, dishM], [-halfM, dishM]];
  const hole: Quad = [[-0.034, 0.09], [0.034, 0.09], [0.043, 0.157], [-0.043, 0.157]];
  const slots = steps(0, 2 * Math.PI, SLOTS).slice(1).flatMap((middleRad) => {
    const place: Place = (u, radiusM, proudM) => [
      faceXM(radiusM) + proudM,
      radiusM * Math.cos(middleRad + u / meanM),
      radiusM * Math.sin(middleRad + u / meanM),
    ];
    const { panel, rubber } = createWindow(place, cell, hole, { radiusM: 0.02, depthM: 0.03, arc: 2, columns: 2 });
    return [panel, rubber];
  });
  return softened(merged([lip, ...slots, cap]), 40);
}

export function createSurferWheel(size: WheelSize, detail: VehicleDetail): { tire: BufferGeometry; rim: BufferGeometry } {
  return { tire: createTire(size, detail), rim: createRim(size, detail) };
}
