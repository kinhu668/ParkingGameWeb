// 路邊車的輪子：圓胎肩的輪胎，輪輻有斜邊與厚度的鋁圈，後面看得到碟盤。一顆輪子的外側朝 +X。
import type { VehicleDetail } from '../../render/quality';
import type { CarModelWheel } from '../carModelParts';
import type { Point3 } from '../facetBuilder';
import { look, PartMesh, turn, type Look } from '../hero/partMesh';
import { glossed } from './convert';

export interface StreetWheel {
  readonly radiusM: number;
  readonly widthM: number;
  readonly rimRadiusM: number;
  /** 輪輻幾根；每兩根靠近一點成一對（0 = 平均分，0.3 = 明顯成對）。 */
  readonly spokes: number;
  readonly pairing: number;
  /** 輪輻在輪轂、在輪圈邊的半寬。 */
  readonly spokeHalfM: readonly [hub: number, rim: number];
  /** 輪輻的正面與側面（深色的側面就是車削面的鋁圈）。 */
  readonly face: Look;
  readonly flank: Look;
  /** 寬的輪輻中間一道深色的凹槽，佔輪輻多寬（0 到 1）；不給就沒有。 */
  readonly groove?: number;
}

/** 輪圈的邊比胎壁最鼓的地方凹進去多少；輪轂的半徑（輪圈半徑的比例）。 */
const LIP_INSET_M = 0.01;
const HUB_SHARE = 0.27;
export const ALLOY = look(0xb4b7ba, 0.3, 0.85);
export const ALLOY_FLANK = look(0x85888c, 0.4, 0.8);
const IRON = look(0x7f7d79, 0.4, 0.7);
const SHADE = look(0x0b0b0c, 0.95);
const NUT = look(0x54565a, 0.35, 0.8);
const RUBBER = look(0xffffff, 1);

/** @param trackHalfM 右輪輪心的 x；axlesZM 前、後輪軸 */
export function streetWheel(wheel: StreetWheel, trackHalfM: number, axlesZM: readonly [number, number], detail: VehicleDetail): CarModelWheel {
  const { radiusM, widthM, rimRadiusM } = wheel;
  return {
    radiusM,
    widthM,
    rimRadiusM,
    tire: tire(wheel, detail),
    rim: glossed(rim(wheel, detail)),
    centers: [
      [trackHalfM, radiusM, axlesZM[0]],
      [trackHalfM, radiusM, axlesZM[1]],
    ],
  };
}

function tire({ radiusM: outer, widthM, rimRadiusM: rim }: StreetWheel, detail: VehicleDetail): ReturnType<PartMesh['build']> {
  const half = widthM / 2;
  const wall = outer - rim;
  // 由內側的胎唇繞過胎面到外側的胎唇：[沿輪軸, 半徑]。
  const outline: readonly (readonly [number, number])[] =
    detail === 'high'
      ? [[-half + 0.01, rim], [-half, rim + 0.5 * wall], [-half + 0.008, outer - 0.022], [-half + 0.028, outer - 0.003], [0, outer], [half - 0.028, outer - 0.003], [half - 0.014, outer - 0.009], [half - 0.005, outer - 0.022], [half, rim + 0.5 * wall], [half - 0.002, rim + 0.2 * wall], [half - LIP_INSET_M, rim - 0.002]]
      : [[-half, rim + 0.4 * wall], [-half + 0.02, outer], [half - 0.02, outer], [half, rim + 0.5 * wall], [half - LIP_INSET_M, rim - 0.002]];
  const mesh = new PartMesh().revolve(outline.map(([x, r]) => [x, r, RUBBER] as const), turn(detail === 'high' ? 40 : 16)).build();
  mesh.deleteAttribute('color');
  mesh.deleteAttribute('finish');
  return mesh;
}

