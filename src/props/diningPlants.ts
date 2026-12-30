// 4-5 餐廳街的花草：花箱裡混種的草、薰衣草、垂下來的藤蔓，與沿著木架往上爬的九重葛。灌木與花用 mainSouthKit.ts 的 flowerBush。
// 單位是英尺。
import { Color, Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import type { AlleyParts } from './alleyKit';
import { cardGeometry, type LeafCard } from './foliage';
import { polygons, shade, type Point } from './partShapes';
import { repaint } from './plazaStores';

const TAU = Math.PI * 2;

/** 兩面都看得到的面。 */
const bothWays = (faces: readonly Vector3[][], colors: readonly number[]): BufferGeometry =>
  polygons([...faces, ...faces.map((face) => [...face].reverse())], [...colors, ...colors.map((color) => shade(color, 0.86))]);

/** 一叢草：細葉從中心往外彎下來，越往外越細，葉尖比較黃。 */
export function grassTuft(parts: AlleyParts, [x, y, z]: Point, height: number, reach: number, color: number, detail: VehicleDetail, rng: Rng): void {
  const low = detail === 'low';
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  for (let blade = 0; blade < (low ? 9 : 46); blade += 1) {
    const turn = blade * 2.4 + rng();
    const [out, up] = [reach * (0.25 + 0.75 * rng()), height * (0.55 + 0.55 * rng())];
    const [sin, cos, half, root] = [Math.sin(turn), Math.cos(turn), low ? 0.04 : 0.013, 0.13 * rng()];
    const at = (t: number, wide: number): Vector3 => {
      const [along, side, high] = [root + (out - root) * t ** 1.7, half * wide, up * Math.sin(t * 1.95) * 1.02];
      return new Vector3(x + sin * along + cos * side, y + high, z + cos * along - sin * side);
    };
    const tone = shade(color, 0.7 + 0.5 * rng());
    faces.push([at(0, -1), at(0, 1), at(0.5, 0.9), at(0.5, -0.9)], [at(0.5, -0.9), at(0.5, 0.9), at(1, 0)]);
    colors.push(shade(tone, 0.72), shade(tone, 1.25));
  }
  parts.matte.push(bothWays(faces, colors));
}

/** 薰衣草：灰綠的細莖，頂上一截紫色的花穗。 */
export function lavender(parts: AlleyParts, [x, y, z]: Point, height: number, detail: VehicleDetail, rng: Rng): void {
  const low = detail === 'low';
  const [stems, greens, faces, colors]: [Vector3[][], number[], Vector3[][], number[]] = [[], [], [], []];
  for (let stem = 0; stem < (low ? 6 : 26); stem += 1) {
    const [turn, lean] = [stem * 2.4 + rng(), 0.1 + 0.34 * rng()];
    const [dx, dz, up] = [Math.sin(turn) * lean, Math.cos(turn) * lean, height * (0.8 + 0.3 * rng())];
    const at = (t: number, side: number, wide: number): Vector3 => new Vector3(x + dx * (0.3 + t) + Math.cos(side) * wide, y + up * t, z + dz * (0.3 + t) + Math.sin(side) * wide);
    const [wide, plump] = low ? [0.03, 0.05] : [0.009, 0.029];
    stems.push([at(0, 0, -wide), at(0, 0, wide), at(0.72, 0, wide), at(0.72, 0, -wide)]);
    greens.push(shade(0x6f8258, 0.8 + 0.4 * rng()));
    const [petal, sides] = [shade(0x7a63b8, 0.8 + 0.5 * rng()), 3];
    for (let side = 0; side < sides; side += 1) {
      const [a, b] = [(side / sides) * TAU, ((side + 1) / sides) * TAU];
      faces.push([at(0.72, b, plump), at(0.72, a, plump), at(0.9, a, plump * 0.8), at(0.9, b, plump * 0.8)], [at(0.9, b, plump * 0.8), at(0.9, a, plump * 0.8), at(1, 0, 0)]);
      colors.push(petal, shade(petal, 1.3));
    }
  }
  parts.matte.push(bothWays(stems, greens), polygons(faces, colors));
}

/** 一片小枝葉：中心、朝外的方向、大小。 */
function sprig(middle: Vector3, out: Vector3, size: number, light: number, rng: Rng): LeafCard {
  const askew = new Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5);
  const up = out.clone().multiplyScalar(0.4).addScaledVector(askew, 1.6).add(new Vector3(0, -0.35, 0)).normalize();
  const across = up.clone().cross(out).normalize();
  return { middle, across: across.multiplyScalar(size / 2), up: up.multiplyScalar(size / 2), normal: out.clone().addScaledVector(askew, 0.5).normalize(), light: () => light, warm: 0.05 + (rng() - 0.45) * 0.24 };
}

