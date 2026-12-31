// 5-1 農家的瓦屋頂：兩坡、四坡與入母屋（四坡上面再疊一個兩坡），一樓四周的披簷；屋脊、鬼瓦、封簷板與簷溝。
// 單位是英尺；自己的座標：屋脊沿著 X，正面朝 +Z，y = 0 是簷口。
import { BoxGeometry, BufferAttribute, Vector3, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { tinted } from './lotProps';
import { block, only, polygons, shade } from './partShapes';
import type { Parts } from './storefrontKit';
import { TILE_SHEET } from './teaTextures';

/** 農家用到的料：storefrontKit 的那幾種，加上瓦。 */
export type FarmParts = Parts & { readonly tiles: BufferGeometry[] };

const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);

/** 一面瓦：貼圖座標照屋面自己的橫向與上坡的方向，一片瓦就是一片瓦的大小。 */
export function tiled(faces: readonly (readonly Vector3[])[], color: number): BufferGeometry {
  const geometry = polygons(faces, color);
  const uvs: number[] = [];
  for (const face of faces) {
    const [a, b, c] = face;
    if (a === undefined || b === undefined || c === undefined) {
      continue;
    }
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    const across = new Vector3(0, 1, 0).cross(normal).normalize();
    const up = normal.clone().cross(across);
    uvs.push(...face.flatMap((point) => [point.dot(across) / TILE_SHEET.wide, point.dot(up) / TILE_SHEET.high]));
  }
  return geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
}

/** 屋脊：一層一層的熨斗瓦，上面壓著圓的蓋瓦。from 到 to 是中心線的底。 */
function ridge(parts: FarmParts, from: Vector3, to: Vector3, wide: number, tall: number, color: number): void {
  const long = from.distanceTo(to);
  const geometry = new BoxGeometry(long, tall, wide).translate(0, tall / 2, 0);
  // 側面照著一層一層的瓦縫；沿著屋脊是通長的，沒有直縫。
  const uv = geometry.getAttribute('uv');
  for (let index = 0; index < uv.count; index += 1) {
    uv.setXY(index, 0.78 / TILE_SHEET.count, (uv.getY(index) * Math.max(2, Math.round(tall / 0.28))) / TILE_SHEET.count);
  }
  const along = to.clone().sub(from).normalize();
  geometry.rotateZ(Math.asin(along.y)).rotateY(-Math.atan2(along.z, along.x));
  const middle = from.clone().add(to).multiplyScalar(0.5);
  parts.tiles.push(tinted(only(geometry, 'front', 'back', 'up', 'left', 'right').translate(middle.x, middle.y, middle.z), color));
}

interface TiledRoof {
  /** 簷口的外緣，沿著 X 與 Z。 */
  readonly wide: number;
  readonly deep: number;
  /** 每往裡 1 ft 高多少。 */
  readonly slope: number;
  /** 兩端的斜屋面往裡多少：0 = 兩坡，深的一半 = 四坡，中間 = 入母屋。 */
  readonly hip: number;
  readonly color: number;
  /** 山牆與封簷板的顏色。 */
  readonly gable: number;
  readonly board: number;
}