function rim(wheel: StreetWheel, detail: VehicleDetail): PartMesh {
  const { rimRadiusM: outer, widthM, spokes, pairing, face } = wheel;
  const front = widthM / 2 - LIP_INSET_M;
  const [hub, seat] = [HUB_SHARE * outer, 0.9 * outer];
  const mesh = new PartMesh();
  const high = detail === 'high';
  const disc = front - 0.075;
  // 背面一片：對面的輪子擋太陽要靠它。
  mesh.revolve([[disc - 0.002, 0, SHADE], [disc - 0.002, 0.96 * outer, SHADE]], turn(high ? 24 : 10));
  // 碟盤與後面的暗；輪圈的邊往裡折成桶身。

  mesh.revolve([[disc, 0.96 * outer, SHADE], [disc, 0.7 * outer, SHADE], [disc, 0.7 * outer, IRON, 0.55], [disc, 0.3 * outer, IRON, 0.45]], turn(high ? 24 : 10));
  mesh.revolve(high
    ? [[front - 0.075, 0.95 * outer, ALLOY_FLANK, 0.25], [front - 0.02, seat + 0.006, ALLOY_FLANK, 0.6], [front - 0.006, seat + 0.008, face, 0.9], [front - 0.006, seat + 0.008, face], [front, 0.95 * outer, face], [front + 0.001, 0.99 * outer, face], [front - 0.006, outer + 0.002, face, 0.7]].reverse().map(([x, r, l, o]) => [x, r, l, o] as [number, number, Look, number?])
    : [[front - 0.006, outer + 0.002, face], [front, 0.95 * outer, face], [front - 0.03, seat, ALLOY_FLANK, 0.5]], turn(high ? 40 : 16));
  for (let i = 0; i < spokes; i += 1) {
    const step = (2 * Math.PI) / spokes;
    addSpoke(mesh, wheel, front, hub, seat + 0.006, (i + (i % 2 === 0 ? pairing : -pairing) / 2) * step, high);
  }
  // 輪轂：中間一個素面的蓋子，周圍五顆螺帽陷在窩裡。
  const boss = front - 0.014;
  mesh.revolve(high
    ? [[boss - 0.03, hub + 0.004, ALLOY_FLANK, 0.5], [boss - 0.003, hub + 0.002, face, 0.8], [boss, hub - 0.004, face], [boss - 0.003, 0.55 * hub, face, 0.8], [boss - 0.003, 0.52 * hub, SHADE], [boss + 0.004, 0.5 * hub, face], [boss + 0.006, 0.4 * hub, face], [boss + 0.007, 0, face]]
    : [[boss - 0.03, hub, face, 0.6], [boss, 0.9 * hub, face], [boss, 0, face]], turn(high ? 20 : 8));
  if (high) {
    for (const angle of turn(5, 0.3)) {
      const [y, z] = [0.76 * hub * Math.cos(angle), 0.76 * hub * Math.sin(angle)];
      const ring = (r: number, x: number): Point3[] => turn(6).map((a) => [x, y + r * Math.cos(a), z + r * Math.sin(a)]);
      const closed = (points: readonly Point3[]): Point3[] => [...points, points[0]!];
      mesh.grid([closed(ring(0.0095, boss - 0.002)), closed(ring(0.008, boss + 0.007)), closed(ring(0.0001, boss + 0.008))], NUT, { outward: [1, 0, 0] });
    }
  }
  return mesh;
}

/** 一根輪輻：正面微凹、兩側斜邊，再往裡折成側面。 */
function addSpoke(mesh: PartMesh, { spokeHalfM: [atHub, atRim], face, flank, groove }: StreetWheel, front: number, hub: number, seat: number, angle: number, high: boolean): void {
  const stations = high ? [0, 0.3, 0.68, 1] : [0, 1];
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  /** 從 [離中線, 深度] 排出一條一條的面。 */
  const strip = (columns: (half: number) => readonly (readonly [aside: number, back: number])[], surface: Look, open: number, outward: Point3): void => {
    mesh.grid(stations.map((t) => {
      const r = hub - 0.008 + (seat - hub + 0.01) * t;
      const half = atHub + (atRim - atHub) * t * t;
      // 輪轂低、靠輪圈的地方鼓起來再接到邊上。
      const x = front - 0.015 + 0.0155 * Math.sin(Math.min(t * 1.25, 1) * Math.PI / 2) - 0.004 * t * t;
      return columns(half).map(([aside, back]): Point3 => [x - back, r * cos - aside * sin, r * sin + aside * cos]);
    }), surface, { outward, open });
  };
  if (high && groove !== undefined) {
    for (const side of [-1, 1]) {
      strip((half) => [[side * half, 0.006], [side * (groove + 0.8 * (1 - groove)) * half, 0], [side * groove * half, 0.001]], face, 1, [1, 0, 0]);
    }
    strip((half) => [[-groove * half, 0.001], [-0.75 * groove * half, 0.013], [0.75 * groove * half, 0.013], [groove * half, 0.001]], flank, 0.7, [1, 0, 0]);
  } else {
    strip((half) => (high ? [[-half, 0.006], [-0.72 * half, 0], [0, 0.0018], [0.72 * half, 0], [half, 0.006]] : [[-half, 0.002], [half, 0.002]]), face, 1, [1, 0, 0]);
  }
  if (high) {
    for (const side of [-1, 1]) {
      strip((half) => [[side * half, 0.006], [side * 0.8 * half, 0.034]], flank, 0.6, [0, -side * sin, side * cos]);
    }
  }
}