/** 常春藤的葉尖離箱子的外緣最遠多少：旁邊就是車道。 */
const HANG = 0.28;

/** 垂在花箱外面的常春藤：from → to 是箱子的上緣，out 是箱子朝外的方向；往下長短不一。 */
export function trailing(parts: AlleyParts, from: Vector3, to: Vector3, out: Vector3, drop: number, color: number, detail: VehicleDetail, rng: Rng): void {
  const low = detail === 'low';
  const strands = Math.max(2, Math.round(from.distanceTo(to) / (low ? 0.6 : 0.42)));
  const cards: LeafCard[] = [];
  for (let strand = 0; strand < strands; strand += 1) {
    const root = from.clone().lerp(to, (strand + rng()) / strands);
    const long = drop * (0.25 + 0.75 * rng() ** 1.6);
    const steps = Math.max(1, Math.round(long / (low ? 0.3 : 0.17)));
    for (let step = 0; step < steps; step += 1) {
      const t = step / steps;
      const middle = root.clone().addScaledVector(out, 0.04 + 0.09 * rng() + 0.05 * Math.sin(t * 3)).add(new Vector3((rng() - 0.5) * 0.12, 0.1 - long * t, (rng() - 0.5) * 0.12));
      const card = sprig(middle, out, (low ? 0.46 : 0.3) * (1 - 0.35 * t), 0.72 + 0.4 * (1 - t) + 0.16 * rng(), rng);
      const tip = middle.clone().sub(root).dot(out) + Math.abs(card.across.dot(out)) + Math.abs(card.up.dot(out));
      middle.addScaledVector(out, Math.min(0, HANG - tip));
      cards.push(card);
    }
  }
  parts.leaves.push(repaint(cardGeometry(cards), new Color(color)));
}

/** 沿著一條路（柱子、橫樑）爬的九重葛：葉子圍著路長，外側一簇一簇的苞片；苞片薄得像葉子，用同一種小片。 */
export function climber(parts: AlleyParts, path: readonly Point[], thick: number, petals: readonly number[], detail: VehicleDetail, rng: Rng): void {
  const low = detail === 'low';
  const points = path.map((point) => new Vector3(...point));
  const [cards, bracts]: [LeafCard[], LeafCard[][]] = [[], petals.map(() => [])];
  for (const [index, from] of points.slice(0, -1).entries()) {
    const to = points[index + 1] ?? from;
    const count = Math.round(from.distanceTo(to) * (low ? 5 : 26));
    for (let leaf = 0; leaf < count; leaf += 1) {
      const out = new Vector3(rng() - 0.5, rng() - 0.35, rng() - 0.5).normalize();
      // 一段濃一段疏，才不像一根毛茸茸的管子。
      const along = (leaf + rng()) / count;
      const swell = thick * (0.55 + 0.45 * Math.sin((index + along) * 5.3) ** 2);
      const middle = from.clone().lerp(to, along).addScaledVector(out, swell * (0.5 + 0.5 * rng()));
      cards.push(sprig(middle, out, low ? 0.85 : 0.4, 0.6 + 0.5 * rng() + 0.2 * out.y, rng));
      for (let bract = 0; bract < (low ? 1 : 2) && rng() < 0.66; bract += 1) {
        const at = middle.clone().addScaledVector(out, 0.07 + 0.08 * rng()).add(new Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(0.2));
        bracts[Math.floor(rng() * bracts.length)]?.push(sprig(at, out, (low ? 0.55 : 0.24) * (0.8 + 0.4 * rng()), 0.85 + 0.5 * rng(), rng));
      }
    }
  }
  parts.leaves.push(repaint(cardGeometry(cards), new Color(0x56753a)), ...bracts.filter((group) => group.length > 0).map((group, index) => repaint(cardGeometry(group), new Color(petals[index]))));
}
