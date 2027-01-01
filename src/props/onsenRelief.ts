// 5-5 溫泉街「射的」山牆上的鏝繪：師傅用鏝刀把上了色的灰泥一層一層堆出來的畫。一尾紅鯉魚跳出浪頭，後面一輪金色的太陽。
// 每一層比後面的一層凸出來一點點，斜斜的燈光才照得出厚度。單位是英尺，朝 +Z。
import { CatmullRomCurve3, Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import { tinge } from './backyardHouses';
import { cutout, oval, rim } from './nightNorthKit';
import { shade } from './partShapes';
import type { Spot } from './plazaStores';

const RED = 0xb23a24;
const FOAM = 0xe2ddcd;
/** 魚背的曲線：從嘴到尾巴。 */
const SPINE = new CatmullRomCurve3([[2.75, 1.05], [1.75, 1.72], [0.5, 1.62], [-0.65, 0.78], [-1.55, 0.02], [-2.5, 0.1]].map(([x = 0, y = 0]) => new Vector3(x, y, 0)));
/** 身體有多寬（半寬）。 */
const girth = (t: number): number => 0.7 * Math.sin(Math.PI * Math.min(1, 0.09 + 0.93 * t ** 0.78)) ** 0.8 + 0.06;

/** 沿著魚身走到 t、往背那一邊偏 out（半寬是 1）的一點。 */
function onFish(t: number, out: number): Spot {
  const [point, along] = [SPINE.getPoint(t), SPINE.getTangent(t)];
  // 從嘴往尾巴走，背在右手邊的反方向。
  return [point.x + along.y * girth(t) * out, point.y - along.x * girth(t) * out];
}

/** 一層灰泥：正面與往後一點點的側面。 */
type Layer = (outline: readonly Spot[], z: number, color: number, thick?: number) => BufferGeometry[];
const thickLayer: Layer = (outline, z, color, thick = 0.06) => [cutout(outline, z, color), rim(outline, z - thick, z, shade(color, 0.7))];
/** low：看不出厚度，只有正面。 */
const flatLayer: Layer = (outline, z, color) => [cutout(outline, z, color)];

/** 捲起來的一個浪頭：外緣一圈白的，裡面深淺兩層藍。 */
function wave([x, y]: Spot, size: number, z: number, low: boolean): BufferGeometry[] {
  const layer = low ? flatLayer : thickLayer;
  const curl = (grow: number): Spot[] => {
    const back: Spot[] = [[-2.6, -1.15], [-1.9, -0.55], [-1.2, 0.12], [-0.45, 0.62], [0.35, 0.78], [0.98, 0.5], [1.22, 0.02], [1.02, -0.36]];
    const inner: Spot[] = [[0.86, -0.12], [0.72, 0.18], [0.36, 0.28], [0.02, 0.06], [-0.1, -0.34], [0.12, -0.72], [0.6, -0.95], [1.5, -1.15]];
    return [...back.map(([u, v]): Spot => [u * grow, v * grow]), ...inner].map(([u, v]): Spot => [x + u * size, y + v * size]).reverse();
  };
  const foam = low ? [] : [[-1.95, -0.5], [-1.3, 0.12], [-0.52, 0.68], [0.36, 0.86], [1.04, 0.56], [1.3, 0.02], [1.06, -0.42]].flatMap(([u = 0, v = 0], index) =>
    layer(oval(x + u * size, y + v * size, (0.17 + 0.07 * (index % 3)) * size, (0.16 + 0.06 * (index % 2)) * size, 0, 315, 7), z + 0.05, FOAM));
  return [...layer(curl(1.05), z, FOAM), cutout(curl(0.9), z + 0.02, 0x4f8194), cutout(curl(0.7), z + 0.035, 0x2c5a72), ...foam];
}

/** 整幅畫，中心在 (x, y)、底貼著 z；scale 1 大約 7.5 ft 寬、4 ft 高。 */
export function carpRelief([cx, cy]: Spot, z: number, scale: number, low: boolean, rng: Rng): BufferGeometry[] {
  const [layer, steps] = low ? [flatLayer, 7] : [thickLayer, 22];
  const side = (out: number, from = 0, to = 1): Spot[] => Array.from({ length: steps + 1 }, (_, index) => onFish(from + ((to - from) * index) / steps, out));
  const band = (upper: number, lower: number, from = 0, to = 1): Spot[] => [...side(upper, from, to), ...side(lower, from, to).reverse()];
  const pieces = [
    ...layer(oval(2.2, 1.35, 1.12, 1.12, 0, 330, 11), 0.05, 0xc79a42), ...wave([-3.1, -0.75], 0.92, 0.07, low), ...wave([2.7, -0.95], 0.8, 0.09, low),
    // 尾鰭、背鰭、胸鰭。
    ...layer([[-2.35, 0.32], [-3.1, 0.98], [-3.62, 1.02], [-3.3, 0.5], [-3.42, 0.12], [-3.75, -0.34], [-3.2, -0.3], [-2.35, -0.12]], 0.13, 0x8f2b1c),
    ...layer([onFish(0.22, 0.9), onFish(0.3, 1.75), onFish(0.38, 1.6), onFish(0.45, 1.78), onFish(0.53, 1.55), onFish(0.62, 1.5), onFish(0.62, 0.9)], 0.13, 0x9c3020),
    ...layer(band(1, -1), 0.17, RED, 0.12), cutout(band(-0.42, -0.97, 0.05, 0.9), 0.185, 0xd9b48c),
    ...layer([onFish(0.27, -0.55), onFish(0.2, -1.5), onFish(0.29, -1.95), onFish(0.37, -1.7), onFish(0.38, -0.7)], 0.24, 0xc4553a),
    ...wave([-0.35, -1.0], 1.12, 0.26, low),
    // 頭：鰓蓋的一道、眼睛、鬍鬚。
    cutout(band(0.95, -0.95, 0.002, 0.15), 0.2, 0xc8583c), cutout(band(0.9, -0.9, 0.15, 0.172), 0.21, 0xe0bd92),
    ...layer(oval(...onFish(0.075, 0.42), 0.14, 0.14, 0, 315, 7), 0.25, 0xe8e0cc), cutout(oval(...onFish(0.07, 0.42), 0.075, 0.075, 0, 300, 5), 0.262, 0x15110e),
    ...[0.5, -0.5].map((out) => cutout([onFish(0.01, out), [onFish(0, out)[0] + 0.62, onFish(0, out)[1] - 0.2 + 0.3 * out], onFish(0.03, out)], 0.2, 0xd9a05e)),
  ];
  if (!low) {
    // 一片一片的鱗。
    for (let row = 0; row < 4; row += 1) {
      for (let index = 0; index < 11; index += 1) {
        const [t, out] = [0.2 + 0.062 * (index + (row % 2) * 0.5), 0.72 - 0.34 * row];
        const [x, y] = onFish(t, out);
        const size = 0.13 * (girth(t) / 0.7 + 0.25);
        pieces.push(cutout(oval(x, y, size * 1.15, size, 0, 300, 5), 0.18 + 0.004 * ((row + index) % 3), shade(RED, 0.82 + 0.5 * rng())));
      }
    }
    for (let drop = 0; drop < 9; drop += 1) {
      pieces.push(...layer(oval(-2.7 + 0.62 * drop + 0.3 * rng(), -0.2 + 1.5 * rng(), 0.08, 0.1, 0, 288, 4), 0.1, FOAM, 0.04));
    }
  }
  return pieces.map((piece) => tinge(piece.scale(scale, scale, 1).translate(cx, cy, z), () => 0.92 + 0.12 * rng()));
}
