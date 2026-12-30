// 廂型車的輪子：沒有胎紋的輪胎，衝壓的鋼圈（一圈通風孔、鼓起的輪轂、螺帽）。
// 輪軸沿本地 X、外側面朝 +X。四顆輪子就佔掉一台車三分之一的面數，每一圈的點數都省著用。
import { CylinderGeometry, LatheGeometry, Vector2, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { merged, normalized, steps } from './carFittings';
import type { Place } from './carModelKit';
import type { CarModelWheel } from './carModelParts';
import { spline } from './carShell';
import { AXLES_Z } from './vanShape';
import { cornerOn, createLip, cut, inset, sheetGeometry, weave, type Outline, type Sheet } from './vanSheet';

export interface VanWheelStyle {
  readonly radiusM: number;
  readonly widthM: number;
  readonly rimRadiusM: number;
  readonly rimColor: number;
  /** 通風孔有幾個、沿著圈多寬。 */
  readonly holes: number;
  readonly holeM: number;
  /** 輪心離車身中線多遠。 */
  readonly xM: number;
}

type Profile = readonly (readonly [axialM: number, radiusM: number])[];

/** 斷面繞輪軸轉一圈；往 +X 走的那一段朝外。輪軸上的那一圈縮成一點，退化的三角形不要。 */
function lathe(profile: Profile, segments: number): BufferGeometry {
  const geometry = normalized(new LatheGeometry(profile.map(([axialM, radiusM]) => new Vector2(radiusM, axialM)), segments).rotateZ(-Math.PI / 2));
  const corners = [...(geometry.getIndex()?.array ?? [])];
  const isHub = (vertex: number | undefined): boolean => profile[(vertex ?? 0) % profile.length]?.[1] === 0;
  return geometry.setIndex(corners.filter((_, index) => corners.slice(index - (index % 3), index - (index % 3) + 3).filter(isHub).length < 2));
}

function createTire({ radiusM, widthM, rimRadiusM }: VanWheelStyle, detail: VehicleDetail, segments: number): BufferGeometry {
  const half = widthM / 2;
  const wallM = radiusM - rimRadiusM;
  // 內側用一片蓋起來，從車底看過來不會穿過去。
  const inner: Profile = [[-half, 0], [-half, rimRadiusM + 0.5 * wallM]];
  const outer: Profile = [[half, rimRadiusM + 0.55 * wallM], [0.74 * half, rimRadiusM - 0.004]];
  return lathe(
    detail === 'high'
      ? [...inner, [-0.74 * half, radiusM], [0.64 * half, radiusM], [0.88 * half, radiusM - 0.014], ...outer.slice(0, 1), [0.93 * half, rimRadiusM + 0.16 * wallM], ...outer.slice(1)]
      : [...inner, [-0.76 * half, radiusM], [0.76 * half, radiusM], ...outer],
    segments,
  );
}

/** 鋼圈的盤面，挖了一圈通風孔：high 是修過角、有厚度的孔，low 隔一格空一格。 */
function createDisc({ widthM, rimRadiusM, holes, holeM }: VanWheelStyle, hubM: number, edgeM: number, detail: VehicleDetail): BufferGeometry {
  const lipXM = 0.4 * widthM;
  /** 盤面：外圈凹進去，往中間鼓起來。 */
  const faceXM = spline([[hubM, lipXM - 0.006], [0.56 * rimRadiusM, lipXM - 0.014], [edgeM, lipXM - 0.05]]);
  /** 盤面上的 (y, z)；凸出量沿盤面的法線。 */
  const place: Place = (yM, zM, proudM) => {
    const radiusM = Math.hypot(yM, zM);
    const slope = (faceXM(radiusM + 0.001) - faceXM(radiusM - 0.001)) / 0.002;
    const outM = proudM / Math.hypot(1, slope);
    return [faceXM(radiusM) + outM, yM * (1 - (slope * outM) / radiusM), zM * (1 - (slope * outM) / radiusM)];
  };
  const angles = steps(0, 2 * Math.PI, 2 * holes);
  const ring = (radiusM: number, sectors: readonly number[]): ReturnType<typeof cornerOn>[] => sectors.map((angleRad) => cornerOn(place, radiusM * Math.cos(angleRad), radiusM * Math.sin(angleRad)));
  if (detail === 'low') {
    const band = (radii: readonly number[], sectors: readonly number[]): Sheet => weave(radii.map((radiusM) => ring(radiusM, sectors)));
    const spokes = angles.slice(0, -1).flatMap((angleRad, index) => (index % 2 === 0 ? band([0.64 * rimRadiusM, edgeM - 0.012], [angleRad, angles[index + 1] ?? 0]) : []));
    return sheetGeometry([...band([hubM, 0.64 * rimRadiusM], angles), ...spokes, ...band([edgeM - 0.012, edgeM], angles)]);
  }
  let face = weave([hubM, 0.56 * rimRadiusM, edgeM].map((radiusM) => ring(radiusM, angles)));
  const rims: Sheet[] = [];
  for (const turn of angles.slice(0, -1).filter((_, index) => index % 2 === 0)) {
    // 梯形孔，外側兩個角修掉：沿著圈寬 holeM。
    const outline: Outline = ([[-0.42, -0.13], [0.42, -0.13], [0.58, 0.05], [0.36, 0.12], [-0.36, 0.12], [-0.58, 0.05]] as const).map(([across, out]) => {
      const [radial, along] = [(0.77 + out) * rimRadiusM, across * holeM];
      return [radial * Math.cos(turn) - along * Math.sin(turn), radial * Math.sin(turn) + along * Math.cos(turn)];
    });
    face = cut(face, outline).outside;
    rims.push(createLip(place, outline, inset(outline, 0.004), 0, -0.02));
  }
  return sheetGeometry([...face, ...rims.flat()]);
}

function createRim(style: VanWheelStyle, detail: VehicleDetail, segments: number): BufferGeometry {
  const { widthM, rimRadiusM } = style;
  const high = detail === 'high';
  const lipXM = 0.4 * widthM;
  const [hubM, edgeM] = [0.36 * rimRadiusM, rimRadiusM - 0.022];
  const parts = [
    createDisc(style, hubM, edgeM, detail),
    // 外緣的唇與桶身；輪轂與中央的蓋子。
    lathe([...(high ? ([[lipXM - 0.004, rimRadiusM + 0.006]] as const) : []), [lipXM + 0.006, rimRadiusM + 0.001], [lipXM, rimRadiusM - 0.013], [lipXM - 0.056, edgeM - 0.001]], segments),
    lathe([[lipXM - 0.006, hubM + 0.001], [lipXM + 0.004, 0.82 * hubM], [lipXM + 0.012, 0]], high ? 12 : 8),
  ];
  if (high) {
    const nut = normalized(new CylinderGeometry(0.004, 0.011, 0.02, 6, 1, true).rotateZ(-Math.PI / 2).translate(lipXM + 0.008, 0.7 * hubM, 0));
    parts.push(...steps(0, 2 * Math.PI, 5).slice(1).map((angleRad) => nut.clone().rotateX(angleRad)));
  }
  return merged(parts);
}

export function createVanWheel(style: VanWheelStyle, detail: VehicleDetail): CarModelWheel {
  const segments = detail === 'high' ? 28 : 16;
  return {
    radiusM: style.radiusM,
    widthM: style.widthM,
    rimRadiusM: style.rimRadiusM,
    rimColor: style.rimColor,
    tire: createTire(style, detail, segments),
    rim: createRim(style, detail, segments),
    centers: [
      [style.xM, style.radiusM, AXLES_Z[0]],
      [style.xM, style.radiusM, AXLES_Z[1]],
    ],
  };
}
