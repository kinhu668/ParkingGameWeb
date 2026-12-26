// 人行道上的鑄鐵腳木條長椅。
// 單位是英尺，正面朝 +Z，y = 0 是人行道的頂面。
import { createRng } from '../core/rng';
import { grain } from './backyardHouses';
import { profile, strap, type FurnitureParts } from './furnitureShapes';
import { block, only, shade } from './partShapes';
import type { BuildingOptions } from './storefrontKit';

type Path = readonly (readonly [z: number, y: number])[];

const IRON = 0x232728;

/** 椅面到椅背的曲線（側面 [z, y]，從前緣到椅背頂）；鑄鐵的托架走這條線，木條鋪在上面。 */
const SEAT_CURVE: Path = [[0.93, 1.3], [0.8, 1.39], [0.35, 1.36], [-0.1, 1.29], [-0.36, 1.36], [-0.5, 1.6], [-0.62, 2.05], [-0.76, 2.5], [-0.9, 2.74]];
/** 鑄鐵的一邊：前腳、後腳、往前捲的扶手、扶手的撐柱、兩腳之間的弧形拉條。 */
const BENCH_END: readonly Path[] = [
  [[0.8, 1.36], [0.72, 1.05], [0.66, 0.65], [0.72, 0.28], [0.9, 0.03]],
  [[-0.36, 1.33], [-0.46, 0.95], [-0.6, 0.5], [-0.78, 0.16], [-0.94, 0.03]],
  [[-0.61, 2.02], [-0.2, 2.09], [0.4, 2.08], [0.74, 2.02], [0.9, 1.88], [0.84, 1.74], [0.7, 1.76]],
  [[0.66, 2.03], [0.55, 1.8], [0.62, 1.58], [0.8, 1.36]],
  [[0.67, 0.6], [0.4, 0.83], [0, 0.92], [-0.35, 0.8], [-0.56, 0.55]],
];

/** 曲線上走到 reach 那麼遠的地方，與那裡的方向。 */
function along(path: Path, reach: number): { readonly z: number; readonly y: number; readonly tilt: number } {
  let left = reach;
  for (const [index, [z, y]] of path.entries()) {
    const next = path[index + 1];
    if (next === undefined) {
      break;
    }
    const [dz, dy] = [next[0] - z, next[1] - y];
    const length = Math.hypot(dz, dy);
    if (left <= length) {
      return { z: z + (dz * left) / length, y: y + (dy * left) / length, tilt: Math.atan2(dy, -dz) };
    }
    left -= length;
  }
  return { z: 0, y: 0, tilt: 0 };
}

export function bench(parts: FurnitureParts, { detail }: BuildingOptions, seed: number): void {
  const low = detail === 'low';
  const rng = createRng(seed + 17);
  const thin = (path: Path): Path => (low ? path.filter((_, index) => index % 2 === 0 || index === path.length - 1) : path);
  const length = SEAT_CURVE.reduce((sum, [z, y], index) => sum + Math.hypot(z - (SEAT_CURVE[index - 1]?.[0] ?? z), y - (SEAT_CURVE[index - 1]?.[1] ?? y)), 0);
  const slats = low ? 6 : 11;
  const pitch = length / slats;
  const [wide, thick] = [pitch * 0.8, 0.095];
  for (let slat = 0; slat < slats; slat += 1) {
    const { z, y, tilt } = along(SEAT_CURVE, (slat + 0.5) * pitch);
    // 椅面的木條被坐得比較亮，椅背淋到雨的比較灰。
    const color = shade(slat < slats * 0.55 ? 0x7c5c42 : 0x71604f, 0.84 + 0.24 * rng());
    const [h, t] = [wide / 2, thick / 2];
    const piece = low
      ? only(block(-2.96, 2.96, 0, thick, -h, h, color), 'up', 'down', 'front', 'back')
      : profile([[-h, 0], [h, 0], [h, t * 1.3], [h - 0.025, thick], [-h + 0.025, thick], [-h, t * 1.3]], -2.96, 2.96, color);
    parts.wood.push(grain(piece.rotateX(tilt).translate(0, y + 0.03 * Math.cos(tilt), z + 0.03 * Math.sin(tilt)), 0, rng));
  }
  for (const x of low ? [-2.62, 2.62] : [-2.62, 0, 2.62]) {
    const [x0, x1] = [x - 0.075, x + 0.075];
    // 中間那一支只有托架與腳，沒有扶手。
    const pieces = x === 0 ? BENCH_END.slice(0, 2) : low ? BENCH_END.slice(0, 3) : BENCH_END;
    parts.trim.push(strap(thin(SEAT_CURVE), 0.075, x0, x1, IRON), ...pieces.map((path) => strap(thin(path), 0.085, x0, x1, IRON)));
    if (!low) {
      // 腳底的鐵掌與椅背頂端的螺栓。
      for (const z of [0.86, -0.88]) {
        parts.trim.push(only(block(x - 0.13, x + 0.13, 0, 0.05, z - 0.1, z + 0.1, IRON), 'up', 'front', 'back', 'left', 'right'));
      }
    }
  }
}
