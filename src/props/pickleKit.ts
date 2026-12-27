// 4-7 的速食店 PICKLE ROCKET（pickleRocket.ts）共用的：尺寸與顏色、折板屋頂的高度、一片一片的面、琺瑯板與磁磚。
// 單位是英尺。本地座標：原點在南面（正門）的中點，+Z 朝南（停車場），+X 朝東（點餐車道），y = 0 是走道的頂面。
import { DoubleSide, Vector3, type BufferGeometry, type Material } from 'three';
import type { Rng } from '../core/rng';
import { createScenerySurface } from '../materials/surfaceMaterial';
import { EAST } from './alleyKit';
import { glowing } from './interiorKit';
import { neonLight, quad, spread } from './nightSouthKit';
import { block, only, polygons, shade, type Point } from './partShapes';
import { TRIM_FINISH, type BuildingOptions, type Opening } from './storefrontKit';
import { pipe } from './tubes';

export const RED = 0xb8321c;
export const WHITE = 0xddd6c7;
export const CREAM = 0xe2d6b8;
export const GREEN = 0x3c7a38;
export const MINT = 0x93c9ae;
export const CHROME = 0xc9cccb;
export const STAINLESS = 0xa9adad;

/** 牆的外緣、窗台、窗頂，窗頂上那一道橫樑的頂。 */
export const SHOP = { west: -18, east: 18, south: 0, north: -56, sill: 2.8, head: 10.6, beam: 11.5 } as const;
/** 折板屋頂：六折，折線南北向，四周往外挑。高度是板子的上緣；板厚（上下量）是 thick。 */
export const ROOF = { half: 23, south: 7, north: -59, valley: 12.4, ridge: 17.4, thick: 0.9 } as const;
const FOLDS = 6;
const FOLD = (2 * ROOF.half) / FOLDS;
/** 每一道折線的 x：雙數是谷、單數是脊。 */
export const FOLD_LINES: readonly number[] = spread(-ROOF.half, ROOF.half, 2 * FOLDS);

/** 屋頂上緣在 x 那裡多高。 */
export function roofAt(x: number): number {
  const turns = (x + ROOF.half) / FOLD;
  return ROOF.valley + (ROOF.ridge - ROOF.valley) * (1 - Math.abs(2 * (turns - Math.floor(turns)) - 1));
}

/** 挑簷底下的斜柱，與東西兩側的落水管：站在窗與窗之間（離南牆多遠）。 */
export const PIERS = [1.2, 14.6, 28, 41.4, 54.8] as const;

/** 一片平的凸多邊形：正面朝著 out 那一邊，頂點順著排、倒著排都可以。 */
export function facet(points: readonly Point[], out: Point, color: number): BufferGeometry {
  const corners = points.map((point) => new Vector3(...point));
  const [a = new Vector3(), b = new Vector3(), c = new Vector3()] = corners;
  const facing = b.clone().sub(a).cross(c.clone().sub(a)).dot(new Vector3(...out));
  return polygons([facing < 0 ? corners.reverse() : corners], color);
}

/** 從哪一邊都看得到的霓虹管（nightSouthKit.ts 的 neonTube 在 low 是只朝正面的一片）。 */
export const neonPipe = (points: readonly Point[], radius: number, color: Parameters<typeof neonLight>[0], options: BuildingOptions, closed = false): BufferGeometry =>
  glowing(options.detail === 'low' ? pipe(points, radius * 1.5, 0, 3, closed ? 'joined' : 'open') : pipe(points, radius, 0, 4, closed ? 'joined' : 'open'), neonLight(color, options));

/** 牆上一格一格的面材（琺瑯鋼板、磁磚），離牆面 z 半英寸：縫露出後面的牆，每一片的顏色差一點。 */
export function cladding([x0, x1, y0, y1]: Opening, z: number, [columns, rows]: readonly [number, number], color: number, vary: number, rng: Rng): BufferGeometry {
  const [xs, ys] = [spread(x0, x1, columns), spread(y0, y1, rows)];
  const faces: Vector3[][] = [];
  const tones: number[] = [];
  for (const [row, low] of ys.slice(0, -1).entries()) {
    for (const [column, left] of xs.slice(0, -1).entries()) {
      faces.push(quad(left + 0.022, (xs[column + 1] ?? left) - 0.022, low + 0.022, (ys[row + 1] ?? low) - 0.022, z + 0.05));
      tones.push(shade(color, 1 - vary + 2 * vary * rng()));
    }
  }
  return polygons(faces, tones);
}

/** 這家店的烤漆鋼板（trim）：平滑、顧得很好，雨天也看不到一條一條的髒水痕。 */
export const createPaintedSteel = (): Material =>
  createScenerySurface('plastic', { ...TRIM_FINISH, roughness: 0.55, normalScale: 0.07, overlays: { dirt: 0.08, streaks: 0.04 }, parameters: { vertexColors: true, shadowSide: DoubleSide } });

// ── 店裡 ─────────────────────────────────────────────────────────────────

/** 店裡的範圍；櫃台後面那道牆的 x、廚房隔間的 z、天花板。 */
export const INSIDE = { west: -17.3, east: 17.5, south: -0.6, north: -55.4, back: -3, kitchen: -43, ceiling: 11.3 } as const;

/** 店裡的一塊：從東、南、北三面的窗看得到的面。 */
export const thing = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number): BufferGeometry =>
  only(block(x0, x1, y0, y1, z0, z1, color), 'right', 'front', 'back', 'up');

/** 朝東的牆面上的東西：先當作朝 +Z 做好（x 往北量），再轉過去。 */
export const onEastFace = (x: number, pieces: readonly BufferGeometry[]): BufferGeometry[] => pieces.map((piece) => piece.rotateY(EAST).translate(x, 0, 0));
