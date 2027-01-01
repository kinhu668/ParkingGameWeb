// 日本的街才有的、貼著地的小東西：車輪擋、側溝蓋、人孔蓋、導盲磚。併進基地的鋪面與配件（siteGround.ts），不多一次 draw call。
// 單位是英尺，北是 −Z。
import { Vector3, type BufferGeometry } from 'three';
import { degToRad } from '../core/units';
import { WHEEL_STOP_FT } from '../level/obstacleOutlines';
import type { VehicleDetail } from '../render/quality';
import { CURB_HEIGHT_FT } from '../sites/curbPath';
import { LID_FT } from '../sites/japanPieces';
import type { RectFt, SitePlan } from '../sites/sitePlan';
import { block, cylinder, only, polygons, shade } from './partShapes';
import { CONCRETE, CONCRETE_GUTTER, SLAB_LIFT_FT, pave } from './paving';

/** 車輪擋：上緣兩側削斜角，兩端各包一段黃色的反光片。 */
const STOP_CHAMFER_FT = 0.07;
const STOP_TAPE_FT = 0.3;
const TAPE_YELLOW = 0xe0ae2e;

export function wheelStopParts({ wheelStops = [] }: SitePlan, part: 'concrete' | 'tape'): BufferGeometry[] {
  const [end, side, top] = [WHEEL_STOP_FT.length / 2, WHEEL_STOP_FT.depth / 2, WHEEL_STOP_FT.height];
  /** 斷面：往前多遠、多高。 */
  const profile = [[-side, 0], [-side, top - STOP_CHAMFER_FT], [STOP_CHAMFER_FT - side, top], [side - STOP_CHAMFER_FT, top], [side, top - STOP_CHAMFER_FT], [side, 0]] as const;
  const inner = end - STOP_TAPE_FT;
  const spans = part === 'concrete' ? [[-inner, inner]] as const : [[-end, -inner], [end, inner]] as const;
  return wheelStops.flatMap(({ x, z, headingDeg }) => {
    const [sin, cos] = [Math.sin(degToRad(headingDeg)), Math.cos(degToRad(headingDeg))];
    const at = (right: number, [ahead, y]: readonly [number, number]): Vector3 => new Vector3(x + right * cos + ahead * sin, y, z + right * sin - ahead * cos);
    return spans.map(([from, to]) =>
      polygons(
        [
          ...profile.slice(1).map((point, index) => {
            const last = profile[index] ?? point;
            return [at(from, last), at(to, last), at(to, point), at(from, point)];
          }),
          ...(part === 'tape' ? [profile.map((point) => at(from, point))] : []),
        ],
        part === 'tape' ? TAPE_YELLOW : CONCRETE,
        new Vector3(x, top / 2, z),
      ),
    );
  });
}

/** 側溝蓋：縫裡是黑的；每一塊的深淺差一點。比路面高 1 公分多，輪子壓得過去。 */
const LID = { gapFt: 0.09, wideFt: 1.35, rimFt: 0.12, topFt: 0.045 } as const;
const LID_SHADES = [0.94, 0.86, 0.98, 0.9, 0.82, 0.95, 0.88] as const;
const DITCH = 0x24221f;

export function gutterLidParts({ gutterLids = [] }: SitePlan): BufferGeometry[] {
  return gutterLids.flatMap(({ line: [x0, z0, x1, z1], wide = LID.wideFt }) => {
    const southward = x0 === x1;
    const [start, end, middle] = southward ? [z0, z1, x0] : [x0, x1, z0];
    /** 沿著溝由 from 到 to，離中線 half 以內。 */
    const along = (from: number, to: number, half: number): RectFt =>
      southward ? [middle - half, from, middle + half, to] : [from, middle - half, to, middle + half];
    return [
      // 溝壁的上緣，與溝裡面。
      pave(along(start, end, wide / 2 + LID.rimFt), { heightAt: () => SLAB_LIFT_FT, color: CONCRETE_GUTTER }),
      pave(along(start, end, wide / 2), { heightAt: () => 2 * SLAB_LIFT_FT, color: DITCH }),
      ...Array.from({ length: Math.floor((end - start) / LID_FT + 1e-6) }, (_, index) => {
        const from = start + index * LID_FT + LID.gapFt / 2;
        const [west, north, east, south] = along(from, from + LID_FT - LID.gapFt, wide / 2);
        const color = shade(CONCRETE, LID_SHADES[index % LID_SHADES.length] ?? 1);
        return only(block(west, east, 0, LID.topFt, north, south, color), 'up', 'front', 'back', 'left', 'right');
      }),
    ];
  });
}

