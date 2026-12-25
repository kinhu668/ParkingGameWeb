// 方向盤：皮握把、輪輻、中央的蓋子。盤面在本地 XY 平面、軸沿本地 Z（朝駕駛）；中央比握把凹進去。
import type { Point3 } from '../facetBuilder';
import { lathe, onSurface } from './cabinDash';
import type { CabinStyle } from './cabinTypes';
import { GRAIN, PartMesh, look, turn } from './partMesh';
import { cap, place, tile } from './partShapes';

/** 中央的蓋子比握把的平面低多少。 */
const DISH_M = 0.026;
const COVER = look(0x2c2d30, 0.6, 0, GRAIN.plastic);
const HOLE = look(0x070708, 0.9);
/** 握把一圈有幾針。 */
const STITCHES = 132;

export function createSteeringWheel(style: CabinStyle['wheel'], high: boolean): PartMesh {
  const { radius, grip, spokes, spokeHalf, holes, pad, arm, rim, spoke, seam } = style;
  const mesh = new PartMesh();
  // 握把：10 點與 2 點的地方略粗，拇指靠得住。
  const [segments, sides] = high ? [56, 10] : [36, 6];
  const sizeAt = (angle: number): number =>
    grip * (1 + 0.14 * Math.max(0, 1 - (Math.abs(Math.abs(angle - Math.PI / 2) - 1.05) / 0.22) ** 2));
  mesh.grid(
    [...turn(segments), 2 * Math.PI].map((angle) =>
      turn(sides).map((bend): Point3 => {
        const r = radius + sizeAt(angle) * Math.cos(bend);
        return [r * Math.cos(angle), r * Math.sin(angle), 1.08 * sizeAt(angle) * Math.sin(bend)];
      }),
    ),
    rim,
    { closed: true },
  );
  if (high) {
    // 皮的車線：內側、朝駕駛的那一面，一針一針的。
    const [inward, toward] = [Math.cos(0.72 * Math.PI), Math.sin(0.72 * Math.PI)];
    for (const angle of turn(STITCHES)) {
      const half = (0.3 * 2 * Math.PI) / STITCHES;
      const corner = (at: number, across: number): Point3 => {
        const r = radius + (sizeAt(angle) + 0.0004) * inward - across * toward;
        return [r * Math.cos(at), r * Math.sin(at), 1.08 * (sizeAt(angle) + 0.0004) * toward + across * inward];
      };
      cap(mesh, [corner(angle - half, -0.0007), corner(angle + half, -0.0007), corner(angle + half, 0.0007), corner(angle - half, 0.0007)], seam, [
        inward * Math.cos(angle),
        inward * Math.sin(angle),
        toward,
      ]);
    }
  }

  const inner = 0.75 * Math.min(pad[0], pad[1]);
  const angles = spokes.map((degrees) => (degrees * Math.PI) / 180);
  for (const angle of angles) {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    /** v 沿著輪輻往外；靠握把的那一段彎上來。 */
    const surface = (u: number, v: number): Point3 => {
      const share = Math.min(Math.max((v - inner) / (radius - inner), 0), 1);
      const wide = u * (1.45 - 0.55 * share);
      return [cos * v + sin * wide, sin * v - cos * wide, -DISH_M * (1 - share ** 2) - 0.002];
    };
    tile(mesh, surface, [-spokeHalf, spokeHalf, inner, radius - 0.2 * grip], spoke, {
      raise: 0,
      bevel: 0.0035,
      skirt: 0.011,
      steps: [1, high ? 5 : 2],
    });
    if (holes && high) {
      for (const share of [0.42, 0.62, 0.8]) {
        const size = (0.44 - 0.12 * share) * spokeHalf;
        mesh.append(lathe([[0, size, HOLE, 0.5], [0.0005, 0.94 * size, HOLE, 0.5], [0.0005, 0, HOLE, 0.5]], 14), onSurface(surface, 0, inner + share * (radius - inner), 0.0002));
      }
    }
  }

  // 中央的軟蓋：外框往每根輪輻伸出去一截；邊緣內側一圈細溝。
  const [halfWidth, halfHeight, power] = pad;
  const core = Math.min(halfWidth, halfHeight);
  const frame = turn(high ? 48 : 20).map((angle) => {
    const reach = (Math.abs(Math.cos(angle) / halfWidth) ** power + Math.abs(Math.sin(angle) / halfHeight) ** power) ** (-1 / power);
    const toward = angles.reduce((sum, at) => sum + Math.exp(-((Math.atan2(Math.sin(angle - at), Math.cos(angle - at)) / 0.42) ** 2)), 0);
    return [angle, reach + arm * toward] as const;
  });
  /** 越往中央越圓，表面才沒有稜線。 */
  const ring = ([share, z]: readonly [number, number]): Point3[] =>
    frame.map(([angle, reach]) => {
      const r = share * (core + (reach - core) * share ** 3);
      return [r * Math.cos(angle), r * Math.sin(angle), z - DISH_M];
    });
  const profile = high
    ? ([[0.96, -0.02], [1, -0.006], [0.99, 0.004], [0.95, 0.0095], [0.9, 0.0115], [0.885, 0.0095], [0.87, 0.012], [0.68, 0.0155], [0.45, 0.0178], [0.2, 0.019], [0.03, 0.0193]] as const)
    : ([[1, -0.012], [0.95, 0.0095], [0.4, 0.016]] as const);
  mesh.grid(profile.map(ring), COVER, { closed: true });
  cap(mesh, ring(profile[profile.length - 1] ?? [0, 0]), COVER, [0, 0, 1]);
  // 後面一截連到轉向柱的罩子。
  mesh.append(lathe([[-0.05, 0.036, COVER, 0.5], [-0.012, 0.9 * core, COVER, 0.5]], high ? 18 : 8), place([0, 0, -DISH_M]));
  return mesh;
}