/** 瓦屋頂，連同屋脊、封簷板、簷底與簷溝。回傳屋脊多高。 */
export function tiledRoof(parts: FarmParts, { wide, deep, slope, hip, color, gable, board }: TiledRoof, detail: VehicleDetail): number {
  const [W, D] = [wide / 2, deep / 2];
  const top = slope * D;
  const [low, inX, inZ] = [slope * hip, W - hip, D - hip];
  // 入母屋上面的兩坡往外伸出山牆一點。
  const ends = hip === 0 ? W : hip < D ? inX + 1.1 : inX;
  const cap = shade(color, 0.92);
  for (const s of [-1, 1]) {
    const faces: Vector3[][] = [];
    if (hip > 0) {
      faces.push([at(-s * W, 0, s * D), at(s * W, 0, s * D), at(s * inX, low, s * inZ), at(-s * inX, low, s * inZ)]);
      const upper = hip < D ? [at(s * inX, low, -s * inZ), at(s * inX, low, s * inZ)] : [at(s * inX, top, 0)];
      faces.push([at(s * W, 0, s * D), at(s * W, 0, -s * D), ...upper]);
    }
    if (hip < D) {
      faces.push([at(-s * ends, low, s * inZ), at(s * ends, low, s * inZ), at(s * ends, top, 0), at(-s * ends, top, 0)]);
    }
    parts.tiles.push(tiled(faces, color));
    if (hip < D) {
      // 山牆、封簷板，與伸出山牆的那一段屋面的底：沒有底，從下面會看穿到天空。
      const wallX = s * (hip === 0 ? W - 2.2 : inX - 0.1);
      parts.stucco.push(polygons([[at(wallX, low - 0.4, s * inZ), at(wallX, low - 0.4, -s * inZ), at(wallX, top - 0.3, 0)]], gable));
      const drop = 0.62;
      for (const side of [-1, 1]) {
        const strip = [at(s * ends, low - drop, side * inZ), at(s * ends, low, side * inZ), at(s * ends, top, 0), at(s * ends, top - drop, 0)];
        const under = [at(wallX, low - 0.3, side * inZ), at(s * ends, low - 0.3, side * inZ), at(s * ends, top - 0.3, 0), at(wallX, top - 0.3, 0)];
        for (const [face, tone] of [[strip, board], [under, shade(board, 0.7)]] as const) {
          parts.matte.push(polygons([s * side > 0 ? [...face].reverse() : face], tone));
        }
      }
    }
    for (const side of hip > 0 && detail === 'high' ? [-1, 1] : []) {
      ridge(parts, at(s * W, 0, side * D), at(s * inX, low, side * inZ), 0.6, 0.55, cap);
    }
    if (hip < D && detail === 'high') {
      for (const side of [-1, 1]) {
        ridge(parts, at(s * (ends - 0.35), low, side * inZ), at(s * (ends - 0.35), top, 0), 0.6, 0.32, cap);
      }
      // 鬼瓦。
      parts.tiles.push(block(s * ends - 0.22, s * ends + 0.22, top - 0.3, top + 1.35, -0.62, 0.62, shade(color, 0.86)));
    }
    // 簷口：瓦的厚度與簷溝。
    parts.matte.push(only(block(-W, W, -0.38, 0, s * D - 0.1, s * D + 0.1, shade(color, 0.55)), 'front', 'back'));
    if (detail === 'high') {
      parts.metal.push(block(-W + 0.1, W - 0.1, -0.5, -0.16, s * D + (s > 0 ? 0.1 : -0.42), s * D + (s > 0 ? 0.42 : -0.1), 0x8f8a80));
    }
    if (hip > 0) {
      parts.matte.push(only(block(s * W - 0.1, s * W + 0.1, -0.38, 0, -D, D, shade(color, 0.55)), 'left', 'right'));
    }
  }
  ridge(parts, at(-ends + 0.2, top - 0.15, 0), at(ends - 0.2, top - 0.15, 0), 0.8, 1.15, cap);
  // 簷底：從下面看是木頭的。
  parts.matte.push(only(block(-W, W, -0.36, -0.3, -D, D, shade(board, 0.7)), 'down'));
  return top;
}

/** 一樓四周的披簷：外緣在 y = 0，往裡 run 靠著二樓的牆。 */
export function skirtRoof(parts: FarmParts, wide: number, deep: number, run: number, slope: number, color: number, board: number, detail: VehicleDetail): void {
  const [W, D, inX, inZ, top] = [wide / 2, deep / 2, wide / 2 - run, deep / 2 - run, slope * run];
  for (const s of [-1, 1]) {
    parts.tiles.push(
      tiled(
        [
          [at(-s * W, 0, s * D), at(s * W, 0, s * D), at(s * inX, top, s * inZ), at(-s * inX, top, s * inZ)],
          [at(s * W, 0, s * D), at(s * W, 0, -s * D), at(s * inX, top, -s * inZ), at(s * inX, top, s * inZ)],
        ],
        color,
      ),
    );
    for (const side of detail === 'high' ? [-1, 1] : []) {
      ridge(parts, at(s * W, 0, side * D), at(s * inX, top, side * inZ), 0.55, 0.45, shade(color, 0.92));
    }
    parts.matte.push(
      only(block(-W, W, -0.36, 0, s * D - 0.1, s * D + 0.1, shade(color, 0.55)), 'front', 'back'),
      only(block(s * W - 0.1, s * W + 0.1, -0.36, 0, -D, D, shade(color, 0.55)), 'left', 'right'),
    );
  }
  parts.matte.push(only(block(-W, W, -0.34, -0.28, -D, D, shade(board, 0.7)), 'down'));
}