/** 人孔蓋：直徑 60 公分的鑄鐵蓋坐在鐵框裡，中間一圈縫；蓋上一圈一圈凸起的短弧，磨得比較亮。 */
const MANHOLE = { coverFt: 0.98, gapFt: 0.05, frameFt: 1.18, iron: 0x4b4e50, worn: 0x6e7274 } as const;

export function manholeParts({ manholes = [] }: SitePlan): BufferGeometry[] {
  const { coverFt, gapFt, frameFt, iron, worn } = MANHOLE;
  return manholes.flatMap(({ x, z }) => {
    const disc = (radius: number, top: number, color: number): BufferGeometry => cylinder(radius, radius, top, x, 0, z, color, 40);
    /** 一段短弧：第 ring 圈，由 from 到 to（弧度）。 */
    const arc = (radius: number, from: number, to: number): Vector3[] =>
      [[radius - 0.05, from], [radius - 0.05, to], [radius + 0.05, to], [radius + 0.05, from]].map(([out = 0, angle = 0]) => new Vector3(x + out * Math.cos(angle), 0.03, z + out * Math.sin(angle)));
    return [
      disc(frameFt, 0.016, iron),
      disc(coverFt + gapFt, 0.02, DITCH),
      disc(coverFt, 0.024, iron),
      polygons(
        [0.2, 0.4, 0.6, 0.8].flatMap((radius, ring) => {
          const arcs = 4 + 4 * ring;
          return Array.from({ length: arcs }, (_, index) => arc(radius, ((index + 0.5 * (ring % 2)) / arcs) * 2 * Math.PI, ((index + 0.5 * (ring % 2) + 0.66) / arcs) * 2 * Math.PI));
        }),
        worn,
        new Vector3(x, -1, z),
      ),
    ];
  });
}

/** 導盲磚：30 公分見方，每塊四條凸起，順著走的方向；凸起近看才看得到，低畫質不畫。 */
const TILE_FT = 0.984;
const TACTILE_YELLOW = 0xd9a02a;
const TACTILE_BAR = 0xecb73f;

export function tactileParts({ tactile = [] }: SitePlan, detail: VehicleDetail): BufferGeometry[] {
  const base = CURB_HEIGHT_FT + 0.012;
  return tactile.flatMap((rect) => {
    const [x0, z0, x1, z1] = rect;
    const southward = z1 - z0 > x1 - x0;
    const [start, end, side] = southward ? [z0, z1, (x0 + x1) / 2] : [x0, x1, (z0 + z1) / 2];
    const tiles = detail === 'low' ? 0 : Math.floor((end - start) / TILE_FT);
    return [
      pave(rect, { heightAt: () => base, ...(southward ? { jointZ: TILE_FT } : { jointX: TILE_FT }), color: TACTILE_YELLOW }),
      ...Array.from({ length: tiles }, (_, tile) =>
        [-0.369, -0.123, 0.123, 0.369].map((across) => {
          const [from, to] = [start + tile * TILE_FT + 0.05, start + (tile + 1) * TILE_FT - 0.05];
          const [near, far] = [side + across - 0.035, side + across + 0.035];
          return only(southward ? block(near, far, base, base + 0.02, from, to, TACTILE_BAR) : block(from, to, base, base + 0.02, near, far, TACTILE_BAR), 'up');
        }),
      ).flat(),
    ];
  });
}
