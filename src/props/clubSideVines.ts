// 遮住長長的素牆的藤（clubSide.ts）：牆腳的水泥花槽、離牆一呎的鋼網，與順著網子往上爬的葉子。
// 在 onWall 裡做：朝 +Z、牆面是 z = 0、y = 0 是人行道。單位是英尺。
import { Color, Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { GALVANIZED, SILL } from './clubFront';
import { fixed, standing, type SideParts } from './clubSideKit';
import { cardGeometry, type LeafCard } from './foliage';
import { lerp, shade, type Point } from './partShapes';
import { panel } from './storefrontKit';
import { pipe } from './tubes';

/** 鋼網的一半寬、上下、離牆多遠；花槽的前後與高度。 */
const SCREEN = { half: 3.7, low: 1.5, top: 11.4, out: 1.15 } as const;
const TROUGH = { back: 0.62, front: 2.5, height: 1.15 } as const;
const STEEL = 0x5b6260;
const LEAF = [0x6d8a45, 0x5c7a3a, 0x7d9150, 0x4f6d35] as const;

/** 一根主莖：從土裡往上扭，頂端偏一邊。reach 是爬到網子的幾成高。 */
interface Stem {
  readonly from: number;
  readonly lean: number;
  readonly wave: number;
  readonly reach: number;
}

const stemAt = ({ from, lean, wave, reach }: Stem, t: number): Point => {
  const y = lerp(0.9, SCREEN.low + (SCREEN.top - SCREEN.low) * reach, t);
  return [from + lean * t + 0.42 * Math.sin(t * 7 + wave), y, SCREEN.out + 0.05 - 0.1 * Math.cos(t * 9 + wave)];
};

/** 葉子貼著網子長：靠近莖的密、梢上的稀；法線朝外，各自歪一點，亮暗才會跳。 */
function foliage(stems: readonly Stem[], x: number, detail: VehicleDetail, rng: Rng): BufferGeometry {
  const [count, size] = detail === 'low' ? [15, 1.05] : [74, 0.5];
  const cards: LeafCard[] = [];
  for (const stem of stems) {
    for (let index = 0; index < count; index += 1) {
      const t = 0.04 + 0.98 * rng() ** 0.8;
      const [sx, sy] = stemAt(stem, Math.min(1, t));
      const spread = lerp(1.5, 0.55, t);
      const lift = 0.05 + 0.5 * rng();
      const middle = new Vector3(x + sx + (rng() + rng() - 1) * spread * 1.35, sy + (rng() - 0.5) * 0.9, SCREEN.out + lift);
      const normal = new Vector3((rng() - 0.5) * 1.1, 0.15 + 0.7 * rng(), 1).normalize();
      const spin = rng() * Math.PI * 2;
      const across = new Vector3(Math.cos(spin), Math.sin(spin), 0).projectOnPlane(normal).setLength(size * (0.8 + 0.5 * rng()));
      const up = normal.clone().cross(across);
      // 裡面的葉子比較暗，貼著土的也是。
      const light = (0.55 + 0.75 * lift) * lerp(0.78, 1, Math.min(1, t * 3));
      cards.push({ middle, across, up, normal, light: () => light, warm: 0.02 + (rng() - 0.4) * 0.22 });
    }
  }
  const geometry = cardGeometry(cards);
  const colors = geometry.getAttribute('color');
  for (let card = 0; card < cards.length; card += 1) {
    // 曬焦的黃葉，二十片裡一片。
    const { r, g, b } = new Color(rng() < 0.05 ? 0x9a8444 : (LEAF[card % LEAF.length] ?? LEAF[0]));
    for (let corner = card * 4; corner < card * 4 + 4; corner += 1) {
      colors.setXYZ(corner, colors.getX(corner) * r, colors.getY(corner) * g, colors.getZ(corner) * b);
    }
  }
  return geometry;
}

/** 立在牆前面的一片鋼網與花槽。 */
export function trellis(parts: SideParts, x: number, seed: number, detail: VehicleDetail): void {
  const rng = createRng(seed);
  const { half, low, top, out } = SCREEN;
  const [left, right] = [x - half, x + half];
  for (const side of [left, right]) {
    parts.trim.push(standing(side - 0.09, side + 0.09, TROUGH.height - 0.3, top, out - 0.09, out + 0.09, STEEL));
    for (const y of detail === 'low' ? [top - 0.6] : [low + 0.9, top - 0.6]) {
      parts.trim.push(fixed(side - 0.05, side + 0.05, y, y + 0.1, 0.1, out - 0.09, STEEL));
    }
  }
  parts.trim.push(...[low, top - 0.1].map((y) => fixed(left, right, y, y + 0.1, out - 0.05, out + 0.05, STEEL)));
  const step = detail === 'low' ? 1.85 : 0.74;
  for (let line = left + step; line < right - 0.1; line += step) {
    parts.trim.push(panel(line - 0.018, line + 0.018, low, top, out, GALVANIZED));
  }
  for (let line = low + step; line < top - 0.2; line += step) {
    parts.trim.push(panel(left, right, line - 0.018, line + 0.018, out + 0.02, GALVANIZED));
  }

  // 花槽：四邊的水泥、凹下去的土、滴灌的黑管子。
  const { back, front, height } = TROUGH;
  const [a, b] = [left - 0.5, right + 0.5];
  parts.stone.push(
    standing(a, b, 0, height, front - 0.4, front, SILL),
    standing(a, b, 0, height, back, back + 0.3, SILL),
    standing(a, a + 0.4, 0, height, back + 0.3, front - 0.4, shade(SILL, 0.96)),
    standing(b - 0.4, b, 0, height, back + 0.3, front - 0.4, shade(SILL, 0.96)),
  );
  parts.gravel.push(standing(a + 0.4, b - 0.4, height - 0.4, height - 0.22, back + 0.3, front - 0.4, 0x6b5440));
  parts.matte.push(pipe([[a + 0.6, height - 0.17, 1.6], [x, height - 0.17, 1.72], [b - 0.6, height - 0.17, 1.6]], 0.035, 0x1b1a19, 4, 'open'));

  const stems = [-0.82, -0.42, 0.04, 0.46, 0.84].map((share): Stem => ({ from: share * half, lean: (rng() - 0.5) * 1.8, wave: rng() * 6, reach: 0.68 + 0.34 * rng() }));
  if (detail === 'high') {
    for (const stem of stems) {
      const points = [0, 0.14, 0.3, 0.46, 0.62, 0.8].map((t): Point => {
        const [sx, sy, sz] = stemAt(stem, t);
        return [x + sx, sy, sz];
      });
      parts.matte.push(pipe(points, 0.055, 0x5a4634, 4, 'open'));
    }
  }
  parts.leaves.push(foliage(stems, x, detail, rng));
}
